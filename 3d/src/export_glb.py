"""blender -b -P export_glb.py -- <outdir>   web GLBs, metres (real size), Y up, front = +Z"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, json; import gm; from gm import *
OUT = sys.argv[-1]; os.makedirs(OUT, exist_ok=True)
GLOW = ('tube', 'cyan_glow', 'pink_glow', 'led_', 'watch_ui', 'glimo_tummy', 'ant_glow')   # the only materials that may emit
def simple(glow=GLOW):
    """strip the render-only nodes that glTF cannot carry"""
    for m in bpy.data.materials:
        nt = m.node_tree; b = nt.nodes.get('Principled BSDF')
        if not b: continue
        for n in ('Emission Strength', 'Normal'):
            for l in list(b.inputs[n].links): nt.links.remove(l)
        if m.name.startswith(glow): b.inputs['Emission Strength'].default_value = 1.0
        else:
            for l in list(b.inputs['Emission Color'].links): nt.links.remove(l)
            if m.name.startswith('cyan_glow'): b.inputs['Base Color'].default_value = lin('#35e8ff')   # Glimo's collar: plain cyan, not a lamp
            b.inputs['Emission Color'].default_value = (0, 0, 0, 1); b.inputs['Emission Strength'].default_value = 0
        b.inputs['Subsurface Weight'].default_value = 0; b.inputs['Sheen Weight'].default_value = 0
        if m.name.startswith('tube'):
            img = [n for n in nt.nodes if n.type == 'TEX_IMAGE' and n.image.name.startswith('tube.')][0]
            for l in list(b.inputs['Emission Color'].links): nt.links.remove(l)
            nt.links.new(img.outputs[0], b.inputs['Emission Color'])
def join(root, groups):
    """groups {node name: [objects]} -> one mesh per named node under `root`"""
    bpy.context.view_layer.update()
    for name, obs in groups.items():
        obs = [o for o in obs if o.type in ('MESH', 'CURVE')]; bpy.ops.object.select_all(action='DESELECT')
        for o in obs: o.select_set(True)
        bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.convert(target='MESH')
        obs = list(bpy.context.selected_objects); bpy.context.view_layer.objects.active = obs[0]
        if len(obs) > 1: bpy.ops.object.join()
        o = bpy.context.object; bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM'); bpy.ops.object.transform_apply(location=False, rotation=True, scale=True); o.data.name = name; o['keep'] = name
    for o in [o for o in bpy.data.objects if not o.get('keep')]: bpy.data.objects.remove(o)
    for o in bpy.data.objects: o.name = o['keep']
    r = empty(root+'_root'); r.scale = (.01,)*3
    for n in groups: bpy.data.objects[n].parent = r
def save(f, glow=GLOW):
    simple(glow); p = os.path.join(OUT, f); bpy.ops.export_scene.gltf(filepath=p, export_format='GLB', export_yup=True, export_apply=True, export_animations=False, export_image_format='AUTO')
    print('GLB', f, round(os.path.getsize(p)/1e6, 2), 'MB', sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'), 'faces', [o.name for o in bpy.data.objects], flush=True)
def fresh(): reset(); gm._m.clear()
kids = lambda e: [o for o in e.children_recursive]
fresh(); r, G = controller(seg=64); ri, I = internals(); sh = kids(G['shell'])
btn = [o for o in sh if o.name.startswith('button')]; led = [o for o in sh if o.name.startswith('led')]
for o in kids(I['core']):          # 6 faces x 16 LEDs is plenty at 64 segments; drop hidden bevel loops
    pass
join('glowstick', dict(head=kids(G['tube']), core=kids(I['core']), rings=kids(G['collar']), handle=[o for o in sh if o not in btn+led], button=btn, status_leds=led, grip=kids(G['grip']), cap=kids(G['cap']),
    pcb=kids(I['pcb']), imu=kids(I['imu']), battery=kids(I['battery']), motor=kids(I['motor']))); save('glowstick.glb')
fresh(); d = dock(seg=96); join('dock', dict(dock_body=[o for o in kids(d) if o.name != 'dock_glow'], dock_glow=[o for o in kids(d) if o.name == 'dock_glow'])); save('dock.glb')
fresh(); w = watch(); K = kids(w); pick = lambda *n: [o for o in K if o.name in n]
join('watch', dict(case=pick('watch_case', 'side_button'), crown=pick('crown'), glass=pick('watch_glass'), screen=pick('watch_screen'), strap=pick('watch_strap'))); save('watch.glb')
fresh(); r, G = glimo(); P = G['parts']; T = dict(body=16000, skull=9000, face=5000, tummy=5000, eyes=3500, glints=900, cheeks=900, smile=1500, antenna=5000, balls=2500, wing_l=3500, wing_r=3500, s_tube=3500, s_chrome=2000, s_cyan=1800, s_shell=2500, s_grip=5000, s_cap=1800)
for n, o in P.items():
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, T[n]/len(o.data.polygons)); bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='d')
S_ = [P[n] for n in P if n.startswith('s_')]
join('glimo', dict(body=[P['body']], head=[P['skull'], P['antenna']], face=[P['face'], P['cheeks'], P['smile']], eyes=[P['eyes'], P['glints']], antenna_balls=[P['balls']], tummy=[P['tummy']], wing_left=[P['wing_l']], wing_right=[P['wing_r']], stick=S_)); save('glimo.glb', ('tube', 'glimo_tummy', 'ant_glow'))
