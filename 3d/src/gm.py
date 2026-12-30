"""GlowMotion Blender library: geometry + materials. 1 Blender unit = 10 mm."""
import bpy, math, os, numpy as np
from mathutils import Vector, Matrix
WORK = os.environ.get('GM_WORK', os.path.join(os.path.dirname(os.path.abspath(__file__)), '_work'))
TEX = os.path.join(WORK, 'tex'); U = .1

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def lin(h):
    if isinstance(h, str): h = [int(h[i:i+2], 16)/255 for i in (1, 3, 5)]
    return tuple(c/12.92 if c <= .04045 else ((c+.055)/1.055)**2.4 for c in h) + (1,)

# ---------------------------------------------------------------- materials
_m = {}
def mat(name, color='#ffffff', rough=.4, metal=0, emit=None, es=0, coat=0, coat_r=.05, tex=None, emit_tex=None, bump=0, sss=0, sheen=0, trans=0, alpha=1, spec=.5):
    if name in _m:
        try: _m[name].name; return _m[name]
        except ReferenceError: pass
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; I = b.inputs
    I['Base Color'].default_value = lin(color); I['Roughness'].default_value = rough; I['Metallic'].default_value = metal
    I['Coat Weight'].default_value = coat; I['Coat Roughness'].default_value = coat_r; I['Specular IOR Level'].default_value = spec
    I['Transmission Weight'].default_value = trans; I['Alpha'].default_value = alpha
    if sss: I['Subsurface Weight'].default_value = sss; I['Subsurface Radius'].default_value = (1, .5, .8); I['Subsurface Scale'].default_value = .18
    if sheen: I['Sheen Weight'].default_value = sheen; I['Sheen Roughness'].default_value = .4
    if emit: I['Emission Color'].default_value = lin(emit); I['Emission Strength'].default_value = es
    def img(f):
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.join(TEX, f), check_existing=True); t.extension = 'EXTEND'; return t
    if tex: nt.links.new(img(tex).outputs[0], I['Base Color'])
    if emit_tex: nt.links.new(img(emit_tex).outputs[0], I['Emission Color']); I['Emission Strength'].default_value = es
    if bump:
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 55; n.inputs['Detail'].default_value = 2
        c = nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(c.outputs['Object'], n.inputs['Vector'])
        bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .02
        nt.links.new(n.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs[0], I['Normal'])
    _m[name] = m; return m

def camera_split(m, cam, light):
    """emission `cam` for camera/glossy rays, `light` for the light thrown on the surroundings"""
    nt = m.node_tree; b = nt.nodes['Principled BSDF']; lp = nt.nodes.new('ShaderNodeLightPath')
    mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'FLOAT'; mx.inputs[2].default_value = cam; mx.inputs[3].default_value = light
    nt.links.new(lp.outputs['Is Diffuse Ray'], mx.inputs[0]); nt.links.new(mx.outputs[0], b.inputs['Emission Strength']); return mx

def tube_mat(name='tube', light=5.0, body=1.0):
    """frosted light tube: saturated gradient at the limb, near-white core in the middle, glossy skin"""
    if name in _m:
        try: _m[name].name; return _m[name]
        except ReferenceError: pass
    m = mat(name, '#d9d4ff', rough=.35, coat=1, coat_r=.06); nt = m.node_tree; L = nt.links; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (.03, .03, .05, 1)
    def img(f):
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.join(TEX, f), check_existing=True); t.extension = 'EXTEND'; return t
    a, s = img('tube.png'), img('tube_soft.png')
    lw = nt.nodes.new('ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value = .5
    rp = nt.nodes.new('ShaderNodeMapRange'); rp.interpolation_type = 'SMOOTHERSTEP'
    rp.inputs['From Min'].default_value = .0; rp.inputs['From Max'].default_value = .66
    L.new(lw.outputs['Facing'], rp.inputs['Value'])
    mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'
    L.new(rp.outputs[0], mx.inputs[0]); L.new(s.outputs[0], mx.inputs[6]); L.new(a.outputs[0], mx.inputs[7])
    L.new(mx.outputs[2], b.inputs['Emission Color'])
    camera_split(m, 1.0*body, light); return m

# ---------------------------------------------------------------- mesh builders
def obj(name, verts, faces, material=None, uv=None, smooth=True, parent=None):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(map(float, v)) for v in verts], [], faces); me.update()
    if uv is not None:
        lay = me.uv_layers.new(name='UVMap'); vi = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', vi)
        lay.data.foreach_set('uv', np.asarray(uv, np.float32)[vi].ravel())
    if smooth: me.shade_smooth()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    if material: me.materials.append(material)
    if parent: o.parent = parent
    return o

def npmesh(name, v, f, material, uv=None, parent=None):
    me = bpy.data.meshes.new(name); me.vertices.add(len(v)); me.vertices.foreach_set('co', v.astype(np.float32).ravel())
    me.loops.add(f.size); me.loops.foreach_set('vertex_index', f.astype(np.int32).ravel())
    me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(0, f.size, 3, dtype=np.int32))
    if uv is not None:
        me.uv_layers.new(name='UVMap').data.foreach_set('uv', uv[f.ravel()].astype(np.float32).ravel())
    me.update(calc_edges=True); me.validate(); me.shade_smooth()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); me.materials.append(material)
    if parent: o.parent = parent
    return o

def fillet(pts, seg=6):
    """profile [(r, z, bevel)] -> polyline with rounded corners"""
    out = []; n = len(pts)
    for i, p in enumerate(pts):
        r = p[2] if len(p) > 2 else 0; P = np.array(p[:2], float)
        if r <= 0 or i in (0, n-1): out.append(P); continue
        A = np.array(pts[i-1][:2], float) - P; B = np.array(pts[i+1][:2], float) - P
        la, lb = np.linalg.norm(A), np.linalg.norm(B); A /= la; B /= lb
        c = min(r, la*.49, lb*.49); p0, p2 = P + A*c, P + B*c
        for k in range(seg+1):
            t = k/seg; out.append((1-t)**2*p0 + 2*t*(1-t)*P + t*t*p2)
    return np.array(out)

def lathe(name, pts, material, seg=128, fil=6, arc=None, uvz=None, parent=None, raw=False):
    """revolve an (r, z) mm profile about Z"""
    P = (np.array([p[:2] for p in pts], float) if raw else fillet(pts, fil)) * U
    if np.sum((P[1:, 0]+P[:-1, 0])*np.diff(P[:, 1])) < 0: P = P[::-1]
    n = len(P); a = np.linspace(0, 2*np.pi, seg, endpoint=False); v = []; f = []; uv = []; idx = []
    z0, z1 = (P[:, 1].min(), P[:, 1].max()) if uvz is None else (uvz[0]*U, uvz[1]*U)
    for r, z in P:
        t = (z-z0)/max(z1-z0, 1e-6)
        if r < 1e-6: idx.append([len(v)]*seg); v.append((0, 0, z)); uv.append((.5, t))
        else:
            idx.append(list(range(len(v), len(v)+seg)))
            v += [(r*math.cos(x), r*math.sin(x), z) for x in a]; uv += [(.5, t)]*seg
    for i in range(n-1):
        for j in range(seg):
            k = (j+1) % seg; q = [idx[i][j], idx[i][k], idx[i+1][k], idx[i+1][j]]; q2 = list(dict.fromkeys(q))
            if len(q2) > 2: f.append(q2)
    return obj(name, v, f, material, uv, parent=parent)

def torus(name, R, r, z, material, seg=128, ms=20, parent=None, sq=1):
    pts = [(R + r*math.cos(t), z + sq*r*math.sin(t)) for t in np.linspace(0, 2*np.pi, ms+1)]
    return lathe(name, pts, material, seg, parent=parent, raw=True)

def rrect(w, h, r, n=12):
    r = min(r, w/2-1e-3, h/2-1e-3); out = []
    for cx, cy, a0 in ((w/2-r, h/2-r, 0), (-w/2+r, h/2-r, 90), (-w/2+r, -h/2+r, 180), (w/2-r, -h/2+r, 270)):
        for k in range(n+1): a = math.radians(a0 + 90*k/n); out.append((cx+r*math.cos(a), cy+r*math.sin(a)))
    return out

def loft(name, w, h, r, levels, material, n=12, parent=None, uvfull=False, capa=True, capb=True):
    """rounded-rect body in XY; levels [(inset, z)] in mm, bottom to top"""
    v = []; f = []; uv = []; m = 4*(n+1)
    for ins, z in levels:
        for x, y in rrect(w-2*ins, h-2*ins, max(r-ins, .05), n): v.append((x*U, y*U, z*U)); uv.append((x/w+.5, y/h+.5))
    for i in range(len(levels)-1):
        for j in range(m): k = (j+1) % m; f.append((i*m+j, i*m+k, (i+1)*m+k, (i+1)*m+j))
    if capa: f.append(tuple(range(m-1, -1, -1)))
    if capb: f.append(tuple(range((len(levels)-1)*m, len(levels)*m)))
    return obj(name, v, f, material, uv, parent=parent)

def box(name, w, h, d, r, bev, material, loc=(0, 0, 0), parent=None):
    """rounded box w (x) h (y) d (z), centred, mm"""
    b = bev; lv = [(b, -d/2), (b*.3, -d/2+b*.3), (0, -d/2+b), (0, d/2-b), (b*.3, d/2-b*.3), (b, d/2)]
    o = loft(name, w, h, r, lv, material, 5, parent); o.location = [c*U for c in loc]; flat(o); return o

def flat(o, ang=40):
    """smooth shading with sharp edges above `ang`"""
    o.data.set_sharp_from_angle(angle=math.radians(ang)); return o

def empty(name, parent=None):
    e = bpy.data.objects.new(name, None); bpy.context.scene.collection.objects.link(e); e.parent = parent; return e

# ---------------------------------------------------------------- controller (mm, base of cap at z=0)
def controller(root=None, seg=128, light=5.0):
    """returns dict of named groups (empties), all at the assembled position"""
    root = root or empty('controller'); G = {k: empty(k, root) for k in ('tube', 'collar', 'shell', 'grip', 'cap')}
    grey = mat('shell_grey', '#cfd0da', rough=.22, coat=1, coat_r=.08); black = mat('rubber', '#15151c', rough=.62, spec=.35, bump=.12)
    chrome = mat('chrome', '#e8eaf2', rough=.07, metal=1); cy = mat('cyan_glow', '#0d3a44', emit='#35e8ff', es=1.0)
    if cy.node_tree.nodes.get('Light Path') is None: camera_split(cy, 1.15, 5)
    gloss = mat('button_black', '#0b0b12', rough=.12, coat=1); pink = mat('pink_glow', '#401024', emit='#ff5fc4', es=1.2)
    # light tube: flat softly rounded top
    lathe('tube_body', [(0, 128), (15, 128), (15, 310, 5.2), (0, 310.6)], tube_mat(light=light), seg, 12, uvz=(130, 310), parent=G['tube'])
    # collar
    lathe('collar_glow', [(14, 123.2), (20.6, 123.2, .8), (20.9, 128.6, 1.2), (14.5, 128.6)], cy, seg, parent=G['collar'])
    torus('collar_chrome', 18.9, 1.55, 130.0, chrome, seg, 24, G['collar'], sq=.9)
    lathe('collar_seat', [(17.6, 129.2), (17, 130.6, .5), (15.05, 130.2)], black, seg, parent=G['collar'])
    # glossy shell, flared at the collar
    prof = [(12, 77), (19.0, 77, 1.6)] + [(19.0+2.0*(max(0, (z-104)/17.0))**2.1, z) for z in np.linspace(82, 121, 26)] + [(21.0, 123.6, 1.3), (14, 123.6)]
    lathe('shell_body', prof, grey, seg, parent=G['shell'])
    def front(name, pts, m, z, r0, x=0, s=64):
        o = lathe(name, pts, m, s, parent=G['shell']); y = -math.sqrt(max(r0*r0-x*x, 0))
        o.rotation_euler = (math.radians(90), 0, math.asin(x/r0)); o.location = (x*U, y*U, z*U); return o
    zb = 101.5
    front('button_bezel', [(6.3, -1.8), (8.7, -1.8), (8.7, .75, .7), (7.2, 1.05, .5), (6.9, .2, .3), (6.9, -1)], chrome, zb, 19.0)
    front('button', [(0, .25), (3, .32), (6.3, .85, .5), (6.85, .1, .3), (6.85, -1.5)], gloss, zb, 19.0)
    front('button_ring', [(2.35, .15), (2.35, .75, .25), (4.35, .88, .25), (4.35, .15)], pink, zb, 19.0)
    for i in (-1, 0, 1): front(f'led_{i+2}', [(0, .55), (.8, .5), (1.45, 0), (1.45, -.6)], cy, 86.5, 19.0, i*4.7, 32)
    # ribbed grip
    p = [(12, 25.4), (17.2, 25.4)]; pitch = 51.0/15
    for i in range(15):
        for k in range(1, 12): t = k/12; p.append((16.9 + 1.75*math.sin(math.pi*t)**.6, 25.6 + (i+t)*pitch))
        if i < 14: p.append((16.75, 25.6 + (i+1)*pitch))
    p += [(17.2, 76.8), (12, 76.8)]
    lathe('grip_body', p, black, seg, parent=G['grip'], raw=True)
    # end cap
    lathe('cap_body', [(0, .8), (8.2, .8), (8.6, 0), (17.2, 0, 3.2), (18.9, 7, 2), (19.0, 24, 1.5), (18.2, 25.6, .8), (12, 25.6)], grey, seg, parent=G['cap'])
    gold = mat('gold', '#e0b060', rough=.25, metal=1)
    for R in (3.2, 6): torus(f'cap_contact_{R}', R, .55, .7, gold, 64, 10, G['cap'])
    return root, G

def internals(root=None):
    root = root or empty('internals'); G = {k: empty(k, root) for k in ('core', 'pcb', 'imu', 'battery', 'motor')}
    pcbm = mat('pcb', '#2a1f6b', rough=.35, coat=.6); gold = mat('gold', '#e0b060', rough=.25, metal=1); steel = mat('steel', '#c4c6d0', rough=.28, metal=1)
    chip = mat('chip', '#121218', rough=.45); black = mat('rubber', '#15151c', rough=.62); white = mat('white_pl', '#e9e9f0', rough=.45)
    # LED strip core: hex aluminium spine with 4 visible faces of LEDs
    lathe('core_spine', [(0, 134), (5.2, 134, .5), (5.2, 298, .5), (0, 298)], mat('alu', '#b9bccb', rough=.35, metal=1), 6, parent=G['core']); flat(G['core'].children[0])
    lathe('core_foot', [(0, 126), (11, 126, 1), (11, 131, 1), (6.5, 134, 1), (0, 134)], white, 64, parent=G['core'])
    N = 16
    for s in range(6):
        a = math.radians(30+60*s); e = empty(f'strip_{s}', G['core']); e.rotation_euler = (0, 0, a+math.pi/2)
        q = box(f'strip_pcb_{s}', 4.6, 160, .5, .4, .1, mat('strip', '#1d1a30', rough=.4), (0, 0, 0), e); q.rotation_euler = (math.pi/2, 0, 0); q.location = (0, -.475, 21.6)
        for i in range(N):
            t = (i+.5)/N; led = box(f'led_{s}_{i}', 3.7, 3.7, 1.1, .5, .2, tube_led(i, N), (0, 0, 0), e); led.rotation_euler = (math.pi/2, 0, 0); led.location = (0, -.55, (138+156*t)*U)
    # main PCB (upright, facing -Y)
    g = G['pcb']; e = empty('pcb_r', g); e.rotation_euler = (math.pi/2, 0, 0); e.location = (0, 0, 7.6)
    box('board', 25, 66, 1.6, 3, .2, pcbm, (0, 0, 0), e)
    box('esp32s3_module', 18, 25.5, .8, .6, .15, chip, (0, 17, 1.2), e); box('esp32s3_can', 15.8, 17.6, 2.4, .8, .3, steel, (0, 14.2, 2.7), e)
    for i in range(6): box(f'ant_{i}', 1.0 if i % 2 else 14, 4.2 if i % 2 else .7, .1, .1, .02, gold, ((-6.5+i*2.6) if i % 2 else 0, 27+(0 if i % 2 else (i-2)*.9), 1.65), e)
    box('usb_ctrl', 6, 6, 1, .3, .12, chip, (-5.5, -9, 1.3), e); box('pmic', 5, 5, 1, .3, .12, chip, (5.5, -8, 1.3), e); box('driver', 4, 7, 1.2, .3, .12, chip, (6.5, -18, 1.4), e)
    box('jst', 7, 5, 4.5, .4, .25, white, (-6.5, -26, 3), e); box('inductor', 5, 5, 3, 1, .4, mat('ind', '#3c3c48', rough=.6), (-6, -17.5, 2.3), e)
    rng = np.random.default_rng(4)
    for i in range(22):
        x = -10.8 if i % 2 else 10.8; y = -28+i*1.35 + (3 if i % 2 else 0)
        box(f'smd_{i}', 1.0, 1.7, .7, .1, .08, mat('smd1', '#a8794e', rough=.5) if i % 3 else chip, (x*.98, y, 1.15), e)
    for sx in (-1, 1):
        for sy in (-1, 1): 
            o = torus(f'hole_{sx}{sy}', 1.7, .45, 0, gold, 32, 8, e); o.location = (sx*.97, sy*3.0, .085)
    # IMU breakout
    e = empty('imu_r', G['imu']); e.rotation_euler = (math.pi/2, 0, 0); e.location = (0, 0, 11.6)
    box('imu_board', 18, 15, 1.4, 2, .2, mat('pcb2', '#123c5a', rough=.35, coat=.6), (0, 0, 0), e); box('imu_chip', 5, 5, 1.4, .3, .15, chip, (0, .8, 1.4), e)
    o = lathe('imu_dot', [(0, .06), (.35, .06), (.35, 0)], white, 24, parent=e); o.location = (-.16, .24, .211)
    for i in range(6): box(f'imu_pad_{i}', 1.5, 2, .12, .5, .03, gold, (-6.25+2.5*i, -5.4, .75), e)
    # battery
    e = empty('bat_r', G['battery']); e.rotation_euler = (math.pi/2, 0, 0); e.location = (0, 0, 3.9)
    box('cell', 25, 48, 9.5, 3.2, 1.6, mat('cell', '#8f86c9', rough=.3, metal=.55), (0, 0, 0), e); box('cell_wrap', 25.3, 9, 9.8, 3.2, 1.6, mat('wrap', '#f0b03c', rough=.45), (0, 19.0, 0), e)
    for x, c in ((-3, '#d23a55'), (3, '#17171f')):
        cu = bpy.data.curves.new('wire', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = .075; cu.bevel_resolution = 6; sp = cu.splines.new('BEZIER'); sp.bezier_points.add(2)
        for bp, co in zip(sp.bezier_points, ((x*U, 2.3, 0), (x*U*1.2, 2.95, .1), (x*U*.5, 3.45, 0))): bp.co = co; bp.handle_left_type = bp.handle_right_type = 'AUTO'
        w = bpy.data.objects.new(f'wire_{c[1:]}', cu); bpy.context.scene.collection.objects.link(w); w.parent = e; cu.materials.append(mat('w'+c, c, rough=.4))
    # coin vibration motor
    e = empty('mot_r', G['motor']); e.rotation_euler = (math.pi/2, 0, 0); e.location = (0, 0, .95)
    lathe('motor_body', [(0, 0), (7, 0, .5), (7, 3.6, .8), (0, 3.6)], steel, 64, parent=e); lathe('motor_ring', [(2.2, 3.5), (2.2, 3.75, .1), (4.6, 3.75, .1), (4.6, 3.5)], chip, 48, parent=e)
    return root, G

def tube_led(i, n):
    from colorsys import rgb_to_hsv
    st = [(0, (38,214,255)), (.16, (48,196,255)), (.38, (112,104,255)), (.55, (178,76,255)), (.75, (255,58,200)), (1, (255,48,160))]
    t = (i+.5)/n; c = [np.interp(t, [s[0] for s in st], [s[1][k] for s in st]) for k in range(3)]
    return mat(f'led_{i}', '#20202a', rough=.3, emit='#%02x%02x%02x' % tuple(int(x) for x in c), es=1.0)

def dock(root=None, seg=160):
    root = root or empty('dock'); m = mat('dock_black', '#101017', rough=.42, coat=.35, coat_r=.3); cy = mat('cyan_glow', '#0d3a44', emit='#35e8ff', es=1)
    if cy.node_tree.nodes.get('Light Path') is None: camera_split(cy, 1.15, 5)
    lathe('dock_body', [(0, 1.2), (44, 1.2, .6), (46.2, 2.6, .6), (46.2, 4.8, .4), (47, 5.0, .3), (47.5, 7, 1.0), (45.5, 10, 2.5), (36, 14.5, 7), (26, 16.6, 3.2), (23.4, 13, 2.5), (21.8, 4.2, 1.5), (0, 4.0)], m, seg, 10, parent=root)
    lathe('dock_glow', [(45.6, 2.7), (47.6, 2.9, .7), (47.6, 4.9, .7), (45.6, 5.1)], cy, seg, parent=root)
    lathe('dock_foot', [(0, 0), (42, 0, .5), (42.5, 1.3), (0, 1.3)], mat('rubber', '#15151c', rough=.62), seg, parent=root)
    gold = mat('gold', '#e0b060', rough=.25, metal=1)
    for R in (3.2, 6): torus(f'dock_pin_{R}', R, .5, 4.2, gold, 64, 10, root)
    return root

# ---------------------------------------------------------------- watch: 40 x 48 x 11 mm, front faces -Y, centre at origin
def watch(root=None):
    root = root or empty('watch'); r = empty('watch_r', root); r.rotation_euler = (math.pi/2, 0, 0)   # local z -> -Y
    metal = mat('watch_metal', '#4b4b5e', rough=.16, metal=1); strap = mat('strap', '#1b1930', rough=.55, spec=.4, bump=.05)
    W, H, R = 40, 48, 11.5
    lv = [(4.2, -5.6), (2.4, -5.2), (1.0, -4.2), (.25, -2.8), (0, -1), (0, 1.0), (.3, 2.6), (1.0, 3.7), (1.9, 4.2), (2.3, 4.25)]
    loft('watch_case', W, H, R, lv, metal, 20, r)
    # black glass with curved edge; screen as inset emissive panel under a clear coat
    loft('watch_glass', W-4.4, H-4.4, R-2.2, [(0, 4.0), (.02, 4.7), (.35, 5.2), (1.0, 5.55), (2.0, 5.72), (3, 5.76)], mat('watch_glass', '#05050b', rough=.3, spec=.3), 20, r)
    loft('watch_screen', W-9.4, H-9.4, R-4.7, [(0, 5.775), (.01, 5.78)], mat('watch_ui', '#030308', rough=.3, spec=.25, emit='#ffffff', es=1.0, emit_tex='watch_ui.png'), 16, r, capa=False)
    ch = mat('chrome', '#e8eaf2', rough=.07, metal=1)
    prof = [(0, 23.6), (3.0, 23.6, .7), (3.6, 22.8, .3), (3.6, 20.9, .3), (2.2, 20.6), (2.2, 18)]
    c = lathe('crown', prof, metal, 72, parent=r); c.rotation_euler = (0, math.pi/2, 0); c.location = (-.1, .85, -.03)
    v = c.data.vertices
    for q in v:
        rr = math.hypot(q.co.x, q.co.y)
        if rr > .33: k = 1 + (.035 if int(round(math.atan2(q.co.y, q.co.x)/(2*math.pi)*72)) % 2 else -.02); q.co.x *= k; q.co.y *= k
    box('side_button', 3, 11, 1.2, 1.4, .5, metal, (20.0, -8, -.3), r).rotation_euler = (0, math.pi/2, 0)
    # strap: closed loop behind the case (side plane: s = local y (up), d = local -z (back))
    n = 120; a0 = math.radians(48); prof = []
    for i in range(n+1):
        t = i/n; a = math.pi/2 - a0*.0 + (2*math.pi)*(t); prof.append(a)
    path = []
    ry, rz = 25.5, 25.0; cz = -23.5
    for i in range(n+1):
        a = math.radians(52) + math.radians(256)*i/n            # from top-front, round the back, to bottom-front
        path.append((ry*math.sin(a)**1 if False else ry*np.sign(math.sin(a+0))*abs(math.sin(a))**.86, cz + rz*np.sign(math.cos(a))*abs(math.cos(a))**.86))
    # a runs from +y/front to -y/front; front ends tuck into the case
    P = [np.array(p) for p in path]; P = [np.array((20.5, -1.5))] + P + [np.array((-20.5, -1.5))]
    v = []; f = []; m = 0; sec = None
    for i, p in enumerate(P):
        t = P[min(i+1, len(P)-1)] - P[max(i-1, 0)]; t = t/np.linalg.norm(t); nrm = np.array((-t[1], t[0]))
        if np.dot(nrm, p-np.array((0, cz))) < 0: nrm = -nrm
        w = 27 - 5.0*math.sin(math.pi*min(max(i/(len(P)-1), 0), 1))**.7
        sec = rrect(w, 2.9, 1.3, 5); m = len(sec)
        for x, y in sec: v.append((x*U, (p[0]+nrm[0]*y)*U, (p[1]+nrm[1]*y)*U))
    for i in range(len(P)-1):
        for j in range(m): k = (j+1) % m; f.append((i*m+j, (i+1)*m+j, (i+1)*m+k, i*m+k))
    f += [tuple(range(m)), tuple(range((len(P)-1)*m, len(P)*m))]
    o = obj('watch_strap', v, f, strap, parent=r)
    import bmesh
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); o.data.shade_smooth()
    return root

# ---------------------------------------------------------------- Glimo
def glimo(root=None, npz=None, light=4.0, clear=False):
    """parts from glimo_sdf.py; 88 mm tall. Returns root, groups for posing."""
    D = np.load(npz or os.path.join(WORK, 'glimo.npz')); root = root or empty('glimo')
    G = {k: empty('g_'+k, root) for k in ('head', 'wing_l', 'wing_r', 'stick')}
    vio = mat('glimo_skin', '#4a35a0', rough=.36, coat=.45, coat_r=.18, sss=.15, sheen=.25)
    M = dict(body=vio, skull=vio, antenna=vio,
        face=mat('glimo_face', '#efe8ff', rough=.42, coat=.3, coat_r=.2, sss=.25), tummy=mat('glimo_tummy', '#ffb84a', rough=.25, coat=.8, coat_r=.08, emit='#ffc24b', es=1, emit_tex='tummy.png'),
        eyes=mat('glimo_eyes', '#120826', rough=.06, coat=1, tex='eye.png'), glints=mat('glint', '#ffffff', rough=.3, emit='#ffffff', es=.9), cheeks=mat('cheeks', '#ff86bd', rough=.5, sss=.2),
        smile=mat('smile', '#2b1660', rough=.3, coat=.5), balls=mat('ant_glow', '#ffc24b', rough=.25, coat=.8, emit='#ffb638', es=.85),
        wing_l=mat('wing', '#7fd8ff', rough=.18, coat=1, coat_r=.05, tex='wing.png', emit='#ffffff', es=.42, emit_tex='wing.png'), s_tube=tube_mat(light=light),
        s_chrome=mat('chrome', '#e8eaf2', rough=.07, metal=1), s_cyan=mat('cyan_glow', '#0d3a44', emit='#35e8ff', es=1.0), s_shell=mat('shell_grey', '#cfd0da', rough=.22, coat=1, coat_r=.08),
        s_grip=mat('rubber', '#15151c', rough=.62, spec=.35, bump=.12), s_cap=mat('shell_grey'))
    M['wing_r'] = M['wing_l']
    if M['tummy'].node_tree.nodes.get('Light Path') is None: camera_split(M['tummy'], .82, 2.5)
    parts = {}
    for n in [k[:-2] for k in D.files if k.endswith('_v')]:
        v, f = D[n+'_v'], D[n+'_f']; g = root; uv = None
        if n in ('skull', 'antenna', 'face', 'eyes', 'glints', 'cheeks', 'smile', 'balls'): g = G['head']
        elif n.startswith('wing'): g = G[n]
        elif n.startswith('s_'): g = G['stick']
        lo, hi = v.min(0), v.max(0)
        if n.startswith('wing'): t = np.clip((np.hypot(v[:, 0], v[:, 2]-30) - 4)/34, 0, 1)
        elif n == 's_tube':
            ax = np.array((-.10, -.05, 1)); ax /= np.linalg.norm(ax); h = (v-np.array((-33.5, -9, 36))) @ ax; t = np.clip((h-17)/31.5, 0, 1)
        elif n == 'tummy': t = np.clip(1.05-np.hypot(v[:, 0]/10, (v[:, 2]-18.5)/10.5)*.95, 0, 1)
        else: t = (v[:, 2]-lo[2])/(hi[2]-lo[2])
        uv = np.stack([np.full_like(t, .5), t], 1); piv = np.zeros(3)
        if g is G['head']: piv = np.array((0, 1, 31.0))
        elif g in (G['wing_l'], G['wing_r']): piv = np.array((3.0*(1 if n == 'wing_l' else -1), 10, 31.0))
        elif g is G['stick']: piv = np.array((-13., -1.5, 26.5))
        g.location = piv*U; parts[n] = npmesh('glimo_'+n, (v-piv)*U, f, M[n], uv, g)
    # arm weight for posing (0 torso .. 1 arm)
    v = D['body_v']; w = np.clip((-v[:, 0]-13)/8, 0, 1)*np.clip((v[:, 2]-14)/6, 0, 1); G['armw'] = w*w*(3-2*w); G['restv'] = v*U; G['parts'] = parts
    w = np.clip((v[:, 0]-13)/8, 0, 1)*np.clip((v[:, 2]-14)/6, 0, 1); G['larmw'] = w*w*(3-2*w)
    return root, G

def pose_glimo(G, arm=0., head=(0, 0, 0), wing=0., larm=0.):
    """arm: degrees of extra swing of the raised arm (+ = outwards); head: euler deg; wing: flap deg"""
    def ry(a): c, s = math.cos(a), math.sin(a); return np.array(((c, 0, s), (0, 1, 0), (-s, 0, c)))
    v = G['restv'].copy()
    for w, a, p in ((G['armw'], -math.radians(arm), np.array((-1.3, -.15, 2.65))), (G['larmw'], -math.radians(larm), np.array((1.3, -.15, 2.65)))):
        if a:
            for k in (w > 0).nonzero()[:1]:
                A = a*w[k]; d = v[k]-p; c, s = np.cos(A), np.sin(A); v[k, 0] = p[0]+c*d[:, 0]+s*d[:, 2]; v[k, 2] = p[2]-s*d[:, 0]+c*d[:, 2]
    me = G['parts']['body'].data; me.vertices.foreach_set('co', v.astype(np.float32).ravel()); me.update()
    G['stick'].rotation_euler = (0, -math.radians(arm), 0); G['head'].rotation_euler = [math.radians(a) for a in head]
    G['wing_l'].rotation_euler = (0, 0, math.radians(wing)); G['wing_r'].rotation_euler = (0, 0, -math.radians(wing))
