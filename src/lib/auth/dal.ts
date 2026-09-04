import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import type { Role } from "@/db/schema";
import {
  type Action,
  type Actor,
  type PermissionContext,
  type Resource,
  ForbiddenError,
  assertCan,
  can,
} from "@/lib/auth/permissions";

/** Thrown when there is no valid session at all. Mapped to 401 by callers. */
export class UnauthorizedError extends Error {
  readonly status = 401;
  constructor() {
    super("Authentication required.");
    this.name = "UnauthorizedError";
  }
}

/**
 * The Data Access Layer.
 *
 * Every server component, server action and route handler that touches
 * protected data calls through here. The proxy performs only an optimistic
 * cookie check for redirect ergonomics; this module is the actual boundary.
 *
 * `cache` dedupes the call within a single request, so a layout, a page and
 * three leaf components asking "who is this?" cost one resolution.
 */

export type CurrentUser = Actor & {
  name: string;
  email: string;
  sessionId: string;
};

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  // `auth()` runs the jwt callback, which re-validates the session row against
  // the database on every request. A revoked or expired row yields null here.
  const session = await auth();
  const user = session?.user;
  if (!user?.id || !user.sessionId) return null;

  return {
    id: user.id,
    role: (user.role ?? "viewer") as Role,
    name: user.name ?? "",
    email: user.email ?? "",
    sessionId: user.sessionId,
  };
});

/** For pages: bounces an anonymous visitor to the login screen. */
export async function requireUser(returnTo?: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    const target = returnTo ? `?next=${encodeURIComponent(returnTo)}` : "";
    redirect(`/dashboard/login${target}`);
  }
  return user;
}

/**
 * For server actions and route handlers: throws rather than redirecting.
 *
 * Next's `unauthorized()` / `forbidden()` helpers are still behind the
 * experimental `authInterrupts` flag, and the security boundary should not
 * depend on an experimental flag. These typed errors are caught by the
 * dashboard error boundary and mapped to status codes by route handlers.
 */
export async function requireSession(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new UnauthorizedError();
  return user;
}

/**
 * The one call every mutation must start with. Resolves the caller and asserts
 * the permission in a single step so an action cannot accidentally do the first
 * without the second.
 */
export async function requirePermission(
  action: Action,
  resource: Resource,
  context: PermissionContext = {},
): Promise<CurrentUser> {
  const user = await requireSession();
  assertCan(user, action, resource, context);
  return user;
}

/**
 * Page-level guard: redirects an anonymous visitor to login, and raises a
 * ForbiddenError for a signed-in user who lacks the permission so the
 * dashboard error boundary can render a proper 403 screen.
 */
export async function requirePermissionPage(
  action: Action,
  resource: Resource,
  context: PermissionContext = {},
): Promise<CurrentUser> {
  const user = await requireUser();
  if (!can(user, action, resource, context)) throw new ForbiddenError(action, resource);
  return user;
}

/** Non-throwing check for conditionally rendering UI. */
export async function currentUserCan(
  action: Action,
  resource: Resource,
  context: PermissionContext = {},
): Promise<boolean> {
  return can(await getCurrentUser(), action, resource, context);
}
