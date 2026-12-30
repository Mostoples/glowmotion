// Course generator: deterministic, beat-based, no DOM. Rows of obstacles sit CROSS beats after the beat of the action,
// so moving exactly on the beat clears them. Verified by tests/run.test.js over many seeds.
import { sectionAt, FORMS, totalBars } from './music.js';
export const FREE = 0, HURDLE = 1, BEAM = 2, BLOCK = 3; // jump over, slide under, go around
export const LANE_W = 2.4, CROSS = 0.62;
export const rng = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export const TUTORIAL = [
  { beat: 8, act: 'left', say: 'Swing left to change lane', keys: 'left' }, { beat: 14, act: 'right', say: 'Swing right', keys: 'right' },
  { beat: 20, act: 'up', say: 'Both sticks up: jump over amber', keys: 'up' }, { beat: 26, act: 'down', say: 'Both sticks down: slide under cyan', keys: 'down' },
  { beat: 31, pair: true, say: 'Strike both sides for paired lights', keys: 'both' }, { beat: 36, act: 'left', say: 'Now on your own', keys: '' }, { beat: 40, act: 'up', say: 'Now on your own', keys: '' },
];

export class Course {
  constructor({ seed = 1, kind = 'full', endless = false, gentle = false } = {}) {
    Object.assign(this, { seed, kind, endless, gentle }); this.r = rng(seed * 7919 + 17); this.rows = []; this.orbs = []; this.nextBar = 0; this.lane = 1; this.lastRow = -99; this.lastActs = ['', '']; this.id = 0; this.oid = 0; this.bars = totalBars(kind); this.pend = null;
    if (kind === 'tutorial') this.tutorial();
  }
  tutorial() { for (const t of TUTORIAL) { if (t.act) this.row(t.beat, t.act, 0, 0.3); else this.side(t.beat, 2); } this.fillOrbs(43); this.nextBar = 99; }
  /** Generate every bar that starts before `beat`. */
  ensure(beat) { while (this.nextBar * 4 < beat && (this.endless || this.nextBar < this.bars)) this.bar(this.nextBar++); }
  bar(n) {
    const s = sectionAt(this.kind, n, this.endless), r = this.r, calm = this.kind === 'calm'; let d = s.diff * (this.gentle ? 0.6 : 1); const last = s.bar === s.bars - 1, drop = s.name.startsWith('drop'), b0 = n * 4;
    if (n < 1) return;
    const list = [];
    if (this.pendDrop === n) { list.push([0, 0, 'up']); if (d > 0.5) list.push([2, 1]); } // jump into the drop
    else if (s.name.startsWith('build') && last) { this.pendDrop = n + 1; } // clear road through the dead air
    else if (calm) { if (d < 0.1 ? n % 2 === 1 : n % 4 !== 3) list.push([2, 0]); if (d > 0.22 && n % 4 === 2) list.push([0, 2]); }
    else if (d < 0.2) { if (n % 2 === 1) list.push([2, 0]); }
    else { list.push([2, 0]); const p = (d - 0.25) * 1.25; if (r() < p && n % 4 !== 3) list.unshift([0, r() < 0.5 ? 1 : 2]); }
    if (last && n === this.bars - 1 && !this.endless) return;
    for (const [b, tier, act] of list) if (b0 + b - this.lastRow >= 2) this.row(b0 + b, act, tier, d);
    // side lights between rows: one hand, or both hands together
    if (n > 1 && !(s.name.startsWith('build') && last)) { const free = [1, 3].filter((b) => !list.some((x) => x[0] === b)); const p = calm ? 0.3 : 0.25 + d * 0.5; if (r() < p) this.side(b0 + free[r() * free.length | 0], r() < 0.3 ? 2 : r() < 0.5 ? 0 : 1); }
  }
  row(beat, act, tier, d) {
    const r = this.r, from = this.lane; let opts = ['left', 'right', 'up', 'down'].filter((a) => !(a === 'left' && from === 0) && !(a === 'right' && from === 2));
    if (!act) { const w = opts.map((a) => (a === this.lastActs[0] ? 0.35 : 1) * (a === this.lastActs[0] && a === this.lastActs[1] ? 0 : 1) * (a === 'left' || a === 'right' ? 1.15 : 1)); let x = r() * w.reduce((p, q) => p + q, 0); act = opts[0]; for (let i = 0; i < opts.length; i++) { if ((x -= w[i]) <= 0) { act = opts[i]; break; } } }
    const c = [0, 0, 0];
    if (act === 'up' || act === 'down') { const m = act === 'up' ? HURDLE : BEAM, alt = act === 'up' ? BEAM : HURDLE; c.fill(m); for (let i = 0; i < 3; i++) if (i !== from && r() < (d > 0.45 ? 0.38 : 0)) c[i] = alt; } // no solid blocks here: one row never needs two different moves }
    else { const to = from + (act === 'left' ? -1 : 1), third = 3 - from - to; c[from] = BLOCK; c[to] = FREE; c[third] = d < 0.35 ? FREE : r() < 0.7 ? BLOCK : r() < 0.5 ? HURDLE : BEAM; this.lane = to; }
    this.lastActs = [act, this.lastActs[0]]; const row = { id: this.id++, beat, act, from, lane: this.lane, cells: c, tier, state: 'pending', verdict: null, err: null };
    this.rows.push(row); this.fillOrbs(beat, from, act); this.lastRow = beat;
  }
  /** Path lights from the previous row to this one, plus an arc over a jump. */
  fillOrbs(to, lane = this.lane, act = '') {
    const a = Math.max(5, this.lastRow + 1.5); for (let b = Math.ceil(a * 2) / 2; b <= to - 0.5; b += 0.5) this.add({ id: this.oid++, beat: b, lane, h: 0, kind: 'path', state: 'pending' });
    if (act === 'up') for (const [k, h] of [[0.34, 1], [0.7, 1.35], [1.06, 1]]) this.add({ id: this.oid++, beat: to + k, lane, h, kind: 'arc', state: 'pending' });
  }
  add(o) { let i = this.orbs.length; while (i > 0 && this.orbs[i - 1].beat > o.beat) i--; this.orbs.splice(i, 0, o); }
  /** hand 0 = left stick, 1 = right stick, 2 = both together. Lane is fixed later (path lane at that beat). */
  side(beat, hand) { this.add({ id: this.oid++, beat, lane: this.lane, h: 0.9, kind: 'side', hand, state: 'pending' }); }
  /** Remove rows of tier above `keep` between two beats (adaptive easing). */
  thin(from, to, keep) { let n = 0; for (const w of this.rows) if (w.state === 'pending' && w.beat >= from && w.beat < to && w.tier > keep) { w.state = 'skipped'; n++; this.drop(w); } return n; }
  drop(w) { for (const o of this.orbs) if (o.kind === 'arc' && o.beat > w.beat && o.beat < w.beat + 1.2) o.h = 0; }
  clear(from, to) { for (const w of this.rows) if (w.state === 'pending' && w.beat + CROSS >= from && w.beat < to) { w.state = 'skipped'; this.drop(w); } }
  prune(beat) { if (this.rows.length > 64 && this.rows[24].beat < beat - 8) this.rows.splice(0, 24); if (this.orbs.length > 260 && this.orbs[120].beat < beat - 8) this.orbs.splice(0, 120); }
}
export { FORMS, sectionAt, totalBars };
