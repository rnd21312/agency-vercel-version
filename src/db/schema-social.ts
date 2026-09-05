/**
 * Public-facing social layer: visitor accounts, hashtags, likes, bookmarks,
 * privacy-conscious views, comments and comment reports.
 *
 * Kept in its own file so the editorial/CMS schema stays readable, and because
 * the trust boundary between staff and visitors is easier to audit when the two
 * identity systems are not interleaved.
 */
import { relations, sql } from "drizzle-orm";
import {
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { mediaAssets, posts, projects, users } from "./schema";

export const commentStatusEnum = pgEnum("comment_status", [
  "pending",
  "approved",
  "hidden",
  "spam",
  "trashed",
]);
export const reportStatusEnum = pgEnum("report_status", ["open", "reviewed", "dismissed"]);
export const visitorStatusEnum = pgEnum("visitor_status", ["unverified", "active", "suspended"]);

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
};

/* ------------------------------------------------- visitors (public site) */

/**
 * Public visitor accounts, deliberately a SEPARATE table from staff `users`.
 *
 * Keeping them apart means there is no column an attacker could flip to turn a
 * self-registered visitor into a staff member: the dashboard only ever resolves
 * identities from `users`, and the public social layer only ever resolves from
 * `visitor_users`. No privilege-escalation path exists between the two.
 */
export const visitorUsers = pgTable(
  "visitor_users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    name: text("name").notNull(),
    handle: text("handle").notNull(),
    passwordHash: text("password_hash").notNull(),
    status: visitorStatusEnum("status").notNull().default("unverified"),
    avatarMediaId: uuid("avatar_media_id").references(() => mediaAssets.id, {
      onDelete: "set null",
    }),
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    /** Visitor-controlled privacy switches, e.g. `{ showSaves: false }`. */
    privacy: jsonb("privacy").$type<Record<string, boolean>>().notNull().default({}),
    /** Set when the visitor asks for deletion; the row is purged by a job. */
    deletionRequestedAt: timestamp("deletion_requested_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("visitor_email_unique").on(sql`lower(${t.email})`),
    uniqueIndex("visitor_handle_unique").on(sql`lower(${t.handle})`),
  ],
);

export const visitorSessions = pgTable(
  "visitor_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    visitorId: uuid("visitor_id")
      .notNull()
      .references(() => visitorUsers.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    ip: text("ip"),
    userAgent: text("user_agent"),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("visitor_sessions_visitor_idx").on(t.visitorId)],
);

export const visitorTokens = pgTable(
  "visitor_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    visitorId: uuid("visitor_id")
      .notNull()
      .references(() => visitorUsers.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    /** "verify" for email confirmation, "reset" for password recovery. */
    purpose: text("purpose").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("visitor_tokens_hash_unique").on(t.tokenHash)],
);

/* ------------------------------------------------------------- hashtags */

/**
 * Hashtags are separate from editorial `tags`: tags are curated by staff,
 * hashtags are free-form discovery labels. `slug` holds the normalised form
 * (lowercased, punctuation and whitespace stripped) and is unique, so
 * "#Brand Identity", "#brand-identity" and "#BRANDIDENTITY" collapse to one row.
 */
export const hashtags = pgTable(
  "hashtags",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(),
    /** Display form as first typed, e.g. "BrandIdentity". */
    label: text("label").notNull(),
    usageCount: integer("usage_count").notNull().default(0),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("hashtags_slug_unique").on(t.slug),
    index("hashtags_usage_idx").on(t.usageCount),
  ],
);

export const projectHashtags = pgTable(
  "project_hashtags",
  {
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    hashtagId: uuid("hashtag_id")
      .notNull()
      .references(() => hashtags.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.projectId, t.hashtagId] })],
);

export const postHashtags = pgTable(
  "post_hashtags",
  {
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    hashtagId: uuid("hashtag_id")
      .notNull()
      .references(() => hashtags.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.postId, t.hashtagId] })],
);

/* --------------------------------------------------------- social layer */

/** The composite primary key makes a duplicate like impossible in the database. */
export const projectLikes = pgTable(
  "project_likes",
  {
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    visitorId: uuid("visitor_id")
      .notNull()
      .references(() => visitorUsers.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.projectId, t.visitorId] }),
    index("project_likes_visitor_idx").on(t.visitorId),
  ],
);

export const projectBookmarks = pgTable(
  "project_bookmarks",
  {
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    visitorId: uuid("visitor_id")
      .notNull()
      .references(() => visitorUsers.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.projectId, t.visitorId] }),
    index("project_bookmarks_visitor_idx").on(t.visitorId),
  ],
);

/**
 * Privacy-conscious view counting.
 *
 * No IP address, user agent or visitor id is stored. `viewerHash` is
 * HMAC(ip + user-agent, daily rotating salt), truncated: enough to deduplicate
 * one viewer within one day, useless for tracking across days, and not
 * reversible to an address. The primary key is what keeps the count honest.
 */
export const projectViews = pgTable(
  "project_views",
  {
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    /** UTC date of the view, e.g. "2026-09-05". */
    day: text("day").notNull(),
    viewerHash: text("viewer_hash").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.projectId, t.day, t.viewerHash] }),
    index("project_views_day_idx").on(t.day),
  ],
);

/* -------------------------------------------------------------- comments */

/**
 * Comments on a project or a post. Exactly one of `projectId` / `postId` is set.
 *
 * Threading is limited to one level: a reply has `parentId` set, a top-level
 * comment does not. The application refuses to set `parentId` to a comment that
 * already has a parent, which keeps rendering and moderation simple.
 */
export const comments = pgTable(
  "comments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id").references(() => projects.id, { onDelete: "cascade" }),
    postId: uuid("post_id").references(() => posts.id, { onDelete: "cascade" }),
    parentId: uuid("parent_id"),
    visitorId: uuid("visitor_id")
      .notNull()
      .references(() => visitorUsers.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    status: commentStatusEnum("status").notNull().default("pending"),
    editedAt: timestamp("edited_at", { withTimezone: true }),
    /** Set by a staff moderation action; powers the recoverable comment trash. */
    trashedAt: timestamp("trashed_at", { withTimezone: true }),
    moderatedBy: uuid("moderated_by").references(() => users.id, { onDelete: "set null" }),
    moderatedAt: timestamp("moderated_at", { withTimezone: true }),
    reportCount: integer("report_count").notNull().default(0),
    ip: text("ip"),
    ...timestamps,
  },
  (t) => [
    index("comments_project_idx").on(t.projectId, t.status, t.createdAt),
    index("comments_post_idx").on(t.postId, t.status, t.createdAt),
    index("comments_parent_idx").on(t.parentId),
    index("comments_visitor_idx").on(t.visitorId),
    index("comments_status_idx").on(t.status),
  ],
);

export const commentReports = pgTable(
  "comment_reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    commentId: uuid("comment_id")
      .notNull()
      .references(() => comments.id, { onDelete: "cascade" }),
    reporterId: uuid("reporter_id").references(() => visitorUsers.id, { onDelete: "set null" }),
    reason: text("reason").notNull(),
    note: text("note"),
    status: reportStatusEnum("status").notNull().default("open"),
    resolvedBy: uuid("resolved_by").references(() => users.id, { onDelete: "set null" }),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // One report per reporter per comment.
    uniqueIndex("comment_reports_unique").on(t.commentId, t.reporterId),
    index("comment_reports_status_idx").on(t.status),
  ],
);

/* ------------------------------------------------------------ relations */

export const visitorUsersRelations = relations(visitorUsers, ({ many }) => ({
  sessions: many(visitorSessions),
  likes: many(projectLikes),
  bookmarks: many(projectBookmarks),
  comments: many(comments),
}));

export const visitorSessionsRelations = relations(visitorSessions, ({ one }) => ({
  visitor: one(visitorUsers, {
    fields: [visitorSessions.visitorId],
    references: [visitorUsers.id],
  }),
}));

export const hashtagsRelations = relations(hashtags, ({ many }) => ({
  projects: many(projectHashtags),
  posts: many(postHashtags),
}));

export const projectHashtagsRelations = relations(projectHashtags, ({ one }) => ({
  project: one(projects, { fields: [projectHashtags.projectId], references: [projects.id] }),
  hashtag: one(hashtags, { fields: [projectHashtags.hashtagId], references: [hashtags.id] }),
}));

export const postHashtagsRelations = relations(postHashtags, ({ one }) => ({
  post: one(posts, { fields: [postHashtags.postId], references: [posts.id] }),
  hashtag: one(hashtags, { fields: [postHashtags.hashtagId], references: [hashtags.id] }),
}));

export const projectLikesRelations = relations(projectLikes, ({ one }) => ({
  project: one(projects, { fields: [projectLikes.projectId], references: [projects.id] }),
  visitor: one(visitorUsers, { fields: [projectLikes.visitorId], references: [visitorUsers.id] }),
}));

export const projectBookmarksRelations = relations(projectBookmarks, ({ one }) => ({
  project: one(projects, { fields: [projectBookmarks.projectId], references: [projects.id] }),
  visitor: one(visitorUsers, {
    fields: [projectBookmarks.visitorId],
    references: [visitorUsers.id],
  }),
}));

export const commentsRelations = relations(comments, ({ one, many }) => ({
  project: one(projects, { fields: [comments.projectId], references: [projects.id] }),
  post: one(posts, { fields: [comments.postId], references: [posts.id] }),
  visitor: one(visitorUsers, { fields: [comments.visitorId], references: [visitorUsers.id] }),
  reports: many(commentReports),
}));

export const commentReportsRelations = relations(commentReports, ({ one }) => ({
  comment: one(comments, { fields: [commentReports.commentId], references: [comments.id] }),
  reporter: one(visitorUsers, {
    fields: [commentReports.reporterId],
    references: [visitorUsers.id],
  }),
}));

/* ---------------------------------------------------------------- types */

export type CommentStatus = (typeof commentStatusEnum.enumValues)[number];
export type ReportStatus = (typeof reportStatusEnum.enumValues)[number];
export type VisitorStatus = (typeof visitorStatusEnum.enumValues)[number];
export type DbVisitor = typeof visitorUsers.$inferSelect;
export type DbComment = typeof comments.$inferSelect;
export type DbHashtag = typeof hashtags.$inferSelect;
