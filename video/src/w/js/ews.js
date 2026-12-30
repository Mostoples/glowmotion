// Explainable Early-Warning Score, simulated: how different this week is from the person's own usual. It does not predict relapse, and a band only changes the suggested next step. Each signal is compared with the person's own baseline and only counts when it leaves the usual range.
export const SIGNALS = [
  { id: 'sleep', name: 'Sleep', w: 20, base: 7.2, sd: .7, min: 2, max: 11, step: .1, both: true, fmt: v => v.toFixed(1) + ' h', low: 'shorter sleep than usual', high: 'longer sleep than usual' },
  { id: 'heart', name: 'Resting heart', w: 20, base: 66, sd: 4, min: 54, max: 92, step: 1, fmt: v => v + ' bpm', high: 'a higher resting heart rate' },
  { id: 'activity', name: 'Activity', w: 20, base: 6400, sd: 1300, min: 0, max: 11000, step: 100, down: true, fmt: v => (v / 1000).toFixed(1) + 'k steps', low: 'fewer steps' },
  { id: 'rhythm', name: 'Rhythm timing', w: 20, base: 45, sd: 14, min: 15, max: 140, step: 1, fmt: v => '±' + v + ' ms', high: 'looser timing in practice' },
  { id: 'check', name: 'Check-in', w: 20, base: 4, sd: .8, min: 1, max: 5, step: .5, down: true, fmt: v => v.toFixed(1) + ' of 5', low: 'a harder check-in' },
];
export const BANDS = [
  { name: 'Steady', max: 39, next: 'Next step: keep your rhythm. A session is ready when you are.' },
  { name: 'Watch', max: 69, next: 'Next step: a lighter session, a calm evening, and another check-in tomorrow.' },
  { name: 'Reach out', max: 100, next: 'Next step: a chat with someone you trust. Glimo offers to share this summary.' },
];
export function score(vals) {
  const parts = SIGNALS.map((s, i) => { const d = (vals[i] - s.base) / s.sd, a = s.both ? Math.abs(d) : s.down ? -d : d, x = Math.min(1, Math.max(0, (a - .5) / 2.5)); return { s, pts: s.w * x, why: d < 0 ? s.low : s.high }; });
  const r = parts.map(p => Math.round(p.pts)), total = r.reduce((a, b) => a + b, 0); parts.forEach((p, i) => p.pts = r[i]);
  return { total, parts, band: total <= 39 ? 0 : total <= 69 ? 1 : 2 };
}
const PRE = [['A usual week', [7.2, 66, 6400, 45, 4]], ['Sleep slipping', [5.1, 72, 5000, 65, 2.5]], ['Several signals', [4.6, 78, 2600, 84, 1.5]]];
export function mount(el, onBand) {
  el.innerHTML = `<p class="ews__cap">How different this week is from your usual</p><div class="ews__top"><div class="ews__num" id="ewsNum">0</div><div class="ews__band" aria-live="polite"><b id="ewsBand"></b><p id="ewsNext"></p></div></div>
  <div class="ews__scale" id="ewsScale" aria-hidden="true"><i></i><i></i><i></i><u></u></div>
  ${SIGNALS.map((s, i) => `<div class="ews__row"><label for="ews${i}">${s.name}</label><div class="rg" style="--b:${(s.base - s.min) / (s.max - s.min)}"><input type="range" id="ews${i}" min="${s.min}" max="${s.max}" step="${s.step}" value="${s.base}"></div><output for="ews${i}"></output><strong></strong></div>`).join('')}
  <p class="ews__why" id="ewsWhy"></p><div class="chips" role="group" aria-label="Example weeks">${PRE.map((p, i) => `<button type="button" data-p="${i}">${p[0]}</button>`).join('')}</div>`;
  const $ = s => el.querySelector(s), inp = SIGNALS.map((_, i) => $('#ews' + i)); let raf = 0;
  function upd() {
    const v = inp.map(i => +i.value), r = score(v); $('#ewsNum').textContent = r.total; $('#ewsBand').textContent = BANDS[r.band].name; $('#ewsNext').textContent = BANDS[r.band].next;
    const sc = $('#ewsScale'); sc.style.setProperty('--p', `calc(${r.total}% - 1px)`);[...sc.children].forEach((c, i) => i < 3 && c.classList.toggle('on', i === r.band));
    inp.forEach((n, i) => { const s = SIGNALS[i], row = n.closest('.ews__row'); n.style.setProperty('--v', (v[i] - s.min) / (s.max - s.min) * 100 + '%'); row.querySelector('output').textContent = s.fmt(v[i]); row.querySelector('strong').textContent = '+' + r.parts[i].pts; n.setAttribute('aria-valuetext', `${s.fmt(v[i])}, usual ${s.fmt(s.base)}, adds ${r.parts[i].pts} points`); });
    const t = r.parts.filter(p => p.pts > 0).sort((a, b) => b.pts - a.pts); $('#ewsWhy').textContent = t.length ? `Why: ${t.slice(0, 2).map(p => `${p.why} (+${p.pts})`).join(', ')}${t.length > 2 ? `, and ${t.length - 2} more` : ''}. Blue marks show the usual.` : 'Why: every signal sits inside this person’s usual range, shown by the blue marks.';
    onBand(r.band, r.total);
  }
  function to(vals) { cancelAnimationFrame(raf); const a = inp.map(i => +i.value), t0 = performance.now(); if (matchMedia('(prefers-reduced-motion:reduce)').matches) { inp.forEach((n, i) => n.value = vals[i]); return upd(); } const f = now => { const k = Math.min(1, (now - t0) / 700), e = 1 - Math.pow(1 - k, 3); inp.forEach((n, i) => n.value = a[i] + (vals[i] - a[i]) * e); upd(); if (k < 1) raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); }
  inp.forEach(n => n.addEventListener('input', () => { cancelAnimationFrame(raf); mark(-1); upd(); }));
  const mark = i => el.querySelectorAll('.chips button').forEach((b, j) => b.setAttribute('aria-pressed', i === j)); el.querySelector('.chips').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { mark(+b.dataset.p); to(PRE[b.dataset.p][1]); } });
  PRE[1][1].forEach((v, i) => inp[i].value = v); mark(1); upd();
}
