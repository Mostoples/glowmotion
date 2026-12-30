"""vertex colours for the keychain renders, from the final STLs (keeps render = printed shape). usage: <printdir> <workdir>"""
import sys, os
from sdf import *
import numpy as np, trimesh, glimo_sdf as G
from PIL import Image
OUT, W = sys.argv[1:3]; H = lambda h: np.array([int(h[i:i+2], 16)/255 for i in (1, 3, 5)], np.float32)
def sub(t, e):
    while True:
        v, f = trimesh.remesh.subdivide_to_size(t.vertices, t.faces, e, max_iter=12); return v.astype(np.float32), f
t = trimesh.load(f'{OUT}/glimo_keychain_45mm.stl'); v, f = sub(t, .2); off = np.load(f'{W}/key_off.npy'); p = v-off   # back to modelling coordinates
k, dep = .455, .5; q = np.stack([p[:, 0]/k, -(p[:, 2]-2.6)/(k*dep)-1, p[:, 1]/k], -1).astype(np.float32); C = np.tile(H('#4a35a0'), (len(v), 1)); C[p[:, 2] < 3.25] = H('#2a1f66')
ax = V(*G.SAX); ax /= np.linalg.norm(ax); h = np.clip((((q-V(*G.HAND)) @ ax)-17)/31.5, 0, 1); T = np.asarray(Image.open(f'{W}/tex/tube.png').convert('RGB'))[::-1, 8]/255.; tube = T[(h*511).astype(int)]
top = p[:, 2] > 3.25
for fn, c in ((lambda q: np.minimum(G.wing(q, 1, 4), G.wing(q, -1, 4)), H('#62b8ff')), (lambda q: G.s_grip(q), H('#17171f')), (lambda q: np.minimum(G.s_shell(q)-.5, G.s_cap(q)-.4), H('#cfd0da')), (lambda q: G.s_cyan(q)-.5, H('#35e8ff')), (lambda q: G.s_tube(q)-.5, tube),
              (lambda q: G.balls(q)-.5, H('#ffc24b')), (lambda q: G.face(q, .9), H('#e9e0ff')), (lambda q: G.tummy(q, 1.8), H('#ffb63e')), (lambda q: G.cheeks(q, 1.9), H('#ff86bd')), (lambda q: G.smile(q, 1.75), H('#1b0f40')), (lambda q: G.eyes(q, 2.6), H('#140a2c'))):
    body = np.minimum(np.minimum(G.body(q), G.antenna(q, 2.9)), G.skull(q)); d = fn(q); m = top & (d < .45) & (d <= body+.05); C[m] = c[m] if c.ndim == 2 else c
np.savez(f'{W}/key_glimo.npz', v=v, f=f, c=C)
t = trimesh.load(f'{OUT}/glowmotion_logo_keychain.stl'); v, f = sub(t, .4); off = np.load(f'{W}/logo_off.npy'); p = v-off; C = np.tile(H('#efeaff'), (len(v), 1))
im = Image.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'brand', 'mark.png')).convert('RGBA').resize((1024, 1024), Image.LANCZOS); a = np.asarray(im).astype(np.float32)/255; px, cx, cy = np.load(f'{W}/logo_map.npy')
rgb = a[..., :3].copy(); from scipy.ndimage import distance_transform_edt as E
ix = E(a[..., 3] < .95, return_distances=False, return_indices=True); rgb = rgb[ix[0], ix[1]]
i = np.clip(cx+p[:, 0]/px, 0, 1023).astype(int); j = np.clip(cy-p[:, 1]/px, 0, 1023).astype(int); m = (p[:, 2] > 3.3) & (np.hypot(p[:, 0]-0, 0) < 99); d = E(a[..., 3] < .5)[j, i]*px; m &= d < .6; C[m] = rgb[j, i][m]
np.savez(f'{W}/key_logo.npz', v=v, f=f, c=C); print('ok')
