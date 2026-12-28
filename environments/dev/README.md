# Prodigy dev deployment

Run commands from the repository root. The target is Ubuntu on AWS at `10.0.65.166` with the public origin `https://dev-prodigy.leadschool.in`. Application releases, Garage content changes and student data repairs are separate operations.

## 1. Prepare and inspect from the workstation

Use an owner-only SSH key supplied by DevOps. Keep it outside Git. Set `DEV_SSH_KEY` if the key is outside `environments/dev/ashish-prodigy-dev-server`. Use `DEV_HOST` and `DEV_USER` for a different host or account. Verify the host fingerprint with DevOps before adding a new host to known_hosts.

```bash
bash environments/dev/preflight.sh audit
bash environments/dev/preflight.sh databases
CANVAS_URL=http://127.0.0.1:32000 bash environments/dev/preflight.sh devices
```

- **audit** shows the local revision and pending changes, public key fingerprint, remote tool versions, disk space, checkout status for `~/prodigy` and PM2 processes. It exits nonzero for uncommitted local files. Review any remote edits before updating. A reachable SSH port does not establish login access. For a public key rejection check the username, host and fingerprint with DevOps.
- **databases** runs on the machine where invoked. It reads collection counts using the installed CMS backend driver. Export the target service's `MONGO_URL`, `DB_NAME` and `CONTENT_GARAGE_DB_NAME` first if using non-default settings. Defaults are loopback MongoDB, `prodigy` and `prodigy_cms`. The command does not load dotenv files. Missing or empty required Garage collections need investigation.
- **devices** requires Canvas dependencies, Chrome and a running app. It uses Playwright with fixture identities and mocked tutor traffic. Run it again against dev after deployment.

Review `git status --short --untracked-files=all`. Include imported mobile fonts, illustrations, teacher sprites and new TypeScript modules. Record the exact release commit. Check the build from a clean checkout using the project lockfiles. Canvas Vite requires Node 20.19+ on 20.x or Node 22.12+. Use Node 22.12+ for new installations.

## 2. Preserve dev state before changes

On the server, record the deployed commit, PM2 process list and nginx configuration. Check available space. Preserve `agent/.env`, Canvas environment files, PM2 configuration, `agent/data/notebooks`, uploaded media and the existing ERP `CODE_ENCRYPTION_KEY` or `cms/packages/erp/.local/code-key`. Keep secrets and backups in restricted storage outside the checkout. Replacing the key can prevent existing student codes from being decrypted.

Drain active sessions and stop writes during the backup and data cutover. Confirm the database settings above match PM2. Run **on the dev host** with MongoDB Database Tools installed.

```bash
bash environments/dev/preflight.sh databases
bash environments/dev/db-sync.sh backup
```

The backup command creates two compressed MongoDB archives and a checksum file in an ignored `environments/dev/dumps/backup-*` directory on that host. Copy the directory to protected storage. Run `sha256sum -c SHA256SUMS` inside the copy on Ubuntu and test both archives with `mongorestore --gzip --archive=...` against an isolated empty MongoDB instance. Compare counts. Separate dumps need a quiet write window for consistency.

### Database decisions

- **Code-only release** — keep both databases. The optional ERP student learningRoute and LP journey topic route fields allow existing documents. Old students may still require individual assignment.
- **Content release** — compare Garage objectives, progressions, nodes, concepts, plans, teachers, resources and referenced assets by ID. Resolve conflicts before importing reviewed changes. Preserve dev-only records and exclude preview tickets. Check legacy dependencies in the application database. No automatic selective merge is provided.
- **Legacy migrations** — run the following dry run with explicit target settings. Check each proposed change before selecting a step and adding `--write`. This script handles subjects, journeys, nodes and sessions. It does not import Garage content.

```bash
(cd cms/packages/backend && node ../../scripts/migrate.mjs)
```

Use `cms/scripts/migrate-lp-slugs-to-uuids.mjs` only for confirmed legacy identifiers. It targets hardcoded database names. Use `cms/scripts/backfill-student-home.mjs` only for an identified legacy student, with its own backup. Never reset students as part of an application release.

**Legacy full replacement** is destructive. `db-sync.sh dump` makes a single local database dump. `upload` selects the newest matching single-database archive, and `all` dumps first. Both restore to MongoDB on the SSH host's loopback port 27017 using `--drop` and require `CONFIRM_RESTORE` equal to the exact host/database pair. They replace matching collections and can leave unrelated collections behind. They do not read the two-database backup directory. Running the script without a mode prints help.

## 3. Apply the release on Ubuntu

Check out the reviewed commit after preserving local changes. Reuse the server's environment and keys. Verify Gemini credentials, Firebase project, matching LP service credentials, MongoDB names, public API origins and `VITE_TLDRAW_LICENSE_KEY` for the dev domain. Check that port 32003 is free or already managed as model-resources.

```bash
bash environments/dev/setup.sh install
bash environments/dev/setup.sh health
```

Install is a full bootstrap. It installs dependencies, builds the services and UI, writes nginx and PM2 configuration and restarts services. Review custom nginx changes and TLS termination before invoking it. Check `sudo nginx -t` and `pm2 status`. Run `bash environments/dev/setup.sh ssl` only when configuring TLS. Preserve the ALB listener and WebSocket forwarding for `/ws`.

| PM2 service | Port | Check |
|---|---:|---|
| canvas | 32000 | /login |
| cms-backend | 32001 | /health and /admin/garage |
| lp-server | 32002 | /health |
| model-resources | 32003 | /interactive-models/catalog.json |
| agent-server | 32004 | /health and authenticated session socket |
| erp-server | 32005 | /health with MongoDB connected |

### LP Admin and Content Garage access

The hosted [LP Admin](https://dev-prodigy.leadschool.in/lp-admin) and Content Garage share the same Basic Auth accounts. Every account can view student access codes, learning records and session media, and delete students. Issue accounts only to staff authorised for both portals. Keep ports 32001, 32002 and 32005 private. Direct backend connections bypass nginx.

When upgrading an existing site, back up the site and route include. Remove the old LP Admin, admin.css and /api/lp/ location blocks from the site and install the updated route include below. Retain the existing password file. After reload, run `bash environments/dev/check-external.sh` and check both portals with the same staff login. Student home and next-lesson requests keep their normal bearer authentication.

### Content Garage and device previews

**Local development** — Leave `VITE_GARAGE_PREVIEW_ORIGIN` unset. Open `http://localhost:32001/admin/garage` with the local admin build or use the admin dev server. Desktop previews open local Canvas on 32000 by default. For **Try on device**, run `pnpm run device:preview` from `canvas/` and keep it running. Garage discovers the local Cloudflare bridge on 32009. This flow uses local data.

**Hosted dev** — Open `https://dev-prodigy.leadschool.in/admin/garage`. The editor requires a separate author account. The dev build uses the same HTTPS Canvas origin even if an author accesses the CMS through a private IP or SSH tunnel. Keep port 32001 private because direct access bypasses nginx authentication. No Cloudflare process is needed.

1. Confirm the load balancer redirects HTTP to HTTPS and forwards the existing paths and WebSocket upgrades. Keep the internal CMS URL for agent, LP and ERP. Back up the active nginx site and current application release.
2. On Ubuntu, install `apache2-utils` if needed. Create the first author interactively with the following commands. Replace `author` with a personal account name. **Omit `-c` for subsequent users** to preserve the password file.

   ```sh
   sudo htpasswd -cB /etc/nginx/prodigy-garage.htpasswd author
   sudo chown root:www-data /etc/nginx/prodigy-garage.htpasswd
   sudo chmod 640 /etc/nginx/prodigy-garage.htpasswd
   ```

3. From the release root run `(cd cms && VITE_GARAGE_PREVIEW_ORIGIN=https://dev-prodigy.leadschool.in pnpm build)`. This is a build-time value. Deploy the admin bundle and matching CMS backend together, then restart the CMS process from the correct release. The existing preview ticket collection and TTL index are reused. No data sync or migration is needed.
4. Full bootstrap installs the route include automatically. For an existing site, run `sudo install -m 644 environments/dev/garage.nginx.conf /etc/nginx/prodigy-garage.routes`. Replace the old Garage-specific location in the active server block with `include /etc/nginx/prodigy-garage.routes;` before the general CMS proxy. Preserve other routes. Run `sudo nginx -t && sudo systemctl reload nginx`.
5. In a private browser, verify that `/admin/garage` and `/api/garage/workspace` require authentication, `/api/cms/garage/workspace` is forbidden, and `/api/cms/garage/learning-objectives` remains available. Sign in as an author and open a saved lesson plan. Test desktop launch and scan the same QR on a phone and tablet. Confirm each starts a separate test learner without an author login. Verify teacher audio, drawing and touch input on both.

Anyone with a hosted QR link can launch the latest saved version of that plan for 15 minutes. New warnings require review in Garage. **New QR code** creates another link and the preceding link stays valid until its own expiry. Desktop tickets retain their two-minute, single-use snapshot behavior. Avoid logging or sharing QR links.

## 4. Verify the deployed app from the workstation

```bash
bash environments/dev/preflight.sh verify
bash environments/dev/preflight.sh devices
```

Both default to the dev origin. Override with `DEV_URL` for staging. Clear any local `CANVAS_URL` override first. Verify checks login HTML, four JSON health responses, model catalog and both Board assessment entries. For DNS and TLS diagnosis use `bash environments/dev/check-external.sh`.

Test on a physical phone and tablet with dedicated dev accounts. Record browser, orientation, release revision and outcome.

1. Create Grade 9 and Grade 10 test students. Check the assigned first assessment and student code login.
2. Start each lesson and confirm the tutor, audio, drawing and WebSocket connection. Leave and resume the same notebook.
3. On phone, switch Graph → Working, plot a point and check camera restoration. On tablet check pinned graph, handwriting space, rotation and touch answers.
4. Play the actual YouTube video. Leave the visible lesson idle past the normal screen timeout, then check that leaving the lesson permits normal screen sleep.
5. Check one existing dev profile for preserved progress. Verify desktop and Garage still work.

If Firebase Hosting is also in scope, run `bash environments/dev/deploy-firebase.sh` from the authenticated workstation after backend checks. It supplies the API and socket origins to the Firebase build hook. Repeat student checks on that origin.

## 5. Roll back

If login, progression, lesson launch or saved work regresses, stop new sessions. Restore the previous application release and saved configuration, validate nginx and restart the previous PM2 services. Stop newly introduced processes absent from the old release. For a code-only rollback keep student data. For a data rollback reconcile any writes since the backup and restore only affected collections from the verified backup. Repeat health, device and existing-profile checks before reopening access.
