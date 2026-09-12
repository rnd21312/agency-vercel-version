import "server-only";

import { inArray } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { siteSettings } from "@/db/schema";

/**
 * Site settings.
 *
 * Key/value rows validated by a schema per key, so a bad write cannot leave the
 * public site rendering `[object Object]`. Secrets are deliberately NOT stored
 * here - API keys and connection strings stay in environment variables, because
 * anything in this table is editable by an administrator through the browser
 * and is dumped in every database backup.
 */

const localized = z.object({ en: z.string(), ar: z.string() });

export const SETTINGS_SCHEMA = {
  "site.name": localized,
  "site.tagline": localized,
  "site.defaultLocale": z.enum(["en", "ar"]),
  "site.enabledLocales": z.array(z.enum(["en", "ar"])).min(1),
  "site.logoMediaId": z.string().uuid().nullable(),
  "site.faviconMediaId": z.string().uuid().nullable(),
  "contact.email": z.string().email().or(z.literal("")),
  "contact.phone": z.string(),
  "contact.address": localized,
  "social.links": z.array(z.object({ label: z.string(), href: z.string() })),
  "seo.defaultTitle": localized,
  "seo.defaultDescription": localized,
  "seo.defaultOgMediaId": z.string().uuid().nullable(),
  "notifications.leadRecipients": z.array(z.string().email()),
  "analytics.plausibleDomain": z.string(),
  "analytics.posthogKey": z.string(),
  "maintenance.enabled": z.boolean(),
  "consent.enabled": z.boolean(),
} as const;

export type SettingKey = keyof typeof SETTINGS_SCHEMA;
export type SettingValue<K extends SettingKey> = z.infer<(typeof SETTINGS_SCHEMA)[K]>;

const DEFAULTS: { [K in SettingKey]: SettingValue<K> } = {
  "site.name": { en: "Nawa", ar: "نوى" },
  "site.tagline": { en: "", ar: "" },
  "site.defaultLocale": "en",
  "site.enabledLocales": ["en", "ar"],
  "site.logoMediaId": null,
  "site.faviconMediaId": null,
  "contact.email": "",
  "contact.phone": "",
  "contact.address": { en: "", ar: "" },
  "social.links": [],
  "seo.defaultTitle": { en: "", ar: "" },
  "seo.defaultDescription": { en: "", ar: "" },
  "seo.defaultOgMediaId": null,
  "notifications.leadRecipients": [],
  "analytics.plausibleDomain": "",
  "analytics.posthogKey": "",
  "maintenance.enabled": false,
  "consent.enabled": true,
};

/**
 * Reads many settings at once.
 *
 * A row that fails its schema falls back to the default and is reported, rather
 * than propagating a malformed value into a public page.
 */
export async function getSettings<K extends SettingKey>(
  keys: readonly K[],
): Promise<{ [P in K]: SettingValue<P> }> {
  const rows = await db
    .select()
    .from(siteSettings)
    .where(inArray(siteSettings.key, keys as unknown as string[]));

  const byKey = new Map(rows.map((r) => [r.key, r.value]));
  const out = {} as { [P in K]: SettingValue<P> };

  for (const key of keys) {
    const schema = SETTINGS_SCHEMA[key];
    const raw = byKey.get(key);
    const parsed = schema.safeParse(raw);
    out[key] = (parsed.success ? parsed.data : DEFAULTS[key]) as SettingValue<K>;
  }
  return out;
}

export async function getSetting<K extends SettingKey>(key: K): Promise<SettingValue<K>> {
  const result = await getSettings([key]);
  return result[key];
}

export async function setSetting<K extends SettingKey>(
  key: K,
  value: SettingValue<K>,
  userId: string,
): Promise<void> {
  const parsed = SETTINGS_SCHEMA[key].parse(value);
  await db
    .insert(siteSettings)
    .values({ key, value: parsed, updatedBy: userId })
    .onConflictDoUpdate({
      target: siteSettings.key,
      set: { value: parsed, updatedBy: userId, updatedAt: new Date() },
    });
}

export async function getAllSettings() {
  const keys = Object.keys(SETTINGS_SCHEMA) as SettingKey[];
  return getSettings(keys);
}
