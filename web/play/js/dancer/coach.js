// Dance coach "Nara". See README.md for the API.
import { Choreo, LANES, N, NB, PX, PY, PZ, PYAW, PROLL, PPIT, CYAW, CROLL, CPIT, HYAW, HROLL, HPIT, SHL, SHR, AL, AR, FL, FR, ss } from './choreo.js';
import { createSolver, GRIP } from './solver.js';
import { bodyMaterial, makeUniforms, makeStick, makeTrail, makeWatch, makeStage } from './look.js';
import { poseSVG } from './icon.js';
import { ARM } from './moves.js';
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, SIDE = (o) => !o ? null : o === 'left' ? 'R' : 'L';
const LEV = { high: { mesh: 'hi', hi: true, trail: 9 }, medium: { mesh: 'hi', hi: false, trail: 7 }, low: { mesh: 'lo', hi: false, trail: 0 } };

export async function createCoach({ THREE, quality = 'high', url = new URL('../../assets/dancer/coach.glb', import.meta.url).href, stage = true, GLTFLoader } = {}) {
  GLTFLoader ??= (await import('three/addons/loaders/GLTFLoader.js')).GLTFLoader;
  const gltf = await new GLTFLoader().loadAsync(url), group = new THREE.Group(), body = new THREE.Group(); group.name = 'coach'; group.add(body);
  const root = gltf.scene, bones = {}, meshes = {}, bind = {}; root.updateMatrixWorld(true);
  root.traverse((o) => { if (o.isBone) { bones[o.name] = o; bind[o.name] = o.getWorldPosition(new THREE.Vector3()).toArray(); } if (o.isSkinnedMesh) meshes[o.name.endsWith('hi') ? 'hi' : 'lo'] = o; });
  body.add(root); const U = makeUniforms(THREE), mats = { hi: bodyMaterial(THREE, U, true), md: bodyMaterial(THREE, U, false) }; for (const m of Object.values(meshes)) { m.frustumCulled = false; m.material.dispose(); m.material = mats.hi; }
  const sol = createSolver(THREE, bind), order = Object.keys(bones), par = Object.fromEntries(order.map((n) => [n, bones[n].parent.isBone ? bones[n].parent.name : null]));
  const sticks = { R: makeStick(THREE, U, 1, 0, GRIP), L: makeStick(THREE, U, 2, 1, GRIP) }, trails = {}, stg = makeStage(THREE, U), watch = makeWatch(THREE, U); body.add(sticks.L, sticks.R, watch); group.add(stg); stg.visible = stage;
  const TN = 14, TS = 3, TV = (TN - 1) * TS + 1, tp = { L: new Float32Array(TN * 6), R: new Float32Array(TN * 6) }; for (const S of 'LR') { trails[S] = makeTrail(THREE, U, S === 'L' ? 1 : 0, TV); body.add(trails[S]); }
  // stick orientation in the hand, watch on the wrist of the arm on the left of the screen
  const Y = new THREE.Vector3(0, 1, 0), sq = {}, m4 = new THREE.Matrix4(), v = new THREE.Vector3(), v2 = new THREE.Vector3(), q = new THREE.Quaternion(), qi = new THREE.Quaternion(), e = new THREE.Euler();
  for (const S of 'LR') { const A = sol.arm[S], y = A.axis.clone().normalize(), z = A.n.clone().negate().addScaledVector(y, A.n.dot(y)).normalize(), x = v.crossVectors(y, z).clone(); sq[S] = new THREE.Quaternion().setFromRotationMatrix(m4.makeBasis(x, y, z)); }
  const thumbQ = {}; for (const S of 'LR') { const A = sol.arm[S], mk = (a, b, c) => new THREE.Vector3(0, 0, c).addScaledVector(A.d, a).addScaledVector(A.n, b).normalize(); thumbQ[S] = new THREE.Quaternion().setFromUnitVectors(mk(.90, .20, .48), mk(.50, .84, -.12)); } // closes over the grip
  const wA = sol.arm.R, wY = wA.d.clone(), wZ = wA.n.clone().negate(), wq = new THREE.Quaternion().setFromRotationMatrix(m4.makeBasis(new THREE.Vector3().crossVectors(wY, wZ), wY, wZ)), wp = wY.clone().multiplyScalar(-.030 - 0).addScaledVector(wZ, .0300);
  let ch = new Choreo(), lev = LEV.high, chartKey = {}; const P = new Float64Array(N), T = new Float64Array(N), Pd = new Float64Array(N), Pp = new Float64Array(N);
  const st = { play: 1, idle: 0, intro: 0, pause: 0, cooldown: 0, finale: 0 }, blend = { calm: 0, seat: 0, one: 0, amp: .7, enc: 9, cel: 9, smile: .4 }; let oneSide = 'L', clock = 0, lastCombo = 0, lastMiss = 0, dim = 1;
  const arm = (o, k, a, mir) => { for (let i = 0; i < 6; i++) o[k + i] = mir && i % 3 === 0 ? -a[i] : a[i]; };
  const lerpArm = (o, k, a, u) => { for (let i = 0; i < 6; i++) o[k + i] += (a[i] - o[k + i]) * u; };

  /** poses that follow real time instead of the beat */
  function rest(kind, t, o) {
    o.fill(0); const br = Math.sin(t * 2 * Math.PI / 4.6), slow = Math.sin(t * .55), H = .125; const bx = (x, yaw, s) => [x + Math.sin(yaw) * .12 + Math.cos(yaw) * .007 * s, Math.cos(yaw) * .12, yaw];
    o.set([...bx(H, .22, 1), 0, 0, 0], FL); o.set([...bx(-H, -.22, -1), 0, 0, 0], FR); const w = .34 * slow; o[PX] = w * .10; o[PROLL] = .05 * w * 2; o[CROLL] = -.05 * w * 2; o[PY] = -.012; o[CPIT] = -.018 * br - .01; o[SHL] = o[SHR] = .10 * br; o[HPIT] = .02 * br + .02; o[HYAW] = .10 * Math.sin(t * .37 + 1); o[HROLL] = .04 * Math.sin(t * .43);
    arm(o, AL, [.30, -.80 + .01 * br, .18, .35, .52, .78]); arm(o, AR, [.30, -.80 + .01 * br, .18, .35, .52, .78], 1);
    if (kind === 'intro') { const u = ss(0, .8, (t % 9) - .5) * (1 - ss(3.4, 4.4, t % 9)), wv = Math.sin((t % 9) * 6.2); const a = [.56, .50, .34, .34 + .24 * wv, .94, .1]; for (let i = 0; i < 6; i++) o[AL + i] += (a[i] - o[AL + i]) * u; o[HROLL] -= .07 * u; o[CROLL] += .05 * u; }
    if (kind === 'pause') { o[AL + 1] = o[AR + 1] = -.74 + .035 * br; o[AL + 2] = o[AR + 2] = .30; o[CPIT] = -.035 * br; }
    if (kind === 'cooldown') { // one slow breath: arms float up, side stretch, arms sink (8 s, 16 s for both sides)
      const c = (t % 16) / 8, s = c < 1 ? 1 : -1, u = c % 1, up = ss(0, .40, u) * (1 - ss(.66, 1, u)), lean = ss(.34, .50, u) * (1 - ss(.60, .78, u)), far = s > 0 ? AL : AR, near = s > 0 ? AR : AL;
      const path = (k, m, a) => { const th = -1.25 + a * 2.55, r = .92; arm(o, k, [Math.cos(th) * r * .95 + .06, Math.sin(th) * r, .22, Math.cos(th) * .6 + .1, .55 + .45 * Math.sin(th) ** 2, .35 * (1 - a) + .05], m); }; path(far, far === AR, up); path(near, near === AR, up * (1 - .72 * lean)); o[CROLL] += .24 * lean * s; o[PROLL] -= .03 * lean * s; o[PX] -= .035 * lean * s; o[HROLL] += .07 * lean * s; o[CPIT] -= .06 * up; o[HPIT] -= .06 * up * (1 - lean); o[PY] = -.03 * (1 - up); o[SHL] = o[SHR] = .5 * up; }
    if (kind === 'finale') { arm(o, AL, [.50, .80, .18, .45, .89, .02]); arm(o, AR, [.86, -.02, .28, .72, .69, .06], 1); o[CPIT] = -.08 - .012 * br; o[CROLL] = .06; o[HYAW] = .08; o[SHL] = .4; o[PX] = -.03; }
  }
  function pose(b, t, o) { // everything except gestures
    o.fill(0); let sum = 0, best = ''; for (const k in st) if (st[k] > .001) { const w = st[k]; if (k === 'play') ch.eval(b, T, { amp: blend.amp, calm: blend.calm, one: blend.one > 0 ? oneSide : null, oneW: blend.one }); else rest(k, t, T); for (let i = 0; i < N; i++) o[i] += T[i] * w; sum += w; if (w > (st[best] || 0)) best = k; } for (let i = 0; i < N; i++) o[i] /= sum || 1;
    const mix = sum ? 1 - Math.max(...Object.values(st)) / sum : 0; if (mix > .001) { const l = Math.sin(Math.PI * mix); o[FL + 3] += .02 * l; o[FR + 3] += .02 * l; }
    if (blend.seat > 0) { const s = blend.seat, f = ((b % 2) + 2) % 2, tap = (p) => Math.max(0, Math.sin(Math.PI * clamp((f - p) / .9))) * st.play; const S = Pp; S.set(o); for (let i = 0; i <= PPIT; i++) S[i] *= .35; S[PX] *= .4; S[PZ] = -.02 + .06 * Math.min(1, Math.max(0, o[PPIT] * 4)); S[PY] *= .1; S[PPIT] = .03 + o[PPIT] * .6; S.set([.17 + .035, .40, .28, 0, .32 * tap(0), 0], FL); S.set([-.17 - .035, .40, -.28, 0, .32 * tap(1), 0], FR);
      for (const [k, sg] of [[AL, 1], [AR, -1]]) { if (S[k + 1] < -.28) { const u = clamp((-.28 - S[k + 1]) * 3); S[k] = S[k] * (1 - u) + sg * Math.max(.66, S[k] * sg) * u; S[k + 1] = Math.max(S[k + 1], -.58); S[k + 2] = S[k + 2] * (1 - .3 * u) + .10 * u; S[k + 3] = S[k + 3] * (1 - u) + sg * .85 * u; S[k + 4] = Math.max(S[k + 4], -.45); } } for (let i = 0; i < N; i++) o[i] += (S[i] - o[i]) * s; }
    // small gestures: celebration, encouragement
    const c = blend.cel, g = blend.enc; if (c < 1.4) { const u = ss(0, .25, c) * (1 - ss(.9, 1.4, c)); o[HPIT] -= .06 * u; o[SHL] += .35 * u; o[SHR] += .35 * u; o[PY] -= .02 * Math.sin(Math.min(1, c / .5) * Math.PI); }
    if (g < 2.4) { const u = ss(0, .4, g) * (1 - ss(1.7, 2.4, g)); o[HPIT] += .10 * Math.sin(g * 7) * u; o[HROLL] += .06 * u; o[CPIT] += .03 * u; if (!nearNote(b, 1.4)) { const a = [-.42, -.28, .74, -.30, .86, .40]; lerpArm(o, AR, a, .7 * u); } }
    return o;
  }
  const nearNote = (b, d) => { const i = ch.find(b), a = ch.g[i], h = ch.g[i + 1]; return st.play > .5 && ((a && b - a.b < d * .5) || (h && h.b - b < d)); };
  const opt = {}, seatY = () => .908 + (.560 - .908) * blend.seat;

  function update(songTime, dt = 0, o = {}) {
    const beat = o.beat ?? songTime * ch.bpm / 60, jump = !dt; clock = jump ? songTime : clock + dt; ch.refresh(); const want = o.state in st ? o.state : 'play', k = jump ? 1 : 1 - Math.exp(-dt * 4.5), to = (a, b2) => { const x = a + (b2 - a) * k; return Math.abs(b2 - x) < .002 ? b2 : x; };
    for (const s in st) st[s] = to(st[s], s === want ? 1 : 0); blend.calm = to(blend.calm, o.calm ? 1 : 0); blend.seat = to(blend.seat, o.seated ? 1 : 0); const side = SIDE(o.oneHand); if (side) { if (blend.one < .01 || jump) oneSide = side; } blend.one = to(blend.one, side && side === oneSide ? 1 : 0);
    const combo = o.combo || 0; blend.amp = to(blend.amp, clamp((o.energy ?? .7) + Math.min(.2, combo / 250))); if (!jump) { blend.cel += dt; blend.enc += dt; } if (combo > lastCombo && ([25, 50].some((m) => lastCombo < m && combo >= m) || Math.floor(combo / 100) > Math.floor(lastCombo / 100))) blend.cel = 0; if ((o.missStreak >= 3 && lastMiss < 3) || (o.missStreak == null && combo === 0 && lastCombo >= 5)) blend.enc = 0; lastCombo = combo; lastMiss = o.missStreak || 0;
    pose(beat, clock, P); const db = .10 * ch.bpm / 60; pose(beat - db, clock - .1, Pd); opt.hipY = seatY(); opt.free = blend.one > .5 ? (oneSide === 'L' ? 'R' : 'L') : null; 
    // earlier stick positions for the light trail
    const nT = lev.trail, tw = st.play * (1 - .6 * blend.calm); if (nT && tw > .02) { const A = { L: trails.L.geometry.attributes.position, R: trails.R.geometry.attributes.position }, save = Pt; for (let i = 0; i < TN; i++) { const j = Math.min(i, nT - 1); if (i <= nT - 1) { pose(beat - j * .021 * 14 / nT * ch.bpm / 60, clock, save); sol.solve(save, opt); } for (const S of 'LR') { const a = sol.arm[S]; v.lerpVectors(a.base, a.tip, .48); v.toArray(tp[S], i * 6); a.tip.toArray(tp[S], i * 6 + 3); } } for (const S of 'LR') { const p = tp[S], o2 = A[S].array; for (let i = 0; i < TV; i++) { const c = Math.min(TN - 2, Math.floor(i / TS)), u = i / TS - c, a = Math.max(0, c - 1), d = Math.min(TN - 1, c + 2); for (let k = 0; k < 6; k++) { const y0 = p[a * 6 + k], y1 = p[c * 6 + k], y2 = p[c * 6 + 6 + k], y3 = p[d * 6 + k]; o2[i * 6 + k] = y1 + .5 * u * (y2 - y0 + u * (2 * y0 - 5 * y1 + 4 * y2 - y3 + u * (3 * (y1 - y2) + y3 - y0))); } } } A.L.needsUpdate = A.R.needsUpdate = true; }
    for (const S of 'LR') { trails[S].visible = nT > 0 && tw > .02 && opt.free !== S; trails[S].material.uniforms.uA.value = tw; }
    const s = sol.solve(P, opt), G = s.G;
    // hair swings behind the head
    const vx = clamp((G.head.p.x - (P[PX] - Pd[PX]) - G.head.p.x) * -9, -.5, .5) * .5 + (P[HYAW] - Pd[HYAW] + (P[CYAW] - Pd[CYAW]) * .4) * .8, vy = (P[PY] - Pd[PY]) * 3.2; for (const [n, a, b2] of [['hairB', -.9 * vy, .5 * vx], ['hairF', .7 * vy, .45 * vx], ['hairL', -.3 * vy, .7 * vx], ['hairR', -.3 * vy, .7 * vx]]) G[n].q.multiply(q.setFromEuler(e.set(clamp(a, -.3, .3), 0, clamp(b2, -.3, .3))));
    for (const S of 'LR') { const free = opt.free === S ? blend.one : 0, sg = S === 'L' ? 1 : -1, c = 1 - free; for (const [n, p0, a] of [['fing', 'hand', .30 + .86 * c], ['fingB', 'fing', .28 + .86 * c], ['fingC', 'fingB', .20 + .95 * c]]) { G[n + S].q.copy(G[p0 + S].q).multiply(q.setFromAxisAngle(v.set(0, 0, 1), -a * sg)); } q.identity().slerp(thumbQ[S], c); G['thumb' + S].q.copy(G['hand' + S].q).multiply(q); }
    for (const n of order) { const b = bones[n], p = par[n]; if (p) b.quaternion.copy(qi.copy(G[p].q).invert()).multiply(G[n].q); else { b.quaternion.copy(G[n].q); b.position.copy(G[n].p); } }
    for (const S of 'LR') { const A = s.arm[S], h = G['hand' + S], k2 = sticks[S]; k2.position.copy(A.grip).applyQuaternion(h.q).add(h.p); k2.quaternion.copy(h.q).multiply(sq[S]); const vis = opt.free === S ? 1 - blend.one : blend.one > 0 && oneSide !== S ? 1 - blend.one : 1; k2.visible = vis > .02; k2.scale.setScalar(Math.max(.02, vis)); k2.userData.vis = vis; }
    const fr = G.farmTR; watch.quaternion.copy(fr.q).multiply(wq); watch.position.copy(wp).applyQuaternion(fr.q).add(s.arm.R.hand);
    group.updateMatrixWorld(true); const wS = group.matrixWorld, sc = group.matrixWorld.getMaxScaleOnAxis(); for (const [S, a, b2] of [['R', U.uSA0, U.uSA1], ['L', U.uSB0, U.uSB1]]) { v.lerpVectors(s.arm[S].base, s.arm[S].tip, .43).applyMatrix4(wS); v2.copy(s.arm[S].tip).applyMatrix4(wS); a.value.set(v.x, v.y, v.z, sticks[S].userData.vis * sc * sc); b2.value.set(v2.x, v2.y, v2.z, 1); }
    let i = 0; for (const [a, b2, r] of [[s.arm.L.elbow, s.arm.L.hand, .042], [s.arm.R.elbow, s.arm.R.hand, .042], [G.thighL.p, s.leg.L.knee, .07], [G.thighR.p, s.leg.R.knee, .07]]) { v.copy(a).applyMatrix4(wS); U.uOcc.value[i++].set(v.x, v.y, v.z, r * sc); v.copy(b2).applyMatrix4(wS); U.uOcc.value[i++].set(v.x, v.y, v.z, 0); }
    const F = stg.userData.S; for (const [j, S, k3] of [[0, 'L', FL], [1, 'R', FR]]) { const an = s.leg[S].ankle, yw = P[k3 + 2]; F.uF.value[j].set(an.x + Math.sin(yw) * .055, an.z + Math.cos(yw) * .055, yw, Math.max(0, an.y - .085)); } F.uH.value.set(G.hips.p.x, G.hips.p.z, 0, 0); const stool = stg.userData.stool; stool.visible = blend.seat > .02; stool.scale.set(1, Math.max(.05, ss(0, .7, blend.seat)), 1);
    const f = ((beat % 1) + 1) % 1; U.uPulse.value = st.play * (1 - blend.calm) * Math.exp(-f * 3) * .5; U.uDim.value = dim; const bl = (clock * .27 + .31 * Math.sin(clock * .19)) % 1; U.uBlink.value = Math.max(0, 1 - Math.abs(bl - .5) / .018); U.uTime.value = clock; const hap = Math.max(.38 + .27 * clamp(combo / 60), st.finale, st.play * ss(ch.finaleAt - .5, ch.finaleAt + .5, beat), .8 * st.intro, .6 * st.cooldown, blend.cel < 1.8 ? 1 : 0, blend.enc < 2.4 ? .8 : 0); blend.smile = jump ? hap : blend.smile + (hap - blend.smile) * (1 - Math.exp(-dt * 5)); U.uSmile.value = blend.smile; coach.beat = beat; return s;
  }
  const Pt = new Float64Array(N);
  const coach = { group, stage: stg, solver: sol, beat: 0, get choreo() { return ch; }, get params() { return P; },
    setChart(notes = [], bpm = 110, trackId = 'groove', o = {}) { ch = new Choreo(notes, bpm, trackId, o.beats); return coach; },
    update, encourage() { blend.enc = 0; }, celebrate() { blend.cel = 0; },
    nextMove(beat = coach.beat) { const g = ch.g[ch.find(beat) + 1]; return g ? { note: g.notes[0], notes: g.notes, direction: LANES[g.lanes[0]], directions: g.lanes.map((l) => LANES[l]), beats: g.b - beat } : null; },
    poseIconSVG(direction, o = {}) { const ds = [].concat(direction).map((d) => typeof d === 'number' ? d : LANES.indexOf(d)), one = SIDE(o.oneHand), p = ch.hitPose(ds, new Float64Array(N), one); p[CYAW] *= .3; const w = ds[0] === 0 ? -1 : ds[0] === 2 ? 1 : 0; p[PX] = w * .05; for (const [k, s] of [[FL, 1], [FR, -1]]) p.set([s * .19, .1, s * .35, 0, w === -s ? .3 : 0, 0], k); const s2 = createSolver(THREE, bind); s2.solve(p, { free: one ? (one === 'L' ? 'R' : 'L') : null }); s2.free = one ? (one === 'L' ? 'R' : 'L') : null; return poseSVG(s2, { ...o, dirs: ds.map((d) => LANES[d]) }); },
    poseIcon(direction, o) { const t = document.createElement('template'); t.innerHTML = coach.poseIconSVG(direction, o); return t.content.firstElementChild; },
    setQuality(q2) { lev = LEV[q2] || LEV.high; for (const m in meshes) { meshes[m].visible = m === lev.mesh; meshes[m].material = lev.hi ? mats.hi : mats.md; } }, setDim(x) { dim = x; },
    /** put the coach on screen for any camera: feet at `foot` and height `size` as fractions of the screen height, `x` -1..1, `distance` in scene units */
    placeFor(camera, { size, foot, x = 0, distance = 20 } = {}) {
      const portrait = camera.aspect < 1; size ??= portrait ? .30 : .45; foot ??= portrait ? .57 : .62; camera.updateMatrixWorld(); const half = Math.tan(camera.fov * Math.PI / 360) / (camera.zoom || 1);
      v.set(x * half * camera.aspect, (1 - 2 * foot) * half, -1).applyQuaternion(camera.quaternion); const flat = Math.hypot(v.x, v.z); v.multiplyScalar(distance / flat); group.position.copy(camera.position).add(v); group.rotation.y = Math.atan2(-v.x, -v.z);
      const top = 1 - 2 * (foot - size), fwd = v2.set(0, 0, -1).applyQuaternion(camera.quaternion), upv = Y.clone().applyQuaternion(camera.quaternion); // solve the scale so that the head reaches the wanted height
      const F0 = v.dot(fwd), U0 = v.dot(upv), Fy = fwd.y, Uy = upv.y, k = top * half, h = (k * F0 - U0) / (Uy - k * Fy); group.scale.setScalar(Math.max(.01, h / 1.76)); return group; },
    dispose() { group.removeFromParent(); group.traverse((o) => { o.geometry?.dispose(); for (const m of [].concat(o.material || [])) m.dispose(); o.skeleton?.dispose(); }); Object.values(mats).forEach((m) => m.dispose()); } };
  coach.setQuality(quality); update(0, 0, { state: 'idle' }); return coach;
}
