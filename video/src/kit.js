// Film kit: the website's ocean world with a free camera, UI planes in 3D space, and real motion blur (sub-frame accumulation in linear light).
import * as THREE from 'three';
import {createWorld} from './w/js/world.js';
export {THREE};
// the films never show the inside of the product: every internal group is removed from both controllers before each frame
const closed=h=>o=>{for(const s of[o.stick,o.stick2])for(const i of[1,4,5,6])s.children[i].visible=false;if(h)h(o)};
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),P=(t,a,b)=>clamp((t-a)/(b-a)),mix=(a,b,k)=>a+(b-a)*k,mix3=(a,b,k)=>a.map((v,i)=>mix(v,b[i],k)),lmix=(a,b,k)=>Math.exp(mix(Math.log(a),Math.log(b),k));
export const E={io:x=>x<.5?4*x*x*x:1-(-2*x+2)**3/2,o:x=>1-(1-x)**3,o5:x=>1-(1-x)**5,i:x=>x**3,i2:x=>x*x,s:x=>x*x*(3-2*x),ss:x=>x*x*x*(x*(x*6-15)+10),
  back:x=>1+1.9*(x-1)**3+.9*(x-1)**2,  // lands with a small overshoot
  crash:x=>{const e=x<=0?0:x>=1?1:2**(7*(x-1));return (e-2**-7)/(1-2**-7)*(x<1?1:1)}};
export const D=(a,b)=>a.map((v,i)=>v-b[i]);
// camera at distance d from target along direction dir
export const orbit=(T,dir,d,o={})=>{const l=Math.hypot(...dir);return{p:T.map((v,i)=>v+dir[i]/l*d),t:T,...o}};
export function accumulator(canvas,W,H){
  canvas.width=W;canvas.height=H;const g=canvas.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true,alpha:false});g.getExtension('EXT_color_buffer_float');g.getExtension('EXT_float_blend');
  const sh=(t,s)=>{const o=g.createShader(t);g.shaderSource(o,s);g.compileShader(o);if(!g.getShaderParameter(o,g.COMPILE_STATUS))throw g.getShaderInfoLog(o);return o},pr=f=>{const p=g.createProgram();g.attachShader(p,sh(g.VERTEX_SHADER,`#version 300 es
  out vec2 u;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);u=p*.5+.5;gl_Position=vec4(p,0.,1.);}`));g.attachShader(p,sh(g.FRAGMENT_SHADER,f));g.linkProgram(p);return p};
  const A=pr(`#version 300 es
  precision highp float;uniform sampler2D s;uniform float w;in vec2 u;out vec4 o;void main(){o=vec4(pow(texture(s,u).rgb,vec3(2.2))*w,1.);}`),B=pr(`#version 300 es
  precision highp float;uniform sampler2D s;in vec2 u;out vec4 o;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}void main(){o=vec4(pow(max(texture(s,u).rgb,0.),vec3(1./2.2))+(h(gl_FragCoord.xy)-.5)/255.,1.);}`);
  const tx=()=>{const t=g.createTexture();g.bindTexture(g.TEXTURE_2D,t);for(const[k,v]of[[g.TEXTURE_MIN_FILTER,g.LINEAR],[g.TEXTURE_MAG_FILTER,g.LINEAR],[g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE]])g.texParameteri(g.TEXTURE_2D,k,v);return t};
  const src=tx(),acc=tx();g.texImage2D(g.TEXTURE_2D,0,g.RGBA32F,W,H,0,g.RGBA,g.FLOAT,null);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.NEAREST);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.NEAREST);const fb=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,fb);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,acc,0);g.bindVertexArray(g.createVertexArray());g.viewport(0,0,W,H);
  return{begin(){g.bindFramebuffer(g.FRAMEBUFFER,fb);g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT)},
    add(c,w){g.bindTexture(g.TEXTURE_2D,src);g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,true);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,c);g.bindFramebuffer(g.FRAMEBUFFER,fb);g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE);g.useProgram(A);g.uniform1f(g.getUniformLocation(A,'w'),w);g.drawArrays(g.TRIANGLES,0,3);g.disable(g.BLEND)},
    end(){g.bindFramebuffer(g.FRAMEBUFFER,null);g.bindTexture(g.TEXTURE_2D,acc);g.useProgram(B);g.drawArrays(g.TRIANGLES,0,3);g.finish()}};
}
export function plane(w,h,r=.0,border=0){
  const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,uniforms:{s:{value:null},z:{value:new THREE.Vector2(w,h)},r:{value:r},b:{value:border},a:{value:1},g:{value:1}},vertexShader:`varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`uniform sampler2D s;uniform vec2 z;uniform float r,b,a,g;varying vec2 u;void main(){vec2 p=(u-.5)*z,q=abs(p)-z*.5+r;float d=length(max(q,0.))+min(max(q.x,q.y),0.)-r;float w=fwidth(d);float A=1.-smoothstep(-w,0.,d);vec2 v=b>0.?p/(z-2.*b)+.5:u;vec3 c=texture2D(s,v).rgb*g;float i=smoothstep(-b-w,-b,d)*step(.0001,b);c=mix(c,vec3(.17,.14,.33),i);gl_FragColor=vec4(c,A*a);}`}));
  m.visible=false;return m;
}
const loader=new THREE.TextureLoader();
export async function tex(url){const t=await loader.loadAsync(url);t.colorSpace=THREE.NoColorSpace;t.anisotropy=16;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;return t}
// footage texture fed by a captured image sequence
export function footage(dir){const t=new THREE.Texture();t.colorSpace=THREE.NoColorSpace;t.anisotropy=16;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;let cur=-1;
  return{t,async at(n){n=Math.max(1,Math.floor(n)+1);if(n===cur)return;cur=n;const i=new Image();i.src=`assets/foot/${dir}/${String(n).padStart(4,'0')}.jpg`;await i.decode();t.image=i;t.needsUpdate=true}}}
export async function film(canvas,W,H,pr=1.25){
  const src=document.createElement('canvas'),opt={capture:true,tier:3,pr,ui:new THREE.Scene(),ov:{},pulse:1};const world=await createWorld(src,opt);world.resize(W,H);const acc=accumulator(canvas,W,H);
  let quick=false;
  return{opt,world,ui:opt.ui,set quick(v){quick=v},
    // dissolve between two shots in linear light: k = share of B
    async mixed(t,A,B,k){acc.begin();for(const[f,w]of[[A,1-k],[B,k]])if(w>0){const q=f(t);opt.ov={...q.ov,explode:0};opt.pulse=q.pulse??1;opt.hook=closed(q.hook);opt.after=q.after;opt.cam=q.cam;world.X.hr=q.hr??96;world.X.message=-1;world.update(q.u,t+20,q.bp??t*1.4,0);world.draw();acc.add(src,w)}acc.end()},
    // shot(tt) returns {u,ov,bp,pulse,cam,hook,after}; K sub-frames over a 180-degree shutter
    async render(t,shot,K=1,shutter=.6){if(quick)K=Math.min(K,2);acc.begin();for(let k=0;k<K;k++){const tt=t+(K>1?shutter*(k/(K-1)-.5)/30:0),q=shot(tt);opt.ov={...q.ov,explode:0};opt.pulse=q.pulse??1;opt.hook=closed(q.hook);opt.after=q.after;opt.cam=q.cam;world.X.hr=q.hr??96;world.X.message=-1;world.update(q.u,tt+20,q.bp??tt*1.4,0);world.draw();acc.add(src,1/K)}acc.end()}};
}
