import { THREE, clamp, lerp } from '../kit.js';
// Colour Shift: strike what matches the rule, let the rest pass. The rule changes.
export default {
  id: 'shift', seed: 9, bpm: 100, bars: 32,
  sky: `void sky(vec2 p,inout float tone,inout vec3 acc){ //nogrid
    tone=.42; float w=p.y*2.2+sin(p.x*1.3+uT*.16)*.55+sin(p.x*2.7-uT*.11)*.22; for(int i=0;i<7;i++){float f=float(i)-3.; float d=w-f*.62; float b=smoothstep(.3,.0,abs(d)); vec3 c=mod(f+3.,3.)<.5?vec3(1,0,0):mod(f+3.,3.)<1.5?vec3(0,1,0):vec3(0,0,1); acc+=c*(b*b*.2+ln(d-.29,.01)*.3)*smoothstep(.15,.95,length(p*vec2(.62,1.)));} }`,
  make(k) {
    const N = ['circles', 'squares', 'triangles'], GEO = [new THREE.CylinderGeometry(.95, .95, .4, 48).rotateX(Math.PI / 2), new THREE.BoxGeometry(1.65, 1.65, .4), new THREE.CylinderGeometry(1.12, 1.12, .4, 3).rotateX(Math.PI / 2)], I = [], pads = [0, 1].map((i) => k.ring(i, 1.55, .05, .4)); let rule = null, X = 0, y0 = 0, last = 0, held = 0, sig = null;
    const cap = (s) => s[0].toUpperCase() + s.slice(1);
    const newRule = () => { let r; do r = { by: Math.random() < .5 ? 'c' : 's', v: Math.random() * 3 | 0 }; while (rule && r.by === rule.by && r.v === rule.v); rule = r; k.say(r.by === 'c' ? `Strike ${k.th.names[r.v]}` : `Strike ${N[r.v]}`, 'Let the rest pass'); if (sig) k.stage.remove(sig); sig = new THREE.Group(); k.stage.add(sig); if (r.by === 's') { const m = k.mesh(GEO[r.v], new THREE.MeshBasicMaterial({ color: k.ink.clone().multiplyScalar(k.th.light ? 1 : .62) }), sig); m.scale.set(.42, .42, .05); } else for (let s = 0; s < 3; s++) { const m = k.mesh(GEO[s], k.mat(r.v, .8), sig); m.scale.set(.3, .3, .1); m.position.x = (s - 1) * .8; } sig.position.set(0, k.tall ? 3.9 : 2.1, -.4); k.punch = 1; k.ripple(0, sig.position.y, 0, 1); };
    const match = (o) => (rule.by === 'c' ? o.c : o.s) === rule.v, X_ = (h) => k.one ? 0 : (h ? 1 : -1) * X;
    const gone = (o, sp) => { o.out = .001; o.sp = sp; };
    return {
      layout() { X = Math.min(k.W * .5, 3.4); y0 = k.tall ? -.4 : -.75; pads.forEach((p, i) => { p.position.set(X_(i), y0, -.7); p.visible = !(k.one && !i); }); if (sig) sig.position.y = k.tall ? 3.9 : 2.1; },
      beat(b) {
        if (b >= k.song.beats - 4) return; if (b % 20 === 0) newRule(); const p = b % 20; if (p < 3 || p > 17) return; const every = k.ease ? 3 : b > 60 ? 1 : 2; if ((p - 3) % every || I.some((o) => !o.out && k.beat - o.b < (every === 1 ? .9 : 1.5))) return;
        const go = Math.random() < .62, h = Math.random() < .7 ? 1 - last : last; last = h; let c, s; do { c = Math.random() * 3 | 0; s = Math.random() * 3 | 0; } while (((rule.by === 'c' ? c : s) === rule.v) !== go); const g = new THREE.Group(), m = k.mesh(GEO[s], k.mat(c, .42, { a: 1 }), g); k.edges(m, c, 1); g.position.set(X_(h), y0, -.5); k.stage.add(g); const r = k.ring(2, 2.2, .06, .8, g); I.push({ g, m, r, c, s, h, b, go, life: (k.ease ? 2.6 : 1.9), out: 0, sp: 0 });
      },
      strike(h) { const o = I.find((i) => !i.out && (k.one || i.h === h)); if (!o || k.beat - o.b < .12) return; const x = X_(o.h); if (o.go) { const u = (k.beat - o.b) * k.spb; k.good(x, y0, u < .75 ? 1 : u < 1.05 ? .8 : .55, o.c, { n: 32 }); gone(o, 1); } else { k.miss(x, y0, 'That one passes'); gone(o, 0); } },
      step(dt) {
        const T = k.U.uT.value; for (let i = I.length - 1; i >= 0; i--) { const o = I[i], u = (k.beat - o.b) / o.life; if (!o.out) { const e = clamp(u * 7); o.g.scale.setScalar((k.tall ? .92 : 1.1) * (e + Math.sin(e * Math.PI) * .25)); o.m.rotation.y = Math.sin(T * 1.6 + o.b) * .35; o.r.scale.setScalar(lerp(1.15, .5, clamp(u))); if (u >= 1) { if (o.go) k.miss(X_(o.h), y0, 'Next one'); else { k.S.hit++; k.S.q++; k.S.score += 60; k.S.combo++; held++; k.word('Well held', X_(o.h), y0, 2); } gone(o, 0); } } else { o.out += dt; const v = o.out / .45; o.r.visible = false; o.m.material.uniforms.a.value = clamp(1 - v); o.m.children.forEach((c) => { c.visible = false; }); o.g.scale.setScalar((o.sp ? 1.1 + v * 1.1 : 1.1 - v * .5)); if (!o.sp) o.g.position.y -= dt * 2; else o.m.rotation.z += dt * 6; if (v >= 1) { k.stage.remove(o.g); I.splice(i, 1); } } }
        pads.forEach((p, i) => { p.scale.setScalar(1 + k.pulse * .05); p.material.opacity = .3 + k.H[i].sw * .5; }); if (sig) sig.children.forEach((c, i) => { c.rotation.y = Math.sin(T * 1.2 + i) * .4; });
      },
      auto() { const o = I.find((i) => !i.out); if (o) { const h = k.one ? 1 : o.h; k.move(h, X_(o.h) + (h ? 1.1 : -1.1), y0 - .6); if (o.go && k.beat - o.b > .55) { k.press(h); k.H[h].down = false; } } },
      stat: () => ['Well held', held],
    };
  },
};
