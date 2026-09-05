import sanitizeHtml from "sanitize-html";

/**
 * HTML sanitisation for anything that ends up inside `dangerouslySetInnerHTML`.
 *
 * Two profiles, because the two content sources deserve different trust:
 *
 * - `sanitizeRichText` for staff-authored editorial content. Generous, but
 *   still an allowlist: no `<script>`, no event handlers, no `javascript:`.
 *   Editors are trusted, but an editor account can be compromised, and a stored
 *   XSS in a CMS is the classic path from one hijacked login to every visitor.
 *
 * - `sanitizeComment` for visitor-submitted text. Deliberately tiny: basic
 *   emphasis and links only, with `rel="ugc nofollow noopener"` forced onto
 *   every link so comments cannot be used to pass link equity or to open a
 *   tab-nabbing window.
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
  ],
  allowedAttributes: {
    a: ["href", "title", "target", "rel"],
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

const commentOptions: sanitizeHtml.IOptions = {
  allowedTags: ["p", "br", "strong", "em", "code", "a", "blockquote", "ul", "ol", "li"],
  allowedAttributes: { a: ["href", "title"] },
  allowedSchemes: SAFE_PROTOCOLS,
  allowProtocolRelative: false,
  transformTags: {
    a: (tagName, attribs) => ({
      tagName,
      attribs: {
        href: attribs.href ?? "",
        target: "_blank",
        // Visitor links are user-generated content: never vouch for them.
        rel: "ugc nofollow noopener noreferrer",
      },
    }),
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

export function sanitizeComment(html: string): string {
  return sanitizeHtml(html, commentOptions);
}

/** Strips every tag. Used for excerpts, meta descriptions and search indexing. */
export function stripHtml(html: string): string {
  return sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} })
    .replace(/\s+/g, " ")
    .trim();
}
