import json, html, os, re, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'tools')); import team
from pathlib import Path
from PIL import Image
import qrsvg as _q
from art import *
PRINT = ROOT / "print"; GEN = PRINT / "_gen"; GEN.mkdir(exist_ok=True)
SITE, PLAY = "https://glowmotion-id.web.app", "https://glowmotion-id.web.app/play/"
TITLE = "GlowMotion: A Light Stick Rhythm Exergame with Smartwatch Monitoring and AI Assistant for Relapse Prevention in Schizophrenia"
READY = (ROOT / "3d/renders/V2_READY.txt").exists()
Image.MAX_IMAGE_PIXELS = None

def _static():
    """variable fonts -> static instances, so Chrome embeds real TrueType subsets instead of Type3"""
    css = ""
    for fam, key, ws in (("Unbounded", "display", (600, 700, 800)), ("Plus Jakarta Sans", "body", (400, 500, 600, 700, 800))):
        for w in ws:
            f = GEN / f"{fam.replace(' ', '')}-{w}.ttf"
            if not f.exists():
                t = instantiateVariableFont(TTFont(ROOT / "brand/fonts" / {"display": "Unbounded.ttf", "body": "PlusJakartaSans.ttf"}[key]), {"wght": w})
                n = f"{fam.replace(' ', '')}-{w}"
                for r in t["name"].names:
                    if r.nameID in (1, 4, 6, 16): r.string = n
                t.save(f)
            css += f'@font-face{{font-family:"{fam}";src:url({f.as_uri()});font-weight:{w}}}\n'
    return css
FONTCSS = _static() + f""":root{{--ink:{INK};--ink2:{INK2};--vio:{VIO};--vio2:#5A3BE0;--mag:{MAG};--mag2:#C81E78;--amb:{AMB};--cya:{CYA};--cya2:#0B7A99;--paper:{PAPER};--mist:{MIST};--mut:#4A4468;
--glow:linear-gradient(100deg,{CYA},{VIO} 42%,{MAG} 80%,{AMB});--glowd:linear-gradient(95deg,#1593B8,#5A3BE0 40%,#D42A84 85%)}}
*{{box-sizing:border-box;margin:0;padding:0}}html{{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
body{{font-family:"Plus Jakarta Sans";color:var(--ink);font-feature-settings:"tnum" 0}}.d{{font-family:Unbounded}}
.ph{{background:#FFE9B0;color:#4A2E00;border:.35mm dashed #B87400;border-radius:1.2mm;padding:0 .3em;font-weight:700;white-space:nowrap}}
svg{{display:block}}sup{{font-size:.62em;line-height:0;font-weight:700}}"""

STAND = {"stick_hero": ("-75 -345 160 375", lambda: docked()), "watch": ("-30 -56 62 112", lambda: watch()),
         "system": ("-75 -345 260 380", lambda: docked() + G(watch(), "translate(125 -45) scale(1.35)")),
         "glimo_hero": ("-20 -20 720 760", lambda: glimo()), "glimo_turn": ("-20 -20 720 760", lambda: glimo()),
         "keychain": ("-20 -20 720 760", lambda: glimo()), "stick_exploded": ("-75 -345 160 375", lambda: docked())}
used = {}
def pic(name, style="", vector=False, crop=None, maxpx=3200):
    """final 3D render if the v2 set is ready, otherwise the vector stand-in of the same object"""
    src = ROOT / f"3d/renders/{name}.png"
    if READY and src.exists() and not vector:
        out = GEN / f"{name}{'_c' if crop else ''}.png"
        im = Image.open(src).convert("RGBA"); a = im.getchannel("A").point(lambda v: 255 if v > 1 else 0); im = im.crop(a.getbbox())
        if crop: im = im.crop(tuple(int(c * d) for c, d in zip(crop, (im.width, im.height) * 2)))
        if max(im.size) > maxpx: im.thumbnail((maxpx, maxpx), Image.LANCZOS)
        im.save(out); used[name] = im.size
        return f'<img src="{out.as_uri()}" style="{style}" data-r="{name}">'
    vb, f = STAND[name]; used[name] = "vector"
    return svg(vb, f()).replace("<svg", f'<svg style="{style}"', 1)

def qr(data, dark=INK, quiet=2):
    return _q.qr_svg(data, dark, quiet)

DATA = json.loads((ROOT / "figures/data.json").read_text(encoding="utf8")) if (ROOT / "figures/data.json").exists() else None

def grad_title(txt, size, h, w, stops=((0, "#7DEBFF"), (.45, "#B9A6FF"), (1, "#FF8CC6")), wght=800, track=-.03, anchor="middle"):
    """gradient headline as outlines, mm box; size in mm"""
    i, d = lin(list(stops), x1=0, y1=0, x2=w, y2=0, units='gradientUnits="userSpaceOnUse"')
    x = {"middle": w / 2, "start": 0}[anchor]
    return f'<svg viewBox="0 0 {w} {h}" style="width:{w}mm;height:{h}mm;overflow:visible" role="img" aria-label="{txt}"><defs>{d}</defs>' + text(txt, x, h * .5 + size * .36, size, f"url(#{i})", anchor, wght, track=track * size) + "</svg>"

SHOTS_READY = {"auto": (ROOT / "web/app/shots/READY.txt").exists(), "on": True, "off": False}[os.environ.get("APP_SHOTS", "auto")]
def phone(name, w):
    """app screenshot (390x844) in a phone frame, w = outer width in mm"""
    b = w * .035; iw = w - 2 * b; ih = iw * 844 / 390; f = ROOT / f"web/app/shots/{name}.png"
    if SHOTS_READY and f.exists():
        out = GEN / f"shot_{name}.png"; Image.open(f).convert("RGB").save(out); used["shot_" + name] = Image.open(f).size
        inner = f'<img src="{out.as_uri()}" style="width:100%;height:100%;object-fit:cover;display:block">'
    else:
        used["shot_" + name] = "stand-in"; inner = f'<div style="height:100%;background:linear-gradient(#2A1F63,#0A0718);display:flex;align-items:center;justify-content:center"><img src="{(ROOT/"brand/mark-light.svg").as_uri()}" style="width:60%"></div>'
    return f'<div style="width:{w}mm;height:{ih+2*b}mm;padding:{b}mm;border-radius:{w*.15}mm;background:#0B0A13;box-shadow:0 0 0 {w*.008}mm #8A84A8;flex:none"><div style="width:100%;height:100%;border-radius:{w*.12}mm;overflow:hidden">{inner}</div></div>'
