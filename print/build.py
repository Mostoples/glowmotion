"""Rebuild every GlowMotion print file.   python print/build.py [--poster] [--brochure] [--stickers] [--keychain] [--check]"""
import math, os, sys
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
from pathlib import Path
APP_SHOTS = "auto"   # SWITCH: "auto" = real app screenshots once web/app/shots/READY.txt exists, "on" = force, "off" = blank phone
os.environ.setdefault("APP_SHOTS", APP_SHOTS)
sys.stdout.reconfigure(encoding="utf-8", errors="replace"); sys.path.insert(0, str(Path(__file__).resolve().parent / "lib"))
from playwright.sync_api import sync_playwright
import common as C
P = C.PRINT; MM = 96 / 25.4

OVER = """()=>{const bad=[];document.querySelectorAll('.p,.panel,#obj').forEach(e=>{const r=e.getBoundingClientRect();
 if(e.scrollHeight>e.clientHeight+2||e.scrollWidth>e.clientWidth+2)bad.push('OVERFLOW '+(e.id||e.className)+' '+e.scrollWidth+'x'+e.scrollHeight+' > '+e.clientWidth+'x'+e.clientHeight);
 const w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){if(!n.textContent.trim())continue;const q=document.createRange();q.selectNodeContents(n);for(const b of q.getClientRects()){
  if(b.left<r.left-1||b.right>r.right+1||b.top<r.top-1||b.bottom>r.bottom+1)bad.push('TEXT OUT '+(e.id||e.className)+': '+n.textContent.trim().slice(0,40))}}});
 // text-on-text collisions
 const T=[];document.querySelectorAll('p,h2,h3,li,.lead,.dev,.tag,.sm,.t').forEach(e=>{if(e.closest('svg'))return;const r=e.getBoundingClientRect();T.push([e,r])});
 for(let i=0;i<T.length;i++)for(let j=i+1;j<T.length;j++){const[a,x]=T[i],[b,y]=T[j];if(a.contains(b)||b.contains(a))continue;const w=Math.min(x.right,y.right)-Math.max(x.left,y.left),h=Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top);
  if(w>3&&h>4)bad.push('COLLIDE '+a.textContent.trim().slice(0,28)+' | '+b.textContent.trim().slice(0,28)+' '+Math.round(h)+'px')}
 return [...new Set(bad)]}"""
MINPT = """()=>{const o={};document.querySelectorAll('body *').forEach(e=>{if([...e.childNodes].some(n=>n.nodeType==3&&n.textContent.trim())&&e.tagName!='STYLE'&&e.tagName!='TITLE'&&e.tagName!='SUP'){let s=parseFloat(getComputedStyle(e).fontSize)*.75;const v=e.closest('svg');if(v){const m=e.getScreenCTM();s=s*m.a}const k=s.toFixed(1);o[k]=(o[k]||e.textContent.trim().slice(0,30))}});return Object.entries(o).sort((a,b)=>a[0]-b[0]).slice(0,4)}"""

def load(b, path, w, h, scale=1):
    pg = b.new_page(viewport={"width": round(w * MM), "height": round(h * MM)}, device_scale_factor=scale)
    pg.goto(path.as_uri()); pg.evaluate("document.fonts.ready"); pg.wait_for_timeout(400); return pg

def exact(path, w, h):
    """Chrome rounds pages to whole px; set the exact trim size"""
    import pikepdf
    with pikepdf.open(path, allow_overwriting_input=True) as d:
        for q in d.pages:
            x0, y0, x1, y1 = map(float, q.mediabox); W, H = w / 25.4 * 72, h / 25.4 * 72
            q.mediabox = [0, y1 - H, W, y1]; q.cropbox = q.mediabox; q.trimbox = q.mediabox
        d.save(path)

def to_pdf(pg, path, w, h):
    """print on an even-pixel page (Chrome shifts content by 1 px on odd or fractional ones), then crop to the exact mm size"""
    W, H = (2 * math.ceil(v * MM / 2) for v in (w, h))
    pg.add_style_tag(content=f"@page{{size:{W}px {H}px !important;margin:0}}")
    pg.pdf(path=str(path), width=f"{W}px", height=f"{H}px", print_background=True); exact(path, w, h)

def poster(b):
    import poster as M
    f = C.GEN / "poster.html"; f.write_text(M.build(), encoding="utf8"); out = P / "poster"; out.mkdir(exist_ok=True)
    pg = load(b, f, 841, 1189)
    for x in pg.evaluate(OVER): print("  !", x)
    print("  smallest text pt:", pg.evaluate(MINPT))
    to_pdf(pg, out / "GlowMotion_Poster_A0.pdf", 841, 1189); pg.close()

def brochure(b):
    import brochure as M
    out = P / "brochure"; out.mkdir(exist_ok=True)
    for bl, w, h, n in ((False, 297, 210, "GlowMotion_Brochure"), (True, 319, 232, "GlowMotion_Brochure_bleed")):
        f = C.GEN / f"{n}.html"; f.write_text(M.build(bl), encoding="utf8"); pg = load(b, f, w, h * 2)
        if not bl:
            for x in pg.evaluate(OVER): print("  !", x)
            print("  smallest text pt:", pg.evaluate(MINPT))
        q = out / f"{n}.pdf"; to_pdf(pg, q, w, h); pg.close()
        if bl:
            import pikepdf
            with pikepdf.open(q, allow_overwriting_input=True) as d:
                for z in d.pages:
                    x0, y0, x1, y1 = map(float, z.mediabox); k = 72 / 25.4
                    z.trimbox = [x0 + 11*k, y0 + 11*k, x1 - 11*k, y1 - 11*k]; z.bleedbox = [x0 + 8*k, y0 + 8*k, x1 - 8*k, y1 - 8*k]
                d.save(q)

CUT = (0, 1, 0, 0)
def html(b, name, body, w, h):
    f = C.GEN / f"{name}.html"
    f.write_text(f'<!doctype html><meta charset="utf-8"><style>{C.FONTCSS}@page{{size:{w}mm {h}mm;margin:0}}.pg{{position:relative;width:{w}mm;height:{h}mm;overflow:hidden;break-after:page}}.pg:last-child{{break-after:auto}}.a{{position:absolute}}</style>{body}', encoding="utf8")
    return load(b, f, w, h)

def shelf(items, W, H, gap):
    """largest common scale whose shelf layout fits W x H; items (key, w, h) in mm"""
    best = None
    import itertools
    for sc in [x / 200 for x in range(200, 60, -1)]:
        rows, row, x = [], [], 0
        for k, w, h in sorted(items, key=lambda t: -t[2]):
            if x + w * sc > W: rows.append(row); row, x = [], 0
            row.append((k, w * sc, h * sc)); x += w * sc + gap
        rows.append(row); th = sum(max(i[2] for i in r) for r in rows) + gap * (len(rows) - 1)
        if th <= H:
            y, pos, ex = 0, {}, (H - th) / max(len(rows) - 1, 1)
            for r in rows:
                rh = max(i[2] for i in r); free = (W - sum(i[1] for i in r)) / max(len(r) - 1, 1); x = 0
                for k, w, h in r: pos[k] = (x, y + (rh - h) / 2); x += w + free
                y += rh + gap + ex
            return sc, pos

def stickers(b):
    import stickers as S, diecut as X, re
    out = P / "stickers"; (out / "png").mkdir(parents=True, exist_ok=True); (out / "svg").mkdir(exist_ok=True); (out / "pdf").mkdir(exist_ok=True)
    pg = b.new_page(); done = {}
    for slug, name, mm, w, h, body in S.build():
        d, vb = X.contour(pg, body, w, h, mm, close=5 if slug.startswith(("07", "09")) else 2.2); u = w / mm; box = " ".join(f"{v:.2f}" for v in vb)
        W, H = vb[2] / u, vb[3] / u; art = f'<g id="White_border"><path d="{d}" fill="#fff"/></g><g id="Artwork">{body}</g>'
        (out / "svg" / f"{slug}.svg").write_text(C.svg(box, art + f'<g id="CutContour"><path d="{d}" fill="none" stroke="#FF00FF" stroke-width="{.25*u:.2f}"/></g>', f"{W:.2f}mm", f"{H:.2f}mm"), encoding="utf8")
        px = 1600 / min(vb[2], vb[3]); im = X.rasterise(pg, C.svg(box, art), round(vb[2] * px), round(vb[3] * px)); im.save(out / "png" / f"{slug}.png")
        g = html(b, slug, f'<div class="pg">{C.svg(box, art).replace("<svg", f"""<svg style="width:{W}mm;height:{H}mm" """, 1)}</div>', round(W, 2), round(H, 2))
        q = out / "pdf" / f"{slug}.pdf"; to_pdf(g, q, round(W, 2), round(H, 2)); g.close()
        X.add_spots(q, [[dict(spot="CutContour", cmyk=CUT, mode="S", paths=[(d, 1 / u, -vb[0] / u, -vb[1] / u)])]])
        done[slug] = (d, vb, u, W, H, art, box)
    pg.close(); print("  designs:", len(done))
    sc, pos = shelf([(k, v[3], v[4]) for k, v in done.items()], 194, 270, 1.5); print("  A4 sheet scale", sc)
    body, cuts = "", []
    for k, (x, y) in pos.items():
        d, vb, u, W, H, art, box = done[k]; x += 8; y += 8
        art = re.sub(r'id="([a-z]+\d*[ab]?)"', lambda m: f'id="{m[1]}_{k}"', re.sub(r'url\(#([^)]+)\)', lambda m: f'url(#{m[1]}_{k})', art))
        body += f'<g transform="translate({x:.4f} {y:.4f}) scale({sc/u:.6f}) translate({-vb[0]:.4f} {-vb[1]:.4f})">{art}</g>'
        cuts.append((d, sc / u, x - vb[0] * sc / u, y - vb[1] * sc / u))
    body = C.svg("0 0 210 297", body).replace("<svg", '<svg class="a" style="left:0;top:0;width:210mm;height:297mm"', 1)
    foot = '<div class="a" style="left:8mm;right:8mm;bottom:6mm;font-size:8pt;font-weight:600;color:#4A4468;display:flex;justify-content:space-between"><span>GlowMotion sticker sheet, A4, print at 100%</span><span>{}</span></div>'
    for n, t in (("cut", "Spot layer: CutContour (do not print)"), ("print", "Artwork only")):
        g = html(b, f"sheet_{n}", f'<div class="pg">{body}{foot.format(t)}</div>', 210, 297); q = out / f"GlowMotion_Stickers_A4_{n}.pdf"; to_pdf(g, q, 210, 297); g.close()
        if n == "cut": X.add_spots(q, [[dict(spot="CutContour", cmyk=CUT, mode="S", paths=cuts)]])

def keychain(b):
    import diecut as X, keychain as Kc
    out = P / "keychain"; out.mkdir(exist_ok=True); Kc.single(b, html, to_pdf, X, out); Kc.gang(b, html, to_pdf, X, out); Kc.pngs(b, X, out)

def mockup(b):
    import keychain as Kc
    Kc.mockup(b, html, P)

def main():
    a = set(sys.argv[1:]); print("app shots:", C.SHOTS_READY, "| v2 renders ready:", C.READY, "| data.json:", bool(C.DATA))
    todo = [n for n in ("poster", "brochure", "stickers", "keychain", "mockup") if not a or f"--{n}" in a]
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--allow-file-access-from-files"])
        for n in todo: print(n); globals()[n](b)
        b.close()
    print("renders used:", C.used)
    import check; n = check.run(); print("ALL CHECKS PASS" if not n else f"{n} CHECK(S) FAILED"); sys.exit(bool(n))
if __name__ == "__main__": main()
