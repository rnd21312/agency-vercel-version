import { z } from "zod";

/**
 * The public contact form's input contract.
 *
 * `website` is a honeypot, not a field anyone should fill: it is rendered
 * hidden, so a submission that carries a value came from a bot. Rejecting it
 * with `max(0)` keeps that decision in the schema rather than in a branch
 * halfway down the action.
 */
export const contactSchema = z.object({
  name: z.string().trim().min(2, "Please enter your name.").max(120),
  email: z.string().trim().email("Enter a valid email address.").max(200),
  company: z.string().trim().max(160).optional(),
  budget: z.string().trim().max(60).optional(),
  message: z.string().trim().min(20, "Tell us a little more (at least 20 characters).").max(5000),
  locale: z.string().optional(),
  website: z.string().max(0, "Rejected.").optional(),
});
