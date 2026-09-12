"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { saveSettingsAction } from "@/actions/admin.action";

/**
 * Site settings form.
 *
 * Only values that are safe to keep in the database live here. API keys,
 * connection strings and SMTP credentials are read from the environment and are
 * deliberately absent: anything on this page is editable through a browser and
 * ends up in every database backup.
 */

type Localized = { en: string; ar: string };

export type SettingsValues = {
  "site.name": Localized;
  "site.tagline": Localized;
  "contact.email": string;
  "contact.phone": string;
  "contact.address": Localized;
  "social.links": { label: string; href: string }[];
  "seo.defaultTitle": Localized;
  "seo.defaultDescription": Localized;
  "notifications.leadRecipients": string[];
  "analytics.plausibleDomain": string;
  "maintenance.enabled": boolean;
  "consent.enabled": boolean;
};

export function SettingsForm({
  initial,
  canEdit,
}: {
  initial: SettingsValues;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const [recipients, setRecipients] = useState(initial["notifications.leadRecipients"].join(", "));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  function set<K extends keyof SettingsValues>(key: K, value: SettingsValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  function setLocalized(key: "site.name" | "site.tagline" | "contact.address" | "seo.defaultTitle" | "seo.defaultDescription", locale: "en" | "ar", value: string) {
    setValues((current) => ({ ...current, [key]: { ...current[key], [locale]: value } }));
  }

  async function submit() {
    setSaving(true);
    try {
      const result = await saveSettingsAction({
        ...values,
        "notifications.leadRecipients": recipients
          .split(/[\s,]+/)
          .map((value) => value.trim())
          .filter(Boolean),
      });
      if (result.ok) {
        toast.success("Settings saved");
        setErrors({});
        router.refresh();
      } else {
        setErrors(result.fieldErrors ?? {});
        toast.error(result.error);
      }
    } finally {
      setSaving(false);
    }
  }

  const LOCALIZED: {
    key: "site.name" | "site.tagline" | "contact.address" | "seo.defaultTitle" | "seo.defaultDescription";
    label: string;
    multiline?: boolean;
  }[] = [
    { key: "site.name", label: "Site name" },
    { key: "site.tagline", label: "Tagline" },
    { key: "contact.address", label: "Address", multiline: true },
    { key: "seo.defaultTitle", label: "Default SEO title" },
    { key: "seo.defaultDescription", label: "Default meta description", multiline: true },
  ];

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
      className="space-y-6"
    >
      <section className="space-y-4 rounded-lg border border-line bg-surface p-4">
        <h2 className="text-sm font-semibold">Identity and SEO defaults</h2>
        {LOCALIZED.map((field) => (
          <div key={field.key} className="grid gap-3 md:grid-cols-2">
            {(["en", "ar"] as const).map((locale) => (
              <label key={locale} className="block">
                <span className="text-xs uppercase tracking-[.14em] text-muted">
                  {field.label} ({locale.toUpperCase()})
                </span>
                {field.multiline ? (
                  <Textarea
                    rows={2}
                    dir={locale === "ar" ? "rtl" : "ltr"}
                    disabled={!canEdit}
                    value={values[field.key][locale]}
                    onChange={(event) => setLocalized(field.key, locale, event.target.value)}
                  />
                ) : (
                  <Input
                    dir={locale === "ar" ? "rtl" : "ltr"}
                    disabled={!canEdit}
                    value={values[field.key][locale]}
                    onChange={(event) => setLocalized(field.key, locale, event.target.value)}
                  />
                )}
                {errors[field.key] ? (
                  <span className="mt-1 block text-xs text-danger">{errors[field.key]}</span>
                ) : null}
              </label>
            ))}
          </div>
        ))}
      </section>

      <section className="space-y-4 rounded-lg border border-line bg-surface p-4">
        <h2 className="text-sm font-semibold">Contact</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <label className="block">
            <span className="text-xs uppercase tracking-[.14em] text-muted">Public email</span>
            <Input
              type="email"
              dir="ltr"
              disabled={!canEdit}
              value={values["contact.email"]}
              onChange={(event) => set("contact.email", event.target.value)}
            />
            {errors["contact.email"] ? (
              <span className="mt-1 block text-xs text-danger">{errors["contact.email"]}</span>
            ) : null}
          </label>
          <label className="block">
            <span className="text-xs uppercase tracking-[.14em] text-muted">Phone</span>
            <Input
              dir="ltr"
              disabled={!canEdit}
              value={values["contact.phone"]}
              onChange={(event) => set("contact.phone", event.target.value)}
            />
          </label>
        </div>
        <label className="block">
          <span className="text-xs uppercase tracking-[.14em] text-muted">
            Lead notification recipients
          </span>
          <Input
            dir="ltr"
            disabled={!canEdit}
            value={recipients}
            placeholder="studio@example.com, newbusiness@example.com"
            onChange={(event) => setRecipients(event.target.value)}
          />
          {errors["notifications.leadRecipients"] ? (
            <span className="mt-1 block text-xs text-danger">
              {errors["notifications.leadRecipients"]}
            </span>
          ) : null}
          <span className="mt-1 block text-xs text-muted">
            Comma separated. Delivery still depends on the configured email adapter.
          </span>
        </label>
      </section>

      <section className="space-y-3 rounded-lg border border-line bg-surface p-4">
        <h2 className="text-sm font-semibold">Social links</h2>
        {values["social.links"].map((link, index) => (
          <div key={index} className="grid gap-2 sm:grid-cols-[1fr_2fr_auto]">
            <Input
              disabled={!canEdit}
              placeholder="Label"
              value={link.label}
              onChange={(event) =>
                set(
                  "social.links",
                  values["social.links"].map((l, i) =>
                    i === index ? { ...l, label: event.target.value } : l,
                  ),
                )
              }
            />
            <Input
              dir="ltr"
              disabled={!canEdit}
              placeholder="https://"
              value={link.href}
              onChange={(event) =>
                set(
                  "social.links",
                  values["social.links"].map((l, i) =>
                    i === index ? { ...l, href: event.target.value } : l,
                  ),
                )
              }
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!canEdit}
              onClick={() =>
                set("social.links", values["social.links"].filter((_, i) => i !== index))
              }
            >
              Remove
            </Button>
          </div>
        ))}
        {errors["social.links"] ? (
          <p className="text-xs text-danger">{errors["social.links"]}</p>
        ) : null}
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!canEdit}
          onClick={() => set("social.links", [...values["social.links"], { label: "", href: "" }])}
        >
          Add link
        </Button>
      </section>

      <section className="space-y-3 rounded-lg border border-line bg-surface p-4">
        <h2 className="text-sm font-semibold">Analytics and privacy</h2>
        <label className="block">
          <span className="text-xs uppercase tracking-[.14em] text-muted">Plausible domain</span>
          <Input
            dir="ltr"
            disabled={!canEdit}
            placeholder="nawa.example"
            value={values["analytics.plausibleDomain"]}
            onChange={(event) => set("analytics.plausibleDomain", event.target.value)}
          />
          <span className="mt-1 block text-xs text-muted">
            The Plausible script host is an environment variable, not a setting.
          </span>
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            disabled={!canEdit}
            checked={values["consent.enabled"]}
            onChange={(event) => set("consent.enabled", event.target.checked)}
            className="size-4 accent-[var(--accent)]"
          />
          Show the cookie consent notice
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            disabled={!canEdit}
            checked={values["maintenance.enabled"]}
            onChange={(event) => set("maintenance.enabled", event.target.checked)}
            className="size-4 accent-[var(--accent)]"
          />
          Maintenance mode — the public site shows a holding page
        </label>
      </section>

      {canEdit ? (
        <Button type="submit" variant="signal" disabled={saving}>
          {saving ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
          Save settings
        </Button>
      ) : (
        <p className="text-sm text-muted">Your role can view these settings but not change them.</p>
      )}
    </form>
  );
}
