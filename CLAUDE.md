# CLAUDE.md — Nawa Agency Platform

## Product

Nawa is a bilingual (English/Arabic) brand and digital agency platform. It has two surfaces:

1. An editorial, motion-led public site at `/en/*` and `/ar/*`.
2. A modern WordPress-like content dashboard at `/dashboard/*`.

`DESIGN.md` is the visual source of truth. `docs/ARCHITECTURE.md` describes how
the application is put together and why. `tasks/todo.md` is the status board.
Demo organizations, people, testimonials, metrics, and projects must never be
presented as real claims.

## Required Stack

- Next.js App Router + React + strict TypeScript
- PostgreSQL + Drizzle with versioned migrations (PGlite is the local fallback)
- Auth.js v5, argon2id, database-backed sessions
- Zod for every server-side input
- TipTap for rich text; `sanitize-html` on the way in and out
- Tailwind CSS with semantic tokens
- shadcn/ui composition conventions and Radix primitives
- GSAP + ScrollTrigger for purposeful motion
- `next-themes` for light/dark mode
- Lucide icons

## Architecture Rules

- Public pages are server components by default.
- Add `"use client"` only at the smallest interactive boundary.
- Reads go through `src/services/*.service.ts`; dashboard reads through
  `src/services/admin/*.service.ts`.
- Writes are Server Actions in `src/actions/*.action.ts`: parse with a schema
  from `src/schemas/*.schema.ts`, then `requirePermission`, then the service,
  then audit, then revalidate.
- Input contracts live in `src/schemas`, never inline in an action. A shape
  written twice in two actions drifts; `content.schema.ts` exists because it
  already had.
- **The DAL is the authorization boundary, never `proxy.ts`.** Proxy code does
  not run for Server Actions invoked from a loaded page. Every page and every
  mutation must call `requirePermission` / `requirePermissionPage` itself.
- Hiding a control is a courtesy. The server must refuse regardless.
- Locale is always the first public path segment and must be validated with `isLocale`.
- Use logical CSS (`ms`, `me`, `ps`, `pe`, `border-s`) so RTL works without duplicate components.
- Every new user-facing string must ship in both English and Arabic.
- Dashboard routes must remain disallowed in `robots.ts` and protected by the DAL.
- Never widen the `sanitize-html` allowlist without a test covering the new tag.
- Secrets belong in environment variables, never in the settings table.
- No fabricated numbers. An unconfigured integration reports that it is
  unconfigured; it never renders zeroes or invented figures.

## Design Rules

- Use the semantic tokens in `src/styles/01-tokens.css`; never a raw hex value in
  a component. The stylesheet is split by concern under `src/styles/`, and the
  numeric prefixes are the load order - `src/styles/globals.css` explains why
  reordering them is not safe.
- Filled brand or accent surfaces pair with `--on-brand` / `--on-accent`. `--ink`
  inverts between themes and will disappear on them.
- Purple is an accent for actions and active states, not a page colour.
- Keep the editorial rhythm: large narrative typography, hairline dividers, asymmetric media, few rounded controls.
- Avoid generic gradient heroes, shadow-heavy cards, invented statistics, and excessive pills.
- Motion must communicate hierarchy and use transform/opacity/clip-path where possible.
- Every GSAP effect must be scoped with `gsap.context()` and reverted on unmount.
- Respect `prefers-reduced-motion`.

## Accessibility and SEO

- Maintain one H1 per page and sequential heading order.
- All controls require accessible names and keyboard behavior.
- Decorative imagery uses empty alt text; meaningful work/team imagery gets descriptive alt text.
- Keep sitemap/robots current when adding routes.
- Add localized metadata and alternate-language URLs to every production content type.
- Public forms need server validation, spam protection, explicit consent, and a real delivery adapter before launch.

## Data Model

Defined in `src/db/schema.ts` and `src/db/schema-discovery.ts`.

- `User`, `Session`, `AuthToken`, `AuditEvent`, `RateLimit`
- `Project`, `ProjectTranslation`, `ProjectSection`, `ProjectMedia`, `ProjectService`
- `Service`, `ServiceTranslation`
- `Post`, `PostTranslation`, `PostSection`, `Category`, `Tag`, `Revision`
- `TeamMember`, `Client`, `Testimonial`, `Faq` (+ translations)
- `MediaAsset`, `SeoRecord`, `Redirect`
- `Lead`, `LeadNote`, `SiteSetting`, `NavigationItem`
- `Hashtag`, `ProjectView`, `PostView`

**There is no `Page` entity, and this is deliberate.** Public routes are
first-class application routes with structured content, not rows in a generic
page table. Do not reintroduce a Pages module.

Roles: `owner`, `admin`, `editor`, `author`, `seo`, `viewer`. Media belongs in
S3-compatible object storage in production, never in the database.

## Commands

```bash
npm run dev
npm run lint
npm run typecheck
npm test
npm run build
```

Run lint, typecheck and tests after focused changes. Run the production build
before handoff.

The local PGlite database allows **one process at a time**: stop the dev server
before any `db:*` script, and run `npm run db:unlock` if a process was killed.

## Definition of Done

- Works at 320, 768, 1024, and 1440px.
- Checked in English LTR and Arabic RTL.
- Checked in light and dark mode.
- Keyboard navigation and focus states work.
- Reduced-motion experience remains clear.
- No console errors, TypeScript errors, lint errors, or broken links.
- No copied reference assets or copy.
- Tests cover the change, and they were actually run.
- No control that does nothing, and no success message for something that failed.


<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
