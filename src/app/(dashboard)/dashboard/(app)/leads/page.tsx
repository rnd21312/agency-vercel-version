import { requirePermissionPage } from "@/lib/auth/dal";
import { can } from "@/lib/auth/permissions";
import { countLeadsByStatus, listLeads, undeliveredLeadCount } from "@/services/admin/leads.service";
import { listStaff } from "@/services/admin/users.service";
import type { LeadStatus } from "@/db/schema";
import { EmptyState, PageHeading } from "@/components/dashboard/ui";
import { ContentFilters } from "@/components/dashboard/content-filters";
import { LeadExportButton, LeadList } from "@/components/dashboard/lead-inbox";
import { Pagination } from "@/components/ui/pagination";
import { emailStatus } from "@/lib/email";

export const dynamic = "force-dynamic";

const STATUSES: (LeadStatus | "all")[] = [
  "all",
  "new",
  "contacted",
  "qualified",
  "won",
  "lost",
  "spam",
];

export default async function LeadsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}) {
  const user = await requirePermissionPage("read", "lead");
  const params = await searchParams;

  const status = (STATUSES.includes(params.status as LeadStatus) ? params.status : "all") as
    | LeadStatus
    | "all";

  const [result, counts, staff, undelivered] = await Promise.all([
    listLeads({ q: params.q, status, page: Number.parseInt(params.page ?? "1", 10) || 1 }),
    countLeadsByStatus(),
    listStaff(),
    undeliveredLeadCount(),
  ]);

  const email = emailStatus();

  return (
    <>
      <PageHeading eyebrow="Inbox" title="Leads">
        <LeadExportButton canExport={can(user, "export", "lead")} />
      </PageHeading>

      {/* Truthful adapter reporting: the console driver stores nothing and
          sends nothing, and the dashboard says so rather than implying mail. */}
      <p className="mb-4 rounded-md border border-line bg-surface p-3 text-xs text-muted">
        Notification email: <span className="text-ink">{email.driver}</span> — {email.note}
      </p>

      {undelivered > 0 ? (
        <p className="mb-4 rounded-md border border-danger/40 bg-danger/10 p-3 text-xs text-danger">
          {undelivered} enquir{undelivered === 1 ? "y was" : "ies were"} saved but the notification
          email failed. Open each one to see the delivery error.
        </p>
      ) : null}

      <ContentFilters
        basePath="/dashboard/leads"
        statuses={STATUSES}
        counts={counts}
        trashCount={0}
        total={result.total}
      />

      {result.items.length === 0 ? (
        <EmptyState
          title="No enquiries"
          description="Messages sent through the contact form arrive here."
        />
      ) : (
        <LeadList
          canUpdate={can(user, "update", "lead")}
          canAssign={can(user, "assign", "lead")}
          staff={staff.map((person) => ({ id: person.id, name: person.name ?? person.email }))}
          leads={result.items.map((lead) => ({
            id: lead.id,
            name: lead.name,
            email: lead.email,
            company: lead.company,
            budget: lead.budget,
            message: lead.message,
            status: lead.status,
            locale: lead.locale,
            createdAt: lead.createdAt.toISOString(),
            notifiedAt: lead.notifiedAt?.toISOString() ?? null,
            notifyError: lead.notifyError,
            assigneeName: lead.assigneeName,
            assignedTo: lead.assignedTo,
          }))}
        />
      )}

      <Pagination
        locale="en"
        page={result.page}
        totalPages={result.totalPages}
        basePath="/dashboard/leads"
      />
    </>
  );
}
