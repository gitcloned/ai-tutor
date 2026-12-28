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

For private Garage access, forward the CMS port through SSH and open `http://localhost:32001/admin/garage` on the workstation. Choose a free local port if occupied. Keep admin routes behind appropriate access controls. The local QR development tools on 32008 and 32009 are optional. Phones and tablets can use the dev HTTPS origin directly.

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
