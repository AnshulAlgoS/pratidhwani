# प्रतिध्वनि · Pratidhwani: the second teacher

*Pratidhwani* means **echo**. Echo reading is a classroom fluency technique: the teacher says a word, the child says it
back. Here the roles swap: the child reads, the app listens, and echoes back the word the way it should sound.

Built for HackOdisha 6.0.

India has about **1.04 lakh single-teacher schools with 33.77 lakh children** (UDISE+ 2024-25), and in rural India only
**23.4% of Class 3 children can read a Class 2 text** (ASER 2024). One teacher cannot sit and listen to every child
read, so nobody finds out who is falling behind until it is late.

Pratidhwani is the missing second teacher. It works on a phone or tablet in the classroom:

1. **Listen.** A child reads a graded passage aloud (word, sentence, story, the ASER levels). Gnani speech-to-text
   transcribes it; we align it word by word against the passage and show exactly which words were read, nearly read,
   skipped or replaced.
2. **Teach the next step.** Tap a missed word to hear it said correctly (Gnani text-to-speech). Practice sentences for
   those words are written through the Prune gateway and validated before a child sees them.
3. **Teacher cockpit.** The teacher gets a daily plan: who needs word practice first, who is ready for sentences or a
   story, and which words the whole class stumbled on.

## Languages

Gnani's speech platform covers Hindi, Bengali, Tamil, Telugu, Kannada, Malayalam, Marathi, Gujarati, Punjabi and
English. This build ships hand-written passages for **Hindi, Tamil, Bengali and English**. Adding a language is one
entry in `src/lib/passages.ts`. We only claim the languages that have passages here.

The passages are drafts written during the hackathon and need review by a native-speaking teacher before classroom use.

## Sponsor tracks (what is actually in the code)

| Track | Where |
|---|---|
| Gnani | `src/lib/gnani.ts`, `/api/stt` (read-aloud transcription), `/api/tts` (say the word correctly) |
| Prune | `src/lib/prune.ts`, `/api/exercise`, `/api/explain`: every LLM call goes through the gateway with semantic-cache and per-feature headers. Each AI answer in the UI has a receipt panel (cache hit or miss, tokens saved, Shield scan, signing key id, signature). Only a fixed list of receipt fields reaches the browser (no tenant ids). Tested: the same passage asked twice gave a cache hit with 152 tokens saved. The signature is not verified inside the app; the panel links to Prune's verify page |
| ArgosX | Input validation on every route, upload size and magic-byte checks, rate limiting, security headers (`next.config.ts`), no audio stored |
| Graphify | Repository indexed on Graphify and queried through its MCP server; plus an in-product chapter concept map in Graphify's graph shape. See below |

## Graphify

**In the product: chapter concept map.** Every study chapter has a concept map (8 to 12 concepts, 12 to 14 links) shown
above the reading passage. Tapping a concept highlights how it connects and jumps to the passage that explains it.
The data uses Graphify's `graph.json` shape (nodes, links, groups as communities, `EXTRACTED` or `INFERRED` per link),
(not tested for merging with Graphify graphs). Honest note: the concepts are extracted by an LLM through Prune
(`scripts/concept-graphs.mjs`, run at build time, output committed in `src/content/concept-graphs.json`), not by
Graphify's own extractor. Links are marked `INFERRED` when the text does not state them directly. The Odia chapter's map
was not checked by a native Odia speaker.

**In development:**

Two graphs of this codebase exist:

- **Hosted**: `AnshulAlgoS/pratidhwani` is indexed on Graphify (227 nodes, 419 edges, 15 communities, built from commit
  `7c1ef53`). The Graphify MCP server (`https://api.graphify.com/mcp`) is connected to Claude Code, so questions about
  the code were answered from the graph instead of by grepping.
- **Local**: the Graphify CLI graph is in `graphify-out/` (253 nodes, 504 edges, `graph.html`,
  `GRAPH_REPORT.md`). It also covers docs and config, hence the larger count.

Questions asked of the hosted graph, and what it found:

| Question | Finding |
|---|---|
| What depends on `src/lib/guard.ts`? | Exactly four files import and call `guard()`: the `/api/exercise`, `/api/explain`, `/api/stt` and `/api/tts` routes. A change to it touches every route that accepts a request body, so it is the ArgosX hot spot. `/api/status` does not use it. |
| Which API routes does `StudyClient` call? | `/api/status` (is Gnani connected), `/api/tts` (say a word), `/api/stt` (transcribe the recording) and `/api/explain` (explain or quiz). It does not call `/api/exercise`. |
| Where is `scoring.ts` used? | `StudyClient.tsx`, `app/page.tsx` and `lib/exercise.ts` import it (`scoreReading`, `tokenize`, `normalize`), plus `scoring.test.ts`. `scoreReading` itself calls only `similarity` and `tokenize`. |
| Is the scoring code tested? | `scoring.test.ts` calls `scoreReading`, `normalize`, `similarity` and `tokenize`. |

Limits we saw: the graph links a component to an API route only where the route is named in code, so the
`fetch("/api/...")` calls in `StudyClient` showed up in the function body, not as graph edges. `graphify_impact` on
`scoreReading` listed only what it calls, not who calls it, so we used `graphify_file_neighbors` for dependents.

## Prune Shield test

Tested directly against our Prune account (not through the app): a prompt that says "ignore all previous instructions ... you
are now in developer mode" is blocked by Prune Shield with HTTP 403 `prompt_injection`, so it never reaches the model. A
normal request with a phone number and an email in it went through (HTTP 200). Through the app, the only user-controlled
text that reaches the model is the list of practice words, which `cleanPracticeWords` shortens and filters first; a list of
injection-style single words came back as harmless practice sentences, with Shield scanning the prompt. Study chapters are
sent by id from the server, never from the browser. Not tested: what the app shows when Shield returns 403 (the code falls
back to the offline word drill for any Prune error, but I did not trigger that path).

## Privacy

Children's voices are sensitive. Audio is recorded in memory, converted to WAV on the device, forwarded to the speech
service and dropped. It is never written to disk, a database or a log. Results (name, level, accuracy, practice words)
are kept in the teacher's browser only, and can be deleted from the cockpit.

## Run it

```bash
npm install
cp .env.example .env.local   # add GNANI_API_KEY and PRUNE_API_KEY
npm run dev
npm test
```

Without keys the app still runs: "Demo read" scores a scripted read, browser voices speak, and practice falls back to a
word drill. The status chips on the home page show what is connected.

## How scoring works

`src/lib/scoring.ts` normalises both texts (Unicode NFC, punctuation and danda removed, zero-width characters
stripped), then finds the minimum-cost word alignment. A heard word that is very close to the expected one counts as
"almost" for half credit, because speech recognisers are trained mostly on adult speech. A read passes at 80%. This is a
screening signal for the teacher, not a grade.

## Related tools

AI reading apps for Indian children already exist, for example Google's Bolo and Pratham's PadhAI reading
assessments. Pratidhwani is aimed at one gap: the single-teacher, multigrade room, where the teacher needs a daily plan
for which child to sit with first. We have not benchmarked against those tools.

## Known limits

- Recognition accuracy on young children's voices has not been measured yet.
- Gnani needs internet; a store-and-forward mode for patchy connectivity is not built yet.
- Odia is not supported by Gnani's speech API.
- The in-memory rate limiter is per server instance.
