import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";

import { db } from "@/db";
import { sessions, users } from "@/db/schema";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import {
  REMEMBER_ME_DAYS,
  SESSION_DAYS,
  createSession,
  listSessions,
  pruneSessions,
  resolveSession,
  revokeAllSessions,
  revokeSession,
} from "@/lib/auth/session";

import { migrateTestDatabase, truncateAll } from "../helpers/db";

beforeAll(migrateTestDatabase);
beforeEach(truncateAll);

async function makeUser(overrides: Partial<typeof users.$inferInsert> = {}) {
  const [user] = await db
    .insert(users)
    .values({
      email: overrides.email ?? `user-${Math.random().toString(36).slice(2)}@nawa.test`,
      name: "Test User",
      role: "editor",
      status: "active",
      passwordHash: await hashPassword("correct-horse-battery"),
      ...overrides,
    })
    .returning();
  return user;
}

describe("password hashing", () => {
  it("produces an argon2id PHC string, not the plaintext", async () => {
    const hash = await hashPassword("correct-horse-battery");
    expect(hash).toMatch(/^\$argon2id\$/);
    expect(hash).not.toContain("correct-horse-battery");
  });

  it("salts: the same password hashes differently every time", async () => {
    const [a, b] = await Promise.all([hashPassword("same-password-x"), hashPassword("same-password-x")]);
    expect(a).not.toEqual(b);
  });

  it("verifies the right password and rejects the wrong one", async () => {
    const hash = await hashPassword("correct-horse-battery");
    expect(await verifyPassword(hash, "correct-horse-battery")).toBe(true);
    expect(await verifyPassword(hash, "Correct-horse-battery")).toBe(false);
    expect(await verifyPassword(hash, "")).toBe(false);
  });

  it("returns false rather than throwing for a null or corrupt hash", async () => {
    expect(await verifyPassword(null, "anything")).toBe(false);
    expect(await verifyPassword("not-a-hash", "anything")).toBe(false);
  });
});

describe("session lifecycle", () => {
  it("resolves a fresh session to its user", async () => {
    const user = await makeUser();
    const session = await createSession({ userId: user.id, ip: "1.2.3.4", userAgent: "vitest" });

    const resolved = await resolveSession(session.id);
    expect(resolved).toMatchObject({ id: user.id, role: "editor", sessionId: session.id });
  });

  it("honours the remember-me duration", async () => {
    const user = await makeUser();
    const short = await createSession({ userId: user.id, remember: false });
    const long = await createSession({ userId: user.id, remember: true });

    const days = (d: Date) => (d.getTime() - Date.now()) / 86_400_000;
    expect(days(short.expiresAt)).toBeGreaterThan(SESSION_DAYS - 0.1);
    expect(days(short.expiresAt)).toBeLessThan(SESSION_DAYS + 0.1);
    expect(days(long.expiresAt)).toBeGreaterThan(REMEMBER_ME_DAYS - 0.1);
  });

  it("stops resolving the moment the session is revoked", async () => {
    const user = await makeUser();
    const session = await createSession({ userId: user.id });
    expect(await resolveSession(session.id)).not.toBeNull();

    await revokeSession(session.id);

    // This is the guarantee that makes the JWT-carries-only-a-session-id design
    // worth the extra query: revocation is effective immediately, not at token expiry.
    expect(await resolveSession(session.id)).toBeNull();
  });

  it("stops resolving once the session has expired", async () => {
    const user = await makeUser();
    const session = await createSession({ userId: user.id });
    await db
      .update(sessions)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(sessions.id, session.id));

    expect(await resolveSession(session.id)).toBeNull();
  });

  it("stops resolving when the account is suspended", async () => {
    const user = await makeUser();
    const session = await createSession({ userId: user.id });
    expect(await resolveSession(session.id)).not.toBeNull();

    await db.update(users).set({ status: "suspended" }).where(eq(users.id, user.id));

    expect(await resolveSession(session.id)).toBeNull();
  });

  it("does not resolve an unknown or empty session id", async () => {
    expect(await resolveSession("")).toBeNull();
    expect(await resolveSession("00000000-0000-4000-8000-000000000000")).toBeNull();
  });

  it("revokeAllSessions clears every session, optionally sparing the current one", async () => {
    const user = await makeUser();
    const a = await createSession({ userId: user.id });
    const b = await createSession({ userId: user.id });
    const c = await createSession({ userId: user.id });

    const revoked = await revokeAllSessions(user.id, c.id);
    expect(revoked).toBe(2);

    expect(await resolveSession(a.id)).toBeNull();
    expect(await resolveSession(b.id)).toBeNull();
    expect(await resolveSession(c.id)).not.toBeNull();
  });

  it("one user's revocation does not affect another user", async () => {
    const alice = await makeUser({ email: "alice@nawa.test" });
    const bob = await makeUser({ email: "bob@nawa.test" });
    const aliceSession = await createSession({ userId: alice.id });
    const bobSession = await createSession({ userId: bob.id });

    await revokeAllSessions(alice.id);

    expect(await resolveSession(aliceSession.id)).toBeNull();
    expect(await resolveSession(bobSession.id)).not.toBeNull();
  });

  it("lists only live sessions", async () => {
    const user = await makeUser();
    const keep = await createSession({ userId: user.id });
    const drop = await createSession({ userId: user.id });
    await revokeSession(drop.id);

    const live = await listSessions(user.id);
    expect(live.map((s) => s.id)).toEqual([keep.id]);
  });

  it("pruneSessions deletes expired rows but keeps live ones", async () => {
    const user = await makeUser();
    const live = await createSession({ userId: user.id });
    const stale = await createSession({ userId: user.id });
    await db
      .update(sessions)
      .set({ expiresAt: new Date(Date.now() - 86_400_000) })
      .where(eq(sessions.id, stale.id));

    await pruneSessions();

    const remaining = await db.select({ id: sessions.id }).from(sessions);
    expect(remaining.map((r) => r.id)).toEqual([live.id]);
  });
});

describe("user email uniqueness", () => {
  it("rejects a duplicate address regardless of case", async () => {
    await makeUser({ email: "dup@nawa.test" });
    await expect(makeUser({ email: "DUP@nawa.test" })).rejects.toThrow();
  });

  it("finds a user case-insensitively, matching the login lookup", async () => {
    const user = await makeUser({ email: "MixedCase@Nawa.test" });
    const [found] = await db
      .select()
      .from(users)
      .where(sql`lower(${users.email}) = ${"mixedcase@nawa.test"}`)
      .limit(1);
    expect(found?.id).toBe(user.id);
  });
});
