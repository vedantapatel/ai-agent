import { NextRequest, NextResponse } from "next/server";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/agent",
  "/briefing",
  "/integrations",
  "/alerts",
  "/settings",
  "/pricing",
];

export function middleware(req: NextRequest) {
  // Sign-in gate commented out for direct dashboard access.
  // Uncomment below to re-enable mandatory login redirect:
  /*
  const { pathname } = req.nextUrl;
  const isProtected = PROTECTED_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix)
  );

  if (isProtected) {
    const sessionCookie = req.cookies.get("omnisync_session")?.value;
    if (!sessionCookie || !sessionCookie.includes(".")) {
      const loginUrl = new URL("/login", req.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }
  */
  void req;
  void PROTECTED_PREFIXES;

  const res = NextResponse.next();
  res.headers.set(
    "Content-Security-Policy",
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://connect.facebook.net",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https://www.facebook.com",
      "font-src 'self' data:",
      "connect-src 'self' https://generativelanguage.googleapis.com https://*.supabase.co https://graph.facebook.com https://www.facebook.com https://connect.facebook.net",
      "frame-src 'self' https://www.facebook.com https://web.facebook.com",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; ")
  );
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
