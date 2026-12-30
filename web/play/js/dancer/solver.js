// Pose parameters -> joint rotations. Analytic two-bone IK for arms and legs, analytic avoidance for sticks.
import { PX, PY, PZ, PYAW, PROLL, PPIT, CYAW, CROLL, CPIT, HYAW, HROLL, HPIT, SHL, SHR, AL, AR, FL, FR, ss } from './choreo.js';
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const GRIP = { fwd: .068, palm: .0285, tilt: .42, base: -.075, tip: .325 }; // stick in the hand: position, tilt toward the fingers, ends along the axis (m)

export function createSolver(THREE, bind) { // bind: { name: [x,y,z] } world positions of the bind pose
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), M = new THREE.Matrix4(), Ex = V(1, 0, 0), Ey = V(0, 1, 0), Ez = V(0, 0, 1);
  const B = Object.fromEntries(Object.entries(bind).map(([k, v]) => [k, V(...v)])), off = (a, b) => B[b].clone().sub(B[a]);
  const G = {}; for (const k in B) G[k] = { q: Q(), p: V() }; // global transforms
  const basis = (q, x, h) => { // columns: x, h orthogonal to x, x cross h
    const y = tb.copy(h).addScaledVector(x, -h.dot(x)).normalize(), z = tc.crossVectors(x, y); M.makeBasis(x, y, z); return q.setFromRotationMatrix(M); };
  const tb = V(), tc = V(), hz = V(), ty = V(), fh = V(), t0 = V(), t1 = V(), t2 = V(), t3 = V(), t4 = V(), q0 = Q(), q1 = Q(), q2 = Q(), eul = new THREE.Euler();
  const D = off('uarmL', 'handL').normalize(), arm = {}, leg = {};
  for (const [S, s] of [['L', 1], ['R', -1]]) {
    const d = V(D.x * s, D.y, D.z), hinge = V().crossVectors(d, Ez), n = s > 0 ? V().crossVectors(d, Ez) : V().crossVectors(Ez, d);
    const bi = basis(Q(), d, hinge).invert(), hb = basis(Q(), d, n).invert();
    arm[S] = { s, d, n, bi, hb, l1: off('uarm' + S, 'farm' + S).length(), l2: off('farm' + S, 'hand' + S).length(), clav: off('chest', 'clav' + S), cu: off('clav' + S, 'uarm' + S), ut: off('uarm' + S, 'uarmT' + S), ft: off('farm' + S, 'farmT' + S),
      axis: V().copy(Ez).multiplyScalar(Math.cos(GRIP.tilt)).addScaledVector(d, Math.sin(GRIP.tilt)), grip: V().copy(d).multiplyScalar(GRIP.fwd).addScaledVector(n, GRIP.palm), base: V(), tip: V(), hand: V(), elbow: V(), sh: V(), palm: V(), dq: Q(), wrist: 0, bend: 0 };
    const a = off('thigh' + S, 'shin' + S), b = off('shin' + S, 'foot' + S); leg[S] = { s, l1: a.length(), l2: b.length(), a: basis(Q(), a.clone().normalize(), Ex).invert(), b: basis(Q(), b.clone().normalize(), Ex).invert(), hip: off('hips', 'thigh' + S), ankle: V(), knee: V(), bend: 0, toe: off('foot' + S, 'toe' + S) };
  }
  const spine = [['spine1', .30], ['spine2', .35], ['chest', .35]], chain = (n, par, q) => { const g = G[n], pg = G[par]; g.q.copy(q); g.p.copy(B[n]).sub(B[par]).applyQuaternion(pg.q).add(pg.p); };
  const out = { G, arm, leg, sep: 9 };

  function solveArm(S, P, o, avoid) {
    const A = arm[S], s = A.s, k = S === 'L' ? AL : AR, ch = G.chest, L = A.l1 + A.l2;
    let ox = P[k] * s, up = P[k + 1], fw = P[k + 2];
    // shoulder girdle follows the arm: lifts with a raised arm, slides forward with reaching across
    const lift = .30 * ss(-.15, 1, up) + .20 * P[S === 'L' ? SHL : SHR], fwd = .20 * ss(.1, -.6, ox) + .10 * ss(.5, 1, fw) + .14 * P[S === 'L' ? SHL : SHR];
    q0.setFromAxisAngle(Ez, lift * s); q1.setFromAxisAngle(Ey, -fwd * s); q2.copy(ch.q).multiply(q0).multiply(q1); const cl = G['clav' + S]; cl.p.copy(A.clav).applyQuaternion(ch.q).add(ch.p); cl.q.copy(q2);
    const ua = G['uarm' + S]; ua.p.copy(A.cu).applyQuaternion(cl.q).add(cl.p); A.sh.copy(ua.p);
    // target
    q0.setFromAxisAngle(Ey, o.yaw); const T = A.hand.set(P[k], up, fw).multiplyScalar(L).applyQuaternion(q0).add(ua.p); if (avoid) T.add(avoid);
    const dir = t0.copy(T).sub(ua.p); let r = dir.length(); const max = L * .985, soft = L * .90; if (r > soft) r = soft + (max - soft) * (1 - Math.exp(-(r - soft) / (max - soft))); r = Math.max(r, L * .30); dir.normalize(); T.copy(ua.p).addScaledVector(dir, r);
    const hi = ss(-.15, .75, up), acr = ss(.1, -.5, ox); t1.set(s * (.50 + .55 * hi + .25 * acr), -.80 + .72 * hi, -.42 + .52 * hi + .15 * acr).applyQuaternion(q0);
    t1.addScaledVector(dir, -t1.dot(dir)).normalize(); const c = clamp((A.l1 * A.l1 + r * r - A.l2 * A.l2) / (2 * A.l1 * r), -1, 1), sn = Math.sqrt(1 - c * c);
    A.elbow.copy(ua.p).addScaledVector(dir, A.l1 * c).addScaledVector(t1, A.l1 * sn);
    const u = t2.copy(A.elbow).sub(ua.p).normalize(), f = t3.copy(T).sub(A.elbow).normalize(), h = t4.crossVectors(u, f).normalize(); fh.copy(h); A.bend = Math.acos(clamp(u.dot(f), -1, 1));
    const full = basis(G['elb' + S].q, u, h).multiply(A.bi), fo = basis(G['farm' + S].q, f, h).multiply(A.bi);
    t0.copy(A.d).applyQuaternion(cl.q); ua.q.setFromUnitVectors(t0, u).multiply(cl.q); // swing without twist
    const ut = G['uarmT' + S]; ut.p.copy(A.ut).applyQuaternion(ua.q).add(ua.p); if (ua.q.dot(full) < 0) full.set(-full.x, -full.y, -full.z, -full.w); ut.q.copy(ua.q).slerp(full, .62); ua.q.slerp(ut.q, .25);
    const el = G['elb' + S]; el.p.copy(A.elbow); el.q.slerp(fo, .5); const fa = G['farm' + S]; fa.p.copy(A.elbow);
    // hand from the wanted stick direction; the wrist bends at most ~50 degrees
    const st = t0.set(P[k + 3], P[k + 4], P[k + 5]).normalize().applyQuaternion(q0); if (o.tilt[S]) st.add(o.tilt[S]).normalize();
    const ang = Math.PI / 2 - GRIP.tilt; t1.copy(st).addScaledVector(f, -st.dot(f)); t2.set(-.25 * s, .75, .55).applyQuaternion(q0); t2.addScaledVector(f, -t2.dot(f)); t1.addScaledVector(t2, .22);
    // turn of the forearm, measured from the neutral grip; a real forearm turns about 80 degrees each way, so larger demands fold back smoothly
    const Nz = hz.copy(fh).addScaledVector(f, -fh.dot(f)).normalize().multiplyScalar(s), T0 = s > 0 ? t2.crossVectors(Nz, f) : t2.crossVectors(f, Nz), th0 = Math.atan2(ty.crossVectors(T0, t1).dot(f), T0.dot(t1)), lim = 1.35, th = Math.abs(th0) < lim ? th0 : Math.sign(th0) * lim * (Math.PI - Math.abs(th0)) / (Math.PI - lim); A.twist = th;
    const side = t1.copy(T0).applyQuaternion(q1.setFromAxisAngle(f, th)); let bend = Math.atan2(st.dot(side), st.dot(f)) - ang; if (bend < -Math.PI) bend += 2 * Math.PI; bend = .87 * Math.tanh(bend / .87); // + bends toward the stick
    const F = t2.copy(f).multiplyScalar(Math.cos(bend)).addScaledVector(side, Math.sin(bend)), Th = ty.copy(side).multiplyScalar(Math.cos(bend)).addScaledVector(f, -Math.sin(bend)), Nn = s > 0 ? tc.crossVectors(F, Th) : tc.crossVectors(Th, F);
    const flex = .55 * Math.tanh(.9 * st.dot(Nn)); q1.setFromAxisAngle(Th, flex * s); F.applyQuaternion(q1); Nn.applyQuaternion(q1);
    A.palm.copy(Nn); const hd = G['hand' + S]; hd.p.copy(T); basis(hd.q, F, t1.copy(Nn)).multiply(A.hb); A.wrist = bend;
    q0.setFromUnitVectors(F, f).multiply(hd.q); if (q0.dot(fa.q) < 0) q0.set(-q0.x, -q0.y, -q0.z, -q0.w); const ft = G['farmT' + S]; ft.p.copy(A.ft).applyQuaternion(fa.q).add(fa.p); ft.q.copy(fa.q).slerp(q0, .72); fa.q.slerp(q0, .25);
    t0.copy(A.grip).applyQuaternion(hd.q).add(hd.p); t1.copy(A.axis).applyQuaternion(hd.q); A.base.copy(t0).addScaledVector(t1, GRIP.base); A.tip.copy(t0).addScaledVector(t1, GRIP.tip);
  }
  const pa = V(), pb = V(), pc = V(), pushL = V(), pushR = V(), tl = V(), tr = V(), o = { yaw: 0, tilt: { L: null, R: null } };
  /** closest points of two segments; returns distance, writes parameters to cp */
  const cp = { s: 0, t: 0 };
  function segseg(a0, a1, b0, b1) {
    const ux = a1.x - a0.x, uy = a1.y - a0.y, uz = a1.z - a0.z, vx = b1.x - b0.x, vy = b1.y - b0.y, vz = b1.z - b0.z, wx = a0.x - b0.x, wy = a0.y - b0.y, wz = a0.z - b0.z;
    const a = ux * ux + uy * uy + uz * uz, b = ux * vx + uy * vy + uz * vz, c = vx * vx + vy * vy + vz * vz, d = ux * wx + uy * wy + uz * wz, e = vx * wx + vy * wy + vz * wz, den = a * c - b * b; let s = den > 1e-9 ? clamp((b * e - c * d) / den) : 0, t = clamp((b * s + e) / (c || 1)); s = clamp((b * t - d) / (a || 1));
    cp.s = s; cp.t = t; return Math.hypot(wx + ux * s - vx * t, wy + uy * s - vy * t, wz + uz * s - vz * t);
  }
  function solve(P, opt = {}) {
    // legs first decide how low the pelvis has to be
    const hq = G.hips.q.setFromEuler(eul.set(P[PPIT], P[PYAW], P[PROLL], 'YXZ')), hp = G.hips.p.set(P[PX], (opt.hipY ?? .908) + P[PY], P[PZ]); let y = hp.y;
    for (const S of 'LR') {
      const L = leg[S], k = S === 'L' ? FL : FR, yaw = P[k + 2], hl = P[k + 4], tl0 = P[k + 5]; const f = G['foot' + S];
      const pitch = hl - tl0, an = L.ankle; q0.setFromAxisAngle(Ey, yaw); q1.setFromAxisAngle(Ex, pitch); f.q.copy(q0).multiply(q1); // heel up rolls over the ball, toes up over the heel
      if (pitch >= 0) an.set(-.007 * L.s, .085, -.12).applyQuaternion(q1); else an.set(0, .085, .085).applyQuaternion(q1).add(t1.set(-.007 * L.s, 0, -.205));
      an.applyQuaternion(q0); an.x += P[k]; an.z += P[k + 1]; an.y += P[k + 3];
      L.hl = Math.max(0, pitch); L.lift = P[k + 3]; t1.copy(L.hip).applyQuaternion(hq); const dx = hp.x + t1.x - an.x, dz = hp.z + t1.z - an.z, m = (L.l1 + L.l2) * .988, lim = an.y + Math.sqrt(Math.max(.01, m * m - dx * dx - dz * dz)) - t1.y, kk = .03, h = Math.max(kk - Math.abs(y - lim), 0) / kk; y = Math.min(y, lim) - h * h * kk * .25;
    }
    hp.y = y;
    for (const S of 'LR') {
      const L = leg[S], k = S === 'L' ? FL : FR, th = G['thigh' + S], sh = G['shin' + S]; th.p.copy(L.hip).applyQuaternion(hq).add(hp); const d = t0.copy(L.ankle).sub(th.p), r = Math.min(d.length(), (L.l1 + L.l2) * .9995); d.normalize();
      const yaw = P[k + 2] * .8 + P[PYAW] * .2; const pole = t1.set(Math.sin(yaw) + .06 * L.s, 0, Math.cos(yaw)); pole.addScaledVector(d, -pole.dot(d)).normalize(); const c = clamp((L.l1 * L.l1 + r * r - L.l2 * L.l2) / (2 * L.l1 * r), -1, 1), sn = Math.sqrt(1 - c * c);
      L.knee.copy(th.p).addScaledVector(d, L.l1 * c).addScaledVector(pole, L.l1 * sn); const u = t2.copy(L.knee).sub(th.p).normalize(), f = t3.copy(L.ankle).sub(L.knee).normalize(), h = t4.crossVectors(pole, d); L.bend = Math.acos(clamp(u.dot(f), -1, 1));
      basis(th.q, u, h).multiply(L.a); basis(sh.q, f, h).multiply(L.b); sh.p.copy(L.knee); const hh = G['hipH' + S]; hh.p.copy(th.p); q0.copy(th.q); if (q0.dot(hq) < 0) q0.set(-q0.x, -q0.y, -q0.z, -q0.w); hh.q.copy(hq).slerp(q0, .5);
      const kh = G['kneeH' + S]; kh.p.copy(L.knee); q0.copy(sh.q); if (q0.dot(th.q) < 0) q0.set(-q0.x, -q0.y, -q0.z, -q0.w); kh.q.copy(th.q).slerp(q0, .5); const ft = G['foot' + S], to = G['toe' + S]; ft.p.copy(L.ankle); q1.setFromAxisAngle(Ex, -L.hl * (1 - clamp(L.lift * 5))); to.q.copy(ft.q).multiply(q1); to.p.copy(L.toe).applyQuaternion(ft.q).add(ft.p);
    }
    let par = 'hips'; for (const [n, w] of spine) { q0.setFromEuler(eul.set(P[CPIT] * w, P[CYAW] * w, P[CROLL] * w, 'YXZ')); q0.premultiply(G[par].q); chain(n, par, q0); par = n; }
    // the head stays calm and looks at the player: it takes over only part of the turn of the chest
    const ty = P[PYAW] + P[CYAW], hy = .30 * ty + P[HYAW], hpi = .25 * (P[PPIT] + P[CPIT]) + P[HPIT], hr = .30 * (P[PROLL] + P[CROLL]) + P[HROLL]; q1.setFromEuler(eul.set(hpi, hy, hr, 'YXZ')); q0.copy(G.chest.q); if (q0.dot(q1) < 0) q1.set(-q1.x, -q1.y, -q1.z, -q1.w); q0.slerp(q1, .5); chain('neck', 'chest', q0); chain('head', 'neck', q1);
    for (const n of ['hairB', 'hairF', 'hairL', 'hairR']) chain(n, 'head', G.head.q);
    o.yaw = .7 * P[PYAW] + .3 * P[CYAW]; o.tilt.L = o.tilt.R = null; pushL.set(0, 0, 0); pushR.set(0, 0, 0); tl.set(0, 0, 0); tr.set(0, 0, 0);
    solveArm('L', P, o); solveArm('R', P, o);
    for (let it = 0; it < 7; it++) { // keep both sticks clear of the head, the body, the legs and each other
      let hit = false;
      for (const S of 'LR') { const A = arm[S], push = S === 'L' ? pushL : pushR, tilt = S === 'L' ? tl : tr; if (opt.free === S) continue;
        for (const [a, b, rad] of [[G.head.p, null, .150], [G.hips.p, G.chest.p, .185], [G.thighL.p, leg.L.knee, .115], [G.thighR.p, leg.R.knee, .115], [leg.L.knee, leg.L.ankle, .09], [leg.R.knee, leg.R.ankle, .09]]) {
          if (b) { pa.copy(a); pb.copy(b); if (a === G.hips.p) pb.y += .08; } else { pa.set(0, .03, .0).applyQuaternion(G.head.q).add(a); pb.set(0, .125, -.01).applyQuaternion(G.head.q).add(a); }
          const d = segseg(A.base, A.tip, pa, pb); if (d >= rad) continue; hit = true; pc.lerpVectors(A.base, A.tip, cp.s); pa.lerp(pb, cp.t); pc.sub(pa); pc.z += .02; pc.x += .01 * A.s; pc.normalize(); const e = rad - d; push.addScaledVector(pc, e * .75); tilt.addScaledVector(pc, e * 2.2 * (cp.s - .2)); }
      }
      for (const [S, O] of [['L', 'R'], ['R', 'L']]) { // a stick also stays clear of the other forearm and of its own upper arm
        const A = arm[S], C = arm[O]; if (opt.free === S) continue; const mine = S === 'L' ? pushL : pushR, his = S === 'L' ? pushR : pushL, tilt = S === 'L' ? tl : tr;
        let d = segseg(A.base, A.tip, C.elbow, C.hand), e = .095 - d; if (e > 0) { hit = true; pc.lerpVectors(A.base, A.tip, cp.s).sub(pa.lerpVectors(C.elbow, C.hand, cp.t)); if (pc.lengthSq() < 1e-6) pc.set(0, 0, A.s); pc.normalize(); mine.addScaledVector(pc, e * .6); his.addScaledVector(pc, -e * .5); tilt.addScaledVector(pc, e * 2 * cp.s); }
        d = segseg(A.base, A.tip, A.sh, A.elbow); e = .095 - d; if (e > 0) { hit = true; pc.lerpVectors(A.base, A.tip, cp.s).sub(pa.lerpVectors(A.sh, A.elbow, cp.t)).normalize(); mine.addScaledVector(pc, e * .6); tilt.addScaledVector(pc, e * 2.5 * cp.s); }
      }
      if (!opt.free) { const d = segseg(arm.L.base, arm.L.tip, arm.R.base, arm.R.tip); out.sep = d; const e = .085 - d; if (e > 0) { hit = true; pushL.z += e * .75; pushR.z -= e * .45; const lz = 1.4 * e; tl.z += lz * cp.s; tr.z -= lz * cp.t; } }
      if (!hit) break; o.tilt.L = tl; o.tilt.R = tr; solveArm('L', P, o, pushL); solveArm('R', P, o, pushR);
    }
    return out;
  }
  out.solve = solve; out.segseg = segseg; out.B = B; return out;
}
