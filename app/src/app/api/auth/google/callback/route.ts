import { NextRequest, NextResponse } from "next/server";
import { safeReturnTo } from "@/lib/return-to";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { ensureUserOAuthColumns } from "@/db/ensure-schema";
import { hashPassword, setAuthCookie, type TokenSubject } from "@/lib/auth";
import { REF_COOKIE, signupRef } from "@/lib/acquisition";
import { trackUsageEvent } from "@/lib/usage-events";

export const preferredRegion = "hnd1";

const STATE_COOKIE = "mychelin_google_oauth_state";
const GOOGLE_JWKS = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));

type GoogleTokenResponse = {
  id_token?: string;
  error?: string;
  error_description?: string;
};

type GoogleProfile = {
  sub: string;
  email: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
  iss?: string;
};

function baseUrl(request: NextRequest): string {
  const configured = process.env.NEXT_PUBLIC_BASE_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  return new URL(request.url).origin;
}

function errorRedirect(
  request: NextRequest,
  reason: string,
  options: { returnTo?: string; mode?: "signup" } = {}
): NextResponse {
  const { returnTo, mode } = options;
  const url = new URL("/login", baseUrl(request));
  if (mode) url.searchParams.set("mode", mode);
  url.searchParams.set("error", reason);
  // Keep invite/share destinations so the retry lands where the person started.
  if (returnTo && returnTo !== "/") url.searchParams.set("returnTo", returnTo);
  return NextResponse.redirect(url);
}

function parseStateCookie(
  value: string | undefined
): { state: string; returnTo: string; ageConfirmed: boolean } | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value) as { state?: unknown; returnTo?: unknown; ageConfirmed?: unknown };
    if (typeof parsed.state !== "string") return null;
    return {
      state: parsed.state,
      returnTo: (typeof parsed.returnTo === "string" && safeReturnTo(parsed.returnTo)) || "/",
      ageConfirmed: parsed.ageConfirmed === true,
    };
  } catch {
    return null;
  }
}

async function exchangeCodeForIdToken(input: {
  code: string;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}): Promise<string> {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code: input.code,
      client_id: input.clientId,
      client_secret: input.clientSecret,
      redirect_uri: input.redirectUri,
      grant_type: "authorization_code",
    }),
  });
  const body = (await response.json().catch(() => ({}))) as GoogleTokenResponse;
  if (!response.ok || !body.id_token) {
    throw new Error(body.error_description || body.error || "Google token exchange failed");
  }
  return body.id_token;
}

async function verifyGoogleIdToken(idToken: string, clientId: string): Promise<GoogleProfile> {
  const { payload } = await jwtVerify(idToken, GOOGLE_JWKS, {
    audience: clientId,
    issuer: ["https://accounts.google.com", "accounts.google.com"],
  });
  if (typeof payload.sub !== "string" || typeof payload.email !== "string") {
    throw new Error("Google profile is missing required fields");
  }
  return {
    sub: payload.sub,
    email: payload.email.toLowerCase(),
    email_verified: payload.email_verified === true,
    name: typeof payload.name === "string" ? payload.name : undefined,
    picture: typeof payload.picture === "string" ? payload.picture : undefined,
    iss: typeof payload.iss === "string" ? payload.iss : undefined,
  };
}

class AgeConfirmationRequiredError extends Error {}
class UnverifiedEmailError extends Error {}

async function findOrCreateGoogleUser(
  profile: GoogleProfile,
  ageConfirmed: boolean,
  refCookie?: string | null
): Promise<TokenSubject> {
  await ensureUserOAuthColumns();
  const now = new Date().toISOString();

  const byGoogleSub = await db.query.users.findFirst({
    where: eq(users.googleSub, profile.sub),
  });
  if (byGoogleSub) {
    return {
      id: byGoogleSub.id,
      name: byGoogleSub.name,
      email: byGoogleSub.email,
      tokenVersion: byGoogleSub.tokenVersion,
    };
  }

  const byEmail = await db.query.users.findFirst({
    where: eq(users.email, profile.email),
  });
  if (byEmail) {
    // Google has not proven this person controls the address, so it must not
    // unlock an existing account.
    if (!profile.email_verified) throw new UnverifiedEmailError();

    if (!byEmail.emailVerified) {
      // Nobody ever proved they own this address, so whoever set the password
      // may not be the person Google just verified (account pre-hijack).
      // Replace the password with an unusable random one and bump
      // token_version so every session the pre-registrant holds dies. The
      // owner can set a password again through "Forgot password".
      const passwordHash = await hashPassword(crypto.randomUUID());
      const [updated] = await db
        .update(users)
        .set({
          googleSub: profile.sub,
          authProvider: "google",
          emailVerified: true,
          passwordHash,
          tokenVersion: sql`${users.tokenVersion} + 1`,
          avatarUrl: byEmail.avatarUrl ?? profile.picture ?? null,
        })
        .where(eq(users.id, byEmail.id))
        .returning({ tokenVersion: users.tokenVersion });
      if (!updated) throw new Error("Google link: user vanished");
      return { id: byEmail.id, name: byEmail.name, email: byEmail.email, tokenVersion: updated.tokenVersion };
    }

    await db
      .update(users)
      .set({
        googleSub: profile.sub,
        authProvider: byEmail.authProvider === "password" ? "password_google" : byEmail.authProvider,
        emailVerified: true,
        avatarUrl: byEmail.avatarUrl ?? profile.picture ?? null,
      })
      .where(eq(users.id, byEmail.id));
    return { id: byEmail.id, name: byEmail.name, email: byEmail.email, tokenVersion: byEmail.tokenVersion };
  }

  // New account: only after the age confirmation on the signup form.
  if (!ageConfirmed) throw new AgeConfirmationRequiredError();

  const passwordHash = await hashPassword(crypto.randomUUID());
  const [created] = await db
    .insert(users)
    .values({
      name: profile.name || profile.email.split("@")[0] || "Mychelin cook",
      email: profile.email,
      passwordHash,
      avatarUrl: profile.picture ?? null,
      authProvider: "google",
      googleSub: profile.sub,
      emailVerified: Boolean(profile.email_verified),
      createdAt: now,
    })
    .returning();

  await trackUsageEvent({
    userId: created.id,
    eventName: "user_signed_up",
    source: "google_auth",
    properties: { provider: "google", ref: signupRef(refCookie) },
    path: "/api/auth/google/callback",
  });

  return { id: created.id, name: created.name, email: created.email, tokenVersion: created.tokenVersion };
}

export async function GET(request: NextRequest) {
  const responseState = request.nextUrl.searchParams.get("state");
  const code = request.nextUrl.searchParams.get("code");
  const error = request.nextUrl.searchParams.get("error");
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  const stateCookie = parseStateCookie(request.cookies.get(STATE_COOKIE)?.value);

  if (error) return errorRedirect(request, "google_cancelled");
  if (!clientId || !clientSecret) return errorRedirect(request, "google_not_configured");
  if (!code || !responseState || !stateCookie || responseState !== stateCookie.state) {
    return errorRedirect(request, "google_state_mismatch");
  }

  try {
    const redirectUri = baseUrl(request) + "/api/auth/google/callback";
    const idToken = await exchangeCodeForIdToken({ code, clientId, clientSecret, redirectUri });
    const profile = await verifyGoogleIdToken(idToken, clientId);
    const authUser = await findOrCreateGoogleUser(
      profile,
      stateCookie.ageConfirmed,
      request.cookies.get(REF_COOKIE)?.value
    );
    const host = request.headers.get("host") || undefined;
    await setAuthCookie(authUser, host);

    const destination = new URL(stateCookie.returnTo || "/", baseUrl(request));
    const response = NextResponse.redirect(destination);
    response.cookies.set(STATE_COOKIE, "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 0,
      path: "/",
    });
    return response;
  } catch (err) {
    if (err instanceof AgeConfirmationRequiredError) {
      return errorRedirect(request, "google_age_required", {
        mode: "signup",
        returnTo: stateCookie.returnTo,
      });
    }
    if (err instanceof UnverifiedEmailError) {
      return errorRedirect(request, "google_email_unverified", { returnTo: stateCookie.returnTo });
    }
    console.error("Google OAuth callback error:", err);
    return errorRedirect(request, "google_login_failed", { returnTo: stateCookie.returnTo });
  }
}
