// GlowStick Controller v2, procedural. Units are centimetres: light tube 18 x 3, handle 13 x 4.
import * as THREE from '../vendor/three.module.min.js';
const V2 = (a) => a.map(([x, y]) => new THREE.Vector2(x, y));

export class Stick {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; this.canvas = canvas;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(24, 1, 1, 300);
    this.col = [0, 1, 2].map(() => new THREE.Color()); this.rot = [0, 0]; this.vel = 0; this.t = 0; this.dprCap = 2;
    this.scene.environment = this.env(); this.build(); this.size(); this.r.compile(this.scene, this.cam);
  }
  env() {
    const s = new THREE.Scene(); s.background = new THREE.Color(0x0c0a1c);
    const b = (w, h, x, y, z, c, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    b(1.4, 9, -4, 1, 5, 0xffffff, 9); b(.7, 9, 3.4, 1, 5, 0xeef2ff, 6); b(8, 4, 0, 8, 1, 0xb9b2ff, 2.2); b(5, 7, 8, 0, -1, 0xff6fc0, 1.6); b(5, 7, -8, 0, -1, 0x4fe3ff, 1.7); b(16, 6, 0, -7, 0, 0x1a1440, 1);
    const g = new THREE.PMREMGenerator(this.r), t = g.fromScene(s, .03).texture; g.dispose(); return t;
  }
  build() {
    const P = (o) => new THREE.MeshPhysicalMaterial({ envMapIntensity: .7, ...o }), root = this.root = new THREE.Group(), g = this.g = new THREE.Group(); root.add(g); this.scene.add(root);
    const lathe = (pts, mat, y = 0) => { const m = new THREE.Mesh(new THREE.LatheGeometry(V2(pts), 72), mat); m.position.y = y; g.add(m); return m; };
    const shell = P({ color: 0xc4c5d2, roughness: .26, clearcoat: .9, clearcoatRoughness: .14 }), rubber = P({ color: 0x15131c, roughness: .55, envMapIntensity: .9 }), chrome = P({ color: 0xe6e8f2, metalness: 1, roughness: .1, envMapIntensity: 1.2 }), dark = P({ color: 0x0b0a12, roughness: .3, clearcoat: .7 });
    const U = this.U = { a: { value: this.col[0] }, b: { value: this.col[1] }, c: { value: this.col[2] }, k: { value: 1 } };
    // light tube, y 0..18
    const tp = [[0, 0], [1.5, 0]]; for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; tp.push([1.5 - .42 * (1 - Math.cos(a)), 17.58 + .42 * Math.sin(a)]); } tp.push([0, 18.03]);
    const tube = new THREE.Mesh(new THREE.LatheGeometry(V2(tp), 72), new THREE.ShaderMaterial({ uniforms: U, toneMapped: false,
      vertexShader: 'varying vec3 n,v;varying float y;void main(){n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);v=normalize(-p.xyz);y=position.y/18.;gl_Position=projectionMatrix*p;}',
      fragmentShader: `uniform vec3 a,b,c;uniform float k;varying vec3 n,v;varying float y;
      void main(){vec3 N=normalize(n);float f=clamp(dot(N,normalize(v)),0.,1.);
        vec3 g=y<.5?mix(a,b,smoothstep(.14,.56,y)):mix(b,c,smoothstep(.5,.86,y));
        float core=smoothstep(.40,1.,f);vec3 col=g*(.60+.55*f);
        col=mix(col,mix(g,vec3(1.),.78),core*(.60+.28*exp(-pow((y-.30)*4.,2.))));
        float s1=smoothstep(.13,.03,abs(N.x+.46))*smoothstep(.0,.05,y-.03)*smoothstep(.0,.05,.955-y),s2=smoothstep(.09,.02,abs(N.x-.50))*smoothstep(.0,.05,y-.05)*smoothstep(.0,.05,.95-y);
        col+=vec3(1.)*(s1*.55+s2*.38)*step(.2,N.z);col=mix(col,g*1.05,pow(1.-f,2.)*.7);col*=mix(1.,.86,smoothstep(.975,1.,y));
        gl_FragColor=vec4(pow(clamp(col*k,0.,1.),vec3(.92)),1.);}` })); g.add(tube);
    // collar
    const tor = (r, t, y, m) => { const o = new THREE.Mesh(new THREE.TorusGeometry(r, t, 20, 90), m); o.rotation.x = Math.PI / 2; o.position.y = y; g.add(o); return o; };
    tor(1.78, .17, -.02, chrome); this.ringM = new THREE.MeshBasicMaterial({ toneMapped: false }); lathe([[1.5, -.72], [1.98, -.72], [2.03, -.6], [2.03, -.3], [1.95, -.18], [1.5, -.18]], this.ringM);
    // handle, top at -.72
    lathe([[0, -.72], [2.1, -.72], [2.18, -.9], [2.12, -1.5], [2.0, -2.3], [1.97, -3.2], [1.97, -5.5], [1.9, -5.72], [0, -5.72]], shell);
    const rib = [[0, -5.7], [1.8, -5.7]]; for (let i = 0; i < 15; i++) { const y0 = -5.75 - i * .36; for (let j = 0; j <= 6; j++) rib.push([1.76 + .17 * Math.sin(j / 6 * Math.PI), y0 - j / 6 * .36]); } rib.push([0, -11.15]); lathe(rib, rubber);
    lathe([[0, -11.12], [1.9, -11.12], [1.97, -11.25], [1.95, -13.1], [1.72, -13.55], [1.3, -13.72], [0, -13.72]], shell);
    // button and status lights face the viewer
    const disc = (r, h, m, y, z) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 48), m); o.rotation.x = Math.PI / 2; o.position.set(0, y, z); g.add(o); return o; };
    const zb = 1.95; const bez = new THREE.Mesh(new THREE.TorusGeometry(.84, .1, 16, 64), chrome); bez.position.set(0, -3.05, zb + .06); g.add(bez); disc(.82, .3, dark, -3.05, zb - .04);
    this.pinkM = new THREE.MeshBasicMaterial({ toneMapped: false }); const pr = new THREE.Mesh(new THREE.TorusGeometry(.34, .085, 14, 48), this.pinkM); pr.position.set(0, -3.05, zb + .12); g.add(pr);
    for (let i = -1; i <= 1; i++) { const o = new THREE.Mesh(new THREE.SphereGeometry(.13, 16, 12), this.ringM); o.position.set(i * .46, -4.62, zb); g.add(o); }
    // halo
    const hc = document.createElement('canvas'); hc.width = hc.height = 128; const x = hc.getContext('2d'), q = x.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,.55)'); q.addColorStop(.35, 'rgba(255,255,255,.2)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 128, 128);
    const tx = new THREE.CanvasTexture(hc); this.halo = [[2.5, 11], [9, 13], [15.5, 11]].map(([y, s]) => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .5, toneMapped: false })); o.position.set(0, y, -2.5); o.scale.set(s, s * 1.25, 1); g.add(o); return o; });
    this.pl = [[3, 1.5], [9, 1]].map(([y, i]) => { const l = new THREE.PointLight(0xffffff, i * 26, 40, 2); l.position.set(0, y === 3 ? 1 : 9, 5); g.add(l); return l; });
    const k = new THREE.DirectionalLight(0xffffff, 1.1); k.position.set(-6, 8, 12); this.scene.add(k);
    g.position.y = -2.2;
  }
  color(cols) { cols.forEach((c, i) => this.col[i].setRGB(...c)); this.ringM.color.copy(this.col[0]).lerp(new THREE.Color(1, 1, 1), .25); this.pinkM.color.copy(this.col[2]).lerp(new THREE.Color(1, 1, 1), .25); this.halo.forEach((h, i) => h.material.color.copy(this.col[i])); this.pl[0].color.copy(this.col[0]); this.pl[1].color.copy(this.col[1]); }
  size() { const w = this.canvas.clientWidth, h = this.canvas.clientHeight; if (!w) return; this.r.setPixelRatio(Math.min(devicePixelRatio || 1, this.dprCap)); this.r.setSize(w, h, false); this.cam.aspect = w / h; const need = Math.max(34.5 / (2 * Math.tan(12 * Math.PI / 180)), 21 / (2 * Math.tan(12 * Math.PI / 180) * this.cam.aspect)); this.cam.position.set(0, 0, need); this.cam.updateProjectionMatrix(); }
  draw(dt, tilt, still) {
    this.t += dt; const k = 1 - Math.exp(-dt * 6); const sw = still ? 0 : 1;
    this.sx = (this.sx || 0) + (this.rot[0] - (this.sx || 0)) * k; this.sy = (this.sy || 0) + (this.rot[1] - (this.sy || 0)) * k;
    this.root.rotation.set(.10 + this.sy * .3 + tilt[1] * .08 * sw, this.sx * .5 + tilt[0] * .14 * sw, 0);
    this.g.rotation.z = -.47 - this.sx * .16 + Math.sin(this.t * .6) * .018 * sw; this.root.position.x = 1.5; this.root.position.y = -1.0 + Math.sin(this.t * .8) * .16 * sw;
    this.r.render(this.scene, this.cam);
  }
}
