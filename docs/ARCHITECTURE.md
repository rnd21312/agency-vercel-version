# Architecture

## Current Foundation

```text
src/
├── app/
│   ├── [locale]/
│   │   ├── work/[slug]/
│   │   ├── services/[slug]/
│   │   ├── studio/
│   │   ├── insights/[slug]/
│   │   └── contact/
│   ├── dashboard/[[...route]]/
│   ├── globals.css
│   ├── robots.ts
│   └── sitemap.ts
├── components/
│   ├── dashboard/
│   └── ui/
└── lib/
    ├── content.ts
    ├── i18n.ts
    └── utils.ts
```

The public website renders typed demo entities on the server. Dynamic slugs prove the intended routing model. The dashboard is a fully composed UI foundation but intentionally does not pretend to persist data.

## Production Structure

```text
src/
├── app/
│   ├── [locale]/(marketing)/...
│   ├── dashboard/(protected)/...
│   └── api/{auth,media,revalidate,forms}/...
├── components/{marketing,dashboard,editor,forms,ui}/
├── features/
│   ├── projects/{actions,queries,schema,components}/
│   ├── posts/{actions,queries,schema,components}/
│   ├── media/{actions,queries,schema,components}/
│   └── seo/{actions,queries,schema,components}/
├── db/{schema,migrations,seed}/
├── lib/{auth,i18n,seo,storage,validation}/
└── repositories/{contracts,drizzle,demo}/
```

## Request Flow

```text
Public route → server query → repository contract → localized entity → server-rendered page
Dashboard form → validated server action → authorization → repository mutation → audit event → revalidation
Media upload → signed storage request → asset record → optimization metadata → selectable CMS asset
```

## Dashboard Scope

- Overview: editorial and traffic health.
- Portfolio: projects, ordering, case-study sections, services, media, translations, SEO.
- Posts: articles, categories, tags, authors, revisions, scheduling.
- Pages: flexible pages and navigation.
- Media: upload, search, usage, alt text, focal point, metadata.
- Clients/team/testimonials: structured showcase content.
- Leads: contact submissions, status, assignment, export, spam state.
- SEO: metadata, social previews, sitemap, redirects, audit recommendations.
- Analytics: provider-backed summaries, top content, acquisition, geography.
- Users/settings: roles, locale defaults, integrations, scripts, social links.

## Security Gate Before Production

Do not deploy the dashboard publicly until Auth.js sessions, server-side authorization, CSRF-safe mutations, Zod validation, rate limiting, upload controls, audit logging, secrets management, and database backups are implemented and tested.

