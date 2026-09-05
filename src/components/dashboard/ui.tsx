"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/actions/result";

/**
 * Shared dashboard controls.
 *
 * Every control here performs a real mutation and reports its real outcome.
 * There are no decorative buttons: if an action cannot be carried out, the
 * control is not rendered.
 */

/** Runs a server action, shows the outcome, and refreshes the current route. */
export function ActionButton({
  action,
  children,
  confirm,
  variant = "outline",
  size = "sm",
  className,
  successMessage,
  disabled,
}: {
  action: () => Promise<ActionResult<unknown>>;
  children: ReactNode;
  /** When set, a dialog must be accepted before the action runs. */
  confirm?: { title: string; description: string; confirmLabel: string };
  variant?: "default" | "outline" | "ghost" | "signal";
  size?: "default" | "sm" | "lg" | "icon";
  className?: string;
  successMessage?: string;
  disabled?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);

  async function run() {
    const result = await action();
    if (result.ok) {
      if (successMessage) toast.success(successMessage);
      startTransition(() => router.refresh());
    } else {
      // The action's own message, never a generic "failed".
      toast.error(result.error);
    }
    setOpen(false);
  }

  const [running, setRunning] = useState(false);
  const busy = running || pending;

  const trigger = (
    <Button
      type="button"
      variant={variant}
      size={size}
      className={className}
      disabled={busy || disabled}
      onClick={
        confirm
          ? () => setOpen(true)
          : async () => {
              setRunning(true);
              try {
                await run();
              } finally {
                setRunning(false);
              }
            }
      }
    >
      {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
      {children}
    </Button>
  );

  if (!confirm) return trigger;

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      {trigger}
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-[color-mix(in_srgb,var(--brand)_70%,transparent)]" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-[70] w-[min(92vw,26rem)] -translate-x-1/2 -translate-y-1/2 rounded-lg border border-line bg-surface p-5 text-ink">
          <Dialog.Title className="text-lg font-semibold">{confirm.title}</Dialog.Title>
          <Dialog.Description className="mt-2 text-sm text-muted">
            {confirm.description}
          </Dialog.Description>
          <div className="mt-5 flex justify-end gap-2">
            <Dialog.Close asChild>
              <Button variant="outline" size="sm">
                Cancel
              </Button>
            </Dialog.Close>
            <Button
              variant="signal"
              size="sm"
              disabled={busy}
              onClick={async () => {
                setRunning(true);
                try {
                  await run();
                } finally {
                  setRunning(false);
                }
              }}
            >
              {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
              {confirm.confirmLabel}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

const STATUS_STYLES: Record<string, string> = {
  published: "border-success/40 bg-success/10 text-success",
  draft: "border-line bg-surface-2 text-muted",
  in_review: "border-warning/40 bg-warning/10 text-warning",
  scheduled: "border-accent/40 bg-accent-soft text-accent",
  archived: "border-line bg-surface-2 text-muted",
  trashed: "border-danger/40 bg-danger/10 text-danger",
};

const STATUS_LABELS: Record<string, string> = {
  published: "Published",
  draft: "Draft",
  in_review: "In review",
  scheduled: "Scheduled",
  archived: "Archived",
  trashed: "Trashed",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs",
        STATUS_STYLES[status] ?? "border-line text-muted",
      )}
    >
      {STATUS_LABELS[status] ?? status}
    </span>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: { href: string; label: string };
}) {
  return (
    <div className="rounded-lg border border-dashed border-line p-10 text-center">
      <p className="text-base font-medium">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-muted">{description}</p>
      {action ? (
        <Button asChild variant="signal" size="sm" className="mt-5">
          <Link href={action.href}>{action.label}</Link>
        </Button>
      ) : null}
    </div>
  );
}

export function PageHeading({
  eyebrow,
  title,
  children,
}: {
  eyebrow?: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        {eyebrow ? (
          <p className="text-xs uppercase tracking-[.16em] text-accent">{eyebrow}</p>
        ) : null}
        <h1 className="mt-1 text-2xl font-semibold tracking-[-.02em]">{title}</h1>
      </div>
      {children ? <div className="flex flex-wrap items-center gap-2">{children}</div> : null}
    </div>
  );
}

/** Accessible data table shell: a real caption and scoped headers. */
export function DataTable({
  caption,
  head,
  children,
}: {
  caption: string;
  head: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-lg border border-line bg-surface">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[46rem] text-start text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead className="border-b border-line text-xs text-muted">{head}</thead>
          <tbody>{children}</tbody>
        </table>
      </div>
    </div>
  );
}

export function Th({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <th scope="col" className={cn("p-3 text-start font-medium", className)}>
      {children}
    </th>
  );
}
