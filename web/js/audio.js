// Optional ambience, generated in the browser. Off until the visitor asks for it.
export function createAudio() {
  let c, master, lp, sea, on = false, next = 0;
  const CH = [[146.83, 220, 329.63, 440], [123.47, 185, 293.66, 440], [98, 196, 293.66, 493.88], [110, 220, 277.18, 415.3]];
  function init() {
    c = new (window.AudioContext || window.webkitAudioContext)(); master = c.createGain(); master.gain.value = 0; const cp = c.createDynamicsCompressor(); master.connect(cp).connect(c.destination);
    lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 620; const d = c.createDelay(2), f = c.createGain(); d.delayTime.value = .71; f.gain.value = .42; lp.connect(master); lp.connect(d); d.connect(f).connect(d); d.connect(master);
    const b = c.createBuffer(1, c.sampleRate * 6, c.sampleRate), x = b.getChannelData(0); let l = 0; for (let i = 0; i < x.length; i++) { l = (l + .02 * (Math.random() * 2 - 1)) / 1.02; x[i] = l * 3.2 * Math.min(1, i / 9000, (x.length - i) / 9000); }
    const s = c.createBufferSource(); s.buffer = b; s.loop = true; sea = c.createGain(); sea.gain.value = .16; const o = c.createOscillator(), og = c.createGain(); o.frequency.value = .09; og.gain.value = .07; o.connect(og).connect(sea.gain); o.start(); s.connect(sea).connect(master); s.start(); next = c.currentTime + .1;
  }
  function chord(t, k) { CH[k].forEach((f, i) => [-3, 3].forEach(dt => { const o = c.createOscillator(), g = c.createGain(); o.type = i ? 'sine' : 'triangle'; o.frequency.value = f; o.detune.value = dt + i; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.045 / (1 + i * .3), t + 3.5); g.gain.linearRampToValueAtTime(0, t + 10.5); o.connect(g).connect(lp); o.start(t); o.stop(t + 11); })); }
  function bell(lane = 0, v = .07) { if (!on || !c) return; const t = c.currentTime, f = [440, 554.37, 659.25, 880][lane]; [1, 2.01].forEach((m, i) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v / (1 + i * 3), t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + 1.4); o.connect(g).connect(lp); g.connect(master); o.start(t); o.stop(t + 1.5); }); }
  let k = 0; setInterval(() => { if (on && c.currentTime > next - 1) { chord(next, k++ % 4); next += 8.57; } }, 400);
  return { get on() { return on; }, toggle() { if (!c) init(); on = !on; c.resume(); if (on) next = Math.max(next, c.currentTime + .05); master.gain.cancelScheduledValues(c.currentTime); master.gain.setTargetAtTime(on ? .8 : 0, c.currentTime, on ? 1.2 : .25); return on; }, bell, bright(x) { if (c) lp.frequency.setTargetAtTime(480 + x * 1700, c.currentTime, .8); }, hidden(h) { if (c && on) h ? c.suspend() : c.resume(); } };
}
