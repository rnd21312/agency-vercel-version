import { permanentRedirect, notFound } from "next/navigation";

import { isLocale } from "@/lib/i18n";

/** Legacy article URL. See the note in ../page.tsx. */
export default async function InsightArticleRedirect({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  permanentRedirect(`/${locale}/blog/${slug}`);
}
