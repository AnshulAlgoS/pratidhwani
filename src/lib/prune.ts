/**
 * Every LLM call in this app goes through the Prune gateway
 * (OpenAI-compatible: one base URL, one Prune key). Provider keys live in
 * Prune's vault, never in this repo or the browser.
 */

const BASE = process.env.PRUNE_BASE_URL || "https://api.withprune.com/v1";

export const pruneConfigured = () => Boolean(process.env.PRUNE_API_KEY);

export interface PruneReceipt {
  cache_hit?: boolean;
  original_model?: string;
  routed_model?: string;
  tokens_saved?: number;
  receipt_signature?: string;
  [k: string]: unknown;
}

/** Only these receipt fields ever reach the browser (no tenant or org ids). */
const RECEIPT_KEYS = [
  "cache_hit", "cache_type", "tokens_saved", "cost_saved_usd", "original_tokens", "optimized_tokens",
  "shield_content_scanned", "pii_entities_redacted", "feature_id", "receipt_model",
  "receipt_signature", "receipt_signed_at", "receipt_signing_key_id", "receipt_request_id",
] as const;

function slimReceipt(m: PruneReceipt | undefined): PruneReceipt | null {
  if (!m) return null;
  const out: Record<string, unknown> = {};
  for (const k of RECEIPT_KEYS) if (m[k] !== undefined) out[k] = m[k];
  return out;
}

export interface ChatResult {
  content: string;
  model: string | null;
  receipt: PruneReceipt | null;
}

export class PruneError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export async function chat(
  messages: { role: "system" | "user" | "assistant"; content: string }[],
  opts: { maxTokens?: number; temperature?: number; feature?: string } = {},
): Promise<ChatResult> {
  const key = process.env.PRUNE_API_KEY;
  if (!key) throw new PruneError("PRUNE_API_KEY is not set", 503);

  const res = await fetch(`${BASE}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      // Same passage + same task = same answer, so repeat requests are served from Prune's semantic cache.
      "X-Prune-Cache": "semantic",
      // Lets the Prune dashboard split spend and receipts by feature.
      "X-Prune-Feature-Id": opts.feature ?? "general",
    },
    body: JSON.stringify({
      model: process.env.PRUNE_MODEL || "gemini-3.5-flash-lite",
      messages,
      max_tokens: opts.maxTokens ?? 300,
      temperature: opts.temperature ?? 0.4,
    }),
    signal: AbortSignal.timeout(30_000),
  });
  const body = (await res.json().catch(() => ({}))) as {
    choices?: { message?: { content?: string } }[];
    // For Gemini models the gateway returns Gemini's native shape, not OpenAI's.
    candidates?: { content?: { parts?: { text?: string }[] } }[];
    modelVersion?: string;
    model?: string;
    prune_metadata?: PruneReceipt;
    error?: { message?: string } | string;
  };
  if (!res.ok) {
    const msg = typeof body.error === "string" ? body.error : body.error?.message || `Prune failed (${res.status})`;
    throw new PruneError(msg, res.status);
  }
  const geminiText = body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  return {
    content: body.choices?.[0]?.message?.content ?? geminiText,
    model: body.model ?? body.modelVersion ?? null,
    receipt: slimReceipt(body.prune_metadata),
  };
}
