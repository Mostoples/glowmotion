import { Kit, clamp } from './kit.js';
import { THEMES } from './themes.js';
import { fx, bind, play } from './gmfx.js';
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], qs = new URLSearchParams(location.search), KEY = 'gm.arcade';
export const GAMES = [
  { id: 'echo', name: 'Echo Temple', line: 'Listen to the bells and play them back.', uses: 'Memory', how: ['Watch and hear the bells, then strike the same ones in the same order.', 'Click or tap a bell', 'Number keys 1 to 5, or move with WASD and strike with F'] },
  { id: 'prism', name: 'Prism Cut', line: 'Crystals arrive on the beat. Swing with the arrow.', uses: 'Reaction', how: ['When a crystal reaches the frame, swing the stick on that side the way its arrow points.', 'Drag or swipe in the arrow direction', 'WASD for the left stick, arrow keys for the right'] },
  { id: 'river', name: 'River of Light', line: 'Steer a paper boat through lotus lights.', uses: 'Steering', how: ['Glide left and right to pass through the lights and under the arches.', 'Move or slide sideways. With two fingers, tilt them like a paddle', 'A and D, or the left and right arrows'] },
  { id: 'stadium', name: 'Stadium Wave', line: 'Make shapes. The whole crowd copies you.', uses: 'Big arm movements', how: ['Bring both sticks into the rings before they close.', 'The mouse mirrors to both sides. On touch, use two fingers', 'WASD moves the left stick, arrow keys the right'] },
  { id: 'firefly', name: 'Firefly Lake', line: 'Gather fireflies until the moon is full.', uses: 'Both hands', how: ['Each stick gathers the fireflies of its own colour. The third colour welcomes both.', 'Move the pointer on the side you want. On touch, use both thumbs', 'WASD for the left stick, arrow keys for the right'] },
  { id: 'weaver', name: 'Star Weaver', line: 'Trace mirrored constellations.', uses: 'Coordination', how: ['Follow the pulsing star with each stick until the figure is complete.', 'The mouse mirrors to both sides. On touch, use two fingers', 'WASD for the left stick, arrow keys for the right'] },
  { id: 'lantern', name: 'Sky Lanterns', line: 'Breathe in and hold, breathe out and let go.', uses: 'Slow breathing', how: ['Hold while you breathe in and the lantern fills. Let go as you breathe out. If the pace feels wrong, follow your own.', 'Press and hold, then release', 'Hold Space, then let go'] },
  { id: 'tower', name: 'Beat Tower', line: 'Drop each floor on the beat and build.', uses: 'Timing', how: ['Strike when the moving floor lines up with the one below.', 'Click or tap anywhere', 'Space, F or J'] },
  { id: 'comet', name: 'Comet Rally', line: 'Keep one comet flying between two paddles.', uses: 'Tracking', how: ['Move the paddles up and down to send the comet back and wake the crystals.', 'Move up and down. The mouse moves both paddles', 'W and S, and the up and down arrows'] },
  { id: 'shift', name: 'Colour Shift', line: 'Strike what fits the rule. Let the rest pass.', uses: 'Attention', how: ['Read the rule, strike only what matches it. The rule changes as you go.', 'Click or tap the left or right half', 'F for the left stick, J for the right'] },
];
const touch = () => matchMedia('(pointer:coarse)').matches;
let save = { theme: 'neon', med: '', gentle: false, one: false, best: {} }; try { save = { ...save, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { } };
if (THEMES[qs.get('theme')]) save.theme = qs.get('theme'); if (!THEMES[save.theme]) save.theme = 'neon';
let k, cur = null, busy = false; const auto = qs.has('auto'); document.body.classList.toggle('bare', qs.has('bare'));
try { k = new Kit($('#gl')); } catch (e) { console.info('GlowMotion Arcade: no WebGL 2', e.message); $('#fail').hidden = false; $('#s-home').hidden = true; throw e; }
if (qs.has('bare')) k.lock = true;
window.__k = k;

/* ---------- theme ---------- */
$('#themes').innerHTML = Object.values(THEMES).map((t) => `<button role="radio" data-t="${t.id}" data-fx="on" style="--s:${t.light ? 'radial-gradient(circle at 50% 50%,#fff 22%,#e9e7e0 23% 34%,#fff 35% 48%,#e9e7e0 49% 56%,#fff 57%)' : `conic-gradient(from 210deg,${t.hi},${t.a[0]},${t.a[1]},${t.lo})`}"><span class="sw"></span><span>${t.name}<small>${t.note}</small></span></button>`).join('');
$('#grid').innerHTML = GAMES.map((g) => `<button class="tile" data-g="${g.id}" data-fx="open"><span class="pic"><img alt="" loading="lazy" width="960" height="600"></span><h3>${g.name}</h3><p>${g.line}</p></button>`).join('');
function theme(id, first) {
  save.theme = id; if (!first) store(); document.body.dataset.theme = id; k.setTheme(THEMES[id]);
  $$('#themes button').forEach((b) => { const on = b.dataset.t === id; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; });
  $$('.tile').forEach((t) => { t.querySelector('img').src = `covers/${t.dataset.g}_${id}.webp`; }); $('meta[name=theme-color]').content = THEMES[id].lo; homeSky();
}
$('#themes').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) theme(b.dataset.t); });
$('#themes').addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const a = Object.keys(THEMES), n = a[(a.indexOf(save.theme) + d + a.length) % a.length]; theme(n); $(`[data-t=${n}]`).focus(); });
const defs = {}, load = async (id) => (defs[id] ??= (await import(`./games/${id}.js`)).default);
let skyId = '';
async function homeSky(id = 'echo') {
  if (k.running) return; const d = await load(id); if (k.running) return; if (skyId !== id) { k.clear(); k.setSky(d.sky); skyId = id; }
  k.showSticks = false; k.sticks.forEach((s) => { s.visible = false; }); k.free = false; k.rs = 1; k.campos ??= k.cam.position.clone(); k.campos.set(0, 0, k.dist); k.look ??= k.campos.clone(); k.look.set(0, 0, 0);
}

/* ---------- screens ---------- */
function show(id) {
  document.body.dataset.screen = id; $$('.screen').forEach((s) => s.classList.toggle('on', s.id === 's-' + id)); const p = id === 'play'; $('#hud').hidden = !p && id !== 'pause'; $('#b-pause').hidden = !p;
  if (id !== 'play' && id !== 'home') $('#s-' + id).querySelector('.main')?.focus({ preventScroll: true });
}
function intro(g) {
  cur = g; const d = touch();
  $('#intro').innerHTML = `<h2>${g.name}</h2><p>${g.how[0]}</p><ul class="how"><li><b>${d ? 'Touch' : 'Mouse'}</b><span>${g.how[1]}</span></li>${d ? '' : `<li><b>Keyboard</b><span>${g.how[2]}</span></li>`}<li><b>Uses</b><span>${g.uses}</span></li></ul>
  <div class="q"><b id="lm">Do you take medicine that lowers heart rate?</b><div class="seg" role="radiogroup" aria-labelledby="lm">${[['no', 'No'], ['yes', 'Yes'], ['unsure', 'Not sure']].map(([v, t]) => `<button role="radio" data-med="${v}" data-fx="on" aria-checked="${save.med === v}">${t}</button>`).join('')}</div><p id="pace"></p></div>
  <button class="tog" role="switch" data-o="gentle" aria-checked="${save.gentle}">Gentle pace, wider targets</button><button class="tog" role="switch" data-o="one" aria-checked="${save.one}">Play with one hand</button>
  <div class="acts"><button class="btn main" id="i-go" data-fx="impact">Start</button><button class="btn" id="i-back" data-fx="close">All games</button></div>`; pace(); show('intro'); homeSky(g.id);
}
const isGentle = () => save.gentle || save.med !== 'no', pace = () => { $('#pace').textContent = save.med === 'no' ? 'Example: a beta blocker. The game eases when your effort rises.' : save.med ? 'The game uses a gentle pace. Rest whenever you like.' : 'Example: a beta blocker. Until you answer, the pace stays gentle.'; };
$('#grid').addEventListener('click', (e) => { const t = e.target.closest('.tile'); if (t) location.hash = t.dataset.g; });
let hov; $('#grid').addEventListener('pointerover', (e) => { const t = e.target.closest('.tile'); if (t && e.pointerType === 'mouse') { clearTimeout(hov); hov = setTimeout(() => document.body.dataset.screen === 'home' && homeSky(t.dataset.g), 220); } });
$('#intro').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.med) { save.med = b.dataset.med; store(); b.parentNode.querySelectorAll('button').forEach((x) => x.setAttribute('aria-checked', x === b)); pace(); }
  else if (b.dataset.o) { const o = b.dataset.o; save[o] = !save[o]; store(); b.setAttribute('aria-checked', save[o]); } else if (b.id === 'i-go') start(); else location.hash = '';
});
async function start() {
  if (busy) return; busy = true; const g = cur, def = await load(g.id); k.ensureAudio(); goFull(); try { await Promise.race([k.ctx?.resume(), new Promise((r) => setTimeout(r, 300))]); } catch { }
  busy = false; if (cur !== g) return; skyId = ''; k.cool = false; coolAt = 0; k.sy?.fadeMusic(1); $('#combo').textContent = ''; lastS = lastC = -1; say('', ''); show('play'); k.begin(def, { gentle: isGentle() && !auto, one: save.one, auto });
}
const quit = async () => { if (k.paused) { await k.clock.resume(); k.paused = false; } k.stop(); };
async function route() { if (k.running) await quit(); const g = GAMES.find((x) => '#' + x.id === location.hash); if (g) intro(g); else { cur = null; show('home'); skyId = ''; homeSky(); } }
addEventListener('hashchange', route);
const pause = () => { if (k.running && !k.paused && !k.ended) { k.pause(); show('pause'); } };
$('#b-pause').onclick = pause; $('#p-resume').onclick = async () => { show('play'); await k.resume(); }; $('#p-restart').onclick = async () => { await quit(); start(); }; $('#p-home').onclick = () => { location.hash = ''; };
addEventListener('keydown', (e) => { if (e.code === 'Escape' || e.code === 'KeyP') { if (k.running && !k.paused) pause(); else if (k.paused) $('#p-resume').click(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden && !auto) pause(); });

/* ---------- HUD ---------- */
let lastS = -1, lastC = -1, coolAt = 0; const elS = $('#score b'), elC = $('#combo'), elT = $('#time i'), elH = $('#hr b');
function say(t, sub) { const e = $('#say'); e.classList.toggle('on', !!t); if (t) { e.children[0].textContent = t; e.children[1].textContent = sub; } }
k.onSay = say;
k.onWord = (t, x, y, c) => {
  const e = document.createElement('div'), box = $('#words'); e.className = 'word'; e.textContent = t; e.style.color = c === 'soft' ? 'var(--dim)' : `var(--c${(+c || 0) + 1})`; box.append(e); const w = e.offsetWidth, up = k.calm ? 14 : 58;
  x = clamp(x - w / 2, 10, innerWidth - w - 10); y = clamp(y - 54, 120, innerHeight - 110);
  e.animate([{ transform: `translate(${x}px,${y}px) scale(${k.calm ? 1 : .6})`, opacity: 0 }, { transform: `translate(${x}px,${y - up * .4}px) scale(1.08)`, opacity: 1, offset: .22 }, { transform: `translate(${x}px,${y - up}px) scale(1)`, opacity: 0 }], { duration: k.th.light ? 1300 : 850, easing: 'cubic-bezier(.2,.8,.3,1)' }).onfinish = () => e.remove(); while (box.children.length > 6) box.firstChild.remove();
};
k.onBeat = (b) => { if (b >= -4 && b < 0) { const e = $('#count'); e.textContent = b === -4 ? 'Ready' : -b; e.animate([{ opacity: 0, transform: 'scale(1.3)' }, { opacity: 1, transform: 'scale(1)', offset: .25 }, { opacity: 0, transform: 'scale(.94)' }], { duration: k.spb * 950 }); } };
k.onEnd = () => {
  k.ended = true; k.stop(); const S = k.S, g = cur, n = S.hit + S.miss, acc = n ? Math.round(S.q / n * 100) : 0, st = k.game.stat?.(), best = save.best[g.id] || 0, up = S.score > best && !auto; if (up) { save.best[g.id] = S.score; store(); } const hr = S.hr.length ? Math.round(S.hr.reduce((a, b) => a + b) / S.hr.length) : 0;
  $('#end').innerHTML = `<h2>${g.name}</h2><div class="big">${S.score.toLocaleString('en')}</div><p>${k.cool ? 'Your effort was high. Sit down, breathe slowly and drink some water.' : up && best ? 'Your best so far on this device.' : S.score ? 'You kept the light moving. Take a slow breath.' : 'Sometimes watching is enough. Try again whenever you like.'}</p><dl>${[st, ['Accuracy', n ? acc + '%' : '0%'], ['Longest run', S.best], ['Heart rate, simulated', hr + ' BPM']].filter(Boolean).map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl><div class="acts"><button class="btn main" id="e-again" data-fx="impact">Play again</button><button class="btn" id="e-next">Next game</button><button class="btn" id="e-home" data-fx="close">All games</button></div>`; show('end'); play('success');
  $('#e-again').onclick = start; $('#e-next').onclick = () => { location.hash = GAMES[(GAMES.indexOf(g) + 1) % GAMES.length].id; }; $('#e-home').onclick = () => { location.hash = ''; };
};
/* ---------- comfort, sound, full screen ---------- */
function tools() { const c = fx.level !== 'full'; $('#b-calm').setAttribute('aria-pressed', c); $('#b-calm span').textContent = c ? 'Calm' : 'Full'; $('#b-mute').setAttribute('aria-pressed', !fx.sound); k.applySound(); }
$('#b-calm').onclick = () => fx.setLevel(fx.level === 'full' ? 'calm' : 'full'); $('#b-mute').onclick = () => fx.setSound(!fx.sound); addEventListener('gmfx', tools);
const FK = 'gm.app.full', de = document.documentElement, fsOn = () => !!document.fullscreenElement; let mine = false;
const goFull = (force) => { let off; try { off = localStorage.getItem(FK) === 'off'; } catch { } if (auto || (off && !force) || fsOn() || !de.requestFullscreen) return; de.requestFullscreen({ navigationUI: 'hide' }).catch(() => { }); };
if (!de.requestFullscreen) $('#b-full').hidden = true; $('#b-full').onclick = () => { if (fsOn()) document.exitFullscreen(); else { try { localStorage.removeItem(FK); } catch { } goFull(true); } };
document.addEventListener('fullscreenchange', () => { if (fsOn()) mine = true; else if (mine) { mine = false; try { localStorage.setItem(FK, 'off'); } catch { } } });

bind(); tools(); theme(save.theme, true); route().then(() => { if (auto && location.hash) start(); });
let hudT = 0; const loop = (t) => {
  k.frame(t); if (k.running) {
    const S = k.S; if (S.score !== lastS) elS.textContent = (lastS = S.score).toLocaleString('en'); if (S.combo !== lastC) { lastC = S.combo; elC.textContent = lastC > 2 ? `${lastC} in a row` : ''; }
    if (t - hudT > 250) { hudT = t; elT.style.transform = `scaleX(${k.left.toFixed(3)})`; elH.textContent = Math.round(k.hs.hr); }
    if (k.cool && !k.ended) { if (!coolAt) { coolAt = t; } say('Time to slow down', 'Rest your arms and breathe'); if (t - coolAt > 6000) k.onEnd(); }
  } requestAnimationFrame(loop);
};
requestAnimationFrame(loop);
