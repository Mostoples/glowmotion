"""Quick software preview of the npz: python preview.py in.npz out.png [views] [focus]"""
import sys, numpy as np
from PIL import Image
d = np.load(sys.argv[1]); foc = sys.argv[3] if len(sys.argv) > 3 else 'body'
C = dict(head=(200, 145, 110), handL=(200, 145, 110), handR=(200, 145, 110), hair=(60, 50, 90), top=(215, 210, 235), legs=(80, 70, 150), shoe=(235, 235, 240), sole=(150, 140, 200))
box = {'body': ((0, .87, 0), .95, 900), 'head': ((0, 1.6, 0), .16, 700), 'hand': ((.64, 1.05, 0), .14, 700), 'foot': ((0.1, .08, .03), .2, 700)}[foc]
ims = []
for a in (0, 35, 90, 180):
    c, s = np.cos(np.radians(a)), np.sin(np.radians(a)); R = np.array([[c, 0, -s], [0, 1, 0], [s, 0, c]]); H = box[2]; W = H if foc != 'body' else int(H * .8)
    img = np.full((H, W, 3), 25., np.float32); zb = np.full((H, W), -9., np.float32); k = H / 2 / box[1]
    for n in C:
        if n + '_v' not in d: continue
        v = (d[n + '_v'] - box[0]) @ R.T; t = d[n + '_t']; A, B, D = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]
        N = np.cross(B - A, D - A); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
        if N[:, 2].mean() * 0 + (N * ((A + B + D) / 3 - v.mean(0))).sum() < 0: N = -N
        sh = .25 + .6 * np.clip(N @ [.35, .5, .79], 0, 1) + .25 * np.clip(N @ [-.9, .2, -.1], 0, 1)
        if (abs(np.linalg.norm(N, axis=1) - 1) > .1).any(): pass
        m = 4 if foc == 'body' else 10
        for u in np.linspace(0, 1, m):
            for w in np.linspace(0, 1 - u, max(1, int(m * (1 - u)))):
                q = A + (B - A) * u + (D - A) * w; X = (q[:, 0] * k + W / 2).astype(int); Y = (H / 2 - q[:, 1] * k).astype(int); ok = (X >= 0) & (X < W) & (Y >= 0) & (Y < H)
                o = np.argsort(q[ok, 2]); X, Y, z, S = X[ok][o], Y[ok][o], q[ok, 2][o], sh[ok][o]
                g = z > zb[Y, X]; zb[Y[g], X[g]] = z[g]; img[Y[g], X[g]] = np.array(C[n]) * S[g, None]
    ims.append(img)
Image.fromarray(np.clip(np.concatenate(ims, 1), 0, 255).astype(np.uint8)).save(sys.argv[2])
