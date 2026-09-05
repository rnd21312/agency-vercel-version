import { Suspense } from "react";
import { notFound } from "next/navigation";

import { direction, isLocale, locales } from "@/lib/i18n";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { BottomNav } from "@/components/nav/bottom-nav";
import { LocaleDocument } from "@/components/locale-document";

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
    // `dir` is set here on the server so RTL is correct in the first paint;
    // LocaleDocument then mirrors lang/dir onto <html> for assistive tech.
    <div lang={locale} dir={direction(locale)} className="flex min-h-dvh flex-col">
      <LocaleDocument locale={locale} />
      <SiteHeader locale={locale} />
      <main id="main" className="pb-bottom-nav flex-1">
        {children}
      </main>
      <SiteFooter locale={locale} />
      {/* Reads searchParams to preserve Explore filters, so it needs a boundary. */}
      <Suspense fallback={null}>
        <BottomNav locale={locale} />
      </Suspense>
    </div>
  );
}
