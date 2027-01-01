// First-touch acquisition refs. Pure helpers, safe on the edge runtime.
// A ref is a campaign label (for example "reddit-r-cooking"), never personal data.

export const REF_COOKIE = "mych_ref";
export const LANDING_SEEN_COOKIE = "mych_lv";
export const REF_MAX_AGE_SECONDS = 90 * 24 * 60 * 60;
export const LANDING_SEEN_MAX_AGE_SECONDS = 24 * 60 * 60;
export const MAX_REF_LENGTH = 40;
export const DIRECT_REF = "direct";

export type LandingPage = "home" | "shared" | "join" | "login" | "other";
export const LANDING_PAGES: readonly LandingPage[] = ["home", "shared", "join", "login", "other"];

/** Lowercase, keep only [a-z0-9-], cap at 40 chars. Returns null when nothing is left. */
export function sanitizeRef(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const cleaned = value.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, MAX_REF_LENGTH);
  return cleaned || null;
}

/** ref param first, then utm_source (+ utm_campaign). */
export function refFromSearchParams(params: URLSearchParams): string | null {
  const direct = sanitizeRef(params.get("ref"));
  if (direct) return direct;
  const source = sanitizeRef(params.get("utm_source"));
  if (!source) return null;
  const campaign = sanitizeRef(params.get("utm_campaign"));
  return sanitizeRef(campaign ? `${source}-${campaign}` : source);
}

export function landingPageBucket(pathname: string): LandingPage {
  if (pathname === "/") return "home";
  if (pathname === "/shared" || pathname.startsWith("/shared/")) return "shared";
  if (pathname === "/join" || pathname.startsWith("/join/")) return "join";
  if (pathname === "/login") return "login";
  return "other";
}

export function isLandingPage(value: unknown): value is LandingPage {
  return typeof value === "string" && (LANDING_PAGES as readonly string[]).includes(value);
}

export interface ResolvedAcquisition {
  /** Effective ref for this request (existing cookie wins), or null. */
  ref: string | null;
  /** Set only when a new mych_ref cookie must be written (first touch). */
  newRefCookie: string | null;
  page: LandingPage;
}

export function resolveAcquisition(input: {
  pathname: string;
  searchParams: URLSearchParams;
  existingRefCookie?: string | null;
}): ResolvedAcquisition {
  const page = landingPageBucket(input.pathname);
  const existing = sanitizeRef(input.existingRefCookie);
  if (existing) return { ref: existing, newRefCookie: null, page };
  const fromParams = refFromSearchParams(input.searchParams);
  const ref = fromParams ?? (page === "shared" ? "share" : page === "join" ? "join" : null);
  return { ref, newRefCookie: ref, page };
}

/** Ref for a signup event: the first-touch cookie, or "direct". */
export function signupRef(cookieValue: string | null | undefined): string {
  return sanitizeRef(cookieValue) ?? DIRECT_REF;
}
