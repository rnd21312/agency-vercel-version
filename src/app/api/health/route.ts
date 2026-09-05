import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";

import { db } from "@/db";
import { env, usingEmbeddedDatabase } from "@/lib/env";
import { emailStatus } from "@/lib/email";
import { storageStatus } from "@/lib/storage";

/**
 * Liveness and readiness.
 *
 * Reports what a load balancer needs and nothing an attacker could use: no
 * versions, no connection strings, no host names. A failing database check
 * returns 503 so an unhealthy instance is taken out of rotation instead of
 * serving errors.
 */
export const dynamic = "force-dynamic";

export async function GET() {
  const started = Date.now();
  let database: "ok" | "unavailable" = "ok";

  try {
    await db.execute(sql`select 1`);
  } catch {
    database = "unavailable";
  }

  const body = {
    status: database === "ok" ? "ok" : "degraded",
    database,
    databaseKind: usingEmbeddedDatabase ? "embedded" : "postgres",
    storage: storageStatus().driver,
    email: emailStatus().driver,
    scheduledPublishing: env.CRON_SECRET ? "configured" : "not configured",
    latencyMs: Date.now() - started,
  };

  return NextResponse.json(body, {
    status: database === "ok" ? 200 : 503,
    headers: { "cache-control": "no-store" },
  });
}
