import "server-only";

import { and, asc, eq, isNull, or, sql } from "drizzle-orm";

import { db } from "@/db";
import {
  clients,
  faqTranslations,
  faqs,
  mediaAssets,
  navigationItems,
  projectTranslations,
  projects,
  serviceTranslations,
  services,
  teamMemberTranslations,
  teamMembers,
  testimonialTranslations,
  testimonials,
} from "@/db/schema";
import type { Locale } from "@/lib/i18n";

/**
 * Public reads for the marketing surfaces: home, services, studio, footer.
 *
 * These pages previously rendered a hard-coded array from `lib/content.ts`, so
 * nothing an editor published ever appeared on them. Everything here reads the
 * same rows the dashboard writes, which is what makes "newest content" mean
 * anything.
 *
 * Only `active` rows are returned, ordered by the `sort` an editor set.
 */

/** Falls back to the other locale rather than rendering an empty string. */
function bilingual<T extends { locale: string }>(rows: T[], locale: Locale): T | null {
  return rows.find((r) => r.locale === locale) ?? rows.find((r) => r.locale !== locale) ?? null;
}

export type SiteService = {
  id: string;
  slug: string;
  icon: string | null;
  name: string;
  summary: string;
  body: string;
  cover: { url: string; alt: string } | null;
};

export async function listServices(locale: Locale): Promise<SiteService[]> {
  const rows = await db
    .select({
      id: services.id,
      slug: services.slug,
      icon: services.icon,
      sort: services.sort,
      locale: serviceTranslations.locale,
      name: serviceTranslations.name,
      summary: serviceTranslations.summary,
      body: serviceTranslations.body,
      coverUrl: mediaAssets.url,
      coverAlt: locale === "ar" ? mediaAssets.altAr : mediaAssets.altEn,
    })
    .from(services)
    .leftJoin(serviceTranslations, eq(serviceTranslations.serviceId, services.id))
    .leftJoin(mediaAssets, eq(mediaAssets.id, services.coverMediaId))
    .where(eq(services.active, true))
    .orderBy(asc(services.sort));

  const byId = new Map<string, typeof rows>();
  for (const row of rows) {
    const list = byId.get(row.id) ?? [];
    list.push(row);
    byId.set(row.id, list);
  }

  const out: SiteService[] = [];
  for (const list of byId.values()) {
    const base = list[0];
    const t = bilingual(
      list.filter((r): r is (typeof list)[number] & { locale: string } => r.locale !== null),
      locale,
    );
    out.push({
      id: base.id,
      slug: base.slug,
      icon: base.icon,
      name: t?.name ?? base.slug,
      summary: t?.summary ?? "",
      body: t?.body ?? "",
      cover: base.coverUrl ? { url: base.coverUrl, alt: base.coverAlt ?? "" } : null,
    });
  }
  return out.sort(
    (a, b) =>
      (byId.get(a.id)?.[0].sort ?? 0) - (byId.get(b.id)?.[0].sort ?? 0),
  );
}

export async function getServiceBySlug(slug: string, locale: Locale): Promise<SiteService | null> {
  const all = await listServices(locale);
  return all.find((service) => service.slug === slug) ?? null;
}

export type SiteTeamMember = {
  id: string;
  slug: string;
  name: string;
  role: string;
  bio: string;
  photo: { url: string; alt: string } | null;
  links: { label: string; href: string }[];
};

export async function listTeam(locale: Locale): Promise<SiteTeamMember[]> {
  const rows = await db
    .select({
      id: teamMembers.id,
      slug: teamMembers.slug,
      sort: teamMembers.sort,
      links: teamMembers.links,
      locale: teamMemberTranslations.locale,
      name: teamMemberTranslations.name,
      role: teamMemberTranslations.role,
      bio: teamMemberTranslations.bio,
      photoUrl: mediaAssets.url,
      photoAlt: locale === "ar" ? mediaAssets.altAr : mediaAssets.altEn,
    })
    .from(teamMembers)
    .leftJoin(teamMemberTranslations, eq(teamMemberTranslations.teamMemberId, teamMembers.id))
    .leftJoin(mediaAssets, eq(mediaAssets.id, teamMembers.photoMediaId))
    .where(eq(teamMembers.active, true))
    .orderBy(asc(teamMembers.sort));

  const grouped = new Map<string, typeof rows>();
  for (const row of rows) {
    const list = grouped.get(row.id) ?? [];
    list.push(row);
    grouped.set(row.id, list);
  }

  return [...grouped.values()].map((list) => {
    const base = list[0];
    const t = bilingual(
      list.filter((r): r is (typeof list)[number] & { locale: string } => r.locale !== null),
      locale,
    );
    return {
      id: base.id,
      slug: base.slug,
      name: t?.name ?? base.slug,
      role: t?.role ?? "",
      bio: t?.bio ?? "",
      photo: base.photoUrl ? { url: base.photoUrl, alt: base.photoAlt ?? t?.name ?? "" } : null,
      links: base.links ?? [],
    };
  });
}

export type SiteClient = {
  id: string;
  slug: string;
  name: string;
  website: string | null;
  logo: { url: string; alt: string } | null;
};

export async function listClients(locale: Locale): Promise<SiteClient[]> {
  const rows = await db
    .select({
      id: clients.id,
      slug: clients.slug,
      name: clients.name,
      website: clients.website,
      logoUrl: mediaAssets.url,
      logoAlt: locale === "ar" ? mediaAssets.altAr : mediaAssets.altEn,
    })
    .from(clients)
    .leftJoin(mediaAssets, eq(mediaAssets.id, clients.logoMediaId))
    .where(eq(clients.active, true))
    .orderBy(asc(clients.sort));

  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    website: row.website,
    logo: row.logoUrl ? { url: row.logoUrl, alt: row.logoAlt ?? row.name } : null,
  }));
}

export type SiteTestimonial = {
  id: string;
  quote: string;
  authorName: string;
  authorTitle: string;
  clientName: string | null;
  portrait: { url: string; alt: string } | null;
};

export async function listTestimonials(locale: Locale): Promise<SiteTestimonial[]> {
  const rows = await db
    .select({
      id: testimonials.id,
      sort: testimonials.sort,
      clientName: clients.name,
      locale: testimonialTranslations.locale,
      quote: testimonialTranslations.quote,
      authorName: testimonialTranslations.authorName,
      authorTitle: testimonialTranslations.authorTitle,
      portraitUrl: mediaAssets.url,
      portraitAlt: locale === "ar" ? mediaAssets.altAr : mediaAssets.altEn,
    })
    .from(testimonials)
    .leftJoin(testimonialTranslations, eq(testimonialTranslations.testimonialId, testimonials.id))
    .leftJoin(clients, eq(clients.id, testimonials.clientId))
    .leftJoin(mediaAssets, eq(mediaAssets.id, testimonials.portraitMediaId))
    .where(eq(testimonials.active, true))
    .orderBy(asc(testimonials.sort));

  const grouped = new Map<string, typeof rows>();
  for (const row of rows) {
    const list = grouped.get(row.id) ?? [];
    list.push(row);
    grouped.set(row.id, list);
  }

  return [...grouped.values()]
    .map((list) => {
      const base = list[0];
      const t = bilingual(
        list.filter((r): r is (typeof list)[number] & { locale: string } => r.locale !== null),
        locale,
      );
      if (!t) return null;
      return {
        id: base.id,
        quote: t.quote,
        authorName: t.authorName,
        authorTitle: t.authorTitle,
        clientName: base.clientName,
        portrait: base.portraitUrl
          ? { url: base.portraitUrl, alt: base.portraitAlt ?? t.authorName }
          : null,
      };
    })
    .filter((row): row is SiteTestimonial => row !== null);
}

export type SiteFaq = { id: string; topic: string; question: string; answer: string };

export async function listFaqs(locale: Locale, topic?: string): Promise<SiteFaq[]> {
  const rows = await db
    .select({
      id: faqs.id,
      topic: faqs.topic,
      locale: faqTranslations.locale,
      question: faqTranslations.question,
      answer: faqTranslations.answer,
    })
    .from(faqs)
    .leftJoin(faqTranslations, eq(faqTranslations.faqId, faqs.id))
    .where(topic ? and(eq(faqs.active, true), eq(faqs.topic, topic)) : eq(faqs.active, true))
    .orderBy(asc(faqs.sort));

  const grouped = new Map<string, typeof rows>();
  for (const row of rows) {
    const list = grouped.get(row.id) ?? [];
    list.push(row);
    grouped.set(row.id, list);
  }

  return [...grouped.values()]
    .map((list) => {
      const base = list[0];
      const t = bilingual(
        list.filter((r): r is (typeof list)[number] & { locale: string } => r.locale !== null),
        locale,
      );
      if (!t) return null;
      return { id: base.id, topic: base.topic, question: t.question, answer: t.answer };
    })
    .filter((row): row is SiteFaq => row !== null);
}

export type NavLink = { id: string; label: string; href: string; external: boolean };

export async function listNavigation(
  location: "header" | "footer" | "legal",
  locale: Locale,
): Promise<NavLink[]> {
  const rows = await db
    .select({
      id: navigationItems.id,
      label: locale === "ar" ? navigationItems.labelAr : navigationItems.labelEn,
      href: navigationItems.href,
      external: navigationItems.external,
    })
    .from(navigationItems)
    .where(and(eq(navigationItems.location, location), eq(navigationItems.active, true)))
    .orderBy(asc(navigationItems.sort));
  return rows;
}

/**
 * Projects for the home page.
 *
 * Featured first, then newest. Uses the same visibility predicate as Explore so
 * the two surfaces can never disagree about what is public.
 */
export type HomeProject = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  clientName: string | null;
  year: number | null;
  cover: { url: string; alt: string; width: number | null; height: number | null } | null;
};

export async function listHomeProjects(locale: Locale, limit = 4): Promise<HomeProject[]> {
  const rows = await db
    .select({
      id: projects.id,
      slug: projects.slug,
      title: projectTranslations.title,
      summary: projectTranslations.summary,
      clientName: clients.name,
      year: projects.year,
      coverUrl: mediaAssets.url,
      coverAlt: locale === "ar" ? mediaAssets.altAr : mediaAssets.altEn,
      width: mediaAssets.width,
      height: mediaAssets.height,
    })
    .from(projects)
    .leftJoin(
      projectTranslations,
      and(eq(projectTranslations.projectId, projects.id), eq(projectTranslations.locale, locale)),
    )
    .leftJoin(clients, eq(clients.id, projects.clientId))
    .leftJoin(mediaAssets, eq(mediaAssets.id, projects.coverMediaId))
    .where(
      and(
        eq(projects.status, "published"),
        isNull(projects.deletedAt),
        or(sql`${projects.publishedAt} is null`, sql`${projects.publishedAt} <= now()`),
      ),
    )
    .orderBy(
      sql`${projects.featured} desc`,
      sql`${projects.explorePriority} desc`,
      sql`${projects.publishedAt} desc nulls last`,
    )
    .limit(limit);

  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    title: row.title ?? row.slug,
    summary: row.summary ?? "",
    clientName: row.clientName,
    year: row.year,
    cover: row.coverUrl
      ? { url: row.coverUrl, alt: row.coverAlt ?? "", width: row.width, height: row.height }
      : null,
  }));
}
