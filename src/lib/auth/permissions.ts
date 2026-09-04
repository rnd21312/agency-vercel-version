import type { Role } from "@/db/schema";

/**
 * Role-based access control.
 *
 * This module is pure: no database, no request, no side effects. That keeps the
 * matrix exhaustively unit-testable and lets both the UI (to hide controls) and
 * every server action (to actually enforce) consult the same source of truth.
 *
 * Hiding a control is a courtesy. `assertCan` in the mutation is the security
 * boundary — never rely on navigation being filtered.
 */

export const RESOURCES = [
  "project",
  "post",
  "service",
  "team",
  "client",
  "testimonial",
  "faq",
  "navigation",
  "media",
  "lead",
  "seo",
  "redirect",
  "settings",
  "user",
  "audit",
  "analytics",
] as const;

export type Resource = (typeof RESOURCES)[number];

export const ACTIONS = ["read", "create", "update", "delete", "publish", "assign", "export"] as const;
export type Action = (typeof ACTIONS)[number];

export type Actor = {
  id: string;
  role: Role;
};

/** Extra facts a decision may depend on, e.g. "is this the actor's own post?". */
export type PermissionContext = {
  /** Owner of the record being acted on, when the record has one. */
  ownerId?: string | null;
  /** Role of the user being acted on, for user-management checks. */
  targetRole?: Role | null;
};

const EDITORIAL: readonly Resource[] = [
  "project",
  "post",
  "service",
  "team",
  "client",
  "testimonial",
  "faq",
  "navigation",
] as const;

const ALL_ACTIONS: readonly Action[] = ACTIONS;

/**
 * Per-role capability table. A role grants an action on a resource when the
 * resource appears in its map and the action is listed for it.
 *
 * `owner` is handled separately: it is unrestricted by definition.
 */
const GRANTS: Record<Exclude<Role, "owner">, Partial<Record<Resource, readonly Action[]>>> = {
  /** Administrator: everything except acting on owners and owner-only settings. */
  admin: {
    ...fill(EDITORIAL, ALL_ACTIONS),
    media: ALL_ACTIONS,
    lead: ALL_ACTIONS,
    seo: ALL_ACTIONS,
    redirect: ALL_ACTIONS,
    settings: ["read", "update"],
    user: ["read", "create", "update", "delete"],
    audit: ["read"],
    analytics: ["read"],
  },

  /** Editor: full control of editorial content, including publishing. */
  editor: {
    ...fill(EDITORIAL, ALL_ACTIONS),
    media: ["read", "create", "update", "delete"],
    lead: ["read", "update", "assign"],
    seo: ["read", "update"],
    redirect: ["read"],
    settings: ["read"],
    audit: ["read"],
    analytics: ["read"],
  },

  /**
   * Author: writes their own posts and submits them for review. Never
   * publishes, and never touches another author's work — enforced by the
   * ownership check in `can`, not by this table alone.
   */
  author: {
    post: ["read", "create", "update", "delete"],
    project: ["read"],
    service: ["read"],
    team: ["read"],
    client: ["read"],
    testimonial: ["read"],
    faq: ["read"],
    navigation: ["read"],
    media: ["read", "create"],
    seo: ["read"],
    settings: ["read"],
    analytics: ["read"],
  },

  /** SEO manager: metadata and redirects, but not the content itself. */
  seo: {
    ...fill(EDITORIAL, ["read"]),
    media: ["read", "update"],
    seo: ["read", "create", "update", "delete"],
    redirect: ["read", "create", "update", "delete"],
    settings: ["read"],
    analytics: ["read"],
    audit: ["read"],
  },

  /** Viewer: read-only across the dashboard. */
  viewer: {
    ...fill(EDITORIAL, ["read"]),
    media: ["read"],
    lead: ["read"],
    seo: ["read"],
    redirect: ["read"],
    settings: ["read"],
    analytics: ["read"],
  },
};

function fill(resources: readonly Resource[], actions: readonly Action[]) {
  return Object.fromEntries(resources.map((r) => [r, actions])) as Partial<
    Record<Resource, readonly Action[]>
  >;
}

/**
 * The single authorisation decision point.
 *
 * Returns `true` only when the role's table grants the action *and* every
 * contextual rule passes.
 */
export function can(
  actor: Actor | null | undefined,
  action: Action,
  resource: Resource,
  context: PermissionContext = {},
): boolean {
  if (!actor) return false;

  // Only an owner may act on another owner. This is checked before the grant
  // table so an administrator cannot delete or demote the owner account.
  if (resource === "user" && context.targetRole === "owner" && actor.role !== "owner") {
    return false;
  }

  if (actor.role === "owner") return true;

  const granted = GRANTS[actor.role]?.[resource];
  if (!granted?.includes(action)) return false;

  // Authors are confined to their own records for anything that mutates.
  if (actor.role === "author" && action !== "read" && action !== "create") {
    if (context.ownerId === undefined) {
      // Caller forgot to pass ownership for an ownership-sensitive role.
      // Fail closed rather than guessing.
      return false;
    }
    if (context.ownerId !== actor.id) return false;
  }

  return true;
}

export class ForbiddenError extends Error {
  readonly status = 403;
  constructor(action: Action, resource: Resource) {
    super(`Not permitted to ${action} ${resource}.`);
    this.name = "ForbiddenError";
  }
}

/** Throwing form for use at the top of every server action. */
export function assertCan(
  actor: Actor | null | undefined,
  action: Action,
  resource: Resource,
  context: PermissionContext = {},
): asserts actor is Actor {
  if (!can(actor, action, resource, context)) {
    throw new ForbiddenError(action, resource);
  }
}

/** Resources the actor may see at all — used to filter dashboard navigation. */
export function visibleResources(actor: Actor | null | undefined): Resource[] {
  return RESOURCES.filter((resource) => can(actor, "read", resource));
}

export const ROLE_LABELS: Record<Role, { en: string; ar: string }> = {
  owner: { en: "Owner", ar: "المالك" },
  admin: { en: "Administrator", ar: "مدير" },
  editor: { en: "Editor", ar: "محرر" },
  author: { en: "Author", ar: "كاتب" },
  seo: { en: "SEO manager", ar: "مسؤول تحسين الظهور" },
  viewer: { en: "Viewer", ar: "مشاهد" },
};
