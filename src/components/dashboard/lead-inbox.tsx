"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, Loader2, TriangleAlert } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  addLeadNoteAction,
  assignLeadAction,
  exportLeadsAction,
  setLeadStatusAction,
} from "@/actions/admin.action";

/**
 * Lead inbox.
 *
 * A lead is stored before the notification email is attempted, so a delivery
 * failure never loses an enquiry. That is why `notifyError` is shown here in
 * full: the team must know an enquiry arrived that nobody was emailed about.
 */

export type LeadRow = {
  id: string;
  name: string;
  email: string;
  company: string | null;
  budget: string | null;
  message: string;
  status: string;
  locale: string;
  createdAt: string;
  notifiedAt: string | null;
  notifyError: string | null;
  assigneeName: string | null;
  assignedTo: string | null;
};

const STATUS_OPTIONS = ["new", "contacted", "qualified", "won", "lost", "spam"] as const;

export function LeadExportButton({ canExport }: { canExport: boolean }) {
  const [busy, setBusy] = useState(false);
  if (!canExport) return null;

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          const result = await exportLeadsAction();
          if (!result.ok) {
            toast.error(result.error);
            return;
          }
          // Built in the browser from data the server returned, so the file is
          // never written to disk on the server or exposed at a guessable URL.
          const blob = new Blob([result.data.csv], { type: "text/csv;charset=utf-8" });
          const url = URL.createObjectURL(blob);
          const anchor = document.createElement("a");
          anchor.href = url;
          anchor.download = result.data.filename;
          anchor.click();
          URL.revokeObjectURL(url);
        } finally {
          setBusy(false);
        }
      }}
    >
      {busy ? (
        <Loader2 className="size-4 animate-spin" aria-hidden />
      ) : (
        <Download className="size-4" aria-hidden />
      )}
      Export CSV
    </Button>
  );
}

export function LeadList({
  leads,
  staff,
  canUpdate,
  canAssign,
}: {
  leads: LeadRow[];
  staff: { id: string; name: string }[];
  canUpdate: boolean;
  canAssign: boolean;
}) {
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <ul className="space-y-3">
      {leads.map((lead) => (
        <li key={lead.id} className="rounded-lg border border-line bg-surface">
          <button
            type="button"
            aria-expanded={openId === lead.id}
            onClick={() => setOpenId(openId === lead.id ? null : lead.id)}
            className="flex w-full flex-wrap items-center justify-between gap-3 p-4 text-start"
          >
            <span className="min-w-0">
              <span className="block truncate font-medium">{lead.name}</span>
              <span className="block truncate text-xs text-muted">
                {lead.email}
                {lead.company ? ` · ${lead.company}` : ""}
                {lead.budget ? ` · ${lead.budget}` : ""}
              </span>
            </span>
            <span className="flex flex-wrap items-center gap-2 text-xs">
              {lead.notifyError ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-danger/40 bg-danger/10 px-2 py-0.5 text-danger">
                  <TriangleAlert className="size-3" aria-hidden />
                  Not emailed
                </span>
              ) : null}
              <span
                className={cn(
                  "rounded-full border px-2.5 py-0.5",
                  lead.status === "new"
                    ? "border-accent/40 bg-accent-soft text-accent"
                    : lead.status === "won"
                      ? "border-success/40 bg-success/10 text-success"
                      : lead.status === "spam" || lead.status === "lost"
                        ? "border-line bg-surface-2 text-muted"
                        : "border-line text-muted",
                )}
              >
                {lead.status}
              </span>
              <time dateTime={lead.createdAt} className="text-muted">
                {new Date(lead.createdAt).toLocaleDateString("en-GB", {
                  day: "numeric",
                  month: "short",
                })}
              </time>
            </span>
          </button>

          {openId === lead.id ? (
            <LeadDetail lead={lead} staff={staff} canUpdate={canUpdate} canAssign={canAssign} />
          ) : null}
        </li>
      ))}
    </ul>
  );
}

function LeadDetail({
  lead,
  staff,
  canUpdate,
  canAssign,
}: {
  lead: LeadRow;
  staff: { id: string; name: string }[];
  canUpdate: boolean;
  canAssign: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [, startTransition] = useTransition();

  async function run(work: () => Promise<{ ok: boolean; error?: string }>, success: string) {
    setBusy(true);
    try {
      const result = await work();
      if (result.ok) {
        toast.success(success);
        startTransition(() => router.refresh());
      } else {
        toast.error(result.error ?? "That did not work.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4 border-t border-line p-4">
      {lead.notifyError ? (
        <p className="rounded-md border border-danger/40 bg-danger/10 p-3 text-xs text-danger">
          The notification email was not delivered: {lead.notifyError}. The enquiry itself was
          saved — reply directly to {lead.email}.
        </p>
      ) : lead.notifiedAt ? (
        <p className="text-xs text-muted">
          Notification sent {new Date(lead.notifiedAt).toLocaleString("en-GB")}.
        </p>
      ) : null}

      <blockquote
        dir={lead.locale === "ar" ? "rtl" : "ltr"}
        className="whitespace-pre-wrap rounded-md border border-line bg-surface-2 p-3 text-sm"
      >
        {lead.message}
      </blockquote>

      <div className="flex flex-wrap items-end gap-3">
        <label className="block">
          <span className="text-xs uppercase tracking-[.14em] text-muted">Status</span>
          <select
            value={lead.status}
            disabled={!canUpdate || busy}
            onChange={(event) =>
              void run(
                () => setLeadStatusAction(lead.id, event.target.value),
                `Marked ${event.target.value}`,
              )
            }
            className="mt-2 h-11 rounded-md border border-line bg-surface px-3 text-sm"
          >
            {STATUS_OPTIONS.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="text-xs uppercase tracking-[.14em] text-muted">Owner</span>
          <select
            value={lead.assignedTo ?? ""}
            disabled={!canAssign || busy}
            onChange={(event) =>
              void run(
                () => assignLeadAction(lead.id, event.target.value || null),
                event.target.value ? "Lead assigned" : "Lead unassigned",
              )
            }
            className="mt-2 h-11 rounded-md border border-line bg-surface px-3 text-sm"
          >
            <option value="">Unassigned</option>
            {staff.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
          </select>
        </label>

        <a
          href={`mailto:${lead.email}?subject=${encodeURIComponent("Re: your enquiry to Nawa")}`}
          className="inline-flex h-11 items-center rounded-full border border-line px-4 text-sm hover:border-accent"
        >
          Reply by email
        </a>
      </div>

      {canUpdate ? (
        <div>
          <label className="block">
            <span className="text-xs uppercase tracking-[.14em] text-muted">Internal note</span>
            <Textarea
              rows={2}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="What happened on this lead"
            />
          </label>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-2"
            disabled={busy || !note.trim()}
            onClick={() =>
              void run(async () => {
                const result = await addLeadNoteAction(lead.id, note);
                if (result.ok) setNote("");
                return result;
              }, "Note added")
            }
          >
            Add note
          </Button>
        </div>
      ) : null}
    </div>
  );
}
