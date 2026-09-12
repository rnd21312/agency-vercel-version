import { permanentRedirect, notFound } from "next/navigation";

import { isLocale } from "@/lib/i18n";

/**
 * `/blog` is the canonical name for editorial content (documented in
 * docs/ARCHITECTURE.md). `/insights` was the earlier name and 308s here so
 * existing links and any accumulated search ranking are preserved.
 */
export default async function InsightsRedirect({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  permanentRedirect(`/${locale}/blog`);
}
