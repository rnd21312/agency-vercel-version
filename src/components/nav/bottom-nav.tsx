"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Compass, Home, Menu, Newspaper, Search } from "lucide-react";

import { cn } from "@/lib/utils";
import { getDictionary } from "@/lib/dictionary";
import type { Locale } from "@/lib/i18n";

/**
 * Fixed mobile bottom navigation for the highest-frequency destinations.
 *
 * Hidden from `lg` up, where the header carries the same links. It is hidden
 * entirely inside the immersive project viewer so it never sits on top of the
 * media controls - that is driven by the route, not by scroll position, so it
 * cannot flicker.
 *
 * `.pb-bottom-nav` on page content reserves the matching space, so the bar
 * never covers a form field or a page action.
 */
export function BottomNav({ locale }: { locale: Locale }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const t = getDictionary(locale).nav;

  // The project viewer is a full-screen media experience on mobile.
  const immersive = /\/(work)\/[^/]+$/.test(pathname);
  if (immersive) return null;

  const explorePath = `/${locale}/explore`;
  // Keep the reader's current filters when they tap Explore again.
  const exploreQuery = pathname === explorePath ? `?${searchParams.toString()}` : "";

  const items = [
    { href: `/${locale}`, label: t.home, Icon: Home, exact: true },
    { href: explorePath + (exploreQuery === "?" ? "" : exploreQuery), match: explorePath, label: t.explore, Icon: Compass },
    { href: `${explorePath}?focus=search`, match: `${explorePath}#search`, label: t.search, Icon: Search },
    { href: `/${locale}/blog`, label: t.blog, Icon: Newspaper },
    { href: `/${locale}/account`, label: t.account, Icon: Menu },
  ];

  return (
    <nav
      aria-label={t.mobilePrimary}
      className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 backdrop-blur-md lg:hidden"
    >
      <ul className="mx-auto flex max-w-frame">
        {items.map((item) => {
          const target = item.match ?? item.href;
          const active = item.exact
            ? pathname === item.href
            : pathname === target || pathname.startsWith(`${target}/`);
          const { Icon } = item;
          return (
            <li key={item.label} className="flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  // 44px minimum touch target in both directions.
                  "flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] transition-colors",
                  active ? "text-accent" : "text-muted",
                )}
              >
                <Icon className="size-5 shrink-0" aria-hidden />
                <span className="max-w-full truncate">{item.label}</span>
                <span
                  aria-hidden
                  className={cn(
                    "h-0.5 w-6 rounded-full transition-colors",
                    active ? "bg-accent" : "bg-transparent",
                  )}
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
