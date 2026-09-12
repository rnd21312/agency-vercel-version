import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Rss } from "lucide-react";

import { isLocale, type Locale } from "@/lib/i18n";
import { getDictionary } from "@/lib/dictionary";
import {
  POSTS_PER_PAGE,
  getFeaturedPost,
  listPostCategories,
  listPostTags,
  listPosts,
} from "@/services/blog.service";
import { PostCard } from "@/components/cards/post-card";
import { BlogFilters } from "@/components/blog/blog-filters";
import { Pagination } from "@/components/ui/pagination";

export const dynamic = "force-dynamic";

type SearchParams = {
  q?: string;
  category?: string;
  tag?: string;
  author?: string;
  sort?: string;
  page?: string;
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = getDictionary(locale).blog;
  return {
    title: t.title,
    description: t.intro,
    alternates: {
      canonical: `/${locale}/blog`,
      languages: { en: "/en/blog", ar: "/ar/blog" },
      types: { "application/rss+xml": `/${locale}/blog/rss.xml` },
    },
  };
}

export default async function BlogArchive({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const query = await searchParams;
  const t = getDictionary(locale).blog;

  const page = Number.parseInt(query.page ?? "1", 10) || 1;
  const sort = query.sort === "oldest" ? "oldest" : "newest";
  const hasFilters = Boolean(query.q || query.category || query.tag || query.author);

  const [result, featured, categories, tags] = await Promise.all([
    listPosts({
      locale: locale as Locale,
      q: query.q,
      category: query.category,
      tag: query.tag,
      author: query.author,
      sort,
      page,
      perPage: POSTS_PER_PAGE,
    }),
    // The featured hero is only shown on the unfiltered first page: on a
    // filtered view it would repeat a result or show something off-topic.
    hasFilters || page > 1 ? Promise.resolve(null) : getFeaturedPost(locale),
    listPostCategories(locale),
    listPostTags(locale),
  ]);

  const items = featured ? result.items.filter((post) => post.id !== featured.id) : result.items;
  // Featured first, then the rest, in one grid.
  const ordered = featured ? [featured, ...items] : items;

  return (
    <>
    <div className="section-frame py-8 md:py-16">
      <header className="mb-10 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="pin-display max-w-[16ch] text-balance">{t.title}</h1>
          <p className="mt-4 max-w-prose text-base text-muted">{t.intro}</p>
        </div>
        <Link
          href={`/${locale}/blog/rss.xml`}
          className="pin-chip gap-2"
        >
          <Rss className="size-4" aria-hidden />
          {t.rss}
        </Link>
      </header>

      <BlogFilters locale={locale} categories={categories} tags={tags} total={result.total} />

      {/* The featured post is the first card in the grid, not a full-bleed
          block above it: every card is the same square now, and one blown up to
          the width of the page reads as a different component that happened to
          share the data. */}
      {ordered.length === 0 ? (
        <p className="rounded-[var(--radius-pin-lg,32px)] bg-surface-2 p-10 text-center text-muted">
          {t.empty}
        </p>
      ) : (
        <ul className="grid gap-[16px] sm:grid-cols-2 lg:grid-cols-3">
          {ordered.map((post, index) => (
            <li key={post.id}>
              <PostCard post={post} locale={locale} priority={index < 3} />
            </li>
          ))}
        </ul>
      )}

      <Pagination
        locale={locale}
        page={result.page}
        totalPages={result.totalPages}
        basePath={`/${locale}/blog`}
      />
    </div>
    </>
  );
}
