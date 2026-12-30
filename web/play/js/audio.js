// WebAudio synthesis. Every sound is generated here; no samples. Works with OfflineAudioContext too.
import { SONGS, sectionAt, degToMidi, leadAt } from './songs.js';
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

export class Synth {
  constructor(ctx, { calm = false } = {}) {
    this.ctx = ctx; this.calm = calm;
    const g = (v, to) => { const n = ctx.createGain(); n.gain.value = v; if (to) n.connect(to); return n; };
    this.master = g(0.8);
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 3; comp.attack.value = 0.006; comp.release.value = 0.18; comp.knee.value = 12;
    this.tone = ctx.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = 18000; this.tone.Q.value = 0.3;
    this.tone.connect(comp); comp.connect(this.master); this.master.connect(ctx.destination);
    this.music = g(0.85, this.tone); this.sfx = g(0.7, this.tone);
    this.duck = g(1, this.music); this.drums = g(1, this.music);
    const len = ctx.sampleRate * 2.6, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { const k = i / len; lp += (rnd() - lp) * (0.75 - 0.6 * k); d[i] = lp * (1 - k) ** 2.8; } }
    const rev = ctx.createConvolver(); rev.buffer = ir; const rg = g(0.55, this.music); rev.connect(rg);
    this.rev = g(1); this.rev.connect(rev);
    this.dly = g(1); const d = ctx.createDelay(1.5), fb = g(0.36), df = ctx.createBiquadFilter(); df.type = 'lowpass'; df.frequency.value = 2600;
    this.dly.connect(d); d.connect(df); df.connect(fb); fb.connect(d); df.connect(g(0.4, this.music)); this.delay = d; d.delayTime.value = 0.4;
    const nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = rnd();
    this.noiseBuf = nb;
    this.setCalm(calm);
  }
  setCalm(c) { this.calm = c; this.tone.frequency.cancelScheduledValues(0); this.tone.frequency.value = c ? 3800 : 18000; this.sfx.gain.value = c ? 0.45 : 0.7; this.drums.gain.value = c ? 0.5 : 1; }
  setVolume(v) { this.vol = v; this.master.gain.value = this.muted ? 0 : v * v * 1.1; }
  setMuted(m) { this.muted = m; this.setVolume(this.vol ?? 0.8); }
  fadeMusic(v, t = this.ctx.currentTime, d = 0.6) { const p = this.music.gain; p.cancelScheduledValues(t); p.setTargetAtTime(v * 0.85, t, d / 3); }

  env(t, a, peak, d, to, sends = {}) {
    const n = this.ctx.createGain(); const p = n.gain;
    p.setValueAtTime(0.0001, t); p.linearRampToValueAtTime(peak, t + a); p.setTargetAtTime(0.0001, t + a, d / 4);
    n.connect(to); for (const k in sends) { const s = this.ctx.createGain(); s.gain.value = sends[k]; n.connect(s); s.connect(this[k]); }
    return n;
  }
  osc(type, f, t, stop, to, det = 0) { const o = this.ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det; o.connect(to); o.start(t); o.stop(stop); return o; }
  noise(t, d, type, f, q, peak, to, sends, a = 0.001) {
    const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf; const fl = this.ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    s.connect(fl); fl.connect(this.env(t, a, peak, d, to, sends)); s.start(t, (t * 7.3) % 0.4); s.stop(t + d + a + 0.1); return fl;
  }
  kick(t, v = 1) { const o = this.osc('sine', 120, t, t + 0.4, this.env(t, 0.002, 0.85 * v, 0.3, this.drums)); o.frequency.setValueAtTime(135, t); o.frequency.exponentialRampToValueAtTime(46, t + 0.1); }
  snare(t, v = 1, soft) {
    this.noise(t, soft ? 0.12 : 0.18, 'bandpass', soft ? 2400 : 1900, 0.7, 0.42 * v, this.drums, { rev: 0.25 });
    if (!soft) this.osc('triangle', 190, t, t + 0.15, this.env(t, 0.001, 0.25 * v, 0.1, this.drums));
  }
  hat(t, v = 1, d = 0.05) { this.noise(t, d, 'highpass', 8200, 0.6, 0.13 * v, this.drums); }
  bass(m, t, d, v = 1, kind = 'soft') {
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = kind === 'funk' ? 5 : 1;
    f.frequency.setValueAtTime(kind === 'soft' ? 420 : 900, t); f.frequency.setTargetAtTime(kind === 'soft' ? 260 : 220, t, 0.08);
    f.connect(this.env(t, 0.008, 0.42 * v, d * 1.3, this.duck));
    this.osc(kind === 'soft' ? 'triangle' : 'sawtooth', hz(m), t, t + d * 1.6 + 0.1, f); this.osc('sine', hz(m), t, t + d * 1.6 + 0.1, f);
  }
  pad(ms, t, d, v = 1) {
    const e = this.ctx.createGain(); e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(0.055 * v, t + d * 0.3); e.gain.setValueAtTime(0.055 * v, t + d * 0.8); e.gain.linearRampToValueAtTime(0.0001, t + d * 1.25);
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(700, t); f.frequency.linearRampToValueAtTime(1500, t + d * 0.6); f.frequency.linearRampToValueAtTime(700, t + d * 1.2);
    f.connect(e); e.connect(this.duck); const s = this.ctx.createGain(); s.gain.value = 0.7; e.connect(s); s.connect(this.rev);
    for (const m of ms) for (const det of [-7, 6]) this.osc('sawtooth', hz(m), t, t + d * 1.3, f, det);
  }
  pluck(m, t, v = 1, sends = { rev: 0.25, dly: 0.35 }) {
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 2; f.frequency.setValueAtTime(3600, t); f.frequency.setTargetAtTime(700, t, 0.07);
    f.connect(this.env(t, 0.003, 0.13 * v, 0.32, this.duck, sends)); this.osc('sawtooth', hz(m), t, t + 0.5, f, -5); this.osc('square', hz(m), t, t + 0.5, f, 5);
  }
  bell(m, t, d = 1.4, v = 1, to = this.music, sends = { rev: 0.5, dly: 0.25 }) {
    const c = this.osc('sine', hz(m), t, t + d + 0.1, this.env(t, 0.004, 0.2 * v, d, to, sends));
    const mg = this.ctx.createGain(); mg.gain.setValueAtTime(hz(m) * 1.6, t); mg.gain.setTargetAtTime(1, t, 0.12); this.osc('sine', hz(m) * 3.01, t, t + d, mg); mg.connect(c.frequency);
    this.osc('sine', hz(m) * 2, t, t + d, this.env(t, 0.004, 0.045 * v, d * 0.6, to, { rev: 0.4 }));
  }
  keys(m, t, d = 0.5, v = 1) {
    const c = this.osc('sine', hz(m), t, t + d + 0.4, this.env(t, 0.004, 0.2 * v, d + 0.35, this.music, { rev: 0.3, dly: 0.2 }));
    const mg = this.ctx.createGain(); mg.gain.setValueAtTime(hz(m) * 1.3, t); mg.gain.setTargetAtTime(hz(m) * 0.25, t, 0.1); this.osc('sine', hz(m), t, t + d + 0.4, mg); mg.connect(c.frequency);
  }

  /** Schedule one 16th step of a song at audio time t. sp = seconds per 16th. */
  step(song, step, t, sp) {
    const bar = Math.floor(step / 16), s = step % 16, sec = sectionAt(song, bar); if (!sec) return;
    const on = (k) => sec.on.includes(k), ch = song.prog[bar % song.prog.length];
    if (song.swing && s % 2) t += sp * song.swing;
    if (s === 0) this.delay.delayTime.setTargetAtTime(sp * 3, t, 0.05);
    const soft = song.kit === 'soft', lastBar = bar === sec.start + sec.bars - 1;
    if (on('kick') && song.kick.includes(s)) {
      this.kick(t, soft ? 0.55 : 0.95);
      if (song.duck) { const p = this.duck.gain; p.setTargetAtTime(0.45, t, 0.008); p.setTargetAtTime(1, t + 0.07, 0.07); }
    }
    if (on('snare') && song.snare.includes(s)) this.snare(t, soft ? 0.45 : 0.8, soft);
    if (on('snare') && lastBar && !soft && s >= 13) this.snare(t, 0.25 + (s - 13) * 0.12);
    if (on('hat') && song.hat.includes(s)) this.hat(t, s % 4 === 2 ? 1 : 0.55, song.kit === 'dance' ? 0.12 : 0.05);
    if (on('bass')) for (const [bs, deg, len] of song.bass) if (bs === s) this.bass(degToMidi(song, ch + (deg === 7 ? 7 : deg), -2), t, len * sp, 0.9, song.kit);
    if (on('pad') && s === 0) this.pad([ch, ch + 2, ch + 4, ch + 6].map((d) => degToMidi(song, d, -1)), t, sp * 16, song.kit === 'dance' ? 1.1 : 1);
    if (on('arp') && song.arp.includes(s)) { const d = [0, 2, 4, 7, 6, 4, 2, 4][song.arp.indexOf(s) % 8]; soft ? this.bell(degToMidi(song, ch + d, 0), t, 0.5, 0.22) : this.pluck(degToMidi(song, ch + d, 0), t, 0.5); }
    if (on('stab') && song.stab?.includes(s)) for (const d of [2, 4, 6]) this.pluck(degToMidi(song, ch + d, 0), t, 0.36, { rev: 0.2 });
    for (const [, deg, len] of leadAt(song, step)) {
      const m = degToMidi(song, deg, song.leadVoice === 'keys' ? 1 : song.leadVoice === 'pluck' ? 0 : 0);
      if (song.leadVoice === 'bell') this.bell(m, t, 1.5, 0.8);
      else if (song.leadVoice === 'keys') this.keys(m, t, len * sp, 0.95);
      else { this.pluck(m, t, 1.15); this.bell(m, t, 0.6, 0.4); }
    }
  }
  /* feedback sounds */
  hit(song, deg, verdict) {
    const t = this.ctx.currentTime + 0.002, v = { perfect: 0.75, great: 0.55, good: 0.38 }[verdict];
    this.bell(degToMidi(song, deg, song.leadVoice === 'keys' ? 2 : 1), t, 0.55, v, this.sfx, { rev: 0.2 });
    this.noise(t, 0.05, 'highpass', 6000, 0.5, 0.09 * v, this.sfx);
  }
  whoosh() { const t = this.ctx.currentTime; const f = this.noise(t, 0.16, 'bandpass', 700, 1.2, 0.1, this.sfx, {}, 0.04); f.frequency.linearRampToValueAtTime(1500, t + 0.12); }
  /** sub-bass thump under a hit; k 0..1. Sits below the music (no click), so the beat stays clear. */
  thump(k = 0.3) {
    if (this.calm) return; const t = this.ctx.currentTime + 0.002, d = 0.16 + 0.3 * k;
    const o = this.osc('sine', 74, t, t + d + 0.2, this.env(t, 0.006, 0.2 + 0.5 * k, d * 1.6, this.sfx)); o.frequency.exponentialRampToValueAtTime(36, t + d);
  }
  /** combo milestone: thump, air sweep and a chord in the song's key */
  milestone(song, k) {
    const t = this.ctx.currentTime + 0.002; this.thump(k);
    if (!this.calm) { const f = this.noise(t, 0.5, 'bandpass', 380, 1.1, 0.16 + 0.12 * k, this.sfx, { rev: 0.5 }, 0.02); f.frequency.exponentialRampToValueAtTime(3600, t + 0.45); }
    [0, 2, 4, 7].forEach((d, i) => this.bell(degToMidi(song, d, 1), t + i * 0.05, 0.9, 0.4 * (this.calm ? 0.5 : 1), this.sfx));
  }
  /** a miss only muffles the music for a moment */
  dip() { if (this.calm) return; const f = this.tone.frequency, t = this.ctx.currentTime; f.cancelScheduledValues(t); f.setTargetAtTime(900, t, 0.02); f.setTargetAtTime(18000, t + 0.16, 0.12); }
  tick(t, hi) { this.osc('sine', hi ? 1320 : 990, t, t + 0.12, this.env(t, 0.002, 0.28, 0.09, this.sfx)); }
  ui() { this.bell(81, this.ctx.currentTime, 0.25, 0.3, this.sfx, {}); }
  breath() { const t = this.ctx.currentTime + 0.05; this.pad([50, 57, 62, 66], t, 5, 2.2); }
}

/** Render a whole track to a WAV Blob (used for video soundtracks). */
export async function renderTrack(id, rate = 48000) {
  const song = SONGS[id], ctx = new OfflineAudioContext(2, Math.ceil(rate * (song.seconds + 3.5)), rate), sy = new Synth(ctx), sp = 15 / song.bpm;
  for (let i = 0; i < song.beats * 4; i++) sy.step(song, i, 0.05 + i * sp, sp);
  const buf = await ctx.startRendering(), L = buf.getChannelData(0), R = buf.getChannelData(1), out = new DataView(new ArrayBuffer(44 + L.length * 4));
  const str = (o, s) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); out.setUint32(4, 36 + L.length * 4, true); str(8, 'WAVEfmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 2, true);
  out.setUint32(24, rate, true); out.setUint32(28, rate * 4, true); out.setUint16(32, 4, true); out.setUint16(34, 16, true); str(36, 'data'); out.setUint32(40, L.length * 4, true);
  for (let i = 0; i < L.length; i++) { out.setInt16(44 + i * 4, Math.max(-1, Math.min(1, L[i])) * 32767, true); out.setInt16(46 + i * 4, Math.max(-1, Math.min(1, R[i])) * 32767, true); }
  return new Blob([out], { type: 'audio/wav' });
}
