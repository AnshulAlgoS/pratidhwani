import { NextResponse } from "next/server";

/**
 * Request guards shared by every API route.
 *  - same-origin: a browser that sends an Origin header from another site is refused (cross-site request abuse of our
 *    speech/LLM credits). Non-browser clients send no Origin and are limited by the rate limiter instead.
 *  - size: reject by Content-Length before the body is read into memory.
 */
export function guard(req: Request, maxBytes: number): NextResponse | null {
  const origin = req.headers.get("origin");
  if (origin) {
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
    let ok = false;
    try {
      ok = new URL(origin).host === host;
    } catch {
      ok = false;
    }
    if (!ok) return NextResponse.json({ error: "Cross-origin requests are not allowed" }, { status: 403 });
  }
  const len = Number(req.headers.get("content-length") ?? "0");
  if (!Number.isFinite(len) || len > maxBytes) {
    return NextResponse.json({ error: "Request too large" }, { status: 413 });
  }
  return null;
}
