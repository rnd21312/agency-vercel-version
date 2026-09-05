# Deployment

## What you need

- A Node.js 20+ runtime that can run a long-lived server process. The app uses
  the Node runtime throughout (native `argon2`, `sharp`, and a PostgreSQL socket
  connection), so an edge-only runtime will not work.
- A PostgreSQL 15+ database.
- Object storage (any S3-compatible bucket) for media in production.
- An SMTP relay for lead notifications and password resets.

## Build and run

```bash
npm ci
npm run build
npm run start
```

`next build` deliberately does not open a database connection: environment
checks that require live infrastructure are skipped during
`NEXT_PHASE=phase-production-build`, and the database client is lazy. You can
therefore build an image without production credentials and supply them at run
time.

## Migrations

Migrations are versioned SQL under `drizzle/`, generated with `drizzle-kit` and
applied by a script — never auto-applied at boot, so a rollout cannot silently
change the schema.

```bash
DATABASE_URL=... npm run db:migrate
```

Run migrations **before** the new application version starts. Write changes to be
backward compatible with the currently running version (add a nullable column,
deploy, backfill, then make it required in a later release) so a rollback does
not need a down-migration.

Create the first account once:

```bash
OWNER_EMAIL=... OWNER_NAME=... OWNER_PASSWORD=... npm run db:create-owner
```

Then remove those variables from the environment. There is no shared or default
admin password anywhere in this codebase.

## Scheduled publishing

Content set to `scheduled` goes live when something calls the publish endpoint.
Set `CRON_SECRET` and call it on a schedule — every five minutes is a reasonable
default:

```bash
curl -fsS -X POST https://example.com/api/cron/publish \
  -H "Authorization: Bearer $CRON_SECRET"
```

The endpoint compares the token in constant time and returns `503` when
`CRON_SECRET` is unset, so an unconfigured deployment refuses rather than
defaulting to open.

## Health checks

`GET /api/health` returns `200` when the database answers and `503` when it does
not, so an unhealthy instance leaves the load balancer rotation instead of
serving errors. The body reports which storage, email and scheduling adapters are
active — no versions, hostnames or connection strings.

## Storage

Set `STORAGE_DRIVER=s3` with the `S3_*` variables. Credentials stay on the
server: the browser never sees them, and uploads are proxied through a Server
Action that validates size, declared MIME type, and the actual file signature
before anything is written. A rejected upload returns the reason rather than
silently failing.

The local driver writes into `public/uploads`. It is fine for development and for
a single-instance deployment with a persistent volume; it is not suitable for
multiple instances, because each would only see its own files.

## Caching and revalidation

Public pages are dynamic and tagged. Publishing revalidates the affected tags and
paths (`src/lib/cache.ts`). Revalidation failures are logged but never turn a
successful publish into a failed one.

`/sitemap.xml` is rendered per request from live content and excludes anything an
editor marked no-index.

## Reverse proxy

Terminate TLS in front of the app and forward the client address as
`x-forwarded-for` — rate limiting and privacy-preserving view counts read it. If
your proxy does not set it, every visitor looks like one client and the rate
limits become far stricter than intended.

Security headers (CSP, HSTS, `frame-ancestors 'none'`, `nosniff`,
`Referrer-Policy`, `Permissions-Policy`) are set by the application in
`next.config.ts`. If your proxy also sets them, make sure it does not weaken
them; duplicated CSP headers are intersected by browsers, which is safe, while a
replaced one is not.

## Rollback

1. Point traffic back at the previous application version.
2. Do **not** roll the schema back unless the release included a destructive
   migration; forward-compatible migrations are safe to leave in place.
3. If the release did drop or rename a column, restore from the pre-migration
   backup — see `docs/BACKUP_AND_RESTORE.md`.

## Post-deploy checklist

- [ ] `GET /api/health` returns `200` with `"database":"ok"`.
- [ ] Sign in to `/dashboard` works and the overview shows real counts.
- [ ] Settings → Integrations shows the adapters you expect as **configured**.
- [ ] A test enquiry through `/en/contact` appears in Leads *and* is emailed.
- [ ] An uploaded image appears on the public site.
- [ ] `/robots.txt` disallows `/dashboard`, and `/sitemap.xml` lists live content.
- [ ] The scheduled-publish cron is running and returns `200`.
- [ ] A backup has been taken and a restore has been tested.
