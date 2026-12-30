import { THREE, clamp, lerp } from '../kit.js';
// Beat Tower: floors glide across on the beat; strike when they line up.
export default {
  id: 'tower', seed: 7, bpm: 104, bars: 32, near: .3,
  sky: `void sky(vec2 p,inout float tone,inout vec3 acc){ tone=.25+.6*smoothstep(1.,-1.,p.y); float x=p.x*9.; for(int i=0;i<3;i++){float f=float(i); float c=floor(x*(1.+f*.4)+f*11.); float hgt=h1(vec2(c,f))*.75-.75-f*.12-.05*uE; float in_=step(p.y,hgt); tone=mix(tone,.42-f*.13,in_); vec2 w=vec2(fract(x*(1.+f*.4)+f*11.)*3.,p.y*22.); acc.z+=in_*step(.72,h1(floor(w)+c+f))*step(.25,fract(w.x))*step(.35,fract(w.y))*.38;} for(int i=0;i<3;i++){float f=float(i);acc.x+=ln(p.y-.1-f*.3-.05*sin(p.x*2.+uT*.2+f*2.),.006)*.35;} acc.y+=exp(-abs(p.y+.75)*4.)*.25; }`,
  make(k) {
    const HT = .62, A = 5.6, B = [], fall = []; let y = 0, w = 3.4, d = 3.4, cx = 0, cz = 0, cur = null, n = 0, cy = 0, floors = 0;
    const slab = (x, yy, z, sx, sz, i, g = .18) => { const m = k.mesh(new THREE.BoxGeometry(sx, HT * .94, sz), k.mat(i % 2, g)); m.position.set(x, yy, z); k.edges(m, i % 2, .95); return m; };
    const base = k.mesh(new THREE.CylinderGeometry(3.1, 4.4, 9, 8), k.mat('base', .05)); base.position.y = -4.5 - HT / 2; k.edges(base, 2, .4); B.push(slab(0, 0, 0, w, d, 0, .3)); const guide = k.mesh(new THREE.BoxGeometry(1, .02, 1), k.flat(2, .5)), halo = k.glow(2, 9, .25);
    const next = () => { n++; y += HT; cur = { m: slab(0, y, 0, w, d, n), ax: n % 2 ? 'x' : 'z', c: n % 2 }; };
    const off = () => A * Math.sin(k.beat * Math.PI / 2) * (k.ease ? .85 : 1);
    next();
    const drop = () => {
      if (!cur || k.beat < .5 || cur.used) return; const ax = cur.ax, c0 = ax === 'x' ? cx : cz, size = ax === 'x' ? w : d, o = off(), a = Math.abs(o), pos = c0 + o; let q = 0;
      if (a < (k.gentle ? .6 : .42)) { q = 1; if (ax === 'x') w = Math.min(3.4, w + .18); else d = Math.min(3.4, d + .18); cur.m.scale[ax] = (ax === 'x' ? w : d) / size; cur.m.position[ax] = c0; }
      else if (a < size - .35) { q = a < 1.1 ? .8 : .55; const nw = size - a, mid = c0 + o / 2; cur.m.scale[ax] = nw / size; cur.m.position[ax] = mid; const p = slab(cur.m.position.x, y, cur.m.position.z, ax === 'x' ? a : w, ax === 'z' ? a : d, n, .1); p.position[ax] = pos + Math.sign(o) * (size - a) / 2 + 0; fall.push({ m: p, v: 0, r: Math.sign(o), ax }); if (ax === 'x') { w = Math.max(1.5, nw); cx = mid; } else { d = Math.max(1.5, nw); cz = mid; } }
      if (q) { floors++; cur.m.material.uniforms.g.value = .65; cur.m.userData.f = 1; B.push(cur.m); if (B.length > 22) k.stage.remove(B.shift()); k.good(0, -k.HH * .12, q, cur.c, { deg: floors, n: 24 }); k.burst(new THREE.Vector3(cx, y, cz), cur.c, 26, 7, .3); next(); }
      else { k.miss(0, 0, 'Floating away'); fall.push({ m: cur.m, v: -3.5, r: .4, ax }); y -= HT; n--; next(); w = Math.max(w, 1.9); d = Math.max(d, 1.9); }
    };
    return {
      beat(b) { if (b === 0) k.say('Strike when it lines up', 'It lines up on the beat, every second beat'); if (b === 14) k.say(''); },
      strike() { drop(); },
      step(dt) {
        if (cur) { cur.m.position.set(cx, y, cz); cur.m.position[cur.ax] += off(); const a = Math.abs(off()); cur.m.material.uniforms.g.value = .2 + clamp(1 - a / 1.2) * .5; guide.position.set(cx, y - HT / 2 + .02, cz); guide.scale.set(w, 1, d); guide.material.opacity = .15 + clamp(1 - a / 1.2) * .55; }
        for (const b of B) if (b.userData.f > 0) { b.userData.f -= dt * 1.2; b.material.uniforms.g.value = .2 + Math.max(0, b.userData.f) * .45; }
        for (let i = fall.length - 1; i >= 0; i--) { const f = fall[i]; f.v += dt * (k.th.light ? 5 : 12); f.m.position.y -= f.v * dt; f.m.position[f.ax] += f.r * dt * 1.6; f.m.rotation[f.ax === 'x' ? 'z' : 'x'] += (f.ax === 'x' ? -1 : 1) * f.r * dt * 1.5; if (f.m.position.y < y - 16) { k.stage.remove(f.m); fall.splice(i, 1); } }
        cy = lerp(cy, y, 1 - Math.exp(-dt * 3)); const a = .72 + Math.sin(k.U.uT.value * .1) * .22, R = k.tall ? 16 : 11.5; k.campos.set(Math.sin(a) * R, cy + (k.tall ? 7 : 5.2), Math.cos(a) * R); k.look.set(cx * .5, cy - (k.tall ? .8 : .5), cz * .5); halo.position.set(cx, y - 1, cz);
      },
      auto() { if (cur && k.beat > 2 && Math.abs(off()) < .32 && k.beat - (this.lb || 0) > 1.5) { this.lb = k.beat; const h = cur.c; k.move(h, (h ? 1 : -1) * k.W * .4, -k.HH * .3); k.H[h].down = false; k.press(h); k.H[h].down = false; } },
      stat: () => ['Floors', floors],
    };
  },
};
