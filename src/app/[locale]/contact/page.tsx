import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n";
import { PageHero } from "@/components/page-hero";
import { ContactForm } from "@/components/contact-form";

export default async function ContactPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params; if (!isLocale(locale)) notFound(); const ar = locale === "ar";
  return <><PageHero eyebrow="Connect / New business" title={ar ? "ما الذي يمكننا تحريكه معاً؟" : "What can we move together?"} description={ar ? "أخبرنا عن التحدّي والطموح. سنعود إليك بخطوة تالية واضحة خلال يومي عمل." : "Tell us about the challenge and the ambition. We’ll return with a clear next step within two working days."} /><section className="page-shell section-space"><div className="mx-auto grid max-w-[1280px] gap-8 lg:grid-cols-[1fr_1.6fr]"><aside className="pin-feature pin-feature-soft space-y-8 self-start"><div><p className="eyebrow text-muted">Email</p><a className="mt-3 block text-xl font-bold" href="mailto:hello@nawa.studio">hello@nawa.studio</a></div><div><p className="eyebrow text-muted">Studios</p><p className="mt-3 text-xl font-bold">Dubai · Riyadh · Remote</p></div><div><p className="eyebrow text-muted">Availability</p><p className="mt-3 text-xl font-bold">{ar ? "مشروعان للربع القادم" : "2 project slots next quarter"}</p></div></aside><ContactForm locale={locale} /></div></section></>;
}

