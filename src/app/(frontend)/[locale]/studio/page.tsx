import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { isLocale } from "@/lib/i18n";
import { getDictionary } from "@/lib/dictionary";
import { pageMetadata } from "@/lib/metadata";
import { PageHero } from "@/components/text/page-hero";
import { PillCarousel } from "@/components/motion/pill-carousel";
import { KineticText } from "@/components/text/kinetic-text";
import { listTeam, listFaqs } from "@/services/site.service";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = getDictionary(locale).studio;
  return pageMetadata({
    locale,
    path: "/studio",
    title: t.title,
    description: t.description,
  });
}

export default async function StudioPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);

  const [team, faqs] = await Promise.all([listTeam(locale), listFaqs(locale)]);

  return (
    <>
      <PageHero
        eyebrow={t.studio.eyebrow}
        title={t.studio.title}
        description={t.studio.description}
      />

      <section className="section-space">
        <div className="section-frame">
          <p className="eyebrow text-accent">{t.studio.people}</p>
          <KineticText text={t.studio.team} className="section-title mt-3" />
          {team.length === 0 ? (
            <p className="mt-8 text-muted">{t.studio.empty}</p>
          ) : (
            <div className="mt-8">
              <PillCarousel
                locale={locale}
                label={t.studio.team}
                people={team.map((person) => ({
                  id: person.id,
                  name: person.name,
                  role: person.role,
                  bio: person.bio,
                  photo: person.photo,
                }))}
              />
            </div>
          )}
        </div>
      </section>

      {faqs.length > 0 ? (
        <section className="section-space">
          <div className="section-frame">
            <KineticText text="FAQ" className="section-title" />
            <dl className="mt-8 max-w-3xl">
              {faqs.map((faq) => (
                <div key={faq.id} className="pin-feature pin-feature-soft mb-3">
                  <dt className="text-lg font-bold">{faq.question}</dt>
                  <dd className="prose-body mt-2 text-muted">{faq.answer}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      ) : null}
    </>
  );
}
