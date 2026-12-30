"""Page sizes, embedded fonts, QR decoding, previews."""
import gc, fitz, cv2, numpy as np
cv2.setNumThreads(1)
from pathlib import Path
P = Path(__file__).resolve().parents[1]
SPEC = {"poster/GlowMotion_Poster_A0.pdf": (841, 1189, 1, 60), "brochure/GlowMotion_Brochure.pdf": (297, 210, 2, 200), "brochure/GlowMotion_Brochure_bleed.pdf": (319, 232, 2, 120),
        "stickers/GlowMotion_Stickers_A4_cut.pdf": (210, 297, 1, 150), "stickers/GlowMotion_Stickers_A4_print.pdf": (210, 297, 1, 150),
        "keychain/GlowMotion_Keychain_single.pdf": (186, 78, 1, 300), "keychain/GlowMotion_Keychain_A4_gang.pdf": (210, 297, 2, 150)}
QR = {"poster/GlowMotion_Poster_A0.pdf": 2, "brochure/GlowMotion_Brochure.pdf": 2, "brochure/GlowMotion_Brochure_bleed.pdf": 2, "keychain/GlowMotion_Keychain_single.pdf": 1, "keychain/GlowMotion_Keychain_A4_gang.pdf": 1}
def tiles(g, det, want):
    found = set(); H, W = g.shape
    for fr in (.45, .25, .16):
        for sy in np.arange(0, 1, fr / 2):
            for sx in np.arange(0, 1, fr / 2):
                t = g[int(sy*H):int((sy+fr)*H), int(sx*W):int((sx+fr)*W)]
                if min(t.shape) < 80: continue
                try: s, v, *_ = det.detectAndDecodeMulti(t)
                except cv2.error: continue
                found |= {q for q in (v or ()) if q}
                if len(found) >= want: return found
    return found
def numbers():
    """every simulated number printed must be the rounded value in figures/data.json; retired claims must be absent"""
    import json, re
    d = json.loads((P.parent / "figures/data.json").read_text(encoding="utf8")); h, e, L = d["heart_rate_control"], d["early_warning"], d["swing_detection"]["levels"]; q = e["results"]
    t = {k: re.sub(r"\s+", " ", " ".join(p.get_text() for p in fitz.open(P / f))) for k, f in (("poster", "poster/GlowMotion_Poster_A0.pdf"), ("brochure", "brochure/GlowMotion_Brochure.pdf"))}
    z = [f"{h[k]['in_zone_pct']:.0f}%" for k in ("adaptive", "fixed")]
    want = {"poster": z + [f"{h[k]['beta_blocker']['true_hrmax_above85_pct']:.1f}%" for k in ("adaptive", "adaptive_clinician_limit")] + [f"{L[i][m]*100:.1f}%" for i, m in ((0, "precision"), (0, "recall"), (-1, "precision"), (-1, "recall"))]
            + [f"{q['personal']['sensitivity']*100:.0f}%", f"{q['random_alerts']['sensitivity']*100:.0f}%", f"{q['personal']['auroc']:.2f} (" + "–".join(f"{v:.2f}" for v in q['personal']['auroc_ci']) + ")", f"{h['n']:,} virtual", f"{e['n_test']} virtual", f"{h['adaptive']['beta_blocker']['n']} virtual", f"{h['fixed_tempo_bpm']} BPM",
               "81.9%", "2.12×", "27 million", "1 in 300", "1.8 per 1,000", "64–76%", "100 Hz", "10–15 min", "85%", "SIMULATED", "INDONESIA", "INTRODUCTION", "OBJECTIVE/PURPOSE", "METHOD", "DATA & DISCUSSION", "CONCLUSION", "RECOMMENDATION", "REFERENCES"],
            "brochure": z + ["81.9%", "2.12×", "27 million", "1 in 300", "100 Hz", "10–15 min", "220 g", "6 h", "64%", "76%", "85%", "119 ext 8", "0–39", "40–69", "70–100"]}
    bad = 0
    for k, w in want.items():
        flat = re.sub(r"\s", "", t[k]); m = [x for x in w if x.replace(" ", "") not in flat]; r = [x for x in ("7 per 1,000", "predicts relapse", "98%", "ECG") if x in t[k]]; bad += len(m) + len(r)
        print(f"numbers {k}: {len(w)-len(m)}/{len(w)} match", "MISSING" if m else "", m or "", "RETIRED CLAIM" if r else "", r or "")
    return bad

def run():
    det = cv2.QRCodeDetector(); bad = 0
    for f, (w, h, n, dpi) in SPEC.items():
        if not (P / f).exists(): print("MISSING", f); bad += 1; continue
        d = fitz.open(P / f); fonts, codes = set(), set(); ok = len(d) == n
        for i, pg in enumerate(d):
            r = pg.rect; ok &= abs(r.width / 72 * 25.4 - w) < .05 and abs(r.height / 72 * 25.4 - h) < .05
            for x in pg.get_fonts(): fonts.add((x[3].split("+")[-1], "embedded" if x[1] not in ("n/a", "") else "NOT EMBEDDED"))
            px = pg.get_pixmap(dpi=dpi); px.save(str((P / f).with_name(Path(f).stem + (f"_p{i+1}" if n > 1 else "") + "_preview.png")))
            if f in QR and len(codes) < QR[f]:
                g = np.frombuffer(px.samples, np.uint8).reshape(px.h, px.w, px.n)[..., 1].copy(); codes |= tiles(g, det, QR[f])
            del px; gc.collect()
        ok &= len(codes) == QR.get(f, 0) and all(e == "embedded" for _, e in fonts); bad += not ok
        print("OK " if ok else "BAD", f, f"{w}x{h} mm, {len(d)} p, {(P/f).stat().st_size/1e6:.1f} MB | QR {sorted(codes)} | fonts {sorted(x for x, _ in fonts)}")
    return bad + numbers()
