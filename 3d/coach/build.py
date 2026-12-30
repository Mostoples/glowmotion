"""Weights, normals, AO and GLB writing: python build.py decimated.npz out.glb"""
import sys, json, struct
from body import *
src = np.load(sys.argv[1])
def grad(f, p, e=.0012):
    g = np.stack([f((p + V(*(e * np.eye(3)[i]))).astype(f32)) - f((p - V(*(e * np.eye(3)[i]))).astype(f32)) for i in range(3)], -1); return g / (2 * e)
def nrm(g): return g / (np.linalg.norm(g, axis=-1, keepdims=True) + 1e-9)
def chain(t, names, stops):
    """names[i] holds between stops; stops = [(centre, halfwidth), ...]"""
    W = {}; prev = np.ones(len(t))
    for i, n in enumerate(names):
        nx = ss(stops[i][0] - stops[i][1], stops[i][0] + stops[i][1], t) if i < len(stops) else np.zeros(len(t))
        W[n] = W.get(n, 0) + prev * (1 - nx); prev = prev * nx
    return W
def mixw(A, B, k):
    W = {}
    for n, w in A.items(): W[n] = W.get(n, 0) + w * (1 - k)
    for n, w in B.items(): W[n] = W.get(n, 0) + w * k
    return W
def spine_w(y): return chain(y, ['hips', 'spine1', 'spine2', 'chest'], [(1.005, .07), (1.10, .07), (1.215, .075)])
def weights(part, p, S):
    s = 1 if S == 'L' else -1; m = p * [s, 1, 1]; x, y, z = m.T
    if part == 'head':
        return chain(y + .35 * z, ['chest', 'neck', 'head'], [(1.425, .03), (1.505, .045)])
    if part == 'hair':
        W = {'head': np.ones(len(p))}; T = lambda k, n, W: mixw(W, {n: np.ones(len(p))}, k)
        W = T(.85 * ss(1.65, 1.53, p[:, 1]) * ss(.02, -.06, p[:, 2]), 'hairB', W)
        W = T(.8 * ss(1.69, 1.745, p[:, 1]) * ss(-.03, .06, p[:, 2]), 'hairF', W); f = ss(-.06, .03, p[:, 2])
        W = T(.8 * f * ss(1.66, 1.58, p[:, 1]) * (p[:, 0] > 0), 'hairL', W); return T(.8 * f * ss(1.66, 1.58, p[:, 1]) * (p[:, 0] <= 0), 'hairR', W)
    if part.startswith('hand'):
        q = m - WR; X = q @ D; Y = q @ [-.574, -.819, 0]; Z = q[:, 2]
        W = chain(X, ['farmT' + S, 'hand' + S, 'fing' + S, 'fingB' + S, 'fingC' + S], [(.0, .02), (.088, .012), (.124, .008), (.149, .007)])
        a = np.array([.028, .006, .028]); b = np.array([.090, .020, .061]) - a; Q = np.stack([X, Y, Z], 1) - a; h = np.clip(Q @ b / (b @ b), 0, 1); r = np.linalg.norm(Q - h[:, None] * b, axis=1)
        k = ss(.020, .013, r) * ss(.02, .38, h) * (Z > .028 + .12 * np.clip(X - .05, 0, 1)); return mixw(W, {'thumb' + S: np.ones(len(p))}, k)
    if part == 'top':
        W = spine_w(y); q = m - SH; t = q @ D
        A = chain(t, ['uarm' + S, 'uarmT' + S, 'elb' + S, 'farm' + S, 'farmT' + S, 'hand' + S], [(.115, .07), (.238, .035), (.298, .035), (.39, .07), (.50, .02)])
        # clavicle zone on the shoulder girdle, arm zone past the joint; the armpit side blends later than the top
        kc = ss(.03, .13, x) * ss(1.27, 1.39, y) * .85; W = mixw(W, {'clav' + S: np.ones(len(p))}, kc)
        under = np.clip(-(q @ [.574, .819, 0]) / .06, -1, 1)
        kt = ss(-.055, .075, t - .022 * under) * ss(.118, .158, x + .10 * np.clip(y - 1.36, 0, .1)); perp = np.linalg.norm(q - t[:, None] * D, axis=1); kt = np.maximum(kt, ss(.19, .23, x)) * ss(.175, .10, perp); W = mixw(W, A, kt)
        hem = ss(1.01, .875, y) * (.50 + .42 * ss(-.03, .07, z)); r = ss(-.07, .07, x); return mixw(W, {'hipH' + S: r, 'hipH' + ('R' if S == 'L' else 'L'): 1 - r}, hem)   # the front of the hem rides on the thighs
    if part == 'legs':
        W = chain(y, ['hips', 'spine1'], [(1.0, .06)])
        A = chain(.90 - y, ['thigh' + S, 'kneeH' + S, 'shin' + S, 'foot' + S], [(.375, .04), (.445, .04), (.795, .03)])
        t = .90 - y - .35 * np.clip(-z, 0, .1) + .30 * np.clip(z, 0, .1)
        hh = ss(-.075, .02, t); th = ss(-.005, .095, t); c = ss(.004, .05, x + .12 * ss(.05, .16, t))
        W = mixw(W, {'hipH' + S: np.ones(len(p))}, hh * c); return mixw(W, A, th * np.maximum(c, ss(.08, .14, t)))
    zf = z + .015
    W = chain(zf, ['foot' + S, 'toe' + S], [(.108, .022)]); return W
PRI = ['head', 'hair', 'top', 'legs', 'shoe', 'sole', 'handL', 'handR']
def sd(n, p):
    fn, lo, hi, *_ = PARTS[n]; lo = np.array(lo) + .002; hi = np.array(hi) - .002; q = np.clip(p, lo, hi).astype(f32); return fn(q) + ln((p - q).astype(f32))
def make(q):
    Ps, Ns, Js, Ws, Cs, Is, off = [], [], [], [], [], [], 0; stats = {}
    for n, spec in PARTS.items():
        fn = spec[0]; v = src[f'{n}_{q}_v'].astype(f32); t = src[f'{n}_{q}_t']
        for _ in range(3):
            g = grad(fn, v); d = fn(v); v = (v - np.clip(d, -.004, .004)[:, None] * g / np.maximum((g * g).sum(-1, keepdims=True), .25)).astype(f32)
        N = nrm(grad(fn, v, .0022 if n not in ('handL', 'handR') else .0012))
        # remove what other parts hide
        hid = np.zeros(len(v), bool)
        for o in PARTS:
            if o != n and not (n, o) in (('top', 'head'),): hid |= sd(o, v) < np.where((n == 'legs') & (v[:, 1] > .925), -.002, -.009 if o != 'hair' else -.006)
        t = t[~hid[t].all(1)]
        fnm = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); bad = (fnm * N[t].sum(1)).sum(1) < 0
        if bad.mean() > .5: t = t[:, ::-1]
        use = np.unique(t); mp = -np.ones(len(v), int); mp[use] = np.arange(len(use)); t = mp[t]; v = v[use]; N = N[use]
        ao = np.zeros(len(v)); ww = 0
        for h, w in ((.012, 1), (.03, .8), (.06, .5), (.10, .3)):
            e = everything((v + N * h).astype(f32)); ao += w * np.clip(1 - e / h, 0, 1); ww += w
        ao = np.clip(1 - 1.25 * ao / ww, 0.12, 1)
        lap = np.clip(.5 + 55 * (fn((v + N * .008).astype(f32)) - .008) * .9, 0, 1)   # concave < .5
        W = np.zeros((len(v), len(NAMES)))
        for S in 'LR':
            side = (v[:, 0] >= 0) if S == 'L' else (v[:, 0] < 0)
            if n.startswith('hand') and n[-1] != S: continue
            for b, w in weights(n, v, S).items(): W[side if not n.startswith('hand') else slice(None), IDX[b]] += (w * np.ones(len(v)))[side if not n.startswith('hand') else slice(None)]
        o = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, o, 1); w /= w.sum(1, keepdims=True)
        wi = np.round(w * 255).astype(int); wi[:, 0] += 255 - wi.sum(1)
        Ps.append(v); Ns.append(N); Js.append(np.where(wi > 0, o, 0)); Ws.append(wi); Cs.append(np.stack([np.full(len(v), spec[6] / 8), ao, lap, np.ones(len(v))], 1)); Is.append(t + off); off += len(v); stats[n] = len(t)
    print(q, off, 'verts', sum(stats.values()), 'tris', stats)
    return [np.concatenate(a) for a in (Ps, Ns, Js, Ws, Cs, Is)]
G = dict(asset=dict(version='2.0', generator='GlowMotion coach builder'), scene=0, scenes=[dict(nodes=[0])], nodes=[dict(name='coach', children=[1])], meshes=[], accessors=[], bufferViews=[], materials=[dict(name='coach')], skins=[]); buf = b''
def acc(a, ct, ty, tgt=None, norm=False, mm=False):
    global buf
    buf += b'\0' * (-len(buf) % 4); b = a.tobytes(); G['bufferViews'].append({k: v for k, v in dict(buffer=0, byteOffset=len(buf), byteLength=len(b), target=tgt).items() if v is not None}); buf += b
    d = dict(bufferView=len(G['bufferViews']) - 1, componentType=ct, count=len(a) if ty != 'SCALAR' else a.size, type=ty)
    if norm: d['normalized'] = True
    if mm: d['min'] = a.min(0).tolist(); d['max'] = a.max(0).tolist()
    G['accessors'].append(d); return len(G['accessors']) - 1
for i, n in enumerate(NAMES):
    ch = [j + 1 for j in range(len(NAMES)) if PAR[j] == i]; nd = dict(name=n, translation=(POS[i] - (POS[PAR[i]] if PAR[i] is not None else 0)).tolist())
    if ch: nd['children'] = ch
    G['nodes'].append(nd)
ib = np.tile(np.eye(4, dtype=f32), (len(NAMES), 1, 1)); ib[:, 3, :3] = -POS
G['skins'].append(dict(joints=list(range(1, len(NAMES) + 1)), skeleton=1, inverseBindMatrices=acc(ib.reshape(-1, 16), 5126, 'MAT4')))
for q in ('hi', 'lo'):
    p, n, j, w, c, i = make(q); n8 = np.zeros((len(n), 4), np.int8); n8[:, :3] = np.round(n * 127)
    G['bufferViews']  # normals are stored as int8 (KHR_mesh_quantization)
    at = dict(POSITION=acc(p.astype(f32), 5126, 'VEC3', 34962, mm=True), JOINTS_0=acc(j.astype(np.uint8), 5121, 'VEC4', 34962), WEIGHTS_0=acc(w.astype(np.uint8), 5121, 'VEC4', 34962, True), COLOR_0=acc(np.round(c * 255).astype(np.uint8), 5121, 'VEC4', 34962, True))
    a = acc(n8, 5120, 'VEC3', 34962, True); G['bufferViews'][G['accessors'][a]['bufferView']]['byteStride'] = 4; at['NORMAL'] = a
    G['meshes'].append(dict(name='coach_' + q, primitives=[dict(attributes=at, indices=acc(i.astype(np.uint16).ravel(), 5123, 'SCALAR', 34963), material=0)]))
    G['nodes'].append(dict(name='coach_' + q, mesh=len(G['meshes']) - 1, skin=0)); G['scenes'][0]['nodes'].append(len(G['nodes']) - 1)
G['extensionsUsed'] = G['extensionsRequired'] = ['KHR_mesh_quantization']; buf += b'\0' * (-len(buf) % 4); G['buffers'] = [dict(byteLength=len(buf))]
js = json.dumps(G, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
open(sys.argv[2], 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(buf)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(buf), b'BIN\0') + buf); print('GLB', 28 + len(js) + len(buf))
