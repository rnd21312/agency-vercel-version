"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { DataTable, Th, ActionButton } from "@/components/dashboard/ui";
import {
  revokeUserSessionsAction,
  setUserRoleAction,
  setUserStatusAction,
} from "@/actions/admin.action";
import { ROLE_LABELS } from "@/lib/auth/permissions";
import type { Role } from "@/db/schema";

/**
 * Staff account table.
 *
 * Controls the current user is not allowed to use are not rendered — the server
 * refuses them anyway, and showing a control that always fails is worse than
 * showing none.
 */

export type UserRow = {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: string;
  lastLoginAt: string | null;
  activeSessions: number;
};

const STATUSES = ["invited", "active", "suspended"] as const;

export function UserTable({
  users,
  currentUserId,
  manageableRoles,
}: {
  users: UserRow[];
  currentUserId: string;
  /** Roles this actor may assign; an admin cannot create or touch an owner. */
  manageableRoles: Role[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  async function run(key: string, work: () => Promise<{ ok: boolean; error?: string }>) {
    setBusy(key);
    try {
      const result = await work();
      if (result.ok) {
        toast.success("Account updated");
        startTransition(() => router.refresh());
      } else {
        toast.error(result.error ?? "That change was refused.");
      }
    } finally {
      setBusy(null);
    }
  }

  return (
    <DataTable
      caption="Staff accounts"
      head={
        <tr>
          <Th className="w-[30%]">Person</Th>
          <Th>Role</Th>
          <Th>Status</Th>
          <Th>Last sign-in</Th>
          <Th className="text-end">Sessions</Th>
        </tr>
      }
    >
      {users.map((row) => {
        const self = row.id === currentUserId;
        // An admin may not act on an owner; the server enforces this too.
        const editable = !self && manageableRoles.includes(row.role);
        return (
          <tr key={row.id} className="border-b border-line last:border-0">
            <td className="p-3">
              <span className="block font-medium">
                {row.name}
                {self ? <span className="ms-1 text-xs text-accent">(you)</span> : null}
              </span>
              <span className="block truncate text-xs text-muted">{row.email}</span>
            </td>
            <td className="p-3">
              {editable ? (
                <select
                  value={row.role}
                  disabled={busy !== null}
                  aria-label={`Role for ${row.name}`}
                  onChange={(event) =>
                    void run(`${row.id}-role`, () => setUserRoleAction(row.id, event.target.value))
                  }
                  className="h-10 rounded-md border border-line bg-surface px-2 text-sm"
                >
                  {manageableRoles.map((role) => (
                    <option key={role} value={role}>
                      {ROLE_LABELS[role].en}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="text-muted">{ROLE_LABELS[row.role].en}</span>
              )}
            </td>
            <td className="p-3">
              {editable ? (
                <select
                  value={row.status}
                  disabled={busy !== null}
                  aria-label={`Status for ${row.name}`}
                  onChange={(event) =>
                    void run(`${row.id}-status`, () =>
                      setUserStatusAction(row.id, event.target.value),
                    )
                  }
                  className="h-10 rounded-md border border-line bg-surface px-2 text-sm"
                >
                  {STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="text-muted">{row.status}</span>
              )}
            </td>
            <td className="p-3 text-xs text-muted">
              {row.lastLoginAt
                ? new Date(row.lastLoginAt).toLocaleDateString("en-GB", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })
                : "Never"}
            </td>
            <td className="p-3">
              <div className="flex items-center justify-end gap-2">
                <span className="tabular-nums text-muted">{row.activeSessions}</span>
                {editable && row.activeSessions > 0 ? (
                  <ActionButton
                    action={revokeUserSessionsAction.bind(null, row.id)}
                    successMessage="Signed out everywhere"
                    confirm={{
                      title: "Sign this account out?",
                      description: `${row.name} will be signed out of every device on their next request.`,
                      confirmLabel: "Sign out",
                    }}
                  >
                    Sign out
                  </ActionButton>
                ) : null}
              </div>
            </td>
          </tr>
        );
      })}
    </DataTable>
  );
}
