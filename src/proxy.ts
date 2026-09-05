import { NextResponse, type NextRequest } from "next/server";

/**
 * Next 16 renamed `middleware` to `proxy`. It runs on the Node.js runtime.
 *
 * This is deliberately an *optimistic* check only: it looks for the presence of
 * a session cookie so an anonymous visitor gets a clean redirect instead of a
 * flash of dashboard chrome. It performs no database lookup and grants no
 * access. The real boundary is the Data Access Layer, which re-resolves the
 * session row on every request (see `src/lib/auth/dal.ts`).
 *
 * Treating a proxy check as authorisation is the classic Next.js mistake: it
 * does not run for Server Actions invoked on already-loaded pages, and a
 * forged cookie would sail past it.
 */

const PUBLIC_DASHBOARD_PATHS = [
  "/dashboard/login",
  "/dashboard/forgot-password",
  "/dashboard/reset-password",
];

const SESSION_COOKIES = [
  "authjs.session-token",
  "__Secure-authjs.session-token",
];

/** Correlates every log line for one request. */
function requestId(request: NextRequest): string {
  return request.headers.get("x-request-id") ?? crypto.randomUUID();
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const id = requestId(request);

  const isDashboard = pathname.startsWith("/dashboard");
  // The signed-out screens: reachable without a session, and skipped when one
  // already exists.
  const isPublicAuthScreen = PUBLIC_DASHBOARD_PATHS.some((path) => pathname.startsWith(path));
  const hasSessionCookie = SESSION_COOKIES.some((name) => request.cookies.has(name));

  if (isDashboard && !isPublicAuthScreen && !hasSessionCookie) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard/login";
    url.search = "";
    // Only ever round-trip a same-origin path, never a full URL, so this
    // cannot be turned into an open redirect.
    url.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(url);
  }

  // Already signed in and visiting a signed-out screen: send them onward.
  if (isPublicAuthScreen && hasSessionCookie) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }

  // Publish the locale so the root layout can put `lang`/`dir` on <html>.
  // This is what makes RTL correct for portalled UI (dialogs, dropdowns,
  // sheets), which React renders into <body> - outside any wrapper div.
  const segment = pathname.split("/")[1];
  const locale = segment === "ar" ? "ar" : "en";

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nawa-locale", locale);
  // Published so the 404 boundary can look up a stored redirect for the path
  // that missed. Doing the lookup there rather than here keeps the redirect
  // table off the hot path: only a request that would 404 pays for a query.
  requestHeaders.set("x-nawa-path", `${pathname}${search}`);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("x-request-id", id);
  return response;
}

export const config = {
  matcher: [
    // Everything except static assets and image optimisation.
    "/((?!_next/static|_next/image|favicon.ico|images/|uploads/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|woff2?)$).*)",
  ],
};
