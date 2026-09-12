import Link from "next/link";

import { requirePermissionPage } from "@/lib/auth/dal";
import { seoIssues } from "@/services/admin/insights.service";
import { listRedirects } from "@/services/admin/redirects.service";
import { EmptyState, PageHeading } from "@/components/dashboard/ui";

export const dynamic = "force-dynamic";

export default async function SeoPage() {
  await requirePermissionPage("read", "seo");
  const [issues, redirects] = await Promise.all([seoIssues(), listRedirects()]);

  return (
    <>
      <PageHeading eyebrow="Search" title="SEO health" />

      <p className="mb-5 text-sm text-muted">
        Every published project and article, checked against what{" "}
        <code className="rounded bg-surface-2 px-1">generateMetadata</code> will actually render.
        Drafts are not listed. {redirects.length} redirect
        {redirects.length === 1 ? "" : "s"} are configured.
      </p>

      {issues.length === 0 ? (
        <EmptyState
          title="No issues found"
          description="Every published item has a title and description in both languages."
        />
      ) : (
        <ul className="space-y-2">
          {issues.map((issue) => (
            <li key={`${issue.kind}-${issue.id}`} className="rounded-lg border border-line bg-surface p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <Link
                  href={`/dashboard/${issue.kind === "project" ? "portfolio" : "posts"}/${issue.id}`}
                  className="font-medium hover:text-accent"
                >
                  {issue.title}
                </Link>
                <span className="text-xs text-muted">
                  /{issue.kind === "project" ? "work" : "blog"}/{issue.slug}
                </span>
              </div>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {issue.problems.map((problem) => (
                  <li
                    key={problem}
                    className="rounded-full border border-warning/40 bg-warning/10 px-2.5 py-0.5 text-xs text-warning"
                  >
                    {problem}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
