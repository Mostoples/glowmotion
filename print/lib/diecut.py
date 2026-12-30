"""Raster-assisted die-cut contours + real spot-colour (Separation) layers via pikepdf."""
import io, os
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
import cv2, numpy as np
from PIL import Image
from art import svg

def rasterise(page, markup, wpx, hpx):
    page.set_viewport_size({"width": int(wpx), "height": int(hpx)})
    page.set_content(f'<style>html,body{{margin:0;background:transparent}}svg{{display:block;width:{wpx}px;height:{hpx}px}}</style>{markup}')
    return Image.open(io.BytesIO(page.screenshot(omit_background=True))).convert("RGBA")

def contour(page, body, w, h, mm, border=2.4, ppm=20, close=2.2):
    """returns path 'd' in viewBox units for the border outline + padded viewBox"""
    u = w / mm; pad = (border + 1.2) * u                   # units per mm
    vb = (-pad, -pad, w + 2 * pad, h + 2 * pad); s = ppm / u
    im = rasterise(page, svg(" ".join(map(str, vb)), body), round(vb[2] * s), round(vb[3] * s))
    m = (np.array(im)[..., 3] > 60).astype(np.uint8) * 255
    el = lambda r: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))
    b = round(border * ppm); r = round(close * ppm)
    m = cv2.copyMakeBorder(m, r, r, r, r, cv2.BORDER_CONSTANT)
    m = cv2.dilate(m, el(b)); m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, el(r)); m = cv2.morphologyEx(m, cv2.MORPH_OPEN, el(round(1.2 * ppm)))
    m = m[r:-r, r:-r]
    cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    cs = [c for c in cs if cv2.contourArea(c) > (4 * ppm) ** 2]
    assert len(cs) == 1, f"die line splits into {len(cs)} parts"
    c = cs[0][:, 0, :].astype(float); n = len(c)
    k = np.hanning(int(1.1 * ppm) | 1); k /= k.sum(); q = len(k) // 2
    c = np.stack([np.convolve(np.r_[c[-q:, i], c[:, i], c[:q, i]], k, "valid") for i in (0, 1)], 1)
    c = c[np.linspace(0, n, max(60, n // 14), endpoint=False).astype(int)] / s + vb[0]
    N = len(c); d = f"M{c[0][0]:.2f} {c[0][1]:.2f}"          # closed Catmull-Rom -> Bezier
    for i in range(N):
        p0, p1, p2, p3 = c[i - 1], c[i], c[(i + 1) % N], c[(i + 2) % N]
        a, b2 = p1 + (p2 - p0) / 6, p2 - (p3 - p1) / 6
        d += f" C{a[0]:.2f} {a[1]:.2f} {b2[0]:.2f} {b2[1]:.2f} {p2[0]:.2f} {p2[1]:.2f}"
    return d + "Z", vb

def pdf_path(d, sx, sy, tx, ty):
    """M/L/C/Z path string -> PDF operators; (x,y) -> (tx+sx*x, ty+sy*y)"""
    out, cur, op = [], [], None
    for tok in d.replace("M", " M ").replace("C", " C ").replace("L", " L ").replace("Z", " Z ").split():
        if tok in "MCLZ":
            op, cur = tok, []
            if tok == "Z": out.append("h")
            continue
        cur.append(float(tok))
        if len(cur) == {"M": 2, "L": 2, "C": 6}[op]:
            out.append(" ".join(f"{(tx+sx*v) if i%2==0 else (ty+sy*v):.3f}" for i, v in enumerate(cur)) + {"M": " m", "L": " l", "C": " c"}[op]); cur = []
    return "\n".join(out)

def circle(cx, cy, r):
    k = .5523 * r
    return f"M{cx+r} {cy} C{cx+r} {cy+k} {cx+k} {cy+r} {cx} {cy+r} C{cx-k} {cy+r} {cx-r} {cy+k} {cx-r} {cy} C{cx-r} {cy-k} {cx-k} {cy-r} {cx} {cy-r} C{cx+k} {cy-r} {cx+r} {cy-k} {cx+r} {cy}Z"

def add_spots(path, pages):
    """pages: per page a list of dict(spot, cmyk, mode 'S'|'f*', under, paths=[(d, scale_mm, x_mm, y_mm)]).
    Every spot becomes a real Separation colour on its own named layer (OCG), set to overprint."""
    import pikepdf
    from pikepdf import Name, Dictionary, Array
    K = 72 / 25.4
    with pikepdf.open(path, allow_overwriting_input=True) as pdf:
        ocgs = {}
        for pg, items in zip(pdf.pages, pages):
            top = float(pg.mediabox[3]); res = pg.obj.get("/Resources"); 
            if res is None: res = pg.obj["/Resources"] = Dictionary()
            for key in ("/ColorSpace", "/Properties", "/ExtGState"):
                if key not in res: res[key] = Dictionary()
            res["/ExtGState"]["/GSop"] = Dictionary(Type=Name.ExtGState, OP=True, op=True, OPM=1)
            lay = {True: "", False: ""}
            for it in items:
                s = it["spot"]
                if s not in ocgs: ocgs[s] = pdf.make_indirect(Dictionary(Type=Name.OCG, Name=pikepdf.String(s)))
                fn = Dictionary(FunctionType=2, Domain=[0, 1], C0=[0, 0, 0, 0], C1=list(it["cmyk"]), N=1)
                res["/ColorSpace"][f"/CS{s}"] = Array([Name.Separation, Name(f"/{s}"), Name.DeviceCMYK, fn]); res["/Properties"][f"/OC{s}"] = ocgs[s]
                body = "\n".join(pdf_path(d, k * K, -k * K, x * K, top - y * K) for d, k, x, y in it["paths"])
                col, scn = ("CS", "SCN") if it["mode"] == "S" else ("cs", "scn")
                lay[bool(it.get("under"))] += f"/OC /OC{s} BDC q /GSop gs /CS{s} {col} 1 {scn} {it.get('w', .25)*K:.3f} w 1 j\n{body}\n{it['mode']}\nQ EMC\n"
            pg.contents_add(pdf.make_stream(lay[True].encode() + b"q\n"), prepend=True)
            pg.contents_add(pdf.make_stream(b"\nQ\n" + lay[False].encode()), prepend=False)
        L = list(ocgs.values())
        if L: pdf.Root["/OCProperties"] = Dictionary(OCGs=Array(L), D=Dictionary(Order=Array(L), ON=Array(L)))
        pdf.save(path)
