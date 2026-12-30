import { ACTS, HEIGHTS, BPM, clamp, smooth, lerp, LANES } from './story.js';
import { mount as mountEws } from './ews.js';
import { mount as mountChat } from './chat.js';
import { createAudio } from './audio.js';
import { TWO_GAMES, GAME_IMG } from './games.js';
import { mountFx } from './fxlayer.js';
import { GALLERY, APP_SHOTS } from './gallery.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], root = document.documentElement;
const qs = new URLSearchParams(location.search), CAP = qs.has('capture'), REDUCED = !CAP && (qs.has('reduced') || matchMedia('(prefers-reduced-motion:reduce)').matches), COARSE = matchMedia('(pointer:coarse)').matches;
const acts = ACTS.map(id => ({ id, el: $('#' + id), inn: $('#' + id + ' .act__in') })), slides = $$('.slide'), day = $('#more'), nav = $('#nav');
if (CAP) { root.classList.add('cap'); if (qs.get('ui') === '0') root.classList.add('noui'); }
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

/* ---------- scroll <-> story ---------- */
let tops = [], end = 0, vh = innerHeight;
function layout() { vh = innerHeight; const k = innerWidth < 761 ? .8 : 1; acts.forEach((a, i) => a.el.style.height = HEIGHTS[i] * k + 'vh'); let y = 0; tops = acts.map((a, i) => { const t = y; y += a.el.offsetHeight; return t; }); end = y; }
const uAt = y => { for (let i = acts.length - 1; i >= 0; i--) if (y >= tops[i]) { const h = i === acts.length - 1 ? end - tops[i] - vh : acts[i].el.offsetHeight; return i + clamp((y - tops[i]) / Math.max(1, h)); } return 0; };
const yAt = u => { const i = Math.min(acts.length - 1, Math.floor(u)), h = i === acts.length - 1 ? end - tops[i] - vh : acts[i].el.offsetHeight; return tops[i] + (u - i) * h; };
const REST = { hero: 0, problem: .15, raise: .56, swing: .36, measure: .42, understand: .42, reach: .52, dawn: .88 };
let glide = 0;
function goto(id, focus = true) {
  const to = id === 'more' ? end - 1 : id === 'hero' ? 0 : yAt(ACTS.indexOf(id) + REST[id]); cancelAnimationFrame(glide);
  if (REDUCED || CAP || id === 'more') { scrollTo(0, to); }
  else { const from = scrollY, d = Math.abs(to - from), T = clamp(900 + d * .55, 1400, 5200), t0 = performance.now(); const f = n => { const k = clamp((n - t0) / T), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; scrollTo(0, from + (to - from) * e); if (k < 1) glide = requestAnimationFrame(f); }; glide = requestAnimationFrame(f); }
  if (focus && id === 'more') day.focus({ preventScroll: true });
}
['wheel', 'touchstart', 'pointerdown'].forEach(e => addEventListener(e, () => cancelAnimationFrame(glide), { passive: true }));
document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (!a) return; const id = a.getAttribute('href').slice(1); if (ACTS.includes(id) || id === 'more') { e.preventDefault(); goto(id); } });
// focus inside a hidden act brings that act on stage
document.addEventListener('focusin', e => { const a = e.target.closest('.act'); if (a && !a.querySelector('.act__in').classList.contains('on')) goto(a.id, false); });

/* ---------- overlay ---------- */
const beats = $('#beats'); acts.forEach(a => { const l = document.createElement('a'); l.href = '#' + a.id; l.innerHTML = `<span>${a.el.dataset.name}</span>`; beats.append(l); a.dot = l; });
let shown = -1;
function overlay(u) {
  const cur = Math.min(acts.length - 1, Math.floor(u));
  acts.forEach((a, i) => {
    const l = u - i, inn = i === 0 ? 1 : smooth(.03, .13, l), out = i === acts.length - 1 ? 1 : 1 - smooth(.90, .985, l), o = l < 0 || l > 1 ? 0 : Math.min(inn, out);
    a.inn.style.opacity = o; a.inn.style.visibility = o > 0 || document.activeElement?.closest?.('.act') === a.el ? 'visible' : ''; a.inn.classList.toggle('on', o > .4); a.inn.style.transform = REDUCED ? '' : `translateY(${((1 - inn) * 26 - (1 - out) * 26).toFixed(1)}px)`;
  });
  const pl = u - 1; slides.forEach(s => { const a = +s.dataset.in, b = +s.dataset.out, o = Math.min(a === 0 ? 1 : smooth(a, a + .022, pl), b === 1 ? 1 : 1 - smooth(b - .006, b + .016, pl)); s.style.opacity = o; s.style.visibility = o < .01 ? 'hidden' : ''; });
  if (cur !== shown) { shown = cur; acts.forEach((a, i) => i === cur ? a.dot.setAttribute('aria-current', 'true') : a.dot.removeAttribute('aria-current')); }
  root.style.setProperty('--left', (smooth(3.0, 3.15, u) * (1 - smooth(4.9, 5.05, u)) + smooth(6.0, 6.15, u) * (1 - smooth(6.92, 7.1, u)) * .8).toFixed(2));
  root.style.setProperty('--scrim', lerp(.62, .95, smooth(6.6, 7.2, u)).toFixed(2));
}
const labels = $$('#labels li'), svg = $('#leaders'); labels.forEach(l => { const n = 'http://www.w3.org/2000/svg'; l.line = document.createElementNS(n, 'line'); l.dot = document.createElementNS(n, 'circle'); l.dot.setAttribute('r', 2.5); svg.append(l.line, l.dot); });
function drawLabels(world, u) {
  const vis = smooth(2.33, 2.41, u) * (1 - smooth(2.86, 2.90, u)), W = innerWidth, H = innerHeight, small = W < 761; if (vis <= 0) { if (svg.dataset.on) { svg.dataset.on = ''; labels.forEach(l => { l.style.opacity = 0; l.line.style.opacity = l.dot.style.opacity = 0; }); } return; } svg.dataset.on = 1;
  const wide = smooth(2.74, 2.82, u) * (small ? 1 : 0); let lastX = { up: -999, down: -999 };
  labels.forEach(l => {
    const p = world.label(l.dataset.part), up = l.dataset.side === 'up', w = small ? 148 : 190, h = l.h || (l.h = l.offsetHeight), len = small ? (up ? h + 8 : 40) : Math.max(H * .085, up ? h + 10 : 0), dy = up ? -1 : 1, y0 = p.y + dy * p.r * 1.02, y1 = y0 + dy * len;
    const e = smooth(0, small ? 46 : 70, p.x - 24) * (1 - smooth(W - (small ? 60 : 130), W - 20, p.x)); let o = vis * e * (1 - wide);
    const x = clamp(p.x + 10, 12, W - w - (small ? 12 : 72)); if (x < lastX[l.dataset.side] + w + 4) o *= smooth(w * .55, w * .95, x - lastX[l.dataset.side]); if (o > .05) lastX[l.dataset.side] = x;
    l.style.opacity = o; l.style.transform = `translate(${x.toFixed(1)}px,${(up ? y1 - 4 : y1 - 34).toFixed(1)}px)`; l.line.style.opacity = o * .6; l.dot.style.opacity = o;
    l.line.setAttribute('x1', p.x); l.line.setAttribute('x2', p.x); l.line.setAttribute('y1', y0); l.line.setAttribute('y2', y1); l.dot.setAttribute('cx', p.x); l.dot.setAttribute('cy', y0);
  });
}

/* ---------- interactive acts ---------- */
const S = { band: 0, bandT: 0, hr: 96, bpm: BPM, msgT: -1 };
const TILES = [
  { n: 'Heart rate', u: 'bpm', b: 'at rest 66', live: () => Math.round(S.hr), s: [.5, .48, .52, .5, .47, .5, .53, .5, .49, .52, .5, .48, .51, .5] },
  { n: 'HRV', u: 'ms', b: 'usual 48', v: 44, s: [.52, .5, .55, .49, .5, .54, .47, .5, .46, .48, .44, .45, .42, .42] },
  { n: 'Sleep', u: 'h', b: 'usual 7.2', v: 6.8, s: [.5, .56, .48, .52, .5, .45, .55, .5, .52, .47, .5, .46, .43, .42] },
  { n: 'Activity', u: 'steps', b: 'usual 6.4k', v: '7.1k', s: [.45, .5, .4, .55, .5, .6, .48, .52, .45, .58, .5, .55, .6, .62] },
];
const spark = s => { const P = s.map((v, i) => [i / 13 * 100, 30 - v * 30]); return `<svg viewBox="0 0 100 30" preserveAspectRatio="none" role="img" aria-label="Last 14 days against the usual range"><rect x="0" y="10.5" width="100" height="9" rx="2" fill="rgba(79,227,255,.17)"/><polyline points="${P.map(p => p.join()).join(' ')}" fill="none" stroke="#fff" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`; };
$('#tiles').innerHTML = TILES.map((t, i) => `<div class="tile"><h3>${t.n}</h3><p><span id="tl${i}">${t.v ?? 96}</span> <small>${t.u}</small></p>${spark(t.s)}<em>${t.b}</em></div>`).join('') + `<div class="tile tile--opt"><h3>SpO<sub>2</sub>, where supported</h3><p>97 <small>%</small></p></div><div class="tile tile--opt"><h3>Skin temp., where supported</h3><p>+0.1 <small>&deg;C</small></p></div>`;
const eff = $('#effort'), MAXHR = 187; { const z = $('.zone'), f = v => (v - 60) / 118 * 100; z.style.setProperty('--a', f(.64 * MAXHR) + '%'); z.style.setProperty('--w', f(.76 * MAXHR) - f(.64 * MAXHR) + '%'); }
function effort() { const v = +eff.value, p = Math.round(v / MAXHR * 100); S.hr = v; S.bpm = p > 85 ? 60 : p > 76 ? 72 : p < 64 ? 84 : 92; eff.style.setProperty('--v', (v - 60) / 118 * 100 + '%'); $('#effortOut').textContent = `${v} BPM, ${p}% of HRmax`; $('#tl0').textContent = v; $('#effortMsg').textContent = p > 85 ? 'Above 85%. The game pauses and guides a cool-down.' : p > 76 ? 'Above 76%. The tempo eases until effort is moderate again.' : p >= 64 ? 'In the moderate zone, 64 to 76%. The tempo holds.' : 'Below the moderate zone. The tempo can rise gently, if that feels good.'; }
eff.addEventListener('input', effort); effort();
mountEws($('#ews'), b => S.band = b);
$('#consent').addEventListener('change', e => { $('#sendMsg').disabled = !e.target.checked; $('#msgState').textContent = e.target.checked ? 'Ready when you are.' : 'You see it first. Nothing leaves without your consent.'; });
$('#sendMsg').addEventListener('click', () => { S.msgT = clock.t; $('#msgState').textContent = 'Simulated: the message arrives, and a person decides what to do next.'; });

const hud = (a, b) => { $('#hudMain').textContent = a; $('#hudSub').textContent = b; };
const pad = $('#swingpad'), ptr = { x: 0, y: 0, w: 0, at: -99, hitK: -1, n: 0, key: null };
let world = null; const clock = { t: 0, beat: 0 };
function point(e) { if (!world) return; const p = world.toSwing(e.clientX, e.clientY); if (p) { ptr.tx = p[0]; ptr.ty = p[1]; ptr.at = clock.t; ptr.key = null; } }
pad.addEventListener('pointermove', point); pad.addEventListener('pointerdown', point);
pad.addEventListener('keydown', e => { const i = { ArrowLeft: 0, ArrowUp: 1, ArrowRight: 2, ArrowDown: 3 }[e.key]; if (i === undefined || !world) return; e.preventDefault(); const a = Math.PI - Math.PI / 2 * i; ptr.tx = Math.cos(a) * world.SWR; ptr.ty = Math.sin(a) * world.SWR; ptr.at = clock.t; });
function swingStep(dt, u) {
  const active = clock.t - ptr.at < 3.5 && u > 3 && u < 4; ptr.w += ((active ? 1 : 0) - ptr.w) * (1 - Math.exp(-dt * 6)); if (ptr.tx !== undefined) { const k = 1 - Math.exp(-dt * 16); ptr.x += (ptr.tx - ptr.x) * k; ptr.y += (ptr.ty - ptr.y) * k; }
  if (u < 3.05 || u > 3.95) return; const phi = clock.beat / 2, k = Math.round(phi), lane = ((k % 4) + 4) % 4, ms = (phi - k) * 120 / S.bpm * 1000;
  if (active && ptr.w > .5 && ptr.hitK !== k) { const a = Math.PI - Math.PI / 2 * lane, d = Math.hypot(ptr.x - Math.cos(a) * world.SWR, ptr.y - Math.sin(a) * world.SWR);
    if (d < 1.15 && Math.abs(ms) < 320) { ptr.hitK = k; ptr.n++; world.X.hitT = clock.t; world.X.hitLane = lane; audio.bell(lane); const m = Math.round(Math.abs(ms)), combo = fxl ? fxl.beat(k, ...world.swingScreen(lane)) : 1; hud((combo > 1 ? `Combo ${combo}. ` : '') + (m < 70 ? `${LANES[lane]}, right on the beat` : `${LANES[lane]}, ${m} ms ${ms < 0 ? 'early' : 'late'}`), `${ptr.n} ${ptr.n === 1 ? 'swing' : 'swings'} landed at ${S.bpm} beats per minute`); } }
  else if (!active && phi - Math.floor(phi) < .06 && ptr.autoK !== Math.floor(phi)) { ptr.autoK = Math.floor(phi); world.X.hitT = clock.t; world.X.hitLane = ((ptr.autoK % 4) + 4) % 4; audio.bell(world.X.hitLane, .035); }
}

/* ---------- chrome ---------- */
const audio = createAudio();
const ambi = $$('.ambi'), ambience = () => { const on = audio.toggle(); ambi.forEach(b => { b.textContent = on ? 'Ambience on' : 'Ambience off'; b.setAttribute('aria-pressed', on); }); }; ambi.forEach(b => b.onclick = ambience);
mountChat({ panel: $('#chat'), log: $('#chatLog'), quick: $('#chatQuick'), form: $('#chatForm'), input: $('#chatInput'), btn: $('#chatBtn'), close: $('#chatClose') });
document.addEventListener('visibilitychange', () => audio.hidden(document.hidden));
const gal = $('#gallery'), lb = $('#lightbox'); gal.innerHTML = GALLERY.map((g, i) => `<button type="button" class="${g.wide ? 'w' : ''}${g.fit ? ' fit' : ''}" data-i="${i}"><img loading="lazy" src="./assets/img/${g.src}" alt="${g.alt}"><span>${g.cap}</span></button>`).join(''); if (!GALLERY.length) $('#gallerySec').hidden = true;
gal.onclick = e => { const b = e.target.closest('button'); if (!b) return; const g = GALLERY[b.dataset.i], im = lb.querySelector('img'); im.src = './assets/img/' + g.src; im.alt = g.alt; lb.showModal(); }; lb.onclick = e => { if (e.target !== lb.querySelector('img')) lb.close(); };

const APP = [['home', 'Home', 'Today at a glance: one light, one rhythm, one next step.'], ['biomarkers', 'Biomarkers', 'Heart rate, HRV, sleep and activity, each drawn against your own usual range.'], ['play', 'Play', 'Ten to fifteen minutes, on your beat, with the controller in your hand.'], ['glimo', 'Glimo', 'A one-minute check-in, and a score that shows how different this week is from your usual.'], ['circle', 'Circle', 'You choose who hears from Glimo, and what they see.']];
{ const tabs = $('#appTabs'), scr = $('#phoneScreen'), note = $('#appNote'); let sel = 0, touched = false;
  tabs.innerHTML = APP.map((a, i) => `<button type="button" role="tab" id="at${i}" aria-controls="phoneScreen">${a[1]}</button>`).join(''); scr.innerHTML = APP.map(a => !APP_SHOTS ? `<div class="ph"><img src="./assets/mark-light.svg" alt="" width="96" height="96"><b>${a[1]}</b></div>` : `<img loading="lazy" src="./assets/img/app_${a[0]}.webp" alt="GlowMotion app, ${a[1]} screen, simulated data" width="780" height="1688">`).join('');
  const pick = i => { sel = i;[...tabs.children].forEach((b, j) => { b.setAttribute('aria-selected', i === j); b.tabIndex = i === j ? 0 : -1; });[...scr.children].forEach((m, j) => { m.classList.toggle('on', i === j); m.toggleAttribute('aria-hidden', i !== j); }); note.textContent = APP[i][2]; };
  tabs.onclick = e => { const b = e.target.closest('button'); if (b) { touched = true; pick([...tabs.children].indexOf(b)); } }; tabs.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { touched = true; pick((sel + d + 5) % 5); tabs.children[sel].focus(); } }; pick(0);
  const ph = $('#phone'), sec = $('#app'); if (!COARSE && !REDUCED) sec.addEventListener('pointermove', e => { const r = sec.getBoundingClientRect(); ph.style.setProperty('--ry', ((e.clientX - r.left) / r.width - .5) * 16 - 4 + 'deg'); ph.style.setProperty('--rx', (.5 - (e.clientY - r.top) / r.height) * 9 + 'deg'); }); }
if (COARSE) { $('#hudMain').textContent = 'Drag sideways to take the light'; $('#hudSub').textContent = 'Or tap each circle as its ring closes.'; }

// second game: nothing about it, and no link to it, exists on the page while TWO_GAMES is false
if (TWO_GAMES) {
  const card = (id, href, t, d, meta, cta) => `<article class="game game--${id}"><a class="game__pic" href="${href}" tabindex="-1" aria-hidden="true">${GAME_IMG[id] ? `<img loading="lazy" src="./assets/img/${GAME_IMG[id]}" alt="" width="1280" height="800">` : '<i></i>'}</a><div class="game__txt"><h3>${t}</h3><p>${d}</p><ul>${meta.map(m => `<li>${m}</li>`).join('')}</ul><a class="pill pill--solid" href="${href}">${cta}</a></div></article>`;
  $('#app').insertAdjacentHTML('beforebegin', `<section class="wrap games" id="games" aria-labelledby="h-games"><h2 id="h-games">Twelve games, one rhythm</h2><p class="sub">Two light sticks, one in each hand, in all of them.</p><div class="games__row">${card('play', './play/', 'GlowMotion Play', 'Dance with Nara, your animated dance coach. The notes arrive on the beat, and Nara shows every move like a mirror.', ['Dance with a coach', 'Calm, seated or one hand', 'Tempo follows your heart rate'], 'Dance with Nara')}${card('run', './run/', 'Neon Run', 'Run through a neon city at night and wake it, district by district. Change lane, jump and slide on the beat. Nothing chases you.', ['Neon city runner', 'Calm, seated or one hand', 'Speed follows your heart rate'], 'Light the city')}<article class="game game--arcade"><a class="game__pic arc" href="./arcade/" tabindex="-1" aria-hidden="true">${['neon', 'zen', 'lantern', 'sea'].map(t => `<img loading="lazy" src="./arcade/covers/stadium_${t}.webp" alt="" width="960" height="600">`).join('')}</a><div class="game__txt"><h3>GlowMotion Arcade</h3><p>Ten short games: bells to remember, crystals to cut, a river to steer, lanterns that follow your breath. Choose Neon, Zen, Lantern or Deep Sea, and every game changes its look and its music.</p><ul><li>Ten games</li><li>Four themes</li><li>Calm, gentle or one hand</li></ul><a class="pill pill--solid" href="./arcade/">Open the arcade</a></div></article></div></section>`);
  const row = $('#dawn .row'); row.innerHTML = '<a class="pill pill--solid" href="./play/">GlowMotion Play</a><a class="pill pill--solid" href="./run/">Neon Run</a><a class="pill pill--solid" href="./arcade/">Arcade</a><a class="pill" href="./app/">Open the app</a>';
}

// feedback layer: never in ?capture, where every frame must be reproducible
const fxl = CAP ? null : mountFx({ reduced: REDUCED, audio, ambience });

/* ---------- run ---------- */
layout(); overlay(0);
const setPct = p => { $('#loadPct').textContent = Math.round(p * 100) + '%'; $('#loader').style.setProperty('--l', p); };
function finish() { setPct(1); root.classList.remove('loading'); root.classList.add('ready'); }
function fallback(why) { console.info('GlowMotion: still mode,', why); root.classList.add('nogl'); finish(); const still = { problem: 'world_lights', raise: 'world_swing', swing: 'world_swing', measure: 'world_watch', understand: 'world_glimo', reach: 'sea', dawn: 'world_dawn' }, st = $('.stage'); let pic = ''; const f = () => { const u = uAt(scrollY), n = still[ACTS[Math.min(7, Math.floor(u))]] || 'fallback'; if (n !== pic) { pic = n; st.style.backgroundImage = `url(./assets/img/${n}.webp)`; } overlay(u); dayState(); fxl?.frame(u, .016); }; addEventListener('scroll', f, { passive: true }); addEventListener('resize', () => { layout(); f(); }); f(); }
const dayState = () => root.classList.toggle('onday', scrollY > end - 60);
function tierGuess(gl) { const f = qs.get('tier'); if (f !== null) return clamp(+f, 0, 3); if (CAP) return 3; const x = gl.getExtension('WEBGL_debug_renderer_info'), n = x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''; if (/SwiftShader|llvmpipe|Basic Render/i.test(n)) return 0; if (COARSE || innerWidth < 761) return 1; return /RTX|GTX|RX \d|Apple M|Arc/i.test(n) ? 3 : 2; }
let resolveReady; const gm = window.__gm = { ready: new Promise(r => resolveReady = r), acts: ACTS };

async function start() {
  if (qs.has('nogl')) return fallback('requested');
  const test = document.createElement('canvas').getContext('webgl2'); if (!test) return fallback('no WebGL2'); const tier = tierGuess(test);
  setPct(.02); await Promise.all([document.fonts.load('300 40px Unbounded'), document.fonts.load('700 40px "Plus Jakarta Sans"')]).catch(() => { });
  try { const m = await import('./world.js'); setPct(.06); world = await m.createWorld($('#gl'), { tier, capture: CAP, reduced: REDUCED, progress: setPct, pr: +qs.get('pr') || 0 }); }
  catch (e) { console.error(e); return fallback('the scene could not start'); }
  gm.world = world; gm.tier = () => world.tier;
  $('#gl').addEventListener('webglcontextlost', e => { e.preventDefault(); root.classList.add('nogl'); });
  const frame = (u, t, beat, dt) => { world.update(u, t, beat, dt); drawLabels(world, u); overlay(u); world.draw(); };

  if (CAP) {
    const T = { u: 0, t: 0 };
    gm.act = (id, l, t = T.t) => { T.u = ACTS.indexOf(id) + clamp(l); T.t = t; world.X.hr = 96; world.X.band = u2band(T.u); world.X.message = clamp((T.u - 6.5) / .3, -1, 1); frame(T.u, t, t * BPM / 60, 0); };
    gm.seek = (p, t = T.t) => { const u = clamp(p) * 8, i = Math.min(7, Math.floor(u)); gm.act(ACTS[i], u - i, t); };
    gm.set = o => { if ('ui' in o) root.classList.toggle('noui', !o.ui); if ('nav' in o) root.classList.toggle('nonav', !o.nav); if ('tier' in o) world.setTier(o.tier); if ('fx' in o) world.X.fx = o.fx && { shk: { x: 0, y: 0, r: 0 }, split: 0, ...o.fx, rings: [0, 1, 2].map(i => o.fx.rings?.[i] || [0, 0]) }; gm.act(ACTS[Math.min(7, Math.floor(T.u))], T.u - Math.min(7, Math.floor(T.u)), T.t); };
    const u2band = () => S.band; finish(); const t = +qs.get('t') || 0; if (qs.has('act')) gm.act(qs.get('act'), +qs.get('l') || 0, t); else gm.seek(+qs.get('p') || 0, t);
    addEventListener('resize', () => { layout(); world.resize(); gm.act(ACTS[Math.min(7, Math.floor(T.u))], T.u - Math.min(7, Math.floor(T.u)), T.t); }); return resolveReady(gm);
  }

  let u = uAt(scrollY), prev = 0, slow = 0, times = [], cool = 0, keyU = -1; const mouse = [0, 0];
  const POSE = [.02, .1, .30, .54, .78, 1.0]; // reduced motion: hold still, step between composed frames
  const quant = x => { const i = Math.floor(x), l = x - i; if (i === 1) return 1 + (l < .23 ? .15 : l < .46 ? .35 : l < .68 ? .57 : .85); if (i === 2) return 2 + (l < .5 ? .46 : l < .72 ? .6 : .80); return Math.min(7.95, i + (REST[ACTS[i]] ?? .5)); };
  if (!COARSE && !REDUCED) addEventListener('pointermove', e => { mouse[0] = e.clientX / innerWidth * 2 - 1; mouse[1] = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (COARSE && innerWidth === world.size[0] && Math.abs(innerHeight - world.size[1]) < 130) return; const k = uAt(scrollY), dayY = scrollY - end; layout(); world.resize(); if (dayY < 0) scrollTo(0, yAt(k)); }, 120); });
  const fps = qs.has('fps') && document.body.appendChild(Object.assign(document.createElement('div'), { className: 'fps' }));
  gm.u = () => u; gm.go = (id, l) => { scrollTo(0, yAt(ACTS.indexOf(id) + l)); };
  gm.beat = () => clock.beat;
  function tick(now) {
    requestAnimationFrame(tick); const raw = (now - prev) / 1000 || .016, dt = Math.min(.05, raw); prev = now; dayState();
    if (scrollY > end + 40 || document.hidden) { times.length = 0; return; }      // the sea rests while it is covered
    clock.t += dt * (REDUCED ? .25 : 1); clock.beat += dt * (u > 3.9 && u < 5 ? S.bpm : BPM) / 60;
    const target = uAt(scrollY); if (REDUCED) { const q = quant(target); if (q !== keyU) { keyU = q; u = q; root.classList.add('xfade'); setTimeout(() => root.classList.remove('xfade'), 60); } } else { u += (target - u) * (1 - Math.exp(-dt * 5.2)); if (Math.abs(target - u) < .0002) u = target; }
    const X = world.X, e = 1 - Math.exp(-dt * 2.2); X.par[0] += (mouse[0] - X.par[0]) * e; X.par[1] += (mouse[1] - X.par[1]) * e; X.hr += (S.hr - X.hr) * (1 - Math.exp(-dt * 4)); X.band += (S.band - X.band) * e; X.message = S.msgT < 0 ? -1 : (clock.t - S.msgT) / (REDUCED ? .6 : 2.6);
    swingStep(dt, u); X.pointer = ptr; fxl.frame(u, dt); X.fx = fxl.F; world.update(u, clock.t, clock.beat, dt); if (REDUCED) overlay(target); else overlay(u); drawLabels(world, u); world.draw(); audio.bright(smooth(2.6, 7.6, u));
    // adaptive quality: judge the median of 50 frames, step down when it cannot keep up
    if (raw < .25) times.push(raw * 1000); if (times.length > 50) { const m = [...times].sort((a, b) => a - b)[25]; times.length = 0; gm.ms = m; if (fps) fps.textContent = `${(1000 / m).toFixed(0)} fps  tier ${world.tier}`; if (cool > 0) cool--; else if (m > 23 && world.tier > 0 && qs.get('tier') === null) { if (++slow > 1) { world.setTier(world.tier - 1); slow = 0; cool = 2; } } else slow = 0; }
  }
  finish(); fxl.wake(); resolveReady(gm); requestAnimationFrame(n => { prev = n; tick(n); });
  if (location.hash && (ACTS.includes(location.hash.slice(1)))) scrollTo(0, yAt(ACTS.indexOf(location.hash.slice(1)) + REST[location.hash.slice(1)])), u = uAt(scrollY);
}
start();
