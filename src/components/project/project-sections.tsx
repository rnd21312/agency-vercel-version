import Image from "next/image";

import { sanitizeRichText } from "@/lib/sanitize";
import type { Locale } from "@/lib/i18n";

/**
 * Renders the constrained case-study block set.
 *
 * This is deliberately a fixed vocabulary of blocks, not an open page builder:
 * every block has a known shape, so the public rendering stays predictable,
 * accessible and on-brand no matter what an editor assembles.
 *
 * Block `data` holds both locales - `{ en: {...}, ar: {...} }` - plus any
 * locale-neutral fields such as media ids. Unknown block types render nothing
 * rather than throwing, so an older page never breaks after a deploy.
 */

type Section = { id: string; type: string; sort: number; data: Record<string, unknown> };

/** Reads a localised field from a block, falling back to the other locale. */
function localised(data: Record<string, unknown>, locale: Locale, field: string): string {
  const primary = data[locale] as Record<string, unknown> | undefined;
  const fallback = data[locale === "en" ? "ar" : "en"] as Record<string, unknown> | undefined;
  const value = primary?.[field] ?? fallback?.[field];
  return typeof value === "string" ? value : "";
}

function RichText({ html }: { html: string }) {
  if (!html) return null;
  return (
    <div
      className="prose-body max-w-2xl [&_a]:text-accent [&_a]:underline [&_h2]:mt-8 [&_h2]:text-2xl [&_h3]:mt-6 [&_h3]:text-xl [&_li]:my-1 [&_p]:my-4 [&_ul]:list-disc [&_ul]:ps-6 [&_ol]:list-decimal [&_ol]:ps-6"
      // Sanitised on the way in; never rendered raw.
      dangerouslySetInnerHTML={{ __html: sanitizeRichText(html) }}
    />
  );
}

export function ProjectSections({
  sections,
  locale,
}: {
  sections: Section[];
  locale: Locale;
}) {
  if (sections.length === 0) return null;

  return (
    <div className="space-y-10">
      {sections.map((section) => {
        switch (section.type) {
          case "richText":
            return <RichText key={section.id} html={localised(section.data, locale, "html")} />;

          case "quote": {
            const quote = localised(section.data, locale, "quote");
            if (!quote) return null;
            const attribution = localised(section.data, locale, "attribution");
            return (
              <figure key={section.id} className="border-s-2 border-accent ps-5">
                <blockquote className="text-xl leading-relaxed">{quote}</blockquote>
                {attribution ? (
                  <figcaption className="mt-2 text-sm text-muted">{attribution}</figcaption>
                ) : null}
              </figure>
            );
          }

          case "metrics": {
            const items = (section.data.items as { value: string; label: Record<string, string> }[]) ?? [];
            if (items.length === 0) return null;
            return (
              <dl key={section.id} className="grid grid-cols-2 gap-6 md:grid-cols-3">
                {items.map((item, i) => (
                  <div key={i}>
                    <dt className="sr-only">{item.label?.[locale] ?? ""}</dt>
                    <dd>
                      <span className="block text-3xl font-semibold tabular-nums">{item.value}</span>
                      <span className="mt-1 block text-sm text-muted">
                        {item.label?.[locale] ?? ""}
                      </span>
                    </dd>
                  </div>
                ))}
              </dl>
            );
          }

          case "process": {
            const steps = (section.data.steps as { title: Record<string, string>; body: Record<string, string> }[]) ?? [];
            if (steps.length === 0) return null;
            return (
              <ol key={section.id} className="space-y-6">
                {steps.map((step, i) => (
                  <li key={i} className="border-t border-line pt-4">
                    <span className="text-xs tabular-nums text-muted">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <h3 className="mt-1 text-lg font-medium">{step.title?.[locale] ?? ""}</h3>
                    <p className="prose-body mt-1 text-muted">{step.body?.[locale] ?? ""}</p>
                  </li>
                ))}
              </ol>
            );
          }

          case "splitMedia": {
            const html = localised(section.data, locale, "html");
            const url = typeof section.data.mediaUrl === "string" ? section.data.mediaUrl : null;
            const alt = localised(section.data, locale, "alt");
            return (
              <div key={section.id} className="grid gap-6 md:grid-cols-2 md:items-center">
                <RichText html={html} />
                {url ? (
                  <div className="relative aspect-[4/3] overflow-hidden rounded-[var(--radius-media)] border border-line">
                    <Image
                      src={url}
                      alt={alt}
                      fill
                      loading="lazy"
                      sizes="(min-width: 768px) 45vw, 100vw"
                      className="object-cover"
                    />
                  </div>
                ) : null}
              </div>
            );
          }

          case "fullImage": {
            const url = typeof section.data.mediaUrl === "string" ? section.data.mediaUrl : null;
            if (!url) return null;
            return (
              <div
                key={section.id}
                className="relative aspect-[16/9] overflow-hidden rounded-[var(--radius-media)] border border-line"
              >
                <Image
                  src={url}
                  alt={localised(section.data, locale, "alt")}
                  fill
                  loading="lazy"
                  sizes="(min-width: 1024px) 60vw, 100vw"
                  className="object-cover"
                />
              </div>
            );
          }

          case "callToAction": {
            const label = localised(section.data, locale, "label");
            const href = typeof section.data.href === "string" ? section.data.href : null;
            if (!label || !href) return null;
            return (
              <p key={section.id}>
                <a
                  href={href}
                  className="inline-flex min-h-[44px] items-center rounded-md bg-accent px-5 text-sm text-[var(--on-accent)]"
                >
                  {label}
                </a>
              </p>
            );
          }

          // `servicesList`, `gallery` and `relatedProjects` are rendered by the
          // page shell from structured relations, not from block data.
          default:
            return null;
        }
      })}
    </div>
  );
}
