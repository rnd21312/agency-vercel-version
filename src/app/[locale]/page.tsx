import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { notFound } from "next/navigation";
import { copy, insights, projects, services } from "@/lib/content";
import { isLocale } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { MotionReveal } from "@/components/motion-reveal";
import { ProjectCard } from "@/components/project-card";

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = copy[locale];
  return <>
    <section className="relative min-h-screen overflow-hidden bg-mist px-gutter pb-10 pt-32 text-ink">
      <div className="mx-auto flex min-h-[calc(100vh-10rem)] max-w-frame flex-col justify-between">
        <div className="relative z-10"><p className="eyebrow mb-7">Independent creative studio · 2026</p><h1 className="display max-w-[13ch] text-balance">{t.hero}</h1></div>
        <div className="relative z-10 mt-16 flex flex-col items-start justify-between gap-8 border-t border-ink/20 pt-6 md:flex-row md:items-end"><p className="max-w-xl text-lg leading-relaxed md:text-xl">{t.intro}</p><Button asChild size="lg"><Link href={`/${locale}/contact`}>{t.nav.contact}<ArrowUpRight className="size-4" /></Link></Button></div>
        <div aria-hidden className="absolute -right-[7vw] top-[18%] size-[clamp(16rem,40vw,40rem)] rounded-[44%_56%_62%_38%] bg-signal/90 blur-[1px]" style={{ animation: "drift 11s ease-in-out infinite" }} /><div className="absolute bottom-8 left-1/2 hidden -translate-x-1/2 md:block"><ArrowDown className="size-5 animate-bounce" /></div>
      </div>
    </section>

    <section className="page-shell section-space"><div className="mx-auto max-w-frame"><div className="mb-14 flex items-end justify-between"><MotionReveal><p className="eyebrow text-signal">01 / {t.selected}</p><h2 className="section-title mt-5">{t.selected}</h2></MotionReveal><Link className="hidden border-b border-ink pb-1 text-sm md:block" href={`/${locale}/work`}>{t.allWork}</Link></div><div className="grid gap-x-6 gap-y-16 md:grid-cols-2">{projects.map((project, index) => <ProjectCard key={project.slug} locale={locale} project={project} priority={index < 2} />)}</div></div></section>

    <section className="bg-ink px-gutter py-24 text-canvas dark:bg-[#08080a]"><div className="mx-auto max-w-frame"><MotionReveal><p className="eyebrow text-signal">02 / {t.capabilities}</p><h2 className="section-title mt-5 max-w-5xl">{locale === "ar" ? "من الفكرة الأولى إلى تجربة لا تُنسى." : "From first thought to unforgettable experience."}</h2></MotionReveal><div className="mt-20">{services.map((service) => <Link key={service.slug} href={`/${locale}/services/${service.slug}`} className="group grid gap-4 border-t border-canvas/20 py-6 md:grid-cols-[4rem_1fr_1fr_auto] md:items-center"><span className="text-xs text-canvas/45">{service.number}</span><h3 className="text-3xl tracking-[-.04em] md:text-5xl">{service.title[locale]}</h3><p className="max-w-md text-sm text-canvas/60">{service.summary[locale]}</p><ArrowUpRight className="size-5 transition group-hover:rotate-45" /></Link>)}</div></div></section>

    <section className="overflow-hidden bg-acid py-14 text-[#121116]"><p className="eyebrow px-gutter">03 / {t.clients}</p><div className="marquee-track mt-8 flex w-max items-center gap-12 text-[clamp(3rem,7vw,7rem)] font-medium tracking-[-.06em]" style={{ animation: "marquee 24s linear infinite" }}>{["Qamar", "Mira", "Orbit", "Sahra", "Kite", "Juniper", "Qamar", "Mira", "Orbit", "Sahra", "Kite", "Juniper"].map((client, i) => <span key={`${client}-${i}`} className="flex items-center gap-12"><span>{client}</span><span className="text-signal">●</span></span>)}</div></section>

    <section className="page-shell section-space"><div className="mx-auto max-w-frame"><div className="flex items-end justify-between"><MotionReveal><p className="eyebrow text-signal">04 / Journal</p><h2 className="section-title mt-5">{t.insights}</h2></MotionReveal><Link className="hidden border-b border-ink pb-1 text-sm md:block" href={`/${locale}/insights`}>{t.allInsights}</Link></div><div className="mt-16 grid gap-6 lg:grid-cols-3">{insights.map((item) => <MotionReveal key={item.slug}><Link href={`/${locale}/insights/${item.slug}`} className="group block border-t border-line pt-4"><div className="relative aspect-[5/3] overflow-hidden rounded-media"><Image src={item.image} alt="" fill sizes="(min-width: 1024px) 33vw, 100vw" className="object-cover transition duration-700 group-hover:scale-105" /></div><p className="mt-5 text-xs text-muted">{item.category[locale]} · {item.minutes} min</p><h3 className="mt-3 text-2xl font-medium tracking-[-.04em]">{item.title[locale]}</h3></Link></MotionReveal>)}</div></div></section>
  </>;
}

