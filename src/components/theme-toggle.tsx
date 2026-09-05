"use client";

import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Check, Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

import { cn } from "@/lib/utils";
import { getDictionary } from "@/lib/dictionary";
import type { Locale } from "@/lib/i18n";

/**
 * Light / dark / system selector.
 *
 * `next-themes` persists the choice in localStorage and applies the class
 * before paint, so there is no flash on reload. "System" is a real third state,
 * not a starting value: choosing it clears the stored preference and follows
 * the OS from then on.
 */
export function ThemeToggle({ locale = "en" }: { locale?: Locale }) {
  const { theme, setTheme } = useTheme();
  const t = getDictionary(locale).theme;

  const options = [
    { value: "light", label: t.light, Icon: Sun },
    { value: "dark", label: t.dark, Icon: Moon },
    { value: "system", label: t.system, Icon: Monitor },
  ] as const;

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          className="tap-target grid size-10 place-items-center rounded-full text-current transition-colors hover:bg-ink/8 dark:hover:bg-white/10"
          aria-label={t.label}
        >
          {/*
            The icon follows the `.dark` class rather than React state. The
            server cannot know the OS preference, so deriving it in JavaScript
            would need a post-hydration state flip; CSS gets it right in the
            first paint with no effect and no mismatch.
          */}
          <Sun className="size-[1.15rem] dark:hidden" aria-hidden />
          <Moon className="hidden size-[1.15rem] dark:block" aria-hidden />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={8}
          className="z-[70] min-w-44 rounded-md border border-line bg-surface p-1 text-ink"
        >
          <DropdownMenu.Label className="px-3 py-2 text-xs uppercase tracking-[.14em] text-muted">
            {t.label}
          </DropdownMenu.Label>
          {options.map(({ value, label, Icon }) => (
            <DropdownMenu.Item
              key={value}
              onSelect={() => setTheme(value)}
              className={cn(
                "flex cursor-pointer items-center gap-2.5 rounded px-3 py-2.5 text-sm outline-none",
                "data-[highlighted]:bg-surface-2",
              )}
            >
              <Icon className="size-4 shrink-0" aria-hidden />
              <span className="flex-1">{label}</span>
              {/* `theme` is undefined until next-themes hydrates, so the server
                  and first client render agree: no tick, then the real one. */}
              {theme === value ? <Check className="size-4 text-accent" aria-hidden /> : null}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
