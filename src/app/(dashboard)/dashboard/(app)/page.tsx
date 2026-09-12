import Link from "next/link";
import { ArrowUpRight, FileText, ImageIcon, Inbox, TriangleAlert } from "lucide-react";

import { requireUser } from "@/lib/auth/dal";
import { can } from "@/lib/auth/permissions";
import { listAuditEvents } from "@/lib/audit";
import { countProjectsByStatus } from "@/services/admin/projects.service";
import { countPostsByStatus } from "@/services/admin/posts.service";
import { mediaCounts } from "@/services/admin/media.service";
import { countLeadsByStatus, undeliveredLeadCount } from "@/services/admin/leads.service";
import { emailStatus } from "@/lib/email";
import { storageStatus } from "@/lib/storage";
import { analyticsStatus } from "@/lib/analytics";
import { PageHeading } from "@/components/dashboard/ui";

export const dynamic = "force-dynamic";

/**
 * Dashboard overview.
 *
 * Every number here is a live COUNT. There are no illustrative figures: if a
 * value cannot be computed it is not displayed, because a made-up metric on an
 * admin dashboard is worse than no metric.
 */
export default async function DashboardOverview() {
  const user = await requireUser();

  const [projects, posts, media, leads, undelivered, activity] = await Promise.all([
    can(user, "read", "project") ? countProjectsByStatus() : null,
    can(user, "read", "post")
      ? countPostsByStatus(user.role === "author" ? user.id : undefined)
      : null,
    can(user, "read", "media") ? mediaCounts() : null,
    can(user, "read", "lead") ? countLeadsByStatus() : null,
    can(user, "read", "lead") ? undeliveredLeadCount() : 0,
    can(user, "read", "audit") ? listAuditEvents({ limit: 12 }) : [],
  ]);

  const email = emailStatus();
  const storage = storageStatus();
  const analytics = analyticsStatus();

  const cards = [
    projects && {
      label: "Published projects",
      value: projects.byStatus.published ?? 0,
      hint: `${projects.byStatus.draft ?? 0} draft`,
      href: "/dashboard/portfolio",
      icon: FileText,
    },
    posts && {
      label: "Published articles",
      value: posts.byStatus.published ?? 0,
      hint: `${posts.byStatus.draft ?? 0} draft`,
      href: "/dashboard/posts",
      icon: FileText,
    },
    media && {
      label: "Media assets",
      value: Object.values(media.byKind).reduce((sum, n) => sum + (n ?? 0), 0),
      hint: media.missingAlt > 0 ? `${media.missingAlt} missing alt text` : "All images described",
      href: "/dashboard/media",
      icon: ImageIcon,
    },
    leads && {
      label: "New enquiries",
      value: leads.new ?? 0,
      hint: `${Object.values(leads).reduce((s, n) => s + (n ?? 0), 0)} total`,
      href: "/dashboard/leads",
      icon: Inbox,
    },
  ].filter(Boolean) as {
    label: string;
    value: number;
    hint: string;
    href: string;
    icon: typeof FileText;
  }[];

  const warnings = [
    undelivered > 0 && {
      text: `${undelivered} enquiry notification${undelivered === 1 ? "" : "s"} could not be emailed.`,
      href: "/dashboard/leads",
    },
    media && media.missingAlt > 0 && {
      text: `${media.missingAlt} image${media.missingAlt === 1 ? "" : "s"} have no alt text.`,
      href: "/dashboard/media",
    },
    posts && (posts.byStatus.in_review ?? 0) > 0 && {
      text: `${posts.byStatus.in_review} article${posts.byStatus.in_review === 1 ? "" : "s"} awaiting review.`,
      href: "/dashboard/posts?status=in_review",
    },
    projects && (projects.byStatus.in_review ?? 0) > 0 && {
      text: `${projects.byStatus.in_review} project${projects.byStatus.in_review === 1 ? "" : "s"} awaiting review.`,
      href: "/dashboard/portfolio?status=in_review",
    },
  ].filter(Boolean) as { text: string; href: string }[];

  return (
    <>
      <PageHeading eyebrow="Overview" title={`Welcome back, ${user.name.split(" ")[0]}`} />

      {cards.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map((card) => (
            <Link
              key={card.label}
              href={card.href}
              className="rounded-lg border border-line bg-surface p-4 transition-colors hover:border-accent"
            >
              <div className="flex items-center justify-between text-muted">
                <card.icon className="size-4" aria-hidden />
                <ArrowUpRight className="size-3.5" aria-hidden />
              </div>
              <p className="mt-6 text-3xl font-semibold tabular-nums">{card.value}</p>
              <p className="mt-1 text-sm">{card.label}</p>
              <p className="text-xs text-muted">{card.hint}</p>
            </Link>
          ))}
        </div>
      ) : null}

      {warnings.length > 0 ? (
        <section className="mt-6 rounded-lg border border-line bg-surface p-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <TriangleAlert className="size-4 text-warning" aria-hidden />
            Needs attention
          </h2>
          <ul className="mt-3 space-y-2 text-sm">
            {warnings.map((warning) => (
              <li key={warning.text}>
                <Link href={warning.href} className="text-muted hover:text-ink">
                  {warning.text}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="mt-6 grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        {activity.length > 0 ? (
          <section className="rounded-lg border border-line bg-surface p-4">
            <h2 className="text-sm font-semibold">Recent activity</h2>
            <ol className="mt-3 space-y-2.5">
              {activity.map((event) => (
                <li key={event.id} className="flex items-start justify-between gap-4 text-sm">
                  <span>
                    {event.summary}
                    {event.actorName ? (
                      <span className="text-muted"> — {event.actorName}</span>
                    ) : null}
                  </span>
                  <time
                    dateTime={event.createdAt.toISOString()}
                    className="shrink-0 text-xs text-muted"
                  >
                    {event.createdAt.toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "short",
                    })}
                  </time>
                </li>
              ))}
            </ol>
          </section>
        ) : null}

        {/*
          Adapter status is reported truthfully. A console email driver is not
          "configured"; saying so here prevents someone assuming enquiries are
          being delivered when they are only being logged.
        */}
        <section className="rounded-lg border border-line bg-surface p-4">
          <h2 className="text-sm font-semibold">Integrations</h2>
          <dl className="mt-3 space-y-3 text-sm">
            {[
              { name: "Storage", ...storage },
              { name: "Email", ...email },
              { name: "Analytics", ...analytics },
            ].map((item) => (
              <div key={item.name}>
                <dt className="flex items-center justify-between">
                  <span>{item.name}</span>
                  <span
                    className={
                      item.configured
                        ? "rounded-full border border-success/40 bg-success/10 px-2 py-0.5 text-xs text-success"
                        : "rounded-full border border-warning/40 bg-warning/10 px-2 py-0.5 text-xs text-warning"
                    }
                  >
                    {item.configured ? `Configured (${item.driver})` : `Not configured (${item.driver})`}
                  </span>
                </dt>
                <dd className="mt-1 text-xs text-muted">{item.note}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </>
  );
}
