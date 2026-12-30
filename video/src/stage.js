// Renderer, floor, backdrop, fireflies, bloom and grade. Everything is a pure function of time.
import * as THREE from 'three';
import { EffectComposer } from './vendor/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from './vendor/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from './vendor/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from './vendor/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from './vendor/jsm/postprocessing/ShaderPass.js';
import { Reflector } from './vendor/jsm/objects/Reflector.js';
import { makeStick,makeDock,makeWatch,makeTrail,envMap } from './device.js';
export function makeStage(canvas,W,H,{warm=0,bloom=.34}={}){
  const r=new THREE.WebGLRenderer({canvas,antialias:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});r.setSize(W,H,false);r.toneMapping=THREE.ACESFilmicToneMapping;r.toneMappingExposure=1.12;
  const s=new THREE.Scene(),cam=new THREE.PerspectiveCamera(30,W/H,.05,60);s.environment=envMap(r,{warm});s.environmentIntensity=warm?.9:.95;
  const bgU={a:{value:new THREE.Color(warm?'#33244f':'#0d0b17')},b:{value:new THREE.Color(warm?'#a8648c':'#3a2f63')},c:{value:new THREE.Vector2(.5,.52)},k:{value:1},w:{value:warm}};
  const bg=new THREE.Mesh(new THREE.SphereGeometry(30,32,16),new THREE.ShaderMaterial({uniforms:bgU,side:1,depthWrite:false,vertexShader:`varying vec4 p;void main(){p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p;}`,
    fragmentShader:`uniform vec3 a,b;uniform vec2 c;uniform float k,w;varying vec4 p;void main(){vec2 u=p.xy/p.w*.5+.5;float d=length((u-c)*vec2(1.5,1.));vec3 o=mix(b*k,a,smoothstep(0.,.95,d));if(w>.5)o+=vec3(.55,.24,.12)*.55*exp(-pow((u.y-c.y+.18)*4.2,2.))*k;gl_FragColor=vec4(o,1.);}`}));s.add(bg);
  const fU={gA:{value:new THREE.Vector4(0,0,1,1)},gB:{value:new THREE.Vector4(9,9,1,0)},cA:{value:new THREE.Color('#6a60e0')},cB:{value:new THREE.Color('#ff63b0')},base:{value:new THREE.Color(warm?'#3a2a50':'#0b0a14')},far:{value:new THREE.Color(warm?'#6d4668':'#17142a')},rk:{value:.5},sh:{value:new THREE.Vector4(9,9,9,9)}};
  const floor=new Reflector(new THREE.PlaneGeometry(40,40),{textureWidth:W/2,textureHeight:H/2,multisample:0,shader:{name:'F',uniforms:{color:{value:null},tDiffuse:{value:null},textureMatrix:{value:null},...fU},
    vertexShader:`uniform mat4 textureMatrix;varying vec4 u;varying vec3 w;void main(){u=textureMatrix*vec4(position,1.);w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform sampler2D tDiffuse;uniform vec4 gA,gB,sh;uniform vec3 cA,cB,base,far;uniform float rk;varying vec4 u;varying vec3 w;
    void main(){vec2 q=u.xy/u.w;float jr=fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.5)-.5;q+=vec2(jr*.0035,(fract(jr*91.7)-.5)*.0085);vec3 c=vec3(0.);float n=0.;for(int i=-4;i<=4;i++)for(int j=-6;j<=6;j++){vec2 o=vec2(float(i)*.0035,float(j)*.0085);float g=exp(-float(i*i)*.12-float(j*j)*.07);c+=min(texture2D(tDiffuse,q+o).rgb,vec3(2.))*g;n+=g;}c/=n;
    float dA=length((w.xz-gA.xy)/gA.z),dB=length((w.xz-gB.xy)/gB.z),dist=length(w.xz);
    vec3 o=mix(base,far,smoothstep(1.,14.,dist))+cA*gA.w*.13/(1.+dA*dA*3.)+cB*gB.w*.1/(1.+dB*dB*3.);
    o*=1.-.75*exp(-pow(length(w.xz-sh.xy)*2.2,2.))-.55*exp(-pow(length(w.xz-sh.zw)*2.4,2.));
    gl_FragColor=vec4(o+c*rk,1.);}`}});
  Object.keys(fU).forEach(k=>fU[k]=floor.material.uniforms[k]);floor.rotation.x=-Math.PI/2;s.add(floor);
  const n=260,g=new THREE.BufferGeometry(),P=new Float32Array(n*3),S=new Float32Array(n*2);let sd=7;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;
  for(let i=0;i<n;i++){P[i*3]=(rnd()-.5)*16;P[i*3+1]=rnd()*6;P[i*3+2]=-rnd()*10+2.5;S[i*2]=rnd();S[i*2+1]=rnd()}g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('s',new THREE.BufferAttribute(S,2));
  const pU={t:{value:0},k:{value:1},px:{value:H/1080}};const pts=new THREE.Points(g,new THREE.ShaderMaterial({uniforms:pU,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,vertexShader:`attribute vec2 s;uniform float t,px;varying vec2 q;void main(){q=s;vec3 p=position;p.x+=sin(t*.35+s.x*40.)*.35;p.y+=sin(t*.28+s.y*50.)*.3;p.z+=cos(t*.3+s.x*30.)*.3;vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=px*(10.+46.*s.x*s.x)/max(.6,-m.z)*2.2;}`,
    fragmentShader:`uniform float k,t;varying vec2 q;void main(){float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.0,d);a=a*a*(.10+.10*sin(t*1.1+q.y*30.));vec3 c=q.y<.4?vec3(1.,.62,.2):q.y<.7?vec3(.55,.4,1.):vec3(.3,.8,1.);gl_FragColor=vec4(c*a*k*1.6,1.);}`}));pts.frustumCulled=false;s.add(pts);
  const key=new THREE.DirectionalLight(warm?'#ffe2c4':'#aab4ff',warm?1.6:.75);key.position.set(-3,5,4);s.add(key);const rim=new THREE.DirectionalLight('#ff78c4',warm?.9:.8);rim.position.set(4,3,-4);s.add(rim);
  const stick=makeStick(),dock=makeDock(),watch=makeWatch(),trail=makeTrail();s.add(stick,dock,watch,trail);
  const rt=new THREE.WebGLRenderTarget(W,H,{type:THREE.HalfFloatType,samples:4});const comp=new EffectComposer(r,rt);comp.addPass(new RenderPass(s,cam));const bl=new UnrealBloomPass(new THREE.Vector2(W/2,H/2),bloom,.7,.8);comp.addPass(bl);comp.addPass(new OutputPass());
  const fin=new ShaderPass({uniforms:{tDiffuse:{value:null},t:{value:0},vig:{value:warm?.18:.42},fade:{value:1}},vertexShader:`varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`uniform sampler2D tDiffuse;uniform float t,vig,fade;varying vec2 u;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+t*3.7)*43758.5453);}void main(){vec3 c=texture2D(tDiffuse,u).rgb;vec2 d=u-.5;c*=1.-vig*smoothstep(.25,.85,length(d*vec2(1.15,1.)));c*=fade;c+=(h(gl_FragCoord.xy)-.5)*.016;gl_FragColor=vec4(c,1.);}`});comp.addPass(fin);
  const S0={r,s,cam,bg,bgU,floor,fU,pts,pU,stick,dock,watch,trail,bl,fin,THREE,key,rim,
    look(px,py,pz,tx,ty,tz,fov=30,roll=0){cam.position.set(px,py,pz);cam.fov=fov;cam.up.set(Math.sin(roll),Math.cos(roll),0);cam.lookAt(tx,ty,tz);cam.updateProjectionMatrix()},
    reset(){for(const o of[stick,dock,watch,trail]){o.visible=false;o.position.set(0,0,0);o.rotation.set(0,0,0);o.scale.setScalar(1)}floor.visible=true;pts.visible=true;stick.userData.explode(0);stick.rotation.order='XYZ';stick.userData.setLight(1);stick.userData.setSys(1,1);stick.userData.btn.position.z=.2;key.intensity=warm?1.6:.75;rim.intensity=warm?.9:.8;fU.sh.value.set(99,99,99,99);fU.gB.value.w=0;fU.gA.value.set(0,0,1,1);fU.rk.value=.5;bgU.k.value=1;bgU.c.value.set(.5,.52);bl.strength=bloom;fin.uniforms.fade.value=1;pU.k.value=1;cam.up.set(0,1,0);s.environmentIntensity=warm?.9:.95;S0.extra.forEach(o=>o.visible=false)},extra:[],
    project(o,x,y,z){const v=new THREE.Vector3(x,y,z);o.updateWorldMatrix(true,false);v.applyMatrix4(o.matrixWorld);cam.updateMatrixWorld();v.project(cam);return[(v.x*.5+.5)*W,(-v.y*.5+.5)*H]},
    render(t){pU.t.value=t;fin.uniforms.t.value=(t*30)%97;comp.render()}};
  return S0;
}
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), P=(t,a,b)=>clamp((t-a)/(b-a)), mix=(a,b,k)=>a+(b-a)*k;
export const E={io:x=>x<.5?4*x*x*x:1-(-2*x+2)**3/2,o:x=>1-(1-x)**3,o5:x=>1-(1-x)**5,i:x=>x**3,s:x=>x*x*(3-2*x),back:x=>1+2.2*(x-1)**3+1.2*(x-1)**2,expo:x=>x>=1?1:1-2**(-10*x)};
