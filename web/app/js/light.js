// One living light behind the app, and the glass that bends it. The glass panels are known to the shader as
// rounded rectangles, so refraction, dispersion and rim light are computed from the same light, on every browser.
const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const N = 10;
const FS = `precision highp float;
uniform vec3 uPt;uniform vec4 uW[3];uniform vec2 uRes,uPos,uTilt;uniform float uDpr,uT,uAng,uSolid,uAmp,uTop,uBot,uWide;uniform vec3 uA,uB,uC;uniform vec4 uR[${N}];uniform vec2 uQ[${N}];
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<3;i++){s+=a*ns(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
vec3 grad(float y){y=clamp(y,0.,1.);return y<.5?mix(uA,uB,smoothstep(0.,.5,y)):mix(uB,uC,smoothstep(.5,1.,y));}
vec3 light(vec2 p,float soft,float disp){
  vec2 q=p-uPos;float c=cos(uAng),s=sin(uAng);q=mat2(c,-s,s,c)*q;
  float n=fb(q*1.15+vec2(uT*.021,-uT*.03)),m=fb(q*2.1+vec2(n*1.6-uT*.018,uT*.026));
  float x=q.x+(n-.44)*1.05,y=q.y+(m-.44)*.5;vec3 col=vec3(0.);
  for(int k=0;k<3;k++){float f=float(k);
    float d=x-(f-1.)*.27-.15*sin(y*2.1+f*2.3+uT*.07);
    float edge=mix(.028,.15,soft);
    float I=smoothstep(-edge,edge*.35,d)*exp(-max(d,0.)*mix(5.2,3.9,soft));
    I*=1.+(1.-soft)*.5*(ns(vec2(d*26.+f*7.,y*1.3+uT*.05))-.5);
    col+=grad(.5-y*.62+f*.09-.06+disp)*I*(1.-.2*f);}
  float env=exp(-dot(q*vec2(1.15,.72),q*vec2(1.15,.72))*uWide);
  col=col*env*1.25+grad(.5-q.y*.5)*.16*exp(-dot(q,q)*.9);
  return col*uAmp;}
float sdb(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
void main(){
  vec2 px=vec2(gl_FragCoord.x,uRes.y*uDpr-gl_FragCoord.y)/uDpr;
  float g=0.,bev=0.,rim=0.,sh=0.;vec2 off=vec2(0.),nn=vec2(0.);
  for(int i=0;i<${N};i++){vec4 r=uR[i];if(r.z<1.)continue;vec2 c=r.xy+r.zw*.5,b=r.zw*.5;float rad=min(uQ[i].x,min(b.x,b.y));float d=sdb(px-c,b,rad);float o=uQ[i].y*smoothstep(uTop-26.,uTop+4.,px.y)*smoothstep(uBot,uBot-46.,px.y);
    if(d<0.){vec2 e=vec2(1.,0.);vec2 nrm=normalize(vec2(sdb(px-c+e.xy,b,rad)-d,sdb(px-c+e.yx,b,rad)-d)+1e-4);
      float t=1.-clamp(-d/24.,0.,1.);t=t*t;off+=nrm*t*46.*o;off-=(px-c)*.10*o;g=max(g,o);bev=max(bev,t*o);nn=nrm;rim=max(rim,smoothstep(-2.2,-.4,d)*o);}
    else sh=max(sh,exp(-max(sdb(px-c-vec2(0,12),b,rad),0.)/22.)*o);}
  // liquid ripples: a ring that travels out from a touch and bends the light, mostly inside the glass
  float crest=0.;
  for(int i=0;i<3;i++){vec4 w=uW[i];if(w.w<.01)continue;vec2 q=px-w.xy;float d=length(q)+.01,R=w.z*430.,e=exp(-pow((d-R)/30.,2.))*w.w*exp(-w.z*2.6);off+=q/d*sin((d-R)*.12)*e*30.*mix(.35,1.,g);crest+=e*g;}
  float near=uPt.z*exp(-dot(px-uPt.xy,px-uPt.xy)/26000.);
  vec2 u=(px+off)/uRes.x;
  vec3 bg=vec3(.039,.027,.094)+vec3(.018,.012,.05)*(1.-px.y/uRes.y);
  vec3 col=light(u,g,bev*.16);
  col=1.-exp(-col*1.15);
  vec3 outc=bg+col*mix(1.,.80,g);
  outc=mix(outc,outc*.94+vec3(.045,.038,.085),g);
  outc+=grad(.5+.5*sin(px.x*.012+px.y*.008))*(near*.10*g+crest*.16);
  // luminance ceiling: keeps text at 4.5:1 or better wherever the light drifts
  float L=dot(pow(outc,vec3(2.2)),vec3(.2126,.7152,.0722));outc*=pow(min(1.,mix(.112,.080,g)/max(L,1e-4)),.4545);
  outc*=1.-.42*sh*(1.-g);
  if(g>0.){vec2 dl=normalize(uPos*uRes.x+uTilt*40.-px);float fac=pow(max(dot(nn,dl),0.),2.);
    outc+=(col*.9+vec3(.10,.10,.16))*bev*(.18+.75*fac)*g*.55;
    outc+=(col*1.6+vec3(.16,.16,.22))*rim*(.25+1.1*fac)*.6;
    outc+=mix(uA,uC,.5+.5*sin(px.x*.02))*rim*near*.9;}
  outc=mix(outc,vec3(.090,.071,.180),g*uSolid);
  outc+=(h(px*uDpr+fract(uT)*0.)-.5)*(.012+.014*g);
  gl_FragColor=vec4(outc,1.);}`;

export class Light {
  constructor(canvas, app) {
    this.c = canvas; this.app = app; this.ok = false; this.q = 2; this.t = 40;
    this.pos = [.5, .7]; this.to = [.5, .7]; this.ang = .5; this.angTo = .5; this.amp = 1; this.ampTo = 1; this.wide = 1.3; this.wideTo = 1.3;
    this.col = [[.31, .89, 1], [.486, .361, 1], [1, .31, .64]]; this.tilt = [0, 0]; this.solid = 0; this.speed = 1; this.pt = [0, 0, 0]; this.ptTo = 0; this.waves = [];
    this.init(); canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.ok = false; app.classList.add('nogl'); });
    canvas.addEventListener('webglcontextrestored', () => this.init());
  }
  init() {
    const gl = this.gl = this.c.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
    if (!gl || new URLSearchParams(location.search).has('nogl')) { this.app.classList.add('nogl'); return; }
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    try {
      const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p); gl.useProgram(p);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(p, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(p, 'p'), 2, gl.FLOAT, false, 0, 0);
      this.u = {}; for (const n of ['uRes', 'uPos', 'uTilt', 'uDpr', 'uT', 'uAng', 'uSolid', 'uAmp', 'uTop', 'uBot', 'uWide', 'uA', 'uB', 'uC', 'uR', 'uQ', 'uPt', 'uW']) this.u[n] = gl.getUniformLocation(p, n);
      this.ok = true; this.app.classList.remove('nogl'); this.size();
    } catch (e) { console.warn('Light shader unavailable, using the still background.', e.message); this.app.classList.add('nogl'); }
  }
  size() { this.dpr = Math.min(devicePixelRatio || 1, [.6, 1, 1.5][this.q]); this.w = this.app.clientWidth; this.h = this.app.clientHeight; this.c.width = this.w * this.dpr; this.c.height = this.h * this.dpr; this.gl?.viewport(0, 0, this.c.width, this.c.height); }
  ripple(x, y, s = 1) { this.waves.unshift([x, y, 0, s]); this.waves.length = Math.min(3, this.waves.length); }
  go(x, y, ang, amp = 1, wide = 1.3) { this.to = [x, y]; this.angTo = ang; this.ampTo = amp; this.wideTo = wide; }
  draw(dt, panels) {
    if (!this.ok) return; const gl = this.gl, u = this.u, k = 1 - Math.exp(-dt * 2.1);
    this.t += dt * this.speed;
    for (let i = 0; i < 2; i++) this.pos[i] += (this.to[i] - this.pos[i]) * k;
    this.ang += (this.angTo - this.ang) * k; this.amp += (this.ampTo - this.amp) * k; this.wide += (this.wideTo - this.wide) * k;
    const R = new Float32Array(N * 4), Qd = new Float32Array(N * 2); panels.slice(0, N).forEach((p, i) => { R.set(p.r, i * 4); Qd.set([p.rad, p.o], i * 2); });
    gl.uniform2f(u.uRes, this.w, this.h); gl.uniform2f(u.uPos, this.pos[0] + this.tilt[0] * .03, this.pos[1] + this.tilt[1] * .03); gl.uniform2f(u.uTilt, ...this.tilt); gl.uniform1f(u.uDpr, this.dpr); gl.uniform1f(u.uT, this.t);
    gl.uniform1f(u.uAng, this.ang); gl.uniform1f(u.uSolid, this.solid); gl.uniform1f(u.uAmp, this.amp); gl.uniform1f(u.uTop, this.top ?? 64); gl.uniform1f(u.uBot, this.bot ?? this.h - 24); gl.uniform1f(u.uWide, this.wide);
    this.pt[2] += (this.ptTo - this.pt[2]) * (1 - Math.exp(-dt * 5)); const Wv = new Float32Array(12); this.waves = this.waves.filter((w) => (w[2] += dt) < 1.4); this.waves.forEach((w, i) => Wv.set(w, i * 4)); gl.uniform3fv(u.uPt, this.pt); gl.uniform4fv(u.uW, Wv);
    gl.uniform3fv(u.uA, this.col[0]); gl.uniform3fv(u.uB, this.col[1]); gl.uniform3fv(u.uC, this.col[2]); gl.uniform4fv(u.uR, R); gl.uniform2fv(u.uQ, Qd); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

// Chromium only: a displacement map for the floating bar, so content that scrolls beneath it bends at the edge.
export function lensFilter(el, defs) {
  const chromium = navigator.userAgentData?.brands?.some((b) => /Chromium/.test(b.brand)); if (!chromium) return false;
  const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight), c = document.createElement('canvas'); if (!w) return false; c.width = w; c.height = h;
  const x = c.getContext('2d'), d = x.createImageData(w, h), r = 32, top = +el.dataset.lift || 0;
  const sd = (px, py) => { const qx = Math.abs(px - w / 2) - w / 2 + r, hy = (h - top) / 2, qy = Math.abs(py - top - hy) - hy + r; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r; };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const s = sd(i, j), t = Math.max(0, 1 - Math.max(0, -s) / 20) ** 2, nx = sd(i + 1, j) - s, ny = sd(i, j + 1) - s, k = (j * w + i) * 4;
    d.data[k] = 128 - nx * t * 127; d.data[k + 1] = 128 - ny * t * 127; d.data[k + 2] = 128; d.data[k + 3] = 255;
  }
  x.putImageData(d, 0, 0); document.getElementById('lens')?.remove();
  defs.insertAdjacentHTML('beforeend', `<filter id="lens" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feImage href="${c.toDataURL()}" x="0" y="0" width="${w}" height="${h}" result="m"/><feGaussianBlur in="SourceGraphic" stdDeviation="7" result="b"/><feDisplacementMap in="b" in2="m" scale="38" xChannelSelector="R" yChannelSelector="G"/></filter>`);
  return true;
}
