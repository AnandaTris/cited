import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Route protection. In Next.js 16 this file is `proxy.ts`, not `middleware.ts`.
 *
 * This is an optimistic check and nothing more: it asks whether a session
 * cookie is present, never whether it is valid. A forged or expired cookie gets
 * past here and is then rejected by `requireUser()` on the page and by the
 * authorization checks inside each Server Function. The proxy exists so a
 * signed-out visitor gets a redirect instead of a flash of an empty app shell.
 *
 * It redirects in one direction only. The mirror rule — bounce a signed-in
 * visitor off /login — used to live here too, and it deadlocked: presence of a
 * cookie sent /login → /app, `requireUser()` found the session did not resolve
 * and sent /app → /login, and anyone holding an expired cookie hit
 * ERR_TOO_MANY_REDIRECTS on the one page that could have fixed it. A rule the
 * proxy cannot verify must not be able to contradict one the page can, so that
 * bounce now lives in the auth pages, which resolve the session for real.
 *
 * The cookie name is duplicated from `SESSION_COOKIE` in
 * src/lib/auth/session.ts on purpose — importing it would drag the Postgres
 * driver into the proxy bundle, and the proxy is documented as a place that
 * should not depend on shared application modules.
 */

const SESSION_COOKIE = "cited_session";

export function proxy(request: NextRequest): NextResponse {
  const { nextUrl } = request;
  const { pathname } = nextUrl;

  if (Boolean(request.cookies.get(SESSION_COOKIE)?.value)) return NextResponse.next();

  const login = new URL("/login", nextUrl);
  login.searchParams.set("next", `${pathname}${nextUrl.search}`);
  return NextResponse.redirect(login);
}

/**
 * Deliberately narrow: `/`, `/dashboard` (the public modelled demo), `/login`,
 * `/signup` and `/api/**` are never matched, so the proxy cannot accidentally
 * gate them. Everything matched here is protected, which is why `proxy` needs
 * no path test of its own.
 */
export const config = {
  matcher: ["/app", "/app/:path*"],
};
