import Image from "next/image";
import { notFound } from "next/navigation";

import { isLocale } from "@/lib/i18n";
import { getDictionary } from "@/lib/dictionary";
import { PageHero } from "@/components/page-hero";
import { MotionReveal } from "@/components/motion-reveal";
import { listTeam, listFaqs } from "@/lib/repos/site";

export const dynamic = "force-dynamic";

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

      <section className="page-shell section-space">
        <div className="mx-auto max-w-[1280px]">
          <p className="eyebrow text-accent">{t.studio.people}</p>
          <h2 className="section-title mt-3">{t.studio.team}</h2>
          {team.length === 0 ? (
            <p className="mt-8 text-muted">{t.studio.empty}</p>
          ) : (
            <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
              {team.map((person) => (
                <MotionReveal key={person.id}>
                  <div className="relative aspect-[3/4] overflow-hidden rounded-[var(--radius-pin,16px)] bg-surface-2">
                    {person.photo ? (
                      <Image
                        src={person.photo.url}
                        alt={person.photo.alt || person.name}
                        fill
                        sizes="(min-width: 1024px) 25vw, 50vw"
                        className="object-cover transition-transform duration-500 motion-safe:hover:scale-105"
                      />
                    ) : null}
                  </div>
                  <h3 className="mt-4 text-lg font-bold">{person.name}</h3>
                  <p className="text-sm text-muted">{person.role}</p>
                </MotionReveal>
              ))}
            </div>
          )}
        </div>
      </section>

      {faqs.length > 0 ? (
        <section className="page-shell section-space">
          <div className="mx-auto max-w-[1280px]">
            <h2 className="section-title">FAQ</h2>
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
