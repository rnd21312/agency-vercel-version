import type { MetadataRoute } from "next";
import { insights, projects, services } from "@/lib/content";
import { locales } from "@/lib/i18n";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_SITE_URL || "https://nawa.studio";
  const routes = ["", "/work", "/services", "/studio", "/insights", "/contact"];
  const staticRoutes = locales.flatMap((locale) => routes.map((route) => ({ url: `${base}/${locale}${route}`, lastModified: new Date(), changeFrequency: route ? "monthly" as const : "weekly" as const, priority: route ? .8 : 1 })));
  const dynamic = locales.flatMap((locale) => [...projects.map((x) => `${base}/${locale}/work/${x.slug}`), ...services.map((x) => `${base}/${locale}/services/${x.slug}`), ...insights.map((x) => `${base}/${locale}/insights/${x.slug}`)]).map((url) => ({ url, lastModified: new Date(), changeFrequency: "monthly" as const, priority: .7 }));
  return [...staticRoutes, ...dynamic];
}

