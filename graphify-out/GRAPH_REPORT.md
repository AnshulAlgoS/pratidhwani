# Graph Report - pratidhwani  (2026-12-12)

## Corpus Check
- 40 files · ~29,904 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 4 file(s) not represented in the graph (top: (none) 2, .example 1, .ico 1)

## Summary
- 253 nodes · 504 edges · 12 communities (9 shown, 3 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `7c1ef53a`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- exercise/route.ts
- StudyClient.tsx
- package.json
- app/page.tsx
- library.ts
- compilerOptions
- ocr-odia.py
- प्रतिध्वनि · Pratidhwani: the second teacher
- audio.ts
- layout.tsx
- next.config.ts
- postcss.config.mjs

## God Nodes (most connected - your core abstractions)
1. `ReaderPage()` - 18 edges
2. `StudyClient()` - 17 edges
3. `compilerOptions` - 16 edges
4. `next` - 13 edges
5. `tokenize()` - 12 edges
6. `POST()` - 11 edges
7. `Hero()` - 11 edges
8. `scoreReading()` - 11 edges
9. `TeacherPage()` - 10 edges
10. `guard()` - 9 edges

## Surprising Connections (you probably didn't know these)
- `POST()` --calls--> `languageOf()`  [EXTRACTED]
  src/app/api/exercise/route.ts → src/lib/passages.ts
- `POST()` --calls--> `getChapter()`  [EXTRACTED]
  src/app/api/explain/route.ts → src/lib/library.ts
- `POST()` --calls--> `isTtsLang()`  [EXTRACTED]
  src/app/api/tts/route.ts → src/lib/gnani-langs.ts
- `ReaderPage()` --calls--> `Hero()`  [EXTRACTED]
  src/app/page.tsx → src/components/Hero.tsx
- `ReaderPage()` --calls--> `getPassage()`  [EXTRACTED]
  src/app/page.tsx → src/lib/passages.ts

## Import Cycles
- None detected.

## Communities (12 total, 3 thin omitted)

### Community 0 - "exercise/route.ts"
Cohesion: 0.09
Nodes (38): next, dynamic, POST(), runtime, dynamic, LANG, POST(), runtime (+30 more)

### Community 1 - "StudyClient.tsx"
Cohesion: 0.10
Nodes (33): Chip(), ReaderPage(), demoRead(), finish(), reset(), stopAndScore(), toggleRecord(), Lang (+25 more)

### Community 2 - "package.json"
Cohesion: 0.07
Nodes (36): eslintConfig, dependencies, next@^16.5.1, react@19.1.0, react-dom@19.1.0, devDependencies, eslint@^9, eslint-config-next@^16.5.1 (+28 more)

### Community 3 - "app/page.tsx"
Cohesion: 0.12
Nodes (29): Phase, Practice, STATUS_LABEL, STATUS_STYLE, GROUP_COLOR, GROUP_ORDER, GROUP_PLAN, Stat() (+21 more)

### Community 4 - "library.ts"
Cohesion: 0.14
Nodes (12): react, LibraryPage(), metadata, StudyPage(), Hero(), BOARDS, LibraryBrowser(), ALL (+4 more)

### Community 5 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 6 - "ocr-odia.py"
Cohesion: 0.18
Nodes (3): chunks(), clean_paragraphs(), ocr()

### Community 7 - "प्रतिध्वनि · Pratidhwani: the second teacher"
Cohesion: 0.22
Nodes (8): How scoring works, Known limits, Languages, Privacy, Related tools, Run it, Sponsor tracks (what is actually in the code), प्रतिध्वनि · Pratidhwani: the second teacher

### Community 8 - "audio.ts"
Cohesion: 0.29
Nodes (5): encodeWav(), MAX_SECONDS, Recorder, Recording, toWav16kMono()

## Knowledge Gaps
- **3 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `exercise/route.ts` to `StudyClient.tsx`, `package.json`, `library.ts`, `layout.tsx`, `next.config.ts`?**
  _High betweenness centrality (0.190) - this node is a cross-community bridge._
- **Should `exercise/route.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.09361393323657474 - nodes in this community are weakly interconnected._
- **Why does `react` connect `library.ts` to `StudyClient.tsx`, `package.json`, `app/page.tsx`?**
  _High betweenness centrality (0.085) - this node is a cross-community bridge._
- **Should `StudyClient.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.09878048780487805 - nodes in this community are weakly interconnected._
- **Why does `StudyClient()` connect `StudyClient.tsx` to `library.ts`?**
  _High betweenness centrality (0.039) - this node is a cross-community bridge._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.06827880512091039 - nodes in this community are weakly interconnected._
- **Should `app/page.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.11861861861861862 - nodes in this community are weakly interconnected._