import { z } from "zod";

/**
 * Environment contract. Parsed once at module load so a misconfigured deploy
 * fails fast and loudly instead of surfacing as a confusing runtime error.
 *
 * Nothing here is ever sent to the browser. Only `NEXT_PUBLIC_*` names are
 * inlined by Next, and this module is imported exclusively from server code.
 */
const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),

  /**
   * Postgres connection string. When absent, the app falls back to an embedded
   * PGlite database under `PGLITE_DIR` - real Postgres compiled to WASM, same
   * migrations, no server process. Production must set a real URL.
   */
  DATABASE_URL: z.string().url().optional(),
  PGLITE_DIR: z.string().default("./.pglite"),

  /** Signing key for session JWTs. Must be >= 32 chars. */
  AUTH_SECRET: z.string().min(32, "AUTH_SECRET must be at least 32 characters"),
  /** Canonical public origin, used for canonical URLs, OG tags and sitemaps. */
  SITE_URL: z.string().url().default("http://localhost:3000"),

  /** Owner bootstrap - read by `npm run db:create-owner`, never by the app. */
  OWNER_EMAIL: z.string().email().optional(),
  OWNER_NAME: z.string().optional(),
  OWNER_PASSWORD: z.string().min(12).optional(),

  /** Storage: `local` writes under ./public/uploads, `s3` uses the S3 vars. */
  STORAGE_DRIVER: z.enum(["local", "s3"]).default("local"),
  S3_ENDPOINT: z.string().url().optional(),
  S3_REGION: z.string().optional(),
  S3_BUCKET: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  S3_PUBLIC_URL: z.string().url().optional(),

  /** Email: `console` logs the payload, `smtp` delivers for real. */
  EMAIL_DRIVER: z.enum(["console", "smtp"]).default("console"),
  SMTP_URL: z.string().optional(),
  EMAIL_FROM: z.string().default("Nawa <no-reply@localhost>"),

  /** Analytics: `none` renders a truthful unconfigured state in the dashboard. */
  ANALYTICS_PROVIDER: z.enum(["none", "plausible", "posthog"]).default("none"),
  PLAUSIBLE_HOST: z.string().url().optional(),
  PLAUSIBLE_SITE_ID: z.string().optional(),
  PLAUSIBLE_API_KEY: z.string().optional(),
  POSTHOG_HOST: z.string().url().optional(),
  POSTHOG_PROJECT_ID: z.string().optional(),
  POSTHOG_API_KEY: z.string().optional(),

  /**
   * Shared secret for the scheduled-jobs endpoint. Without it the endpoint
   * refuses every request rather than defaulting to open: an unauthenticated
   * publish trigger would let anyone push scheduled content live early.
   */
  CRON_SECRET: z.string().min(16).optional(),

  /** Error monitoring adapter. `console` writes structured logs to stdout. */
  ERROR_REPORTER: z.enum(["console", "sentry"]).default("console"),
  SENTRY_DSN: z.string().optional(),
});

export type Env = z.infer<typeof schema>;

function load(): Env {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const detail = parsed.error.issues
      .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(`Invalid environment configuration:\n${detail}`);
  }
  const env = parsed.data;

  // `next build` runs with NODE_ENV=production but has no need for a live
  // database, bucket or mail relay. Enforce the production requirements at
  // runtime only, so a build never demands credentials it will not use.
  const isBuildPhase = process.env.NEXT_PHASE === "phase-production-build";

  if (env.NODE_ENV === "production" && !isBuildPhase) {
    if (!env.DATABASE_URL) {
      throw new Error("DATABASE_URL is required in production (PGlite is a local-only fallback).");
    }
    if (env.STORAGE_DRIVER === "s3" && !(env.S3_BUCKET && env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY)) {
      throw new Error("STORAGE_DRIVER=s3 requires S3_BUCKET, S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY.");
    }
    if (env.EMAIL_DRIVER === "smtp" && !env.SMTP_URL) {
      throw new Error("EMAIL_DRIVER=smtp requires SMTP_URL.");
    }
  }
  return env;
}

export const env = load();

/** True when the database is the embedded local fallback rather than a server. */
export const usingEmbeddedDatabase = !env.DATABASE_URL;
