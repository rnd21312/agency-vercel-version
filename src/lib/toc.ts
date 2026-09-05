import { slugify } from "@/lib/slug";

export type Heading = { id: string; text: string; level: 2 | 3 | 4 };

/**
 * Extracts H2-H4 headings from sanitised article HTML and gives each one a
 * stable `id`, returning both the rewritten HTML and the heading list.
 *
 * Done in one pass on the server so the table of contents and the anchors can
 * never disagree, and so no client-side DOM walk is needed after hydration.
 *
 * Ids are derived from the heading text and de-duplicated with a numeric
 * suffix, so two sections called "Process" still get distinct anchors.
 */
export function extractHeadings(html: string): { html: string; headings: Heading[] } {
  const headings: Heading[] = [];
  const used = new Set<string>();

  const rewritten = html.replace(
    /<h([234])([^>]*)>([\s\S]*?)<\/h\1>/gi,
    (match, levelRaw: string, attrs: string, inner: string) => {
      const level = Number(levelRaw) as 2 | 3 | 4;
      const text = inner.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
      if (!text) return match;

      let id = slugify(text) || `section-${headings.length + 1}`;
      if (used.has(id)) {
        let n = 2;
        while (used.has(`${id}-${n}`)) n++;
        id = `${id}-${n}`;
      }
      used.add(id);
      headings.push({ id, text, level });

      // Preserve any existing attributes; only add the id.
      const cleaned = attrs.replace(/\sid="[^"]*"/gi, "");
      return `<h${level}${cleaned} id="${id}">${inner}</h${level}>`;
    },
  );

  return { html: rewritten, headings };
}
