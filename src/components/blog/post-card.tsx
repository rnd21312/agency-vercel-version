import Image from "next/image";
import Link from "next/link";

import { cn } from "@/lib/utils";
import { formatDate, getDictionary } from "@/lib/dictionary";
import type { Locale } from "@/lib/i18n";
import type { PostCard as Card } from "@/lib/repos/blog";

/**
 * Article card for the blog archive.
 *
 * `featured` renders the same data as a wide two-column hero rather than a
 * separate component, so the two layouts cannot drift apart.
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
    <article
      className={cn(
        "pin-lift group relative flex flex-col overflow-hidden rounded-[var(--radius-pin,16px)] bg-surface",
        featured && "rounded-[var(--radius-pin-lg,32px)] md:grid md:grid-cols-2 md:items-stretch",
      )}
    >
      <Link
        href={`/${locale}/blog/${post.slug}`}
        className="block focus-visible:outline-none"
        tabIndex={-1}
        aria-hidden
      >
        <div className={cn("pin-zoom relative w-full bg-surface-2", featured ? "aspect-[4/3]" : "aspect-[16/10]")}>
          {post.cover ? (
            <Image
              src={post.cover.url}
              alt=""
              fill
              priority={priority}
              loading={priority ? undefined : "lazy"}
              sizes={featured ? "(min-width: 768px) 50vw, 100vw" : "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"}
              className="object-cover transition-transform duration-500 motion-safe:group-hover:scale-[1.02]"
            />
          ) : null}
        </div>
      </Link>

      <div className={cn("flex flex-1 flex-col p-4 sm:p-5", featured && "md:justify-center md:p-8")}>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
          {post.category ? (
            <Link
              href={`/${locale}/blog/category/${post.category.slug}`}
              className="rounded-full bg-surface-2 px-2.5 py-1 text-[12px] font-bold text-ink transition-colors hover:bg-accent-soft"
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

        <h3
          className={cn(
            "mt-3 font-bold leading-tight tracking-[-0.4px]",
            featured ? "pin-heading" : "text-lg",
          )}
        >
          {/* The whole card is reachable through this one link, so the image
              link above is aria-hidden and untabbable - no duplicate stop. */}
          <Link
            href={`/${locale}/blog/${post.slug}`}
            className="after:absolute after:inset-0 after:content-['']"
          >
            {post.title}
          </Link>
        </h3>

        {post.excerpt ? (
          <p className={cn("prose-body mt-2 text-sm text-muted", featured && "md:text-base")}>
            {post.excerpt}
          </p>
        ) : null}

        {post.authorName ? (
          <p className="mt-4 text-xs text-muted">{post.authorName}</p>
        ) : null}
      </div>
    </article>
  );
}

export function PostCardSkeleton({ featured = false }: { featured?: boolean }) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-[var(--radius-pin,16px)]",
        featured && "rounded-[var(--radius-pin-lg,32px)] md:grid md:grid-cols-2",
      )}
      aria-hidden
    >
      <div className={cn("skeleton w-full", featured ? "aspect-[4/3]" : "aspect-[16/10]")} />
      <div className="space-y-3 p-5">
        <div className="skeleton h-3 w-24 rounded" />
        <div className="skeleton h-5 w-3/4 rounded" />
        <div className="skeleton h-4 w-full rounded" />
      </div>
    </div>
  );
}
