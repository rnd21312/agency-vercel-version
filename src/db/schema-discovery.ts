/**
 * Discovery tables: hashtags and privacy-conscious view counting.
 *
 * Visitor accounts, likes, bookmarks, comments and comment reports were
 * deliberately removed: the public site has no user accounts, so there is no
 * self-service identity system to secure, no moderation queue to staff, and no
 * personal data collected from readers at all. Sharing works without an
 * account, and the only number the site reports is a deduplicated view count
 * that stores nothing identifying.
 */
import { relations } from "drizzle-orm";
import {
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { posts, projects } from "./schema";

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
};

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

/**
 * Privacy-conscious view counting.
 *
 * No IP address, user agent or reader identity is stored. `viewerHash` is
 * HMAC(ip + user-agent, daily rotating salt), truncated: enough to deduplicate
 * one reader within one day, useless for tracking across days, and not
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

export const postViews = pgTable(
  "post_views",
  {
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    day: text("day").notNull(),
    viewerHash: text("viewer_hash").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.postId, t.day, t.viewerHash] }),
    index("post_views_day_idx").on(t.day),
  ],
);

/* ------------------------------------------------------------ relations */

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

export type DbHashtag = typeof hashtags.$inferSelect;
