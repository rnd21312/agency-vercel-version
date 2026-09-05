import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { isLocale } from "@/lib/i18n";
import { getDictionary } from "@/lib/dictionary";
import { listPostAuthors, listPosts } from "@/lib/repos/blog";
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
  const name = decodeURIComponent(slug);
  return {
    title: `${getDictionary(locale).blog.author}: ${name}`,
    alternates: { canonical: `/${locale}/blog/author/${slug}` },
  };
}

export default async function AuthorPage({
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

  const name = decodeURIComponent(slug);
  const authors = await listPostAuthors();
  const author = authors.find((a) => a.name.toLowerCase() === name.toLowerCase());
  if (!author) notFound();

  const page = Number.parseInt(pageParam ?? "1", 10) || 1;
  const result = await listPosts({ locale, author: author.name, page });

  return (
    <div className="mx-auto max-w-frame px-gutter py-8 md:py-12">
      <header className="mb-8">
        <p className="eyebrow text-muted">{t.author}</p>
        <h1 className="section-title mt-1">{author.name}</h1>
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
      <Pagination locale={locale} page={result.page} totalPages={result.totalPages} basePath={`/${locale}/blog/author/${slug}`} />
    </div>
  );
}
