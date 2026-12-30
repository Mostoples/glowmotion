// Simulated data only. Seeded, so every visit and every recording shows the same person.
import { S, Q } from './store.js';
const rng = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const HQ = Q.has('hour') ? +Q.get('hour') : NaN;
export const hour = () => (HQ >= 0 && HQ < 24 ? HQ : new Date().getHours());
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export const METRICS = {
  heart: { name: 'Resting heart rate', dayName: 'Heart rate', unit: 'bpm', icon: 'heart', dp: 0, band: [66, 76], sd: 2.1, today: 71, type: 'line',
    what: 'How many times your heart beats in a minute while you rest. Poor sleep, stress, illness, caffeine and some medicines can all move it.',
    score: 'Heart rate and HRV together make up one of the five signals in your score.' },
  hrv: { name: 'Heart rate variability', dayName: 'Heart rate variability', unit: 'ms', icon: 'wave', dp: 0, band: [27, 42], sd: 3.4, today: 33, type: 'line',
    what: 'Tiny changes in the time between heartbeats. It often dips when the body is tired or under strain. Everyone has a different normal, so only your own trend matters.',
    score: 'Heart rate and HRV together make up one of the five signals in your score.' },
  sleep: { name: 'Sleep', dayName: 'Sleep', unit: 'h', icon: 'moon', dp: 1, band: [6.4, 7.8], sd: .42, today: 6.0, type: 'bar',
    what: 'How long you slept, estimated by the watch from movement and pulse. One short night is common. A run of nights unlike your usual ones is more useful to notice.',
    score: 'Sleep is one of the five signals in your score.' },
  activity: { name: 'Activity', dayName: 'Activity', unit: 'steps', icon: 'step', dp: 0, band: [4100, 6900], sd: 850, today: 4520, type: 'bar',
    what: 'Steps counted by the watch. GlowMotion sessions count too. Quiet days are part of a normal week.',
    score: 'Activity is one of the five signals in your score.' },
  spo2: { name: 'Blood oxygen', dayName: 'Blood oxygen', unit: '%', icon: 'drop', dp: 0, band: [95, 99], sd: .7, today: 97, type: 'line', opt: true,
    what: 'An estimate of the oxygen carried in your blood. Only some watches measure it, and readings at the wrist can be off when you move or are cold.',
    score: 'Shown for information. It is not part of your score.' },
  temp: { name: 'Skin temperature', dayName: 'Skin temperature', unit: '°C', icon: 'thermo', dp: 1, band: [-.4, .4], sd: .16, today: .1, type: 'line', opt: true, sign: true,
    what: 'The change from your own usual night-time skin temperature. A warm room or a cold can shift it. Only some watches measure it.',
    score: 'Shown for information. It is not part of your score.' },
};
export const fmt = (m, v) => { const n = m.dp ? v.toFixed(m.dp) : Math.round(v).toLocaleString('en-US'); return m.sign && +n > 0 ? '+' + n : n.replace('-', '−'); };

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const cache = {};
export function series(id, range) {
  const key = id + range + (S.checkin?.sleep ?? ''); if (cache[key]) return cache[key];
  const m = METRICS[id], r = rng(id.length * 97 + id.charCodeAt(0) * 13 + 5), [lo, hi] = m.band, mid = (lo + hi) / 2;
  let out;
  if (range === 'day') {
    const night = ['hrv', 'spo2', 'temp', 'sleep'].includes(id), h = hour(), n = night ? 9 : 24, pts = []; let e = 0;
    for (let i = 0; i < n; i++) {
      const hh = night ? (23 + i) % 24 : (h - 23 + i + 24) % 24; e = e * .5 + (r() - .5) * 1.6;
      let v, a, b;
      if (id === 'heart') { const c = 74 + 10 * Math.max(0, Math.sin((hh - 7) / 15 * Math.PI)) * (hh >= 7 && hh <= 22 ? 1 : 0) - (hh < 7 || hh > 22 ? 6 : 0); v = c + e * 4 + (hh === 18 ? 24 : 0); a = c - 8; b = c + 9; if (i === n - 1) v = clamp(v, a + 2, b - 2); }
      else if (id === 'activity') { const c = hh >= 7 && hh <= 21 ? 310 + 190 * Math.sin((hh - 6) / 4.2) ** 2 : 8; v = Math.max(0, c * (1 + e * .55) + (hh === 18 ? 780 : 0)); a = c * .55; b = c * 1.5; }
      else if (id === 'sleep') { a = i === 0 || i === 8 ? 10 : 46; b = 60; v = i === 0 ? 0 : i === 1 ? 38 : i === 8 ? 5 : clamp(54 + e * 7, 30, 60); }
      else { a = lo; b = hi; v = mid + e * (hi - lo) * .22; }
      pts.push({ v, lo: a, hi: b, t: `${String(hh).padStart(2, '0')}:00` });
    }
    out = { pts, unit: id === 'sleep' ? 'min' : m.unit, m: id === 'sleep' ? { ...m, dp: 0 } : m };
  } else {
    const all = []; let e = 0; const now = new Date();
    for (let i = 0; i < 30; i++) {
      e = e * .45 + (r() + r() + r() - 1.5) * 1.5; const d = new Date(now); d.setDate(now.getDate() - 29 + i);
      const v = i === 29 ? (id === 'sleep' && S.checkin ? S.checkin.sleep : m.today) : mid + e * m.sd;
      all.push({ v, lo, hi, t: range === 'week' ? DAYS[d.getDay()] : `${d.getDate()} ${d.toLocaleString('en-US', { month: 'short' })}` });
    }
    out = { pts: range === 'week' ? all.slice(-7) : all, unit: m.unit, m };
  }
  return cache[key] = out;
}
export function summary(id, range) {
  const m = METRICS[id]; if (range === 'day') return id === 'sleep' && S.checkin ? S.checkin.sleep : m.today;
  const p = series(id, range).pts; return p.reduce((a, x) => a + x.v, 0) / p.length;
}
export function status(m, v) {
  const [lo, hi] = m.band; return v < lo ? { k: 'low', t: 'A little below your usual' } : v > hi ? { k: 'high', t: 'A little above your usual' } : { k: 'in', t: 'Within your usual range' };
}

/* Early-Warning Score, demonstration rule: five signals with equal weight, 0 to 20 points each. */
export function score() {
  const c = S.checkin, sleepH = summary('sleep', 'week').toFixed(1);   // seven-day mean, as in paper/model/ews.py
  const sleep = Math.round(clamp((7.1 - sleepH) * 12, 0, 20));
  const check = c ? clamp([12, 8, 4, 2, 1][c.mood] + (c.meds === 'no' ? 4 : 0), 0, 20) : 3;
  const parts = [
    { id: 'sleep', name: 'Sleep', pts: sleep, why: `${sleepH} h on average this week. Your usual is about 7.1 h.` },
    { id: 'heart', name: 'Heart rate and HRV', pts: 4, why: 'Both sit inside your usual range.' },
    { id: 'activity', name: 'Activity', pts: 5, why: 'Slightly quieter than a typical week.' },
    { id: 'rhythm', name: 'Rhythm timing', pts: 3, why: 'Swings land close to your usual timing.' },
    { id: 'check', name: 'Check-in', pts: check, why: c ? 'From the answers you gave today.' : 'From yesterday. No check-in yet today.' },
  ];
  const total = parts.reduce((a, p) => a + p.pts, 0);
  return { parts, total, band: bandOf(total) };
}
export const BANDS = [
  { k: 'steady', name: 'Steady', from: 0, to: 39, line: 'This week looks close to your usual.', next: 'Carry on as you are.' },
  { k: 'watch', name: 'Watch', from: 40, to: 69, line: 'Some things look different from your usual this week.', next: 'Check in again tomorrow and see how it feels.' },
  { k: 'reach', name: 'Reach out', from: 70, to: 100, line: 'Several things look different from your usual this week.', next: 'Have a chat with someone you trust.' },
];
export const bandOf = (n) => BANDS.find((b) => n <= b.to);
export const WEEK = { target: 3, done: 2, days: [1, 0, 1, 0, 0, 0, 0] };
export const DEVICES = [{ id: 'stick', name: 'Controller', pct: 82 }, { id: 'watch', name: 'Watch', pct: 64 }];
export const TRACKS = [
  { id: 'calm', name: 'Tidelight', mood: 'Calm', bpm: 90 }, { id: 'groove', name: 'Lantern Street', mood: 'Groove', bpm: 110 }, { id: 'bright', name: 'Firefly Parade', mood: 'Bright', bpm: 126 },
];
