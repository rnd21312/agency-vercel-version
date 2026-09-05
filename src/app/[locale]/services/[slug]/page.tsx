import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight } from "lucide-react";

import { isLocale } from "@/lib/i18n";
import { getDictionary } from "@/lib/dictionary";
import { Button } from "@/components/ui/button";
import { PageHero } from "@/components/page-hero";
import { getServiceBySlug } from "@/lib/repos/site";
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
        <section className="page-shell pb-16">
          <div
            className={`mx-auto ${PROSE}`}
            // Editor-authored, sanitised on write and again here on read.
            dangerouslySetInnerHTML={{ __html: sanitizeRichText(service.body) }}
          />
        </section>
      ) : null}

      <section className="page-shell section-space">
        <div className="mx-auto max-w-frame text-center">
          <p className="eyebrow text-accent">{t.services.startTogether}</p>
          <h2 className="mx-auto mt-5 max-w-4xl text-[clamp(3rem,7vw,7rem)] leading-[.94] tracking-[-.07em]">
            {t.services.together}
          </h2>
          <Button asChild variant="signal" size="lg" className="mt-10">
            <Link href={`/${locale}/contact`}>
              {t.nav.contact}
              <ArrowUpRight className="size-4" aria-hidden />
            </Link>
          </Button>
        </div>
      </section>
    </>
  );
}
