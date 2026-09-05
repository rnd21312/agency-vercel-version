import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth/dal";
import { ForgotPasswordForm } from "@/components/dashboard/reset-forms";
import { emailStatus } from "@/lib/email";

export const metadata: Metadata = { title: "Reset your password" };
export const dynamic = "force-dynamic";

export default async function ForgotPasswordPage() {
  if (await getCurrentUser()) redirect("/dashboard");
  const email = emailStatus();

  return (
    <main className="grid min-h-screen place-items-center bg-canvas px-6 text-ink">
      <div className="w-full max-w-sm">
        <h1 className="text-3xl tracking-[-.04em]">Reset your password</h1>
        <p className="mt-2 mb-8 text-sm text-muted">
          We will email a single-use link that expires in one hour.
        </p>

        {/* Say plainly when this environment cannot actually send mail. */}
        {!email.configured ? (
          <p className="mb-6 rounded-md border border-warning/40 bg-warning/10 p-3 text-xs text-warning">
            Email delivery is not configured on this deployment ({email.note}), so a reset link
            cannot reach you. Ask an administrator to reset your password directly.
          </p>
        ) : null}

        <ForgotPasswordForm />
      </div>
    </main>
  );
}
