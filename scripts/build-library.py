#!/usr/bin/env python3
"""Turn downloaded NCERT chapter PDFs into src/content/library.json (reading chunks).

Usage: python3 scripts/build-library.py <folder with the PDFs>
The PDFs are NOT stored in the repo, only the extracted text (NCERT: free for educational use with acknowledgement).
"""
import json, re, subprocess, sys, pathlib

SRC = pathlib.Path(sys.argv[1])
OUT = pathlib.Path(__file__).resolve().parent.parent / "src/content/library.json"

CH = [  # file stem, class, subject, chapter no, title
    ("gesc101", 7, "Science", 1, "Nutrition in Plants"),
    ("gesc102", 7, "Science", 2, "Nutrition in Animals"),
    ("gesc103", 7, "Science", 3, "Fibre to Fabric"),
    ("hesc101", 8, "Science", 1, "Crop Production and Management"),
    ("hesc102", 8, "Science", 2, "Microorganisms: Friend and Foe"),
    ("hesc103", 8, "Science", 3, "Synthetic Fibres and Plastics"),
    ("iesc101", 9, "Science", 1, "Entering the World of Secondary Science"),
    ("jesc101", 10, "Science", 1, "Chemical Reactions and Equations"),
    ("jesc102", 10, "Science", 2, "Acids, Bases and Salts"),
    ("jesc103", 10, "Science", 3, "Metals and Non-metals"),
]

def clean_paragraphs(text: str):
    lines = [l.rstrip() for l in text.replace("\f", "\n\n").split("\n")]
    # re-attach drop caps: "P" / "aheli" -> "Paheli"
    out, i = [], 0
    while i < len(lines):
        l = lines[i].strip()
        if re.fullmatch(r"[A-Z]", l):
            j = i + 1
            while j < len(lines) and (not lines[j].strip() or re.fullmatch(r"\d{1,2}", lines[j].strip())):
                j += 1
            if j < len(lines) and re.match(r"[a-z]", lines[j].strip()):
                out.append(l + lines[j].strip())
                i = j + 1
                continue
        out.append(lines[i])
        i += 1
    paras, cur = [], []
    for l in out:
        s = l.strip()
        if not s:
            if cur:
                paras.append(" ".join(cur)); cur = []
        else:
            cur.append(s)
    if cur:
        paras.append(" ".join(cur))
    keep = []
    for p in paras:
        p = re.sub(r"\s+", " ", p).replace("- ", "-") if False else re.sub(r"\s+", " ", p)
        p = re.sub(r"(\w)- (\w)", r"\1\2", p) if re.search(r"[a-z]- [a-z]", p) else p
        words = p.split()
        if len(words) < 8: continue                      # headings, numbers, labels
        if re.search(r"Reprint|ISBN|Rationalised|Fig\.|Table \d|Activity \d", p) and len(words) < 25: continue
        if sum(c.isalpha() for c in p) / max(1, len(p)) < 0.7: continue   # formulas / tables
        keep.append(p)
    return keep

def chunks(paras, lo=8, hi=34):
    res = []
    for p in paras:
        sents = re.split(r"(?<=[.!?])\s+(?=[A-Z“\"‘'])", p)
        buf = ""
        for s in sents:
            if buf and len((buf + " " + s).split()) > hi:
                res.append(buf); buf = s
            else:
                buf = (buf + " " + s).strip()
        if buf: res.append(buf)
    return [c for c in res if len(c.split()) >= lo]

items = []
for stem, cls, subj, no, title in CH:
    pdf = SRC / f"{stem}.pdf"
    if not pdf.exists():
        print("missing", pdf); continue
    txt = subprocess.run(["pdftotext", str(pdf), "-"], capture_output=True, text=True).stdout
    cs = chunks(clean_paragraphs(txt))[:90]
    if len(cs) < 10:
        print("skipped (scanned or empty):", stem); continue
    cs = [("I" + c if c.startswith("n Class VI you") else c) for c in cs]  # drop cap lost in the PDF
    items.append({"id": f"ncert-{cls}-{subj[:3].lower()}-{no}", "board": "CBSE", "source": "NCERT", "class": cls,
                  "subject": subj, "no": no, "title": title, "language": "en-IN", "chunks": cs})
    print(stem, title, len(cs), "chunks")
OUT.write_text(json.dumps(items, ensure_ascii=False, indent=1))
print("wrote", OUT, OUT.stat().st_size // 1024, "KB")
