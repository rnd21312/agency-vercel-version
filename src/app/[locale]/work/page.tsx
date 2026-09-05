import { permanentRedirect } from "next/navigation";

import { isLocale } from "@/lib/i18n";
import { notFound } from "next/navigation";

/**
 * The portfolio archive was replaced by Explore. A 308 keeps every previously
 * shared /work link (and its search ranking) pointing at the new experience.
 * Project detail pages stay at /work/[slug] and are untouched.
 */
export default async function WorkArchiveRedirect({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  permanentRedirect(`/${locale}/explore`);
}
