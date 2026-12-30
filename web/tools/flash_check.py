"""Photosensitivity check of the 3D page, live mode (not ?capture).
    python web/tools/flash_check.py                      # both sizes, web against dist, Full and Calm (about 7 min)
    python web/tools/flash_check.py --root web --mode full  # quick run, about 1 min per size
    python web/tools/flash_check.py --size 390x844 --root web --only swing
Method: WCAG 2.3.1 wording. An opposing change is a rise or fall of relative luminance of at least 0.10 whose darker state is below 0.80.
Counted singly (two changes make one flash) inside any 1 s, for a window of 1/16 of the screen (a quarter of each side) at 13 x 13 positions.
Limit in SPEC.md: 2 a second. The page runs on a virtual 20 fps clock at half resolution with seeded randomness, so a result can be repeated.
Measured: the 3D canvas and the burst canvas. Not measured: HTML text, CSS transitions and videos.
Scenes: every act at rest in Full and Calm (5 s each, 7 s in the swing act), landed swings in the swing act, and a normal (24 s) and a fast (5 s) scroll through the film.
--still repeats the scrolls of web/ with every light held constant (all light tracks fixed at a night value, then at a dawn value) and only the
camera and objects moving. A count that stays as high there comes from movement, not from a changing light.
'source' counts changes of the light level itself (glow x exposure, >= 10% of its value): 0-2 while an area shows more = the light only moves."""
import argparse, functools, os, sys, threading, time
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
import numpy as np
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
ACTS = ['hero', 'problem', 'raise', 'swing', 'measure', 'understand', 'reach', 'dawn']
REST = [0, .15, .56, .36, .42, .42, .52, .88]
FPS, SETTLE = 20, 2

class H(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary'}
    def end_headers(self): self.send_header('Cache-Control', 'no-store'); super().end_headers()
    def log_message(self, *a): pass

INIT = r"""(() => {
  let seed = 7; Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const now0 = performance.now.bind(performance), raf0 = window.requestAnimationFrame.bind(window); let q = new Map(), id = 0, virt = false, vt = 0;
  performance.now = () => virt ? vt : now0();
  window.requestAnimationFrame = f => { q.set(++id, f); return id; }; window.cancelAnimationFrame = i => q.delete(i);
  const pump = t => { const c = q; q = new Map(); c.forEach(f => f(t)); };
  const loop = () => { if (virt) return; pump(now0()); raf0(loop); }; raf0(loop);
  const G = 16, S = 8, cv = document.createElement('canvas'), lin = Float32Array.from({ length: 256 }, (_, i) => { const a = i / 255; return a <= .04045 ? a / 12.92 : ((a + .055) / 1.055) ** 2.4; }); let g;
  function grab() {
    if (!g) { cv.width = G * S; cv.height = G * S; g = cv.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; }
    g.globalCompositeOperation = 'source-over'; g.drawImage(document.querySelector('#gl'), 0, 0, G * S, G * S);
    const b = [...document.querySelectorAll('body>canvas')].find(c => c.style.zIndex === '2147483000'); if (b) g.drawImage(b, 0, 0, G * S, G * S);
    const d = g.getImageData(0, 0, G * S, G * S).data, o = new Array(G * G).fill(0);
    for (let y = 0; y < G * S; y++) for (let x = 0; x < G * S; x++) { const i = (y * G * S + x) * 4; o[(y / S | 0) * G + (x / S | 0)] += .2126 * lin[d[i]] + .7152 * lin[d[i + 1]] + .0722 * lin[d[i + 2]]; }
    return o.map(v => +(v / S / S).toFixed(4));
  }
  window.__fc = {
    virtual() { vt = now0(); virt = true; },
    // path: list of [act index, position]; user: play the swing act on the beat
    run(path, dt, user, skip) { let n = 0; const out = [], src = [], gm = window.__gm, A = gm.acts;
      for (const p of path) { if (p) gm.go(A[p[0]], p[1]); vt += dt * 1000;
        if (user) { const k = Math.round(gm.beat() / 2), xy = gm.world.swingScreen(((k % 4) + 4) % 4); document.querySelector('#swingpad').dispatchEvent(new PointerEvent('pointermove', { clientX: xy[0], clientY: xy[1], bubbles: true })); }
        pump(vt); if (n++ < skip) continue; out.push(grab()); const s = gm.world.X.src; src.push(s ? s[0] * s[1] : 0); }
      return { out, src, u: gm.u() }; },
  };
})()"""

def changes(x, th=.1, rel=False):
    """times of opposing changes"""
    lo = hi = x[0]; d = 0; ts = []
    for i, v in enumerate(x):
        if d >= 0: hi = max(hi, v)
        if d <= 0: lo = min(lo, v)
        a = th * hi if rel else th
        if d >= 0 and hi - v >= a and v < .8: ts.append(i); d = -1; lo = v
        elif d <= 0 and v - lo >= (th * max(v, 1e-6) if rel else th) and lo < .8: ts.append(i); d = 1; hi = v
    return ts
def persec(ts): return max([sum(s <= t < s + FPS for t in ts) for s in ts] or [0])
assert persec(changes([0, .5] * FPS)) >= FPS - 1 and persec(changes([.1] * 60)) == 0 and persec(changes([.9, 1.] * 30)) == 0
def windows(F): return np.array([[F[:, r:r + 4, c:c + 4].mean((1, 2)) for c in range(13)] for r in range(13)])  # 13,13,t

def still(u):
    def patch(pg):
        def h(route):
            b = open(os.path.join(ROOT, 'web', 'js', 'world.js'), encoding='utf8').read(); a = 'C.uTime.value = t; C.uDawn'; assert b.count(a) == 1
            route.fulfill(body=b.replace(a, f"{{ const z = state({u}); for (const q of [...LUM, 'dawn', 'sunY']) s[q] = z[q]; }} " + a), content_type='text/javascript')
        pg.route('**/js/world.js', h)
    return patch

def path(kind):
    ends = {'normal': 24, 'fast': 5}[kind]; n = int(ends * FPS); p = []
    for i in range(n): u = min(7.999, 8 * i / n); p.append([int(u), u - int(u)])
    return p + [None] * FPS

def measure(pw, root, size, only, modes, patch=None):
    srv = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=os.path.join(ROOT, root))); threading.Thread(target=srv.serve_forever, daemon=True).start()
    w, h = size; R = {}; b = pw.chromium.launch(executable_path=CHROME, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    try:
        for mode in modes:
            cx = b.new_context(viewport={'width': w, 'height': h}, has_touch=w < 761, is_mobile=w < 761); pg = cx.new_page(); err = []
            pg.on('pageerror', lambda e: err.append(str(e))); pg.on('console', lambda m: m.type == 'error' and err.append(m.text))
            pg.add_init_script(INIT); pg.add_init_script("localStorage.setItem('gm.fx','%s')" % ('{"level":"%s","sound":false}' % mode))
            if patch: patch(pg)
            pg.goto(f'http://127.0.0.1:{srv.server_port}/index.html?pr=.5&tier={1 if w < 761 else 2}'); pg.wait_for_function('document.documentElement.classList.contains("ready")', timeout=90000); pg.evaluate('__gm.ready.then(()=>1)'); pg.evaluate('__fc.virtual()')
            def scene(name, p, user=False, skip=0):
                if only and only not in name: return
                o = pg.evaluate('([p,d,u,s])=>__fc.run(p,d,u,s)', [p, 1 / FPS, user, skip]); F = np.array(o['out']).reshape(-1, 16, 16); s = np.array(o['src']); W = windows(F); C = [[changes(W[r, c]) for c in range(13)] for r in range(13)]
                n = np.array([[persec(t) for t in q] for q in C]); r, c = np.unravel_index(n.argmax(), n.shape); u = [(q[0] + q[1]) if q else None for q in p]
                at = round(next((x for x in u[C[r][c][0] + skip:] if x is not None), 0), 2) if n.max() and any(x is not None for x in u[skip:]) else ''
                R[mode, name] = dict(n=int(n.max()), full=persec(changes(F.mean((1, 2)))), amp=float((W.max(2) - W.min(2)).max()), src=persec(changes(s, .1, True)) if s.any() else None, F=F, u=u, at=at)
                # per act of a scroll pass
                if skip == 0 and len(p) > 100:
                    a = np.array([x if x is not None else 7.99 for x in u]).astype(int); R[mode, name]['acts'] = [max(sum(1 for t in ts if s0 <= t < s0 + FPS) for q in C for ts in q for s0 in ([t for t in ts if a[t] == k] or [-99])) for k in range(8)]
            for i, a in enumerate(ACTS): scene(a, [[i, REST[i]]] + [None] * (FPS * (SETTLE + (7 if a == 'swing' else 5))), skip=FPS * SETTLE)
            scene('swing, landed hits', [[3, REST[3]]] + [None] * (FPS * (SETTLE + 7)), user=True, skip=FPS * SETTLE)
            for k in ('normal', 'fast'):
                if only in 'scroll ' + k: pg.evaluate('()=>{__fc.run([[0,0],...Array(40).fill(null)],1/20,false,99)}'); scene('scroll ' + k, path(k))
            if err: print('   console:', err[:4])
            cx.close()
    finally: b.close(); srv.shutdown()
    return R

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--size', action='append'); ap.add_argument('--root', action='append'); ap.add_argument('--only', default=''); ap.add_argument('--mode', action='append'); ap.add_argument('--still', action='store_true'); a = ap.parse_args(); bad = 0
    roots = a.root or ['dist', 'web']; modes = a.mode or ['full', 'calm']
    with sync_playwright() as pw:
        for sz in a.size or ['1440x900', '390x844']:
            if a.still:
                print(f'\n{sz}   scroll, changes per second per act ({" ".join(ACTS)})')
                for name, pt in (('real light', None), ('light held, night', still(4.5)), ('light held, dawn', still(7.5))):
                    for k, v in measure(pw, 'web', tuple(map(int, sz.split('x'))), 'scroll', ['full'], pt).items(): print(f'{name:20}{k[1]:15} max {v["n"]}   ' + ' '.join(map(str, v['acts'])), flush=True)
                continue
            t = time.time(); D = {r: measure(pw, r, tuple(map(int, sz.split('x'))), a.only, modes) for r in roots}
            print(f'\n{sz}   changes per second in the worst 1/16 of the screen (whole screen) | largest swing of luminance | source   [{time.time() - t:.0f} s]')
            for key in D[roots[-1]]:
                row = [f'{r}: {v["n"]} ({v["full"]}) amp {v["amp"]:.2f} src {"-" if v["src"] is None else v["src"]} {"u=" + str(v["at"]) if v["at"] != "" else ""}' for r in roots if (v := D[r].get(key))]
                print(f'{key[0]:5}{key[1]:20}', ' | '.join(f'{x:44}' for x in row)); v = D[roots[-1]][key]
                if 'acts' in v: print(' ' * 25, ' | '.join(f'{r} per act: ' + ' '.join(map(str, D[r][key]['acts'])) for r in roots))
                if v['n'] > 2 and not key[1].startswith('scroll'): bad += 1
    if a.still: return
    print('\nat rest and on the beat:', 'over the limit in %d scenes' % bad if bad else 'at most 2 changes a second everywhere'); sys.exit(bool(bad))
if __name__ == '__main__': main()
