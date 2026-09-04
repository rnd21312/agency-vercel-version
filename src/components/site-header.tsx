"use client";

import Link from "next/link";
import { Menu, MoveUpRight, X } from "lucide-react";
import { useState } from "react";
import type { Locale } from "@/lib/i18n";
import { copy } from "@/lib/content";
import { LocaleSwitch } from "@/components/locale-switch";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";

export function SiteHeader({ locale }: { locale: Locale }) {
  const [open, setOpen] = useState(false);
  const t = copy[locale].nav;
  const links = [[t.work, "work"], [t.services, "services"], [t.studio, "studio"], [t.insights, "insights"]];
  return (
    <header className="fixed inset-x-0 top-0 z-50 px-gutter py-4 mix-blend-difference text-white">
      <div className="mx-auto flex max-w-frame items-center justify-between">
        <Link href={`/${locale}`} className="relative z-50 text-xl font-semibold tracking-[-.06em]" aria-label="Nawa home">nawa<span className="text-signal">●</span></Link>
        <nav className="hidden items-center gap-7 lg:flex" aria-label="Primary navigation">
          {links.map(([label, href]) => <Link key={href} className="text-sm hover:opacity-60" href={`/${locale}/${href}`}>{label}</Link>)}
        </nav>
        <div className="relative z-50 flex items-center gap-1">
          <LocaleSwitch locale={locale} />
          <ThemeToggle />
          <Button asChild variant="outline" size="sm" className="hidden border-white/30 text-white hover:bg-white hover:text-black sm:inline-flex"><Link href={`/${locale}/contact`}>{t.contact}<MoveUpRight className="size-3.5" /></Link></Button>
          <button className="grid size-10 place-items-center lg:hidden" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
        </div>
      </div>
      {open && <div className="fixed inset-0 z-40 flex flex-col justify-end bg-ink p-gutter pb-12 text-white"><nav className="flex flex-col">{links.map(([label, href], index) => <Link onClick={() => setOpen(false)} key={href} className="border-t border-white/20 py-4 text-[clamp(2.5rem,12vw,5rem)] leading-none" href={`/${locale}/${href}`}><sup className="me-3 text-xs">0{index + 1}</sup>{label}</Link>)}</nav></div>}
    </header>
  );
}

