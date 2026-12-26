import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import { signSessionToken, verifySessionToken } from "./crypto";
import { env } from "./env";
import { getMainUser, getUserById } from "./store";
import { UserProfile } from "./types";

export const SESSION_COOKIE_NAME = "omnisync_session";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export async function createSessionCookie(userId: string, email: string) {
  const token = signSessionToken({
    userId,
    email,
    exp: Date.now() + SESSION_TTL_MS,
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.isProd,
    path: "/",
    maxAge: SESSION_TTL_MS / 1000,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getCurrentUser(): Promise<UserProfile | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    const payload = verifySessionToken(token);
    if (payload) {
      const user = getUserById(payload.userId);
      if (user) return user;
    }
  }
  // Sign-in bypassed for direct dashboard access: default to Main Account
  return getMainUser();
}

export function verifyCsrfOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (!origin) return true; // Same-origin non-browser or server calls
  try {
    const originHost = new URL(origin).host;
    return originHost === host;
  } catch {
    return false;
  }
}

export function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "127.0.0.1";
}
