import { THREE, clamp, lerp } from '../kit.js';
// Sky Lanterns: hold to fill on the in-breath, let go on the out-breath. Fixed slow tempo: 4 beats in, 6 beats out.
export default {
  id: 'lantern', seed: 6, bpm: 60, fixed: 60, bars: 25, quiet: true, mirror: true,
  sky: `void sky(vec2 p,inout float tone,inout vec3 acc){ tone=.7-.55*smoothstep(-.8,1.,p.y); acc.y+=exp(-abs(p.y+.45)*3.)*.4; acc.z+=star(p,11.)*.8*smoothstep(-.1,.6,p.y); for(int i=0;i<4;i++){float f=float(i); float m=fb(vec2(p.x*(1.+f*.35)+f*5.,f*3.))*.5-.52-f*.13; tone=mix(tone,.38-f*.1,smoothstep(.01,-.01,p.y-m)); vec2 g=vec2(p.x*(26.-f*3.),(p.y-m)*(26.-f*3.)); if(p.y<m&&p.y>m-.13){vec2 c=floor(g); acc.x+=step(.8,h1(c+f*9.))*smoothstep(.32,.05,length(fract(g)-.5))*.8;}} }`,
  make(k) {
    const pts = [[0, -.62], [.42, -.62], [.5, -.5], [.72, -.05], [.7, .38], [.45, .68], [0, .74]].map((p) => new THREE.Vector2(...p)), geo = new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(28).map((p) => p.setX(Math.max(0, p.x))), 36), rib = new THREE.TorusGeometry(.5, .025, 6, 32), sky = [], L = []; let base = 0, phase = '', good = 0;
    const make = (h) => { const g = new THREE.Group(), m = k.mesh(geo, k.mat(h ? 1 : 0, .4), g), r = k.mesh(rib, k.mat(2, .6), g), gl = k.glow(h ? 1 : 0, 3.4, .6, g); r.rotation.x = Math.PI / 2; r.position.y = -.56; gl.position.z = -.2; k.stage.add(g); return { g, m, gl, h, f: 0, hold: 0 }; };
    const breath = k.ring(2, 1, .035, .5), breath2 = k.ring(0, 1, .02, .3), tgt = [0, 1].map((i) => k.ring(i, .96, .045, .8));
    const px = (h) => k.one ? 0 : (h ? 1 : -1) * Math.min(k.W * .5, 2.9);
    const reset = () => { L[0] = k.one ? null : make(0); L[1] = make(1); };
    const cyc = () => { const b = Math.max(0, k.beat) % 10; return b < 4 ? { in: true, u: b / 4, b } : { in: false, u: (b - 4) / 6, b }; };
    reset();
    return {
      layout() { base = k.tall ? -2 : -1.4; tgt.forEach((t, i) => { t.position.set(px(i), base, -.6); t.visible = !(k.one && !i); }); breath.position.set(0, base * .3, -1.5); breath2.position.copy(breath.position); },
      beat(b) { const c = b % 10; if (b < 0) return; if (c === 0) { k.say('Breathe in', 'Hold'); k.note(0, .6); } else if (c === 4) { k.say('Breathe out', 'Let go'); k.note(4, .6); } if (b === k.song.beats - 6) k.say('Well done', 'Keep your own easy breath'); },
      strike(h) { const o = L[h]; if (o) { o.on = true; } },
      release(h) { const o = L[h]; if (!o || !o.on) return; o.on = false; if (o.f < .25) return; const q = Math.abs(o.f - 1) < .14 ? 1 : Math.abs(o.f - 1) < .32 ? .8 : .55; good++; k.good(px(h), base, q, h, { deg: h ? 4 : 2, n: 30 }); sky.push({ ...o, t: 0, x: px(h), dx: (Math.random() - .5) * 1.6, z: 0, ph: Math.random() * 9 }); L[h] = make(h); },
      step(dt) {
        const T = k.U.uT.value, c = cyc(), e = c.in ? .5 - .5 * Math.cos(c.u * Math.PI) : .5 + .5 * Math.cos(c.u * Math.PI), R = Math.min(k.W * .82, 3.7) * (.5 + .5 * e); breath.scale.setScalar(R); breath2.scale.setScalar(R * 1.1 + .1); breath.material.opacity = .25 + .35 * e;
        for (const o of L) if (o) { if (o.on) o.f = Math.min(1.35, o.f + dt / (4 * k.spb)); const s = (.42 + o.f * .75) * 1.12; o.g.scale.setScalar(lerp(o.g.scale.x, s, 1 - Math.exp(-dt * 9))); o.g.position.set(px(o.h), base + Math.sin(T * 1.3 + o.h) * .05, -.4); o.m.material.uniforms.g.value = .15 + Math.min(1, o.f) * .7; o.gl.material.opacity = (.15 + Math.min(1, o.f) * .6) * (k.th.light ? .5 : 1); tgt[o.h].scale.setScalar(1.12 + Math.sin(T * 2) * .01); tgt[o.h].material.opacity = Math.abs(o.f - 1) < .14 ? 1 : .4; const h = k.H[o.h]; }
        for (let i = sky.length - 1; i >= 0; i--) { const o = sky[i]; o.t += dt; const u = o.t / 9; o.z = Math.min(20, o.t * 2.2); o.g.position.set(o.x + o.dx * o.t * .4 + Math.sin(T * .5 + o.ph) * .3, base + .95 * o.t ** .95 * (1 + o.z * .03), -.4 - o.z); o.g.rotation.z = Math.sin(T * .8 + o.ph) * .08; if (sky.length > 26 || o.g.position.y > 24) { k.stage.remove(o.g); sky.splice(i, 1); } }
      },
      auto() { const c = cyc(); for (const h of [0, 1]) { k.move(h, px(h) + (h ? .9 : -.9), base + (c.in ? lerp(-1.6, .4, c.u) : lerp(.4, -1.6, c.u))); if (c.in && c.b > .05 && c.b < 1 && !k.H[h].down) k.press(h); if (!c.in && k.H[h].down) k.lift(h); } },
      stat: () => ['Lanterns released', good],
    };
  },
};
