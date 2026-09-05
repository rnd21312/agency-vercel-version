import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { isLocale, type Locale } from "@/lib/i18n";
import { getDictionary } from "@/lib/dictionary";
import {
  EXPLORE_PAGE_SIZE,
  listExploreFacets,
  listExploreProjects,
  listTrendingHashtags,
  parseSort,
} from "@/lib/repos/explore";
import { ExploreGrid, ExploreGridSkeleton } from "@/components/explore/explore-grid";
import { ExploreSearch } from "@/components/explore/explore-search";
import { ExploreControls } from "@/components/explore/explore-controls";
import { LoadMore } from "@/components/explore/load-more";

/**
 * Explore is the portfolio's front door.
 *
 * A server component: the grid, the facets and the first page of results are
 * all rendered on the server, so the visitor gets real content in the first
 * paint and search engines see the work. Only the search field, the filter
 * chips and the pagination control are client components.
 */
export const dynamic = "force-dynamic";

type SearchParams = {
  q?: string;
  tag?: string;
  hashtag?: string;
  service?: string;
  sort?: string;
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = getDictionary(locale).explore;
  return {
    title: t.title,
    description: t.intro,
    alternates: {
      canonical: `/${locale}/explore`,
      languages: { en: "/en/explore", ar: "/ar/explore" },
    },
  };
}

export default async function ExplorePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const query = await searchParams;
  const t = getDictionary(locale).explore;

  const filters = {
    locale: locale as Locale,
    q: query.q,
    tag: query.tag,
    hashtag: query.hashtag,
    service: query.service,
    sort: parseSort(query.sort),
    limit: EXPLORE_PAGE_SIZE,
  };

  const [page, facets, trendingHashtags] = await Promise.all([
    listExploreProjects(filters),
    listExploreFacets(locale),
    listTrendingHashtags(10),
  ]);

  return (
    <div className="mx-auto max-w-frame px-gutter py-8 md:py-12">
      <header className="mb-6">
        <h1 className="section-title">{t.title}</h1>
        <p className="mt-2 max-w-prose text-muted">{t.intro}</p>
      </header>

      <div className="mb-5 max-w-xl">
        <Suspense fallback={<div className="skeleton h-12 rounded-md" />}>
          <ExploreSearch locale={locale} />
        </Suspense>
      </div>

      <div className="mb-6">
        <Suspense fallback={<div className="skeleton h-10 rounded-md" />}>
          <ExploreControls
            locale={locale}
            tags={facets.tags}
            services={facets.services}
            resultCount={page.items.length}
          />
        </Suspense>
      </div>

      {page.items.length === 0 ? (
        <div className="rounded-md border border-line bg-surface p-8 text-center">
          <p className="text-lg">{t.empty}</p>
          <p className="mt-1 text-sm text-muted">{t.emptyHint}</p>

          {trendingHashtags.length > 0 ? (
            <ul className="mt-5 flex flex-wrap justify-center gap-2">
              {trendingHashtags.map((hashtag) => (
                <li key={hashtag.slug}>
                  <Link
                    href={`/${locale}/hashtags/${hashtag.slug}`}
                    className="inline-flex min-h-[36px] items-center rounded-full border border-line px-3 text-xs text-muted hover:text-ink"
                  >
                    #{hashtag.label}
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : (
        <>
          <ExploreGrid tiles={page.items} locale={locale} />
          <Suspense fallback={null}>
            <LoadMore
              locale={locale}
              initialCursor={page.nextCursor}
              initialCount={page.items.length}
            />
          </Suspense>
        </>
      )}

      {trendingHashtags.length > 0 && page.items.length > 0 ? (
        <section className="mt-12 border-t border-line pt-6">
          <h2 className="mb-3 text-xs uppercase tracking-[.14em] text-muted">{t.trendingTags}</h2>
          <ul className="flex flex-wrap gap-2">
            {trendingHashtags.map((hashtag) => (
              <li key={hashtag.slug}>
                <Link
                  href={`/${locale}/hashtags/${hashtag.slug}`}
                  className="inline-flex min-h-[36px] items-center rounded-full border border-line px-3 text-xs text-muted transition-colors hover:border-accent hover:text-ink"
                >
                  #{hashtag.label}
                  <span className="ms-1.5 opacity-70">{hashtag.count}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

export { ExploreGridSkeleton };
