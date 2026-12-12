import type { Level } from "./passages";

/**
 * Reading results are kept on the teacher's own device (localStorage).
 * No audio is ever stored, and nothing here leaves the browser.
 */

export interface Session {
  id: string;
  ts: number;
  studentName: string;
  language: string;
  level: Level;
  passed: boolean;
  accuracy: number;
  wpm: number | null;
  practiceWords: string[];
  source: "live" | "demo";
}

const KEY = "second-teacher:v1";

export function loadSessions(): Session[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as Session[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSession(s: Omit<Session, "id" | "ts">): Session {
  const full: Session = { ...s, id: crypto.randomUUID(), ts: Date.now() };
  const all = [...loadSessions(), full].slice(-500);
  window.localStorage.setItem(KEY, JSON.stringify(all));
  return full;
}

export function clearSessions() {
  window.localStorage.removeItem(KEY);
}

/**
 * Clearly-labelled sample class so the cockpit can be shown without a live
 * classroom. Deterministic: no randomness, so screenshots and tests are stable.
 */
export function demoSessions(now = Date.now()): Session[] {
  const day = 86_400_000;
  const rows: Array<[string, string, Level, boolean, number, string[]]> = [
    ["Asha", "hi-IN", "story", true, 0.92, []],
    ["Ravi", "hi-IN", "sentence", true, 0.84, ["स्कूल"]],
    ["Meena", "hi-IN", "word", false, 0.55, ["कमल", "पानी"]],
    ["Imran", "hi-IN", "word", false, 0.4, ["नल", "कमल", "घर"]],
    ["Kavya", "ta-IN", "sentence", true, 0.86, []],
    ["Selvi", "ta-IN", "word", false, 0.6, ["மரம்", "பூனை"]],
    ["Joy", "bn-IN", "word", true, 0.82, []],
    ["Rima", "bn-IN", "word", false, 0.45, ["নদী", "জল"]],
  ];
  return rows.map(([studentName, language, level, passed, accuracy, practiceWords], i) => ({
    id: `demo-${i}`,
    ts: now - i * day * 0.3,
    studentName,
    language,
    level,
    passed,
    accuracy,
    wpm: passed ? 42 - i : 18 + i,
    practiceWords,
    source: "demo" as const,
  }));
}
