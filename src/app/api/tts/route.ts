import { NextResponse } from "next/server";
import { GnaniError, gnaniConfigured, isGnaniLang, speak } from "@/lib/gnani";
import { allow, clientKey } from "@/lib/ratelimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!allow(clientKey(req, "tts"))) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }
  if (!gnaniConfigured()) {
    return NextResponse.json({ error: "Speech service not configured", configured: false }, { status: 503 });
  }

  const body = (await req.json().catch(() => null)) as { text?: unknown; language?: unknown } | null;
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  const language = typeof body?.language === "string" ? body.language : "";
  if (!text || text.length > 300 || !isGnaniLang(language)) {
    return NextResponse.json({ error: "Invalid text or language" }, { status: 400 });
  }

  try {
    const { audio, contentType } = await speak(text, language);
    return new Response(audio, { headers: { "Content-Type": contentType, "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof GnaniError) {
      return NextResponse.json({ error: e.message }, { status: e.status >= 400 && e.status < 600 ? e.status : 502 });
    }
    return NextResponse.json({ error: "Speech service unavailable" }, { status: 502 });
  }
}
