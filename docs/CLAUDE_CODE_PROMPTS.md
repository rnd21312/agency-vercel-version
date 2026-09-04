# Claude Code Starter Prompts

Run these prompts in order. Each prompt assumes Claude has read `CLAUDE.md`, `DESIGN.md`, `tasks/plan.md`, and `docs/ARCHITECTURE.md`.

## Prompt 1 — Audit the Foundation

```text
Read CLAUDE.md, DESIGN.md, tasks/plan.md, docs/ARCHITECTURE.md, and the current source tree completely. Do not edit yet. Audit the implementation against the stated design, bilingual, accessibility, motion, SEO, and dashboard requirements. Run lint, typecheck, and build. Produce a prioritized gap report with exact files and propose the smallest safe implementation sequence. Do not suggest copying assets or code from the reference websites.
```

## Prompt 2 — Add the Production Data Layer

```text
Implement the production repository layer described in docs/ARCHITECTURE.md using PostgreSQL and Drizzle. First write a short migration plan. Add schemas for users/roles, projects, services, posts, pages, translations, media, clients, team, testimonials, SEO, redirects, leads, settings, revisions, and audit events. Preserve the current public component APIs by introducing repository contracts and a demo adapter before switching reads to Drizzle. Add seed data based on the existing fictional content. Add focused tests, migration/seed scripts, and environment documentation. Stop after lint, typecheck, tests, and build pass.
```

## Prompt 3 — Protect and Activate the CMS

```text
Add Auth.js authentication and role-based authorization to /dashboard. Roles: owner, admin, editor, author, seo, viewer. Protect every server action independently; route protection alone is insufficient. Convert portfolio management into a complete vertical slice: list, filter, create, validate, save draft, edit translations, publish, unpublish, order, and delete with a recoverable trash state. Record audit events and revalidate affected public paths. Match the existing dashboard visual language. Add tests for permission boundaries and mutations.
```

## Prompt 4 — Build the Editorial Page Builder

```text
Implement a constrained section-based editor for project case studies and pages. Supported sections: text, full-bleed media, split media/text, quote, metrics, gallery, video, related work, and CTA. Use typed schemas, drag reordering with keyboard alternatives, English/Arabic fields, preview, revisions, and autosave. Do not build an unbounded WYSIWYG. Render the same section schema on public server components. Preserve accessibility and reduced-motion behavior.
```

## Prompt 5 — Complete Media and SEO Workflows

```text
Connect an S3-compatible media adapter with signed uploads, MIME/size validation, image dimensions, focal point, bilingual alt text, usage references, and soft deletion. Then activate the SEO workspace: per-locale metadata, canonical and hreflang tags, Open Graph previews, structured data, sitemap freshness, redirect management, and content checks. Never expose storage credentials to the client. Add integration tests and update the runbook.
```

## Prompt 6 — Motion and Browser QA

```text
Review DESIGN.md and refine the public experience with GSAP. Add a restrained route transition, hero entrance, project-media reveals, service-row interaction, and optional desktop pointer treatment. Scope and clean up every GSAP effect. No animation may block navigation or content. Use transform/opacity/clip-path and provide reduced-motion equivalents. Test with a real browser at 320, 768, 1024, and 1440px in EN/LTR and AR/RTL, light and dark. Fix overflow, focus, contrast, CLS, and console issues found. Capture before/after evidence and report measured performance impact.
```

## Prompt 7 — Launch Readiness

```text
Perform a launch-readiness review. Verify authentication, authorization, validation, rate limits, spam controls, upload safety, audit logs, backups, environment validation, robots/sitemap, analytics consent, form delivery, error monitoring, accessibility, performance budgets, and SEO. Run the complete test/build suite. Fix only release-blocking issues; log non-blockers in tasks/todo.md with acceptance criteria. Produce a concise deployment and rollback runbook.
```

