import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { ArrowUpRight } from "lucide-react";

import { isLocale, type Locale } from "@/lib/i18n";
import { formatCount, formatDate, getDictionary } from "@/lib/dictionary";
import { env } from "@/lib/env";
import { getProjectDetail, recordProjectView } from "@/lib/repos/project-detail";
import { listRelatedProjects } from "@/lib/repos/explore";
import { clientIpFrom, viewerHash } from "@/lib/viewer-hash";
import { safeExternalUrl } from "@/lib/safe-redirect";
import { ProjectCarousel } from "@/components/project/project-carousel";
import { ShareActions } from "@/components/project/share-actions";
import { ProjectSections } from "@/components/project/project-sections";
import { ExploreTile } from "@/components/explore/explore-tile";

export const dynamic = "force-dynamic";

async function load(slugParam: string, locale: Locale, preview?: string) {
  return getProjectDetail({ slug: slugParam, locale, previewToken: preview ?? null });
}

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<{ preview?: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  const { preview } = await searchParams;
  const project = await load(slug, locale, preview);
  if (!project) return {};

  const isPreview = project.status !== "published";

  return {
    title: project.title,
    description: project.summary,
    alternates: {
      canonical: `/${locale}/work/${project.slug}`,
      languages: { en: `/en/work/${project.slug}`, ar: `/ar/work/${project.slug}` },
    },
    // A preview of unpublished work must never be indexed.
    robots: isPreview ? { index: false, follow: false } : undefined,
    openGraph: {
      type: "article",
      title: project.title,
      description: project.summary,
      url: `${env.SITE_URL}/${locale}/work/${project.slug}`,
      locale: locale === "ar" ? "ar_AR" : "en_GB",
      images: project.cover ? [{ url: project.cover.url, alt: project.cover.alt }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: project.title,
      description: project.summary,
    },
  };
}

export default async function ProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<{ preview?: string }>;
}) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const { preview } = await searchParams;

  const project = await load(slug, locale, preview);
  if (!project) notFound();

  const t = getDictionary(locale).project;
  const isPreview = project.status !== "published";

  // Count the view without storing anything identifying. Never let a failure
  // here break the page - a missed count is not worth a 500.
  let countedThisRequest = false;
  if (!isPreview) {
    const requestHeaders = await headers();
    try {
      countedThisRequest = await recordProjectView(
        project.id,
        viewerHash(clientIpFrom(requestHeaders), requestHeaders.get("user-agent")),
      );
    } catch {
      // Intentionally ignored.
    }
  }

  // The row was read before the view was recorded, so add this request's own
  // view rather than displaying a number that is knowingly one behind.
  const viewCount = project.viewCount + (countedThisRequest ? 1 : 0);

  const related = await listRelatedProjects(project.id, locale, 6);
  const externalUrl = safeExternalUrl(project.externalUrl);
  const shareUrl = `${env.SITE_URL}/${locale}/work/${project.slug}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: project.title,
    description: project.summary,
    url: shareUrl,
    inLanguage: locale,
    datePublished: project.publishedAt?.toISOString(),
    dateModified: project.updatedAt.toISOString(),
    image: project.cover?.url ? `${env.SITE_URL}${project.cover.url}` : undefined,
    keywords: [...project.tags.map((x) => x.name), ...project.hashtags.map((h) => h.label)].join(", "),
    creator: { "@type": "Organization", name: "Nawa" },
    ...(project.clientName ? { sourceOrganization: { "@type": "Organization", name: project.clientName } } : {}),
  };

  return (
    <article className="mx-auto max-w-frame px-gutter py-6 md:py-10">
      {isPreview ? (
        <p
          role="status"
          className="mb-5 rounded-md border border-warning bg-[color-mix(in_srgb,var(--warning)_12%,transparent)] px-4 py-3 text-sm"
        >
          Preview of unpublished content. This page is not indexed and is not publicly reachable.
        </p>
      ) : null}

      <header className="mb-6">
        <h1 className="section-title">{project.title}</h1>
        {project.summary ? (
          <p className="prose-body mt-3 max-w-2xl text-muted">{project.summary}</p>
        ) : null}
      </header>

      <ProjectCarousel media={project.media} locale={locale} title={project.title} />

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div>
          <ProjectSections sections={project.sections} locale={locale} />
        </div>

        <aside className="space-y-6 lg:border-s lg:border-line lg:ps-8">
          <dl className="grid grid-cols-2 gap-4 text-sm lg:grid-cols-1">
            {project.clientName ? (
              <div>
                <dt className="text-xs uppercase tracking-[.14em] text-muted">{t.client}</dt>
                <dd className="mt-1">{project.clientName}</dd>
              </div>
            ) : null}
            {project.year ? (
              <div>
                <dt className="text-xs uppercase tracking-[.14em] text-muted">{t.year}</dt>
                <dd className="mt-1 tabular-nums">{project.year}</dd>
              </div>
            ) : null}
            {project.publishedAt ? (
              <div>
                <dt className="text-xs uppercase tracking-[.14em] text-muted">{t.published}</dt>
                <dd className="mt-1">{formatDate(project.publishedAt, locale)}</dd>
              </div>
            ) : null}
            <div>
              <dt className="text-xs uppercase tracking-[.14em] text-muted">{t.views}</dt>
              {/* A real, deduplicated count - never a decorative number. */}
              <dd className="mt-1 tabular-nums">{formatCount(viewCount, locale)}</dd>
            </div>
          </dl>

          {project.services.length > 0 ? (
            <div>
              <h2 className="mb-2 text-xs uppercase tracking-[.14em] text-muted">{t.services}</h2>
              <ul className="flex flex-wrap gap-2">
                {project.services.map((service) => (
                  <li key={service.slug}>
                    <Link
                      href={`/${locale}/explore?service=${service.slug}`}
                      className="inline-flex min-h-[36px] items-center rounded-full border border-line px-3 text-xs hover:border-accent"
                    >
                      {service.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {(project.tags.length > 0 || project.hashtags.length > 0) && (
            <div>
              <h2 className="mb-2 text-xs uppercase tracking-[.14em] text-muted">{t.tags}</h2>
              <ul className="flex flex-wrap gap-2">
                {project.tags.map((tag) => (
                  <li key={tag.slug}>
                    <Link
                      href={`/${locale}/tags/${tag.slug}`}
                      className="inline-flex min-h-[36px] items-center rounded-full border border-line px-3 text-xs hover:border-accent"
                    >
                      {tag.name}
                    </Link>
                  </li>
                ))}
                {project.hashtags.map((hashtag) => (
                  <li key={hashtag.slug}>
                    <Link
                      href={`/${locale}/hashtags/${hashtag.slug}`}
                      className="inline-flex min-h-[36px] items-center rounded-full border border-line px-3 text-xs text-accent hover:border-accent"
                    >
                      #{hashtag.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {project.credits.length > 0 ? (
            <div>
              <h2 className="mb-2 text-xs uppercase tracking-[.14em] text-muted">{t.credits}</h2>
              <dl className="space-y-1 text-sm">
                {project.credits.map((credit) => (
                  <div key={`${credit.role}-${credit.name}`} className="flex gap-2">
                    <dt className="text-muted">{credit.role}</dt>
                    <dd>{credit.name}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ) : null}

          {externalUrl ? (
            <a
              href={externalUrl}
              target="_blank"
              // `noopener` closes the reverse-tabnabbing hole; `ugc` marks this
              // as a link we host but did not editorially vouch for.
              rel="noopener noreferrer ugc"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-line px-4 text-sm hover:border-accent"
            >
              {t.visitProject}
              <ArrowUpRight className="size-4" aria-hidden />
            </a>
          ) : null}

          <ShareActions url={shareUrl} title={project.title} locale={locale} />
        </aside>
      </div>

      {related.length > 0 ? (
        <section className="mt-14 border-t border-line pt-8">
          <h2 className="mb-4 text-xs uppercase tracking-[.14em] text-muted">{t.related}</h2>
          <ul className="grid grid-cols-2 gap-2 md:grid-cols-3 lg:grid-cols-6">
            {related.map((tile) => (
              <li key={tile.id} className="aspect-square">
                <ExploreTile tile={tile} locale={locale} className="h-full" sizes="(min-width: 1024px) 16vw, 45vw" />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <script
        type="application/ld+json"
        // Serialised server-side from our own data, not from user input.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
    </article>
  );
}
