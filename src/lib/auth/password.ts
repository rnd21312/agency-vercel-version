import "server-only";

import { hash, verify } from "@node-rs/argon2";
import { z } from "zod";

/**
 * Argon2id password hashing.
 *
 * Parameters follow the OWASP Password Storage Cheat Sheet baseline for
 * Argon2id (19 MiB memory, 2 iterations, 1 degree of parallelism). The
 * algorithm, salt and parameters are all encoded inside the returned PHC
 * string, so raising these costs later stays backward compatible with
 * already-stored hashes.
 */
/**
 * `Algorithm.Argon2id` is declared as an ambient `const enum`, which cannot be
 * referenced under `isolatedModules`. Its value is 2 (Argon2d=0, Argon2i=1).
 */
const ARGON2ID = 2;

const OPTIONS = {
  algorithm: ARGON2ID,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
  outputLen: 32,
} as const;

export function hashPassword(plain: string): Promise<string> {
  return hash(plain, OPTIONS);
}

/**
 * Constant-time-ish comparison delegated to argon2. Returns `false` rather than
 * throwing on a malformed stored hash, so a corrupted row cannot be
 * distinguished from a wrong password by an attacker watching for errors.
 */
export async function verifyPassword(storedHash: string | null, plain: string): Promise<boolean> {
  if (!storedHash) return false;
  try {
    return await verify(storedHash, plain);
  } catch {
    return false;
  }
}

/**
 * Password policy. Deliberately length-first: a long passphrase beats a short
 * string with a symbol quota, and composition rules push people toward
 * predictable substitutions.
 */
export const passwordSchema = z
  .string()
  .min(12, "Use at least 12 characters.")
  .max(200, "Use at most 200 characters.")
  .refine((value) => value.trim().length === value.length || value.trim().length >= 12, {
    message: "Password cannot be mostly whitespace.",
  });

/** Rough guidance shown next to the field; never gates submission on its own. */
export function passwordStrength(value: string): { score: 0 | 1 | 2 | 3; label: string } {
  let score = 0;
  if (value.length >= 12) score++;
  if (value.length >= 16) score++;
  if (/[^A-Za-z0-9]/.test(value) && /\d/.test(value)) score++;
  const label = ["Too short", "Weak", "Good", "Strong"][score] ?? "Weak";
  return { score: Math.min(score, 3) as 0 | 1 | 2 | 3, label };
}
