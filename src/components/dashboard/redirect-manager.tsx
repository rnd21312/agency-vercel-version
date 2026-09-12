"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ActionButton, DataTable, Th } from "@/components/dashboard/ui";
import { deleteRedirectAction, saveRedirectAction } from "@/actions/admin.action";

/**
 * Redirect table with an inline "add" row.
 *
 * The server refuses a redirect that would loop or point at itself and returns
 * the offending path; that message is shown verbatim rather than replaced with
 * a generic failure, because the editor needs to know which rule to fix.
 */

export type RedirectItem = {
  id: string;
  source: string;
  destination: string;
  statusCode: number;
  active: boolean;
  note: string | null;
  hits: number;
};

const CODES = [301, 302, 307, 308] as const;

export function RedirectManager({
  redirects,
  canEdit,
  canDelete,
}: {
  redirects: RedirectItem[];
  canEdit: boolean;
  canDelete: boolean;
}) {
  const router = useRouter();
  const [source, setSource] = useState("");
  const [destination, setDestination] = useState("");
  const [statusCode, setStatusCode] = useState<number>(301);
  const [busy, setBusy] = useState(false);
  const [, startTransition] = useTransition();

  async function add() {
    setBusy(true);
    try {
      const result = await saveRedirectAction({
        source: source.trim(),
        destination: destination.trim(),
        statusCode,
        active: true,
      });
      if (result.ok) {
        toast.success("Redirect saved");
        setSource("");
        setDestination("");
        startTransition(() => router.refresh());
      } else {
        toast.error(result.error);
      }
    } finally {
      setBusy(false);
    }
  }

  async function toggle(item: RedirectItem) {
    const result = await saveRedirectAction({
      id: item.id,
      source: item.source,
      destination: item.destination,
      statusCode: item.statusCode,
      active: !item.active,
      note: item.note,
    });
    if (result.ok) {
      toast.success(item.active ? "Redirect disabled" : "Redirect enabled");
      startTransition(() => router.refresh());
    } else {
      toast.error(result.error);
    }
  }

  return (
    <>
      {canEdit ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void add();
          }}
          className="mb-5 grid gap-3 rounded-lg border border-line bg-surface p-4 sm:grid-cols-[1fr_1fr_7rem_auto]"
        >
          <label className="block">
            <span className="text-xs uppercase tracking-[.14em] text-muted">From</span>
            <Input
              dir="ltr"
              required
              value={source}
              onChange={(event) => setSource(event.target.value)}
              placeholder="/en/old-page"
            />
          </label>
          <label className="block">
            <span className="text-xs uppercase tracking-[.14em] text-muted">To</span>
            <Input
              dir="ltr"
              required
              value={destination}
              onChange={(event) => setDestination(event.target.value)}
              placeholder="/en/new-page"
            />
          </label>
          <label className="block">
            <span className="text-xs uppercase tracking-[.14em] text-muted">Code</span>
            <select
              value={statusCode}
              onChange={(event) => setStatusCode(Number(event.target.value))}
              className="mt-2 h-11 w-full rounded-md border border-line bg-surface px-2 text-sm"
            >
              {CODES.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-end">
            <Button type="submit" variant="signal" size="sm" disabled={busy}>
              <Plus className="size-4" aria-hidden />
              Add
            </Button>
          </div>
        </form>
      ) : null}

      <DataTable
        caption="Redirects"
        head={
          <tr>
            <Th className="w-[35%]">From</Th>
            <Th className="w-[35%]">To</Th>
            <Th>Code</Th>
            <Th>Hits</Th>
            <Th className="text-end">Actions</Th>
          </tr>
        }
      >
        {redirects.map((item) => (
          <tr key={item.id} className="border-b border-line last:border-0">
            <td className="p-3 font-mono text-xs" dir="ltr">
              {item.source}
            </td>
            <td className="p-3 font-mono text-xs" dir="ltr">
              {item.destination}
            </td>
            <td className="p-3 text-muted">{item.statusCode}</td>
            <td className="p-3 tabular-nums text-muted">{item.hits}</td>
            <td className="p-3">
              <div className="flex items-center justify-end gap-2">
                {canEdit ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void toggle(item)}
                  >
                    {item.active ? "Disable" : "Enable"}
                  </Button>
                ) : null}
                {canDelete ? (
                  <ActionButton
                    action={deleteRedirectAction.bind(null, item.id)}
                    successMessage="Redirect deleted"
                    confirm={{
                      title: "Delete this redirect?",
                      description: `${item.source} will stop forwarding and start returning 404.`,
                      confirmLabel: "Delete",
                    }}
                  >
                    <Trash2 className="size-3.5" aria-hidden />
                    Delete
                  </ActionButton>
                ) : null}
              </div>
            </td>
          </tr>
        ))}
      </DataTable>
    </>
  );
}
