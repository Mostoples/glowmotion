import { THREE, clamp } from '../kit.js';
// Echo Temple: listen to the bells, then play the same pattern back.
export default {
  id: 'echo', seed: 1, bpm: 96, bars: 32, lead: false, quiet: true,
  sky: `void sky(vec2 p,inout float tone,inout vec3 acc){ vec2 q=p-vec2(0.,.12); float d=length(q); tone=.75-d*.42; float a=atan(q.y,q.x);
    for(int i=0;i<4;i++){float R=.42+float(i)*.24; float s=sin(a*(12.+float(i)*6.)+uT*.12*(mod(float(i),2.)*2.-1.)); acc.x+=ln(d-R-s*.018,.012)*.42; acc.z+=ln(d-R-.055,.006)*.3;}
    vec2 c=vec2(abs(p.x),p.y); for(int i=0;i<3;i++){float x=.95+float(i)*.36; float w=.075-float(i)*.012; float col=smoothstep(w,w-.01,abs(c.x-x))*step(c.y,.8-float(i)*.12); tone-=col*.24; acc.y+=ln(abs(c.x-x)-w,.01)*step(c.y,.8-float(i)*.12)*.55; acc.z+=smoothstep(.05,0.,abs(c.y-.8+float(i)*.12))*step(abs(c.x-x),w*1.6)*.4;} acc.x+=uE*.12*exp(-d*2.); }`,
  make(k) {
    const N = 5, G = []; let len = 3, seq = [], mode = 'wait', at = 0, i = 0, wrong = 0, next = 0, tb = 0;
    for (let n = 0; n < N; n++) {
      const g = new THREE.Group(), c = [0, 1, 2, 1, 0][n]; k.stage.add(g); const m = k.mesh(new THREE.CylinderGeometry(.82, .92, .26, 6), k.mat(c, .12), g); m.rotation.x = Math.PI / 2; k.edges(m, c, .8);
      const core = k.mesh(new THREE.OctahedronGeometry(.4 + n * .02, 0), k.mat(c, .3), g); core.position.z = .22; const halo = k.glow(c, 3.4, 0, g); halo.position.z = -.3; const ring = k.ring(c, 1.1, .05, .5, g, 6); G.push({ g, m, core, halo, ring, c, lit: 0, x: 0, y: 0 });
    }
    const pips = [...Array(7)].map((_, n) => { const p = k.ring(2, .13, .13, .9); p.visible = false; return p; });
    const fresh = () => { seq = []; for (let n = 0; n < len; n++) { let v; do v = Math.random() * N | 0; while (v === seq[n - 1] && Math.random() < .7); seq.push(v); } };
    const strike = (n, x, y, h) => {
      if (mode !== 'play' || k.beat < next) { G[n].lit = Math.max(G[n].lit, .35); return; } const o = G[n]; o.lit = 1;
      if (n === seq[i]) { const q = Math.max(.55, k.judge(k.offBeat(2))); k.good(o.x, o.y, q, o.c, { deg: n }); i++; if (i === seq.length) { wrong = 0; len = Math.min(k.ease ? 5 : 7, len + 1); mode = 'wait'; tb = Math.ceil(k.beat) + 2; seq = []; k.big('Echo complete'); k.say('Beautiful', 'One more bell next time'); } }
      else { k.miss(o.x, o.y, 'Listen once more'); wrong++; if (wrong > 1 && len > 2) { len--; wrong = 0; seq = []; } mode = 'wait'; tb = Math.ceil(k.beat) + 2; }
    };
    fresh();
    return {
      layout() { const s = Math.min(1, k.W / 5.2); G.forEach((o, n) => { const u = (n - 2) / 2; if (k.tall) { o.x = [-.58, .58, 0, -.58, .58][n] * k.W; o.y = [2.7, 2.7, .3, -2.1, -2.1][n]; } else { o.x = u * Math.min(k.W * .74, 6.3); o.y = .95 - (1 - u * u) * 1.25 + .1; } o.g.position.set(o.x, o.y, -.5); o.g.scale.setScalar(Math.max(.8, Math.min(1.25, k.W / 6))); }); pips.forEach((p) => p.position.set(0, k.tall ? 4.6 : 2.75, -.4)); },
      beat(b) {
        if (mode === 'wait' && b >= tb && b % 4 === 0) { if (!seq.length) fresh(); mode = 'listen'; at = b + 1; k.say('Listen', 'Watch the bells'); }
        if (mode === 'listen') { const n = b - at; if (n >= 0 && n < seq.length) { const o = G[seq[n]]; o.lit = 1; k.note(seq[n], .7); k.burst(k.world(o.x, o.y), o.c, 10, 2.5); k.ripple(o.x, o.y, o.c === 1 ? 1 : 0, .5); } else if (n >= seq.length) { mode = 'play'; i = 0; next = b - .3; tb = b + seq.length * 2 + 5; k.say('Your turn', 'Strike the same bells'); } }
        else if (mode === 'play' && b >= tb) { mode = 'wait'; tb = b + 1; k.say('No rush', 'Here it is again'); }
      },
      strike(h, x, y) { let b = -1, d = 1.5; G.forEach((o, n) => { const e = Math.hypot(o.x - x, o.y - y); if (e < d) { d = e; b = n; } }); if (b >= 0) strike(b); },
      digit(n) { if (n <= N) strike(n - 1); },
      step(dt) { const lead = k.H; G.forEach((o, n) => { o.lit = Math.max(0, o.lit - dt * 1.5); const near = mode === 'play' && lead.some((h) => Math.hypot(h.x - o.x, h.y - o.y) < 1.4) ? .1 : 0; o.m.material.uniforms.g.value = .02 + o.lit * .9 + near; o.core.material.uniforms.g.value = .25 + o.lit * .75; o.core.rotation.y += dt * (.5 + o.lit * 5); o.halo.material.opacity = o.lit * (k.th.light ? .35 : .8); o.ring.scale.setScalar(1 + (1 - o.lit) * (o.lit > 0 ? .7 : 0)); o.ring.material.opacity = .25 + o.lit * .6; o.g.rotation.z = Math.sin(k.U.uT.value * .5 + n) * .05 + Math.sin(o.lit * 20) * o.lit * .06; });
        pips.forEach((p, n) => { p.visible = n < seq.length && mode !== 'wait'; p.position.x = (n - (seq.length - 1) / 2) * .46; const on = mode === 'play' ? n < i : n <= k.nb - at; p.material.opacity = on ? 1 : .22; }); },
      auto() { if (mode === 'play' && k.beat >= next + .3) { next = Math.floor(k.beat) + .9; const o = G[seq[i]], h = o.x < 0 ? 0 : 1; k.move(h, o.x, o.y); setTimeout(() => { if (mode !== 'play') return; k.H[h].sw = 1; const nx = next; next = 0; strike(seq[i]); next = nx; }, 90); } },
    };
  },
};
