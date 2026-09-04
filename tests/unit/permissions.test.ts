import { describe, expect, it } from "vitest";

import {
  ACTIONS,
  RESOURCES,
  type Action,
  type Actor,
  type Resource,
  assertCan,
  can,
  visibleResources,
} from "@/lib/auth/permissions";
import type { Role } from "@/db/schema";

const ROLES: Role[] = ["owner", "admin", "editor", "author", "seo", "viewer"];
const actor = (role: Role, id = "actor-1"): Actor => ({ id, role });

describe("role matrix", () => {
  it("covers every role x action x resource pair without throwing", () => {
    for (const role of ROLES) {
      for (const resource of RESOURCES) {
        for (const action of ACTIONS) {
          expect(typeof can(actor(role), action, resource, { ownerId: "actor-1" })).toBe("boolean");
        }
      }
    }
  });

  it("grants an owner everything", () => {
    for (const resource of RESOURCES) {
      for (const action of ACTIONS) {
        expect(can(actor("owner"), action, resource)).toBe(true);
      }
    }
  });

  it("denies an anonymous caller everything", () => {
    for (const resource of RESOURCES) {
      for (const action of ACTIONS) {
        expect(can(null, action, resource)).toBe(false);
        expect(can(undefined, action, resource)).toBe(false);
      }
    }
  });

  it("makes a viewer strictly read-only", () => {
    const viewer = actor("viewer");
    const mutating = ACTIONS.filter((a): a is Action => a !== "read");
    for (const resource of RESOURCES) {
      for (const action of mutating) {
        expect(can(viewer, action, resource)).toBe(false);
      }
    }
    expect(can(viewer, "read", "project")).toBe(true);
  });
});

describe("editor", () => {
  it("publishes editorial content", () => {
    expect(can(actor("editor"), "publish", "project")).toBe(true);
    expect(can(actor("editor"), "publish", "post")).toBe(true);
  });

  it("cannot manage users or change settings", () => {
    expect(can(actor("editor"), "create", "user")).toBe(false);
    expect(can(actor("editor"), "update", "settings")).toBe(false);
  });
});

describe("author ownership", () => {
  const author = actor("author", "author-1");

  it("edits and deletes their own post", () => {
    expect(can(author, "update", "post", { ownerId: "author-1" })).toBe(true);
    expect(can(author, "delete", "post", { ownerId: "author-1" })).toBe(true);
  });

  it("cannot touch another author's post", () => {
    expect(can(author, "update", "post", { ownerId: "author-2" })).toBe(false);
    expect(can(author, "delete", "post", { ownerId: "author-2" })).toBe(false);
  });

  it("fails closed when ownership was not supplied", () => {
    expect(can(author, "update", "post")).toBe(false);
  });

  it("never publishes, even their own post", () => {
    expect(can(author, "publish", "post", { ownerId: "author-1" })).toBe(false);
  });

  it("cannot edit projects at all", () => {
    expect(can(author, "update", "project", { ownerId: "author-1" })).toBe(false);
    expect(can(author, "read", "project")).toBe(true);
  });
});

describe("seo manager", () => {
  const seo = actor("seo");

  it("edits metadata and redirects", () => {
    expect(can(seo, "update", "seo")).toBe(true);
    expect(can(seo, "create", "redirect")).toBe(true);
    expect(can(seo, "delete", "redirect")).toBe(true);
  });

  it("reads but never edits protected content", () => {
    expect(can(seo, "read", "project")).toBe(true);
    expect(can(seo, "update", "project")).toBe(false);
    expect(can(seo, "publish", "post")).toBe(false);
  });
});

describe("owner protection", () => {
  it("stops an administrator acting on an owner account", () => {
    const admin = actor("admin");
    expect(can(admin, "update", "user", { targetRole: "owner" })).toBe(false);
    expect(can(admin, "delete", "user", { targetRole: "owner" })).toBe(false);
  });

  it("still lets an administrator manage lesser roles", () => {
    const admin = actor("admin");
    expect(can(admin, "update", "user", { targetRole: "editor" })).toBe(true);
  });

  it("lets an owner act on another owner", () => {
    expect(can(actor("owner"), "delete", "user", { targetRole: "owner" })).toBe(true);
  });
});

describe("assertCan", () => {
  it("throws a 403-shaped error when denied", () => {
    expect(() => assertCan(actor("viewer"), "delete", "project")).toThrowError(
      /Not permitted to delete project/,
    );
    try {
      assertCan(null, "read", "project");
    } catch (error) {
      expect((error as { status: number }).status).toBe(403);
    }
  });

  it("passes silently when allowed", () => {
    expect(() => assertCan(actor("owner"), "delete", "project")).not.toThrow();
  });
});

describe("visibleResources", () => {
  it("hides user management from an editor and shows it to an admin", () => {
    const editorSees: Resource[] = visibleResources(actor("editor"));
    expect(editorSees).not.toContain("user");
    expect(visibleResources(actor("admin"))).toContain("user");
  });

  it("returns nothing for an anonymous caller", () => {
    expect(visibleResources(null)).toEqual([]);
  });
});
