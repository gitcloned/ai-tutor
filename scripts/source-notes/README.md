# Source notes (Prodigy authoring research)
Untrusted source material, cached so later sessions read from disk instead of re-fetching. Extracts/paraphrases, not verbatim copies.

**Cache rule:** before fetching any URL, look it up in `manifest.json`. If present, read the cached file. After a new fetch, save the file and add a manifest entry. Khan scrapes reuse `../ka-import/exports/` automatically.

- youtube/  : timestamped video breakdowns (see youtube/README.md)
- web/      : web pages and PDFs (WebFetch extracts)
  - ncert-class9-ganita-manjari-ch13.md : NCERT Class 9 (2026-27) Ch 13 sections, examples, all exercises
  - ncert-class10-ch3.md                 : NCERT Class 10 (2026-27) Ch 3 sections, examples, Ex 3.1–3.3
  - cbse-sqp-2026-27-maths.md            : CBSE SQP 2026-27 Standard + Basic pair-of-equations questions, marking
  - pw-class10-important-questions.md    : PW MIQ page (6 MCQs)
  - pw-class10-notes-ch3.md              : PW notes (outdated syllabus parts flagged)
  - cbse-pyqs-ch3.md                     : past board questions by type (secondary sources, years unverified)
- prodigy/  : notes on Prodigy's own assets
  - diagram-function-graph.md
- Khan captures live in ../ka-import/exports/ (scraper cache).
