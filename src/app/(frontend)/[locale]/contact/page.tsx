import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { isLocale } from "@/lib/i18n";
import { getDictionary } from "@/lib/dictionary";
import { pageMetadata } from "@/lib/metadata";
import { PageHero } from "@/components/text/page-hero";
import { ContactForm } from "@/components/forms/contact-form";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = getDictionary(locale).contact;
  return pageMetadata({
    locale,
    path: "/contact",
    title: t.title,
    description: t.description,
  });
}

export default async function ContactPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale).contact;

  // Contact details are a definition list, not a stack of paragraphs: each
  // label describes the value under it, which is exactly what <dl> encodes.
  const details = [
    {
      label: t.emailLabel,
      value: (
        <a className="block text-xl font-bold" href="mailto:hello@nawa.studio" dir="ltr">
          hello@nawa.studio
        </a>
      ),
    },
    { label: t.studiosLabel, value: <p className="text-xl font-bold">{t.studios}</p> },
    { label: t.availabilityLabel, value: <p className="text-xl font-bold">{t.availability}</p> },
  ];

  return (
    <>
      <PageHero eyebrow={t.eyebrow} title={t.title} description={t.description} />

      <section className="section-space">
        <div className="section-frame grid gap-8 lg:grid-cols-[1fr_1.6fr]">
          <aside className="pin-feature pin-feature-soft self-start">
            <dl className="space-y-8">
              {details.map((detail) => (
                <div key={detail.label}>
                  <dt className="eyebrow text-muted">{detail.label}</dt>
                  <dd className="mt-3">{detail.value}</dd>
                </div>
              ))}
            </dl>
          </aside>

          <ContactForm locale={locale} />
        </div>
      </section>
    </>
  );
}
