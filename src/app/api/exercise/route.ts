import { NextResponse } from "next/server";
import { buildMessages, cleanPracticeWords, fallbackSentences, parseSentences } from "@/lib/exercise";
import { languageOf } from "@/lib/passages";
import { PruneError, chat, pruneConfigured } from "@/lib/prune";
import { guard } from "@/lib/guard";
import { allow, clientKey } from "@/lib/ratelimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Practice sentences for the words a child struggled with, written via the Prune gateway. */
export async function POST(req: Request) {
  const blocked = guard(req, 2048);
  if (blocked) return blocked;
  if (!allow(clientKey(req, "exercise"), 20)) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }
  const body = (await req.json().catch(() => null)) as { language?: unknown; words?: unknown } | null;
  const lang = typeof body?.language === "string" ? languageOf(body.language) : undefined;
  const words = cleanPracticeWords(body?.words);
  if (!lang || words.length === 0) {
    return NextResponse.json({ error: "Invalid language or words" }, { status: 400 });
  }

  if (!pruneConfigured()) {
    return NextResponse.json({ sentences: fallbackSentences(words), source: "drill", receipt: null });
  }

  try {
    const result = await chat(buildMessages(lang.label, words), { maxTokens: 250, temperature: 0.4, feature: "practice-sentences" });
    const sentences = parseSentences(result.content, words);
    if (sentences.length === 0) {
      return NextResponse.json({ sentences: fallbackSentences(words), source: "drill", receipt: result.receipt });
    }
    return NextResponse.json({ sentences, source: "prune", model: result.model, receipt: result.receipt });
  } catch (e) {
    const status = e instanceof PruneError && e.status === 429 ? 429 : 200;
    return NextResponse.json(
      { sentences: fallbackSentences(words), source: "drill", receipt: null, note: "LLM unavailable" },
      { status },
    );
  }
}
