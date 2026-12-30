"""3D-print files (mm). print3d.py <outdir> <workdir> [statue|keychain|logo ...]  system python: numpy scikit-image manifold3d trimesh"""
import sys, os
from sdf import *
from skimage.measure import marching_cubes
import numpy as np, trimesh, manifold3d as m3, cv2
from scipy.ndimage import distance_transform_edt, map_coordinates
from PIL import Image, ImageDraw, ImageFont
import glimo_sdf as G
OUT, WORK = sys.argv[1:3]; WHAT = sys.argv[3:] or ['statue', 'keychain', 'logo']
HERE = os.path.dirname(os.path.abspath(__file__)); BR = os.path.join(HERE, '..', '..', 'brand')

def field2d(mask, px):
    """bool image (row 0 = top) -> sampler f(x, z) of signed distance in mm, image centred on 0,0"""
    d = (distance_transform_edt(~mask) - distance_transform_edt(mask)).astype(np.float32)*px; h, w = mask.shape
    def f(x, z):
        c = np.stack([((h-1)/2 - z/px).ravel(), (x/px + (w-1)/2).ravel()]); return map_coordinates(d, c, order=1, mode='nearest').reshape(x.shape).astype(np.float32)
    return f

def to_man(v, f, tol=.012):
    M = m3.Manifold(m3.Mesh64(np.asarray(v, np.float64), np.asarray(f, np.uint64)))
    if M.volume() < 0: M = m3.Manifold(m3.Mesh64(np.asarray(v, np.float64), np.asarray(f, np.uint64)[:, ::-1]))
    assert M.status() == m3.Error.NoError, M.status()
    return M.simplify(tol) if tol else M
def tm(M): q = M.to_mesh64(); return trimesh.Trimesh(np.asarray(q.vert_properties)[:, :3], np.asarray(q.tri_verts), process=False)
def big(M): return m3.Manifold.compose([k for k in M.decompose() if k.volume() > .4])
def closed(M):
    """still watertight after the 32-bit rounding of an STL file?"""
    return trimesh.load(trimesh.util.wrap_as_stream(tm(M).export(file_type='stl')), file_type='stl').is_watertight
def write_3mf(path, parts, col):
    """one object made of coloured components (core spec base materials)"""
    import zipfile
    hx = lambda n: '#%02X%02X%02X' % tuple(col[n]); N = list(parts); X = ['<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources><basematerials id="1">']
    X += [f'<base name="{n}" displaycolor="{hx(n)}"/>' for n in N] + ['</basematerials>']
    for i, n in enumerate(N):
        t = tm(parts[n]); X.append(f'<object id="{i+2}" type="model" name="{n}" pid="1" pindex="{i}"><mesh><vertices>'); X += ['<vertex x="%.6f" y="%.6f" z="%.6f"/>' % tuple(v) for v in t.vertices]
        X.append('</vertices><triangles>'); X += ['<triangle v1="%d" v2="%d" v3="%d"/>' % tuple(f) for f in t.faces]; X.append('</triangles></mesh></object>')
    k = len(N)+2; X.append(f'<object id="{k}" type="model" name="glimo_statue"><components>' + ''.join(f'<component objectid="{i+2}"/>' for i in range(len(N))) + f'</components></object></resources><build><item objectid="{k}"/></build></model>')
    with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>')
        z.writestr('_rels/.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>')
        z.writestr('3D/3dmodel.model', ''.join(X))
def main_body(M):
    P = sorted(M.decompose(), key=lambda a: -a.volume()); print('  components', len(P), [round(p.volume(), 2) for p in P[:5]]); return P[0]

def report(path, foot=None):
    t = trimesh.load(path); assert t.is_watertight and t.is_winding_consistent and t.volume > 0
    n = t.face_normals; a = t.area_faces; low = t.triangles_center[:, 2] < t.bounds[0][2]+.3
    over = (n[:, 2] < -np.cos(np.radians(45))) & ~low; bed = (n[:, 2] < -.99) & low; cm = t.center_mass
    hull = trimesh.points.PointCloud(t.triangles[bed].reshape(-1, 3)[:, :2]*1.0) if bed.any() else None
    from scipy.spatial import Delaunay
    inside = Delaunay(np.unique(t.triangles[bed].reshape(-1, 3)[:, :2].round(2), axis=0)).find_simplex(cm[:2]) >= 0
    print(f"{os.path.basename(path)}: watertight={t.is_watertight} bodies={t.body_count} euler={t.euler_number} tris={len(t.faces)} size={t.extents.round(2)} mm vol={t.volume/1000:.2f} cm3 "
          f"CoM={cm.round(2)} CoM_in_footprint={bool(inside)} bed={a[bed].sum()/100:.1f} cm2 overhang>45deg={a[over].sum()/100:.1f} cm2 ({100*a[over].sum()/a.sum():.0f}%) {os.path.getsize(path)/1e6:.1f} MB", flush=True)

def export(M, name): p = os.path.join(OUT, name); tm(M).export(p); return p

# ---------------------------------------------------------------- figure with print-safe details
def raised(p):
    """named coloured details, thickened to >= 2 mm wide"""
    return dict(face=G.face(p, .5), tummy=G.tummy(p, .9), eyes=G.eyes(p, 1.9), cheeks=G.cheeks(p, .8), smile=G.smile(p, 1.02), balls=G.balls(p),
        wings=np.minimum(G.wing(p, 1, WT), G.wing(p, -1, WT)), tube=G.s_tube(p), collar=np.minimum(G.s_chrome(p), G.s_cyan(p)), handle=np.minimum(G.s_shell(p), G.s_cap(p)), grip=G.s_grip(p))
def skin(p):
    d = smin(G.body(p), G.skull(p), 1.2); d = np.minimum(d, G.antenna(p, 1.9))
    ax = V(*G.SAX); ax = ax/np.linalg.norm(ax); c = V(*G.HAND)+ax*11.5
    return np.minimum(d, cap(p, (-22, -4, 49.5), c, 3.6, 2.8))         # web: ties the controller to the head
def figure(p):
    d = skin(p)
    for q in raised(p).values(): d = smin(d, q, .5)
    return d

LO, HI = (-46, -39, -13), (46, 36, 90)      # must clear the raised text (y = -36.3) and both wings
WT = 3.0                                    # wing half thickness (keeps the rims >= 2 mm)
def statue():
    R, H, CY = 34.0, 12.0, -1.0           # base radius, height, centre y
    S = 8; font = ImageFont.truetype(f'{BR}/fonts/Unbounded.ttf', int(8.6*S)); font.set_variation_by_axes([900])
    im = Image.new('L', (150*S, 14*S)); d = ImageDraw.Draw(im); x = 0; tr = .6*S; ws = [d.textlength(c, font=font) for c in 'GlowMotion']; x = (im.width-sum(ws)-tr*9)/2
    for c, w in zip('GlowMotion', ws): d.text((x, im.height/2), c, font=font, fill=255, anchor='lm'); x += w+tr
    m = np.asarray(im) > 127; ys = np.where(m.any(1))[0]; xs = np.where(m.any(0))[0]; print('  text', (xs[-1]-xs[0])/S, 'x', (ys[-1]-ys[0])/S, 'mm; mean stroke ~', round(4*distance_transform_edt(m)[m].mean()/S, 2))
    m = np.roll(m, int(im.height/2-(ys[0]+ys[-1])/2), 0); T = field2d(m, 1/S)
    def base(p): return rcyl(p, (0, CY, 0), (0, 0, 1), -H, .6, R, 1.2)
    def text(p):
        x, y = p[..., 0], p[..., 1]-CY; ang = np.arctan2(x, -y); r = np.hypot(x, y)
        return np.maximum(np.maximum(np.maximum(T(ang*R, p[..., 2]+H/2), r-R-1.3), R-2-r), y+4)
    def full(p):
        d = smin(figure(p), base(p), 1.6); d = np.minimum(d, text(p)); return np.maximum(d, -(p[..., 2]+H))
    v, f = mesh(full, LO, HI, .3); v[:, 2] += H; M = main_body(to_man(v, f, .015)); b = M.bounding_box(); k = 100/(b[5]-b[2]); M = M.translate((0, 0, -b[2])).scale((k, k, k)); print('  scale', round(k, 4))
    report(export(M, 'glimo_statue_100mm.stl'))
    # colour split: every colour region is cut from the same solid, so the parts are complementary
    rest = M; parts = {}
    def reg(fn, lo, hi, h=.35):
        v, f = mesh(fn, lo, hi, h); v[:, 2] += H; return to_man(v, f, .02).translate((0, 0, -b[2])).scale((k, k, k))
    d = .12; W = (-45, -34, -13), (45, 34, 91)
    # inflated by d so that no thin skin of the neighbour colour is left on top
    R_ = [('eyes_smile_dark', lambda p: np.minimum(G.eyes(p, 1.9), G.smile(p, 1.02))-d, (-15, -28, 38), (15, -8, 57)), ('cheeks_pink', lambda p: G.cheeks(p, .8)-d, (-21, -28, 37), (21, -8, 48)),
          ('face_lilac', lambda p: np.maximum(G._face2d(p, .3), np.maximum(p[..., 1]+4, np.abs(G.head(p)+.5)-1.8)), (-25, -30, 30), (25, -2, 67)),
          ('glow_amber', lambda p: np.minimum(np.maximum(G.tummy(p, .9)-d, ell(p, (0, -11, 18), (10.2, 9, 10.5))), G.balls(p)-d), (-24, -20, 4), (24, 6, 90)),
          ('tube_magenta', lambda p: G.s_tube(p)-d, *G._S), ('collar_cyan', lambda p: np.minimum(G.s_cyan(p), G.s_chrome(p))-d, *G._S),
          ('grip_black', lambda p: np.maximum(G.s_grip(p)-d, -skin(p)), *G._S), ('handle_grey', lambda p: np.maximum(np.minimum(G.s_shell(p), G.s_cap(p))-d, -skin(p)), *G._S),
          ('wings_cyan', lambda p: np.maximum(np.minimum(G.wing(p, 1, WT), G.wing(p, -1, WT))-d, -skin(p)), (-50, 0, 6), (50, 34, 64)),
          ('base_ink', lambda p: np.maximum(np.minimum(base(p), text(p))-d, p[..., 2]-.3), (-37, -38, -14), (37, 36, 2))]
    for n, fn, lo, hi in R_:
        for s in (0, .06, .11, .17, .23, .29):           # shifted grid if a pinched edge would open the part on STL export
            r = reg(fn, tuple(a+s for a in lo), hi); P, Q = big(rest ^ r), rest-r
            if closed(P) and closed(big(Q)): break
        parts[n] = P; rest = Q; print('  cut', n, 'shift', s, flush=True)
    parts['body_violet'] = rest; os.makedirs(f'{OUT}/statue_colours', exist_ok=True)
    COL = dict(eyes_smile_dark=(20, 12, 46), cheeks_pink=(255, 134, 189), face_lilac=(225, 214, 255), glow_amber=(255, 194, 75), tube_magenta=(255, 79, 200), collar_cyan=(79, 227, 255), grip_black=(24, 24, 32), handle_grey=(207, 208, 218), wings_cyan=(110, 190, 255), base_ink=(30, 24, 60), body_violet=(74, 53, 160))
    tot = 0
    for n, P in parts.items():
        keep = [c for c in P.decompose() if c.volume() > .4]; P = m3.Manifold.compose(keep); t = tm(P); t.visual.face_colors = (*COL[n], 255); t.export(f'{OUT}/statue_colours/{n}.stl')
        parts[n] = P; tot += P.volume()
        print(f'  colour {n}: bodies={len(keep)} watertight={trimesh.load(f'{OUT}/statue_colours/{n}.stl').is_watertight} vol={P.volume()/1000:.2f} cm3')
    print(f'  colour parts sum {tot/1000:.3f} vs statue {M.volume()/1000:.3f} cm3'); write_3mf(f'{OUT}/glimo_statue_100mm_multicolour.3mf', parts, COL)
    chk = trimesh.load(f'{OUT}/glimo_statue_100mm_multicolour.3mf'); print('  3mf objects', len(chk.geometry), 'extent', chk.extents.round(2))

# ---------------------------------------------------------------- relief keychain, printed on its back
def keychain():
    k = .455; hz = 1.35                           # xz scale; extra detail thickness
    dep = .50                                       # y compression of the relief
    def fig(p):          # p in keychain mm: x right, y up the figure, z out of the plate
        q = np.stack([p[..., 0]/k, -(p[..., 2]-2.6)/(k*dep)-1.0, p[..., 1]/k], -1)
        d = smin(np.minimum(G.body(q), G.antenna(q, 2.9)), G.skull(q), 1.2)
        for e in (G.face(q, .9), G.tummy(q, 1.8), G.eyes(q, 2.6), G.cheeks(q, 1.9), G.smile(q, 1.75), G.balls(q)-.5, G.s_tube(q)-.5, G.s_cyan(q)-.5, G.s_shell(q)-.5, G.s_grip(q), G.s_cap(q)-.4, G.wing(q, 1, 4), G.wing(q, -1, 4)): d = smin(d, e, .5)
        return d*k*dep
    # silhouette, dilated and closed -> backing plate
    px = .1; xs = np.arange(-26, 26, px); ys = np.arange(-6, 52, px); X, Y = np.meshgrid(xs, ys[::-1]); sil = np.zeros(X.shape, bool)
    for z in np.arange(-6, 14, .5): sil |= fig(np.stack([X, Y, np.full_like(X, z)], -1).astype(np.float32)) < 0
    from scipy.ndimage import binary_fill_holes, gaussian_filter
    sil = np.pad(sil, 340); g = 28.0; dil = distance_transform_edt(~sil)*px < 1.6+g; plate = gaussian_filter(binary_fill_holes(distance_transform_edt(dil)*px > g).astype(np.float32), 1.6/px) > .5; F = field2d(plate, px); x0, y0 = (xs[0]+xs[-1])/2, (ys[0]+ys[-1])/2
    LC = (0., 40.2)                                # loop centre (hole 5 mm, ring 3 mm wide)
    # relief as a filled column under the figure: no tunnels, no overhangs on the plate
    lo, hi, h = (-24, -5, -1), (24, 50, 15), .17; g, o = grid_eval(fig, lo, hi, h); g = np.minimum.accumulate(g[:, :, ::-1], 2)[:, :, ::-1]
    def full(p, F0):
        x, y, z = p[..., 0], p[..., 1], p[..., 2]; zz = np.abs(z-1.6)-1.6
        s = F(x-x0, y-y0); pl = smax(s, zz, .8); rr = np.hypot(x-LC[0], y-LC[1]); zl = np.abs(z-2.1)-2.1
        loop = smax(rr-5.6, zl, .8); d = smin(pl, np.maximum(F0, -z), .5); d = smin(d, loop, 1.0)
        return np.maximum(smax(d, 2.5-rr, .6), -z)
    n = g.shape; ax = [o[i]+h*np.arange(n[i]) for i in range(3)]
    for i in range(0, n[0], 16): g[i:i+16] = full(np.stack(np.meshgrid(ax[0][i:i+16], ax[1], ax[2], indexing='ij'), -1).astype(np.float32), g[i:i+16])
    for a in range(3): sl = [slice(None)]*3; sl[a] = [0, -1]; g[tuple(sl)] = np.maximum(g[tuple(sl)], .1)
    v, f, _, _ = marching_cubes(g, 0., spacing=(h, h, h)); v = v+o; M = main_body(to_man(v, f, .008)); b = M.bounding_box(); M = M.translate((0, -b[1], -b[2])); np.save(f'{WORK}/key_off.npy', (0, -b[1], -b[2])); print('  size', [round(b[i+3]-b[i], 2) for i in range(3)])
    report(export(M, 'glimo_keychain_45mm.stl'))

# ---------------------------------------------------------------- logo tag
def logo():
    im = Image.open(f'{BR}/mark-black.png').getchannel('A').resize((1024, 1024), Image.LANCZOS); a = np.asarray(im) > 127; ys, xs = np.where(a); D = 41.0; px = D/(ys.max()-ys.min()); print('  mark px', px)
    from skimage.measure import label
    L = label(a); print('  mark pieces', L.max(), [int((L == i).sum()) for i in range(1, L.max()+1)])
    pad = 700; a = np.pad(a, pad); th = distance_transform_edt(~a)*px < .12; F = field2d(th, px); from scipy.ndimage import binary_fill_holes
    c = 25.0; w = distance_transform_edt(~a)*px < 2.6+c; pl = binary_fill_holes(distance_transform_edt(w)*px > c); P = field2d(pl, px); h, wd = a.shape
    yy = np.where(pl.any(1))[0][0]; col = int(np.where(pl[yy+3])[0].mean()); LC = ((col-(wd-1)/2)*px, ((h-1)/2-yy)*px+1.9); print('  loop at', LC)
    def full(p):
        x, y, z = p[..., 0], p[..., 1], p[..., 2]; pl = smax(P(x, y), np.abs(z-1.5)-1.5, .8); r = np.hypot(x-LC[0], y-LC[1])
        d = np.minimum(pl, smax(F(x, y), np.abs(z-2.4)-2.4, .5)); d = smin(d, smax(r-5.6, np.abs(z-1.75)-1.75, .8), 1.); return np.maximum(smax(d, 2.5-r, .6), -z)
    v, f = mesh(full, (-34, -34, -1), (34, 40, 6), .14); M = main_body(to_man(v, f, .008)); b = M.bounding_box(); o = (-(b[0]+b[3])/2, -b[1], -b[2]); M = M.translate(o); np.save(f'{WORK}/logo_off.npy', o); np.save(f'{WORK}/logo_map.npy', (px, (wd-1)/2-pad, (h-1)/2-pad)); report(export(M, 'glowmotion_logo_keychain.stl'))

for w in WHAT: print(w, flush=True); globals()[w]()
