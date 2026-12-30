"""post.py <rawdir> <outdir> [shot ...]: bloom from the lights-off pass (kept in alpha for transparent PNGs), crop/compose."""
import sys, os, glob, numpy as np, cv2
cv2.setNumThreads(4)
def load(p):
    a = cv2.imread(p, -1).astype(np.float32)/255.; return a
def s2l(x): return np.where(x <= .04045, x/12.92, ((x+.055)/1.055)**2.4)
def l2s(x): x = np.clip(x, 0, 1); return np.where(x <= .0031308, x*12.92, 1.055*x**(1/2.4)-.055)
def bloom(g, long, k=1.):
    """g: linear premultiplied glow source"""
    src = g*np.clip((g.max(-1, keepdims=True)-.16)/.3, 0, 1); h, w = g.shape[:2]; f = 4; sm = cv2.resize(src, (w//f, h//f), interpolation=cv2.INTER_AREA); out = 0
    for sig, a in ((.004, .30), (.012, .22), (.035, .20), (.085, .16)): out = out + a*cv2.GaussianBlur(sm, (0, 0), sig*long/f, borderType=cv2.BORDER_CONSTANT)
    return cv2.resize(out, (w, h), interpolation=cv2.INTER_CUBIC).clip(0)*k
def run(raw, name, k=1.):
    a = load(f'{raw}/{name}__a.png'); g = load(f'{raw}/{name}__g.png'); h, w = a.shape[:2]
    gl = s2l(g[..., :3])*(g[..., 3:4] if g.shape[2] == 4 else 1); gl = cv2.resize(gl, (w, h), interpolation=cv2.INTER_LINEAR); B = bloom(gl, max(h, w), k)
    if a.shape[2] == 3: out = l2s(1-(1-s2l(a))*(1-np.clip(B, 0, 1))); out += (np.random.default_rng(1).random((h, w, 1))-.5)/255*1.5; return (out.clip(0, 1)*255+.5).astype(np.uint8)
    al = a[..., 3:4]; pm = s2l(a[..., :3])*al
    # over the object: gentle screen; outside: glow colour carried by its own alpha
    ga = np.clip(l2s(B.max(-1, keepdims=True))*.92, 0, 1); yy, xx = np.mgrid[0:h, 0:w]; e = np.minimum(np.minimum(xx, w-1-xx), np.minimum(yy, h-1-yy))[..., None]/(.06*max(h, w)); e = np.clip(e, 0, 1); ga = ga*e*e*(3-2*e)
    q = np.clip((ga-.05)/.30, 0, 1); ga = ga*q*q*(3-2*q); gc = B/np.maximum(B.max(-1, keepdims=True), 1e-5)
    A = al+ga*(1-al); inside = 1-(1-pm)*(1-np.clip(B*.55, 0, 1)*al); rgb = (l2s(inside/np.maximum(al, 1e-4))*al + l2s(gc)*ga*(1-al))/np.maximum(A, 1e-4)
    return (np.concatenate([rgb.clip(0, 1), A], -1)*255+.5).astype(np.uint8)
def trim(im, pad=.03):
    m = im[..., 3] > 6; ys, xs = np.where(m.any(1))[0], np.where(m.any(0))[0]; p = int(pad*max(im.shape)); return im[max(ys[0]-p, 0):ys[-1]+p, max(xs[0]-p, 0):xs[-1]+p]
if __name__ == '__main__':
    raw, out = sys.argv[1:3]
    for n in sys.argv[3:]:
        if n == 'glimo_turn': im = np.concatenate([run(raw, f'{n}_{i}', .8) for i in range(4)], 1)
        elif n == 'keychain': im = cv2.imread(f'{raw}/{n}__a.png', -1)
        else: im = run(raw, n, .8 if 'glimo' in n else 1.)
        t = f'{out}/{n}.tmp.png'; cv2.imwrite(t, im); os.replace(t, f'{out}/{n}.png'); print(n, im.shape)
