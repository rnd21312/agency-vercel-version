import { requirePermissionPage } from "@/lib/auth/dal";
import { getAnalyticsSummary } from "@/lib/analytics";
import { viewSummary } from "@/services/admin/insights.service";
import { DataTable, PageHeading, Th } from "@/components/dashboard/ui";

export const dynamic = "force-dynamic";

export default async function AnalyticsPage() {
  await requirePermissionPage("read", "analytics");
  const [views, external] = await Promise.all([viewSummary(30), getAnalyticsSummary()]);

  return (
    <>
      <PageHeading eyebrow="Reporting" title="Analytics" />

      <section className="mb-6 grid gap-3 sm:grid-cols-2">
        <Stat label={`Project views (${views.days} days)`} value={views.projectViews} />
        <Stat label={`Article views (${views.days} days)`} value={views.postViews} />
      </section>

      <p className="mb-6 rounded-md border border-line bg-surface p-3 text-xs text-muted">
        These counts come from this site&apos;s own view table. One reader is counted once per
        item per day; no IP address, user agent or identity is stored.
      </p>

      <div className="grid gap-6 lg:grid-cols-2">
        <TopTable caption="Most viewed projects" rows={views.topProjects} prefix="work" />
        <TopTable caption="Most viewed articles" rows={views.topPosts} prefix="blog" />
      </div>

      <section className="mt-6 rounded-lg border border-line bg-surface p-4">
        <h2 className="text-sm font-semibold">Site-wide analytics</h2>
        {external.configured ? (
          <>
            <p className="mt-2 text-sm text-muted">
              {external.provider} · {external.range}: {external.visitors} visitors,{" "}
              {external.pageviews} pageviews.
            </p>
            <ul className="mt-3 space-y-1 text-sm">
              {external.topPages.map((page) => (
                <li key={page.path} className="flex justify-between gap-3">
                  <span className="min-w-0 truncate font-mono text-xs">{page.path}</span>
                  <span className="tabular-nums text-muted">{page.views}</span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          /* No invented numbers: the reason is stated instead. */
          <p className="mt-2 rounded-md border border-warning/40 bg-warning/10 p-3 text-xs text-warning">
            {external.provider}: {external.reason}
          </p>
        )}
      </section>
    </>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-line bg-surface p-4">
      <p className="text-xs uppercase tracking-[.14em] text-muted">{label}</p>
      <p className="mt-1 text-3xl font-semibold tabular-nums">{value.toLocaleString("en-GB")}</p>
    </div>
  );
}

function TopTable({
  caption,
  rows,
  prefix,
}: {
  caption: string;
  rows: { slug: string; title: string | null; views: number }[];
  prefix: string;
}) {
  if (rows.length === 0) {
    return (
      <div className="rounded-lg border border-line bg-surface p-4">
        <h2 className="text-sm font-semibold">{caption}</h2>
        <p className="mt-2 text-sm text-muted">No views recorded in this period.</p>
      </div>
    );
  }
  return (
    <DataTable
      caption={caption}
      head={
        <tr>
          <Th className="w-[70%]">{caption}</Th>
          <Th className="text-end">Views</Th>
        </tr>
      }
    >
      {rows.map((row) => (
        <tr key={row.slug} className="border-b border-line last:border-0">
          <td className="p-3">
            <span className="block truncate">{row.title ?? row.slug}</span>
            <span className="block truncate text-xs text-muted">
              /en/{prefix}/{row.slug}
            </span>
          </td>
          <td className="p-3 text-end tabular-nums text-muted">{row.views}</td>
        </tr>
      ))}
    </DataTable>
  );
}
