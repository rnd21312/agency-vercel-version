import type { MetadataRoute } from "next";

import { env } from "@/lib/env";

/**
 * The CMS, the internal APIs and preview URLs must never be indexed. This is
 * belt and braces alongside the `robots` metadata on the dashboard layout: a
 * crawler that ignores one should still be stopped by the other.
 */
export default function robots(): MetadataRoute.Robots {
  const base = env.SITE_URL.replace(/\/$/, "");
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/dashboard", "/dashboard/", "/api/", "/*?preview="],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
