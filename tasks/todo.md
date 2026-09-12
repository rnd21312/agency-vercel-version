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

---

# Brief 2 — Explore, blog publishing, navigation, theme

## B2.1 Visual theme — DONE

- [x] Semantic token system: dark blue / pastel gray / restrained purple
  - **AC:** Components reference `--canvas/--surface/--brand/--accent/...`, never raw hex.
    Purple is confined to primary actions and active states.
- [x] Light, dark and system options, persisted
  - **AC:** Three-state selector; `next-themes` persists and applies before paint (no flash).
- [x] One consistent focus ring; borders/spacing over shadows; restrained radii
  - **AC:** Single `:focus-visible` rule; `--radius-media` reduced to 0.5rem.

## B2.2 Mobile-first responsiveness — PARTIAL

- [x] Safe-area utilities, 44px touch targets, no horizontal overflow
  - **AC:** Verified at 375px: 3-column grid, scrollable chip rows, nothing clipped.
- [x] Arabic typography: increased leading, no negative tracking in RTL
- [x] Stable media aspect ratios and responsive `sizes`
- [ ] Sweep every screen at 320 / 360 / 390 / 430 / 768 / 1024 / 1440
- [ ] Landscape orientation pass; software-keyboard behaviour

## B2.3 Public navigation — DONE

- [x] Desktop header: logo, Explore, Services, Studio, Blog, search, locale, theme, CTA
- [x] Mobile fixed bottom nav (Home / Explore / Search / Blog / Account) with safe areas,
      active state, accessible labels, filter preservation, hidden in the immersive viewer
- [x] Bottom-sheet secondary menu with locale and theme
  - **AC:** Verified in browser, en-LTR and ar-RTL, light and dark.

## B2.4 Explore — DONE (discovery), PARTIAL (recommendations)

- [x] `/[locale]/explore` with 3-column mobile grid and 2x2 editorial feature tiles from md
- [x] Skeletons, stable ratios, video / multi-media / featured indicators, hover preview
- [x] Cursor-paginated load-more via `/api/explore`; never loads the whole catalogue
  - **AC:** 25 projects walked in pages of 7 with no duplicates or gaps (test).
- [x] URL-driven search, debounce, recent searches, clear control, shareable URLs
- [x] Filter chips, four sorts, trending tags and hashtags from real usage
- [x] `/[locale]/tags/[slug]` and `/[locale]/hashtags/[slug]`
- [x] Hashtag normalisation prevents case/spacing/punctuation duplicates
- [x] `/work` archive 308s to `/explore`
- [ ] Search suggestions dropdown wired to `searchSuggestions` (repo done, UI pending)

## B2.5 Portfolio viewer — DONE (viewer), PENDING (social UI)

- [x] Route-backed `/[locale]/work/[slug]`, direct URLs, refresh-safe
- [x] Scroll-snap carousel: swipe, drag, prev/next, counter, dots, keyboard, fullscreen
- [x] RTL-correct arrow semantics; video with poster, no autoplay, no unexpected audio
- [x] Deep link to a media item (`?m=N`), reflected with replaceState
- [x] Project content: client, year, services, tags, hashtags, credits, external link, related
- [x] Privacy-conscious view count (daily-rotating HMAC, deduplicated, transactional)
  - **AC:** Verified — first load 1, refresh stays 1.
- [x] Share + copy link without an account, with honest failure reporting
- [ ] Like / save / comment UI with optimistic updates and auth-preserving sign-in dialog
- [ ] Desktop modal presentation with Explore scroll restoration

## B2.6 Visitor accounts — REMOVED BY REQUEST

The public site has no reader accounts and no comments. `visitor_users`,
`visitor_sessions`, `visitor_tokens`, `project_likes`, `project_bookmarks`,
`comments` and `comment_reports` were dropped from the schema, and the
`0001` migration was regenerated (it had never been deployed) so those tables
never ship. Sharing still works without an account; the only public metric is a
deduplicated view count that stores nothing identifying.

## B2.6b Superseded — original visitor plan

- [x] Separate `visitor_users` table and separate signed-cookie session
  - **AC:** No shared field between staff and visitor identity; suspension is immediate.
- [x] Session revocation and "sign out everywhere"
- [ ] Register / login / logout / verify / reset UI
- [ ] Profile, saved projects, comment history, delete account, privacy controls

## B2.7 Social layer — REMOVED BY REQUEST

- [x] Likes and bookmarks: transactional, duplicate-proof, counters accurate
  - **AC:** 8 concurrent likes = 8; replayed insert changes nothing; never negative.
- [ ] Comments, replies (one level), edit window, report, moderation queue
- [ ] Rate limiting on reactions and comments

## B2.8 Blog — DONE

- [x] `/blog`, `/blog/[slug]`, `/blog/category/[slug]`, `/blog/tag/[slug]`, `/blog/author/[slug]`
  - **AC:** All five render from the database in both locales.
- [x] `/blog` is canonical; `/insights` and `/insights/[slug]` 308 to it
- [x] Archive: featured hero, search, category/tag chips, sort, pagination, RSS
  - **AC:** Filters live in the URL; featured hero is suppressed on filtered pages
    so it cannot duplicate a result.
- [x] Article: server-generated table of contents with reading progress, share,
      related, previous/next, Article structured data, sanitised rich content
  - **AC:** Heading ids and the contents list are produced in one server pass,
    so they cannot disagree.

## B2.11 Theme, RTL, fonts and media fixes — DONE

- [x] Dark-mode contrast: replaced `bg-ink + text-white` inverted bands with
      `bg-brand + text-on-brand`, and the accent button with `text-on-accent`
  - **AC:** `--ink` inverts between themes, so white text on it disappeared in
    dark mode; brand bands now stay dark in both themes with a fixed text token.
- [x] RTL: `lang`/`dir` moved from a wrapper `<div>` onto `<html>` (published by
      `proxy.ts`), plus a Radix `DirectionProvider`
  - **AC:** Verified — portalled menus were rendering `ltr` and anchoring to the
    wrong edge on Arabic pages; they now render `rtl` beside their trigger.
- [x] Typefaces: Inter + IBM Plex Sans Arabic via `next/font`, self-hosted
  - **AC:** Arabic pages lead with the Arabic face; no third-party font request.
- [x] Arabic plural agreement for counts (one / two / few / many)
  - **AC:** "1 دقائق" no longer appears; singular, dual and paucity forms differ.
- [x] Real photography and video replacing placeholder SVGs
  - **AC:** 15 images + 1 video, all freely licensed, downloaded and committed
    with per-asset attribution in `manifest.json` and rendered as captions.
- [x] Lazy database client
  - **AC:** `next build` no longer opens PGlite while collecting page data
    (was 12 "PGlite failed to initialize" errors, now 0).

## B2.9 Dashboard editors — DONE

- [x] Portfolio editor with every listed field and action
  - **AC:** Titles, summaries, slug, client, year, cover, gallery order, services,
    tags, categories, hashtags, credits, external URL, featured, Explore priority
    and per-locale SEO all save through one transaction. Verified by opening a
    seeded project, editing, and observing the autosave confirm.
- [x] Block editor with keyboard reordering
  - **AC:** Up/down buttons are real buttons in the tab order and announce the new
    position via `aria-live`; drag is the enhancement, not the only route.
- [x] Rich blog editor (TipTap 3), bilingual, autosave, revisions
  - **AC:** Verified in the browser — headings H2–H4, bold, italic, underline,
    strike, inline code, bulleted/numbered/task lists, quote, code block, divider,
    table, link (protocol-checked), library images, undo/redo, word and character
    count. Switching to العربية remounts the editor `dir="rtl"`; an edit showed
    "Unsaved changes" then "Saved" after the server confirmed.
- [x] Per-locale SEO editor affecting real rendered metadata
  - **AC:** The search preview renders the same strings `generateMetadata` uses;
    values are read back by the public route, not only by the preview.
- [x] Media library: upload, replace, metadata, focal point, usage guard
  - **AC:** 16 seeded assets render in the grid; deletion is refused while an
    asset is referenced and the message names the referencing items.
- [x] Structured content: services, team, clients, testimonials, FAQs
  - **AC:** One registry-driven module serves all five. Verified in the browser on
    `/dashboard/services` (4 items, reorder, edit, delete) and by integration
    tests covering create, update-in-place, reorder, delete and column allowlist.
- [x] Leads inbox with status, assignment, notes, CSV export
  - **AC:** End-to-end: a submission through `/en/contact` appeared in Leads with
    a "Not emailed" badge and the real delivery reason, because the console email
    driver does not deliver.
- [x] Redirects, SEO health, analytics, users, settings
  - **AC:** All five routes load signed in and 307 to login signed out. Users
    enforces "not your own role/status" and "not the last owner" server-side.

## B2.10 Motion, performance, testing, docs — DONE

- [x] Password reset flow, replacing the previously dead "Forgot password?" link
  - **AC:** 11 integration tests: hash-only storage, no account enumeration,
    single use, one-hour expiry, re-issue invalidates the old link, and a
    completed reset revokes every session.
- [x] Scheduled publishing trigger — `POST /api/cron/publish`
  - **AC:** Verified live: no secret → 503; wrong secret → 401; correct secret →
    200 with the number published. Constant-time comparison.
- [x] Health endpoint — `GET /api/health`
  - **AC:** Verified live: 200 with `"database":"ok"`, and it reports which
    adapters are configured without leaking versions or hostnames.
- [x] Security headers and CSP
  - **AC:** Verified on a live response: CSP with `frame-ancestors 'none'`,
    `object-src 'none'`, `base-uri`/`form-action 'self'`; nosniff; DENY;
    Referrer-Policy; Permissions-Policy; `X-Powered-By` absent.
- [x] Sitemap and robots from the database
  - **AC:** 54 URLs from live content, excluding no-indexed items; robots
    disallows `/dashboard`, `/api/` and preview URLs.
- [x] Stored redirects applied at request time
  - **AC:** Resolved in the 404 boundary rather than the proxy, so only a request
    that would 404 pays for the lookup.
- [x] Contact form wired to the real Server Action
  - **AC:** The previous version faked success on submit. It now stores the lead,
    attempts delivery, and tells the visitor plainly when nobody was emailed.
- [x] Test suites
  - **AC:** 125 Vitest tests pass (unit + integration against in-memory PGlite),
    including new suites for sanitisation, structured content, SEO health, view
    counts, staff guards and password reset.
- [x] Documentation set
  - **AC:** SETUP, DEPLOYMENT, SECURITY, BACKUP_AND_RESTORE, ADMIN_GUIDE,
    EDITOR_GUIDE written; README and ARCHITECTURE rewritten to match what shipped.

## B2.12 Database-driven marketing pages and discovery theme — DONE

- [x] Home, Services, Service detail, Studio and the footer read the database
  - **AC:** Root cause of "pages are not showing the newest content": all five
    imported a hard-coded array from `src/lib/content.ts`. They now query
    `lib/repos/site.ts`. Verified live — the home page links `work/salam`, a
    project that exists only in the database, and no longer links the removed
    demo entry. `src/lib/content.ts` and its placeholder SVGs are deleted.
- [x] Interface strings separated from content
  - **AC:** Section headings and labels live in `lib/dictionary.ts` (both
    locales, missing Arabic is a compile error); site name, tagline, contact
    details and social links come from settings.
- [x] Empty states instead of invented content
  - **AC:** No clients means no marquee, rather than a rail of made-up names.
- [x] DESIGN.md system applied to Explore, the project viewer, the blog archive
      and the article page
  - **AC:** Scoped to a `.discovery` class so the marketing pages keep the
    studio palette. Verified live in both themes and both directions: column
    masonry at 2/3/4/5 columns, 16px card radius, 8px gutters, pill chips with
    the inverted active state, overlay metadata pill, and no horizontal overflow
    at 320px in Arabic RTL.
- [x] Tests for the new repository
  - **AC:** 6 integration tests covering published-only visibility, featured
    then newest ordering, the limit, inactive filtering and locale fallback.

## B2.13 DESIGN.md across the whole public site — DONE

- [x] Promote the theme from four surfaces to the whole public site
  - **AC:** `.pin-theme` moved onto the public layout; the four per-page
    wrappers were removed. The dashboard sits outside that subtree and is
    untouched, verified by loading it after the change.
- [x] Primary navigation rebuilt to the system
  - **AC:** 64px bar, wordmark, section links as pills, centred 48px pill search
    that submits to Explore with the query in the URL, and exactly one accent
    action. Hairline rule on inner pages, none on the home hero.
- [x] Home page rebuilt to the two-mode structure
  - **AC:** Display hero, service category tiles, alternating feature rows,
    the masonry, real-clients rail, testimonials, latest articles, one dark
    closing strip. Feature imagery capped at 4:5 / 20rem after it measured
    740px tall on a 1440px viewport.
- [x] Services, service detail, studio, contact, page hero, footer and bottom
      navigation moved to the same vocabulary
  - **AC:** 16px radii, pill chips, cream surfaces, 64px section rhythm,
    four-column footer on a hairline rule.
- [x] Form fields boxed per the system without touching the dashboard
  - **AC:** Scoped to `.pin-theme`, so the CMS keeps its editorial underline
    fields. Verified: public fields 16px radius / 44px min height, header
    search stays a pill.
- [x] Contrast defect found and fixed during verification
  - **AC:** The active nav item rendered black on black because the generated
    `text-canvas` utility does not pick up the scoped token. Replaced with a
    plain-CSS `.pin-nav-link` rule; measured white on black afterwards.

## B2.14 Component pass, motion and interaction — DONE

- [x] Every public component moved onto the system vocabulary
  - **AC:** Buttons squared to 16px (pill kept only for chips, search, avatars
    and circular controls), one focus treatment site-wide, contact form and
    carousel controls rebuilt on the tokens. Shared `Button`, `Input` and
    `Textarea` are overridden inside `.pin-theme` rather than edited, so the
    dashboard is untouched.
- [x] Premium motion layer
  - **AC:** Staggered grid entrance, card lift, media zoom inside a fixed frame
    (so a hovered tile cannot push the masonry), button press, direction-aware
    underline. Transform and opacity only; the whole layer is disabled under
    `prefers-reduced-motion`.
- [x] Pointer ring and back-to-top
  - **AC:** Ring mounts only on a fine pointer with motion allowed, is
    `pointer-events: none`, and leaves the native cursor visible. Back-to-top
    leaves the tab order while hidden and respects the motion preference.
    Verified absent on a 390px touch viewport.
- [x] Colour audit
  - **AC:** No raw hex, no Tailwind palette colour and no hardcoded
    black/white left on the public site; every surface reads a token.

### Defects found by measuring during this pass

- [x] Carousel controls were `--brand` with white text. `--brand` inverts
      between themes, so the icons disappeared in dark mode. Now canvas/ink.
- [x] `.pin-button` set `display` outside a cascade layer, which beat Tailwind's
      `hidden` utility and put the desktop-only header action on mobile. The
      display-setting classes now sit in `@layer components`.
- [x] The grid stagger first wrapped the list in a `display: contents` element,
      putting a `div` between `ul` and `li` and breaking list semantics. It is
      now a sibling that animates the previous element's children.

## B2.15 End-to-end suite running — DONE

- [x] Playwright + axe now execute: **62 tests pass** across desktop and mobile
  - **AC:** `npm run test:e2e` with a seeded `./.pglite-e2e` database. Covers
    routing, RTL on `<html>`, responsive overflow at seven widths, the article
    editor, autosave, sign-out, the 404 boundary, robots, and health.
  - The browser download was not a transient failure: Playwright's CDN returns
    `403 — not available in your location` here. The config now drives a locally
    installed Chrome via `channel`, with `PLAYWRIGHT_CHANNEL=` to opt back into
    the bundled build where the download works.

### Defects the suite found on its first real run

- [x] axe: the accent red measured **4.41:1** on the cream card surface, under
      the 4.5:1 needed for text. Added `--accent-text`, a notch darker, used for
      accent text only; fills keep the exact brand red.
- [x] The config used `127.0.0.1` while the dev server binds `localhost`.
      Next 16 blocks cross-origin dev resources, so client chunks never loaded
      and **no interactive component hydrated** — four dashboard tests failed
      against pages that had rendered correctly on the server.
- [x] `ShareActions` read `navigator.share` during render, which does not exist
      on the server, causing a hydration mismatch on every project page. Now
      `useSyncExternalStore` with a `false` server snapshot. A test asserts it.

## B2.16 Background, motion components and floating navigation — DONE

The Framer marketplace modules named in the brief could not be used. Three
independent reasons, in order of decisiveness:

1. `framer.com/m/*.js` returns **403** from this location - the same geo-block
   that stops the Playwright CDN and the Figma MCP.
2. Loading them needs `script-src` widened to a third-party host on every page.
   That is a real security downgrade for a site with a CMS behind it.
3. They are licensed for use inside Framer and import the Framer runtime
   (`framer`, property controls, `RenderTarget`), which does not exist here.

Each was rebuilt as an original on the project's own tokens, with no CSP change.

- [x] Interactive mist backdrop on the hero
  - **AC:** Radial fields painted to a 240px canvas and upscaled, leaning toward
    the pointer. Chosen over blurred DOM layers, which force a full-screen
    re-rasterise every frame. Decorative, `aria-hidden`, no pointer capture,
    reads theme tokens so it cannot introduce an off-system colour, paints one
    static frame under reduced motion, and stops when the tab is hidden.
- [x] Floating pill bottom navigation: wordmark plus Home, Explore, Blog
  - **AC:** Detached rounded bar clear of the safe-area inset. Search was left
    out because the header field is the site's search and a duplicate would cost
    a fifth of a 320px bar.
- [x] Glass button, compact navbar, scroll cue, pill carousel, kinetic headings
  - **AC:** Glass surface keeps enough background opacity to stay readable
    where `backdrop-filter` is unsupported. Header condenses past 24px of
    scroll. Scroll cue is a real button that scrolls to the next section.
    Team carousel is scroll-snap, so touch and trackpad behave natively and it
    works before hydration; arrows swap for RTL.

### Defect found and fixed during verification

- [x] **The hero headline disappeared.** A GSAP `from`/`fromTo` word animation
      left inline transforms behind when its context was reverted or its trigger
      never fired, so the first words sat outside their clip box. Three JS
      attempts still failed intermittently. Rewritten as a CSS keyframe with
      `both` fill: an animation cannot strand inline styles, and if the class is
      never applied the text simply renders. `MotionReveal` and `StaggerReveal`
      were switched to `from` + `immediateRender: false` for the same reason.
      A word-spacing bug surfaced next - trailing whitespace inside an
      `inline-block` is trimmed, running every word together - fixed by moving
      the separator outside the clip box. An e2e test now asserts the end state.

## Slice — Hero: the black hole sequence

- [x] Scroll-reversible hero: CSS `position: sticky` stage, one scrubbed number
  - **AC:** **Verified** — scrolled to 3 200px and back to 0 in Chrome; the
    opening frame (range, headline, description) is restored exactly. The old
    hero could not recover, because `SceneExit`'s entry tween and its scrubbed
    exit wrote the same transforms on the same nodes from opposite directions.
    The stage now has exactly one scroll consumer, writing two elements that
    nothing else touches, and the pin is native sticky rather than
    `ScrollTrigger.pin`.
- [x] The four-phase score in `src/components/three/hero-phases.ts`
  - **AC:** **Verified** by screenshot at each beat — the disc rises from behind
    the summit while the copy fades; a held beat; the range sinks and the sky
    drains to black; the camera falls into the core and the frame goes black.
- [x] Black hole model, tinted to the site palette
  - **AC:** `public/models/blackhole/scene.gltf` (CC BY 4.0, credited in
    `MODEL_CREDITS` and rendered in the footer). Its emissive maps and base
    colours are tinted toward `--accent`, read from the stylesheet at runtime -
    no hex literal in a component.
- [x] Models lit from the site tokens rather than a neutral rig
  - **AC:** Hemisphere, key and a low accent lamp all take their colours from
    `--accent` / `--accent-hover` / `--canvas` / `--ink` via `theme-colors.ts`.
- [x] Frame-relative sizing measured from the *opening* camera
  - **AC:** Fixed a real bug found in the browser: both models sized themselves
    against `camera.position.z`, which the dive mutates. A re-measure taken
    mid-dive produced a negative frame height, a negative scale and an inverted
    range. `frameHeightAt()` uses the constant opening camera.
- [x] Loading state ahead of the heavy 3D models
  - **AC:** **Verified** — `.hero-loader` covers the stage on load and is
    removed from the DOM once both models resolve *or fail*, with a 10s safety
    reveal so a failed chunk can never leave the headline hidden. An e2e test
    asserts both the visible state and the removal.
- [x] Scrollbars hidden site-wide without disabling scrolling
  - **AC:** `scrollbar-width: none` plus the WebKit pseudo-element in
    `02-base.css`; `overflow` untouched, so wheel, touch, keyboard and skip
    links all still scroll.
- [x] Hero stripped back to headline and description
  - **AC:** Eyebrow, both buttons, the scroll cue and the line field are gone
    from the opening scene; the contact and work links still live in the header
    and in the sections below, so nothing became unreachable.

## Not verified on this machine
- [!] S3 storage, SMTP delivery, Plausible and PostHog
  - No bucket, relay or analytics account exists on this host. Each adapter is
    implemented against the same interface as the local driver and reports its
    real state; none of them has been exercised against a live service.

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
