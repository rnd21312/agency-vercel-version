import Image from "next/image";
import Link from "next/link";
import { Copy, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";

import { requirePermissionPage } from "@/lib/auth/dal";
import { can } from "@/lib/auth/permissions";
import {
  countProjectsByStatus,
  listAdminProjects,
  type ProjectListFilters,
} from "@/services/admin/projects.service";
import type { ContentStatus } from "@/db/schema";
import {
  ActionButton,
  DataTable,
  EmptyState,
  PageHeading,
  StatusBadge,
  Th,
} from "@/components/dashboard/ui";
import { ContentFilters } from "@/components/dashboard/content-filters";
import { NewContentDialog } from "@/components/dashboard/new-content-dialog";
import { Pagination } from "@/components/ui/pagination";
import {
  duplicateProjectAction,
  purgeProjectAction,
  restoreProjectAction,
  trashProjectAction,
} from "@/actions/projects.action";
import { createProjectAction } from "@/actions/projects.action";

export const dynamic = "force-dynamic";

const STATUSES: (ContentStatus | "all")[] = [
  "all",
  "draft",
  "in_review",
  "scheduled",
  "published",
  "archived",
];

export default async function PortfolioListPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; view?: string; sort?: string; page?: string }>;
}) {
  const user = await requirePermissionPage("read", "project");
  const params = await searchParams;

  const view = params.view === "trash" ? "trash" : "active";
  const status = (STATUSES.includes(params.status as ContentStatus) ? params.status : "all") as
    | ContentStatus
    | "all";

  const filters: ProjectListFilters = {
    locale: "en",
    q: params.q,
    status,
    view,
    sort: (params.sort as ProjectListFilters["sort"]) ?? "recent",
    page: Number.parseInt(params.page ?? "1", 10) || 1,
  };

  const [result, counts] = await Promise.all([listAdminProjects(filters), countProjectsByStatus()]);

  const mayCreate = can(user, "create", "project");
  const mayDelete = can(user, "delete", "project", { ownerId: null });

  return (
    <>
      <PageHeading eyebrow="Content" title="Portfolio">
        {mayCreate ? (
          <NewContentDialog
            action={createProjectAction}
            trigger={
              <>
                <Plus className="size-4" aria-hidden />
                New project
              </>
            }
            title="New project"
            description="Give the project a working title in both languages. You can change everything later."
          />
        ) : null}
      </PageHeading>

      <ContentFilters
        basePath="/dashboard/portfolio"
        statuses={STATUSES}
        counts={counts.byStatus}
        trashCount={counts.trash}
        total={result.total}
      />

      {result.items.length === 0 ? (
        <EmptyState
          title={view === "trash" ? "Trash is empty" : "No projects yet"}
          description={
            view === "trash"
              ? "Projects you move to trash appear here and can be restored."
              : "Create your first case study to populate Explore."
          }
        />
      ) : (
        <DataTable
          caption="Portfolio projects"
          head={
            <tr>
              <Th className="w-[40%]">Title</Th>
              <Th>Client</Th>
              <Th>Status</Th>
              <Th>Updated</Th>
              <Th className="text-end">Actions</Th>
            </tr>
          }
        >
          {result.items.map((row) => (
            <tr key={row.id} className="border-b border-line last:border-0">
              <td className="p-3">
                <div className="flex items-center gap-3">
                  <div className="relative size-10 shrink-0 overflow-hidden rounded border border-line bg-surface-2">
                    {row.coverUrl ? (
                      <Image src={row.coverUrl} alt="" fill sizes="40px" className="object-cover" />
                    ) : null}
                  </div>
                  <div className="min-w-0">
                    <Link
                      href={`/dashboard/portfolio/${row.id}`}
                      className="block truncate font-medium hover:text-accent"
                    >
                      {row.title}
                    </Link>
                    <span className="block truncate text-xs text-muted">/{row.slug}</span>
                  </div>
                </div>
              </td>
              <td className="p-3 text-muted">{row.clientName ?? "—"}</td>
              <td className="p-3">
                <StatusBadge status={row.status} />
              </td>
              <td className="p-3 text-xs text-muted">
                <time dateTime={row.updatedAt.toISOString()}>
                  {row.updatedAt.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                </time>
                {row.updatedByName ? <span className="block">{row.updatedByName}</span> : null}
              </td>
              <td className="p-3">
                <div className="flex flex-wrap items-center justify-end gap-1.5">
                  {view === "trash" ? (
                    <>
                      <ActionButton
                        action={restoreProjectAction.bind(null, row.id)}
                        successMessage="Project restored"
                      >
                        <RotateCcw className="size-3.5" aria-hidden />
                        Restore
                      </ActionButton>
                      {mayDelete ? (
                        <ActionButton
                          action={purgeProjectAction.bind(null, row.id)}
                          successMessage="Project permanently deleted"
                          confirm={{
                            title: "Delete permanently?",
                            description: `"${row.title}" and all of its content will be removed. This cannot be undone.`,
                            confirmLabel: "Delete permanently",
                          }}
                        >
                          <Trash2 className="size-3.5" aria-hidden />
                          Delete
                        </ActionButton>
                      ) : null}
                    </>
                  ) : (
                    <>
                      <ActionButton action={duplicateProjectAction.bind(null, row.id)}>
                        <Copy className="size-3.5" aria-hidden />
                        Duplicate
                      </ActionButton>
                      <ActionButton
                        action={trashProjectAction.bind(null, row.id)}
                        successMessage="Moved to trash"
                        confirm={{
                          title: "Move to trash?",
                          description: `"${row.title}" will be removed from the public site. You can restore it from the trash.`,
                          confirmLabel: "Move to trash",
                        }}
                      >
                        <Trash2 className="size-3.5" aria-hidden />
                        Trash
                      </ActionButton>
                      <Link
                        href={`/dashboard/portfolio/${row.id}`}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line px-3 text-xs hover:border-accent"
                      >
                        <Pencil className="size-3.5" aria-hidden />
                        Edit
                      </Link>
                    </>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </DataTable>
      )}

      <Pagination
        locale="en"
        page={result.page}
        totalPages={result.totalPages}
        basePath="/dashboard/portfolio"
      />
    </>
  );
}
