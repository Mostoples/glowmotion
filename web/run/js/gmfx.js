/* GlowMotion FX: one feedback engine for site, game and app. No dependencies, no assets.
   Levels: 'full' (default), 'calm' (soft sound, no shake/wiggle/particles), 'off'.
   Safety: feedback uses motion, colour and sound, never full-screen flashes; shake is short, capped and rate limited. */
const KEY = 'gm.fx', mq = matchMedia('(prefers-reduced-motion: reduce)');
let level = 'full', sound = true, ctx, master, wet, last = 0, trauma = 0, raf = 0, cam = null, camCb = null, cv, g, parts = [], dpr = 1;
try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); level = s.level || (mq.matches ? 'calm' : 'full'); sound = s.sound !== false; } catch { }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ level, sound })); } catch { } };
const moving = () => level === 'full' && !mq.matches;
const COL = ['#4FE3FF', '#7C5CFF', '#FF4FA3', '#FFC24B'];

function audio() {
  if (!sound || level === 'off') return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    ctx = new AC(); master = ctx.createGain(); const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -14; lim.ratio.value = 12; lim.attack.value = .002; master.connect(lim).connect(ctx.destination);
    const n = ctx.sampleRate * .9 | 0, ir = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2; }
    const cv = ctx.createConvolver(); cv.buffer = ir; wet = ctx.createGain(); wet.gain.value = .22; wet.connect(cv).connect(master);
  }
  if (ctx.state === 'suspended') ctx.resume();
  master.gain.value = level === 'calm' ? .16 : .5; return ctx;
}
function env(t, a, d, v, pan = 0) {
  const e = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain(); if (p.pan) p.pan.value = pan;
  e.gain.setValueAtTime(.0001, t); e.gain.exponentialRampToValueAtTime(v, t + a); e.gain.exponentialRampToValueAtTime(.0001, t + a + d);
  e.connect(p); p.connect(master); p.connect(wet); return e;
}
function tone(f0, f1, dur, v, type = 'sine', at = 0, pan = 0) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  o.connect(env(t, .004, dur, v, pan)); o.start(t); o.stop(t + dur + .06);
}
function noise(f0, f1, dur, v, q = 1, at = 0, pan = 0) {
  const t = ctx.currentTime + at, n = ctx.sampleRate * (dur + .05) | 0, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = b; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  s.connect(f).connect(env(t, .003, dur, v, pan)); s.start(t);
}
let step = 0; const PENTA = [0, 3, 5, 7, 10, 12, 10, 7];
const SND = {
  tap(p) { const k = 2 ** (PENTA[step++ % 8] / 12); noise(5200, 2400, .03, .35, 1.2, 0, p); tone(520 * k, 780 * k, .09, .32, 'triangle', 0, p); tone(1040 * k, 1560 * k, .16, .09, 'sine', .015, p); tone(110, 55, .09, .4); },
  nav(p) { noise(500, 5200, .17, .22, 2.2, 0, p); tone(294, 587, .16, .2, 'triangle', 0, p); tone(880, 1175, .2, .1, 'sine', .07, p); tone(90, 48, .14, .45); },
  on(p) { tone(440, 660, .08, .28, 'triangle', 0, p); tone(660, 990, .14, .24, 'triangle', .07, p); },
  off(p) { tone(660, 440, .08, .24, 'triangle', 0, p); tone(440, 294, .14, .22, 'triangle', .07, p); },
  open(p) { noise(240, 6200, .3, .2, 1.6, 0, p); tone(147, 588, .3, .18, 'sawtooth', 0, p); tone(73, 40, .3, .5); },
  close(p) { noise(5200, 260, .22, .16, 1.6, 0, p); tone(588, 196, .2, .16, 'triangle', 0, p); },
  success() { [0, 4, 7, 12, 16].forEach((n, i) => tone(523 * 2 ** (n / 12), 525 * 2 ** (n / 12), .32, .2, 'triangle', i * .06, (i - 2) * .25)); tone(65, 40, .5, .5); },
  impact() { tone(150, 32, .55, .95); noise(3400, 160, .32, .5, .7); tone(98, 96, .7, .16, 'sawtooth', .01); tone(147, 146, .6, .1, 'sawtooth', .02); },
  hover(p) { tone(1900, 2300, .03, .035, 'sine', 0, p); },
};
export function play(name, pan = 0) { if (!SND[name] || !audio()) return; try { SND[name](Math.max(-.7, Math.min(.7, pan))); } catch { } }

/* camera: trauma model, squared falloff. Target is a DOM node (CSS vars) and/or a callback for a three.js camera. */
export function camera(node, cb) { cam = node || null; camCb = cb || null; }
export function shake(amount = .4) { if (!moving()) return; const t = performance.now(); if (t - last < 90) return; last = t; trauma = Math.min(.85, trauma + amount); go(); }
export function wiggle(el, k = 1) {
  if (!el || !moving() || !el.animate) return; const r = k * 3.2;
  el.animate([{ transform: 'rotate(0) scale(1)' }, { transform: `rotate(${-r}deg) scale(${1 + .05 * k})` }, { transform: `rotate(${r * .8}deg) scale(${1 + .04 * k})` }, { transform: `rotate(${-r * .45}deg) scale(1.02)` }, { transform: `rotate(${r * .2}deg)` }, { transform: 'rotate(0) scale(1)' }], { duration: 430, easing: 'cubic-bezier(.2,.8,.3,1)', composite: 'add' });
}
export function burst(x, y, power = 1) {
  if (level === 'off') return; layer(); const m = moving();
  parts.push({ k: 'ring', x, y, t: 0, d: m ? .55 : .4, r: (m ? 130 : 46) * power, c: COL[step % 4] });
  if (m) { parts.push({ k: 'hex', x, y, t: -.05, d: .5, r: 74 * power, c: COL[(step + 1) % 4] });
    for (let i = 0, n = Math.min(26, 13 * power | 0); i < n && parts.length < 160; i++) { const a = Math.random() * 6.283, s = (170 + Math.random() * 380) * power; parts.push({ k: 'p', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, d: .35 + Math.random() * .35, c: COL[i % 4], w: 1.5 + Math.random() * 2 }); } }
  go();
}
function layer() {
  if (cv) return; cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true'); cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:2147483000'; document.body.append(cv); g = cv.getContext('2d');
  const fit = () => { dpr = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; }; fit(); addEventListener('resize', fit);
}
let prev = 0; function go() { if (!raf) { prev = performance.now(); raf = requestAnimationFrame(tick); } }
function tick(now) {
  const dt = Math.max(0, Math.min(.05, (now - prev) / 1000)); prev = now; trauma = Math.max(0, trauma - dt * 1.9);
  const s = moving() ? trauma * trauma : 0, w = now / 1000, x = s * 26 * Math.sin(w * 47) * Math.cos(w * 19), y = s * 22 * Math.sin(w * 53 + 1.3), r = s * 2.2 * Math.sin(w * 41 + 2);
  if (cam) cam.style.transform = s > .0004 ? `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) rotate(${r.toFixed(3)}deg)` : '';
  if (camCb) camCb(s > .0004 ? { x: x / 26, y: y / 22, r: r / 2.2 } : { x: 0, y: 0, r: 0 });
  if (g) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight); g.globalCompositeOperation = 'lighter';
    parts = parts.filter(p => (p.t += dt) < p.d);
    for (const p of parts) { if (p.t < 0) continue; const k = p.t / p.d, e = 1 - (1 - k) ** 3; g.strokeStyle = p.c; g.globalAlpha = (1 - k) * .75;
      if (p.k === 'p') { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .93; p.vy *= .93; g.lineWidth = p.w; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * .035, p.y - p.vy * .035); g.stroke(); }
      else { g.lineWidth = 3.5 * (1 - k) + .5; g.beginPath(); if (p.k === 'ring') g.arc(p.x, p.y, 6 + p.r * e, 0, 6.283); else for (let i = 0; i < 7; i++) { const a = i * 1.0472 + k * 1.2, R = 6 + p.r * e; g[i ? 'lineTo' : 'moveTo'](p.x + Math.cos(a) * R, p.y + Math.sin(a) * R); } g.stroke(); } }
    g.globalAlpha = 1;
  }
  if (parts.length || trauma > 0) raf = requestAnimationFrame(tick); else { raf = 0; if (cam) cam.style.transform = ''; }
}
export function hit(el, kind = 'tap', ev) {   // full feedback for one interaction
  const b = el?.getBoundingClientRect?.(), x = ev?.clientX || (b ? b.x + b.width / 2 : innerWidth / 2), y = ev?.clientY || (b ? b.y + b.height / 2 : innerHeight / 2), big = kind === 'impact' || kind === 'success';
  play(kind, x / innerWidth * 1.2 - .6); burst(x, y, big ? 1.7 : kind === 'nav' || kind === 'open' ? 1.2 : 1); wiggle(el, big ? 1.4 : 1);
  shake({ impact: .8, success: .62, open: .52, nav: .46 }[kind] ?? .34); if (level === 'full' && navigator.vibrate) try { navigator.vibrate(big ? [18, 30, 28] : 9); } catch { }
}
/* every click: data-fx="impact|nav|open|close|success|on|off|none" overrides the guess */
export function bind(root = document, sel = 'a[href],button,[role=button],[role=tab],[role=switch],input[type=checkbox],input[type=radio],summary,label.fx') {
  root.addEventListener('click', e => { const el = e.target.closest?.(sel); if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true') return; let k = el.dataset.fx; if (k === 'none') return;
    if (!k) { const on = el.getAttribute('aria-checked') ?? (el.type === 'checkbox' ? String(!el.checked) : null); k = el.getAttribute('role') === 'tab' || el.closest('nav') ? 'nav' : on !== null ? (on === 'true' ? 'off' : 'on') : 'tap'; } hit(el, k, e); }, true);
  if (matchMedia('(hover:hover)').matches) root.addEventListener('pointerover', e => { const el = e.target.closest?.(sel); if (el && el.dataset.fx !== 'none' && !el.contains(e.relatedTarget) && ctx?.state === 'running' && level === 'full') play('hover', e.clientX / innerWidth * 1.2 - .6); });
}
export const fx = { get level() { return level; }, get sound() { return sound; }, setLevel(l) { level = l; if (l !== 'full') { trauma = 0; } save(); dispatchEvent(new CustomEvent('gmfx', { detail: { level, sound } })); }, setSound(s) { sound = !!s; save(); dispatchEvent(new CustomEvent('gmfx', { detail: { level, sound } })); } };
