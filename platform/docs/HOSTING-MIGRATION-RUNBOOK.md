# Hosting migration runbook: off the free tier, into the UK

Status: **done** · cut over 2026-12-21 19:42 UTC (T0) · decision D-019 (`apps/website/docs/DECISIONS.md`)

> Result: website and hub on Vercel (`kami-business-hub`), API `nxtgen-aircon-api` on Render (Frankfurt), Supabase
> `tvapyczbjkovrgmdihgd` (London). Old Render services `NXT-GEN`, `nxtgen-aircon-website`, `nxtgen-aircon-admin` deleted.
> Old Supabase project `kdcberzkriffizgkkhvb` (Sydney) paused as a fallback. The steps below are kept as a record and
> for any future move.

## Why

| Problem today                                                                        | Effect                                                                                                                                                                 | Fix                                                          |
| ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Website and API on Render **Free**: they sleep after 15 min idle                     | Visitors and Googlebot get Render's "waking up" screen; the API took 59 s to answer a cold request. A quote submitted to a sleeping API waits ~1 min, and people leave | Nothing sleeps: website on Vercel, API on Render Starter     |
| Database in **Sydney** (`ap-southeast-2`), API in the US/EU, customers in Nottingham | Every API query crosses the world. Slow pages and slow form submits                                                                                                    | Supabase in **London**, API in **Frankfurt** (~15 ms apart)  |
| CI deploy job fails on every push                                                    | `SUPABASE_DB_URL` uses the IPv6-only direct host                                                                                                                       | New secret uses the Session pooler (IPv4)                    |
| No backups you can download (Supabase Free)                                          | A bad migration or mistake could lose Ian's leads                                                                                                                      | Nightly encrypted backup (`.github/workflows/db-backup.yml`) |

## Target

```
Visitors / Google ──▶ Vercel (website, Next.js, edge cache + London functions lhr1)
                          │ server-side reads + browser form posts
                          ▼
Ian / workers ──▶ Vercel (hub., static) ──▶ Render Starter, Frankfurt (api.)  ──▶ Supabase London (DB, Auth, Storage)
                                                         └─▶ Resend (email)
```

| Part                                  | Host                                   | Plan                 | Cost / month |
| ------------------------------------- | -------------------------------------- | -------------------- | ------------ |
| Website `nxtgenairconltd.com` + `www` | Vercel, region `lhr1`                  | Hobby (free)         | $0           |
| API `api.nxtgenairconltd.com`         | Render `nxtgen-aircon-api`, Frankfurt  | Starter              | $7           |
| Admin `hub.nxtgenairconltd.com`       | Vercel (static SPA)                    | Hobby (free)         | $0           |
| Database, Auth, Storage               | Supabase, West EU (London) `eu-west-2` | Free (Pro $25 later) | $0           |

> **Vercel Hobby is for personal, non-commercial use** under Vercel's terms. It is a stop-gap for this
> business site. Move the project to Vercel Pro ($20/mo) when the client pays or if Vercel flags it:
> no code change, only the project's owner changes.

Hobby limits that matter here: 100 GB bandwidth and a capped number of image optimisations per month.
Both are far above what a local trades site uses. Check Usage in the Vercel dashboard after the first month.

## What is already in the repo (this branch)

| File                                                      | Purpose                                                                                                                                                                             |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `platform/apps/website/vercel.json`                       | Next.js on Vercel, functions in London (`lhr1`), pnpm workspace install + build                                                                                                     |
| `platform/apps/admin-portal/vercel.json`                  | Admin hub as a static site on Vercel: SPA routing, the same security headers as on Render, `noindex`                                                                                |
| `.github/workflows/platform-ci.yml` → job `deploy-vercel` | Deploys the website and the admin hub with the Vercel CLI after `verify` passes. Each is off until its repo variable exists: `VERCEL_WEBSITE_PROJECT_ID`, `VERCEL_ADMIN_PROJECT_ID` |
| `render.yaml` → service `nxtgen-aircon-api`               | New API, Starter, Frankfurt. Created by Render's Blueprint sync when this merges                                                                                                    |
| `platform/scripts/hosting-migration/copy-database.sh`     | Copies DB data + sign-in accounts, rewrites photo URLs to the new project. Wipes the target first, so it can be re-run                                                              |
| `platform/scripts/hosting-migration/copy-storage.mjs`     | Copies photos and quote attachments between storage buckets. Re-runnable                                                                                                            |
| `.github/workflows/db-backup.yml`                         | Nightly encrypted backup. Off until the repo variable `BACKUP_ENABLED=true`                                                                                                         |

Why the CLI deploy and not Vercel's Git integration: the repo belongs to another GitHub account (`kamikhanbusiness-dev`),
and the Vercel team (`kami-business-hub`) is separate from GitHub. The CLI deploy needs only a token, and it only ships commits that passed CI.
**Do not connect the Git repository in Vercel**, or every push deploys twice.

## Plan of the phases

| Phase | What                                                                    | Downtime                  | Who             |
| ----- | ----------------------------------------------------------------------- | ------------------------- | --------------- |
| 0     | Prepare: accounts, values, merge this branch                            | none                      | developer       |
| 1     | Build the new stack (Supabase London, Render API, Vercel website + hub) | none                      | developer       |
| 2     | Rehearsal: copy data, test everything on temporary URLs                 | none                      | developer       |
| 3     | Day before: lower DNS TTL, tell Ian                                     | none                      | developer       |
| 4     | **Cutover** (evening, ~45 min)                                          | api. ~5 min; website none | developer       |
| 5     | Watch for a week                                                        | none                      | developer       |
| 6     | Clean up: delete old services, CI secret, backups on                    | none                      | developer       |
| 7     | SEO go-live: indexing on, Search Console                                | none                      | developer + Ian |

---

## Phase 0: prepare

- [ ] Docker running locally (the DB script runs `pg_dump`/`psql` 17 in a container).
- [ ] Supabase CLI (`npx supabase --version`), Node 22, pnpm 10.
- [ ] Access: Supabase org (old project `kdcberzkriffizgkkhvb`), Render workspace, Vercel team `kami-business-hub` (all on Kami's `kamikhanbusiness-dev` accounts),
      GitHub repo admin (for secrets/variables), the DNS provider for `nxtgenairconltd.com`.
- [ ] From the old Render service `nxt-gen` → Environment, write down (password manager, never in git):
      `IP_HASH_SALT`, `PREVIEW_TOKEN_SECRET`, `RESEND_API_KEY`, `LANDING_REVALIDATE_SECRET`.
      Keep `IP_HASH_SALT` the same so spam/repeat-IP history still matches.
- [ ] From the old Supabase project, note anything set by hand in the dashboard:
      Authentication → Sign In / Providers (sign-ups **off**), URL Configuration, SMTP settings, Email templates.
- [ ] Merge this branch. Render's Blueprint sync then creates `nxtgen-aircon-api` (Starter, billed from now).
      Its first deploy fails until phase 1.3 fills the secrets. That is expected.

## Phase 1: build the new stack

### 1.1 Supabase project in London

1. Supabase → New project, same organisation. Name `nxtgen-prod-london`, region **West EU (London)**, strong DB password
   (password manager). Note the new **project ref** (`NEW_REF`).
2. Settings → **JWT Keys**: the signing key must be **asymmetric** (ECC P-256 / RS256), as on the old project.
   The API verifies tokens through the JWKS (`SUPABASE_URL/auth/v1/.well-known/jwks.json`) and `SUPABASE_JWT_SECRET` stays unset.
   If the JWKS returns `{"keys":[]}`, logins to the hub fail with 401.
   Check: `curl https://NEW_REF.supabase.co/auth/v1/.well-known/jwks.json`
3. Authentication:
   - Sign In / Providers: **Allow new users to sign up: off**. Email provider on.
   - URL Configuration: Site URL `https://hub.nxtgenairconltd.com`. Redirect URLs:
     `https://hub.nxtgenairconltd.com/auth/accept`, `https://hub.nxtgenairconltd.com/auth/reset`,
     `https://<hub-project>.vercel.app/auth/accept`, `https://<hub-project>.vercel.app/auth/reset` (rehearsal).
   - SMTP and email templates: copy from the old project (invites and password resets use them).
4. Connect → **Session pooler**: copy the host (e.g. `aws-0-eu-west-2.pooler.supabase.com`, the prefix may be `aws-1`).
   Build two URLs (port 5432):
   ```
   NEW_DB_URL      = postgresql://postgres.NEW_REF:<db-password>@<pooler-host>:5432/postgres?sslmode=require
   API DATABASE_URL = postgresql://nxtgen_api.NEW_REF:<api-password>@<pooler-host>:5432/postgres   (no sslmode)
   ```
5. Database settings → SSL Configuration → **Download certificate** (PEM). This is `DATABASE_SSL_CA` for the API.

### 1.2 Schema, buckets and the API role

```bash
cd platform
npx supabase db push --yes --db-url "$NEW_DB_URL"     # all migrations, incl. storage buckets (0006)
```

Then in the new project's SQL editor (generate the password with `openssl rand -hex 24`):

```sql
alter role nxtgen_api login password '<api-password>';
```

Check: `select count(*) from supabase_migrations.schema_migrations;` equals the number of files in `supabase/migrations`.

### 1.3 Render API (`nxtgen-aircon-api`, Frankfurt)

Render → `nxtgen-aircon-api` → Environment. Fill every `sync: false` value:

| Key                                    | Value during rehearsal                                                                             | At cutover (phase 4)                         |
| -------------------------------------- | -------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| `DATABASE_URL`                         | API DATABASE_URL from 1.1.4                                                                        | same                                         |
| `DATABASE_SSL_CA`                      | PEM from 1.1.5 (paste the whole file)                                                              | same                                         |
| `SUPABASE_URL`                         | `https://NEW_REF.supabase.co`                                                                      | same                                         |
| `SUPABASE_SERVICE_ROLE_KEY`            | new project's service-role / secret key (same kind as on `nxt-gen`)                                | same                                         |
| `IP_HASH_SALT`, `PREVIEW_TOKEN_SECRET` | copied from `nxt-gen`                                                                              | same                                         |
| `RESEND_API_KEY`                       | **leave empty**: emails are only logged, so test submissions never reach Ian                       | the real key                                 |
| `LANDING_REVALIDATE_SECRET`            | copied from `nxt-gen`                                                                              | same                                         |
| `LANDING_REVALIDATE_WEBHOOK`           | `https://<website-project>.vercel.app/api/revalidate`                                              | `https://nxtgenairconltd.com/api/revalidate` |
| `CORS_PUBLIC_ORIGINS`                  | `https://<website-project>.vercel.app,https://nxtgenairconltd.com,https://www.nxtgenairconltd.com` | same                                         |
| `CORS_ADMIN_ORIGINS`                   | `https://hub.nxtgenairconltd.com,https://<hub-project>.vercel.app`                                 | same                                         |

Manual Deploy → Deploy latest commit. Check:

```bash
curl -s https://nxtgen-aircon-api.onrender.com/health          # {"status":"ok"}  (use the URL Render shows)
curl -s -o /dev/null -w '%{time_starttransfer}\n' https://nxtgen-aircon-api.onrender.com/public/v1/services
```

The logs must show no `OUTBOX`/database errors. The services list is empty until phase 2 copies the data.

### 1.4 Vercel projects (website and admin hub)

Create both projects without connecting Git (CI deploys them):

```bash
npx vercel@latest login
npx vercel@latest project add nxtgen-website
npx vercel@latest project add nxtgen-hub
```

IDs for GitHub (below): each project → Settings → General → **Project ID**; team `kami-business-hub` → Settings → General → **Team ID** (the org ID).
For a manual deploy from your machine, `npx vercel@latest link` at the repo root writes `.vercel/` (git-ignored).

#### Website: `nxtgen-website` → Settings

- **General → Root Directory**: `platform/apps/website`. "Include files outside the root directory": on.
- **General → Node.js Version**: 22.x.
- **Git**: no repository connected (CI deploys).
- **Functions → Region**: London (`lhr1`) (also pinned by `vercel.json`).
- **Environment Variables → Production**:

| Key                            | Value                                                                                            |
| ------------------------------ | ------------------------------------------------------------------------------------------------ |
| `ENABLE_EXPERIMENTAL_COREPACK` | `1` (uses pnpm 10.15 from `platform/package.json`)                                               |
| `NEXT_PUBLIC_SITE_URL`         | `https://nxtgenairconltd.com`                                                                    |
| `NXTGEN_API_URL`               | rehearsal: `https://nxtgen-aircon-api.onrender.com` · cutover: `https://api.nxtgenairconltd.com` |
| `NEXT_PUBLIC_NXTGEN_API_URL`   | same as `NXTGEN_API_URL`                                                                         |
| `NEXT_PUBLIC_MEDIA_URL`        | `https://NEW_REF.supabase.co`                                                                    |
| `NEXT_PUBLIC_ADMIN_URL`        | `https://hub.nxtgenairconltd.com`                                                                |
| `NXTGEN_ALLOW_INDEXING`        | `false` (phase 7 turns it on)                                                                    |
| `NXTGEN_REVALIDATE_SECRET`     | = `LANDING_REVALIDATE_SECRET` on the API                                                         |

#### Admin hub: `nxtgen-hub` → Settings

- **General → Root Directory**: `platform/apps/admin-portal`. "Include files outside the root directory": on.
- **General → Node.js Version**: 22.x.
- **Git**: no repository connected.
- **Environment Variables → Production** (`VITE_*` are baked in at build time: redeploy after changing them):

| Key                            | Value                                                                                            |
| ------------------------------ | ------------------------------------------------------------------------------------------------ |
| `ENABLE_EXPERIMENTAL_COREPACK` | `1`                                                                                              |
| `VITE_API_URL`                 | rehearsal: `https://nxtgen-aircon-api.onrender.com` · cutover: `https://api.nxtgenairconltd.com` |
| `VITE_SUPABASE_URL`            | `https://NEW_REF.supabase.co`                                                                    |
| `VITE_SUPABASE_ANON_KEY`       | new project's anon / publishable key (public by design)                                          |
| `VITE_LANDING_URL`             | `https://nxtgenairconltd.com`                                                                    |

#### GitHub → repo → Settings

- Environments → `production` → secret **`VERCEL_TOKEN`** (Vercel, signed in as Kami → Account Settings → Tokens, scope **KAMI BUSINESS HUB**, 90 days).
- Secrets and variables → Actions → **Variables**: `VERCEL_ORG_ID`, `VERCEL_WEBSITE_PROJECT_ID`, `VERCEL_ADMIN_PROJECT_ID`.

First deploy: Actions → `platform-ci` → re-run the latest run on `main`. Job `deploy-vercel` deploys both projects.
Check:

- `https://<website-project>.vercel.app`: an `x-vercel-id` header containing `lhr1` on dynamic routes; `robots.txt` says `Disallow: /`.
- `https://<hub-project>.vercel.app`: the login page loads; reload on a deep link (e.g. `/leads`) still loads (SPA rewrite);
  `curl -sI` shows `x-frame-options: DENY` and `x-robots-tag: noindex, nofollow`.

## Phase 2: rehearsal (repeat until everything passes)

### 2.1 Copy data and files

```bash
cd platform
export OLD_REF=kdcberzkriffizgkkhvb NEW_REF=<new-ref>
# No postgres password needed: a temporary login from the Management API works (5 min TTL, needs a Supabase access token).
# The script runs SET ROLE postgres on every connection, which this login is allowed to do.
login=$(curl -s -X POST -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" -H 'Content-Type: application/json' \
  -d '{"read_only":false}' https://api.supabase.com/v1/projects/$OLD_REF/cli/login-role)
OLD_USER=$(echo "$login" | jq -r .role).$OLD_REF OLD_PW=$(echo "$login" | jq -r .password)
export OLD_DB_URL="postgresql://$OLD_USER:$OLD_PW@aws-0-ap-southeast-2.pooler.supabase.com:5432/postgres?sslmode=require"
export NEW_DB_URL='postgresql://postgres.<new-ref>:<new-pw>@<london-pooler-host>:5432/postgres?sslmode=require'
bash scripts/hosting-migration/copy-database.sh
```

The script prints row counts old → new. Every line must match (no `MISMATCH`) and "occurrences left of the old ref" must be 0.

```bash
export OLD_SUPABASE_URL=https://kdcberzkriffizgkkhvb.supabase.co OLD_SERVICE_KEY=<old service key>
export NEW_SUPABASE_URL=https://<new-ref>.supabase.co          NEW_SERVICE_KEY=<new service key>
node scripts/hosting-migration/copy-storage.mjs
```

Must end with `failed 0`. Unset the variables afterwards (`unset OLD_DB_URL NEW_DB_URL OLD_SERVICE_KEY NEW_SERVICE_KEY`).

### 2.2 Test on the temporary URLs

Admin against the new stack: `https://<hub-project>.vercel.app` (it already points at the new API and Supabase).

- [ ] Log in with your own owner account (copied password works; sessions do not carry over).
- [ ] Dashboard, Quotations, Leads, Visits show the same records as the live hub.
- [ ] Our work: photos load (URLs contain the new ref). Upload one photo, then delete it.
- [ ] Edit a service's text → `https://<website-project>.vercel.app/services/...` shows it within a minute (revalidate webhook).
- [ ] Website on `*.vercel.app`: home, a service page, an area page, Our work, blog: no errors, images load.
- [ ] Quote wizard: submit a test request with your own email → it appears as **New** in Quotations; the API log shows
      the email it would have sent. Reject it afterwards (or delete as spam).
- [ ] Contact form → a Lead appears.
- [ ] Hub "Invite user" works (needs `SUPABASE_SERVICE_ROLE_KEY` + SMTP). Delete the test user.
- [ ] Timings (run 3x, warm): `curl -s -o /dev/null -w '%{time_starttransfer}\n' https://nxtgen-aircon-api.onrender.com/public/v1/faqs`
      should be well under the old API's ~2 s.

Re-running 2.1 resets the new project to a fresh copy, so test data never reaches production.

## Phase 3: the day before

- [ ] DNS provider: set TTL of `@`, `www`, `api` and `hub` records to **300 s** (so the switch and any rollback are quick).
- [ ] Tell Ian (WhatsApp): short maintenance in the evening; don't edit the hub during that hour; he will be asked to
      log in again afterwards with the same password.
- [ ] Rehearsal passed on the latest `main`.

## Phase 4: cutover (evening, ~45 min)

Write down the start time in UTC as **T0**. Anything submitted on the old stack after T0 is caught up in step 7.

1. **Final copy**: run phase 2.1 again (database, then storage).
2. **API, final settings** (`nxtgen-aircon-api` → Environment): set `RESEND_API_KEY`,
   `LANDING_REVALIDATE_WEBHOOK=https://nxtgenairconltd.com/api/revalidate`. Save; it redeploys.
3. **Move `api.`**: Render → `nxt-gen` → Settings → Custom Domains → remove `api.nxtgenairconltd.com`.
   `nxtgen-aircon-api` → add `api.nxtgenairconltd.com`. DNS: `api` CNAME → the target Render shows.
   Wait for "Certificate issued". Check: `curl https://api.nxtgenairconltd.com/health`.
4. **Admin hub**: Vercel `nxtgen-hub` env `VITE_API_URL=https://api.nxtgenairconltd.com`, redeploy (re-run CI).
   Render `nxtgen-aircon-admin` → remove the custom domain `hub.nxtgenairconltd.com`. Vercel `nxtgen-hub` → Domains → add it.
   DNS: `hub` record → the value Vercel shows. Wait until Vercel shows it as valid.
5. **Website**: Vercel env `NXTGEN_API_URL` and `NEXT_PUBLIC_NXTGEN_API_URL` = `https://api.nxtgenairconltd.com`,
   redeploy (CI re-run or `npx vercel@latest --prod`). Vercel → Domains: add `nxtgenairconltd.com` and `www.nxtgenairconltd.com`
   (www **redirects 308 to the apex**, as today). Render website service → remove both custom domains.
   DNS: set the apex and `www` records to the values Vercel shows. Wait until Vercel shows both as valid.
6. **Smoke test** on the real domain:
   ```bash
   curl -sI https://nxtgenairconltd.com | grep -i -E 'x-vercel-id|server'   # served by Vercel
   curl -sI https://www.nxtgenairconltd.com | grep -i location               # → https://nxtgenairconltd.com/
   curl -s https://nxtgenairconltd.com/robots.txt                            # still Disallow until phase 7
   curl -s https://api.nxtgenairconltd.com/health
   curl -sI https://hub.nxtgenairconltd.com | grep -i x-vercel-id             # hub served by Vercel
   ```
   Then in a browser: hub login, one real-looking quote with your own email (arrives in **sales@** and your inbox),
   reject it, edit and revert one service sentence (shows on the site within a minute).
7. **Catch-up**: on the **old** project's SQL editor:
   ```sql
   select 'quotation' as kind, id, created_at from public.quotations where created_at >= '<T0>'
   union all select 'lead', id, created_at from public.leads where created_at >= '<T0>'
   order by created_at;
   ```
   Re-enter any rows by hand in the new hub (Leads → Add lead) and tell Ian.

### Rollback (if step 6 fails and can't be fixed in ~15 min)

1. DNS: apex/`www` back to Render (values from your notes), `api` back to `nxt-gen`, `hub` back to `nxtgen-aircon-admin`
   (re-add each custom domain on its Render service). The Render hub still points at the old stack: no rebuild needed.
2. Ian logs in again on the old hub with the same password.
3. Data written to the new project after T0: copy it back with the same script, roles swapped
   (`OLD_*` = London, `NEW_*` = Sydney). **It wipes the target**: only do this if the old project had no new rows
   (run the step 7 query on the old project first).

## Phase 5: watch for a week

- Render `nxtgen-aircon-api` → Metrics/Logs: no restarts, no DB errors; outbox emails sent.
- Vercel → Usage / Logs (both projects): no 5xx; website function region `lhr1`.
- Hub works for Ian and any workers.
- `curl -w '%{time_starttransfer}'` on the home page from a UK location stays fast (no cold start).

## Phase 6: clean up

- [ ] GitHub `production` environment → secret **`SUPABASE_DB_URL`** = `NEW_DB_URL` (owner, Session pooler, IPv4).
      The CI `deploy` job (migrations) works again. Re-run it once to confirm.
- [ ] Backups: secret **`BACKUP_PASSPHRASE`** (`openssl rand -base64 32`, also in the password manager: without it the
      backups can't be opened), variable **`BACKUP_ENABLED=true`**. Run `db-backup` once by hand; an artifact appears.
- [ ] Render: suspend, then delete, `nxt-gen`, `nxtgen-aircon-website` and `nxtgen-aircon-admin`. Remove the website and
      admin services from `render.yaml` (only `nxtgen-aircon-api` stays).
- [ ] Supabase redirect URLs: remove the `<hub-project>.vercel.app` entries if you don't use that address.
- [ ] Old Supabase project: pause it now, delete it after 30 days (keep it as a fallback until then).
- [ ] DNS TTLs back to normal (3600 s).
- [ ] Docs: root `README.md` hosting line, `platform/docs/ARCHITECTURE.md`, mark this runbook **done**.

## Phase 7: SEO go-live (separate change, after the site content is approved)

1. Replace placeholders Google would index: the street address in Site settings (or mark the business as a
   service-area business with no public address), empty social links (`g.page/`, `facebook.com/`), opening hours.
2. Vercel env `NXTGEN_ALLOW_INDEXING=true`, redeploy. Check `robots.txt` shows `Allow: /` and the sitemap URL.
3. Google Search Console: add the domain property (DNS TXT), submit `https://nxtgenairconltd.com/sitemap.xml`.
4. Google Business Profile: website link `https://nxtgenairconltd.com`, the same name, phone and area as the site.

## Backups: restoring one

Artifacts: GitHub → Actions → `db-backup` → a run → `nxtgen-db-<timestamp>` (kept 30 days).

```bash
gpg --pinentry-mode loopback --decrypt nxtgen-db-<stamp>.tar.gz.gpg | tar -xzf -          # asks for BACKUP_PASSPHRASE → app.dump, auth.sql
docker run --rm -i postgres:17-alpine pg_restore --data-only --no-owner -f - < app.dump > app.sql
```

Restore into a project that has all migrations applied (`supabase db push`), wiping its data first. Use the same wrapper
as `copy-database.sh` steps 4–5: delete `auth.users`, truncate `public`/`app`/`sales_archive` in replica mode, then
load `auth.sql` + `app.sql` inside `begin; set local session_replication_role = replica; … commit;`.
Photos are not in the backup. They stay in Supabase Storage.

## Later: when the client pays

- Vercel projects (website and hub) → transfer to a Pro team ($20/mo): removes the non-commercial restriction, adds team access.
- Supabase Pro ($25/mo): daily backups with point-in-time restore, no pausing.
- Both are dashboard changes. Nothing in this repo changes.
