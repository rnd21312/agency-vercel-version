"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Locale } from "@/lib/i18n";
import { switchLocalePath } from "@/lib/i18n";

export function LocaleSwitch({ locale }: { locale: Locale }) {
  const pathname = usePathname();
  const nextLocale = locale === "en" ? "ar" : "en";
  return <Link className="rounded-full px-3 py-2 text-xs font-semibold uppercase tracking-[.18em] hover:bg-ink/5 dark:hover:bg-white/10" href={switchLocalePath(pathname, nextLocale)} hrefLang={nextLocale}>{nextLocale}</Link>;
}

