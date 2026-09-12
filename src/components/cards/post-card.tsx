import Link from "next/link";

import { MediaCard, MediaCardSkeleton } from "@/components/cards/media-card";
import { formatDate, getDictionary } from "@/lib/dictionary";
import type { Locale } from "@/lib/i18n";
import type { PostCard as Card } from "@/services/blog.service";

/**
 * Article card for the blog archive.
 *
 * A thin adapter over `MediaCard`: this file decides what a post's kicker and
 * meta line say, and nothing else. The frame, the square crop and the link
 * behaviour are shared with the work grid, so the two cannot drift apart.
 *
 * `featured` no longer means a different layout. One archive of identical
 * squares reads as a set; a wide two-column hero on top of it read as a
 * different component that happened to share data.
 */
export function PostCard({
  post,
  locale,
  featured = false,
  priority = false,
}: {
  post: Card;
  locale: Locale;
  featured?: boolean;
  priority?: boolean;
}) {
  const t = getDictionary(locale).blog;

  return (
    <MediaCard
      href={`/${locale}/blog/${post.slug}`}
      title={post.title}
      cover={post.cover ? { url: post.cover.url, alt: post.cover.alt } : null}
      excerpt={post.excerpt || null}
      priority={priority || featured}
      sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 92vw"
      kicker={
        post.category ? (
          // Sits above the card's own overlay link, so the category stays its
          // own destination rather than being swallowed by the card link.
          <Link
            href={`/${locale}/blog/category/${post.category.slug}`}
            className="relative z-10 rounded-full bg-surface px-2.5 py-1 text-[12px] font-bold text-ink transition-colors hover:bg-accent-soft"
          >
            {post.category.name}
          </Link>
        ) : null
      }
      meta={
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {post.publishedAt ? (
            <time dateTime={post.publishedAt.toISOString()}>
              {formatDate(post.publishedAt, locale)}
            </time>
          ) : null}
          <span aria-hidden>·</span>
          <span>{t.readingTime(post.readingMinutes)}</span>
        </span>
      }
    />
  );
}

export function PostCardSkeleton() {
  return <MediaCardSkeleton />;
}
