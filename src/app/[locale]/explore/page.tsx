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
    /* `.discovery` swaps in the DESIGN.md token set for this surface only; the
       marketing pages keep the studio palette. */
    <div className="discovery">
      <div className="mx-auto max-w-[1280px] px-gutter py-8 md:py-16">
        <header className="mb-8">
          <h1 className="pin-display max-w-[16ch] text-balance">{t.title}</h1>
          <p className="mt-4 max-w-prose text-base text-muted">{t.intro}</p>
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
          <div className="rounded-[var(--radius-pin-lg,32px)] bg-surface-2 p-10 text-center">
            <p className="text-lg">{t.empty}</p>
            <p className="mt-1 text-sm text-muted">{t.emptyHint}</p>

            {trendingHashtags.length > 0 ? (
              <ul className="mt-5 flex flex-wrap justify-center gap-2">
                {trendingHashtags.map((hashtag) => (
                  <li key={hashtag.slug}>
                    <Link
                      href={`/${locale}/hashtags/${hashtag.slug}`}
                      className="pin-chip"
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
          <section className="mt-16 border-t border-line pt-8">
            <h2 className="pin-heading mb-4">{t.trendingTags}</h2>
            <ul className="flex flex-wrap gap-2">
              {trendingHashtags.map((hashtag) => (
                <li key={hashtag.slug}>
                  <Link
                    href={`/${locale}/hashtags/${hashtag.slug}`}
                    className="pin-chip"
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
    </div>
  );
}

export { ExploreGridSkeleton };
