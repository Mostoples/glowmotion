// ?demo=1 : hands-free tour, about 20 s, the same every time. Nothing is saved.
import { Q } from './store.js';
export async function run(a) {
  const { $, app } = a, p = document.createElement('div'); p.className = 'touch'; app.append(p);
  const ez = (t) => (t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2); const PACE = .77; let x = app.clientWidth * .5, y = app.clientHeight * .62;
  const tween = (ms, f) => new Promise((r) => { const t0 = performance.now(), s = (n) => { const k = Math.min(1, Math.max(0, (n - t0) / (ms * PACE))); f(ez(k), k); k < 1 ? requestAnimationFrame(s) : r(); }; requestAnimationFrame(s); });
  const wait = (ms) => tween(ms, () => {}), put = () => { p.style.transform = `translate(${x}px,${y}px)`; };
  const pt = (s, fx = .5, fy = .5) => { const e = typeof s === 'string' ? $(s) : s, r = e.getBoundingClientRect(), b = app.getBoundingClientRect(); return [r.left - b.left + r.width * fx, r.top - b.top + r.height * fy]; };
  const move = async (s, ms = 420, fx, fy) => { const [tx, ty] = pt(s, fx, fy), x0 = x, y0 = y; p.style.opacity = 1; await tween(ms, (k) => { x = x0 + (tx - x0) * k; y = y0 + (ty - y0) * k; put(); }); };
  const tap = async (s, ms, fx, fy) => { await move(s, ms, fx, fy); const e = typeof s === 'string' ? $(s) : s; await tween(150, (k) => { p.style.scale = 1 - .28 * k; }); e.click(); await tween(160, (k) => { p.style.scale = .72 + .28 * k; }); };
  const hide = () => { p.style.opacity = 0; };
  const scroll = (s, to, ms) => { const v = $(s), f = v.scrollTop; return tween(ms, (k) => { v.scrollTop = f + (to - f) * k; }); };
  put(); await document.fonts.ready; document.documentElement.dataset.demo = 'running';
  do {
    await wait(1700);                                                        // home: ring fills
    await tap('#checkin', 420); await wait(420); await tap('.moods [data-v="3"]', 330); await tap('#nx', 280);
    await wait(260); await tap('#nx', 240); await wait(260); await tap('.opts [data-v="yes"]', 260); await tap('#nx', 260); hide(); await wait(750); await tap('#nx', 240);
    await wait(260); await tap('.nav [data-t=biomarkers]', 360); hide(); await wait(900);
    await tap('.hero', 300, .5, .3); await wait(560); const c = $('#dc'); await move(c, 260, .2, .5); await tween(1200, (k) => { const [ax] = pt(c, .2 + .6 * k); x = ax; put(); c.pick(.16 + .72 * k); }); hide(); a.closeSheet(); await wait(300);
    await tap('.nav [data-t=play]', 340); await wait(700); await move('.stickbox', 260, .3, .6);
    let last = 0; await tween(1700, (k) => { const d = k - last; last = k; a.hue(d * 4); x += d * app.clientWidth * .42; put(); const s = a.stick(); if (s) s.rot = [Math.sin(k * Math.PI) * .9, 0]; }); a.stick() && (a.stick().rot = [0, 0]); hide(); await wait(350);
    await tap('.nav [data-t=glimo]', 340); await wait(350); await tap('[data-q="0"]', 280); hide(); await wait(1900);
    await tap('.nav [data-t=circle]', 340); hide(); await wait(650); await scroll('#v-circle', 330, 600); await tap('[data-k=heart]', 300); await wait(450); await tap('[data-k=sleep]', 300); hide(); await scroll('#v-circle', 0, 600);
    await wait(250); await tap('.nav [data-t=home]', 340); hide(); await wait(1500);
  } while (Q.get('loop') === '1');
  document.documentElement.dataset.demo = 'done';
}
