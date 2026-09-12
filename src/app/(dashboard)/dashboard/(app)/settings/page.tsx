import { requirePermissionPage } from "@/lib/auth/dal";
import { can } from "@/lib/auth/permissions";
import { getAllSettings } from "@/services/settings.service";
import { PageHeading } from "@/components/dashboard/ui";
import { SettingsForm } from "@/components/dashboard/settings-form";
import { analyticsStatus } from "@/lib/analytics";
import { emailStatus } from "@/lib/email";
import { storageStatus } from "@/lib/storage";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await requirePermissionPage("read", "settings");
  const settings = await getAllSettings();

  const adapters = [
    { name: "Storage", ...storageStatus() },
    { name: "Email", ...emailStatus() },
    { name: "Analytics", ...analyticsStatus() },
  ];

  return (
    <>
      <PageHeading eyebrow="Configuration" title="Settings" />

      {/* Adapter reality, not aspiration: each row states what is actually
          configured in this environment. */}
      <section className="mb-6 rounded-lg border border-line bg-surface p-4">
        <h2 className="text-sm font-semibold">Integrations</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {adapters.map((adapter) => (
            <li key={adapter.name} className="flex flex-wrap items-baseline gap-x-2">
              <span className="font-medium">{adapter.name}</span>
              <span
                className={
                  adapter.configured
                    ? "rounded-full border border-success/40 bg-success/10 px-2 py-0.5 text-xs text-success"
                    : "rounded-full border border-warning/40 bg-warning/10 px-2 py-0.5 text-xs text-warning"
                }
              >
                {adapter.configured ? "configured" : "not configured"}
              </span>
              <span className="min-w-0 flex-1 text-xs text-muted">{adapter.note}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted">
          Credentials for these adapters live in environment variables and are never stored in the
          database or shown here.
        </p>
      </section>

      <SettingsForm
        canEdit={can(user, "update", "settings")}
        initial={{
          "site.name": settings["site.name"],
          "site.tagline": settings["site.tagline"],
          "contact.email": settings["contact.email"],
          "contact.phone": settings["contact.phone"],
          "contact.address": settings["contact.address"],
          "social.links": settings["social.links"],
          "seo.defaultTitle": settings["seo.defaultTitle"],
          "seo.defaultDescription": settings["seo.defaultDescription"],
          "notifications.leadRecipients": settings["notifications.leadRecipients"],
          "analytics.plausibleDomain": settings["analytics.plausibleDomain"],
          "maintenance.enabled": settings["maintenance.enabled"],
          "consent.enabled": settings["consent.enabled"],
        }}
      />
    </>
  );
}
