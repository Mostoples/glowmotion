"""Coach body as signed distance fields: python body.py <out.npz> [scale]. One field per material region."""
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'src'))
from sdf import *
from rig import *
f32 = np.float32
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mir(p): q = p.copy(); q[..., 0] = np.abs(q[..., 0]); return q

def loft(p, o, ax, ux, st, n=2.3):
    """tube along ax from o, stations (h, a, b, cu, cv); smooth interpolation. ux = width axis."""
    ax = V(*ax); ax /= np.linalg.norm(ax); ux = V(*ux); vx = np.cross(ax, ux).astype(f32)
    q = p - V(*o); h = q @ ax; st = np.array(st, float); hs = st[:, 0]
    from scipy.interpolate import PchipInterpolator
    f = PchipInterpolator(hs, st[:, 1:])
    a, b, cu, cv = np.moveaxis(f(np.clip(h, hs[0], hs[-1])).astype(f32), -1, 0)
    u = np.abs(q @ ux - cu) / a; v = np.abs(q @ vx - cv) / b
    k = (u ** n + v ** n + 1e-9) ** (1 / n)
    rad = np.sqrt((q @ ux - cu) ** 2 + (q @ vx - cv) ** 2) + 1e-6
    d = rad * (1 - 1 / np.maximum(k, 1e-3))
    e = np.maximum(hs[0] - h, h - hs[-1])
    return smax(d, e.astype(f32), .012)

# ---------- cloth ----------
def folds(p, seed, dirs, fr):
    """soft diagonal cloth folds"""
    r = np.random.RandomState(seed); s = 0
    for i in range(3):
        d = V(*dirs) + r.normal(0, .35, 3).astype(f32); d /= np.linalg.norm(d)
        w = V(*r.normal(0, 1, 3)); s = s + np.sin((p @ d) * fr * (1 + .3 * i) + r.uniform(0, 6) + 1.3 * np.sin(p @ w * 14 + i))
    return s / 3
def torso(p):
    st = [(.862, .180, .140, 0, .010), (.89, .191, .150, 0, .010), (.94, .183, .142, 0, .008), (1.05, .143, .106, 0, -.002), (1.17, .150, .109, 0, -.004), (1.27, .164, .113, 0, -.004),
          (1.345, .150, .100, 0, .008), (1.395, .112, .076, 0, .016), (1.425, .074, .064, 0, .016), (1.462, .053, .054, 0, .010), (1.470, .051, .052, 0, .008)]
    # loft measures v along ax x ux = y x x = -z
    return loft(p, (0, 0, 0), (0, 1, 0), (1, 0, 0), st)
def f_top(p):
    m = mir(p)
    d = torso(p)
    # chest and shoulder-blade planes
    d = smin(d, ell(m, (.058, 1.300, .060), (.085, .070, .036)), .09)
    d = smin(d, ell(m, (.075, 1.32, -.070), (.070, .085, .042)), .06)
    d = smin(d, cap(m, (.030, 1.432, -.022), (.150, 1.402, -.016), .040, .046), .05)   # trapezius
    arm = loft(m, SH, D, (0, 0, 1), [(-.05, .036, .036, 0, 0), (-.01, .056, .054, 0, 0), (.04, .060, .058, 0, 0), (.13, .054, .053, 0, 0), (.22, .048, .047, 0, 0), (.27, .046, .046, -.002, 0), (.33, .047, .047, 0, 0),
        (.42, .043, .042, 0, 0), (.455, .040, .038, 0, 0), (.475, .031, .027, 0, 0), (.50, .030, .026, 0, 0)], 2.1)
    t = (m - V(*SH)) @ V(*D)
    w = ss(.16, .25, t) * ss(.35, .28, t) + .8 * ss(.37, .43, t) * ss(.468, .455, t) + .35 * ss(.03, .1, t) * ss(.2, .12, t)
    arm = arm - .0042 * w * folds(p, 3, (.95, -.3, .1), 105)
    d = smin(d, arm, .055)
    y = p[..., 1]; x = m[..., 0]
    fw = ss(.90, .96, y) * ss(1.12, 1.03, y) * ss(.03, .13, x) + .75 * ss(1.40, 1.33, y) * ss(1.2, 1.28, y) * ss(.10, .15, x) * ss(.24, .19, x) + .25 * ss(1.0, 1.1, y) * ss(1.3, 1.2, y)
    d = d - .0042 * fw * folds(p * V(1, 1, .7), 11, (.45, .9, .2), 78)
    # hem and collar bands
    d = d + .0030 * ss(.917, .911, y) - .0022 * ss(1.446, 1.45, y)
    return d
def f_leg(p):
    m = mir(p); y = p[..., 1]
    pel = loft(p, (0, 0, 0), (0, 1, 0), (1, 0, 0), [(.80, .10, .085, 0, 0), (.85, .158, .112, 0, .004), (.90, .162, .115, 0, .004), (.97, .145, .102, 0, 0)])
    pel = smin(pel, ell(m, (.078, .885, -.048), (.082, .085, .078)), .05)
    ax = V(.017, -.815, -.015); L = float(np.linalg.norm(ax))
    leg = loft(m, (.088, .90, 0), ax, (1, 0, 0), [(-.02, .080, .090, .004, 0), (.06, .084, .094, .004, -.002), (.16, .080, .088, .003, -.004), (.28, .069, .077, .0, -.006), (.385, .062, .068, 0, -.008), (.45, .061, .067, 0, -.001), (.54, .062, .069, .002, .008),
        (.66, .056, .061, 0, .006), (.72, .053, .057, 0, .002), (.748, .044, .047, 0, 0), (.765, .037, .041, 0, 0), (.785, .035, .039, 0, 0), (.80, .030, .034, 0, 0), (.835, .029, .033, 0, 0)], 2.15)
    t = (m - V(.088, .90, 0)) @ (ax / L)
    w = ss(.30, .37, t) * ss(.50, .42, t) + 1.15 * ss(.60, .68, t) * ss(.757, .742, t) + .6 * ss(0, .04, t) * ss(.16, .08, t) + .2
    leg = leg - .0046 * w * folds(m * V(1, 1, .8) + V(0, 0, 0) + (p[..., :1] > 0) * V(0, .013, .02), 21, (.25, .95, .2), 88)
    # keep the legs apart so they never fuse
    leg = smax(leg, .004 - m[..., 0], .012)
    return smin(leg, pel, .035)
def shoe(p):
    m = mir(p) - V(.108, 0, -.015); x, y, z = m[..., 0], m[..., 1], m[..., 2]
    c = .010 * ss(.0, .16, z)   # slight outward curve
    q = np.stack([x - c, y, z], -1)
    wid = np.interp(z, [-.085, -.06, 0, .06, .12, .17, .20], [.024, .036, .036, .043, .049, .042, .026]).astype(f32)
    top = np.interp(z, [-.085, -.06, -.03, .02, .06, .10, .15, .19, .205], [.078, .094, .092, .098, .084, .068, .056, .043, .034]).astype(f32)
    up = np.sqrt((np.abs(q[..., 0]) / wid) ** 2.4 + (np.clip(y, 0, None) / top) ** 2.3 + 1e-9)
    up = (up - 1) * .036
    e = np.maximum(-.082 - z, z - .186); up = smax(up, e.astype(f32), .035); up = smax(up, .018 - y, .004)
    ank = loft(m, (0, .06, -.0), (0, 1, .02), (1, 0, 0), [(0, .034, .044, 0, 0), (.025, .036, .045, 0, .0), (.036, .037, .046, 0, 0)])
    up = smin(up, ank, .03)
    tong = cap(q, (0, .088, .044), (0, .112, .036), .017, .013); up = smin(up, tong, .02)
    return up
def f_shoe(p):
    d = shoe(p); m = mir(p) - V(.108, 0, -.015); q = m[..., 1]
    return smax(d, .021 - q, .003)
def f_sole(p):
    m = mir(p) - V(.108, 0, -.015); x, y, z = m[..., 0], m[..., 1], m[..., 2]
    c = .010 * ss(.0, .16, z)
    wid = np.interp(z, [-.092, -.07, 0, .06, .12, .17, .20], [.034, .041, .040, .046, .053, .047, .034]).astype(f32) + .003 * np.cos(np.clip((y - .014) / .02, -1, 1) * 1.5)
    d = np.abs(x - c) - wid
    # rounded ends
    e1 = np.sqrt((x - c) ** 2 + (z + .046) ** 2) - .046; d = np.where(z < -.046, np.maximum(d, e1), d)
    e2 = np.sqrt((x - c) ** 2 + ((z - .148)) ** 2) - .0505; d = np.where(z > .148, np.maximum(d, e2), d)
    toe = .014 * ss(.12, .20, z)   # toe spring
    h = np.maximum(toe * .9 - y, y - .030 - .010 * ss(.02, -.07, z) - toe * .35)
    return smax(d.astype(f32), h.astype(f32), .012)

# ---------- skin ----------
def hand(p, side):
    """relaxed hand at the end of the arm"""
    m = p * V(side, 1, 1); n = V(-.574, -.819, 0)   # palm normal
    q = m - V(*WR); X = q @ V(*D); Y = q @ n; Z = q[..., 2]; q = np.stack([X, Y, Z], -1).astype(f32)
    d = loft(q, (0, 0, 0), (1, 0, 0), (0, 0, 1), [(-.05, .025, .021, 0, 0), (0, .024, .0185, 0, 0), (.022, .029, .0165, .001, 0), (.05, .037, .0165, .002, 0), (.082, .0385, .0135, .000, 0), (.094, .035, .010, 0, 0)], 2.4)
    d = smin(d, ell(q, (.036, .010, .022), (.030, .013, .015)), .016)
    for i, (z, L, r) in enumerate([(.0285, .072, .0092), (.0100, .080, .0095), (-.0085, .074, .0091), (-.0260, .059, .0080)]):
        a = (.080 - .004 * abs(i - 1), 0, z); sp = (1.5 - i) * .030
        b = (a[0] + .48 * L, .004, z + sp * .48 * L); c = (a[0] + .80 * L, .012, z + sp * .8 * L); e = (a[0] + 1.0 * L, .020, z + sp * L)
        f = smin(cap(q, a, b, r * 1.02, r * .96), cap(q, b, c, r * .96, r * .88), .004); f = smin(f, cap(q, c, e, r * .88, r * .74), .004)
        d = smin(d, f, .007)
    th = smin(cap(q, (.028, .006, .028), (.058, .014, .050), .0125, .0108), cap(q, (.058, .014, .050), (.090, .020, .061), .0106, .0082), .005)
    return smin(d, th, .012)
def f_handL(p): return hand(p, 1)
def f_handR(p): return hand(p, -1)
HC = (0, 1.622, -.012)
def skull(p): return ell(p, HC, (.0745, .0955, .0935))
def f_head(p):
    m = mir(p); x, y, z = m[..., 0], m[..., 1], m[..., 2]
    d = skull(p)
    jaw = ell(m, (0, 1.566, .022), (.0595, .060, .061)); d = smin(d, jaw, .055)
    d = smin(d, ell(m, (0, 1.524, .056), (.021, .0175, .019)), .045)           # small round chin
    d = smin(d, ell(m, (.033, 1.575, .049), (.026, .023, .022)), .040)         # full soft cheek
    d = smin(d, ell(m, (.024, 1.640, .066), (.032, .012, .012)), .035)         # brow, hardly raised
    d = smax(d, -ell(m, (.031, 1.607, .101), (.024, .0155, .014)), .026)        # shallow socket
    d = smin(d, ell(m, (.0312, 1.6065, .0625), (.0205, .0160, .0150)), .008)    # eyelid volume
    d = smin(d, cap(m, (0, 1.608, .0775), (0, 1.586, .0870), .0040, .0072), .020)  # small button nose
    d = smin(d, ell(m, (0, 1.5495, .0725), (.024, .0095, .0095)), .024)         # soft mouth mound, the lips are painted
    ear = smax(ell(rot(m, (.076, 1.600, -.010), 12, 'x'), (.0775, 1.600, -.012), (.0095, .030, .0185)), -ell(m, (.087, 1.603, -.006), (.006, .018, .010)), .006)
    d = smin(d, ear, .008)
    nk = loft(p, (0, 1.40, -.024), (0, 1, .10), (1, 0, 0), [(0, .054, .052, 0, 0), (.05, .045, .047, 0, 0), (.10, .042, .046, 0, 0), (.16, .042, .046, 0, 0)])
    return smin(d, nk, .022)

# ---------- hair: layered locks flowing from a side parting ----------
def locks():
    r = np.random.RandomState(8); out = []; c = V(*HC); part = np.array([.030, 1.708, .030])
    def surf(th, ph, off):   # th from top, ph around (0 = front, + = character left)
        s = V(np.sin(th) * np.sin(ph), np.cos(th), np.sin(th) * np.cos(ph)); return c + s * (V(.0745, .0955, .0935) + off)
    for i in range(70):
        ph = -np.pi + 2 * np.pi * (i * .618 % 1); lay = i / 70
        front = np.cos(ph) > .45; side = abs(np.sin(ph)) > .7
        e = (1.46 if front else 1.72 if side else 2.12) + r.uniform(-.12, .10) - .30 * (1 - lay)
        sw = (-.75 if ph < .45 and front else .35 if front else -.16) + r.uniform(-.14, .14)
        s0 = r.uniform(.10, .30) + (1 - lay) * .12
        lift = .015 + .010 * (1 - lay) + (.001 if front else 0)
        pts = [surf(s0 + (e - s0) * u, ph + sw * u * u, lift * (.75 + .9 * np.sin(u * 2.3) * (1.1 if front else .8)) - .012 * ss(.75, 1, u) + (.018 * ss(.7, 1., u) if not front and not side else 0)) for u in np.linspace(0, 1, 7)]
        w = r.uniform(.0135, .0185)
        out.append((pts, [w * k for k in (.75, 1, 1.08, 1.05, .92, .62, .16)]))
    return out
LK = locks()
def f_hair(p):
    m = mir(p); y, z = p[..., 1], p[..., 2]
    d = ell(p, (0, 1.632, -.018), (.083, .101, .097))
    # hairline: open the face, ears partly free
    d = smax(d, -smax(.026 + .32 * (1.66 - y) - z, y - 1.672 - .25 * np.abs(p[..., 0] - .02), .02), .010)
    low = 1.575 - .035 * ss(.02, -.05, z); d = smax(d, low - y, .012)
    for pts, w in LK:
        lo = np.min(pts, 0) - .03
        s = None
        for a, b, ra, rb in zip(pts[:-1], pts[1:], w[:-1], w[1:]):
            e = cap(p, a, b, ra, rb); s = e if s is None else np.minimum(s, e)
        d = smin(d, s, .0075)
    return smax(d, .0015 - skull(p), .003)

PARTS = {  # name: (fn, lo, hi, voxel, tris high, tris low, material)
 'head': (f_head, (-.10, 1.40, -.115), (.10, 1.73, .115), .0026, 4400, 1500, 0),
 'handL': (f_handL, (.53, .90, -.075), (.78, 1.16, .075), .0024, 1900, 700, 0),
 'handR': (f_handR, (-.78, .90, -.075), (-.53, 1.16, .075), .0024, 1900, 700, 0),
 'hair': (f_hair, (-.13, 1.47, -.15), (.13, 1.77, .13), .0028, 4600, 1900, 1),
 'top': (f_top, (-.63, .83, -.16), (.63, 1.50, .16), .0042, 5000, 2200, 2),
 'legs': (f_leg, (-.20, .09, -.17), (.20, .99, .15), .0042, 4400, 1900, 3),
 'shoe': (f_shoe, (-.175, 0, -.125), (.175, .16, .20), .0032, 1700, 600, 4),
 'sole': (f_sole, (-.175, -.004, -.125), (.175, .06, .20), .0030, 900, 380, 5)}
def everything(p):
    d = None
    for n, (fn, lo, hi, *_ ) in PARTS.items():
        lo = np.array(lo); hi = np.array(hi); q = np.clip(p, lo + .002, hi - .002).astype(f32); e = fn(q) + ln(p - q); d = e if d is None else np.minimum(d, e)
    return d
if __name__ == '__main__':
    k = float(sys.argv[2]) if len(sys.argv) > 2 else 1; out = {}; only = sys.argv[3].split(',') if len(sys.argv) > 3 else PARTS
    if os.path.exists(sys.argv[1]) and len(sys.argv) > 3: out = dict(np.load(sys.argv[1]))
    for n in only:
        fn, lo, hi, h, *_ = PARTS[n]; v, t = mesh(fn, lo, hi, h * k); print(n, len(t)); out[n + '_v'] = v.astype(f32); out[n + '_t'] = t.astype(np.int32)
    np.savez(sys.argv[1], **out)
