"use client";

import Link from "next/link";
import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { getDictionary } from "@/lib/dictionary";
import type { Locale } from "@/lib/i18n";
import { LocaleSwitch } from "@/components/layout/locale-switch";
import { HamburgerIcon } from "@/components/ui/hamburger-icon";
import { LiquidGlass } from "@/components/ui/liquid-glass";

/**
 * Secondary menu, presented as a bottom sheet on small screens.
 *
 * Bottom-anchored so the whole sheet stays inside comfortable thumb reach, and
 * `max-h` leaves the top of the page visible so the sheet reads as a layer
 * rather than a new page. Radix handles focus trapping, restoring focus to the
 * trigger and Escape to close.
 *
 * The sheet is the same pane of liquid glass as the bottom bar it rises out of,
 * so the two read as one surface: the page refracts through the rim rather than
 * disappearing behind a frosted panel. The trigger's icon is one continuous
 * stroke that folds into a cross - see `hamburger-icon.tsx`.
 *
 * The rows arrive one after another on a short stagger, which is what makes the
 * sheet feel like it opens rather than appears. All of it is CSS, and all of it
 * is off under reduced motion.
 */
export function MenuSheet({
  locale,
  variant = "header",
}: {
  locale: Locale;
  /** `bottom-nav` renders the trigger as a bottom-bar item rather than an icon button. */
  variant?: "header" | "bottom-nav";
}) {
  const [open, setOpen] = useState(false);
  const t = getDictionary(locale).nav;

  const sections = [
    { href: `/${locale}/explore`, label: t.explore },
    { href: `/${locale}/services`, label: t.services },
    { href: `/${locale}/studio`, label: t.studio },
    { href: `/${locale}/blog`, label: t.blog },
    { href: `/${locale}/contact`, label: t.contact },
  ];

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        {variant === "bottom-nav" ? (
          <button
            type="button"
            className="flex min-h-[56px] w-full flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] text-muted transition-colors"
            aria-label={open ? t.closeMenu : t.openMenu}
            aria-expanded={open}
          >
            <HamburgerIcon open={open} size={20} strokeWidth={3.4} />
            <span className="max-w-full truncate">{t.menu}</span>
          </button>
        ) : (
          <button
            type="button"
            className="tap-target relative isolate grid size-11 place-items-center overflow-hidden rounded-full text-ink transition-colors"
            aria-label={open ? t.closeMenu : t.openMenu}
            aria-expanded={open}
          >
            <LiquidGlass radius={999} blur={7} refraction={28} bezel={12} />
            <HamburgerIcon open={open} size={22} className="relative z-10" />
          </button>
        )}
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className="menu-sheet-overlay fixed inset-0 z-[60] bg-[color-mix(in_srgb,var(--brand)_70%,transparent)]" />
        <Dialog.Content
          className="menu-sheet safe-bottom fixed inset-x-0 bottom-0 z-[70] max-h-[85dvh] overflow-y-auto rounded-t-[28px] border-t border-[color-mix(in_oklab,var(--ink)_18%,transparent)] p-5 text-ink outline-none"
        >
          {/* The same pane as the bar below it. Behind the content, which is why
              it is first and why everything after it carries a stacking index. */}
          <LiquidGlass radius={28} blur={14} refraction={30} bezel={18} />
          <div className="relative z-10 mx-auto mb-4 h-1 w-10 rounded-full bg-line" aria-hidden />

          <div className="relative z-10 mb-2 flex items-center justify-between">
            <Dialog.Title className="text-sm font-semibold uppercase tracking-[.14em] text-muted">
              {t.menu}
            </Dialog.Title>
            <Dialog.Close
              className="tap-target grid size-10 place-items-center rounded-md hover:bg-surface-2"
              aria-label={t.closeMenu}
            >
              <HamburgerIcon open size={20} />
            </Dialog.Close>
          </div>

          <nav aria-label={t.menu} className="relative z-10">
            <ul>
              {sections.map((section) => (
                <li key={section.href} data-sheet-row>
                  <Link
                    href={section.href}
                    onClick={() => setOpen(false)}
                    className="flex min-h-[52px] items-center border-b border-line text-lg"
                  >
                    {section.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="relative z-10 mt-5" data-sheet-row>
            <p className="mb-1 text-xs uppercase tracking-[.14em] text-muted">
              {getDictionary(locale).locale.label}
            </p>
            <LocaleSwitch locale={locale} />
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
