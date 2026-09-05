import { NextResponse, type NextRequest } from "next/server";

import { logger } from "@/lib/logger";

export const runtime = "nodejs";

/** Receives client-side render failures from error boundaries. */
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { message?: unknown; digest?: unknown };
    logger.error("client error boundary", {
      message: String(body.message ?? "").slice(0, 500),
      digest: typeof body.digest === "string" ? body.digest : undefined,
      userAgent: request.headers.get("user-agent"),
    });
  } catch {
    // A malformed report is not worth a 500.
  }
  return new NextResponse(null, { status: 204 });
}
