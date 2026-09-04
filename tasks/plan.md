# Implementation Plan: Nawa Agency Platform

## Overview

Create a production-oriented, multi-page bilingual agency website and modern CMS dashboard. The first delivery is a polished runnable foundation with typed demo content, dynamic routes, localization, theme switching, GSAP motion, SEO primitives, and a dashboard UI designed for later database/auth integration.

## Architecture Decisions

- Next.js App Router with locale-first public routes and a separate dashboard route group.
- Server-rendered content by default; client components limited to interactions and motion.
- Typed repository layer backed by local demo data today and replaceable by PostgreSQL/Drizzle later.
- `next-intl`-style locale routing is intentionally kept lightweight in v1; dictionaries and locale helpers avoid locking content to one library.
- Tailwind semantic tokens plus shadcn composition patterns for maintainable UI.
- GSAP animations respect reduced-motion and are progressively enhanced.

## Delivery Phases

### Phase 1: Foundation

- Scaffold Next.js, TypeScript, Tailwind, linting, and package scripts.
- Add semantic theme tokens, typography, locale routing, and shared providers.
- Create the typed content model and bilingual demo repository.

### Phase 2: Public Experience

- Build header, footer, transition, hero, service index, project reel, client rail, and CTA components.
- Build home, work, case study, services, service detail, studio, insights, article, and contact pages.
- Add locale-aware metadata, sitemap, robots, and structured data.

### Phase 3: Dashboard Foundation

- Build dashboard navigation, overview analytics, content tables, editor screens, media library, SEO workspace, leads, users, and settings.
- Include realistic statuses, filters, and forms using the same typed entities as the public site.
- Document the production data/auth upgrade path.

### Phase 4: Handoff

- Add Claude Code project instructions and sequenced prompts.
- Verify lint, type checking, and production build.
- Document remaining production integrations and acceptance criteria.

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Motion harms performance | High | Transform-only animation, scoped GSAP, reduced-motion fallback |
| RTL feels mechanically mirrored | High | Logical CSS properties, directional typography, both-direction checks |
| CMS scope expands indefinitely | High | Adapter-based demo CMS now; database/auth workflow documented as a separate phase |
| Reference becomes imitation | Medium | Original brand, content, color system, assets, and layouts; references used only for principles |
| Remote demo imagery changes | Medium | Centralized image URLs ready to replace with owned media library assets |

## Definition of Done for This Foundation

- Multi-page public routes render for English and Arabic.
- Theme and locale controls work and persist through navigation.
- Work, services, and insights have dynamic detail routes.
- Dashboard has complete navigation and representative management screens.
- Reduced-motion users receive a usable non-animated experience.
- Lint, typecheck, and production build pass.

## Production Follow-up

- Connect PostgreSQL + Drizzle migrations.
- Add Auth.js roles, sessions, audit logs, and protected mutations.
- Replace demo repository with database repositories and object storage.
- Add rich-text editor, revisions, scheduled publishing, form delivery, analytics provider, and image pipeline.
- Add Playwright, axe, unit, and integration suites in CI.

