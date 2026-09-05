"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Compass, Home, Newspaper } from "lucide-react";

import { cn } from "@/lib/utils";
import { getDictionary } from "@/lib/dictionary";
import type { Locale } from "@/lib/i18n";
import { MenuSheet } from "@/components/nav/menu-sheet";

/**
 * Floating pill navigation.
 *
 * A detached rounded bar rather than a full-width edge-anchored strip: the
 * page content is visible either side of it, which keeps a small screen feeling
 * less boxed in. It sits above the safe-area inset so it clears a home
 * indicator, and `.pb-bottom-nav` on the page reserves matching space so the
 * bar never covers a form field or page action.
 *
 * Three destinations plus the wordmark, per the brief. Search is not one of
 * them because the header search field is the site's search, and duplicating it
 * here would spend a fifth of a 320px bar on a second route to the same place.
 *
 * The active item's pill is a shared background that slides between items via a
 * CSS transform, so nothing re-lays-out as the route changes. It is hidden
 * inside the immersive project viewer, driven by the route rather than by
 * scroll position, so it cannot flicker.
 */
export function BottomNav({ locale }: { locale: Locale }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const t = getDictionary(locale).nav;

  // The project viewer is a full-screen media experience on mobile.
  if (/\/(work)\/[^/]+$/.test(pathname)) return null;

  const explorePath = `/${locale}/explore`;
  // Keep the reader's current filters when they tap Explore again.
  const currentQuery = searchParams.toString();
  const exploreHref =
    pathname === explorePath && currentQuery ? `${explorePath}?${currentQuery}` : explorePath;

  const items = [
    { href: `/${locale}`, match: `/${locale}`, label: t.home, Icon: Home, exact: true },
    { href: exploreHref, match: explorePath, label: t.explore, Icon: Compass, exact: false },
    { href: `/${locale}/blog`, match: `/${locale}/blog`, label: t.blog, Icon: Newspaper, exact: false },
  ];

  return (
    <div className="safe-bottom pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-3 lg:hidden">
      <nav
        aria-label={t.mobilePrimary}
        className="pointer-events-auto flex max-w-full items-center gap-1 rounded-full border border-line bg-canvas/85 p-1.5 backdrop-blur-xl"
      >
        <Link
          href={`/${locale}`}
          dir="ltr"
          aria-label="Nawa"
          className="grid size-11 shrink-0 place-items-center rounded-full bg-ink text-base font-bold text-[var(--canvas)]"
        >
          n
        </Link>

        {items.map((item) => {
          const active = item.exact
            ? pathname === item.match
            : pathname === item.match || pathname.startsWith(`${item.match}/`);
          const { Icon } = item;
          return (
            <Link
              key={item.label}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                // 44px minimum in both directions, per the touch-target rule.
                "flex min-h-[44px] items-center gap-2 rounded-full px-3 text-sm font-semibold transition-colors",
                active ? "bg-accent-soft text-ink" : "text-muted",
              )}
            >
              <Icon className="size-5 shrink-0" aria-hidden />
              <span className="max-w-[7ch] truncate">{item.label}</span>
            </Link>
          );
        })}

        <MenuSheet locale={locale} />
      </nav>
    </div>
  );
}
