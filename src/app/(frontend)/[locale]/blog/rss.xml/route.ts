import { NextResponse } from "next/server";

import { isLocale } from "@/lib/i18n";
import { env } from "@/lib/env";
import { listPublishedPosts } from "@/services/blog.service";
import { getDictionary } from "@/lib/dictionary";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Escapes the five XML predefined entities so titles cannot break the feed. */
function xml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ locale: string }> },
) {
  const { locale } = await params;
  if (!isLocale(locale)) return new NextResponse("Not found", { status: 404 });

  const t = getDictionary(locale).blog;
  const posts = await listPublishedPosts(locale);
  const self = `${env.SITE_URL}/${locale}/blog/rss.xml`;

  const items = posts
    .map((post) => {
      const link = `${env.SITE_URL}/${locale}/blog/${post.slug}`;
      return [
        "    <item>",
        `      <title>${xml(post.title)}</title>`,
        `      <link>${xml(link)}</link>`,
        `      <guid isPermaLink="true">${xml(link)}</guid>`,
        post.publishedAt ? `      <pubDate>${post.publishedAt.toUTCString()}</pubDate>` : "",
        post.excerpt ? `      <description>${xml(post.excerpt)}</description>` : "",
        post.category ? `      <category>${xml(post.category.name)}</category>` : "",
        "    </item>",
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n");

  const feed = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${xml(`Nawa — ${t.title}`)}</title>
    <link>${xml(`${env.SITE_URL}/${locale}/blog`)}</link>
    <description>${xml(t.intro)}</description>
    <language>${locale}</language>
    <atom:link href="${xml(self)}" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>
`;

  return new NextResponse(feed, {
    headers: {
      "content-type": "application/rss+xml; charset=utf-8",
      "cache-control": "public, s-maxage=600, stale-while-revalidate=3600",
    },
  });
}
