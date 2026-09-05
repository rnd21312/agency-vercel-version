"use client";

import Link from "next/link";
import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Menu, X } from "lucide-react";

import { getDictionary } from "@/lib/dictionary";
import type { Locale } from "@/lib/i18n";
import { LocaleSwitch } from "@/components/locale-switch";
import { ThemeToggle } from "@/components/theme-toggle";

/**
 * Secondary menu, presented as a bottom sheet on small screens.
 *
 * Bottom-anchored so the whole sheet stays inside comfortable thumb reach, and
 * `max-h` leaves the top of the page visible so the sheet reads as a layer
 * rather than a new page. Radix handles focus trapping, restoring focus to the
 * trigger and Escape to close.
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
            aria-label={t.openMenu}
          >
            <Menu className="size-5 shrink-0" aria-hidden />
            <span className="max-w-full truncate">{t.menu}</span>
            <span aria-hidden className="h-0.5 w-6 rounded-full bg-transparent" />
          </button>
        ) : (
          <button
            type="button"
            className="tap-target grid size-10 place-items-center rounded-full text-muted transition-colors hover:bg-ink/8 hover:text-ink dark:hover:bg-white/10"
            aria-label={t.openMenu}
          >
            <Menu className="size-[1.15rem]" aria-hidden />
          </button>
        )}
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay
          className="fixed inset-0 z-[60] bg-[color-mix(in_srgb,var(--brand)_70%,transparent)] data-[state=open]:animate-in data-[state=open]:fade-in"
        />
        <Dialog.Content
          className="safe-bottom fixed inset-x-0 bottom-0 z-[70] max-h-[85dvh] overflow-y-auto rounded-t-xl border-t border-line bg-surface p-5 text-ink shadow-none outline-none"
        >
          <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-line" aria-hidden />

          <div className="mb-2 flex items-center justify-between">
            <Dialog.Title className="text-sm font-semibold uppercase tracking-[.14em] text-muted">
              {t.menu}
            </Dialog.Title>
            <Dialog.Close
              className="tap-target grid size-10 place-items-center rounded-md hover:bg-surface-2"
              aria-label={t.closeMenu}
            >
              <X className="size-5" aria-hidden />
            </Dialog.Close>
          </div>

          <nav aria-label={t.menu}>
            <ul>
              {sections.map((section) => (
                <li key={section.href}>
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

          <div className="mt-5 flex items-center justify-between gap-4">
            <div>
              <p className="mb-1 text-xs uppercase tracking-[.14em] text-muted">
                {getDictionary(locale).locale.label}
              </p>
              <LocaleSwitch locale={locale} />
            </div>
            <div className="text-end">
              <p className="mb-1 text-xs uppercase tracking-[.14em] text-muted">
                {getDictionary(locale).theme.label}
              </p>
              <ThemeToggle locale={locale} />
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
