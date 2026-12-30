// App-side effects built on the shared engine (gmfx.js). Decides what is loud, what is quiet, and draws the app's own extras.
import { fx, bind, camera, wiggle, play, hit, burst } from './gmfx.js';
import { S, save, isDemo, isPreview, Q } from './store.js';
export { fx, play, hit, burst };
const mq = matchMedia('(prefers-reduced-motion: reduce)'), CTL = 'a[href],button,[role=button],[role=switch],[role=radio]';
export const ON = !isDemo && (!isPreview || Q.has('fx'));        // the tour and the exported shots stay exactly as they were
export const full = () => ON && fx.level === 'full' && !mq.matches && !S.settings.motion;

/* Silent and still: help, reaching out, consent choices and anything about medicine. Checked before every click. */
const QUIET = '[data-quiet],[data-quiet] *,.crisis *,.hf *,#reach,#ro,#tempo,#hts,#pause,[data-k],#cs,[data-lvl],[data-mute],[data-fxl],[data-a=reach],[data-a=help],[data-a=tempo],[data-q="3"],a[href^="tel:"]';
const KIND = [['#scorecard,#checkin,#settings,#simchip,[data-m],#del,#abt', 'open'], ['[data-close]', 'close'], ['#start', 'impact']];
export function start(app, isQuiet) {
  if (!ON) return; const quiet = (el) => el.matches(QUIET) || isQuiet(el);
  addEventListener('click', (e) => {
    const el = e.target.closest?.(CTL); if (!el) return; const k = quiet(el) ? 'none' : KIND.find(([s]) => el.matches(s))?.[1];
    if (k) el.dataset.fx = k; else delete el.dataset.fx;
  }, true);
  addEventListener('pointerover', (e) => { const el = e.target.closest?.(CTL); if (el && quiet(el)) e.stopPropagation(); }, true);   // no hover tick on quiet controls
  bind(document); camera(app.querySelector('#main'));
  // Wide rows would swing too far at the engine's default, so they get a smaller wiggle and their text stays readable.
  document.addEventListener('click', (e) => { const el = e.target.closest?.(CTL); if (!el || el.dataset.fx === 'none' || el.offsetWidth < 150 || !full()) return; el.getAnimations().filter((a) => !a.animationName && !a.transitionProperty).forEach((a) => a.cancel()); wiggle(el, 60 / el.offsetWidth); }, true);
}

/* One choice for site, game and app: gm.fx. The app's Calm mode follows it. */
export function adopt() {
  if (!ON) return; let s = null; try { s = JSON.parse(localStorage.getItem('gm.fx')); } catch {}
  if (s?.level) { if (s.level !== fx.level) fx.setLevel(s.level); if ((s.sound !== false) !== fx.sound) fx.setSound(s.sound !== false); S.settings.calm = s.level !== 'full'; if (!S.settings.calm && !mq.matches) S.settings.motion = false; }
  else if (S.settings.calm || S.settings.motion || mq.matches) { S.settings.calm = true; if (fx.level === 'full') fx.setLevel('calm'); }
}
export function setLevel(l) { S.settings.calm = l !== 'full'; if (l === 'full' && !mq.matches) S.settings.motion = false; save(); if (ON) fx.setLevel(l); }
export function forget() { if (ON) { fx.setLevel(mq.matches ? 'calm' : 'full'); fx.setSound(true); } try { localStorage.removeItem('gm.fx'); } catch {} }

/* Numbers settle into place in under half a second, starting close to the real value, with a holographic sweep. */
export function countUp(root) {
  if (!full()) return;
  root.querySelectorAll('.cn').forEach((n) => {
    const end = +n.dataset.v, dp = (n.dataset.v.split('.')[1] || '').length, from = end - Math.max(1, Math.round(end * .12)), t0 = performance.now(); n.classList.add('holo');
    const f = (t) => { const k = Math.min(1, Math.max(0, (t - t0) / 420)), v = (from + (end - from) * (1 - (1 - k) ** 3)).toFixed(dp); n.firstChild.data = v; n.dataset.h = v; if (k < 1 && n.isConnected) requestAnimationFrame(f); };
    n.dataset.h = n.dataset.v; requestAnimationFrame(f); setTimeout(() => n.classList.remove('holo'), 1000);
  });
}
/* Droplets thrown by the light blob when it lands on a tab. */
export function splash(nav, x, y) {
  if (!full()) return;
  for (let i = 0; i < 6; i++) { const d = document.createElement('i'), a = -Math.PI * (.12 + i * .152), r = 30 + (i * 37 % 23); d.className = 'drop'; d.style.cssText = `left:${x}px;top:${y}px`; nav.append(d);
    d.animate([{ transform: 'translate(-50%,-50%) scale(1.1)', opacity: .85 }, { transform: `translate(calc(-50% + ${Math.cos(a) * r}px),calc(-50% + ${Math.sin(a) * r}px)) scale(.7)`, opacity: .8, offset: .45 }, { transform: `translate(calc(-50% + ${Math.cos(a) * r * 1.25}px),calc(-50% + ${Math.sin(a) * r * .4}px)) scale(.1)`, opacity: 0 }], { duration: 560, delay: 130, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'both' }).onfinish = () => d.remove(); }
}
/* Warp into the game: streaks on a darkening field. It only ever gets darker overall, so it cannot flash. */
export function warp(app, cols, done) {
  if (!full()) return done();
  const c = document.createElement('canvas'), w = app.clientWidth, h = app.clientHeight, dpr = Math.min(2, devicePixelRatio || 1); c.className = 'warp'; c.width = w * dpr; c.height = h * dpr; app.append(c);
  const g = c.getContext('2d'), t0 = performance.now(), D = 720, R = Math.hypot(w, h) / 2, P = Array.from({ length: 90 }, (_, i) => ({ a: i * 2.39996, r: .08 + (i * 61 % 97) / 97 * .9, c: `rgb(${cols[i % 3].map((v) => Math.round(v * 255))})` })); let over = false;
  const fin = () => { if (!over) { over = true; done(); } }; setTimeout(fin, D + 250);
  const f = (t) => { const k = Math.min(1, Math.max(0, (t - t0) / D)), e = k * k; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h); g.globalAlpha = Math.min(1, k * 1.25); g.fillStyle = '#0A0718'; g.fillRect(0, 0, w, h); g.translate(w / 2, h * .46); g.lineCap = 'round';
    for (const p of P) { const r0 = (p.r + e * 1.5) % 1.15 * R, len = 6 + e * R * .55 * (r0 / R + .2); g.globalAlpha = Math.min(.5, k * 1.6) * Math.min(1, r0 / 90) * (k > .75 ? (1 - k) * 4 : 1); g.strokeStyle = p.c; g.lineWidth = 1 + r0 / R * 1.6; g.beginPath(); g.moveTo(Math.cos(p.a) * r0, Math.sin(p.a) * r0); g.lineTo(Math.cos(p.a) * (r0 + len), Math.sin(p.a) * (r0 + len)); g.stroke(); }
    if (k < 1) requestAnimationFrame(f); else fin(); };
  requestAnimationFrame(f);
}
