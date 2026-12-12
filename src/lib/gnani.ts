/**
 * Gnani Vachana speech client (server side only: it reads the API key).
 *
 *   STT  POST {BASE}/stt/v3                  multipart: audio_file, language_code, model, format
 *   TTS  POST {BASE}/api/v1/tts/inference    JSON -> audio bytes
 *   Auth header: X-API-Key-ID
 *
 * These endpoint shapes are taken from Gnani's public client/docs and must be
 * re-checked against docs.gnani.ai the first time we run with a real key.
 *
 * Privacy: audio is forwarded and dropped. It is never written to disk, a
 * database or a log line by this app.
 */

const BASE = process.env.GNANI_BASE_URL || "https://api.vachana.ai";

export { GNANI_LANGS } from "./gnani-langs";
import { GNANI_LANGS } from "./gnani-langs";

export type GnaniLang = (typeof GNANI_LANGS)[number];

/** timbre-v3.0 requires a voice. These names come from Gnani's own error listing and were checked to return audio. */
const DEFAULT_VOICE: Partial<Record<GnaniLang | "or-IN", string>> = {
  "hi-IN": "Shivani",
  "ta-IN": "Lakshmi",
  "bn-IN": "Sohini",
  "en-IN": "Shivani",
  "or-IN": "Sohini",
};
const FALLBACK_VOICE = "Shivani";

export function isGnaniLang(code: string): code is GnaniLang {
  return (GNANI_LANGS as readonly string[]).includes(code);
}

export const gnaniConfigured = () => Boolean(process.env.GNANI_API_KEY);

export class GnaniError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export interface Transcript {
  transcript: string;
  detectedLanguage: string | null;
  latencyMs: number;
  requestId: string | null;
}

export async function transcribe(wav: Blob, language: GnaniLang): Promise<Transcript> {
  const key = process.env.GNANI_API_KEY;
  if (!key) throw new GnaniError("GNANI_API_KEY is not set", 503);

  const form = new FormData();
  form.append("audio_file", wav, "clip.wav"); // Gnani picks the decoder from the extension
  form.append("language_code", language);
  form.append("model", process.env.GNANI_STT_MODEL || "prisma-v3.0");
  form.append("format", "transcribe");

  const started = Date.now();
  const res = await fetch(`${BASE}/stt/v3`, {
    method: "POST",
    headers: { "X-API-Key-ID": key },
    body: form,
    signal: AbortSignal.timeout(30_000),
  });
  const body = (await res.json().catch(() => ({}))) as {
    success?: boolean;
    transcript?: string;
    detected_language_code?: string;
    request_id?: string;
    error?: { message?: string } | string;
    message?: string;
  };
  if (!res.ok || body.success === false) {
    const msg =
      typeof body.error === "string"
        ? body.error
        : body.error?.message || body.message || `Gnani STT failed (${res.status})`;
    throw new GnaniError(msg, res.status === 401 || res.status === 403 ? 502 : res.status);
  }
  return {
    transcript: (body.transcript || "").trim(),
    detectedLanguage: body.detected_language_code ?? null,
    latencyMs: Date.now() - started,
    requestId: body.request_id ?? null,
  };
}

export async function speak(
  text: string,
  language: GnaniLang | "or-IN",
): Promise<{ audio: ArrayBuffer; contentType: string }> {
  const key = process.env.GNANI_API_KEY;
  if (!key) throw new GnaniError("GNANI_API_KEY is not set", 503);

  const model = process.env.GNANI_TTS_MODEL || "timbre-v3.0";
  const voice = process.env.GNANI_TTS_VOICE || DEFAULT_VOICE[language] || FALLBACK_VOICE;

  const call = (withVoice: boolean) =>
    fetch(`${BASE}/api/v1/tts/inference`, {
      method: "POST",
      headers: { "X-API-Key-ID": key, "Content-Type": "application/json" },
      body: JSON.stringify({
        text: text.slice(0, 500),
        model,
        language,
        ...(withVoice && voice ? { voice } : {}),
        audio_config: { sample_rate: 24000, container: "mp3" },
      }),
      signal: AbortSignal.timeout(30_000),
    });

  let res = await call(true);
  // A voice name that belongs to the other model's catalogue is rejected with 400.
  if (res.status === 400 && process.env.GNANI_TTS_VOICE) res = await call(false);
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { message?: string };
    throw new GnaniError(body.message || `Gnani TTS failed (${res.status})`, res.status);
  }
  return { audio: await res.arrayBuffer(), contentType: res.headers.get("content-type") || "audio/mpeg" };
}
