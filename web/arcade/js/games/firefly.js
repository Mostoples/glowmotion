import { THREE, clamp, lerp } from '../kit.js';
// Firefly Lake: move two lanterns to gather fireflies and fill the moon.
export default {
  id: 'firefly', seed: 2, bpm: 92, bars: 27,
  sky: `void sky(vec2 p,inout float tone,inout vec3 acc){ //nogrid //nosun
     float hor=-.28; tone=.45+.35*smoothstep(-.3,1.,p.y); vec2 m=vec2(0.,.56); float d=length(p-m);
    acc.z+=exp(-d*3.2)*.55; float hill=fb(vec2(p.x*1.6+4.,3.))*.42-.36; tone-=smoothstep(.01,-.01,p.y-hill)*step(hor,p.y)*.3;
    if(p.y<hor){float dy=hor-p.y; tone=.42-.2*dy; float w=ns(vec2(p.x*3./(dy+.15),dy*46.-uT*.7)); acc.z+=smoothstep(.55,.9,w)*exp(-abs(p.x)*(3.-dy*1.6))*.8; acc.x+=smoothstep(.72,.95,w)*.22;}
    float x=abs(p.x); for(int i=0;i<9;i++){float f=float(i); float bx=.72*uR.x/uR.y+.045*f+.02*sin(f*7.); float sway=sin(uT*.7+f)*.03*(p.y+1.); float hgt=-.45+.5*fract(f*.37)+f*.02; tone-=smoothstep(.012,.0,abs(x-bx-sway))*step(p.y,hgt)*.34;} }`,
  make(k) {
    const F = [], moon = k.mesh(new THREE.SphereGeometry(1, 48, 32), k.mat(2, .15)), halo = k.glow(2, 7, .4); let got = 0, full = 0, fill = 0, my = 0;
    const body = new THREE.SphereGeometry(.15, 16, 12), wing = new THREE.CircleGeometry(.3, 14); wing.scale(1, .42, 1); wing.translate(.28, 0, 0);
    const add = () => {
      const r = Math.random(), c = k.one ? (r < .5 ? 0 : 1) : r < .42 ? 0 : r < .84 ? 1 : 2, g = new THREE.Group(); k.stage.add(g); k.mesh(body, k.mat(c, .75), g); const ws = [-1, 1].map((s) => { const w = k.mesh(wing, k.flat(c, .5), g); w.scale.x = s; return w; });
      const gl = k.glow(c, 1.9, .7, g), side = c === 0 ? -1 : c === 1 ? 1 : 0, sx = k.W * .84; F.push({ g, ws, gl, c, x: k.one ? (Math.random() * 2 - 1) * sx : side ? side * (.12 + Math.random() * .74) * k.W : (Math.random() - .5) * k.W * .4, y: -k.HH * .72 + Math.random() * k.HH * 1.12, ph: Math.random() * 9, sp: .4 + Math.random() * .5, t: 0, s: 0, away: 0 });
    };
    return {
      layout() { my = k.HH * .56; moon.position.set(0, my, -2.4); halo.position.set(0, my, -2.6); },
      beat(b) { if (b < k.song.beats - 4 && F.filter((f) => !f.away).length < (k.ease ? 8 : 13)) { add(); if (b % 4 === 0) add(); } if (b === 0) k.say('Gather the fireflies', k.one ? 'Touch any light' : `Left stick ${k.th.names[0]}, right stick ${k.th.names[1]}`); if (b === 12 && !k.one) k.say(`${k.th.names[2][0].toUpperCase() + k.th.names[2].slice(1)} lights welcome either stick`); if (b === 20) k.say(''); },
      step(dt) {
        const T = k.U.uT.value; for (let i = F.length - 1; i >= 0; i--) {
          const f = F[i]; f.t += dt; f.s = lerp(f.s, 1, 1 - Math.exp(-dt * 4)); let x = f.x + Math.sin(T * f.sp + f.ph) * .55, y = f.y + Math.cos(T * f.sp * 1.3 + f.ph) * .4;
          if (f.away) { f.away += dt * 1.25; const u = clamp(f.away - 1), v = 1 - u; x = v * v * f.ax + 2 * u * v * (f.ax * 1.5) + 0; y = v * v * f.ay + 2 * u * v * (f.ay + 1.5) + u * u * my; f.g.position.z = -u * 2.2; f.s = 1 - u * .5; if (u >= 1) { k.stage.remove(f.g); F.splice(i, 1); got++; fill = Math.min(1, got % 12 / 12 || 1); if (got % 12 === 0) { full++; k.big('Full moon'); } continue; } }
          else { for (const h of k.H) { if (k.one && !h.i || !k.ok(h.i, f.c)) continue; const dx = h.x - x, dy = h.y - y, d = Math.hypot(dx, dy); if (d < 1.9) { f.x += dx * dt * 2.6; f.y += dy * dt * 2.6; } if (d < .8 && f.t > .3) { f.away = 1; f.ax = x; f.ay = y; k.good(x, y, 1, f.c, { word: false, n: 18 }); break; } } }
          f.g.position.x = x; f.g.position.y = y; f.g.scale.setScalar(f.s); f.ws.forEach((w, j) => { w.rotation.y = (j ? -1 : 1) * (.5 + .5 * Math.sin(T * 14 + f.ph)); w.position.y = .06; });
        }
        moon.material.uniforms.g.value = lerp(moon.material.uniforms.g.value, .12 + fill * .6, dt * 2); const s = 1.05 + fill * .3; moon.scale.setScalar(lerp(moon.scale.x, s, dt * 3)); halo.material.opacity = (.2 + fill * .5) * (k.th.light ? .5 : 1);
      },
      auto(dt) { for (const h of k.H) { const c = F.filter((f) => !f.away && k.ok(h.i, f.c) && (h.i ? f.x > -.5 : f.x < .5)).sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0]; if (c) k.move(h.i, h.tx + clamp(c.g.position.x - h.tx, -6 * dt, 6 * dt), h.ty + clamp(c.g.position.y - h.ty, -6 * dt, 6 * dt)); } },
      stat: () => ['Fireflies', got],
    };
  },
};
