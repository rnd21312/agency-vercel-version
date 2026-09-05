import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { notFound } from "next/navigation";

import { isLocale } from "@/lib/i18n";
import { getDictionary } from "@/lib/dictionary";
import { PageHero } from "@/components/page-hero";
import { listServices } from "@/lib/repos/site";

export const dynamic = "force-dynamic";

export default async function ServicesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);
  const services = await listServices(locale);

  return (
    <>
      <PageHero
        eyebrow={t.services.eyebrow}
        title={t.services.title}
        description={t.services.description}
      />
      <section className="page-shell pb-32">
        <div className="mx-auto max-w-frame">
          {services.length === 0 ? (
            <p className="text-muted">{t.services.empty}</p>
          ) : (
            services.map((service, index) => (
              <Link
                key={service.id}
                href={`/${locale}/services/${service.slug}`}
                className="group grid gap-5 border-t border-line py-9 md:grid-cols-[5rem_1fr_1fr_auto]"
              >
                <span className="text-xs text-muted">{String(index + 1).padStart(2, "0")}</span>
                <h2 className="text-4xl tracking-[-.055em] md:text-6xl">{service.name}</h2>
                <p className="max-w-lg text-muted">{service.summary}</p>
                <ArrowUpRight
                  className="size-6 transition-transform group-hover:rotate-45"
                  aria-hidden
                />
              </Link>
            ))
          )}
        </div>
      </section>
    </>
  );
}
