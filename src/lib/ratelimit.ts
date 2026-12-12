/**
 * Tiny in-memory fixed-window limiter. Good enough to stop a loop from burning
 * speech/LLM credits; a shared store (Redis) would be needed across instances.
 */
const hits = new Map<string, { count: number; reset: number }>();

export function allow(key: string, limit = 40, windowMs = 60_000): boolean {
  const now = Date.now();
  const entry = hits.get(key);
  if (!entry || entry.reset < now) {
    hits.set(key, { count: 1, reset: now + windowMs });
    if (hits.size > 5_000) {
      for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
    }
    return true;
  }
  entry.count += 1;
  return entry.count <= limit;
}

export function clientKey(req: Request, route: string): string {
  const fwd = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return `${route}:${fwd || "local"}`;
}
