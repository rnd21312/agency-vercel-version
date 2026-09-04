import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { notFound } from "next/navigation";
import { services } from "@/lib/content";
import { isLocale } from "@/lib/i18n";
import { PageHero } from "@/components/page-hero";

export default async function ServicesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params; if (!isLocale(locale)) notFound();
  return <><PageHero eyebrow="Capabilities / 01—04" title={locale === "ar" ? "نبني المعنى، ثم نجعله مرئياً." : "Make meaning. Then make it visible."} description={locale === "ar" ? "فرق متكاملة للاستراتيجية والهوية والمنتجات الرقمية والنمو، مصمّمة حول تحدّيك." : "Integrated strategy, identity, digital, and growth teams shaped around your challenge."} /><section className="page-shell pb-32"><div className="mx-auto max-w-frame">{services.map((service) => <Link key={service.slug} href={`/${locale}/services/${service.slug}`} className="group grid gap-5 border-t border-line py-9 md:grid-cols-[5rem_1fr_1fr_auto]"><span className="text-xs text-muted">{service.number}</span><h2 className="text-4xl tracking-[-.055em] md:text-6xl">{service.title[locale]}</h2><div><p className="max-w-lg text-muted">{service.summary[locale]}</p><ul className="mt-5 text-sm">{service.deliverables.map((item) => <li key={item.en}>— {item[locale]}</li>)}</ul></div><ArrowUpRight className="size-6 transition-transform group-hover:rotate-45" /></Link>)}</div></section></>;
}

