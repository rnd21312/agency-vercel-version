import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { notFound } from "next/navigation";

import { isLocale } from "@/lib/i18n";
import { getDictionary } from "@/lib/dictionary";
import { pageMetadata } from "@/lib/metadata";
import { PageHero } from "@/components/text/page-hero";
import { listServices } from "@/services/site.service";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = getDictionary(locale).services;
  return pageMetadata({
    locale,
    path: "/services",
    title: t.title,
    description: t.description,
  });
}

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
      <section className="section-space">
        <div className="section-frame">
          {services.length === 0 ? (
            <p className="rounded-[var(--radius-pin-lg,32px)] bg-surface-2 p-10 text-center text-muted">
              {t.services.empty}
            </p>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {services.map((service) => (
                <li key={service.id}>
                  <Link
                    href={`/${locale}/services/${service.slug}`}
                    className="pin-tile group flex h-full flex-col"
                  >
                    <span className="relative block aspect-[4/3] w-full overflow-hidden">
                      {service.cover ? (
                        <Image
                          src={service.cover.url}
                          alt=""
                          fill
                          sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 100vw"
                          className="object-cover transition-transform duration-500 motion-safe:group-hover:scale-105"
                        />
                      ) : null}
                    </span>
                    <span className="flex flex-1 flex-col p-5">
                      <span className="text-xl font-bold leading-tight">{service.name}</span>
                      {service.summary ? (
                        <span className="prose-body mt-2 text-sm text-muted">
                          {service.summary}
                        </span>
                      ) : null}
                      <span className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-accent">
                        {t.services.deliver}
                        <ArrowUpRight className="rtl-mirror size-4" aria-hidden />
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </>
  );
}
