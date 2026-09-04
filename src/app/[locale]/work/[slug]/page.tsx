import Image from "next/image";
import { notFound } from "next/navigation";
import { projects, getProject } from "@/lib/content";
import { isLocale, locales } from "@/lib/i18n";
import { MotionReveal } from "@/components/motion-reveal";

export function generateStaticParams() { return locales.flatMap((locale) => projects.map(({ slug }) => ({ locale, slug }))); }

export default async function CaseStudyPage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params; if (!isLocale(locale)) notFound(); const project = getProject(slug); if (!project) notFound();
  return <article>
    <header className="px-gutter pb-16 pt-40"><div className="mx-auto max-w-frame"><p className="eyebrow text-signal">{project.category[locale]} · {project.year}</p><h1 className="display mt-6 max-w-[12ch]">{project.title[locale]}</h1><div className="mt-12 grid gap-8 border-t border-line pt-6 md:grid-cols-2"><p className="text-sm text-muted">Client<br /><span className="text-ink">{project.client}</span></p><p className="max-w-xl text-xl leading-relaxed">{project.summary[locale]}</p></div></div></header>
    <div className="relative aspect-[16/9] w-full"><Image src={project.image} alt={`${project.client} project`} fill priority sizes="100vw" className="object-cover" /></div>
    <section className="page-shell section-space"><div className="mx-auto grid max-w-frame gap-14 md:grid-cols-[1fr_2fr]"><div><p className="eyebrow text-signal">Scope</p><ul className="mt-5 space-y-2 text-lg">{project.services.map((service) => <li key={service.en}>{service[locale]}</li>)}</ul></div><MotionReveal><h2 className="section-title max-w-[13ch]">{locale === "ar" ? "حوّلنا الجوهر إلى نظام يتحرّك." : "We turned the essential into a system that moves."}</h2><p className="mt-10 max-w-xl text-lg leading-relaxed text-muted">{locale === "ar" ? "هذا نموذج توضيحي لدراسة حالة. من لوحة التحكم يمكن لفريقك استبدال النص والصور والنتائج وبناء تسلسل تحريري خاص بكل مشروع." : "This is a demonstration case study. Your team can replace the narrative, imagery, outcomes, and editorial sequence for each project from the CMS."}</p></MotionReveal></div></section>
    <section className="grid gap-3 px-gutter pb-32 md:grid-cols-2"><div className="min-h-[55vw] rounded-media" style={{ background: project.color }} /><div className="relative min-h-[55vw] overflow-hidden rounded-media"><Image src={project.image} alt="" fill sizes="50vw" className="object-cover scale-125" /></div></section>
  </article>;
}

