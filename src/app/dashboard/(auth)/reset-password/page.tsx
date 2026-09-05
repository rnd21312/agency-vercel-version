import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth/dal";
import { ResetPasswordForm } from "@/components/dashboard/reset-forms";

export const metadata: Metadata = { title: "Choose a new password" };
export const dynamic = "force-dynamic";

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  if (await getCurrentUser()) redirect("/dashboard");
  const { token } = await searchParams;

  return (
    <main className="grid min-h-screen place-items-center bg-canvas px-6 text-ink">
      <div className="w-full max-w-sm">
        <h1 className="text-3xl tracking-[-.04em]">Choose a new password</h1>

        {token ? (
          <>
            <p className="mt-2 mb-8 text-sm text-muted">
              This link can only be used once.
            </p>
            {/* The token is never validated here — only when it is consumed, so
                a probe of this page reveals nothing about whether it is real. */}
            <ResetPasswordForm token={token} />
          </>
        ) : (
          <p className="mt-4 text-sm text-muted">
            This page needs the link from your reset email.{" "}
            <Link href="/dashboard/forgot-password" className="text-accent underline">
              Request a new one
            </Link>
            .
          </p>
        )}
      </div>
    </main>
  );
}
