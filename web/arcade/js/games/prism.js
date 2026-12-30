import { THREE, clamp } from '../kit.js';
// Prism Cut: crystals arrive on the beat; swing in the direction of the arrow.
const D = { up: 0, right: -Math.PI / 2, down: Math.PI, left: Math.PI / 2 }, VX = { up: [0, 1], right: [1, 0], down: [0, -1], left: [-1, 0] };
export default {
  id: 'prism', seed: 3, bpm: 112, bars: 34,
  sky: `void sky(vec2 p,inout float tone,inout vec3 acc){ float d=length(p); vec2 q=p; tone=.2+.5*smoothstep(1.2,0.,d); //nogrid
    float s=1./(d+.12);
    vec2 w=p/(d+.001)*4.; float f=ns(w+vec2(9.,s*2.-uT*1.4)); acc.x+=smoothstep(.62,.95,f)*smoothstep(.1,.9,d)*.35; f=ns(w*1.3+vec2(30.,s*2.-uT*1.1)); acc.y+=smoothstep(.62,.95,f)*smoothstep(.1,.9,d)*.35; acc.z+=exp(-d*7.)*(.55+.2*uB); }`,
  make(k) {
    const SPZ = 4.2, I = [], parts = [], frames = []; let lane = 0, y0 = 0, last = [0, 1];
    for (let i = 0; i < 9; i++) { const r = k.mesh(new THREE.TorusGeometry(1, .012, 6, 6), k.flat(i % 3, .55)); r.rotation.z = Math.PI / 6; frames.push(r); }
    const oct = new THREE.OctahedronGeometry(.78, 0), half = new THREE.ConeGeometry(.78, .8, 4), arrow = new THREE.Shape(); arrow.moveTo(0, .42); arrow.lineTo(.34, -.02); arrow.lineTo(.13, -.02); arrow.lineTo(.13, -.38); arrow.lineTo(-.13, -.38); arrow.lineTo(-.13, -.02); arrow.lineTo(-.34, -.02); arrow.closePath(); const ag = new THREE.ShapeGeometry(arrow);
    const marks = [0, 1].map((i) => k.ring(i, 1.02, .05, .5, k.stage, 4)), dirs = ['up', 'down', 'left', 'right'];
    const pos = (h) => k.one ? 0 : (h ? 1 : -1) * lane;
    const add = (b, h) => { const g = new THREE.Group(), d = dirs[Math.random() * (k.gentle ? 2 : 4) | 0]; k.stage.add(g); const m = k.mesh(oct, k.mat(h, .22), g); m.scale.z = .6; k.edges(m, h, .9); const a = k.mesh(ag, new THREE.MeshBasicMaterial({ color: k.th.light ? '#ffffff' : '#ffffff', side: 2, transparent: true, depthTest: false }), g); a.position.z = .55; a.rotation.z = D[d]; a.renderOrder = 3; const gl = k.glow(h, 2.8, .4, g); gl.position.z = -.4; I.push({ g, m, a, b, h, d }); };
    const slash = (it, q, dir) => { const x = pos(it.h), v = VX[dir] || [0, 1]; k.stage.remove(it.g); I.splice(I.indexOf(it), 1); k.good(x, y0, q, it.h, { n: 34 }); for (const s of [-1, 1]) { const m = k.mesh(half, k.mat(it.h, .5, { a: 1 })); m.position.set(x - v[1] * .3 * s, y0 + v[0] * .3 * s, 0); m.rotation.z = Math.atan2(v[0] * s, v[1] * s) + Math.PI / 2 * 0; parts.push({ m, vx: -v[1] * 3.4 * s + v[0] * 2, vy: v[0] * 3.4 * s + v[1] * 2, r: s * 5, t: 0 }); }
      const w = k.world(x, y0, .2); for (let i = -9; i < 10; i++) k.emit(w.x + v[0] * i * .2, w.y + v[1] * i * .2, w.z, it.h, v[0] * 3, v[1] * 3, 0, .34 * (1 - Math.abs(i) / 11), .32); };
    const hitw = () => .33 / k.spb;
    const act = (h, dir) => { const it = I.filter((i) => (k.one || i.h === h) && Math.abs(i.b - k.beat) < hitw()).sort((a, b) => Math.abs(a.b - k.beat) - Math.abs(b.b - k.beat))[0]; if (!it) return; const t = k.judge((it.b - k.beat) * k.spb) || .55; slash(it, dir === it.d ? t : .55, dir === 'any' ? it.d : dir); };
    return {
      layout() { lane = Math.min(k.W * .5, 3.1); y0 = k.tall ? -.6 : -.25; marks.forEach((m, i) => { m.position.set(pos(i), y0, -.1); m.visible = !(k.one && !i); }); },
      beat(b) { if (b === 0) k.say('Swing with the arrow', k.one ? 'Swipe, or use the arrow keys' : 'Left stick on the left, right stick on the right'); if (b === 14) k.say(''); const at = b + 6, e = k.ease || k.gentle; if (at < 8 || at > k.song.beats - 4) return; const bar = at >> 2, s = at % 4; if (e ? s % 2 === 0 : s !== 3 || bar % 4 === 3) { const h = Math.random() < .75 ? 1 - last[0] : last[0]; last = [h]; add(at, h); if (!e && !k.one && s === 0 && bar % 4 === 2) add(at, 1 - h); } if (!e && bar % 4 === 1 && s === 1) add(at + .5, 1 - last[0]); },
      cut(h, d) { act(h, d); }, strike(h, x, y, key) { if (key) act(h, 'any'); },
      step(dt) {
        const T = k.U.uT.value; frames.forEach((r, i) => { const z = ((i * 5.4 + k.beat * SPZ * .6) % 48.6 + 48.6) % 48.6 - 44; r.position.set(0, 0, z); r.scale.setScalar(Math.max(k.W, 5) * 1.05); r.rotation.z = Math.PI / 6 + z * .012; r.material.opacity = clamp((z + 44) / 20) * clamp(-z / 9) * (k.th.light ? .34 : .5); });
        for (let i = I.length - 1; i >= 0; i--) { const o = I[i], db = o.b - k.beat; o.g.position.set(pos(o.h), y0 + Math.max(0, db) * .22, -db * SPZ); o.m.rotation.y = Math.sin(T + o.b) * .3; const near = clamp(1 - Math.abs(db)); o.m.material.uniforms.g.value = .15 + near * .5; o.g.scale.setScalar(k.tall ? .95 : 1.1); if (db < -hitw()) { k.stage.remove(o.g); I.splice(i, 1); k.miss(pos(o.h), y0, 'Next one'); } }
        marks.forEach((m, i) => { m.scale.setScalar(1.12 + k.pulse * .08); m.material.opacity = .35 + k.H[i].sw * .5; });
        for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.t += dt; p.vy -= dt * (k.th.light ? 2 : 7); p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += dt * 2; p.m.rotation.z += p.r * dt; p.m.material.uniforms.a.value = 1 - p.t / .8; if (p.t > .8) { k.stage.remove(p.m); parts.splice(i, 1); } }
      },
      auto() { for (const o of [...I]) if (o.b - k.beat < .05) { const h = k.one ? 1 : o.h, v = VX[o.d]; k.move(h, pos(o.h) + v[0] * 1.4, y0 + v[1] * 1.4); k.cut(h, o.d); } for (const o of I) if (o.b - k.beat < .6) { const v = VX[o.d]; k.move(k.one ? 1 : o.h, pos(o.h) - v[0] * 1.3, y0 - v[1] * 1.3); } },
    };
  },
};
