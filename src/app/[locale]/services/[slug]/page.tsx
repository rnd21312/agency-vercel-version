import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { getService, services } from "@/lib/content";
import { isLocale, locales } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { PageHero } from "@/components/page-hero";

export function generateStaticParams() { return locales.flatMap((locale) => services.map(({ slug }) => ({ locale, slug }))); }
export default async function ServicePage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params; if (!isLocale(locale)) notFound(); const service = getService(slug); if (!service) notFound();
  return <><PageHero eyebrow={`Capability / ${service.number}`} title={service.title[locale]} description={service.summary[locale]} /><section className="bg-mist px-gutter py-24 text-[#121116]"><div className="mx-auto grid max-w-frame gap-16 md:grid-cols-2"><h2 className="section-title">{locale === "ar" ? "ما الذي نُنجزه" : "What we deliver"}</h2><ol>{service.deliverables.map((item, i) => <li key={item.en} className="flex items-center gap-6 border-t border-black/20 py-6 text-2xl"><span className="text-xs opacity-50">0{i + 1}</span>{item[locale]}</li>)}</ol></div></section><section className="page-shell section-space"><div className="mx-auto max-w-frame text-center"><p className="eyebrow text-signal">Start together</p><h2 className="mx-auto mt-5 max-w-4xl text-[clamp(3rem,7vw,7rem)] leading-[.94] tracking-[-.07em]">{locale === "ar" ? "لنصنع شيئاً لا يمكن تجاهله." : "Let’s make something impossible to ignore."}</h2><Button asChild variant="signal" size="lg" className="mt-10"><Link href={`/${locale}/contact`}>{locale === "ar" ? "ابدأ مشروعاً" : "Start a project"}<ArrowUpRight className="size-4" /></Link></Button></div></section></>;
}

