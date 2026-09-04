import { notFound } from "next/navigation";
import { direction, isLocale, locales } from "@/lib/i18n";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { LocaleDocument } from "@/components/locale-document";

export function generateStaticParams() { return locales.map((locale) => ({ locale })); }

export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <div lang={locale} dir={direction(locale)}><LocaleDocument locale={locale} /><SiteHeader locale={locale} /><main>{children}</main><SiteFooter locale={locale} /></div>;
}
