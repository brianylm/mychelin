import { NextResponse } from "next/server";
import type { NextFetchEvent, NextRequest } from "next/server";
import {
  LANDING_SEEN_COOKIE,
  LANDING_SEEN_MAX_AGE_SECONDS,
  REF_COOKIE,
  REF_MAX_AGE_SECONDS,
  resolveAcquisition,
} from "@/lib/acquisition";

function routeRequest(request: NextRequest): NextResponse {
  const host = request.headers.get("host") || "";
  const url = request.nextUrl.clone();

  // App subdomain: rewrite root to /app internally
  // Future-proof: when app.mychelin.sg is configured, this will work
  if (host.startsWith("app.")) {
    if (url.pathname === "/") {
      url.pathname = "/app";
      return NextResponse.rewrite(url);
    }
    return NextResponse.next();
  }

  // FUTURE: when custom subdomain is configured, uncomment to redirect
  // /app on main domain → app subdomain
  // if (url.pathname === "/app") {
  //   const appUrl = new URL("/", `${url.protocol}//app.${host}`);
  //   return NextResponse.redirect(appUrl);
  // }

  return NextResponse.next();
}

// First-touch acquisition: remember which link brought the visitor (mych_ref)
// and record at most one anonymous landing_viewed per browser per 24h.
// Never throws: attribution must not affect routing or auth.
function attachAcquisition(request: NextRequest, response: NextResponse, event: NextFetchEvent) {
  try {
    if (request.method !== "GET") return;
    const prefetch =
      request.headers.has("next-router-prefetch") || request.headers.get("purpose") === "prefetch";
    if (prefetch) return;

    const resolved = resolveAcquisition({
      pathname: request.nextUrl.pathname,
      searchParams: request.nextUrl.searchParams,
      existingRefCookie: request.cookies.get(REF_COOKIE)?.value,
    });
    if (!resolved.ref) return;

    const secure = process.env.NODE_ENV === "production";
    if (resolved.newRefCookie) {
      response.cookies.set(REF_COOKIE, resolved.newRefCookie, {
        maxAge: REF_MAX_AGE_SECONDS,
        path: "/",
        sameSite: "lax",
        secure,
        httpOnly: true,
      });
    }

    if (request.cookies.has(LANDING_SEEN_COOKIE)) return;
    response.cookies.set(LANDING_SEEN_COOKIE, "1", {
      maxAge: LANDING_SEEN_MAX_AGE_SECONDS,
      path: "/",
      sameSite: "lax",
      secure,
      httpOnly: true,
    });
    // The DB client stays out of the edge middleware bundle: a tiny edge route records the event.
    event.waitUntil(
      fetch(new URL("/api/acquisition/landing", request.nextUrl.origin), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ref: resolved.ref, page: resolved.page }),
      }).catch(() => undefined)
    );
  } catch {
    // ignore
  }
}

export function middleware(request: NextRequest, event: NextFetchEvent) {
  const response = routeRequest(request);
  attachAcquisition(request, response, event);
  return response;
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|icons|images|manifest.json).*)",
  ],
};
