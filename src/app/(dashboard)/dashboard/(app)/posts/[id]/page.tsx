import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, History } from "lucide-react";

import { requirePermissionPage } from "@/lib/auth/dal";
import { can } from "@/lib/auth/permissions";
import { getPostForEditor, listPostRevisions, postEditorOptions } from "@/services/admin/posts.service";
import { listMediaForPicker } from "@/services/admin/media.service";
import { PageHeading } from "@/components/dashboard/ui";
import { PostEditor } from "@/components/dashboard/post-editor";
import { RevisionList } from "@/components/dashboard/revision-list";

export const dynamic = "force-dynamic";

export default async function PostEditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const data = await getPostForEditor(id);
  if (!data) notFound();

  // Ownership matters for the Author role, so it is passed to the check.
  const user = await requirePermissionPage("update", "post", { ownerId: data.post.authorId });

  const [options, media, revisions] = await Promise.all([
    postEditorOptions("en"),
    listMediaForPicker(200),
    listPostRevisions(id),
  ]);

  const canPublish = can(user, "publish", "post", { ownerId: data.post.authorId });

  return (
    <>
      <PageHeading eyebrow="Blog" title={data.translations.en?.title ?? data.post.slug}>
        <Link
          href="/dashboard/posts"
          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line px-3 text-xs hover:border-accent"
        >
          <ArrowLeft className="size-3.5" aria-hidden />
          All articles
        </Link>
      </PageHeading>

      <PostEditor
        id={id}
        status={data.post.status}
        previewToken={data.post.previewToken}
        canPublish={canPublish}
        publishedAt={data.post.publishedAt?.toISOString() ?? null}
        scheduledFor={data.post.scheduledFor?.toISOString() ?? null}
        initial={{
          slug: data.post.slug,
          authorId: data.post.authorId,
          categoryId: data.post.categoryId,
          coverMediaId: data.post.coverMediaId,
          featured: data.post.featured,
          titleEn: data.translations.en?.title ?? "",
          excerptEn: data.translations.en?.excerpt ?? "",
          bodyEn: data.body.en,
          titleAr: data.translations.ar?.title ?? "",
          excerptAr: data.translations.ar?.excerpt ?? "",
          bodyAr: data.body.ar,
          tagIds: data.tagIds,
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
          categories: options.categories,
          tags: options.tags,
          authors: options.authors.map((a) => ({ id: a.id, name: a.name ?? "Unnamed" })),
          media: media.map((m) => ({ id: m.id, url: m.url, altEn: m.altEn, kind: m.kind })),
        }}
      />

      {revisions.length > 0 ? (
        <section className="mt-6 rounded-lg border border-line bg-surface p-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <History className="size-4" aria-hidden />
            Revision history
          </h2>
          <RevisionList kind="post" entityId={id} revisions={revisions} />
        </section>
      ) : null}
    </>
  );
}
