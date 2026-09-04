/**
 * Open-redirect protection for any user-supplied `next` / `returnTo` value.
 *
 * Only same-origin, absolute *paths* are allowed. Everything else falls back to
 * `fallback`. Rejected forms include:
 *   - absolute URLs        `https://evil.com`
 *   - protocol-relative    `//evil.com`
 *   - backslash tricks     `/\evil.com`  (some parsers normalise \ to /)
 *   - scheme injection     `javascript:alert(1)`, `data:...`
 *   - control characters   used to smuggle a scheme past a naive check
 */

/**
 * True when the value contains any C0 control character or DEL. These are
 * used to smuggle a scheme past a naive check (e.g. "/	javascript:").
 * Written as a code scan rather than a regex so the intent survives review.
 */
function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code < 32 || code === 127) return true;
  }
  return false;
}

export function safeRedirectPath(value: unknown, fallback = "/dashboard"): string {
  if (typeof value !== "string" || value.length === 0) return fallback;

  // Reject control characters outright rather than trying to normalise them.
  if (hasControlChars(value)) return fallback;

  const cleaned = value.trim();
  if (cleaned.length === 0) return fallback;

  // Must be an absolute path on this origin.
  if (!cleaned.startsWith("/")) return fallback;

  // `//host` and `/\host` both escape to another origin.
  if (cleaned.startsWith("//") || cleaned.startsWith("/\\")) return fallback;

  // Any backslash at all is rejected rather than normalised.
  if (cleaned.includes("\\")) return fallback;

  // A colon before the first delimiter would make this a scheme, not a path.
  if (/^\/[^/?#]*:/.test(cleaned)) return fallback;

  return cleaned;
}

/**
 * Validates a URL supplied by an editor (a redirect destination, a social link)
 * before it is stored or rendered. Returns null when unsafe.
 */
export function safeExternalUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed.length === 0) return null;
  if (hasControlChars(trimmed)) return null;

  // Relative paths are fine and stay internal.
  if (trimmed.startsWith("/")) {
    const path = safeRedirectPath(trimmed, "");
    return path === "" ? null : path;
  }

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }

  // Only these protocols are ever rendered as links.
  if (!["http:", "https:", "mailto:", "tel:"].includes(url.protocol)) return null;
  return url.toString();
}
