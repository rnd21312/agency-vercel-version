import { requirePermissionPage } from "@/lib/auth/dal";
import { can } from "@/lib/auth/permissions";
import { listAuditEvents, listUsers } from "@/services/admin/users.service";
import type { Role } from "@/db/schema";
import { PageHeading } from "@/components/dashboard/ui";
import { UserTable } from "@/components/dashboard/user-table";

export const dynamic = "force-dynamic";

const ALL_ROLES: Role[] = ["owner", "admin", "editor", "author", "seo", "viewer"];

export default async function UsersPage() {
  const user = await requirePermissionPage("read", "user");

  const [rows, audit] = await Promise.all([
    listUsers(),
    can(user, "read", "audit") ? listAuditEvents(40) : Promise.resolve([]),
  ]);

  // Only an owner may act on another owner, so an admin never sees that option.
  const manageableRoles = user.role === "owner" ? ALL_ROLES : ALL_ROLES.filter((r) => r !== "owner");

  return (
    <>
      <PageHeading eyebrow="Team" title="Staff accounts" />

      <p className="mb-4 rounded-md border border-line bg-surface p-3 text-xs text-muted">
        Suspending an account revokes its sessions immediately — the next request from that browser
        is rejected. Accounts are created with the invite script, never with a shared password.
      </p>

      <UserTable
        currentUserId={user.id}
        manageableRoles={manageableRoles}
        users={rows.map((row) => ({
          id: row.id,
          name: row.name,
          email: row.email,
          role: row.role,
          status: row.status,
          lastLoginAt: row.lastLoginAt?.toISOString() ?? null,
          activeSessions: row.activeSessions,
        }))}
      />

      {audit.length > 0 ? (
        <section className="mt-6 rounded-lg border border-line bg-surface p-4">
          <h2 className="text-sm font-semibold">Recent activity</h2>
          <ol className="mt-3 space-y-2 text-sm">
            {audit.map((event) => (
              <li key={event.id} className="flex flex-wrap gap-x-2 border-b border-line pb-2 last:border-0">
                <time dateTime={event.createdAt.toISOString()} className="text-xs text-muted">
                  {event.createdAt.toLocaleString("en-GB")}
                </time>
                <span className="text-xs text-muted">{event.actorName ?? "System"}</span>
                <span className="min-w-0 flex-1">{event.summary}</span>
              </li>
            ))}
          </ol>
        </section>
      ) : null}
    </>
  );
}
