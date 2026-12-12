import { normalize, tokenize } from "./scoring";

/**
 * Practice-sentence generation guards.
 *
 * The LLM only ever sees words taken from OUR passages (never raw transcript
 * text from a child's audio), and whatever it returns is validated here before
 * a child sees or hears it.
 */

const MAX_WORDS_IN = 5;
const MAX_WORDS_OUT = 10;
const MAX_SENTENCES = 3;
const WORD_OK = /^[\p{L}\p{M}\p{N}]{1,30}$/u;

export function cleanPracticeWords(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  for (const raw of input) {
    if (typeof raw !== "string") continue;
    // Validate the raw value: normalize() strips punctuation, which would turn
    // "<script>" into the harmless-looking "script" and hide what was sent.
    const trimmed = raw.trim();
    if (!WORD_OK.test(trimmed)) continue;
    seen.add(normalize(trimmed));
    if (seen.size >= MAX_WORDS_IN) break;
  }
  return [...seen];
}

export function buildMessages(languageLabel: string, words: string[]) {
  return [
    {
      role: "system" as const,
      content:
        `You write practice sentences for a young child learning to read ${languageLabel}. ` +
        `Use only very simple, everyday words a 7-year-old knows. Each sentence has at most ${MAX_WORDS_OUT} words ` +
        `and must contain at least one of the given words, written exactly as given. ` +
        `Reply with JSON only: {"sentences":["...","..."]}. No explanation.`,
    },
    {
      role: "user" as const,
      content: `Words to practise: ${words.join(", ")}\nWrite ${MAX_SENTENCES} sentences in ${languageLabel}.`,
    },
  ];
}

/** Parse + validate the model's reply. Returns only sentences that are safe to show. */
export function parseSentences(raw: string, words: string[]): string[] {
  const text = raw.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return [];
  }
  const list = (data as { sentences?: unknown })?.sentences;
  if (!Array.isArray(list)) return [];

  const wanted = new Set(words);
  const out: string[] = [];
  for (const s of list) {
    if (typeof s !== "string") continue;
    const tokens = tokenize(s);
    if (tokens.length === 0 || tokens.length > MAX_WORDS_OUT) continue;
    if (!tokens.some((t) => wanted.has(t))) continue; // must practise a target word
    out.push(s.trim());
    if (out.length >= MAX_SENTENCES) break;
  }
  return out;
}

/** Used when the LLM is unavailable or returns nothing valid: just drill the words. */
export function fallbackSentences(words: string[]): string[] {
  if (words.length === 0) return [];
  return words.length <= 3 ? [words.join(" ")] : [words.slice(0, 3).join(" "), words.slice(3).join(" ")];
}
