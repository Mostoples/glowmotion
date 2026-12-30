"""UI + gradient textures (PIL). Usage: textures.py outdir"""
import sys, os, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
out = sys.argv[1]; os.makedirs(out, exist_ok=True)
F = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'brand', 'fonts')
def font(n, s, w):
    f = ImageFont.truetype(os.path.join(F, n), s); f.set_variation_by_axes([w]); return f
C = dict(cyan=(79,227,255), violet=(124,92,255), magenta=(255,79,163), amber=(255,194,75), ink=(10,7,24))
def ramp(stops, t):
    t = np.asarray(t); xs = [s[0] for s in stops]
    return np.stack([np.interp(t, xs, [s[1][i] for s in stops]) for i in range(3)], -1)
def vgrad(name, stops, w=16, h=512):
    a = ramp(stops, np.linspace(1, 0, h))[:, None].repeat(w, 1); Image.fromarray(a.astype(np.uint8)).save(f'{out}/{name}.png')
TUBE = [(0,(38,214,255)),(.16,(48,196,255)),(.38,(112,104,255)),(.55,(178,76,255)),(.75,(255,58,200)),(1,(255,48,160))]
vgrad('tube', TUBE)
vgrad('tube_soft', [(t, tuple(int(c + (255-c)*.80) for c in col)) for t, col in TUBE])
vgrad('wing', [(0,(110,80,255)),(.45,(98,120,255)),(1,(90,235,255))])
vgrad('tummy', [(0,(255,138,40)),(.5,(255,190,66)),(1,(255,226,130))])
vgrad('eye', [(0,(88,52,190)),(.35,(30,16,74)),(1,(12,6,34))])

# watch screen 1000x1240, drawn 2x
S = 2; W, H = 1000*S, 1240*S
im = Image.new('RGB', (W, H), (5, 5, 14)); y, x = np.mgrid[0:H, 0:W].astype(np.float32)
cx, cy, R, th = 500*S, 505*S, 292*S, 48*S
ang = (np.degrees(np.arctan2(x-cx, -(y-cy)))+360) % 360            # 0 = up, clockwise
a = (ang - 225) % 360; rad = np.hypot(x-cx, y-cy); A0 = 270; val = .74
def arc(a0, a1):
    d = np.abs(rad-R) - th/2
    inside = (a >= a0) & (a <= a1); m = np.where(inside, d, 1e9)
    for e in (a0, a1):
        an = np.radians(225+e); ex, ey = cx+R*np.sin(an), cy-R*np.cos(an); m = np.minimum(m, np.hypot(x-ex, y-ey)-th/2)
    return np.clip(.5 - m/2, 0, 1)[..., None]
b = np.asarray(im).astype(np.float32); m = arc(0, A0); b = b*(1-m) + np.array([44, 44, 72])*m
m = arc(0, A0*val); col = ramp([(0,C['magenta']),(.2,(255,96,200)),(.5,(150,120,255)),(.85,C['cyan']),(1,C['cyan'])], np.where(a > 300, 0, a)/(A0*val)); b = b*(1-m)+col*m
im = Image.fromarray(b.clip(0,255).astype(np.uint8)); d = ImageDraw.Draw(im)
d.text((cx, cy-14*S), '96', font=font('PlusJakartaSans.ttf', 232*S, 800), fill='white', anchor='mm')
d.text((cx, cy+128*S), 'BPM', font=font('PlusJakartaSans.ttf', 74*S, 700), fill=(255,96,184), anchor='mm')
# pulse wave: smooth photoplethysmography-style pulses, not an ECG trace
xs = np.linspace(170, 830, 1200); ph = ((xs-170)/165) % 1
w = 1.0*np.exp(-((ph-.30)/.085)**2) + .42*np.exp(-((ph-.52)/.10)**2)
pts = [(float(px*S), float((1062-118*q)*S)) for px, q in zip(xs, w)]
g = Image.new('L', (W, H)); dg = ImageDraw.Draw(g); [dg.ellipse((x+(X-x)*k/8-r, y+(Y-y)*k/8-r, x+(X-x)*k/8+r, y+(Y-y)*k/8+r), fill=255) for r in (6*S,) for (x, y), (X, Y) in zip(pts, pts[1:]) for k in range(8)]; g2 = g.filter(ImageFilter.GaussianBlur(16*S)).point(lambda v: int(v*.55))
im.paste(C['cyan'], mask=g2); im.paste((110,238,255), mask=g)
im.resize((1000, 1240), Image.LANCZOS).save(f'{out}/watch_ui.png')
