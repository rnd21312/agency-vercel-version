import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { isLocale } from "@/lib/i18n";
import { getDictionary } from "@/lib/dictionary";
import { EXPLORE_PAGE_SIZE, listExploreProjects, hashtagExists } from "@/lib/repos/explore";
import { ExploreGrid } from "@/components/explore/explore-grid";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  return {
    title: `#${slug}`,
    alternates: {
      canonical: `/${locale}/hashtags/${slug}`,
      languages: { en: `/en/hashtags/${slug}`, ar: `/ar/hashtags/${slug}` },
    },
  };
}

export default async function HashtagPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  if (!(await hashtagExists(slug))) notFound();

  const t = getDictionary(locale).explore;
  const page = await listExploreProjects({ locale, hashtag: slug, limit: EXPLORE_PAGE_SIZE });

  return (
    <div className="mx-auto max-w-frame px-gutter py-8 md:py-12">
      <header className="mb-6">
        <p className="eyebrow text-muted">{getDictionary(locale).explore.trendingTags}</p>
        <h1 className="section-title mt-1">#{slug}</h1>
        <p className="mt-2 text-sm text-muted">{t.resultsCount(page.items.length)}</p>
      </header>
      {page.items.length === 0 ? (
        <p className="rounded-md border border-line bg-surface p-8 text-center text-muted">
          {t.empty}
        </p>
      ) : (
        <ExploreGrid tiles={page.items} locale={locale} />
      )}
    </div>
  );
}
