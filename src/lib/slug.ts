/**
 * Slug, tag and hashtag normalisation.
 *
 * Pure functions, no database. These are the single source of truth for how a
 * human-typed label collapses to a storage key, which is what prevents
 * "#Brand Identity", "#brand-identity" and "#BRANDIDENTITY" becoming three rows.
 */

/**
 * Latin transliteration is deliberately NOT attempted for Arabic: mangling
 * Arabic into ASCII produces unreadable slugs. Arabic characters are kept as-is
 * and percent-encoded by the browser, which round-trips correctly.
 */
// `\p{Mark}` matters: Arabic diacritics such as shadda are combining marks, not
// letters. Excluding them splits a single word ("تخيّل") into two.
const KEEP = /[\p{Letter}\p{Number}\p{Mark}]/u;

function toWords(input: string): string[] {
  const words: string[] = [];
  let current = "";
  for (const char of input.normalize("NFKC")) {
    if (KEEP.test(char)) {
      current += char;
    } else if (current) {
      words.push(current);
      current = "";
    }
  }
  if (current) words.push(current);
  return words;
}

/**
 * URL slug: lowercase, words joined by single hyphens, no leading or trailing
 * separator. Empty input yields "" so callers can decide on a fallback.
 */
export function slugify(input: string): string {
  return toWords(input.toLowerCase()).join("-").slice(0, 200);
}

/**
 * Storage key for a hashtag: lowercase with ALL separators removed.
 *
 * Hashtags have no internal punctuation once normalised, so spacing and
 * hyphenation differences cannot create duplicates.
 */
export function normalizeHashtag(input: string): string {
  const withoutHash = input.trim().replace(/^#+/, "");
  return toWords(withoutHash.toLowerCase()).join("").slice(0, 100);
}

/**
 * Display form of a hashtag, preserving the author's capitalisation but
 * stripping the leading hash and any separators.
 */
export function hashtagLabel(input: string): string {
  const withoutHash = input.trim().replace(/^#+/, "");
  return toWords(withoutHash).join("").slice(0, 100);
}

/** Parses `#one #two-three text` into unique normalised hashtag keys. */
export function extractHashtags(input: string): { slug: string; label: string }[] {
  const matches = input.match(/#[\p{Letter}\p{Number}_-]+/gu) ?? [];
  const seen = new Map<string, string>();
  for (const match of matches) {
    const slug = normalizeHashtag(match);
    if (!slug) continue;
    if (!seen.has(slug)) seen.set(slug, hashtagLabel(match));
  }
  return [...seen].map(([slug, label]) => ({ slug, label }));
}

/**
 * Appends `-2`, `-3` ... until the slug is not in `taken`.
 * Used for slug collision handling in the editors.
 */
export function uniqueSlug(base: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  const root = base || "untitled";
  if (!used.has(root)) return root;
  let n = 2;
  while (used.has(`${root}-${n}`)) n++;
  return `${root}-${n}`;
}

/** Words per minute used for reading-time estimates. */
export const WORDS_PER_MINUTE = 200;

/**
 * Reading time in whole minutes, minimum 1. Strips HTML so markup does not
 * inflate the count, and counts Arabic words the same way as Latin ones.
 */
export function readingMinutes(html: string): number {
  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ");
  const words = text.split(/\s+/).filter((w) => KEEP.test(w)).length;
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE));
}

/** Word and character counts for the editor status bar. */
export function countContent(html: string): { words: number; characters: number } {
  const text = html.replace(/<[^>]+>/g, " ");
  return {
    words: text.split(/\s+/).filter((w) => KEEP.test(w)).length,
    characters: text.replace(/\s+/g, " ").trim().length,
  };
}
