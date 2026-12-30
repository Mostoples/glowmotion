// Small SVG charts: one series, one axis, a shaded band for the person's own usual range.
import { series, METRICS, fmt } from './data.js';
const NS = 'http://www.w3.org/2000/svg';
export const DATA = '#2BA6D6';
function scale(p, bar) {
  let lo = Math.min(...p.map((d) => Math.min(d.v, d.lo))), hi = Math.max(...p.map((d) => Math.max(d.v, d.hi)));
  if (bar) lo = 0; const pad = (hi - lo) * .12; return [bar ? 0 : lo - pad, hi + pad];
}
function ticks(a, b, n) { const raw = (b - a) / n, m = 10 ** Math.floor(Math.log10(raw)), s = [1, 2, 2.5, 5, 10].map((x) => x * m).find((x) => x >= raw), o = []; for (let v = Math.ceil(a / s) * s; v <= b + 1e-9; v += s) o.push(+v.toFixed(6)); return o; }

export function spark(id, range, w = 92, h = 34) {
  const { pts } = series(id, range === 'day' ? 'week' : range), [a, b] = scale(pts, false), X = (i) => 3 + i / (pts.length - 1) * (w - 10), Y = (v) => h - 3 - (v - a) / (b - a) * (h - 6), l = pts.at(-1);
  return `<svg class="spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><rect x="0" y="${Y(l.hi).toFixed(1)}" width="${w}" height="${(Y(l.lo) - Y(l.hi)).toFixed(1)}" rx="4" class="band"/><path class="ln" d="M${pts.map((p, i) => X(i).toFixed(1) + ' ' + Y(p.v).toFixed(1)).join('L')}"/><circle class="pt" cx="${X(pts.length - 1)}" cy="${Y(l.v).toFixed(1)}" r="4"/></svg>`;
}

// Full chart with crosshair. onPick(point | null) reports the value under the finger.
export function chart(host, id, range, { h = 200, onPick, label } = {}) {
  const w = host.clientWidth || 320, { pts, unit, m } = series(id, range), bar = METRICS[id].type === 'bar', [a, b] = scale(pts, bar);
  const L = 4, R = w - 40, T = 10, B = h - 24, n = pts.length, step = (R - L) / n, X = (i) => (bar ? L + step * (i + .5) : L + 4 + i / (n - 1) * (R - L - 10)), Y = (v) => B - (v - a) / (b - a) * (B - T);
  const tk = ticks(a, b, bar ? 4 : 3).filter((v) => Y(v) > T - 2 && Y(v) < B + 1), F = (v) => (unit === 'min' ? Math.round(v) : v >= 10000 ? v / 1000 + 'K' : m.dp ? fmt(m, v).replace(/\.0$/, '') : fmt(m, v));
  const steps = (k) => pts.map((p, i) => [bar ? L + step * i : X(i), Y(p[k]), bar ? L + step * (i + 1) : X(i)]);
  const up = steps('hi'), dn = steps('lo').reverse(), band = 'M' + up.map(([x, y, x2]) => bar ? `${x.toFixed(1)} ${y.toFixed(1)}L${x2.toFixed(1)} ${y.toFixed(1)}` : `${x.toFixed(1)} ${y.toFixed(1)}`).join('L') + 'L' + dn.map(([x, y, x2]) => bar ? `${x2.toFixed(1)} ${y.toFixed(1)}L${x.toFixed(1)} ${y.toFixed(1)}` : `${x.toFixed(1)} ${y.toFixed(1)}`).join('L') + 'Z';
  const bw = Math.min(24, Math.max(3, step - (n > 12 ? 2 : 10)));
  const bars = bar ? pts.map((p, i) => { const y = Y(p.v), r = Math.min(4, bw / 2, B - y); return B - y < .6 ? '' : `<path class="br" data-i="${i}" d="M${(X(i) - bw / 2).toFixed(1)} ${B}V${(y + r).toFixed(1)}q0 ${-r} ${r} ${-r}h${(bw - 2 * r).toFixed(1)}q${r} 0 ${r} ${r}V${B}Z"/>`; }).join('') : '';
  const d = pts.map((p, i) => `${X(i).toFixed(1)} ${Y(p.v).toFixed(1)}`).join('L'), every = range === 'week' ? 1 : range === 'month' ? 7 : n > 12 ? 6 : 2;
  const xl = pts.map((p, i) => ((n - 1 - i) % every ? '' : `<text x="${Math.min(R - 14, Math.max(L + 14, X(i))).toFixed(1)}" y="${h - 6}" text-anchor="middle">${p.t}</text>`)).join('');
  host.innerHTML = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" class="chart ${bar ? 'isbar' : ''}"><path class="band" d="${band}"/>${tk.map((v) => `<path class="gr" d="M${L} ${Y(v).toFixed(1)}H${R}"/><text x="${w - 2}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end">${F(v)}</text>`).join('')}${bar ? bars : `<path class="ar" d="M${X(0)} ${B}L${d}L${X(n - 1)} ${B}Z"/><path class="ln" d="M${d}"/><circle class="pt" cx="${X(n - 1)}" cy="${Y(pts[n - 1].v)}" r="4.5"/>`}${xl}<g class="xh" hidden><path class="xl"/><circle class="pt" r="6"/></g></svg>`;
  const svg = host.firstChild, xh = svg.querySelector('.xh'), xl2 = xh.querySelector('.xl'), dot = xh.querySelector('circle'); let cur = -1;
  const say = (p) => `${p.t}, ${F(p.v)} ${unit}, usual ${F(p.lo)} to ${F(p.hi)}`;
  const pick = (i) => {
    cur = i; if (i < 0) { xh.setAttribute('hidden', ''); svg.classList.remove('on'); onPick?.(null); return; }
    const p = pts[i]; xh.removeAttribute('hidden'); svg.classList.add('on'); xl2.setAttribute('d', `M${X(i)} ${T}V${B}`); dot.setAttribute('cx', X(i)); dot.setAttribute('cy', Y(p.v)); svg.querySelectorAll('.br').forEach((e) => e.classList.toggle('hot', +e.dataset.i === i));
    host.setAttribute('aria-valuenow', i); host.setAttribute('aria-valuetext', say(p)); onPick?.({ ...p, text: F(p.v), unit, usual: `${F(p.lo)}–${F(p.hi)}`, x: X(i) / w });
  };
  host.pick = (f) => pick(f < 0 ? -1 : Math.round(f * (n - 1)));
  if (onPick) {
    Object.entries({ role: 'slider', tabindex: 0, 'aria-label': label || METRICS[id].name, 'aria-valuemin': 0, 'aria-valuemax': n - 1, 'aria-valuenow': n - 1, 'aria-valuetext': say(pts[n - 1]) }).forEach(([k, v]) => host.setAttribute(k, v));
    const at = (e) => { const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * w; pick(Math.max(0, Math.min(n - 1, bar ? Math.floor((x - L) / step) : Math.round((x - X(0)) / (X(1) - X(0)))))); };
    host.onpointerdown = (e) => { try { host.setPointerCapture(e.pointerId); } catch {} at(e); }; host.onpointermove = (e) => { if (e.pointerType === 'mouse' || e.buttons) at(e); };
    host.onpointerleave = (e) => { if (e.pointerType === 'mouse') pick(-1); };
    host.onkeydown = (e) => { const c = cur < 0 ? n - 1 : cur, k = { ArrowLeft: c - 1, ArrowRight: c + 1, ArrowDown: c - 1, ArrowUp: c + 1, Home: 0, End: n - 1 }[e.key]; if (k !== undefined) { e.preventDefault(); pick(Math.max(0, Math.min(n - 1, k))); } };
  }
  return { pts, unit, F };
}
