"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { getDictionary } from "@/lib/dictionary";
import type { Locale } from "@/lib/i18n";
import { LocaleSwitch } from "@/components/layout/locale-switch";
import { MenuSheet } from "@/components/layout/nav/menu-sheet";
import { HeaderSearch } from "@/components/layout/nav/header-search";

/**
 * Primary navigation, following bunqlabs.com-design.md.
 *
 * A 64px sticky bar on the page canvas: wordmark and section links at the start,
 * the pill search field in the centre, and a right cluster ending in the single
 * accent-coloured call to action. The accent appears exactly once here — it is
 * the system's only saturated colour and is reserved for primary actions.
 *
 * The bar carries a hairline bottom rule on inner pages and none on the home
 * hero, so the hero reads as one continuous surface.
 */
export function SiteHeader({ locale }: { locale: Locale }) {
  const pathname = usePathname();
  const t = getDictionary(locale).nav;

  const links = [
    { href: `/${locale}/explore`, label: t.explore },
    { href: `/${locale}/services`, label: t.services },
    { href: `/${locale}/studio`, label: t.studio },
    { href: `/${locale}/blog`, label: t.blog },
  ];

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const onHome = pathname === `/${locale}`;
  const onExplore = pathname === `/${locale}/explore`;

  // Compact mode: the bar tightens and gains a glass backdrop once the reader
  // leaves the top of the page, so it reads as chrome over content rather than
  // as part of the hero. A passive listener toggling one class is cheaper than
  // animating the header itself on every frame.
  const [condensed, setCondensed] = useState(false);
  useEffect(() => {
    const onScroll = () => setCondensed(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-4 focus:z-[80] focus:rounded-full focus:bg-accent focus:px-4 focus:py-2 focus:text-[var(--on-accent)]"
      >
        {t.skipToContent}
      </a>

      <header
        className={`pin-header sticky top-0 z-50 border-b ${
          condensed
            ? "pin-glass border-line"
            : `bg-canvas ${onHome ? "border-transparent" : "border-line"}`
        }`}
      >
        <div
          className={`section-frame flex items-center gap-2 ${
            condensed ? "h-14" : "h-16"
          }`}
        >
          <Link
            href={`/${locale}`}
            // The wordmark is a Latin brand mark; without an explicit direction
            // it renders as ".nawa" on Arabic pages.
            dir="ltr"
            className="shrink-0 text-xl font-bold tracking-[-.04em] text-accent"
            aria-label="Nawa"
          >
            nawa<span className="text-ink">.</span>
          </Link>

          <nav className="ms-2 hidden items-center lg:flex" aria-label={t.primary}>
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                aria-current={isActive(link.href) ? "page" : undefined}
                className="pin-nav-link"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          {/* Centre column. Hidden on mobile, where search lives in the bottom
              navigation instead of competing for the 320px bar, and hidden on
              Explore, which renders its own search above the results - two
              search fields on one screen is a choice the reader should not
              have to make. */}
          <div className="mx-2 hidden min-w-0 flex-1 md:block">
            {onExplore ? null : (
              <Suspense fallback={<div className="h-12 rounded-full bg-surface-2" />}>
                <HeaderSearch locale={locale} />
              </Suspense>
            )}
          </div>

          <div className="ms-auto flex shrink-0 items-center gap-1 md:ms-0">
            <div className="hidden sm:block">
              <LocaleSwitch locale={locale} />
            </div>
            <Link
              href={`/${locale}/contact`}
              className="pin-button pin-button-primary ms-1 hidden lg:inline-flex"
            >
              {t.contact}
            </Link>
            <div className="lg:hidden">
              <MenuSheet locale={locale} />
            </div>
          </div>
        </div>
      </header>
    </>
  );
}
