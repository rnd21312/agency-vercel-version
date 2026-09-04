import NextAuth, { CredentialsSignin, type NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { users } from "@/db/schema";
import { env } from "@/lib/env";
import { verifyPassword } from "@/lib/auth/password";
import { RATE_LIMITS, consumeRateLimit, resetRateLimit } from "@/lib/auth/rate-limit";
import {
  REMEMBER_ME_DAYS,
  SESSION_DAYS,
  createSession,
  resolveSession,
  revokeSession,
} from "@/lib/auth/session";
import { recordAudit } from "@/lib/audit";
import type { Role } from "@/db/schema";

/**
 * Auth.js with database-backed sessions.
 *
 * The Credentials provider forces the JWT session strategy, which on its own
 * would make sessions unrevocable. So the token deliberately carries almost
 * nothing: just the id of a row in `sessions`. Every request re-resolves that
 * row, which means revoking it, suspending the account, or letting it expire
 * all take effect on the very next request rather than whenever the token
 * happens to lapse.
 */

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  remember: z.union([z.string(), z.boolean()]).optional(),
});

/** Generic failure surfaced to the client; never says which half was wrong. */
class InvalidCredentials extends CredentialsSignin {
  code = "credentials";
}
class TooManyAttempts extends CredentialsSignin {
  code = "rate_limited";
}
class AccountUnavailable extends CredentialsSignin {
  code = "account_unavailable";
}

function clientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim();
  return headers.get("x-real-ip") ?? "unknown";
}

export const authConfig: NextAuthConfig = {
  secret: env.AUTH_SECRET,
  trustHost: true,
  session: {
    strategy: "jwt",
    // Upper bound only. The authoritative lifetime is `sessions.expires_at`,
    // which is what `resolveSession` enforces.
    maxAge: REMEMBER_ME_DAYS * 24 * 60 * 60,
  },
  pages: {
    signIn: "/dashboard/login",
    error: "/dashboard/login",
  },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
        remember: { label: "Remember me", type: "checkbox" },
      },
      async authorize(raw, request) {
        const parsed = credentialsSchema.safeParse(raw);
        if (!parsed.success) throw new InvalidCredentials();

        const { email, password } = parsed.data;
        const remember = parsed.data.remember === true || parsed.data.remember === "true";
        const headers = request instanceof Request ? request.headers : new Headers();
        const ip = clientIp(headers);
        const userAgent = headers.get("user-agent");

        // Two limits: one per address (blocks spraying many accounts) and one
        // per account (blocks distributed guessing of a single account).
        const byIp = await consumeRateLimit(`login:ip:${ip}`, RATE_LIMITS.login.limit, RATE_LIMITS.login.windowSeconds);
        const byAccount = await consumeRateLimit(
          `login:email:${email.toLowerCase()}`,
          RATE_LIMITS.login.limit,
          RATE_LIMITS.login.windowSeconds,
        );
        if (!byIp.allowed || !byAccount.allowed) {
          await recordAudit({
            action: "auth.login.rate_limited",
            entityType: "user",
            summary: `Login blocked by rate limit for ${email}`,
            ip,
          });
          throw new TooManyAttempts();
        }

        const [user] = await db
          .select()
          .from(users)
          .where(sql`lower(${users.email}) = ${email.toLowerCase()}`)
          .limit(1);

        // Always run a verification so a missing account and a wrong password
        // cost roughly the same amount of time.
        const ok = await verifyPassword(user?.passwordHash ?? null, password);
        if (!user || !ok) {
          await recordAudit({
            action: "auth.login.failed",
            entityType: "user",
            entityId: user?.id ?? null,
            summary: `Failed sign-in for ${email}`,
            ip,
          });
          throw new InvalidCredentials();
        }

        if (user.status !== "active") {
          await recordAudit({
            actorId: user.id,
            action: "auth.login.blocked",
            entityType: "user",
            entityId: user.id,
            summary: `Sign-in blocked: account is ${user.status}`,
            ip,
          });
          throw new AccountUnavailable();
        }

        const session = await createSession({ userId: user.id, remember, ip, userAgent });
        await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));
        await Promise.all([
          resetRateLimit(`login:ip:${ip}`),
          resetRateLimit(`login:email:${email.toLowerCase()}`),
        ]);
        await recordAudit({
          actorId: user.id,
          action: "auth.login.succeeded",
          entityType: "user",
          entityId: user.id,
          summary: `${user.name} signed in`,
          metadata: { remember, sessionId: session.id },
          ip,
        });

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          sessionId: session.id,
          rememberMe: remember,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger }) {
      if (user) {
        token.sessionId = (user as { sessionId: string }).sessionId;
        token.role = (user as { role: Role }).role;
        token.sub = user.id;
        token.expiresAt =
          Date.now() +
          ((user as { rememberMe?: boolean }).rememberMe ? REMEMBER_ME_DAYS : SESSION_DAYS) *
            86_400_000;
        return token;
      }

      const sessionId = token.sessionId as string | undefined;
      if (!sessionId) return null;

      // Re-check the row on every request. This is what makes revocation,
      // suspension and expiry take effect immediately.
      const resolved = await resolveSession(sessionId);
      if (!resolved) return null;

      // Role changes propagate without forcing a re-login.
      token.role = resolved.role;
      token.name = resolved.name;
      token.email = resolved.email;

      if (trigger === "update") token.updatedAt = Date.now();
      return token;
    },

    async session({ session, token }) {
      session.user = {
        ...session.user,
        id: (token.sub as string) ?? "",
        role: (token.role as Role) ?? "viewer",
        sessionId: (token.sessionId as string) ?? "",
      };
      return session;
    },
  },
  events: {
    async signOut(message) {
      const sessionId =
        "token" in message ? ((message.token?.sessionId as string) ?? null) : null;
      if (sessionId) await revokeSession(sessionId);
    },
  },
};

export const { handlers, auth, signIn, signOut } = NextAuth(authConfig);

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: Role;
      sessionId: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
    };
  }
  interface User {
    role?: Role;
    sessionId?: string;
    rememberMe?: boolean;
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    sessionId?: string;
    role?: Role;
    expiresAt?: number;
    updatedAt?: number;
  }
}
