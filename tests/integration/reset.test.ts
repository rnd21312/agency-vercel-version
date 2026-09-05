import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

import { db } from "@/db";
import { authTokens, sessions, users } from "@/db/schema";
import { consumeResetToken, issueResetToken, pruneResetTokens } from "@/lib/auth/reset";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { createSession, resolveSession } from "@/lib/auth/session";

import { migrateTestDatabase, truncateAll } from "../helpers/db";

beforeAll(migrateTestDatabase);
beforeEach(truncateAll);

async function makeAccount(status: "active" | "suspended" = "active") {
  const [row] = await db
    .insert(users)
    .values({
      email: `person-${crypto.randomUUID().slice(0, 8)}@nawa.test`,
      name: "Person",
      role: "editor",
      status,
      passwordHash: await hashPassword("the-original-passphrase"),
    })
    .returning();
  return row;
}

describe("password reset tokens", () => {
  it("stores only a hash of the token", async () => {
    const account = await makeAccount();
    const issued = await issueResetToken(account.email);
    expect(issued).not.toBeNull();

    const [row] = await db.select().from(authTokens);
    expect(row.tokenHash).not.toBe(issued!.token);
    expect(row.tokenHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("returns null for an unknown address so the form cannot enumerate accounts", async () => {
    expect(await issueResetToken("nobody@nawa.test")).toBeNull();
  });

  it("refuses a suspended account", async () => {
    const account = await makeAccount("suspended");
    expect(await issueResetToken(account.email)).toBeNull();
  });

  it("matches the address case-insensitively", async () => {
    const account = await makeAccount();
    expect(await issueResetToken(account.email.toUpperCase())).not.toBeNull();
  });

  it("invalidates a previous link when a new one is requested", async () => {
    const account = await makeAccount();
    const first = await issueResetToken(account.email);
    await issueResetToken(account.email);

    const outcome = await consumeResetToken(first!.token, "a-brand-new-passphrase");
    expect(outcome).toEqual({ ok: false, reason: "invalid" });
  });

  it("sets the new password and marks the token used", async () => {
    const account = await makeAccount();
    const issued = await issueResetToken(account.email);

    const outcome = await consumeResetToken(issued!.token, "a-brand-new-passphrase");
    expect(outcome.ok).toBe(true);

    const [row] = await db.select().from(users).where(eq(users.id, account.id));
    expect(await verifyPassword(row.passwordHash, "a-brand-new-passphrase")).toBe(true);
    expect(await verifyPassword(row.passwordHash, "the-original-passphrase")).toBe(false);

    const [token] = await db.select().from(authTokens);
    expect(token.usedAt).not.toBeNull();
  });

  it("cannot be replayed", async () => {
    const account = await makeAccount();
    const issued = await issueResetToken(account.email);
    await consumeResetToken(issued!.token, "a-brand-new-passphrase");
    expect(await consumeResetToken(issued!.token, "another-passphrase-x")).toEqual({
      ok: false,
      reason: "used",
    });
  });

  it("rejects an expired token", async () => {
    const account = await makeAccount();
    const issued = await issueResetToken(account.email);
    await db
      .update(authTokens)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(authTokens.userId, account.id));

    expect(await consumeResetToken(issued!.token, "a-brand-new-passphrase")).toEqual({
      ok: false,
      reason: "expired",
    });
  });

  it("rejects a fabricated token", async () => {
    const account = await makeAccount();
    await issueResetToken(account.email);
    expect(await consumeResetToken("not-a-real-token", "a-brand-new-passphrase")).toEqual({
      ok: false,
      reason: "invalid",
    });
  });

  it("revokes every existing session, so a stolen session does not survive a reset", async () => {
    const account = await makeAccount();
    const session = await createSession({ userId: account.id, remember: false });
    expect(await resolveSession(session.id)).not.toBeNull();

    const issued = await issueResetToken(account.email);
    await consumeResetToken(issued!.token, "a-brand-new-passphrase");

    expect(await resolveSession(session.id)).toBeNull();
    const [row] = await db.select().from(sessions).where(eq(sessions.id, session.id));
    expect(row.revokedAt).not.toBeNull();
  });

  it("prunes used and expired tokens", async () => {
    const account = await makeAccount();
    const issued = await issueResetToken(account.email);
    await consumeResetToken(issued!.token, "a-brand-new-passphrase");
    await pruneResetTokens();
    expect(await db.select().from(authTokens)).toHaveLength(0);
  });
});
