"use server";

import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { z } from "zod";

import { auth, signIn, signOut } from "@/auth";
import { recordAudit } from "@/lib/audit";
import { revokeSession } from "@/lib/auth/session";
import { safeRedirectPath } from "@/lib/safe-redirect";

export type LoginState = {
  /** Message shown above the form. Deliberately non-specific. */
  error?: string;
  /** Field-level messages, keyed by input name, for `aria-describedby`. */
  fieldErrors?: Partial<Record<"email" | "password", string>>;
  /**
   * Echoed back so a failed attempt does not wipe what the user typed.
   * Only the email is returned - never the password.
   */
  email?: string;
};

const loginSchema = z.object({
  email: z.string().min(1, "Enter your email address.").email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});

/**
 * Maps an Auth.js failure code to a message.
 *
 * A wrong password and an unknown account produce the *same* message, so the
 * form cannot be used to enumerate which addresses have accounts.
 */
function messageFor(code: string | undefined): string {
  switch (code) {
    case "rate_limited":
      return "Too many attempts. Wait a few minutes and try again.";
    case "account_unavailable":
      return "This account is not active. Contact an administrator.";
    default:
      return "Those details do not match an active account.";
  }
}

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  const submittedEmail = typeof formData.get("email") === "string" ? String(formData.get("email")) : "";

  if (!parsed.success) {
    const fieldErrors: LoginState["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (key === "email" || key === "password") fieldErrors[key] ??= issue.message;
    }
    return { fieldErrors, email: submittedEmail };
  }

  // Never trust the round-trip target from the query string.
  const next = safeRedirectPath(formData.get("next"), "/dashboard");

  try {
    await signIn("credentials", {
      email: parsed.data.email,
      password: parsed.data.password,
      remember: formData.get("remember") === "on" ? "true" : "false",
      redirectTo: next,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return {
        error: messageFor((error as AuthError & { code?: string }).code),
        email: submittedEmail,
      };
    }
    // `signIn` signals a successful redirect by throwing NEXT_REDIRECT, which
    // must be allowed to propagate.
    throw error;
  }

  return {};
}

export async function logoutAction(): Promise<void> {
  const session = await auth();
  const sessionId = session?.user?.sessionId;

  if (sessionId) {
    // Revoke the row first: even if cookie clearing fails, the session is dead.
    await revokeSession(sessionId);
    await recordAudit({
      actorId: session.user.id,
      action: "auth.logout",
      entityType: "user",
      entityId: session.user.id,
      summary: `${session.user.name ?? "User"} signed out`,
      metadata: { sessionId },
    });
  }

  await signOut({ redirect: false });
  redirect("/dashboard/login");
}
