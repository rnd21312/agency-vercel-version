# Security

## Trust model

Two populations reach this application:

1. **Anonymous visitors** — read the public site and submit the contact form.
   They have no account; there are no public user accounts at all.
2. **Staff** — sign in to `/dashboard` with one of six roles.

Everything an anonymous visitor can reach is read-only apart from the contact
form, which is validated, rate-limited and honeypotted.

## Authentication

- Auth.js v5 with a Credentials provider.
- Passwords are hashed with **argon2id** at the OWASP baseline (19 MiB memory,
  2 iterations, parallelism 1). Algorithm, salt and parameters are encoded in the
  stored hash, so the cost can be raised later without invalidating it.
- The session cookie is a JWT that carries **only a session id**. Every request
  re-resolves that id against the `sessions` table and re-checks the account's
  status. Consequences: revoking a session or suspending an account takes effect
  on the very next request, not when a token happens to expire.
- Sessions last 1 day, or 30 with "stay signed in".
- Login is rate-limited per IP *and* per account, and the password verification
  is time-equalised so a missing account and a wrong password take the same
  time — the form cannot be used to enumerate addresses.
- Every login attempt, successful or not, is written to the audit log.

### Password reset

- The token is 256 bits of `randomBytes`, and only its SHA-256 is stored, so a
  database leak cannot be replayed against the endpoint.
- Single use, one-hour expiry; requesting a new link invalidates the old one.
- The request form answers identically for known and unknown addresses.
- Completing a reset revokes every session for that account — a reset is usually
  a response to suspected compromise, and leaving the attacker signed in would
  defeat the point.
- When email is not configured, the form says the link could not be delivered
  rather than claiming one was sent.

## Authorization

`src/lib/auth/permissions.ts` is a pure function of (role, action, resource,
context). It has no database access and no request dependency, which makes it
exhaustively unit-testable, and both the UI and every mutation consult the same
table.

| Role | Summary |
| --- | --- |
| `owner` | Unrestricted. Only an owner may act on another owner. |
| `admin` | Everything except acting on owners and owner-only settings. |
| `editor` | Full editorial control including publishing. |
| `author` | Creates and edits **only their own** posts; cannot publish. |
| `seo` | Metadata, redirects and SEO reporting. |
| `viewer` | Read-only. |

Three properties matter:

- **The DAL is the boundary.** `src/proxy.ts` only does an optimistic cookie
  check so an anonymous visitor gets a clean redirect. It is not authorization:
  proxy code does not run for Server Actions invoked from an already-loaded page,
  and a forged cookie would sail past it. Every page and every action calls
  `requirePermission` / `requirePermissionPage`.
- **Ownership checks fail closed.** When an author-scoped check is asked about a
  record with an unknown owner, it denies.
- **Hiding a control is a courtesy, not a control.** The server refuses
  regardless of what the UI rendered.

Two rules are enforced in the action layer specifically because the UI cannot be
trusted to enforce them: nobody may change their own role or status, and the last
active owner cannot be demoted or suspended.

## Input handling

- Every server-side input is parsed with Zod before use. Unparsed request bodies
  never reach the database.
- Rich text is sanitised with an allowlist **on the way in and on the way out**,
  so a compromised editor session cannot store a `<script>` tag. Task-list
  checkboxes are the only `<input>` permitted and are forced to `disabled`.
- Links are checked against a protocol allowlist (`http`, `https`, `mailto`,
  `tel`); `javascript:` and protocol-relative URLs are rejected. Anything opening
  a new tab gets `rel="noopener noreferrer"`.
- Redirect targets go through `safeRedirectPath` / `safeExternalUrl`, which strip
  control characters and refuse anything that is not same-origin.
- CSV export escapes leading `=`, `+`, `-` and `@` so a lead who types
  `=cmd|...` into the message field cannot turn the export into a formula that
  executes when a colleague opens it.

## Uploads

Checks run in this order, and each completes before the bytes are written
anywhere:

1. Size (25 MB ceiling).
2. Declared MIME type against the allowlist.
3. **Sniffed** MIME type from the file's magic bytes — a `.png` extension on a
   PHP file does not survive this.
4. SVG script and event-handler stripping.
5. `sharp` re-encode for images, which also strips EXIF (including GPS).

Stored keys are UUID-prefixed with the extension derived from the *detected*
type, so a caller cannot choose the path or the extension. Uploaded files are
served with `X-Content-Type-Options: nosniff`.

Storage credentials never reach the browser. There is no client-side signed
upload path.

## Rate limiting

Database-backed fixed windows (so they work across instances) on login, password
reset, the contact form and uploads. Counters are updated atomically with
`INSERT … ON CONFLICT DO UPDATE`.

## Headers

Set in `next.config.ts` for every response:

`Content-Security-Policy` (with `frame-ancestors 'none'`, `object-src 'none'`,
`base-uri 'self'`, `form-action 'self'`), `Strict-Transport-Security`
(production only), `X-Content-Type-Options`, `X-Frame-Options`,
`Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`.
`X-Powered-By` is disabled.

`'unsafe-inline'` remains on `style-src` because Next injects critical CSS and
`next/image` sets inline styles; `'unsafe-eval'` is development-only for React
Refresh.

## Privacy

- View counts store `HMAC(ip + user-agent, daily-rotating salt)`, truncated —
  enough to deduplicate one reader within one day, useless across days, and not
  reversible to an address. No IP address, user agent or identity is retained.
- Leads store the submitting IP and user agent for abuse handling; treat them as
  personal data with a retention policy.
- Dashboard pages are `noindex` in metadata *and* disallowed in `robots.txt`.

## Secrets

Secrets are read from environment variables only. The Settings table
deliberately holds no credentials: it is editable through a browser by an
administrator and is included in every database backup. Never commit a real
`.env`.

## Audit log

Every mutation records actor, action, entity, a human summary and the client
address. Login attempts, role and status changes, publishing, deletions,
moderation and lead exports are all covered. Recent activity is visible on the
Users page to anyone who may read the audit resource.

## Before launch

- [ ] `AUTH_SECRET` is unique to this deployment and at least 32 characters.
- [ ] `OWNER_PASSWORD` has been removed from the environment.
- [ ] `DATABASE_URL` points at a database that is not reachable from the public
      internet.
- [ ] TLS terminates in front of the app; HSTS is served.
- [ ] `x-forwarded-for` reaches the app from the proxy.
- [ ] `EMAIL_DRIVER=smtp` and a test enquiry actually arrives.
- [ ] `CRON_SECRET` is set and the publish cron is authenticated.
- [ ] Backups run and a restore has been rehearsed.
- [ ] Every staff account has the least role that lets them do their job.
- [ ] Dependencies audited: `npm audit --omit=dev`.

## Reporting a vulnerability

Send details to the address in `contact.email` under dashboard Settings. Please
do not open a public issue for a security problem.
