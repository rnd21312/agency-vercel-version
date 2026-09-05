import sanitizeHtml from "sanitize-html";

/**
 * HTML sanitisation for anything that ends up inside `dangerouslySetInnerHTML`.
 *
 * One profile, for staff-authored editorial content:
 *
 * - `sanitizeRichText` for staff-authored editorial content. Generous, but
 *   still an allowlist: no `<script>`, no event handlers, no `javascript:`.
 *   Editors are trusted, but an editor account can be compromised, and a stored
 *   XSS in a CMS is the classic path from one hijacked login to every visitor.
 *
 * The public site has no user-generated content, so there is only one profile.
 */

const SAFE_PROTOCOLS = ["http", "https", "mailto", "tel"];

const richTextOptions: sanitizeHtml.IOptions = {
  allowedTags: [
    "p", "br", "strong", "em", "u", "s", "sub", "sup",
    "h2", "h3", "h4",
    "ul", "ol", "li",
    "blockquote", "figure", "figcaption",
    "a", "img", "video", "source",
    "table", "thead", "tbody", "tr", "th", "td",
    "hr", "code", "pre", "span", "div",
    // Task lists render as a list with a disabled checkbox per item. The input
    // is display-only: `disabled` is forced below, so it can never post data.
    "input",
  ],
  allowedAttributes: {
    a: ["href", "title", "target", "rel"],
    ul: ["data-type"],
    li: ["data-type", "data-checked"],
    input: ["type", "checked", "disabled"],
    img: ["src", "alt", "title", "width", "height", "loading", "decoding"],
    video: ["src", "poster", "controls", "playsinline", "preload", "width", "height"],
    source: ["src", "type"],
    span: ["class"],
    div: ["class"],
    code: ["class"],
    pre: ["class"],
    th: ["colspan", "rowspan", "scope"],
    td: ["colspan", "rowspan"],
  },
  allowedSchemes: SAFE_PROTOCOLS,
  allowedSchemesAppliedToAttributes: ["href", "src"],
  // Block `<a href="//evil.com">` style protocol-relative escapes.
  allowProtocolRelative: false,
  transformTags: {
    // Only ever a read-only checkbox; anything else is dropped entirely.
    input: (tagName, attribs) =>
      attribs.type === "checkbox"
        ? { tagName, attribs: { type: "checkbox", disabled: "disabled", ...(attribs.checked !== undefined ? { checked: "checked" } : {}) } }
        : { tagName: "span", attribs: {} },
    a: (tagName, attribs) => {
      const href = attribs.href ?? "";
      const external = /^https?:\/\//i.test(href);
      return {
        tagName,
        attribs: {
          ...attribs,
          // Any link opening a new tab must not hand the opener over.
          ...(attribs.target === "_blank"
            ? { rel: mergeRel(attribs.rel, ["noopener", "noreferrer"]) }
            : {}),
          ...(external && !attribs.rel ? { rel: "noopener noreferrer" } : {}),
        },
      };
    },
  },
};

function mergeRel(existing: string | undefined, required: string[]): string {
  const parts = new Set((existing ?? "").split(/\s+/).filter(Boolean));
  for (const value of required) parts.add(value);
  return [...parts].join(" ");
}

export function sanitizeRichText(html: string): string {
  return sanitizeHtml(html, richTextOptions);
}

/** Strips every tag. Used for excerpts, meta descriptions and search indexing. */
export function stripHtml(html: string): string {
  return sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} })
    .replace(/\s+/g, " ")
    .trim();
}
