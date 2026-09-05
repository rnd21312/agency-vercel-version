import { cn } from "@/lib/utils";
import type { Locale } from "@/lib/i18n";
import type { ExploreTile as Tile } from "@/lib/repos/explore";
import { ExploreTile, ExploreTileSkeleton } from "./explore-tile";

/**
 * The Explore grid.
 *
 * Mobile is a compact three-column square grid - dense enough to scan quickly,
 * and square so rows align regardless of source aspect ratio. From `md` up the
 * layout becomes editorial: every sixth tile spans two columns and two rows,
 * which breaks the monotony without needing a masonry library or any
 * measurement pass (both of which cause layout shift).
 *
 * The pattern is positional, not random, so server and client agree and the
 * grid does not reshuffle on hydration.
 */

/** Tiles at these positions in each block of 6 become large. */
function isFeatureCell(index: number): boolean {
  return index % 6 === 0;
}

export function ExploreGrid({
  tiles,
  locale,
  startIndex = 0,
  className,
}: {
  tiles: Tile[];
  locale: Locale;
  /** Offset for appended pages so the large-tile rhythm continues correctly. */
  startIndex?: number;
  className?: string;
}) {
  return (
    <ul
      className={cn(
        "grid grid-cols-3 gap-1 sm:gap-2 md:grid-cols-4 md:gap-3 lg:grid-cols-6",
        className,
      )}
    >
      {tiles.map((tile, i) => {
        const index = startIndex + i;
        const feature = isFeatureCell(index);
        return (
          <li
            key={tile.id}
            className={cn(
              // Mobile is a uniform square grid. From md up a feature tile
              // spans two columns and two rows, so `aspect-square` is dropped
              // there and the spanned rows define its height instead.
              "aspect-square",
              feature ? "md:col-span-2 md:row-span-2 md:aspect-auto" : "",
            )}
          >
            <ExploreTile
              tile={tile}
              locale={locale}
              // Only the very first tiles compete for the LCP slot.
              priority={index < 3}
              className="h-full"
              sizes={
                feature
                  ? "(min-width: 1024px) 42vw, (min-width: 768px) 50vw, 33vw"
                  : "(min-width: 1024px) 21vw, (min-width: 768px) 25vw, 33vw"
              }
            />
          </li>
        );
      })}
    </ul>
  );
}

export function ExploreGridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <ul
      className="grid grid-cols-3 gap-1 sm:gap-2 md:grid-cols-4 md:gap-3 lg:grid-cols-6"
      aria-hidden
    >
      {Array.from({ length: count }, (_, i) => (
        <li
          key={i}
          className={cn(
            "aspect-square",
            isFeatureCell(i) ? "md:col-span-2 md:row-span-2 md:aspect-auto" : "",
          )}
        >
          <ExploreTileSkeleton className="h-full w-full" />
        </li>
      ))}
    </ul>
  );
}
