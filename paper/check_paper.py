"""Automated checks on the finished PDF/DOCX: page limit, margins, fonts, TOC, numbers, citations."""
import fitz, json, re, os, sys
from docx import Document
H = os.path.dirname(os.path.abspath(__file__)); p = fitz.open(os.path.join(H, "GlowMotion_Full_Paper.pdf")); bad = 0
def ok(c, m):
    global bad; bad += not c; print("PASS" if c else "FAIL", m)
T = [q.get_text() for q in p]; norm = lambda s: re.sub(r"\s+", " ", s)
ref = next(i for i, t in enumerate(T) if i > 1 and "REFERENCES" in t[:200] and "[1]" in t)
ok(ref <= 12, f"cover to end of Chapter 5 = {ref} pages (limit 12); total {len(p)}")
fonts = {}; out = []
for i, q in enumerate(p):
    ok(abs(q.rect.width - 595.3) < 1.5 and abs(q.rect.height - 841.9) < 1.5, f"p{i+1} A4") if i == 0 else None
    for b in q.get_text("dict")["blocks"]:
        for l in b.get("lines", []):
            for s in l["spans"]:
                if s["text"].strip():
                    fonts[(s["font"], round(s["size"], 1))] = fonts.get((s["font"], round(s["size"], 1)), 0) + len(s["text"])
                    x0, y0, x1, y1 = s["bbox"]
                    if x0 < 113.4 - 1.5 or x1 > 595.3 - 85 + 4 or y0 < 85 - 3 or (y1 > 842 - 85 + 3 and not s["text"].strip().isdigit()): out.append((i + 1, s["text"][:40], [round(v) for v in s["bbox"]]))
print("fonts", fonts); ok(not out, f"all text inside 4/3/3/3 cm margins {out[:5]}")
d = Document(os.path.join(H, "GlowMotion_Full_Paper.docx"))
heads = [(x.style.name, x.text) for x in d.paragraphs if x.style.name.startswith("Heading")]
toc = norm(T[1]); miss = []
for st, h in heads:
    m = re.search(re.escape(h) + r"[ .\t]*(\d+)", toc); pg = next((i + 1 for i, t in enumerate(T) if i > 1 and h in norm(t)), None)
    if not m or int(m[1]) != pg: miss.append((h, m and m[1], pg))
ok(not miss, f"TOC pages match ({len(heads)} headings) {miss}")
body = norm(" ".join(T[2:ref])); seen = []
for m in re.finditer(r"\[([\d,–]+)\]", body):
    for a in m[1].split(","):
        x = [int(v) for v in a.split("–")]; seen += range(x[0], x[-1] + 1)
first = list(dict.fromkeys(seen)); rt = norm(" ".join(T[ref:])); n = len(re.findall(r"\[\d+\] [A-Z]", rt))
ok(first == list(range(1, n + 1)), f"citations all used and first appear in order; {n} references")
D = json.load(open(os.path.join(H, "..", "figures", "data.json"))); vals = []
def walk(o):
    if isinstance(o, dict): [walk(v) for v in o.values()]
    elif isinstance(o, list): [walk(v) for v in o]
    elif isinstance(o, (int, float)) and not isinstance(o, bool): vals.append(o)
walk(D); allow = set()
for v in vals:
    for k in (v, 100 * v): allow |= {f"{abs(k):.{j}f}" for j in (0, 1, 2)} | {f"{abs(k):,.0f}", f"{abs(k):g}"}
LIT = {"1.8": "Idaiani", "81.9": "Robinson", "0.434": "Vogel", "2.12": "Cohen", "71": "Barnett", "0.633": "Yan", "0.647": "Yan", "0.7": "Tanaka", "1.4826": "MAD constant", "3.2": "detector setting", "0.32": "detector setting", "0.50": "chance AUROC"}
a = body.index("ABSTRACT"); ch3 = body.index("3.2 Simulation studies"); ch4 = body.index("CHAPTER 4"); ch45 = body.index("4.5 Proposed pilot")
dec = [x for x in re.findall(r"(?<![\d.,])\d[\d,]*\.\d+", body) if x not in allow and x not in LIT and not re.fullmatch(r"[1-5]\.[1-5]", x)]
ok(not dec, f"every decimal number traces to data.json or a cited source {dec}")
res = re.sub(r"\[[\d,–]+\]|(Figure|Table) \d+\w?|\d\.\d [A-Z]", "", body[ch4:ch45])
ints = sorted({x for x in re.findall(r"(?<![\d.,])\d[\d,]*(?![\d.]*\d)", res) if x.rstrip(",") not in allow}); print("Chapter 4 integers not from data.json (review by eye):", ints)
w = len(body[a + 9:body.index("Keywords")].split()); ok(w <= 350, f"abstract {w} words")
ph = sorted(set(re.findall(r"\[[A-Z][^\]\d]*[^\]]*\]", " ".join(T)))); print("placeholders", ph)
ok(not re.search(r"\{|\}|Error!|\bnan\b|\bNone\b", body), "no template leftovers"); sys.exit(bad)
