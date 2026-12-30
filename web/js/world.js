// The sea, the ring, the light: scene graph and render pipeline.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as S from './shaders.js';
import { buildEnv, makeMaterials, buildController, buildDock, buildWatch, drawWatch, buildGlimo } from './models.js';
import { state, camera as camAt, HOME, STAGE, RINGC, RINGR, BPM, autoTip, laneAngle, smooth, lerp, clamp } from './story.js';

export const TIERS = [
  { pr: .75, refl: .28, steps: 6, fogS: .34, crowd: 1600, msaa: 0, oct: 3, trans: false, bloom: .35 },
  { pr: 1, refl: .36, steps: 9, fogS: .40, crowd: 2600, msaa: 2, oct: 4, trans: false, bloom: .5 },
  { pr: 1.25, refl: .42, steps: 14, fogS: .45, crowd: 3800, msaa: 4, oct: 5, trans: true, bloom: .5 },
  { pr: 1.75, refl: .55, steps: 22, fogS: .5, crowd: 4600, msaa: 4, oct: 5, trans: true, bloom: .5 },
];
const SC = 2.5, SWR = 3.5, SWC = new THREE.Vector3(0, 6.0, 20); // stick scale, beat ring radius and centre
const V = (...a) => new THREE.Vector3(...a);
const rng = (s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; });
const breathe = () => new Promise(r => setTimeout(r, 0));

async function volumeTexture(step) { // tileable 3D fbm for the mist
  const N = 64, d = new Uint8Array(N * N * N), R = rng(7), perm = new Uint8Array(512), gr = [];
  for (let i = 0; i < 256; i++) perm[i] = i; for (let i = 255; i > 0; i--) { const j = Math.floor(R() * (i + 1));[perm[i], perm[j]] = [perm[j], perm[i]]; } for (let i = 0; i < 256; i++) perm[i + 256] = perm[i];
  for (let i = 0; i < 256; i++) { const z = R() * 2 - 1, a = R() * 6.2832, r = Math.sqrt(1 - z * z); gr.push([r * Math.cos(a), r * Math.sin(a), z]); }
  const f = t => t * t * t * (t * (t * 6 - 15) + 10);
  const noise = (x, y, z, P) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), a = x - X, b = y - Y, c = z - Z, u = f(a), v = f(b), w = f(c); let s = 0;
    for (let i = 0; i < 8; i++) { const p = i & 1, q = i >> 1 & 1, r = i >> 2; const g = gr[perm[perm[perm[(X + p) % P] + (Y + q) % P] + (Z + r) % P]]; s += (p ? u : 1 - u) * (q ? v : 1 - v) * (r ? w : 1 - w) * (g[0] * (a - p) + g[1] * (b - q) + g[2] * (c - r)); } return s; };
  for (let z = 0, i = 0; z < N; z++) { for (let y = 0; y < N; y++)for (let x = 0; x < N; x++, i++) { const a = x / N, b = y / N, c = z / N; const n = noise(a * 4, b * 4, c * 4, 4) + .5 * noise(a * 8, b * 8, c * 8, 8) + .25 * noise(a * 16, b * 16, c * 16, 16); d[i] = clamp(.5 + n * .72) * 255; } if (z % 8 === 7) { step(z / N); await breathe(); } }
  const t = new THREE.Data3DTexture(d, N, N, N); t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
function bake(renderer) {
  const rt = new THREE.WebGLRenderTarget(1024, 1024, { type: THREE.HalfFloatType, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 8, depthBuffer: false });
  const q = new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader: S.FS_VERT, fragmentShader: S.BAKE_FRAG })); renderer.setRenderTarget(rt); q.render(renderer); renderer.setRenderTarget(null); q.material.dispose(); q.dispose(); return rt.texture;
}
function ringGeometry() { // open arc after the brand mark: slender at the top, heavy at the far end
  const N = 220, K = 28, a0 = 1.05, a1 = Math.PI * 2, P = [], E = [], I = [];
  for (let i = 0; i <= N; i++) { const s = i / N, a = a0 + (a1 - a0) * s, end = Math.min(s, 1 - s) * (a1 - a0) * RINGR, hr0 = lerp(.62, 1.22, s), hz0 = lerp(.9, 1.45, s);
    const c = Math.sqrt(1 - Math.pow(1 - clamp(end / hr0), 2)), hr = hr0 * Math.max(c, .001), hz = hz0 * lerp(.62, 1, c) * (end === 0 ? .001 : 1);
    for (let k = 0; k < K; k++) { const q = k / K * Math.PI * 2, x = Math.cos(q), y = Math.sin(q), pw = .20; const r = -Math.sign(x) * Math.pow(Math.abs(x), pw) * hr, z = Math.sign(y) * Math.pow(Math.abs(y), pw) * hz;
      P.push(Math.cos(a) * (RINGR + r), Math.sin(a) * (RINGR + r), z); E.push(s, x > 0 ? z / hz0 : 1); } }
  for (let i = 0; i < N; i++)for (let k = 0; k < K; k++) { const a = i * K + k, b = i * K + (k + 1) % K; I.push(a, b, a + K, b, b + K, a + K); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aSE', new THREE.Float32BufferAttribute(E, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function discGeometry(r, h) { // stepping stone with a recessed line of light under the lip
  const pr = [[.001, h, r], [r - .12, h, .12], [r - .035, h - .012, .06], [r, h - .06, .05], [r, h - .13, .015], [r - .03, h - .15, 0], [r - .03, h - .19, 0], [r - .06, h - .23, .03], [r - .16, h - .5, .4], [r - .3, -1.2, 2]];
  const pts = [], se = []; for (let i = 0; i < pr.length - 1; i++) for (let j = 0; j < 4; j++) { const t = j / 4; pts.push(new THREE.Vector2(lerp(pr[i][0], pr[i + 1][0], t), lerp(pr[i][1], pr[i + 1][1], t))); se.push(lerp(pr[i][2], pr[i + 1][2], t)); }
  pts.reverse(); se.reverse(); const seg = 96, g = new THREE.LatheGeometry(pts, seg), a = []; for (let i = 0; i <= seg; i++) for (let j = 0; j < pts.length; j++) a.push(se[j], 0); g.setAttribute('aSE', new THREE.Float32BufferAttribute(a, 2)); return g;
}
function crowdGeometry(list) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const p = [], r = []; list.forEach(l => { p.push(l[0], l[1], l[2]); r.push(l[3], l[4], l[5], l[6]); });
  g.setAttribute('iPos', new THREE.InstancedBufferAttribute(new Float32Array(p), 3)); g.setAttribute('iRnd', new THREE.InstancedBufferAttribute(new Float32Array(r), 4)); g.instanceCount = list.length; return g;
}

export async function createWorld(canvas, opt) {
  const step = opt.progress || (() => { });
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!opt.capture });
  renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.info.autoReset = false; renderer.transmissionResolutionScale = .5;
  let tier = opt.tier, Q = TIERS[tier], W = 1, H = 1, frame = 0;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, .1, 2400), mcam = new THREE.PerspectiveCamera(); mcam.matrixAutoUpdate = mcam.matrixWorldAutoUpdate = false;
  step(.08); await breathe();
  const tBake = bake(renderer); step(.14); await breathe();
  const tVol = await volumeTexture(p => step(.14 + p * .26));
  const env = buildEnv(renderer); step(.42); await breathe();

  const C = { uTime: { value: 0 }, uDawn: { value: 0 }, uLightI: { value: 1 }, uFog: { value: 1 }, uRefl: { value: 0 }, uSun: { value: V(0, .1, -1).normalize() }, uLightPos: { value: V(0, 6, 0) }, uLightCol: { value: V(1, .6, .3) }, uBeat: { value: 0 }, uWake: { value: 0 }, uGlow: { value: 1 }, uWarm: { value: 1 }, tBake: { value: tBake } };
  const uOct = { value: Q.oct };

  // sky
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1000, 48, 32), new THREE.ShaderMaterial({ uniforms: { ...C, uOct }, vertexShader: S.SKY_VERT, fragmentShader: S.SKY_FRAG, side: THREE.BackSide, depthWrite: false })); sky.frustumCulled = false; sky.renderOrder = 5; scene.add(sky);
  // sea: polar grid, dense under the camera
  const rs = 230, as = 300, op = [], oi = []; for (let i = 0; i <= rs; i++) { const r = .3 * Math.pow(1500 / .3, i / rs); for (let j = 0; j < as; j++) { const a = j / as * Math.PI * 2; op.push(Math.cos(a) * r, 0, Math.sin(a) * r); } }
  for (let i = 0; i < rs; i++)for (let j = 0; j < as; j++) { const a = i * as + j, b = i * as + (j + 1) % as; oi.push(a, b, a + as, b, b + as, a + as); }
  const og = new THREE.BufferGeometry(); og.setAttribute('position', new THREE.Float32BufferAttribute(op, 3)); og.setIndex(oi);
  let rtRef = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  const oU = { ...C, tRef: { value: rtRef.texture }, uMirror: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector2() }, uSwell: { value: 1 }, uCaus: { value: 1 }, uHasRef: { value: 1 }, uPool: { value: V(0, 0, 0) }, uE: { value: [new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2()] } };
  const ocean = new THREE.Mesh(og, new THREE.ShaderMaterial({ uniforms: oU, vertexShader: S.OCEAN_VERT, fragmentShader: S.OCEAN_FRAG, side: THREE.DoubleSide })); ocean.frustumCulled = false; scene.add(ocean);
  step(.48); await breathe();

  // stone
  const stone = def => new THREE.ShaderMaterial({ uniforms: { ...C, uRing: { value: 0 }, uTintCol: { value: V(0, 0, 0) } }, vertexShader: S.STONE_VERT, fragmentShader: S.STONE_FRAG, defines: def });
  const ringM = stone({ RING: 1 }), ring = new THREE.Mesh(ringGeometry(), ringM); ring.position.set(...RINGC); scene.add(ring);
  const R = rng(21), M4 = new THREE.Matrix4();
  const steps = [[-4.9, 47.2, 2.3], [-3.9, 40.4, 1.8], [-1.7, 34.6, 1.7], [.4, 29, 1.6], [.9, 23.8, 1.5], [-.4, 18.8, 1.5], [1.2, 14.2, 1.4], [.4, 9.8, 1.35], [5.4, 2.6, 2.1], [-6.6, -3.4, 1.8], [-9.4, 30, 1.2], [11.8, 19, 1.3]];
  const stepM = stone({ STEP: 1 }), sm = new THREE.InstancedMesh(discGeometry(1, .42), stepM, steps.length), st = []; steps.forEach((s, i) => { M4.makeScale(s[2], 1, s[2]).setPosition(s[0], 0, s[1]); sm.setMatrixAt(i, M4); st.push((i * .37) % 1); }); sm.geometry.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(st), 1)); sm.frustumCulled = false; scene.add(sm);
  const plinth = new THREE.InstancedMesh(discGeometry(1, .92), stepM, 1); M4.makeScale(3.0, 1, 3.0); plinth.setMatrixAt(0, M4); plinth.geometry.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array([.1]), 1)); plinth.frustumCulled = false; scene.add(plinth);
  // pillars: a waveform standing in the water
  const pg = new THREE.CylinderGeometry(1, 1, 1, 20, 24, false), pp = pg.attributes.position, pse = []; for (let i = 0; i < pp.count; i++) { const y = pp.getY(i) + .5; const r = Math.hypot(pp.getX(i), pp.getZ(i)); pse.push(y, r); } pg.setAttribute('aSE', new THREE.Float32BufferAttribute(pse, 2));
  const NP = 64, pil = new THREE.InstancedMesh(pg, stone({ PYLON: 1 }), NP), pt = []; for (let i = 0; i < NP; i++) { const side = i % 2 ? 1 : -1, n = Math.floor(i / 2), z = 24 - n * 5.2, x = side * (27 + n * 1.5 + Math.sin(n * 1.3) * 1.6), h = 3.2 + 9.5 * Math.pow(Math.abs(Math.sin(n * .47 + (side > 0 ? .9 : 0)) * Math.cos(n * .19)), 1.3) + R() * 1.2, w = .42 + R() * .1; M4.makeScale(w, h + 2, w).setPosition(x, (h + 2) / 2 - 2, z); pil.setMatrixAt(i, M4); pt.push(n / 32); } pil.geometry.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(pt), 1)); pil.frustumCulled = false; scene.add(pil);
  step(.56); await breathe();

  // crowd of light
  const CU = { uTime: C.uTime, uBeatPh: { value: 0 }, uSway: { value: 1 }, uWake: C.uWake, uPx: { value: 900 }, uS1: { value: 0 }, uS2: { value: 0 }, uS3: { value: 0 }, uForm: { value: 0 }, uFog: C.uFog, uDim: { value: 1 } };
  const cm = def => new THREE.ShaderMaterial({ uniforms: CU, defines: def, vertexShader: S.CROWD_VERT, fragmentShader: S.CROWD_FRAG, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
  const list = []; while (list.length < TIERS[3].crowd) { const row = Math.floor(Math.pow(R(), .62) * 34), r = 20 + row * 3.3 + R() * .5, a = R() * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r; if (z > 0 && Math.abs(x) < 7.5 + z * .10) continue; if (z > 34) continue; list.push([x, .55 + Math.max(0, r - 26) * .075 + R() * .25, z, R(), R(), R(), R()]); }
  const crowd = new THREE.Mesh(crowdGeometry(list), cm({})); crowd.frustumCulled = false; crowd.renderOrder = 20; scene.add(crowd);
  // 300 lights, exact proportions: ranks are shuffled so counts are true, not random draws
  const shuffle = n => { const a = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1));[a[i], a[j]] = [a[j], a[i]]; } return a; };
  const p2 = shuffle(300), p3 = shuffle(300), s3 = []; for (let i = 0; i < 300; i++) { const c = i % 25, r = Math.floor(i / 25); s3.push([(c - 12) * 1.32 + (r % 2 ? .33 : -.33), .55, 31 - r * 2.25 + Math.abs(c - 12) * -.12, R(), (p2[i] + .5) / 300, (p3[i] + .5) / 300, i === 25 * 8 + 18 ? 0 : 1]); }
  const crowd3 = new THREE.Mesh(crowdGeometry(s3), cm({ STORY: 1 })); crowd3.frustumCulled = false; crowd3.renderOrder = 20; scene.add(crowd3);
  step(.62); await breathe();

  // product
  const M = makeMaterials(env, C), ctl = buildController(M), stick = ctl.root; stick.scale.setScalar(SC); scene.add(stick);
  const dock = buildDock(M); dock.scale.setScalar(SC); scene.add(dock);
  const stick2 = buildController(M).root, dock2 = buildDock(M); stick2.scale.setScalar(SC * .8); dock2.scale.setScalar(SC * .8); scene.add(stick2, dock2);
  const pl = new THREE.PointLight(0xffffff, 1, 0, 1.6), key = new THREE.DirectionalLight(0xdfe2ff, .5), rim = new THREE.DirectionalLight(0x7c5cff, 1.2), sunL = new THREE.DirectionalLight(0xffa070, 0); key.position.set(-6, 10, 16); rim.position.set(8, 6, -12); scene.add(pl, key, rim, sunL, new THREE.HemisphereLight(0x3a3870, 0x0a0a18, .55));
  const watch = buildWatch(M, env); watch.root.scale.setScalar(8.6); scene.add(watch.root);
  const glimo = await new GLTFLoader().loadAsync(new URL('../assets/models/glimo.glb', import.meta.url).href).then(g => buildGlimo(g, env)).catch(e => { console.warn('Glimo model missing', e); return { root: new THREE.Group() }; }); scene.add(glimo.root);
  step(.70); await breathe();

  // explode layout: ordered head to dock, centred on 0
  const order = ['tube', 'core', 'collar', 'shell', 'board', 'motor', 'battery', 'grip', 'cap'], gap = .21, ex = {}; let y = 0;
  for (const id of order) { const d = ctl.parts[id].userData, len = d.y1 - d.y0; if (id === 'core') y += .95; ex[id] = y - d.y1; y -= len + gap; } ex.dock = y - .28; const top = ctl.parts.tube.userData.y1 + ex.tube, mid = (top + ex.dock) / 2; for (const k in ex) ex[k] -= mid;
  const anchor = {}; for (const id of order) { const d = ctl.parts[id].userData; anchor[id] = V(0, id === 'core' ? d.y0 + .42 : (d.y0 + d.y1) / 2, 0); } anchor.dock = V(0, .06, 0);

  // light painting ribbon
  const TN = 72, tg = new THREE.BufferGeometry(), tpos = new Float32Array((TN + 1) * 2 * 3), ttu = new Float32Array((TN + 1) * 2 * 2), tix = []; for (let i = 0; i <= TN; i++) { ttu.set([i / TN, 0, i / TN, 1], i * 4); if (i < TN) { const a = i * 2; tix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  tg.setAttribute('position', new THREE.BufferAttribute(tpos, 3).setUsage(THREE.DynamicDrawUsage)); tg.setAttribute('aTU', new THREE.BufferAttribute(ttu, 2)); tg.setIndex(tix);
  const trailM = new THREE.ShaderMaterial({ uniforms: { uI: { value: 0 } }, vertexShader: S.TRAIL_VERT, fragmentShader: S.TRAIL_FRAG, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide }), trail = new THREE.Mesh(tg, trailM); trail.frustumCulled = false; trail.renderOrder = 22; scene.add(trail);
  // beat ring with four lanes
  const beat = new THREE.Group(); beat.position.copy(SWC); scene.add(beat);
  const flat = (size, col, r, w, soft) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.ShaderMaterial({ uniforms: { uC: { value: V(...col) }, uR: { value: r }, uW: { value: w }, uI: { value: 0 }, uSoft: { value: soft } }, vertexShader: S.UV_VERT, fragmentShader: S.RING_FRAG, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); m.renderOrder = 21; beat.add(m); return m; };
  const LC = [[.10, .80, 1.1], [.42, .26, 1.25], [1.2, .12, .62], [1.25, .62, .12]];
  const big = flat(SWR * 2.5, [.38, .34, .80], .8, .0042, 26); const tg4 = [0, 1, 2, 3].map(i => { const a = laneAngle(i), m = flat(2.3, LC[i], .52, .035, 9); m.position.set(Math.cos(a) * SWR, Math.sin(a) * SWR, 0); return m; });
  const appr = flat(5.2, [1, 1, 1], .5, .012, 20), hitR = flat(6.4, [1, 1, 1], .5, .02, 10);
  // soft sprites: glow on the second light and the message between them
  const spark = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.ShaderMaterial({ uniforms: { uC: { value: V(1, .62, .22) }, uI: { value: 0 }, uP: { value: 4 } }, vertexShader: S.UV_VERT, fragmentShader: S.HALO_FRAG, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); spark.renderOrder = 23; scene.add(spark);

  // pipeline
  const fogU = { ...C, tDepth: { value: null }, tVol: { value: tVol }, uInvPV: { value: new THREE.Matrix4() }, uCamP: { value: V(0, 0, 0) }, uSteps: { value: Q.steps }, uFrame: { value: 0 }, uRingG: { value: new THREE.Vector4(RINGC[0], RINGC[1], RINGR, 0) }, uMist: { value: 1 } };
  const fogQ = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: fogU, vertexShader: S.FS_VERT, fragmentShader: S.FOG_FRAG, depthTest: false, depthWrite: false }));
  const compQ = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { tScene: { value: null }, tFog: { value: null }, uHalf: { value: new THREE.Vector2() } }, vertexShader: S.FS_VERT, fragmentShader: S.COMP_FRAG, depthTest: false, depthWrite: false }));
  let rtMain, rtFog; const setRefl = on => { ocean.visible = !on; };
  class WorldPass extends Pass {
    constructor() { super(); this.needsSwap = true; }
    render(r, write) {
      if (Q.refl > 0) { setRefl(true); const c = ctl.parts.tube.userData, wasC = c.clear.visible; c.clear.visible = false; c.opaque.visible = true; uOct.value = Math.min(Q.oct, 3);
        const e = cam.matrixWorld.elements, m = mcam.matrixWorld.elements; for (let i = 0; i < 16; i++) { const row = i % 4, col = i >> 2; m[i] = e[i] * (row === 1 ? -1 : 1) * (col === 1 ? -1 : 1); }
        mcam.matrixWorldInverse.copy(mcam.matrixWorld).invert(); mcam.projectionMatrix.copy(cam.projectionMatrix);
        // oblique near plane at the waterline
        const pl4 = new THREE.Plane(V(0, 1, 0), .04).applyMatrix4(mcam.matrixWorldInverse), cp = new THREE.Vector4(pl4.normal.x, pl4.normal.y, pl4.normal.z, pl4.constant), P = mcam.projectionMatrix.elements, q = new THREE.Vector4((Math.sign(cp.x) + P[8]) / P[0], (Math.sign(cp.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); cp.multiplyScalar(2 / cp.dot(q)); P[2] = cp.x; P[6] = cp.y; P[10] = cp.z + 1; P[14] = cp.w; mcam.projectionMatrixInverse.copy(mcam.projectionMatrix).invert();
        oU.uMirror.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(mcam.matrixWorldInverse);
        C.uRefl.value = 1; r.setRenderTarget(rtRef); r.clear(); r.render(scene, mcam); C.uRefl.value = 0; setRefl(false); c.clear.visible = wasC; c.opaque.visible = !wasC; uOct.value = Q.oct; }
      r.setRenderTarget(rtMain); r.clear(); r.render(scene, cam);
      fogU.tDepth.value = rtMain.depthTexture; fogU.uInvPV.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert(); fogU.uCamP.value.copy(cam.position); fogU.uFrame.value = (opt.capture ? Math.round(C.uTime.value * 60) : frame) % 32;
      r.setRenderTarget(rtFog); fogQ.render(r);
      const u = compQ.material.uniforms; u.tScene.value = rtMain.texture; u.tFog.value = rtFog.texture; u.uHalf.value.set(1 / rtFog.width, 1 / rtFog.height); r.setRenderTarget(write); compQ.render(r);
    }
  }
  const composer = new EffectComposer(renderer), bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .42, .72, 1.05), bs = bloom.setSize.bind(bloom); bloom.setSize = (w, h) => bs(Math.max(64, w * Q.bloom * 1.4), Math.max(64, h * Q.bloom * 1.4));
  const fin = new ShaderPass(new THREE.ShaderMaterial({ uniforms: { tDiffuse: { value: null }, toneMappingExposure: { value: 1 }, uTimeG: { value: 0 }, uVig: { value: .42 }, uGrain: { value: .026 }, uFade: { value: 1 }, uSat: { value: 1 }, uSplit: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) } }, vertexShader: S.FS_VERT, fragmentShader: S.FINAL_FRAG, toneMapped: false }));
  composer.addPass(new WorldPass()); composer.addPass(bloom); composer.addPass(fin); composer.renderToScreen = true;

  function resize(w = innerWidth, h = innerHeight) {
    W = w; H = h; const dpr = opt.capture ? (opt.pr || devicePixelRatio) : Math.min(devicePixelRatio || 1, Q.pr), cap = Math.sqrt(2560 * 1500 / (w * h)), pr = Math.min(Q.pr < 1 ? Q.pr : dpr, cap);
    renderer.setPixelRatio(pr); renderer.setSize(w, h, false); composer.setPixelRatio(pr); composer.setSize(w, h);
    const pw = Math.max(2, Math.round(w * pr)), ph = Math.max(2, Math.round(h * pr)); rtMain?.dispose(); rtFog?.dispose(); rtRef.dispose();
    rtMain = new THREE.WebGLRenderTarget(pw, ph, { type: THREE.HalfFloatType, samples: Q.msaa, depthTexture: new THREE.DepthTexture(pw, ph, THREE.UnsignedIntType) });
    rtFog = new THREE.WebGLRenderTarget(Math.ceil(pw * Q.fogS), Math.ceil(ph * Q.fogS), { type: THREE.HalfFloatType, depthBuffer: false });
    rtRef = new THREE.WebGLRenderTarget(Math.ceil(pw * Q.refl), Math.ceil(ph * Q.refl), { type: THREE.HalfFloatType }); oU.tRef.value = rtRef.texture;
    fin.uniforms.uRes.value.set(pw, ph); CU.uPx.value = ph; crowd.geometry.instanceCount = Q.crowd; uOct.value = Q.oct; fogU.uSteps.value = Q.steps;
    cam.aspect = w / h;
  }
  function setTier(t) { tier = clamp(t, 0, 3); Q = TIERS[tier]; resize(W, H); }

  // --- per frame ---
  const X = { hr: 96, message: -1, hitT: -9, hitLane: 0, pointer: null, band: 0, look: [0, 0], par: [0, 0], fx: null };
  const qH = new THREE.Quaternion().setFromEuler(new THREE.Euler(.03, .0, -.075)), qS = new THREE.Quaternion(), qW = new THREE.Quaternion(), qD = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, .15, -.80)), tmp = V(), tmp2 = V(), up = V(0, 1, 0), hist = [];
  const pose = (tip) => { const h = V(SWC.x + tip[0] * .16, SWC.y - 7.2 + tip[1] * .10, SWC.z + 1.6), t = V(SWC.x + tip[0], SWC.y + tip[1], SWC.z), d = t.clone().sub(h).normalize(); return { t, d, base: t.clone().addScaledVector(d, -2.86 * SC) }; };
  function setTrailRow(i, a, b) { const o = i * 6; tpos[o] = a.x; tpos[o + 1] = a.y; tpos[o + 2] = a.z; tpos[o + 3] = b.x; tpos[o + 4] = b.y; tpos[o + 5] = b.z; }
  let last = null; const LUM = ['light', 'warm', 'wake', 'dim', 'ring', 's1', 's2', 's3', 'exposure', 'fog', 'mist'];
  function update(u, t, beatPh, dt) {
    const s = state(u), c = camAt(u, W / H); last = { s, c };
    const k = opt.reduced ? 0 : 1;
    const bp = beatPh, calm = X.fx?.calm ? .35 : 1, vel = X.fx && dt ? Math.abs(u - (X.u0 ?? u)) / dt : 0; X.u0 = u; X.vel = (X.vel || 0) + (vel - (X.vel || 0)) * (dt ? 1 - Math.exp(-dt * 6) : 1);
    // one slow swell every two beats, highest on the swing: 1.4 brightness changes a second at 84 bpm. It fades out while the visitor scrolls fast.
    const wave = Math.pow(.5 + .5 * Math.cos(bp * Math.PI), 1.5), pulse = wave * .5 * calm * (1 - smooth(.12, .5, X.vel));
    // live page: brightness follows the scroll at a limited rate, so a fast scroll moves the light but does not make it flicker
    if (X.fx && dt && !opt.reduced && X.lum) for (const q of LUM) { const st = (calm < 1 ? .55 : .9) * dt; s[q] = X.lum[q] + clamp(s[q] - X.lum[q], -st, st); } X.lum = s;
    C.uTime.value = t; C.uDawn.value = s.dawn; C.uFog.value = s.fog; C.uWake.value = s.wake; C.uBeat.value = pulse * k; C.uWarm.value = s.warm;
    C.uSun.value.set(.015, s.sunY, -1).normalize(); CU.uDim.value = s.dim; CU.uBeatPh.value = bp * .5; CU.uSway.value = k * lerp(.55, 1, s.swing) + (1 - k) * .15; CU.uS1.value = s.s1; CU.uS2.value = s.s2; CU.uS3.value = s.s3; CU.uForm.value = s.form; ringM.uniforms.uRing.value = s.ring;
    fogU.uMist.value = s.mist; fin.uniforms.toneMappingExposure.value = s.exposure; fin.uniforms.uTimeG.value = opt.reduced ? .5 : (t % 61); fin.uniforms.uSat.value = lerp(1.10, 1.32, s.dawn); bloom.strength = lerp(.44, .30, smooth(6.6, 7.4, u));
    crowd.visible = s.wake > .001; crowd3.visible = s.form > .001;
    // glow level: breathing, gentle
    const g = s.light * (1 - s.swing * (calm < 1 ? .34 : .24)) * (1 + .05 * Math.sin(t * .9) * k + .05 * pulse * k); C.uGlow.value = g; X.src = [g, s.exposure, s.dim, s.wake];
    const accent = .55 + .45 * smooth(.2, .8, s.light); M.cyan.color.copy(M.cyan0).multiplyScalar(lerp(.35, 1, 1 - s.warm) * accent); M.pink.color.copy(M.pink0).multiplyScalar(lerp(.3, 1, 1 - s.warm)); M.led.color.copy(M.led0).multiplyScalar(lerp(.3, 1, 1 - s.warm));

    // stick pose
    const fl = k * Math.sin(t * .7) * .10; stick.quaternion.copy(qH); stick.position.set(...HOME);
    const rise = s.rise; if (rise > 0) { qW.copy(qH).slerp(qD, rise); stick.quaternion.copy(qW); tmp.set(0, 1.75, 0).multiplyScalar(SC).applyQuaternion(qW); tmp2.set(RINGC[0], RINGC[1] + fl * .8, RINGC[2]).sub(tmp); stick.position.lerp(tmp2, rise); }
    const e = s.explode, li = s.lift * (1 - s.back);
    if (li > 0) { const roll = (u - 2.1) * 1.6; qS.setFromEuler(new THREE.Euler(0, 0, Math.PI / 2 - .13)); qW.setFromAxisAngle(up, -.55 + roll + .18 * Math.sin(t * .3) * k); qS.multiply(qW);
      const w = smooth(0, 1, li); stick.quaternion.slerp(qS, w); tmp.set(0, lerp(1.55, 0, e), 0).multiplyScalar(SC).applyQuaternion(stick.quaternion); tmp2.set(STAGE[0], STAGE[1] + fl, STAGE[2]).sub(tmp); stick.position.lerp(tmp2, w); stick.position.y += Math.sin(w * Math.PI) * 1.6; }
    for (const id of order) ctl.parts[id].position.y = ex[id] * e;
    const clear = Q.trans && e > .02, tp = ctl.parts.tube.userData; tp.clear.visible = clear; tp.opaque.visible = !clear; ctl.parts.core.visible = ctl.parts.board.visible = ctl.parts.motor.visible = ctl.parts.battery.visible = e > .02;
    // swing pose
    const phi = bp / 2; let tip = autoTip(phi, SWR * .99); const P = X.pointer; if (P && P.w > 0) tip = [lerp(tip[0], P.x, P.w), lerp(tip[1], P.y, P.w)]; X.tip = tip;
    const sp = pose(tip); if (s.swing > 0) { qW.setFromUnitVectors(up, sp.d); const w = s.swing; stick.quaternion.slerp(qW, w); stick.position.lerp(sp.base, w); }
    stick.updateMatrixWorld(true);
    // dock travels with the exploded stack
    dock.position.set(0, .92, 0); dock.quaternion.identity(); if (e > 0) { tmp.set(0, ex.dock, 0).applyMatrix4(stick.matrixWorld); const w = smooth(.0, 1, e); dock.position.lerp(tmp, w); dock.quaternion.slerp(stick.quaternion, w); }
    // light source position
    tmp.set(0, 2.2 + ex.tube * e, 0).applyMatrix4(stick.matrixWorld); C.uLightPos.value.copy(tmp); pl.position.copy(tmp);
    const lc = C.uLightCol.value; lc.set(lerp(.55, 1, s.warm), lerp(.36, .50, s.warm), lerp(1.0, .19, s.warm)); C.uLightI.value = g * lerp(20, 26, smooth(0, 1, u)) * lerp(1, .42, li) * lerp(1, .5, rise); pl.color.setRGB(lc.x, lc.y, lc.z); pl.intensity = g * 7;
    oU.uPool.value.set(tmp.x, 0, tmp.z); oU.uCaus.value = 1;
    // trail
    trail.visible = s.swing > .02; trailM.uniforms.uI.value = s.swing * 1.25 * lerp(.35, 1, k) * (calm < 1 ? .7 : 1);
    if (trail.visible) { const headB = p => p.base.clone().addScaledVector(p.d, 1.36 * SC), headT = p => p.base.clone().addScaledVector(p.d, 3.08 * SC);
      if (opt.capture || !dt) { const span = .95; for (let i = 0; i <= TN; i++) { const p = pose(autoTip(phi - i / TN * span * BPM / 120, SWR * .99)); setTrailRow(i, headB(p), headT(p)); } }
      else { hist.unshift({ t, a: headB(sp), b: headT(sp) }); while (hist.length > 2 && t - hist[hist.length - 1].t > 1.1) hist.pop(); let j = 0; for (let i = 0; i <= TN; i++) { const w = t - i / TN * .95; while (j < hist.length - 2 && hist[j + 1].t > w) j++; const A = hist[j], B = hist[Math.min(j + 1, hist.length - 1)], f = clamp((A.t - w) / Math.max(1e-4, A.t - B.t)); setTrailRow(i, tmp.copy(A.a).lerp(B.a, f), tmp2.copy(A.b).lerp(B.b, f)); } }
      tg.attributes.position.needsUpdate = true; } else hist.length = 0;
    // beat ring
    beat.visible = s.swing > .01; if (beat.visible) { const kk = Math.ceil(phi), f = 1 - (kk - phi), ln = ((kk % 4) + 4) % 4, w = s.swing; big.material.uniforms.uI.value = w * .75; big.material.uniforms.uC.value.set(lerp(.38, .16, wave * k), lerp(.34, .50, wave * k), .80); // the beat shows as colour and size, not brightness
      tg4.forEach((m, i) => { const on = i === ln ? smooth(.0, .6, f) : 0, was = i === (ln + 3) % 4 ? Math.exp(-f * 5) : 0; m.material.uniforms.uI.value = w * (.55 + (on + was) * (calm < 1 ? .35 : .65)); m.scale.setScalar(1 + (on * .16 + was * .30) * k * calm); });
      const a = laneAngle(ln); appr.position.set(Math.cos(a) * SWR, Math.sin(a) * SWR, .01); const rr = lerp(2.35, .6, f); appr.material.uniforms.uR.value = rr / 2.6; appr.material.uniforms.uI.value = w * smooth(0, .35, f) * (calm < 1 ? .5 : .75); const q = LC[ln]; appr.material.uniforms.uC.value.set(q[0], q[1], q[2]);
      const ha = opt.capture ? (phi - Math.floor(phi)) * 120 / BPM : t - X.hitT, hl = opt.capture ? ((Math.floor(phi) % 4) + 4) % 4 : X.hitLane, h = clamp(ha / .7), ang = laneAngle(hl); hitR.position.set(Math.cos(ang) * SWR, Math.sin(ang) * SWR, .02); hitR.material.uniforms.uR.value = lerp(.18, .86, 1 - Math.pow(1 - h, 3)); hitR.material.uniforms.uI.value = w * (1 - h) * (1 - h) * (ha >= 0 && ha < .7 ? .45 * calm : 0); hitR.material.uniforms.uC.value.set(...LC[hl]); }
    // watch
    const tall = c.tall, ww = s.watch; watch.root.visible = ww > .005; if (watch.root.visible) { watch.root.position.set(lerp(3.0, 0, tall), lerp(1.2, lerp(5.45, 5.6, tall), ww) + fl, 28); watch.root.scale.setScalar(lerp(8.8, 7.0, tall) * lerp(.7, 1, ww)); watch.root.rotation.set(.07 + .02 * Math.sin(t * .5) * k, lerp(-1.6, -.34, ww) + .10 * Math.sin(t * .35) * k + X.par[0] * .12, .02); if (opt.capture || !dt || Math.abs(t - (watch.at ?? -1)) > .032) { watch.at = t; drawWatch(watch, X.hr, (t * X.hr / 60) % 1, 0); } }
    // glimo
    const gg = s.glimo; glimo.root.visible = gg > .005; if (glimo.root.visible && glimo.head) { const o = glimo, n = Math.sin(bp * Math.PI * .5) * k; o.root.position.set(lerp(-3.25, .15, tall), lerp(.2, lerp(2.85, 3.95, tall), gg) + fl * 1.3, 27); o.root.scale.setScalar(o.unit * lerp(.475, .32, tall) * lerp(.6, 1, gg)); o.root.rotation.y = lerp(-1.2, lerp(.24, 0, tall), gg) + .06 * Math.sin(t * .6) * k + X.par[0] * .10; o.root.rotation.z = -.028 * n;
      o.head.rotation.z = .035 * n; o.head.rotation.x = .035 * Math.sin(t * .8) * k - X.par[1] * .05; o.wings.forEach((w, i) => w.rotation.y = (i ? -1 : 1) * (.05 + .13 * Math.sin(t * 5) * k)); o.eyes.scale.y = 1 - .9 * Math.exp(-Math.pow(((t % 4.6) - 4.2) / .07, 2)) * k;
      o.tummy.emissiveIntensity = .95 * (1 + .10 * pulse); } // the same warm light in every band: a band is a next step, not an alarm
    // a second light keeps the first company
    const s2 = s.second; dock2.visible = stick2.visible = s2 > .001; dock2.position.set(5.4, .42, 2.6); stick2.position.set(5.4, .46 + (1 - s2) * -9, 2.6); if (s2 < 1) dock2.position.y -= (1 - s2) * 9; stick2.rotation.set(.02, 0, lerp(-.02, .10, s2));
    const mg = X.message; if (mg >= 0 && mg < 1 && s2 > .5) { const a = C.uLightPos.value, b = tmp2.set(5.2, 5.0, 2.6), f = smooth(0, 1, mg); spark.position.lerpVectors(a, b, f); spark.position.y += Math.sin(f * Math.PI) * 1.6; spark.position.z += 1; spark.material.uniforms.uI.value = 4 * Math.sin(mg * Math.PI); spark.visible = true; } else spark.visible = false;
    // lights for the product
    key.intensity = lerp(.5, .9, smooth(0, .4, s.dawn)) * lerp(1, 1.5, li); rim.intensity = 1.3; sunL.position.set(3, 6 + s.sunY * 40, -40); sunL.intensity = smooth(.5, 1, s.dawn) * 2.4;

    // camera
    const nx = X.par[0], ny = X.par[1]; cam.position.set(c.p[0] + nx * .8 + Math.sin(t * .21) * .16 * k, Math.max(.9, c.p[1] - ny * .35 + Math.sin(t * .27 + 1) * .09 * k), c.p[2]); cam.up.set(Math.sin(t * .19) * .0035 * k, 1, 0); cam.lookAt(c.t[0] + nx * .25, c.t[1], c.t[2]); const Z = X.fx; fin.uniforms.uSplit.value = Z ? Z.split : 0; oU.uE.value.forEach((v, i) => Z ? v.set(Z.rings[i][0], Z.rings[i][1]) : v.set(0, 0)); if (Z) { cam.translateX(Z.shk.x * .42); cam.translateY(Z.shk.y * .34); cam.rotateZ(Z.shk.r * .030); }
    cam.fov = c.fov; cam.aspect = W / H; cam.setViewOffset(W, H, c.sx * W, c.sy * H, W, H); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
    oU.uCam.value.set(cam.position.x, cam.position.z); spark.quaternion.copy(cam.quaternion);
  }
  function draw() { frame++; renderer.info.reset(); composer.render(); }
  // screen position of an exploded part; r = half thickness on screen
  function label(id) { const o = id === 'dock' ? dock : ctl.parts[id]; tmp.copy(anchor[id]); o.localToWorld(tmp); const v = tmp.clone().project(cam), e = tmp2.copy(tmp).add(V(0, ({ dock: .46, core: .07, motor: .09, board: .14, battery: .13, tube: .16 }[id] || .2) * SC, 0)).project(cam); return { x: (v.x * .5 + .5) * W, y: (-v.y * .5 + .5) * H, r: Math.abs(e.y - v.y) * .5 * H, z: v.z }; }
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(V(0, 0, 1), -SWC.z);
  function toSwing(cx, cy) { ray.setFromCamera(new THREE.Vector2(cx / W * 2 - 1, -(cy / H * 2 - 1)), cam); const h = ray.ray.intersectPlane(plane, tmp); return h ? [clamp(h.x - SWC.x, -6.5, 6.5), clamp(h.y - SWC.y, -5, 5)] : null; }
  function swingScreen(lane) { const a = laneAngle(lane); const v = V(SWC.x + Math.cos(a) * SWR, SWC.y + Math.sin(a) * SWR, SWC.z).project(cam); return [(v.x * .5 + .5) * W, (-v.y * .5 + .5) * H]; }

  resize();
  // compile everything that will ever be visible, then warm the pipeline at the key moments
  step(.74); await breathe();
  const all = []; scene.traverse(o => { if (!o.visible) { all.push(o); o.visible = true; } }); renderer.setRenderTarget(rtMain); try { await renderer.compileAsync(scene, cam); } catch (e) { renderer.compile(scene, cam); } all.forEach(o => o.visible = false); renderer.setRenderTarget(null);
  step(.88); const warm = [7.6, 5.5, 4.5, 3.5, 2.5, 1.5, 0]; for (let i = 0; i < warm.length; i++) { update(warm[i], 1, 1.4, 0); draw(); step(.88 + (i + 1) / warm.length * .12); await breathe(); }
  hist.length = 0;
  return { renderer, scene, cam, X, update, draw, resize, setTier, label, toSwing, swingScreen, SWR, get tier() { return tier; }, get last() { return last; }, get size() { return [W, H]; }, parts: [...order, 'dock'] };
}
