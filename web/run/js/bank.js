// GlowMotion Neon Run - sound bank. Pure DSP, no samples: every sound is computed here (in a worker, or in node for tests).
// No voices or voice-like sounds: bass movement uses notches and low-pass sweeps, never vowel-style formant pairs.
export const SR = 44100;
const TAU = Math.PI * 2, { sin, cos, exp, tanh, min, max, abs, floor, PI } = Math;
let seed = 1; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2147483648 - 1; };
export const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
const N = (sec) => floor(sec * SR), buf = (sec, ch = 1) => Array.from({ length: ch }, () => new Float32Array(N(sec)));
const fade = (b, a = 0.001, r = 0.004) => { for (const d of b) { const na = N(a), nr = N(r); for (let i = 0; i < na; i++) d[i] *= i / na; for (let i = 0; i < nr; i++) d[d.length - 1 - i] *= i / nr; } return b; };
const norm = (b, p = 0.9) => { let m = 0; for (const d of b) for (let i = 0; i < d.length; i++) m = max(m, abs(d[i])); const k = p / (m || 1); for (const d of b) for (let i = 0; i < d.length; i++) d[i] *= k; return b; };

/** Topology-preserving state variable filter, cheap to sweep. */
class SVF {
  constructor() { this.a = 0; this.b = 0; this.set(1000, 0.7); }
  set(f, q) { const g = Math.tan(PI * min(f, SR * 0.45) / SR); this.k = 1 / q; this.a1 = 1 / (1 + g * (g + this.k)); this.a2 = g * this.a1; this.a3 = g * this.a2; }
  run(x) { const v3 = x - this.b, v1 = this.a1 * this.a + this.a2 * v3, v2 = this.b + this.a2 * this.a + this.a3 * v3; this.a = 2 * v1 - this.a; this.b = 2 * v2 - this.b; this.lp = v2; this.bp = v1; this.hp = x - this.k * v1 - v2; this.nt = x - this.k * v1; return v2; }
}
class Saw { constructor(f, p = 0) { this.d = f / SR; this.p = p; } next(m = 1) { const d = this.d * m; let p = this.p += d; if (p >= 1) p = this.p -= 1; let y = 2 * p - 1; if (p < d) { const t = p / d; y -= t + t - t * t - 1; } else if (p > 1 - d) { const t = (p - 1) / d; y -= t * t + t + t + 1; } return y; } }
const filt = (b, type, f0, q = 0.7, f1 = f0) => { for (const d of b) { const s = new SVF(), n = d.length; for (let i = 0; i < n; i++) { if (i % 32 === 0) s.set(f0 * (f1 / f0) ** (i / n), q); s.run(d[i]); d[i] = s[type]; } } return b; };
const addTo = (a, b, k = 1, at = 0) => { const o = N(at); a.forEach((d, c) => { const s = b[c % b.length]; for (let i = 0; i < s.length && i + o < d.length; i++) d[i + o] += s[i] * k; }); return a; };

/** Diffuse stereo tail made from decaying noise; used for baked-in space. */
function tail(sec, dec, lo, hi) { const b = buf(sec, 2); for (const d of b) for (let i = 0; i < d.length; i++) d[i] = rnd() * exp(-i / SR / dec); filt(b, 'hp', lo); filt(b, 'lp', hi, 0.7, max(400, hi * 0.35)); return b; }

/* ---------- drums ---------- */
function kick() {
  const b = buf(0.42), d = b[0]; let p = 0;
  for (let i = 0; i < d.length; i++) { const t = i / SR, f = 47 + 175 * exp(-t / 0.022) + 900 * exp(-t / 0.0028); p += f / SR; d[i] = tanh(2.6 * sin(TAU * p) * (t < 0.12 ? 1 : exp(-(t - 0.12) / 0.075))) + rnd() * 0.5 * exp(-t / 0.0022); }
  filt(b, 'lp', 9000); return norm(fade(b), 0.95);
}
function snare() {
  const b = buf(0.62, 2); let p = 0; const n = b[0].length, body = new Float32Array(n);
  for (let i = 0; i < n; i++) { const t = i / SR, f = 174.6 + 130 * exp(-t / 0.012); p += f / SR; body[i] = tanh(2.2 * (sin(TAU * p) + 0.35 * sin(TAU * p * 1.52)) * exp(-t / 0.085)); }
  const nz = buf(0.62, 2); for (const d of nz) for (let i = 0; i < n; i++) { const t = i / SR; d[i] = rnd() * (0.9 * exp(-t / 0.055) + 0.8 * exp(-t / 0.004)); } filt(nz, 'hp', 1300);
  const mid = buf(0.62, 1); for (let i = 0; i < n; i++) { const t = i / SR; let e = 0; for (const c of [0, 0.009, 0.019]) if (t >= c) e += exp(-(t - c) / 0.007); mid[0][i] = rnd() * (e + 0.7 * exp(-t / 0.09)); } filt(mid, 'bp', 2100, 0.9);
  const tl = tail(0.62, 0.42, 420, 8500); // gated reverb: holds, then closes fast
  b.forEach((d, c) => { for (let i = 0; i < n; i++) { const t = i / SR, g = t < 0.3 ? 1 : exp(-((t - 0.3) / 0.045)); d[i] = tanh(1.45 * (0.85 * body[i] + 0.6 * nz[c][i] + 0.95 * mid[0][i] + 0.42 * tl[c][i] * g * min(1, t / 0.012))); } });
  return norm(fade(b, 0.0005), 0.95);
}
function softsnare() { const b = buf(0.4, 2), n = b[0].length, m = buf(0.4, 1); for (let i = 0; i < n; i++) { const t = i / SR; m[0][i] = rnd() * exp(-t / 0.07) * min(1, t / 0.003); } filt(m, 'bp', 1700, 0.6); const tl = tail(0.4, 0.12, 500, 5000); b.forEach((d, c) => { for (let i = 0; i < n; i++) { const t = i / SR; d[i] = m[0][i] + 0.35 * sin(TAU * 186 * t) * exp(-t / 0.05) + tl[c][i] * 0.16; } }); return norm(fade(b), 0.7); }
function hat(dec, len) {
  const b = buf(len, 2), F = [317, 451, 577, 713, 829, 1013].map((f) => f * 8.1); b.forEach((d, c) => { const ph = F.map((_, i) => i * 0.17 + c * 0.31); for (let i = 0; i < d.length; i++) { const t = i / SR; let y = 0; for (let k = 0; k < 6; k++) { ph[k] += F[k] * (1 + c * 0.003) / SR; y += ph[k] % 1 < 0.5 ? 1 : -1; } d[i] = (y / 6 * 0.55 + rnd() * 0.75) * (exp(-t / dec) + 0.5 * exp(-t / 0.003)); } });
  filt(b, 'hp', 7600, 0.8); filt(b, 'lp', 15000); return norm(fade(b, 0.0004), 0.8);
}
function crash(len = 3.2) { const b = tail(len, 0.85, 2600, 15000), h = hat(0.7, len); addTo(b, h, 0.35); return norm(fade(b, 0.001, 0.2), 0.85); }
function tom(m) { const b = buf(0.5, 2); let p = 0; const f0 = mtof(m), tl = tail(0.5, 0.12, 200, 3000); for (let i = 0; i < b[0].length; i++) { const t = i / SR; p += f0 * (1 + 0.9 * exp(-t / 0.02)) / SR; const y = tanh(2 * sin(TAU * p) * exp(-t / 0.12)); b[0][i] = y + tl[0][i] * 0.18; b[1][i] = y + tl[1][i] * 0.18; } return norm(fade(b), 0.85); }

/* ---------- cinematic hits and transitions ---------- */
function boom() { const len = 3.4, b = buf(len, 2), tl = tail(len, 0.75, 90, 2600); let p = 0; for (let i = 0; i < b[0].length; i++) { const t = i / SR; p += (34 + 74 * exp(-t / 0.16)) / SR; const y = tanh(2.1 * sin(TAU * p) * exp(-t / 0.7)); b[0][i] = y + tl[0][i] * 0.75; b[1][i] = y + tl[1][i] * 0.75; } return norm(fade(b, 0.001, 0.3), 0.95); }
function braam(m) {
  const len = 3.6, b = buf(len, 2); b.forEach((d, c) => {
    const S = []; for (const [n, g] of [[0, 1], [12, 0.9], [19, 0.5], [24, 0.4]]) for (const dt of [-0.11, -0.03, 0.06, 0.12]) S.push([new Saw(mtof(m + n + dt * (c ? 1 : -1)), abs(rnd())), g]);
    const l = new SVF(), l2 = new SVF(); let gr = 0;
    for (let i = 0; i < d.length; i++) { const t = i / SR; if (i % 16 === 0) { const f = 130 + 2500 * min(1, t / 0.07) * exp(-t / 0.62) + 260 * exp(-t / 2); l.set(f, 1.15); l2.set(f * 1.4, 0.7); } let y = 0; for (const s of S) y += s[0].next(1 + 0.012 * exp(-t / 0.05)) * s[1]; gr += (rnd() - gr) * 0.05; y = tanh(y * 0.42 * (1 + gr * 0.7)); d[i] = tanh(1.7 * l2.run(l.run(y))) * min(1, t / 0.012) * exp(-t / 1.25); }
  });
  addTo(b, tail(len, 0.9, 200, 2200), 0.05); filt(b, 'hp', 48); return norm(fade(b, 0.001, 0.4), 0.9);
}
function riser(sec) {
  const b = buf(sec, 2); b.forEach((d, c) => { const f = new SVF(), h = new SVF(), S = [0, 0.09, -0.08, 12.05, 7].map((n) => new Saw(mtof(53 + n * (c ? 1 : 0.98)), abs(rnd()))); h.set(250, 0.7);
    for (let i = 0; i < d.length; i++) { const u = i / d.length, t = i / SR; if (i % 16 === 0) f.set(280 * 34 ** (u ** 1.15), 1.6); const nz = rnd() * 0.75; let s = 0; for (const o of S) s += o.next(2 ** (u * u * 1)); const trem = 0.72 + 0.28 * sin(TAU * t * (2.333 * 2 ** floor(u * 3))); f.run(nz + s * 0.16); d[i] = h.run(0) * 0 + (f.bp * 0.9 + f.lp * 0.25) * trem * (0.08 + 0.92 * u ** 1.9); } });
  filt(b, 'hp', 260); return norm(fade(b, 0.02, 0.006), 0.8);
}
function reverseTail(sec) { const b = tail(sec, sec * 0.27, 300, 11000); for (const d of b) d.reverse(); return norm(fade(b, 0.01, 0.003), 0.8); }
function downlifter() { const b = buf(2.6, 2); for (const d of b) for (let i = 0; i < d.length; i++) d[i] = rnd() * exp(-i / SR / 0.9); filt(b, 'bp', 7000, 0.9, 160); return norm(fade(b, 0.002, 0.3), 0.7); }
function glitch(beat) { // stuttered, bit-reduced fragments, one beat
  const b = buf(beat, 2), n = b[0].length, src = new Float32Array(n); const s = new Saw(mtof(41)); let p = 0; for (let i = 0; i < n; i++) { p += mtof(65) / SR; src[i] = 0.6 * s.next() + 0.6 * sin(TAU * p + 3 * sin(TAU * p * 2.01)); }
  const cuts = [0, 0.25, 0.375, 0.5, 0.5833, 0.6667, 0.75, 0.8125, 0.875, 0.9375, 1], jump = [0, 7, 3, 12, 5, 10, 0, 15, 19, 24];
  b.forEach((d, c) => { let hold = 0; for (let k = 0; k < 10; k++) { const a = floor(cuts[k] * n), z = floor(cuts[k + 1] * n), pan = k % 2 === c ? 1 : 0.45, r = 2 ** (jump[k] / 12); for (let i = a; i < z; i++) { const u = (i - a) / (z - a); if (i % (2 + (k % 4) * 3) === 0) hold = src[floor((i - a) * r) % n]; d[i] = tanh(hold * 1.8) * pan * min(1, (1 - u) * 14) * min(1, u * 60); } } });
  filt(b, 'hp', 220); filt(b, 'lp', 11000); return norm(fade(b), 0.75);
}

/* ---------- basses. lfo(u, beatPos) in 0..1 ---------- */
const hump = (x) => 0.5 - 0.5 * cos(TAU * x);
const LFO = { div: (n) => (u, b) => hump(b * n) ** 0.85, down: () => (u) => (1 - u) ** 1.5 * min(1, u * 14), up: () => (u) => u ** 1.3, acc: (a, z) => (u, b) => hump(b * a + (z - a) * b * u * 0.5) ** 0.85 };
const bassEnv = (i, n, g = 0.02) => min(1, i / 90) * min(1, (n - i) / (SR * g));
function growl(m, beats, beat, lfo, { hi = 6.2, drive = 2.6, bright = 5200, ratio = 1 } = {}) {
  const b = buf(beats * beat, 2), n = b[0].length, f = mtof(m) / SR;
  b.forEach((d, c) => { let p = c * 0.13, lag = lfo(0, 0); const nt = new SVF(), n2 = new SVF(), lp = new SVF(), hp = new SVF(); hp.set(105, 0.7); const det = c ? 1.0035 : 0.9965;
    for (let i = 0; i < n; i++) { const u = i / n; if (i % 8 === 0) { const L = lfo(u, u * beats); lag += (L - lag) * 0.05; nt.set(330 * 11 ** lag, 0.85); n2.set(900 * 5.5 ** (1 - lag * 0.8), 1.1); lp.set(420 + bright * lag ** 1.4, 1.25); }
      p += f * (1 + 0.05 * exp(-i / 500)); const a = TAU * p, I = 0.5 + hi * lag, a2 = a * det + c;
      let y = sin(a + I * sin(a * ratio + 0.4) + I * 0.42 * sin(a2 * 2)) + 0.62 * sin(2 * a2 + I * 0.8 * sin(3 * a)) + 0.3 * sin(4 * a2 + I * 0.55 * sin(a * 5 + c));
      y = tanh(drive * y * 0.7); nt.run(y); n2.run(nt.nt); y = tanh(1.7 * (n2.nt * 0.8 + n2.bp * 0.25)); hp.run(lp.run(y)); d[i] = tanh(hp.hp * 1.5) * bassEnv(i, n); } });
  return norm(b, 0.88);
}
function wobble(m, beats, beat, lfo, { oct = 5.4, res = 2.6 } = {}) {
  const b = buf(beats * beat, 2), n = b[0].length;
  b.forEach((d, c) => { const S = [-0.14, -0.05, 0, 0.07, 0.13].map((x, i) => new Saw(mtof(m + (i % 2 ? 12 : 0) + x * (c ? 1 : -1)), i * 0.21 + c * 0.37)), sq = new Saw(mtof(m), 0.1), sq2 = new Saw(mtof(m), 0.6); const l = new SVF(), l2 = new SVF(), hp = new SVF(); hp.set(105, 0.7); let lag = 0;
    for (let i = 0; i < n; i++) { const u = i / n; if (i % 8 === 0) { lag += (lfo(u, u * beats) - lag) * 0.09; const fc = 130 * 2 ** (lag * oct); l.set(fc, res); l2.set(fc * 1.7, 0.8); } let y = (sq.next() - sq2.next()) * 0.7; for (const s of S) y += s.next() * 0.42; y = tanh(1.5 * l.run(tanh(y * 0.9))); hp.run(l2.run(y)); d[i] = tanh(hp.hp * 2) * bassEnv(i, n); } });
  return norm(b, 0.88);
}
function metal(m, beats, beat, up = 0) {
  const b = buf(beats * beat, 2), n = b[0].length, f = mtof(m) / SR; b.forEach((d, c) => { let p = 0; const nt = new SVF(), hp = new SVF(); hp.set(160, 0.7); for (let i = 0; i < n; i++) { const u = i / n; p += f * (1 + up * u * u) * (1 + 0.08 * exp(-i / 350)); if (i % 16 === 0) nt.set(500 + 5200 * (up ? u : (1 - u) ** 2), 1); const a = TAU * p, I = 4.4 * (1 - u) ** 1.2 + 0.8; let y = sin(a + I * sin(a * 3.01 + c * 0.6) + 0.8 * sin(a * 7.03)) + 0.5 * sin(a * 2.005 + I * sin(a * 1.007)); y = tanh(2.4 * y); nt.run(y); hp.run(nt.nt * 0.7 + nt.lp * 0.5); d[i] = tanh(hp.hp * 1.5) * bassEnv(i, n, 0.03) * (1 - 0.4 * u); } }); filt(b, 'lp', 9500); return norm(b, 0.8);
}
function machine(m, beats, beat) { const b = growl(m, beats, beat, (u, x) => 1 - (x * 4 % 1), { hi: 7, bright: 6200 }), n = b[0].length; for (const d of b) for (let i = 0; i < n; i++) { const x = i / n * beats * 4 % 1; d[i] *= x < 0.68 ? 1 : max(0, 1 - (x - 0.68) * 14); } return b; }
function sub() { const b = buf(4), d = b[0]; for (let i = 0; i < d.length; i++) { const a = TAU * mtof(29) * i / SR; d[i] = tanh(1.35 * sin(a)) + 0.05 * sin(2 * a); } return norm(fade(b, 0.004, 0.02), 0.9); }
function reese(m, sec) { const b = buf(sec, 2); b.forEach((d, c) => { const S = [-0.16, 0.13, 12.05, -0.04].map((x) => new Saw(mtof(m + x * (c ? 1 : -1)), abs(rnd()))), l = new SVF(); for (let i = 0; i < d.length; i++) { const t = i / SR; if (i % 32 === 0) l.set(260 + 220 * sin(t * 1.9 + c), 1); let y = 0; for (const s of S) y += s.next(); d[i] = l.run(tanh(y * 0.5)); } }); filt(b, 'hp', 80); return norm(fade(b, 0.03, 0.12), 0.8); }

/* ---------- harmony ---------- */
export const CHORDS = [[53, 60, 63, 67, 72], [49, 56, 60, 65, 68], [56, 60, 63, 70, 72], [51, 58, 63, 65, 70]]; // Fm9, Dbmaj7, Ab add9, Eb sus/add9
export const ROOTS = [29, 25, 32, 27]; // F1 Db1 Ab1 Eb1 (sub register)
function pad(ch, sec, { atk = 0.5, rel = 1.4, f0 = 500, f1 = 1500, oct = 0, vib = 0.002 } = {}) {
  const b = buf(sec + rel, 2), n = b[0].length;
  b.forEach((d, c) => { const S = []; ch.forEach((m, k) => { for (const x of [-0.12, -0.035, 0.05, 0.13]) S.push(new Saw(mtof(m + oct + x * (c ? 1 : -1)), abs(rnd()))); }); const l = new SVF(), h = new SVF(); h.set(170, 0.7); let v = 1;
    for (let i = 0; i < n; i++) { const t = i / SR; if (i % 32 === 0) { l.set(f0 + (f1 - f0) * hump(min(1, t / sec) * 0.5 + 0.02 * c), 0.75); v = 1 + vib * sin(TAU * (4.6 + c * 0.3) * t) * min(1, t); } let y = 0; for (let k = 0; k < S.length; k++) y += S[k].next(k % 3 === 0 ? v : 1); const e = min(1, t / atk) * (t > sec ? max(0, 1 - (t - sec) / rel) ** 2 : 1); h.run(l.run(y * 0.09)); d[i] = h.hp * e; } });
  return b;
}
function chordWob(ch, beats, beat, lfo) { // second drop: wide saw chords through a tempo-synced filter
  const b = buf(beats * beat, 2), n = b[0].length; b.forEach((d, c) => { const S = []; for (const m of ch) for (const x of [-0.17, -0.06, 0.05, 0.16]) S.push(new Saw(mtof(m + x * (c ? 1 : -1)), abs(rnd()))); for (const m of ch.slice(1, 4)) S.push(new Saw(mtof(m + 12 + (c ? 0.1 : -0.1)), abs(rnd()))); const l = new SVF(), h = new SVF(); h.set(140, 0.7); let lag = 0; for (let i = 0; i < n; i++) { const u = i / n; if (i % 8 === 0) { lag += (lfo(u, u * beats) - lag) * 0.06; l.set(260 * 2 ** (lag * 4.7), 0.95); } let y = 0; for (const s of S) y += s.next(); h.run(l.run(tanh(y * 0.13))); d[i] = tanh(1.5 * h.hp) * (0.35 + 0.65 * lag) * bassEnv(i, n, 0.05); } }); return norm(b, 0.85);
}
function lead() { const b = buf(2.6, 2); b.forEach((d, c) => { const S = [-0.2, -0.11, -0.04, 0.03, 0.1, 0.19, 12.04].map((x) => new Saw(mtof(72 + x * (c ? 1 : -1)), abs(rnd()))), l = new SVF(), h = new SVF(); h.set(320, 0.7); for (let i = 0; i < d.length; i++) { const t = i / SR; if (i % 16 === 0) l.set(1500 + 5600 * exp(-t / 0.35), 0.8); const v = 1 + 0.004 * sin(TAU * 5.2 * t) * min(1, max(0, t - 0.25) * 3); let y = 0; for (const s of S) y += s.next(v * (1 - 0.03 * exp(-t / 0.018))); h.run(l.run(tanh(y * 0.24))); d[i] = h.hp; } }); return norm(fade(b, 0.004, 0.25), 0.8); }
function pluck(m) { const b = buf(0.9, 2); b.forEach((d, c) => { const S = [-0.07, 0.06, 12.02].map((x) => new Saw(mtof(m + x * (c ? 1 : -1)), abs(rnd()))), l = new SVF(); for (let i = 0; i < d.length; i++) { const t = i / SR; if (i % 16 === 0) l.set(260 + 5200 * exp(-t / 0.06), 1.5); let y = 0; for (const s of S) y += s.next(); d[i] = l.run(y * 0.3) * exp(-t / 0.19); } }); filt(b, 'hp', 200); return norm(fade(b), 0.75); }
function bell(m) { const b = buf(2.8, 2), f = mtof(m); b.forEach((d, c) => { for (let i = 0; i < d.length; i++) { const t = i / SR, a = TAU * f * (c ? 1.0012 : 0.9988) * t; d[i] = sin(a + 1.6 * exp(-t / 0.22) * sin(a * 2)) * exp(-t / 0.75) + 0.3 * sin(a * 2.001 + 0.8 * exp(-t / 0.05) * sin(a * 7.01)) * exp(-t / 0.3) + 0.18 * sin(a * 0.5) * exp(-t / 0.5); } }); return norm(fade(b, 0.002, 0.3), 0.7); }

/* ---------- ambience and game sounds ---------- */
function city(sec) { // wet city bed, loops seamlessly
  const x = 1.5, b = buf(sec + x, 2); b.forEach((d, c) => { const l = new SVF(), m = new SVF(), h = new SVF(); m.set(900, 0.5); h.set(5200, 0.7); const S = [29, 36.03, 41.05].map((q) => new Saw(mtof(q), abs(rnd()))); for (let i = 0; i < d.length; i++) { const t = i / SR; if (i % 64 === 0) l.set(240 + 110 * sin(TAU * t / sec * 2 + c), 0.7); const w = rnd(); m.run(w); h.run(w); let y = 0; for (const s of S) y += s.next(); d[i] = l.run(w * 1.4 + y * 0.12) + m.bp * 0.10 + h.hp * 0.05 * (1 + 0.4 * sin(TAU * t / sec * 3 + c * 2)); } });
  const n = N(sec), k = N(x), o = buf(sec, 2); o.forEach((d, c) => { for (let i = 0; i < n; i++) d[i] = i < k ? b[c][i] * Math.sqrt(i / k) + b[c][n + i] * Math.sqrt(1 - i / k) : b[c][i]; }); return norm(o, 0.5);
}
function step(k) { const b = buf(0.16, 2); seed = 77 + k * 991; b.forEach((d, c) => { const w = new SVF(); let p = 0; for (let i = 0; i < d.length; i++) { const t = i / SR; if (i % 16 === 0) w.set(1500 + 2600 * exp(-t / 0.03) + k * 260, 1.1); w.run(rnd()); p += (70 + 60 * exp(-t / 0.012)) / SR; d[i] = w.bp * (exp(-t / 0.028) + 0.35 * exp(-(((t - 0.05) / 0.018) ** 2))) + 0.6 * sin(TAU * p) * exp(-t / 0.025); } }); return norm(fade(b, 0.001, 0.03), 0.6); }
function whoosh(sec, a, z, q = 1) { const b = buf(sec, 2); for (const d of b) for (let i = 0; i < d.length; i++) { const u = i / d.length; d[i] = rnd() * sin(PI * u ** 0.7) ** 1.5; } filt(b, 'bp', a, q, z); return norm(fade(b), 0.7); }
function jumpS() { const b = whoosh(0.4, 500, 3600, 1.2); let p = 0; for (let i = 0; i < b[0].length; i++) { const t = i / SR; p += mtof(53) * (1 + 1 * min(1, t / 0.22)) / SR; const y = 0.5 * sin(TAU * p + 1.2 * sin(TAU * p * 2)) * exp(-t / 0.12); b[0][i] += y; b[1][i] += y; } return norm(fade(b), 0.7); }
function slideS() { const b = whoosh(0.6, 2600, 380, 0.9); for (const d of b) { let g = 0; for (let i = 0; i < d.length; i++) { g += (rnd() - g) * 0.2; d[i] += g * 0.5 * sin(PI * i / d.length) * (0.6 + 0.4 * sin(i / 90)); } } return norm(fade(b), 0.65); }
function stumbleS() { const b = buf(0.8, 2); b.forEach((d, c) => { let p = 0; const l = new SVF(); for (let i = 0; i < d.length; i++) { const t = i / SR; p += mtof(53) * (1 - 0.42 * min(1, t / 0.4)) / SR; if (i % 16 === 0) l.set(2400 * exp(-t / 0.13) + 140, 1); d[i] = l.run(sin(TAU * p + 2 * exp(-t / 0.1) * sin(TAU * p * 1.5 + c)) + rnd() * 0.5 * exp(-t / 0.05)) * exp(-t / 0.22); } }); return norm(fade(b), 0.7); }
function train() { // pass-by with doppler shift, closest at 1.1 s; left-to-right, mirrored in the mixer
  const b = buf(2.6, 2); let p = 0, p2 = 0; const h = 6.5, v = 38, S = [new Saw(1), new Saw(1)]; const l = new SVF(), r = new SVF(); for (let i = 0; i < b[0].length; i++) { const t = i / SR - 1.1, x = v * t, dist = Math.hypot(h, x), dop = 340 / (340 + v * x / dist); const g = 1 / (1 + (dist / 9) ** 2) * (1 + 0.3 * sin(TAU * t * 11 * dop)); const f = 174.6 * dop; S[0].d = f / SR; S[1].d = f * 1.498 / SR; if (i % 16 === 0) { l.set(500 + 5200 * g, 0.8); r.set(500 + 5200 * g, 0.8); } const y = S[0].next() * 0.22 + S[1].next() * 0.14, pan = 0.5 + 0.5 * tanh(x / 14); const w1 = rnd() * 0.8 + y, w2 = rnd() * 0.8 + y; b[0][i] = l.run(w1) * g * Math.sqrt(1.05 - pan); b[1][i] = r.run(w2) * g * Math.sqrt(0.05 + pan); }
  filt(b, 'hp', 120); return norm(fade(b, 0.05, 0.3), 0.8);
}
function chime() { const b = buf(1.1, 2), f = mtof(77); b.forEach((d, c) => { for (let i = 0; i < d.length; i++) { const t = i / SR, a = TAU * f * t; d[i] = sin(a + 0.9 * exp(-t / 0.05) * sin(a * 3.0)) * exp(-t / 0.22) + 0.35 * sin(a * 2 + c * 0.8) * exp(-t / 0.13) + 0.12 * sin(a * 5.01) * exp(-t / 0.03); } }); return norm(fade(b, 0.0015, 0.1), 0.6); }
function surgeS() { const b = whoosh(1.7, 300, 7000, 0.8); [53, 60, 65, 72, 75, 79].forEach((m, k) => { const f = mtof(m), at = k * 0.07; b.forEach((d, c) => { const s = new Saw(f * (c ? 1.002 : 0.998), 0.3 * k), l = new SVF(); l.set(3200, 0.8); for (let i = N(at); i < d.length; i++) { const t = i / SR - at; d[i] += l.run(s.next()) * 0.3 * min(1, t / 0.01) * exp(-t / 0.5); } }); }); return norm(fade(b, 0.002, 0.3), 0.8); }
function impulse() { const len = 2.7, b = buf(len, 2); b.forEach((d, c) => { for (let i = 0; i < d.length; i++) { const t = i / SR; d[i] = rnd() * exp(-t / 0.55) * min(1, t / 0.018); } for (let k = 0; k < 9; k++) d[N(0.011 + 0.0093 * k * (1 + c * 0.13))] += (k % 2 ? -1 : 1) * 1.6 * exp(-k / 4); }); filt(b, 'hp', 220); filt(b, 'lp', 10000, 0.7, 1800); let e = 0; for (const d of b) for (const x of d) e += x * x; const k = 1 / Math.sqrt(e / 2); for (const d of b) for (let i = 0; i < d.length; i++) d[i] *= k; return b; }

/** name -> [group, function(beat seconds)]. Groups load in order, so the menu can start before the drops are ready. */
export const RECIPES = {
  ir: [0, impulse], city: [0, () => city(9)], pad0: [0, (b) => pad(CHORDS[0], b * 8)], pad1: [0, (b) => pad(CHORDS[1], b * 8)], pad2: [0, (b) => pad(CHORDS[2], b * 8)], pad3: [0, (b) => pad(CHORDS[3], b * 8)],
  ...Object.fromEntries([0, 1, 2, 3].map((i) => ['pad' + i + 'L', [1, (b) => pad(CHORDS[i], b * 11.2)]])), // longer pads for the calm score
  bell: [0, () => bell(72)], sub: [0, sub], kick: [0, kick], soft: [0, softsnare], hatc: [0, () => hat(0.022, 0.12)], hato: [0, () => hat(0.16, 0.5)], pluck: [0, () => pluck(65)], chime: [0, chime], step0: [0, () => step(0)], step1: [0, () => step(1)], step2: [0, () => step(2)],
  lane: [0, () => whoosh(0.3, 900, 3000, 1.3)], jump: [0, jumpS], slide: [0, slideS], stumble: [0, stumbleS], surge: [0, surgeS], reese: [0, () => reese(41, 5)],
  snare: [1, snare], boom: [1, boom], braam: [1, () => braam(29)], crash: [1, () => crash()], riser: [1, (b) => riser(b * 16)], rev: [1, (b) => reverseTail(b * 4)], down: [1, downlifter], tom: [1, () => tom(41)], train: [1, train],
  str0: [1, (b) => pad(CHORDS[0], b * 8, { oct: 12, atk: 0.18, f0: 1500, f1: 5200, vib: 0.005 })], str1: [1, (b) => pad(CHORDS[1], b * 8, { oct: 12, atk: 0.18, f0: 1500, f1: 5200, vib: 0.005 })], str2: [1, (b) => pad(CHORDS[2], b * 8, { oct: 12, atk: 0.18, f0: 1500, f1: 5200, vib: 0.005 })], str3: [1, (b) => pad(CHORDS[3], b * 8, { oct: 12, atk: 0.18, f0: 1500, f1: 5200, vib: 0.005 })],
  gA: [2, (b) => growl(29, 1, b, LFO.div(3))], gB: [2, (b) => growl(29, 0.75, b, LFO.down(), { hi: 8 })], gC: [2, (b) => growl(32, 1, b, LFO.div(2), { ratio: 2 })], gD: [2, (b) => growl(27, 1, b, LFO.div(4), { hi: 5 })], gE: [2, (b) => growl(24, 1.5, b, LFO.acc(1, 5), { hi: 7.5 })],
  wA: [2, (b) => wobble(29, 2, b, LFO.acc(2, 4))], wB: [2, (b) => wobble(32, 1.5, b, LFO.div(2))], wC: [2, (b) => wobble(36, 1, b, LFO.div(4), { oct: 5.8 })], wD: [2, (b) => wobble(25, 2, b, LFO.div(1.5))],
  mA: [2, (b) => metal(41, 0.5, b)], mB: [2, (b) => metal(44, 0.5, b)], mU: [2, (b) => metal(41, 1, b, 1)], rA: [2, (b) => machine(29, 1, b)], rB: [2, (b) => machine(34, 1, b)], glitch: [2, glitch],
  c0: [3, (b) => chordWob(CHORDS[0], 2, b, LFO.div(1.5))], c1: [3, (b) => chordWob(CHORDS[1], 2, b, LFO.div(1.5))], c2: [3, (b) => chordWob(CHORDS[2], 2, b, LFO.div(2))], c3: [3, (b) => chordWob(CHORDS[3], 2, b, LFO.div(2))],
  d0: [3, (b) => chordWob(CHORDS[0], 1, b, LFO.div(3))], d1: [3, (b) => chordWob(CHORDS[1], 1, b, LFO.div(3))], d2: [3, (b) => chordWob(CHORDS[2], 1, b, LFO.div(4))], d3: [3, (b) => chordWob(CHORDS[3], 1, b, LFO.div(4))], lead: [3, lead],
};
export function render(name, bpm = 140) { seed = 1 + [...name].reduce((a, c) => a * 31 + c.charCodeAt(0) >>> 0, 7); return RECIPES[name][1](60 / bpm); }
