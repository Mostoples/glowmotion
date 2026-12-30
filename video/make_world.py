"""Snapshot of the website world (web/js) with small patches: free camera, state overrides, pose hook, UI layer, denser crowd."""
import shutil,pathlib,re
V=pathlib.Path(__file__).parent; W=V.parent/'web'; D=V/'src/w'
shutil.copytree(W/'js',D/'js',dirs_exist_ok=True); shutil.copytree(W/'vendor/three',D/'vendor/three',dirs_exist_ok=True); shutil.copytree(W/'assets/models',D/'assets/models',dirs_exist_ok=True)
p=D/'js/world.js'; s=p.read_text(encoding='utf8')
def rep(a,b,n=1):
    global s
    assert a in s,a[:80]; s=s.replace(a,b,n)
rep("const s = state(u), c = camAt(u, W / H);","const s = Object.assign(state(u), opt.ov || {}), c = camAt(u, W / H);")
rep("* (1 - Math.exp(-bf * 24)); // soft","* (1 - Math.exp(-bf * 24)) * (opt.pulse ?? 1); // soft")
rep("    // light source position\n","    if (opt.hook) opt.hook({ stick, dock, watch, glimo, stick2, dock2, ctl, M, C, CU, s, ex, SC, stickM: () => stick.updateMatrixWorld(true) });\n    // light source position\n")
rep("cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);","if (opt.cam) { const q = opt.cam({ stick, dock, watch, glimo, ex, SC, anchor, parts: ctl.parts }); cam.position.set(...q.p); cam.up.set(Math.sin(q.roll || 0), Math.cos(q.roll || 0), 0); cam.lookAt(...q.t); cam.fov = q.fov || 32; cam.near = q.near || .3; const [sx, sy] = q.shift || [0, 0]; cam.setViewOffset(W, H, sx * W, sy * H, W, H); }\n    if (opt.after) opt.after({ stick, stick2, dock2, watch, glimo, key, rim, pl, bloom, fin, fogU, trail, beat });\n    cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);")
rep("composer.render(); }","composer.render(); if (opt.ui) { renderer.setRenderTarget(null); renderer.autoClear = false; renderer.clearDepth(); renderer.render(opt.ui, cam); renderer.autoClear = true; } }")
rep("crowd: 4600","crowd: 17000")
rep("const plinth = new THREE.InstancedMesh(discGeometry(1, .92), stepM, 1);","const plinth = new THREE.InstancedMesh(discGeometry(1, .92), stepM, 2); M4.makeScale(3.0, 1, 3.0).setPosition(4.6, 0, -34); plinth.setMatrixAt(1, M4);")
rep("new Float32Array([.1]), 1)","new Float32Array([.1, .6]), 1)")
rep("Math.pow(R(), .62) * 34), r = 20 + row * 3.3 + R() * .5","Math.pow(R(), .62) * 50), r = 20 + row * 3.3 + R() * 3.0")
rep("if (z > 34) continue;","if (z > 34) continue; if (z < -4 && z > -40 && Math.abs(x) < 11) continue;")
s=re.sub(r"const warm = \[[^\]]*\]","const warm = [0]",s)
p.write_text(s,encoding='utf8')
m=D/'js/models.js'; t=m.read_text(encoding='utf8')
assert "cv.width = 512; cv.height = 624;" in t; t=t.replace("cv.width = 512; cv.height = 624;","cv.width = 1536; cv.height = 1872;"); t=t.replace("const c = w.cv.getContext('2d'), W = 512, H = 624;","const c = w.cv.getContext('2d'), W = 512, H = 624; c.setTransform(3, 0, 0, 3, 0, 0);")
for a,b in (('TorusGeometry(.036, .0115, 14, 48)','TorusGeometry(.036, .0115, 28, 220)'),('TorusGeometry(.082, .012, 16, 64)','TorusGeometry(.082, .012, 28, 220)'),('CylinderGeometry(.078, .082, .03, 48)','CylinderGeometry(.078, .082, .03, 200)')):
    assert a in t; t=t.replace(a,b)
m.write_text(t,encoding='utf8')
print('world patched')
