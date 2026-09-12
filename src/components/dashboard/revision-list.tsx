"use client";

import { ActionButton } from "@/components/dashboard/ui";
import { restoreProjectRevisionAction } from "@/actions/projects.action";

/**
 * Revision history.
 *
 * Restoring snapshots the current state first, so a restore is itself
 * reversible - the list only ever grows, and no version is lost by accident.
 */
export function RevisionList({
  kind,
  entityId,
  revisions,
}: {
  kind: "project" | "post";
  entityId: string;
  revisions: { id: string; label: string | null; createdAt: Date; authorName: string | null }[];
}) {
  return (
    <ol className="mt-3 divide-y divide-line">
      {revisions.map((revision) => (
        <li key={revision.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
          <div className="min-w-0">
            <p className="truncate">{revision.label ?? "Snapshot"}</p>
            <p className="text-xs text-muted">
              <time dateTime={revision.createdAt.toISOString()}>
                {revision.createdAt.toLocaleString("en-GB")}
              </time>
              {revision.authorName ? ` — ${revision.authorName}` : null}
            </p>
          </div>
          {kind === "project" ? (
            <ActionButton
              action={restoreProjectRevisionAction.bind(null, entityId, revision.id)}
              successMessage="Revision restored"
              confirm={{
                title: "Restore this revision?",
                description:
                  "The current content is snapshotted first, so you can undo this restore.",
                confirmLabel: "Restore",
              }}
            >
              Restore
            </ActionButton>
          ) : null}
        </li>
      ))}
    </ol>
  );
}
