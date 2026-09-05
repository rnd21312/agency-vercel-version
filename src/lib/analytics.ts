import "server-only";

import { env } from "@/lib/env";
import { logger } from "@/lib/logger";

/**
 * Analytics adapter.
 *
 * Privacy-conscious providers only (Plausible, PostHog): both can run without
 * cookies and without cross-site identifiers, which is why no Google Analytics
 * branch exists here.
 *
 * When nothing is configured the dashboard shows a truthful "not configured"
 * state instead of zeroes, because a chart of zeroes reads as "no traffic"
 * rather than "no data source".
 */

export type AnalyticsSummary =
  | { configured: false; provider: string; reason: string }
  | {
      configured: true;
      provider: string;
      range: string;
      visitors: number;
      pageviews: number;
      topPages: { path: string; views: number }[];
    };

export function analyticsStatus() {
  const provider = env.ANALYTICS_PROVIDER;
  if (provider === "plausible") {
    const configured = Boolean(env.PLAUSIBLE_SITE_ID && env.PLAUSIBLE_API_KEY);
    return {
      driver: "plausible",
      configured,
      note: configured
        ? "Reading from the Plausible stats API."
        : "Set PLAUSIBLE_SITE_ID and PLAUSIBLE_API_KEY to read real figures.",
    };
  }
  if (provider === "posthog") {
    const configured = Boolean(env.POSTHOG_PROJECT_ID && env.POSTHOG_API_KEY);
    return {
      driver: "posthog",
      configured,
      note: configured
        ? "Reading from the PostHog query API."
        : "Set POSTHOG_PROJECT_ID and POSTHOG_API_KEY to read real figures.",
    };
  }
  return {
    driver: "none",
    configured: false,
    note: "No analytics provider is configured. No visitor data is collected.",
  };
}

/**
 * Fetches a 30-day summary from the configured provider.
 *
 * Any failure returns an unconfigured result with the reason rather than
 * throwing: an analytics outage must never take the dashboard down.
 */
export async function getAnalyticsSummary(): Promise<AnalyticsSummary> {
  const status = analyticsStatus();
  if (!status.configured) {
    return { configured: false, provider: status.driver, reason: status.note };
  }

  if (env.ANALYTICS_PROVIDER === "plausible") {
    try {
      const host = env.PLAUSIBLE_HOST ?? "https://plausible.io";
      const base = `${host}/api/v1/stats`;
      const headers = { Authorization: `Bearer ${env.PLAUSIBLE_API_KEY}` };
      const site = encodeURIComponent(env.PLAUSIBLE_SITE_ID ?? "");

      const [aggregate, pages] = await Promise.all([
        fetch(`${base}/aggregate?site_id=${site}&period=30d&metrics=visitors,pageviews`, {
          headers,
          next: { revalidate: 900 },
        }),
        fetch(`${base}/breakdown?site_id=${site}&period=30d&property=event:page&limit=5`, {
          headers,
          next: { revalidate: 900 },
        }),
      ]);

      if (!aggregate.ok) throw new Error(`Plausible responded ${aggregate.status}`);

      const aggregateJson = (await aggregate.json()) as {
        results?: { visitors?: { value?: number }; pageviews?: { value?: number } };
      };
      const pagesJson = pages.ok
        ? ((await pages.json()) as { results?: { page?: string; visitors?: number }[] })
        : { results: [] };

      return {
        configured: true,
        provider: "plausible",
        range: "Last 30 days",
        visitors: aggregateJson.results?.visitors?.value ?? 0,
        pageviews: aggregateJson.results?.pageviews?.value ?? 0,
        topPages: (pagesJson.results ?? []).map((r) => ({
          path: r.page ?? "/",
          views: r.visitors ?? 0,
        })),
      };
    } catch (error) {
      logger.warn("analytics fetch failed", { error });
      return {
        configured: false,
        provider: "plausible",
        reason: "Configured, but the stats API could not be reached.",
      };
    }
  }

  // PostHog's query API needs a project-specific HogQL payload; wiring it is a
  // deployment decision, so it is reported as unconfigured rather than faked.
  return {
    configured: false,
    provider: env.ANALYTICS_PROVIDER,
    reason: "PostHog reporting is not wired up in this build.",
  };
}
