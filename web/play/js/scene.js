// Three.js stage: sky, sea, crowd, light road, notes, player's controller with trail, Glimo, effects.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createCoach } from './dancer/coach.js';
import { C, makeController, makeDock, makeWatch, makeGlimo, glimoFromGLB, glowSprite } from './models.js';

const LANE_W = 1.5, ROAD_W = 6.3, FAR = 52;
export const laneX = (l) => (l - 1.5) * LANE_W;
const LC = [new THREE.Color('#35dcff'), new THREE.Color('#8f6bff').multiplyScalar(1.35), new THREE.Color('#ff4fa3').multiplyScalar(1.1), new THREE.Color('#ffb52e')];

const GLSL_SKY = `
uniform vec3 uCyan,uViolet,uMagenta,uAmber; uniform float uTime,uEnergy; uniform vec3 uOrb; uniform vec3 uTint;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}
vec3 ringCol(float a){ // brand gradient around the ring
  float k=fract(a/6.28318+.62); vec3 c=mix(uCyan,uViolet*1.2,smoothstep(0.,.3,k)); c=mix(c,uMagenta,smoothstep(.3,.62,k)); c=mix(c,uAmber,smoothstep(.62,.8,k)); return mix(c,uCyan,smoothstep(.84,1.,k)); }
vec3 skyB(vec3 d,float sharp){
  float h=max(d.y,0.); vec3 col=mix(vec3(.0125,.0075,.036),vec3(.0026,.0018,.0085),smoothstep(0.,.55,h));
  float side=d.x/(abs(d.z)+.35);
  col+=uTint*.05*exp(-h*7.)*exp(-side*side*.9)+uMagenta*.02*exp(-h*13.)*exp(-pow(side-.55,2.)*2.)+uCyan*.02*exp(-h*12.)*exp(-pow(side+.6,2.)*2.);
  float n=fbm(vec2(side*2.2+uTime*.012,h*2.+uTime*.008)); float band=smoothstep(.42,.85,n)*exp(-pow((h-.32-.1*sin(side*2.+uTime*.05))*5.,2.));
  col+=mix(uCyan,uViolet,clamp(side*.6+.6,0.,1.))*band*.045;
  vec2 o=vec2(d.x+uOrb.z*d.z,d.y+uOrb.x*d.z)/max(-d.z,.05); float on=step(0.,-d.z); float r=length(o),R=uOrb.y; float a=atan(o.y,o.x);
  vec3 rc=ringCol(a); float w=R*.055;
  vec3 avg=mix(uViolet,uMagenta,.35); if(sharp>.5) col+=on*(rc*(smoothstep(w,w*.35,abs(r-R))*1.25 + exp(-abs(r-R)*30.)*(.13+.08*uEnergy)*smoothstep(0.,.6,r/R)) + avg*exp(-r*5.)*.05); else col+=on*mix(avg,rc,smoothstep(0.,.8,r/R)*.8)*exp(-max(r-R,0.)*9.)*.42;
  return col; }
vec3 sky(vec3 d){return skyB(d,1.);}
vec3 stars(vec3 d){ vec2 p=vec2(atan(d.x,-d.z),d.y)*70.; vec2 i=floor(p),f=fract(p)-.5; float s=h21(i); vec2 o=vec2(h21(i+3.1),h21(i+7.7))-.5;
  float k=smoothstep(.09,.0,length(f-o*.7))*step(.955,s); return vec3(.75,.78,1.)*k*(.35+.3*sin(uTime*.6+s*90.))*smoothstep(.04,.3,d.y); }
`;

export class Stage {
  constructor(canvas, { quality = 'auto', calm = false, reduced = false } = {}) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    this.scene = new THREE.Scene(); this.scene.background = C.ink.clone();
    this.cam = new THREE.PerspectiveCamera(50, 1, 0.1, 400);
    const env = () => { const pm = new THREE.PMREMGenerator(r); this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose(); }; env(); this.scene.environmentIntensity = 0.42;
    canvas.addEventListener('webglcontextrestored', () => setTimeout(env, 0)); // three.js restores the rest itself
    const key = new THREE.DirectionalLight('#cfd4ff', 1.1); key.position.set(-3, 6, 6); const rimC = new THREE.DirectionalLight('#4FE3FF', 1.2); rimC.position.set(-6, 3, -5); const rimM = new THREE.DirectionalLight('#FF4FA3', 1.2); rimM.position.set(6, 3, -5); this.scene.add(key, rimC, rimM);
    this.u = { uTime: { value: 0 }, uBeat: { value: 0 }, uEnergy: { value: 0 }, uCyan: { value: C.cyan }, uViolet: { value: C.violet }, uMagenta: { value: C.magenta }, uAmber: { value: C.amber }, uSway: { value: 1 }, uDim: { value: 1 }, uOrb: { value: new THREE.Vector3(0.2, 0.125, 0) },
      uWave: { value: new THREE.Vector2(-999, 0) }, uTint: { value: C.violet.clone() }, uLevel: { value: 0 }, uTravel: { value: 0 } };
    this.combo = 0; this.level = 0; this.punch = 0; this.warp = 0; this.spin = 0; this.partK = 1; this.shakeV = { x: 0, y: 0, r: 0 };
    this.mode = 'menu'; this.blend = 0; this.time = 0; this.energy = 0; this.energyT = 0; this.press = [0, 0, 0, 0]; this.calm = calm; this.reduced = reduced;
    this.view = 'lane'; this.vb = 0; this.coachOpt = {}; this.shown = { x: 0, y: 0 }; this.frames = []; this.pos = new THREE.Vector3(); this.look = new THREE.Vector3(); this.tmp = new THREE.Vector3(); this.tmp2 = new THREE.Vector3(); this.m4 = new THREE.Matrix4(); this.camM = new THREE.Matrix4();
    this.buildWorld(); this.buildNotes(); this.buildFx(); this.buildLines(); this.buildPlayer(); this.buildShowcase();
    this.auto = quality === 'auto'; const mobile = matchMedia('(pointer:coarse)').matches;
    this.composerFor(this.auto ? (mobile ? 'medium' : 'high') : quality);
    this.setCalm(calm, reduced);
    addEventListener('resize', () => this.resize()); this.resize();
  }
  setCalm(c, reduced) { this.calm = c; this.reduced = reduced; this.u.uSway.value = reduced ? 0.25 : c ? 0.5 : 1; if (this.crowd) this.applyCrowd(); }
  setQuality(q) { this.auto = q === 'auto'; this.composerFor(this.auto ? 'high' : q); this.resize(); }
  composerFor(tier) {
    this.tier = tier; this.composer?.dispose?.(); this.composer = null; this.frames.length = 0;
    this.dprMax = { high: 2, medium: 1.5, low: 1 }[tier];
    if (tier !== 'low') {
      const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: tier === 'high' ? 4 : 2 });
      this.composer = new EffectComposer(this.r, rt); this.composer.addPass(new RenderPass(this.scene, this.cam));
      this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.42, 0.65, 0.9); this.bloom.materialHighPassFilter.fragmentShader = this.bloom.materialHighPassFilter.fragmentShader.replace(/(vec4 texel = [^;]+;)/, '$1 texel = clamp( texel, 0., 60. );'); this.composer.addPass(this.bloom); // a broken pixel must never spread this.composer.addPass(new OutputPass());
    }
    this.applyCrowd(); this.coach?.setQuality(tier);
  }
  applyCrowd() { const k = { high: 1, medium: 0.6, low: 0.32 }[this.tier] * (this.calm ? 0.55 : 1); for (const m of [this.crowd, this.crowdRef]) m.count = Math.floor(this.crowdN * k); this.crowdRef.visible = this.tier !== 'low'; }
  resize() {
    const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, this.dprMax); this.w = w; this.h = h;
    this.r.setPixelRatio(d); this.r.setSize(w, h, false); if (this.composer) { this.composer.setPixelRatio(d); this.composer.setSize(w, h); }
    this.cam.aspect = w / h; this.layout(); this.layoutShow();
  }
  layout() {
    const a = this.w / this.h, port = this.port = a < 0.85;
    // Both play cameras look at one fixed stage. `lane`: hit line low, stage at the end of the road. `dance`: close to the coach.
    const L = port ? { fov: 58, p: 0.135, hit: 0.81, foot: 0.50, size: 0.30, w: 1.04, min: 0, dSize: 0.42, dFoot: 0.63 } : { fov: 46, p: 0.10, hit: 0.825, foot: 0.505, size: 0.40, w: 1.25, min: 8.9, dSize: 0.60, dFoot: 0.745 };
    this.fovPlay = L.fov; const half = Math.tan(L.fov * Math.PI / 360), ang = (f) => Math.atan((2 * f - 1) * half), dist = Math.max(ROAD_W * L.w / (2 * half * a), L.min), ph = L.p + ang(L.hit);
    this.camPlay = new THREE.Vector3(0, Math.sin(ph) * dist, Math.cos(ph) * dist); this.lookPlay = new THREE.Vector3(0, this.camPlay.y - Math.sin(L.p) * 20, this.camPlay.z - Math.cos(L.p) * 20);
    const D = this.camPlay.y / Math.tan(L.p + ang(L.foot)), tall = this.camPlay.y - D * Math.tan(L.p + ang(L.foot - L.size)), sc = tall / 1.76, z = this.camPlay.z - D;
    this.coachPlay = { z, sc, tall }; this.far = Math.min(FAR, -(z + 0.42 * sc)); // notes leave from the front of the stage, at the coach's feet
    const dd = tall / (Math.tan(ang(L.dFoot)) - Math.tan(ang(L.dFoot - L.dSize)));
    this.camDance = new THREE.Vector3(0, dd * Math.tan(ang(L.dFoot)), z + dd); this.lookDance = new THREE.Vector3(0, this.camDance.y, z);
    const orb = (cam, size) => [(tall * 0.62 - cam.y) / (cam.z - z) + cam.y / 150, size * half * 1.18]; this.orbLane = orb(this.camPlay, L.size); this.orbDance = orb(this.camDance, L.dSize);
    if (this.crowdStage) this.crowdStage.value.set(z, 1.0 * sc + 1.2, this.camDance.z); if (this.roadU) this.roadU.uFar.value = this.far;
    if (port) { this.camMenu = new THREE.Vector3(-0.1, 1.9, 10.4); this.lookMenu = new THREE.Vector3(-0.1, -0.5, 0); this.fovMenu = 46; }
    else { const s = Math.min(1, 1.35 / a + 0.12); const sx = -1.05 * a; this.camMenu = new THREE.Vector3(sx, 1.55, 7.6); this.lookMenu = new THREE.Vector3(sx, 1.5, 0); this.fovMenu = 38 + 4 * s; }
    this.glimoPlay = port ? new THREE.Vector3(-4.7, 2.0, -14) : new THREE.Vector3(-5.6, 0.2, -3.2);
    this.glimoPlayS = port ? 1.75 : 1.15; this.glimoLift = port ? 1.1 : 0.45;
    this.stickHome = port ? new THREE.Vector3(0, -1.0, 3.1) : new THREE.Vector3(0, -0.6, 2.75); this.stickS = port ? 0.68 : 0.58; this.handGap = port ? 1.05 : 1.75; this.gapDance = port ? 0.1 : 1.5; this.dropDance = port ? -0.25 : 0.35;
  }

  buildWorld() {
    const u = this.u, s = this.scene;
    const sky = new THREE.Mesh(new THREE.SphereGeometry(180, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: u,
      vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: GLSL_SKY + `varying vec3 d; void main(){ vec3 n=normalize(d); vec3 c=sky(n)+stars(n); gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }));
    this.sky = sky; sky.renderOrder = -10; s.add(sky);
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(320, 200).rotateX(-Math.PI / 2).translate(0, -1.1, -72), new THREE.ShaderMaterial({ uniforms: u,
      vertexShader: 'varying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
      fragmentShader: GLSL_SKY + `varying vec3 w;
        void main(){ vec3 v=normalize(w-cameraPosition); float dist=length(w-cameraPosition); vec2 p=w.xz;
          float k=1./(1.+dist*.035); vec2 e=vec2(.12,0.);
          #define H(q) (fbm(q*.55+vec2(uTime*.10,uTime*.16))+.45*fbm(q*1.7-vec2(uTime*.17,-uTime*.12)))
          float h0=H(p); vec2 g=vec2(H(p+e.xy)-h0,H(p+e.yx)-h0)/e.x; vec3 n=normalize(vec3(-g.x*.2*k,1.,-g.y*.3*k));
          vec3 r=reflect(v,n); r.y=abs(r.y); float f=.05+.95*pow(1.-max(dot(-v,n),0.),4.);
          vec3 c=vec3(.0035,.003,.013)+skyB(normalize(r),0.)*f*1.25;
          float g1=pow(max(0.,1.-abs(p.x)/(9.+dist*.12)),2.); c+=uViolet*.008*g1*(.6+h0);
          c=mix(c,sky(normalize(vec3(v.x,.002,v.z))),smoothstep(70.,165.,dist));
          gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` })); s.add(sea);
    // light road
    this.roadU = { ...u, uPress: { value: this.press }, uLC: { value: LC }, uUnits: { value: 5 }, uRoad: { value: 0 }, uFar: { value: this.far || 24 }, uShow: { value: 1 } };
    const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_W + 1.2, 70, 1, 1).rotateX(-Math.PI / 2).translate(0, 0, -29), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.roadU,
      vertexShader: 'varying vec3 w; void main(){ w=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 w; uniform vec3 uCyan,uViolet,uMagenta,uAmber,uLC[4]; uniform float uBeat,uPress[4],uUnits,uEnergy,uRoad,uTime,uFar,uShow; uniform vec2 uWave; uniform vec3 uTint;
        void main(){ float x=w.x/${LANE_W.toFixed(1)}, ax=abs(w.x), hw=${(ROAD_W / 2).toFixed(3)}; float z=-w.z;
          float px=fwidth(w.x), far=smoothstep(uFar+.3,uFar-5.,z), near=smoothstep(-6.,-1.5,z); float in_=smoothstep(hw+px,hw-px,ax);
          vec3 edge=mix(uCyan,uMagenta,smoothstep(-hw,hw,w.x)); vec3 c=vec3(.012,.008,.035)+edge*.012; float a=.74*in_;
          float lx=fract(x+.5)-.5; float ln=smoothstep(.012+px,.004,abs(lx))*step(ax,hw-.2); c+=vec3(.32,.28,.6)*ln*.5;
          float b=z/uUnits+uBeat; float bl=abs(fract(b+.5)-.5)*uUnits, bw=fwidth(z)*.8+.012; float bar=step(abs(fract(b/4.+.125)-.125),.13); 
          c+=mix(vec3(.16,.14,.32),uTint*.62,bar)*smoothstep(bw*2.,bw*.4,bl)*.55*uRoad*step(0.,z);
          float ed=abs(ax-hw+.03); float eg=smoothstep(.045+px,.015,ed)*1.35+exp(-ed*7.)*.22; 
          for(int i=0;i<4;i++){ float cx=(float(i)-1.5); float m=smoothstep(.5,.42,abs(x-cx)); c+=uLC[i]*m*uPress[i]*(exp(-max(z,0.)*.16)*smoothstep(-3.2,0.,z)*.03)*uRoad; }
          float wv=exp(-pow((z-uWave.x)*.55,2.))*uWave.y; c+=uTint*wv*.16; edge=mix(edge,uTint,min(1.,wv));
          vec3 col=c*in_+edge*eg*(.75+.35*uEnergy); a=max(a,eg*.9); float k=far*near; 
          gl_FragColor=vec4(col,a*k*uShow);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` })); road.renderOrder = 1; this.road = road; s.add(road);
    // crowd of light sticks
    const head = new THREE.CylinderGeometry(0.055, 0.055, 0.78, 8, 1).translate(0, 0.68, 0), hand = new THREE.CylinderGeometry(0.07, 0.06, 0.3, 8, 1).translate(0, 0.14, 0);
    const tag = (g, v) => { g.setAttribute('part', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(v), 1)); return g; };
    const geo = mergeGeometries([tag(head, 1), tag(hand, 0)]);
    const N = this.crowdN = 1500, off = new Float32Array(N * 3), rnd = new Float32Array(N * 3); let seed = 5; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const pts = []; while (pts.length < N) { const side = R() < 0.5 ? -1 : 1, d = R() ** 1.35, x = side * (4.6 + d * 34), z = 1 - R() ** 0.8 * 62; if (z > -4 && Math.abs(x) < 6.8) continue; pts.push([x, z]); }
    pts.forEach(([x, z], i) => { off.set([x, -0.95 + Math.min(1.5, Math.max(0, Math.abs(x) - 6) * 0.045) + R() * 0.3, z], i * 3); rnd.set([R(), R(), R()], i * 3); });
    const ig = new THREE.InstancedBufferGeometry(); ig.index = geo.index; for (const k of ['position', 'normal', 'part']) ig.setAttribute(k, geo.attributes[k]);
    ig.setAttribute('off', new THREE.InstancedBufferAttribute(off, 3)); ig.setAttribute('rnd', new THREE.InstancedBufferAttribute(rnd, 3)); ig.instanceCount = N;
    this.crowdStage = { value: new THREE.Vector3(-22, 8, 0) };
    const cm = (ref) => new THREE.ShaderMaterial({ transparent: ref, depthWrite: !ref, blending: ref ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { ...u, uStage: this.crowdStage, uRef: { value: ref ? 1 : 0 } },
      vertexShader: `attribute vec3 off,rnd; attribute float part; varying float vP,vY,vF; varying vec3 vC,vN,vV; uniform float uBeat,uTime,uSway,uRef,uEnergy,uLevel; uniform vec2 uWave; uniform vec3 uCyan,uViolet,uMagenta,uAmber,uStage;
        void main(){ vec3 p=position; if(length(vec2(off.x,off.z-uStage.x))<uStage.y){ gl_Position=vec4(2.,2.,2.,1.); return; } float s=.85+rnd.x*.5; float ph=(rnd.y-.5)*1.1+off.x*.05; float a=sin(uBeat*3.14159+ph)*(.22+.2*uEnergy+.09*uLevel)*uSway; float b=(rnd.z-.5)*.3;
          p*=s; float c1=cos(a+b),s1=sin(a+b); p.xy=mat2(c1,s1,-s1,c1)*p.xy; p.y+=abs(cos(uBeat*3.14159+ph))*(.12+.07*uLevel)*uSway; vec3 o=off; p.y+=exp(-pow((-off.z-uWave.x)*.28,2.))*uWave.y*1.1*uSway;
          float wy=o.y+p.y; if(uRef>.5){ wy=-1.1-(wy+1.1)*1.25-.12; p.x+=sin(uTime*1.7+off.z*3.+position.y*9.)*.05; }
          vec4 mv=viewMatrix*vec4(o.x+p.x,wy,o.z+p.z,1.); vV=normalize(-mv.xyz); vN=normalize((viewMatrix*vec4(normal,0.)).xyz); vP=part; vY=position.y; vF=-mv.z;
          float k=fract(off.x*.028+rnd.y*.22+.5-uBeat*.015); vC=mix(uCyan,uViolet*1.3,smoothstep(0.,.35,k)); vC=mix(vC,uMagenta,smoothstep(.35,.7,k)); vC=mix(vC,rnd.x>.8?uAmber:uCyan,smoothstep(.78,1.,k));
          gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `varying float vP,vY,vF; varying vec3 vC,vN,vV; uniform float uRef,uEnergy,uDim; void main(){ float f=clamp(dot(normalize(vN),normalize(vV)),0.,1.); float fog=exp(-vF*.022);
          vec3 c=vP>.5? vC*vC*(.5+.4*uEnergy)*(.5+.8*f)+vC*.12+vec3(1.)*pow(f,5.)*.10 : vec3(.006,.005,.012)+vC*.018*(1.+2.*vY); c*=mix(.35,1.,fog)*uDim;
          if(uRef>.5){ gl_FragColor=vec4(c*.16*vP,1.); } else gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    const mk = (ref) => { const g2 = new THREE.InstancedBufferGeometry(); g2.index = ig.index; for (const k in ig.attributes) g2.setAttribute(k, ig.attributes[k]); const m = new THREE.Mesh(g2, cm(ref)); m.frustumCulled = false; Object.defineProperty(m, 'count', { set(v) { g2.instanceCount = v; }, get() { return g2.instanceCount; } }); return m; };
    this.crowd = mk(false); this.crowdRef = mk(true); s.add(this.crowd, this.crowdRef);
  }

  buildNotes() {
    const N = 56, q = new THREE.PlaneGeometry(2, 2), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position);
    this.nPos = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage); this.nDat = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iPos', this.nPos); g.setAttribute('iDat', this.nDat); g.instanceCount = 0; this.noteGeo = g; this.noteMax = N;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uLC: { value: LC }, uTilt: { value: 0.9 }, uMarks: { value: 1 } },
      // iDat: lane, kind (0 note, 1 receptor), alpha, pop
      vertexShader: `attribute vec3 iPos; attribute vec4 iDat; varying vec2 p; varying vec4 d; varying float nr; uniform float uTilt; void main(){ nr=smoothstep(-28.,-9.,iPos.z); p=position.xy*1.35; d=iDat; float s=.62*1.35*(1.+iDat.w*.45); vec3 q=vec3(position.x*s, position.y*s*sin(uTilt), -position.y*s*cos(uTilt)); if(iDat.y>1.5) q=vec3(position.x*.88,position.y*.085,0.); gl_Position=projectionMatrix*viewMatrix*vec4(iPos+q,1.); }`,
      fragmentShader: `varying vec2 p; varying vec4 d; varying float nr; uniform vec3 uLC[4]; uniform float uMarks;
        float rb(vec2 q,vec2 b,float r){ vec2 a=abs(q)-b+r; return length(max(a,0.))+min(max(a.x,a.y),0.)-r; }
        float seg(vec2 q,vec2 a,vec2 b){ vec2 pa=q-a,ba=b-a; return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.)); }
        void main(){ int l=int(d.x+.5);
          if(d.y>1.5){ float h=1.-abs(p.y)/1.35; vec3 k=mix(uLC[0]*.75,uLC[2],smoothstep(-1.2,1.2,p.x))*h*mix(.75,.4,nr); gl_FragColor=vec4(k*d.z,.6*h*d.z);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            return; } vec3 c=uLC[l]; c*=min(1.,mix(1.,.105/dot(c,vec3(.21,.72,.07)),nr)); vec2 q=p; if(l==0) q=vec2(-p.y,-p.x)*vec2(1.,1.); else if(l==2) q=vec2(p.y,p.x); else if(l==3) q=-p; 
          // q.y points along the arrow
          float box=rb(p,vec2(.93),.34), aa=fwidth(box); float ar=min(seg(q,vec2(0.,.46),vec2(-.42,.02)),seg(q,vec2(0.,.46),vec2(.42,.02))); ar=min(ar,seg(q,vec2(0.,.40),vec2(0.,-.46)))-.105; float aA=smoothstep(aa,-aa,ar);
          float rim=smoothstep(aa,-aa,abs(box+.055)-.05), fill=smoothstep(aa,-aa,box), halo=exp(-max(box,0.)*7.)*(1.-fill);
          // ring marks: one = left stick, two = right stick
          float mk=9.; if(d.w>=0.&&uMarks>.5){ float w1=abs(length(p-vec2(-.62,.60))-.12),w2=min(abs(length(p-vec2(.62,.60))-.12),abs(length(p-vec2(.30,.60))-.12)); if(l!=2) mk=w1; if(l!=0) mk=min(mk,w2); }
          float mA=smoothstep(.045+aa,.045-aa,mk);
          vec3 col; float a;
          if(d.y<.5){ col=c*(.20+.20*(p.y*.5+.5))*mix(1.,.55,nr)*fill+c*rim*mix(1.45,.9,nr)+mix(c,vec3(1.),mix(.78,.5,nr))*aA*mix(1.35,.42,nr); col+=c*halo*mix(.32,.08,nr); a=max(fill*.93,rim); col*=1.-.25*d.w; }
          else { col=c*rim*(.85+d.w*.15)+c*aA*(.55+d.w*.1)+c*fill*.07; a=fill*.45; }
          col=mix(col,mix(c,vec3(1.),.45)*mix(1.,.55,nr),mA*.9); gl_FragColor=vec4(col*d.z,a*d.z);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` })); m.frustumCulled = false; m.renderOrder = 3; this.noteMesh = m; this.scene.add(m);
  }

  buildFx() {
    const N = this.pN = 700, g = new THREE.BufferGeometry(); this.pI = 0;
    const A = (n, k) => { const a = new THREE.BufferAttribute(new Float32Array(N * k), k).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.pp = A('position', 3); this.pv = A('vel', 3); this.pc = A('col', 3); this.pt = A('born', 2); for (let i = 0; i < N; i++) this.pt.setXY(i, -99, 1);
    this.pU = { uTime: this.u.uTime, uPx: { value: 1 }, uBig: { value: 1 } };
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.pU,
      vertexShader: `attribute vec3 vel,col; attribute vec2 born; varying vec3 c; varying float a; uniform float uTime,uPx,uBig; void main(){ float t=uTime-born.x,k=t/born.y; vec3 p=position+vel*(1.-exp(-2.6*t))/2.6+vec3(0.,-1.4*t*t+.0,0.); a=(k<0.||k>1.)?0.:pow(1.-k,1.6); c=col; vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=a>0.?uPx*uBig*(.35+.65*a)*.17/max(-mv.z,.2):0.; }`,
      fragmentShader: 'varying vec3 c; varying float a; void main(){ float d=length(gl_PointCoord-.5)*2.; float g=smoothstep(1.,.0,d); gl_FragColor=vec4((c*g*g*.9+vec3(1.)*pow(g,6.)*.25)*a,1.); }' }));
    m.frustumCulled = false; m.renderOrder = 6; this.scene.add(m);
    this.rings = Array.from({ length: 8 }, () => { const q = new THREE.Mesh(new THREE.PlaneGeometry(4, 4).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 1 }, c: { value: LC[0].clone() } },
      vertexShader: 'varying vec2 u; void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u; uniform float k; uniform vec3 c; void main(){ float r=length(u),R=.25+.65*k; float g=exp(-abs(r-R)*mix(34.,60.,k)); gl_FragColor=vec4(c*g*(1.-k)*(1.-k)*.35*smoothstep(1.,.9,r),1.); }' })); q.visible = false; q.renderOrder = 2; this.scene.add(q); return q; }); this.rI = 0;
    // ambient fireflies
    const F = 70, fg = new THREE.BufferGeometry(), fp = new Float32Array(F * 3), fr = new Float32Array(F); for (let i = 0; i < F; i++) { fp.set([(Math.random() - 0.5) * 26, 0.4 + Math.random() * 5, 2 - Math.random() * 26], i * 3); fr[i] = Math.random(); }
    fg.setAttribute('position', new THREE.BufferAttribute(fp, 3)); fg.setAttribute('r', new THREE.BufferAttribute(fr, 1));
    this.flies = new THREE.Points(fg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...this.u, uPx: this.pU.uPx }, vertexShader: 'attribute float r; varying float a; uniform float uTime,uPx; void main(){ vec3 p=position+vec3(sin(uTime*.3+r*40.),sin(uTime*.4+r*90.)*.5,cos(uTime*.25+r*20.))*.8; a=.35+.3*sin(uTime*.8+r*60.); vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=uPx*.09/max(-mv.z,1.); }', fragmentShader: 'varying float a; uniform vec3 uAmber; void main(){ float g=smoothstep(1.,0.,length(gl_PointCoord-.5)*2.); gl_FragColor=vec4(uAmber*g*g*a*1.3,1.); }' })); this.flies.frustumCulled = false; this.flies.renderOrder = 5; this.scene.add(this.flies);
  }

  /** futuristic speed lines beside the road; thin, so they add motion and not brightness */
  buildLines() {
    const N = this.lineN = 150, g = new THREE.InstancedBufferGeometry(), a = new Float32Array(N * 3); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 0, 1, 0, 1, -1, 0, 1, 1, 0]), 3)); g.setIndex([0, 2, 1, 1, 2, 3]);
    let s = 11; const R = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < N; i++) { const side = i % 2 ? 1 : -1, r = R(); a.set([side * (3.9 + r * r * 13), -0.5 + R() * 7 * (0.35 + r), R()], i * 3); }
    g.setAttribute('seed', new THREE.InstancedBufferAttribute(a, 3)); g.instanceCount = 0; this.lineGeo = g;
    this.lines = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...this.u, uWarp: { value: 0 }, uAsp: { value: 1 } },
      vertexShader: `attribute vec3 seed; varying float a; varying vec3 c; uniform float uTravel,uWarp,uLevel,uAsp; uniform vec3 uCyan,uTint; void main(){ float z=-64.+mod(seed.z*70.+uTravel*(.8+seed.z*.5),70.), L=1.2+.7*uLevel+uWarp*9.; vec4 A=projectionMatrix*viewMatrix*vec4(seed.xy,z,1.),B=projectionMatrix*viewMatrix*vec4(seed.xy,z-L,1.); A.w=max(A.w,.05); vec2 n=normalize((A.xy/A.w-B.xy/B.w)*vec2(uAsp,1.)+1e-5); n=vec2(-n.y,n.x)/vec2(uAsp,1.); vec4 p=mix(B,A,position.x); p.xy+=n*position.y*.0016*p.w; a=position.x*smoothstep(-64.,-40.,z)*smoothstep(5.,-4.,z); c=mix(uTint,uCyan,step(.7,fract(seed.z*7.))); gl_Position=z>3.?vec4(2.,2.,2.,1.):p; }`,
      fragmentShader: 'varying float a; varying vec3 c; uniform float uWarp; void main(){ gl_FragColor=vec4(c*a*(.38+.2*uWarp),1.); }' })); this.lines.frustumCulled = false; this.lines.renderOrder = 1.5; this.scene.add(this.lines);
  }
  buildPlayer() {
    // left and right GlowStick (or one in the middle), each with its own spring and light trail.
    // They move with every swing, so glow and trail stay below the flash threshold.
    this.aim = { x: 0, y: 0 }; this.hands = [this.makeHand('left'), this.makeHand('right'), this.makeHand(null)]; this.setOneHand(false);
    this.glimo = makeGlimo(); this.scene.add(this.glimo);
  }
  /** swap the procedural Glimo for the modelled one; the procedural one stays if loading fails */
  async loadGlimo(url) {
    try { const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url), m = glimoFromGLB(g.scene); this.scene.remove(this.glimo); this.glimo = m; this.scene.add(m); } catch (e) { console.info('Glimo model not available, using the built-in one', e?.message); }
  }
  /** human demonstrator; the game still runs without it if the model cannot be loaded */
  async loadCoach() {
    try { const c = await createCoach({ THREE, GLTFLoader, quality: this.tier }); this.coach = c;
      // MSAA extrapolates varyings a little outside 0..1 at ribbon edges; pow() of a negative number is NaN, and bloom would spread that over the screen
      c.group.traverse((o) => { if (o.material?.fragmentShader?.includes('pow(1.-vU.x,')) o.material.fragmentShader = o.material.fragmentShader.replace('pow(1.-vU.x,', 'pow(max(0.,1.-vU.x),'); });
      c.stage.scale.set(0.86, 1, 0.86); this.scene.add(c.group); this.placeCoach(0); return c; } catch (e) { console.info('Coach model not available', e?.message); return null; }
  }
  /** the coach stands still in the world; menu and play have their own spot */
  placeCoach(e) {
    const g = this.coach.group, P = this.coachPlay, m = this.port ? { x: 0.0, y: 0.09, z: -0.35, s: 1.34 } : { x: -0.1, y: 0.09, z: -0.35, s: 1.84 };
    g.position.set(m.x * (1 - e), m.y * (1 - e) + 0.02, m.z + (P.z - m.z) * e); g.scale.setScalar(m.s * Math.pow(P.sc / m.s, e)); g.rotation.set(0, 0, 0);
  }
  /** cancel camera shake and lens push for the coach: it keeps its place on screen while everything else moves */
  steadyCoach(before, tanBefore) {
    const g = this.coach.group; this.cam.updateMatrixWorld(); g.updateMatrix(); const M = this.m4.copy(before).invert().multiply(g.matrix);
    const s = Math.tan(this.cam.fov * Math.PI / 360) / tanBefore; M.elements[14] /= s; M.premultiply(this.cam.matrixWorld); M.decompose(g.position, g.quaternion, g.scale);
  }
  buildShowcase() {
    const g = this.show = new THREE.Group(); this.scene.add(g);
    const fl = new THREE.Mesh(new THREE.CylinderGeometry(2.25, 2.35, 0.09, 96), new THREE.MeshPhysicalMaterial({ color: '#080612', roughness: 0.3, metalness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.25, envMapIntensity: 0.25 })); fl.position.y = 0.0; g.add(fl);
    const rm = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.012, 8, 128).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: C.violet.clone().multiplyScalar(1.6) })); rm.position.y = 0.04; g.add(rm);
for (const [hand, x, tilt] of [['left', -1.3, 0.1], ['right', 1.02, -0.1]]) {
      const d = makeDock(), k = makeController(hand), z = 0.95; (this.dockSet ||= []).push([d, k, x]); d.position.set(x, 0.05, z); k.scale.setScalar(0.5); d.scale.setScalar(0.62); k.position.set(x, 0.1, z); k.rotation.set(0.04, 0, tilt); g.add(d, k);
      const gl = glowSprite('#4FE3FF', 1.3, 0.24); gl.rotation.x = -Math.PI / 2; gl.position.set(x, 0.052, z); g.add(gl); this.dockSet.at(-1).push(gl);
    }
    const pool = glowSprite('#7C5CFF', 5, 0.22); pool.position.set(-0.1, 1.9, -0.4); g.add(pool);
    this.watch = makeWatch(); this.watch.position.set(1.62, 0.3, 1.2); this.watch.rotation.set(-0.12, -0.28, 0); this.watch.scale.setScalar(0.95); g.add(this.watch);
  }

  /* --- events from the game --- */
  get full() { return !this.calm && !this.reduced; }
  /** big moment: k 0..1. Shockwave along road and crowd, FOV push, Glimo turns. */
  boom(k) { if (!this.full) { this.glimo.userData.cheer(); return; } this.wave = { z: -2, k }; this.punch = Math.max(this.punch, k); for (const H of this.hands) H.wig = 1; this.glimo.userData.cheer(); if (k > 0.55) this.spin = 1; }
  layoutShow() { const k = this.port ? 0.68 : 1; for (const [d, c, x, gl] of this.dockSet) d.position.x = c.position.x = gl.position.x = x * k; this.watch.position.x = this.port ? 1.3 : 1.62; }
  setMode(m) { if (m === 'play' && this.mode !== 'play' && this.full) this.warp = 1; this.mode = m; for (const H of this.hands) H.hist.length = 0; }
  swing(lane, hit) {
    if (lane < 0) lane = (this.lastLane = ((this.lastLane ?? 0) + 2) % 4); else this.lastLane = lane;
    const G = [{ rz: 0.8, rx: -0.5, x: -0.22, y: 0.1 }, { rz: 0, rx: 0.05, x: 0, y: 0.4 }, { rz: -0.8, rx: -0.5, x: 0.22, y: 0.1 }, { rz: 0, rx: -1.15, x: 0, y: -0.1 }][lane];
    this.press[lane] = 1; if (hit) this.energyT = Math.min(1, this.energyT + 0.02);
    // left lane = left stick, right lane = right stick, up and down = both
    for (const H of this.hands) {
      if (!H.on || (H.side && ((lane === 0 && H.side > 0) || (lane === 2 && H.side < 0)))) continue;
      // full swings when there is room, small ones in dense passages, so the bright tubes do not flicker back and forth
      const k = Math.min(1, Math.max(0.22, (this.time - H.swingT - 0.25) / 1.1)); H.swingT = this.time; if (hit && this.full) H.wig = Math.max(H.wig, 0.55);
      H.goal.rz = G.rz * k - H.side * 0.1 * (1 - k); H.goal.x = G.x * k; H.goal.y = G.y * k; H.goal.rx = -0.62 + (G.rx + 0.62) * k; H.goalT = 0.15;
    }
  }
  hit(verdict, note, combo) {
    const dn = this.v > 0.5, P0 = this.coachPlay, bg = dn ? 2.2 : 1, x = laneX(note.lane) * (dn ? P0.sc * 0.42 : 1), z0 = dn ? P0.z + P0.sc * 0.7 : 0, c = LC[note.lane], k = { perfect: 1, great: 0.7, good: 0.4 }[verdict], n = Math.round((!this.full ? 9 : (this.tier === 'low' ? 18 : 44) * this.partK) * k);
    for (let i = 0; i < n; i++) { const j = this.pI = (this.pI + 1) % this.pN, a = Math.random() * 6.283, sp = 1.5 + Math.random() * 4.2; this.pp.setXYZ(j, x + Math.cos(a) * 0.4, 0.35, z0 + Math.sin(a) * 0.3); this.pv.setXYZ(j, Math.cos(a) * sp * bg, (2 + Math.random() * (this.full ? 8 : 5)) * bg, Math.sin(a) * sp * 0.7); const w = Math.random() < 0.25; this.pc.setXYZ(j, w ? 1 : c.r, w ? 0.8 : c.g, w ? 0.5 : c.b); this.pt.setXY(j, this.time, 0.5 + Math.random() * 0.6); }
    for (const a of [this.pp, this.pv, this.pc, this.pt]) a.needsUpdate = true;
    const r = this.rings[this.rI = (this.rI + 1) % 8]; r.position.set(x, 0.12, z0); r.scale.setScalar(bg); r.material.uniforms.c.value.copy(c).multiplyScalar(k); r.userData.t = 0; r.visible = true;
    if (this.full) { this.punch = Math.max(this.punch, 0.1 * k); }
  }
  miss() { this.energyT = Math.max(0, this.energyT - 0.12); }

  /** state: {beat, notes, upb (world units per beat), dim, bpm, hrFrac} */
  update(dt, st) {
    this.time += dt; const u = this.u, t = this.time; u.uTime.value = t; u.uBeat.value = st.beat;
    this.energyT = this.mode === 'play' ? this.energyT : 0.35; this.energy += (this.energyT - this.energy) * Math.min(1, dt * 0.8); u.uEnergy.value = this.energy;
    u.uDim.value += ((st.dim ?? 1) - u.uDim.value) * Math.min(1, dt * 1.5);
    const tgt = this.mode === 'play' ? 1 : 0; this.blend = this.reduced ? tgt : this.blend + Math.sign(tgt - this.blend) * Math.min(Math.abs(tgt - this.blend), dt / 1.3);
    const e = this.blend * this.blend * (3 - 2 * this.blend); const drift = this.reduced ? 0 : 1;
    const vt = this.view === 'dance' ? 1 : 0; this.vb = this.reduced || e < 0.02 ? vt : this.vb + Math.sign(vt - this.vb) * Math.min(Math.abs(vt - this.vb), dt / 0.9); const v = this.v = this.vb * this.vb * (3 - 2 * this.vb);
    const cp = this.tmp.lerpVectors(this.camPlay, this.camDance, v), lp = this.tmp2.lerpVectors(this.lookPlay, this.lookDance, v); this.off = (this.off || new THREE.Vector3()).copy(cp).sub(this.camPlay); // keeps sticks and Glimo in front of either camera
    this.pos.lerpVectors(this.camMenu, cp, e); this.look.lerpVectors(this.lookMenu, lp, e);
    this.pos.x += Math.sin(t * 0.21) * (0.18 * (1 - e) + 0.05 * e) * drift; this.pos.y += Math.sin(t * 0.27) * 0.05 * drift;
    this.cam.position.copy(this.pos); this.cam.fov = this.fovMenu + (this.fovPlay - this.fovMenu) * e; this.cam.updateProjectionMatrix(); this.cam.lookAt(this.look); this.sky.position.set(this.pos.x, 0, this.pos.z);
    for (let i = 0; i < 4; i++) this.press[i] = Math.max(0, this.press[i] - dt * 2.4);
    { const A = this.orbLane, B = this.orbDance, x = A[0] + (B[0] - A[0]) * v, y = A[1] + (B[1] - A[1]) * v, m = this.port ? [0.2, 0.16] : [0.17, 0.2]; u.uOrb.value.set(m[0] + (x - m[0]) * e, m[1] + (y - m[1]) * e, (1 - e) * (-0.05 - this.camMenu.x) / this.camMenu.z); }
    // combo level 0..4 sets colour, speed lines and crowd motion; shake and punch move the camera only and are damped in dense passages
    const c = st.combo || 0, lv = !this.full || this.mode !== 'play' ? 0 : c >= 50 ? 4 : c >= 25 ? 3 : c >= 10 ? 2 : c >= 5 ? 1 : 0; this.level += (lv - this.level) * Math.min(1, dt * 1.6); u.uLevel.value = this.level;
    const P4 = [C.violet, C.violet, C.cyan, C.magenta, C.amber], li = Math.min(3, Math.floor(this.level)); u.uTint.value.copy(P4[li]).lerp(P4[li + 1], this.level - li); { const q = u.uTint.value, l = 0.2126 * q.r + 0.7152 * q.g + 0.0722 * q.b; q.multiplyScalar(0.2 / Math.max(0.05, l)); } // same luminance for every colour
    const damp = 1 - 0.65 * Math.min(1, Math.max(0, ((st.dense || 0) - 2) / 3)); this.punch = Math.max(0, this.punch - dt * 2.4); this.warp = Math.max(0, this.warp - dt / 1.3);
    if (this.wave) { this.wave.z += dt * 46; if (this.wave.z > 62) this.wave = null; } u.uWave.value.set(this.wave ? this.wave.z : -999, this.wave ? this.wave.k : 0);
    this.cam.updateMatrixWorld(); this.camM.copy(this.cam.matrixWorld); const tan0 = Math.tan(this.cam.fov * Math.PI / 360);
    if (this.full) {
      const v = this.shakeV, m = damp * e; this.cam.translateX(v.x * 0.34 * m); this.cam.translateY(v.y * 0.26 * m); this.cam.rotateZ(v.r * 0.03 * m);
      const w = Math.sin(Math.PI * this.warp); this.cam.fov += w * w * 26 - this.punch * this.punch * 5 * damp; this.cam.updateProjectionMatrix();
    }
    if (this.coach) {
      this.placeCoach(e); if (this.full && e > 0.98) this.steadyCoach(this.camM, tan0);
      this.coach.setDim(u.uDim.value * (1 - 0.28 * v * e)); // larger on screen means dimmer, so its light top stays below the flash limit (tests/flash.py)
      this.coach.update(st.beat * 60 / (st.bpm || 110), st.rdt ?? dt, { beat: st.beat, combo: c, energy: 0.6 + 0.4 * this.energy, calm: this.calm || this.reduced, state: this.mode === 'play' ? 'play' : 'intro', ...this.coachOpt, ...st.coach });
    }
    this.roadU.uShow.value = (1 - v) * e; this.road.visible = this.roadU.uShow.value > 0.01; this.pU.uBig.value = 1 + 0.7 * v;
    u.uTravel.value += dt * (7 + 7 * this.level + 90 * Math.sin(Math.PI * this.warp)); this.lineGeo.instanceCount = !this.full || this.tier === 'low' ? 0 : Math.round(this.lineN * this.partK * e * Math.min(1, Math.max(this.level / 4, this.warp > 0 ? 1 : 0))); this.lines.material.uniforms.uWarp.value = Math.sin(Math.PI * this.warp); this.lines.material.uniforms.uAsp.value = this.w / this.h;
    this.roadU.uUnits.value = st.upb; this.roadU.uRoad.value = e;
    // showcase sinks away as the session starts
    this.show.visible = e < 0.98; this.show.position.y = -e * 4.5; this.show.rotation.y = Math.sin(t * 0.3) * 0.05 * drift;
    if (this.show.visible && (this.wT = (this.wT || 0) + dt) > 0.066) { this.wT = 0; this.watch.userData.draw?.({ phase: this.reduced ? 0 : t * 0.45 }); }
    // glimo
    const gp = this.port ? this.tmp2.set(-1.42, 0.62, -0.7) : this.tmp2.set(2.5, 0.62, -0.9); this.glimo.position.lerpVectors(gp, this.tmp.copy(this.glimoPlay).add(this.off).setY(this.glimoPlay.y + this.off.y + v * this.glimoLift), e); this.glimo.scale.setScalar((this.port ? 0.62 : 0.8) * (1 - e) + this.glimoPlayS * e); this.glimo.rotation.y = (this.port ? 0.32 : -0.35) * (1 - e) + (this.port ? 0.28 : 0.5) * e;
    if (this.spin > 0) { this.spin = Math.max(0, this.spin - dt / 1.1); const q = 1 - this.spin; this.glimo.rotation.y += 6.2832 * q * q * (3 - 2 * q); }
    this.glimo.userData.update(dt, t, st.beat, this.calm || this.reduced);
    this.updateNotes(st, e); this.updateStick(dt, e); this.updateRings(dt);
    this.pU.uPx.value = this.h * this.r.getPixelRatio() / (2 * Math.tan(this.cam.fov * Math.PI / 360)); this.flies.visible = !this.calm;
  }
  /** screen position of the ring centre (css px); the combo counter sits inside it */
  orbXY() { const o = this.u.uOrb.value, p = this.tmp.set(0, o.x, -1).normalize().multiplyScalar(150).add(this.sky.position).project(this.cam); return [(p.x * 0.5 + 0.5) * this.w, (-p.y * 0.5 + 0.5) * this.h]; }
  updateNotes(st, e) {
    const P = this.nPos, D = this.nDat; let n = 0; const y = 0.42; e *= 1 - this.v; this.noteMesh.visible = e > 0.02; const F0 = this.far, fade = (z) => Math.min(1, Math.max(0, (F0 + z) / 4)); this.noteMesh.material.uniforms.uMarks.value = this.one ? 0 : 1; this.noteMesh.material.uniforms.uTilt.value = this.port ? 0.95 : 0.98;
    const put = (x, z, l, kind, a, pop) => { if (n < this.noteMax) { P.setXYZ(n, x, y, z); D.setXYZW(n, l, kind, a, pop); n++; } };
    for (let i = 0; i < 4; i++) put(laneX(i), 0, i, 1, e, this.press[i]);
    if (st.notes) { let k = st.notes.length; while (k--) {
      const q = st.notes[k]; if (q.state === 'skipped') continue; const z = -(q.beat - st.beat) * st.upb; if (z < -F0) continue; if (z > 9) break;
      if (q.extra && q.state === 'pending' && z < -0.3) put(laneX(1), z, 0, 2, e * fade(z), 0); // light line between the two notes of a double
      if (q.state === 'pending' || q.state === 'miss') { const a = e * fade(z) * (q.state === 'miss' ? Math.max(0, 0.36 - z * 0.15) : 1); if (a > 0) put(laneX(q.lane), z, q.lane, 0, a, 0); }
      else { const f = (st.now - q.at) / 0.22; if (f < 1) put(laneX(q.lane), 0, q.lane, 0, e * (1 - f) * (1 - f), Math.max(0, f)); }
    } }
    this.noteGeo.instanceCount = n; P.needsUpdate = D.needsUpdate = true;
  }
  makeHand(hand) {
    const stick = makeController(hand), rig = new THREE.Group(); stick.userData.tubeMat.uniforms.uGlow.value = hand ? 0.27 : 0.32; rig.add(stick); this.scene.add(rig);
    // draw after the see-through road, which the handle dips below
    stick.traverse((o) => { if (o.isMesh) { o.material.transparent = true; o.renderOrder = 2.5; if (o.material.isMeshStandardMaterial) { o.material.color.multiplyScalar(0.42); o.material.envMapIntensity *= 0.55; } } });
    const halo = glowSprite(hand === 'left' ? '#4FE3FF' : hand === 'right' ? '#FF4FA3' : '#7C5CFF', 2.6, hand === 'left' ? 0.03 : 0.06); halo.position.y = 2.2; halo.material.depthTest = false; halo.renderOrder = 4; stick.add(halo);
    const n = this.trN = 36, g = new THREE.BufferGeometry(), idx = [], P = new THREE.BufferAttribute(new Float32Array(n * 6), 3).setUsage(THREE.DynamicDrawUsage), A = new THREE.BufferAttribute(new Float32Array(n * 4), 2).setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < n - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(idx); g.setAttribute('position', P); g.setAttribute('d', A);
    const T = stick.userData.tubeMat.uniforms, trail = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { a: T.uCyan, b: T.uViolet, c3: T.uTop }, vertexShader: 'attribute vec2 d; varying vec2 v; void main(){ v=d; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 v; uniform vec3 a,b,c3; void main(){ vec3 c=mix(a,b,smoothstep(0.,.5,v.y)); c=mix(c,c3,smoothstep(.45,.95,v.y)); float e=.35+.9*pow(max(v.y,0.),3.); gl_FragColor=vec4(c*e*v.x*v.x*.14,1.); }' })); trail.frustumCulled = false; trail.renderOrder = 4; this.scene.add(trail);
    const zero = () => ({ rz: 0, rx: -0.55, x: 0, y: 0 });
    return { hand, side: hand === 'left' ? -1 : hand === 'right' ? 1 : 0, stick, rig, halo, trail, P, A, hist: [], pose: zero(), vel: { rz: 0, rx: 0, x: 0, y: 0 }, goal: zero(), goalT: 0, swingT: -9, wig: 0 };
  }
  setOneHand(one) { this.one = one; for (const h of this.hands) h.on = one ? !h.hand : !!h.hand; }
  updateStick(dt, e) {
    for (const H of this.hands) {
      H.rig.visible = H.trail.visible = H.on && e > 0.4; if (!H.on) continue;
      H.goalT -= dt; H.wig = Math.max(0, H.wig - dt * 2.6); const G = H.goal, rest = H.goalT < 0; if (rest) { G.rz = -this.aim.x * 0.12 - H.side * 0.1; G.rx = -0.62; G.x = this.aim.x * 0.15; G.y = 0; }
      const k = rest ? 34 : 420, d = rest ? 11 : 32, h = Math.min(dt, 0.033) / 2, P = H.pose, V = H.vel;
      for (let s = 0; s < 2; s++) for (const p in G) { V[p] += (k * (G[p] - P[p]) - d * V[p]) * h; P[p] += V[p] * h; }
      const sp = Math.min(1, Math.hypot(V.rz, V.rx) * 0.16), R = H.rig;
      R.position.set(this.off.x + this.stickHome.x + H.side * (this.handGap + this.v * this.gapDance) + P.x, this.off.y + this.stickHome.y - this.v * this.dropDance + P.y - (1 - e) * 3, this.off.z + this.stickHome.z); R.rotation.set(P.rx, 0, P.rz + (this.full ? Math.sin(this.time * 38) * H.wig * H.wig * 0.05 : 0), 'ZXY'); R.scale.setScalar(this.stickS); H.halo.quaternion.copy(R.quaternion).invert().multiply(this.cam.quaternion);
      R.updateMatrixWorld(); const tip = H.stick.localToWorld(this.tmp.set(0, 3.1, 0)).toArray(), mid = H.stick.localToWorld(this.tmp.set(0, 1.5, 0)).toArray(), Q = H.hist;
      Q.unshift({ tip, mid, t: this.time, sp }); if (Q.length > this.trN) Q.pop(); const life = this.calm ? 0.2 : 0.34;
      for (let i = 0; i < this.trN; i++) { const q = Q[Math.min(i, Q.length - 1)], a = i >= Q.length ? 0 : Math.max(0, 1 - (this.time - q.t) / life) * q.sp; H.P.setXYZ(i * 2, ...q.mid); H.P.setXYZ(i * 2 + 1, ...q.tip); H.A.setXY(i * 2, a, 0); H.A.setXY(i * 2 + 1, a, 1); }
      H.P.needsUpdate = H.A.needsUpdate = true;
    }
  }
  updateRings(dt) { for (const r of this.rings) if (r.visible) { r.userData.t += dt / 0.55; if (r.userData.t >= 1) r.visible = false; else r.material.uniforms.k.value = 1 - (1 - r.userData.t) ** 2; } }
  render() { if (this.composer) this.composer.render(); else this.r.render(this.scene, this.cam); }
  /** automatic quality: step down when the average frame is slow */
  measure(ms) {
    if (!this.auto || ms > 250) return; const f = this.frames; f.push(ms); if (f.length < 90) return; const avg = f.reduce((a, b) => a + b, 0) / f.length; f.length = 0; this.fps = 1000 / avg;
    if (avg > 21 && (this.slow = (this.slow || 0) + 1) >= 2) { this.slow = 0; if (this.partK > 0.3) this.partK *= 0.5; /* particles go first */ else if (this.tier !== 'low') { this.composerFor(this.tier === 'high' ? 'medium' : 'low'); this.resize(); } } else if (avg <= 21) this.slow = 0;
  }
}
