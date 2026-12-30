import { Stage, laneX } from './scene.js';
import { Cards } from './cards.js';
import { pulseWave } from './models.js';
import { Synth, renderTrack } from './audio.js';
import { SONGS, TRACKS, buildChart } from './songs.js';
import { Clock, Session } from './engine.js';
import * as gm from './gmfx.js';
import { ZONE, LANE_NAMES, WATCH_DAY, HandInput, median, feedback, zoneOf, safetyPlan, readHandoff } from './core.js';

const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const Q = new URLSearchParams(location.search), KEY = 'glowmotion.play.v1';
const coarse = matchMedia('(pointer:coarse)').matches, reducedQ = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- saved state (this browser only) ---------- */
let save = { volume: 80, assist: false, onehand: false, seated: false, view: '', quality: 'auto', offset: 0, input: coarse ? 'touch' : 'keys', best: {} };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* private mode */ }
delete save.age; // older versions stored it
const health = { age: '', meds: '', limit: '' }; // kept in memory only
let link = readHandoff(); // settings from the companion app, read from the hash and never stored
function applyLink() { link = readHandoff(location.hash); if (link.limit) health.limit = String(link.limit); if (link.meds) health.meds = link.meds; }
applyLink(); addEventListener('hashchange', () => { applyLink(); syncHealth(); });
const plan = () => safetyPlan({ ...health, fixed: isFixed() });
const isFixed = () => link.fixed || (link.badLimit && !safetyPlan(health).limit);
const mustAsk = () => !health.meds && !plan().limit && !isFixed();
const fromApp = () => (link.badLimit ? 'The limit sent by the GlowMotion app could not be read. Please enter it here if you have one.' : link.fixed || link.limit ? `Set in the GlowMotion app: ${[link.fixed && 'gentle steady tempo', link.limit && `limit ${link.limit} BPM`].filter(Boolean).join(', ')}.` : link.adaptive ? (link.meds ? 'Set in the GlowMotion app: adaptive tempo.' : 'The GlowMotion app asked for adaptive tempo. Please answer this question first.') : '');
if (save.input === 'motion') save.input = coarse ? 'touch' : 'keys'; // permission must be granted again
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode */ } };
const auto = Q.get('auto') === '1', clean = Q.get('clean') === '1', seatedQ = Q.get('seated') === '1', viewQ = /^(dance|lane)$/.test(Q.get('view')) ? Q.get('view') : '', manual = Q.get('manual') === '1';
// Full / Calm and sound are the shared gm.fx state (also used by the site and the app)
const linkCalm = Q.get('calm') === '1' && gm.fx.level === 'full'; // ?calm=1 counts for this visit only, so the stored choice is put back
if (linkCalm) {
  const stored = JSON.stringify({ level: gm.fx.level, sound: gm.fx.sound }); gm.fx.setLevel('calm');
  try { localStorage.setItem('gm.fx', stored); } catch { /* private mode */ }
}
/** Dance view (large coach, move cards) or Lane view (light road). Until the player chooses, phone motion starts in Dance view. */
const viewNow = () => (auto && viewQ) || save.view || viewQ || (save.input === 'motion' && !auto ? 'dance' : 'lane');
const calmOn = () => gm.fx.level !== 'full';

// Frame-exact capture: timers used by the FX engine follow the stepped clock
const vClock = { t: performance.now(), q: [] };
if (manual) { performance.now = () => vClock.t; window.requestAnimationFrame = (f) => vClock.q.push(f); }

/* ---------- audio ---------- */
let ctx = null, synth = null, clock = null;
function audio() {
  if (!ctx) {
    ctx = manual ? null : new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    clock = new Clock(ctx); if (manual) clock.manual = 0; else synth = new Synth(ctx, { calm: calmOn() });
    synth?.setVolume(save.volume / 100); synth?.setMuted(muted());
  }
  if (ctx && ctx.state === 'suspended') return Promise.race([ctx.resume().catch(() => {}), new Promise((r) => setTimeout(r, 500))]);
  return Promise.resolve();
}
const outLatency = () => (ctx && ctx.state === 'running' ? Math.min(0.35, ctx.outputLatency || ctx.baseLatency || 0) : 0);

/* ---------- screens ---------- */
let screen = 'load', ses = null, stage;
function show(name, focus = true) {
  screen = name; document.body.dataset.screen = name;
  for (const s of $$('.screen')) s.hidden = s.id !== 's-' + name && !(name === 'pause' && s.id === 's-play');
  $('#s-play').inert = name === 'pause';
  stage.setMode(name === 'play' || name === 'pause' ? 'play' : 'menu');
  if (name === 'tracks') drawTracks(); if (['calibrate', 'settings', 'setup'].includes(name)) syncSettings(); if (name !== 'calibrate') stopCal();
  if (focus) $('#s-' + name).querySelector('h1,h2')?.focus({ preventScroll: true });
}
const star = (on) => `<svg viewBox="0 0 24 24" class="${on ? 'on' : ''}"><path d="M12 2.6l2.8 6 6.6.8-4.9 4.5 1.3 6.5L12 17.2l-5.8 3.2 1.3-6.5L2.6 9.4l6.6-.8z"/></svg>`;
const stars = (n) => `<span class="stars" role="img" aria-label="${n} of 5 stars">${[1, 2, 3, 4, 5].map((i) => star(i <= n)).join('')}</span>`;
function planText() {
  const p = plan(), bad = health.limit !== '' && p.limit == null;
  if (isFixed()) return `The tempo stays gentle and steady${link.fixed ? ', as set in the GlowMotion app' : ''}.${p.limit ? ` The game pauses above ${Math.round(p.ref * ZONE.pause)} BPM.` : ''}`;
  if (p.limit) return `With your limit of ${p.limit} BPM, the music eases above ${Math.round(p.ref * ZONE.high)} BPM and pauses above ${Math.round(p.ref * ZONE.pause)} BPM.`;
  const note = bad ? 'The limit needs to be between 70 and 200 BPM. ' : '';
  if (!health.meds) return note || 'Not answered yet. The game asks before the first track.';
  return note + (p.mode === 'gentle' ? 'The tempo stays gentle and steady, because the usual heart rate estimate may be too high with this kind of medicine.' : 'The music adapts to keep the heart rate in the moderate zone.');
}
let setupTrack = null, setupFrom = 'tracks';
function openSetup(track = null) { setupTrack = track; setupFrom = screen; $('#setupgo').textContent = track ? 'Start' : 'Done'; show('setup'); }
function syncHealth() {
  for (const el of $$('[data-health]')) if (el !== document.activeElement) el.value = health[el.dataset.health];
  $$('#medseg button').forEach((b, i) => { const on = b.dataset.meds === health.meds; b.setAttribute('aria-checked', on); b.tabIndex = on || (!health.meds && !i) ? 0 : -1; });
  $$('.planline').forEach((p) => { p.textContent = p.id === 'setupplan' && !health.meds && health.limit === '' && !isFixed() ? '' : planText(); });
  $('#fromapp').textContent = fromApp(); $('#fromapp').hidden = !fromApp();
  $('#setupgo').dataset.fx = setupTrack ? 'impact' : 'nav'; $('#setupgo').disabled = !!setupTrack && mustAsk();
}
addEventListener('input', (e) => { const k = e.target.dataset?.health; if (k) { health[k] = e.target.value; syncHealth(); } });
$('#setupback').onclick = () => show(setupFrom); $('#setupgo').onclick = () => (setupTrack ? start(setupTrack) : show(setupFrom));
function drawTracks() {
  $('#tracklist').innerHTML = TRACKS.map((id) => { const s = SONGS[id], b = save.best[id];
    return `<button class="track" data-fx="${mustAsk() ? 'open' : 'impact'}" data-track="${id}"><canvas aria-hidden="true"></canvas><b>${s.title}</b><span class="m">${s.mood}, ${s.bpm} BPM, ${Math.round(s.seconds)} s</span><span class="best">${b ? `Best ${b.score.toLocaleString('en')} ${stars(b.stars)}` : 'Not played yet'}</span></button>`; }).join('');
  const col = ['#4FE3FF', '#9c84ff', '#FF4FA3', '#FFC24B'];
  $$('.track').forEach((el) => { const s = SONGS[el.dataset.track], c = el.querySelector('canvas'), d = 2, w = c.width = c.clientWidth * d, h = c.height = c.clientHeight * d, g = c.getContext('2d'); g.lineCap = 'round';
    const notes = buildChart(s).filter((n) => n.beat >= 16 && n.beat < (w < 260 ? 24 : 40)), span = w < 260 ? 8 : 24; // a real slice of the chart
    for (const n of notes) { const x = (n.beat - 16 + 0.5) / (span + 0.5) * w, y = (n.lane + 0.5) / 4 * h; g.strokeStyle = col[n.lane]; g.lineWidth = 9 * d / (w < 260 ? 1.2 : 1); g.beginPath(); g.moveTo(x, y); g.lineTo(x + 0.1, y); g.stroke(); } });
  $$('#inputseg button').forEach((b) => { const m = b.dataset.input; b.hidden = coarse ? m === 'keys' : m === 'touch'; b.setAttribute('aria-checked', m === save.input); b.tabIndex = m === save.input ? 0 : -1; });
  $('#inputhint').textContent = { keys: 'Left hand D F, right hand J K. Arrow keys work alone.', touch: 'Tap with two thumbs when a light reaches its ring.', swipe: 'Swipe in the direction of the arrow.', motion: 'One phone moves both GlowSticks on screen.' }[save.input];
  syncSettings();
}
function syncView() {
  const v = viewNow(); if (stage) stage.view = v; document.body.dataset.view = v; for (const b of $$('[data-view]:not(body)')) { const on = b.dataset.view === v; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; }
}
function syncSettings() {
  syncView();
  syncHealth();
  for (const el of $$('[data-set]')) { const k = el.dataset.set; if (el.type === 'checkbox') el.checked = k === 'calm' ? calmOn() : save[k]; else el.value = save[k]; }
  $('#calval').textContent = $('#calval2').textContent = `${save.offset > 0 ? '+' : ''}${save.offset} ms`;
}
addEventListener('input', (e) => {
  const k = e.target.dataset?.set; if (!k) return; if (k === 'calm') { gm.fx.setLevel(e.target.checked ? 'calm' : 'full'); return; }
  save[k] = e.target.type === 'checkbox' ? e.target.checked : ['volume', 'offset'].includes(k) ? +e.target.value : e.target.value;
  if (k === 'volume') synth?.setVolume(save.volume / 100); if (k === 'quality') stage.setQuality(save.quality);
  store(); syncSettings();
});
const muted = () => !gm.fx.sound || gm.fx.level === 'off';
function syncFx() {
  for (const b of $$('[data-fxset]')) b.setAttribute('aria-pressed', b.dataset.fxset === 'calm' ? calmOn() : gm.fx.sound);
  stage?.setCalm(calmOn(), reducedQ.matches); synth?.setCalm(calmOn()); synth?.setMuted(muted()); syncSettings();
}
addEventListener('gmfx', syncFx);
gm.bind(); gm.camera(null, (v) => { if (stage) stage.shakeV = v; });
addEventListener('click', (e) => {
  const b = e.target.closest('button,a'); if (!b) return; const d = b.dataset;
  if (d.fxset) {
    if (d.fxset === 'calm') gm.fx.setLevel(calmOn() ? 'full' : 'calm'); else gm.fx.setSound(!gm.fx.sound);
    gm.hit(b, b.getAttribute('aria-pressed') === 'true' ? 'on' : 'off', e); if (screen === 'play') b.blur(); return;
  }
  if (b.tagName === 'BUTTON' && screen !== 'play') audio();
  if (d.go) show(d.go); else if (d.act === 'tutorial') start('tutorial'); else if (d.act === 'setup') openSetup(); else if (d.meds) { health.meds = d.meds; syncHealth(); }
  else if (d.track) { if (mustAsk()) openSetup(d.track); else start(d.track); }
  else if (d.input) { if (d.input === 'motion') show('motion'); else { save.input = d.input; motionOff(); store(); drawTracks(); $(`#inputseg [data-input=${d.input}]`).focus(); } }
  else if (d.effort) setEffort(d.effort); else if (d.view) { save.view = d.view; store(); syncView(); }
});
addEventListener('keydown', (e) => { // arrow keys inside radio groups
  const g = e.target.closest?.('[role=radiogroup]'); if (!g || screen === 'play' || !/^Arrow/.test(e.key)) return;
  const l = [...g.children].filter((x) => !x.hidden), i = l.indexOf(e.target), n = l[(i + (/Right|Down/.test(e.key) ? 1 : -1) + l.length) % l.length]; e.preventDefault(); n.focus(); if (n.dataset.input !== 'motion') n.click();
});
$('#clearscores').onclick = (e) => { save.best = {}; store(); e.target.textContent = 'Cleared'; };

/* ---------- session ---------- */
let lastTrack = 'calm', lastState = null, capIdx = -1, busy = false, endTimer = 0, shownScore = 0;
async function start(id, o = {}) {
  if (busy) return; busy = true; clearTimeout(endTimer); lastTrack = id; const song = SONGS[id];
  await audio(); if (clock.pausedT != null) await clock.resume(); synth?.fadeMusic(1); synth?.setCalm(calmOn());
  const mot = save.input === 'motion' && !o.auto;
  ses = new Session({ song, clock, synth, opts: { calm: calmOn(), oneHand: save.onehand, auto: !!o.auto, age: health.age || null, limit: o.auto ? link.limit : health.limit, fixed: o.auto ? link.fixed || link.badLimit : isFixed(), meds: id === 'tutorial' ? health.meds || 'no' : health.meds, latency: outLatency() + (o.auto ? 0 : save.offset / 1000 + (mot ? 0.05 : 0)), scale: mot ? 1.4 : id === 'tutorial' || calmOn() ? 1.25 : 1 }, on: {
    judge(v, n, err) {
      if (v === 'miss') { stage.miss(); if (!clock.silent) synth?.dip(); if (!song.captions) pop('Miss', 'miss'); } else { if (synth && !clock.silent) { synth.hit(song, n.deg, v); if (v === 'perfect') synth.thump(0.12); } stage.hit(v, n, ses.board.combo); milestone(ses.board.combo, song, v); pop({ perfect: 'Perfect', great: 'Great', good: 'Good' }[v], v, v === 'perfect' ? '' : err < 0 ? 'early' : 'late'); if (!o.auto && coarse) navigator.vibrate?.(v === 'perfect' ? 18 : 10); }
      const c = ses.board.combo; $('#combo').classList.toggle('on', c >= 5 && !song.captions); if (c >= 5) { $('#combo b').textContent = c; if (v === 'perfect') gm.wiggle($('#combo b'), 0.5); } $('#acc').textContent = Math.round(ses.board.accuracy * 100) + '%';
    },
    swing(l, hit) { stage.swing(l, hit); if (!hit && !clock.silent) synth?.whoosh(); },
    cooldown(c) { const P = ses.plan; $('#coolmsg').textContent = `The simulated heart rate went above ${P.limit ? `your limit of ${Math.round(P.ref * ZONE.pause)} BPM` : '85%'}. The game waits until it settles below ${P.limit ? Math.round(P.ref * ZONE.resume) + ' BPM' : '70%'}. Breathe with Nara and the ring.`; $('#cool').hidden = !c; $('#pop').textContent = ''; $('#combo').classList.remove('on'); if (!c) setEffort('auto'); },
    end: finish,
  } });
  stage.setOneHand(save.onehand); syncView(); stage.coach?.setChart(ses.notes, song.bpm, id, { beats: song.beats }); cards?.set(ses.notes, save.onehand); lastCombo = 0; finale = false; const ef = Q.get('effort'); setEffort(o.auto && ef ? ef : 'auto');
  upb = (calmOn() || id === 'calm' || id === 'tutorial' ? 10 : 13) * 60 / song.bpm; shownScore = 0; capIdx = -1; lastState = null;
  $('#score').textContent = '0'; $('#acc').textContent = '100%'; $('#combo').classList.remove('on'); $('#cool').hidden = true; $('#caption').hidden = true; $('#pop').textContent = ''; $('#count').textContent = '';
  document.body.classList.toggle('tut', id === 'tutorial'); document.body.classList.toggle('gentle', ses.gentle); laneLabels(); show('play', false); document.activeElement?.blur?.(); if (mot) navigator.wakeLock?.request('screen').catch(() => {});
  busy = false;
}
let upb = 6, finale = false, lastCombo = 0;
/** FX for a hit. Everything here is display and sound; judging has already happened on audio time. */
function milestone(c, song, v) {
  const was = c < lastCombo ? 0 : lastCombo, over = (n) => was < n && c >= n; lastCombo = c;
  const k = over(50 * Math.max(1, Math.floor(c / 50))) ? 0.85 : over(25) ? 0.65 : over(10) ? 0.45 : 0;
  if (!k) { if (v === 'perfect') gm.shake(0.16); return; }
  gm.shake(k); stage.boom(k); if (!clock.silent) synth?.milestone(song, k); gm.wiggle($('#combo b'), 2); gm.wiggle($('#score'), 1);
}
function doFinale() {
  finale = true; if (ses.board.accuracy < 0.3) return; // nothing to celebrate, stay gentle
  gm.shake(0.8); stage.boom(1); if (!clock.silent) synth?.milestone(ses.song, 1); for (let l = 0; l < 4; l++) stage.hit('perfect', { lane: l }, 0);
}
/** notes in the next two beats: many notes mean less camera movement */
function density() { let n = 0; for (const x of ses.notes) if (x.state === 'pending') { if (x.beat > ses.viewBeat + 2) break; n++; } return n; }
function setEffort(k) { if (ses) ses.heart.effort = k; $$('#effort button').forEach((b) => b.setAttribute('aria-checked', b.dataset.effort === k)); }
let popT = 0; // while hits keep coming the word stays lit and only nudges in size, so it never flickers
function pop(t, cls, sub = '') { const p = $('#pop'), s = document.createElement('span'); s.className = cls + (p.firstChild && clock.now() * 1000 - popT < 1200 ? ' keep' : ''); popT = clock.now() * 1000; s.textContent = t; if (sub) { const m = document.createElement('small'); m.textContent = sub; s.append(m); } p.replaceChildren(s); }
let counting = 0;
function pause() { if (screen !== 'play' || !ses || ses.done || counting) return; clock.pause(); show('pause'); $('#resume').focus(); }
async function resume() {
  if (screen !== 'pause') return; show('play', false); document.activeElement?.blur?.(); const id = ++counting;
  for (const n of ['3', '2', '1']) { $('#count').textContent = n; await new Promise((r) => setTimeout(r, 650)); if (counting !== id) return; if (document.hidden) { counting = 0; $('#count').textContent = ''; show('pause'); return; } }
  $('#count').textContent = ''; await clock.resume(); if (ses) ses.lastT = clock.now(); counting = 0;
}
$('#pausebtn').onclick = pause;
// Mobile browsers can drop the click that follows a fast swipe, so HUD buttons also react to the pointer itself.
$('#pausebtn').addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' && screen === 'play') { gm.hit($('#pausebtn'), 'close', e); pause(); } });
$('#effort').addEventListener('pointerup', (e) => { const b = e.target.closest('button'); if (b) setEffort(b.dataset.effort); });
 $('#resume').onclick = resume;
$('#restart').onclick = () => start(lastTrack); $('#quit').onclick = () => { ses = null; synth?.fadeMusic(0); clock.resume(); show('tracks'); };
document.addEventListener('visibilitychange', () => { if (document.hidden && !auto) pause(); });

let cards = null;
function laneLabels() {
  const L = $('#lanes'); L.replaceChildren(); if (ses.o.auto && clean) return;
  const k = [['\u2190', 'D'], ['\u2191', 'F'], ['\u2192', 'J'], ['\u2193', 'K']];
  for (let i = 0; i < 4; i++) { const s = document.createElement('span'); s.textContent = LANE_NAMES[i]; if (!coarse && !ses.o.auto) { const kb = document.createElement('kbd'); kb.textContent = k[i][1]; s.append(kb); } L.append(s); }
}
function placeLabels() { // project lane positions so labels sit under the rings
    if (stage.blend < 0.99) { $('#lanes').style.opacity = 0; return; } $('#lanes').style.opacity = 1;
  if (stage.view === 'dance') { const w = coarse ? innerWidth / 4 : Math.min(150, innerWidth / 7); [...$('#lanes').children].forEach((s, i) => { s.style.left = innerWidth / 2 + (i - 1.5) * w + 'px'; s.style.top = innerHeight - 40 + 'px'; }); return; }
  [...$('#lanes').children].forEach((s, i) => { const p = stage.tmp.set(laneX(i), 0, 0.95).project(stage.cam); s.style.left = (p.x * 0.5 + 0.5) * innerWidth + 'px'; s.style.top = (-p.y * 0.5 + 0.5) * innerHeight + 4 + 'px'; });
}

/* ---------- HUD ---------- */
const arc = (a, b, r = 42, cx = 75, cy = 66) => { const p = (k) => { const t = Math.PI * (0.8 + 1.4 * k); return `${(cx + r * Math.cos(t)).toFixed(2)} ${(cy + r * Math.sin(t)).toFixed(2)}`; }; return `M${p(a)}A${r} ${r} 0 ${(b - a) * 1.4 > 1 ? 1 : 0} 1 ${p(b)}`; };
const gk = (pct) => Math.min(1, Math.max(0.01, (pct - 0.35) / 0.65)); // gauge covers 35-100% of HRmax
$('#arcbg').setAttribute('d', arc(0, 1)); $('#arczone').setAttribute('d', arc(gk(ZONE.low), gk(ZONE.high), 51));
let hudT = 0, wavePh = 0;
function hud(dt) {
  const b = ses.board; shownScore += (b.score - shownScore) * Math.min(1, dt * 12); const s = Math.round(shownScore).toLocaleString('en'), el = $('#score'); if (el.textContent !== s) el.textContent = s;
  $('#bar i').style.transform = `scaleX(${Math.min(1, Math.max(0, ses.viewBeat / ses.song.beats))})`;
  wavePh += dt * ses.heart.hr / 60; hudT += dt; if (hudT < 0.066) return; hudT = 0;
  const h = ses.heart, z = zoneOf(h.pct), a = ses.adapt; $('#wbpm').textContent = Math.round(h.hr); $('#whrv').textContent = Math.round(h.hrv(ses.elapsed)); $('#arcfg').setAttribute('d', arc(0, gk(h.pct)));
  let d = ''; for (let i = 0; i <= 60; i++) d += `${i ? 'L' : 'M'}${(25 + i * 100 / 60).toFixed(1)} ${(141 - pulseWave(i / 60 * 3 + wavePh) * 17).toFixed(1)}`; $('#wave').setAttribute('d', d);
  const st = ses.phase === 'cooldown' ? 'Cooling down' : ses.gentle ? 'Gentle steady tempo' : z === 'above' || z === 'pause' ? (a.tempo < 1 ? `Above zone, music ${Math.round(a.tempo * 100)}%` : 'Above zone') : a.tempo < 1 ? `Easing back, ${Math.round(a.tempo * 100)}%` : z === 'in' ? 'In the zone' : 'Warming up';
  if (st !== lastState) { lastState = st; $('#wstate').textContent = st; }
  if (ses.phase === 'cooldown') $('#coolhr').textContent = `${Math.round(h.hr)} BPM`;
  if (ses.song.captions) { let i = -1; ses.song.captions.forEach((c, k) => { if (ses.viewBeat >= c[0]) i = k; }); if (i !== capIdx) { capIdx = i; const c = $('#caption'); c.hidden = false; const C = ses.song.captions[i]; c.textContent = caption((ses.o.oneHand && C[2]) || (save.input === 'motion' && C[3]) || C[1]); stage.glimo.userData.cheer?.(); } }
}

const caption = (t) => (stage.view !== 'dance' ? t : t.replace('a light reaches its ring', 'a card reaches the frame').replace('Joined lights mean', 'A card with both arms out means').replace('For joined lights', 'For a card with both arms out'));

/* ---------- results ---------- */
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
function hrChart(r) {
  const W = innerWidth < 820 ? 370 : 600, H = 210, L = 40, R = 12, T = 12, B = 26, h = r.history, tm = Math.max(10, h.at(-1)?.t || 10), x = (t) => L + t / tm * (W - L - R), lo = 50, hi = Math.max(r.hrMax * 0.92, 160), y = (v) => T + (hi - v) / (hi - lo) * (H - T - B), z0 = r.hrMax * ZONE.low, z1 = r.hrMax * ZONE.high;
  const line = h.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)} ${y(p.hr).toFixed(1)}`).join(''); let cool = '', c0 = null;
  h.forEach((p, i) => { if (p.cool && c0 == null) c0 = p.t; if (c0 != null && (!p.cool || i === h.length - 1)) { cool += `<rect x="${x(c0)}" y="${T}" width="${x(p.t) - x(c0)}" height="${H - T - B}" fill="#4FE3FF" opacity=".12"/><text x="${(x(c0) + x(p.t)) / 2}" y="${H - B - 8}" text-anchor="middle">cool-down</text>`; c0 = null; } });
  const pk = h.reduce((a, b) => (b.hr > a.hr ? b : a), h[0]), pa = x(pk.t) > W - 90 ? 'end' : 'middle';
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Simulated heart rate over the session, peak ${Math.round(pk.hr)} BPM">${r.gentle ? '' : `<rect x="${L}" y="${y(z1)}" width="${W - L - R}" height="${y(z0) - y(z1)}" fill="#7C5CFF" opacity=".24"/><text x="${L + 8}" y="${y(z1) + 16}" class="hl">${r.limit ? `Your zone, limit ${r.limit}` : 'Moderate zone 64-76%'}</text>`}${cool}
  ${[60, 100, 140].map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#b9b2d6" stroke-opacity=".16"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('')}<path d="${line}" fill="none" stroke="#4FE3FF" stroke-width="2.5" stroke-linejoin="round"/><circle cx="${x(pk.t)}" cy="${y(pk.hr)}" r="4.5" fill="#fff"/><text class="hl" x="${x(pk.t)}" y="${y(pk.hr) - 11}" text-anchor="${pa}">peak ${Math.round(pk.hr)}</text>
  <text x="${L}" y="${H - 6}">0:00</text><text x="${W - R}" y="${H - 6}" text-anchor="end">${mmss(tm)}</text></svg>`;
}
const pc = (x) => (x == null ? '-' : Math.round(x * 100) + '%');
function finish(r) {
  const tut = r.track === 'tutorial'; let isBest = false;
  if (!r.auto && !tut && r.hits) { const b = save.best[r.track]; if (!b || r.score > b.score) { isBest = !!b; save.best[r.track] = { score: r.score, stars: r.stars }; store(); } }
  const sd = r.sd == null ? 'no data' : `\u00b1${Math.round(r.sd)} ms`, act = `${r.activeMin.toFixed(1)} min`;
  $('#s-results').innerHTML = `<div class="res-top"><div>${$('.card .fxbar').outerHTML}<h2 tabindex="-1">${r.title}${r.auto ? ' (autoplay demo)' : ''}</h2><p class="res-score">${r.score.toLocaleString('en')}</p>${stars(r.stars)}${isBest ? ' <b>New best</b>' : ''}
    <dl class="facts"><div><dt>Accuracy</dt><dd>${Math.round(r.accuracy * 100)}%</dd></div><div><dt>Timing consistency</dt><dd>${sd}</dd></div><div><dt>Active time</dt><dd>${act}</dd></div><div><dt>Longest combo</dt><dd>${r.maxCombo}</dd></div>${r.oneHand || save.input === 'motion' && !r.auto ? '' : `<div><dt>Left / right stick</dt><dd>${pc(r.left)} / ${pc(r.right)}</dd></div>${r.doubles ? `<div><dt>Both sticks together</dt><dd>${r.doublesHit} of ${r.doubles}</dd></div>` : ''}`}</dl>${r.oneHand ? '<p class="fine note">Played with one hand. The highest score is the same as with two.</p>' : save.input === 'motion' && !r.auto ? '<p class="fine note">One phone moved both GlowSticks, so there is no left and right result.</p>' : ''}
    <div class="row"><button class="btn primary" id="again" data-fx="${tut ? 'nav' : 'impact'}">${tut ? 'Choose a track' : 'Play again'}</button><button class="btn" id="other" data-fx="nav">${tut ? 'Repeat tutorial' : 'Other tracks'}</button><a class="btn" href="../">About the project</a></div></div>
    <div><div class="say"><b>Glimo</b>${feedback(r).join(' ')}</div><div class="chart"><h3>Heart rate this session (simulated, BPM)</h3>${hrChart(r)}</div></div></div>
    <div class="feeds"><h3>How a session feeds the Early-Warning Score</h3><p class="what">The score compares recent days with your own usual pattern.</p><table><tr><th>Signal</th><th>Today</th><th>What it is compared with</th></tr>
    <tr><td>Rhythm timing</td><td>${sd}</td><td>Your own usual consistency over several weeks, never other people.</td></tr>
    <tr><td>Activity</td><td>${act} active; ${WATCH_DAY.steps.toLocaleString('en')} steps, from the watch, simulated</td><td>Your own usual level. Only a lasting change counts.</td></tr>
    <tr><td>Heart rate and HRV</td><td>${Math.round(r.avgHr)} BPM, HRV ${Math.round(r.avgHrv)} ms, simulated</td><td>Your own usual resting values, measured away from exercise. Session values only guide the tempo.</td></tr>
    <tr><td>Sleep</td><td>${WATCH_DAY.sleepH} h ${WATCH_DAY.sleepM} min, from the watch, simulated</td><td>Your own usual hours and bedtimes.</td></tr>
    <tr><td>Check-in</td><td>Not part of this demo</td><td>Your own usual answers to a one-minute daily question about mood and medication.</td></tr></table>
    <p class="fine">One session never sets the score, and points and stars are only for fun. The score cannot tell what will happen and is not a diagnosis. It is a starting point for a conversation with a person you trust or your care team.</p></div>`;
  $('#again').onclick = () => (tut ? show('tracks') : start(lastTrack)); $('#other').onclick = () => (tut ? start('tutorial') : show('tracks'));
  if (!r.auto && r.hits) gm.play('success'); show('results'); $('#s-results').scrollTop = 0; stage.glimo.userData.cheer?.(); window.dispatchEvent(new CustomEvent('glowplay:end', { detail: r }));
  if (r.auto && Q.get('loop') !== '0') endTimer = setTimeout(() => start(TRACKS[(TRACKS.indexOf(lastTrack) + 1) % TRACKS.length], { auto: true }), 14000);
}

/* ---------- input ---------- */
const evT = (e) => { const p = performance.now(), ts = e.timeStamp > 0 && e.timeStamp <= p + 5 && p - e.timeStamp < 250 ? e.timeStamp : p; return clock.now(ts / 1000); };
const KEYS = { ArrowLeft: 0, ArrowUp: 1, ArrowRight: 2, ArrowDown: 3, KeyA: 0, KeyS: 1, KeyD: 0, KeyF: 1, KeyJ: 2, KeyK: 3 };
const playing = () => screen === 'play' && ses && !ses.o.auto && !counting;
addEventListener('keydown', (e) => {
  if (e.repeat) return; if (screen === 'calibrate' && cal && e.key !== 'Tab' && e.key !== 'Escape') { e.preventDefault(); calTap(e); return; }
  if (e.code === 'Escape' || (e.code === 'KeyP' && !/INPUT|SELECT/.test(e.target.tagName))) { if (screen === 'play') pause(); else if (screen === 'pause') resume(); else if (['tracks', 'settings'].includes(screen)) show('home'); else if (screen === 'calibrate') show('settings'); else if (screen === 'motion') show('tracks'); else if (screen === 'setup') show(setupFrom); return; }
  if (playing() && e.code in KEYS) { e.preventDefault(); ses.swing(KEYS[e.code], { at: evT(e), assist: save.assist }); }
});
const gl = $('#gl'), ptr = new Map();
const DIR = (dx, dy) => (Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 0 : 2) : dy < 0 ? 1 : 3);
gl.addEventListener('pointerdown', (e) => {
  if (!playing()) return; e.preventDefault(); if (e.pointerType === 'mouse') return;
  if (save.input === 'swipe') { ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); return; }
  if (save.input === 'motion') return;
  if (stage.view === 'dance') { ses.swing(Math.min(3, Math.floor(e.clientX / innerWidth * 4)), { at: evT(e), assist: save.assist }); return; }
  const p = stage.tmp.set(laneX(0), 0, 0).project(stage.cam).x, q = stage.tmp.set(laneX(3), 0, 0).project(stage.cam).x, nx = e.clientX / innerWidth * 2 - 1;
  ses.swing(Math.min(3, Math.max(0, Math.round((nx - p) / (q - p) * 3))), { at: evT(e), assist: save.assist });
});
let mt = [], armed = true, mLast = 0;
addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') {
    stage && (stage.aim.x = e.clientX / innerWidth * 2 - 1); if (!playing()) return;
    const t = e.timeStamp; mt.push({ x: e.clientX, y: e.clientY, t }); while (mt[0].t < t - 90) mt.shift(); const dx = e.clientX - mt[0].x, dy = e.clientY - mt[0].y, d = Math.hypot(dx, dy);
    if (d < 25) armed = true; if (armed && d > 80 && t - mLast > 200) { armed = false; mLast = t; mt = [mt.at(-1)]; ses.swing(DIR(dx, dy), { at: evT(e), assist: save.assist, both: true }); } return;
  }
  const s = ptr.get(e.pointerId); if (!s || !playing()) return; const dx = e.clientX - s.x, dy = e.clientY - s.y; if (Math.hypot(dx, dy) > 32) { ptr.delete(e.pointerId); ses.swing(DIR(dx, dy), { at: evT(e), assist: save.assist }); }
});
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => ptr.delete(e.pointerId));
gl.addEventListener('contextmenu', (e) => e.preventDefault());

/* phone as light stick */
let det = null, ctl = null;
function onMotion(e) {
  const r = det.sample('both', e.acceleration, e.accelerationIncludingGravity, performance.now() / 1000);
  if (screen === 'motion') { if (e.acceleration?.x != null || e.accelerationIncludingGravity?.x != null) { if ($('#motiondone').hidden) { $('#motiondone').hidden = false; $('#motionallow').hidden = true; $('#swingdir').textContent = 'Connected. Try a swing.'; save.input = 'motion'; } $('#swinglevel i').style.transform = `scaleX(${Math.min(1, det.level('both') / 18)})`; } if (r) $('#swingdir').textContent = `Swing ${LANE_NAMES[r.lane].toLowerCase()}`; }
}
/** every motion device ends here: one phone ('both') today, two controllers ('left', 'right') with the future hardware */
function handSwing(s) { if (playing()) ses.swing(s.lane, { at: clock.now(), strength: s.strength, assist: true, both: s.both }); }
function motionOff() { removeEventListener('devicemotion', onMotion); det = null; $('#motiondone').hidden = true; $('#motionallow').hidden = false; $('#swingdir').textContent = 'Not connected yet'; }
$('#motionallow').onclick = async () => {
  const say = (t) => ($('#motionmsg').textContent = t);
  if (!('DeviceMotionEvent' in window)) return say('This device has no motion sensor. Open this page on a phone.');
  try { if (typeof DeviceMotionEvent.requestPermission === 'function' && (await DeviceMotionEvent.requestPermission()) !== 'granted') return say('Motion access was not allowed. You can still tap or swipe.'); } catch { return say('Motion access could not be requested. You can still tap or swipe.'); }
  det = new HandInput(handSwing); addEventListener('devicemotion', onMotion); $('#swingdir').textContent = 'Looking for the sensor';
  setTimeout(() => { if ($('#motiondone').hidden && screen === 'motion') { motionOff(); say('No motion signal found. Open this page on a phone over HTTPS, or use taps and keys.'); } }, 1800);
};

/* ---------- timing check ---------- */
let cal = null;
function stopCal() { if (cal) { clearInterval(cal.iv); cal = null; } $('#calpad').style.transform = ''; $('#calcount').textContent = 'Tap here'; }
$('#calstart').onclick = async (e) => { e.currentTarget.blur(); await audio(); stopCal(); const p = 0.6, t0 = clock.now() + 0.5; cal = { t0, p, n: 0, taps: [] }; $('#calmsg').textContent = 'Listen to four clicks, then tap along with the next twelve.';
  cal.iv = setInterval(() => { while (cal && cal.n < 16 && cal.t0 + cal.n * p < clock.now() + 0.2) { if (!clock.silent) synth?.tick(clock.toCtx(cal.t0 + cal.n * p), cal.n % 4 === 0); cal.n++; } if (cal && clock.now() > cal.t0 + 16.5 * p) calDone(); }, 40); };
function calTap(e) { const t = evT(e) - outLatency(), k = Math.round((t - cal.t0) / cal.p); if (k < 3) return; cal.taps.push((t - cal.t0 - k * cal.p) * 1000); $('#calcount').textContent = `${Math.min(12, cal.taps.length)} of 12`; if (cal.taps.length >= 12) calDone(); }
function calDone() { const t = cal.taps; stopCal(); if (t.length < 6) { $('#calmsg').textContent = 'Not enough taps to measure. Press Start to try again.'; return; } save.offset = Math.max(-200, Math.min(300, Math.round(median(t)))); store(); syncSettings(); $('#calmsg').textContent = `Done. Your offset is ${save.offset} ms and is saved for every track.`; }
$('#calpad').addEventListener('pointerdown', (e) => { if (cal) calTap(e); }); $('#calreset').onclick = () => { save.offset = 0; store(); syncSettings(); $('#calmsg').textContent = 'Offset is back to 0 ms.'; };

/* ---------- loop ---------- */
let prev = 0, idleBeat = 0;
const coachState = (paused, dt) => ({ bpm: ses.song.bpm, rdt: dt, coach: { seated: save.seated || (auto && seatedQ), oneHand: ses.o.oneHand, state: paused ? 'pause' : ses.phase === 'cooldown' ? 'cooldown' : finale ? 'finale' : 'play' } });
function frame(dt) {
  if (ses && (screen === 'play' || screen === 'pause')) { if (screen === 'play') { ses.update(); if (ses && screen === 'play') { hud(dt); placeLabels(); cards?.update(ses.viewBeat, clock.now(), stage.view === 'dance' && stage.blend > 0.9 && ses.phase === 'play'); if (!finale && ses.viewBeat >= ses.song.beats) doFinale(); } } }
  const on = ses && (screen === 'play' || screen === 'pause'), paused = screen === 'pause' || counting; idleBeat += dt * 1.1;
  stage.update(paused ? 0 : dt, on ? { beat: ses.viewBeat, notes: ses.notes, upb, combo: ses.board.combo, dense: density(), now: clock.now(), dim: ses.phase === 'cooldown' ? 0.45 : 1, ...coachState(paused, dt) } : { beat: idleBeat, upb, coach: { state: screen === 'results' ? 'finale' : 'intro', seated: save.seated, oneHand: save.onehand } }); stage.render();
  if (cal) $('#calpad').style.transform = `scale(${1 + 0.05 * Math.max(0, 1 - (((clock.now() - cal.t0) / cal.p % 1 + 1) % 1) * 3)})`;
}
function loop(ts) { requestAnimationFrame(loop); const ms = ts - prev; prev = ts; if (ms > 0) { frame(Math.min(0.1, ms / 1000)); stage.measure(ms); } }

/* ---------- public hooks for capture and tests ---------- */
window.GlowPlay = {
  get state() { return ses && { screen, view: stage.view, coach: !!stage.coach, phase: ses.phase, beat: ses.viewBeat, score: ses.board.score, combo: ses.board.combo, counts: ses.board.counts, hr: ses.heart.hr, pct: ses.heart.pct, tempo: ses.adapt.tempo, now: clock.now(), latency: ses.o.latency, silent: clock.silent, oneHand: ses.o.oneHand, fps: stage.fps, tier: stage.tier, errors: ses.board.errors, done: ses.done }; },
  next(n = 4) { const t = clock.now() - ses.o.latency; return ses.notes.filter((x) => x.state === 'pending').slice(0, n).map((x) => ({ lane: x.lane, pair: x.pair, in: ses.map.timeAt(x.beat) - t })); },
  get shake() { const v = stage.shakeV; return Math.hypot(v.x, v.y); }, get volume() { return synth?.master.gain.value; },
  /** one motion sample from a controller: hand 'left' | 'right' | 'both', acceleration in m/s2 */
  controller(hand, a, ag = null) { ctl ||= new HandInput(handSwing); return ctl.sample(hand, a, ag, clock.now()); },
  start: (id, o) => start(id, o), setEffort, renderTrack, get stage() { return stage; },
  /** manual=1 only: advance everything by dt seconds and draw one frame */
  step(dt = 1 / 60) { clock.manual += dt; vClock.t += dt * 1000; const q = vClock.q; vClock.q = []; for (const f of q) f(vClock.t); frame(dt); for (const a of document.getAnimations()) { a.pause(); a.currentTime = (a.currentTime || 0) + dt * 1000; if (a.effect && a.currentTime >= a.effect.getComputedTiming().endTime) a.finish(); } },
};

/* ---------- boot ---------- */
try {
  stage = new Stage(gl, { quality: Q.get('quality') || save.quality, calm: calmOn(), reduced: reducedQ.matches });
  reducedQ.addEventListener('change', syncFx);
  await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]); stage.r.compile(stage.scene, stage.cam);
  syncFx();
  const cp = stage.loadCoach().then((c) => { if (c) { cards = new Cards($('#cards'), c); if (ses) { c.setChart(ses.notes, ses.song.bpm, ses.song.id, { beats: ses.song.beats }); cards.set(ses.notes, ses.o.oneHand); } } });
  await Promise.race([Promise.all([stage.loadGlimo('assets/glimo.glb'), cp]), new Promise((r) => setTimeout(r, 6000))]);
  if (manual) { audio(); frame(0); } else requestAnimationFrame((t) => { prev = t; loop(t); });
  if (auto) {
    const id = SONGS[Q.get('track')] ? Q.get('track') : 'groove';
    if (!clean) { document.body.classList.add('kiosk'); $('#kiosk').hidden = false; $('#kioskplay').onclick = () => { location.search = ''; }; const sb = $('#kiosksound'); sb.onclick = async () => { await ctx?.resume(); sb.hidden = true; }; setInterval(() => { sb.hidden = !clock?.silent; }, 500);
      addEventListener('keydown', (e) => { if (!e.target.closest?.('#kiosk') && !/Tab|Shift|Control|Alt|Meta/.test(e.key)) location.search = ''; }); }
    start(id, { auto: true });
  } else if (link.present) { setupFrom = 'tracks'; openSetup(TRACKS.includes(Q.get('track')) ? Q.get('track') : null); setupFrom = 'tracks'; } // opened from the app
  else show('home', false);
} catch (e) { console.warn(e); $('#s-load').hidden = true; $('#s-error').hidden = false; }
