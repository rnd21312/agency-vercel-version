# Setup

## Requirements

- Node.js 20 or newer
- npm
- PostgreSQL 15+ *(optional locally — see "Database" below)*

## First run

```bash
npm install
cp .env.example .env
```

Generate a session key and put it in `.env` as `AUTH_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Set `OWNER_EMAIL`, `OWNER_NAME` and `OWNER_PASSWORD` (at least 12 characters),
then:

```bash
npm run db:setup
```

That resets the database, applies every migration, creates the owner account and
seeds sample content. **Delete `OWNER_PASSWORD` from `.env` once the account
exists** — it is only read by the bootstrap script, and leaving it there means a
reusable admin password sits in a file.

```bash
npm run dev
```

Sign in at `http://localhost:3000/dashboard/login`.

## Database

### Local: embedded PGlite

With no `DATABASE_URL`, the app runs PGlite — real PostgreSQL compiled to
WebAssembly — from the directory in `PGLITE_DIR` (default `./.pglite`). The same
migrations apply, so behaviour matches a real server.

**PGlite allows one process at a time.** This is the one local rough edge:

| Symptom | Fix |
| --- | --- |
| `The embedded database at ./.pglite is locked` | Stop the dev server, then rerun the command |
| Locked after a process was killed | `npm run db:unlock` |
| `Aborted()` / WASM errors on every query | The data directory is corrupt: `npm run db:setup` |

Always stop `npm run dev` before running a `db:*` script.

### Production: PostgreSQL

Set `DATABASE_URL`. Production refuses to start without it — PGlite is
explicitly a local-only fallback. Everything else is identical: the same
`drizzle/` migrations, the same schema.

```bash
DATABASE_URL=postgres://user:password@host:5432/nawa npm run db:migrate
```

## Environment variables

Everything is validated by `src/lib/env.ts` at startup, so a misconfigured
deployment fails immediately and loudly rather than halfway through a request.

| Variable | Required | Purpose |
| --- | --- | --- |
| `AUTH_SECRET` | yes | Signs session tokens. At least 32 characters. |
| `SITE_URL` | yes | Canonical origin for metadata, hreflang, sitemap, reset links. |
| `DATABASE_URL` | production | PostgreSQL connection string. |
| `PGLITE_DIR` | no | Local embedded database directory. |
| `OWNER_EMAIL` / `OWNER_NAME` / `OWNER_PASSWORD` | bootstrap only | Read by `db:create-owner`. Remove afterwards. |
| `STORAGE_DRIVER` | no | `local` (default) or `s3`. |
| `S3_*` | with `s3` | Endpoint, region, bucket, keys, public URL. |
| `EMAIL_DRIVER` | no | `console` (default, does not deliver) or `smtp`. |
| `SMTP_URL`, `EMAIL_FROM` | with `smtp` | Delivery settings. |
| `ANALYTICS_PROVIDER` | no | `none`, `plausible` or `posthog`. |
| `PLAUSIBLE_*` / `POSTHOG_*` | with a provider | API credentials. |
| `CRON_SECRET` | for scheduling | Bearer token for `POST /api/cron/publish`. |
| `ERROR_REPORTER`, `SENTRY_DSN` | no | Error reporting adapter. |

Secrets belong in environment variables only. The Settings page in the dashboard
deliberately holds no credentials: anything stored there is editable through a
browser and appears in every database backup.

## Seed media

`npm run db:seed` expects the files under `public/uploads/seed`. Refresh them
with:

```bash
npm run media:fetch
```

This downloads openly licensed images from Wikimedia Commons and a CC0 video,
re-encodes them to fixed aspect ratios, strips EXIF, and writes
`public/uploads/seed/manifest.json` recording the source, author and licence of
each file. Nothing is copied from another studio's website.

## Tests

```bash
npm test          # Vitest: unit + integration against an in-memory PGlite
npm run test:e2e  # Playwright: real browser, real server
```

The Playwright suite drives a locally installed Chrome by default, because
Playwright's browser CDN returns `403 — not available in your location` in some
regions, which makes the bundled download impossible rather than merely slow.
Install Chrome (or Edge, with `PLAYWRIGHT_CHANNEL=msedge`) and the suite runs
as-is.

Where `npx playwright install` does work, use the bundled browsers instead:

```bash
PLAYWRIGHT_CHANNEL= npx playwright test
```

It runs its own dev server on port 3100 with `PGLITE_DIR=./.pglite-e2e`, so it
never touches your working database. Dashboard specs skip unless `E2E_EMAIL` and
`E2E_PASSWORD` (or `OWNER_EMAIL` / `OWNER_PASSWORD`) are set; seed that database
first with:

```bash
PGLITE_DIR=./.pglite-e2e npm run db:setup
```

Then:

```bash
E2E_EMAIL=owner@nawa.local E2E_PASSWORD='your-password' npm run test:e2e
```

The base URL is `localhost`, not `127.0.0.1`, and that matters: Next 16 blocks
cross-origin requests to dev resources, so hitting the server by IP stops client
chunks loading and interactive components never hydrate.
