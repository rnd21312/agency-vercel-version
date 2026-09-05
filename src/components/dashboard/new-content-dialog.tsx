"use client";

import { useState, type ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Loader2 } from "lucide-react";
import { useFormStatus } from "react-dom";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ActionResult } from "@/lib/actions/result";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="signal" size="sm" disabled={pending}>
      {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
      Create
    </Button>
  );
}

/**
 * "New item" dialog for the content lists.
 *
 * The action redirects into the editor on success, so the only state handled
 * here is the failure message. Titles are collected in both languages up front
 * because a bilingual site should never have an item that exists in one.
 */
export function NewContentDialog({
  action,
  trigger,
  title,
  description,
}: {
  action: (formData: FormData) => Promise<ActionResult<never>>;
  trigger: ReactNode;
  title: string;
  description: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <Button variant="signal" size="sm">
          {trigger}
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-[color-mix(in_srgb,var(--brand)_70%,transparent)]" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-[70] w-[min(92vw,30rem)] -translate-x-1/2 -translate-y-1/2 rounded-lg border border-line bg-surface p-5 text-ink">
          <Dialog.Title className="text-lg font-semibold">{title}</Dialog.Title>
          <Dialog.Description className="mt-1 text-sm text-muted">{description}</Dialog.Description>

          <form
            action={async (formData) => {
              // A successful action redirects, so reaching here means it failed.
              const result = await action(formData);
              if (result && !result.ok) toast.error(result.error);
            }}
            className="mt-5 space-y-4"
          >
            <label className="block">
              <span className="text-xs uppercase tracking-[.14em] text-muted">English title</span>
              <Input name="titleEn" required autoFocus placeholder="Untitled" />
            </label>
            <label className="block">
              <span className="text-xs uppercase tracking-[.14em] text-muted">Arabic title</span>
              <Input name="titleAr" dir="rtl" placeholder="بدون عنوان" />
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <Dialog.Close asChild>
                <Button type="button" variant="outline" size="sm">
                  Cancel
                </Button>
              </Dialog.Close>
              <SubmitButton />
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
