import { NextResponse } from "next/server";
import { isLandingPage, sanitizeRef } from "@/lib/acquisition";
import { trackUsageEvent } from "@/lib/usage-events";

export const runtime = "edge";
export const preferredRegion = "hnd1";

// Called by the middleware (once per browser per 24h) to record an anonymous
// landing_viewed event. Stores only the sanitized ref and a coarse page bucket:
// no URL, query string, IP or user agent.
export async function POST(request: Request) {
  let body: { ref?: unknown; page?: unknown } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return new NextResponse(null, { status: 204 });
  }
  const ref = sanitizeRef(body.ref);
  const page = isLandingPage(body.page) ? body.page : "other";
  if (ref) {
    await trackUsageEvent({
      userId: null,
      eventName: "landing_viewed",
      source: "acquisition",
      properties: { ref, page },
    });
  }
  return new NextResponse(null, { status: 204, headers: { "cache-control": "no-store" } });
}
