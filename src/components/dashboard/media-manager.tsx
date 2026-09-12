"use client";

import Image from "next/image";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { Loader2, RotateCcw, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ActionButton } from "@/components/dashboard/ui";
import {
  purgeMediaAction,
  replaceMediaAction,
  restoreMediaAction,
  trashMediaAction,
  updateMediaAction,
  uploadMediaAction,
} from "@/actions/admin.action";

/**
 * Media library grid, uploader and metadata editor.
 *
 * Uploads report the real server outcome per file: a rejected file names the
 * reason (type, size, or failed sniff) instead of disappearing quietly. Nothing
 * here pretends an upload succeeded.
 */

export type MediaItem = {
  id: string;
  url: string;
  storageKey: string;
  kind: string;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  altEn: string | null;
  altAr: string | null;
  captionEn: string | null;
  captionAr: string | null;
  focalX: number;
  focalY: number;
  createdAt: string;
};

function humanSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function MediaUploader({ canUpload }: { canUpload: boolean }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [, startTransition] = useTransition();

  if (!canUpload) return null;

  async function upload(files: FileList | null) {
    if (!files || files.length === 0) return;
    setBusy(true);
    let uploaded = 0;
    try {
      // Sequential: each file gets its own validated round trip, and one
      // rejection does not take the rest of the batch with it.
      for (const file of Array.from(files)) {
        const data = new FormData();
        data.set("file", file);
        const result = await uploadMediaAction(data);
        if (result.ok) uploaded += 1;
        else toast.error(`${file.name}: ${result.error}`);
      }
      if (uploaded > 0) {
        toast.success(`${uploaded} file${uploaded === 1 ? "" : "s"} uploaded`);
        startTransition(() => router.refresh());
      }
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        multiple
        className="sr-only"
        onChange={(event) => void upload(event.target.files)}
      />
      <Button
        type="button"
        variant="signal"
        size="sm"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
      >
        {busy ? (
          <Loader2 className="size-4 animate-spin" aria-hidden />
        ) : (
          <Upload className="size-4" aria-hidden />
        )}
        Upload
      </Button>
    </>
  );
}

export function MediaGrid({
  items,
  canEdit,
  canDelete,
  inTrash,
}: {
  items: MediaItem[];
  canEdit: boolean;
  canDelete: boolean;
  inTrash: boolean;
}) {
  const [selected, setSelected] = useState<MediaItem | null>(null);

  return (
    <>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        {items.map((item) => (
          <li key={item.id} className="overflow-hidden rounded-lg border border-line bg-surface">
            <button
              type="button"
              className="block w-full text-start"
              onClick={() => setSelected(item)}
            >
              <span className="relative block aspect-square bg-surface-2">
                {item.kind === "image" ? (
                  <Image
                    src={item.url}
                    alt={item.altEn ?? ""}
                    fill
                    sizes="(max-width: 640px) 50vw, 16rem"
                    className="object-cover"
                  />
                ) : item.kind === "video" ? (
                  <video
                    src={item.url}
                    muted
                    playsInline
                    preload="metadata"
                    className="size-full object-cover"
                  />
                ) : (
                  <span className="flex size-full items-center justify-center text-xs text-muted">
                    {item.mimeType}
                  </span>
                )}
                {!item.altEn && item.kind === "image" ? (
                  <span className="absolute bottom-1 end-1 rounded bg-warning px-1.5 py-0.5 text-[10px] text-on-accent">
                    No alt
                  </span>
                ) : null}
              </span>
              <span className="block truncate px-2 py-1.5 text-xs">
                {item.altEn || item.storageKey.split("/").pop()}
              </span>
              <span className="block px-2 pb-2 text-[11px] text-muted">
                {humanSize(item.sizeBytes)}
                {item.width ? ` · ${item.width}×${item.height}` : ""}
              </span>
            </button>
          </li>
        ))}
      </ul>

      <MediaDetails
        item={selected}
        onClose={() => setSelected(null)}
        canEdit={canEdit}
        canDelete={canDelete}
        inTrash={inTrash}
      />
    </>
  );
}

function MediaDetails({
  item,
  onClose,
  canEdit,
  canDelete,
  inTrash,
}: {
  item: MediaItem | null;
  onClose: () => void;
  canEdit: boolean;
  canDelete: boolean;
  inTrash: boolean;
}) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const replaceRef = useRef<HTMLInputElement>(null);

  if (!item) return null;

  async function save(formData: FormData) {
    if (!item) return;
    setSaving(true);
    try {
      const result = await updateMediaAction({
        id: item.id,
        altEn: String(formData.get("altEn") ?? "") || null,
        altAr: String(formData.get("altAr") ?? "") || null,
        captionEn: String(formData.get("captionEn") ?? "") || null,
        captionAr: String(formData.get("captionAr") ?? "") || null,
        focalX: Number(formData.get("focalX") ?? 0.5),
        focalY: Number(formData.get("focalY") ?? 0.5),
      });
      if (result.ok) {
        toast.success("Media updated");
        router.refresh();
        onClose();
      } else {
        toast.error(result.error);
      }
    } finally {
      setSaving(false);
    }
  }

  async function replace(files: FileList | null) {
    if (!item || !files?.[0]) return;
    setSaving(true);
    try {
      const data = new FormData();
      data.set("id", item.id);
      data.set("file", files[0]);
      const result = await replaceMediaAction(data);
      if (result.ok) {
        toast.success("File replaced everywhere it is used");
        router.refresh();
        onClose();
      } else {
        toast.error(result.error);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-[color-mix(in_srgb,var(--brand)_70%,transparent)]" />
        <Dialog.Content className="fixed inset-x-2 bottom-2 top-2 z-[70] overflow-y-auto rounded-lg border border-line bg-surface p-5 text-ink sm:inset-x-auto sm:left-1/2 sm:top-1/2 sm:h-auto sm:max-h-[88vh] sm:w-[min(94vw,52rem)] sm:-translate-x-1/2 sm:-translate-y-1/2">
          <Dialog.Title className="text-lg font-semibold">Media details</Dialog.Title>
          <Dialog.Description className="mt-1 text-sm text-muted">
            {item.storageKey.split("/").pop()} · {item.mimeType} · {humanSize(item.sizeBytes)}
          </Dialog.Description>

          <div className="mt-4 grid gap-5 md:grid-cols-[18rem_minmax(0,1fr)]">
            <div className="relative aspect-square overflow-hidden rounded border border-line bg-surface-2">
              {item.kind === "image" ? (
                <Image
                  src={item.url}
                  alt={item.altEn ?? ""}
                  fill
                  sizes="18rem"
                  className="object-contain"
                />
              ) : item.kind === "video" ? (
                <video src={item.url} controls playsInline className="size-full object-contain" />
              ) : (
                <p className="flex size-full items-center justify-center text-sm text-muted">
                  No preview for this file type
                </p>
              )}
            </div>

            <form action={save} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs uppercase tracking-[.14em] text-muted">
                    Alt text (EN)
                  </span>
                  <Input name="altEn" defaultValue={item.altEn ?? ""} disabled={!canEdit} />
                </label>
                <label className="block">
                  <span className="text-xs uppercase tracking-[.14em] text-muted">
                    Alt text (AR)
                  </span>
                  <Input
                    name="altAr"
                    dir="rtl"
                    defaultValue={item.altAr ?? ""}
                    disabled={!canEdit}
                  />
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs uppercase tracking-[.14em] text-muted">Caption (EN)</span>
                  <Textarea
                    name="captionEn"
                    rows={2}
                    defaultValue={item.captionEn ?? ""}
                    disabled={!canEdit}
                  />
                </label>
                <label className="block">
                  <span className="text-xs uppercase tracking-[.14em] text-muted">Caption (AR)</span>
                  <Textarea
                    name="captionAr"
                    dir="rtl"
                    rows={2}
                    defaultValue={item.captionAr ?? ""}
                    disabled={!canEdit}
                  />
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs uppercase tracking-[.14em] text-muted">
                    Focal point X
                  </span>
                  <Input
                    name="focalX"
                    type="number"
                    step="0.01"
                    min="0"
                    max="1"
                    defaultValue={item.focalX}
                    disabled={!canEdit}
                  />
                </label>
                <label className="block">
                  <span className="text-xs uppercase tracking-[.14em] text-muted">
                    Focal point Y
                  </span>
                  <Input
                    name="focalY"
                    type="number"
                    step="0.01"
                    min="0"
                    max="1"
                    defaultValue={item.focalY}
                    disabled={!canEdit}
                  />
                </label>
              </div>

              {!item.altEn && item.kind === "image" ? (
                <p className="rounded-md border border-warning/40 bg-warning/10 p-2 text-xs text-warning">
                  This image has no English alt text. Screen readers will announce nothing.
                </p>
              ) : null}

              <div className="flex flex-wrap gap-2 pt-1">
                {canEdit ? (
                  <Button type="submit" variant="signal" size="sm" disabled={saving}>
                    {saving ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
                    Save details
                  </Button>
                ) : null}

                {canEdit && !inTrash ? (
                  <>
                    <input
                      ref={replaceRef}
                      type="file"
                      className="sr-only"
                      onChange={(event) => void replace(event.target.files)}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={saving}
                      onClick={() => replaceRef.current?.click()}
                    >
                      Replace file
                    </Button>
                  </>
                ) : null}

                {inTrash ? (
                  <>
                    {canEdit ? (
                      <ActionButton
                        action={restoreMediaAction.bind(null, item.id)}
                        successMessage="Asset restored"
                      >
                        <RotateCcw className="size-3.5" aria-hidden />
                        Restore
                      </ActionButton>
                    ) : null}
                    {canDelete ? (
                      <ActionButton
                        action={purgeMediaAction.bind(null, item.id)}
                        successMessage="Asset permanently deleted"
                        confirm={{
                          title: "Delete permanently?",
                          description:
                            "The stored file is deleted as well. This cannot be undone.",
                          confirmLabel: "Delete permanently",
                        }}
                      >
                        <Trash2 className="size-3.5" aria-hidden />
                        Delete permanently
                      </ActionButton>
                    ) : null}
                  </>
                ) : canDelete ? (
                  <ActionButton
                    action={trashMediaAction.bind(null, item.id)}
                    successMessage="Moved to trash"
                  >
                    <Trash2 className="size-3.5" aria-hidden />
                    Move to trash
                  </ActionButton>
                ) : null}

                <Dialog.Close asChild>
                  <Button type="button" variant="ghost" size="sm">
                    Close
                  </Button>
                </Dialog.Close>
              </div>

              <p className={cn("pt-1 text-xs text-muted")}>
                Deleting is refused while an asset is still used on a page — the message names
                where.
              </p>
            </form>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
