# Content Garage

Open `/admin/garage` in the CMS admin. The new workspace uses `prodigy_cms` on the existing MongoDB connection. Override with `CONTENT_GARAGE_DB_NAME`; it must differ from the existing `DB_NAME` (default `prodigy`). Existing application collections and content files are not edited.

## Run locally

```sh
cd cms/packages/backend
pnpm dev
```

In another terminal:

```sh
cd cms/packages/admin
pnpm dev
```

The backend defaults to port 32001; the admin defaults to 32003. If a port is occupied, Vite prints the next available port. Production builds are served by the backend at `/admin/garage`.

## Author a progression

Navigation is page-based with React routes and top-right breadcrumbs:

- `/admin/garage` — objectives.
- `/admin/garage/objectives/:objectiveId` — progressions for the objective.
- `/admin/garage/objectives/:objectiveId/progressions/:progressionId` — expandable content hierarchy.
- `/admin/garage/objectives/:objectiveId/progressions/:progressionId/nodes/:nodeId` — the selected content workspace.

1. Create an objective, then a progression with its audience.
2. Add grouping items for subjects, units and chapters, then concept items. Choose the parent in the creation form. Details allows advanced hierarchy and prerequisite edits.
3. Open a content item. The progression tree stays on the left with the current node selected. All nodes have Outline and Resources; only leaf concepts have Lesson plans. Concepts cannot contain child nodes.
4. Write the outline in Markdown. Resources has type tabs (Teaching videos, Practice tests, Questions, Models, Notes and other types) with counts and URL-persisted filtering. Resources can be created here or selected from the reusable library. Linking automatically adds a resource to the shared concept pool as needed; authors do not have to switch between separate node/concept screens.
5. Open a supported phase in Lesson plans to create or edit it. Details contains supported phase configuration.
6. Notes use Markdown; questions use JSON. Edit/Preview/Split controls are available in the editor, with wrapped text.
7. Save with the button or Cmd/Ctrl+S. Browser recovery copies preserve unsaved text. Recover draft restores them. Saves reject stale updates from another editor.
8. Editor selection and field are in query parameters. Reload and Back restore the routed content. Preview is a document preview, not a tutor session.
9. Export validates and downloads a JSON bundle containing runtime Markdown and JSON files. It never publishes live content.

The example progression has Mathematics → Algebra → Linear equations → concepts. Run `node cms/scripts/seed-garage-demo.mjs` to populate it idempotently. It only writes to `prodigy_cms` and copies canonical files from `cms/content`.

Copy lesson is also available on each progression page. It creates independent draft records; editing them does not modify source files. Import prerequisite lessons as well when plans redirect to them.

## Collections and constraints

The separate database contains `garage_objectives`, `garage_progressions`, `garage_concepts`, `garage_nodes`, `garage_resources`, `garage_plans`. No resource revisions or embeddings are introduced.

Concepts own resource links; nodes select a subset. Prerequisites and hierarchy stay within a progression and cannot cycle. Deletion is blocked while references exist. Phases and plans must agree. Incomplete plan text can be saved; export checks steps, continuation targets, selected questions, unique slugs and redirect destinations.

Resource search currently matches all saved text/metadata in the loaded library. Semantic indexing, file uploads, generated transcripts and AI chat are future work. Brainstorming is a Markdown scratchpad for now.

## Runtime boundary

The current tutor reads files, not this database. Export maps Assess → probe.md / questions/assessing.json; Learn → teach.md / questions/learning.json; Master → mastery.md / questions/mastering.json. Use the unpack script below to materialize the `files` map in a NEW directory for inspection:

```sh
node cms/scripts/unpack-garage.mjs downloaded-bundle.json /tmp/prodigy-content-preview
```

The runtime does not currently load a Get exam ready Markdown plan. Those plans can be authored and saved, but export explicitly rejects them rather than silently ignoring them. Live test-session launch and publishing from CMS drafts are not wired yet. Resources such as notes, theorem text and media metadata travel in the bundle; author their actual use in the plan using the runtime's existing instruction syntax.

This uses the existing CMS admin access boundary. Do not expose its API independently on the public internet without the deployment's admin authentication.

## Verification

```sh
pnpm --dir cms/packages/backend build
node --test cms/packages/backend/dist/garage/validation.test.js
pnpm --dir cms/packages/admin build
cd canvas
GARAGE_URL=http://127.0.0.1:32003/admin/garage PLAYWRIGHT_CHANNEL=chromium pnpm exec playwright test e2e/content-garage.spec.ts
```

The browser test creates its own uniquely named content and removes it in dependency order. It does not edit existing author content.

## Import syllabus tracker data

Import a trusted local `perfect-data.js` (with `syllabus` and `topicDatabase` declarations):

```sh
node cms/scripts/import-syllabus.mjs /path/to/perfect-data.js
node cms/scripts/import-syllabus.mjs /path/to/perfect-data.js --apply
```

The first command is a dry run. The second creates IITJEE → JEE · Classes 11–12 in `prodigy_cms` via `GARAGE_API` (default `http://127.0.0.1:32001/garage`). It preserves subject/unit/chapter order, priorities, grades, and Advanced-only labels. Topic strings become leaf concepts, with duplicate titles within a chapter collapsed. All four authoring phases are enabled; no lessons, prerequisites, or resources are invented. Chapter outlines list their topics. Topic lists absent from the syllabus hierarchy are retained as `unplacedSourceTopics` on the progression for later placement. IDs are deterministic and existing records are skipped, so rerunning cannot overwrite author edits. The source file is unchanged.

## Try a saved lesson with the tutor

Use **Save & try with tutor** in the plan editor. The tutor starts automatically in a new tab without a student code or login. A one-use link, valid for two minutes, grants access only to the saved-plan preview. Preview access lasts eight hours or until the tutor server restarts; launch again from Garage afterward. Each launch creates a fresh test learner and starts directly at Assess, Learn, or Master; Get exam ready is not supported yet.

Preview sessions capture all valid saved plans and selected questions for the chapter and its referenced prerequisites. They start at the selected phase, follow normal phase transitions and prerequisite return points, and offer Continue to the next eligible concept. Edits made afterward apply to the next preview. The snapshot is stored with sessions across phase changes and prerequisite hops. Missing plans produce an unavailable message; they do not fall back to older exported files. Legacy redirect slugs are resolved to Garage node IDs at runtime. Normal learning also loads saved Garage plans and continues through actively assigned topics within the subject.

Local admin previews open the tutor on port 32000. For hosted environments, configure the admin build’s `VITE_TUTOR_URL` with the tutor application URL. No authentication credentials are passed in the URL.

### Try a lesson on a phone or tablet

Keep the Canvas dev server (32000), CMS, tutor agent and learning progression running. With `cloudflared` installed, run these commands from the repository root.

```sh
cd canvas
npm run device:preview
```

Wait for **Ready**, then click **Try on device** in the local Garage plan editor. This saves the plan and shows a reusable QR code. Scan it with any internet-connected device, tap **Start lesson** and allow microphone access for voice replies. Rotate manually if the browser cannot lock landscape orientation.

Each scan starts a new test session with the latest saved plan. If a change introduces new missing-plan warnings, review them in **Try on device**. The link stays valid while the tunnel runs. Restarting the tunnel changes its address and requires a new code.

The local proxy on 32008 forwards live Canvas modules, lesson assets and tutor HTTP and WebSocket requests through a temporary Cloudflare Quick Tunnel. Garage on localhost port 32001 or 32006 registers plans through a separate loopback listener on 32009. Anyone with the QR can run the selected plan. The tunnel also serves frontend source modules. Keep the link private and stop the command with Ctrl+C when finished.
