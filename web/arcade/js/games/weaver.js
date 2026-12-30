import { THREE, clamp, lerp } from '../kit.js';
// Star Weaver: trace mirrored constellations with both sticks.
const S = {
  Butterfly: [[0, -.55], [.38, -.95], [.74, -.62], [.42, -.12], [.98, .3], [.82, .9], [.32, .55], [0, .2]], Lotus: [[0, -.75], [.55, -.62], [1, -.05], [.6, -.02], [.68, .55], [.28, .33], [0, .95]],
  Lantern: [[0, -1], [.32, -.82], [.72, -.4], [.74, .2], [.46, .62], [.2, .8], [0, 1]], Bird: [[0, -.85], [.2, -.35], [.62, -.12], [1, .6], [.52, .38], [.2, .45], [0, .92]],
  Turtle: [[0, -.9], [.3, -.66], [.78, -.82], [.6, -.2], [.66, .28], [.92, .62], [.34, .6], [0, 1]], Heart: [[0, -.9], [.5, -.35], [.92, .2], [.76, .72], [.34, .76], [0, .36]],
  Flame: [[0, -.95], [.5, -.72], [.7, -.15], [.42, .1], [.5, .5], [.16, .42], [0, 1]], Crown: [[0, -.6], [.62, -.6], [.95, .5], [.5, .02], [.28, .7], [0, .1]],
};
export default {
  id: 'weaver', seed: 4, bpm: 84, bars: 26, mirror: true,
  sky: `void sky(vec2 p,inout float tone,inout vec3 acc){ //nogrid
     float a=fb(p*1.5+vec2(uT*.02,0.)),b=fb(p*2.1+vec2(4.,-uT*.025)+a); tone=.12+.55*b; acc.x+=smoothstep(.5,.85,a)*.45; acc.y+=smoothstep(.52,.86,b)*.42; float s=star(p+uT*.004,14.)+star(p*1.3+3.,6.)*1.3+star(p-uT*.007,26.)*.7; acc.z+=s*.8; float band=exp(-pow((p.y-p.x*.45)*2.6,2.)); tone+=band*.16; }`,
  make(k) {
    const names = Object.keys(S).sort(() => Math.random() - .5), done = []; let g, stars, lines, live, idx, sc = 2.6, cy = 0, n = 0, wait = 0, last = [0, 0], cur, name;
    const start = () => {
      name = names[n++ % names.length]; const P = S[name]; g = new THREE.Group(); k.stage.add(g); idx = [0, 0]; stars = [[], []]; lines = []; last = [k.beat, k.beat];
      for (const s of [0, 1]) P.forEach((p, i) => { const sh = p[0] === 0 && s === 0, o = { x: (s ? 1 : -1) * p[0], y: p[1], i }; if (!sh) { const m = k.mesh(new THREE.OctahedronGeometry(.17, 0), k.mat(p[0] === 0 ? 2 : s, .35), g), r = k.ring(s, .42, .04, 0, g); o.m = m; o.r = r; o.gl = k.glow(p[0] === 0 ? 2 : s, 1.2, .35, g); } stars[s].push(o); });
      for (const o of stars[0]) if (!o.m) Object.assign(o, { m: stars[1][o.i].m, r: stars[1][o.i].r, gl: stars[1][o.i].gl });
      live = [0, 1].map((s) => k.beam(s, .05, .55, g)); cur = { g, name }; k.say(name, k.one ? 'Follow the glowing star' : 'Trace both sides, left and right'); place();
    };
    const place = () => { if (g) for (const s of [0, 1]) for (const o of stars[s]) { o.px = o.x * sc; o.py = o.y * sc + cy; for (const m of [o.m, o.r, o.gl]) m.position.set(o.px, o.py, -.4); } };
    const connect = (s) => { const o = stars[s][idx[s]]; if (!o) return; if (idx[s] > 0) { const a = stars[s][idx[s] - 1], b = k.beam(s, .085, .95, g); b.userData.set({ x: a.px, y: a.py }, { x: o.px, y: o.py }, -.45); lines.push(b); } const q = k.beat - last[s] < 1.6 ? 1 : k.beat - last[s] < 3 ? .8 : .55; last[s] = k.beat; idx[s]++; k.good(o.px, o.py, q, s, { deg: o.i + 1, n: 14, word: false }); if (k.one && s === 1) { idx[0] = idx[1] - 1; const l = stars[0][idx[0]]; if (idx[0] > 0) { const a = stars[0][idx[0] - 1], b = k.beam(0, .085, .95, g); b.userData.set({ x: a.px, y: a.py }, { x: l.px, y: l.py }, -.45); lines.push(b); } idx[0]++; }
      if (idx[0] >= stars[0].length && idx[1] >= stars[1].length) { k.big(name); wait = 1.6; live.forEach((l) => { l.visible = false; }); } };
    return {
      layout() { sc = Math.min(k.W * .72, k.HH * .58, 3); cy = -.1; place(); if (lines) for (const l of lines) l.visible = true; },
      beat(b) { if (b === 0) start(); },
      step(dt) {
        if (g && !wait) for (const s of [0, 1]) { const h = k.H[s], o = stars[s][idx[s]]; if (!o || k.one && !s) continue; const d = Math.hypot(h.x - o.px, h.y - o.py); if (d < .62) connect(s); }
        if (g) { for (const s of [0, 1]) { stars[s].forEach((o, i) => { const on = i < idx[s], nx = i === idx[s] && !wait && !(k.one && !s); o.m.material.uniforms.g.value = on ? .9 : nx ? .6 : .15; o.m.rotation.y += dt * (nx ? 3 : .6); if (nx || on) { o.r.material.opacity = nx ? .8 : 0; o.r.scale.setScalar(nx ? 1 + (1 - k.pulse) * .5 : 1); } o.m.scale.setScalar(nx ? 1.5 : on ? 1.15 : .9); o.gl.material.opacity = (on || nx ? .6 : .2) * (k.th.light ? .5 : 1); }); const o = stars[s][idx[s]], a = stars[s][idx[s] - 1]; live[s].visible = !!(a && o) && !wait && !(k.one && !s); if (live[s].visible) live[s].userData.set({ x: a.px, y: a.py }, k.H[s], -.44); } }
        if (wait) { wait -= dt; g.scale.setScalar(1 + .06 * Math.sin((1.6 - wait) * 5) * wait); if (wait <= 0) { wait = 0; done.push(cur); cur.t = 0; cur.sx = (done.length % 2 ? -1 : 1) * k.W * (.42 + Math.random() * .4); cur.sy = k.HH * (.15 + Math.random() * .6); if (k.beat < k.song.beats - 6) start(); else { g = null; k.say('A sky you made'); } } }
        for (const c of done) { c.t = Math.min(1, c.t + dt * .7); const e = c.t * c.t * (3 - 2 * c.t); c.g.position.set(c.sx * e, c.sy * e, -7 * e); c.g.scale.setScalar(lerp(1, .42, e)); if (c.t < 1) c.g.traverse((o) => { if (o.material?.uniforms?.g) o.material.uniforms.g.value = .5; else if (o.material?.opacity > .4) o.material.opacity = .4; }); }
        if (done.length > 6) k.stage.remove(done.shift().g);
      },
      auto(dt) { if (g && !wait) for (const s of [0, 1]) { const o = stars[s][idx[s]], h = k.H[s]; if (!o) continue; const d = Math.hypot(o.px - h.tx, o.py - h.ty) || 1, v = Math.min(1, 4.4 * dt / d); k.move(s, h.tx + (o.px - h.tx) * v, h.ty + (o.py - h.ty) * v); } },
      stat: () => ['Constellations', done.length + (wait ? 1 : 0)],
    };
  },
};
