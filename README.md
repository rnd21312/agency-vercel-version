# Nawa

A bilingual (English / Arabic) agency website and content management system. One
Next.js App Router application: server components render the public site, Server
Actions and Route Handlers perform every mutation, and PostgreSQL with Drizzle
stores the content. There is no separate backend service.

## Quick start

```bash
npm install
cp .env.example .env      # then set AUTH_SECRET and OWNER_* (see docs/SETUP.md)
npm run db:setup          # migrate, create the owner account, seed sample content
npm run dev
```

- Public site — `http://localhost:3000/en` and `http://localhost:3000/ar`
- Dashboard — `http://localhost:3000/dashboard`

`docs/SETUP.md` covers the environment variables in detail, including the one
local constraint worth knowing up front: without `DATABASE_URL` the app uses an
embedded PGlite database, which allows **one process at a time**. Stop the dev
server before running any `db:*` script, or run `npm run db:unlock` if a process
was killed.

## What is here

| Surface | Route | Notes |
| --- | --- | --- |
| Home, Services, Studio, Contact | `/[locale]/…` | Server-rendered from the database |
| Explore (portfolio) | `/[locale]/explore` | Keyset-paginated grid, search, tags, hashtags |
| Project | `/[locale]/work/[slug]` | Media carousel, case-study blocks, related work |
| Blog | `/[locale]/blog` | Archive, category / tag / author views, RSS |
| Article | `/[locale]/blog/[slug]` | Table of contents, related and adjacent posts |
| Dashboard | `/dashboard/*` | Portfolio, blog, media, structured content, leads, SEO, redirects, analytics, users, settings |

`/[locale]/work` and `/[locale]/insights` permanently redirect to `/explore` and
`/blog`; `/blog` and `/explore` are the canonical names.

## Commands

```bash
npm run dev          # development server
npm run build        # production build
npm run start        # run the production build
npm run lint         # ESLint
npm run typecheck    # tsc --noEmit
npm test             # Vitest unit and integration suites
npm run test:e2e     # Playwright end-to-end suite (needs browsers installed)
npm run db:migrate   # apply migrations
npm run db:seed      # sample content
npm run db:setup     # reset + migrate + owner + seed
npm run db:unlock    # clear a stale PGlite lock
npm run media:fetch  # refresh the openly-licensed seed media
```

## Documentation

| File | Purpose |
| --- | --- |
| `docs/SETUP.md` | Environment variables, local database, first run |
| `docs/DEPLOYMENT.md` | Production deployment, migrations, scheduled publishing |
| `docs/SECURITY.md` | Threat model, controls, and what to check before launch |
| `docs/BACKUP_AND_RESTORE.md` | Backup, restore, and disaster-recovery drills |
| `docs/ADMIN_GUIDE.md` | Roles, accounts, settings, moderation of leads |
| `docs/EDITOR_GUIDE.md` | Day-to-day publishing for editors and authors |
| `docs/ARCHITECTURE.md` | How the application is put together and why |
| `docs/MOTION.md` | Which animation library owns what, and the rules |
| `src/styles/globals.css` | The stylesheet map: what each file holds, and why the order matters |
| `CLAUDE.md` | Working rules for coding agents |
| `tasks/plan.md`, `tasks/todo.md` | Delivery roadmap and status |

## Honest status

Adapters report what they actually do rather than what they would do in
production. The dashboard shows this on the Settings page:

- **Storage** — the local driver writes to `public/uploads`. S3 is implemented
  and configured with `STORAGE_DRIVER=s3`; it rejects uploads loudly rather than
  pretending they succeeded.
- **Email** — the `console` driver logs and reports `delivered: false`. A contact
  form submission is stored first and then tells the visitor plainly when the
  notification could not be sent. Set `EMAIL_DRIVER=smtp` and `SMTP_URL` for real
  delivery.
- **Analytics** — Plausible is implemented. PostHog reporting is not wired up and
  says so instead of showing invented figures. First-party view counts on the
  Analytics page are real regardless of provider.

Sample content in `npm run db:seed` is clearly fictional and must not be
presented as real client work. Seed media comes from openly licensed sources
with credit recorded in `public/uploads/seed/manifest.json`.
