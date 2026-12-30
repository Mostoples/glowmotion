// The loud layer of the site, built on the shared engine (gmfx.js, copied unchanged from brand/fx). Never mounted in ?capture.
// Rules: feedback is motion, colour and sound, never a full-screen flash. Reach out, Need help now and crisis replies stay calm.
import { fx, play, shake, burst, hit, bind, camera } from './gmfx.js';
import { ACTS, clamp, smooth, state } from './story.js';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], root = document.documentElement;
const mq = matchMedia('(prefers-reduced-motion: reduce)'), HOVER = matchMedia('(hover:hover) and (pointer:fine)').matches;

export function mountFx({ reduced, audio, ambience }) {
  const F = { shk: { x: 0, y: 0, r: 0 }, split: 0, calm: 0, rings: [[0, 0], [0, 0], [0, 0]] }, waves = []; let u = 0, act = -1, head = '', combo = 0, lastK = -9, lastBoom = 0, wasOpen = false, woke = false;
  const mov = () => fx.level === 'full' && !mq.matches && !reduced;
  const snd = (n, p) => { if (!navigator.userActivation || navigator.userActivation.hasBeenActive) play(n, p); }; // browsers block sound before the first gesture
  const onday = () => root.classList.contains('onday'), help = $('#help'), chat = $('#chat');
  const helpSeen = () => { if (!onday()) return false; const r = help.getBoundingClientRect(); return r.top < innerHeight * .8 && r.bottom > innerHeight * .1; };
  const zone = () => (!chat.hidden && chat.dataset.calm) || helpSeen() ? 'silent' : act === 6 && !onday() ? 'still' : '';

  /* ---- world: energy rings in the sea, chromatic split, camera ---- */
  function pulse(k = 1) { if (!mov() || zone()) return; F.split = Math.max(F.split, Math.min(1, .75 * k)); if (waves.length > 2) waves.shift(); waves.push({ a: 0, k: Math.min(1.5, k) }); }
  const secs = $$('.day>section:not(.help),.day>footer');
  camera(null, s => { const o = mov() && !zone() ? s : { x: 0, y: 0, r: 0 }; { const q = innerWidth < innerHeight ? .45 : .8; const m = v => clamp(v, -.72, .72); o.x = m(o.x); o.y = m(o.y); o.r = m(o.r); F.shk = { x: o.x * q, y: o.y * q, r: o.r }; } /* same cap as the engine, also when a slow frame upsets its clock */ if (!onday() && !secs.dirty) return; const live = o.x || o.y || o.r; secs.dirty = !!live;
    // the page below moves section by section around the middle of the screen, so fixed UI and scrolling are untouched
    secs.forEach(n => { if (!live) { n.style.transform = n.style.transformOrigin = ''; return; } const b = n.getBoundingClientRect(); if (b.bottom < -80 || b.top > innerHeight + 80) return; n.style.transformOrigin = `50% ${(innerHeight / 2 - b.top).toFixed(0)}px`; n.style.transform = `translate3d(${(o.x * 20).toFixed(1)}px,${(o.y * 18).toFixed(1)}px,0) rotate(${(o.r * .8).toFixed(3)}deg)`; }); });
  function boom(name, { s = .34, at, power = 1, k = 0, gap = 600 } = {}) { const n = performance.now(); if (n - lastBoom < gap || zone()) return; lastBoom = n; snd(name); if (!mov()) return; shake(s); if (at) burst(at[0], at[1], power); if (k) pulse(k); }

  /* ---- clicks ---- */
  const set = (s, v) => $$(s).forEach(e => e.dataset.fx = v);
  set('#raiseBtn,.nav__play,a[href="./play/"],a[href="./app/"],a[href="./run/"]', 'impact'); set('#chatBtn,.gallery button', 'open'); set('#chatClose,#lightbox button', 'close'); set('.downloads a', 'on');
  set('.help a,.msg a,.msg button,.msg input,.msg label,.chat__help a,[data-go="reach"],.beats a[href="#reach"]', 'none');
  document.addEventListener('click', e => { // runs before the engine: calm places mute the big feedback
    const el = e.target.closest?.('a[href],button,[role=tab],input[type=checkbox]'), z = zone(); if (!el || el.dataset.fx === 'none') return;
    if (z) { const was = el.dataset.fx; el.dataset.fx = 'none'; setTimeout(() => was === undefined ? delete el.dataset.fx : el.dataset.fx = was); if (z === 'still') play('nav'); }
    else if (el.dataset.fx === 'impact') pulse(1.2);
  }, true);
  document.addEventListener('pointerover', e => { if (e.target.closest?.('[data-fx=none]') || zone()) e.stopPropagation(); }, true); // no hover ticks in calm places
  bind();
  document.addEventListener('click', e => { if (zone() || !e.isTrusted || e.target.closest?.('a,button,input,label,.chat,[data-fx]')) return;
    if (e.target.closest?.('#lightbox')) play('close'); else if (e.target.closest?.('video')) play('tap'); else if (!onday()) { play('tap', e.clientX / innerWidth * 1.2 - .6); burst(e.clientX, e.clientY, .8); shake(.24); } });
  let tick = 0; document.addEventListener('input', e => { if (e.target.type !== 'range') return; const n = performance.now(); if (n - tick > 70) { tick = n; play('hover', e.target.value / e.target.max - .5); } });
  document.addEventListener('pointerdown', e => { if (e.target.type === 'range') play('tap'); });

  /* ---- Full / Calm and mute, always in the nav ---- */
  const bF = $('#fxFull'), bC = $('#fxCalm'), bM = $('#muteBtn');
  function sync() { const full = fx.level === 'full'; bF.setAttribute('aria-pressed', full); bC.setAttribute('aria-pressed', !full); bM.setAttribute('aria-pressed', !fx.sound); bM.title = bM.ariaLabel = fx.sound ? 'Mute all sound' : 'Turn sound on'; root.classList.toggle('fxon', mov()); F.calm = mov() ? 0 : 1; if (!mov()) { F.split = 0; waves.length = 0; F.shk = { x: 0, y: 0, r: 0 }; $$('[data-mag]').forEach(n => n.style.translate = ''); tr.length = 0; } }
  bF.onclick = e => { fx.setLevel('full'); if (zone()) play('on'); else hit(bF, 'success', e); }; bC.onclick = () => { fx.setLevel('calm'); play('off'); };
  bM.onclick = () => { if (fx.sound) { play('off'); fx.setSound(false); if (audio.on) ambience(); } else { fx.setSound(true); play('on'); } };

  /* ---- magnetic buttons and pointer-tracked glass ---- */
  if (HOVER) {
    const mag = $$('.pill,.nav nav a,.nav nav button,.chips button,.apptabs button').filter(n => !n.closest('.msg,.help')); mag.forEach(n => { n.dataset.mag = ''; });
    document.addEventListener('pointermove', e => { if (!mov()) return; const m = e.target.closest?.('[data-mag]'); if (m && !zone()) { const b = m.getBoundingClientRect(); m.style.translate = `${((e.clientX - b.x) / b.width - .5) * 12}px ${((e.clientY - b.y) / b.height - .5) * 9}px`; }
      const g = e.target.closest?.('.ews,.tile,.phone,.pill,.apptabs'); if (g) { const b = g.getBoundingClientRect(); g.style.setProperty('--mx', e.clientX - b.x + 'px'); g.style.setProperty('--my', e.clientY - b.y + 'px'); }
      if (act !== 3 || onday()) { tr.push([e.clientX, e.clientY, performance.now()]); if (tr.length > 40) tr.shift(); if (!tRaf && !zone()) tRaf = requestAnimationFrame(trail); } }, { passive: true });
    document.addEventListener('pointerout', e => { const m = e.target.closest?.('[data-mag]'); if (m && !m.contains(e.relatedTarget)) m.style.translate = ''; });
  }

  /* ---- light-stick cursor trail ---- */
  const tr = []; let tRaf = 0, tc, tg;
  function trail(now) {
    if (!tc) { tc = document.createElement('canvas'); tc.className = 'fxtrail'; tc.setAttribute('aria-hidden', 'true'); document.body.append(tc); tg = tc.getContext('2d'); }
    if (tc.width !== innerWidth || tc.height !== innerHeight) { tc.width = innerWidth; tc.height = innerHeight; }
    while (tr.length && now - tr[0][2] > 300) tr.shift(); tg.clearRect(0, 0, tc.width, tc.height); if (tr.length < 2 || zone()) { tRaf = 0; if (zone()) tr.length = 0; if (tr.length) tRaf = requestAnimationFrame(trail); return; }
    tg.lineCap = 'round'; for (let i = 1; i < tr.length; i++) { const k = i / tr.length, a = tr[i - 1], b = tr[i]; tg.beginPath(); tg.moveTo(a[0], a[1]); tg.lineTo(b[0], b[1]); tg.strokeStyle = `hsla(${325 - k * 135},100%,68%,${k * .22})`; tg.lineWidth = 3 + k * 13; tg.stroke(); tg.strokeStyle = `hsla(${325 - k * 135},100%,80%,${k * .75})`; tg.lineWidth = 1 + k * 3; tg.stroke(); }
    tRaf = requestAnimationFrame(trail);
  }

  /* ---- holographic shimmer: the words are solid at all times, only a colour band passes through ---- */
  const holo = el => { if (!el || !mov() || el.closest('.help,#reach')) return; el.classList.remove('holo'); void el.offsetWidth; el.classList.add('holo'); setTimeout(() => el.classList.remove('holo'), 1250); };
  const io = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && holo(e.target)), { threshold: .6 }); $$('.day h2').forEach(h => io.observe(h));
  const sweep = $('#sweep'); const scan = () => { if (!mov()) return; sweep.classList.remove('go'); void sweep.offsetWidth; sweep.classList.add('go'); };

  /* ---- warp into the game and the app; plain links without JS, with modifier keys and in Calm ---- */
  function warp(href) {
    const c = document.createElement('canvas'); c.className = 'fxwarp'; c.setAttribute('aria-hidden', 'true'); c.width = innerWidth; c.height = innerHeight; document.body.append(c); const g = c.getContext('2d'), W = c.width, H = c.height, R = Math.hypot(W, H) / 2, t0 = performance.now(), col = ['#4FE3FF', '#7C5CFF', '#FF4FA3', '#FFC24B'];
    const st = Array.from({ length: 150 }, (_, i) => ({ a: Math.random() * 6.283, r: .05 + Math.random() * .5, c: col[i % 4], w: .6 + Math.random() * 2 })); play('open');
    const f = n => { const k = Math.min(1, (n - t0) / 480); g.clearRect(0, 0, W, H); g.globalAlpha = smooth(0, .8, k); g.fillStyle = '#0A0718'; g.fillRect(0, 0, W, H); g.globalAlpha = .65 * smooth(0, .25, k) * (1 - smooth(.75, 1, k)); for (const s of st) { const q = s.r + k * k * 1.1, a = q * R, b = (q + .03 + k * .34) * R, x = Math.cos(s.a), y = Math.sin(s.a); g.strokeStyle = s.c; g.lineWidth = s.w; g.beginPath(); g.moveTo(W / 2 + x * a, H / 2 + y * a); g.lineTo(W / 2 + x * b, H / 2 + y * b); g.stroke(); } if (c.isConnected && k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); setTimeout(() => location.assign(href), 490);
  }
  addEventListener('pageshow', () => $$('.fxwarp').forEach(n => n.remove()));
  document.addEventListener('click', e => { const a = e.target.closest?.('a[href="./play/"],a[href="./app/"],a[href="./run/"]'); if (!a || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || a.target || !mov() || zone()) return; e.preventDefault(); if (!$('.fxwarp')) warp(a.href); });

  addEventListener('gmfx', sync); addEventListener('storage', e => { if (e.key !== 'gm.fx') return; try { const s = JSON.parse(e.newValue); if (s.level !== fx.level) fx.setLevel(s.level); if (s.sound !== fx.sound) fx.setSound(s.sound); } catch { } }); mq.addEventListener?.('change', sync); root.classList.add('hudon'); sync();

  return {
    F,
    wake() { if (mov() && !zone()) { shake(.5); pulse(1); } },
    // called on every film frame
    frame(nu, dt) {
      const was = act, first = act < 0; u = nu; act = Math.min(7, Math.floor(u)); const l = u - act, mid = [innerWidth / 2, innerHeight * .4], wide = innerWidth > innerHeight;
      if (act !== was && !first && !onday()) { scan(); if (ACTS[act] !== 'understand') boom('open', { s: .36 }); }
      const slide = act === 1 ? (l < .23 ? 0 : l < .46 ? 1 : l < .68 ? 2 : 3) : 0, key = act + ':' + slide; if (key !== head && l > .05 | act === 0) { head = key; holo(act === 1 ? $$('#problem .slide')[slide].firstElementChild : $('#' + ACTS[act] + ' h1,#' + ACTS[act] + ' h2')); if (act === 5) boom('impact', { s: .7, at: [innerWidth * (wide ? .24 : .5), innerHeight * (wide ? .5 : .2)], power: 1.7, k: 1.1, gap: 400 }); }
      const ex = u > 2.35 && u < 2.95 ? 1 : 0; if (ex > .3) wasOpen = true; else if (wasOpen && ex < .03) { wasOpen = false; if (u > 2.9 && u < 3.2) { lastBoom = 0; boom('impact', { s: .8, at: mid, power: 1.8, k: 1.3 }); } }
      if (!woke && act === 0 && l > .5) { woke = true; boom('impact', { s: .62, k: 1.1 }); } else if (woke && u < .15) woke = false;
      F.split = F.split < .004 ? 0 : F.split * Math.exp(-dt * 6.5); for (const w of waves) w.a += dt; while (waves.length && waves[0].a > 1.7) waves.shift();
      for (let i = 0; i < 3; i++) { const w = waves[i]; F.rings[i][0] = w ? 1.5 + w.a * 19 : 0; F.rings[i][1] = w ? w.k * smooth(0, .3, w.a) * (1 - clamp(w.a / 1.7)) ** 1.6 : 0; }
    },
    // one landed swing: grows with the combo. Returns the combo.
    beat(k, x, y) { combo = k - lastK === 1 ? combo + 1 : 1; lastK = k; const c = Math.min(5, combo); play('impact', x / innerWidth * 1.2 - .6); play('tap'); if (mov()) { shake(.34 + c * .055); burst(x, y, .7 + c * .10); pulse(.25 + c * .04); } return combo; },
  };
}
