// Run engine: timing, movement, judging, adaptation. No DOM, no audio; node can play whole sessions.
import { HeartSim, Adaptive, timingStats, zoneOf, safetyPlan } from './core.js';
import { Course, FORMS, sectionAt, totalBars, FREE, HURDLE, BEAM, BLOCK, LANE_W, CROSS } from './course.js';
export const WIN = { perfect: 0.075, good: 0.17 }, JUMP = 0.62, SLIDE = 0.62, SHIFT = 0.24, JUMP_H = 1.45, REACH_WIN = 0.17;
const PTS = { perfect: 300, good: 180, safe: 60 }, ease = (x) => (x = Math.min(1, Math.max(0, x))) * x * (3 - 2 * x);

export class Run {
  constructor({ clock, kind = 'full', seed = 1, endless = false, opts = {}, on = {} }) {
    this.o = { auto: false, oneHand: false, reach: false, latency: 0, age: null, meds: '', limit: null, fixed: false, seated: false, scale: 1, ...opts }; this.on = on; this.clock = clock; this.kind = kind; this.endless = endless; this.seed = seed;
    this.F = FORMS[kind]; this.bd = 60 / this.F.bpm; this.plan = safetyPlan(this.o.auto ? { meds: 'no', limit: this.o.limit, fixed: this.o.fixed } : this.o); this.gentle = this.plan.mode === 'gentle';
    this.course = new Course({ seed, kind, endless, gentle: this.gentle || kind === 'calm' }); this.course.ensure(24);
    this.heart = new HeartSim({ max: this.plan.ref }); this.adapt = new Adaptive({ gentle: this.gentle });
    this.t0 = clock.now() + 4 * this.bd + 0.15; this.beats = totalBars(kind) * 4; this.last = clock.now();
    this.lane = 1; this.x = 0; this.fromX = 0; this.shiftT = -9; this.jumpT = -9; this.slideT = -9; this.y = 0; this.queued = null; this.strikeT = [-9, -9]; this.actT = -9; this.act = ''; this.inputs = [];
    this.s = 0; this.speed = this.F.speed * this.adapt.tempo; this.mpb = this.speed * this.bd; this.phase = 'play'; this.nextBar = 0; this.done = false;
    this.score = 0; this.combo = 0; this.maxCombo = 0; this.counts = { perfect: 0, good: 0, safe: 0, stumble: 0 }; this.errors = []; this.light = 0.35; this.stumbleT = -99; this.stumbles = 0; this.orbN = 0; this.orbTot = 0; this.sideN = 0; this.sideTot = 0; this.streak = 0; this.maxPts = 0;
    this.charge = 0; this.surgeEnd = -1; this.surges = 0; this.cooldowns = 0; this.easedBars = 0; this.history = []; this.elapsed = 0; this.nextSample = 0; this.active = 0; this.lastMove = -99; this.zoneSec = 0; this.sec = 0; this.dist = 0; this.ri = 0; this.autoDone = -1; this.autoStr = -1;
  }
  get t() { return this.clock.now() - this.o.latency; }
  get beat() { return (this.t - this.t0) / this.bd; }
  beatAt(t) { return (t - this.t0) / this.bd; }
  get surge() { return this.beat < this.surgeEnd; }
  get section() { return sectionAt(this.kind, Math.max(0, Math.floor(this.beat / 4)), this.endless) || { name: 'end', district: 4, bar: 0, bars: 1, diff: 0 }; }
  airborne(t = this.t) { return t - this.jumpT < JUMP; } sliding(t = this.t) { return t - this.slideT < SLIDE; }
  height(t = this.t) { const u = (t - this.jumpT) / JUMP; return u < 0 || u > 1 ? 0 : 4 * JUMP_H * u * (1 - u); }
  xAt(t = this.t) { return this.fromX + ((this.lane - 1) * LANE_W - this.fromX) * ease((t - this.shiftT) / SHIFT); }

  /** Physical action. dir: left | right | up | down. at = clock time of the input. */
  input(dir, { at = null, strength = 1 } = {}) {
    if (this.done || this.phase !== 'play') return null; const now = this.clock.now(), t = (at ?? now) - this.o.latency;
    this.heart.swing(strength * (this.o.seated ? 0.85 : 1)); this.lastMove = now; const v = this.judge(dir, t); this.apply(dir, this.t);
    const hands = this.o.oneHand ? 1 : dir === 'left' ? 0 : dir === 'right' ? 1 : 2; this.flick(hands, now); if (dir === 'left' || dir === 'right') this.reach(hands, t); else this.reach(2, t);
    this.act = dir; this.actT = now; this.on.action?.(dir, v); return v;
  }
  /** Strike without changing lane: hand 0 left, 1 right, 2 both. With one hand, any strike counts for either side and for pairs. */
  strike(hand, { at = null } = {}) { if (this.done || this.phase !== 'play') return; const now = this.clock.now(); this.heart.swing(0.6 * (hand === 2 ? 1.4 : 1)); this.lastMove = now; this.flick(this.o.oneHand ? 1 : hand, now); const got = this.reach(hand, (at ?? now) - this.o.latency); this.on.strike?.(hand, got); return got; }
  flick(hand, now) { if (hand !== 1) this.strikeT[0] = now; if (hand !== 0) this.strikeT[1] = now; }
  reach(hand, t) {
    let got = false; for (const o of this.course.orbs) { if (o.kind !== 'side' || o.state !== 'pending') continue; const e = t - (this.t0 + o.beat * this.bd); if (e < -REACH_WIN) break; if (e > REACH_WIN) continue;
      if (!o.need) o.need = o.hand === 2 ? 3 : 1 << o.hand; o.need &= ~(this.o.oneHand || hand === 2 ? 3 : 1 << hand); if (!o.need) { this.takeSide(o, true); got = true; } } return got;
  }
  takeSide(o, timed) { o.state = 'got'; const n = o.hand === 2 ? 2 : 1; this.sideN += n; this.sideTot += n; this.streak++; this.addScore((timed ? 120 : 60) * n); this.gain(0.012 * n); this.on.orb?.(o, this.streak, timed); }
  apply(dir, t) {
    if (dir === 'left' || dir === 'right') { const to = this.lane + (dir === 'left' ? -1 : 1); if (to < 0 || to > 2) return; this.fromX = this.xAt(t); this.lane = to; this.shiftT = t; }
    else if (dir === 'up') { if (this.airborne(t)) { if (t - this.jumpT > JUMP - 0.16) this.queued = 'up'; return; } this.slideT = -9; this.jumpT = t; }
    else { if (this.airborne(t)) { this.jumpT = -9; } this.slideT = t; }
  }
  /** What the current lane asks for at this row. */
  need(row, lane = this.lane) { const c = row.cells[lane]; return c === HURDLE ? 'up' : c === BEAM ? 'down' : c === BLOCK ? 'side' : ''; }
  judge(dir, t) {
    let best = null, be = 9; for (let i = this.ri; i < this.course.rows.length; i++) { const w = this.course.rows[i]; if (w.state !== 'pending' || w.verdict) continue; const e = t - (this.t0 + w.beat * this.bd); if (e < -WIN.good * this.o.scale) break; if (e > WIN.good * this.o.scale) continue;
      const n = this.need(w), ok = n === dir || (n === 'side' && (dir === 'left' || dir === 'right')) || w.act === dir; if (ok && Math.abs(e) < Math.abs(be)) { best = w; be = e; } }
    if (!best) return null; best.verdict = Math.abs(be) <= WIN.perfect * this.o.scale ? 'perfect' : 'good'; best.err = be * 1000; return best.verdict;
  }
  addScore(p) { this.score += Math.round(p * (1 + Math.min(this.combo, 40) / 40) * (this.surge ? 1.5 : 1)); }
  gain(k) { this.light = Math.min(1, this.light + k); if (!this.surge) this.charge = Math.min(1, this.charge + k * 1.55); }

  update() {
    if (this.done || this.clock.pausedT != null) return; const now = this.clock.now(), dt = Math.min(0.1, Math.max(0, now - this.last)); this.last = now; const t = this.t, beat = this.beat;
    this.course.ensure(beat + 40); if (this.o.auto) this.bot(t);
    // bar line: adaptation, Surge start
    if (beat >= this.nextBar * 4) { const b = this.nextBar++; this.bar(b); if (this.done) return; }
    // rows
    const R = this.course.rows; while (this.ri < R.length) { const w = R[this.ri]; if (this.beatAt(t) < w.beat + CROSS) break; this.ri++; if (w.state === 'pending') this.cross(w, this.t0 + (w.beat + CROSS) * this.bd); }
    // lights
    const x = this.xAt(t), y = this.height(t); for (const o of this.course.orbs) { if (o.state !== 'pending') continue; const e = beat - o.beat; if (e < -0.12) { if (o.kind === 'side' || e < -1.3) break; continue; }
      if (o.kind === 'side') { if (this.o.auto || this.phase !== 'play') { if (this.phase !== 'play') o.state = 'gone'; continue; } if (this.o.reach) { if (e >= 0) this.takeSide(o, true); } else if (e * this.bd > REACH_WIN) { if (Math.abs(x - (o.lane - 1) * LANE_W) < 1.6) this.takeSide(o, false); else { o.state = 'gone'; this.sideTot += o.hand === 2 ? 2 : 1; } } continue; }
      if (e < 0) continue; this.orbTot++; if (Math.abs(x - (o.lane - 1) * LANE_W) < 1.15 && (o.h ? y > 0.35 : y < 1.25)) { o.state = 'got'; this.orbN++; this.streak++; this.addScore(20); this.gain(0.0045); this.on.orb?.(o, this.streak, false); } else { o.state = 'gone'; this.streak = 0; } }
    if (this.queued && !this.airborne(t)) { const q = this.queued; this.queued = null; this.apply(q, t); }
    this.x = x; this.y = y;
    // speed: base x adaptation x stumble x Surge; walking pace while cooling down
    const st = now - this.stumbleT, base = this.F.speed * this.adapt.tempo * (st < 1.1 ? 0.72 : 1) * (this.surge ? 1.12 : 1), target = this.phase === 'cooldown' ? 1.35 : base; this.speed += (target - this.speed) * (1 - Math.exp(-dt * (this.phase === 'cooldown' ? 1.6 : 2.6))); this.mpb = this.speed * this.bd; this.s += this.speed * dt; this.dist = this.s;
    if (this.surge) this.charge = Math.max(0, (this.surgeEnd - beat) / 16);
    this.light = Math.max(0.12, this.light - dt * 0.004);
    this.heart.update(dt, { ease: this.adapt.tempo, resting: this.phase === 'cooldown' }); this.elapsed += dt; if (now - this.lastMove < 4 && this.phase === 'play') this.active += dt;
    if (this.elapsed >= this.nextSample) { this.nextSample += 1; this.sec++; if (zoneOf(this.heart.pct) === 'in') this.zoneSec++; if (this.history.length < 1200) this.history.push({ t: this.elapsed, hr: this.heart.hr, pct: this.heart.pct, hrv: this.heart.hrv(this.elapsed), cool: this.phase === 'cooldown' }); }
    if (this.phase === 'cooldown') { this.course.clear(beat, beat + 8); if (this.adapt.canResume(this.heart.pct, now - this.coolT)) { this.adapt.resume(); this.heart.effort = 'auto'; this.phase = 'play'; this.on.cooldown?.(false); } }
    this.course.prune(beat); while (this.ri > 0 && (this.ri > R.length || (R[this.ri - 1] && R[this.ri - 1].beat + CROSS > beat))) this.ri--;
    if (!this.endless && beat >= this.beats) this.finish();
  }
  bar(b) {
    const s = this.section, prev = this.adapt.mode; if (this.phase === 'play') { const a = this.adapt.onBar(this.heart.pct); if (a.mode === 'cooldown') { this.phase = 'cooldown'; this.coolT = this.clock.now(); this.cooldowns++; this.surgeEnd = -1; this.on.cooldown?.(true); } else { if (a.mode === 'easing') this.easedBars++; if (a.mode !== prev) this.on.mode?.(a.mode); if (a.ease) this.course.thin((b + 2) * 4, (b + 3) * 4, 2 - a.ease); } }
    if (this.charge >= 1 && !this.surge && this.phase === 'play' && !s.name.startsWith('build') && !(s.name === 'cintro')) { this.surgeEnd = b * 4 + 16; this.surges++; this.on.surge?.(true); this.wasSurge = true; } else if (this.wasSurge && !this.surge) { this.wasSurge = false; this.charge = 0; this.on.surge?.(false); }
    this.on.bar?.(b, s);
  }
  cross(w, t) {
    const y = this.height(t), c = w.cells[this.lane], hit = c === BLOCK || (c === HURDLE && y < 0.42) || (c === BEAM && !this.sliding(t)); // the lane you are moving to counts, so a late swing is still fine
    this.maxPts += PTS.perfect;
    if (hit) { w.state = 'hit'; w.verdict = 'stumble'; this.counts.stumble++; this.combo = 0; this.streak = 0; this.stumbles++; this.stumbleT = this.clock.now(); this.light = Math.max(0.12, this.light - 0.22); this.charge *= this.surge ? 1 : 0.6; this.on.stumble?.(w); return; }
    w.state = 'clear'; const v = w.verdict || 'safe'; w.verdict = v; this.counts[v]++; if (v !== 'safe') { this.combo++; this.maxCombo = Math.max(this.maxCombo, this.combo); this.errors.push(w.err); if (this.errors.length > 3000) this.errors.shift(); } this.addScore(PTS[v]); this.gain(v === 'perfect' ? 0.05 : v === 'good' ? 0.034 : 0.01); this.on.judge?.(v, w);
  }
  /** Autoplay uses the same inputs as a person, with small human timing differences. */
  plan1(w, lane) { const c = w.cells[lane]; if (c === HURDLE) return 'up'; if (c === BEAM) return 'down'; if (c === FREE && (w.act === 'up' || w.act === 'down' || lane === w.lane)) return ''; if (c === FREE) return ''; let b = null; for (let l = 0; l < 3; l++) if (w.cells[l] !== BLOCK && (b === null || Math.abs(l - lane) < Math.abs(b - lane) || (Math.abs(l - lane) === Math.abs(b - lane) && l === w.lane))) b = l; return b < lane ? 'left' : 'right'; }
  bot(t) {
    if (this.phase !== 'play') return; const R = this.course.rows, w = R[this.ri];
    if (w && w.state === 'pending' && w.id !== this.autoDone) { const j = Math.sin(w.id * 127.1 + 3) * 43758.5453, off = (j - Math.floor(j) - 0.5) * 0.05, at = this.t0 + w.beat * this.bd + off, a = this.plan1(w, this.lane); const dist = a === 'left' || a === 'right' ? Math.min(...[0, 1, 2].filter((l) => w.cells[l] !== BLOCK).map((l) => Math.abs(l - this.lane))) : 1;
      if (dist > 1 && t >= at - this.bd) this.input(a, { at: this.clock.now() }); else if (t >= at) { this.autoDone = w.id; if (a) this.input(a); } }
    for (const o of this.course.orbs) { if (o.kind !== 'side' || o.state !== 'pending') continue; const e = t - (this.t0 + o.beat * this.bd); if (e < 0) break; if (e > 0.12 || o.id === this.autoStr) { if (e > REACH_WIN) { o.state = 'gone'; this.sideTot += o.hand === 2 ? 2 : 1; } continue; } this.autoStr = o.id; this.strike(this.o.oneHand ? 1 : o.hand); }
  }
  finish() { if (this.done) return; this.done = true; this.on.end?.(this.summary()); }
  get accuracy() { const c = this.counts, n = c.perfect + c.good + c.safe + c.stumble; return n ? (c.perfect + c.good * 0.7 + c.safe * 0.35) / n : 0; }
  summary() { const st = timingStats(this.errors), H = this.history, c = this.counts; return { kind: this.kind, endless: this.endless, seed: this.seed, score: this.score, distance: this.dist, accuracy: this.accuracy, counts: { ...c }, hits: c.perfect + c.good, maxCombo: this.maxCombo, mean: st.mean, sd: st.sd, activeMin: this.active / 60, elapsed: this.elapsed, history: H, peakPct: Math.max(0, ...H.map((h) => h.pct)), avgHr: H.reduce((a, h) => a + h.hr, 0) / Math.max(1, H.length), avgHrv: H.reduce((a, h) => a + h.hrv, 0) / Math.max(1, H.length), zoneShare: this.zoneSec / Math.max(1, this.sec), hrMax: this.heart.max, cooldowns: this.cooldowns, easedBars: this.easedBars, gentle: this.gentle, limit: this.plan.limit, orbs: this.orbN + this.sideN, orbTotal: this.orbTot + this.sideTot, sideN: this.sideN, sideTot: this.sideTot, light: this.light, surges: this.surges, stumbles: this.stumbles, oneHand: this.o.oneHand, auto: this.o.auto }; }
}
export function runFeedback(s) {
  const out = []; const n = s.hits + s.counts.safe + s.counts.stumble;
  if (!n) return ['Thanks for walking with me. When you are ready, the tutorial shows one move at a time.'];
  out.push(s.accuracy >= 0.85 ? 'The city is glowing. You stayed with the beat almost all the way.' : s.accuracy >= 0.55 ? 'Nice run. You kept coming back to the beat, and the lights followed you.' : 'Good that you moved today. Calm mode gives more room between the moves.');
  if (s.sd != null && s.hits > 3) { out.push(s.sd <= 35 ? `Your timing was very steady (\u00b1${Math.round(s.sd)} ms).` : s.sd <= 65 ? `Your timing was steady (\u00b1${Math.round(s.sd)} ms).` : `Your timing varied a little (\u00b1${Math.round(s.sd)} ms). That is fine, and a calmer run can help.`); if (Math.abs(s.mean) > 45) out.push(`You tend to move ${s.mean < 0 ? 'early' : 'late'}. Try the timing check in Settings.`); }
  if (s.cooldowns) out.push(`We walked for a while when the simulated heart rate went above ${s.limit ? `your limit of ${s.limit} BPM` : '85%'}. Resting is part of the run.`); else if (s.gentle) out.push('I kept the pace gentle and steady today.'); else if (s.easedBars) out.push('I eased the pace when the simulated heart rate went above the zone.'); else if (s.zoneShare >= 0.4) out.push(`${Math.round(s.zoneShare * 100)}% of the time was in the moderate zone.`);
  if (s.stumbles) out.push(s.stumbles === 1 ? 'One stumble, and you found your feet again.' : `${s.stumbles} stumbles, and you found your feet each time.`); return out;
}
