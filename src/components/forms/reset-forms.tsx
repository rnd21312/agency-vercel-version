"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  requestPasswordResetAction,
  resetPasswordAction,
  type ResetRequestState,
  type ResetState,
} from "@/actions/auth.action";

/**
 * Password reset screens.
 *
 * The request form answers identically for a known and an unknown address, so
 * it cannot be used to discover which addresses have accounts. It does report a
 * delivery failure honestly, because a link nobody received is not a success.
 */

function Submit({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="signal" className="w-full" disabled={pending}>
      {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
      {label}
    </Button>
  );
}

export function ForgotPasswordForm() {
  const [state, action] = useActionState<ResetRequestState, FormData>(
    requestPasswordResetAction,
    { status: "idle" },
  );

  if (state.status === "sent") {
    return (
      <div role="status" className="space-y-4">
        <p className="rounded-md border border-success/40 bg-success/10 p-3 text-sm text-success">
          {state.message}
        </p>
        <Link href="/dashboard/login" className="text-sm text-accent underline">
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4">
      {state.status === "error" ? (
        <p role="alert" className="rounded-md border border-danger/40 bg-danger/10 p-3 text-sm text-danger">
          {state.message}
        </p>
      ) : null}
      <label className="block">
        <span className="text-xs uppercase tracking-[.14em] text-muted">Email</span>
        <Input name="email" type="email" dir="ltr" required autoFocus autoComplete="email" />
      </label>
      <Submit label="Email me a reset link" />
      <Link href="/dashboard/login" className="block text-sm text-accent underline">
        Back to sign in
      </Link>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action] = useActionState<ResetState, FormData>(resetPasswordAction, {
    status: "idle",
  });

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      {state.status === "error" ? (
        <p role="alert" className="rounded-md border border-danger/40 bg-danger/10 p-3 text-sm text-danger">
          {state.message}
        </p>
      ) : null}
      <label className="block">
        <span className="text-xs uppercase tracking-[.14em] text-muted">New password</span>
        <Input
          name="password"
          type="password"
          required
          autoFocus
          minLength={12}
          autoComplete="new-password"
        />
        <span className="mt-1 block text-xs text-muted">
          At least 12 characters. A passphrase is stronger than a short password with symbols.
        </span>
      </label>
      <label className="block">
        <span className="text-xs uppercase tracking-[.14em] text-muted">Confirm password</span>
        <Input name="confirm" type="password" required autoComplete="new-password" />
      </label>
      <Submit label="Set new password" />
      <p className="text-xs text-muted">
        Setting a new password signs this account out of every other device.
      </p>
    </form>
  );
}
