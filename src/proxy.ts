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
  const isLogin = pathname.startsWith("/dashboard/login");
  const hasSessionCookie = SESSION_COOKIES.some((name) => request.cookies.has(name));

  if (isDashboard && !isLogin && !hasSessionCookie) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard/login";
    url.search = "";
    // Only ever round-trip a same-origin path, never a full URL, so this
    // cannot be turned into an open redirect.
    url.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(url);
  }

  // Already signed in and visiting the login screen: send them onward.
  if (isLogin && hasSessionCookie) {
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
