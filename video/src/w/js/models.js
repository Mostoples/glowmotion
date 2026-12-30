// Procedural product models. 1 unit = 100 mm. Form follows brand/reference/device_reference.png (SPEC v2).
import * as THREE from 'three';
import { TUBE_GLSL } from './shaders.js';

const V2 = (x, y) => new THREE.Vector2(x, y);
const lathe = (pts, seg = 72) => new THREE.LatheGeometry(pts.map(p => V2(p[0], p[1])), seg);
// closed profile with rounded corners, from the axis at y0 to the axis at y1
function roundCyl(r0, r1, y0, y1, b, seg = 72, n = 8) {
  const p = [[0.0001, y0]];
  for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + i / n * Math.PI / 2; p.push([r0 - b + Math.cos(a) * b, y0 + b + Math.sin(a) * b]); }
  for (let i = 0; i <= n; i++) { const a = i / n * Math.PI / 2; p.push([r1 - b + Math.cos(a) * b, y1 - b + Math.sin(a) * b]); }
  p.push([0.0001, y1]); return lathe(p, seg);
}
export function buildEnv(renderer) {
  const s = new THREE.Scene(); s.background = new THREE.Color(0x0a0916);
  const box = (w, h, x, y, z, c, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  box(1.1, 9, -4, 1, 5, 0xffffff, 9); box(.6, 9, 3.2, 1, 6, 0xeef4ff, 6);
  box(6, 3, 0, 8, 0, 0xb9b2ff, 2.2); box(5, 6, 8, 0, -2, 0xff6fc0, 1.3); box(5, 6, -8, 0, -2, 0x4fe3ff, 1.5);
  box(16, 6, 0, -7, 0, 0x141030, 1); box(9, 2, 0, 1.5, -8, 0x7c5cff, 1.2);
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, .025).texture; g.dispose(); return t;
}

export function makeMaterials(env, U) {
  const P = o => new THREE.MeshPhysicalMaterial({ envMap: env, envMapIntensity: .55, ...o });
  const M = {
    shell: P({ color: 0xc9cad6, roughness: .28, clearcoat: .8, clearcoatRoughness: .18 }),
    grip: P({ color: 0x0c0b12, roughness: .62, sheen: .4, sheenColor: new THREE.Color(0x4a4668), sheenRoughness: .5, envMapIntensity: .8 }),
    chrome: P({ color: 0xe6e8f2, metalness: 1, roughness: .09, envMapIntensity: 1.1 }),
    dark: P({ color: 0x0b0a12, roughness: .34, clearcoat: .6, clearcoatRoughness: .25 }),
    metal: P({ color: 0x7d7b92, metalness: 1, roughness: .22, envMapIntensity: 1.25 }),
    strap: P({ color: 0x14122a, roughness: .7, sheen: .6, sheenColor: new THREE.Color(0x4a3f8c), sheenRoughness: .6 }),
    pcb: P({ color: 0x1a1250, roughness: .42, clearcoat: .5 }),
    chip: P({ color: 0x08080c, roughness: .4 }),
    gold: P({ color: 0xffc878, metalness: 1, roughness: .25 }),
    cell: P({ color: 0x4b34b8, roughness: .3, clearcoat: 1, clearcoatRoughness: .1 }),
    cyan: new THREE.MeshBasicMaterial({ color: new THREE.Color(.06, .95, 1.3) }),
    pink: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.0, .28, 1.05) }),
    led: new THREE.MeshBasicMaterial({ color: new THREE.Color(.15, 1.7, 2.0) }),
  };
  M.cyan0 = M.cyan.color.clone(); M.pink0 = M.pink.color.clone(); M.led0 = M.led.color.clone();
  const tubeUniforms = { uGlow: U.uGlow, uWarm: U.uWarm };
  const glow = (mat, core) => {
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, tubeUniforms);
      sh.vertexShader = 'varying float vTy;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vTy=clamp((position.y-1.33)/1.77,0.,1.);');
      sh.fragmentShader = TUBE_GLSL + '\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {float nv=clamp(dot(normalize(normal),normalize(vViewPosition)),0.,1.);
        vec3 g=tubeGrad(vTy);vec3 wh=mix(g,vec3(1.,.93,1.),.60);
        ${core === 'core' ? 'totalEmissiveRadiance+=mix(g,wh,.45)*uGlow*1.5;'
          : core === 'clear' ? 'totalEmissiveRadiance+=g*uGlow*(.26+.40*pow(1.-nv,1.5));'
          /* scattered light: saturated at grazing angles, near white where the path to the core is short */
          : 'float c=smoothstep(.45,1.,nv);float hot=1.+.55*exp(-pow((vTy-.30)*4.2,2.));totalEmissiveRadiance+=(g*(.70+.45*nv)+wh*c*c*.62*hot)*uGlow;'}}`);
    };
    mat.customProgramCacheKey = () => 'tube' + core; return mat;
  };
  M.tube = glow(P({ color: 0x1b1626, roughness: .34, clearcoat: 1, clearcoatRoughness: .10, envMapIntensity: .6 }), 'frost');
  M.tubeClear = glow(P({ color: 0xffffff, roughness: .30, transmission: .96, thickness: .22, ior: 1.42, attenuationColor: new THREE.Color(0xe9d8ff), attenuationDistance: 1.4, clearcoat: 1, clearcoatRoughness: .12, envMapIntensity: .6 }), 'clear');
  M.core = glow(P({ color: 0x15131c, roughness: .6 }), 'core');
  return M;
}

// The controller. Parts are groups whose geometry sits at the assembled position on +Y.
export function buildController(M) {
  const root = new THREE.Group(), parts = {};
  const part = (id, y0, y1, ...m) => { const g = new THREE.Group(); m.forEach(x => g.add(x)); g.userData = { y0, y1 }; root.add(g); parts[id] = g; return g; };
  const mesh = (g, m) => new THREE.Mesh(g, m);
  // light tube, open bottom, softly rounded flat top
  const R = .152, tb = .05, tp = [[R - .02, 1.33], [R, 1.33]]; for (let i = 0; i <= 26; i++) tp.push([R, 1.34 + i / 26 * (1.71 - .05)]);
  for (let i = 1; i <= 10; i++) { const a = i / 10 * Math.PI / 2; tp.push([R - tb + Math.cos(a) * tb, 3.05 + Math.sin(a) * tb]); } tp.push([.0001, 3.102]);
  const tg = lathe(tp, 96), tube = mesh(tg, M.tube), clear = mesh(tg, M.tubeClear); clear.visible = false;
  part('tube', 1.33, 3.1, tube, clear); parts.tube.userData.opaque = tube; parts.tube.userData.clear = clear;
  // RGB LED strip core
  const core = mesh(roundCyl(.052, .052, 1.36, 2.98, .03, 24), M.core), leds = new THREE.InstancedMesh(new THREE.BoxGeometry(.045, .045, .02), M.led, 32), mt = new THREE.Matrix4();
  for (let i = 0; i < 32; i++) { const a = i % 2 ? Math.PI : 0; mt.makeRotationY(a).setPosition(0, 1.43 + Math.floor(i / 2) * .098, Math.cos(a) * .055); leds.setMatrixAt(i, mt); }
  part('core', 1.36, 2.98, core, leds, mesh(roundCyl(.09, .09, 1.30, 1.37, .015, 40), M.metal));
  // chrome over glowing cyan
  const chrome = mesh(new THREE.TorusGeometry(.207, .026, 20, 96).rotateX(Math.PI / 2), M.chrome); chrome.position.y = 1.325;
  part('collar', 1.235, 1.355, chrome, mesh(roundCyl(.216, .216, 1.236, 1.305, .012, 96), M.cyan));
  // upper shell, slightly flared, with button and status LEDs
  const sp = [[.0001, .80], [.17, .80]]; for (let i = 0; i <= 6; i++) { const a = -Math.PI / 2 + i / 6 * Math.PI / 2; sp.push([.17 + Math.cos(a) * .022, .822 + Math.sin(a) * .022]); }
  for (let i = 1; i <= 24; i++) { const t = i / 24; sp.push([.192 + .036 * Math.pow(Math.max(0, (t - .55) / .45), 2), .822 + t * .395]); }
  sp.push([.226, 1.234], [.21, 1.24], [.0001, 1.24]);
  const btn = new THREE.Group(); btn.position.set(0, 1.03, .182);
  const bz = mesh(new THREE.TorusGeometry(.082, .012, 28, 220), M.chrome), bd = mesh(new THREE.CylinderGeometry(.078, .082, .03, 200).rotateX(Math.PI / 2), M.dark), pr = mesh(new THREE.TorusGeometry(.036, .0115, 28, 220), M.pink);
  bz.position.z = .008; bd.position.z = .002; pr.position.z = .019; pr.scale.z = .5; btn.add(bz, bd, pr);
  const dots = [-1, 0, 1].map(i => { const d = mesh(new THREE.SphereGeometry(.0145, 16, 12), M.led); d.position.set(i * .046, .893, .1915 - Math.abs(i) * .005); d.scale.z = .4; return d; });
  part('shell', .80, 1.24, mesh(lathe(sp, 96), M.shell), btn, ...dots);
  // electronics
  const board = new THREE.Group(), b0 = mesh(new THREE.BoxGeometry(.24, .56, .018), M.pcb); board.add(b0);
  const chip = (w, h, x, y, m = M.chip, d = .035) => { const c = mesh(new THREE.BoxGeometry(w, h, d), m); c.position.set(x, y, .022); board.add(c); };
  chip(.15, .19, 0, .12, M.metal, .04); chip(.13, .045, 0, .245, M.chip, .02); chip(.075, .075, -.03, -.07); chip(.05, .05, .06, -.08); chip(.09, .05, 0, -.22, M.metal, .05);
  for (let i = 0; i < 9; i++) { chip(.012, .03, -.096 + i * .024, -.165, M.gold, .012); } for (let i = 0; i < 6; i++) chip(.018, .012, .098, -.02 + i * .05, M.gold, .014);
  board.position.y = .92; part('board', .64, 1.2, board);
  const mo = mesh(roundCyl(.072, .072, .60, .78, .012, 40), M.metal), we = mesh(new THREE.CylinderGeometry(.055, .055, .05, 24, 1, false, 0, Math.PI), M.gold); we.position.y = .82;
  part('motor', .60, .84, mo, we);
  const ce = mesh(roundCyl(.118, .118, .16, .70, .02, 48), M.cell), t1 = mesh(roundCyl(.119, .119, .635, .702, .018, 48), M.chrome), t2 = mesh(roundCyl(.045, .045, .69, .725, .01, 32), M.gold);
  part('battery', .16, .72, ce, t1, t2);
  // ribbed grip, 15 ribs
  const gp = [[.165, .285], [.18, .285]]; for (let i = 0; i <= 15 * 10; i++) { const t = i / 150; gp.push([.183 + .0165 * Math.pow(Math.abs(Math.sin(t * 15 * Math.PI)), .6), .29 + t * .505]); } gp.push([.165, .80]);
  part('grip', .285, .80, mesh(lathe(gp, 72), M.grip));
  const cap = mesh(roundCyl(.176, .194, 0, .29, .035), M.shell), usb = mesh(new THREE.BoxGeometry(.09, .012, .034), M.dark); usb.position.y = -.002;
  part('cap', 0, .29, cap, usb);
  return { root, parts };
}
export function buildDock(M) {
  const g = new THREE.Group();
  const p = [[.0001, .03], [.19, .03], [.205, .045], [.215, .12], [.235, .135], [.30, .128], [.40, .098], [.452, .062], [.462, .05]];
  const c = new THREE.CatmullRomCurve3(p.map(a => new THREE.Vector3(a[0], a[1], 0)), false, 'centripetal').getPoints(60).map(v => [Math.max(v.x, .0001), v.y]);
  g.add(new THREE.Mesh(lathe(c, 96), M.dark));
  const rim = new THREE.Mesh(new THREE.TorusGeometry(.463, .0135, 14, 128).rotateX(Math.PI / 2), M.cyan); rim.position.y = .038; g.add(rim);
  g.add(new THREE.Mesh(roundCyl(.45, .457, -.012, .03, .008, 96), M.dark)); return g;
}

function rr(w, h, r) { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return s; }
export function buildWatch(M, env) {
  const g = new THREE.Group(), W = .40, H = .475;
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(rr(W - .03, H - .03, .105), { depth: .07, bevelEnabled: true, bevelThickness: .022, bevelSize: .015, bevelSegments: 8, curveSegments: 20 }), M.metal); body.position.z = -.05; g.add(body);
  const cv = document.createElement('canvas'); cv.width = 1536; cv.height = 1872; cv.getContext('2d', { willReadFrequently: true }); const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
  const sg = new THREE.ExtrudeGeometry(rr(W - .036, H - .036, .10), { depth: .008, bevelEnabled: true, bevelThickness: .008, bevelSize: .006, bevelSegments: 4, curveSegments: 20 });
  const pos = sg.attributes.position, uv = sg.attributes.uv; for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / W + .5, pos.getY(i) / H + .5);
  const face = new THREE.Mesh(sg, new THREE.MeshPhysicalMaterial({ color: 0x030308, roughness: .12, clearcoat: 1, clearcoatRoughness: .04, envMap: env, envMapIntensity: .28, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: .82 })); face.position.z = .036; g.add(face);
  const cr = new THREE.Mesh(roundCyl(.034, .034, 0, .04, .008, 32), M.metal); cr.rotation.z = -Math.PI / 2; cr.position.set(W / 2 + .004, .085, -.012); g.add(cr);
  const crr = new THREE.Mesh(new THREE.TorusGeometry(.030, .004, 8, 32), M.pink); crr.rotation.y = Math.PI / 2; crr.position.set(W / 2 + .044, .085, -.012); crr.scale.setScalar(.7); g.add(crr);
  const sb = new THREE.Mesh(new THREE.BoxGeometry(.012, .09, .022), M.metal); sb.position.set(W / 2 + .004, -.07, -.012); g.add(sb);
  // strap: a soft band swept round an ellipse behind the case
  const N = 90, K = 12, vs = [], ix = [], a0 = .30, a1 = Math.PI * 2 - .30;
  for (let i = 0; i <= N; i++) { const a = a0 + (a1 - a0) * i / N, ry = .275, rz = .30, cy = Math.sin(a) * ry, cz = Math.cos(a) * rz - rz * .985; const nx = Math.sin(a) / ry, nz = Math.cos(a) / rz, l = Math.hypot(nx, nz); const e = Math.min(i, N - i) / N, w = .135 + .035 * Math.exp(-e * 16);
    for (let k = 0; k < K; k++) { const q = k / K * Math.PI * 2, c = Math.cos(q), s = Math.sin(q), sx = Math.sign(c) * Math.pow(Math.abs(c), .35) * w, th = Math.sign(s) * Math.pow(Math.abs(s), .7) * .017; vs.push(sx, cy + nx / l * th, cz + nz / l * th); } }
  for (let i = 0; i < N; i++)for (let k = 0; k < K; k++) { const a = i * K + k, b = i * K + (k + 1) % K; ix.push(a, a + K, b, b, a + K, b + K); }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(vs, 3)); bg.setIndex(ix); bg.computeVertexNormals(); const st = new THREE.Mesh(bg, M.strap); M.strap.side = 2; g.add(st);
  return { root: g, cv, tex };
}
export function drawWatch(w, hr, phase, zone) {
  const c = w.cv.getContext('2d'), W = 512, H = 624; c.setTransform(3, 0, 0, 3, 0, 0); c.fillStyle = '#04040a'; c.fillRect(0, 0, W, H);
  const cx = 256, cy = 262, r = 156, s = Math.PI * .75, e = Math.PI * 2.25; c.lineCap = 'round'; c.lineWidth = 24;
  c.strokeStyle = '#26253a'; c.beginPath(); c.arc(cx, cy, r, s, e); c.stroke();
  const f = Math.min(1, Math.max(.04, (hr - 40) / 140)), g = c.createConicGradient(s - .12, cx, cy); g.addColorStop(0, '#ff4fa3'); g.addColorStop(.36, '#7c5cff'); g.addColorStop(.72, '#4fe3ff'); g.addColorStop(.98, '#4fe3ff'); g.addColorStop(1, '#ff4fa3');
  c.strokeStyle = g; c.beginPath(); c.arc(cx, cy, r, s, s + (e - s) * f); c.stroke();
  c.textAlign = 'center'; c.fillStyle = '#fff'; c.font = '700 128px "Plus Jakarta Sans",sans-serif'; c.fillText(Math.round(hr), cx, cy + 32);
  c.fillStyle = '#ff6fb6'; c.font = '700 34px "Plus Jakarta Sans",sans-serif'; c.fillText('BPM', cx, cy + 84);
  // pulse wave (optical), drawn as a rounded systolic peak with a dicrotic notch
  c.strokeStyle = '#4fe3ff'; c.lineWidth = 6; c.lineJoin = 'round'; c.beginPath();
  for (let x = 66; x <= 446; x += 3) { const q = ((x - 66) / 96 - phase) % 1, p = q < 0 ? q + 1 : q; const y = Math.exp(-Math.pow((p - .22) / .085, 2)) + .36 * Math.exp(-Math.pow((p - .48) / .10, 2)); const Y = 542 - y * 66; x === 66 ? c.moveTo(x, Y) : c.lineTo(x, Y); } c.stroke();
  w.tex.needsUpdate = true;
}

// Glimo, the firefly guide: the final 3D model (3d/export/glimo.glb, see README), re-lit for this world and split into groups that move.
export function buildGlimo(gltf, env) {
  const root = new THREE.Group(), src = gltf.scene, C = (r, g, b) => new THREE.Color(r, g, b), pt = {}; src.updateMatrixWorld(true); src.traverse(o => { if (o.name) pt[o.name] = o; });
  // Only these three glow. Every other emissive is set to 0 and strength is absolute, so the look is the same whether or not the export marks materials as emissive.
  const LOOK = { ant_glow: [C(1, .43, .07), 1.5], tube: [C(1, 1, 1), 1.35], glimo_tummy: [C(1, .85, .6), 1.25] };
  const ENV = { glimo_eyes: .9, glimo_face: 1.5, cheeks: 1.3, glint: 3, wing: 1.5, glimo_skin: .85 }; // environment light keeps the face plate light at night
  const mats = {}; src.traverse(o => { if (!o.isMesh) return; const m = o.material, l = LOOK[m.name]; mats[m.name] = m; m.envMap = env; m.envMapIntensity = ENV[m.name] ?? .6; m.side = THREE.FrontSide; m.emissive.copy(l ? l[0] : C(0, 0, 0)); m.emissiveIntensity = l ? l[1] : 0; });
  const grp = (x, y, z, names, p = root) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); g.updateWorldMatrix(true, false); names.forEach(n => pt[n] && g.attach(pt[n])); return g; };
  const k = .01; src.scale.setScalar(1); root.add(src);
  const head = grp(0, 3.1 * k, -.1 * k, ['head', 'face', 'antenna_balls']), eyes = grp(0, 1.82 * k, 0, ['eyes'], head);
  const wings = [grp(.3 * k, 3.1 * k, -1 * k, ['wing_left']), grp(-.3 * k, 3.1 * k, -1 * k, ['wing_right'])];
  return { root, head, eyes, wings, tummy: mats.glimo_tummy, ant: mats.ant_glow, unit: 1 / k };
}
