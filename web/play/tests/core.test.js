import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../js/core.js';
import { SONGS, TRACKS, buildChart, oneHand } from '../js/songs.js';
import { Session } from '../js/engine.js';

test('judging windows are symmetric and ordered', () => {
  for (const s of [1, -1]) {
    assert.equal(C.judge(55 * s), 'perfect'); assert.equal(C.judge(56 * s), 'great');
    assert.equal(C.judge(100 * s), 'great'); assert.equal(C.judge(101 * s), 'good');
    assert.equal(C.judge(150 * s), 'good'); assert.equal(C.judge(151 * s), null);
  }
  assert.equal(C.judge(70, 1.4), 'perfect');
});
test('findHit picks the closest pending note of the lane', () => {
  const n = (beat, lane, state = 'pending') => ({ beat, lane, state }), t = (b) => b; // 1 beat = 1 s
  const notes = [n(1, 0, 'miss'), n(1.05, 1), n(1.1, 0), n(1.2, 0), n(5, 0)];
  assert.equal(C.findHit(notes, 0, 1.12, t).note, notes[2]);
  assert.equal(C.findHit(notes, 2, 1.12, t), null);
  assert.equal(C.findHit(notes, -1, 1.06, t).note, notes[1]);
  assert.equal(C.findHit(notes, 0, 3, t), null);
});
test('score, combo, accuracy, stars, timing', () => {
  const b = new C.ScoreBoard(); b.add('perfect', 10); b.add('great', -70); assert.equal(b.combo, 2);
  b.add('miss'); assert.equal(b.combo, 0); assert.equal(b.maxCombo, 2);
  assert.ok(Math.abs(b.accuracy - 1.75 / 3) < 1e-9);
  assert.equal(C.starsFor(1), 5); assert.equal(C.starsFor(0), 0);
  const s = C.timingStats([-10, 0, 10]); assert.equal(s.mean, 0); assert.equal(s.sd, 10);
  assert.equal(C.timingStats([]).sd, null); assert.equal(C.median([3, 1, 2, 10]), 2.5);
});
test('tempo map stays continuous through changes, hold and resume', () => {
  const m = new C.TempoMap(1, 0, 120); m.setTempoAt(4, 60);
  assert.equal(m.timeAt(4), 3); assert.equal(m.timeAt(5), 4); assert.equal(m.beatAt(3.5), 4.5); assert.equal(m.beatAt(2), 2);
  m.holdAt(8); assert.equal(m.beatAt(99), 8);
  m.resumeAt(100, 4, 90); assert.equal(m.beatAt(100), 4); assert.ok(Math.abs(m.timeAt(7) - 102) < 1e-9);
});
test('HRmax formula and age validation', () => {
  assert.equal(C.hrMax(20), 194); assert.equal(C.hrMax(null), 187); assert.equal(C.hrMax('abc'), 187); assert.equal(C.hrMax(300), 187);
});
test('adaptation: eases above 76%, pauses above 85%, recovers with hysteresis', () => {
  const a = new C.Adaptive();
  assert.deepEqual(a.onBar(0.70), { tempo: 1, ease: 0, mode: 'steady' });
  assert.equal(a.onBar(0.78).tempo, 0.96); assert.equal(a.mode, 'easing'); assert.equal(a.ease, 1);
  assert.equal(a.onBar(0.82).ease, 2);
  const held = a.tempo; a.onBar(0.75); assert.equal(a.tempo, held);
  for (let i = 0; i < 20; i++) a.onBar(0.8); assert.equal(a.tempo, 0.8);
  a.onBar(0.7); assert.equal(a.tempo, 0.82); assert.equal(a.mode, 'recovering');
  assert.equal(a.onBar(0.86).mode, 'cooldown'); assert.equal(a.onBar(0.5).mode, 'cooldown');
  assert.equal(a.canResume(0.69, 3), false); assert.equal(a.canResume(0.72, 30), false); assert.equal(a.canResume(0.69, 9), true);
});
test('safety plan: medicine without a limit means gentle fixed tempo', () => {
  for (const meds of ['yes', 'unsure', '']) for (const limit of [null, '', 'abc', 20, 300]) assert.equal(C.safetyPlan({ meds, limit }).mode, 'gentle', meds + limit);
  assert.deepEqual(C.safetyPlan({ meds: 'no' }), { mode: 'adaptive', ref: 187, limit: null });
});
test('safety plan: a limit is the upper bound and never raises the age-based ceiling', () => {
  for (const meds of ['yes', 'no', 'unsure', '']) { const p = C.safetyPlan({ meds, limit: '120', age: 40 }); assert.equal(p.mode, 'adaptive'); assert.ok(Math.abs(p.ref * C.ZONE.pause - 120) < 1e-9); assert.ok(p.ref * C.ZONE.high < 120); }
  assert.equal(C.safetyPlan({ meds: 'yes', limit: 200, age: 70 }).ref, C.hrMax(70));
});
test('app handoff: values are validated and never switch adaptive tempo on alone', () => {
  const plan = (h, health = {}) => { const l = C.readHandoff(h); return C.safetyPlan({ meds: l.meds, limit: l.limit, fixed: l.fixed || (l.badLimit && !health.limit), ...health }); };
  assert.equal(plan('#tempo=fixed').mode, 'gentle'); assert.equal(plan('#tempo=fixed', { meds: 'no' }).mode, 'gentle');
  const a = plan('#tempo=adaptive&hrlimit=120'); assert.equal(a.mode, 'adaptive'); assert.equal(a.limit, 120); assert.ok(Math.abs(a.ref * C.ZONE.pause - 120) < 1e-9);
  const f = plan('#tempo=fixed&hrlimit=120'); assert.equal(f.mode, 'gentle'); assert.equal(f.limit, 120);
  assert.equal(C.readHandoff('#tempo=adaptive').meds, ''); assert.equal(plan('#tempo=adaptive').mode, 'gentle'); assert.equal(plan('#tempo=adaptive&med=no').mode, 'adaptive'); assert.equal(plan('#tempo=adaptive&med=yes').mode, 'gentle');
  for (const v of ['', 'abc', '20', '69', '201', '999', '-120', '1e2', '12.5', '0x78', ' 120', '120&hrlimit=180']) { const l = C.readHandoff('#tempo=adaptive&hrlimit=' + v); assert.equal(l.limit, null, v); assert.ok(l.badLimit, v); assert.equal(plan('#tempo=adaptive&hrlimit=' + v, { meds: 'no' }).mode, 'gentle', v); }
  for (const h of ['', '#', undefined, '#tempo=fast', '#x=1']) { const l = C.readHandoff(h); assert.equal(l.fixed || l.adaptive || l.badLimit, false); assert.equal(plan(h).mode, 'gentle'); }
});
test('fixed tempo with a limit: same tempo throughout, pauses at the limit', () => {
  const { sum, s } = run('calm', { effort: 'max', opts: { auto: false, meds: 'no', fixed: true, limit: 120 }, each: play });
  assert.ok(sum.gentle); assert.equal(sum.cooldowns, 1); assert.equal(s.map.last.bpm, 90 * C.GENTLE_TEMPO);
});
test('gentle mode: tempo never changes, still pauses and resumes', () => {
  const a = new C.Adaptive({ gentle: true });
  for (const p of [0.5, 0.7, 0.78, 0.84, 0.6]) assert.deepEqual(a.onBar(p), { tempo: C.GENTLE_TEMPO, ease: 1, mode: 'gentle' });
  assert.equal(a.onBar(0.9).mode, 'cooldown'); a.resume(); assert.equal(a.tempo, C.GENTLE_TEMPO);
});
test('zones', () => assert.deepEqual([0.5, 0.64, 0.76, 0.8, 0.9].map(C.zoneOf), ['below', 'in', 'in', 'above', 'pause']));
test('swing detector: direction, refractory, gravity fallback', () => {
  const d = new C.SwingDetector();
  assert.equal(d.sample({ x: 1, y: 0, z: 0 }, null, 0), null);
  assert.equal(d.sample({ x: -18, y: 2, z: 0 }, null, 0.1).lane, 0);
  assert.equal(d.sample({ x: 18, y: 2, z: 0 }, null, 0.15), null);
  d.sample({ x: 0, y: 0, z: 0 }, null, 0.4); assert.equal(d.sample({ x: 0, y: 16, z: 3 }, null, 0.5).lane, 1);
  const g = new C.SwingDetector(); for (let i = 0; i < 30; i++) assert.equal(g.sample(null, { x: 0, y: 9.8, z: 0 }, i / 60), null);
  assert.equal(g.sample(null, { x: 20, y: 9.8, z: 0 }, 1).lane, 2);
});
/** same as run(), but the notes are hit by the test because autoplay always uses the example person */
const play = (s) => { for (const n of s.notes) { if (n.state === 'pending') { if (s.phase === 'play' && s.t >= s.map.timeAt(n.beat)) s.swing(n.lane); else break; } } };
test('charts: deterministic, 60-90 s, playable spacing, all lanes used', () => {
  for (const id of TRACKS) {
    const s = SONGS[id], a = buildChart(s), b = buildChart(s); assert.deepEqual(a, b);
    assert.ok(s.seconds >= 60 && s.seconds <= 90, id + s.seconds);
    for (let i = 1; i < a.length; i++) { if (a[i].extra) { assert.equal(a[i].beat, a[i - 1].beat); continue; } assert.ok(a[i].beat - a[i - 1].beat >= 0.5); if (a[i].beat - a[i - 1].beat < 1) assert.notEqual(a[i].lane, a[i - 1].lane); }
    const per = [0, 1, 2, 3].map((l) => a.filter((n) => n.lane === l).length); assert.ok(Math.min(...per) > a.length * 0.12, id + per);
    console.log(id, s.seconds.toFixed(1) + 's', a.length + ' notes', per.join('/'));
  }
  assert.equal(SONGS.tutorial.seconds, 30);
});
/** virtual clock session */
function run(id, { effort, opts = {}, each } = {}) {
  const clock = { t: 0, silent: true, pausedT: null, now() { return this.t; }, toCtx: (t) => t }; let sum = null; const modes = [];
  const s = new Session({ song: SONGS[id], clock, synth: null, opts: { auto: true, ...opts }, on: { end: (x) => (sum = x), mode: (m) => modes.push(m), cooldown: (c) => modes.push(c ? 'COOL' : 'GO') } });
  if (effort) s.heart.effort = effort;
  let last = -9; while (!sum && clock.t < 260) { clock.t += 1 / 60; each?.(s, clock); s.update(); assert.ok(s.phase !== 'play' || s.beat >= -4.7); last = s.beat; }
  return { sum, modes, s, t: clock.t };
}
test('autoplay finishes every track with 5 stars and stays in or below the zone', () => {
  for (const id of [...TRACKS, 'tutorial']) {
    const { sum, t } = run(id); assert.ok(sum, id); assert.equal(sum.counts.miss, 0); assert.equal(sum.stars, 5); assert.equal(sum.cooldowns, 0);
    console.log(id, 'time', t.toFixed(0), 'peak', (sum.peakPct * 100).toFixed(0) + '%', 'zone', sum.zoneShare.toFixed(2), 'sd', sum.sd.toFixed(0), 'eased', sum.easedBars);
  }
});
test('demo effort High eases tempo; Max triggers cool-down and then resumes to the end', () => {
  for (const id of TRACKS) {
    const h = run(id, { effort: 'high' }); assert.ok(h.modes.includes('easing'), id); assert.equal(h.sum.cooldowns, 0, id); assert.ok(h.sum.skipped > 0);
    const m = run(id, { effort: 'max' }); assert.equal(m.modes.filter((x) => x === 'COOL').length, 1, id); assert.ok(m.modes.includes('GO')); assert.ok(m.sum); assert.equal(m.sum.counts.miss, 0, id);
    console.log(id, 'high peak', h.sum.peakPct.toFixed(2), 'max total', m.t.toFixed(0) + 's', m.modes.join('>'));
  }
});
test('sessions with medicine: gentle tempo stays fixed even at high effort', () => {
  for (const id of TRACKS) for (const meds of ['yes', 'unsure']) {
    const { sum, s } = run(id, { effort: 'high', opts: { auto: false, meds }, each: play });
    assert.ok(sum.gentle); assert.equal(s.map.segs.length, 1); assert.equal(s.map.last.bpm, SONGS[id].bpm * C.GENTLE_TEMPO); assert.equal(sum.easedBars, 0); assert.equal(sum.counts.miss, 0);
  }
});
test('sessions with a clinician limit: adapts below it, pauses at it, finishes', () => {
  for (const limit of [70, 80, 100, 120, 150]) {
    const a = run('groove', { opts: { auto: false, meds: 'yes', limit }, each: play }); assert.ok(a.sum && !a.sum.gentle); assert.ok(Math.max(...a.sum.history.map((h) => h.hr)) <= limit, 'limit ' + limit);
    const m = run('groove', { effort: 'max', opts: { auto: false, meds: 'yes', limit }, each: play }); assert.ok(m.sum, 'finishes ' + limit); assert.equal(m.sum.cooldowns, 1);
    const over = m.sum.history.filter((h) => h.hr > limit); assert.ok(over.length <= 3 && over.every((h) => h.hr < limit * 1.05), `${limit}: ${over.length} s over`); // reacts at the next bar line
  }
});
test('no input: all notes missed, no crash, kind feedback', () => {
  const { sum } = run('calm', { opts: { auto: false } }); assert.equal(sum.hits, 0); assert.equal(sum.stars, 0); assert.equal(sum.sd, null);
  assert.match(C.feedback(sum).join(' '), /Calm mode/);
});
test('double notes: left + right, one beat of room, only in the livelier charts', () => {
  assert.equal(buildChart(SONGS.calm).filter((n) => n.extra).length, 0);
  for (const id of ['groove', 'bright', 'tutorial']) {
    const a = buildChart(SONGS[id]), x = a.filter((n) => n.extra); assert.ok(x.length >= 2, id); console.log(id, x.length, 'doubles');
    for (const e of x) { const i = a.indexOf(e), m = a[i - 1]; assert.equal(m.pair, e.pair); assert.deepEqual([m.lane, e.lane].sort(), [0, 2]); assert.ok(m.beat - (a[i - 2]?.beat ?? -9) >= 1); assert.ok((a[i + 1]?.beat ?? 99e9) - e.beat >= 1); }
  }
});
/** drive one double by hand; order = lanes with offsets in ms */
function dbl(order, opts = {}) {
  const got = []; let at = null;
  const r = run('bright', { opts: { auto: false, meds: 'no', ...opts }, each: (s, c) => { at ??= s.notes.find((n) => n.pair != null || n.worth === 2).beat; const t0 = s.map.timeAt(at); for (const o of order) if (!o.done && s.t >= t0 + o.ms / 1000) { o.done = true; got.push(s.swing(o.lane, { at: t0 + o.ms / 1000, both: o.both })); if (c.t > 0 && !s.shot) s.shot = 1; s.snap = { ...s.board.counts, score: s.board.score, combo: s.board.combo }; } } });
  return { got, r, at, pair: r.s.notes.filter((n) => n.beat === at).map((n) => n.state) };
}
test('simultaneous notes are judged one by one, in either order', () => {
  assert.deepEqual(dbl([{ lane: 0, ms: 0 }, { lane: 2, ms: 0 }]).pair, ['perfect', 'perfect']);
  assert.deepEqual(dbl([{ lane: 2, ms: -20 }, { lane: 0, ms: 80 }]).pair.sort(), ['great', 'perfect']);
  assert.deepEqual(dbl([{ lane: 0, ms: 5 }]).pair.sort(), ['miss', 'perfect']); // the other hand did not move
  assert.deepEqual(dbl([{ lane: 0, ms: 0 }, { lane: 0, ms: 30 }]).pair.sort(), ['miss', 'perfect']); // same hand twice does not count for both
  assert.deepEqual(dbl([{ lane: 1, ms: 0 }]).pair, ['miss', 'miss']);
  assert.deepEqual(dbl([{ lane: 2, ms: 10, both: true }]).pair, ['perfect', 'perfect']); // one phone moves both sticks
});
test('one hand: no doubles, same maximum score, count and accuracy', () => {
  for (const id of [...TRACKS, 'tutorial']) for (const calm of [false, true]) {
    const best = (one) => { const { s, sum } = run(id, { opts: { oneHand: one, calm, auto: false, meds: 'no' }, each: (s) => { s.heart.effort = 'rest'; for (const n of s.notes) { if (n.state !== 'pending') continue; if (s.t < s.map.timeAt(n.beat)) break; s.swing(n.lane, { at: s.map.timeAt(n.beat) }); } } }); return { s, sum }; };
    const two = best(false), one = best(true); assert.ok(one.s.notes.every((n) => !n.extra && n.pair == null));
    assert.equal(one.sum.score, two.sum.score, id); assert.deepEqual(one.sum.counts, two.sum.counts); assert.equal(one.sum.accuracy, 1); assert.equal(one.sum.maxCombo, two.sum.maxCombo);
  }
  assert.equal(run('bright', { opts: { oneHand: true, auto: false, meds: 'no' } }).sum.counts.miss, run('bright', { opts: { auto: false, meds: 'no' } }).sum.counts.miss);
});
test('two controllers are independent; a sideways swing belongs to its own hand', () => {
  const out = [], h = new C.HandInput((s) => out.push(s)), o = { x: 0, y: 0, z: 0 };
  for (const k of ['left', 'right']) h.sample(k, o, null, 0);
  h.sample('left', { x: -18, y: 0, z: 0 }, null, 0.1); h.sample('right', { x: 18, y: 0, z: 0 }, null, 0.1);
  assert.deepEqual(out.map((s) => [s.hand, s.lane, s.both]), [['left', 0, false], ['right', 2, false]]);
  h.sample('left', o, null, 0.5); h.sample('left', { x: 18, y: 0, z: 0 }, null, 0.6); assert.equal(out.at(-1).lane, 0);
  h.sample('both', o, null, 0.5); h.sample('both', { x: 18, y: 0, z: 0 }, null, 0.6); assert.equal(out.at(-1).lane, 2); assert.equal(out.at(-1).both, true);
});
test('calm mode has fewer notes', () => { assert.ok(run('bright', { opts: { calm: true } }).sum.hits < run('bright').sum.hits * 0.8); });
test('feedback never uses diagnostic language', () => {
  for (const acc of [0.3, 0.7, 0.95]) for (const sd of [20, 50, 90]) assert.doesNotMatch(C.feedback({ hits: 9, accuracy: acc, sd, mean: 50, cooldowns: 1, limit: 120, zoneShare: 0.5 }).join(' '), /diagnos|relapse|symptom|risk|predict/i);
});
