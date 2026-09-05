import Image from "next/image";
import { notFound } from "next/navigation";
import { team } from "@/lib/content";
import { isLocale } from "@/lib/i18n";
import { PageHero } from "@/components/page-hero";
import { MotionReveal } from "@/components/motion-reveal";

export default async function StudioPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params; if (!isLocale(locale)) notFound();
  return <><PageHero eyebrow="Studio / People & principles" title={locale === "ar" ? "صغيرون بالقصد. كبار بالطموح." : "Small by design. Big in ambition."} description={locale === "ar" ? "نوى فريق مستقل عابر للتخصصات، يجمع الاستراتيجية والثقافة والتصميم والتقنية حول طاولة واحدة." : "Nawa is an independent, cross-disciplinary team bringing strategy, culture, design, and technology to one table."} /><section className="bg-brand px-gutter py-24 text-on-brand"><div className="mx-auto grid max-w-frame gap-12 md:grid-cols-3">{[["01", "Listen before drawing", "نصغي قبل أن نرسم"], ["02", "Clarity over spectacle", "الوضوح قبل الاستعراض"], ["03", "Make systems, not moments", "نبني أنظمة لا لحظات"]].map(([n, en, ar]) => <MotionReveal key={n}><p className="text-xs text-signal">{n}</p><h2 className="mt-14 border-t border-on-brand/20 pt-5 text-3xl">{locale === "ar" ? ar : en}</h2></MotionReveal>)}</div></section><section className="page-shell section-space"><div className="mx-auto max-w-frame"><p className="eyebrow text-signal">The people</p><h2 className="section-title mt-5">{locale === "ar" ? "الفريق الأساسي" : "Core team"}</h2><div className="mt-16 grid grid-cols-2 gap-x-4 gap-y-12 lg:grid-cols-4">{team.map((person) => <div key={person.name}><div className="relative aspect-[3/4] overflow-hidden rounded-media bg-mist"><Image src={person.image} alt={person.name} fill sizes="(min-width: 1024px) 25vw, 50vw" className="object-cover grayscale transition duration-700 hover:grayscale-0" /></div><h3 className="mt-4 text-xl">{person.name}</h3><p className="text-sm text-muted">{person.role[locale]}</p></div>)}</div></div></section></>;
}

