"""Vector artwork for GlowMotion print: v2 GlowStick Controller, dock, watch, Glimo, text-as-outlines."""
import math, itertools
from functools import lru_cache
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

ROOT = Path(__file__).resolve().parents[2]
INK, INK2, VIO, MAG, AMB, CYA, PAPER, MIST = "#0A0718", "#15102B", "#7C5CFF", "#FF4FA3", "#FFC24B", "#4FE3FF", "#F7F5FF", "#B9B2D6"
_n = itertools.count()
def uid(p="g"): return f"{p}{next(_n)}"

# ---------- text as outlines ----------
@lru_cache(None)
def _font(name, wght):
    if name == "myriad":
        p = next(q for q in (Path("C:/Windows/Fonts/MYRIADPRO-BOLD.OTF"), Path.home() / "AppData/Local/Microsoft/Windows/Fonts/MYRIADPRO-BOLD.OTF") if q.exists())
        return TTFont(p)
    f = TTFont(ROOT / "brand/fonts" / {"display": "Unbounded.ttf", "body": "PlusJakartaSans.ttf"}[name])
    return instantiateVariableFont(f, {"wght": wght})

def text(txt, x, y, size, fill=INK, anchor="middle", wght=700, font="display", track=0.0, extra=""):
    f = _font(font, wght); gs, cm = f.getGlyphSet(), f.getBestCmap(); s = size / f["head"].unitsPerEm
    adv = [gs[cm[ord(c)]].width * s + track for c in txt]; w = sum(adv) - track
    x -= {"start": 0, "middle": w / 2, "end": w}[anchor]; o = []
    for c, a in zip(txt, adv):
        p = SVGPathPen(gs, ntos=lambda v: f"{v:.2f}"); gs[cm[ord(c)]].draw(TransformPen(p, (s, 0, 0, -s, x, y))); o.append(p.getCommands())
        x += a
    return f'<g fill="{fill}" {extra}><path d="{"".join(o)}"/></g>'

def text_w(txt, size, wght=700, font="display", track=0.0):
    f = _font(font, wght); gs, cm = f.getGlyphSet(), f.getBestCmap()
    return sum(gs[cm[ord(c)]].width for c in txt) * size / f["head"].unitsPerEm + track * (len(txt) - 1)

def lin(stops, x1=0, y1=0, x2=0, y2=1, units=""):
    i = uid(); st = "".join(f'<stop offset="{o}" stop-color="{c}"' + (f' stop-opacity="{a[0]}"' if a else "") + "/>" for o, c, *a in stops)
    return i, f'<linearGradient id="{i}" x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" {units}>{st}</linearGradient>'
def rad(stops, cx=.5, cy=.5, r=.5, units=""):
    i = uid(); st = "".join(f'<stop offset="{o}" stop-color="{c}"' + (f' stop-opacity="{a[0]}"' if a else "") + "/>" for o, c, *a in stops)
    return i, f'<radialGradient id="{i}" cx="{cx}" cy="{cy}" r="{r}" {units}>{st}</radialGradient>'
def svg(vb, body, w=None, h=None):
    wh = f' width="{w}" height="{h}"' if w else ""
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}"{wh}>{body}</svg>'
def G(body, t): return f'<g transform="{t}">{body}</g>'

# ---------- device (units = mm, origin = centre of the ribbed grip, tube points up) ----------
def stick(tube=180, td=30, k=1.0, halo=True):
    """k scales handle thickness; Glimo holds a chunkier, shorter one."""
    hw = 20 * k; r = td / 2; top = -76 - tube
    tg, d1 = lin([(0, "#FF3FA8"), (.3, "#E64BFF"), (.62, "#8B6BFF"), (1, "#38DDFF")])
    cg, d2 = lin([(0, "#FFE3F5"), (.5, "#FBEBFF"), (1, "#E9FCFF")])
    bg, d3 = lin([(0, "#9C9CB4"), (.22, "#FBFBFF"), (.6, "#DADAE8"), (1, "#85859F")], x2=1, y2=0)
    kg, d4 = lin([(0, "#0C0B14"), (.3, "#4A4860"), (.65, "#23212F"), (1, "#08070F")], x2=1, y2=0)
    mg, d5 = lin([(0, "#5D5D70"), (.25, "#FFFFFF"), (.55, "#8E8EA5"), (1, "#3C3C4C")], x2=1, y2=0)
    o = f"<defs>{d1}{d2}{d3}{d4}{d5}"
    h = ""
    if halo:
        hg, d6 = lin([(0, "#FF4FC0", .0), (.12, "#FF4FC0", .34), (.6, "#8B6BFF", .30), (.95, "#4FE3FF", .30), (1, "#4FE3FF", 0)]); o += d6
        for j, op in ((r * 2.6, .25), (r * 1.9, .35), (r * 1.4, .5)):
            h += f'<rect x="{-j}" y="{top-j+r}" width="{2*j}" height="{tube+2*j-r}" rx="{j}" fill="url(#{hg})" opacity="{op}"/>'
    o += "</defs>" + h
    o += f'<path d="M{-r} -74 V{top+7} q0 -7 7 -7 H{r-7} q7 0 7 7 V-74Z" fill="url(#{tg})"/>'
    o += f'<rect x="{-r*.56}" y="{top+8}" width="{r*1.12}" height="{tube-10}" rx="{r*.5}" fill="url(#{cg})" opacity=".82"/>'
    o += f'<rect x="{-r*.74}" y="{top+10}" width="{r*.16}" height="{tube*.8}" rx="{r*.08}" fill="#fff" opacity=".95"/><rect x="{r*.62}" y="{top+10}" width="{r*.12}" height="{tube*.5}" rx="{r*.06}" fill="#fff" opacity=".8"/>'
    # handle
    o += f'<path d="M{-hw*1.08} -68 C{-hw*1.08} -56 {-hw} -54 {-hw} -44 V-26 H{hw} V-44 C{hw} -54 {hw*1.08} -56 {hw*1.08} -68Z" fill="url(#{bg})"/>'
    o += f'<rect x="{-hw*1.08}" y="-72.5" width="{hw*2.16}" height="5.5" rx="2.5" fill="{CYA}"/><rect x="{-hw*1.0}" y="-77" width="{hw*2}" height="5" rx="2.5" fill="url(#{mg})"/>'
    o += f'<circle cx="0" cy="-47" r="{8.4*k**.5}" fill="url(#{mg})"/><circle cx="0" cy="-47" r="{7*k**.5}" fill="#15131F"/><circle cx="0" cy="-47" r="{3.3*k**.5}" fill="none" stroke="#FF6FC4" stroke-width="{1.9*k**.5}"/>'
    o += "".join(f'<circle cx="{x}" cy="-32.5" r="1.6" fill="{CYA}"/>' for x in (-4.6, 0, 4.6))
    o += f'<rect x="{-hw*.93}" y="-27" width="{hw*1.86}" height="68" fill="#0B0A13"/>'
    for i in range(15): o += f'<rect x="{-hw}" y="{-27+i*4.5:.1f}" width="{2*hw}" height="3.7" rx="1.85" fill="url(#{kg})"/>'
    o += f'<path d="M{-hw} 41 H{hw} L{hw*.96} 60 Q{hw*.94} 65 {hw*.75} 65 H{-hw*.75} Q{-hw*.94} 65 {-hw*.96} 60Z" fill="url(#{bg})"/>'
    return o

def dock():
    """origin = centre of the cup, units mm (dia 95 seen at a low angle)."""
    a, d = lin([(0, "#4C4A60"), (1, "#14121E")])
    return (f'<defs>{d}</defs><ellipse cx="0" cy="13" rx="50" ry="13" fill="{CYA}" opacity=".28"/><path d="M-47.5 3 V9 A47.5 12.5 0 0 0 47.5 9 V3Z" fill="#0B0A13"/>'
            f'<path d="M-47.5 6 A47.5 12.5 0 0 0 47.5 6" fill="none" stroke="{CYA}" stroke-width="2.6" stroke-linecap="round"/><ellipse cx="0" cy="1" rx="47.5" ry="12.5" fill="url(#{a})"/><ellipse cx="0" cy="-1" rx="25" ry="6.4" fill="#07060D"/>')

def docked(tilt=7, **kw):
    """Controller standing in the dock; returns body, bbox approx x -60..60, y -330..25"""
    return dock() + f'<g transform="translate(0 -1) rotate({tilt}) translate(0 -62)">' + stick(**kw) + "</g>" + \
        '<path d="M-24 -1 A25 6.4 0 0 0 24 -1 A30 9 0 0 1 -24 -1Z" fill="#1D1B29"/>'

def pulse(x, y, w, h, n=3, c=CYA, sw=1.1):
    """optical pulse wave (steep rise, dicrotic notch, decay): deliberately not an ECG trace"""
    s = w / n; f = lambda q, t, v: f"{q+s*t:.2f} {y-h*v:.2f}"; d = f"M{f(x, 0, 0)}"
    for i in range(n):
        q = x + i * s
        d += f" C{f(q,.10,0)} {f(q,.14,.9)} {f(q,.24,.9)} C{f(q,.34,.9)} {f(q,.36,.30)} {f(q,.44,.30)} C{f(q,.52,.46)} {f(q,.58,.40)} {f(q,.64,.24)} C{f(q,.74,.06)} {f(q,.86,0)} {f(q,1,0)}"
    return f'<path d="{d}" fill="none" stroke="{c}" stroke-width="{sw}" stroke-linejoin="round" stroke-linecap="round"/>'

def arc(cx, cy, r, a0, a1):
    p = lambda a: (cx + r * math.cos(math.radians(a)), cy + r * math.sin(math.radians(a)))
    (x0, y0), (x1, y1) = p(a0), p(a1)
    return f"M{x0:.2f} {y0:.2f} A{r} {r} 0 {int(a1-a0>180)} 1 {x1:.2f} {y1:.2f}"

def watch(strap=True):
    """units: case 44 x 52, origin at centre; with strap y -52..52"""
    m, d1 = lin([(0, "#8A88A0"), (.3, "#3A3848"), (.7, "#1A1824"), (1, "#5B596E")], x2=1, y2=1)
    s, d2 = lin([(0, "#17142A"), (.3, "#3B3658"), (1, "#141124")], x2=1, y2=0)
    a, d3 = lin([(0, "#FF4FA3"), (.5, "#A08BFF"), (1, "#4FE3FF")], x2=1, y2=0)
    o = f"<defs>{d1}{d2}{d3}</defs>"
    if strap: o += f'<path d="M-16 -22 L-13.5 -48 Q-13 -52 -9 -52 H9 Q13 -52 13.5 -48 L16 -22Z" fill="url(#{s})"/><path d="M-16 22 L-13.5 48 Q-13 52 -9 52 H9 Q13 52 13.5 48 L16 22Z" fill="url(#{s})"/>'
    o += f'<rect x="21" y="-11" width="4.6" height="9" rx="1.8" fill="url(#{m})"/><rect x="-22" y="-26" width="44" height="52" rx="11.5" fill="url(#{m})"/><rect x="-20.4" y="-24.4" width="40.8" height="48.8" rx="10" fill="#0A0912"/>'
    o += f'<path d="{arc(0,-5,13,140,400)}" fill="none" stroke="#2C2A44" stroke-width="2.7" stroke-linecap="round"/><path d="{arc(0,-5,13,140,335)}" fill="none" stroke="url(#{a})" stroke-width="2.7" stroke-linecap="round"/>'
    o += text("96", 0, -2.2, 9.4, "#fff", font="body", wght=800) + text("BPM", 0, 3.6, 3.6, "#FF7CC2", font="body", wght=800) + pulse(-13, 16, 26, 9, 3)
    return o

def heart(s=1, c1="#FF7CC2", c2="#E0257F"):
    g, d = lin([(0, c1), (1, c2)], x2=.4)
    return f'<defs>{d}</defs><path transform="scale({s})" d="M0 38 C-52 4 -44 -34 -21 -34 C-9 -34 -3 -27 0 -20 C3 -27 9 -34 21 -34 C44 -34 52 4 0 38Z" fill="url(#{g})"/>'

# ---------- Glimo (600 x 720 canvas), drawn after 3d/renders/glimo_hero.png ----------
def glimo(eyes="open", mouth="smile", stick_rot=8, rhand=(520, 372), lhand=(104, 440), with_stick=True, legs="stand", extra_back="", extra_front="", tilt=0, stick_tube=122, thumb=True):
    hg, d1 = rad([(0, "#7566C8"), (.4, "#4F409F"), (.8, "#3A2C7A"), (1, "#2C2064")], .40, .20, .85)
    bg, d2 = rad([(0, "#5F50B2"), (.6, "#3F3088"), (1, "#2E2268")], .38, .18, .9)
    pg, d7 = lin([(0, "#D6CDF6"), (.6, "#C4BAEE"), (1, "#AFA3E2")])
    wg, d3 = lin([(0, "#8DF0FF"), (.55, "#4CC3FF"), (1, "#5D86FF")], x2=.6)
    tg, d4 = lin([(0, "#FFC766"), (.5, "#FFB02E"), (1, "#FF9A2E")])
    ag, d5 = rad([(0, "#FFE9A8"), (.5, "#FFC24B"), (1, "#F9A21C")], .4, .35, .65)
    o = f"<defs>{d1}{d2}{d3}{d4}{d5}{d7}</defs>" + extra_back
    for sx in (1, -1):
        o += f'<g transform="translate(300 440) scale({sx} 1)"><path d="M70 0 C96 -120 176 -214 222 -196 C262 -176 246 -40 176 4 C140 26 90 26 70 0Z" fill="url(#{wg})"/><path d="M70 30 C130 34 184 54 172 92 C158 126 98 112 66 80Z" fill="url(#{wg})"/><path d="M150 -92 C174 -140 200 -166 218 -160" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" opacity=".65"/></g>'
    legp = {"stand": ((254, 590, 240, 640), (346, 590, 360, 640)), "jump": ((254, 580, 192, 628), (346, 580, 402, 636)), "sit": ((258, 592, 206, 634), (342, 592, 394, 634))}[legs]
    for x0, y0, x1, y1 in legp:
        k = -1 if x1 < 300 else 1
        o += f'<path d="M{x0} {y0} L{x1} {y1}" stroke="#36287A" stroke-width="74" stroke-linecap="round"/><ellipse cx="{x1+10*k}" cy="{y1+14}" rx="50" ry="34" fill="#43348F"/><ellipse cx="{x1+20*k}" cy="{y1+2}" rx="15" ry="7" fill="#8474D2" opacity=".6"/>'
    o += f'<path d="M300 366 C392 366 408 440 408 506 C408 590 364 626 300 626 C236 626 192 590 192 506 C192 440 208 366 300 366Z" fill="url(#{bg})"/>'
    t = uid("t"); o += f'<defs><clipPath id="{t}"><circle cx="300" cy="508" r="72"/></clipPath></defs><circle cx="300" cy="508" r="78" fill="#2A1E60"/><circle cx="300" cy="508" r="72" fill="url(#{tg})"/><g clip-path="url(#{t})" fill="none" stroke="#FFE98A" stroke-width="7"><path d="M222 478 Q300 500 378 478"/><path d="M222 530 Q300 552 378 530"/></g><ellipse cx="276" cy="462" rx="21" ry="9" fill="#fff" opacity=".75" transform="rotate(-24 276 462)"/>'
    e = ""; DK = "#1D1440"
    for sx in (-1, 1):
        cx = 300 + sx * 66
        if eyes == "open" or (eyes == "wink" and sx < 0):
            e += f'<ellipse cx="{cx}" cy="260" rx="24" ry="40" fill="{DK}"/><ellipse cx="{cx}" cy="284" rx="13" ry="10" fill="#6E6BC4" opacity=".7"/><ellipse cx="{cx+7}" cy="242" rx="10" ry="13" fill="#fff"/><circle cx="{cx-8}" cy="279" r="5.5" fill="#fff"/>'
        elif eyes == "calm":
            e += f'<path d="M{cx-27} 256 Q{cx} 286 {cx+27} 256" fill="none" stroke="{DK}" stroke-width="12" stroke-linecap="round"/>'
        else:
            e += f'<path d="M{cx-27} 272 Q{cx} 228 {cx+27} 272" fill="none" stroke="{DK}" stroke-width="12" stroke-linecap="round"/>'
        e += f'<ellipse cx="{300+sx*112}" cy="314" rx="23" ry="16" fill="#EE6A9E" opacity=".9" transform="rotate({-14*sx} {300+sx*112} 314)"/>'
    m = {"smile": f'<path d="M266 312 Q300 348 334 312" fill="none" stroke="{DK}" stroke-width="9.5" stroke-linecap="round"/>',
         "big": f'<path d="M260 306 Q300 320 340 306 Q336 358 300 358 Q264 358 260 306Z" fill="{DK}"/><path d="M276 340 Q300 326 324 340 Q316 356 300 356 Q284 356 276 340Z" fill="#FF7CB8"/>',
         "small": f'<path d="M282 316 Q300 331 318 316" fill="none" stroke="{DK}" stroke-width="9" stroke-linecap="round"/>'}[mouth]
    ant = "".join(f'<path d="M{300+s_*46} 104 C{300+s_*54} 74 {300+s_*70} 56 {300+s_*96} 40" fill="none" stroke="#3F3088" stroke-width="22" stroke-linecap="round"/><circle cx="{300+s_*106}" cy="34" r="28" fill="url(#{ag})"/><ellipse cx="{300+s_*106+8}" cy="23" rx="8" ry="5" fill="#fff" opacity=".8"/>' for s_ in (-1, 1))
    face = f'<path d="M300 170 C330 146 376 142 410 160 C446 180 464 222 464 262 C464 338 398 382 300 382 C202 382 136 338 136 262 C136 222 154 180 190 160 C224 142 270 146 300 170Z" fill="url(#{pg})" stroke="#291D60" stroke-width="9" stroke-linejoin="round"/>'
    o += f'<g transform="rotate({tilt} 300 380)">{ant}<path d="M300 82 C424 82 488 160 488 246 C488 344 408 402 300 402 C192 402 112 344 112 246 C112 160 176 82 300 82Z" fill="url(#{hg})"/><ellipse cx="318" cy="116" rx="46" ry="12" fill="#A99BEA" opacity=".55"/>{face}{e}{m}{extra_front}</g>'
    lx, ly = lhand; rx, ry = rhand
    if thumb and with_stick: o += f'<path d="M{lx+4} {ly-14} L{lx+20} {ly-56}" stroke="#4E3FA2" stroke-width="27" stroke-linecap="round"/>'
    o += f'<path d="M222 446 Q{(222+lx)/2-6} {(446+ly)/2+16} {lx} {ly}" fill="none" stroke="#3E3088" stroke-width="54" stroke-linecap="round"/><circle cx="{lx}" cy="{ly}" r="39" fill="#4E3FA2"/><ellipse cx="{lx-12}" cy="{ly-15}" rx="12" ry="7" fill="#8D7EDA" opacity=".6"/>'
    if with_stick: o += f'<g transform="translate({rx} {ry}) rotate({stick_rot}) scale(1.36) translate(0 -4)">{stick(tube=stick_tube, td=33, k=1.02, halo=False)}</g>'
    o += f'<path d="M378 446 Q{(378+rx)/2+16} {(446+ry)/2+22} {rx-4} {ry+6}" fill="none" stroke="#3E3088" stroke-width="54" stroke-linecap="round"/><circle cx="{rx}" cy="{ry}" r="37" fill="#4E3FA2"/>'
    if with_stick: o += "".join(f'<path d="M{rx-20} {ry-13+i*14} q20 7 40 0" fill="none" stroke="#33266E" stroke-width="4.5" stroke-linecap="round"/>' for i in range(3))
    return f'<g transform="translate(600 0) scale(-1 1)">{o}</g>'   # stick sits in Glimo's own right hand
