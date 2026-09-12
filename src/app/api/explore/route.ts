import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { isLocale } from "@/lib/i18n";
import { EXPLORE_PAGE_SIZE, listExploreProjects, parseSort } from "@/services/explore.service";
import { reportError } from "@/lib/logger";

export const runtime = "nodejs";
/** Reads live data and must reflect a publish immediately. */
export const dynamic = "force-dynamic";

/**
 * Explore pagination endpoint, used by the "Load more" control.
 *
 * Returns only published projects - it calls the same repository function as
 * the server-rendered first page, so there is no second visibility rule that
 * could drift and leak drafts.
 */
const querySchema = z.object({
  locale: z.string().refine(isLocale, "Unsupported locale"),
  q: z.string().max(200).optional(),
  tag: z.string().max(200).optional(),
  hashtag: z.string().max(200).optional(),
  service: z.string().max(200).optional(),
  category: z.string().max(200).optional(),
  sort: z.string().optional(),
  cursor: z.string().max(512).optional(),
});

export async function GET(request: NextRequest) {
  const params = Object.fromEntries(request.nextUrl.searchParams);
  const parsed = querySchema.safeParse(params);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid query", issues: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  try {
    const { locale, sort, ...rest } = parsed.data;
    const page = await listExploreProjects({
      locale: locale as "en" | "ar",
      sort: parseSort(sort),
      limit: EXPLORE_PAGE_SIZE,
      ...rest,
    });

    return NextResponse.json(page, {
      headers: {
        // Public, non-personalised data. Short shared cache with revalidation
        // keeps repeated scrolling cheap without serving stale work for long.
        "cache-control": "public, s-maxage=30, stale-while-revalidate=300",
      },
    });
  } catch (error) {
    reportError(error, { route: "/api/explore" });
    return NextResponse.json({ error: "Unable to load projects" }, { status: 500 });
  }
}
