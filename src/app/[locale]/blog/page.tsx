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
} from "@/lib/repos/blog";
import { PostCard } from "@/components/blog/post-card";
import { BlogFilters } from "@/components/blog/blog-filters";
import { Pagination } from "@/components/blog/pagination";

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

  return (
    <div className="mx-auto max-w-frame px-gutter py-8 md:py-12">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="section-title">{t.title}</h1>
          <p className="mt-2 max-w-prose text-muted">{t.intro}</p>
        </div>
        <Link
          href={`/${locale}/blog/rss.xml`}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-md border border-line px-3 text-sm text-muted transition-colors hover:border-accent hover:text-ink"
        >
          <Rss className="size-4" aria-hidden />
          {t.rss}
        </Link>
      </header>

      <BlogFilters locale={locale} categories={categories} tags={tags} total={result.total} />

      {featured ? (
        <div className="mb-8">
          <p className="mb-3 text-xs uppercase tracking-[.14em] text-muted">{t.featured}</p>
          <PostCard post={featured} locale={locale} featured priority />
        </div>
      ) : null}

      {items.length === 0 ? (
        <p className="rounded-md border border-line bg-surface p-10 text-center text-muted">
          {t.empty}
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((post, index) => (
            <li key={post.id}>
              <PostCard post={post} locale={locale} priority={!featured && index < 3} />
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
  );
}
