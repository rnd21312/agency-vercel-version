# Architecture

## Shape

One Next.js App Router application. No separate API service: Server Components
read, Server Actions write, and Route Handlers exist only where a non-HTML
response is genuinely needed (auth callbacks, health, cron, RSS, the Explore
pagination endpoint).

The two surfaces are separated by route group, so the URLs stay exactly what
they were - `(frontend)` and `(dashboard)` are organisational and never appear
in a path.

```text
src/
├── app/
│   ├── (frontend)/[locale]/      public site (server components)
│   │   ├── explore/              portfolio grid, search, filters
│   │   ├── work/[slug]/          project viewer
│   │   ├── blog/                 archive, category, tag, author, rss.xml
│   │   ├── services/, studio/, contact/
│   │   ├── tags/[slug]/, hashtags/[slug]/
│   │   ├── work/, insights/      308 redirects to the canonical names
│   ├── (dashboard)/dashboard/
│   │   ├── (auth)/               login, forgot-password, reset-password
│   │   └── (app)/                signed-in CMS
│   ├── api/{auth,health,cron/publish,explore,client-error}/
│   ├── not-found.tsx             404 boundary + stored-redirect lookup
│   ├── robots.ts, sitemap.ts     generated from the database
│   └── layout.tsx, page.tsx      root shell and the / → /en redirect
├── components/
│   ├── ui/                       primitives: button, input, textarea, pagination
│   ├── cards/, buttons/, text/   the recurring surfaces, controls and type
│   ├── forms/                    contact, login, password reset
│   ├── layout/                   header, footer, nav/, providers, locale switch
│   ├── motion/, three/           GSAP scroll scenes and WebGL
│   └── blog/, explore/, project/, dashboard/    feature compositions
├── services/                     reads; services/admin/ for dashboard queries
├── actions/                      Server Actions, one module per domain
├── schemas/                      Zod input contracts, one per domain
├── styles/                       the token system, split by concern
├── db/{index.ts,schema.ts,schema-discovery.ts}
├── lib/
│   ├── auth/                     permissions, sessions, password, reset, rate limit
│   ├── {cache,email,storage,analytics,sanitize,slug,env,prose,cursor}.ts
│   └── i18n.ts
└── proxy.ts                      locale header, optimistic session check
```

`lib` is infrastructure with no domain knowledge; `services` know about the
data model; `actions` are the only writers and are the only place
`requirePermission` is called for a mutation.

## Data model

PostgreSQL with Drizzle. UUID primary keys. Translatable content is split:

```text
projects            ← locale-independent facts (slug, client, year, status)
project_translations ← (project_id, locale) → title, summary
project_sections    ← ordered blocks; data JSONB holds BOTH locales
```

Blocks store both languages in one row on purpose. Ordering is then shared, and
a block cannot exist in English but be missing in Arabic.

`Page` / `PageTranslation` are deliberately **absent**. The public routes are
first-class application routes with structured content, not rows in a generic
page table. That decision is why there is no "Pages" module in the dashboard.

Discovery data (hashtags, view counts) lives in `schema-discovery.ts`. It once
held visitor accounts, likes, bookmarks and comments; those were removed, and
the file header records that so nobody re-adds them by accident.

## Request flow

```text
Public page   → server component → services/*       → localized entity → HTML
Dashboard     → server component → services/admin/* → HTML
Mutation      → Server Action → schemas/* → requirePermission → service → audit → revalidate
Upload        → Server Action → size/MIME/sniff/sharp → storage → media_assets row
404           → not-found.tsx → findRedirect(path) → 308, or the 404 page
```

## Decisions worth knowing

**The DAL is the authorization boundary, not the proxy.** `src/proxy.ts` checks
only for a session cookie so anonymous visitors get a clean redirect. Proxy code
does not run for Server Actions invoked from an already-loaded page, so treating
it as authorization would be the classic Next.js hole. Every page and mutation
calls into `lib/auth/dal.ts`.

**The session JWT carries only a session id.** Auth.js Credentials forces JWT
sessions, which normally means a token stays valid until it expires. Storing only
an id and re-resolving it against the `sessions` table each request restores
immediate revocation and immediate effect for suspension.

**Permissions are a pure function.** `lib/auth/permissions.ts` has no database
and no request access, so the whole matrix is unit-testable and the UI and the
server consult the same source of truth.

**The database client is lazy.** `db` is a Proxy that opens the connection on
first use. Without this, `next build` opened PGlite in every one of nineteen
prerender workers and failed. It also means a build needs no credentials.

**PGlite is the local fallback.** No `DATABASE_URL` → embedded PostgreSQL in
WebAssembly with the same migrations. It permits one process at a time, which is
why `db:*` scripts refuse while the dev server is running and why `db:unlock`
exists.

**Adapters report the truth.** Storage, email and analytics each expose a status
that says what is actually configured. The console email driver returns
`delivered: false`; PostHog reporting says it is not wired up rather than showing
invented numbers. A contact submission is stored before delivery is attempted, so
a mail outage loses nothing and the visitor is told.

**The marketing pages read the database.** Home, Services, Studio and the
footer previously rendered a hard-coded array from `lib/content.ts`, so nothing
an editor published ever appeared on them. They now go through
`services/site.service.ts` and `lib/content.ts` is deleted. Interface strings stayed behind in
`lib/dictionary.ts`, which is where chrome belongs — a section heading is not
content an editor should have to manage.

**Two visual systems, scoped.** The whole public site carries one system: a
column masonry of 16px-radius cards at 8px
gutters, pill chips, boxed form fields, and a single saturated accent reserved
for primary actions. It is applied through a `.pin-theme` class on the public
layout that redefines the existing semantic tokens, so components need no
per-surface classes and work unchanged in both systems. The dashboard sits
outside that subtree and keeps its own dark-blue and purple system.

Two things had to be plain CSS rather than utilities, both for the same reason:
a generated `text-canvas` utility does not pick up the scoped redefinition, so
the active nav pill rendered black on black. `.pin-nav-link` and the form-field
rules reference the custom properties directly instead.

**One editorial vocabulary.** The sanitiser allowlist, the TipTap extension set
and the public `PROSE` typography classes describe the same set of elements, so
what an editor sees is what a reader gets and nothing is silently dropped on
save.

**Structured content is data-driven.** Services, team, clients, testimonials and
FAQs share one shape — a base row plus one translation row per locale, ordered by
`sort`, toggled by `active`. `services/admin/structured.service.ts` describes them in a
registry and one editor component renders all five; adding a collection is a
table entry, not another CRUD stack.

## Internationalisation

Locale is the first path segment, validated with `isLocale`. `src/proxy.ts`
publishes it as `x-nawa-locale`, and the **root layout** puts `lang` and `dir` on
`<html>`.

That last detail matters: a `dir` attribute on a wrapper `<div>` does not reach
React portals, which render into `<body>`. Dialogs and dropdowns stayed
left-to-right in Arabic until this moved to `<html>`, paired with Radix's
`DirectionProvider`. Layout uses logical properties (`ms`, `me`, `ps`, `pe`,
`border-s`) so one component serves both directions.

## Caching

Public routes are dynamic and tagged. Publishing calls `revalidateTag(tag,
"max")` plus the affected paths. Revalidation is wrapped so a failure logs but
never turns a successful publish into a failed one. `sitemap.xml` renders per
request from live content.

## Testing

- `tests/unit` — pure functions: permissions, slugs, redirects, sanitisation.
- `tests/integration` — real SQL against an in-memory PGlite per worker.
- `e2e` — Playwright with axe: routing, RTL, responsive overflow, the editor,
  and the signed-out boundary.
