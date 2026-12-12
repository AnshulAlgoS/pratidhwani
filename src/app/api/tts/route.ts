import { NextResponse } from "next/server";
import { GnaniError, gnaniConfigured, speak, type GnaniLang } from "@/lib/gnani";
import { isTtsLang } from "@/lib/gnani-langs";
import { guard } from "@/lib/guard";
import { allow, clientKey } from "@/lib/ratelimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const blocked = guard(req, 2048);
  if (blocked) return blocked;
  if (!allow(clientKey(req, "tts"))) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }
  if (!gnaniConfigured()) {
    return NextResponse.json({ error: "Speech service not configured", configured: false }, { status: 503 });
  }

  const body = (await req.json().catch(() => null)) as { text?: unknown; language?: unknown } | null;
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  const language = typeof body?.language === "string" ? body.language : "";
  if (!text || text.length > 300 || !isTtsLang(language)) {
    return NextResponse.json({ error: "Invalid text or language" }, { status: 400 });
  }

  try {
    const { audio, contentType } = await speak(text, language as GnaniLang | "or-IN");
    return new Response(audio, { headers: { "Content-Type": contentType, "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof GnaniError) {
      console.error("tts upstream error", e.status);
      return NextResponse.json({ error: "Speech service unavailable" }, { status: e.status === 429 ? 429 : 502 });
    }
    return NextResponse.json({ error: "Speech service unavailable" }, { status: 502 });
  }
}
