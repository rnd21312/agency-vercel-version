import "server-only";

import { ZodError, type ZodSchema } from "zod";

import { ForbiddenError } from "@/lib/auth/permissions";
import { UnauthorizedError } from "@/lib/auth/dal";
import { reportError } from "@/lib/logger";

/**
 * Uniform server-action result.
 *
 * Actions never throw across the RSC boundary for expected failures: a thrown
 * error in production is redacted to a digest, which would leave the user
 * staring at "an error occurred". Instead every action returns a discriminated
 * result the form can render, and only genuinely unexpected faults are logged
 * and reported as a generic failure.
 */
export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

export const ok = <T>(data: T): ActionResult<T> => ({ ok: true, data });

export const fail = (
  error: string,
  fieldErrors?: Record<string, string>,
): ActionResult<never> => ({ ok: false, error, fieldErrors });

/** Flattens a Zod error into one message per field, first message wins. */
export function fieldErrorsFrom(error: ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    out[key] ??= issue.message;
  }
  return out;
}

/**
 * Wraps an action body so every action reports failures the same way.
 *
 * Authorisation and validation failures become readable messages; anything else
 * is logged with its stack and returned as a generic message, so an internal
 * detail never reaches the browser.
 */
export async function runAction<T>(
  label: string,
  body: () => Promise<ActionResult<T>>,
): Promise<ActionResult<T>> {
  try {
    return await body();
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return fail("Your session has expired. Sign in again.");
    }
    if (error instanceof ForbiddenError) {
      return fail(error.message);
    }
    if (error instanceof ZodError) {
      return fail("Please correct the highlighted fields.", fieldErrorsFrom(error));
    }
    // `redirect()` and `notFound()` signal control flow by throwing; they must
    // propagate or the navigation silently stops working.
    if (
      typeof error === "object" &&
      error !== null &&
      "digest" in error &&
      typeof (error as { digest?: unknown }).digest === "string" &&
      (error as { digest: string }).digest.startsWith("NEXT_")
    ) {
      throw error;
    }
    reportError(error, { action: label });
    return fail("Something went wrong. The team has been notified.");
  }
}

/** Parses `FormData` with a schema, returning field errors rather than throwing. */
export function parseForm<T>(
  schema: ZodSchema<T>,
  formData: FormData,
): { ok: true; data: T } | { ok: false; fieldErrors: Record<string, string> } {
  const raw: Record<string, unknown> = {};
  for (const [key, value] of formData.entries()) {
    if (value instanceof File) {
      raw[key] = value;
      continue;
    }
    // Repeated names (checkbox groups, multi-selects) collect into an array.
    if (key in raw) {
      const existing = raw[key];
      raw[key] = Array.isArray(existing) ? [...existing, value] : [existing, value];
    } else {
      raw[key] = value;
    }
  }

  const parsed = schema.safeParse(raw);
  if (parsed.success) return { ok: true, data: parsed.data };
  return { ok: false, fieldErrors: fieldErrorsFrom(parsed.error) };
}
