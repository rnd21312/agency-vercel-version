import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { notFound } from "next/navigation";
import { insights } from "@/lib/content";
import { isLocale } from "@/lib/i18n";
import { PageHero } from "@/components/page-hero";

export default async function InsightsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params; if (!isLocale(locale)) notFound();
  return <><PageHero eyebrow="Journal / Ideas in motion" title={locale === "ar" ? "نفكّر علناً." : "Thinking, out loud."} description={locale === "ar" ? "ملاحظات عملية حول العلامات والثقافة والمنتجات الرقمية والعمل الإبداعي." : "Practical notes on brands, culture, digital products, and the work behind the work."} /><section className="page-shell pb-32"><div className="mx-auto max-w-frame">{insights.map((item, i) => <Link key={item.slug} href={`/${locale}/insights/${item.slug}`} className="group grid gap-6 border-t border-line py-7 md:grid-cols-[3rem_1.5fr_1fr_auto] md:items-center"><span className="text-xs text-muted">0{i + 1}</span><div><p className="mb-2 text-xs text-muted">{item.category[locale]} · {item.minutes} min</p><h2 className="text-3xl tracking-[-.045em] md:text-5xl">{item.title[locale]}</h2></div><div className="relative hidden aspect-[5/3] overflow-hidden rounded-media md:block"><Image src={item.image} alt="" fill sizes="25vw" className="object-cover transition duration-700 group-hover:scale-105" /></div><ArrowUpRight className="size-5 transition group-hover:rotate-45" /></Link>)}</div></section></>;
}

