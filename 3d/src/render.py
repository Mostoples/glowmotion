"""blender -b -P render.py -- <draft|final> <outdir> shot [shot...]     (raw passes; post.py adds bloom)"""
import sys, os, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np
from mathutils import Vector, Matrix
import gm; from gm import *
args = sys.argv[sys.argv.index('--')+1:]; Q, OUT, SHOTS = args[0], args[1], args[2:]; FINAL = Q == 'final'

def setup(w, h, transparent=True, spp=None):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; p = bpy.context.preferences.addons['cycles'].preferences
    p.compute_device_type = 'OPTIX'; p.get_devices()
    for d in p.devices: d.use = d.type == 'OPTIX'
    c = s.cycles; c.device = 'GPU'; c.samples = spp or (256 if FINAL else 48); c.use_adaptive_sampling = True; c.adaptive_threshold = .015 if FINAL else .05
    c.use_denoising = True; c.denoiser = 'OPTIX'; c.max_bounces = 8; c.sample_clamp_indirect = 6; s.render.use_persistent_data = True
    s.render.resolution_x, s.render.resolution_y = w, h; s.render.resolution_percentage = 100
    s.render.film_transparent = transparent; s.view_settings.view_transform = 'Standard'; s.view_settings.look = 'None'
    s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA' if transparent else 'RGB'; s.render.image_settings.color_depth = '8'; s.render.image_settings.compression = 15
    wd = bpy.data.worlds.new('w'); s.world = wd; return s

def world(col, st):
    w = bpy.context.scene.world; w.use_nodes = True; b = w.node_tree.nodes.get('Background'); b.inputs[0].default_value = lin(col); b.inputs[1].default_value = st

LIGHTS = []
def area(loc, target, size, power, color='#ffffff', sy=None, cam=False, spread=180):
    l = bpy.data.lights.new('area', 'AREA'); l.energy = power; l.color = lin(color)[:3]; l.size = size; l.spread = math.radians(spread)
    if sy: l.shape = 'RECTANGLE'; l.size_y = sy
    o = bpy.data.objects.new('area', l); bpy.context.scene.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(target)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = cam; LIGHTS.append(o); return o

def camera(loc, target, lens=85, fstop=None, focus=None, shift=(0, 0), roll=0):
    c = bpy.data.cameras.new('cam'); c.lens = lens; c.sensor_width = 36; c.sensor_fit = 'AUTO'; o = bpy.data.objects.new('cam', c); bpy.context.scene.collection.objects.link(o)
    o.location = loc; o.rotation_euler = (Vector(target)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); c.shift_x, c.shift_y = shift; c.clip_end = 2000
    if roll: o.rotation_euler.rotate_axis('Z', math.radians(roll))
    if fstop: c.dof.use_dof = True; c.dof.aperture_fstop = fstop; c.dof.focus_distance = (Vector(focus or target)-Vector(loc)).length
    bpy.context.scene.camera = o; return o

def unlink_floor():
    """studio lights must not mirror as hard rectangles in the glossy floor"""
    fl = bpy.data.objects.get('floor')
    if not fl: return
    col = bpy.data.collections.new('no_floor'); col.objects.link(fl); col.collection_objects[0].light_linking.link_state = 'EXCLUDE'
    for l in LIGHTS: l.light_linking.receiver_collection = col

def shoot(name, glow=True):
    s = bpy.context.scene; unlink_floor() if 'no_floor' not in bpy.data.collections else None; s.render.filepath = os.path.join(OUT, name+'__a.png'); bpy.ops.render.render(write_still=True)
    if not glow: return
    for l in LIGHTS: l.hide_render = True
    bg = s.world.node_tree.nodes['Background'].inputs[1]; old = bg.default_value; bg.default_value = 0
    sp = s.cycles.samples; s.cycles.samples = 24; rp = s.render.resolution_percentage; s.render.resolution_percentage = 50
    s.render.filepath = os.path.join(OUT, name+'__g.png'); bpy.ops.render.render(write_still=True)
    s.cycles.samples = sp; s.render.resolution_percentage = rp; bg.default_value = old
    for l in LIGHTS: l.hide_render = False

def tube_strips(x, z, s=1.):
    """narrow, bright strips: the two long highlights on the tube"""
    for a, w, p in ((-17, 1.3, 620), (13, .7, 260)): area((x+a*s, -34*s, z+4), (x, 0, z+4), w*s, p*s*s, '#ffffff', sy=44*s)

def studio(c=(0, 0, 10), s=1., k=1., strips=True):
    """soft key + two long strips (the long highlights) + cool and warm rims"""
    x, y, z = c; T = c; world('#b9b4e6', .32*k)
    P = lambda a, b, d: (x+a*s, y+b*s, z+d*s)
    if strips: tube_strips(x, z, s)
    area(P(-22, -26, 22), T, 16*s, 5200*k*s*s, '#fff6ee'); area(P(26, -24, 6), T, 5*s, 1500*k*s*s, '#ece6ff', sy=34*s)
    area(P(-30, 14, 8), T, 6*s, 4200*k*s*s, '#66dcff', sy=36*s); area(P(30, 16, 12), T, 6*s, 4600*k*s*s, '#ff7ac0', sy=36*s); area(P(0, -14, 36), T, 18*s, 2200*k*s*s, '#ffffff')

def docked(tilt=8.5, light=5.0, yaw=0):
    r = empty('station'); d = dock(); d.parent = r; c, G = controller(light=light); c.parent = r
    c.location = (-.12, 0, .72); c.rotation_euler = (math.radians(-1.5), math.radians(tilt), math.radians(yaw)); return r, c, G

def S(w, h): k = 1 if FINAL else .5; return int(w*k), int(h*k)

# ------------------------------------------------------------------ shots
def stick_hero():
    setup(*S(2000, 3200)); r, c, G = docked(); studio((1, 0, 15), 1.15)
    camera((-5, -92, 27), (2.0, 0, 15.6), 88)
    shoot('stick_hero')

def explode_offsets(G, I, t):
    """t 0..1. Outer parts lift along the axis; the internals slide out to the right."""
    e = lambda a, b: (lambda x: x*x*x*(x*(6*x-15)+10))(min(max((t-a)/(b-a), 0), 1))
    up = dict(cap=1.6, grip=3.4, shell=5.6, collar=7.6, tube=9.4)
    for k, z in up.items(): G[k].location.z = z*e(0, .62)
    out = e(.38, 1)
    tgt = dict(motor=(9.2, 0, 3.2), battery=(9.2, 0, 4.7), pcb=(9.2, 0, 7.6), imu=(9.2, 0, 11.3), core=(9.2, 0, 11.6))
    for k, p in tgt.items():
        mid = Vector((0, 0, p[2]*e(0, .62))); I[k].location = mid.lerp(Vector(p), out); I[k].scale = (1, 1, 1) if t > .002 else (0, 0, 0)   # hidden inside the closed shell until it opens

def stick_exploded():
    setup(*S(2000, 3400)); d = dock(); c, G = controller(light=2.5); c.location.z = 1.2; ci, I = internals(); ci.location.z = .4
    explode_offsets(G, I, 1); studio((5, 0, 21), 1.45, 1.05)
    area((9, -30, 10), (9, 0, 8), 9, 1500, '#ffffff', sy=20); camera((-14, -150, 40), (4.6, 0, 20.9), 116); shoot('stick_exploded')

def watch_shot():
    setup(*S(2400, 2600)); w = watch(); w.rotation_euler = (math.radians(-6), 0, math.radians(-24)); studio((0, 0, 0), .55, .8, False)
    camera((0, -34, 5), (0.35, 1.0, -.1), 128); shoot('watch')

def compose(light=5.0):
    # the watch is shown at 1.68x beside the controller for legibility, as in the reference image (not a scale drawing)
    r, c, G = docked(light=light); w = watch(); w.rotation_euler = (math.radians(-9), 0, math.radians(-17)); w.scale = (1.68,)*3; w.location = (13.6, -11.0, 4.4); return r, c, G, w

def system():
    setup(*S(2600, 3200)); compose(); studio((5, 0, 13), 1.2)
    camera((2, -68, 21), (5.6, 0, 14.6), 58); shoot('system')

def stage(col='#16122e', floor_r=.2):
    """ink floor + softly lit wall with an out-of-focus crowd of light points"""
    fl = mat('floor', '#0d0a1c', rough=floor_r, spec=.6); nt = fl.node_tree; n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 3.; n.inputs['Detail'].default_value = 6
    tc = nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(tc.outputs['Object'], n.inputs['Vector']); mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = floor_r*.75; mr.inputs['To Max'].default_value = floor_r*1.35
    nt.links.new(n.outputs[0], mr.inputs[0]); nt.links.new(mr.outputs[0], nt.nodes['Principled BSDF'].inputs['Roughness'])
    obj('floor', [(-300, -200, 0), (300, -200, 0), (300, 70, 0), (-300, 70, 0)], [(0, 1, 2, 3)], fl, smooth=False)
    obj('wall', [(-300, 70, 0), (300, 70, 0), (300, 70, 200), (-300, 70, 200)], [(0, 1, 2, 3)], mat('wall', col, rough=.75), smooth=False)

def bokeh(n=70, y=(34, 66), x=(-60, 60), z=(2, 34), seed=3, avoid=None, e=1.0, r=(.16, .34)):
    rng = np.random.default_rng(seed); cols = ['#4FE3FF', '#7C5CFF', '#FF4FA3', '#9a7dff', '#4FE3FF', '#FFC24B']
    for i in range(n):
        p = (rng.uniform(*x), rng.uniform(*y), rng.uniform(*z)**1); rr = rng.uniform(*r); c = cols[rng.integers(len(cols))]
        if avoid and avoid(p): continue
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=rr, location=p); bpy.context.object.data.materials.append(mat('bk'+c, '#000000', emit=c, es=e))

def scene_stick_dark():
    setup(3840, 2160, False, 320 if FINAL else 40); compose(light=9); stage(); world('#5a4fb0', .05)
    if not FINAL: bpy.context.scene.render.resolution_percentage = 50
    bokeh(90, y=(40, 68), x=(-75, 90), z=(1.5, 30), avoid=lambda p: -16 < p[0] < 26 and p[2] > 4, e=1.6, r=(.22, .48))
    area((-24, -26, 30), (3, 0, 10), 14, 2600, '#cfc6ff'); area((34, -10, 18), (8, 0, 8), 5, 1500, '#ff8ac6', sy=26); area((-26, 16, 16), (0, 0, 12), 5, 2200, '#5fdcff', sy=30)
    area((22, -26, 14), (13, -5, 3), 5, 700, '#ffffff', sy=12); area((4, 40, 30), (4, 70, 16), 34, 30000, '#5a43d8'); tube_strips(3, 13); area((26, 4, 9), (13.6, -11, 4.4), 3, 900, '#ff8ac6', sy=12); area((2, 6, 12), (13.6, -11, 5), 3, 700, '#7fe0ff', sy=8)
    camera((0, -84, 13.5), (6.5, 0, 14.6), 43.5, fstop=.5, focus=(2, -4, 10)); shoot('scene_stick_dark')

def glimo_studio(k=1.):
    area((2, -30, 7), (0, 0, 5), 12, 620*k, '#fffaf4')
    world('#c7bfff', .42*k); T = (0, 0, 4.4)
    area((-13, -17, 15), T, 9, 1250*k, '#fff4ea'); area((15, -15, 5), T, 5, 330*k, '#e4dcff', sy=12)
    area((-14, 13, 8), T, 5, 1700*k, '#5fdcff', sy=14); area((14, 13, 9), T, 5, 1700*k, '#ff74bd', sy=14); area((0, -4, 20), T, 9, 500*k)

def glimo_hero():
    setup(*S(2600, 2800)); r, G = glimo(); pose_glimo(G, 2, (2, 3, 0), 0); r.rotation_euler.z = math.radians(-14); glimo_studio()
    camera((0, -44, 7.2), (-.25, 0, 4.42), 125); shoot('glimo_hero')

def glimo_turn():
    setup(*S(1500, 1900)); r, G = glimo(); glimo_studio(); camera((0, -44, 6.4), (0, 0, 4.4), 125)
    for i, a in enumerate((0, -45, -90, 180)):
        r.rotation_euler.z = math.radians(a); bpy.context.view_layer.update(); shoot(f'glimo_turn_{i}')

def podium():
    pd = mat('podium', '#17132c', rough=.3, coat=.5, coat_r=.15); cy = mat('cyan_glow', '#0d3a44', emit='#35e8ff', es=1.0)
    lathe('podium', [(0, 0), (52, 0), (52, 3), (55, 4, 1), (55, 13.6, 1.4), (0, 15)], pd, 200); lathe('podium_top', [(0, 14), (53.5, 14, .8), (53.5, 15), (0, 15)], pd, 200); lathe('podium_glow', [(51, 1.0), (55.3, 1.0, .5), (55.3, 2.8, .5), (51, 2.8)], cy, 200)

def glimo_stage_lights():
    area((-13, -17, 16), (0, 0, 5), 9, 1000, '#fff0e6'); area((2, -30, 8), (0, 0, 6), 10, 700, '#efe6ff'); area((16, -14, 6), (0, 0, 5), 5, 260, '#d9ceff', sy=12); area((-14, 12, 9), (0, 0, 6), 5, 2300, '#5fdcff', sy=14); area((14, 12, 10), (0, 0, 6), 5, 2300, '#ff6ab8', sy=14)
    area((0, 45, 26), (0, 70, 10), 30, 9000, '#5a43d8')

def scene_glimo_dark():
    setup(3840, 2160, False, 320 if FINAL else 40); r, G = glimo(light=6); r.location.z = 1.5; pose_glimo(G, 3, (3, 4, 0), 4); r.rotation_euler.z = math.radians(-12); stage(); world('#5a4fb0', .07)
    if not FINAL: bpy.context.scene.render.resolution_percentage = 50
    podium()
    bokeh(150, y=(24, 66), x=(-60, 60), z=(.6, 20), seed=8, e=1.5, r=(.14, .32))
    glimo_stage_lights()
    camera((1, -46, 6.8), (.2, 0, 5.35), 71, fstop=.4, focus=(0, -2, 6)); shoot('scene_glimo_dark')

def keychain():
    setup(*S(2800, 2600)); steel = mat('steel_ring', '#d9dbe6', rough=.12, metal=1)
    for n, x, rz, ry in (('glimo', -2.75, 12, -4), ('logo', 2.75, -14, 5)):
        D = np.load(os.path.join(WORK, f'key_{n}.npz')); v, f = D['v'], D['f']; lo, hi = v.min(0), v.max(0)
        m = mat('key_'+n, '#ffffff', rough=.36, coat=.5, coat_r=.15, sss=.08); nt = m.node_tree; at = nt.nodes.new('ShaderNodeVertexColor'); at.layer_name = 'Col'; nt.links.new(at.outputs[0], nt.nodes['Principled BSDF'].inputs['Base Color'])
        hang = np.array(((lo[0]+hi[0])/2 if n == 'logo' else 0, hi[1]-5.6, 2)); o = npmesh('key_'+n, (v-hang)*U, f, m); c = D['c']; c = np.where(c <= .04045, c/12.92, ((c+.055)/1.055)**2.4)
        ca = o.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', np.concatenate([c, np.ones((len(c), 1))], 1).astype(np.float32).ravel())
        o.data.set_sharp_from_angle(angle=math.radians(50))
        piv = empty('p_'+n); piv.location = (x, 0, 2.0 if n == 'glimo' else 1.7); piv.rotation_euler = (0, math.radians(ry), math.radians(rz)); o.parent = piv; o.rotation_euler = (math.radians(90), 0, 0)
        r = torus('ring_'+n, 7.2, .75, 0, steel, 128, 20, piv); r.rotation_euler = (math.radians(90), math.radians(0), math.radians(68)); r.location = (0, .0, .72)
        for k in range(3):
            a = torus(f'link_{n}{k}', 2.4, .55, 0, steel, 64, 16, piv); a.scale = (1, 1.35, 1); a.rotation_euler = (math.radians(90), 0, math.radians(90 if k % 2 else 0)); a.location = (0, 0, 1.6+.47*k)
        big = torus('big_'+n, 11, 1.0, 0, steel, 160, 20, piv); big.rotation_euler = (math.radians(90), 0, math.radians(18)); big.location = (0, 0, 3.75)
    world('#e4e0ff', .6); T = (0, 0, 1)
    area((-13, -17, 15), T, 9, 2500, '#fff4ea'); area((2, -30, 4), T, 14, 1700, '#fffaf4'); area((-14, 10, 6), T, 5, 900, '#5fdcff', sy=14); area((14, 10, 8), T, 5, 900, '#ff74bd', sy=14)
    camera((0, -44, 3.2), (0, 0, 1.75), 126); shoot('keychain', False)

# ------------------------------------------------------------------ animations: 1920x1080, 30 fps
def anim_loop(name, n, fn, spp=48):
    s = bpy.context.scene; s.cycles.samples = spp; s.cycles.adaptive_threshold = .04; s.render.use_persistent_data = True; s.cycles.use_animated_seed = False
    d = os.path.join(OUT, name); os.makedirs(d, exist_ok=True)
    step = int(os.environ.get('GM_STEP', 1))
    for f in range(0, n, step):
        if os.path.exists(f'{d}/{f:04d}__g.png'): continue
        fn(f/n, f); bpy.context.view_layer.update(); shoot(f'{name}/{f:04d}')
        if f % 15 == 0: print('frame', name, f, flush=True)

def anim_setup():
    setup(1920, 1080, False, 48); stage(); world('#5a4fb0', .06)

def anim_spin():
    anim_setup(); r, c, G = docked(tilt=8.5, light=8); base = Matrix.LocRotScale(c.location, c.rotation_euler, None)
    bokeh(80, y=(40, 68), x=(-75, 75), z=(1.5, 30), avoid=lambda p: -14 < p[0] < 16 and p[2] > 4, e=1.5, r=(.22, .48))
    area((-24, -26, 30), (0, 0, 10), 14, 2600, '#cfc6ff'); area((34, -10, 18), (0, 0, 8), 5, 1700, '#ff8ac6', sy=26); area((-26, 16, 16), (0, 0, 12), 5, 2200, '#5fdcff', sy=30); area((4, 40, 30), (4, 70, 16), 34, 26000, '#5a43d8'); tube_strips(2, 13)
    camera((0, -84, 13.5), (1.6, 0, 14.6), 43.5, fstop=.6, focus=(1, 0, 10)); st = r
    def fn(t, f): c.matrix_basis = base @ Matrix.Rotation(2*math.pi*t, 4, 'Z')
    anim_loop('stick_spin', 150, fn)

def anim_explode():
    anim_setup(); d = dock(); c, G = controller(light=3); c.location.z = .72; ci, I = internals(); ci.location.z = .3
    bokeh(80, y=(50, 68), x=(-90, 90), z=(1.5, 44), avoid=lambda p: -16 < p[0] < 26, e=1.2, r=(.22, .48), seed=5)
    area((-28, -34, 40), (4, 0, 20), 18, 5200, '#d8d0ff'); area((16, -40, 16), (7, 0, 14), 12, 2600, '#ffffff', sy=26); area((36, 6, 24), (5, 0, 20), 6, 3200, '#ff8ac6', sy=40); area((-30, 16, 24), (0, 0, 20), 6, 3200, '#5fdcff', sy=40); area((4, 40, 30), (4, 70, 20), 34, 26000, '#5a43d8'); tube_strips(0, 24, 1.2)
    cam = camera((0, -120, 21), (3.5, 0, 20.4), 49)
    def fn(t, f):
        x = min(max((f-9)/84, 0), 1); explode_offsets(G, I, x); e = x*x*(3-2*x); q = min(x/.62, 1); h = q*q*q*(q*(6*q-15)+10); a = math.radians(-10+13*(t*t*(3-2*t))); tg = Vector((4.2*e, 0, 17.0+3.9*h)); D = 100+24*h   # h follows the rising tube, so its top stays in frame
        cam.location = tg+Vector((math.sin(a)*D, -math.cos(a)*D, 2.5)); cam.rotation_euler = (tg-cam.location).to_track_quat('-Z', 'Y').to_euler()
    anim_loop('stick_explode', 120, fn)

def anim_wave():
    anim_setup(); r, G = glimo(light=6); r.location.z = 1.5; r.rotation_euler.z = math.radians(-12); podium()
    bokeh(150, y=(24, 66), x=(-60, 60), z=(.6, 20), seed=8, e=1.4, r=(.14, .32)); glimo_stage_lights()
    camera((1, -46, 6.8), (.2, 0, 5.35), 71, fstop=.4, focus=(0, -2, 6))
    def fn(t, f):
        w = 2*math.pi*t; pose_glimo(G, 9+13*math.sin(2*w), (2+1.5*math.sin(2*w+1), 4*math.sin(w)+1.5*math.sin(2*w), 3*math.sin(w)), 6+7*math.sin(6*w), 5+7*math.sin(2*w+.6)); r.location.z = 1.5
    anim_loop('glimo_wave', 120, fn)

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for sh in SHOTS:
        reset(); gm._m.clear(); LIGHTS.clear(); globals()[sh if sh != 'watch' else 'watch_shot'](); print('DONE', sh, flush=True)
