"""Glimo, the GlowMotion mascot, sculpted as signed distance fields (mm, faces -Y, Z up, 88 mm tall)."""
import sys, os
from sdf import *
import numpy as np
from sdf import *

HAND = (-33.5, -9.0, 36.0); SAX = (-.10, -.05, 1.0)      # stick axis through the right hand
SHO = (-13.0, -1.5, 26.5); LHAND = (27.0, -6.5, 26.5)

def head(p):
    d = ell(p, (0, 0, 51.5), (25.5, 22.5, 21.5))
    return smin(d, ell(p, (0, -1.0, 46.5), (26.5, 21.5, 15.5)), 6)      # soft cheeks

def torso(p):
    d = ell(p, (0, 0, 18.5), (15.5, 13.6, 14.5))
    return smin(d, cap(p, (0, 0, 24), (0, 0, 33), 10, 9), 8)

def arms(p):
    r = smin(cap(p, SHO, (-25.5, -5.0, 27.0), 5.2, 5.0), cap(p, (-25.5, -5.0, 27.0), HAND, 5.0, 5.4), 3)
    r = smin(r, ell(p, HAND, (7.6, 7.2, 6.6)), 3)
    r = smin(r, cap(p, (HAND[0]+4.5, HAND[1]-4.6, HAND[2]+2.5), (HAND[0]-1.5, HAND[1]-7.0, HAND[2]+3.4), 2.4), 1.6)
    l = smin(cap(p, (13, -1.5, 26.5), LHAND, 5.2, 4.9), ell(p, (LHAND[0]+1.5, LHAND[1]-.5, LHAND[2]+1), (6.6, 6.0, 6.4)), 3)
    l = smin(l, cap(p, (LHAND[0]-1.5, LHAND[1]-3, LHAND[2]+4), (LHAND[0]-2.5, LHAND[1]-4, LHAND[2]+8), 2.3), 1.8)
    return r, l

def legs(p):
    d = 1e3
    for s in (-1, 1):
        q = rot(p, (s*8.6, 0, 0), s*10, 'z')
        f = ell(q, (s*8.8, -3.4, 4.6), (7.7, 10.4, 5.8))
        f = smin(f, cap(p, (s*8, 0, 6), (s*7.5, 0, 14), 6), 4)
        d = np.minimum(d, f)
    return smax(d, -(p[..., 2] - .0), 1.2)       # flat soles

def body(p):
    r, l = arms(p)
    d = smin(torso(p), legs(p), 4)
    d = smin(smin(d, r, 4.5), l, 4.5)
    belly = ell(p, (0, -11, 18.0), (10.6, 9, 10.9))
    return smax(d, -(np.maximum(belly, -(torso(p) + 1.6))), .8)  # shallow socket for the tummy lamp

def tummy(p, up=.9):
    d = smax(torso(p) - up, ell(p, (0, -11, 18.0), (9.9, 9, 10.2)), 2.4)
    for z in (14.6, 21.4):      # firefly lantern segments
        c = np.abs(p[..., 2] - z - .012 * p[..., 0]**2) - .30
        d = smax(d, -np.maximum(c, -(torso(p) - up + .75)), .5)
    return np.maximum(d, -(torso(p) + 3.0))

def _face2d(p, g=0.):
    x, z = p[..., 0], p[..., 2]
    P = np.stack([x, 0 * x, z], -1)
    d = smin(ell(P, (-9, 0, 50.6), (12.4, 50, 12.2)), ell(P, (9, 0, 50.6), (12.4, 50, 12.2)), 5)
    d = smin(d, ell(P, (0, 0, 44.2), (17.5, 50, 9.8)), 6)
    return d - g

def skull(p):
    return smax(head(p), -np.maximum(np.maximum(_face2d(p, .55), p[..., 1] + 4), -(head(p) + 1.3)), .7)

def face(p, up=.5):
    return np.maximum(np.maximum(smax(head(p) - up, _face2d(p), 1.8), p[..., 1] + 4), -(head(p) + 3))

def surf_y(x, z, off=.5):
    y = np.linspace(-30, 0, 3001, dtype=np.float32)
    d = head(np.stack([np.full_like(y, x), y, np.full_like(y, z)], -1)) - off
    return float(y[np.argmax(d < 0)])

EYE = (9.7, 49.2)
def eyes(p, depth=1.5):
    d = 1e3
    for s in (-1, 1): d = np.minimum(d, ell(p, (s*EYE[0], surf_y(EYE[0], EYE[1]) + .35, EYE[1]), (3.75, depth, 5.3)))
    return d
def glints(p):
    d = 1e3
    for s in (-1, 1):
        x = s*EYE[0]; y = surf_y(EYE[0], EYE[1])
        d = np.minimum(d, ell(p, (x - 1.15, y - .85, EYE[1] + 2.1), (1.25, .5, 1.55)))
        d = np.minimum(d, ell(p, (x + 1.25, y - .92, EYE[1] - 2.0), (.62, .4, .7)))
    return d
def cheeks(p, depth=.55):
    d = 1e3
    for s in (-1, 1): d = np.minimum(d, ell(p, (s*15.2, surf_y(15.2, 42.3) + .1, 42.3), (3.3, depth + .9, 2.2)))
    return smax(d, head(p) - .5 - depth, .4)
def smile(p, r=.62):
    d = 1e3; n = 14; pts = []
    for i in range(n + 1):
        x = -4.3 + 8.6 * i / n; z = 41.6 + 2.5 * (x / 4.3)**2
        pts.append((x, surf_y(x, z) - .05, z))
    for a, b in zip(pts, pts[1:]): d = np.minimum(d, cap(p, a, b, r))
    return d

def _ant(p, s, r):
    pts = [(s*8.0, 1, 69), (s*9.2, .8, 74.5), (s*12.2, .2, 79.2), (s*16.2, -.8, 82.4)]
    P = np.array(pts); d = 1e3; N = 12
    def B(t): a = (1-t); return a**3*P[0] + 3*a*a*t*P[1] + 3*a*t*t*P[2] + t**3*P[3]
    q = [B(i / N) for i in range(N + 1)]
    for i in range(N): d = smin(d, cap(p, q[i], q[i+1], r + .5*(1 - i/N), r + .5*(1 - (i+1)/N)), .6)
    return d
def antenna(p, r=1.75): return smin(np.minimum(_ant(p, -1, r), _ant(p, 1, r)), smax(head(p), -(p[..., 2] - 60), 1), 3)
def antenna_only(p, r=1.75):
    return np.maximum(antenna(p, r), -(head(p) + .8))
def balls(p): return np.minimum(sph(p, (-17.2, -1, 83.7), 4.3), sph(p, (17.2, -1, 83.7), 4.3))

def wing(p, s, t=2.3):
    """one side: big upper petal + small lower petal"""
    q = rot(p, (s*7, 14, 32), -s*24, 'z')
    a = rot(q, (s*7, 14, 32), -s*30, 'y')
    u = ell(a, (s*25, 14, 34), (19.5, t, 10.8))
    b = rot(q, (s*7, 14, 30), s*22, 'y')
    l = ell(b, (s*19, 14, 28.5), (13.5, t*.95, 7.6))
    d = smin(u, l, 3)
    return smin(d, cap(p, (s*4, 9, 30), (s*12, 14.5, 32.5), 3.0, 2.6), 3)

# --- v2 controller, toy proportions -------------------------------------------------
def _st(p, a, b, r, rd): return rcyl(p, HAND, SAX, a, b, r, rd)
def s_tube(p): return _st(p, 16.4, 48.5, 4.35, 1.5)
def s_chrome(p):
    ax = V(*SAX); ax = ax / np.linalg.norm(ax); return tor(p, V(*HAND) + ax * 17.0, SAX, 5.0, .75)
def s_cyan(p): return _st(p, 14.3, 16.8, 5.5, .6)
def s_shell(p):
    ax = V(*SAX); ax = ax / np.linalg.norm(ax); h = (p - V(*HAND)) @ ax
    fl = .75 * np.clip((h - 9.5) / 5, 0, 1)**2
    return (_st(p, 5.8, 14.5, 5.05, .8) - fl) * .92
def s_grip(p):
    ax = V(*SAX); ax = ax / np.linalg.norm(ax); h = (p - V(*HAND)) @ ax
    return (_st(p, -8.5, 6.2, 4.65, .5) - .32 * np.cos(h * 2 * np.pi / 2.1)) * .7
def s_cap(p): return _st(p, -15.5, -8.2, 5.15, 1.3)

B = {  # part: (field, lo, hi, voxel)
 'body': (body, (-43, -20, -1), (36, 16, 46), .3), 'skull': (skull, (-28, -24, 28), (28, 24, 75), .3),
 'face': (face, (-24, -26, 32), (24, -3, 66), .22), 'tummy': (tummy, (-12, -18, 6), (12, -5, 30), .16),
 'eyes': (eyes, (-15, -25, 42), (15, -12, 56), .12), 'glints': (glints, (-13, -25, 44), (13, -14, 55), .08),
 'cheeks': (cheeks, (-21, -24, 38), (21, -8, 47), .13), 'smile': (smile, (-6, -26, 39), (6, -16, 46), .1),
 'antenna': (antenna_only, (-20, -5, 62), (20, 6, 86), .2), 'balls': (balls, (-22, -6, 79), (22, 4, 89), .22),
 'wing_l': (lambda p: wing(p, 1), (2, 2, 8), (48, 30, 62), .25), 'wing_r': (lambda p: wing(p, -1), (-48, 2, 8), (-2, 30, 62), .25),
}
_S = ((-46, -20, 18), (-22, 2, 88))
for n, f in dict(s_tube=s_tube, s_chrome=s_chrome, s_cyan=s_cyan, s_shell=s_shell, s_grip=s_grip, s_cap=s_cap).items(): B[n] = (f, *_S, .17)

if __name__ == '__main__':
    out = sys.argv[1]; only = sys.argv[2:]; d = {}
    if only and os.path.exists(out): d = dict(np.load(out))
    for n, (f, lo, hi, h) in B.items():
        if only and n not in only: continue
        v, t = mesh(f, lo, hi, h); d[n+'_v'] = v.astype(np.float32); d[n+'_f'] = t.astype(np.int32)
        print(n, len(v), v.min(0).round(1), v.max(0).round(1), flush=True)
    np.savez_compressed(out, **d)
