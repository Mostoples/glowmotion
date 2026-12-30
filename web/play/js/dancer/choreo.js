// Pure choreography: beat -> pose parameters. No three.js here.
import { MOVES, HOME, HIT, ARM } from './moves.js';
export const LANES = ['left', 'up', 'right', 'down'];
// parameter layout
export const PX = 0, PY = 1, PZ = 2, PYAW = 3, PROLL = 4, PPIT = 5, CYAW = 6, CROLL = 7, CPIT = 8, HYAW = 9, HROLL = 10, HPIT = 11, SHL = 12, SHR = 13, AL = 14, AR = 20, FL = 26, FR = 32, N = 38;
export const NB = 26; // parameters of the body (feet come after)
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const swing = (u) => { u = clamp(u); const a = u ** 2, b = (1 - u) ** 1.6; return a / (a + b); };
const smooth5 = (u) => { u = clamp(u); return u * u * u * (u * (u * 6 - 15) + 10); };

/** hand path on an arc around the shoulder: direction and radius are blended separately; wide arcs open to the front and the side */
const sl = (o, a, b, t) => { const d = clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1), w = Math.acos(d); let p = 1 - t, q = t; if (w > .02 && w < 3.1) { const s = Math.sin(w); p = Math.sin(w * (1 - t)) / s; q = Math.sin(w * t) / s; } for (let i = 0; i < 3; i++) o[i] = a[i] * p + b[i] * q; const l = Math.hypot(o[0], o[1], o[2]) || 1; o[0] /= l; o[1] /= l; o[2] /= l; return o; };
const da = [0, 0, 0], db = [0, 0, 0], dm = [0, 0, 0], d1 = [0, 0, 0], d2 = [0, 0, 0], d3 = [0, 0, 0];
function mixArm(o, k, a, i, b, j, u, us = u) {
  for (let q = 0; q < 2; q++) {
    const t = clamp(q ? us : u), c = q * 3; let la = 0, lb = 0; for (let h = 0; h < 3; h++) { da[h] = a[i + c + h]; db[h] = b[j + c + h]; } la = Math.hypot(...da) || 1; lb = Math.hypot(...db) || 1; for (let h = 0; h < 3; h++) { da[h] /= la; db[h] /= lb; }
    const dot = da[0] * db[0] + da[1] * db[1] + da[2] * db[2], K = 1.1 * clamp((.25 - dot) / 1.25) ** 1.3; dm[0] = da[0] + db[0] + K * .8 * clamp((da[0] + db[0]) * 2, -1, 1); dm[1] = da[1] + db[1]; dm[2] = da[2] + db[2] + K; const l = Math.hypot(...dm) || 1; dm[0] /= l; dm[1] /= l; dm[2] /= l;
    sl(d3, sl(d1, da, dm, t), sl(d2, dm, db, t), t); const r = la + (lb - la) * t; for (let h = 0; h < 3; h++) o[k + c + h] = d3[h] * r;
  }
}
const M1 = [-1, 1, 1, -1, 1, 1];
const setArm = (o, k, a, mir) => { for (let i = 0; i < 6; i++) o[k + i] = mir ? a[i] * M1[i] : a[i]; };

export class Choreo {
  constructor(notes = [], bpm = 110, track = 'groove', beats = 0) {
    this.bpm = bpm; this.track = track;
    const by = new Map(); for (const n of notes) { const k = Math.round(n.beat * 1000) / 1000; if (!by.has(k)) by.set(k, []); by.get(k).push(n); }
    this.all = [...by.keys()].sort((a, b) => a - b).map((b, i) => ({ b, notes: by.get(b), i }));
    this.end = beats || (this.all.length ? this.all.at(-1).b + 4 : 64); this.refresh();
    const last = this.all.length ? this.all.at(-1).b : 0; this.finaleAt = notes.length ? Math.max(last + 2.4, Math.min(this.end - 1, last + 3)) : 1e9;
    this.plan(); this.t1 = new Float64Array(N); this.t2 = new Float64Array(N); this.t3 = new Float64Array(N); this.t4 = new Float64Array(N);
    this.a1 = new Float64Array(NB); this.a2 = new Float64Array(NB); this.a3 = new Float64Array(NB);
  }
  /** leave out notes that the adaptive density has skipped */
  refresh() {
    let sig = 0; for (const g of this.all) for (const n of g.notes) if (n.state === 'skipped') sig++;
    if (sig === this.sig) return; this.sig = sig;
    this.g = this.all.map((g) => ({ b: g.b, i: g.i, lanes: g.notes.filter((n) => n.state !== 'skipped').map((n) => n.lane), notes: g.notes })).filter((g) => g.lanes.length);
  }
  plan() {
    const set = this.track in { calm: 1, groove: 1, bright: 1, tutorial: 1 } ? this.track : this.bpm < 100 ? 'calm' : this.bpm < 118 ? 'groove' : 'bright';
    const names = Object.keys(MOVES).filter((k) => MOVES[k].sets.split(' ').includes(set)); let seed = [...set].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7);
    const rnd = () => { seed = Math.imul(seed ^ seed >>> 15, 2246822507) + 0x9e3779b9 | 0; return (seed >>> 0) / 4294967296; };
    const n = Math.ceil(Math.max(this.end, this.finaleAt < 1e8 ? this.finaleAt : 0) / 8) + 1; this.ph = [{ m: MOVES[set === 'bright' ? 'groove' : 'sway'], name: 'intro', mir: 0, v: 0 }]; const used = {};
    for (let p = 0; p < n; p++) { // choose the move whose weight changes agree best with the swings of this phrase
      let best, bs = -1e9; const notes = this.all.filter((g) => g.b >= p * 8 && g.b < p * 8 + 8);
      for (const nm of names) for (const mir of [0, 1]) {
        const m = MOVES[nm]; let s = rnd() * .8 - (used[nm] || 0) * .55; if (this.ph.slice(-3).some((x) => x.name === nm)) s -= 4;
        for (const g of notes) { const c = g.b - p * 8, d = g.notes.some((q) => q.lane === 0) ? -1 : g.notes.some((q) => q.lane === 2) ? 1 : 0; if (d) s += .5 * d * this.wAt(m, mir, c); }
        if (s > bs) { bs = s; best = { m, name: nm, mir, v: p % 3 }; }
      }
      used[best.name] = (used[best.name] || 0) + 1; this.ph.push(best);
    }
    // footsteps on one global time line, so a planted foot never moves
    const F = { L: [], R: [] }, W = []; const ball = (x, z, yaw, s) => [x + Math.sin(yaw) * .12 + Math.cos(yaw) * .007 * s, z + Math.cos(yaw) * .12];
    for (const s of 'LR') { const h = HOME[s]; F[s].push({ t: -99, from: -99, p: [...ball(h[0], h[1], h[2], s === 'L' ? 1 : -1), h[2]], type: 'f' }); }
    W.push([-99, 0]);
    this.ph.forEach((ph, i) => {
      const T = (i - 1) * 8; if (T >= this.finaleAt - 1) return; const list = ph.m.steps.map(([c, f, x, z, yaw, ty]) => ph.mir ? [c, f === 'L' ? 'R' : 'L', -x, z, -yaw, ty] : [c, f, x, z, yaw, ty]);
      for (const [c, f, x, z, yaw, ty] of list) {
        const prev = F[f].at(-1), s = f === 'L' ? 1 : -1, b = ty === 'p' ? [prev.p[0], prev.p[1]] : ball(x, z, yaw, s); F[f].push({ t: T + c, from: Math.max(prev.t + .05, T + c - (ty === 'p' ? .55 : .72)), p: [...b, yaw], type: ty });
        if (!ph.m.sway && ty !== 'p') { W.push([T + c - .5, -s * .95]); W.push([T + c + .28, ty === 'f' ? s * .62 : -s * .92]); }
      }
      if (ph.m.sway) for (const [c, w] of ph.m.sway) W.push([T + c, ph.mir ? -w : w]);
    });
    if (this.finaleAt < 1e8) { const T = this.finaleAt; for (const s of 'LR') F[s] = F[s].filter((e) => e.t <= T - 1.5); F.L.push({ t: T, from: T - .72, p: [...ball(.24, .02, .42, 1), .42], type: 'f' }); F.R.push({ t: T - .76, from: T - 1.46, p: [...ball(-H0, 0, -.25, -1), -.25], type: 'f' }); W.push([T - .4, -.95], [T + .5, -.35]); }
    for (const s of 'LR') { F[s].sort((a, b) => a.t - b.t); for (let i = 1; i < F[s].length; i++) F[s][i].from = Math.max(F[s][i].from, F[s][i - 1].t + .02); }
    W.sort((a, b) => a[0] - b[0]); this.W = W.filter((w, i) => !i || w[0] - W[i - 1][0] > .12); this.F = F;
  }
  wAt(m, mir, c) {
    let w = 0; if (m.sway) { let best = 9; for (const [k, v] of m.sway) if (Math.abs(k - c) < best) { best = Math.abs(k - c); w = v; } } else for (const [k, f, , , , ty] of m.steps) if (k <= c + .1) w = (f === 'L' ? 1 : -1) * (ty === 'f' ? 1 : -1);
    return mir ? -w : w;
  }
  weight(b) { const W = this.W; let lo = 0, hi = W.length - 1; if (b >= W[hi][0]) return W[hi][1]; while (hi - lo > 1) { const m = lo + hi >> 1; if (W[m][0] <= b) lo = m; else hi = m; } return W[lo][1] + (W[hi][1] - W[lo][1]) * ss(W[lo][0], W[hi][0], b); }
  foot(b, s, o, k) {
    const E = this.F[s]; let i = E.length - 1; while (i > 0 && E[i].from > b) i--;
    const e = E[i], pr = E[Math.max(0, i - 1)], u = clamp((b - e.from) / (e.t - e.from || 1)), q = smooth5((u - .13) / .74), hop = Math.sin(Math.PI * u) ** .75, dist = Math.hypot(e.p[0] - pr.p[0], e.p[1] - pr.p[1]);
    for (let j = 0; j < 3; j++) o[k + j] = pr.p[j] + (e.p[j] - pr.p[j]) * q;
    // pose of the foot at rest per step type: heel raise and toe raise
    const heel = (t) => t === 't' ? .42 : t === 'k' ? .62 : 0, toe = (t) => t === 'h' ? .38 : 0, lift = (t) => t === 'k' ? .17 : 0;
    const piv = e.type === 'p'; o[k + 3] = u >= 1 ? lift(e.type) : lift(pr.type) * (1 - q) + lift(e.type) * q + (piv ? 0 : (.035 + .06 * Math.min(1, dist * 2)) * hop);
    if (pr.type === 'k' && u < 1) o[k + 3] = lift('k') * (1 - ss(0, .9, u));
    o[k + 4] = heel(pr.type) * (1 - q) + heel(e.type) * q + (piv ? .16 * hop : .55 * Math.sin(Math.PI * clamp(u * 1.5)) * (u < .667 ? 1 : 0) * Math.min(1, dist * 5 + .3));
    o[k + 5] = toe(pr.type) * (1 - q) + toe(e.type) * q + (piv ? 0 : .22 * Math.sin(Math.PI * clamp((u - .55) / .45)) * Math.min(1, dist * 4));
  }
  /** groove layer of one move */
  move(ph, c, o) {
    o.fill(0); const m = ph.m, x = m.body(ph.mir ? c : c), s = ph.mir ? -1 : 1;
    o[PYAW] = s * (x.yaw || 0); o[CYAW] = s * (x.cy || 0); o[CROLL] = s * (x.cr || 0); o[CPIT] = x.cp || 0; o[PROLL] = s * (x.pr || 0); o[HROLL] = s * (x.hr || 0); o[PZ] = x.pz || 0;
    o[ph.mir ? SHR : SHL] = x.shL || 0; o[ph.mir ? SHL : SHR] = x.shR || 0;
    const f = ((c % 1) + 1) % 1; o[PY] = -m.b * (.5 + .5 * Math.cos(2 * Math.PI * (f - .02)) + .12 * Math.cos(4 * Math.PI * f)); o[HPIT] = .035 * Math.cos(2 * Math.PI * (f - .16)); o[CPIT] += .03 * Math.cos(2 * Math.PI * (f - .08));
    const h1 = Math.sin(Math.PI * c); if (m.sway || m.steps.length < 3) { o[PX] += .05 * h1; o[PROLL] += .09 * h1; o[CROLL] -= .15 * Math.sin(Math.PI * c - .5); } else { o[PROLL] += .04 * h1; o[CROLL] -= .11 * Math.sin(Math.PI * c - .5); }
    o[SHL] += .30 * Math.sin(Math.PI * c + .6); o[SHR] -= .30 * Math.sin(Math.PI * c + .6); // rolling shoulders
    const a = m.arms; this.armKeys(a, c, o, ph.mir ? AR : AL, ph.mir, 0); this.armKeys(a, a.sym ? c : c + a.alt, o, ph.mir ? AL : AR, !ph.mir, a.sym ? 0 : 0);
    if (m.wave) for (const [k, ph0, sg] of [[AL, 0, 1], [AR, Math.PI, -1]]) { const w = c * Math.PI / 2 * s; o[k + 1] += .20 * Math.sin(w + ph0); o[k + 4] += .45 * Math.sin(w + ph0 - .9); o[k + 2] += .1 * Math.cos(w + ph0); }
  }
  armKeys(a, c, o, k, mir) { // the stick trails the hand: wrist lag
    const P = a.period, K = a.L, n = K.length; c = ((c % P) + P) % P; let i = n - 1; for (let j = 0; j < n; j++) if (K[j][0] <= c) i = j; else break;
    if (K[0][0] > c) i = n - 1; const at = (j) => ARM[K[((j % n) + n) % n][1]], t0 = K[i][0], t1 = K[(i + 1) % n][0]; const span = ((t1 - t0) % P + P) % P || P, u = (((c - t0) % P + P) % P) / span;
    for (let q = 0; q < 6; q++) { // Catmull-Rom through the keys, slightly held on the count; the stick follows later than the hand
      let v = u - Math.sin(2 * Math.PI * u) / (2 * Math.PI) * .55; if (q > 2) v = u - Math.sin(2 * Math.PI * u) / (2 * Math.PI) * .75 - .20 * Math.sin(Math.PI * u) ** 2;
      const p0 = at(i - 1)[q], p1 = at(i)[q], p2 = at(i + 1)[q], p3 = at(i + 2)[q], m1 = (p2 - p0) * .42, m2 = (p3 - p1) * .42, v2 = v * v, v3 = v2 * v;
      const y = (2 * v3 - 3 * v2 + 1) * p1 + (v3 - 2 * v2 + v) * m1 + (3 * v2 - 2 * v3) * p2 + (v3 - v2) * m2; o[k + q] = mir ? y * M1[q] : y;
    }
  }
  groove(b, o, amp) {
    const p = Math.max(0, Math.floor((b + .5) / 8) + 1), L = this.ph.length - 1, a = this.ph[Math.min(p, L)], T = (p - 1) * 8, d = b - T; this.move(a, d, o);
    if (d < .5 && p > 0) { this.move(this.ph[Math.min(p - 1, L)], d + 8, this.t4); const u = smooth5(d + .5); for (let i = 0; i < AL; i++) o[i] = this.t4[i] * (1 - u) + o[i] * u; for (const k of [AL, AR]) mixArm(o, k, this.t4, k, o, k, u); }
    const k = .6 + .6 * amp; for (let i = 0; i < AL; i++) o[i] *= k;
  }
  /** full-body hit (kind 0), preparation (1) or settle (2) of a note group */
  accent(g, kind, o, one) {
    o.fill(0); const v = this.ph[Math.min(this.ph.length - 1, Math.max(0, Math.floor(g.b / 8) + 1))].v, has = (l) => g.lanes.includes(l), prep = kind === 1;
    const lat = one ? (g.lanes[0] === 0 ? -1 : g.lanes[0] === 2 ? 1 : 0) : (has(2) ? 1 : 0) - (has(0) ? 1 : 0), up = one ? +(g.lanes[0] === 1) : +has(1), dn = one ? +(g.lanes[0] === 3) : +has(3), k = prep ? -.45 : kind === 2 ? .34 : 1, solo = lat && (up || dn) ? .6 : 1;
    const cn = v === 1 ? -.42 : 1; // variant 1: the hip pushes out and the ribs answer the other way (S line), else the whole body leans into the swing
    o[PX] = .105 * lat * k; o[PYAW] = .14 * lat * k; o[CYAW] = .28 * lat * k * solo; o[CROLL] = -.35 * lat * k * cn; o[PROLL] = .12 * lat * k; if (lat && !up) { o[lat > 0 ? SHL : SHR] = .55 * k; o[lat > 0 ? SHR : SHL] = -.45 * k; } o[HYAW] = .22 * lat * (prep ? .5 : k); // eyes lead
    if (up) { o[PY] += prep ? -.075 : .03 * k; o[CPIT] += prep ? .16 : -.10 * k; o[PPIT] += prep ? .06 : -.02; o[HPIT] += prep ? -.06 : -.10 * k; o[SHL] += .5 * Math.max(0, k); o[SHR] += .5 * Math.max(0, k); }
    if (dn) { o[PY] += prep ? .02 : -.165 * k; o[PPIT] += prep ? -.02 : .17 * k; o[CPIT] += prep ? -.07 : .15 * k; o[HPIT] += prep ? 0 : -.20 * k; }
    if (lat && !up && !dn) o[PY] += prep ? -.02 : -.055 * k;
    const tw = !one && ((has(0) && has(2)) || (!lat && (up || dn))) ? (g.i % 2 ? 1 : -1) : 0; if (tw) { o[CROLL] += .25 * tw * k; o[PROLL] -= .07 * tw * k; o[PX] -= .05 * tw * k; o[CYAW] += .12 * tw * k; } // symmetric swings get a diagonal body line, the side alternates
    if (has(0) && has(2) && !one) { o[PY] += prep ? -.04 : -.03; o[CPIT] += prep ? .10 : -.07 * k; }
    const q = prep ? 'prep' : 'lead', put = (kk, mir, T, key) => setArm(o, kk, T[key][v % T[key].length], mir);
    if (one) { // the stick on side `one` ('L' bone = right side of the screen) shows every direction
      const kk = one === 'L' ? AL : AR, ko = one === 'L' ? AR : AL, mir = one !== 'L', out = mir ? -1 : 1;
      const T = lat ? (lat === out ? HIT.side : HIT.across) : up ? HIT.up : HIT.down; put(kk, mir, T, q); const free = lat ? (lat === out ? [.36, -.60, .30, .40, -.30, .80] : HIT.across[prep ? 'followPrep' : 'follow'][0]) : up ? [.50, -.56, .26, .60, -.40, .60] : [.62, -.42, .10, .70, -.30, .50];
      setArm(o, ko, free, !mir);
    } else for (const [kk, mir, side] of [[AL, false, 2], [AR, true, 0]]) {
      if (has(side)) { if (tw && !prep) setArm(o, kk, HIT.side.lead[(tw > 0) === mir ? 2 : 1], mir); else put(kk, mir, HIT.side, q); }
      else if (up && dn) put(kk, mir, side === 2 ? HIT.up : HIT.down, q); else if (up) put(kk, mir, HIT.up, q); else if (dn) put(kk, mir, HIT.down, q); else put(kk, mir, HIT.side, prep ? 'followPrep' : 'follow');
      // crossed preparations: the left bone passes in front, the right one stays closer to the chest
      if (prep && o[kk] * (mir ? -1 : 1) < 0) { if (mir) { o[kk + 2] *= .62; o[kk] *= .8; } else o[kk + 2] *= 1.12; }
    }
    if (prep) for (const kk of [AL, AR]) for (let i = 0; i < 3; i++) o[kk + i] *= .80; // wind up with bent elbows, so the hit is the longest line
    if (kind === 2) for (const kk of [AL, AR]) { const s = kk === AL ? 1 : -1; for (let i = 0; i < 3; i++) o[kk + i] *= .84; o[kk + 1] -= .09; o[kk + 2] += .09; o[kk + 3] += .24 * s * (lat || !up ? 1 : .5) * Math.sign(o[kk] * s || 1); o[kk + 4] -= .20; } // recoil of the hand, stick follows through
  }
  find(b) { let lo = -1, hi = this.g.length; while (hi - lo > 1) { const m = lo + hi >> 1; if (this.g[m].b <= b + 1e-9) lo = m; else hi = m; } return lo; }
  /** accent layer: writes pose, returns weight */
  swings(b, o, one, from, to) {
    const i = this.find(b), g = this.g[i], h = this.g[i + 1], { a1, a2, a3 } = this; let w = 0;
    const fade = Math.max(1.2, .75 * this.bpm / 60);
    if (g) w = 1 - ss(.55, .55 + fade, b - g.b); if (h) w = Math.max(w, ss(-1.75, -.85, b - h.b)); if (w <= 0) return 0;
    const gap = g && h ? h.b - g.b : 99, qk = clamp((gap * 60 / this.bpm - .28) / .4), f = Math.min(.5, (.12 + .08 * qk) * gap), p = Math.min(1, (.74 - .32 * qk) * gap), mix = (A, B, u, us) => { for (let k = from; k < Math.min(to, AL); k++) o[k] = A[k] + (B[k] - A[k]) * u; if (to > AL) for (const k of [AL, AR]) mixArm(o, k, A, k, B, k, u, us); };
    const readyPrep = () => { this.accent(h, 1, a2, one); if (g) { const k = clamp(gap * 60 / this.bpm / .95, .25, 1); if (k < 1) { this.accent(g, 2, a3, one); for (let q = 0; q < AL; q++) a2[q] = a3[q] + (a2[q] - a3[q]) * k; for (const q of [AL, AR]) mixArm(a2, q, a3, q, a2, q, k); } } };
    if (h && b >= h.b - p) { readyPrep(); this.accent(h, 0, a1, one); const u = (b - h.b + p) / p; mix(a2, a1, swing(u), swing(clamp(u) ** 1.65)); }
    else if (g && b < g.b + f) { const u = (b - g.b) / f; this.accent(g, 0, a1, one); this.accent(g, 2, a2, one); mix(a1, a2, clamp(u) ** 1.5 * (2.5 - 1.5 * clamp(u)), ss(.05, 1, u)); }
    else if (g && h && gap < 4) { this.accent(g, 2, a1, one); a3.set(a1); readyPrep(); this.accent(g, 2, a1, one); const u = (b - g.b - f) / Math.max(.01, gap - f - p); mix(a1, a2, smooth5(u), ss(.08, 1, u)); }
    else if (g && (!h || b < h.b - 1.8)) this.accent(g, 2, o, one); else { this.accent(h, 1, o, one); }
    // between the hits a little of the groove shines through; on the note the pose is exact
    const near = Math.min(g ? b - g.b : 9, h ? h.b - b : 9); return w * (1 - .34 * ss(.12, .6, near));
  }
  /** complete pose at a beat. amp 0..1, calm 0..1, one: null | 'L' | 'R' with weight oneW */
  eval(b, o, { amp = .7, calm = 0, one = null, oneW = 0 } = {}) {
    const { t1, t2, t3 } = this, A = amp * (1 - .4 * calm); this.groove(b, o, A);
    if (b > this.g[0]?.b - 2 || b < this.finaleAt) for (let pass = 0; pass < 2; pass++) {
      const o1 = pass ? one : null, ow = pass ? oneW : 1; if (ow <= 0) continue; const dst = pass ? t3 : o; if (pass) this.groove(b, t3, A);
      const lay = (bb, from, to, k) => { const w = this.swings(bb, t1, o1, from, to); if (!w) return; for (let i = from; i < Math.min(to, AL); i++) dst[i] = i === HYAW || i === HROLL || i === HPIT || i === PX ? dst[i] + t1[i] * w * k : dst[i] * (1 - .40 * w) + t1[i] * w * k; if (to > AL) for (const q of [AL, AR]) mixArm(dst, q, dst, q, t1, q, w); };
      const k = (.72 + .4 * A) * (1 - .25 * calm);
      lay(b + .10, PX, CYAW, k); lay(b + .05, CYAW, HYAW, k); lay(b - .04, HYAW, SHL, k); lay(b, SHL, NB, 1); // hips, chest, arm, head: overlapping action
      if (pass) for (let i = 0; i < NB; i++) o[i] += (t3[i] - o[i]) * oneW;
    }
    if (b > this.finaleAt - 1.6) { // finale: gather low, open to a high V, hold and breathe
      const T = this.finaleAt, e = t2; e.fill(0); const u = b < T ? 0 : 1, br = Math.sin(Math.max(0, b - T) * .8);
      if (b < T - .7) { setArm(e, AL, ARM.guard); setArm(e, AR, ARM.guard, 1); e[PY] = -.09; e[CPIT] = .16; } else { const q = swing((b - T + .7) / .7); setArm(t1, AL, ARM.guard); setArm(t1, AR, ARM.guard, 1); setArm(e, AL, [.50, .80, .18, .45, .89, .02]); setArm(e, AR, [.86, -.02, .28, .72, .69, .06], 1); for (const k of [AL, AR]) mixArm(e, k, t1, k, e, k, q); e[PY] = -.09 + .075 * q + .006 * br * u; e[CPIT] = .16 - .24 * q - .012 * br * u; e[CROLL] = .07 * q; e[CYAW] = .10 * q; e[HPIT] = -.06 * q; e[HYAW] = .10 * q; e[SHL] = .4 * q; }
      const w = ss(T - 1.6, T - .75, b); for (let i = 0; i < AL; i++) o[i] += (e[i] - o[i]) * w; for (const k of [AL, AR]) mixArm(o, k, o, k, e, k, w);
    }
    this.foot(b, 'L', o, FL); this.foot(b, 'R', o, FR);
    const w = this.weight(b + .06), hx = .5 * (o[FL] + o[FR] - .12 * (Math.sin(o[FL + 2]) + Math.sin(o[FR + 2]))), hz = .5 * (o[FL + 1] + o[FR + 1]) - .115, dx = .5 * (o[FL] - o[FR]), dz = .5 * (o[FL + 1] - o[FR + 1]);
    o[PX] = hx + dx * w * .74 + o[PX] * (1 - .5 * Math.abs(w)); o[PZ] += hz + dz * w * .74; o[PROLL] += .085 * w; o[CROLL] -= .17 * w; // the loaded hip rises, the shoulders answer
    const wv = w - this.weight(b - .3); o[CROLL] += .05 * wv; o[HROLL] += .04 * w;
    // a foot without load rolls onto the ball
    for (const [k, sg] of [[FL, -1], [FR, 1]]) o[k + 4] = Math.max(o[k + 4], .30 * ss(.45, 1, w * sg) * (1 - ss(0, .15, o[k + 5])));
    return o;
  }
  hitPose(lanes, o, one = null) { const g = { b: 0, lanes }; this.accent(g, 0, o, one); return o; }
}
const H0 = .155;
