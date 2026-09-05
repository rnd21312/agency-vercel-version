"use server";

import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { leads } from "@/db/schema";
import { recordAudit } from "@/lib/audit";
import { RATE_LIMITS, consumeRateLimit } from "@/lib/auth/rate-limit";
import { sendEmail } from "@/lib/email";
import { getSettings } from "@/lib/repos/settings";
import { clientIpFrom } from "@/lib/viewer-hash";
import { isLocale } from "@/lib/i18n";
import { ok, runAction, type ActionResult } from "@/lib/actions/result";

/**
 * Public contact form.
 *
 * The lead is stored first and the notification email is attempted second, so a
 * mail outage can never lose an enquiry. If delivery fails the failure is
 * recorded on the row and reported to the visitor - the form never claims a
 * message was sent when it was not.
 */

const schema = z.object({
  name: z.string().trim().min(2, "Please enter your name.").max(120),
  email: z.string().trim().email("Enter a valid email address.").max(200),
  company: z.string().trim().max(160).optional(),
  budget: z.string().trim().max(60).optional(),
  message: z.string().trim().min(20, "Tell us a little more (at least 20 characters).").max(5000),
  locale: z.string().optional(),
  /** Honeypot: a real person never fills a field they cannot see. */
  website: z.string().max(0, "Rejected.").optional(),
});

export type ContactState = {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: Record<string, string>;
  /** True when the lead was stored but nobody could be emailed. */
  deliveryWarning?: boolean;
};

export async function submitContactAction(
  _previous: ContactState,
  formData: FormData,
): Promise<ContactState> {
  const result = await runAction("contact.submit", async (): Promise<ActionResult<ContactState>> => {
    const parsed = schema.safeParse({
      name: formData.get("name"),
      email: formData.get("email"),
      company: formData.get("company") || undefined,
      budget: formData.get("budget") || undefined,
      message: formData.get("message"),
      locale: formData.get("locale") || undefined,
      website: formData.get("website") || undefined,
    });

    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        fieldErrors[String(issue.path[0] ?? "form")] ??= issue.message;
      }
      // The honeypot failing looks like an ordinary validation error to a bot.
      return ok({
        status: "error",
        message: "Please check the highlighted fields.",
        fieldErrors,
      });
    }

    const requestHeaders = await headers();
    const ip = clientIpFrom(requestHeaders) ?? "unknown";

    const limit = await consumeRateLimit(
      `contact:${ip}`,
      RATE_LIMITS.contactForm.limit,
      RATE_LIMITS.contactForm.windowSeconds,
    );
    if (!limit.allowed) {
      return ok({
        status: "error",
        message: "Too many messages from this connection. Please try again later.",
      });
    }

    const locale = parsed.data.locale && isLocale(parsed.data.locale) ? parsed.data.locale : "en";

    const [lead] = await db
      .insert(leads)
      .values({
        name: parsed.data.name,
        email: parsed.data.email,
        company: parsed.data.company ?? null,
        budget: parsed.data.budget ?? null,
        message: parsed.data.message,
        locale,
        source: "contact-form",
        ip,
        userAgent: requestHeaders.get("user-agent"),
      })
      .returning();

    const { "notifications.leadRecipients": recipients } = await getSettings([
      "notifications.leadRecipients",
    ]);

    const delivery = await sendEmail({
      to: recipients,
      subject: `New enquiry from ${parsed.data.name}`,
      replyTo: parsed.data.email,
      text: [
        `Name: ${parsed.data.name}`,
        `Email: ${parsed.data.email}`,
        parsed.data.company ? `Company: ${parsed.data.company}` : null,
        parsed.data.budget ? `Budget: ${parsed.data.budget}` : null,
        "",
        parsed.data.message,
      ]
        .filter(Boolean)
        .join("\n"),
    });

    await db
      .update(leads)
      .set(
        delivery.delivered
          ? { notifiedAt: new Date(), notifyError: null }
          : { notifiedAt: null, notifyError: delivery.reason },
      )
      .where(eq(leads.id, lead.id));

    await recordAudit({
      action: "lead.received",
      entityType: "lead",
      entityId: lead.id,
      summary: `Enquiry from ${parsed.data.name}`,
      metadata: { delivered: delivery.delivered, driver: delivery.driver },
      ip,
    });

    return ok({
      status: "success",
      message: delivery.delivered
        ? "Thank you. We have your message and will reply soon."
        : "Thank you. Your message is saved, but our email notification did not go out - we will still see it in the dashboard.",
      deliveryWarning: !delivery.delivered,
    });
  });

  if (!result.ok) {
    return { status: "error", message: result.error, fieldErrors: result.fieldErrors };
  }
  return result.data;
}
