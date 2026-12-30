// Procedural 3D models: GlowStick Controller, dock, smartwatch, Glimo. 1 unit = 100 mm.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const C = { cyan: new THREE.Color('#4FE3FF'), violet: new THREE.Color('#7C5CFF'), magenta: new THREE.Color('#FF4FA3'), amber: new THREE.Color('#FFC24B'), ink: new THREE.Color('#0A0718') };
const glowMat = (color, k = 1.6) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) });
const add = (g, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };

export function tubeMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uCyan: { value: C.cyan }, uViolet: { value: C.violet }, uMagenta: { value: C.magenta }, uTop: { value: new THREE.Color(1, 0.06, 0.52) }, uLen: { value: 1.8 }, uGlow: { value: 1 } },
    vertexShader: `varying vec3 vN,vV; varying float vY; uniform float uLen;
      void main(){ vY=position.y/uLen; vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying vec3 vN,vV; varying float vY; uniform vec3 uCyan,uViolet,uTop; uniform float uGlow;
      void main(){ float y=clamp(vY,0.,1.); vec3 n=normalize(vN);
        vec3 mag=uTop, c=mix(uCyan*vec3(.55,1.,1.05),uViolet*1.25,smoothstep(.12,.5,y)); c=mix(c,mag,smoothstep(.42,.82,y));
        float f=clamp(dot(n,normalize(vV)),0.,1.);
        float core=smoothstep(.45,1.,f); vec3 col=c*(.55+.4*f)+mix(c,vec3(1.),.6)*core*core*.62;
        float hx=n.x; float hl=smoothstep(.07,.0,abs(hx+.42))+.6*smoothstep(.05,.0,abs(hx-.55)); hl*=smoothstep(.04,.09,y)*smoothstep(.98,.93,y);
        col+=vec3(.4)*hl; gl_FragColor=vec4(col*uGlow,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

/** hand: 'left' = cyan-led with one ring mark, 'right' = magenta-led with two ring marks, none = neutral */
export function makeController(hand) {
  const g = new THREE.Group();
  const grey = new THREE.MeshPhysicalMaterial({ color: '#c9cad6', roughness: 0.28, clearcoat: 0.7, clearcoatRoughness: 0.2, envMapIntensity: 0.9 });
  const rubber = new THREE.MeshStandardMaterial({ color: '#17161f', roughness: 0.62, envMapIntensity: 0.9 });
  const chrome = new THREE.MeshStandardMaterial({ color: '#e8ecff', roughness: 0.08, metalness: 1, envMapIntensity: 1.6 });
  const lathe = (pts, mat, seg = 40) => { const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), seg), mat); g.add(m); return m; };
  lathe([[0, 0], [0.17, 0], [0.195, 0.03], [0.2, 0.08], [0.195, 0.25], [0.185, 0.26]], grey);
  const rib = []; for (let i = 0; i <= 15 * 6; i++) { const y = 0.25 + (i / 90) * 0.55; rib.push([0.183 + 0.014 * Math.abs(Math.sin((i / 6) * Math.PI)), y]); }
  lathe(rib, rubber);
  lathe([[0.17, 0.79], [0.198, 0.8], [0.2, 0.83], [0.198, 1.1], [0.205, 1.18], [0.222, 1.25], [0.222, 1.275], [0.2, 1.28]], grey);
  const ring = glowMat('#4FE3FF', 1.7); lathe([[0.19, 1.275], [0.217, 1.28], [0.217, 1.325], [0.19, 1.33]], ring);
  const t = add(g, new THREE.TorusGeometry(0.188, 0.022, 12, 48), chrome, 0, 1.345); t.rotation.x = Math.PI / 2;
  const b = new THREE.Group(); b.position.set(0, 1.0, 0.197); g.add(b);
  add(b, new THREE.TorusGeometry(0.082, 0.012, 10, 36), chrome, 0, 0, 0.006);
  const cap = add(b, new THREE.CylinderGeometry(0.078, 0.078, 0.03, 32), new THREE.MeshStandardMaterial({ color: '#101018', roughness: 0.4 }), 0, 0, 0.002); cap.rotation.x = Math.PI / 2;
  add(b, new THREE.TorusGeometry(0.034, 0.011, 10, 32), glowMat('#FF6FC4', 1.5), 0, 0, 0.022);
  for (let i = -1; i < 2; i++) add(g, new THREE.SphereGeometry(0.013, 10, 8), glowMat('#4FE3FF', 1.6), i * 0.042, 0.875, 0.194);
  const mat = tubeMaterial(), hue = hand === 'left' ? '#4FE3FF' : '#FF5FB0';
  for (let i = 0; i < (hand === 'left' ? 1 : hand === 'right' ? 2 : 0); i++) { const t = add(g, new THREE.TorusGeometry(0.197, 0.013, 8, 48), glowMat(hue, 1.5), 0, 0.2 - i * 0.075); t.rotation.x = Math.PI / 2;
    // the same marks on the tube, visible when the handle is off screen
    const u = add(g, new THREE.TorusGeometry(0.153, 0.016, 8, 48), new THREE.MeshStandardMaterial({ color: '#f4f2ff', roughness: 0.4 }), 0, 1.5 + i * 0.1); u.rotation.x = Math.PI / 2; }
  if (hand === 'left') { mat.uniforms.uViolet.value = new THREE.Color('#3f9dff'); mat.uniforms.uTop.value = new THREE.Color('#7C5CFF').multiplyScalar(1.2); }
  if (hand === 'right') { mat.uniforms.uCyan.value = new THREE.Color('#8f6bff'); mat.uniforms.uViolet.value = new THREE.Color('#d04fe0'); }
  const tube = lathe([[0.15, 0], [0.15, 1.7], [0.145, 1.75], [0.128, 1.785], [0.1, 1.8], [0, 1.803]], mat); tube.position.y = 1.34;
  g.userData = { tubeMat: mat, tipY: 3.12, midY: 1.45 };
  return g;
}

export function makeDock() {
  const g = new THREE.Group(), black = new THREE.MeshPhysicalMaterial({ color: '#15141c', roughness: 0.38, clearcoat: 0.4 });
  g.add(new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.47, 0], [0.485, 0.02], [0.485, 0.05], [0.47, 0.085], [0.4, 0.125], [0.29, 0.15], [0.25, 0.145], [0.225, 0.1], [0, 0.08]].map((p) => new THREE.Vector2(...p)), 72), black));
  const r = add(g, new THREE.TorusGeometry(0.484, 0.013, 10, 96), glowMat('#4FE3FF', 1.9), 0, 0.038); r.rotation.x = Math.PI / 2;
  return g;
}

export function glowSprite(color, size, a = 0.5) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(color) }, a: { value: a } },
    vertexShader: 'varying vec2 u; void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 u; uniform vec3 c; uniform float a; void main(){float d=length(u);gl_FragColor=vec4(c*a*pow(max(0.,1.-d),2.2),1.);}',
  }));
  return m;
}

/** Draws the rounded-rectangle watch face from the reference: arc gauge, big number, pulse wave. */
export function drawWatchFace(ctx, w, h, { bpm = 96, frac = 0.72, phase = 0 } = {}) {
  ctx.fillStyle = '#07060d'; ctx.fillRect(0, 0, w, h);
  const cx = w / 2, cy = h * 0.4, r = w * 0.3, a0 = Math.PI * 0.8, a1 = Math.PI * 2.2; ctx.lineCap = 'round'; ctx.lineWidth = w * 0.055;
  ctx.strokeStyle = '#2b2942'; ctx.beginPath(); ctx.arc(cx, cy, r, a0, a1); ctx.stroke();
  const gr = ctx.createLinearGradient(cx - r, cy + r, cx + r, cy - r * 0.6); gr.addColorStop(0, '#FF4FA3'); gr.addColorStop(0.5, '#a98bff'); gr.addColorStop(1, '#4FE3FF');
  ctx.strokeStyle = gr; ctx.beginPath(); ctx.arc(cx, cy, r, a0, a0 + (a1 - a0) * frac); ctx.stroke();
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = `700 ${w * 0.23}px "Plus Jakarta Sans",sans-serif`; ctx.fillText(Math.round(bpm), cx, cy + w * 0.06);
  ctx.fillStyle = '#FF7CC0'; ctx.font = `700 ${w * 0.075}px "Plus Jakarta Sans",sans-serif`; ctx.fillText('BPM', cx, cy + w * 0.17);
  ctx.strokeStyle = '#4FE3FF'; ctx.lineWidth = w * 0.014; ctx.lineJoin = 'round'; ctx.beginPath();
  for (let i = 0; i <= 120; i++) { const x = w * (0.15 + 0.7 * i / 120), y = h * 0.8 - pulseWave(i / 30 + phase) * h * 0.09; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
  ctx.stroke();
}
/** soft peripheral pulse wave (not an ECG): fast rise, shoulder, slow fall */
export function pulseWave(p) { p -= Math.floor(p); return Math.exp(-(((p - 0.25) / 0.075) ** 2)) + 0.36 * Math.exp(-(((p - 0.5) / 0.1) ** 2)); }

export function makeWatch() {
  const g = new THREE.Group(), metal = new THREE.MeshStandardMaterial({ color: '#4a4a5c', metalness: 0.95, roughness: 0.22, envMapIntensity: 1.3 });
  g.add(new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.5, 0.12, 8, 0.1), metal));
  const cv = document.createElement('canvas'); cv.width = 384; cv.height = 460; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const s = new THREE.Shape(), w = 0.185, h = 0.225, r = 0.075; s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h); s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h);
  const fg = new THREE.ShapeGeometry(s, 10), p = fg.attributes.position, uv = fg.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (2 * w) + 0.5, p.getY(i) / (2 * h) + 0.5);
  add(g, fg, new THREE.MeshBasicMaterial({ map: tex }), 0, 0, 0.0612);
  const cr = add(g, new THREE.CylinderGeometry(0.032, 0.032, 0.04, 20), metal, 0.228, 0.08); cr.rotation.z = Math.PI / 2;
  const strap = new THREE.MeshStandardMaterial({ color: '#211d33', roughness: 0.6 });
  const c = new THREE.CatmullRomCurve3([[0, 0.2, 0], [0, 0.27, -0.1], [0, 0.16, -0.36], [0, -0.1, -0.44], [0, -0.27, -0.28], [0, -0.27, -0.1], [0, -0.2, 0]].map((v) => new THREE.Vector3(...v)));
  const sg = new THREE.TubeGeometry(c, 48, 0.16, 10); { const q = sg.attributes.position, n = sg.attributes.normal; for (let i = 0; i < q.count; i++) { const pt = c.getPointAt(Math.floor(i / 11) / 48); q.setY(i, pt.y + (q.getY(i) - pt.y) * 0.14); q.setZ(i, pt.z + (q.getZ(i) - pt.z) * 0.14); } sg.computeVertexNormals(); n.needsUpdate = true; }
  g.add(new THREE.Mesh(sg, strap));
  g.userData.draw = (o) => { drawWatchFace(cv.getContext('2d'), cv.width, cv.height, o); tex.needsUpdate = true; };
  g.userData.draw({});
  return g;
}

/** soft lantern look: warm bright centre, deeper rim */
const glowBall = (c, stripes = 0) => new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color(c) }, k: { value: 1 }, s: { value: stripes } }, vertexShader: 'varying vec3 n,v; varying float y; void main(){ y=position.y; vec4 m=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=normalize(-m.xyz); gl_Position=projectionMatrix*m; }',
  fragmentShader: 'varying vec3 n,v; varying float y; uniform vec3 c; uniform float k,s; void main(){ float f=clamp(dot(normalize(n),normalize(v)),0.,1.); vec3 o=c*(.45+.5*f)+vec3(1.,.62,.16)*pow(f,3.)*.5; o+=s*vec3(.5,.55,.12)*smoothstep(.016,.007,abs(abs(y)-.095)); gl_FragColor=vec4(o*k,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });

export function makeGlimo() {
  const root = new THREE.Group(), g = new THREE.Group(); root.add(g);
  const phys = (o) => new THREE.MeshPhysicalMaterial({ roughness: 0.36, clearcoat: 0.55, clearcoatRoughness: 0.3, ...o });
  const body = phys({ color: '#352770' }), face = phys({ color: '#a493dc', roughness: 0.5, clearcoat: 0.25 });
  const sph = (r, m, x, y, z, sx = 1, sy = 1, sz = 1, p = g) => { const k = add(p, new THREE.SphereGeometry(r, r > 0.4 ? 72 : 32, r > 0.4 ? 54 : 24), m, x, y, z); k.scale.set(sx, sy, sz); return k; };
  sph(0.44, body, 0, 0.5, 0, 0.98, 1.05, 0.88);
  const tummy = sph(0.29, glowBall('#FF8A14', 1), 0, 0.5, 0.17, 0.95, 1.05, 0.86);
  const head = new THREE.Group(); head.position.y = 1.28; g.add(head);
  sph(0.58, body, 0, 0, 0, 1.1, 0.96, 0.98, head);
  sph(0.53, face, 0, -0.045, 0.115, 1.0, 0.8, 0.98, head);
  const white = new THREE.MeshBasicMaterial({ color: '#ffffff' }), dark = phys({ color: '#120a26', roughness: 0.2 }), blush = new THREE.MeshStandardMaterial({ color: '#d8559c', roughness: 0.7 });
  const eyes = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(s * 0.215, 0.02, 0.585); e.rotation.y = s * 0.38; head.add(e); eyes.push(e);
    sph(0.088, dark, 0, 0, 0, 0.88, 1.35, 0.3, e); sph(0.03, white, -0.022, 0.05, 0.02, 1, 1.15, 0.4, e); sph(0.015, white, 0.02, -0.048, 0.022, 1, 1, 0.4, e);
    const bl = sph(0.062, blush, s * 0.365, -0.165, 0.468, 1.05, 0.8, 0.3, head); bl.rotation.y = s * 0.72;
    const crv = new THREE.CatmullRomCurve3([[s * 0.2, 0.48, 0], [s * 0.27, 0.66, 0.02], [s * 0.4, 0.8, 0.06]].map((v) => new THREE.Vector3(...v)));
    head.add(new THREE.Mesh(new THREE.TubeGeometry(crv, 16, 0.05, 12), body)); sph(0.115, glowBall('#FF9A1F'), s * 0.43, 0.85, 0.06, 1, 1, 1, head);
    sph(0.19, body, s * 0.23, 0.11, 0.08, 1.05, 0.78, 1.15);
  }
  const sm = add(head, new THREE.TorusGeometry(0.105, 0.016, 8, 28, Math.PI * 0.72), dark, 0, -0.1, 0.622); sm.rotation.set(0.14, 0, Math.PI * 1.14);
  const wm = phys({ color: '#38c8f5', emissive: '#3a5cff', emissiveIntensity: 0.55, roughness: 0.22, transparent: true, opacity: 0.86, side: THREE.DoubleSide });
  const wings = [-1, 1].map((s) => { const w = new THREE.Group(); w.position.set(s * 0.2, 0.75, -0.3); g.add(w); const a = sph(0.42, wm, s * 0.42, 0.2, 0, 1, 0.7, 0.16, w); a.rotation.z = s * 0.6; const b = sph(0.27, wm, s * 0.34, -0.2, 0.02, 1, 0.72, 0.18, w); b.rotation.z = -s * 0.35; return w; });
  const armL = new THREE.Group(); armL.position.set(0.36, 0.72, 0.05); g.add(armL); const al = add(armL, new THREE.CapsuleGeometry(0.115, 0.22, 6, 16), body, 0.14, -0.03, 0.03); al.rotation.z = 1.4; sph(0.165, body, 0.34, 0.0, 0.05, 1, 0.95, 0.95, armL); const th = add(armL, new THREE.CapsuleGeometry(0.05, 0.1, 6, 12), body, 0.27, 0.15, 0.08); th.rotation.z = 0.25;
  const arm = new THREE.Group(); arm.position.set(-0.36, 0.7, 0.08); g.add(arm); const ar = add(arm, new THREE.CapsuleGeometry(0.115, 0.24, 6, 16), body, -0.14, 0.05, 0.04); ar.rotation.z = 1.25; // its right hand
  const st = makeController(); st.scale.set(0.62, 0.42, 0.62); st.position.set(-0.33, -0.12, 0.12); st.rotation.z = 0.12; arm.add(st); sph(0.17, body, -0.35, 0.12, 0.12, 1, 0.92, 1, arm);
  let cheer = 0, blinkT = 2, look = 0;
  root.userData = {
    cheer() { cheer = 1; },
    update(dt, t, beat, calm) {
      const k = calm ? 0.45 : 1, b = Math.abs(Math.sin(beat * Math.PI / 2)); cheer = Math.max(0, cheer - dt * 0.9);
      g.position.y = Math.sin(t * 1.4) * 0.06 + b * 0.07 * k + Math.sin(cheer * Math.PI) * 0.28; g.rotation.z = Math.sin(beat * Math.PI) * 0.055 * k;
      head.rotation.z = -Math.sin(beat * Math.PI) * 0.07 * k; look += (Math.sin(t * 0.43) * 0.16 - look) * dt; head.rotation.y = look;
      arm.rotation.z = Math.sin(beat * Math.PI) * 0.24 * k - 0.05 - cheer * 0.25; armL.rotation.z = cheer * 1.6 + Math.sin(beat * Math.PI) * 0.12;
      wings.forEach((w, i) => { w.rotation.y = (i ? 1 : -1) * (0.3 + Math.sin(t * 9) * 0.14 * k); });
      blinkT -= dt; if (blinkT < 0) blinkT = 2.8 + Math.sin(t * 7) * 1.2; const bl = blinkT < 0.13 ? 0.12 : 1; eyes.forEach((e) => { e.scale.y += (bl - e.scale.y) * Math.min(1, dt * 30); });
      tummy.material.uniforms.k.value = 1.05 + 0.1 * Math.cos(beat * Math.PI * 2) * k;
    },
  };
  return root;
}

/** Glimo from 3d/export/glimo.glb (nodes: body, head, face, eyes, antenna_balls, stick, tummy, wing_left, wing_right). */
export function glimoFromGLB(src) {
  const root = new THREE.Group(), g = new THREE.Group(); root.add(g); src.updateMatrixWorld(true);
  const GLOW = { ant_glow: 0.8, tube: 0.9, cyan_glow: 1, glimo_tummy: 0.7, wing: 0.45 }; // the export marks every material as fully emissive; only these really glow
  src.traverse((o) => { if (o.isMesh) { o.material.emissiveIntensity = GLOW[o.material.name] ?? 0; o.material.envMapIntensity = 1; if (o.material.name === 'glimo_face') o.material.color.multiplyScalar(0.62); } });
  const box = new THREE.Box3().setFromObject(src.getObjectByName('body')), hb = new THREE.Box3().setFromObject(src.getObjectByName('head')), k = 1.9 / (hb.max.y - box.min.y);
  const base = new THREE.Matrix4().makeScale(k, k, k).multiply(new THREE.Matrix4().makeTranslation(0, -box.min.y, 0));
  const wingY = new THREE.Box3().setFromObject(src.getObjectByName('wing_left')).getCenter(new THREE.Vector3());
  const part = (names, pivot) => { // reparent under a pivot (model space) so it can rotate
    const p = new THREE.Group(); p.position.copy(pivot).applyMatrix4(base); g.add(p); p.updateMatrix(); const inv = p.matrix.clone().invert().multiply(base);
    for (const n of names) { const o = src.getObjectByName(n); if (!o) throw new Error('missing node ' + n); const m = inv.clone().multiply(o.matrixWorld); o.removeFromParent(); p.add(o); m.decompose(o.position, o.quaternion, o.scale); } return p; };
  const sb = new THREE.Box3().setFromObject(src.getObjectByName('stick')), sc = sb.getCenter(new THREE.Vector3());
  part(['body', 'tummy'], new THREE.Vector3());
  const stick = part(['stick'], new THREE.Vector3(sc.x, sb.min.y + (sb.max.y - sb.min.y) * 0.2, sc.z));
  const head = part(['head', 'face', 'eyes', 'antenna_balls'], new THREE.Vector3(0, hb.min.y, 0));
  const wings = [part(['wing_right'], new THREE.Vector3(0, wingY.y, wingY.z)), part(['wing_left'], new THREE.Vector3(0, wingY.y, wingY.z))];
  let cheer = 0, look = 0;
  root.userData = { cheer() { cheer = 1; }, update(dt, t, beat, calm) {
    const q = calm ? 0.45 : 1, b = Math.abs(Math.sin(beat * Math.PI / 2)); cheer = Math.max(0, cheer - dt * 0.9);
    g.position.y = Math.sin(t * 1.4) * 0.05 + b * 0.07 * q + Math.sin(cheer * Math.PI) * 0.28; g.rotation.z = Math.sin(beat * Math.PI) * 0.07 * q;
    head.rotation.z = -Math.sin(beat * Math.PI) * 0.08 * q; look += (Math.sin(t * 0.43) * 0.14 - look) * dt; head.rotation.y = look;
    stick.rotation.z = Math.sin(beat * Math.PI) * 0.16 * q; wings.forEach((w, i) => { w.rotation.y = (i ? 1 : -1) * (0.1 + Math.sin(t * 9) * 0.12 * q); });
  } };
  return root;
}
