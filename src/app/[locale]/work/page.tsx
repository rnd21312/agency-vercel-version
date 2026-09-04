import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n";
import { projects } from "@/lib/content";
import { PageHero } from "@/components/page-hero";
import { ProjectCard } from "@/components/project-card";

export const metadata: Metadata = { title: "Selected work", description: "Brand, product, and digital work by Nawa Studio." };

export default async function WorkPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params; if (!isLocale(locale)) notFound();
  return <><PageHero eyebrow="Portfolio / 01—04" title={locale === "ar" ? "أعمال تغيّر نظرة الناس." : "Work that shifts perception."} description={locale === "ar" ? "نحوّل لحظات التحوّل إلى علامات وتجارب واضحة ومميّزة وقابلة للنمو." : "We turn moments of change into brands and experiences that are clear, distinct, and ready to scale."} /><section className="page-shell pb-32"><div className="mx-auto grid max-w-frame gap-x-6 gap-y-16 md:grid-cols-2">{projects.map((project, i) => <ProjectCard key={project.slug} project={project} locale={locale} priority={i < 2} />)}</div></section></>;
}

