// GlowMotion Play - pure game logic (no DOM, no audio). Unit-tested in tests/core.test.js.

export const LANES = ['left', 'up', 'right', 'down'];
export const LANE_NAMES = ['Left', 'Up', 'Right', 'Down'];

/* ---------- judging ---------- */
export const WINDOWS = { perfect: 55, great: 100, good: 150 }; // ms either side of the beat
const WEIGHT = { perfect: 1, great: 0.75, good: 0.45, miss: 0 };
const POINTS = { perfect: 300, great: 200, good: 100, miss: 0 };

export function judge(errMs, scale = 1) {
  const e = Math.abs(errMs);
  if (e <= WINDOWS.perfect * scale) return 'perfect';
  if (e <= WINDOWS.great * scale) return 'great';
  if (e <= WINDOWS.good * scale) return 'good';
  return null;
}

/** Pick the note a swing should hit. lane = 0..3, or -1 for "any direction". Notes need {lane, beat, state}. */
export function findHit(notes, lane, t, timeAt, scale = 1) {
  let best = null, bestErr = Infinity;
  for (const n of notes) {
    if (n.state !== 'pending') continue;
    const err = (t - timeAt(n.beat)) * 1000;
    if (err < -WINDOWS.good * scale) break; // notes are sorted by beat
    if (lane >= 0 && n.lane !== lane) continue;
    if (judge(err, scale) && Math.abs(err) < Math.abs(bestErr)) { best = n; bestErr = err; }
  }
  return best ? { note: best, err: bestErr, verdict: judge(bestErr, scale) } : null;
}

export class ScoreBoard {
  constructor() {
    this.score = 0; this.combo = 0; this.maxCombo = 0;
    this.counts = { perfect: 0, great: 0, good: 0, miss: 0 };
    this.errors = [];
  }
  add(verdict, err) {
    this.counts[verdict]++;
    if (verdict === 'miss') { this.combo = 0; return 0; }
    this.combo++;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    if (err != null) this.errors.push(err);
    const pts = Math.round(POINTS[verdict] * (1 + Math.min(this.combo, 50) / 50));
    this.score += pts;
    return pts;
  }
  get total() { const c = this.counts; return c.perfect + c.great + c.good + c.miss; }
  get accuracy() {
    if (!this.total) return 0;
    let s = 0; for (const k in WEIGHT) s += WEIGHT[k] * this.counts[k];
    return s / this.total;
  }
  get stars() { return starsFor(this.accuracy); }
}
export function starsFor(acc) {
  return acc >= 0.92 ? 5 : acc >= 0.8 ? 4 : acc >= 0.65 ? 3 : acc >= 0.45 ? 2 : acc > 0 ? 1 : 0;
}

/** mean = tendency (early < 0 < late); sd = consistency. */
export function timingStats(errors) {
  const n = errors.length;
  if (!n) return { n: 0, mean: null, sd: null };
  const mean = errors.reduce((a, b) => a + b, 0) / n;
  const sd = n > 1 ? Math.sqrt(errors.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1)) : null;
  return { n, mean, sd };
}
export function median(a) {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/* ---------- tempo map: beat <-> audio time, tempo may change at bar lines ---------- */
export class TempoMap {
  constructor(t0, beat0, bpm) { this.segs = [{ t: t0, beat: beat0, bpm }]; this.hold = null; }
  get last() { return this.segs[this.segs.length - 1]; }
  beatAt(t) {
    let s = this.segs[0];
    for (const x of this.segs) if (x.t <= t) s = x;
    const b = s.beat + (t - s.t) * s.bpm / 60;
    return this.hold != null ? Math.min(b, this.hold) : b;
  }
  timeAt(beat) {
    for (let i = this.segs.length - 1; i >= 0; i--) {
      const s = this.segs[i];
      if (s.beat <= beat || i === 0) return s.t + (beat - s.beat) * 60 / s.bpm;
    }
  }
  setTempoAt(beat, bpm) {
    if (Math.abs(this.last.bpm - bpm) < 0.01) return;
    this.segs.push({ t: this.timeAt(beat), beat, bpm });
  }
  holdAt(beat) { this.hold = beat; }
  /** Restart the music so that `beat` falls at time t. */
  resumeAt(t, beat, bpm) { this.hold = null; this.segs = [{ t, beat, bpm }]; }
}

/* ---------- simulated heart rate ---------- */
export const DEFAULT_AGE = 30;
export const ZONE = { low: 0.64, high: 0.76, pause: 0.85, resume: 0.70 };
export function hrMax(age) {
  const a = Number(age);
  return 208 - 0.7 * (Number.isFinite(a) && a >= 10 && a <= 100 ? a : DEFAULT_AGE);
}
/** Safety setup. Heart-rate-lowering medicine makes the age formula unreliable, so without a clinician's limit
    the tempo is gentle and fixed. A limit is the heart rate to stay below: the game pauses there, and the
    zone scales down with it. A limit can lower the age-based ceiling but never raise it.
    meds: 'yes' | 'no' | 'unsure' | '' (not answered counts as not sure). Returns {mode, ref, limit}; ref = value the percentages refer to. */
export const LIMIT_RANGE = [70, 200], GENTLE_TEMPO = 0.85;
export function safetyPlan({ age = null, meds = '', limit = null, fixed = false } = {}) {
  const l = limit === '' || limit == null ? NaN : Number(limit), ok = l >= LIMIT_RANGE[0] && l <= LIMIT_RANGE[1], max = hrMax(age);
  if (ok) return { mode: fixed ? 'gentle' : 'adaptive', ref: Math.min(max, l / ZONE.pause), limit: l };
  return { mode: meds === 'no' && !fixed ? 'adaptive' : 'gentle', ref: max, limit: null };
}

/** Settings handed over by the companion app: #tempo=fixed|adaptive&hrlimit=120, optional &med=yes|no|unsure.
    Nothing here can switch adaptive tempo on by itself: tempo=adaptive alone still leaves the question open.
    An unreadable limit means gentle tempo, because the app did want one. */
export function readHandoff(hash = '') {
  const q = new URLSearchParams(String(hash).replace(/^#/, '')), one = (k) => { const v = [...new Set(q.getAll(k))]; return v.length === 1 ? v[0] : v.length ? '?' : null; };
  const tempo = one('tempo'), raw = one('hrlimit'), med = one('med');
  const n = /^\d{2,3}$/.test(raw ?? '') ? Number(raw) : NaN, ok = n >= LIMIT_RANGE[0] && n <= LIMIT_RANGE[1];
  return { present: tempo != null || raw != null, fixed: tempo === 'fixed', adaptive: tempo === 'adaptive', limit: ok ? n : null, badLimit: raw != null && !ok, meds: ['yes', 'no', 'unsure'].includes(med) ? med : '' };
}

/** Demo control: sets the target intensity directly (share of HRmax, and how much slower music lowers it),
    so the adaptation is visible even if nobody is swinging. auto = driven by the player's movement. */
export const EFFORT = { rest: [0.5, 0], auto: null, high: [0.83, 0.35], max: [0.95, 0.15] };

/** First-order response to swing rate. Time constants are shortened so a 75 s track shows the whole loop. */
export class HeartSim {
  constructor({ max = hrMax(), rest = 72 } = {}) {
    this.max = max; rest = this.rest = Math.min(rest, max * 0.5); this.hr = rest + 12; this.load = 0; this.effort = 'auto';
    this.tauUp = 11; this.tauDown = 16; this.tauLoad = 6;
  }
  /** strength 0.4..1.6: keyboard = 1, phone swings scale with acceleration */
  swing(strength = 1) { this.load += strength / this.tauLoad; } // load -> swings per second
  target(ease = 1, resting = false) {
    const restPct = this.rest / this.max;
    if (resting) return restPct + 0.04;
    const perMin = this.load * 60;
    const move = 0.36 * (1 - Math.exp(-perMin / 52));
    const demo = EFFORT[this.effort];
    return demo ? demo[0] - (1 - ease) * demo[1] : restPct + 0.03 + move;
  }
  update(dt, { ease = 1, resting = false } = {}) {
    this.load *= Math.exp(-dt / this.tauLoad);
    const tgt = this.target(ease, resting) * this.max;
    const tau = tgt > this.hr ? this.tauUp : this.tauDown;
    this.hr += (tgt - this.hr) * (1 - Math.exp(-dt / tau));
    return this.hr;
  }
  get pct() { return this.hr / this.max; }
  /** simulated HRV (RMSSD, ms): falls as effort rises, with a slow breathing-like wobble */
  hrv(t = 0) { return Math.max(4, 52 * Math.exp(-4.6 * (this.pct - this.rest / this.max)) * (1 + 0.07 * Math.sin(t * 0.7))); }
}
export function zoneOf(pct) {
  return pct > ZONE.pause ? 'pause' : pct > ZONE.high ? 'above' : pct >= ZONE.low ? 'in' : 'below';
}

/** Rule-based adaptation, evaluated once per bar. */
export class Adaptive {
  constructor({ minTempo = 0.8, gentle = false } = {}) {
    this.gentle = gentle; this.minTempo = minTempo; this.base = gentle ? 'gentle' : 'steady'; this.mode = this.base;
    this.tempo = gentle ? GENTLE_TEMPO : 1; this.ease = gentle ? 1 : 0;
  }
  /** returns {tempo 0.8..1, ease 0..2 (note tiers removed), mode} */
  onBar(pct) {
    if (this.mode === 'cooldown') return this.state;
    if (pct > ZONE.pause) this.mode = 'cooldown'; // stopping is always allowed, also in gentle mode
    else if (this.gentle) this.mode = 'gentle';
    else if (pct > ZONE.high) {
      this.mode = 'easing';
      this.tempo = Math.max(this.minTempo, +(this.tempo - 0.04).toFixed(3));
      this.ease = pct > (ZONE.high + ZONE.pause) / 2 ? 2 : 1;
    } else if (pct < ZONE.high - 0.02) {
      this.tempo = Math.min(1, +(this.tempo + 0.02).toFixed(3));
      this.ease = this.tempo < 0.9 ? 1 : 0;
      this.mode = this.tempo < 1 ? 'recovering' : 'steady';
    } // between 74% and 76%: hold (hysteresis)
    return this.state;
  }
  canResume(pct, restedSec) { return pct < ZONE.resume && restedSec >= 8; }
  resume() { if (this.gentle) { this.mode = 'gentle'; return; } this.mode = 'recovering'; this.tempo = 0.88; this.ease = 1; }
  get state() { return { tempo: this.tempo, ease: this.ease, mode: this.mode }; }
}

/* ---------- phone swing detection ---------- */
export class SwingDetector {
  constructor({ threshold = 10, release = 5, refractory = 0.24 } = {}) {
    Object.assign(this, { threshold, release, refractory });
    this.g = null; this.armed = true; this.lastT = -9; this.level = 0;
  }
  /** a = acceleration without gravity {x,y,z} or null; ag = including gravity. t in seconds. Returns {lane,strength}|null */
  sample(a, ag, t) {
    if (!a || a.x == null) {
      if (!ag || ag.x == null) return null;
      if (!this.g) this.g = { x: ag.x, y: ag.y, z: ag.z };
      const k = 0.08; for (const c of ['x', 'y', 'z']) this.g[c] += (ag[c] - this.g[c]) * k;
      a = { x: ag.x - this.g.x, y: ag.y - this.g.y, z: ag.z - this.g.z };
    }
    const m = Math.hypot(a.x, a.y, a.z || 0);
    this.level += (m - this.level) * 0.3;
    if (m < this.release) this.armed = true;
    if (!this.armed || m < this.threshold || t - this.lastT < this.refractory) return null;
    this.armed = false; this.lastT = t;
    const vert = Math.abs(a.y) >= Math.abs(a.z || 0) ? a.y : a.z;
    const lane = Math.abs(a.x) > Math.abs(vert) ? (a.x > 0 ? 2 : 0) : (vert > 0 ? 1 : 3);
    return { lane, strength: Math.min(1.6, Math.max(0.6, m / 16)) };
  }
}

/** Example daily biomarkers shown in the summary. Fixed demo values, always labelled as simulated. */
export const WATCH_DAY = { sleepH: 7, sleepM: 10, steps: 5240 };

/** Two-handed input. One swing detector per controller: 'left', 'right', or 'both' when a single device (a phone) moves both sticks.
    A sideways swing always counts for the lane of its own hand; up and down follow the direction. Ready for two real controllers. */
export class HandInput {
  constructor(onSwing) { this.onSwing = onSwing; this.det = {}; }
  sample(hand, a, ag, t) {
    const d = (this.det[hand] ||= new SwingDetector()), r = d.sample(a, ag, t); if (!r) return null;
    const side = r.lane === 0 || r.lane === 2, lane = side && hand !== 'both' ? (hand === 'left' ? 0 : 2) : r.lane;
    const s = { hand, lane, strength: r.strength, both: hand === 'both' }; this.onSwing(s); return s;
  }
  level(hand) { return this.det[hand]?.level || 0; }
}

/* ---------- Glimo's rule-based feedback ---------- */
export function feedback(s) {
  const out = [];
  if (!s.hits) {
    out.push('Thanks for keeping me company. When you are ready, start with Calm mode and just follow one lane.');
  } else {
    if (s.accuracy >= 0.9) out.push('Lovely session. You stayed with the light almost all the way.');
    else if (s.accuracy >= 0.65) out.push('Nice work. You found the beat and kept coming back to it.');
    else out.push('Good that you moved today. Every swing counts, and Calm mode has fewer notes if you want more room.');
    if (s.sd != null) {
      if (s.sd <= 35) out.push(`Your timing was very steady (\u00b1${Math.round(s.sd)} ms).`);
      else if (s.sd <= 65) out.push(`Your timing was steady (\u00b1${Math.round(s.sd)} ms).`);
      else out.push(`Your timing varied a little (\u00b1${Math.round(s.sd)} ms). A slower track can help.`);
      if (Math.abs(s.mean) > 35) out.push(`You tend to swing ${s.mean < 0 ? 'early' : 'late'}. Try the timing check in Settings.`);
    }
  }
  if (s.cooldowns) out.push(`We paused to cool down when the simulated heart rate went above ${s.limit ? `your limit of ${s.limit} BPM` : '85%'}. Resting is part of the session.`);
  else if (s.gentle) out.push('I kept the tempo gentle and steady today.');
  else if (s.easedBars) out.push('I slowed the music when the simulated heart rate went above the zone.');
  else if (s.zoneShare >= 0.4) out.push(`${Math.round(s.zoneShare * 100)}% of the time was in the moderate zone.`);
  return out;
}
