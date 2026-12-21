# Question bank: Pair of linear equations in two variables

Builds the question bank for this chapter from the source files, so anyone can re-run it and get the same result.

## Run

```
brew install poppler          # once, for pdftotext (macOS)
python3 scripts/question-bank/build.py
```

Output: `scripts/question-bank/out/question-bank.json` and `question-bank.csv`.

## Sources it reads

| Source | File |
|---|---|
| NCERT Mathematics Class 10, Chapter 3 (Reprint 2026–27) | `scripts/source-notes/pdfs/jemh103.pdf` |
| NCERT Ganita Manjari Grade 9 Part II, Chapter 13 | `scripts/source-notes/pdfs/iemh205.pdf` |
| Khan Academy captures | `scripts/ka-import/exports/…` |

## How a question's wording is taken

- **NCERT:** `ncert_items.py` names each question by two phrases copied from the book: where it starts and where the next item begins. The script cuts the book text between them. If a phrase is missing, the script stops and says which one.
- **Where the PDF loses symbols** (stacked fractions, square roots, equations set in two columns, decorative first letters), the wording is typed from the page image instead. Those rows say so in the "Text note" column, with the page number.
- **Khan Academy:** the text comes from the "Problem" block of the saved page, and the maths is rebuilt from the page's own maths markup. The scraper saves only the first question Khan shows on each exercise, and no hints.

## Steps to solve

- NCERT worked examples: the book's own solution, line by line.
- NCERT exercises and Khan questions: the sources give no solution, so the steps are written by us. The "Steps written by" column says which.

## Checks

For every question with one answer, the script substitutes the answer back into both equations and stops if it does not fit.

## Not yet included

- CBSE sample paper 2026–27 and past board papers: add the official PDFs with their marking schemes to `scripts/source-notes/pdfs/`.
- PW questions: only summaries of the PW pages were saved, so they are left out until the exact text is available.
- Ganita Manjari questions that repeat a Class 10 question with the same numbers are listed once, with "Also in Ganita Manjari …" in the source.
- Left out on purpose: the stool question (needs the book's picture), the cyclic-quadrilateral question (geometry), the second robot question (the book's wording allows more than one reading).
