import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { isLocale } from "@/lib/i18n";
import { getDictionary } from "@/lib/dictionary";
import { listPostCategories, listPosts } from "@/lib/repos/blog";
import { PostCard } from "@/components/blog/post-card";
import { Pagination } from "@/components/blog/pagination";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  return {
    title: `${getDictionary(locale).blog.category}: ${slug}`,
    alternates: {
      canonical: `/${locale}/blog/category/${slug}`,
      languages: { en: `/en/blog/category/${slug}`, ar: `/ar/blog/category/${slug}` },
    },
  };
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const { page: pageParam } = await searchParams;
  const t = getDictionary(locale).blog;

  const categories = await listPostCategories(locale);
  const category = categories.find((c) => c.slug === slug);
  if (!category) notFound();

  const page = Number.parseInt(pageParam ?? "1", 10) || 1;
  const result = await listPosts({ locale, category: slug, page });

  return (
    <div className="mx-auto max-w-frame px-gutter py-8 md:py-12">
      <header className="mb-8">
        <p className="eyebrow text-muted">{t.category}</p>
        <h1 className="section-title mt-1">{category.name}</h1>
        <p className="mt-2 text-sm text-muted">{t.articleCount(result.total)}</p>
      </header>
      {result.items.length === 0 ? (
        <p className="rounded-md border border-line bg-surface p-10 text-center text-muted">{t.empty}</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {result.items.map((post, i) => (
            <li key={post.id}>
              <PostCard post={post} locale={locale} priority={i < 3} />
            </li>
          ))}
        </ul>
      )}
      <Pagination locale={locale} page={result.page} totalPages={result.totalPages} basePath={`/${locale}/blog/category/${slug}`} />
    </div>
  );
}
