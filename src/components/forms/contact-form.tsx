"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { ArrowUpRight, Check, Loader2, TriangleAlert } from "lucide-react";

import type { Locale } from "@/lib/i18n";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { submitContactAction, type ContactState } from "@/actions/contact.action";

/**
 * Public enquiry form.
 *
 * Wired to the real Server Action. Success is only shown after the server
 * confirms the lead was stored, and when the notification email could not be
 * delivered the visitor is told so with an address to write to — the form never
 * pretends a message reached anybody.
 */

const COPY = {
  en: {
    name: "Your name",
    email: "Email address",
    company: "Company / organization",
    budgetLegend: "What are you working on?",
    budgets: ["New brand", "Rebrand", "Digital product", "Growth campaign"],
    message: "Tell us about the ambition, challenge, and timing…",
    submit: "Send enquiry",
    sending: "Sending",
    successTitle: "Your note is with us",
    successBody: "We’ll reply within two working days.",
    warning:
      "Your enquiry was saved, but our notification email did not go out. Please also email hello@nawa.studio so nothing is missed.",
    required: "Required",
  },
  ar: {
    name: "اسمك",
    email: "البريد الإلكتروني",
    company: "الشركة أو المؤسسة",
    budgetLegend: "ما الذي تعمل عليه؟",
    budgets: ["علامة جديدة", "إعادة تصميم", "منتج رقمي", "حملة نمو"],
    message: "أخبرنا عن الطموح والتحدّي والتوقيت…",
    submit: "أرسل الطلب",
    sending: "جارٍ الإرسال",
    successTitle: "وصلتنا رسالتك",
    successBody: "سنرد خلال يومي عمل.",
    warning:
      "تم حفظ طلبك، لكن رسالة الإشعار لم تُرسل. يرجى مراسلتنا أيضاً على hello@nawa.studio حتى لا يضيع الطلب.",
    required: "مطلوب",
  },
} as const;

const initialState: ContactState = { status: "idle" };

function SubmitButton({ locale }: { locale: Locale }) {
  const { pending } = useFormStatus();
  const copy = COPY[locale];
  return (
    <button type="submit" className="pin-button pin-button-primary" disabled={pending}>
      {pending ? (
        <>
          <Loader2 className="size-4 animate-spin" aria-hidden />
          {copy.sending}
        </>
      ) : (
        <>
          {copy.submit}
          <ArrowUpRight className="rtl-mirror size-4" aria-hidden />
        </>
      )}
    </button>
  );
}

export function ContactForm({ locale }: { locale: Locale }) {
  const [state, formAction] = useActionState(submitContactAction, initialState);
  const copy = COPY[locale];

  if (state.status === "success") {
    return (
      <div role="status" className="pin-feature pin-feature-soft grid min-h-80 place-items-center">
        <div className="text-center">
          {state.deliveryWarning ? (
            <>
              <TriangleAlert className="mx-auto mb-4 size-10 text-warning" aria-hidden />
              <h2 className="section-title">{copy.successTitle}</h2>
              <p className="mx-auto mt-3 max-w-md text-warning">{copy.warning}</p>
            </>
          ) : (
            <>
              <Check className="mx-auto mb-4 size-10 text-success" aria-hidden />
              <h2 className="section-title">{copy.successTitle}</h2>
              <p className="mt-3 text-muted">{copy.successBody}</p>
            </>
          )}
        </div>
      </div>
    );
  }

  const error = (field: string) => state.fieldErrors?.[field];

  return (
    <form action={formAction} className="space-y-6" noValidate>
      <input type="hidden" name="locale" value={locale} />

      {/* Honeypot: hidden from people and from screen readers, visible to bots. */}
      <div aria-hidden className="absolute h-0 w-0 overflow-hidden">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {state.status === "error" && state.message ? (
        <p
          role="alert"
          className="rounded-[var(--radius-pin,16px)] bg-danger/10 p-3 text-sm text-danger"
        >
          {state.message}
        </p>
      ) : null}

      <div className="grid gap-6 md:grid-cols-2">
        <label className="block">
          <span className="sr-only">{copy.name}</span>
          <Input
            name="name"
            required
            autoComplete="name"
            placeholder={copy.name}
            aria-invalid={Boolean(error("name"))}
          />
          {error("name") ? (
            <span className="mt-1 block text-xs text-danger">{error("name")}</span>
          ) : null}
        </label>
        <label className="block">
          <span className="sr-only">{copy.email}</span>
          <Input
            name="email"
            type="email"
            dir="ltr"
            required
            autoComplete="email"
            placeholder={copy.email}
            aria-invalid={Boolean(error("email"))}
          />
          {error("email") ? (
            <span className="mt-1 block text-xs text-danger">{error("email")}</span>
          ) : null}
        </label>
      </div>

      <label className="block">
        <span className="sr-only">{copy.company}</span>
        <Input name="company" autoComplete="organization" placeholder={copy.company} />
      </label>

      <fieldset>
        <legend className="mb-4 text-sm text-muted">{copy.budgetLegend}</legend>
        <div className="flex flex-wrap gap-2">
          {copy.budgets.map((value) => (
            <label key={value} className="cursor-pointer">
              <input className="peer sr-only" name="budget" type="radio" value={value} />
              <span className="pin-chip peer-checked:bg-ink peer-checked:text-[var(--canvas)]">
                {value}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <label className="block">
        <span className="sr-only">{copy.message}</span>
        <Textarea
          name="message"
          required
          rows={6}
          placeholder={copy.message}
          aria-invalid={Boolean(error("message"))}
        />
        {error("message") ? (
          <span className="mt-1 block text-xs text-danger">{error("message")}</span>
        ) : null}
      </label>

      <SubmitButton locale={locale} />
    </form>
  );
}
