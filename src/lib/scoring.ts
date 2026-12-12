/**
 * Oral-reading scoring: compare what the child was *supposed* to read with
 * what the speech recogniser heard, word by word.
 *
 * Design notes
 * - Scoring is done on words, not characters, because a teacher thinks in words.
 * - Speech recognisers are trained on adult speech, so exact string equality is
 *   too harsh. A heard word that is very close to the expected word counts as
 *   "close" (half credit) instead of a hard miss.
 * - The score is a *screening* signal (who needs help first), not a grade.
 */

export type WordStatus = "correct" | "close" | "wrong" | "missed";

export interface WordResult {
  expected: string;
  heard: string | null;
  status: WordStatus;
  similarity: number;
}

export interface ReadingScore {
  words: WordResult[];
  extraWords: number;
  accuracy: number; // 0..1, close = half credit
  correct: number;
  close: number;
  wrong: number;
  missed: number;
  passed: boolean;
  wpm: number | null;
  practiceWords: string[]; // expected words the child should practise
}

export const PASS_THRESHOLD = 0.8;
const CLOSE_MIN = 0.6;

// Danda, double danda, Arabic/Latin/Indic punctuation, quotes, brackets.
const PUNCT = /[\p{P}\p{S}।॥]/gu;
// Zero-width characters make visually identical Indic strings compare unequal.
const ZERO_WIDTH = /[​‌‍⁠﻿]/g;

export function normalize(text: string): string {
  return text
    .normalize("NFC")
    .replace(ZERO_WIDTH, "")
    .replace(PUNCT, " ")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function tokenize(text: string): string[] {
  const n = normalize(text);
  return n ? n.split(" ") : [];
}

/** Levenshtein distance over Unicode code points (not UTF-16 units). */
export function editDistance(a: string, b: string): number {
  const x = Array.from(a);
  const y = Array.from(b);
  if (x.length === 0) return y.length;
  if (y.length === 0) return x.length;
  let prev = Array.from({ length: y.length + 1 }, (_, j) => j);
  for (let i = 1; i <= x.length; i++) {
    const cur = [i];
    for (let j = 1; j <= y.length; j++) {
      const cost = x[i - 1] === y[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
    }
    prev = cur;
  }
  return prev[y.length];
}

export function similarity(a: string, b: string): number {
  if (a === b) return 1;
  const longest = Math.max(Array.from(a).length, Array.from(b).length);
  if (longest === 0) return 1;
  return 1 - editDistance(a, b) / longest;
}

type Op = "match" | "sub" | "del" | "ins";

/**
 * Minimum-cost word alignment. Substituting a similar word is cheaper than
 * substituting an unrelated one, so "kamal" vs "kaml" lines up instead of
 * being treated as one miss plus one extra word.
 */
export function scoreReading(
  expectedText: string,
  heardText: string,
  durationSeconds?: number,
): ReadingScore {
  const exp = tokenize(expectedText);
  const heard = tokenize(heardText);
  const n = exp.length;
  const m = heard.length;

  const cost: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  const op: Op[][] = Array.from({ length: n + 1 }, () => new Array<Op>(m + 1).fill("match"));
  for (let i = 1; i <= n; i++) {
    cost[i][0] = i;
    op[i][0] = "del";
  }
  for (let j = 1; j <= m; j++) {
    cost[0][j] = j;
    op[0][j] = "ins";
  }
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const sim = similarity(exp[i - 1], heard[j - 1]);
      const subCost = cost[i - 1][j - 1] + (1 - sim);
      const delCost = cost[i - 1][j] + 1;
      const insCost = cost[i][j - 1] + 1;
      const best = Math.min(subCost, delCost, insCost);
      cost[i][j] = best;
      op[i][j] = best === subCost ? (sim === 1 ? "match" : "sub") : best === delCost ? "del" : "ins";
    }
  }

  const words: WordResult[] = [];
  let extra = 0;
  let i = n;
  let j = m;
  while (i > 0 || j > 0) {
    const o = i === 0 ? "ins" : j === 0 ? "del" : op[i][j];
    if (o === "match" || o === "sub") {
      const sim = similarity(exp[i - 1], heard[j - 1]);
      const status: WordStatus = sim === 1 ? "correct" : sim >= CLOSE_MIN ? "close" : "wrong";
      words.push({ expected: exp[i - 1], heard: heard[j - 1], status, similarity: sim });
      i--;
      j--;
    } else if (o === "del") {
      words.push({ expected: exp[i - 1], heard: null, status: "missed", similarity: 0 });
      i--;
    } else {
      extra++;
      j--;
    }
  }
  words.reverse();

  const count = (s: WordStatus) => words.filter((w) => w.status === s).length;
  const correct = count("correct");
  const close = count("close");
  const wrong = count("wrong");
  const missed = count("missed");
  const accuracy = n === 0 ? 0 : (correct + 0.5 * close) / n;
  const wpm =
    durationSeconds && durationSeconds > 0 && m > 0 ? Math.round((m / durationSeconds) * 60) : null;

  return {
    words,
    extraWords: extra,
    accuracy,
    correct,
    close,
    wrong,
    missed,
    passed: accuracy >= PASS_THRESHOLD,
    wpm,
    practiceWords: words.filter((w) => w.status !== "correct").map((w) => w.expected),
  };
}
