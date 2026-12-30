import { THREE, clamp, lerp } from '../kit.js';
// Comet Rally: keep one comet travelling between two paddles and wake the crystals in the middle.
const PAT = [(i, n) => { const a = i / n * 6.283, r = i % 2 ? 1.75 : .95; return [Math.cos(a) * r, Math.sin(a) * r * 1.25]; }, (i, n) => [(i % 3 - 1) * 1.05, (Math.floor(i / 3) - (n / 3 - 1) / 2) * .98], (i, n) => { const u = i / (n - 1) * 2 - 1; return [Math.sin(u * 6.283) * 1.15, u * 2.9]; }, (i, n) => { const a = i / n * 6.283; return [16 * Math.sin(a) ** 3 * .125, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * .125]; }];
export default {
  id: 'comet', seed: 8, bpm: 108, bars: 32, mirror: true,
  sky: `void sky(vec2 p,inout float tone,inout vec3 acc){ //nogrid //nosun
     tone=.18+.25*fb(p*1.6+uT*.01); vec2 c=p-vec2(-.75,.55); float d=length(c); float pl=smoothstep(.36,.35,d); tone=mix(tone,.5+.5*c.y/.36+.1*sin(c.y*50.+ns(p*8.)*3.),pl); vec2 r=rot(-.42)*c; r.y*=3.6; float rr=length(r); acc.z+=smoothstep(.02,0.,abs(rr-.52))*.5*(1.-pl*step(0.,r.y))+smoothstep(.05,0.,abs(rr-.6))*.3*(1.-pl*step(0.,r.y)); acc.x+=exp(-d*3.)*.28; vec2 q=p-vec2(.95,-.6); acc.y+=smoothstep(.13,.12,length(q))*.5+exp(-length(q)*5.)*.25; acc.z+=star(p,12.)*.6+star(p+2.,24.)*.4; }`,
  make(k) {
    const P = [0, 1].map((i) => { const g = new THREE.Group(), m = k.mesh(new THREE.CapsuleGeometry(.17, 2.1, 8, 20), k.mat(i, .6), g), gl = k.glow(i, 3.4, .5, g); gl.scale.set(1.8, 4.4, 1); k.stage.add(g); return { g, m, f: 0 }; });
    const ball = k.mesh(new THREE.IcosahedronGeometry(.3, 2), k.mat(2, .9)), bg = k.glow(2, 2.4, .8, ball), C = [], geo = new THREE.OctahedronGeometry(.44, 0); let X = 0, Y = 0, vx = 0, vy = 0, x = 0, y = 0, wait = 1, dir = 1, pat = 0, woke = 0, long = 0, cur = 0, tr = 0; bg.scale.setScalar(2.6);
    const spawn = () => { const n = [12, 12, 13, 14][pat % 4], f = PAT[pat % 4]; pat++; for (let i = 0; i < n; i++) { const [a, b] = f(i, n), m = k.mesh(geo, k.mat(i % 3, .15)); k.edges(m, i % 3, .9); C.push({ m, a, b, c: i % 3, s: 0, ph: i }); } };
    const speed = () => (k.ease ? 5 : 6.2) * (.9 + .1 * k.song.bpm / 108) * (1 + Math.min(.25, long * .01)) * clamp(k.W / 6.2, .66, 1.12);
    const serve = () => { x = 0; y = 0; const a = (Math.random() - .5) * .7; vx = dir * Math.cos(a); vy = Math.sin(a); dir = -dir; long = 0; cur = 0; };
    spawn();
    return {
      layout() { X = k.W - Math.max(.55, k.W * .1); Y = Math.min(k.HH * .74, 5); },
      beat(b) { if (b === 0) k.say('Keep the comet moving', k.one ? 'Your stick moves both paddles' : 'Move the paddles up and down'); if (b === 10) k.say(''); },
      step(dt) {
        const one = k.one; P.forEach((p, i) => { const h = k.H[one ? 1 : i]; p.f = Math.max(0, p.f - dt * 3); p.g.position.set((i ? 1 : -1) * X, clamp(h.y, -Y + .9, Y - .9), -.4); p.m.material.uniforms.g.value = .45 + p.f * .55; p.g.scale.set(1 + p.f * .4, (k.gentle ? 1.3 : 1.08), 1); });
        if (k.beat < 0) { ball.position.set(0, 0, -.4); return; } if (wait > 0) { wait -= dt; ball.scale.setScalar(clamp(1 - wait)); if (wait <= 0) serve(); } else {
          const sp = speed(), st = Math.max(1, Math.ceil(sp * dt / .15)); for (let j = 0; j < st; j++) { const e = dt / st * sp; x += vx * e; y += vy * e; if (Math.abs(y) > Y) { y = Math.sign(y) * Y; vy = -vy; k.burst(k.world(x, y), 2, 8, 3); k.note(1, .5); }
            const side = x > 0 ? 1 : 0, p = P[side]; if ((side ? vx > 0 : vx < 0) && Math.abs(x) > X - .42 && Math.abs(x) < X + .35 && Math.abs(y - p.g.position.y) < 1.55 * (k.gentle ? 1.3 : 1.08)) { const o = clamp((y - p.g.position.y) / 1.5, -1, 1), a = o * .8 + (Math.random() - .5) * .16; vx = (side ? -1 : 1) * Math.cos(a); vy = Math.sin(a); p.f = 1; long++; cur = 0; k.H[side].sw = .8; k.hs.swing(.8); k.good(x, y, Math.abs(o) < .5 ? 1 : .8, side, { deg: long, n: 20 }); }
            for (let i = C.length - 1; i >= 0; i--) { const c = C[i]; if (c.s < .6) continue; const dx = x - c.m.position.x, dy = y - c.m.position.y, d = Math.hypot(dx, dy); if (d < .68) { if (cur < 2) { const nx = dx / d, ny = dy / d, dt2 = vx * nx + vy * ny; if (dt2 < 0) { vx -= 2 * dt2 * nx; vy -= 2 * dt2 * ny; if (Math.abs(vx) < .45) { vx = Math.sign(vx || dir) * .45; const l = Math.hypot(vx, vy); vx /= l; vy /= l; } } } cur++; k.stage.remove(c.m); C.splice(i, 1); woke++; k.good(c.m.position.x, c.m.position.y, 1, c.c, { deg: c.ph, word: false, n: 20 }); if (!C.length) { k.big('All awake'); spawn(); } } }
            if (Math.abs(x) > k.W + .6) { k.miss(clamp(x, -k.W + 1, k.W - 1), y, 'Here it comes again'); wait = 1; x = y = 0; break; } } }
        ball.position.set(x, y, -.4); ball.rotation.x += dt * 4; ball.rotation.y += dt * 3; tr += dt; if (tr > .02 && wait <= 0) { tr = 0; const w = k.world(x, y, -.5); k.emit(w.x, w.y, w.z, 2, -vx, -vy, 0, .5, .55); }
        const q = Math.min(1, k.W / 5.4); for (const c of C) { c.s = lerp(c.s, 1, dt * 2.5); c.m.scale.setScalar(c.s * (1 + k.pulse * .06)); c.m.position.set(c.a * q * 1.15, c.b * 1.08 + Math.sin(k.U.uT.value + c.ph) * .06, -.4); c.m.rotation.y += dt * .8; }
      },
      auto(dt) { const s = vx > 0 ? 1 : 0; let yy = y + vy / Math.max(.2, Math.abs(vx)) * Math.abs((s ? X : -X) - x); while (Math.abs(yy) > Y) yy = Math.sign(yy) * 2 * Y - yy; for (const h of [0, 1]) k.move(h, (h ? 1 : -1) * (X - .6), k.H[h].ty + clamp((s === h ? yy : 0) + .3 - k.H[h].ty, -7 * dt, 7 * dt)); },
      stat: () => ['Crystals', woke],
    };
  },
};
