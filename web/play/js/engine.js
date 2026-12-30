// Session engine: clock, scheduler, judging, adaptation. No DOM; the synth and clock are injected, so node can run full sessions.
import { TempoMap, ScoreBoard, HeartSim, Adaptive, findHit, WINDOWS, timingStats, zoneOf, safetyPlan } from './core.js';
import { buildChart, oneHand } from './songs.js';

/** Audio-time clock. Follows AudioContext.currentTime (smoothed, because it advances in blocks) and keeps running if audio is blocked. */
export class Clock {
  constructor(ctx) { this.ctx = ctx; this.shift = 0; this.off = null; this.pausedT = null; this.manual = null; this.silentBase = null; }
  perf() { return performance.now() / 1000; }
  get silent() { return !this.ctx || this.ctx.state !== 'running'; }
  now(p = this.perf()) {
    if (this.manual != null) return this.manual;
    if (this.pausedT != null) return this.pausedT;
    if (this.silent) {
      if (this.silentBase == null) this.silentBase = { p, t: this.lastT || 0 };
      return (this.lastT = this.silentBase.t + p - this.silentBase.p);
    }
    const raw = this.ctx.currentTime;
    if (this.silentBase != null) { this.shift = (this.lastT || 0) - raw; this.off = null; this.silentBase = null; }
    const o = raw - this.perf();
    if (this.off == null || Math.abs(o - this.off) > 0.08) this.off = o; else this.off += (o - this.off) * 0.04;
    return (this.lastT = p + this.off + this.shift);
  }
  toCtx(t) { return t - this.shift; }
  pause() { this.pausedT = this.now(); this.ctx?.suspend?.(); }
  async resume() {
    if (this.pausedT == null) return;
    try { await Promise.race([this.ctx?.resume?.(), new Promise((r) => setTimeout(r, 400))]); } catch { /* stays silent */ }
    this.lastT = this.pausedT; this.pausedT = null; this.off = null;
    if (this.silent) this.silentBase = { p: this.perf(), t: this.lastT };
    else { this.silentBase = null; this.shift = this.lastT - this.ctx.currentTime; }
  }
}

export class Session {
  constructor({ song, clock, synth, opts = {}, on = {} }) {
    this.song = song; this.clock = clock; this.synth = synth; this.on = on;
    this.o = { calm: false, oneHand: false, latency: 0, age: null, meds: '', limit: null, fixed: false, auto: false, scale: 1, ...opts };
    this.notes = buildChart(song);
    // Calm mode has no doubles, with one hand or two
    if (this.o.calm || this.o.oneHand) this.notes = oneHand(this.notes, !this.o.calm);
    if (this.o.calm) this.notes = this.notes.filter((n) => n.tier === 0 || (n.tier === 1 && n.id % 2 === 0));
    this.plan = safetyPlan(this.o.auto ? { meds: 'no', limit: this.o.limit, fixed: this.o.fixed } : this.o); // autoplay shows a simulated example person
    this.gentle = this.plan.mode === 'gentle';
    if (this.gentle) this.notes = this.notes.filter((n) => n.tier < 2);
    this.board = new ScoreBoard();
    this.heart = new HeartSim({ max: this.plan.ref });
    this.adapt = new Adaptive({ gentle: this.gentle });
    this.map = new TempoMap(clock.now() + 0.25, -4, song.bpm * this.adapt.tempo); // one bar of count-in
    this.nextStep = -16; this.phase = 'play'; this.history = []; this.lastT = clock.now(); this.nextSample = 0;
    this.active = 0; this.elapsed = 0; this.lastSwing = -99; this.easedBars = 0; this.cooldowns = 0; this.zoneSec = 0; this.sec = 0;
    this.skipped = 0; this.viewBeat = -4; this.done = false; this.autoIdx = 0;
  }
  get beat() { return this.map.beatAt(this.t); }
  /** time the player perceives now = audio clock minus output latency */
  get t() { return this.clock.now() - this.o.latency; }

  schedule() {
    if (this.phase !== 'play') return;
    const now = this.clock.now();
    while (this.nextStep < this.song.beats * 4) {
      const beat = this.nextStep / 4;
      if (this.map.timeAt(beat) > now + 0.18) break;
      if (this.nextStep % 16 === 0 && this.nextStep >= 0) if (!this.bar(this.nextStep / 16)) return;
      const t = this.map.timeAt(beat), late = t < now - 0.05;
      if (!late && !this.clock.silent) {
        const ct = Math.max(this.clock.toCtx(t), 0);
        if (this.nextStep < 0 || this.countIn > beat) { if (this.nextStep % 4 === 0) this.synth?.tick(ct, this.nextStep % 16 === 0); }
        else this.synth?.step(this.song, this.nextStep, ct, 15 / this.map.last.bpm);
      }
      this.nextStep++;
    }
  }
  bar(bar) {
    if (this.countIn > bar * 4) return true;
    const prev = this.adapt.mode, a = this.adapt.onBar(this.heart.pct);
    if (a.mode === 'cooldown') {
      this.map.holdAt(bar * 4); this.phase = 'cooldown'; this.coolBar = bar; this.coolT = this.clock.now(); this.cooldowns++;
      this.synth?.fadeMusic(0.55, this.clock.toCtx(this.map.timeAt(bar * 4))); this.nextBreath = 0;
      this.on.cooldown?.(true); return false;
    }
    if (a.mode === 'easing') this.easedBars++;
    if (a.mode !== prev) this.on.mode?.(a.mode);
    this.map.setTempoAt(bar * 4, this.song.bpm * a.tempo);
    // density: decide two bars ahead, before the notes are visible
    const from = (bar + 2) * 4;
    for (const n of this.notes) if (n.state === 'pending' && n.beat >= from && n.beat < from + 4 && n.tier > 2 - a.ease) { n.state = 'skipped'; this.skipped++; }
    return true;
  }
  update() {
    if (this.done || this.clock.pausedT != null) return;
    const now = this.clock.now(), dt = Math.min(0.25, Math.max(0, now - this.lastT)); this.lastT = now;
    this.schedule();
    const beat = this.beat, t = this.t;
    if (this.phase === 'cooldown') this.cool(dt);
    this.viewBeat += this.phase === 'cooldown' ? (Math.max(this.coolBar * 4 - 4, -4) - this.viewBeat) * Math.min(1, dt * 1.6) * (now - this.coolT > 1.2 ? 1 : 0) : 0;
    if (this.phase === 'play') this.viewBeat = beat;
    // misses
    for (const n of this.notes) {
      if (n.state !== 'pending') continue;
      const late = (t - this.map.timeAt(n.beat)) * 1000;
      if (late < -10) break;
      if (this.o.auto && late >= this.autoJitter(n)) { this.swing(n.lane, { at: this.map.timeAt(n.beat) + this.autoJitter(n) / 1000 + this.o.latency }); continue; }
      if (late > WINDOWS.good * this.o.scale) { n.state = 'miss'; n.at = now; for (let i = 0; i < (n.worth || 1); i++) this.board.add('miss'); this.on.judge?.('miss', n, 0); }
    }
    this.heart.update(dt, { ease: this.adapt.tempo, resting: this.phase === 'cooldown' });
    this.elapsed += dt;
    if (now - this.lastSwing < 4 && this.phase === 'play') this.active += dt;
    if (this.elapsed >= this.nextSample) {
      this.nextSample += 1; this.sec++; if (zoneOf(this.heart.pct) === 'in') this.zoneSec++;
      this.history.push({ t: this.elapsed, hr: this.heart.hr, pct: this.heart.pct, hrv: this.heart.hrv(this.elapsed), tempo: this.adapt.tempo, cool: this.phase === 'cooldown' });
    }
    if (this.phase === 'play' && beat > this.song.beats + 1.5) { this.done = true; this.on.end?.(this.summary()); }
  }
  autoJitter(n) { const h = Math.sin(n.id * 127.1 + 3) * 43758.5453, r = h - Math.floor(h); return n.id % 17 === 16 ? 62 : -6 + r * 24; }
  cool(dt) {
    const rested = this.clock.now() - this.coolT;
    if (!this.clock.silent && rested >= this.nextBreath) { this.synth?.breath(); this.nextBreath += 6; }
    if (this.adapt.canResume(this.heart.pct, rested)) {
      this.adapt.resume(); this.heart.effort = 'auto'; const b = this.coolBar * 4;
      this.map.resumeAt(this.clock.now() + 0.25, b - 4, this.song.bpm * this.adapt.tempo);
      this.countIn = b; this.nextStep = (b - 4) * 4; this.phase = 'play';
      this.synth?.fadeMusic(1); this.on.cooldown?.(false); this.on.mode?.(this.adapt.mode);
    }
  }
  /** both = one device moves both sticks (phone, mouse), so one swing also hits the partner of a double.
      lane 0..3 or -1 (any). at = clock time of the physical input. */
  swing(lane, { at = null, strength = 1, assist = false, both = false } = {}) {
    if (this.done || this.clock.pausedT != null || this.phase !== 'play') return null;
    // the second arm of a simultaneous swing adds half
    this.heart.swing(strength * (this.clock.now() - this.lastSwing < 0.06 ? 0.5 : 1)); this.lastSwing = this.clock.now();
    const t = (at ?? this.clock.now()) - this.o.latency;
    const h = findHit(this.notes, lane, t, (b) => this.map.timeAt(b), this.o.scale) || (assist ? findHit(this.notes, -1, t, (b) => this.map.timeAt(b), this.o.scale) : null);
    if (!h) { this.on.swing?.(lane, false); return null; }
    const mate = both && h.note.pair != null ? this.notes.find((n) => n.pair === h.note.pair && n !== h.note && n.state === 'pending') : null;
    for (const note of mate ? [h.note, mate] : [h.note]) {
      note.state = h.verdict; note.at = this.clock.now();
      const pts = this.board.add(h.verdict, h.err); if (note.worth === 2) this.board.add(h.verdict);
      this.on.swing?.(note.lane, true); this.on.judge?.(h.verdict, note, h.err, pts);
    }
    return h;
  }
  summary() {
    const b = this.board, st = timingStats(b.errors), side = (l) => { const a = this.notes.filter((n) => n.lane === l && n.state !== 'skipped' && n.state !== 'pending'); return a.length ? a.filter((n) => n.state !== 'miss').length / a.length : null; };
    const dbl = this.notes.filter((n) => n.extra && n.state !== 'skipped' && n.state !== 'pending');
    return {
      track: this.song.id, title: this.song.title, score: b.score, accuracy: b.accuracy, stars: b.stars, maxCombo: b.maxCombo, counts: { ...b.counts },
      hits: b.total - b.counts.miss, mean: st.mean, sd: st.sd, activeMin: this.active / 60, elapsed: this.elapsed, history: this.history, hrMax: this.heart.max,
      peakPct: Math.max(0, ...this.history.map((h) => h.pct)), avgHr: this.history.reduce((a, h) => a + h.hr, 0) / Math.max(1, this.history.length),
      avgHrv: this.history.reduce((a, h) => a + h.hrv, 0) / Math.max(1, this.history.length),
      zoneShare: this.zoneSec / Math.max(1, this.sec), cooldowns: this.cooldowns, easedBars: this.easedBars, skipped: this.skipped, left: side(0), right: side(2), doubles: dbl.length, doublesHit: dbl.filter((n) => n.state !== 'miss' && this.notes.find((m) => m.pair === n.pair && !m.extra).state !== 'miss').length, oneHand: !!this.o.oneHand,
      auto: this.o.auto, gentle: this.gentle, limit: this.plan.limit, calm: this.o.calm,
    };
  }
}
