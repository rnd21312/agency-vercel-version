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
        <div className="mx-auto max-w-frame">
          <p className="eyebrow text-accent">{t.studio.people}</p>
          <h2 className="section-title mt-5">{t.studio.team}</h2>
          {team.length === 0 ? (
            <p className="mt-8 text-muted">{t.studio.empty}</p>
          ) : (
            <div className="mt-16 grid grid-cols-2 gap-x-4 gap-y-12 lg:grid-cols-4">
              {team.map((person) => (
                <MotionReveal key={person.id}>
                  <div className="relative aspect-[3/4] overflow-hidden rounded-media bg-surface-2">
                    {person.photo ? (
                      <Image
                        src={person.photo.url}
                        alt={person.photo.alt || person.name}
                        fill
                        sizes="(min-width: 1024px) 25vw, 50vw"
                        className="object-cover grayscale transition duration-700 hover:grayscale-0"
                      />
                    ) : null}
                  </div>
                  <h3 className="mt-4 text-xl">{person.name}</h3>
                  <p className="text-sm text-muted">{person.role}</p>
                </MotionReveal>
              ))}
            </div>
          )}
        </div>
      </section>

      {faqs.length > 0 ? (
        <section className="page-shell pb-32">
          <div className="mx-auto max-w-frame">
            <h2 className="section-title">FAQ</h2>
            <dl className="mt-10 max-w-3xl">
              {faqs.map((faq) => (
                <div key={faq.id} className="border-t border-line py-6">
                  <dt className="text-xl">{faq.question}</dt>
                  <dd className="mt-2 text-muted">{faq.answer}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      ) : null}
    </>
  );
}
