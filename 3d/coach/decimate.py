"""blender -b --factory-startup -P decimate.py -- in.npz out.npz  : collapse-decimates every part to its high and low budget"""
import bpy, sys, os, numpy as np, ast, re
a = sys.argv[sys.argv.index('--') + 1:]; d = np.load(a[0]); out = {}
B = {k: tuple(map(int, v.split(','))) for k, v in (x.split('=') for x in a[2:])}
for n, bud in B.items():
    v, t = d[n + '_v'], d[n + '_t']
    for q, b in zip(('hi', 'lo'), bud):
        m = bpy.data.meshes.new(n); m.vertices.add(len(v)); m.vertices.foreach_set('co', v.ravel()); m.loops.add(t.size); m.loops.foreach_set('vertex_index', t.ravel())
        m.polygons.add(len(t)); m.polygons.foreach_set('loop_start', np.arange(0, t.size, 3)); m.update(calc_edges=True); m.validate()
        o = bpy.data.objects.new(n, m); bpy.context.collection.objects.link(o)
        s = o.modifiers.new('s', 'SMOOTH'); s.factor = .4; s.iterations = 2
        k = o.modifiers.new('d', 'DECIMATE'); k.ratio = b / len(t); k.use_collapse_triangulate = True
        e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles()
        V = np.empty(len(e.vertices) * 3, np.float32); e.vertices.foreach_get('co', V); T = np.empty(len(e.loop_triangles) * 3, np.int32); e.loop_triangles.foreach_get('vertices', T)
        out[f'{n}_{q}_v'] = V.reshape(-1, 3); out[f'{n}_{q}_t'] = T.reshape(-1, 3); print(n, q, len(T) // 3)
        bpy.data.objects.remove(o)
np.savez(a[1], **out)
