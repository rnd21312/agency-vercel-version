import type { Metadata } from "next";

import { locales, type Locale } from "@/lib/i18n";

/**
 * Localised page metadata.
 *
 * Every public route needs a title, a description and a complete set of
 * alternate-language URLs. Hand-writing the `languages` map per page is how
 * four routes ended up silently falling back to the site-wide default title,
 * so the map is derived from `locales` here instead of retyped at each site.
 */
export function pageMetadata({
  locale,
  path,
  title,
  description,
}: {
  locale: Locale;
  /** Route below the locale segment, e.g. `/studio`. Empty string for home. */
  path: string;
  title: string;
  description: string;
}): Metadata {
  return {
    title,
    description,
    alternates: {
      canonical: `/${locale}${path}`,
      languages: Object.fromEntries(locales.map((code) => [code, `/${code}${path}`])),
    },
    openGraph: {
      title,
      description,
      type: "website",
      locale,
    },
  };
}
