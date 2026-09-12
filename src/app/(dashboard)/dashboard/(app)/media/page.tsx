import { requirePermissionPage } from "@/lib/auth/dal";
import { can } from "@/lib/auth/permissions";
import { listMedia, mediaCounts } from "@/services/admin/media.service";
import type { MediaKind } from "@/db/schema";
import { EmptyState, PageHeading } from "@/components/dashboard/ui";
import { ContentFilters } from "@/components/dashboard/content-filters";
import { MediaGrid, MediaUploader } from "@/components/dashboard/media-manager";
import { Pagination } from "@/components/ui/pagination";
import { storageStatus } from "@/lib/storage";

export const dynamic = "force-dynamic";

const KINDS: (MediaKind | "all")[] = ["all", "image", "video", "document", "other"];

export default async function MediaPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; view?: string; page?: string }>;
}) {
  const user = await requirePermissionPage("read", "media");
  const params = await searchParams;

  const view = params.view === "trash" ? "trash" : "active";
  const kind = (KINDS.includes(params.status as MediaKind) ? params.status : "all") as
    | MediaKind
    | "all";

  const [result, counts] = await Promise.all([
    listMedia({
      q: params.q,
      kind,
      view,
      page: Number.parseInt(params.page ?? "1", 10) || 1,
    }),
    mediaCounts(),
  ]);

  const storage = storageStatus();

  return (
    <>
      <PageHeading eyebrow="Library" title="Media">
        <MediaUploader canUpload={can(user, "create", "media")} />
      </PageHeading>

      {/* The active storage adapter is stated plainly, never implied. */}
      <p className="mb-4 rounded-md border border-line bg-surface p-3 text-xs text-muted">
        Storage: <span className="text-ink">{storage.driver}</span> — {storage.note}
      </p>

      {counts.missingAlt > 0 ? (
        <p className="mb-4 rounded-md border border-warning/40 bg-warning/10 p-3 text-xs text-warning">
          {counts.missingAlt} image{counts.missingAlt === 1 ? " has" : "s have"} no English alt
          text. Open the asset to add it.
        </p>
      ) : null}

      <ContentFilters
        basePath="/dashboard/media"
        statuses={KINDS}
        counts={counts.byKind}
        trashCount={0}
        total={result.total}
      />

      {result.items.length === 0 ? (
        <EmptyState
          title={view === "trash" ? "Trash is empty" : "No media yet"}
          description={
            view === "trash"
              ? "Assets you move to trash appear here until they are permanently deleted."
              : "Upload images and video to use across projects and articles."
          }
        />
      ) : (
        <MediaGrid
          inTrash={view === "trash"}
          canEdit={can(user, "update", "media")}
          canDelete={can(user, "delete", "media")}
          items={result.items.map((item) => ({
            id: item.id,
            url: item.url,
            storageKey: item.storageKey,
            kind: item.kind,
            mimeType: item.mimeType,
            sizeBytes: item.sizeBytes,
            width: item.width,
            height: item.height,
            altEn: item.altEn,
            altAr: item.altAr,
            captionEn: item.captionEn,
            captionAr: item.captionAr,
            focalX: item.focalX,
            focalY: item.focalY,
            createdAt: item.createdAt.toISOString(),
          }))}
        />
      )}

      <Pagination
        locale="en"
        page={result.page}
        totalPages={result.totalPages}
        basePath="/dashboard/media"
      />
    </>
  );
}
