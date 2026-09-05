import Image from "next/image";
import Link from "next/link";
import { Images, Play, Star } from "lucide-react";

import { cn } from "@/lib/utils";
import { getDictionary } from "@/lib/dictionary";
import type { Locale } from "@/lib/i18n";
import type { ExploreTile as Tile } from "@/lib/repos/explore";

/**
 * One Explore tile.
 *
 * Follows the pin-card rule from DESIGN.md: the photograph *is* the card. No
 * internal padding, no border, no shadow — a 16px-radius container holding a
 * full-bleed image at its natural aspect ratio, with metadata floating over the
 * image as an overlay rather than sitting below it.
 *
 * The aspect ratio comes from the stored image dimensions and is applied as a
 * CSS `aspect-ratio` before the image loads, so a masonry column reserves the
 * right height immediately and nothing reflows as images decode.
 *
 * A server component: pure presentation over already-fetched data, and the
 * hover reveal is CSS-only, so none of it needs to ship to the browser.
 */

/** Clamped so a freakishly tall image cannot occupy a whole column. */
function aspectRatio(cover: Tile["cover"]): string {
  if (!cover?.width || !cover?.height) return "3 / 4";
  const ratio = cover.width / cover.height;
  return `${Math.min(Math.max(ratio, 0.6), 1.6)}`;
}

export function ExploreTile({
  tile,
  locale,
  priority = false,
  className,
  sizes = "(min-width: 1920px) 18vw, (min-width: 1024px) 23vw, (min-width: 768px) 31vw, 48vw",
}: {
  tile: Tile;
  locale: Locale;
  /** Only the first row of a first page should be priority-loaded. */
  priority?: boolean;
  className?: string;
  sizes?: string;
}) {
  const t = getDictionary(locale).explore;

  return (
    <article className={cn("group relative", className)}>
      <Link
        href={`/${locale}/work/${tile.slug}`}
        aria-label={t.openProject(tile.title)}
        className="block w-full overflow-hidden rounded-[var(--radius-pin,16px)] bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
      >
        <div className="relative w-full" style={{ aspectRatio: aspectRatio(tile.cover) }}>
          {tile.cover ? (
            <Image
              src={tile.cover.url}
              alt={tile.cover.alt}
              fill
              sizes={sizes}
              priority={priority}
              loading={priority ? undefined : "lazy"}
              className="object-cover transition-transform duration-500 ease-out motion-safe:group-hover:scale-[1.03]"
              style={{
                objectPosition: `${tile.cover.focalX * 100}% ${tile.cover.focalY * 100}%`,
              }}
            />
          ) : (
            <div className="grid h-full w-full place-items-center p-3 text-center text-xs text-muted">
              {tile.title}
            </div>
          )}

          {/* Indicators. `pointer-events-none` keeps the whole tile one target. */}
          <div className="pointer-events-none absolute end-2 top-2 flex gap-1.5">
            {tile.featured ? (
              <span className="grid size-7 place-items-center rounded-full bg-canvas text-ink">
                <Star className="size-3.5" aria-hidden />
                <span className="sr-only">{t.featuredLabel}</span>
              </span>
            ) : null}
            {tile.hasVideo ? (
              <span className="grid size-7 place-items-center rounded-full bg-canvas text-ink">
                <Play className="size-3.5" aria-hidden />
                <span className="sr-only">{t.videoLabel}</span>
              </span>
            ) : tile.mediaCount > 1 ? (
              <span className="grid size-7 place-items-center rounded-full bg-canvas text-ink">
                <Images className="size-3.5" aria-hidden />
                <span className="sr-only">{t.multipleLabel}</span>
              </span>
            ) : null}
          </div>

          {/*
            The overlay pill: metadata floats over the image, so the card's
            height is exactly the image's height. Touch devices have no hover,
            so it stays visible there; pointer devices reveal it on hover or
            keyboard focus.
          */}
          <div
            className={cn(
              "pointer-events-none absolute inset-x-2 bottom-2 transition-opacity duration-200",
              "[@media(pointer:fine)]:opacity-0",
              "group-hover:opacity-100 group-focus-within:opacity-100",
            )}
          >
            <span className="inline-flex max-w-full flex-col rounded-[9999px] bg-canvas px-3 py-1.5">
              <span className="truncate text-xs font-bold leading-none text-ink">{tile.title}</span>
              {tile.clientName ? (
                <span className="mt-1 truncate text-[11px] leading-none text-muted">
                  {tile.clientName}
                </span>
              ) : null}
            </span>
          </div>
        </div>
      </Link>
    </article>
  );
}

/** Matching skeleton, so the grid does not jump when real tiles arrive. */
export function ExploreTileSkeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn("skeleton rounded-[var(--radius-pin,16px)]", className)}
      style={{ aspectRatio: "3 / 4" }}
      aria-hidden
    />
  );
}
