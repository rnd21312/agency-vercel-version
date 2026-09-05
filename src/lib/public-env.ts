/**
 * The small slice of configuration that is safe in the browser.
 *
 * `src/lib/env.ts` is server-only and must never be imported from a client
 * component; this module exists so client code has a typed, explicitly
 * allow-listed alternative. Only values that are already public belong here.
 */
export const env = {
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
};
