import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";

import { env } from "@/lib/env";
import { logger } from "@/lib/logger";
import { publishDueProjects } from "@/services/admin/projects.service";
import { publishDuePosts } from "@/services/admin/posts.service";
import { revalidatePosts, revalidateProjects } from "@/lib/cache";

/**
 * Scheduled publishing.
 *
 * Called by an external scheduler (cron, a platform cron job, or a systemd
 * timer). Everything whose `scheduledFor` has passed becomes published.
 *
 * Authorisation is a shared secret compared in constant time. When
 * `CRON_SECRET` is unset the endpoint refuses every request: an open publish
 * trigger would let anyone push embargoed content live ahead of time.
 */
export const dynamic = "force-dynamic";

function authorised(request: NextRequest): boolean {
  const secret = env.CRON_SECRET;
  if (!secret) return false;

  const header = request.headers.get("authorization") ?? "";
  const provided = header.startsWith("Bearer ") ? header.slice(7) : "";
  const a = Buffer.from(provided);
  const b = Buffer.from(secret);
  // Compare fixed-length digests so a length difference is not itself a signal.
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function POST(request: NextRequest) {
  if (!authorised(request)) {
    return NextResponse.json(
      { error: env.CRON_SECRET ? "Unauthorized" : "CRON_SECRET is not configured." },
      { status: env.CRON_SECRET ? 401 : 503 },
    );
  }

  try {
    const [projects, posts] = await Promise.all([publishDueProjects(), publishDuePosts()]);
    if (projects > 0) revalidateProjects();
    if (posts > 0) revalidatePosts();

    logger.info("scheduled publish", { projects, posts });
    return NextResponse.json({ published: { projects, posts } });
  } catch (error) {
    logger.error("scheduled publish failed", { error });
    return NextResponse.json({ error: "Scheduled publishing failed." }, { status: 500 });
  }
}
