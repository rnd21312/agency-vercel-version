# Backup and restore

Two things must be backed up, and they must be backed up **together**: the
PostgreSQL database and the media files. A database restored next to the wrong
generation of media gives you a site full of broken images with no error to tell
you why.

## What lives where

| Data | Location | Notes |
| --- | --- | --- |
| Content, users, sessions, leads, audit log | PostgreSQL | The source of truth |
| Media files | S3 bucket, or `public/uploads` with the local driver | Referenced by `media_assets.storage_key` |
| Secrets | Environment variables | Backed up by your secret manager, never in the database dump |

## Database backup

```bash
pg_dump --format=custom --no-owner --no-privileges \
  --file="nawa-$(date -u +%Y%m%dT%H%M%SZ).dump" "$DATABASE_URL"
```

`--format=custom` allows selective restore and parallel restore. Take a dump
before every deployment that includes a migration.

Retention worth defaulting to: hourly for 24 hours, daily for 30 days, monthly
for a year. Encrypt at rest and store off-host — a backup on the same machine as
the database is not a backup.

## Media backup

S3:

```bash
aws s3 sync "s3://$S3_BUCKET" "./media-backup/" --delete
```

Enable bucket versioning as well. Versioning protects against an accidental
overwrite in a way a nightly sync cannot.

Local driver:

```bash
tar -czf "media-$(date -u +%Y%m%d).tar.gz" public/uploads
```

## Restore

1. **Stop the application.** Restoring underneath a running instance leaves it
   holding connections to objects that are being dropped.
2. Restore the database into an empty target:

   ```bash
   createdb nawa_restored
   pg_restore --no-owner --no-privileges --dbname=nawa_restored nawa-….dump
   ```

3. Restore media from the matching point in time:

   ```bash
   aws s3 sync ./media-backup/ "s3://$S3_BUCKET"
   ```

4. Point `DATABASE_URL` at the restored database and start the application.
5. Apply any migrations newer than the dump:

   ```bash
   npm run db:migrate
   ```

6. Verify (see the drill below).

## Verifying a restore

- `GET /api/health` returns `200` with `"database":"ok"`.
- Sign in to `/dashboard`; the overview counts match expectations.
- Open a project and an article on the public site; images load.
- Dashboard → Media: thumbnails render, meaning rows and files agree.
- Dashboard → Users: the accounts you expect exist with the right roles.
- Dashboard → Leads: recent enquiries are present.

## Recovery drill

Rehearse quarterly. An untested backup is a hypothesis.

1. Restore the most recent dump into a scratch database.
2. Restore media into a scratch bucket or directory.
3. Run the application against both.
4. Walk the verification list above.
5. Record how long it took. That number is your real RTO, whatever the plan says.

## Point-in-time recovery

Nightly dumps mean up to 24 hours of data loss. If that is unacceptable, enable
WAL archiving (or your provider's PITR feature) and keep the dumps as a second
line of defence. Providers such as RDS, Cloud SQL and Neon offer this as a
setting; there is nothing application-side to change.

## Deleting data on request

Data-subject deletion touches three places:

1. `leads` and `lead_notes` for the person's enquiries.
2. `audit_events` rows referencing them — keep the event, clear the identifier,
   because deleting the audit trail destroys evidence of what happened.
3. `users` if they were staff. Deleting the row cascades to their sessions;
   content they authored keeps a null author rather than disappearing.

Do this with a reviewed SQL script against a backup you have just taken, not by
hand in a production console.
