import "server-only";

import { createHmac } from "node:crypto";

import { env } from "@/lib/env";

/**
 * Derives a per-day, per-viewer fingerprint used only to deduplicate view
 * counts.
 *
 * Properties that make this privacy-conscious rather than tracking:
 * - The address and user agent are never stored, only this digest.
 * - The key is salted with the UTC date, so the same visitor produces a
 *   different value tomorrow. Values cannot be correlated across days.
 * - It is an HMAC with a server secret, so a leaked digest cannot be
 *   brute-forced back to an address without also stealing AUTH_SECRET.
 * - It is truncated, which is ample for deduplication and further limits how
 *   much information the value carries.
 */
export function viewerHash(ip: string | null, userAgent: string | null): string {
  const day = new Date().toISOString().slice(0, 10);
  return createHmac("sha256", `${env.AUTH_SECRET}:${day}`)
    .update(`${ip ?? "unknown"}|${userAgent ?? "unknown"}`)
    .digest("hex")
    .slice(0, 32);
}

/** Extracts the client address from proxy headers, falling back to null. */
export function clientIpFrom(headers: Headers): string | null {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim();
  return headers.get("x-real-ip");
}
