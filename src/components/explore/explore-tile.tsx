import Image from "next/image";
import Link from "next/link";
import { Images, Play, Star } from "lucide-react";

import { cn } from "@/lib/utils";
import { getDictionary } from "@/lib/dictionary";
import type { Locale } from "@/lib/i18n";
import type { ExploreTile as Tile } from "@/lib/repos/explore";

/**
 * One Explore grid tile.
 *
 * A server component: it is pure presentation over already-fetched data, so
 * shipping it to the browser would cost bundle size for no interactivity. The
 * hover preview is CSS-only for the same reason.
 *
 * The aspect ratio is fixed by the grid cell rather than the image's intrinsic
 * size, so tiles never reflow as images decode - the single biggest source of
 * layout shift in a media grid.
 */
export function ExploreTile({
  tile,
  locale,
  priority = false,
  className,
  sizes = "(min-width: 1024px) 30vw, (min-width: 768px) 45vw, 33vw",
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
    <article className={cn("group relative h-full", className)}>
      <Link
        href={`/${locale}/work/${tile.slug}`}
        aria-label={t.openProject(tile.title)}
        className="block h-full w-full overflow-hidden rounded-[var(--radius-media)] border border-line bg-surface-2"
      >
        <div className="relative h-full w-full">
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
            <div className="grid h-full w-full place-items-center bg-surface-2 text-xs text-muted">
              {tile.title}
            </div>
          )}

          {/* Indicators. `pointer-events-none` keeps the whole tile one target. */}
          <div className="pointer-events-none absolute end-2 top-2 flex gap-1.5">
            {tile.featured ? (
              <span
                className="grid size-7 place-items-center rounded-full bg-[color-mix(in_srgb,var(--brand)_75%,transparent)] text-white"
                title={t.featuredLabel}
              >
                <Star className="size-3.5" aria-hidden />
                <span className="sr-only">{t.featuredLabel}</span>
              </span>
            ) : null}
            {tile.hasVideo ? (
              <span
                className="grid size-7 place-items-center rounded-full bg-[color-mix(in_srgb,var(--brand)_75%,transparent)] text-white"
                title={t.videoLabel}
              >
                <Play className="size-3.5" aria-hidden />
                <span className="sr-only">{t.videoLabel}</span>
              </span>
            ) : tile.mediaCount > 1 ? (
              <span
                className="grid size-7 place-items-center rounded-full bg-[color-mix(in_srgb,var(--brand)_75%,transparent)] text-white"
                title={t.multipleLabel}
              >
                <Images className="size-3.5" aria-hidden />
                <span className="sr-only">{t.multipleLabel}</span>
              </span>
            ) : null}
          </div>

          {/*
            One caption, positioned inside the tile so it can never change the
            tile's height. Touch devices have no hover, so it stays visible
            there; pointer devices reveal it on hover or keyboard focus.
          */}
          <div
            className={cn(
              "pointer-events-none absolute inset-x-0 bottom-0 p-2.5 text-white sm:p-3",
              "bg-gradient-to-t from-[color-mix(in_srgb,var(--brand)_92%,transparent)] to-transparent",
              "transition-opacity duration-200",
              "[@media(pointer:fine)]:opacity-0",
              "group-hover:opacity-100 group-focus-within:opacity-100",
            )}
          >
            <p className="truncate text-xs font-medium sm:text-sm">{tile.title}</p>
            {tile.clientName ? (
              <p className="truncate text-[11px] text-white/75 sm:text-xs">{tile.clientName}</p>
            ) : null}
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
      className={cn("skeleton rounded-[var(--radius-media)] border border-line", className)}
      aria-hidden
    />
  );
}
