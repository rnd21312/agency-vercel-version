import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight } from "lucide-react";

import { isLocale } from "@/lib/i18n";
import { getDictionary } from "@/lib/dictionary";
import { PageHero } from "@/components/text/page-hero";
import { getServiceBySlug } from "@/services/site.service";
import { sanitizeRichText } from "@/lib/sanitize";
import { PROSE } from "@/lib/prose";

export const dynamic = "force-dynamic";

export default async function ServicePage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const service = await getServiceBySlug(slug, locale);
  if (!service) notFound();
  const t = getDictionary(locale);

  return (
    <>
      <PageHero eyebrow={t.services.eyebrow} title={service.name} description={service.summary} />

      {service.body ? (
        <section className="page-shell section-space">
          <div
            className={`mx-auto max-w-[68ch] ${PROSE}`}
            // Editor-authored, sanitised on write and again here on read.
            dangerouslySetInnerHTML={{ __html: sanitizeRichText(service.body) }}
          />
        </section>
      ) : null}

      <section className="pin-cta-strip">
        <div className="section-frame flex flex-wrap items-center justify-between gap-6">
          <div>
            <p className="eyebrow">{t.services.startTogether}</p>
            <h2 className="section-title mt-3 max-w-[20ch] text-balance">
              {t.services.together}
            </h2>
          </div>
          <Link href={`/${locale}/contact`} className="pin-button pin-button-primary">
            {t.nav.contact}
            <ArrowUpRight className="rtl-mirror size-4" aria-hidden />
          </Link>
        </div>
      </section>
    </>
  );
}
