// Shared GLSL, uniforms and post-processing. Everything in the city uses these uniforms, so per-frame work is a few numbers.
import * as THREE from 'three';
const v3 = (x, y, z) => new THREE.Vector3(x, y, z), V4 = () => ({ value: new THREE.Vector4() }), F = (v = 0) => ({ value: v });
export const U = { uS: F(), uTime: F(), uBeat: F(), uKick: F(), uSnare: F(), uMid: F(), uLight: F(0.4), uSurge: F(), uDawn: F(), uMirror: F(), uCalm: F(), uFogD: F(0.0052), uWave: F(-99), uWet: F(1),
  uFogA: { value: v3(0.2, 0.05, 0.1) }, uFogB: { value: v3(0.02, 0.015, 0.06) }, uAccA: { value: v3(1, 0.5, 0.15) }, uAccB: { value: v3(1, 0.15, 0.45) }, uBA: V4(), uBK: V4(), uBS: V4(), uBC: V4(), uRunner: { value: v3(0, 0, 0) }, uRes: { value: new THREE.Vector2(1, 1) }, uRefl: { value: null } };
export const PAL = [ // fog low, fog high, accent A, accent B (linear)
  [[0.17, 0.05, 0.10], [0.018, 0.012, 0.055], [1.0, 0.42, 0.10], [1.0, 0.13, 0.42]],
  [[0.035, 0.085, 0.21], [0.010, 0.013, 0.06], [0.08, 0.72, 1.0], [0.42, 0.18, 1.0]],
  [[0.115, 0.045, 0.24], [0.016, 0.010, 0.07], [0.42, 0.2, 1.0], [1.0, 0.1, 0.5]],
  [[0.04, 0.13, 0.20], [0.010, 0.018, 0.075], [0.1, 0.9, 0.95], [0.9, 0.18, 0.75]],
  [[0.60, 0.25, 0.20], [0.10, 0.085, 0.26], [1.0, 0.52, 0.18], [1.0, 0.25, 0.42]],
];
/** The road really curves and dips: offsets of a path function relative to the runner. Same maths in GLSL and here. */
export const Bend = {
  k: [0.0088, 0.0171, 0.0123, 0.0231], p: [0.3, 1.9, 0.8, 2.6], A: U.uBA.value,
  set(s) { const S = U.uBS.value, C = U.uBC.value; U.uBK.value.fromArray(this.k); ['x', 'y', 'z', 'w'].forEach((c, i) => { const a = (this.k[i] * s + this.p[i]) % (Math.PI * 2); S[c] = Math.sin(a); C[c] = Math.cos(a); }); },
  at(z, out) { const d = Math.min(330, Math.max(-60, -z)); let ox = 0, oy = 0; ['x', 'y', 'z', 'w'].forEach((c, i) => { const q = this.k[i] * d, o = this.A[c] * (U.uBS.value[c] * (Math.cos(q) - 1) + U.uBC.value[c] * (Math.sin(q) - q)); if (i < 2) ox += o; else oy += o; }); out.x = ox; out.y = oy; return out; },
};
export const VS = /* glsl */`
uniform float uS,uTime,uBeat,uMirror,uKick,uSnare,uMid,uLight,uSurge,uCalm; uniform vec4 uBA,uBK,uBS,uBC; varying float vDist; varying vec3 vView; varying float vWy;
vec3 bend(vec3 p){ float d=clamp(-p.z,-60.,330.); vec4 q=uBK*d, o=uBA*(uBS*(cos(q)-1.)+uBC*(sin(q)-q)); p.x+=o.x+o.y; p.y+=o.z+o.w; return p; }
vec4 place(vec3 wp){ vWy=wp.y; if(uMirror>.5) wp.y=-wp.y; wp=bend(wp); vec4 mv=viewMatrix*vec4(wp,1.); vDist=length(mv.xyz); vView=wp-cameraPosition; return projectionMatrix*mv; }
float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
`;
export const FS = /* glsl */`
uniform float uS,uTime,uBeat,uMirror,uKick,uSnare,uMid,uLight,uSurge,uDawn,uFogD,uCalm,uWet,uWave; uniform vec3 uFogA,uFogB,uAccA,uAccB; varying float vDist; varying vec3 vView; varying float vWy;
float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+3.1; a*=.5; } return s; }
float fogF(){ return 1.-exp(-pow(vDist*uFogD,1.6)); }
vec3 fogC(){ return mix(uFogA,uFogB,clamp(vView.y/(vDist+1.)*2.6+.05,0.,1.)); }
vec3 fog(vec3 c){ return mix(c,fogC(),fogF()); }
vec3 glow(vec3 c){ return c*(1.-fogF()); }
float nearD(){ return mix(.10,1.,smoothstep(8.,48.,vDist)); } // scenery close to the camera stays dim, so speed never turns into flicker
float waveL(){ float d=(vDist-uWave)/(8.+uWave*.22); return uWave<0.?0.:exp(-d*d)*smoothstep(12.,45.,vDist); } // drop: one ring of light runs away from the runner
void clipM(){ if(uMirror>.5&&vWy<.02) discard; }
`;
export function mat(vs, fs, extra = {}, opt = {}) { return new THREE.ShaderMaterial({ vertexShader: VS + vs, fragmentShader: FS + fs, uniforms: { ...U, ...extra }, side: THREE.DoubleSide, ...opt }); }
export const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
export const PRE = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };

/* ---------- post: soft dual-filter bloom, radial speed blur, ACES ---------- */
const FQ = 'varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
export class Post {
  constructor(renderer) {
    this.r = renderer; this.scene = new THREE.Scene(); this.cam = new THREE.Camera(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); this.q = new THREE.Mesh(g); this.q.frustumCulled = false; this.scene.add(this.q);
    const m = (fs, u) => new THREE.ShaderMaterial({ vertexShader: FQ, fragmentShader: 'varying vec2 vUv;' + fs, uniforms: u, depthTest: false, depthWrite: false });
    this.down = m(`uniform sampler2D t; uniform vec2 px; uniform float first; void main(){ vec3 c=texture2D(t,vUv).rgb*4.; c+=texture2D(t,vUv+px*vec2(1,1)).rgb; c+=texture2D(t,vUv+px*vec2(-1,1)).rgb; c+=texture2D(t,vUv+px*vec2(1,-1)).rgb; c+=texture2D(t,vUv-px).rgb; c/=8.; if(first>.5){ c=min(c,vec3(9.)); float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.45,1.5,l); } gl_FragColor=vec4(c,1.); }`, { t: F(), px: { value: new THREE.Vector2() }, first: F() });
    this.up = m(`uniform sampler2D t,b; uniform vec2 px; uniform float k; void main(){ vec3 c=vec3(0.); c+=texture2D(t,vUv+px*vec2(-2,0)).rgb+texture2D(t,vUv+px*vec2(2,0)).rgb+texture2D(t,vUv+px*vec2(0,2)).rgb+texture2D(t,vUv+px*vec2(0,-2)).rgb; c+=2.*(texture2D(t,vUv+px).rgb+texture2D(t,vUv-px).rgb+texture2D(t,vUv+px*vec2(1,-1)).rgb+texture2D(t,vUv+px*vec2(-1,1)).rgb); gl_FragColor=vec4(texture2D(b,vUv).rgb+c/12.*k,1.); }`, { t: F(), b: F(), px: { value: new THREE.Vector2() }, k: F(0.85) });
    this.fin = m(`uniform sampler2D t,b; uniform float speed,ab,time,dim,sat; uniform vec2 c0,res;
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      void main(){ vec2 d=vUv-c0; float r=dot(d*vec2(1.,.8),d*vec2(1.,.8)); vec3 c=texture2D(t,vUv).rgb;
        if(speed>.01){ float w=1.; float k=speed*smoothstep(.03,.4,r); float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); for(int i=0;i<7;i++){ float f=(float(i)+j)/7.; c+=texture2D(t,vUv-d*f*k*.09).rgb; w+=1.; } c/=w; }
        
        c+=texture2D(b,vUv).rgb*.15; c*=1.-.62*smoothstep(.07,.55,r); c*=1.-.45*smoothstep(.30,.0,vUv.y); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,sat); c*=dim; c=aces(c*1.04); c=pow(c,vec3(1./2.2)); float n=fract(sin(dot(gl_FragCoord.xy+time*61.,vec2(12.9898,78.233)))*43758.5453); c+=(n-.5)*.012; gl_FragColor=vec4(c,1.); }`, { t: F(), b: F(), speed: F(), ab: F(), time: F(), dim: F(1), sat: F(1.08), c0: { value: new THREE.Vector2(0.5, 0.55) }, res: { value: new THREE.Vector2() } });
    this.lv = [];
  }
  size(w, h, samples) { this.main?.dispose(); this.lv.forEach((x) => { x.a.dispose(); x.b.dispose(); }); const o = { type: THREE.HalfFloatType, depthBuffer: false }; this.main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples }); this.lv = []; let a = w, b = h; for (let i = 0; i < 6 && b > 16; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.lv.push({ a: new THREE.WebGLRenderTarget(a, b, o), b: new THREE.WebGLRenderTarget(a, b, o), w: a, h: b }); } }
  pass(m, target) { this.q.material = m; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
  render(scene, cam) {
    const r = this.r; r.setRenderTarget(this.main); r.clear(); r.render(scene, cam); let src = this.main.texture, pw = this.main.width, ph = this.main.height; const D = this.down.uniforms, P = this.up.uniforms;
    this.lv.forEach((l, i) => { D.t.value = src; D.px.value.set(1 / pw, 1 / ph); D.first.value = i ? 0 : 1; this.pass(this.down, l.a); src = l.a.texture; pw = l.w; ph = l.h; });
    let last = this.lv[this.lv.length - 1].a.texture; for (let i = this.lv.length - 2; i >= 0; i--) { const l = this.lv[i], n = this.lv[i + 1]; P.t.value = last; P.b.value = l.a.texture; P.px.value.set(0.5 / n.w * 1.6, 0.5 / n.h * 1.6); this.pass(this.up, l.b); last = l.b.texture; }
    this.fin.uniforms.t.value = this.main.texture; this.fin.uniforms.b.value = last; this.pass(this.fin, null);
  }
}

/* ---------- SDF sign atlas: a few correct Chinese words and abstract icons ---------- */
export const WORDS = ['\u5149', '\u52a8', '\u591c', '\u6c5f', '\u5fc3']; // light, move, night, river, heart
export function signAtlas() {
  const C = 64, N = 4, S = C * N, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, S, S); g.strokeStyle = g.fillStyle = '#fff'; g.lineCap = g.lineJoin = 'round'; g.lineWidth = 4.5; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '500 48px "Microsoft YaHei","PingFang SC","Noto Sans CJK SC","Noto Sans SC","Droid Sans Fallback","SimHei",sans-serif';
  const probe = (t) => { const c = document.createElement('canvas'); c.width = c.height = 48; const q = c.getContext('2d'); q.font = '40px ' + g.font.split('px ')[1]; q.textBaseline = 'middle'; q.fillText(t, 2, 24); return q.getImageData(0, 0, 48, 48).data.join(); }, tofu = probe('\u{10FFFD}'), has = probe(WORDS[0]) !== tofu && probe(WORDS[0]) !== probe(WORDS[2]);
  const P = (f) => { g.beginPath(); f(g); g.stroke(); }, circ = (x, y, r) => P((c) => c.arc(x, y, r, 0, 7)), pts = (a, z) => P((c) => { a.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p[0], p[1])); if (z) c.closePath(); });
  const icons = [
    () => { P((c) => { c.moveTo(32, 52); c.bezierCurveTo(4, 32, 12, 10, 24, 14); c.bezierCurveTo(30, 16, 32, 22, 32, 24); c.bezierCurveTo(32, 22, 34, 16, 40, 14); c.bezierCurveTo(52, 10, 60, 32, 32, 52); }); },
    () => { for (const y of [20, 32, 44]) P((c) => { c.moveTo(10, y); c.bezierCurveTo(20, y - 12, 24, y + 12, 32, y); c.bezierCurveTo(40, y - 12, 44, y + 12, 54, y); }); }, () => { circ(32, 32, 21); circ(32, 32, 10); },
    () => { pts([[12, 30], [52, 30]]); P((c) => c.arc(32, 30, 19, 0, Math.PI)); pts([[24, 22], [24, 12]]); pts([[32, 22], [32, 10]]); pts([[40, 22], [40, 12]]); }, () => { P((c) => c.arc(30, 32, 20, 0.6, 5.7)); P((c) => c.arc(39, 32, 15, 1.4, 4.9)); }, () => { pts([[36, 8], [18, 36], [32, 36], [27, 56], [46, 27], [32, 27]], 1); },
    () => { pts([[24, 44], [24, 14], [46, 10], [46, 40]]); circ(18, 45, 6); circ(40, 41, 6); }, () => { pts([[32, 8], [32, 56]]); P((c) => { c.moveTo(32, 50); c.bezierCurveTo(8, 44, 12, 18, 32, 10); c.bezierCurveTo(52, 18, 56, 44, 32, 50); }); }, () => { pts([[32, 8], [54, 32], [32, 56], [10, 32]], 1); pts([[32, 22], [42, 32], [32, 42], [22, 32]], 1); }, () => { for (let i = 0; i < 3; i++) pts([[14, 26 + i * 13], [32, 12 + i * 13], [50, 26 + i * 13]]); }, () => { for (let i = 0; i < 5; i++) pts([[12 + i * 10, 50], [12 + i * 10, 50 - [14, 30, 38, 22, 34][i]]]); }];
  for (let i = 0; i < 16; i++) { g.save(); g.translate((i % N) * C, ((i / N) | 0) * C); g.beginPath(); g.rect(0, 0, C, C); g.clip(); if (i < 5) { if (has) g.fillText(WORDS[i], 32, 34); else icons[i + 5](); } else icons[i - 5](); g.restore(); }
  const d = g.getImageData(0, 0, S, S).data, INF = 1e9, edt = (inv) => { const f = new Float64Array(S * S); for (let i = 0; i < S * S; i++) f[i] = (d[i * 4] > 127) !== inv ? 0 : INF; const v = new Int32Array(S), z = new Float64Array(S + 1), a = new Float64Array(S); const one = (o, st) => { for (let i = 0; i < S; i++) a[i] = f[o + i * st]; let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 1; q < S; q++) { let s; do { s = (a[q] + q * q - a[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = INF; } k = 0; for (let q = 0; q < S; q++) { while (z[k + 1] < q) k++; f[o + q * st] = (q - v[k]) ** 2 + a[v[k]]; } }; for (let x = 0; x < S; x++) one(x, S); for (let y = 0; y < S; y++) one(y * S, 1); return f; };
  const o = edt(false), i2 = edt(true), t = new Uint8Array(S * S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, q = Math.sqrt(o[i]) - Math.sqrt(i2[i]); t[(S - 1 - y) * S + x] = Math.max(0, Math.min(255, 128 + q * 8)); }
  const tex = new THREE.DataTexture(t, S, S, THREE.RedFormat); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true; tex.userData = { has }; return tex;
}
export { THREE };
