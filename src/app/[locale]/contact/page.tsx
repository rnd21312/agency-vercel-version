import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n";
import { PageHero } from "@/components/page-hero";
import { ContactForm } from "@/components/contact-form";

export default async function ContactPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params; if (!isLocale(locale)) notFound(); const ar = locale === "ar";
  return <><PageHero eyebrow="Connect / New business" title={ar ? "ما الذي يمكننا تحريكه معاً؟" : "What can we move together?"} description={ar ? "أخبرنا عن التحدّي والطموح. سنعود إليك بخطوة تالية واضحة خلال يومي عمل." : "Tell us about the challenge and the ambition. We’ll return with a clear next step within two working days."} /><section className="page-shell pb-32"><div className="mx-auto grid max-w-frame gap-16 lg:grid-cols-[1fr_1.6fr]"><aside className="space-y-10 border-t border-line pt-6"><div><p className="eyebrow text-muted">Email</p><a className="mt-3 block text-2xl" href="mailto:hello@nawa.studio">hello@nawa.studio</a></div><div><p className="eyebrow text-muted">Studios</p><p className="mt-3 text-2xl">Dubai · Riyadh · Remote</p></div><div><p className="eyebrow text-muted">Availability</p><p className="mt-3 text-2xl">{ar ? "مشروعان للربع القادم" : "2 project slots next quarter"}</p></div></aside><ContactForm locale={locale} /></div></section></>;
}

