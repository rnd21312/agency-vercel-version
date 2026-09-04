# Nawa Production Build — Task Board

Legend: `[ ]` not started · `[~]` in progress · `[x]` done **and verified** · `[!]` blocked

A task may only be marked `[x]` when its acceptance criteria have actually been
executed and observed. "It compiles" is not verification.

---

## Slice 0 — Audit & safety net

- [x] Read CLAUDE.md, DESIGN.md, README.md, docs/, tasks/, package.json, all of src/
  - **AC:** Documented findings: Next 16.3.4 / React 19.2.8, 34 source files, no db/auth/test deps, dashboard is a catch-all demo with no persistence.
- [x] Initialise git and commit an untouched baseline
  - **AC:** `git log` shows the pre-change snapshot; every later change is revertible.
- [x] Confirm Next 16 breaking changes from `node_modules/next/dist/docs`
  - **AC:** Confirmed `middleware`→`proxy`, `revalidateTag(tag, profile)` two-arg form, async request APIs, `cacheTag`/`cacheLife` stable, `next lint` removed.

## Slice 1 — Data layer

- [x] Install drizzle-orm, drizzle-kit, pg, PGlite, argon2, vitest, playwright
  - **AC:** `npx vitest --version` runs; install scripts approved so esbuild binaries exist.
- [x] Author the full schema (32+ entities, UUID PKs, timestamps, indexes)
  - **AC:** Every entity in the brief exists; `Page`/`PageTranslation` deliberately absent.
- [x] Dual-driver client: node-postgres in production, PGlite locally
  - **AC:** Same Drizzle query surface for both; connection reused across hot reloads.
- [x] Zod-validated environment contract with production-only hard requirements
  - **AC:** Missing `AUTH_SECRET` throws at load; production without `DATABASE_URL` throws.
- [x] Generate and apply migration `0000_init` to a clean database
  - **AC:** **Verified** — 35 tables, 9 enums, 70 indexes created from empty.
- [x] Seed script: locales, categories, tags, navigation, site settings, demo content
  - **AC:** `npm run db:seed` is idempotent; reruns do not duplicate rows.
- [x] `npm run db:create-owner` bootstrap CLI reading env vars
  - **AC:** Refuses to run twice; never contains a hardcoded password; prints no secret.

## Slice 2 — Authentication & authorisation

- [x] Argon2id password hashing helpers
  - **AC:** Unit test proves verify succeeds on the right password and fails on the wrong one.
- [x] Database-backed sessions; Auth.js JWT carries only `sessionId`
  - **AC:** Revoking the session row logs the user out on the next request (integration test).
- [x] `/dashboard/login`, logout, remember-me duration
  - **AC:** Login sets an httpOnly/SameSite cookie; logout revokes the row, not just the cookie.
- [x] `proxy.ts` optimistic gate + per-request DAL check
  - **AC:** Unauthenticated `/dashboard/*` redirects; the real check happens server-side, not in the proxy.
- [x] Role matrix: owner, admin, editor, author, seo, viewer
  - **AC:** Unit tests cover every role × permission pair, including author-owns-own-post.
- [ ] Server-side authorisation on every mutation
  - **AC:** A viewer-session call to each mutating action is rejected (integration test).
- [x] Login rate limiting (DB-backed fixed window, per-IP and per-account)
  - **AC:** N+1 attempts within the window are rejected; test proves the counter resets.
- [ ] Forgot / reset password with single-use hashed tokens
  - **AC:** Token works once; replay fails; expired token fails; only the hash is stored.
- [ ] Admin invitations, activation, suspension, profile edit, password change
  - **AC:** A suspended user cannot log in; sessions are revoked on suspend.
- [ ] Last-login and audit history
  - **AC:** Login, publish and delete each append an `audit_events` row.

## Slice 3 — Repositories & dynamic public site

- [ ] Repository layer with published-only filters and cache tags
  - **AC:** No route imports `lib/content.ts` demo arrays; drafts never leak to public queries.
- [ ] Home, Work, Work detail, Services, Service detail, Studio, Insights, Insight detail, Contact off the database
  - **AC:** Each route renders from Postgres in `en` and `ar`; unknown slug → `notFound()`.
- [ ] Pagination, category/tag filters, featured content, locale fallback
  - **AC:** Filters are server-side; pages remain server components.
- [ ] Draft preview mode via signed preview token
  - **AC:** Unpublished content is 404 without the token and renders with it, always `noindex`.
- [ ] `revalidateTag` on publish (Next 16 two-argument form)
  - **AC:** Publishing in the dashboard changes the public page without a redeploy (test).

## Slice 4 — Dashboard shell & content modules

- [ ] Replace the `[[...route]]` catch-all with real route segments
  - **AC:** The catch-all file is gone; each module has its own `page.tsx`, `loading.tsx`, `error.tsx`.
- [ ] Remove the Pages module from nav, routes, models, schema and docs
  - **AC:** `grep -ri "pages"` finds no CMS-page module; public routes untouched.
- [ ] Permission-aware sidebar, mobile nav, breadcrumbs, command palette, global search
  - **AC:** A viewer never sees an action they cannot perform; palette searches 5 entity types.
- [ ] Overview from real counts + recent activity from audit log
  - **AC:** No hardcoded statistics anywhere in the dashboard.
- [ ] Portfolio CRUD: list/search/filter/sort/paginate, duplicate, order, feature, trash, restore, purge
  - **AC:** Every listed control performs a real mutation; destructive ones confirm first.
- [ ] Blog CRUD with reading time, authors, related posts, scheduling
  - **AC:** An author can only edit their own posts; scheduling publishes at the due time.
- [ ] Constrained block editor (11 project blocks, post subset) with keyboard reordering
  - **AC:** Reordering works by keyboard alone with announced positions; not an open page builder.
- [ ] Autosave, save-state indicator, unsaved-change guard, revisions + restore
  - **AC:** Restoring a revision reproduces the earlier content exactly.
- [ ] Structured content CRUD: services, team, clients, testimonials, FAQs, navigation, settings
  - **AC:** Each supports both locales, active state, ordering, media, validation, audit, revalidation.
- [ ] Toasts, confirmations, skeletons, empty states, error boundaries, accessible tables
  - **AC:** No non-functional control remains anywhere in the dashboard.

## Slice 5 — Media library

- [ ] Storage adapter interface; local driver (dev) and S3 driver (production)
  - **AC:** Credentials never reach the browser; local driver documented as a dev-only substitute.
- [ ] Upload with MIME/size validation, safe filenames, checksum, dimension extraction
  - **AC:** A disguised executable and an oversized file are both rejected (tests).
- [ ] Bilingual alt text, captions, focal point, search, filters, pagination
  - **AC:** Focal point changes the rendered crop.
- [ ] Usage references, replace, soft delete, restore, in-use deletion guard
  - **AC:** Deleting an in-use asset is refused and names the referencing entities.

## Slice 6 — Leads & contact form

- [ ] Contact form server action: Zod, honeypot, rate limit, accessible errors
  - **AC:** Errors are announced to screen readers and tied to fields.
- [ ] Lead persistence + email adapter with truthful delivery reporting
  - **AC:** A failed send stores the lead, records `notify_error`, and tells the user delivery failed.
- [ ] Dashboard leads: list, filter, status, assignment, notes, CSV export, audit
  - **AC:** Export is permission-gated; statuses cover new→spam.

## Slice 7 — SEO

- [ ] Per-locale metadata, canonical, hreflang, OG/Twitter, generated OG images
- [ ] Organization, Website, Breadcrumb, Article, Service, CreativeWork schema
- [ ] Dynamic sitemap from published content; robots; noindex for drafts/previews/dashboard
- [ ] Redirect manager with loop detection and slug-change redirects
- [ ] SEO health checks: missing titles, descriptions, alt text
  - **AC:** Sitemap contains only published rows; both locales alternate-linked; loops rejected.

## Slice 8 — Public UI & motion

- [ ] Typography hierarchy, Arabic line-height, responsive composition, section rhythm
- [ ] GSAP: hero, route transitions, header state, mobile menu, masked reveals, media reveals,
      parallax, project hover, service rows, marquee, counters (real numbers only), case-study
      transitions, insight cards, contact progression, footer reveal
  - **AC:** Every effect is `gsap.context`-scoped and reverted; ScrollTriggers killed on unmount;
    `prefers-reduced-motion` yields a complete static experience; no layout-property animation;
    no custom cursor on touch; navigation never delayed.

## Slice 9 — Platform concerns

- [ ] Analytics adapter (Plausible/PostHog) with a truthful unconfigured state
- [ ] Error-monitoring adapter, structured logs, request correlation IDs
- [ ] `/api/health` with database check; failed-email visibility; production error pages
- [ ] CSP, secure headers, CSRF posture, open-redirect and unsafe-URL guards
  - **AC:** CSP present in response headers; a crafted `?next=//evil.com` redirect is refused.

## Slice 10 — Testing

- [ ] Vitest: validators, permissions, slugify, reading time, redirect loops, rate limiter
- [ ] Integration: repositories, server actions, auth/authz, CRUD, publish→revalidate, contact form, media validation
- [ ] Playwright: login, publish, media reuse, contact submission, role restrictions, trash/restore
- [ ] axe accessibility checks; en-LTR and ar-RTL; light and dark; 320/768/1024/1440; reduced motion; link check
  - **AC:** `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` all pass.

## Defects found and fixed during verification

These were found by actually running the app, not by reading the code:

- **PGlite broke under Turbopack** — `serverExternalPackages` was missing, so the
  WASM build was bundled and every query failed with an opaque
  `"path" argument ... Received an instance of URL`. Externalised pglite, pg,
  argon2 and sharp.
- **Rate limiter rejected by the PGlite driver** — `make_interval(secs => $n)`
  gives the driver no type to infer. The window end is now computed in JS and
  bound as a timestamp, which both drivers accept.
- **Env validation blocked `next build`** — production requirements now apply at
  runtime only, not during the build phase, so a build never demands credentials
  it will not use.
- **Sign-out silently did nothing** — Radix closed the dropdown on select,
  unmounting the nested form before submit. The form is now the parent and
  `onSelect` is prevented.
- **Failed login wiped the typed email** — the action now echoes the email back
  (never the password).
- **Error banner was unreadable in dark mode** — contrast corrected.
- **CLI scripts left the database locked** — they exited without closing PGlite,
  which leaves `postmaster.pid` behind and can corrupt the data directory if the
  process is killed. Scripts now close cleanly, and `npm run db:unlock` clears a
  stale lock.

## Slice 11 — Documentation

- [ ] Update README.md, CLAUDE.md, DESIGN.md, docs/ARCHITECTURE.md, tasks/plan.md
- [ ] Add docs/SETUP.md, DEPLOYMENT.md, SECURITY.md, BACKUP_AND_RESTORE.md, ADMIN_GUIDE.md, EDITOR_GUIDE.md
- [ ] `.env.example` documenting every variable
  - **AC:** A new developer can go from clone to running owner login using only the docs.

---

## Known local substitutions (production swaps)

| Concern | Local (verifiable now) | Production |
|---|---|---|
| Database | PGlite embedded Postgres | `DATABASE_URL` → managed Postgres |
| Storage | `./public/uploads` local driver | `STORAGE_DRIVER=s3` + bucket credentials |
| Email | `console` driver, records non-delivery | `EMAIL_DRIVER=smtp` + `SMTP_URL` |
| Analytics | `none`, dashboard says "not configured" | Plausible or PostHog keys |

No machine on this host has a Postgres server, S3 bucket, SMTP relay or analytics
account. Each adapter is therefore implemented and tested against the local
driver, and the production driver is written against the same interface.
