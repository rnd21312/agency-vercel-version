import { z } from "zod";

/**
 * Input contracts for the authentication actions.
 *
 * Kept out of the action file so the shape of a request is readable on its own,
 * and so a form component can be checked against the same definition the server
 * enforces. The action still parses with these - a schema that is only imported
 * by the client validates nothing.
 */

export const loginSchema = z.object({
  email: z.string().min(1, "Enter your email address.").email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});

/** Used on its own by the forgot-password flow, which asks for nothing else. */
export const emailSchema = z.string().trim().email();
