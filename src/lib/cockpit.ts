import { levelFromPasses, nextLevel, type Level } from "./passages";
import type { Session } from "./store";

export type Group = "needs-words" | "ready-sentence" | "ready-story" | "fluent";

export interface StudentRow {
  key: string;
  name: string;
  language: string;
  level: "beginner" | Level;
  latestAccuracy: number;
  wpm: number | null;
  practiceWords: string[];
  next: Level;
  group: Group;
  lastSeen: number;
}

/** One row per student per language, based on the best result at each level. */
export function summarize(sessions: Session[]): StudentRow[] {
  const byStudent = new Map<string, Session[]>();
  for (const s of sessions) {
    const key = `${s.studentName.trim().toLowerCase()}|${s.language}`;
    byStudent.set(key, [...(byStudent.get(key) ?? []), s]);
  }

  const rows: StudentRow[] = [];
  for (const [key, list] of byStudent) {
    list.sort((a, b) => a.ts - b.ts);
    const passed: Partial<Record<Level, boolean>> = {};
    for (const s of list) if (s.passed) passed[s.level] = true;
    const level = levelFromPasses(passed);
    const latest = list[list.length - 1];
    rows.push({
      key,
      name: latest.studentName,
      language: latest.language,
      level,
      latestAccuracy: latest.accuracy,
      wpm: latest.wpm,
      practiceWords: latest.practiceWords,
      next: nextLevel(level),
      group: groupFor(level),
      lastSeen: latest.ts,
    });
  }
  // Students who need the most help first.
  return rows.sort((a, b) => a.latestAccuracy - b.latestAccuracy);
}

export function groupFor(level: "beginner" | Level): Group {
  if (level === "beginner") return "needs-words";
  if (level === "word") return "ready-sentence";
  if (level === "sentence") return "ready-story";
  return "fluent";
}

export const GROUP_LABEL: Record<Group, string> = {
  "needs-words": "Needs word practice",
  "ready-sentence": "Ready for sentences",
  "ready-story": "Ready for a story",
  fluent: "Reading fluently",
};

/** Words that the most students stumbled on, per language, most common first. */
export function topWords(rows: StudentRow[], limit = 5): Record<string, { word: string; count: number }[]> {
  const counts: Record<string, Map<string, number>> = {};
  for (const r of rows) {
    const m = (counts[r.language] ??= new Map());
    for (const w of new Set(r.practiceWords)) m.set(w, (m.get(w) ?? 0) + 1);
  }
  const out: Record<string, { word: string; count: number }[]> = {};
  for (const [lang, m] of Object.entries(counts)) {
    out[lang] = [...m.entries()]
      .map(([word, count]) => ({ word, count }))
      .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word))
      .slice(0, limit);
  }
  return out;
}
