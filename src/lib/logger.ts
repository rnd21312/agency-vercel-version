import { env } from "@/lib/env";

/**
 * Structured logging.
 *
 * One JSON object per line in production so a log shipper can parse it, and a
 * readable single line in development. Secrets are redacted by key name before
 * anything is written.
 */

type Level = "debug" | "info" | "warn" | "error";

const REDACT = /pass(word)?|secret|token|authorization|cookie|api[-_]?key|credential/i;

function redact(value: unknown, depth = 0): unknown {
  if (depth > 4 || value == null) return value;
  if (Array.isArray(value)) return value.map((v) => redact(v, depth + 1));
  if (value instanceof Error) {
    return { name: value.name, message: value.message, stack: value.stack };
  }
  if (typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([k, v]) => [
        k,
        REDACT.test(k) ? "[redacted]" : redact(v, depth + 1),
      ]),
    );
  }
  return value;
}

/**
 * Correlates every log line emitted while handling one request. Set by the
 * request-id helper; falls back to `-` outside a request.
 */
let currentRequestId = "-";
export function setRequestId(id: string) {
  currentRequestId = id;
}
export function getRequestId() {
  return currentRequestId;
}

function emit(level: Level, message: string, context?: Record<string, unknown>) {
  const entry = {
    level,
    time: new Date().toISOString(),
    requestId: currentRequestId,
    message,
    ...(context ? { context: redact(context) as Record<string, unknown> } : {}),
  };

  const line =
    env.NODE_ENV === "production"
      ? JSON.stringify(entry)
      : `${level.toUpperCase()} ${message}${context ? ` ${JSON.stringify(redact(context))}` : ""}`;

  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else if (level === "debug") console.debug(line);
  else console.log(line);
}

export const logger = {
  debug: (m: string, c?: Record<string, unknown>) => env.NODE_ENV !== "production" && emit("debug", m, c),
  info: (m: string, c?: Record<string, unknown>) => emit("info", m, c),
  warn: (m: string, c?: Record<string, unknown>) => emit("warn", m, c),
  error: (m: string, c?: Record<string, unknown>) => emit("error", m, c),
};

/**
 * Error-monitoring adapter. `console` is the honest default: it reports
 * nowhere external and says so. Swap in Sentry by setting ERROR_REPORTER=sentry
 * and SENTRY_DSN, then implementing the branch below.
 */
export function reportError(error: unknown, context?: Record<string, unknown>) {
  logger.error("unhandled error", { ...context, error });
  if (env.ERROR_REPORTER === "sentry" && env.SENTRY_DSN) {
    // Intentionally not wired: no DSN is available in this environment, and a
    // silent no-op that claims to report would be worse than an explicit gap.
    logger.warn("sentry reporting is configured but the transport is not installed", {
      hint: "npm i @sentry/nextjs and forward the error here",
    });
  }
}
