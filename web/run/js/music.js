// GlowMotion Neon Run - score and sound effects. Arrangement plays the computed bank through buses with
// side-chain, gated space, delay, and a look-ahead limiter. All events sit on the audio clock.
import { SR, ROOTS, RECIPES } from './bank.js';
const semi = (n) => 2 ** (n / 12);

/* ---------- song forms: [section, bars, district, difficulty] ---------- */
export const FORMS = {
  full: { bpm: 140, speed: 10.5, sections: [['intro', 8, 0, 0.12], ['build', 8, 0, 0.4], ['drop1', 16, 1, 0.68], ['mid', 8, 2, 0.5], ['build2', 4, 2, 0.6], ['drop2', 16, 3, 0.85], ['dawn', 8, 4, 0.3]] },
  calm: { bpm: 100, speed: 5.6, sections: [['cintro', 4, 0, 0.05], ['cgroove', 12, 1, 0.15], ['clift', 12, 2, 0.25], ['cgroove', 8, 3, 0.2], ['cout', 8, 4, 0.08]] },
  tutorial: { bpm: 100, speed: 5.6, sections: [['cintro', 2, 0, 0], ['cgroove', 9, 0, 0]] },
};
/** Endless mode repeats this loop after the first pass. */
export const LOOP = { full: [['mid', 8, 1, 0.6], ['build2', 4, 1, 0.7], ['drop1', 16, 2, 0.85], ['mid', 8, 3, 0.6], ['build2', 4, 3, 0.75], ['drop2', 16, 0, 0.92], ['dawn', 8, 4, 0.4]], calm: [['clift', 12, 0, 0.22], ['cgroove', 12, 1, 0.25], ['clift', 12, 3, 0.28], ['cout', 8, 4, 0.12]] };
export function sectionAt(kind, bar, endless = false) {
  let list = FORMS[kind].sections, b = bar, n = 0;
  for (;;) { for (const s of list) { if (b < s[1]) return { name: s[0], bar: b, bars: s[1], district: s[2], diff: s[3], index: n }; b -= s[1]; n++; } if (!endless) return null; list = LOOP[kind] || list; }
}
export const totalBars = (kind) => FORMS[kind].sections.reduce((a, s) => a + s[1], 0);

const MEL = [[0, 72, 1.5], [1.5, 75, 0.5], [2, 77, 2], [4, 79, 1], [5, 77, 0.5], [5.5, 75, 0.5], [6, 72, 2], [8, 77, 1.5], [9.5, 80, 0.5], [10, 77, 2], [12, 75, 1], [13, 73, 1], [14, 72, 2], [16, 75, 1.5], [17.5, 72, 0.5], [18, 75, 1], [19, 79, 1], [20, 80, 1.5], [21.5, 79, 0.5], [22, 75, 2], [24, 79, 1.5], [25.5, 77, 0.5], [26, 75, 2], [28, 70, 1], [29, 72, 1], [30, 75, 0.5], [30.5, 77, 0.5], [31, 79, 1]];
const ARP = [[53, 60, 65, 67, 72, 67, 65, 60], [49, 56, 61, 65, 68, 65, 61, 56], [56, 60, 63, 68, 70, 68, 63, 60], [51, 58, 63, 65, 70, 65, 63, 58]];
// four-bar call and response: [beat, shot, gain]
const BASS = [
  [[0, 'gA', 1], [1, 'gB', 0.9], [1.75, 'mA', 0.6], [2.5, 'wC', 0.8], [3.5, 'mB', 0.62], [4, 'wA', 1], [6.5, 'rA', 0.92], [7.5, 'mA', 0.6]],
  [[0, 'gC', 1], [1, 'gA', 0.95], [2.5, 'gE', 1], [4, 'gB', 1], [4.75, 'mB', 0.6], [5.25, 'gD', 0.85], [6.5, 'rB', 0.85], [7.5, 'mA', 0.55]],
  [[0, 'gA', 1], [1, 'rA', 0.92], [2.5, 'wB', 0.95], [4, 'wD', 1], [6.5, 'gC', 0.95], [7.5, 'mB', 0.6]],
  [[0, 'gE', 1], [1.5, 'mA', 0.62], [2.5, 'gD', 0.9], [3.5, 'mA', 0.6], [4, 'gA', 1], [5, 'mU', 0.62], [6.5, 'glitch', 0.8]],
];
const SUBN = { gA: 29, gB: 29, gC: 32, gD: 27, gE: 24, wA: 29, wB: 32, wC: 36, wD: 25, mA: 29, mB: 32, mU: 29, rA: 29, rB: 34, glitch: 29 };
const LEN = { gB: 0.75, gE: 1.5, wA: 2, wB: 1.5, wD: 2, mA: 0.5, mB: 0.5 };
const KICKS = [[0, 1.5], [0, 2.75], [0, 0.75], [0, 1.5, 3.5]];

export class Music {
  constructor(ctx, out = ctx.destination) {
    this.ctx = ctx; this.b = {}; this.vol = 0.8; this.live = new Set(); this.level = 'full';
    const g = (v = 1, to) => { const n = ctx.createGain(); n.gain.value = v; if (to) n.connect(to); return n; };
    const eq = (type, f, gain, q, to) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.gain.value = gain; n.Q.value = q; n.connect(to); return n; };
    this.master = g(this.vol, out); this.limIn = g(1); this.preLim = this.limIn; this.limIn.connect(this.master); this.meter = ctx.createAnalyser?.(); if (this.meter) { this.meter.fftSize = 512; this.master.connect(this.meter); this.md = new Uint8Array(256); }
    this.sum = g(1); this.glue = ctx.createDynamicsCompressor(); this.glue.threshold.value = -15; this.glue.ratio.value = 2; this.glue.attack.value = 0.02; this.glue.release.value = 0.16; this.glue.knee.value = 8;
    this.drive = g(0.56); this.sum.connect(eq('highshelf', 1300, 2.6, 0.7, this.glue)); this.glue.connect(this.drive).connect(this.preLim);
    this.trim = g(1, this.sum); this.f2 = eq('lowpass', 20000, 0, 0.5, this.trim); this.f1 = eq('lowpass', 20000, 0, 0.5, this.f2); this.musicGate = g(1, this.f1);
    const clip = ctx.createWaveShaper(), cv = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = (i / 512 - 1) * 2; cv[i] = Math.tanh(x * 1.05) / Math.tanh(1.05) * 0.8; } clip.curve = cv; clip.oversample = '2x'; clip.connect(this.musicGate); // input range +-1 maps to +-2
    this.drums = g(0.5, eq('peaking', 3400, 2.5, 0.8, eq('peaking', 96, 3, 0.9, clip)));
    this.sub = g(1, this.musicGate); this.duckB = g(1, this.musicGate); this.bass = g(0.9, eq('peaking', 260, -3, 0.8, eq('peaking', 2300, 5, 0.6, eq('highshelf', 6500, 2, 0.7, this.duckB))));
    this.duckM = g(1, this.musicGate); this.mus = g(1, this.duckM); this.combo = g(0.0, this.duckM); this.surgeL = g(0, this.duckM);
    this.sfx = g(0.55, this.sum); this.amb = g(0.16, this.sum);
    this.conv = ctx.createConvolver(); this.conv.normalize = false; this.revOut = g(0.5, this.duckM); this.conv.connect(this.revOut); this.rev = g(1, this.conv);
    this.revS = g(0.22, this.conv); this.sfx.connect(this.revS);
    this.dl = ctx.createDelay(2); this.dr = ctx.createDelay(2); this.del = g(1, this.dl); const fb = g(0.38), m = ctx.createChannelMerger(2), dlp = eq('highpass', 380, 0, 0.7, this.dl); this.dl.connect(this.dr); this.dr.connect(fb).connect(dlp); this.dl.connect(m, 0, 0); this.dr.connect(m, 0, 1); this.delOut = g(0.5, this.duckM); m.connect(this.delOut);
    this.st = { combo: 0, surge: 0 };
  }
  async initLimiter() { try { await this.ctx.audioWorklet.addModule(new URL('./limiter.worklet.js', import.meta.url)); const w = new AudioWorkletNode(this.ctx, 'gm-limiter', { outputChannelCount: [2] }); this.limIn.disconnect(); this.limIn.connect(w).connect(this.master); } catch { const c = this.ctx.createDynamicsCompressor(); c.threshold.value = -4; c.ratio.value = 20; c.attack.value = 0.001; c.release.value = 0.08; c.knee.value = 0; this.limIn.disconnect(); this.limIn.connect(c).connect(this.master); } }
  addSample(n, data) { if (n === 'ir' && this.ctx.sampleRate !== SR) { const q = SR / this.ctx.sampleRate; data = data.map((d) => { const o = new Float32Array(Math.floor((d.length - 1) / q)); for (let i = 0; i < o.length; i++) { const x = i * q, k = x | 0; o[i] = (d[k] + (d[k + 1] - d[k]) * (x - k)) * q; } return o; }); }
    const a = this.ctx.createBuffer(data.length, data[0].length, n === 'ir' ? this.ctx.sampleRate : SR); data.forEach((d, c) => a.copyToChannel(d, c)); if (n === 'ir') this.conv.buffer = a; else this.b[n] = a; }
  get ready() { return Object.keys(this.b).length >= Object.keys(RECIPES).length - 1; }
  has(group) { return Object.keys(RECIPES).every((n) => RECIPES[n][0] > group || n === 'ir' || this.b[n]); }

  /** Mid-band level 0..1 for the city lights. */
  mid() { if (!this.meter) return 0; this.meter.getByteFrequencyData(this.md); let a = 0; for (let i = 3; i < 40; i++) a += this.md[i]; return Math.min(1, Math.max(0, a / 37 / 255 * 1.5 - 0.25)); }
  setBpm(bpm) { this.beatDur = 60 / bpm; this.stretch = 140 / bpm; const t = this.ctx.currentTime; this.dl.delayTime.setValueAtTime(this.beatDur * 0.75, t); this.dr.delayTime.setValueAtTime(this.beatDur * 0.5, t); }
  setVolume(v) { this.vol = v; this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.02); }
  hit(name, t, { g = 1, rate = 1, pan = 0, bus = this.mus, dur = 0, rel = 0.03, off = 0, rev = 0, del = 0, atk = 0, loop = false } = {}) {
    const b = this.b[name]; if (!b) return null; t = Math.max(t, this.ctx.currentTime);
    const s = this.ctx.createBufferSource(), e = this.ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; s.loop = loop; e.gain.value = g; s.connect(e); let o = e;
    if (pan) { o = this.ctx.createStereoPanner(); o.pan.value = pan; e.connect(o); } o.connect(bus);
    if (rev) { const r = this.ctx.createGain(); r.gain.value = rev; o.connect(r).connect(this.rev); } if (del) { const r = this.ctx.createGain(); r.gain.value = del; o.connect(r).connect(this.del); }
    if (atk) { e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + atk); }
    s.start(t, off); if (dur) { e.gain.setValueAtTime(g, t + dur); e.gain.linearRampToValueAtTime(0, t + dur + rel); s.stop(t + dur + rel + 0.01); }
    this.live.add(s); s.onended = () => { this.live.delete(s); e.disconnect(); if (o !== e) o.disconnect(); }; return s;
  }
  duck(node, t, depth, rel) { const p = node.gain; t = Math.max(t, this.ctx.currentTime); p.setTargetAtTime(depth, t, 0.004); p.setTargetAtTime(1, t + 0.05, rel); }
  start(t0, kind, { endless = false } = {}) { this.kind = kind; this.endless = endless; this.t0 = t0; this.nextBar = -1; this.setBpm(FORMS[kind].bpm); this.cool = false; this.open(0.01); this.musicGate.gain.cancelScheduledValues(0); this.musicGate.gain.value = 1; for (const d of [this.duckB, this.duckM]) { d.gain.cancelScheduledValues(0); d.gain.value = 1; } }
  /** Schedule whole bars ahead of time. Returns when every bar starting before `until` (context time) is queued. */
  schedule(until) { while (this.t0 + this.nextBar * 4 * this.beatDur < until) { const s = this.nextBar < 0 ? null : sectionAt(this.kind, this.nextBar, this.endless), t = this.t0 + this.nextBar * 4 * this.beatDur; if (this.nextBar < 0) this.lead(t); else if (s) this.bar(s, t, this.nextBar); this.nextBar++; } }
  lead(t) { const B = this.beatDur; for (let i = 0; i < 4; i++) this.hit('bell', t + i * B, { g: 0.2, rate: semi(i === 3 ? 5 : 0), rev: 0.4, bus: this.mus }); }
  stopAll(fade = 0.4) { const t = this.ctx.currentTime, g = this.musicGate.gain; g.cancelScheduledValues(t); g.setTargetAtTime(0, t, fade / 3); const l = [...this.live]; setTimeout(() => l.forEach((s) => { try { s.stop(); } catch { /* ended */ } }), fade * 1000 + 250); this.kind = null; }

  /* --- adaptive state --- */
  setLayers(combo, surge) { const t = this.ctx.currentTime; if (Math.abs(combo - this.st.combo) > 0.02) { this.combo.gain.setTargetAtTime(combo, t, 0.5); this.st.combo = combo; } if (surge !== this.st.surge) { this.surgeL.gain.setTargetAtTime(surge, t, surge ? 0.08 : 0.9); this.st.surge = surge; } }
  muffle(f = 480) { const t = this.ctx.currentTime; for (const x of [this.f1, this.f2]) { x.frequency.cancelScheduledValues(t); x.frequency.setTargetAtTime(f, t, 0.03); } }
  open(sec = 1.4) { const t = this.ctx.currentTime; for (const x of [this.f1, this.f2]) { x.frequency.cancelScheduledValues(t); x.frequency.setValueAtTime(Math.max(60, x.frequency.value), t); x.frequency.exponentialRampToValueAtTime(20000, t + sec); } }
  stumbleFx() { this.muffle(420); const t = this.ctx.currentTime; for (const x of [this.f1, this.f2]) { x.frequency.setValueAtTime(430, t + 0.45); x.frequency.exponentialRampToValueAtTime(20000, t + 1.9); } }

  /* --- arrangement --- */
  bar(s, t0, abs) {
    const B = this.beatDur, at = (b) => t0 + b * B, k = s.bar, ch = (k >> 1) % 4, D = this.drums, h = (n, b, o) => this.hit(n, at(b), o), last = k === s.bars - 1;
    const kick = (b, g = 1) => { h('kick', b, { g, bus: D }); this.duck(this.duckB, at(b), 0.12, 0.055); this.duck(this.duckM, at(b), 0.35, 0.1); this.duck(this.sub, at(b), 0.25, 0.05); };
    const snare = (b, g = 1) => { h('snare', b, { g: g * 0.95, bus: D, rev: 0.05 }); this.duck(this.duckB, at(b), 0.2, 0.07); this.duck(this.duckM, at(b), 0.45, 0.12); };
    const hat = (b, g, p = 0, o = 0) => h(o ? 'hato' : 'hatc', b, { g: g * 0.42, pan: p, bus: D, rate: 1 + (abs * 7 + b * 13) % 5 * 0.012 });
    const sub = (m, b, d, g = 1) => h('sub', b, { g: g * 0.26, rate: semi(m - 29), bus: this.sub, dur: d * B * 0.94, rel: 0.03, atk: 0.006 });
    const pad = (g, o = {}) => { if (k % 2 === 0) h('pad' + ch + (this.kind === 'full' ? '' : 'L'), 0, { g, rev: 0.35, dur: 8 * B, rel: 1, ...o }); }, str = (g, o = {}) => { if (k % 2 === 0) h('str' + ch, 0, { g, rev: 0.4, dur: 8 * B, rel: 0.8, ...o }); };
    const arp = (g, bus, div = 4, oct = 0, acc = 0.5) => { for (let i = 0; i < 4 * div; i++) { const m = ARP[ch][(i * (div === 4 ? 3 : 1) + (k & 1) * 2) % 8]; h('pluck', i / div, { g: g * (i % 4 === 0 ? 1 : acc + 0.25 * ((i * 5) % 3) / 2), rate: semi(m - 65 + oct), pan: ((i % 4) - 1.5) * 0.45, bus, rev: 0.16, del: 0.22 }); } };
    this.trim.gain.setTargetAtTime({ intro: 0.62, build: 0.74, build2: 0.76, mid: 0.8, dawn: 0.7 }[s.name] ?? 1, Math.max(this.ctx.currentTime, t0 - 0.02), s.name.startsWith('drop') ? 0.004 : 0.5);
    const cr = (g = 0.5) => h('crash', 0, { g, bus: D, rev: 0.1 });
    if (this.cool) { pad(0.5); str(0.12); sub(ROOTS[ch], 0, 4, 0.55); for (const [b, m] of [[0, 72], [2.5, 75], [3, 79]]) h('bell', b, { g: 0.16, rate: semi(m - 72), rev: 0.6, del: 0.3 }); return; }
    const air = (n) => { // dead air: the whole score is cut for the last beat, then returns exactly on the drop
      const g = this.musicGate.gain; g.setTargetAtTime(0, at(n), 0.006); g.setValueAtTime(1, t0 + 4 * B - 0.004); };
    switch (s.name) {
      case 'intro': pad(0.62); if (k >= 2) sub(ROOTS[ch], 0, 3.8, 0.6); if (k === 0) h('boom', 0, { g: 0.5 }); if (k === 4) h('braam', 0, { g: 0.32, rev: 0.4 });
        for (const [b, m] of [[[0.5, 72], [2, 79]], [[1, 75], [3, 77]], [[0.5, 80], [2.5, 77]], [[1.5, 72], [3, 75]]][k % 4]) h('bell', b, { g: 0.3, rate: semi(m - 72), rev: 0.7, del: 0.4, pan: k & 1 ? 0.35 : -0.35 });
        if (k >= 4) { arp(0.16 + 0.05 * (k - 4), this.mus, 4); h('kick', 0, { g: 0.42, bus: D }); h('kick', 2, { g: 0.3, bus: D }); for (let i = 0; i < 8; i++) hat(i / 2 + 0.25, 0.25, i & 1 ? 0.4 : -0.4); } if (k === 6) h('riser', 0, { g: 0.12, rate: 2 }); break;
      case 'build': case 'build2': { const n = s.bars, u = (k + 1) / n; pad(0.62); str(0.16 + 0.24 * u); arp(0.32 + 0.32 * u, this.mus, 4, u > 0.7 ? 12 : 0); if (k < n - 1) sub(ROOTS[ch], 0, 4, 0.55 * (1.2 - u));
        if (k < n - 2) { kick(0, 0.7); kick(2, 0.6); for (let i = 0; i < 8; i++) hat(i / 2, 0.35, i & 1 ? 0.3 : -0.3); } if (k === n - 4) h('riser', 0, { g: 0.62, rate: 16 / 15 }); if (k === 0) { cr(0.35); h('braam', 0, { g: 0.42, rev: 0.3 }); }
        if (k >= n - 4) { const d = k >= n - 1 ? 0.25 : k >= n - 2 ? 0.5 : 1; for (let b = 0; b < (k === n - 1 ? 2.75 : 4); b += d) { const v = (k - n + 4 + b / 4) / 4; h('snare', b, { g: 0.14 + 0.3 * v, bus: D, rate: 1 + 0.25 * v, dur: 0.1, rel: 0.06 }); } }
        if (last) { h('rev', 0, { g: 0.7, rate: 4 / 3 }); for (let i = 0; i < 6; i++) h('tom', 2 + i / 6, { g: 0.4, bus: D, rate: semi(12 - i * 2), pan: (i - 2.5) / 4 }); air(3); } break; }
      case 'drop1': case 'drop2': { const two = s.name === 'drop2', ph = BASS[(k >> 1) % 4], first = k === 0, fill = k % 8 === 7;
        if (k % 8 === 0) { cr(0.62); h('boom', 0, { g: 0.55, bus: this.sub }); h('down', 0, { g: 0.32 }); }
        for (const b of KICKS[k % 4]) if (!fill || b < 2) kick(b, b ? 0.88 : 1); snare(2); if (k % 4 === 3) snare(3.75, 0.45);
        for (let i = 0; i < 16; i++) { const b = i / 4; if (i % 2 === 0) hat(b, i % 4 ? 0.75 : 0.42, 0.25 * (i & 2 ? 1 : -1)); else if ((k & 1) && i > 8) hat(b, 0.4, -0.35); } if (k % 4 === 1) for (let i = 0; i < 6; i++) hat(3 + i / 6, 0.3 + i * 0.07, (i - 3) / 6); hat(1.5, 0.55, 0.2, 1); hat(3.5, 0.5, -0.2, 1);
        for (let i = 0; i < 16; i++) if (i % 4 !== 0) this.hit('hatc', at(i / 4), { g: 0.16, rate: 1.35, pan: i & 1 ? 0.6 : -0.6, bus: this.combo });
        if (!two) { const o = (k & 1) * 4; for (const [b, n, g] of ph) if (b >= o && b < o + 4) { const L = LEN[n] || 1; h(n, b - o, { g: g * 0.78, bus: this.bass, dur: L * B * 0.98, rel: 0.012, rev: n[0] === 'm' ? 0.12 : 0.02 }); sub(SUBN[n], b - o, L, n[0] === 'm' ? 0.55 : 1); }
          if (k % 2 === 0) h('str' + ch, 0, { g: 0.16, rev: 0.4, dur: 8 * B, rel: 0.5 }); if (k === 0 || k === 8) h('braam', 0, { g: 0.36, rev: 0.2 }); arp(0.30, this.combo, 4, 12); }
        else { const c = 'c' + ch, d = 'd' + ch, r = ROOTS[ch]; h(c, 0, { g: 0.72, bus: this.bass, rev: 0.05 }); h(d, 2.5, { g: 0.72, bus: this.bass, rev: 0.05 }); if (k & 1) h(['mA', 'mB', 'mB', 'mA'][ch], 3.5, { g: 0.45, bus: this.bass }); else h(d, 3.5, { g: 0.6, bus: this.bass, dur: 0.5 * B }); if (k % 4 === 3) h('rA', 3, { g: 0.5, bus: this.bass }); sub(r, 0, 2); sub(r, 2.5, 1); sub(r + (k & 1 ? 12 : 0), 3.5, 0.5, 0.7);
          for (const [b, m, l] of MEL) if (b >= (k % 8) * 4 && b < (k % 8) * 4 + 4) { h('lead', b - (k % 8) * 4, { g: 0.31, rate: semi(m - 72 + (k >= 8 && k < 14 ? 0 : 0)), dur: l * B * 0.95, rel: 0.09, rev: 0.22, del: 0.28 }); if (k >= 8) h('lead', b - (k % 8) * 4, { g: 0.13, rate: semi(m - 84), dur: l * B * 0.95, rel: 0.09, rev: 0.2 }); }
          str(0.17); arp(0.32, this.combo, 4, 12); }
        for (let i = 0; i < 8; i++) this.hit('bell', at(i / 2), { g: 0.2, rate: semi(ARP[ch][(i * 3) % 8] - 72 + 24), pan: i & 1 ? 0.55 : -0.55, bus: this.surgeL, rev: 0.3, del: 0.3 });
        if (fill) { h('glitch', 3, { g: 0.7, bus: this.bass, rev: 0.12 }); if (!first) h('rev', 2, { g: 0.32, rate: 2 }); } break; }
      case 'mid': if (k === 0) { cr(0.45); h('braam', 0, { g: 0.42, rev: 0.3 }); h('down', 0, { g: 0.3 }); } pad(0.55); str(0.34 + 0.02 * k); arp(0.42, this.mus, 4); if (k % 2 === 0) h('reese', 0, { g: 0.22, rate: semi(ROOTS[ch] - 29), bus: this.bass, dur: 6.9 * B, rel: 0.2 }); sub(ROOTS[ch], 0, 3.9, 0.85); kick(0, 0.85); if (k & 1) kick(2.75, 0.6); snare(2, 0.7); for (let i = 0; i < 8; i++) hat(i / 2 + 0.0, i & 1 ? 0.6 : 0.3, i & 1 ? 0.3 : -0.3); for (let i = 1; i < 16; i += 2) this.hit('hatc', at(i / 4), { g: 0.13, rate: 1.3, pan: i % 4 === 1 ? 0.6 : -0.6, bus: this.combo }); if (k >= 4) for (const [b, m, l] of MEL) if (b >= (k % 8) * 4 && b < (k % 8) * 4 + 4) h('bell', b - (k % 8) * 4, { g: 0.3, rate: semi(m - 72), rev: 0.5, del: 0.35 }); break;
      case 'dawn': pad(0.72 - k * 0.04); str(0.3 - k * 0.02); sub(ROOTS[ch], 0, 3.9, 0.65); if (k === 0) { cr(0.4); h('boom', 0, { g: 0.5 }); } if (k < 6) { arp(0.24 - k * 0.03, this.mus, 2, 0, 0.8); h('kick', 0, { g: 0.5, bus: D }); h('soft', 2, { g: 0.4, bus: D, rev: 0.25 }); } for (const [b, m] of MEL) if (b >= k * 4 && b < k * 4 + 4) h('bell', b - k * 4, { g: 0.4 - k * 0.02, rate: semi(m - 72), rev: 0.7, del: 0.35 }); if (last) h('boom', 0, { g: 0.3 }); break;
      default: { // calm score: no drops, soft drums, open harmony
        const L = s.name === 'clift', G = s.name === 'cgroove' || L; pad(0.72); if (L) str(0.2, { atk: 0.7 }); sub(ROOTS[ch], 0, 2.6, 0.72); if (G) sub(ROOTS[ch], 3, 0.9, 0.55); if (G) { h('kick', 0, { g: 0.44, bus: D }); if (k & 1) h('kick', 2.5, { g: 0.3, bus: D }); h('soft', 2, { g: 0.55, bus: D, rev: 0.12 }); for (let i = 0; i < 8; i++) hat(i / 2 + (i & 1 ? 0.04 : 0), i & 1 ? 0.4 : 0.22, i & 1 ? 0.3 : -0.3); }
        if (G) { arp(0.26, this.mus, 2, 0, 0.8); arp(0.18, this.combo, 4, 12); } for (const [b, m] of MEL) if (b >= (k % 8) * 4 && b < (k % 8) * 4 + 4 && (L || b % 1 === 0)) h('bell', b - (k % 8) * 4, { g: 0.36, rate: semi(m - 72 - (L ? 0 : 12)), rev: 0.55, del: 0.3 }); }
    }
  }

  /* --- game sounds: tuned to F minor pentatonic, nudged to the next sixteenth when close --- */
  quant(max = 0.06) { const n = this.ctx.currentTime; if (!this.kind) return n; const q = this.beatDur / 4, x = Math.ceil((n - this.t0) / q) * q + this.t0; return x - n < max ? x : n; }
  orb(i, pan = 0, pair = false) { const P = [0, 3, 5, 7, 10], m = P[i % 5] + 12 * Math.min(1, Math.floor(i / 5) % 3) - 5 + 5; const t = this.quant(0.04), o = { g: 0.36, pan, bus: this.sfx, rate: semi(m - 5) }; this.hit('chime', t, o); if (pair) this.hit('chime', t, { ...o, g: 0.28, rate: semi(m + 2), pan: -pan }); }
  lane(dir, v = 1) { this.hit('lane', this.ctx.currentTime, { g: 0.42 * v, pan: dir * 0.55, bus: this.sfx }); this.hit('pluck', this.quant(0.05), { g: 0.34 * v, rate: semi(dir < 0 ? 0 : 7), pan: dir * 0.4, bus: this.sfx }); }
  both() { this.hit('pluck', this.quant(0.05), { g: 0.3, rate: semi(0), pan: -0.45, bus: this.sfx }); this.hit('pluck', this.quant(0.05), { g: 0.3, rate: semi(7), pan: 0.45, bus: this.sfx }); }
  one(n, g = 0.6, o = {}) { this.hit(n, this.ctx.currentTime, { g, bus: this.sfx, ...o }); }
  foot(t, side, g = 0.2) { this.hit('step' + (Math.random() * 3 | 0), t, { g, pan: side * 0.18, bus: this.sfx, rate: 0.92 + Math.random() * 0.16 }); }
  perfect(n) { this.hit('bell', this.quant(0.05), { g: 0.22, rate: semi([0, 3, 7, 12][n % 4] + 12), bus: this.sfx }); }
  trainPass(dir = 1, g = 0.5) { if (!this.b.train) return; const s = this.ctx.createChannelSplitter(2), m = this.ctx.createChannelMerger(2), o = this.ctx.createGain(); o.connect(s); s.connect(m, 0, dir > 0 ? 0 : 1); s.connect(m, 1, dir > 0 ? 1 : 0); m.connect(this.sfx); this.hit('train', this.ctx.currentTime, { g, bus: o }); }
  ambience(on) { if (on && !this.city && this.b.city) this.city = this.hit('city', this.ctx.currentTime, { g: 1, bus: this.amb, loop: true, atk: 1.5 }); else if (!on && this.city) { try { this.city.stop(); } catch { /* */ } this.city = null; } }
}

/** Offline mix of a whole form as an AudioBuffer (used by tests and for video soundtracks). Beat 0 is at `lead` seconds. */
export async function renderScore(kind = 'full', { combo = 0.7, surgeBars = [24, 28, 50, 54], bank = null } = {}) {
  const { render } = await import('./bank.js'), F = FORMS[kind], bd = 60 / F.bpm, lead = 4 * bd + 0.1, len = lead + totalBars(kind) * 4 * bd + 3;
  const ctx = new OfflineAudioContext(2, Math.ceil(len * 48000), 48000), m = new Music(ctx); await m.initLimiter(); m.master.gain.value = 1;
  for (const n of Object.keys(RECIPES)) { m.addSample(n, bank?.[n] || render(n)); if (!bank) await new Promise((r) => setTimeout(r)); }
  m.start(lead, kind); m.ambience(true); m.combo.gain.value = combo; for (let i = 0; i < surgeBars.length; i += 2) { m.surgeL.gain.setTargetAtTime(1, lead + surgeBars[i] * 4 * bd, 0.08); m.surgeL.gain.setTargetAtTime(0, lead + surgeBars[i + 1] * 4 * bd, 0.9); }
  m.schedule(lead); for (let i = 0; i < totalBars(kind); i++) { const t = lead + (i - 0.5) * 4 * bd; ctx.suspend(t).then(() => { m.schedule(Math.min(lead + totalBars(kind) * 4 * bd - 0.01, t + 4 * bd)); ctx.resume(); }); } // one bar at a time, as in the game
  const b = await ctx.startRendering(); b.lead = lead; return b;
}
export function toWav(b) { const n = b.length, L = b.getChannelData(0), R = b.getChannelData(1), v = new DataView(new ArrayBuffer(44 + n * 4)), S = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); }; S(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); S(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, b.sampleRate, true); v.setUint32(28, b.sampleRate * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); S(36, 'data'); v.setUint32(40, n * 4, true); for (let i = 0; i < n; i++) { v.setInt16(44 + i * 4, Math.max(-1, Math.min(1, L[i])) * 32767, true); v.setInt16(46 + i * 4, Math.max(-1, Math.min(1, R[i])) * 32767, true); } return new Blob([v.buffer], { type: 'audio/wav' }); }
