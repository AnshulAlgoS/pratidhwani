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
| Prune | `src/lib/prune.ts`, `/api/exercise`: every LLM call goes through the gateway; the receipt (routed model, tokens saved) is shown in the UI |
| ArgosX | Input validation on every route, upload size and magic-byte checks, rate limiting, security headers (`next.config.ts`), no audio stored |
| Graphify | Not connected yet. To do before submission: connect this repository to Graphify and note how it was used |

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
