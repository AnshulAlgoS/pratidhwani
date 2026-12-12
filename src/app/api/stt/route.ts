import { NextResponse } from "next/server";
import { GnaniError, gnaniConfigured, isGnaniLang, transcribe } from "@/lib/gnani";
import { guard } from "@/lib/guard";
import { allow, clientKey } from "@/lib/ratelimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BYTES = 2 * 1024 * 1024; // ~60 s of 16 kHz mono WAV; Gnani's REST limit is 30 s

function looksLikeWav(buf: ArrayBuffer): boolean {
  const b = new Uint8Array(buf.slice(0, 12));
  const tag = (o: number) => String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]);
  return b.length === 12 && tag(0) === "RIFF" && tag(8) === "WAVE";
}

export async function POST(req: Request) {
  const blocked = guard(req, 2101248);
  if (blocked) return blocked;
  if (!allow(clientKey(req, "stt"))) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }
  if (!gnaniConfigured()) {
    return NextResponse.json({ error: "Speech service not configured", configured: false }, { status: 503 });
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Expected multipart form data" }, { status: 400 });
  }
  const language = String(form.get("language") ?? "");
  const audio = form.get("audio");
  if (!isGnaniLang(language)) {
    return NextResponse.json({ error: "Unsupported language" }, { status: 400 });
  }
  if (!(audio instanceof Blob) || audio.size === 0 || audio.size > MAX_BYTES) {
    return NextResponse.json({ error: "Audio missing or too large" }, { status: 400 });
  }
  const bytes = await audio.arrayBuffer();
  if (!looksLikeWav(bytes)) {
    return NextResponse.json({ error: "Audio must be 16 kHz mono WAV" }, { status: 415 });
  }

  try {
    // Audio is forwarded and dropped: nothing is stored or logged.
    const result = await transcribe(new Blob([bytes], { type: "audio/wav" }), language);
    return NextResponse.json(result);
  } catch (e) {
    if (e instanceof GnaniError) {
      console.error("stt upstream error", e.status);
      return NextResponse.json({ error: "Could not transcribe the recording" }, { status: e.status === 429 ? 429 : 502 });
    }
    return NextResponse.json({ error: "Speech service unavailable" }, { status: 502 });
  }
}
