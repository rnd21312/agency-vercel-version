# CLAUDE.md — Nawa Agency Platform

## Product

Nawa is a bilingual (English/Arabic) brand and digital agency platform. It has two surfaces:

1. An editorial, motion-led public site at `/en/*` and `/ar/*`.
2. A modern WordPress-like content dashboard at `/dashboard/*`.

`DESIGN.md` is the visual source of truth. `tasks/plan.md` is the implementation roadmap. Demo organizations, people, testimonials, metrics, and projects must never be presented as real claims.

## Required Stack

- Next.js App Router + React + strict TypeScript
- Tailwind CSS with semantic tokens
- shadcn/ui composition conventions and Radix primitives
- GSAP + ScrollTrigger for purposeful motion
- `next-themes` for light/dark mode
- Lucide icons

## Architecture Rules

- Public pages are server components by default.
- Add `"use client"` only at the smallest interactive boundary.
- Keep domain entities in `src/lib/content.ts` until the repository adapter is introduced.
- Do not import demo data directly into future mutations. Add a repository interface first.
- Locale is always the first public path segment and must be validated with `isLocale`.
- Use logical CSS (`ms`, `me`, `ps`, `pe`, `border-s`) so RTL works without duplicate components.
- Every new user-facing string must ship in both English and Arabic.
- Dashboard routes must remain disallowed in `robots.ts` and must be protected when auth is added.

## Design Rules

- Preserve the mineral/coral/periwinkle/ink token system in `globals.css`.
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

## Target Production Data Model

- `User`, `Role`, `Session`, `AuditEvent`
- `Project`, `ProjectTranslation`, `ProjectMedia`, `ProjectService`
- `Service`, `ServiceTranslation`
- `Post`, `PostTranslation`, `Category`, `Tag`
- `Page`, `PageTranslation`, `Revision`
- `TeamMember`, `Client`, `Testimonial`
- `MediaAsset`, `SeoRecord`, `Redirect`
- `Lead`, `FormSubmission`, `SiteSetting`, `NavigationItem`

Use PostgreSQL and Drizzle for the production repository. Use Auth.js with role-based access (`owner`, `admin`, `editor`, `author`, `seo`, `viewer`). Media belongs in S3-compatible object storage, never in the database.

## Commands

```bash
npm run dev
npm run lint
npm run typecheck
npm run build
```

Run lint and typecheck after focused changes. Run the production build before handoff.

## Definition of Done

- Works at 320, 768, 1024, and 1440px.
- Checked in English LTR and Arabic RTL.
- Checked in light and dark mode.
- Keyboard navigation and focus states work.
- Reduced-motion experience remains clear.
- No console errors, TypeScript errors, lint errors, or broken links.
- No copied reference assets or copy.


<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
