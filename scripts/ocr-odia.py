#!/usr/bin/env python3
"""OCR a legacy-font Odisha board PDF into Unicode Odia chunks with Gemini (through the Prune gateway).

Usage: PRUNE_API_KEY=... python3 scripts/ocr-odia.py <pdf> <id> <class> <subject> <no> "<title>"
Odisha textbook PDFs use a pre-Unicode font, so pdftotext returns garbage; the page images are read instead.
Writes src/content/library-odia.json (appends or replaces by id). The PDF itself is not stored in the repo.
"""
import base64, glob, json, os, pathlib, re, subprocess, sys, tempfile, urllib.request

pdf, cid, cls, subj, no, title = sys.argv[1:7]
OUT = pathlib.Path(__file__).resolve().parent.parent / "src/content/library-odia.json"
tmp = tempfile.mkdtemp()
subprocess.run(["pdftoppm", "-r", "80", "-jpeg", "-jpegopt", "quality=55", pdf, tmp + "/p"], check=True)

def ocr(path):
    b = base64.b64encode(open(path, "rb").read()).decode()
    body = {"model": "gemini-3.5-flash-lite", "max_tokens": 2500, "temperature": 0,
            "messages": [{"role": "user", "content": [
                {"type": "text", "text": "Transcribe the running text of this textbook page into Unicode Odia. Skip page numbers, map labels and table cells. Output only the text."},
                {"type": "image_url", "image_url": {"url": "data:image/jpeg;base64," + b}}]}]}
    r = urllib.request.Request("https://api.withprune.com/v1/chat/completions", json.dumps(body).encode(),
                               {"Authorization": "Bearer " + os.environ["PRUNE_API_KEY"], "Content-Type": "application/json"})
    d = json.load(urllib.request.urlopen(r, timeout=120))
    return "".join(p.get("text", "") for p in d["candidates"][0]["content"]["parts"]) if "candidates" in d else d["choices"][0]["message"]["content"]

text = "\n".join(ocr(p) for p in sorted(glob.glob(tmp + "/p-*.jpg")))
sents = [s.strip() for s in re.split(r"(?<=[।?!])\s+", re.sub(r"\s+", " ", text)) if len(s.split()) >= 3]
chunks, buf = [], ""
for s in sents:
    if buf and len((buf + " " + s).split()) > 30:
        chunks.append(buf); buf = s
    else:
        buf = (buf + " " + s).strip()
if buf: chunks.append(buf)
# drop colophon / copyright lines (mostly Latin) and tiny scraps
chunks = [c for c in chunks if sum("a" <= ch.lower() <= "z" for ch in c) / max(1, len(c)) < 0.15 and len(c.split()) >= 6]
items = json.loads(OUT.read_text()) if OUT.exists() else []
items = [i for i in items if i["id"] != cid]
items.append({"id": cid, "board": "Odisha", "source": "BSE Odisha / SME Dept.", "class": int(cls), "subject": subj, "no": int(no),
              "title": title, "language": "or-IN", "chunks": chunks})
OUT.write_text(json.dumps(items, ensure_ascii=False, indent=1))
print(cid, len(chunks), "chunks")
