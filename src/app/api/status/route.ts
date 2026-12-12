import { NextResponse } from "next/server";
import { gnaniConfigured } from "@/lib/gnani";
import { pruneConfigured } from "@/lib/prune";

export const dynamic = "force-dynamic";

/** Which live services are configured. Never returns keys or key fragments. */
export function GET() {
  return NextResponse.json({ gnani: gnaniConfigured(), prune: pruneConfigured() });
}
