"""Build the question bank for 'Pair of linear equations in two variables'.

Usage (from the repo root):
    python3 scripts/question-bank/build.py

Reads
    scripts/source-notes/pdfs/jemh103.pdf   NCERT Class 10, Chapter 3
    scripts/source-notes/pdfs/iemh205.pdf   NCERT Ganita Manjari Grade 9, Chapter 13
    scripts/ka-import/exports/…             Khan Academy captures
Writes
    scripts/question-bank/out/question-bank.json
    scripts/question-bank/out/question-bank.csv

Stops with an error if any quoted phrase is not found in its source, or if any
stated answer does not solve its pair of equations. Running it again on the same
files gives the same output.
"""
import csv
import json
import os
import re
import sys
from fractions import Fraction as F

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import pdftext                      # noqa: E402
import ncert_items                  # noqa: E402
import khan_items                   # noqa: E402

REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
PDF_DIR = os.environ.get("QB_PDF_DIR", os.path.join(REPO, "scripts", "source-notes", "pdfs"))
KHAN_DIR = os.environ.get("QB_KHAN_DIR", os.path.join(REPO, "scripts", "ka-import", "exports"))
OUT = os.path.join(HERE, "out")

BOOKS = {
    "jemh103": dict(name="NCERT Mathematics Class 10, Ch 3 (Reprint 2026–27)", page_offset=23),
    "iemh205": dict(name="NCERT Ganita Manjari Grade 9 Part II, Ch 13", page_offset=84),
}

errors = []


def frac(v):
    return F(v) if isinstance(v, str) else F(v)


def verify(item):
    c = item.get("check")
    if not c:
        return
    a1, b1, c1, a2, b2, c2, x, y = map(frac, c)
    if a1 * x + b1 * y != c1 or a2 * x + b2 * y != c2:
        errors.append(f"{item['id']}: answer ({x}, {y}) does not solve the pair")
    if a1 * b2 - a2 * b1 == 0:
        errors.append(f"{item['id']}: the pair has no unique solution, but a single answer is stated")


def load_book(code):
    pages = pdftext.pages(os.path.join(PDF_DIR, code + ".pdf"))
    text, starts = "", []
    for p, t in pages:
        starts.append((len(text), p))
        text += t + " "
    return text, starts


def page_of(pos, starts):
    page = starts[0][1]
    for off, p in starts:
        if off <= pos:
            page = p
    return page


def cut(text, start, end, where, from_pos=0):
    i = text.find(start, from_pos)
    if i < 0:
        errors.append(f"{where}: start phrase not found: {start!r}")
        return None, -1
    j = text.find(end, i + len(start))
    if j < 0:
        errors.append(f"{where}: end phrase not found after start: {end!r}")
        return None, -1
    return text[i:j].strip(), i


def tidy(s):
    s = re.sub(r"\s+", " ", s).strip()
    s = re.sub(r"\(\s*(\d)\s*\)\s*$", "", s).strip()      # trailing equation label
    return s


def ncert_rows():
    texts = {c: load_book(c) for c in BOOKS}
    rows = []
    for it in ncert_items.ITEMS:
        verify(it)
        text, starts = texts[it["book"]]
        book = BOOKS[it["book"]]
        stem, pos = cut(text, it["start"], it["end"], it["id"])
        if stem is None:
            continue
        lead_txt = ""
        if "lead" in it:
            lead_txt, _ = cut(text, it["lead"][0], it["lead"][1], it["id"] + " (lead)")
            lead_txt = tidy(lead_txt or "")
        if "restored" in it:
            final = it["restored"]
            note = "Wording typed from the page image: " + it["restored_why"]
        else:
            final = (lead_txt + "\n" if lead_txt else "") + tidy(stem)
            note = "Wording extracted from the PDF."
        pdf_page = page_of(pos, starts)
        printed = pdf_page + book["page_offset"]
        also = ncert_items.ALSO_IN.get(it["id"])
        source = f"{book['name']}, {it['ref']}, page {printed}"
        if also:
            source += f". Also in {also}."
        rows.append(dict(
            id=it["id"], stem=final, subtopic=it["sub"], source=source, rigor=it["rigor"],
            type=it["qtype"], diagram=it["diagram"], steps=it["steps"],
            steps_by="The book's own solution" if it["steps_by"] == "book" else "Written by us (the book gives no solution)",
            exam="Not checked yet (needs the official board papers)", text_note=note))
    return rows


ITALIC = {chr(0x1D44E + i): chr(ord("a") + i) for i in range(26)}            # 𝑎..𝑧 -> a..z
ITALIC.update({chr(0x1D434 + i): chr(ord("A") + i) for i in range(26)})     # 𝐴..𝑍 -> A..Z
ITALIC["\u210e"] = "h"
MML = "{http://www.w3.org/1998/Math/MathML}"


def plain(s):
    return "".join(ITALIC.get(ch, ch) for ch in s)


def mathml_parts(xml):
    """Return (glyphs, pretty) for one MathML expression from a Khan page.
    glyphs: every symbol in order with no spaces, as the page text shows it.
    pretty: the same maths on one line, e.g. "2x + 3y = −6; 3x − 4y = −12"."""
    import xml.etree.ElementTree as ET
    import html
    xml = re.sub(r"&(?!(?:lt|gt|amp|quot|apos);)[a-zA-Z]+;", lambda m: html.unescape(m.group(0)), xml)
    root = ET.fromstring(xml)
    glyphs = []

    def lin(el):
        tag = el.tag.replace(MML, "")
        kids = list(el)
        if tag in ("mi", "mn", "mtext"):
            t = el.text or ""
            glyphs.append(t)
            return t
        if tag == "mo":
            t = el.text or ""
            glyphs.append(t)
            return {"=": " = ", "+": " + ", "−": " − ", "-": " − ", "≠": " ≠ ", "×": " × "}.get(t, t)
        if tag == "mfrac":
            return "(" + lin(kids[0]) + ")/(" + lin(kids[1]) + ")"
        if tag == "msqrt":
            return "√(" + "".join(lin(k) for k in kids) + ")"
        if tag == "msup":
            return lin(kids[0]) + "^" + lin(kids[1])
        if tag == "mtable":
            rows = ["".join(lin(k) for k in tr) for tr in kids]
            return "; ".join(r.strip() for r in rows if r.strip())
        return "".join(lin(k) for k in kids)

    pretty = lin(root)
    pretty = re.sub(r"\s+", " ", pretty).replace("{", "").strip()
    pretty = re.sub(r"(^|= |; |\()− ", r"\1−", pretty)          # unary minus: "= − 6" -> "= −6"
    return "".join(plain(g) for g in glyphs).replace(" ", ""), pretty


def khan_problem(path):
    """Problem text from a Khan capture, with each maths expression rebuilt from the page's MathML."""
    md = open(os.path.join(path, "content.md"), encoding="utf-8").read()
    page = json.load(open(os.path.join(path, "page.json"), encoding="utf-8"))
    src = re.search(r"Source: (\S+)", md).group(1)
    m = re.search(r"\nProblem\n(.*?)(?:Related content|Report a problem|Use this graph|Enable Forms|Show Calculator)", md, re.S)
    if not m:
        return None, src
    tokens = [t for line in m.group(1).split("\n") for t in line.strip().split(" ") if t and t != "\u200d"]
    tokens = [t for t in tokens if t != "Required"]
    maths = [mathml_parts(x) for x in (page.get("math") or [])]
    out, i, k = [], 0, 0
    while i < len(tokens):
        replaced = False
        for j in range(k, min(len(maths), k + 4)):
            glyphs, pretty = maths[j]
            if not glyphs:
                continue
            acc, n = "", i
            while n < len(tokens) and len(acc) < len(glyphs):
                acc += plain(tokens[n])
                n += 1
            if acc == glyphs:
                out.append(pretty)
                i, k, replaced = n, j + 1, True
                break
        if not replaced:
            out.append(tokens[i])
            i += 1
    s = " ".join(out)
    s = re.sub(r" ([.,?])", r"\1", s)
    if "Choose" in s:                                      # one option per line
        head, opts = s.split("Choose", 1)
        opts = re.sub(r"^( \d answers?:) A ", r"\1\nA. ", opts)
        opts = re.sub(r" ([B-D]) (?=\S)", r"\n\1. ", opts)
        s = head.rstrip() + "\nChoose" + opts
    s = re.sub(r" ([a-z]) = ([a-z]) =$", r"\nAnswer: \1 = ___, \2 = ___", s)
    s = re.sub(r" ([a-z]) ([=≠])$", r"\nAnswer: \1 \2 ___", s)
    return plain(s.strip()), src


def khan_rows():
    rows = []
    for it in khan_items.ITEMS:
        verify(it)
        path = os.path.join(KHAN_DIR, it["capture"])
        if not os.path.isdir(path):
            errors.append(f"{it['id']}: capture folder not found: {it['capture']}")
            continue
        stem, src = khan_problem(path)
        if not stem:
            errors.append(f"{it['id']}: no problem text in the capture")
            continue
        rows.append(dict(
            id=it["id"], stem=stem, subtopic=it["sub"],
            source=f"Khan Academy {it['course']}: {it['exercise']}. {src}",
            rigor=it["rigor"], type=it["qtype"], diagram=it["diagram"], steps=it["steps"],
            steps_by="Written by us (Khan's hints are not captured)",
            exam="—",
            text_note="Wording extracted from the Khan capture; maths rebuilt from the page's own maths markup."))
    return rows


ORDER = [ncert_items.FORM, ncert_items.GRAPH, ncert_items.RATIO, ncert_items.SUB, ncert_items.ELIM, ncert_items.WORD]
RIGOR = {"Easy": 0, "Medium": 1, "Hard": 2}


def sort_key(r):
    sub = r["subtopic"]
    for i, o in enumerate(ORDER):
        if sub.startswith(o.split(" (")[0]):
            return (i, RIGOR[r["rigor"]], r["id"])
    return (len(ORDER), RIGOR[r["rigor"]], r["id"])


def main():
    rows = ncert_rows() + khan_rows()
    if errors:
        print("STOPPED. Fix these first:")
        for e in errors:
            print(" -", e)
        sys.exit(1)
    rows.sort(key=sort_key)
    for n, r in enumerate(rows, 1):
        r["no"] = f"Q{n:03d}"
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, "question-bank.json"), "w", encoding="utf-8") as f:
        json.dump(rows, f, ensure_ascii=False, indent=1)
    cols = ["no", "id", "stem", "subtopic", "source", "rigor", "type", "diagram", "steps", "steps_by", "exam", "text_note"]
    with open(os.path.join(OUT, "question-bank.csv"), "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=cols)
        w.writeheader()
        for r in rows:
            w.writerow({k: r[k] for k in cols})
    print(f"{len(rows)} questions written to {OUT}")


if __name__ == "__main__":
    main()
