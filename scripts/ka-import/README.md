# Khan Academy filesystem scraper

Standalone public-page exporter. No MongoDB, CMS changes, login, saved session cookies, direct internal API calls, or AI mapping. Use only with the necessary content-access/reuse permission; technical access does not grant reuse rights.

## Folder layout

- `scrape-files.mjs` — scraper CLI.
- `scrape-files.test.mjs` — extraction utility tests.
- `exports/` — local exports, ignored by Git. Existing historical JSON exports are preserved in `exports/legacy/`.
- `package.json` and `pnpm-lock.yaml` — Playwright dependency and scripts.

## Run

Dependencies are in this directory's package.json (`playwright`). If needed, run `pnpm install --frozen-lockfile` and `pnpm exec playwright install chromium` here.

From the repository root:

```sh
node scripts/ka-import/scrape-files.mjs \
  https://www.khanacademy.org/science/in-in-class-12th-physics-india/in-in-ray-optics-and-optical-instruments \
  --out scripts/ka-import/exports --images --sample-assessments
```

Accepts a unit or lesson URL. The full resource inventory is discovered first, then linked resources are visited sequentially. `--limit 5` tests one resource of each available type; it does not limit discovery. `--limit 0` saves only the catalogue. Default output is `scripts/ka-import/exports/`, independent of your current directory.

- `--images`: download supported images from Khan's public CDN, with a URL → local file manifest. Video files are not downloaded.
- `--sample-assessments`: start one anonymous quiz/test question. Exercises naturally show one question. Never claims a complete bank or submits answers.
- `--refresh`: revisit previously captured resources. Otherwise successful captures are reused; failures and partial captures are retried. New options requiring more data trigger recapture.
- Exit codes: 0 successful requested captures, 1 fatal/catalogue error, 2 resource/asset failures. Unavailable transcripts and incomplete question banks are explicit limitations, not necessarily HTTP errors.

## Output

```text
<unit-or-lesson-slug>-<stable-hash>/
  README.md                 Resource index
  inventory.json            Deduplicated resource metadata and source links
  hierarchy.json            Lesson membership, source headings and assessments
  catalog/
    page.json               Structured public DOM extraction
    page.html               Content HTML snapshot
    content.md              Readable text, not an AI-generated outline
  resources/
    video/<slug>-<hash>/
    article/<slug>-<hash>/
    exercise/<slug>-<hash>/
    quiz/<slug>-<hash>/
    unit-test/<slug>-<hash>/
      metadata.json         Source, fetch date, status, options and limitations
      page.json             Text, headings, links, images, MathML, YouTube URLs
      page.html             Preserves math/diagram structure; not an interactive player
      content.md            Readable extracted page text
      transcript.txt        Only if transcript text was captured
      assets/               Downloaded images, mapped in metadata.json
  runs/<timestamp>.json     Per-run results, errors and unvisited count
```

Resources are stored once and referenced by hierarchy.json. Filenames are deterministic and hash-qualified. Repeated resource links with alternate lesson paths or tracking parameters are deduplicated by type and source slug within the selected scope. Source snippets may include navigation; originals are retained for review. Image references in the snapshot remain source URLs; metadata.json maps them to local copies.

## Honest extraction boundaries

- Video descriptions, durations (in page text), attribution and YouTube links can be available. Transcript availability varies; missing text is marked `unavailable`.
- Exercise/quiz/test questions are **single visible samples**, not exhaustive question banks. Answers, hints and solutions are not verified or inferred. Refresh may obtain a different sample.
- HTML/MathML and images are retained because plain text is insufficient for math questions. Rendering interactive Khan widgets elsewhere is not implemented.
- No conceptual analysis, coverage matching or lesson-plan generation is performed.
- A browser/site challenge or HTTP error is recorded; the scraper does not bypass it.
- Resource snapshots are current captures; run logs are historical, but this is not a content revision system.

## Checks

```sh
node --test scripts/ka-import/scrape-files.test.mjs
```
