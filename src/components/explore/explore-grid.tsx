import { cn } from "@/lib/utils";
import type { Locale } from "@/lib/i18n";
import type { ExploreTile as Tile } from "@/services/explore.service";
import { ExploreTile, ExploreTileSkeleton } from "@/components/cards/explore-tile";
import { StaggerReveal } from "@/components/motion/stagger-reveal";

/**
 * The Explore masonry grid.
 *
 * A CSS column layout, per bunqlabs.com-design.md: each tile keeps its natural aspect ratio
 * and columns simply fill, so there is no fixed row height to fight and no
 * measurement pass. `break-inside: avoid` (in the `.pin-grid` rule) is what
 * stops a card being sliced across a column boundary.
 *
 * Column counts and the 8px gutter come from the same rule, so appended pages
 * from "load more" match the first page without repeating the breakpoints here.
 *
 * The entrance animation is a sibling rather than a wrapper, so the markup
 * stays a plain `ul > li` list for screen readers.
 *
 * Note the reading-order caveat of column layout: content flows down column one
 * before column two. Explore is a browsing surface with no meaningful order
 * beyond the sort, so that is acceptable here; it would not be for a ranked
 * list.
 */
export function ExploreGrid({
  tiles,
  locale,
  startIndex = 0,
  className,
}: {
  tiles: Tile[];
  locale: Locale;
  /** Offset for appended pages so priority loading is not re-applied. */
  startIndex?: number;
  className?: string;
}) {
  return (
    <>
      <ul className={cn("pin-grid", className)}>
        {tiles.map((tile, i) => (
          <li key={tile.id}>
            <ExploreTile
              tile={tile}
              locale={locale}
              // Only the very first tiles compete for the LCP slot.
              priority={startIndex + i < 4}
            />
          </li>
        ))}
      </ul>
      <StaggerReveal />
    </>
  );
}

export function ExploreGridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <ul className="pin-grid" aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <li key={i}>
          <ExploreTileSkeleton className="w-full" />
        </li>
      ))}
    </ul>
  );
}
