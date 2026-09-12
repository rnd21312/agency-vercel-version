import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, History } from "lucide-react";

import { requirePermissionPage } from "@/lib/auth/dal";
import { can } from "@/lib/auth/permissions";
import {
  getProjectForEditor,
  listProjectRevisions,
  projectEditorOptions,
} from "@/services/admin/projects.service";
import { listMediaForPicker } from "@/services/admin/media.service";
import { PageHeading } from "@/components/dashboard/ui";
import { ProjectEditor } from "@/components/dashboard/project-editor";
import { RevisionList } from "@/components/dashboard/revision-list";
import type { Block } from "@/components/dashboard/block-editor";

export const dynamic = "force-dynamic";

export default async function ProjectEditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const data = await getProjectForEditor(id);
  if (!data) notFound();

  // Ownership matters for the Author role, so it is passed to the check.
  const user = await requirePermissionPage("update", "project", {
    ownerId: data.project.createdBy,
  });

  const [options, media, revisions] = await Promise.all([
    projectEditorOptions("en"),
    listMediaForPicker(200),
    listProjectRevisions(id),
  ]);

  const canPublish = can(user, "publish", "project", { ownerId: data.project.createdBy });

  return (
    <>
      <PageHeading eyebrow="Portfolio" title={data.translations.en?.title ?? data.project.slug}>
        <Link
          href="/dashboard/portfolio"
          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line px-3 text-xs hover:border-accent"
        >
          <ArrowLeft className="size-3.5" aria-hidden />
          All projects
        </Link>
      </PageHeading>

      <ProjectEditor
        id={id}
        status={data.project.status}
        previewToken={data.project.previewToken}
        canPublish={canPublish}
        publishedAt={data.project.publishedAt?.toISOString() ?? null}
        scheduledFor={data.project.scheduledFor?.toISOString() ?? null}
        initial={{
          slug: data.project.slug,
          clientId: data.project.clientId,
          year: data.project.year,
          coverMediaId: data.project.coverMediaId,
          featured: data.project.featured,
          explorePriority: data.project.explorePriority,
          externalUrl: data.project.externalUrl ?? "",
          credits: data.project.credits ?? [],
          titleEn: data.translations.en?.title ?? "",
          summaryEn: data.translations.en?.summary ?? "",
          titleAr: data.translations.ar?.title ?? "",
          summaryAr: data.translations.ar?.summary ?? "",
          sections: data.sections.map((s) => ({ type: s.type, data: s.data })) as Block[],
          mediaIds: data.media.map((m) => m.mediaId),
          serviceIds: data.serviceIds,
          tagIds: data.tagIds,
          categoryIds: data.categoryIds,
          hashtags: data.hashtags.map((h) => `#${h.label}`).join(" "),
          seo: {
            en: {
              title: data.seo.en?.title ?? null,
              description: data.seo.en?.description ?? null,
              noIndex: data.seo.en?.noIndex ?? false,
              ogMediaId: data.seo.en?.ogMediaId ?? null,
              canonicalUrl: data.seo.en?.canonicalUrl ?? null,
            },
            ar: {
              title: data.seo.ar?.title ?? null,
              description: data.seo.ar?.description ?? null,
              noIndex: data.seo.ar?.noIndex ?? false,
              ogMediaId: data.seo.ar?.ogMediaId ?? null,
              canonicalUrl: data.seo.ar?.canonicalUrl ?? null,
            },
          },
        }}
        options={{
          clients: options.clients,
          services: options.services,
          tags: options.tags,
          categories: options.categories,
          media: media.map((m) => ({ id: m.id, url: m.url, altEn: m.altEn, kind: m.kind })),
        }}
      />

      {revisions.length > 0 ? (
        <section className="mt-6 rounded-lg border border-line bg-surface p-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <History className="size-4" aria-hidden />
            Revision history
          </h2>
          <RevisionList kind="project" entityId={id} revisions={revisions} />
        </section>
      ) : null}
    </>
  );
}
