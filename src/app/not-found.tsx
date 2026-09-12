import Link from "next/link";
import { headers } from "next/headers";
import { permanentRedirect, redirect } from "next/navigation";

import { findRedirect } from "@/services/admin/redirects.service";
import { logger } from "@/lib/logger";

/**
 * 404 boundary, and the place stored redirects are applied.
 *
 * Checking the redirect table here rather than in the proxy means a request for
 * a page that exists never pays for the lookup; only a miss does. Renaming a
 * published slug writes a rule into that table, so shared links keep working.
 */
export default async function NotFound() {
  const requestHeaders = await headers();
  const path = requestHeaders.get("x-nawa-path");
  const locale = requestHeaders.get("x-nawa-locale") === "ar" ? "ar" : "en";

  if (path) {
    try {
      const rule = await findRedirect(path.split("?")[0]);
      if (rule) {
        // 308/301 are permanent; anything else keeps the original URL canonical.
        if (rule.statusCode === 308 || rule.statusCode === 301) permanentRedirect(rule.destination);
        redirect(rule.destination);
      }
    } catch (error) {
      // A redirect lookup failure must still render a 404, not a 500.
      logger.warn("redirect lookup failed", { path, error });
    }
  }

  const copy =
    locale === "ar"
      ? {
          title: "الصفحة غير موجودة",
          body: "ربما تغيّر الرابط أو حُذفت الصفحة.",
          home: "العودة إلى الصفحة الرئيسية",
          explore: "تصفّح الأعمال",
        }
      : {
          title: "Page not found",
          body: "The link may have changed, or the page was removed.",
          home: "Back to the homepage",
          explore: "Browse the work",
        };

  return (
    <main className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-4 text-center">
      <p className="text-xs uppercase tracking-[.2em] text-accent">404</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-[-.02em]">{copy.title}</h1>
      <p className="mt-3 text-muted">{copy.body}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link
          href={`/${locale}`}
          className="inline-flex min-h-[44px] items-center rounded-full bg-accent px-5 text-sm text-on-accent"
        >
          {copy.home}
        </Link>
        <Link
          href={`/${locale}/explore`}
          className="inline-flex min-h-[44px] items-center rounded-full border border-line px-5 text-sm hover:border-accent"
        >
          {copy.explore}
        </Link>
      </div>
    </main>
  );
}
