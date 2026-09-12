import { requirePermissionPage } from "@/lib/auth/dal";
import { can } from "@/lib/auth/permissions";
import { listRedirects } from "@/services/admin/redirects.service";
import { EmptyState, PageHeading } from "@/components/dashboard/ui";
import { RedirectManager } from "@/components/dashboard/redirect-manager";

export const dynamic = "force-dynamic";

export default async function RedirectsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const user = await requirePermissionPage("read", "redirect");
  const { q } = await searchParams;
  const rows = await listRedirects(q);

  return (
    <>
      <PageHeading eyebrow="Routing" title="Redirects" />

      <p className="mb-4 rounded-md border border-line bg-surface p-3 text-xs text-muted">
        Renaming the slug of a published project or article creates a redirect here automatically,
        for both locales. A rule that would create a loop is refused.
      </p>

      {rows.length === 0 && !can(user, "create", "redirect") ? (
        <EmptyState title="No redirects" description="Nothing is being forwarded right now." />
      ) : (
        <RedirectManager
          canEdit={can(user, "update", "redirect")}
          canDelete={can(user, "delete", "redirect")}
          redirects={rows.map((row) => ({
            id: row.id,
            source: row.source,
            destination: row.destination,
            statusCode: row.statusCode,
            active: row.active,
            note: row.note,
            hits: row.hits,
          }))}
        />
      )}
    </>
  );
}
