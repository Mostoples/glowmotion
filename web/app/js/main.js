import { S, save, wipe, Q, SIGNALS, isPreview, isDemo, pace, LIMIT } from './store.js';
import { METRICS, series, summary, status, score, BANDS, WEEK, DEVICES, TRACKS, fmt, hour } from './data.js';
import { icon, glimo, ring } from './art.js';
import { Light, lensFilter } from './light.js';
import { spark, chart } from './charts.js';
import { reply, isCrisis } from './assistant.js';
import * as J from './juice.js';
import { canFull, isFull, startFull, toggleFull } from './full.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const app = $('#app'), shell = $('#shell'), layer = $('#layer'), nav = $('#nav'), root = document.documentElement;
const TABS = [['home', 'Home'], ['biomarkers', 'Biomarkers'], ['play', 'Play'], ['glimo', 'Glimo'], ['circle', 'Circle']];
const sw = '<span class="sw" aria-hidden="true"></span>';
let tab = '', range = 'week', person = 'sister', stick = null, lastAct = 0;
const act = () => { lastAct = performance.now(); };

/* ---------- light colours: the stick sets the colour of the whole app ---------- */
const PAL = [
  ['Aurora', [[.31, .89, 1], [.486, .361, 1], [1, .31, .64]]], ['Lagoon', [[.30, .96, .80], [.22, .60, 1], [.52, .42, 1]]],
  ['Dusk', [[.49, .36, 1], [1, .33, .66], [1, .72, .34]]], ['Dawn', [[1, .77, .36], [1, .47, .58], [.72, .52, 1]]],
];
const light = new Light($('#light'), app);
function applyLight() {
  const f = ((S.light % 4) + 4) % 4, i = Math.floor(f), t = f - i, k = t * t * (3 - 2 * t), a = PAL[i][1], b = PAL[(i + 1) % 4][1], calm = S.settings.calm ? .3 : 0;
  const cols = a.map((c, j) => c.map((v, n) => { const m = v + (b[j][n] - v) * k; return m + ([.60, .56, .80][n] - m) * calm; }));
  light.col = cols; stick?.color(cols);
  ['--la', '--lb', '--lc'].forEach((n, j) => root.style.setProperty(n, `rgb(${cols[j].map((v) => Math.round(v * 255)).join(' ')})`));
  const idx = Math.round(f) % 4; const nm = $('#lightname'); if (nm && nm.textContent !== PAL[idx][0]) { nm.textContent = PAL[idx][0]; $$('.pal i').forEach((e, n) => e.classList.toggle('on', n === idx)); const sb = $('.stickbox'); sb.setAttribute('aria-valuenow', idx); sb.setAttribute('aria-valuetext', PAL[idx][0]); }
}
function applySettings() {
  const s = S.settings; root.style.setProperty('--fs', [1, 1.12, 1.25][s.text]); app.classList.toggle('still', s.motion); app.classList.toggle('solid', s.solid); app.classList.toggle('text2', s.text === 2);
  light.solid = s.solid ? 1 : 0; light.speed = s.motion ? 0 : s.calm ? .45 : 1; applyLight(); if (tab) aim(tab); act(); requestAnimationFrame(shapeNav);
}
// Where the one light rests on each screen: x, y (in app widths), angle, strength, spread
const AIM = { home: [.5, .82, .55, 1], biomarkers: [.86, .62, .25, .85], play: [.60, .82, .42, 1.05], glimo: [.5, .42, .95, .85], circle: [.5, .62, 1.2, 1] };
const aim = (t) => { const [x, y, a, p] = AIM[t]; light.go(x, y, a, p * (S.settings.calm ? .72 : 1), t === 'play' ? 1 : 1.25); };

/* ---------- energy: Full or Calm, and sound ---------- */
const ctl = () => { const f = J.fx.level === 'full' && !S.settings.calm, s = J.fx.sound; return `<button type="button" class="fxb" data-lvl aria-label="Effects: ${f ? 'full energy. Switch to calm' : 'calm. Switch to full energy'}">${icon(f ? 'bolt' : 'calm', 21)}<small>${f ? 'Full' : 'Calm'}</small></button><button type="button" class="fxb" data-mute aria-label="Sound is ${s ? 'on. Mute' : 'off. Turn on'}">${icon(s ? 'sound' : 'mute', 21)}<small>${s ? 'Sound' : 'Muted'}</small></button>`; };
function drawCtl() { if (!J.ON) return; const a = document.activeElement, w = a?.closest?.('.fxctl'), i = w ? [...w.children].indexOf(a) : -1; $$('.fxctl').forEach((e) => { e.hidden = false; e.innerHTML = ctl(); }); if (i >= 0) w.children[i].focus({ preventScroll: true }); app.classList.toggle('fx', J.ON); app.classList.toggle('energy', J.full()); if (!J.full()) light.ptTo = 0; }
function energy(l) { J.setLevel(l); applySettings(); drawCtl(); $('#calm')?.setAttribute('aria-checked', S.settings.calm); if ($('#start')) $('#start').href = playUrl(); ['calm', 'motion'].forEach((k) => $(`[data-s=${k}]`)?.setAttribute('aria-checked', S.settings[k])); $$('[data-fxl]').forEach((b) => { const on = b.dataset.fxl === l; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; }); }
app.addEventListener('click', (e) => {
  const l = e.target.closest('[data-lvl]'), m = e.target.closest('[data-mute]');
  if (l) { const to = S.settings.calm || J.fx.level !== 'full' ? 'full' : 'calm'; energy(to); if (to === 'full') J.hit($('.onb [data-lvl]') || $('#fxctl [data-lvl]'), 'on', e); else J.play('off'); toast(to === 'full' ? 'Full energy' : 'Calm. Softer sound, no shaking'); }
  if (m) { J.fx.setSound(!J.fx.sound); drawCtl(); J.play('on'); toast(J.fx.sound ? 'Sound on' : 'Sound off'); }
});
// Glimo's help card and the Reach out sheet keep the whole screen quiet while they are open.
const hush = (el) => !!sheet?.el.hasAttribute('data-quiet') || (tab === 'glimo' && (!!$('#msgs .crisis') || (!!el.closest('.composer') && isCrisis($('#say').value))));

/* ---------- small helpers ---------- */
let toastT; function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 2600); }
function radios(box, pick) {
  const b = $$('[role=radio]', box), set = (i, focus) => { if (b[i].disabled) return; b.forEach((x, j) => { x.setAttribute('aria-checked', j === i); x.tabIndex = j === i ? 0 : -1; }); box.style.setProperty('--i', i); if (focus) b[i].focus(); pick(b[i].dataset.v, i); };
  const on = b.findIndex((x) => x.getAttribute('aria-checked') === 'true'); b.forEach((x, i) => { x.tabIndex = i === Math.max(0, on) ? 0 : -1; x.onclick = () => set(i); });
  box.onkeydown = (e) => { const i = b.indexOf(document.activeElement), d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (d && i >= 0) { e.preventDefault(); set((i + d + b.length) % b.length, true); } };
}
const seg = (id, label, opts, cur) => `<div class="seg" id="${id}" role="radiogroup" aria-label="${label}" style="--n:${opts.length};--i:${Math.max(0, opts.findIndex((o) => o[0] === cur))}"><span class="thumb" aria-hidden="true"></span>${opts.map(([v, t]) => `<button type="button" role="radio" aria-checked="${v === cur}" data-v="${v}">${t}</button>`).join('')}</div>`;
const toggle = (label, on, note = '', attr = '') => `<button type="button" class="tog" role="switch" aria-checked="${on}" ${attr}><span class="grow">${label}${note ? `<small>${note}</small>` : ''}</span>${sw}</button>`;
const onToggle = (b, fn) => { b.onclick = () => { const v = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', v); fn(v); }; };

/* ---------- sheets ---------- */
let sheet = null;
function openSheet(title, html, { ready, onClose, quiet } = {}) {
  const from = sheet ? sheet.from : document.activeElement; if (sheet) closeSheet(true);
  const el = document.createElement('div'); el.className = 'sheet pane'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', title); el.tabIndex = -1; if (quiet) el.setAttribute('data-quiet', '');
  el.innerHTML = `<div class="grab" aria-hidden="true"></div><div class="shead"><h2>${title}</h2><button class="iconbtn" type="button" data-close aria-label="Close">${icon('close')}</button></div><div class="sbody">${html}</div>`;
  const sc = document.createElement('div'); sc.className = 'scrim'; layer.append(sc, el); shell.inert = true; sheet = { el, sc, from, onClose };
  sc.onclick = () => { if (J.ON && !quiet) J.play('close'); closeSheet(); }; $('[data-close]', el).onclick = () => closeSheet();
  const g = $('.grab', el); let y0 = null; g.onpointerdown = (e) => { y0 = e.clientY; g.setPointerCapture(e.pointerId); }; g.onpointermove = (e) => { if (y0 !== null) el.style.transform = `translateY(${Math.max(0, e.clientY - y0)}px)`; }; g.onpointerup = g.onpointercancel = (e) => { const d = e.clientY - y0; y0 = null; if (d > 90) closeSheet(); else el.style.transform = ''; };
  el.focus({ preventScroll: true }); ready?.($('.sbody', el)); return el;
}
function closeSheet(swap) {
  if (!sheet) return; const { el, sc, from, onClose } = sheet; sheet = null; onClose?.();
  if (swap) { el.remove(); sc.remove(); return; }
  shell.inert = false; el.inert = true; el.style.transform = ''; el.classList.add('out'); sc.classList.add('out'); setTimeout(() => { el.remove(); sc.remove(); }, S.settings.motion ? 0 : 330); if (from?.isConnected) from.focus({ preventScroll: true });
}
addEventListener('keydown', (e) => {
  if (!sheet) return; if (e.key === 'Escape') { if (J.ON && !sheet.el.hasAttribute('data-quiet')) J.play('close'); closeSheet(); return; }
  if (e.key === 'Tab') { const f = $$('button:not([disabled]),a[href],input,textarea,[tabindex="0"]', sheet.el).filter((x) => x.tabIndex >= 0 && x.offsetParent), a = document.activeElement; if (e.shiftKey && (a === f[0] || a === sheet.el)) { e.preventDefault(); f.at(-1).focus(); } else if (!e.shiftKey && a === f.at(-1)) { e.preventDefault(); f[0].focus(); } }
});

/* ---------- home ---------- */
/* ---------- tempo and heart-rate limit ---------- */
const paceText = () => ({ limit: `The music adapts to stay under ${S.hrLimit} bpm, the limit from your clinician.`, adaptive: 'The music adapts to keep a moderate pace, and slows if your heart rate climbs.', gentle: 'The music keeps a gentle, fixed tempo.' })[pace()];
const paceShort = () => ({ limit: `limit ${S.hrLimit} bpm`, adaptive: 'moderate pace', gentle: 'gentle fixed tempo' })[pace()];
const track = () => (pace() === 'gentle' ? 'calm' : S.track);
const heartForm = () => `<fieldset class="hf"><legend id="hql">Do you take medicine that lowers heart rate, for example a beta blocker?</legend>${seg('hq', 'Medicine that lowers heart rate', [['yes', 'Yes'], ['no', 'No'], ['unsure', 'Not sure']], S.hrMed)}<label class="row lim" for="hl"><span class="grow">Heart-rate limit set by my clinician<small>Leave empty if you don’t have one</small></span><input id="hl" type="text" inputmode="numeric" maxlength="3" value="${S.hrLimit ?? ''}" placeholder="bpm" aria-describedby="hn"></label><p class="small" id="hn" role="status"></p></fieldset>`;
function wireHeart(done) {
  const n = $('#hn'), i = $('#hl'), say = (bad) => { n.textContent = bad ? `Enter a number from ${LIMIT[0]} to ${LIMIT[1]}, or leave it empty.` : !S.hrMed && !S.hrLimit ? 'Without an answer, sessions use a gentle fixed tempo.' : S.hrLimit ? paceText() : pace() === 'gentle' ? 'Adaptive tempo is off. Sessions use a gentle fixed tempo. Your clinician can give you a limit.' : paceText(); };
  radios($('#hq'), (v) => { S.hrMed = v; save(); say(); done?.(); });
  i.oninput = () => { const t = i.value.trim(), v = /^\d+$/.test(t) ? +t : NaN, ok = v >= LIMIT[0] && v <= LIMIT[1]; S.hrLimit = ok ? v : null; i.setAttribute('aria-invalid', !!t && !ok); save(); say(!!t && !ok); done?.(); };
  say();
}
function applyPace() {
  const g = pace() === 'gentle'; $$('#tracks [role=radio]').forEach((b, i) => { const t = TRACKS[i]; b.disabled = g && t.id !== 'calm'; b.setAttribute('aria-checked', t.id === track()); b.tabIndex = t.id === track() ? 0 : -1; $('span', b).innerHTML = b.disabled ? 'Adaptive<br>tempo only' : `${t.mood}<br>${t.bpm} bpm`; });
  const p = $('#pacenote'); if (p) p.textContent = `${paceText()} Stop whenever you like.`; if ($('#start')) $('#start').href = playUrl(); if (S.onboarded) renderHome();
}
const tempoSheet = () => openSheet('Heart and tempo', `${heartForm()}<p class="small sect">Your answers stay on this device. This app never advises changing a medicine. Please ask your clinician about heart rate and exercise.</p>`, { quiet: true, ready: () => wireHeart(applyPace) });

const scaleBar = (s) => `<div class="scale" aria-hidden="true">${BANDS.map((b) => `<i class="${b === s.band ? 'on' : ''}"></i>`).join('')}<b style="left:${Math.max(3, Math.min(97, s.total))}%"></b></div><div class="scalel" aria-hidden="true">${BANDS.map((b) => `<span class="${b === s.band ? 'on' : ''}">${b.name}</span>`).join('')}</div>`;
function renderHome() {
  const h = hour(), s = score(), hi = h < 4 ? 'Hello' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening', when = h < 18 ? 'Today' : 'Tomorrow', left = WEEK.target - WEEK.done;
  $('#v-home').innerHTML = `<div class="col ca"><h1 id="h-home">${hi}</h1><p class="sub">${left === 1 ? 'One more session completes your week.' : `${left} sessions to go this week.`}</p>
  <div class="ringwrap" role="img" aria-label="${WEEK.done} of ${WEEK.target} sessions done this week">${ring(WEEK.done, WEEK.target)}<div class="ringin" aria-hidden="true"><div class="big"><span class="cn" data-v="${WEEK.done}">${WEEK.done}</span></div><span>of ${WEEK.target} sessions</span></div></div></div><div class="col cb">
  ${S.useScore ? `<button type="button" class="glass card scorecard gap" data-glass id="scorecard" aria-label="Early-Warning Score ${s.total} of 100, ${s.band.name}. See why"><span class="row"><span class="grow"><span class="small">Early-Warning Score</span><br><span class="word">${s.band.name}</span></span><span class="num"><span class="cn" data-v="${s.total}">${s.total}</span><small>/ 100</small></span></span>${scaleBar(s)}<span class="small sl">How different this week is from your usual</span></button>`
    : `<div class="glass card gap" data-glass><p class="t">Your score is off</p><p class="small">Turn it on to see how different this week is from your own usual.</p><button type="button" class="btn ghost gap" id="scoreon">Turn on the score</button></div>`}
  <button type="button" class="glass card row" data-glass id="checkin"><span class="orbbtn">${icon(S.checkin ? 'check' : 'spark')}</span><span class="grow"><span class="t">${S.checkin ? 'Checked in today' : '1-minute check-in'}</span><br><span class="small">${S.checkin ? 'Tap to change your answers' : 'Mood, sleep and medication'}</span></span>${icon('chev', 20)}</button>
  <a href="#play" class="glass card row" data-glass style="text-decoration:none"><span class="grow"><span class="small">Next session, ${when.toLowerCase()} at 18:30</span><br><span class="t">${TRACKS.find((t) => t.id === track()).name}</span><br><span class="small">About 12 min, ${paceShort()}</span></span>${icon('arrow')}</a>
  <div class="dev">${DEVICES.map((d) => `<div role="img" aria-label="${d.name}, connected, battery ${d.pct} percent, simulated"><span class="batt"><svg viewBox="0 0 44 44" fill="none" stroke-width="2.5"><circle cx="22" cy="22" r="20" stroke="rgba(255,255,255,.16)"/><circle cx="22" cy="22" r="20" pathLength="100" stroke="#fff" stroke-dasharray="${d.pct} 100" stroke-linecap="round"/></svg>${icon(d.id, 22)}</span><span><b>${d.name}</b><span>${d.pct}%, connected</span></span></div>`).join('')}</div></div>`;
  $('#scorecard')?.addEventListener('click', whySheet); $('#scoreon')?.addEventListener('click', () => { S.useScore = true; save(); renderHome(); toast('Score is on'); }); $('#checkin').onclick = checkin;
}
const breakdown = (s) => `<div class="bar5">${s.parts.map((p) => `<div class="brow"><p class="l"><span>${p.name}</span><span>${p.pts} of 20</span></p><div class="m"><i style="width:${p.pts * 5}%"></i></div><p class="small">${p.why}</p></div>`).join('')}</div>`;
function whySheet() {
  const s = score();
  openSheet(`${s.band.name}, ${s.total} of 100`, `<p>${s.band.line} <b class="nx">Suggested next step: ${s.band.next}</b></p>${scaleBar(s)}<div class="gap2">${breakdown(s)}</div><div class="sect"><h3>How to read it</h3><p>The score shows how different this week is from your own usual, never from other people. Five signals count equally, up to 20 points each. Use it to start a conversation.</p><p>Steady, Watch and Reach out only suggest different next steps. They are not levels of danger.</p></div><div class="sect"><h3>Why this score is limited</h3><p>It is simulated and has not been tested with people. In our simulation it was only slightly better than chance: AUROC 0.57, where 0.50 is chance. It is not a diagnosis. How you feel matters more, so ask for help whenever you want it, whatever the number says.</p></div>`);
}
function checkin() {
  const a = { mood: S.checkin?.mood ?? -1, sleep: S.checkin?.sleep ?? 6, meds: S.checkin?.meds ?? '' }; let step = 0;
  openSheet('Check-in', '', { ready: draw });
  function draw() {
    const b = $('.sbody', sheet.el); b.toggleAttribute('data-quiet', step === 2 || (step === 3 && a.mood < 2));   // medicine, and low days, stay quiet
    const prog = `<div class="prog" role="img" aria-label="Step ${Math.min(step + 1, 3)} of 3">${[0, 1, 2].map((i) => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div>`;
    if (step === 0) {
      b.innerHTML = `${prog}<h3 id="q">How bright is your light today?</h3><p class="small">There is no wrong answer.</p><div class="moods" role="radiogroup" aria-labelledby="q">${['Low', 'Dim', 'Okay', 'Good', 'Bright'].map((t, i) => `<button type="button" role="radio" data-v="${i}" aria-checked="${a.mood === i}" style="--s:${14 + i * 7}px;--o:${.5 + i * .125}"><span class="m"></span>${t}</button>`).join('')}</div><button type="button" class="btn lit full gap" id="nx" ${a.mood < 0 ? 'disabled' : ''}>Next</button>`;
      radios($('.moods', b), (v) => { a.mood = +v; $('#nx').disabled = false; });
    } else if (step === 1) {
      b.innerHTML = `${prog}<h3 id="q">How long did you sleep?</h3><p class="small">The watch estimated 6.0 h. Change it if that feels wrong.</p><div class="hours"><span id="hv"></span><small>hours</small></div><input type="range" id="hr" min="0" max="12" step="0.5" value="${a.sleep}" aria-labelledby="q"><button type="button" class="btn lit full gap" id="nx">Next</button>`;
      const r = $('#hr'), u = () => { a.sleep = +r.value; $('#hv').textContent = a.sleep.toFixed(1); r.style.setProperty('--p', a.sleep / 12 * 100 + '%'); r.setAttribute('aria-valuetext', a.sleep + ' hours'); }; r.oninput = u; u();
    } else if (step === 2) {
      b.innerHTML = `${prog}<h3 id="q">Did you take your medication as planned today?</h3><p class="small">Only you see this, unless you choose to share it.</p><div class="opts" role="radiogroup" aria-labelledby="q">${[['yes', 'Yes'], ['no', 'Not today'], ['skip', 'Prefer not to say']].map(([v, t]) => `<button type="button" role="radio" data-v="${v}" aria-checked="${a.meds === v}">${t}</button>`).join('')}</div><button type="button" class="btn lit full gap" id="nx" ${a.meds ? '' : 'disabled'}>Finish</button>`;
      radios($('.opts', b), (v) => { a.meds = v; $('#nx').disabled = false; });
    } else {
      S.checkin = { ...a, at: new Date().toISOString() }; save(); const s = score();
      b.innerHTML = `<div style="text-align:center">${glimo()}</div><h3 class="gap" style="text-align:center;font-size:1.3rem">Thank you</h3><p style="text-align:center">${S.useScore ? `Your score now reads ${s.total}, ${s.band.name}. ` : ''}${isPreview ? 'Demo answers are not saved.' : 'Your answers are saved on this device only.'}</p>${a.meds === 'no' ? '<p class="sect">If keeping up with doses is hard, your clinician or pharmacist can help make it easier. This app never changes your medication.</p>' : ''}${a.mood < 2 ? '<button type="button" class="btn ghost full gap" id="ro">Talk with someone I trust</button>' : ''}<button type="button" class="btn lit full gap" id="nx">Done</button>`;
      const g = $('.glimo', b); g.style.cssText = 'width:128px;height:134px;margin:0 auto;overflow:visible'; $('#ro')?.addEventListener('click', () => reachOut()); renderHome(); renderBio(); if (tab === 'circle') renderCircle();
      if (J.ON && a.mood >= 2) { J.hit(g, 'success'); const r = g.getBoundingClientRect(), q = app.getBoundingClientRect(); if (J.full()) light.ripple(r.left - q.left + 64, r.top - q.top + 80, 1); }   // same celebration whatever the medicine answer was
    }
    $('#nx').onclick = () => { if (step === 3) { closeSheet(); if (J.ON && tab === 'home') { renderHome(); J.countUp($('#v-home')); $('#checkin').focus({ preventScroll: true }); } return; } step++; draw(); sheet.el.focus({ preventScroll: true }); };
  }
}

/* ---------- biomarkers ---------- */
const stat = (m, v) => { const s = status(m, v); return `<span class="st ${s.k}">${icon({ in: 'check', low: 'dn', high: 'up' }[s.k], 16)}${s.t}</span>`; };
const metricRow = (id) => { const m = METRICS[id], v = summary(id, range), s = status(m, v); return `<button type="button" class="mrow" data-m="${id}" aria-label="${m.name}, ${fmt(m, v)} ${m.unit}. ${s.t}. Open details">${icon(m.icon)}<span class="grow"><span class="t">${id === 'hrv' ? 'HRV' : m.name}</span><br><span class="small">${s.t.replace('Within your usual range', 'Within usual').replace(' your usual', ' usual')}</span></span>${spark(id, range, 64, 32)}<span class="val">${fmt(m, v)}<small>${m.unit}</small></span></button>`; };
function renderBio() {
  const m = METRICS.heart, v = summary('heart', range), V = $('#v-biomarkers'), y = V.scrollTop;
  V.innerHTML = `<div class="col ca"><h1 id="h-biomarkers">Biomarkers</h1><p class="sub" style="margin:2px 0 16px">Compared only with your own usual range.</p>${seg('range', 'Time range', [['day', 'Day'], ['week', 'Week'], ['month', 'Month']], range)}
  <button type="button" class="hero" data-m="heart" aria-label="Resting heart rate, ${fmt(m, v)} beats per minute. Open details"><span class="small">${range === 'day' ? 'Resting heart rate, today' : `Resting heart rate, ${range} average`}</span><div class="v"><span class="cn" data-v="${fmt(m, v)}">${fmt(m, v)}</span><small>bpm</small></div>${stat(m, v)}<div id="hc" style="margin-top:14px"></div></button>
  <div class="key" style="margin-top:8px"><span><u></u>${range === 'day' ? 'Heart rate, last 24 h' : 'You'}</span><span><i></i>Your usual range</span></div></div><div class="col cb">
  <div class="glass gap2" data-glass>${['hrv', 'sleep', 'activity'].map(metricRow).join('')}</div>
  <p class="small" style="margin:24px 2px 10px">Where your watch supports it</p><div class="glass" data-glass>${['spo2', 'temp'].map(metricRow).join('')}</div>
  <p class="small" style="margin:18px 2px 0">Digital biomarkers from a consumer watch, simulated here. They show patterns and are not a diagnosis.</p></div>`;
  if (V.clientWidth) chart($('#hc'), 'heart', range, { h: Math.round(Math.max(138, Math.min(300, app.clientWidth >= 720 ? app.clientHeight * .3 : 138))) }); V.scrollTop = y;
  radios($('#range'), (r) => { range = r; setTimeout(() => { renderBio(); $('#range [aria-checked=true]').focus({ preventScroll: true }); }, S.settings.motion ? 0 : 240); });
  $$('[data-m]', V).forEach((b) => { b.onclick = () => detail(b.dataset.m); });
}
function detail(id) {
  const m = METRICS[id];
  openSheet(m.name, `${seg('dr', 'Time range', [['day', 'Day'], ['week', 'Week'], ['month', 'Month']], range)}<div class="readout gap" id="ro"></div><div id="dc" style="touch-action:pan-y;border-radius:12px"></div><div class="key gap"><span><u class="${m.type === 'bar' ? 'b' : ''}"></u>You</span><span><i></i>Your usual range</span></div><p class="small" style="margin-top:8px">Slide along the chart to read any point.</p>
  <div class="sect"><h3>What this means</h3><p>${m.what}</p></div><div class="sect"><h3>In your score</h3><p>${m.score}</p></div><button type="button" class="btn ghost full gap2" id="tb" aria-expanded="false">${icon('table', 20)}Show as table</button><div id="tw" class="gap" hidden></div>`, {
    onClose: () => renderBio(),
    ready: (b) => {
      const d = (keep) => {
        const v = summary(id, range), rest = () => { $('#ro').innerHTML = `<div class="v">${fmt(m, v)}<small>${m.unit}</small></div><p class="st" style="margin-top:8px">${stat(m, v)}</p>`; };
        const c = chart($('#dc'), id, range, { h: 210, label: `${m.name} chart, ${range}`, onPick: (p) => { if (!p) return rest(); $('#ro').innerHTML = `<div class="v">${p.text}<small>${p.unit}</small></div><p style="margin-top:8px;font-size:.88rem;font-weight:600">${p.t}, usual ${p.usual}</p>`; } }); rest();
        $('#tw').innerHTML = `<table class="tbl"><thead><tr><th scope="col">When</th><th scope="col">You (${c.unit})</th><th scope="col">Usual</th></tr></thead><tbody>${c.pts.map((p) => `<tr><td>${p.t}</td><td>${c.F(p.v)}</td><td>${c.F(p.lo)}–${c.F(p.hi)}</td></tr>`).join('')}</tbody></table>`;
      }; d();
      radios($('#dr'), (r) => { range = r; d(); }); $('#tb').onclick = (e) => { const t = $('#tw'), o = t.hidden; t.hidden = !o; e.currentTarget.setAttribute('aria-expanded', o); e.currentTarget.lastChild.textContent = o ? 'Hide table' : 'Show as table'; if (o) t.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
    } });
}

/* ---------- play ---------- */
let bt = null;
// Tempo and limit travel after the #, so they are never sent to a server. The medicine answer is not passed on.
const playUrl = () => `../play/?track=${track()}&calm=${S.settings.calm ? 1 : 0}#tempo=${pace() === 'gentle' ? 'fixed' : 'adaptive'}${S.hrLimit ? `&hrlimit=${S.hrLimit}` : ''}`;
function renderPlay() {
  const V = $('#v-play');
  V.innerHTML = `<div class="col ca"><div class="stickbox" role="slider" tabindex="0" aria-label="Controller light colour" aria-valuemin="0" aria-valuemax="3" aria-valuenow="0"><canvas aria-hidden="true"></canvas><div class="stickname"><p>Your light</p><h1 id="h-play"><span id="lightname"></span></h1><p>Drag to change it</p></div><div class="pal" aria-hidden="true">${PAL.map(() => '<i></i>').join('')}</div></div></div><div class="col cb">
  <div class="glass tracks" data-glass data-r="26" id="tracks" role="radiogroup" aria-label="Track">${TRACKS.map((t) => `<button type="button" role="radio" data-v="${t.id}" aria-checked="${t.id === S.track}"><b>${t.name}</b><span>${t.mood}<br>${t.bpm} bpm</span></button>`).join('')}</div>
  <div class="startrow"><button type="button" class="glass calmbtn" data-glass data-r="29" id="calm" role="switch" aria-checked="${S.settings.calm}">${sw}Calm</button><a class="btn lit" id="start" href="${playUrl()}">Start session${icon('arrow', 22)}</a></div>
  <p class="small gap" style="text-align:center" id="pacenote"></p><button type="button" class="chipb tempo" id="tempo">Heart and tempo</button>
  <div class="glass card gap2" data-glass id="btcard"></div></div>`;
  radios($('#tracks'), (v) => { S.track = v; save(); $('#start').href = playUrl(); });
  onToggle($('#calm'), (v) => energy(v ? 'calm' : 'full'));
  $('#start').onclick = (e) => { if (!J.full() || e.button || e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); const u = e.currentTarget.href; act(); setTimeout(() => J.warp(app, light.col, () => { location.href = u; }), 130); };
  $('#tempo').onclick = tempoSheet; applyPace(); renderBT(); stick = null; const box = $('.stickbox'); let last = null;
  box.onpointerdown = (e) => { last = [e.clientX, e.clientY]; box.setPointerCapture(e.pointerId); };
  box.onpointermove = (e) => { if (!last) return; const dx = e.clientX - last[0], dy = e.clientY - last[1]; last = [e.clientX, e.clientY]; hue(dx / 190); if (stick) { stick.rot[0] = Math.max(-1, Math.min(1, stick.rot[0] + dx / 130)); stick.rot[1] = Math.max(-1, Math.min(1, stick.rot[1] + dy / 200)); } };
  box.onpointerup = box.onpointercancel = () => { last = null; if (stick) stick.rot = [0, 0]; save(); };
  box.onkeydown = (e) => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); S.light = Math.round(S.light) + d; applyLight(); act(); save(); } };
  applyLight(); const nm = $('#lightname'); nm.textContent = ''; applyLight();
}
function hue(d) { S.light = (((S.light + d) % 4) + 4) % 4; applyLight(); act(); }
let stickLoad; async function ensureStick() {
  if (stick || stickLoad) return; stickLoad = true;
  try { const { Stick } = await import('./stick.js'); stick = new Stick($('.stickbox canvas')); if (light.q === 0) stick.dprCap = 1; applyLight(); stick.size(); } catch (e) { console.warn('3D preview unavailable:', e.message); $('.stickbox canvas').hidden = true; }
  stickLoad = false; act();
}
function renderBT(state = bt ? 'on' : 'off', msg = '') {
  const c = $('#btcard'); if (!c) return; const can = !!navigator.bluetooth;
  c.innerHTML = state === 'on' ? `<p class="livebadge"><i></i>Live from your watch, not simulated</p><div class="row gap"><span class="grow"><span class="live" id="lhr">--</span> bpm</span><button type="button" class="btn ghost" id="btx">Disconnect</button></div><p class="small gap">Shown here only. It is not saved, shared or used in the demo score.</p>`
    : `<p class="t">Use a real heart-rate watch</p><p class="small" style="margin-top:4px">${can ? 'Optional. Works with watches and straps that broadcast the standard Bluetooth heart-rate signal.' : 'This browser has no Web Bluetooth. Try Chrome on Android or a computer.'}</p>${msg ? `<p class="small" role="status" style="color:#fff;margin-top:8px">${msg}</p>` : ''}${can ? `<button type="button" class="btn ghost full gap" id="btc" ${state === 'wait' ? 'disabled' : ''}>${icon('bt', 22)}${state === 'wait' ? 'Connecting' : 'Connect a heart-rate watch'}</button>` : ''}`;
  const a = $('#btc'), x = $('#btx'); if (a) a.onclick = connectHR; if (x) x.onclick = () => bt?.gatt.disconnect();
}
async function connectHR() {
  try {
    const d = await navigator.bluetooth.requestDevice({ filters: [{ services: ['heart_rate'] }] }); renderBT('wait');
    d.addEventListener('gattserverdisconnected', () => { bt = null; renderBT('off', 'Watch disconnected.'); });
    const ch = await (await (await d.gatt.connect()).getPrimaryService('heart_rate')).getCharacteristic('heart_rate_measurement');
    ch.addEventListener('characteristicvaluechanged', (e) => { const v = e.target.value, n = v.getUint8(0) & 1 ? v.getUint16(1, true) : v.getUint8(1), o = $('#lhr'); if (o) o.textContent = n || '--'; });
    await ch.startNotifications(); bt = d; renderBT('on');
  } catch (e) { bt = null; renderBT('off', e.name === 'NotFoundError' ? 'No watch selected.' : 'Could not connect. Check that heart-rate broadcast is on.'); }
}

/* ---------- glimo ---------- */
const ACT = { tempo: ['Heart and tempo', () => tempoSheet()], why: ['Why this score?', () => ask('Why is my score like this?')], reach: ['Reach out', () => reachOut()], help: ['Urgent help', () => crisis()], play: ['Go to Play', () => go('play')], sleep: ['See my sleep', () => detail('sleep')], heart: ['See my heart rate', () => detail('heart')], circle: ['Open Circle', () => go('circle')], checkin: ['Start check-in', checkin] };
const QUICK = [['Why this score?', 'Why is my score like this?'], ['Coach my session', 'Coach my next session'], ['I slept badly', 'I slept badly'], ['I feel low today', 'I feel low today'], ['Who sees my data?', 'Who can see my data?']];
function renderGlimo() {
  $('#v-glimo').innerHTML = `<div class="col ca gintro">${glimo()}<h1 id="h-glimo">Hi, I’m Glimo</h1><p class="sub" style="margin-top:6px">I follow fixed rules and I’m not a clinician. Nothing you type leaves this device.</p></div><div class="col cb msgs" id="msgs" role="log" aria-live="polite" aria-label="Chat with Glimo"><div class="msg g">You slept a little less than usual this week. The rest looks close to your normal. How are you feeling?</div></div>`;
  $('#dock')?.remove(); const d = document.createElement('div'); d.className = 'dock'; d.id = 'dock'; d.hidden = tab !== 'glimo';
  d.innerHTML = `<div class="quick" role="group" aria-label="Quick replies">${QUICK.map(([t], i) => `<button type="button" class="chipb" data-q="${i}">${t}</button>`).join('')}</div><form class="composer pane"><input id="say" type="text" maxlength="400" autocomplete="off" enterkeyhint="send" placeholder="Write to Glimo" aria-label="Write to Glimo"><button type="submit" aria-label="Send">${icon('send', 22)}</button></form>`;
  shell.insertBefore(d, nav); $$('[data-q]', d).forEach((b) => { b.onclick = () => ask(QUICK[b.dataset.q][1]); });
  $('form', d).onsubmit = (e) => { e.preventDefault(); const i = $('#say'), t = i.value.trim(); if (!t) return; i.value = ''; ask(t); };
  $('#say').onfocus = $('#say').onblur = keyboard;
}
const crisisHTML = () => `<h2>You deserve support right now</h2><p>Thank you for saying it. I’m only an app, so please contact a person now.</p><a class="btn lit full" href="tel:119">${icon('phone', 20)}Call 119, then ext 8 (Indonesia)</a><p class="small" style="margin-top:10px">Outside Indonesia, call your local emergency number. If you or someone else is in danger now, call or go to the nearest emergency department.</p><button type="button" class="btn warn full" data-a="reach">Contact my clinician or my circle</button><p class="small" style="margin-top:10px">If you can, move away from anything that could cause harm and stay near someone.</p>`;
// The on-screen keyboard takes height away: only then does the bar step aside for the message field.
let fullH = innerHeight; function keyboard() { fullH = Math.max(fullH, innerHeight); const vv = visualViewport?.height ?? innerHeight; app.classList.toggle('typing', document.activeElement === $('#say') && (innerWidth < 720 || matchMedia('(pointer:coarse)').matches) && vv < fullH * .78); }
visualViewport?.addEventListener('resize', keyboard);
function bubble(html, cls) { const m = document.createElement('div'); m.className = 'msg ' + cls; m.innerHTML = html; $('#msgs').append(m); $$('[data-a]', m).forEach((b) => { b.onclick = () => ACT[b.dataset.a][1](); }); const V = $('#v-glimo'); const over = m.offsetTop + m.offsetHeight + 160 + 90 > V.scrollTop + V.clientHeight; if (over || cls !== 'me') { const target = m.offsetHeight > V.clientHeight - 330 ? m.offsetTop - 130 : V.scrollHeight; V.scrollTo({ top: target, behavior: S.settings.motion ? 'auto' : 'smooth' }); } return m; }
function ask(t) {
  if (tab !== 'glimo') go('glimo'); if (sheet) closeSheet(); const me = bubble('', 'me'); me.textContent = t; const s = score();
  const r = reply(t, { total: s.total, band: s.band.name, sleep: fmt(METRICS.sleep, summary('sleep', 'week')), pace: paceText(), track: TRACKS.find((t) => t.id === track()).name });
  const put = () => {
    if (r.kind === 'crisis') { const m = bubble(crisisHTML(), 'g wide crisis'); m.setAttribute('role', 'alert'); return; }
    if (r.kind === 'score') { if (!S.useScore) return bubble('Your score is switched off. You can turn it on from Home whenever you like.', 'g'); return bubble(`<p style="margin-bottom:6px">This week reads <b>${s.total} of 100, ${s.band.name}</b>. That is how different it is from your usual. ${s.parts.slice().sort((a, b) => b.pts - a.pts)[0].name} adds the most.</p><p class="small" style="margin-bottom:6px">Simulated, and only slightly better than chance (AUROC 0.57). A conversation starter, not a diagnosis.</p>${breakdown(s)}`, 'g wide'); }
    const e = document.createElement('p'); e.textContent = r.text; bubble(e.outerHTML + (r.act ? `<div class="acts">${r.act.map((k) => `<button type="button" class="chipb" data-a="${k}">${ACT[k][0]}</button>`).join('')}</div>` : ''), 'g');
  };
  if (r.kind === 'crisis') put(); else setTimeout(put, S.settings.motion ? 0 : 420);
}
function crisis() { openSheet('Urgent help', `<div>${crisisHTML()}</div>`, { quiet: true, ready: (b) => { $('h2', b).remove(); $('[data-a]', b).onclick = () => reachOut(); } }); }

/* ---------- circle ---------- */
const PICON = { sister: 'family', clinician: 'care', friend: 'friend' }, POS = { sister: [18, 29], clinician: [83, 33], friend: [27, 82] };
function seen(k) {
  const s = score(), c = S.checkin, u = (id) => { const m = METRICS[id]; return status(m, summary(id, 'week')).k === 'in' ? 'within usual' : status(m, summary(id, 'week')).k === 'low' ? 'a little below usual' : 'a little above usual'; }, cap = (t) => t[0].toUpperCase() + t.slice(1);
  return { score: S.useScore ? s.band.name : 'Score is off', sleep: `${fmt(METRICS.sleep, summary('sleep', 'week'))} h average, ${u('sleep')}`, heart: cap(u('heart')), activity: cap(u('activity')), rhythm: 'Close to usual', mood: c ? ['Low', 'Dim', 'Okay', 'Good', 'Bright'][c.mood] : 'No check-in yet', meds: !c ? 'No check-in yet' : { yes: 'Taken as planned', no: 'Not today', skip: 'No answer shared' }[c.meds] }[k];
}
function previewHTML() {
  const p = S.people[person], on = SIGNALS.filter(([k]) => p.share[k]);
  if (S.paused) return `<p class="t">Sharing is paused</p><p class="small">${p.name} sees “No updates right now” and nothing else.</p>`;
  if (!on.length) return `<p class="t">Nothing is shared</p><p class="small">${p.name} cannot see any of your data.</p>`;
  return `<p class="small">${icon('eye', 18).replace('class="ic"', 'class="ic" style="display:inline-block;vertical-align:-4px;margin-right:7px"')}Exactly what ${p.name.toLowerCase()} sees today</p><dl>${on.map(([k, n]) => `<div><dt>${n}</dt><dd>${seen(k)}</dd></div>`).join('')}</dl>`;
}
function lines() {
  const L = $('.lines'); if (!L) return; const w = L.clientWidth, h = L.clientHeight, c = [w / 2, h / 2]; if (!w) return;
  L.innerHTML = `<ellipse cx="${c[0]}" cy="${c[1]}" rx="${w * .30}" ry="${h * .33}" fill="none" class="orb" stroke="rgba(255,255,255,.12)"/><ellipse cx="${c[0]}" cy="${c[1]}" rx="${w * .47}" ry="${h * .53}" fill="none" stroke="rgba(255,255,255,.07)"/>` + Object.keys(POS).map((k) => { const [x, y] = [POS[k][0] / 100 * w, POS[k][1] / 100 * h - 12], on = !S.paused && Object.values(S.people[k].share).some(Boolean), a = Math.atan2(y - c[1], x - c[0]), p = [c[0] + 52 * Math.cos(a), c[1] + 52 * Math.sin(a)], q = [x - 37 * Math.cos(a), y - 37 * Math.sin(a)]; return `<path d="M${p}L${q}" ${on ? '' : 'stroke-dasharray="1 7" stroke-linecap="round"'}/>${on ? `<path class="flow" d="M${p}L${q}"/>` : ''}`; }).join('');
}
function refreshCircle() { $('#pv').innerHTML = previewHTML(); lines(); }
function renderCircle() {
  const V = $('#v-circle'), p = S.people[person];
  V.innerHTML = `<div class="col ca"><h1 id="h-circle">Your circle</h1><p class="sub">You choose who sees what.</p>
  <div class="orbit"><svg class="lines" aria-hidden="true"></svg><div class="me-orb" aria-hidden="true">You</div>${Object.entries(S.people).map(([k, q]) => `<button type="button" class="person" data-p="${k}" aria-pressed="${k === person}" style="left:${POS[k][0]}%;top:${POS[k][1]}%"><span class="o">${icon(PICON[k], 28)}</span>${q.name}</button>`).join('')}</div>
  <div class="glass card pv" data-glass id="pv" aria-live="polite"></div>
  <button type="button" class="btn lit full gap" id="reach">${icon('send', 20)}Reach out to ${p.name.toLowerCase()}</button></div><div class="col cb">
  <div class="glass card gap2" data-glass id="cons" style="margin-top:26px"><h2 style="font-size:1.08rem;margin-bottom:8px">Share with ${p.name.toLowerCase()}</h2>${SIGNALS.map(([k, n]) => toggle(n, p.share[k], '', `data-k="${k}"`)).join('')}</div>
  <div class="glass card" data-glass>${toggle('Pause all sharing', S.paused, 'Applies to everyone until you turn it back on', 'id="pause"')}</div>
  <div class="glass card list" data-glass><button type="button" id="exp">${icon('down')}<span class="grow">Export my data</span>${icon('chev', 18)}</button><button type="button" id="del">${icon('trash')}<span class="grow">Delete my data</span>${icon('chev', 18)}</button></div>
  <p class="small" style="margin:16px 2px 0">Demo people are fictional roles. Nothing is sent to anyone.</p></div>`;
  refreshCircle(); $$('.person', V).forEach((b) => { b.onclick = () => { person = b.dataset.p; const y = V.scrollTop; renderCircle(); V.scrollTop = y; $(`[data-p=${person}]`).focus({ preventScroll: true }); }; });
  $$('[data-k]', V).forEach((b) => onToggle(b, (v) => { const pv = $('#pv'), was = pv.offsetHeight, y = V.scrollTop; S.people[person].share[b.dataset.k] = v; save(); refreshCircle(); if (y > 0) V.scrollTop = y + pv.offsetHeight - was; /* the switch stays under the finger */ }));
  onToggle($('#pause'), (v) => { S.paused = v; save(); refreshCircle(); toast(v ? 'Sharing paused for everyone' : 'Sharing is back on'); });
  $('#reach').onclick = () => reachOut(person); $('#exp').onclick = exportData; $('#del').onclick = del;
}
function reachOut(who = 'clinician') {
  openSheet('Reach out', `${seg('who', 'Who to contact', Object.entries(S.people).map(([k, p]) => [k, p.name.replace('My ', '').replace(/^./, (c) => c.toUpperCase())]), who)}<label class="small" for="ta" style="display:block;margin:20px 0 8px">Your message, in your own words</label><textarea id="ta" class="area" maxlength="500">Hi, I’d like some company today. Could you call me when you have a moment?</textarea><p class="small" style="margin-top:10px">This is a demo. No message leaves this device.</p><button type="button" class="btn lit full gap" id="sendit">Try it (demo, does not send)</button><p class="small" style="margin-top:18px">In an emergency in Indonesia, call <a href="tel:119"><b>119, ext 8</b></a>. Elsewhere, call your local emergency number.</p>`, {
    quiet: true, ready: () => { radios($('#who'), (v) => { who = v; }); $('#sendit').onclick = () => { closeSheet(); toast(`Demo only. Nothing was sent to ${S.people[who].name.toLowerCase()}.`); }; } });
}
function exportData() {
  const s = score(), o = { app: 'GlowMotion companion app (demonstration)', exported: new Date().toISOString(), note: 'Biomarker values are simulated. Check-in answers and settings are the ones entered on this device.', yours: { ...S }, simulated: Object.fromEntries(Object.keys(METRICS).map((k) => [k, { unit: METRICS[k].unit, usualRange: METRICS[k].band, last30days: series(k, 'month').pts.map((p) => ({ day: p.t, value: +p.v.toFixed(2) })) }])), score: S.useScore ? { total: s.total, band: s.band.name, signals: s.parts.map(({ name, pts }) => ({ name, pts })) } : null };
  const u = URL.createObjectURL(new Blob([JSON.stringify(o, null, 2)], { type: 'application/json' })), a = document.createElement('a'); a.href = u; a.download = 'glowmotion-my-data.json'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); toast('Your data file is ready');
}
function del() {
  openSheet('Delete my data?', `<p>This removes your check-in, sharing choices and settings from this device. It cannot be undone.</p><button type="button" class="btn warn full gap2" id="yes">Delete everything</button><button type="button" class="btn ghost full gap" id="no">Keep my data</button>`, { ready: () => { $('#no').onclick = () => closeSheet(); $('#yes').onclick = () => { closeSheet(); wipe(); J.forget(); J.adopt(); person = 'sister'; applySettings(); renderAll(); go('home'); onboard(); toast('Your data was deleted'); }; } });
}

/* ---------- settings, about ---------- */
let installEvt = null; addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; });
function settings() {
  const s = S.settings;
  openSheet('Settings', `${toggle('Calm mode', s.calm, 'Softer colours and slower light, here and in the game', 'data-s="calm"')}${toggle('Reduce motion', s.motion, 'Stops drifting light and animations', 'data-s="motion"')}${toggle('Reduce transparency', s.solid, 'Solid panels instead of glass', 'data-s="solid"')}${canFull ? toggle('Full screen', isFull(), 'Hides the browser around the app', 'data-full id="fst"') : ''}<div class="sect list"><button type="button" id="hts">${icon('heart')}<span class="grow">Heart and tempo<small>${{ limit: `Limit ${S.hrLimit} bpm`, adaptive: 'Adaptive tempo', gentle: 'Gentle fixed tempo' }[pace()]}</small></span>${icon('chev', 18)}</button></div><div class="sect"><p id="tsl" style="color:#fff;font-weight:600;margin-bottom:10px">Text size</p>${seg('ts', 'Text size', [['0', 'Default'], ['1', 'Large'], ['2', 'Largest']], String(s.text))}</div><div class="sect list">${installEvt ? `<button type="button" id="inst">${icon('down')}<span class="grow">Install this app</span></button>` : ''}<button type="button" id="again">${icon('stick')}<span class="grow">See the introduction again</span></button><button type="button" id="abt">${icon('eye')}<span class="grow">About the simulated data</span></button><a href="../">${icon('arrow')}<span class="grow">Project website</span></a></div>`, {
    ready: (b) => { $$('[data-s]', b).forEach((t) => onToggle(t, (v) => { if (t.dataset.s === 'calm') energy(v ? 'calm' : 'full'); else { s[t.dataset.s] = v; if (t.dataset.s === 'motion' && v) energy('calm'); save(); applySettings(); drawCtl(); } if (t.dataset.s === 'calm') { $('#calm').setAttribute('aria-checked', v); $('#start').href = playUrl(); } })); radios($('#ts'), (v) => { s.text = +v; save(); applySettings(); renderBio(); lines(); }); $('#again').onclick = () => { closeSheet(); onboard(); }; $('#abt').onclick = about; $('#fst') && ($('#fst').onclick = toggleFull); $('#hts').onclick = tempoSheet; $('#inst')?.addEventListener('click', async () => { closeSheet(); await installEvt.prompt(); installEvt = null; }); } });
}
const about = () => openSheet('Simulated data', `<p>Every biomarker, battery level, session and score in this app is generated by code to show how GlowMotion is designed to work. None of it comes from a real person.</p><p>The one exception is optional: if you connect a heart-rate watch in Play, that reading is live. It is labelled, and it is not saved.</p><p>GlowMotion is designed to sit alongside medication and psychiatric care. It supports relapse prevention. It does not diagnose, and it does not replace treatment.</p>`);
startFull((f) => { const b = $('#full'); b.hidden = false; b.innerHTML = icon(f ? 'unfull' : 'full', 22); b.setAttribute('aria-pressed', f); b.onclick = toggleFull; $('#fst')?.setAttribute('aria-checked', f); });
$('#settings').innerHTML = icon('gear'); $('#settings').onclick = settings; $('#simchip').onclick = about;

/* ---------- onboarding ---------- */
function onboard() {
  let i = 0; const el = document.createElement('div'); el.className = 'onb'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Introduction'); el.tabIndex = -1; $('.onb')?.remove(); layer.append(el); shell.inert = true; shell.style.visibility = 'hidden';
  const c = { score: S.onboarded ? S.useScore : true };
  const draw = () => {
    light.go(...[[.5, .72, .45, 1.1], [.2, .8, .9, .95], [.8, .5, .2, .9]][i]);
    el.innerHTML = `<div class="onbtop"><div class="prog" role="img" aria-label="Step ${i + 1} of 3">${[0, 1, 2].map((n) => `<i class="${n <= i ? 'on' : ''}"></i>`).join('')}</div><span class="fxctl" hidden></span></div><div class="body">${[
      `<div class="hero3">${ring(3, 3)}<img src="./icons/mark.svg" alt="" width="84" height="84" style="position:absolute;inset:0;margin:auto"></div><h1>Move with <br>the light</h1><p>Short light stick sessions, gentle insight from a watch, and the people you trust, in one place.</p><p class="small">A demonstration with simulated health data.</p>${J.ON ? `<div class="pick" role="radiogroup" aria-label="How should the app feel?">${[['full', 'bolt', 'Full energy', 'Sound, sparks, shake'], ['calm', 'calm', 'Calm', 'Soft sound, still']].map(([k, n, t, d]) => `<button type="button" role="radio" data-fxl="${k}" data-v="${k}" aria-checked="${(J.fx.level === 'full') === (k === 'full')}">${icon(n, 26)}<b>${t}</b><span>${d}</span></button>`).join('')}</div>` : ''}`,
      `<h1>Alongside <br>your care</h1><p>GlowMotion supports relapse prevention next to medication and psychiatric care. It does not diagnose, and it never changes your medication.</p><div class="glass card gap2" data-glass>${heartForm()}</div>`,
      `<h1>Your data, <br>your choice</h1><p>Answers you enter stay on this device. You can export or delete them at any time.</p><div class="glass card gap2" data-glass>${toggle('Show my Early-Warning Score', c.score, 'How different this week is from your usual', 'id="cs"')}</div><p class="small">Sharing starts switched off for everyone. You can turn it on per person and per signal in Circle.</p>`][i]}</div>
      <button type="button" class="btn lit full" id="on">${['Begin', 'Continue', 'I agree, start the demo'][i]}</button>${i ? '<button type="button" class="btn full" id="ob" style="margin-top:6px">Back</button>' : ''}`;
    el.scrollTop = 0; drawCtl(); if ($('.pick')) radios($('.pick'), (v) => { energy(v); if (v === 'full') J.hit($('[data-fxl=full]'), 'success'); else J.play('on'); });
    if ($('#hq')) wireHeart(applyPace); $('#cs') && onToggle($('#cs'), (v) => { c.score = v; });
    $('#on').onclick = () => { if (i < 2) { i++; draw(); el.focus(); return; } S.onboarded = true; S.useScore = c.score; save(); shell.inert = false; shell.style.visibility = ''; el.classList.add('out'); setTimeout(() => el.remove(), S.settings.motion ? 0 : 500); renderHome(); aim(tab); $('.nav a[aria-current]').focus({ preventScroll: true }); };
    if ($('#ob')) $('#ob').onclick = () => { i--; draw(); el.focus(); };
  }; draw(); el.focus({ preventScroll: true });
}

/* ---------- navigation ---------- */
nav.innerHTML = `<div class="navglass"></div><svg class="navedge" aria-hidden="true"><defs><linearGradient id="ne" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".3" stop-color="#fff" stop-opacity=".2"/><stop offset=".7" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#fff" stop-opacity=".5"/></linearGradient></defs><path/></svg><div class="blob" aria-hidden="true"></div><ul>${TABS.map(([k, t]) => `<li><a href="#${k}" data-t="${k}">${k === 'play' ? `<span class="orb">${icon(k, 28)}</span>` : icon(k)}<span>${t}</span></a></li>`).join('')}</ul>`;
const blob = { el: $('.blob'), l: 0, r: 0, y: 0, h: 0, vl: 0, vr: 0, vy: 0, vh: 0, t: null, moving: true };
let navB = 12; function shapeNav() {
  const w = nav.offsetWidth, h = nav.offsetHeight, c = w / 2, r = 33, t = 18; if (!w) return; navB = app.clientHeight - nav.offsetTop - h;
  const d = `M${r} ${t}H${c - 66}C${c - 42} ${t} ${c - 38} 0 ${c} 0S${c + 42} ${t} ${c + 66} ${t}H${w - r}A${r} ${r} 0 0 1 ${w} ${t + r}V${h - r}A${r} ${r} 0 0 1 ${w - r} ${h}H${r}A${r} ${r} 0 0 1 0 ${h - r}V${t + r}A${r} ${r} 0 0 1 ${r} ${t}Z`;
  const mk = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'><path d='${d}'/></svg>`)}")`; $('.navglass').style.webkitMask = mk; $('.navglass').style.mask = mk; $('.navedge path').setAttribute('d', d); blobTo(tab, !blob.t); 
  if (light.q === 2 && !S.settings.solid) { const g = $('.navglass'); g.dataset.lift = t; app.classList.toggle('lens', lensFilter(g, $('#defs'))); } else app.classList.remove('lens');
}
function blobTo(k, snap) {
  const a = $(`.nav a[data-t=${k}]`); if (!a) return; const n = nav.getBoundingClientRect(), b = a.getBoundingClientRect(), cx = b.left - n.left + b.width / 2, play = k === 'play', w = play ? 68 : Math.min(b.width - 2, 72), h = play ? 68 : 56;
  blob.t = { l: cx - w / 2, r: cx + w / 2, y: play ? 32 : 52, h }; blob.moving = true;
  if (snap || S.settings.motion) Object.assign(blob, blob.t, { vl: 0, vr: 0, vy: 0, vh: 0 });
}
function stepBlob(dt) {
  if (!blob.moving || !blob.t) return; const t = blob.t, right = t.l > blob.l, n = 4, d = Math.min(dt, .04) / n;
  for (let i = 0; i < n; i++) for (const [p, v, k, c] of [['l', 'vl', right ? 120 : 330, right ? 19 : 28], ['r', 'vr', right ? 330 : 120, right ? 28 : 19], ['y', 'vy', 170, 22], ['h', 'vh', 170, 22]]) { blob[v] += ((t[p] - blob[p]) * k - blob[v] * c) * d; blob[p] += blob[v] * d; }
  const w = Math.max(20, blob.r - blob.l), base = t.r - t.l, sq = Math.max(.62, 1 - Math.max(0, w - base) / 260), h = blob.h * sq;
  Object.assign(blob.el.style, { width: w + 'px', height: h + 'px', borderRadius: Math.min(h / 2, 28 + (blob.h > 66 ? 12 : 0)) + 'px', transform: `translate(${blob.l}px,${blob.y - h / 2}px)` });
  if (Math.abs(t.l - blob.l) + Math.abs(t.r - blob.r) + Math.abs(blob.vl) + Math.abs(blob.vr) < .2) blob.moving = false;
}
function go(k) { if (location.hash !== '#' + k) location.hash = k; else show(k); }
function show(k) {
  if (!TABS.some((t) => t[0] === k)) k = 'home'; if (sheet) closeSheet(); if (k === tab) { $('#v-' + k).scrollTo({ top: 0, behavior: S.settings.motion ? 'auto' : 'smooth' }); return; }
  tab = k; TABS.forEach(([t]) => { const v = $('#v-' + t); v.hidden = t !== k; v.classList.toggle('in', t === k); const a = $(`.nav a[data-t=${t}]`); if (t === k) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  $('#dock').hidden = k !== 'glimo'; app.dataset.tab = k; document.title = `${TABS.find((t) => t[0] === k)[1]} | GlowMotion`; aim(k); blobTo(k); act(); if (J.full()) { blob.vh = 640; blob.vy = -160; J.splash(nav, (blob.t.l + blob.t.r) / 2, blob.t.y); requestAnimationFrame(() => J.countUp($('#v-' + k))); }
  if (k === 'home') renderHome(); if (k === 'biomarkers') renderBio(); if (k === 'circle') lines(), refreshCircle(); if (k === 'play') { if (stick) { stick.size(); act(); } else ensureStick(); } $('#v-' + k).scrollTop = 0;
}
addEventListener('hashchange', () => show(location.hash.slice(1)));
$$('.nav a').forEach((a) => a.addEventListener('click', () => { if (a.dataset.t === tab) show(tab); }));
$('.brand').addEventListener('click', () => { if (tab === 'home') show('home'); });

/* ---------- frame loop ---------- */
const forced = Q.has('q') ? Math.max(0, Math.min(2, +Q.get('q') || 0)) : null; light.q = forced ?? (matchMedia('(pointer:coarse)').matches ? 1 : 2);
const setQ = (q) => { light.q = q; light.size(); app.classList.toggle('lowq', q === 0); if (stick) { stick.dprCap = q ? 2 : 1; stick.size(); } shapeNav(); };
const tilt = [0, 0], tiltTo = [0, 0]; let prev = 0, frame = 0, slow = 0, seenF = 0, warm = 0;
addEventListener('pointermove', (e) => { const r = app.getBoundingClientRect(); tiltTo[0] = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - .5) * 2)); tiltTo[1] = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - .5) * 2)); act(); }, { passive: true });
addEventListener('deviceorientation', (e) => { if (e.gamma === null) return; tiltTo[0] = Math.max(-1, Math.min(1, e.gamma / 30)); tiltTo[1] = Math.max(-1, Math.min(1, (e.beta - 45) / 30)); });
addEventListener('pointerdown', (e) => { if (!J.full() || hush(e.target)) return; const r = app.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right) return; light.ripple(e.clientX - r.left, e.clientY - r.top); }, { passive: true });
addEventListener('pointermove', (e) => { if (!J.full()) return; const r = app.getBoundingClientRect(); light.pt[0] = e.clientX - r.left; light.pt[1] = e.clientY - r.top; light.ptTo = 1; }, { passive: true });
addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') light.ptTo = 0; }); document.documentElement.addEventListener('pointerleave', () => { light.ptTo = 0; });
$$('.view').forEach((v) => v.addEventListener('scroll', act, { passive: true }));
function panels() {
  const a = app.getBoundingClientRect(), k = a.width / app.clientWidth || 1, onb = $('.onb'), v = onb || $('#v-' + tab), o = onb ? 1 : +getComputedStyle(v).opacity;
  return $$('[data-glass]', v).map((e) => { const r = e.getBoundingClientRect(); return { r: [(r.left - a.left) / k, (r.top - a.top) / k, r.width / k, r.height / k], rad: +e.dataset.r || 28, o }; }).filter((p) => p.r[1] < light.h && p.r[1] + p.r[3] > 0);
}
function loop(now) {
  requestAnimationFrame(loop); const raw = (now - prev) / 1000, dt = Math.min(.05, raw); prev = now; frame++; if (document.hidden) return;
  const still = S.settings.motion, busy = now - lastAct < 1500; stepBlob(dt);
  if (!still) { tilt[0] += (tiltTo[0] - tilt[0]) * (1 - Math.exp(-dt * 4)); tilt[1] += (tiltTo[1] - tilt[1]) * (1 - Math.exp(-dt * 4)); if (busy) app.style.setProperty('--tx', tilt[0].toFixed(3)); } else tilt.fill(0);
  light.tilt = tilt; const ob = !!$('.onb'); light.top = ob ? 0 : 64; light.bot = ob ? 9999 : light.h - navB - 12; loop.acc = (loop.acc || 0) + dt;
  if (busy || (!still && frame % 2 === 0)) { light.draw(loop.acc, panels()); loop.acc = 0; }
  if (tab === 'play' && stick && !$('.onb') && $('#v-play').scrollTop < 420 && (busy || !still)) stick.draw(dt, tilt, still);
  if (forced === null && raw < .25) { warm += raw; if (warm > 2.5) { seenF++; slow += raw; if (seenF === 70) { if (slow / 70 > 1 / 42 && light.q > 0) { setQ(light.q - 1); warm = 1; } seenF = slow = 0; } } }
}
new ResizeObserver(() => { light.size(); stick?.size(); shapeNav(); if (tab === 'biomarkers' && !sheet) renderBio(); lines(); act(); }).observe(app);

/* ---------- start ---------- */
function renderAll() {  renderHome(); renderPlay(); renderGlimo(); renderCircle(); if (tab === 'play') ensureStick(); }
J.adopt(); J.start(app, hush); renderAll(); applySettings(); drawCtl(); light.size(); app.classList.toggle('lowq', light.q === 0);
show(location.hash.slice(1) || 'home'); if (!S.onboarded) onboard();
requestAnimationFrame((t) => { prev = t; requestAnimationFrame(loop); });
document.fonts.ready.then(() => { shapeNav(); blobTo(tab, true); });
setTimeout(() => (window.requestIdleCallback ?? setTimeout)(() => { if (light.q > 0) ensureStick(); }), 1100);   // warm up the 3D view so opening Play does not stutter
// The game or the site may have changed the shared choice while this page was in the background.
const resync = () => { const c = S.settings.calm; J.adopt(); if (c !== S.settings.calm) energy(S.settings.calm ? 'calm' : 'full'); drawCtl(); };
addEventListener('storage', (e) => { if (e.key === 'gm.fx') resync(); }); addEventListener('pageshow', (e) => { if (e.persisted) { $$('.warp').forEach((w) => w.remove()); resync(); } });
export const api = { go, show, hue, $, $$, app, layer, sheet: () => sheet, closeSheet, ask, S, stick: () => stick, light, toast, setPerson: (k) => { person = k; renderCircle(); } };
window.__app = api;
if (isDemo) import('./demo.js').then((m) => m.run(api));
if ('serviceWorker' in navigator && !isPreview && (location.protocol === 'https:' || Q.has('sw'))) navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
