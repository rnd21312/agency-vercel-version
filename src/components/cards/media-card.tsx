import Image from "next/image";
import Link from "next/link";

import { cn } from "@/lib/utils";

/**
 * The one card.
 *
 * Work and writing are the same object to a reader - a picture, a name, a line
 * of context - so they are one component here rather than two that drift. The
 * blog archive and the portfolio grid pass different fields into the same
 * shape; nothing about the frame is per-section.
 *
 * **The image is square, always.** A 1:1 crop is the only ratio that keeps a
 * grid of mixed sources looking like one set, and `object-cover` means a
 * portrait or a panorama both land without the card resizing around them.
 *
 * The whole card is one link. The overlay pseudo-element on the title carries
 * the click target, so the media above it is `aria-hidden` and untabbable and
 * a keyboard user gets one stop per card, not two.
 */
export type MediaCardProps = {
  href: string;
  title: string;
  cover: { url: string; alt: string } | null;
  /** Short context under the title: client and year, or date and reading time. */
  meta?: React.ReactNode;
  /** Above the title. A category, a discipline. */
  kicker?: React.ReactNode;
  /** One or two lines under the title. */
  excerpt?: string | null;
  /** For when the title alone does not say what the link opens. */
  ariaLabel?: string;
  sizes?: string;
  priority?: boolean;
  className?: string;
};

export function MediaCard({
  href,
  title,
  cover,
  meta,
  kicker,
  excerpt,
  ariaLabel,
  sizes = "(min-width: 1024px) 24vw, (min-width: 640px) 45vw, 92vw",
  priority = false,
  className,
}: MediaCardProps) {
  return (
    <article
      className={cn(
        "pin-lift group relative flex h-full flex-col overflow-hidden rounded-[var(--radius-pin,8px)] border border-line bg-surface-2",
        className,
      )}
    >
      <div className="relative aspect-square w-full overflow-hidden bg-surface">
        {cover ? (
          <Image
            src={cover.url}
            alt={cover.alt}
            fill
            priority={priority}
            loading={priority ? undefined : "lazy"}
            sizes={sizes}
            className="object-cover transition-transform duration-700 motion-safe:group-hover:scale-[1.04]"
          />
        ) : null}
      </div>

      <div className="flex flex-1 flex-col p-3 sm:p-5">
        {kicker ? <div className="mb-2 text-xs text-muted">{kicker}</div> : null}

        <h3 className="text-sm font-semibold leading-tight tracking-[-0.2px] sm:text-lg">
          <Link
            href={href}
            aria-label={ariaLabel}
            className="after:absolute after:inset-0 after:content-['']"
          >
            {title}
          </Link>
        </h3>

        {excerpt ? (
          <p className="prose-body mt-2 line-clamp-2 text-xs text-muted sm:text-sm">{excerpt}</p>
        ) : null}

        {meta ? <div className="mt-2 text-xs text-muted sm:text-sm">{meta}</div> : null}
      </div>
    </article>
  );
}

export function MediaCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-[var(--radius-pin,8px)] border border-line" aria-hidden>
      <div className="skeleton aspect-square w-full" />
      <div className="space-y-3 p-3 sm:p-5">
        <div className="skeleton h-3 w-20 rounded" />
        <div className="skeleton h-5 w-3/4 rounded" />
      </div>
    </div>
  );
}
