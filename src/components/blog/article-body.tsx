import Image from "next/image";

import { sanitizeRichText } from "@/lib/sanitize";
import { extractHeadings, type Heading } from "@/lib/toc";
import type { Locale } from "@/lib/i18n";

/**
 * Article rendering.
 *
 * `prepareArticle` runs on the server and does three things in one pass:
 * sanitise the HTML, add stable ids to headings, and collect those headings for
 * the table of contents. Doing it once means the contents list and the anchors
 * can never disagree, and the client does not have to walk the DOM after
 * hydration to build a contents list.
 */

type Section = { id: string; type: string; sort: number; data: Record<string, unknown> };

export type PreparedBlock =
  | { kind: "html"; id: string; html: string }
  | { kind: "image"; id: string; url: string; alt: string; caption: string }
  | { kind: "video"; id: string; url: string; poster: string | null; caption: string }
  | { kind: "quote"; id: string; quote: string; attribution: string }
  | { kind: "callout"; id: string; tone: "note" | "warning"; html: string };

function localised(data: Record<string, unknown>, locale: Locale, field: string): string {
  const primary = data[locale] as Record<string, unknown> | undefined;
  const fallback = data[locale === "en" ? "ar" : "en"] as Record<string, unknown> | undefined;
  const value = primary?.[field] ?? fallback?.[field];
  return typeof value === "string" ? value : "";
}

export function prepareArticle(
  sections: Section[],
  locale: Locale,
): { blocks: PreparedBlock[]; headings: Heading[] } {
  const blocks: PreparedBlock[] = [];
  const headings: Heading[] = [];

  for (const section of sections) {
    switch (section.type) {
      case "richText": {
        const raw = localised(section.data, locale, "html");
        if (!raw) break;
        const { html, headings: found } = extractHeadings(sanitizeRichText(raw));
        headings.push(...found);
        blocks.push({ kind: "html", id: section.id, html });
        break;
      }
      case "fullImage":
      case "image": {
        const url = typeof section.data.mediaUrl === "string" ? section.data.mediaUrl : null;
        if (!url) break;
        blocks.push({
          kind: "image",
          id: section.id,
          url,
          alt: localised(section.data, locale, "alt"),
          caption: localised(section.data, locale, "caption"),
        });
        break;
      }
      case "video": {
        const url = typeof section.data.mediaUrl === "string" ? section.data.mediaUrl : null;
        if (!url) break;
        blocks.push({
          kind: "video",
          id: section.id,
          url,
          poster: typeof section.data.posterUrl === "string" ? section.data.posterUrl : null,
          caption: localised(section.data, locale, "caption"),
        });
        break;
      }
      case "quote": {
        const quote = localised(section.data, locale, "quote");
        if (!quote) break;
        blocks.push({
          kind: "quote",
          id: section.id,
          quote,
          attribution: localised(section.data, locale, "attribution"),
        });
        break;
      }
      case "callout": {
        const raw = localised(section.data, locale, "html");
        if (!raw) break;
        blocks.push({
          kind: "callout",
          id: section.id,
          tone: section.data.tone === "warning" ? "warning" : "note",
          html: sanitizeRichText(raw),
        });
        break;
      }
      default:
        break;
    }
  }

  return { blocks, headings };
}

/**
 * Typographic rules live here rather than on every block: a comfortable measure,
 * heading rhythm, and list indentation that uses logical properties so Arabic
 * lists indent from the correct side.
 */
const PROSE = [
  "prose-body max-w-[68ch]",
  "[&_p]:my-5",
  "[&_h2]:mt-12 [&_h2]:mb-3 [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:scroll-mt-24",
  "[&_h3]:mt-8 [&_h3]:mb-2 [&_h3]:text-xl [&_h3]:font-semibold [&_h3]:scroll-mt-24",
  "[&_h4]:mt-6 [&_h4]:mb-2 [&_h4]:text-lg [&_h4]:font-semibold [&_h4]:scroll-mt-24",
  "[&_ul]:my-5 [&_ul]:list-disc [&_ul]:ps-6",
  "[&_ol]:my-5 [&_ol]:list-decimal [&_ol]:ps-6",
  "[&_li]:my-1.5",
  "[&_a]:text-accent [&_a]:underline [&_a]:underline-offset-2",
  "[&_blockquote]:my-6 [&_blockquote]:border-s-2 [&_blockquote]:border-accent [&_blockquote]:ps-5 [&_blockquote]:text-lg",
  "[&_code]:rounded [&_code]:bg-surface-2 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:text-[.9em]",
  "[&_pre]:my-6 [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-surface-2 [&_pre]:p-4",
  "[&_pre_code]:bg-transparent [&_pre_code]:p-0",
  "[&_hr]:my-10 [&_hr]:border-line",
  "[&_table]:my-6 [&_table]:w-full [&_table]:text-sm",
  "[&_th]:border-b [&_th]:border-line [&_th]:p-2 [&_th]:text-start",
  "[&_td]:border-b [&_td]:border-line [&_td]:p-2",
].join(" ");

export function ArticleBody({ blocks }: { blocks: PreparedBlock[] }) {
  return (
    <div className="space-y-2">
      {blocks.map((block) => {
        switch (block.kind) {
          case "html":
            return (
              <div
                key={block.id}
                className={PROSE}
                dangerouslySetInnerHTML={{ __html: block.html }}
              />
            );

          case "image":
            return (
              <figure key={block.id} className="my-8">
                <div className="relative aspect-[16/9] overflow-hidden rounded-[var(--radius-media)] border border-line bg-surface-2">
                  <Image
                    src={block.url}
                    alt={block.alt}
                    fill
                    loading="lazy"
                    sizes="(min-width: 1024px) 60vw, 100vw"
                    className="object-cover"
                  />
                </div>
                {block.caption ? (
                  <figcaption className="mt-2 text-xs text-muted">{block.caption}</figcaption>
                ) : null}
              </figure>
            );

          case "video":
            return (
              <figure key={block.id} className="my-8">
                <video
                  controls
                  playsInline
                  preload="metadata"
                  poster={block.poster ?? undefined}
                  className="w-full rounded-[var(--radius-media)] border border-line bg-black"
                />
                {block.caption ? (
                  <figcaption className="mt-2 text-xs text-muted">{block.caption}</figcaption>
                ) : null}
              </figure>
            );

          case "quote":
            return (
              <figure key={block.id} className="my-8 border-s-2 border-accent ps-5">
                <blockquote className="text-xl leading-relaxed">{block.quote}</blockquote>
                {block.attribution ? (
                  <figcaption className="mt-2 text-sm text-muted">{block.attribution}</figcaption>
                ) : null}
              </figure>
            );

          case "callout":
            return (
              <aside
                key={block.id}
                className={
                  block.tone === "warning"
                    ? "my-8 rounded-md border border-warning bg-[color-mix(in_srgb,var(--warning)_10%,transparent)] p-4"
                    : "my-8 rounded-md border border-line bg-surface-2 p-4"
                }
              >
                <div className={PROSE} dangerouslySetInnerHTML={{ __html: block.html }} />
              </aside>
            );

          default:
            return null;
        }
      })}
    </div>
  );
}
