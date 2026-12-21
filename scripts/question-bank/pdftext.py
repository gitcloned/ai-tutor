"""Turn an NCERT chapter PDF into one clean string per page, so questions can be cut out by quoted phrases.

Needs poppler's `pdftotext` (macOS: `brew install poppler`).
"""
import re
import subprocess

# Running headers and footers printed on every page; they are not part of any question.
NOISE = [
    r"^PAIR OF LINEAR EQUATIONS IN TWO VARIABLES$",
    r"^MATHEMATICS$",
    r"^Reprint 2026-27$",
    r"^\d{1,3}$",
    r"^Ch-13 Two variables, One Line\.indd.*$",
    r"^\d{1,3}\s+Ganita Manjari \| Grade 9 \| Part II$",
    r"^Ganita Manjari \| Grade 9 \| Part II$",
    r"^Two Variables, One Line\s+\d{1,3}$",
    r"^Two Variables, One Line$",
    r"^\d{2}-\d{2}-\d{4} \d{1,2}:\d{2}:\d{2} [AP]M$",   # print timestamp in the Grade 9 footer
]


def page_count(pdf):
    out = subprocess.run(["pdfinfo", pdf], capture_output=True, text=True, check=True).stdout
    return int(re.search(r"Pages:\s+(\d+)", out).group(1))


def clean(text):
    text = re.sub(r"[\x00-\x08\x0b-\x1f]", "", text)   # hidden control characters in headings
    lines = []
    for line in text.splitlines():
        s = line.strip()
        if not s or any(re.match(p, s) for p in NOISE):
            continue
        lines.append(s)
    s = " ".join(lines)
    s = s.replace("`", "₹")            # the Class 10 book's rupee sign comes out as a backtick
    s = re.sub(r"₹\s+(?=\d)", "₹", s)   # "₹ 50" -> "₹50"
    s = re.sub(r"\s+", " ", s)
    return s.strip()


def pages(pdf):
    """List of (pdf_page_number, clean_text)."""
    result = []
    for p in range(1, page_count(pdf) + 1):
        raw = subprocess.run(["pdftotext", "-f", str(p), "-l", str(p), pdf, "-"],
                             capture_output=True, text=True, check=True).stdout
        result.append((p, clean(raw)))
    return result
