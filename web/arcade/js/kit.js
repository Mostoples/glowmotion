// Shared stage for the ten arcade games: renderer, themed materials, backdrop, particles, two light sticks, input, music clock and score.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { makeController } from '../../play/js/models.js';
import { Synth } from '../../play/js/audio.js';
import { Clock } from '../../run/js/clock.js';
import { HeartSim, ZONE } from '../../run/js/core.js';
import { fx, shake, camera as shakeCam } from './gmfx.js';
import { makeSong } from './themes.js';
export { THREE };
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t, TAU = Math.PI * 2;
const V = new THREE.Vector3(), PMAX = 1500, VIEW = 4.4, FOV = 50;

const SKY_HEAD = `precision highp float; varying vec2 vU; uniform vec2 uR; uniform float uT,uB,uE,uL,uN; uniform vec3 lo,hi,a1,a2,a3; uniform vec4 rip[6]; uniform float ripA[6];
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*ns(p);p=p*2.03+17.;a*=.5;}return s;}
float ln(float d,float w){return smoothstep(w,0.,abs(d));}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float star(vec2 p,float k){vec2 i=floor(p*k),f=fract(p*k)-.5;float h=h1(i);return step(.86,h)*smoothstep(.14*fract(h*37.),0.,length(f-(vec2(h1(i+3.),h1(i+7.))-.5)*.6))*(.7+.3*sin(uT*.8+h*40.));}
`;
const SKY_TAIL = `
void main(){ vec2 p=(vU*2.-1.)*vec2(uR.x/uR.y,1.); float tone=.5; vec3 acc=vec3(0.); sky(p,tone,acc); vec3 col; float r=0.,rh=0.;
 for(int i=0;i<6;i++){float t=uT-rip[i].z;if(t>0.&&t<3.2){float d=length(p-rip[i].xy),R=t*mix(.75,.42,uL);
   float w=uL>.5?sin((d-R)*62.)*.5+.5:1.; float e=smoothstep(uL>.5?.34:.05,0.,abs(d-R+(uL>.5?.16:0.)))*exp(-t*mix(2.1,.95,uL))*ripA[i]; r+=e*w; rh+=e*rip[i].w;}}
 if(uL>.5){ // zen: paper, ink wash, raked sand
   col=mix(lo,hi,clamp(tone*.75+.3,0.,1.)); float m1=fb(vec2(p.x*1.1+3.,1.))*.75-.52,m2=fb(vec2(p.x*1.9+9.,4.))*.6-.72;
   col=mix(col,lo*.9,smoothstep(.02,-.02,p.y-m1)*smoothstep(-.75,.1,p.y)*.35); col=mix(col,lo*.8,smoothstep(.015,-.015,p.y-m2)*smoothstep(-.95,-.1,p.y)*.34);
   float sand=p.y+.55; if(sand<0.){float z=1./(-sand+.09);col*=1.-.055*smoothstep(.35,1.,sin(z*7.+sin(p.x*z*.35)*1.4)*.5+.5)*smoothstep(0.,-.16,sand);}
   vec3 q=clamp(acc,0.,1.); col=mix(col,a1,q.x*.26); col=mix(col,a2,q.y*.24); col=mix(col,a3,q.z*.24);
   col=mix(col,vec3(.17,.19,.22),clamp(r,0.,.62)*.52); col*=.985+.025*h1(vU*900.); col*=1.-.07*dot(p,p)*.35;
 } else {
   col=mix(lo,hi,clamp(tone,0.,1.)); 
   if(uN<.5){ float y=-p.y-.42;
#ifdef NOGRID
 y=-1.;
#endif
 if(y>0.){float z=.22/(y+.02);vec2 g=vec2(p.x*z*3.,z*3.+uT*.6);g=abs(fract(g)-.5);col+=mix(a1,a2,.5+.5*sin(p.x*1.4))*(smoothstep(.47,.5,max(g.x,g.y)))*.17*smoothstep(0.,.35,y);} col+=vec3(.7,.75,1.)*star(p,9.)*.5; }
   else if(uN<2.5){ vec2 s=p-vec2(.0,.12); float d=length(s); float sun=smoothstep(.62,.6,d); sun*=step(0.,sin(s.y*46.)+smoothstep(-.6,.3,s.y)*2.2-.4);
#ifdef NOSUN
 sun=0.;
#endif
 col=mix(col,mix(a2,a1,smoothstep(-.5,.6,s.y)),sun*.36); col+=a2*exp(-d*2.2)*.16; float hill=fb(vec2(p.x*1.4,2.))*.5-.92; col=mix(col,lo*.55,smoothstep(.01,-.01,p.y-hill)); }
   else { float ray=0.; for(int i=0;i<4;i++){float f=float(i);ray+=pow(max(0.,sin(p.x*(2.+f*.9)+p.y*(.7-f*.2)+uT*.12*(f-1.5)+f*2.)),8.);} col+=a1*ray*.05*smoothstep(-1.,1.,p.y); vec2 c=p*3.;c+=vec2(ns(c+uT*.15),ns(c-uT*.12))*1.6; float k=ns(c*1.4);col+=hi*pow(1.-abs(k*2.-1.),7.)*.5*smoothstep(-.2,1.2,p.y); col+=a1*star(p+vec2(0.,uT*.01),7.)*.28; }
   col+=a1*acc.x*.75+a2*acc.y*.75+a3*acc.z*.75; col+=mix(a1,a2,clamp(rh/max(r,.001),0.,1.))*r*.8; col*=1.-.2*dot(p,p)*.5; col=min(col,vec3(1.1)); }
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
}`;

export class Kit {
  constructor(canvas) {
    this.canvas = canvas; const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); r.toneMapping = THREE.NoToneMapping;
    this.scene = new THREE.Scene(); this.campos = new THREE.Vector3(0, 0, 9); this.look = new THREE.Vector3(); this.t0 = 0; this.showSticks = false; this.cam = new THREE.PerspectiveCamera(FOV, 1, .1, 400); this.rig = new THREE.Group(); this.scene.add(this.rig);
    const pm = new THREE.PMREMGenerator(r); this.scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; pm.dispose();
    this.sun = new THREE.DirectionalLight('#fff', 1.6); this.sun.position.set(2, 6, 7); this.scene.add(this.sun, new THREE.HemisphereLight('#ffffff', '#8088aa', .8));
    const c = () => ({ value: new THREE.Color() });
    this.U = { uR: { value: new THREE.Vector2(1, 1) }, uT: { value: 0 }, uB: { value: 0 }, uE: { value: 0 }, uL: { value: 0 }, uN: { value: 0 }, lo: c(), hi: c(), a1: c(), a2: c(), a3: c(), rip: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -99, 0)) }, ripA: { value: new Float32Array(6) } };
    this.sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.sky.frustumCulled = false; this.sky.renderOrder = -10; this.scene.add(this.sky); this.setSky('void sky(vec2 p,inout float tone,inout vec3 acc){tone=.5+.3*p.y;}');
    this.initParticles(); this.sticks = [makeController('left'), makeController('right')]; for (const s of this.sticks) { s.scale.setScalar(.52); s.traverse((o) => { o.frustumCulled = false; }); this.rig.add(s); }
    this.H = [0, 1].map((i) => ({ i, x: 0, y: 0, tx: 0, ty: 0, vx: 0, vy: 0, down: false, sw: 0, swd: i ? 1 : -1, still: 0, trail: 0 }));
    this.sh = { x: 0, y: 0, r: 0 }; shakeCam(null, (s) => { this.sh = s; }); this.punch = 0; this.pts = new Map(); this.keys = new Set(); this.rc = 0; this.low = 0; this.quality = 1; this.lead = 1; this.input = 'mouse'; this.pulse = 0;
    this.clock = new Clock(null); this.song = null; this.game = null; this.running = false; this.paused = false; this.t = 0; this.beat = 0; this.dt = 0;
    this.resize(); addEventListener('resize', () => this.resize()); this.bindInput();
  }
  get calm() { return fx.level !== 'full'; }
  resize() {
    const w = innerWidth, h = innerHeight, a = w / h, tn = Math.tan(FOV * Math.PI / 360); this.dist = Math.max(VIEW / tn, VIEW / (tn * a)); this.HH = this.dist * tn; this.W = this.HH * a; this.tall = a < .8;
    this.r.setPixelRatio(Math.min(devicePixelRatio || 1, this.quality > .5 ? 1.75 : 1) * (this.quality > .2 ? 1 : .75)); this.r.setSize(w, h, false); this.cam.aspect = a; this.cam.far = 400; this.cam.updateProjectionMatrix(); this.U.uR.value.set(w, h); this.px = this.r.getPixelRatio() * h; this.pmat && (this.pmat.uniforms.s.value = this.px);
    this.composer?.dispose?.(); this.composer = null; this.game?.layout?.();
  }
  composerFor() {
    if (this.composer) return this.composer; const s = this.r.getDrawingBufferSize(new THREE.Vector2()), rt = new THREE.WebGLRenderTarget(s.x, s.y, { type: THREE.HalfFloatType, samples: 2 }), c = new EffectComposer(this.r, rt); c.setPixelRatio(1); c.setSize(s.x, s.y);
    c.addPass(new RenderPass(this.scene, this.cam)); const b = new UnrealBloomPass(new THREE.Vector2(s.x / 2, s.y / 2), this.th.bloom, .6, .72); c.addPass(b); c.addPass(new OutputPass()); return (this.composer = c);
  }
  /* ---------- theme ---------- */
  setTheme(th) {
    this.th = th; const U = this.U; U.uL.value = th.light ? 1 : 0; U.uN.value = th.n; U.lo.value.set(th.lo); U.hi.value.set(th.hi);['a1', 'a2', 'a3'].forEach((k, i) => U[k].value.set(th.a[i])); this.col = th.a.map((x) => new THREE.Color(x)); this.ink = new THREE.Color(th.ink);
    this.pmat.blending = th.light ? THREE.NormalBlending : THREE.AdditiveBlending; this.pmat.uniforms.L.value = th.light ? 1 : 0; this.pmat.needsUpdate = true; this.pp.fill(0); this.composer?.dispose?.(); this.composer = null;
    this.sticks.forEach((s, i) => { const m = s.userData.tubeMat.uniforms, c = this.col[i], w = new THREE.Color('#fff'); m.uCyan.value = c.clone().lerp(w, th.light ? .72 : .18); m.uViolet.value = c.clone().lerp(w, th.light ? .3 : 0); m.uTop.value = c.clone().multiplyScalar(th.light ? .95 : 1.35); m.uGlow.value = th.light ? .92 : 1.05; s.traverse((o) => { const q = o.material; if (q?.isMeshStandardMaterial) { q.userData.c ??= q.color.clone(); q.color.copy(th.light && q.roughness > .5 ? new THREE.Color('#d9d8d2') : q.userData.c); } }); });
  }
  setSky(glsl) { const grid = glsl.includes('//nogrid') ? '#define NOGRID\n' + (glsl.includes('//nosun') ? '#define NOSUN\n' : '') : ''; this.sky.material.dispose?.(); this.sky.material = new THREE.ShaderMaterial({ uniforms: this.U, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vU; void main(){vU=uv;gl_Position=vec4(position.xy,1.,1.);}', fragmentShader: grid + SKY_HEAD + glsl + SKY_TAIL }); }
  /** themed solid: glass-like light on dark, tinted porcelain in Zen. c = 0,1,2 accent or 'base'; g = how lit it is, 0..1 */
  mat(c = 0, g = .2, opt = {}) {
    const col = c === 'base' ? (this.th.light ? new THREE.Color('#b9bab4') : this.U.hi.value.clone().lerp(this.col[0], .25)) : this.col[c].clone();
    return new THREE.ShaderMaterial({
      transparent: !!opt.a, side: opt.side ?? THREE.FrontSide, uniforms: { c: { value: col }, g: { value: g }, a: { value: opt.a ?? 1 }, L: this.U.uL }, vertexShader: `varying vec3 n,v; void main(){ vec4 p=vec4(position,1.); vec3 nn=normal;
      #ifdef USE_INSTANCING
       p=instanceMatrix*p; nn=mat3(instanceMatrix)*nn;
      #endif
      vec4 m=modelViewMatrix*p; n=normalize(normalMatrix*nn); v=normalize(-m.xyz); gl_Position=projectionMatrix*m; }`,
      fragmentShader: `varying vec3 n,v; uniform vec3 c; uniform float g,a,L; void main(){ vec3 N=normalize(n); if(!gl_FrontFacing) N=-N; float f=1.-abs(dot(N,normalize(v))),d=.5+.5*dot(N,normalize(vec3(-.35,.8,.5))); vec3 k;
       if(L>.5){ k=mix(vec3(.93,.925,.905),c,clamp(.1+.82*g+.4*f*f,0.,1.)); k*=.62+.44*d; k+=vec3(.5)*pow(d,26.)*.5; }
       else { k=c*(.12+.34*d+1.25*pow(f,2.4)+.95*g)+vec3(1.)*(.55*pow(d,30.)+.22*g*g); }
       gl_FragColor=vec4(k,a);
       #include <colorspace_fragment>
      }`,
    });
  }
  flat(c = 0, o = 1) { return new THREE.MeshBasicMaterial({ color: c === 'ink' ? this.ink : this.col[c], transparent: true, opacity: this.th.light ? o * .85 : o, depthWrite: false, blending: this.th.light ? THREE.NormalBlending : THREE.AdditiveBlending, side: THREE.DoubleSide }); }
  mesh(geo, mat, parent = this.stage) { const m = new THREE.Mesh(geo, mat); parent?.add(m); return m; }
  glow(c, size, o = .55, parent = this.stage) {
    if (!this.gtex) { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, `rgba(255,255,255,${((1 - i / 8) ** 2.4).toFixed(3)})`); x.fillStyle = g; x.fillRect(0, 0, 128, 128); this.gtex = new THREE.CanvasTexture(cv); }
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.gtex, color: this.col[c], transparent: true, opacity: o * (this.th.light ? .5 : 1), depthWrite: false, blending: this.th.light ? THREE.NormalBlending : THREE.AdditiveBlending })); s.scale.setScalar(size); parent?.add(s); return s;
  }
  edges(m, c = 0, o = .9) { const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 25), new THREE.LineBasicMaterial({ color: this.th.light ? new THREE.Color('#8b8d88') : this.col[c], transparent: true, opacity: this.th.light ? .5 : o })); m.add(e); return e; }
  /** flat ribbon between two points */
  beam(c, w = .07, o = .9, parent = this.stage) { const m = this.mesh(new THREE.PlaneGeometry(1, 1), this.flat(c, o), parent); m.userData.set = (a, b, z = -.2) => { const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy); m.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, z); m.rotation.z = Math.atan2(dy, dx); m.scale.set(l || .001, w, 1); }; return m; }
  ring(c, r, w = .06, o = .9, parent = this.stage, seg = 64) { return this.mesh(new THREE.RingGeometry(r - w, r, seg), this.flat(c, o), parent); }

  /* ---------- particles ---------- */
  initParticles() {
    const g = this.pg = new THREE.BufferGeometry(); this.pp = new Float32Array(PMAX * 4); this.pc = new Float32Array(PMAX * 3); this.pv = Array.from({ length: PMAX }, () => ({ t: 1, d: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 0, g: 0 })); this.pi = 0;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PMAX * 3), 3)); g.setAttribute('q', new THREE.BufferAttribute(this.pp, 4)); g.setAttribute('col', new THREE.BufferAttribute(this.pc, 3));
    this.pmat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { s: { value: 800 }, L: { value: 0 } }, vertexShader: 'attribute vec4 q; attribute vec3 col; varying vec3 c; varying float a,w; uniform float s; void main(){c=col;a=q.w;w=q.x*2.+q.y*1.7+q.z;vec4 m=viewMatrix*vec4(q.xyz,1.);gl_Position=projectionMatrix*m;gl_PointSize=a>0.?min(180.,s*position.x/max(.2,-m.z)):0.;}', fragmentShader: `varying vec3 c; varying float a,w; uniform float L; void main(){vec2 u=gl_PointCoord-.5;float d=length(u)*2.; if(L>.5){float s=sin(w),o=cos(w);u=mat2(o,s,-s,o)*u;u.x*=1.9+.7*sin(w*1.7);u.y+=u.x*u.x*.8;d=length(u)*2.;} float k=L>.5?smoothstep(1.,.7,d)*.62:pow(max(0.,1.-d),2.)*1.5;gl_FragColor=vec4(c,k*a);
      #include <colorspace_fragment>
      }` });
    const p = new THREE.Points(g, this.pmat); p.frustumCulled = false; p.renderOrder = 5; this.scene.add(p); this.ps = g.attributes.position.array;
  }
  emit(x, y, z, c, vx, vy, vz, size, life, grav = 0) { const i = this.pi = (this.pi + 1) % PMAX, p = this.pv[i], q = typeof c === 'number' ? this.col[c] : c; Object.assign(p, { t: 0, d: life, x, y, z, vx, vy, vz, s: size, g: grav }); this.pc.set([q.r, q.g, q.b], i * 3); }
  burst(w, c = 0, n = 26, sp = 5, size = .26) {
    if (this.calm) n = Math.ceil(n * .35); const zen = this.th.light; if (zen) { n = Math.ceil(n * .55); sp *= .5; }
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, e = Math.random() * 2 - 1, s = sp * (.35 + Math.random()), m = Math.random(); this.emit(w.x, w.y, w.z, m < .72 ? c : 2, Math.cos(a) * s, Math.sin(a) * s, e * s * .4, size * (.4 + Math.random() * .9) * (zen ? .95 : 1), (zen ? 1.1 : .55) + Math.random() * .6, zen ? .9 : 3); }
  }
  tickParticles(dt) {
    const n = this.pp, v = this.pv; for (let i = 0; i < PMAX; i++) { const p = v[i]; if (p.t >= p.d) { n[i * 4 + 3] = 0; continue; } p.t += dt; const f = Math.exp(-dt * 1.8); p.vx *= f; p.vz *= f; p.vy = p.vy * f - p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const k = 1 - p.t / p.d; n[i * 4] = p.x; n[i * 4 + 1] = p.y; n[i * 4 + 2] = p.z; n[i * 4 + 3] = clamp(k * 1.6) * clamp(p.t * 9); this.ps[i * 3] = p.s; }
    for (const k of ['position', 'q', 'col']) this.pg.attributes[k].needsUpdate = true;
    if ((this.amb = (this.amb || 0) + dt) > (this.calm ? .5 : .16)) { this.amb = 0; const s = this.th.rise, w = this.world((Math.random() * 2 - 1) * this.W * 1.3, (s > 0 ? -1 : 1) * this.HH * (.2 + Math.random()), -3 - Math.random() * 5); this.emit(w.x, w.y, w.z, Math.random() * 3 | 0, (Math.random() - .5) * .8, s * 1.6, 0, (this.th.light ? .2 + Math.random() * .14 : .12 + Math.random() * .12) * (this.rs || 1), 5, -s * .8); }
  }
  /* ---------- hands and input ---------- */
  world(x, y, z = 0) { return this.rig.localToWorld(new THREE.Vector3(x, y, z)); }
  restHands() { this.H.forEach((h, i) => { h.x = h.tx = (i ? 1 : -1) * this.W * .48; h.y = h.ty = -this.HH * .42; h.down = false; h.vx = h.vy = 0; }); if (this.one) { this.H[1].tx = this.H[1].x = 0; } this.pts.clear(); this.keys.clear(); this.gpDown = 0; this.pads = [0, 0]; }
  /** may hand h act on something that belongs to side c? One-hand mode: always */
  ok(h, c) { return this.one || c === 2 || h === c; }
  xy(e) { return { x: (e.clientX / innerWidth * 2 - 1) * this.W, y: (1 - e.clientY / innerHeight * 2) * this.HH }; }
  get solo() { return this.input === 'mouse' || this.pts.size < 2 && this.input === 'touch'; }
  bindInput() {
    const c = this.canvas, live = () => this.running && !this.paused && !this.auto;
    const sideOf = (x) => this.one ? 1 : x < 0 ? 0 : 1, both = () => this.def?.mirror && !this.one && this.solo;
    const down = (e) => { if (!live()) return; e.preventDefault(); const p = this.xy(e); this.input = e.pointerType === 'mouse' ? 'mouse' : 'touch'; let h = sideOf(p.x); if (this.input === 'touch' && !this.one && [...this.pts.values()].some((q) => q.h === h)) h = 1 - h; this.pts.set(e.pointerId, { h, ox: p.x, oy: p.y, ot: performance.now(), cut: null }); try { c.setPointerCapture(e.pointerId); } catch { } this.move(h, p.x, p.y, true); this.press(h); if (both()) { this.move(1 - h, -p.x, p.y, true); this.press(1 - h); } };
    const mv = (e) => { if (!live()) return; const p = this.xy(e), q = this.pts.get(e.pointerId); if (!q && e.pointerType !== 'mouse') return; this.input = e.pointerType === 'mouse' ? 'mouse' : 'touch'; if (q) { q.x = p.x; if (this.def?.mirror && !this.one && this.pts.size === 2) { const [a, b] = [...this.pts.values()]; if (a.x != null && b.x != null && Math.abs(a.x - b.x) > .5 && (a.x < b.x) !== (a.h < b.h)) { a.h = 1 - a.h; b.h = 1 - b.h; } } } const h = q ? q.h : sideOf(p.x); this.move(h, p.x, p.y); if (both()) this.move(1 - h, -p.x, p.y);
      if (q) { const n = performance.now(); if (n - q.ot > 170) { q.ox = p.x; q.oy = p.y; q.ot = n; } const dx = p.x - q.ox, dy = p.y - q.oy, l = Math.hypot(dx, dy); if (l > this.W * .13) { const d = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'up' : 'down'; if (d !== q.cut || n - q.ct > 320) { q.cut = d; q.ct = n; this.cut(h, d); } q.ox = p.x; q.oy = p.y; q.ot = n; } } };
    const up = (e) => { const q = this.pts.get(e.pointerId); if (!q) return; const m = both(); this.pts.delete(e.pointerId); if (!live()) return; this.lift(q.h); if (m) this.lift(1 - q.h); };
    c.addEventListener('pointerdown', down); c.addEventListener('pointermove', mv); c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('contextmenu', (e) => e.preventDefault());
    for (const t of ['touchstart', 'touchmove', 'touchend']) c.addEventListener(t, (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false }); // no fling: otherwise the browser swallows the next tap on a button
    const DIR = { ArrowLeft: [1, 'left'], ArrowRight: [1, 'right'], ArrowUp: [1, 'up'], ArrowDown: [1, 'down'], KeyA: [0, 'left'], KeyD: [0, 'right'], KeyW: [0, 'up'], KeyS: [0, 'down'] }; this.DIR = DIR;
    addEventListener('keydown', (e) => { if (!live() || e.ctrlKey || e.metaKey || e.altKey) return; const d = DIR[e.code], s = { KeyF: [0], KeyJ: [1], Space: [0, 1] }[e.code]; if (d || s) e.preventDefault(); if (e.repeat) return; if (d) { this.input = 'keys'; this.keys.add(e.code); this.cut(this.one ? 1 : d[0], d[1]); } if (s) { this.input = 'keys'; for (const h of this.one ? [1] : s) this.press(h, true); } if (/^Digit[1-9]$/.test(e.code)) this.game?.digit?.(+e.code[5]); });
    addEventListener('keyup', (e) => { this.keys.delete(e.code); const s = { KeyF: [0], KeyJ: [1], Space: [0, 1] }[e.code]; if (s && live()) for (const h of this.one ? [1] : s) this.lift(h); });
    addEventListener('blur', () => this.keys.clear());
  }
  move(h, x, y, snap) { const q = this.H[h]; q.tx = clamp(x, -this.W, this.W); q.ty = clamp(y, -this.HH, this.HH); this.lead = h; if (snap) { q.x = lerp(q.x, q.tx, .8); q.y = lerp(q.y, q.ty, .8); } }
  press(h, key = false) { const q = this.H[h]; if (q.down) return; q.down = true; q.sw = 1; this.lead = h; this.hs.swing(.7); if (!key) this.sy?.whoosh(); this.game?.strike?.(h, key ? q.x : q.tx, key ? q.y : q.ty, key); }
  lift(h) { const q = this.H[h]; if (!q.down) return; q.down = false; this.game?.release?.(h); }
  cut(h, d) { const q = this.H[h]; q.sw = 1; q.swd = d === 'left' ? -1 : d === 'right' ? 1 : (h ? 1 : -1); this.lead = h; if (this.game?.cut) { this.hs.swing(.8); this.game.cut(h, d); } }
  pollPad() {
    const g = navigator.getGamepads?.()[0]; if (!g) return; for (let i = 0; i < 2; i++) { const h = this.one ? 1 : i, x = g.axes[i * 2] || 0, y = -(g.axes[i * 2 + 1] || 0), l = Math.hypot(x, y); if (l > .2) { this.input = 'pad'; const q = this.H[h]; this.move(h, q.tx + x * 11 * this.dt, q.ty + y * 11 * this.dt); if (l > .75 && !this.pads[i]) { this.pads[i] = 1; this.cut(h, Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'up' : 'down'); } } if (l < .4) this.pads[i] = 0; }
    [[4, 6], [5, 7]].forEach((b, i) => { const on = b.some((k) => g.buttons[k]?.pressed), m = 1 << i, h = this.one ? 1 : i; if (on && !(this.gpDown & m)) { this.gpDown |= m; this.input = 'pad'; this.press(h, true); } else if (!on && this.gpDown & m) { this.gpDown &= ~m; this.lift(h); } });
  }
  tickHands(dt) {
    if (this.running && !this.paused && !this.auto) { for (const c of this.keys) { const [i, d] = this.DIR[c], h = this.one ? 1 : i, q = this.H[h], s = 9.5 * dt; this.move(h, q.tx + (d === 'right' ? s : d === 'left' ? -s : 0), q.ty + (d === 'up' ? s : d === 'down' ? -s : 0)); } this.pollPad(); }
    for (const h of this.H) {
      const f = 1 - Math.exp(-dt * 20), ox = h.x, oy = h.y; h.x += (h.tx - h.x) * f; h.y += (h.ty - h.y) * f; if (dt > 0) { h.vx = lerp(h.vx, (h.x - ox) / dt, .3); h.vy = lerp(h.vy, (h.y - oy) / dt, .3); } h.sw = Math.max(0, h.sw - dt * 3.4); const s = this.sticks[h.i]; s.visible = !(this.one && h.i === 0) && this.showSticks; if (h.free) continue;
      const side = h.i ? 1 : -1, a = clamp(-h.vx * .045, -.8, .8) - side * .3 - h.swd * Math.sin(h.sw * Math.PI) * .75; s.rotation.set(-.12 - Math.sin(h.sw * Math.PI) * .35, 0, a); const L = 2.55 * .52; s.position.set(h.x + Math.sin(a) * L, h.y - Math.cos(a) * L, .25);
      const sp = Math.hypot(h.vx, h.vy); h.trail += sp * dt; if (s.visible && h.trail > .28 && !this.calm) { h.trail = 0; const w = this.world(h.x, h.y, .1); this.emit(w.x, w.y, w.z, h.i, 0, 0, 0, (this.th.light ? .3 : .42) * this.rs, .45); }
      if (this.running && !this.paused) { h.mv = (h.mv || 0) + sp * dt; if (h.mv > 5) { h.mv = 0; this.hs.swing(.5); } }
    }
  }
  /* ---------- session ---------- */
  ensureAudio() { if (this.sy) return; const A = window.AudioContext || window.webkitAudioContext; if (!A) return; try { this.ctx = new A(); this.sy = new Synth(this.ctx, { calm: this.calm }); this.applySound(); this.clock = new Clock(this.ctx); this.ctx.resume(); } catch { this.sy = null; } }
  applySound() { if (!this.sy) return; this.sy.setCalm(this.calm); this.sy.setVolume(.75); this.sy.setMuted(!fx.sound || fx.level === 'off'); }
  clear() { this.game?.dispose?.(); this.game = null; this.sticks.forEach((t) => this.rig.add(t)); if (this.stage) { this.scene.remove(this.stage); this.stage.traverse((o) => { if (this.sticks.includes(o)) return; o.geometry?.dispose?.(); if (o.material && !o.material.userData?.keep) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose?.()); }); } this.sticks.forEach((s) => { this.rig.add(s); s.scale.setScalar(.52); }); this.H.forEach((h) => { h.free = false; }); this.stage = new THREE.Group(); this.scene.add(this.stage); }
  begin(def, { gentle = false, one = false, auto = false, hr } = {}) {
    this.clear(); this.def = def; this.gentle = gentle; this.one = one; this.auto = auto; this.showSticks = true; this.setSky(def.sky); this.campos = new THREE.Vector3(0, 0, this.dist); this.look = new THREE.Vector3(0, 0, 0); this.free = !!def.near; this.rs = def.near || 1; this.pp.fill(0);
    this.song = makeSong(def, this.th, def.bars, gentle); this.spb = 60 / this.song.bpm; this.hs = new HeartSim(hr || {}); this.S = { score: 0, combo: 0, best: 0, hit: 0, miss: 0, err: [], hr: [], q: 0 }; this.ease = gentle ? 1 : 0; this.restHands(); this.input = matchMedia('(pointer:coarse)').matches ? 'touch' : 'mouse';
    this.U.uE.value = 0; this.U.rip.value.forEach((v) => { v.z = -99; }); this.prompt = ''; this.nb = -5; this.nstep = 0; this.t0 = this.clock.now() + 4 * this.spb + .25; this.ended = false; this.running = true; this.paused = false; this.beat = -4; this.placeCam(0);
    this.game = def.make(this); this.game.layout?.();
  }
  placeCam(dt) {
    if (!this.free) this.campos.z = this.dist; const p = this.punch *= Math.exp(-dt * 4), z = this.th?.zoom ?? 1; this.cam.position.copy(this.campos); this.cam.lookAt(this.look); this.cam.updateMatrixWorld(); this.rig.position.copy(this.cam.position); this.rig.quaternion.copy(this.cam.quaternion); const rs = this.rs || 1; this.rig.scale.setScalar(rs); this.rig.translateZ(-this.dist * rs); this.rig.updateMatrixWorld();
    this.cam.translateZ(-p * this.dist * .055 * z); if (!this.th?.light) { this.cam.translateX(this.sh.x * .22); this.cam.translateY(this.sh.y * .22); this.cam.rotateZ(this.sh.r * .02); } else this.cam.translateY(Math.sin(this.U.uT.value * .5) * .06);
  }
  ripple(x, y, c = 0, a = 1) { const i = this.rc = (this.rc + 1) % 6; V.copy(this.world(x, y)).project(this.cam); this.U.rip.value[i].set(V.x * this.cam.aspect, V.y, this.U.uT.value, c); this.U.ripA.value[i] = a * (this.calm ? .5 : 1); }
  judge(dt) { const a = Math.abs(dt); return a < .09 ? 1 : a < .17 ? .8 : a < .3 ? .55 : 0; }
  offBeat(div = 1) { const b = this.beat * div; return (b - Math.round(b)) / div * this.spb; }
  /** something went well at rig position x,y. q 0..1, c = accent, deg = melody degree */
  good(x, y, q = 1, c = 0, { deg = null, quiet = false, word = true, n = 26 } = {}) {
    const S = this.S; S.combo++; S.best = Math.max(S.best, S.combo); S.hit++; S.q += q; S.score += Math.round(100 * q * (1 + Math.min(1, S.combo / 40))); this.U.uE.value = clamp(S.combo / 30);
    if (!quiet) { const w = this.world(x, y); this.burst(w, c, n * (.6 + q * .6), (4 + q * 3) * this.rs, .26 * this.rs); this.ripple(x, y, c === 1 ? 1 : 0, .5 + q * .5); this.punch = Math.max(this.punch, .3 + q * .5); shake(.16 + q * .16); this.note(deg ?? S.combo, q); if (word) this.word(q > .95 ? 'Perfect' : q > .7 ? 'Great' : 'Good', x, y, c); }
    if (S.combo && S.combo % 20 === 0) this.big();
  }
  miss(x, y, txt) { this.S.miss++; this.S.combo = 0; this.U.uE.value = 0; if (txt) this.word(txt, x, y, 'soft'); }
  note(deg, q = 1) { if (!this.sy) return; this.sy.hit(this.song, ((deg % 8) + 8) % 8, q > .9 ? 'perfect' : q > .6 ? 'great' : 'good'); if (this.th.light) this.sy.kick(this.ctx.currentTime + .002, .42); else this.sy.thump(.18 + q * .2); }
  big(txt) { this.sy?.milestone(this.song, .6); this.punch = 1; shake(.5); const w = this.world(0, 0, -1); this.burst(w, 2, 60, 9 * this.rs, .34 * this.rs); this.ripple(0, 0, 0, 1); this.ripple(0, 0, 1, .7); if (txt) this.word(txt, 0, this.HH * .2, 2); }
  word(t, x, y, c) { V.set(x, y, 0); this.rig.localToWorld(V).project(this.cam); this.onWord?.(t, (V.x * .5 + .5) * innerWidth, (.5 - V.y * .5) * innerHeight, c); }
  say(t, sub = '') { if (this.prompt !== t + sub) { this.prompt = t + sub; this.onSay?.(t, sub); } }
  pause() { if (!this.running || this.paused) return; this.paused = true; this.clock.pause(); this.keys.clear(); this.pts.clear(); this.H.forEach((h) => { h.down = false; }); }
  async resume() { await this.clock.resume(); this.paused = false; }
  stop() { this.running = false; this.sy?.fadeMusic(0, this.ctx.currentTime, .5); }
  get left() { return clamp(this.beat / this.song.beats); }
  frame(now) {
    const raw = Math.min(.1, (now - (this.prev || now)) / 1000); this.prev = now; const dt = this.dt = this.paused ? 0 : Math.min(.05, raw); this.U.uT.value += dt;
    if (raw > 0 && document.visibilityState === 'visible' && this.running) { this.low = lerp(this.low, raw, .03); this.qt = (this.qt || 0) + raw; if (this.low > .026 && this.qt > 4 && this.quality > .1 && !this.lock) { this.quality = this.quality > .6 ? .5 : .1; this.qt = 0; this.resize(); } }
    if (this.running && !this.paused && this.game) {
      const T = this.clock.now(); this.t = T - this.t0; this.beat = this.t / this.spb;
      if (this.sy && !this.clock.silent) { const sp = this.spb / 4; while (this.nstep < this.song.beats * 4 && this.t0 + this.nstep * sp < T + .16) { const at = this.t0 + this.nstep * sp; if (at > T - .03) this.sy.step(this.song, this.nstep, this.clock.toCtx(at), sp); this.nstep++; } if (this.beat < 0) { const n = Math.ceil(this.beat); if (n !== this.cn && n < 0) { this.cn = n; this.sy.tick(this.ctx.currentTime + .01, n === -4); } } }
      while (this.nb < Math.floor(this.beat)) { this.nb++; this.pulse = 1; this.onBeat?.(this.nb); if (this.nb >= 0) this.game.beat?.(this.nb); if (this.nb % 4 === 0) this.S.hr.push(Math.round(this.hs.hr)); }
      this.hs.update(dt); const z = this.hs.pct; if (z > ZONE.pause) this.cool = true; if (z > ZONE.high) this.ease = 1; else if (!this.gentle && z < ZONE.resume) this.ease = 0;
      if (this.auto) this.game.auto?.(dt); this.game.step?.(dt); if (this.beat >= this.song.beats && !this.ended) { this.ended = true; this.onEnd?.(); }
    }
    this.pulse *= Math.exp(-dt * 5); this.U.uB.value = this.pulse * (this.calm ? .25 : 1); if (this.hs) this.tickHands(dt); this.placeCam(dt); this.tickParticles(dt);
    if (!this.th.light && this.quality > .3 && this.th.bloom) this.composerFor().render(); else this.r.render(this.scene, this.cam);
  }
}
