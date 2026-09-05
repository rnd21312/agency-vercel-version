"use server";

import { AuthError } from "next-auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

import { auth, signIn, signOut } from "@/auth";
import { recordAudit } from "@/lib/audit";
import { revokeSession } from "@/lib/auth/session";
import { safeRedirectPath } from "@/lib/safe-redirect";
import { RATE_LIMITS, consumeRateLimit } from "@/lib/auth/rate-limit";
import { passwordSchema } from "@/lib/auth/password";
import { consumeResetToken, issueResetToken } from "@/lib/auth/reset";
import { sendEmail } from "@/lib/email";
import { env } from "@/lib/env";
import { clientIpFrom } from "@/lib/viewer-hash";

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

/* ------------------------------------------------------- password reset */

export type ResetRequestState = { status: "idle" | "sent" | "error"; message?: string };

const emailSchema = z.string().trim().email();

/**
 * Requests a reset link.
 *
 * The response is identical whether or not the address has an account: a
 * different message would turn this form into an account-enumeration oracle.
 * When the email adapter cannot deliver, that is reported honestly rather than
 * claiming a link was sent.
 */
export async function requestPasswordResetAction(
  _prev: ResetRequestState,
  formData: FormData,
): Promise<ResetRequestState> {
  const parsed = emailSchema.safeParse(formData.get("email"));
  if (!parsed.success) {
    return { status: "error", message: "Enter a valid email address." };
  }

  const requestHeaders = await headers();
  const ip = clientIpFrom(requestHeaders) ?? "unknown";
  const limit = await consumeRateLimit(
    `reset:${ip}`,
    RATE_LIMITS.passwordReset.limit,
    RATE_LIMITS.passwordReset.windowSeconds,
  );
  if (!limit.allowed) {
    return { status: "error", message: "Too many requests. Try again later." };
  }

  const issued = await issueResetToken(parsed.data);

  if (issued) {
    const url = `${env.SITE_URL.replace(/\/$/, "")}/dashboard/reset-password?token=${encodeURIComponent(issued.token)}`;
    const delivery = await sendEmail({
      to: [issued.email],
      subject: "Reset your Nawa CMS password",
      text: [
        `Hello ${issued.name},`,
        "",
        "Use this link to choose a new password. It expires in one hour and can only be used once:",
        url,
        "",
        "If you did not ask for this, you can ignore this message — your password has not changed.",
      ].join("\n"),
    });

    await recordAudit({
      actorId: issued.userId,
      action: "auth.reset.requested",
      entityType: "user",
      entityId: issued.userId,
      summary: `Password reset requested (delivered: ${delivery.delivered})`,
      ip,
    });

    if (!delivery.delivered) {
      // Truthful: the link exists but nobody received it.
      return {
        status: "error",
        message: `The reset link could not be emailed (${delivery.reason}). Ask an administrator to configure email delivery.`,
      };
    }
  }

  return {
    status: "sent",
    message: "If that address has an active account, a reset link is on its way.",
  };
}

export type ResetState = { status: "idle" | "error"; message?: string };

const resetSchema = z
  .object({
    token: z.string().min(1),
    password: passwordSchema,
    confirm: z.string(),
  })
  .refine((value) => value.password === value.confirm, {
    message: "Both passwords must match.",
    path: ["confirm"],
  });

export async function resetPasswordAction(
  _prev: ResetState,
  formData: FormData,
): Promise<ResetState> {
  const parsed = resetSchema.safeParse({
    token: formData.get("token"),
    password: formData.get("password"),
    confirm: formData.get("confirm"),
  });
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the form." };
  }

  const outcome = await consumeResetToken(parsed.data.token, parsed.data.password);
  if (!outcome.ok) {
    return {
      status: "error",
      message:
        outcome.reason === "expired"
          ? "That link has expired. Request a new one."
          : outcome.reason === "used"
            ? "That link has already been used. Request a new one."
            : "That link is not valid. Request a new one.",
    };
  }

  await recordAudit({
    actorId: outcome.userId,
    action: "auth.reset.completed",
    entityType: "user",
    entityId: outcome.userId,
    summary: "Password reset; all sessions revoked",
  });

  redirect("/dashboard/login?reset=1");
}
