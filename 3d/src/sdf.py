"""Small signed-distance-field toolkit (numpy) + marching cubes. Units: mm."""
import os
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")   # keep the memory commit small
import numpy as np
from skimage.measure import marching_cubes

def V(*a): return np.array(a, np.float32)
def ln(p): return np.sqrt((p * p).sum(-1))

def ell(p, c, r):
    q = p - V(*c); r = V(*r)
    k0 = ln(q / r); k1 = ln(q / (r * r))
    return np.where(k1 > 1e-6, k0 * (k0 - 1) / np.maximum(k1, 1e-6), -r.min())

def sph(p, c, r): return ln(p - V(*c)) - r

def cap(p, a, b, ra, rb=None):
    """round cone / capsule with linear radius"""
    a = V(*a); b = V(*b); rb = ra if rb is None else rb
    ba = b - a; h = np.clip(((p - a) @ ba) / (ba @ ba), 0, 1)
    return ln(p - a - h[..., None] * ba) - (ra + (rb - ra) * h)

def smin(a, b, k):
    h = np.clip(k - np.abs(a - b), 0, None) / k
    return np.minimum(a, b) - h * h * k * .25
def smax(a, b, k): return -smin(-a, -b, k)

def rcyl(p, c, axis, z0, z1, r, rd):
    """rounded cylinder on axis through c, between z0 and z1 along the axis"""
    ax = V(*axis); ax = ax / np.linalg.norm(ax); q = p - V(*c)
    h = q @ ax; rad = ln(q - h[..., None] * ax)
    dx = rad - r + rd; dy = np.abs(h - (z0 + z1) / 2) - (z1 - z0) / 2 + rd
    return np.minimum(np.maximum(dx, dy), 0) + np.sqrt(np.maximum(dx, 0)**2 + np.maximum(dy, 0)**2) - rd

def tor(p, c, axis, R, r):
    ax = V(*axis); ax = ax / np.linalg.norm(ax); q = p - V(*c)
    h = q @ ax; rad = ln(q - h[..., None] * ax)
    return np.sqrt((rad - R)**2 + h * h) - r

def rot(p, c, ang, ax):
    """evaluate in a frame rotated by ang (deg) about ax through c"""
    a = np.radians(-ang); co, s = np.cos(a), np.sin(a)
    i, j = {'x': (1, 2), 'y': (2, 0), 'z': (0, 1)}[ax]
    q = p - V(*c); o = q.copy()
    o[..., i] = co * q[..., i] - s * q[..., j]; o[..., j] = s * q[..., i] + co * q[..., j]
    return o + V(*c)

def grid_eval(f, lo, hi, h, pad=2):
    lo = np.array(lo, float) - pad * h; n = np.ceil((np.array(hi) + pad * h - lo) / h).astype(int) + 1
    ax = [lo[i] + h * np.arange(n[i]) for i in range(3)]
    out = np.empty(n, np.float32); st = max(1, int(5e5 // (n[1] * n[2])))
    for s in range(0, n[0], st):
        P = np.stack(np.meshgrid(ax[0][s:s + st], ax[1], ax[2], indexing='ij'), -1).astype(np.float32)
        out[s:s + st] = f(P)
    return out, lo

def mesh(f, lo, hi, h):
    g, o = grid_eval(f, lo, hi, h)
    # closed at the box walls
    for a in range(3):
        for e in (0, -1):
            sl = [slice(None)] * 3; sl[a] = e; g[tuple(sl)] = np.maximum(g[tuple(sl)], h * .5)
    v, t, _, _ = marching_cubes(g, 0.0, spacing=(h, h, h))
    return v + o, t
