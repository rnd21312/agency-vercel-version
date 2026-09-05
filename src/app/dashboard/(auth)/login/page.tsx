import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { LoginForm } from "@/components/dashboard/login-form";
import { getCurrentUser } from "@/lib/auth/dal";
import { safeRedirectPath } from "@/lib/safe-redirect";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; reset?: string }>;
}) {
  const { next, reset } = await searchParams;
  const target = safeRedirectPath(next, "/dashboard");

  // A valid session skips the form entirely.
  if (await getCurrentUser()) redirect(target);

  return (
    <main className="grid min-h-screen place-items-center bg-canvas px-6 text-ink">
      <div className="w-full max-w-sm">
        <div className="mb-10">
          <p className="text-2xl font-semibold tracking-[-.06em]">
            nawa<span className="text-signal">.</span>
            <span className="ms-2 align-middle text-xs font-normal tracking-normal text-muted">CMS</span>
          </p>
          <h1 className="mt-8 text-3xl tracking-[-.04em]">Sign in</h1>
          <p className="mt-2 text-sm text-muted">
            Use the account an administrator created for you.
          </p>
        </div>
        {reset ? (
          <p
            role="status"
            className="mb-6 rounded-md border border-success/40 bg-success/10 p-3 text-sm text-success"
          >
            Your password has been changed. Sign in with the new one.
          </p>
        ) : null}
        <LoginForm next={target} />
      </div>
    </main>
  );
}
