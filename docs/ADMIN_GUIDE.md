# Administrator guide

For owners and administrators. Day-to-day publishing is covered in
`EDITOR_GUIDE.md`.

## Roles

Pick the least role that lets someone do their job.

| Role | Can | Cannot |
| --- | --- | --- |
| **Owner** | Everything, including managing other owners | — |
| **Administrator** | All content, media, leads, SEO, redirects, users, settings | Act on owners; owner-only settings |
| **Editor** | Create, edit and publish all content; manage media | Users, settings |
| **Author** | Create and edit **their own** articles | Publish; touch other people's work |
| **SEO** | Metadata, redirects, SEO reporting | Publish or edit body content |
| **Viewer** | Read the dashboard | Change anything |

Two rules the interface will not let you talk it out of, because the server
enforces them:

- You cannot change your own role or status. Ask another owner or administrator.
- The last active owner cannot be demoted or suspended. Promote a second owner
  first.

## Accounts

The first account is created from the command line (`npm run db:create-owner`).
There is no default password anywhere in this system, and there is no way to set
a shared one.

**To give someone access:** create their account with the bootstrap script or ask
them to use *Forgot password* once an account exists for their address. On the
Users page you then set their role.

**When someone leaves:** set their status to `suspended`. Their sessions are
revoked immediately — the next request from any of their devices is rejected. Do
not delete the account if they authored content you want attributed; suspension
is the reversible, non-destructive option.

**If an account may be compromised:** suspend it, then use *Sign out* on the
Users row to revoke every session, then have them reset their password. A
completed reset also revokes every session.

The Users page shows how many live sessions each account has. A number you do not
expect is worth investigating.

## Settings

Settings → Integrations states what each adapter is actually doing in this
deployment, not what it could do. If storage says "local" or email says
"console", that is the truth about this environment.

**Credentials are not here on purpose.** API keys, connection strings and SMTP
passwords live in environment variables. Anything stored in settings can be
edited through a browser and appears in every database backup.

What you do manage here:

- Site name and tagline, in both languages
- Default SEO title and description (used when a page has none of its own)
- Public contact email, phone and address
- **Lead notification recipients** — who gets emailed when an enquiry arrives
- Social links
- Cookie-consent notice on/off
- Maintenance mode

Every text field exists in English and Arabic. Filling only one leaves visitors
on the other locale reading the wrong language.

## Leads

Enquiries from the contact form arrive under Leads. The enquiry is stored
*before* the notification email is attempted, so a mail outage never loses one.

A **"Not emailed"** badge means exactly that: the enquiry is safe in the
database, but nobody was notified. Open it to see the delivery error. If you see
these consistently, email is misconfigured — check Settings → Integrations and
the `EMAIL_DRIVER` / `SMTP_URL` variables.

For each lead you can set a status (`new`, `contacted`, `qualified`, `won`,
`lost`, `spam`), assign an owner, add internal notes, and reply by email.

**Export CSV** is a bulk extraction of personal data and requires its own
permission. It is recorded in the audit log with the number of rows. The export
escapes values that begin with `=`, `+`, `-` or `@` so a hostile submission
cannot become a live formula in a spreadsheet.

## SEO

The SEO page lists every **published** project and article whose metadata is
incomplete: missing titles or descriptions, over-length values, and anything
explicitly set to no-index. Drafts are excluded, because a draft without a
description is not a problem yet.

Renaming the slug of published content creates a redirect automatically, for both
locales. The Redirects page shows every rule, its hit count, and lets you add,
disable or delete rules. A rule that would create a loop is refused with the
offending path named.

## Analytics

Two independent sources:

- **First-party view counts** are always real. One reader is counted once per
  item per day, identified by a rotating one-way hash — no IP address, user
  agent or identity is stored.
- **Site-wide analytics** come from Plausible when it is configured. If it is
  not, the page says so instead of showing zeroes, which would read as "no
  traffic" rather than "no data source".

## Media

Deleting an asset that is still used on a page is refused, and the message names
where it is used. To replace an image everywhere at once, open it and use
**Replace file** — every reference keeps working.

The library warns about images with no English alt text. That is an
accessibility defect, not a nicety: without it a screen reader announces nothing.

## Scheduled publishing

Scheduling only works if the publish endpoint is being called on a schedule. See
`docs/DEPLOYMENT.md`. Without `CRON_SECRET` configured and a cron calling it,
scheduled content simply sits there. The dashboard Settings page shows whether
scheduling is configured.

## Content policy

Sample content shipped with the seed is fictional. Before launch, remove it or
replace it with real work. Specifically:

- Do not present demo clients, testimonials or metrics as real.
- Only publish a testimonial someone actually gave you, with permission.
- Only list a client you actually worked with.
