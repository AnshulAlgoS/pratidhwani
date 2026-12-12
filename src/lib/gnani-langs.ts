/** Languages Gnani's STT/TTS cover (client-safe copy of the list in gnani.ts; Odia is not among them). */
export const GNANI_LANGS = ["hi-IN", "en-IN", "ta-IN", "te-IN", "kn-IN", "ml-IN", "mr-IN", "bn-IN", "gu-IN", "pa-IN"] as const;
export const isGnaniLang = (code: string): boolean => (GNANI_LANGS as readonly string[]).includes(code);

/**
 * Gnani's TTS also speaks Odia (or-IN), although its docs list only the 10 languages above. Checked by sending the
 * audio back through STT: the words came back as the same sentence. STT still has no Odia, so Odia reading is not scored.
 */
export const isTtsLang = (code: string): boolean => isGnaniLang(code) || code === "or-IN";
