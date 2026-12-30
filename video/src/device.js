// GlowMotion devices built from the SPEC v2 dimensions. 1 unit = 100 mm.
import * as THREE from 'three';
import { RoundedBoxGeometry } from './vendor/jsm/geometries/RoundedBoxGeometry.js';
export const C={cyan:'#4FE3FF',violet:'#7C5CFF',magenta:'#FF4FA3',amber:'#FFC24B',ink:'#0A0718'};
const V2=(x,y)=>new THREE.Vector2(x,y);
const lathe=(pts,mat,seg=96)=>{const m=new THREE.Mesh(new THREE.LatheGeometry(pts.map(p=>V2(...p)),seg),mat);return m};
export function envMap(renderer,{warm=0}={}){
  const s=new THREE.Scene(), box=(c,i,x,y,z,w,h)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:new THREE.Color(c).multiplyScalar(i),side:2}));m.position.set(x,y,z);m.lookAt(0,0,0);s.add(m)};
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20,32,16),new THREE.MeshBasicMaterial({color:warm?'#5a4a72':'#17122e',side:1})));
  box(warm?'#fff1dc':'#cfd4ff',warm?7:5,-6,5,4,2.2,7); box(warm?'#ffd2b0':'#9a86ff',warm?4:4.5,7,3,1,1.6,8); box(warm?'#ffffff':'#bfe9ff',warm?4:2.6,0,9,-1,7,2.4); box('#ff7fc0',1.6,4,1,-8,6,3); box('#50d8ff',1.4,-7,-1,-5,4,2);
  const p=new THREE.PMREMGenerator(renderer), t=p.fromScene(s,.025).texture; p.dispose(); return t;
}
const tubeMat=()=>new THREE.ShaderMaterial({uniforms:{fill:{value:1},level:{value:1},pulse:{value:0},h:{value:1.8}},
  vertexShader:`varying vec3 n;varying vec3 v;varying float y;void main(){y=position.y;n=normalize(normalMatrix*normal);vec4 m=modelViewMatrix*vec4(position,1.);v=normalize(-m.xyz);gl_Position=projectionMatrix*m;}`,
  fragmentShader:`uniform float fill,level,pulse,h;varying vec3 n;varying vec3 v;varying float y;
  void main(){float g=clamp(y/h,0.,1.);
   vec3 c1=vec3(.02,.62,1.),c2=vec3(.33,.16,1.),c3=vec3(1.,.07,.62);
   vec3 c=mix(c1,c2,smoothstep(.08,.5,g));c=mix(c,c3,smoothstep(.42,.86,g));
   vec3 N=normalize(n);float f=clamp(dot(N,normalize(v)),0.,1.);
   float core=pow(max(f,.001),2.3); float mid=1.-abs(g-.36)*1.15;
   vec3 col=c*(.62+.42*f); vec3 w=mix(c,vec3(1.),.62);
   col=mix(col,w*1.2,core*clamp(.34+.56*mid,0.,1.));
   float lit=smoothstep(fill+.05,fill-.05,g); 
   col*=mix(.035,1.,lit)*level*(1.+pulse*.28);
   col+=c*.9*exp(-abs(g-fill)*30.)*step(.001,fill)*step(fill,.999);
   float s1=smoothstep(.075,.045,abs(N.x+.52)),s2=smoothstep(.04,.02,abs(N.x-.62)); float ends=smoothstep(.03,.07,g)*smoothstep(.975,.93,g);
   col+=vec3(1.,.96,1.)*(s1*.5+s2*.38)*ends*(.10+.9*lit*level);
   gl_FragColor=vec4(col,1.);}`});
export function makeStick(){
  const g=new THREE.Group(), P={}; const part=n=>{const o=new THREE.Group();g.add(o);P[n]=o;return o};
  const shell=new THREE.MeshPhysicalMaterial({color:'#c9c9d6',roughness:.28,metalness:.02,clearcoat:.8,clearcoatRoughness:.18});
  const rubber=new THREE.MeshPhysicalMaterial({color:'#1d1b25',roughness:.5,sheen:.25,sheenColor:new THREE.Color('#5a5470')});
  const chrome=new THREE.MeshStandardMaterial({color:'#dfe2f2',roughness:.1,metalness:1});
  const cyan=new THREE.MeshBasicMaterial({color:new THREE.Color('#38d9ff').multiplyScalar(1.15)});
  const pink=new THREE.MeshBasicMaterial({color:new THREE.Color('#ff5cc0').multiplyScalar(1.15)});
  // cap
  part('cap').add(lathe([[0,0],[.15,0],[.178,.012],[.19,.04],[.198,.16],[.196,.25],[.188,.268],[0,.268]],shell));
  // grip
  const gp=part('grip'); gp.add(new THREE.Mesh(new THREE.CylinderGeometry(.176,.176,.53,64).translate(0,.53,0),rubber));
  for(let i=0;i<15;i++){const t=new THREE.Mesh(new THREE.TorusGeometry(.177,.0185,12,72).rotateX(Math.PI/2),rubber);t.position.y=.285+i*.0352;gp.add(t)}
  // upper shell
  const up=part('upper'); const q=[[0,.8],[.18,.8],[.194,.812],[.198,.84]];for(let i=0;i<=16;i++){const k=i/16;q.push([.198+.026*k**3.2,.86+.36*k])}q.push([.222,1.238],[.214,1.246],[0,1.246]);up.add(lathe(q,shell));
  const btn=new THREE.Group();btn.position.set(0,1.045,.2);up.add(btn);
  const cyl=(r,h,m,z)=>{const o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,56).rotateX(Math.PI/2),m);o.position.z=z;btn.add(o)};
  btn.add(new THREE.Mesh(new THREE.TorusGeometry(.079,.0095,16,64),chrome));btn.children[0].position.z=.012;cyl(.077,.05,new THREE.MeshPhysicalMaterial({color:'#07070c',roughness:.25,clearcoat:1}),-.012);
  const ic=new THREE.Mesh(new THREE.RingGeometry(.022,.041,48),pink);ic.position.z=.0145;btn.add(ic);
  for(let i=-1;i<2;i++){const l=new THREE.Mesh(new THREE.SphereGeometry(.0125,16,12),cyan);l.position.set(i*.04,.905,Math.sqrt(.198**2-(i*.04)**2));up.add(l)}
  // collar
  const co=part('collar'); co.add(lathe([[.13,1.246],[.212,1.246],[.218,1.254],[.218,1.286],[.21,1.294],[.13,1.294]],cyan));
  const cr=new THREE.Mesh(new THREE.TorusGeometry(.196,.0165,20,96).rotateX(Math.PI/2),chrome);cr.position.y=1.308;co.add(cr);
  const cr2=new THREE.Mesh(new THREE.CylinderGeometry(.19,.19,.02,80),new THREE.MeshStandardMaterial({color:'#20202c',roughness:.3,metalness:.8}));cr2.position.y=1.302;co.add(cr2);
  // tube
  const tb=part('tube'),tm=tubeMat(); const tp=[[.15,0],[.15,1.745]];for(let i=1;i<=8;i++){const a=i/8*Math.PI/2;tp.push([.095+.055*Math.cos(a),1.745+.055*Math.sin(a)])}tp.push([0,1.8]);
  const tube=lathe(tp,tm);tube.position.y=1.3;tb.add(tube);
  // internals (hidden while assembled)
  const inner=new THREE.Group();g.add(inner);const ip=n=>{const o=new THREE.Group();inner.add(o);P[n]=o;return o};
  const pcb=new THREE.MeshStandardMaterial({color:'#2a1f66',roughness:.45,metalness:.25}),can=new THREE.MeshStandardMaterial({color:'#d5d8e4',roughness:.28,metalness:.9}),blk=new THREE.MeshStandardMaterial({color:'#111118',roughness:.4}),gold=new THREE.MeshStandardMaterial({color:'#e7b95a',roughness:.3,metalness:1});
  const bx=(w,h,d,m,x,y,z,o,r=.006)=>{const b=new THREE.Mesh(new RoundedBoxGeometry(w,h,d,3,r),m);b.position.set(x,y,z);o.add(b);return b};
  const led=ip('led');bx(.09,1.66,.012,pcb,0,2.2,0,led);for(let i=0;i<16;i++){const k=i/15,c=new THREE.Color('#2fd8ff').lerp(new THREE.Color('#7C5CFF'),Math.min(1,k*2)).lerp(new THREE.Color('#ff3fb0'),Math.max(0,k*2-1));bx(.05,.05,.02,new THREE.MeshBasicMaterial({color:c.multiplyScalar(1.7)}),0,1.44+k*1.5,.012,led,.004)}
  const bd=ip('board');bx(.27,.46,.018,pcb,0,1.0,0,bd);bx(.17,.2,.03,can,0,1.08,.022,bd);bx(.12,.012,.004,gold,0,1.215,.012,bd,.001);for(let i=0;i<8;i++)bx(.014,.03,.008,gold,-.112+i*.032,.79,.012,bd,.002);
  const im=ip('imu');bx(.13,.13,.014,pcb,0,.62,0,im);bx(.07,.07,.022,blk,0,.62,.016,im);bx(.012,.012,.003,cyan,-.022,.642,.028,im,.001);
  const mo=ip('motor');{const c=new THREE.Mesh(new THREE.CylinderGeometry(.075,.075,.05,48).rotateX(Math.PI/2),can);c.position.y=.5;mo.add(c);const d=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,.056,32).rotateX(Math.PI/2),blk);d.position.y=.5;mo.add(d)}
  const ba=ip('battery');{const b=new THREE.Mesh(new THREE.CapsuleGeometry(.118,.36,8,40),new THREE.MeshPhysicalMaterial({color:'#5b45d6',roughness:.35,clearcoat:.6}));b.position.y=.36;b.scale.y=.9;ba.add(b);const r=new THREE.Mesh(new THREE.CylinderGeometry(.1205,.1205,.06,48),can);r.position.y=.52;ba.add(r)}
  P.imu.scale.setScalar(1.5);P.imu.children.forEach(c=>c.position.y-=.62/3);P.motor.scale.setScalar(1.4);P.motor.children.forEach(c=>c.position.y-=.5*.4/1.4);
  inner.visible=false;
  const lights=[['#38cfff',.35,1.5],['#7a5cff',.9,2.1],['#ff4fc0',.8,2.8]].map(([c,i,y])=>{const l=new THREE.PointLight(c,i,7,1.7);l.position.set(0,y,.32);l.userData.i=i;g.add(l);return l});
  const cy0=cyan.color.clone(),pk0=pink.color.clone();
  g.userData={P,tm,inner,lights,btn,setSys(c,p){cyan.color.copy(cy0).multiplyScalar(c);pink.color.copy(pk0).multiplyScalar(p)},setLight(level,fill=1,pulse=0){tm.uniforms.level.value=level;tm.uniforms.fill.value=fill;tm.uniforms.pulse.value=pulse;lights.forEach((l,i)=>l.intensity=l.userData.i*level*Math.min(1,Math.max(0,fill*3-i))*(1+pulse*.2))},
    explode(k){inner.visible=k>.002;const off={tube:2.2,led:.5,collar:.36,upper:.1,board:-.32,imu:-.42,motor:-.62,battery:-1.0,grip:-1.55,cap:-1.8};for(const n in off)P[n].position.y=off[n]*k}};
  return g;
}
export function makeDock(){
  const g=new THREE.Group(),m=new THREE.MeshPhysicalMaterial({color:'#24222e',roughness:.42,clearcoat:.4,clearcoatRoughness:.5});
  g.add(lathe([[0,.035],[.2,.035],[.215,.06],[.235,.115],[.262,.128],[.33,.112],[.42,.082],[.468,.06],[.475,.045],[.475,.012],[.46,0],[0,0]].reverse(),m,128));
  const r=new THREE.Mesh(new THREE.TorusGeometry(.475,.0125,16,160).rotateX(Math.PI/2),new THREE.MeshBasicMaterial({color:new THREE.Color('#2fd6ff').multiplyScalar(1.25)}));r.position.y=.033;g.add(r);g.userData.ring=r;return g;
}
const rr=(w,h,r)=>{const s=new THREE.Shape(),x=-w/2,y=-h/2;s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.absarc(x+w-r,y+r,r,-Math.PI/2,0);s.lineTo(x+w,y+h-r);s.absarc(x+w-r,y+h-r,r,0,Math.PI/2);s.lineTo(x+r,y+h);s.absarc(x+r,y+h-r,r,Math.PI/2,Math.PI);s.lineTo(x,y+r);s.absarc(x+r,y+r,r,Math.PI,1.5*Math.PI);return s};
export function makeWatch(){
  const g=new THREE.Group(),metal=new THREE.MeshPhysicalMaterial({color:'#3a3a48',roughness:.22,metalness:.95,clearcoat:.4}),strap=new THREE.MeshPhysicalMaterial({color:'#2b2648',roughness:.5,sheen:.4,sheenColor:new THREE.Color('#6a5cb0')});
  const W=.86,H=1.02,R=.23,ex=(s,d,b,m)=>new THREE.Mesh(new THREE.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelThickness:b,bevelSize:b,bevelSegments:8,curveSegments:32}),m);
  const c=ex(rr(W-.08,H-.08,R-.04),.12,.04,metal);c.position.z=-.08;g.add(c);
  const gl=ex(rr(W-.1,H-.1,R-.05),.012,.022,new THREE.MeshPhysicalMaterial({color:'#030308',roughness:.07,clearcoat:1,envMapIntensity:.7}));gl.position.z=.068;g.add(gl);
  const cv=document.createElement('canvas');cv.width=820;cv.height=980;const tx=new THREE.CanvasTexture(cv);tx.colorSpace=THREE.SRGBColorSpace;tx.anisotropy=8;
  const sg=new THREE.ShapeGeometry(rr(W-.12,H-.12,R-.06),32),p=sg.attributes.position,uv=sg.attributes.uv;for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)/(W-.12)+.5,p.getY(i)/(H-.12)+.5);
  const sc=new THREE.Mesh(sg,new THREE.MeshBasicMaterial({map:tx,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));sc.position.z=.1035;g.add(sc);
  const cr=new THREE.Mesh(new THREE.CylinderGeometry(.062,.062,.07,40).rotateZ(Math.PI/2),metal);cr.position.set(W/2+.035,.17,-.0);g.add(cr);for(let i=0;i<20;i++){const a=i/20*6.283,b=new THREE.Mesh(new THREE.BoxGeometry(.05,.006,.008),metal);b.position.set(W/2+.04,.17+Math.sin(a)*.063,Math.cos(a)*.063);b.rotation.x=-a;g.add(b)}
  for(const s of[1,-1]){const pts=[];const cv3=new THREE.CatmullRomCurve3([[0,.42,-.03],[0,.6,-.1],[0,.74,-.32],[0,.72,-.66],[0,.42,-.95],[0,-.02,-1.03]].map(a=>new THREE.Vector3(a[0],a[1]*s,a[2])));
    const n=60,geo=new THREE.BufferGeometry(),P=[],I=[],m=16;for(let i=0;i<=n;i++){const u=i/n,c0=cv3.getPoint(u),t=cv3.getTangent(u),nn=new THREE.Vector3(0,-t.z,t.y).multiplyScalar(s),w=(.355-.05*Math.min(1,u*2.5));for(let j=0;j<=m*2;j++){const a=j/(m*2)*6.283,ca=Math.cos(a),sa=Math.sin(a),e=.22;const x=Math.sign(ca)*Math.abs(ca)**e*w,h=Math.sign(sa)*Math.abs(sa)**.6*.036;P.push(x,c0.y+nn.y*h,c0.z+nn.z*h)}}
    const k=m*2+1;for(let i=0;i<n;i++)for(let j=0;j<m*2;j++){const a=i*k+j;I.push(a,a+k,a+1,a+1,a+k,a+k+1)}geo.setAttribute('position',new THREE.Float32BufferAttribute(P,3));geo.setIndex(I);geo.computeVertexNormals();const me=new THREE.Mesh(geo,strap);me.material.side=2;g.add(me)}
  const wave=x=>{x=((x%1)+1)%1;return Math.exp(-(((x-.28)/.075)**2))*1+Math.exp(-(((x-.52)/.09)**2))*.42};   // pulse wave (PPG shape), not an ECG
  g.userData={draw(t,{bpm=96,gauge=.72,on=1}={}){const x=cv.getContext('2d');x.globalAlpha=1;x.fillStyle='#000';x.fillRect(0,0,820,980);x.globalAlpha=on;x.lineCap='round';
    const cx=410,cy=400,r=232,a0=Math.PI*.75,a1=Math.PI*2.25;x.lineWidth=40;x.strokeStyle='#2a2a44';x.beginPath();x.arc(cx,cy,r,a0,a1);x.stroke();
    const n=120,e=Math.floor(n*gauge*on);for(let i=0;i<e;i++){const k=i/n,c=new THREE.Color('#ff5cb8').lerp(new THREE.Color('#9b7bff'),Math.min(1,k*2.4)).lerp(new THREE.Color('#4FE3FF'),Math.min(1,Math.max(0,k*2.6-1)));x.strokeStyle='#'+c.getHexString();x.lineCap=(i==0||i==e-1)?'round':'butt';x.beginPath();x.arc(cx,cy,r,a0+(a1-a0)*k-.004,a0+(a1-a0)*(i+1)/n+.004);x.stroke()}
    x.textAlign='center';x.fillStyle='#fff';x.font='700 212px "Plus Jakarta Sans"';x.fillText(Math.round(bpm),cx,cy+62);x.fillStyle='#ff6cc0';x.font='700 58px "Plus Jakarta Sans"';x.fillText('BPM',cx,cy+146);
    x.strokeStyle='#4FE3FF';x.lineWidth=11;x.lineJoin='round';x.beginPath();for(let i=0;i<=300;i++){const u=i/300,X=140+u*540,Y=850-105*wave(u*3.6-t*bpm/60*.9)*Math.min(1,u*8,(1-u)*8)*on;i?x.lineTo(X,Y):x.moveTo(X,Y)}x.stroke();tx.needsUpdate=true}};
  return g;
}
export function makeTrail(N=44){
  const geo=new THREE.BufferGeometry(),M=10,pos=new Float32Array((N+1)*(M+1)*3),d=new Float32Array((N+1)*(M+1)*2),I=[];
  for(let i=0;i<=N;i++)for(let j=0;j<=M;j++){const k=i*(M+1)+j;d[k*2]=i/N;d[k*2+1]=j/M;if(i<N&&j<M)I.push(k,k+1,k+M+1,k+1,k+M+2,k+M+1)}
  geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setAttribute('d',new THREE.BufferAttribute(d,2));geo.setIndex(I);
  const m=new THREE.Mesh(geo,new THREE.ShaderMaterial({uniforms:{k:{value:1}},transparent:true,depthWrite:false,side:2,blending:THREE.AdditiveBlending,vertexShader:`attribute vec2 d;varying vec2 q;void main(){q=d;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 q;uniform float k;void main(){vec3 c=mix(vec3(.02,.6,1.),vec3(.4,.2,1.),smoothstep(0.,.5,q.y));c=mix(c,vec3(1.,.1,.62),smoothstep(.45,.95,q.y));float a=pow(clamp(1.-q.x,0.001,1.),2.4);float s=.55+.45*sin(q.y*40.+sin(q.x*9.)*1.5);gl_FragColor=vec4(c*a*k*(.35+.5*s*smoothstep(0.,.3,q.x)+.9*smoothstep(.93,1.,q.y)),1.);}`}));
  m.frustumCulled=false;
  // pose(t) -> applies to a dummy Object3D
  const o=new THREE.Object3D(),a=new THREE.Vector3(),b=new THREE.Vector3(),v=new THREE.Vector3();
  m.userData.update=(pose,t,span)=>{for(let i=0;i<=N;i++){pose(o,t-span*i/N);o.updateMatrixWorld(true);a.set(0,1.35,0).applyMatrix4(o.matrixWorld);b.set(0,3.08,0).applyMatrix4(o.matrixWorld);for(let j=0;j<=M;j++){v.lerpVectors(a,b,j/M).toArray(pos,(i*(M+1)+j)*3)}}geo.attributes.position.needsUpdate=true};
  return m;
}
