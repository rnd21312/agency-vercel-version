import Image from "next/image";
import Link from "next/link";
import { Copy, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";

import { requirePermissionPage } from "@/lib/auth/dal";
import { can } from "@/lib/auth/permissions";
import { countPostsByStatus, listAdminPosts } from "@/services/admin/posts.service";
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
  createPostAction,
  duplicatePostAction,
  purgePostAction,
  restorePostAction,
  trashPostAction,
} from "@/actions/posts.action";

export const dynamic = "force-dynamic";

const STATUSES: (ContentStatus | "all")[] = [
  "all",
  "draft",
  "in_review",
  "scheduled",
  "published",
  "archived",
];

export default async function PostsListPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; view?: string; sort?: string; page?: string }>;
}) {
  const user = await requirePermissionPage("read", "post");
  const params = await searchParams;

  const view = params.view === "trash" ? "trash" : "active";
  const status = (STATUSES.includes(params.status as ContentStatus) ? params.status : "all") as
    | ContentStatus
    | "all";

  // Authors may only see and manage their own articles; every other role that
  // can read posts sees all of them.
  const ownOnly = user.role === "author" ? user.id : undefined;

  const [result, counts] = await Promise.all([
    listAdminPosts({
      locale: "en",
      q: params.q,
      status,
      view,
      authorId: ownOnly,
      sort: (params.sort as "recent" | "oldest" | "title") ?? "recent",
      page: Number.parseInt(params.page ?? "1", 10) || 1,
    }),
    countPostsByStatus(ownOnly),
  ]);

  const mayCreate = can(user, "create", "post");

  return (
    <>
      <PageHeading eyebrow="Content" title="Blog">
        {mayCreate ? (
          <NewContentDialog
            action={createPostAction}
            trigger={
              <>
                <Plus className="size-4" aria-hidden />
                New article
              </>
            }
            title="New article"
            description="Give the article a working title in both languages. You can change everything later."
          />
        ) : null}
      </PageHeading>

      <ContentFilters
        basePath="/dashboard/posts"
        statuses={STATUSES}
        counts={counts.byStatus}
        trashCount={counts.trash}
        total={result.total}
      />

      {result.items.length === 0 ? (
        <EmptyState
          title={view === "trash" ? "Trash is empty" : "No articles yet"}
          description={
            view === "trash"
              ? "Articles you move to trash appear here and can be restored."
              : "Write the first article to open the blog."
          }
        />
      ) : (
        <DataTable
          caption="Blog articles"
          head={
            <tr>
              <Th className="w-[40%]">Title</Th>
              <Th>Author</Th>
              <Th>Status</Th>
              <Th>Updated</Th>
              <Th className="text-end">Actions</Th>
            </tr>
          }
        >
          {result.items.map((row) => {
            const mine = row.authorId === user.id;
            const mayEdit = can(user, "update", "post", { ownerId: row.authorId });
            const mayDelete = can(user, "delete", "post", { ownerId: row.authorId });
            return (
              <tr key={row.id} className="border-b border-line last:border-0">
                <td className="p-3">
                  <div className="flex items-center gap-3">
                    <div className="relative size-10 shrink-0 overflow-hidden rounded border border-line bg-surface-2">
                      {row.coverUrl ? (
                        <Image src={row.coverUrl} alt="" fill sizes="40px" className="object-cover" />
                      ) : null}
                    </div>
                    <div className="min-w-0">
                      {mayEdit ? (
                        <Link
                          href={`/dashboard/posts/${row.id}`}
                          className="block truncate font-medium hover:text-accent"
                        >
                          {row.title}
                        </Link>
                      ) : (
                        <span className="block truncate font-medium">{row.title}</span>
                      )}
                      <span className="block truncate text-xs text-muted">
                        /{row.slug} · {row.readingMinutes} min
                        {row.categoryName ? ` · ${row.categoryName}` : ""}
                      </span>
                    </div>
                  </div>
                </td>
                <td className="p-3 text-muted">
                  {row.authorName ?? "—"}
                  {mine ? <span className="ms-1 text-xs text-accent">(you)</span> : null}
                </td>
                <td className="p-3">
                  <StatusBadge status={row.status} />
                </td>
                <td className="p-3 text-xs text-muted">
                  <time dateTime={row.updatedAt.toISOString()}>
                    {row.updatedAt.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                  </time>
                </td>
                <td className="p-3">
                  <div className="flex flex-wrap items-center justify-end gap-1.5">
                    {view === "trash" ? (
                      <>
                        {mayEdit ? (
                          <ActionButton
                            action={restorePostAction.bind(null, row.id)}
                            successMessage="Article restored"
                          >
                            <RotateCcw className="size-3.5" aria-hidden />
                            Restore
                          </ActionButton>
                        ) : null}
                        {mayDelete ? (
                          <ActionButton
                            action={purgePostAction.bind(null, row.id)}
                            successMessage="Article permanently deleted"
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
                        {mayCreate ? (
                          <ActionButton action={duplicatePostAction.bind(null, row.id)}>
                            <Copy className="size-3.5" aria-hidden />
                            Duplicate
                          </ActionButton>
                        ) : null}
                        {mayDelete ? (
                          <ActionButton
                            action={trashPostAction.bind(null, row.id)}
                            successMessage="Moved to trash"
                            confirm={{
                              title: "Move to trash?",
                              description: `"${row.title}" will be removed from the public blog. You can restore it from the trash.`,
                              confirmLabel: "Move to trash",
                            }}
                          >
                            <Trash2 className="size-3.5" aria-hidden />
                            Trash
                          </ActionButton>
                        ) : null}
                        {mayEdit ? (
                          <Link
                            href={`/dashboard/posts/${row.id}`}
                            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line px-3 text-xs hover:border-accent"
                          >
                            <Pencil className="size-3.5" aria-hidden />
                            Edit
                          </Link>
                        ) : null}
                      </>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </DataTable>
      )}

      <Pagination
        locale="en"
        page={result.page}
        totalPages={result.totalPages}
        basePath="/dashboard/posts"
      />
    </>
  );
}
