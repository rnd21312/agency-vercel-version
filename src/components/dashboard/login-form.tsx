"use client";

import Link from "next/link";
import { useActionState, useId } from "react";
import { useFormStatus } from "react-dom";
import { AlertCircle, Loader2 } from "lucide-react";

import { loginAction, type LoginState } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="signal" size="lg" className="w-full" disabled={pending}>
      {pending ? (
        <>
          <Loader2 className="size-4 animate-spin" aria-hidden />
          Signing in
        </>
      ) : (
        "Sign in"
      )}
    </Button>
  );
}

export function LoginForm({ next }: { next: string }) {
  const [state, formAction] = useActionState<LoginState, FormData>(loginAction, {});
  const emailId = useId();
  const passwordId = useId();
  const emailErrorId = `${emailId}-error`;
  const passwordErrorId = `${passwordId}-error`;

  return (
    <form action={formAction} className="space-y-7" noValidate>
      <input type="hidden" name="next" value={next} />

      {/*
        role="alert" announces the failure to screen readers as soon as it
        renders, without moving focus away from the field the user was in.
      */}
      {state.error ? (
        <p
          role="alert"
          className="flex items-start gap-2 border-s-2 border-signal bg-signal/10 px-4 py-3 text-sm text-ink dark:bg-signal/15 dark:text-white"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-signal" aria-hidden />
          {state.error}
        </p>
      ) : null}

      <div>
        <label htmlFor={emailId} className="text-xs uppercase tracking-[.18em] text-muted">
          Email
        </label>
        <Input
          id={emailId}
          name="email"
          type="email"
          autoComplete="username"
          defaultValue={state.email ?? ""}
          required
          aria-invalid={state.fieldErrors?.email ? true : undefined}
          aria-describedby={state.fieldErrors?.email ? emailErrorId : undefined}
        />
        {state.fieldErrors?.email ? (
          <p id={emailErrorId} className="mt-2 text-sm text-signal">
            {state.fieldErrors.email}
          </p>
        ) : null}
      </div>

      <div>
        <label htmlFor={passwordId} className="text-xs uppercase tracking-[.18em] text-muted">
          Password
        </label>
        <Input
          id={passwordId}
          name="password"
          type="password"
          autoComplete="current-password"
          required
          aria-invalid={state.fieldErrors?.password ? true : undefined}
          aria-describedby={state.fieldErrors?.password ? passwordErrorId : undefined}
        />
        {state.fieldErrors?.password ? (
          <p id={passwordErrorId} className="mt-2 text-sm text-signal">
            {state.fieldErrors.password}
          </p>
        ) : null}
      </div>

      <div className="flex items-center justify-between">
        <label className="flex items-center gap-2 text-sm text-muted">
          <input
            type="checkbox"
            name="remember"
            className="size-4 accent-[var(--signal)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal"
          />
          Stay signed in for 30 days
        </label>
        <Link
          href="/dashboard/forgot-password"
          className="text-sm text-muted underline-offset-4 hover:underline"
        >
          Forgot password?
        </Link>
      </div>

      <SubmitButton />
    </form>
  );
}
