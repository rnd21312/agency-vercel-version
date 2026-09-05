import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { direction, isLocale, type Locale } from "@/lib/i18n";
import { formatDate, getDictionary } from "@/lib/dictionary";
import { env } from "@/lib/env";
import { getAdjacentPosts, getPost, listRelatedPosts } from "@/lib/repos/blog";
import { stripHtml } from "@/lib/sanitize";
import { ArticleBody, prepareArticle } from "@/components/blog/article-body";
import { TableOfContents } from "@/components/blog/table-of-contents";
import { PostCard } from "@/components/blog/post-card";
import { ShareActions } from "@/components/project/share-actions";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<{ preview?: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  const { preview } = await searchParams;
  const post = await getPost({ slug, locale, previewToken: preview ?? null });
  if (!post) return {};

  const isPreview = post.status !== "published";
  const description = post.excerpt || stripHtml(post.title).slice(0, 160);

  return {
    title: post.title,
    description,
    authors: post.authorName ? [{ name: post.authorName }] : undefined,
    alternates: {
      canonical: `/${locale}/blog/${post.slug}`,
      languages: { en: `/en/blog/${post.slug}`, ar: `/ar/blog/${post.slug}` },
    },
    robots: isPreview ? { index: false, follow: false } : undefined,
    openGraph: {
      type: "article",
      title: post.title,
      description,
      url: `${env.SITE_URL}/${locale}/blog/${post.slug}`,
      locale: locale === "ar" ? "ar_AR" : "en_GB",
      publishedTime: post.publishedAt?.toISOString(),
      modifiedTime: post.updatedAt.toISOString(),
      authors: post.authorName ? [post.authorName] : undefined,
      images: post.cover ? [{ url: post.cover.url, alt: post.cover.alt }] : undefined,
    },
    twitter: { card: "summary_large_image", title: post.title, description },
  };
}

export default async function ArticlePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<{ preview?: string }>;
}) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const { preview } = await searchParams;

  const post = await getPost({ slug, locale, previewToken: preview ?? null });
  if (!post) notFound();

  const t = getDictionary(locale).blog;
  const isPreview = post.status !== "published";
  const rtl = direction(locale) === "rtl";

  const { blocks, headings } = prepareArticle(post.sections, locale as Locale);

  const [{ previous, next }, related] = await Promise.all([
    getAdjacentPosts(post.id, post.publishedAt, locale),
    listRelatedPosts(post.id, post.category ? null : null, locale, 3),
  ]);

  const url = `${env.SITE_URL}/${locale}/blog/${post.slug}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.excerpt,
    inLanguage: locale,
    datePublished: post.publishedAt?.toISOString(),
    dateModified: post.updatedAt.toISOString(),
    mainEntityOfPage: url,
    image: post.cover ? `${env.SITE_URL}${post.cover.url}` : undefined,
    author: post.authorName
      ? { "@type": "Person", name: post.authorName }
      : { "@type": "Organization", name: "Nawa" },
    publisher: { "@type": "Organization", name: "Nawa" },
    articleSection: post.category?.name,
    keywords: post.tags.map((tag) => tag.name).join(", "),
    wordCount: undefined,
  };

  const PreviousIcon = rtl ? ChevronRight : ChevronLeft;
  const NextIcon = rtl ? ChevronLeft : ChevronRight;

  return (
    <article className="mx-auto max-w-frame px-gutter py-8 md:py-12">
      {isPreview ? (
        <p
          role="status"
          className="mb-6 rounded-md border border-warning bg-[color-mix(in_srgb,var(--warning)_12%,transparent)] px-4 py-3 text-sm"
        >
          Preview of unpublished content. This page is not indexed.
        </p>
      ) : null}

      <header className="mx-auto max-w-[68ch]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
          {post.category ? (
            <Link
              href={`/${locale}/blog/category/${post.category.slug}`}
              className="rounded-full border border-line px-3 py-1 text-xs transition-colors hover:border-accent hover:text-ink"
            >
              {post.category.name}
            </Link>
          ) : null}
          {post.publishedAt ? (
            <time dateTime={post.publishedAt.toISOString()}>
              {formatDate(post.publishedAt, locale)}
            </time>
          ) : null}
          <span aria-hidden>·</span>
          <span>{t.readingTime(post.readingMinutes)}</span>
        </div>

        <h1 className="section-title mt-4">{post.title}</h1>
        {post.excerpt ? <p className="prose-body mt-4 text-lg text-muted">{post.excerpt}</p> : null}

        {post.authorName ? (
          <p className="mt-6 text-sm">
            <Link
              href={`/${locale}/blog/author/${encodeURIComponent(post.authorName)}`}
              className="hover:text-accent"
            >
              {post.authorName}
            </Link>
          </p>
        ) : null}
      </header>

      {post.cover ? (
        <figure className="mx-auto mt-8 max-w-4xl">
          <div className="relative aspect-[16/9] overflow-hidden rounded-[var(--radius-media)] border border-line bg-surface-2">
            <Image
              src={post.cover.url}
              alt={post.cover.alt}
              fill
              priority
              sizes="(min-width: 1024px) 900px, 100vw"
              className="object-cover"
            />
          </div>
        </figure>
      ) : null}

      <div className="mt-10 gap-10 lg:grid lg:grid-cols-[minmax(0,1fr)_16rem] lg:items-start">
        <div className="mx-auto w-full max-w-[68ch] lg:mx-0">
          <ArticleBody blocks={blocks} />

          {post.tags.length > 0 ? (
            <ul className="mt-10 flex flex-wrap gap-2 border-t border-line pt-6">
              {post.tags.map((tag) => (
                <li key={tag.slug}>
                  <Link
                    href={`/${locale}/blog/tag/${tag.slug}`}
                    className="inline-flex min-h-[36px] items-center rounded-full border border-line px-3 text-xs text-muted transition-colors hover:border-accent hover:text-ink"
                  >
                    #{tag.name}
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}

          <div className="mt-6">
            <ShareActions url={url} title={post.title} locale={locale} />
          </div>

          {(previous || next) && (
            <nav className="mt-12 grid gap-3 border-t border-line pt-6 sm:grid-cols-2">
              {previous ? (
                <Link
                  href={`/${locale}/blog/${previous.slug}`}
                  className="group rounded-md border border-line p-4 transition-colors hover:border-accent"
                >
                  <span className="flex items-center gap-1 text-xs text-muted">
                    <PreviousIcon className="size-3.5" aria-hidden />
                    {t.previousPost}
                  </span>
                  <span className="mt-1 block font-medium">{previous.title}</span>
                </Link>
              ) : (
                <span />
              )}
              {next ? (
                <Link
                  href={`/${locale}/blog/${next.slug}`}
                  className="group rounded-md border border-line p-4 text-end transition-colors hover:border-accent"
                >
                  <span className="flex items-center justify-end gap-1 text-xs text-muted">
                    {t.nextPost}
                    <NextIcon className="size-3.5" aria-hidden />
                  </span>
                  <span className="mt-1 block font-medium">{next.title}</span>
                </Link>
              ) : null}
            </nav>
          )}
        </div>

        {/* Sticky on desktop only: on mobile it would eat the viewport. */}
        <aside className="mt-10 hidden lg:sticky lg:top-24 lg:mt-0 lg:block">
          <TableOfContents headings={headings} locale={locale} />
        </aside>
      </div>

      {related.length > 0 ? (
        <section className="mt-16 border-t border-line pt-8">
          <h2 className="mb-4 text-xs uppercase tracking-[.14em] text-muted">{t.relatedPosts}</h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => (
              <li key={item.id}>
                <PostCard post={item} locale={locale} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
    </article>
  );
}
