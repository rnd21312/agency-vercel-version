# Implementation Plan: Nawa Agency Platform

## Overview

A bilingual (English / Arabic) agency website and content management system in
one Next.js App Router application. Server Components render, Server Actions
mutate, PostgreSQL with Drizzle stores. There is no separate backend service.

The original brief described a demo foundation. That foundation has been
replaced: the dashboard persists real data, the public site reads from the
database, and every adapter reports what it is actually doing.

## Architecture decisions

- **App Router, no separate API.** Route Handlers exist only where a non-HTML
  response is genuinely required: auth callbacks, health, the scheduled-publish
  trigger, RSS, and Explore pagination.
- **The DAL is the authorization boundary.** `proxy.ts` performs an optimistic
  cookie check for a clean redirect and nothing more. Proxy code does not run for
  Server Actions invoked from a loaded page, so treating it as authorization
  would be a hole.
- **Sessions are database-backed.** The JWT carries only a session id, re-resolved
  every request, so revocation and suspension take effect immediately.
- **Permissions are pure.** No database, no request — exhaustively testable, and
  the UI and the server read the same table.
- **Translations are split rows; blocks hold both locales.** Ordering is shared
  and a block cannot exist in one language only.
- **No generic Pages module.** Public routes are first-class application routes
  with structured content, not rows in a page table.
- **Adapters tell the truth.** Storage, email and analytics each report what is
  configured. Nothing fakes success.

## Delivered

### Data and auth
Drizzle schema with versioned migrations; PGlite locally and PostgreSQL in
production behind the same migrations; Auth.js v5 with argon2id, database-backed
sessions, per-IP and per-account rate limiting, audit logging, and a password
reset flow with hash-only single-use tokens.

### Public experience
Home, Explore (keyset pagination, search, tags, hashtags, sorting), project
viewer with media carousel and case-study blocks, blog archive with category /
tag / author views and RSS, article pages with a server-generated table of
contents, services, studio, contact. Mobile-first with a fixed bottom navigation,
light and dark themes, and RTL applied on `<html>` so portalled UI mirrors
correctly.

### Dashboard
Overview with live counts and honest adapter status; portfolio editor with block
composition, autosave, revisions, scheduling and per-locale SEO; TipTap article
editor; media library with sniffed uploads, replace-in-place and a usage guard;
registry-driven structured content for services, team, clients, testimonials and
FAQs; leads inbox with export; redirects; SEO health; analytics; user management;
settings.

### Operations
Health endpoint, authenticated scheduled-publish endpoint, database-driven
sitemap and robots, stored redirects applied at the 404 boundary, CSP and the
rest of the security headers, structured logging and a client error reporter.

### Documentation
`docs/SETUP.md`, `DEPLOYMENT.md`, `SECURITY.md`, `BACKUP_AND_RESTORE.md`,
`ADMIN_GUIDE.md`, `EDITOR_GUIDE.md`, with `README.md` and `docs/ARCHITECTURE.md`
rewritten to describe what actually shipped.

## Risks and mitigations

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Proxy mistaken for authorization | Critical | Every page and action calls the DAL; the proxy comment says so explicitly |
| Stored XSS from a compromised editor session | Critical | Allowlist sanitisation on write *and* read; protocol-checked links |
| Malicious upload | High | Size → declared MIME → sniffed MIME → SVG strip → `sharp` re-encode, all before storage |
| A mail outage losing an enquiry | High | Lead is stored first; delivery failure is recorded and shown, never hidden |
| Motion harming performance | Medium | Transform and opacity only, scoped `gsap.context()`, reduced-motion respected |
| RTL mirrored mechanically | High | Logical properties throughout; `dir` on `<html>` with a Radix `DirectionProvider` |
| Fabricated numbers in the dashboard | High | Unconfigured providers report their state instead of showing zeroes |
| Reference becoming imitation | Medium | Original tokens, layout, copy and assets; seed media is openly licensed with recorded attribution |

## Outstanding

Tracked with `[!]` in `tasks/todo.md`:

1. **Playwright + axe** — the suite is written but the browser download fails in
   this environment, so it has never run. Install Chromium and execute it before
   trusting it. The behaviours it covers were verified by hand in a real browser.
2. **S3, SMTP, Plausible, PostHog** — implemented against the same interfaces as
   the local drivers, but no bucket, relay or analytics account exists here, so
   none has been exercised against a live service. PostHog reporting is
   deliberately unimplemented and says so.
3. **Seed content is fictional.** Replace it with real work before launch.
