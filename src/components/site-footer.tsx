import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { Locale } from "@/lib/i18n";
import { copy } from "@/lib/content";

export function SiteFooter({ locale }: { locale: Locale }) {
  const t = copy[locale];
  return <footer className="bg-brand px-gutter pb-8 pt-24 text-on-brand">
    <div className="mx-auto max-w-frame">
      <p className="eyebrow text-signal">{t.cta}</p>
      <Link href={`/${locale}/contact`} className="mt-8 flex max-w-5xl items-end justify-between border-b border-on-brand/25 pb-8 text-[clamp(3.2rem,8vw,8rem)] leading-[.9] tracking-[-.07em] hover:text-signal"><span>{t.talk}</span><ArrowUpRight className="mb-2 size-[.55em] shrink-0" /></Link>
      <div className="mt-20 grid gap-10 border-t border-on-brand/15 pt-7 text-sm md:grid-cols-4">
        <div><div className="text-2xl font-semibold tracking-[-.06em]">nawa<span className="text-signal">●</span></div><p className="mt-3 max-w-48 text-on-brand/70">Independent brand and digital studio.</p></div>
        <div><p className="eyebrow text-on-brand/60">Explore</p><div className="mt-4 flex flex-col gap-2"><Link href={`/${locale}/work`}>{t.nav.work}</Link><Link href={`/${locale}/services`}>{t.nav.services}</Link><Link href={`/${locale}/studio`}>{t.nav.studio}</Link></div></div>
        <div><p className="eyebrow text-on-brand/60">Social</p><div className="mt-4 flex flex-col gap-2"><a href="#">Instagram</a><a href="#">LinkedIn</a><a href="#">Behance</a></div></div>
        <div><p className="eyebrow text-on-brand/60">Talk</p><a className="mt-4 block" href="mailto:hello@nawa.studio">hello@nawa.studio</a><p className="mt-2 text-on-brand/70">Dubai · Riyadh · Remote</p></div>
      </div>
      <div className="mt-16 flex justify-between text-xs text-on-brand/60"><span>© {new Date().getFullYear()} Nawa Studio</span><span>EN / العربية</span></div>
    </div>
  </footer>;
}

