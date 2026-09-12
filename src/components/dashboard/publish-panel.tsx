"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/dashboard/ui";
import { changeProjectStatusAction } from "@/actions/projects.action";
import { changePostStatusAction } from "@/actions/posts.action";

/**
 * Publishing controls.
 *
 * Which buttons appear depends on the current status and the caller's
 * permission, so nothing is shown that the server would reject. `onBeforeAction`
 * flushes unsaved edits first, so publishing always ships what is on screen.
 */
export function PublishPanel({
  kind,
  id,
  status,
  canPublish,
  publishedAt,
  scheduledFor,
  onBeforeAction,
}: {
  kind: "project" | "post";
  id: string;
  status: string;
  canPublish: boolean;
  publishedAt: string | null;
  scheduledFor: string | null;
  onBeforeAction?: () => Promise<boolean>;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [scheduleAt, setScheduleAt] = useState("");
  const [, startTransition] = useTransition();

  const act = kind === "project" ? changeProjectStatusAction : changePostStatusAction;

  async function run(action: string, extra?: Record<string, unknown>) {
    setBusy(action);
    try {
      if (onBeforeAction) {
        const saved = await onBeforeAction();
        if (!saved) {
          toast.error("Fix the highlighted fields before publishing.");
          return;
        }
      }
      const result = await act({ id, action, ...extra });
      if (result.ok) {
        toast.success(`Content ${action === "submit" ? "submitted for review" : `${action}ed`}`);
        startTransition(() => router.refresh());
      } else {
        toast.error(result.error);
      }
    } finally {
      setBusy(null);
    }
  }

  const spinner = (name: string) =>
    busy === name ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null;

  return (
    <section className="rounded-lg border border-line bg-surface p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">Publishing</h2>
        <StatusBadge status={status} />
      </div>

      <dl className="mt-3 space-y-1 text-xs text-muted">
        {publishedAt ? (
          <div className="flex justify-between">
            <dt>Published</dt>
            <dd>{new Date(publishedAt).toLocaleDateString("en-GB")}</dd>
          </div>
        ) : null}
        {scheduledFor ? (
          <div className="flex justify-between">
            <dt>Scheduled</dt>
            <dd>{new Date(scheduledFor).toLocaleString("en-GB")}</dd>
          </div>
        ) : null}
      </dl>

      <div className="mt-4 space-y-2">
        {!canPublish && status !== "in_review" ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full"
            disabled={busy !== null}
            onClick={() => void run("submit")}
          >
            {spinner("submit")}
            Submit for review
          </Button>
        ) : null}

        {canPublish && status !== "published" ? (
          <Button
            type="button"
            variant="signal"
            size="sm"
            className="w-full"
            disabled={busy !== null}
            onClick={() => void run("publish")}
          >
            {spinner("publish")}
            Publish now
          </Button>
        ) : null}

        {canPublish && status === "published" ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full"
            disabled={busy !== null}
            onClick={() => void run("unpublish")}
          >
            {spinner("unpublish")}
            Unpublish
          </Button>
        ) : null}

        {canPublish ? (
          <div className="rounded-md border border-line p-3">
            <label className="block text-xs uppercase tracking-[.14em] text-muted">
              Schedule
              <input
                type="datetime-local"
                value={scheduleAt}
                onChange={(event) => setScheduleAt(event.target.value)}
                className="mt-2 h-10 w-full rounded border border-line bg-surface px-2 text-sm"
              />
            </label>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-2 w-full"
              disabled={busy !== null || !scheduleAt}
              onClick={() =>
                void run("schedule", { scheduledFor: new Date(scheduleAt).toISOString() })
              }
            >
              {spinner("schedule")}
              Schedule
            </Button>
          </div>
        ) : null}

        {canPublish && status !== "archived" ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="w-full"
            disabled={busy !== null}
            onClick={() => void run("archive")}
          >
            {spinner("archive")}
            Archive
          </Button>
        ) : null}
      </div>
    </section>
  );
}
