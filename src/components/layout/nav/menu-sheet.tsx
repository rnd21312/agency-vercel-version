"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowUpRight } from "lucide-react";

import { getDictionary } from "@/lib/dictionary";
import type { Locale } from "@/lib/i18n";
import { LocaleSwitch } from "@/components/layout/locale-switch";
import { HamburgerIcon } from "@/components/ui/hamburger-icon";
import { LiquidGlass } from "@/components/ui/liquid-glass";

/**
 * Secondary menu on small screens.
 *
 * The same pane of liquid glass as the bottom bar - same refraction, rim,
 * hairline and active pill - growing out of the menu button rather than sliding
 * in from an edge. The button is the bare icon, and stays above the dimmed page
 * while the menu is open, so it is seen folding into the cross that closes it.
 *
 * The active pill travels to whichever row is under the finger or has focus,
 * on a spring, and settles back on the current page when the pointer leaves.
 *
 * Radix handles focus trapping, Escape, and restoring focus to the trigger. The
 * portal mounts inside `.pin-theme`, not on <body>, so the pane gets the public
 * palette instead of the dashboard's.
 */
type Spot = { y: number; height: number };

const spotOf = (row: Element | null): Spot | null =>
  row instanceof HTMLElement ? { y: row.offsetTop, height: row.offsetHeight } : null;

const currentRow = (list: Element) => list.querySelector('[aria-current="page"]')?.closest("li") ?? null;

export function MenuSheet({ locale }: { locale: Locale }) {
  const [open, setOpen] = useState(false);
  const [spot, setSpot] = useState<Spot | null>(null);
  const pathname = usePathname();
  const dictionary = getDictionary(locale);
  const t = dictionary.nav;

  const sections = [
    { href: `/${locale}/explore`, label: t.explore },
    { href: `/${locale}/services`, label: t.services },
    { href: `/${locale}/studio`, label: t.studio },
    { href: `/${locale}/blog`, label: t.blog },
    { href: `/${locale}/contact`, label: t.contact },
  ];
  const isCurrent = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  const moveTo = (row: Element | null) => setSpot(spotOf(row));

  // A ref callback, so the pill finds the current page the moment the list
  // mounts - there is no effect to run after the pane has already painted.
  const settle = useCallback((list: HTMLUListElement | null) => {
    if (list) setSpot(spotOf(currentRow(list)));
  }, []);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button
          type="button"
          data-menu-trigger
          className="tap-target grid size-11 place-items-center text-ink transition-transform duration-300 active:scale-90"
          aria-label={open ? t.closeMenu : t.openMenu}
        >
          <HamburgerIcon open={open} size={26} />
        </button>
      </Dialog.Trigger>

      <Dialog.Portal container={open ? document.querySelector<HTMLElement>(".pin-theme") : null}>
        <Dialog.Overlay className="menu-sheet-overlay fixed inset-0 z-[60] bg-[color-mix(in_srgb,var(--canvas)_60%,transparent)]" />
        <Dialog.Content
          aria-describedby={undefined}
          // Focus lands on the page the reader is on, where the pill already
          // is, rather than on whatever happens to be first in the pane.
          onOpenAutoFocus={(event) => {
            const list = (event.currentTarget as HTMLElement).querySelector("ul");
            const row = list && (currentRow(list) ?? list.querySelector("li"));
            if (!row) return;
            event.preventDefault();
            row.querySelector("a")?.focus();
          }}
          className="menu-sheet fixed inset-x-3 top-[4.25rem] z-[70] ms-auto max-h-[calc(100dvh-10rem)] max-w-[24rem] overflow-y-auto rounded-[28px] border border-[color-mix(in_oklab,var(--ink)_18%,transparent)] p-1.5 text-ink shadow-[0_18px_50px_-24px_rgba(0,0,0,0.9)] outline-none"
        >
          {/* The bottom bar's pane, number for number, so the two read as one
              material. */}
          <LiquidGlass radius={28} blur={9} refraction={36} bezel={16} />
          <span
            aria-hidden
            className="pointer-events-none absolute inset-x-6 top-0 h-px bg-[linear-gradient(90deg,transparent,color-mix(in_oklab,var(--ink)_55%,transparent),transparent)]"
          />

          <Dialog.Title className="relative z-10 px-4 pb-1 pt-3 text-xs font-semibold uppercase tracking-[.14em] text-muted">
            {t.menu}
          </Dialog.Title>

          <nav aria-label={t.menu} className="relative z-10">
            <ul
              ref={settle}
              className="relative"
              onPointerOver={(event) => moveTo((event.target as Element).closest("li"))}
              onFocus={(event) => moveTo(event.target.closest("li"))}
              onPointerLeave={(event) =>
                moveTo(currentRow(event.currentTarget))
              }
            >
              <span
                aria-hidden
                // The bottom bar's active pill, travelling between rows.
                className="pointer-events-none absolute inset-x-0 top-0 rounded-full bg-[color-mix(in_oklab,var(--ink)_14%,transparent)] transition-[transform,height,opacity] duration-[450ms] ease-[cubic-bezier(0.34,1.36,0.64,1)] motion-reduce:transition-none"
                style={{
                  transform: `translateY(${spot?.y ?? 0}px)`,
                  height: spot?.height ?? 52,
                  opacity: spot ? 1 : 0,
                }}
              />
              {sections.map((section, index) => (
                <li
                  key={section.href}
                  data-sheet-row
                  className="relative"
                  style={{ animationDelay: `${110 + index * 50}ms` }}
                >
                  <Link
                    href={section.href}
                    onClick={() => setOpen(false)}
                    aria-current={isCurrent(section.href) ? "page" : undefined}
                    className="flex min-h-[52px] items-center justify-between gap-3 rounded-full px-4 text-lg"
                  >
                    {section.label}
                    {/* Points away from the reading edge, so it flips in Arabic. */}
                    <ArrowUpRight className="size-4 text-muted rtl:-scale-x-100" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div
            className="relative z-10 mx-2 mt-2 flex items-center justify-between gap-3 border-t border-line px-2 pb-1 pt-3"
            data-sheet-row
            style={{ animationDelay: `${110 + sections.length * 50}ms` }}
          >
            <span className="text-xs uppercase tracking-[.14em] text-muted">{dictionary.locale.label}</span>
            <LocaleSwitch locale={locale} />
          </div>

          {/* The visible cross is the header button above the overlay; this is
              the same action for keyboard and screen reader users, who cannot
              reach the page behind a modal. */}
          <Dialog.Close className="sr-only focus:not-sr-only focus:relative focus:z-10 focus:mx-4 focus:mb-2 focus:block">
            {t.closeMenu}
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
