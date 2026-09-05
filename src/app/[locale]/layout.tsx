import { Suspense } from "react";
import { notFound } from "next/navigation";

import { isLocale, locales } from "@/lib/i18n";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { BottomNav } from "@/components/nav/bottom-nav";
import { PointerRing } from "@/components/motion/pointer-ring";
import { BackToTop } from "@/components/motion/back-to-top";

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return (
    // `lang` and `dir` live on <html> (set in the root layout from the proxy
    // header) so portalled UI inherits them too. Nothing directional here.
    // `pin-theme` applies the DESIGN.md token set to the whole public site.
    // The dashboard sits outside this subtree and keeps its own system.
    <div className="pin-theme flex min-h-dvh flex-col">
      <SiteHeader locale={locale} />
      <main id="main" className="pb-bottom-nav flex-1">
        {children}
      </main>
      <SiteFooter locale={locale} />
      {/* Enhancements only: both no-op on touch devices and under
          reduced motion, and neither can intercept a click. */}
      <PointerRing />
      <BackToTop locale={locale} />
      {/* Reads searchParams to preserve Explore filters, so it needs a boundary. */}
      <Suspense fallback={null}>
        <BottomNav locale={locale} />
      </Suspense>
    </div>
  );
}
