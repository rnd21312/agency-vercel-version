"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Search } from "lucide-react";

import { cn } from "@/lib/utils";
import { getDictionary } from "@/lib/dictionary";
import type { Locale } from "@/lib/i18n";
import { LocaleSwitch } from "@/components/locale-switch";
import { ThemeToggle } from "@/components/theme-toggle";
import { MenuSheet } from "@/components/nav/menu-sheet";
import { Button } from "@/components/ui/button";

/**
 * Persistent public header.
 *
 * The scrolled state is a CSS class toggled by a passive scroll listener rather
 * than a GSAP timeline: it is a two-state colour and border change, and a CSS
 * transition does it with no JavaScript on the animation frame.
 */
export function SiteHeader({ locale }: { locale: Locale }) {
  const pathname = usePathname();
  const t = getDictionary(locale).nav;
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const links = [
    { href: `/${locale}/explore`, label: t.explore },
    { href: `/${locale}/services`, label: t.services },
    { href: `/${locale}/studio`, label: t.studio },
    { href: `/${locale}/blog`, label: t.blog },
  ];

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-4 focus:z-[80] focus:rounded focus:bg-accent focus:px-4 focus:py-2 focus:text-[var(--on-accent)]"
      >
        {t.skipToContent}
      </a>

      <header
        className={cn(
          "sticky top-0 z-50 border-b transition-colors duration-200",
          scrolled
            ? "border-line bg-canvas/95 backdrop-blur-md"
            : "border-transparent bg-canvas",
        )}
      >
        <div className="mx-auto flex h-16 max-w-frame items-center gap-3 px-gutter">
          <Link
            href={`/${locale}`}
            // The wordmark is a Latin brand mark; without an explicit direction
            // it renders as ".nawa" on Arabic pages.
            dir="ltr"
            className="text-lg font-semibold tracking-[-.04em]"
            aria-label="Nawa"
          >
            nawa<span className="text-accent">.</span>
          </Link>

          <nav className="ms-6 hidden items-center gap-1 lg:flex" aria-label={t.primary}>
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                aria-current={isActive(link.href) ? "page" : undefined}
                className={cn(
                  "rounded px-3 py-2 text-sm transition-colors",
                  isActive(link.href)
                    ? "text-accent"
                    : "text-muted hover:text-ink",
                )}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="ms-auto flex items-center gap-1">
            <Link
              href={`/${locale}/explore`}
              className="tap-target hidden size-10 place-items-center rounded-md text-muted transition-colors hover:bg-ink/8 hover:text-ink sm:grid dark:hover:bg-white/10"
              aria-label={t.search}
            >
              <Search className="size-[1.15rem]" aria-hidden />
            </Link>
            <div className="hidden sm:block">
              <LocaleSwitch locale={locale} />
            </div>
            <ThemeToggle locale={locale} />
            <Button asChild size="sm" variant="signal" className="ms-1 hidden lg:inline-flex">
              <Link href={`/${locale}/contact`}>{t.contact}</Link>
            </Button>
            <div className="lg:hidden">
              <MenuSheet locale={locale} />
            </div>
          </div>
        </div>
      </header>
    </>
  );
}
