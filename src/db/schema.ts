/**
 * Nawa production schema.
 *
 * Conventions:
 * - UUID v4 primary keys everywhere (`defaultRandom`).
 * - `*_translations` tables carry all user-facing copy, keyed by (parent, locale).
 *   Every public string therefore exists in both `en` and `ar` by construction.
 * - Block content lives in `*_sections.data` as JSONB holding BOTH locales, so
 *   drag ordering is shared and a section can never exist in one language only.
 * - Soft deletion is `deleted_at`; `status = 'trashed'` is the editorial trash.
 */
import { relations, sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  real,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/* ------------------------------------------------------------------ enums */

export const localeEnum = pgEnum("locale", ["en", "ar"]);
export const roleEnum = pgEnum("role", ["owner", "admin", "editor", "author", "seo", "viewer"]);
export const userStatusEnum = pgEnum("user_status", ["invited", "active", "suspended"]);
export const contentStatusEnum = pgEnum("content_status", [
  "draft",
  "in_review",
  "scheduled",
  "published",
  "archived",
  "trashed",
]);
export const leadStatusEnum = pgEnum("lead_status", [
  "new",
  "contacted",
  "qualified",
  "won",
  "lost",
  "spam",
]);
export const mediaKindEnum = pgEnum("media_kind", ["image", "video", "document", "other"]);
export const tokenPurposeEnum = pgEnum("token_purpose", ["reset", "invite"]);
export const navLocationEnum = pgEnum("nav_location", ["header", "footer", "legal"]);
export const categoryKindEnum = pgEnum("category_kind", ["project", "post"]);

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
};

/* ------------------------------------------------------------- identity */

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    name: text("name").notNull(),
    passwordHash: text("password_hash"),
    role: roleEnum("role").notNull().default("viewer"),
    status: userStatusEnum("status").notNull().default("invited"),
    avatarMediaId: uuid("avatar_media_id"),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("users_email_unique").on(sql`lower(${t.email})`),
    index("users_role_idx").on(t.role),
  ],
);

/**
 * Server-side session records. The Auth.js JWT carries only this row id, so
 * revoking a row logs the user out on their very next request.
 */
export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    ip: text("ip"),
    userAgent: text("user_agent"),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("sessions_user_idx").on(t.userId), index("sessions_expires_idx").on(t.expiresAt)],
);

/**
 * Single-use tokens for password reset and admin invitations. Only the hash is
 * stored, so a database leak cannot be replayed against the reset endpoint.
 */
export const authTokens = pgTable(
  "auth_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    purpose: tokenPurposeEnum("purpose").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("auth_tokens_hash_unique").on(t.tokenHash),
    index("auth_tokens_user_idx").on(t.userId),
  ],
);

/**
 * Fixed-window counters for login / form abuse. Database-backed so it works on
 * a single node without adding Redis.
 */
export const rateLimits = pgTable(
  "rate_limits",
  {
    key: text("key").primaryKey(),
    count: integer("count").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (t) => [index("rate_limits_expires_idx").on(t.expiresAt)],
);

export const auditEvents = pgTable(
  "audit_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id"),
    summary: text("summary").notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    ip: text("ip"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("audit_created_idx").on(t.createdAt),
    index("audit_entity_idx").on(t.entityType, t.entityId),
    index("audit_actor_idx").on(t.actorId),
  ],
);

/* ---------------------------------------------------------------- media */

export const mediaAssets = pgTable(
  "media_assets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    storageKey: text("storage_key").notNull(),
    url: text("url").notNull(),
    kind: mediaKindEnum("kind").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    width: integer("width"),
    height: integer("height"),
    checksum: text("checksum"),
    /** Seconds, for video and audio assets. */
    durationSeconds: real("duration_seconds"),
    /** Poster frame shown before a video plays. */
    posterMediaId: uuid("poster_media_id"),
    /** Normalised 0..1 focal point used by the responsive image component. */
    focalX: real("focal_x").notNull().default(0.5),
    focalY: real("focal_y").notNull().default(0.5),
    altEn: text("alt_en"),
    altAr: text("alt_ar"),
    captionEn: text("caption_en"),
    captionAr: text("caption_ar"),
    uploadedBy: uuid("uploaded_by").references(() => users.id, { onDelete: "set null" }),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("media_storage_key_unique").on(t.storageKey),
    index("media_kind_idx").on(t.kind),
    index("media_deleted_idx").on(t.deletedAt),
  ],
);

/* ------------------------------------------------------------- taxonomy */

export const categories = pgTable(
  "categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(),
    kind: categoryKindEnum("kind").notNull(),
    nameEn: text("name_en").notNull(),
    nameAr: text("name_ar").notNull(),
    sort: integer("sort").notNull().default(0),
    active: boolean("active").notNull().default(true),
    ...timestamps,
  },
  (t) => [uniqueIndex("categories_kind_slug_unique").on(t.kind, t.slug)],
);

export const tags = pgTable(
  "tags",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(),
    nameEn: text("name_en").notNull(),
    nameAr: text("name_ar").notNull(),
    ...timestamps,
  },
  (t) => [uniqueIndex("tags_slug_unique").on(t.slug)],
);

/* -------------------------------------------------------------- clients */

export const clients = pgTable(
  "clients",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    website: text("website"),
    logoMediaId: uuid("logo_media_id").references(() => mediaAssets.id, { onDelete: "set null" }),
    active: boolean("active").notNull().default(true),
    sort: integer("sort").notNull().default(0),
    ...timestamps,
  },
  (t) => [uniqueIndex("clients_slug_unique").on(t.slug)],
);

/* ------------------------------------------------------------- services */

export const services = pgTable(
  "services",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(),
    icon: text("icon"),
    coverMediaId: uuid("cover_media_id").references(() => mediaAssets.id, { onDelete: "set null" }),
    active: boolean("active").notNull().default(true),
    sort: integer("sort").notNull().default(0),
    ...timestamps,
  },
  (t) => [uniqueIndex("services_slug_unique").on(t.slug)],
);

export const serviceTranslations = pgTable(
  "service_translations",
  {
    serviceId: uuid("service_id")
      .notNull()
      .references(() => services.id, { onDelete: "cascade" }),
    locale: localeEnum("locale").notNull(),
    name: text("name").notNull(),
    summary: text("summary").notNull().default(""),
    body: text("body").notNull().default(""),
  },
  (t) => [primaryKey({ columns: [t.serviceId, t.locale] })],
);

/* ------------------------------------------------------------- projects */

export const projects = pgTable(
  "projects",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(),
    status: contentStatusEnum("status").notNull().default("draft"),
    clientId: uuid("client_id").references(() => clients.id, { onDelete: "set null" }),
    year: smallint("year"),
    coverMediaId: uuid("cover_media_id").references(() => mediaAssets.id, { onDelete: "set null" }),
    featured: boolean("featured").notNull().default(false),
    sort: integer("sort").notNull().default(0),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    scheduledFor: timestamp("scheduled_for", { withTimezone: true }),
    /** Opaque token that unlocks `/[locale]/work/[slug]?preview=` for drafts. */
    previewToken: text("preview_token").notNull(),
    /** Free-form credit lines, e.g. [{ role, name }]. Bilingual copy lives in
     *  the value strings; roles are short enough to be locale-neutral. */
    credits: jsonb("credits").$type<{ role: string; name: string }[]>().notNull().default([]),
    externalUrl: text("external_url"),
    /** Higher value = larger / earlier tile in the Explore grid. */
    explorePriority: integer("explore_priority").notNull().default(0),
    /**
     * Denormalised counters. Always mutated with `col = col + 1` inside the
     * same transaction as the row that causes the change, so concurrent writers
     * cannot lose an increment.
     */
    likeCount: integer("like_count").notNull().default(0),
    bookmarkCount: integer("bookmark_count").notNull().default(0),
    commentCount: integer("comment_count").notNull().default(0),
    viewCount: integer("view_count").notNull().default(0),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("projects_slug_unique").on(t.slug),
    index("projects_status_idx").on(t.status),
    index("projects_published_idx").on(t.publishedAt),
    index("projects_sort_idx").on(t.sort),
    // Drives the default Explore ordering: featured first, then priority, then date.
    index("projects_explore_idx").on(t.status, t.explorePriority, t.publishedAt),
    index("projects_views_idx").on(t.viewCount),
  ],
);

export const projectTranslations = pgTable(
  "project_translations",
  {
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    locale: localeEnum("locale").notNull(),
    title: text("title").notNull(),
    summary: text("summary").notNull().default(""),
  },
  (t) => [primaryKey({ columns: [t.projectId, t.locale] })],
);

/** One case-study block. `data` holds both locales: `{ en: {...}, ar: {...} }`. */
export const projectSections = pgTable(
  "project_sections",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    sort: integer("sort").notNull().default(0),
    data: jsonb("data").$type<Record<string, unknown>>().notNull(),
  },
  (t) => [index("project_sections_project_idx").on(t.projectId, t.sort)],
);

export const projectMedia = pgTable(
  "project_media",
  {
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    mediaId: uuid("media_id")
      .notNull()
      .references(() => mediaAssets.id, { onDelete: "cascade" }),
    sort: integer("sort").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.projectId, t.mediaId] })],
);

export const projectServices = pgTable(
  "project_services",
  {
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    serviceId: uuid("service_id")
      .notNull()
      .references(() => services.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.projectId, t.serviceId] })],
);

export const projectCategories = pgTable(
  "project_categories",
  {
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.projectId, t.categoryId] })],
);

export const projectTags = pgTable(
  "project_tags",
  {
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    tagId: uuid("tag_id")
      .notNull()
      .references(() => tags.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.projectId, t.tagId] })],
);

/* ---------------------------------------------------------------- posts */

export const posts = pgTable(
  "posts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(),
    status: contentStatusEnum("status").notNull().default("draft"),
    authorId: uuid("author_id").references(() => users.id, { onDelete: "set null" }),
    categoryId: uuid("category_id").references(() => categories.id, { onDelete: "set null" }),
    coverMediaId: uuid("cover_media_id").references(() => mediaAssets.id, { onDelete: "set null" }),
    featured: boolean("featured").notNull().default(false),
    /** Derived from block text on save; surfaced as "N min read". */
    readingMinutes: integer("reading_minutes").notNull().default(1),
    commentCount: integer("comment_count").notNull().default(0),
    viewCount: integer("view_count").notNull().default(0),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    scheduledFor: timestamp("scheduled_for", { withTimezone: true }),
    previewToken: text("preview_token").notNull(),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("posts_slug_unique").on(t.slug),
    index("posts_status_idx").on(t.status),
    index("posts_published_idx").on(t.publishedAt),
    index("posts_author_idx").on(t.authorId),
  ],
);

export const postTranslations = pgTable(
  "post_translations",
  {
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    locale: localeEnum("locale").notNull(),
    title: text("title").notNull(),
    excerpt: text("excerpt").notNull().default(""),
  },
  (t) => [primaryKey({ columns: [t.postId, t.locale] })],
);

export const postSections = pgTable(
  "post_sections",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    sort: integer("sort").notNull().default(0),
    data: jsonb("data").$type<Record<string, unknown>>().notNull(),
  },
  (t) => [index("post_sections_post_idx").on(t.postId, t.sort)],
);

export const postTags = pgTable(
  "post_tags",
  {
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    tagId: uuid("tag_id")
      .notNull()
      .references(() => tags.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.postId, t.tagId] })],
);

/* ----------------------------------------------------------------- team */

export const teamMembers = pgTable(
  "team_members",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(),
    email: text("email"),
    photoMediaId: uuid("photo_media_id").references(() => mediaAssets.id, { onDelete: "set null" }),
    links: jsonb("links").$type<{ label: string; href: string }[]>().notNull().default([]),
    active: boolean("active").notNull().default(true),
    sort: integer("sort").notNull().default(0),
    ...timestamps,
  },
  (t) => [uniqueIndex("team_members_slug_unique").on(t.slug)],
);

export const teamMemberTranslations = pgTable(
  "team_member_translations",
  {
    teamMemberId: uuid("team_member_id")
      .notNull()
      .references(() => teamMembers.id, { onDelete: "cascade" }),
    locale: localeEnum("locale").notNull(),
    name: text("name").notNull(),
    role: text("role").notNull().default(""),
    bio: text("bio").notNull().default(""),
  },
  (t) => [primaryKey({ columns: [t.teamMemberId, t.locale] })],
);

/* --------------------------------------------------------- testimonials */

export const testimonials = pgTable("testimonials", {
  id: uuid("id").primaryKey().defaultRandom(),
  clientId: uuid("client_id").references(() => clients.id, { onDelete: "set null" }),
  projectId: uuid("project_id").references(() => projects.id, { onDelete: "set null" }),
  portraitMediaId: uuid("portrait_media_id").references(() => mediaAssets.id, {
    onDelete: "set null",
  }),
  active: boolean("active").notNull().default(true),
  sort: integer("sort").notNull().default(0),
  ...timestamps,
});

export const testimonialTranslations = pgTable(
  "testimonial_translations",
  {
    testimonialId: uuid("testimonial_id")
      .notNull()
      .references(() => testimonials.id, { onDelete: "cascade" }),
    locale: localeEnum("locale").notNull(),
    quote: text("quote").notNull(),
    authorName: text("author_name").notNull(),
    authorTitle: text("author_title").notNull().default(""),
  },
  (t) => [primaryKey({ columns: [t.testimonialId, t.locale] })],
);

/* ------------------------------------------------------------------ faq */

export const faqs = pgTable("faqs", {
  id: uuid("id").primaryKey().defaultRandom(),
  topic: text("topic").notNull().default("general"),
  active: boolean("active").notNull().default(true),
  sort: integer("sort").notNull().default(0),
  ...timestamps,
});

export const faqTranslations = pgTable(
  "faq_translations",
  {
    faqId: uuid("faq_id")
      .notNull()
      .references(() => faqs.id, { onDelete: "cascade" }),
    locale: localeEnum("locale").notNull(),
    question: text("question").notNull(),
    answer: text("answer").notNull(),
  },
  (t) => [primaryKey({ columns: [t.faqId, t.locale] })],
);

/* ---------------------------------------------------------------- leads */

export const leads = pgTable(
  "leads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    company: text("company"),
    phone: text("phone"),
    budget: text("budget"),
    message: text("message").notNull(),
    locale: localeEnum("locale").notNull().default("en"),
    source: text("source").notNull().default("contact-form"),
    status: leadStatusEnum("status").notNull().default("new"),
    assignedTo: uuid("assigned_to").references(() => users.id, { onDelete: "set null" }),
    /**
     * Set when the notification email adapter reported success. Null means the
     * lead was stored but nobody was emailed - surfaced in the dashboard.
     */
    notifiedAt: timestamp("notified_at", { withTimezone: true }),
    notifyError: text("notify_error"),
    ip: text("ip"),
    userAgent: text("user_agent"),
    ...timestamps,
  },
  (t) => [index("leads_status_idx").on(t.status), index("leads_created_idx").on(t.createdAt)],
);

export const leadNotes = pgTable(
  "lead_notes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    leadId: uuid("lead_id")
      .notNull()
      .references(() => leads.id, { onDelete: "cascade" }),
    authorId: uuid("author_id").references(() => users.id, { onDelete: "set null" }),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("lead_notes_lead_idx").on(t.leadId)],
);

/* ------------------------------------------------------------ seo, site */

export const seoRecords = pgTable(
  "seo_records",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entityType: text("entity_type").notNull(),
    entityId: uuid("entity_id").notNull(),
    locale: localeEnum("locale").notNull(),
    title: text("title"),
    description: text("description"),
    canonicalUrl: text("canonical_url"),
    ogMediaId: uuid("og_media_id").references(() => mediaAssets.id, { onDelete: "set null" }),
    noIndex: boolean("no_index").notNull().default(false),
    ...timestamps,
  },
  (t) => [uniqueIndex("seo_entity_locale_unique").on(t.entityType, t.entityId, t.locale)],
);

export const redirects = pgTable(
  "redirects",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    source: text("source").notNull(),
    destination: text("destination").notNull(),
    statusCode: smallint("status_code").notNull().default(308),
    active: boolean("active").notNull().default(true),
    hits: integer("hits").notNull().default(0),
    note: text("note"),
    ...timestamps,
  },
  (t) => [uniqueIndex("redirects_source_unique").on(t.source)],
);

export const siteSettings = pgTable("site_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").$type<unknown>().notNull(),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const navigationItems = pgTable(
  "navigation_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    location: navLocationEnum("location").notNull(),
    parentId: uuid("parent_id"),
    labelEn: text("label_en").notNull(),
    labelAr: text("label_ar").notNull(),
    href: text("href").notNull(),
    external: boolean("external").notNull().default(false),
    active: boolean("active").notNull().default(true),
    sort: integer("sort").notNull().default(0),
    ...timestamps,
  },
  (t) => [index("navigation_location_idx").on(t.location, t.sort)],
);

/** Immutable point-in-time snapshots used by "restore this revision". */
export const revisions = pgTable(
  "revisions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entityType: text("entity_type").notNull(),
    entityId: uuid("entity_id").notNull(),
    label: text("label"),
    snapshot: jsonb("snapshot").$type<Record<string, unknown>>().notNull(),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("revisions_entity_idx").on(t.entityType, t.entityId, t.createdAt)],
);

/* ------------------------------------------------------------ relations */

export const usersRelations = relations(users, ({ many }) => ({
  sessions: many(sessions),
  posts: many(posts),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, { fields: [sessions.userId], references: [users.id] }),
}));

export const projectsRelations = relations(projects, ({ one, many }) => ({
  client: one(clients, { fields: [projects.clientId], references: [clients.id] }),
  cover: one(mediaAssets, { fields: [projects.coverMediaId], references: [mediaAssets.id] }),
  translations: many(projectTranslations),
  sections: many(projectSections),
  media: many(projectMedia),
  services: many(projectServices),
  categories: many(projectCategories),
  tags: many(projectTags),
}));

export const projectTranslationsRelations = relations(projectTranslations, ({ one }) => ({
  project: one(projects, { fields: [projectTranslations.projectId], references: [projects.id] }),
}));

export const projectSectionsRelations = relations(projectSections, ({ one }) => ({
  project: one(projects, { fields: [projectSections.projectId], references: [projects.id] }),
}));

export const projectMediaRelations = relations(projectMedia, ({ one }) => ({
  project: one(projects, { fields: [projectMedia.projectId], references: [projects.id] }),
  media: one(mediaAssets, { fields: [projectMedia.mediaId], references: [mediaAssets.id] }),
}));

export const projectServicesRelations = relations(projectServices, ({ one }) => ({
  project: one(projects, { fields: [projectServices.projectId], references: [projects.id] }),
  service: one(services, { fields: [projectServices.serviceId], references: [services.id] }),
}));

export const projectCategoriesRelations = relations(projectCategories, ({ one }) => ({
  project: one(projects, { fields: [projectCategories.projectId], references: [projects.id] }),
  category: one(categories, { fields: [projectCategories.categoryId], references: [categories.id] }),
}));

export const projectTagsRelations = relations(projectTags, ({ one }) => ({
  project: one(projects, { fields: [projectTags.projectId], references: [projects.id] }),
  tag: one(tags, { fields: [projectTags.tagId], references: [tags.id] }),
}));

export const postsRelations = relations(posts, ({ one, many }) => ({
  author: one(users, { fields: [posts.authorId], references: [users.id] }),
  category: one(categories, { fields: [posts.categoryId], references: [categories.id] }),
  cover: one(mediaAssets, { fields: [posts.coverMediaId], references: [mediaAssets.id] }),
  translations: many(postTranslations),
  sections: many(postSections),
  tags: many(postTags),
}));

export const postTranslationsRelations = relations(postTranslations, ({ one }) => ({
  post: one(posts, { fields: [postTranslations.postId], references: [posts.id] }),
}));

export const postSectionsRelations = relations(postSections, ({ one }) => ({
  post: one(posts, { fields: [postSections.postId], references: [posts.id] }),
}));

export const postTagsRelations = relations(postTags, ({ one }) => ({
  post: one(posts, { fields: [postTags.postId], references: [posts.id] }),
  tag: one(tags, { fields: [postTags.tagId], references: [tags.id] }),
}));

export const servicesRelations = relations(services, ({ many }) => ({
  translations: many(serviceTranslations),
}));

export const serviceTranslationsRelations = relations(serviceTranslations, ({ one }) => ({
  service: one(services, { fields: [serviceTranslations.serviceId], references: [services.id] }),
}));

export const teamMembersRelations = relations(teamMembers, ({ one, many }) => ({
  photo: one(mediaAssets, { fields: [teamMembers.photoMediaId], references: [mediaAssets.id] }),
  translations: many(teamMemberTranslations),
}));

export const teamMemberTranslationsRelations = relations(teamMemberTranslations, ({ one }) => ({
  member: one(teamMembers, {
    fields: [teamMemberTranslations.teamMemberId],
    references: [teamMembers.id],
  }),
}));

export const testimonialsRelations = relations(testimonials, ({ one, many }) => ({
  client: one(clients, { fields: [testimonials.clientId], references: [clients.id] }),
  portrait: one(mediaAssets, {
    fields: [testimonials.portraitMediaId],
    references: [mediaAssets.id],
  }),
  translations: many(testimonialTranslations),
}));

export const testimonialTranslationsRelations = relations(testimonialTranslations, ({ one }) => ({
  testimonial: one(testimonials, {
    fields: [testimonialTranslations.testimonialId],
    references: [testimonials.id],
  }),
}));

export const faqsRelations = relations(faqs, ({ many }) => ({
  translations: many(faqTranslations),
}));

export const faqTranslationsRelations = relations(faqTranslations, ({ one }) => ({
  faq: one(faqs, { fields: [faqTranslations.faqId], references: [faqs.id] }),
}));

export const clientsRelations = relations(clients, ({ one }) => ({
  logo: one(mediaAssets, { fields: [clients.logoMediaId], references: [mediaAssets.id] }),
}));

export const leadsRelations = relations(leads, ({ one, many }) => ({
  assignee: one(users, { fields: [leads.assignedTo], references: [users.id] }),
  notes: many(leadNotes),
}));

export const leadNotesRelations = relations(leadNotes, ({ one }) => ({
  lead: one(leads, { fields: [leadNotes.leadId], references: [leads.id] }),
  author: one(users, { fields: [leadNotes.authorId], references: [users.id] }),
}));

/* ---------------------------------------------------------------- types */

export type Role = (typeof roleEnum.enumValues)[number];
export type ContentStatus = (typeof contentStatusEnum.enumValues)[number];
export type LeadStatus = (typeof leadStatusEnum.enumValues)[number];
export type UserStatus = (typeof userStatusEnum.enumValues)[number];
export type MediaKind = (typeof mediaKindEnum.enumValues)[number];
export type DbUser = typeof users.$inferSelect;
export type DbProject = typeof projects.$inferSelect;
export type DbPost = typeof posts.$inferSelect;
export type DbMediaAsset = typeof mediaAssets.$inferSelect;
export type DbLead = typeof leads.$inferSelect;
