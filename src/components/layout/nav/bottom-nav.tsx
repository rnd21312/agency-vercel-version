"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Compass, Home, Layers, Newspaper } from "lucide-react";

import { LiquidGlass } from "@/components/ui/liquid-glass";
import { cn } from "@/lib/utils";
import { getDictionary } from "@/lib/dictionary";
import type { Locale } from "@/lib/i18n";

/**
 * Floating pill navigation.
 *
 * A pane of liquid glass rather than a flat translucent bar: the backdrop is
 * refracted through the pill's rim (see `liquid-glass.tsx`), so the page slides
 * *through* the bar as it scrolls instead of behind a frosted panel.
 *
 * A detached rounded bar rather than a full-width edge-anchored strip: the
 * page content is visible either side of it, which keeps a small screen feeling
 * less boxed in. It sits above the safe-area inset so it clears a home
 * indicator, and `.pb-bottom-nav` on the page reserves matching space so the
 * bar never covers a form field or page action.
 *
 * Four destinations, and nothing else. The wordmark used to sit at the head of
 * the bar; it went because it was a fifth of a 320px row spent on the route the
 * reader is most likely already on. Search is not here either - the header field
 * is the site's search, and a second route to it costs a tab.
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
    {
      href: `/${locale}/services`,
      match: `/${locale}/services`,
      label: t.services,
      Icon: Layers,
      exact: false,
    },
    { href: exploreHref, match: explorePath, label: t.explore, Icon: Compass, exact: false },
    { href: `/${locale}/blog`, match: `/${locale}/blog`, label: t.blog, Icon: Newspaper, exact: false },
  ];

  return (
    <div
      data-bottom-nav
      className="safe-bottom pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-3 lg:hidden"
    >
      <nav
        aria-label={t.mobilePrimary}
        className="pointer-events-auto relative isolate flex w-full max-w-[420px] items-center gap-1 rounded-full border border-[color-mix(in_oklab,var(--ink)_18%,transparent)] p-1.5 shadow-[0_18px_50px_-24px_rgba(0,0,0,0.9)]"
      >
        <LiquidGlass radius={999} blur={9} refraction={36} bezel={16} />
        {/* A hairline of light along the top edge, the way a real bevel catches
            the sky. Inside the pane so it refracts with it. */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-6 top-0 h-px bg-[linear-gradient(90deg,transparent,color-mix(in_oklab,var(--ink)_55%,transparent),transparent)]"
        />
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
                // Icon over label, so four tabs fit 320px without truncating
                // to two characters each. 44px minimum in both directions.
                "relative z-10 flex min-h-[52px] flex-1 flex-col items-center justify-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold transition-colors duration-300",
                active
                  ? "bg-[color-mix(in_oklab,var(--ink)_14%,transparent)] text-ink"
                  : "text-muted hover:text-ink",
              )}
            >
              <Icon className="size-5 shrink-0" aria-hidden />
              <span className="max-w-[9ch] truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
