import "server-only";

import { env } from "@/lib/env";
import { logger } from "@/lib/logger";

/**
 * Email adapter.
 *
 * The `console` driver does NOT pretend to send anything. It logs the payload
 * and reports `delivered: false` with a reason, so the caller can record
 * honestly that nobody was emailed. Silently swallowing a failed notification
 * is how leads get lost.
 *
 * `smtp` requires `SMTP_URL`; the transport is only imported when selected so a
 * local install does not need nodemailer.
 */

export type EmailMessage = {
  to: string[];
  subject: string;
  text: string;
  replyTo?: string;
};

export type EmailResult =
  | { delivered: true; driver: string }
  | { delivered: false; driver: string; reason: string };

async function sendViaSmtp(message: EmailMessage): Promise<EmailResult> {
  if (!env.SMTP_URL) {
    return { delivered: false, driver: "smtp", reason: "SMTP_URL is not configured." };
  }
  try {
    // Imported lazily so the transport is only loaded when SMTP is selected.
    const { createTransport } = await import("nodemailer");
    const transport = createTransport(env.SMTP_URL);
    await transport.sendMail({
      from: env.EMAIL_FROM,
      to: message.to.join(", "),
      subject: message.subject,
      text: message.text,
      replyTo: message.replyTo,
    });
    return { delivered: true, driver: "smtp" };
  } catch (error) {
    logger.error("smtp delivery failed", { error, subject: message.subject });
    return {
      delivered: false,
      driver: "smtp",
      reason: error instanceof Error ? error.message : "Unknown SMTP failure.",
    };
  }
}

export async function sendEmail(message: EmailMessage): Promise<EmailResult> {
  if (message.to.length === 0) {
    return { delivered: false, driver: env.EMAIL_DRIVER, reason: "No recipients configured." };
  }

  if (env.EMAIL_DRIVER === "smtp") return sendViaSmtp(message);

  logger.info("email (console driver, not delivered)", {
    to: message.to,
    subject: message.subject,
  });
  return {
    delivered: false,
    driver: "console",
    reason: "EMAIL_DRIVER=console: the message was logged, not sent.",
  };
}

/** Reported truthfully in the dashboard rather than implied. */
export function emailStatus() {
  return {
    driver: env.EMAIL_DRIVER,
    configured: env.EMAIL_DRIVER === "smtp" ? Boolean(env.SMTP_URL) : false,
    note:
      env.EMAIL_DRIVER === "smtp"
        ? "Messages are delivered over SMTP."
        : "Messages are logged to the server console and are NOT delivered.",
  };
}
