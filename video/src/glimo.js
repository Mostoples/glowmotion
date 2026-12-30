// Glimo: the Blender model when assets/glimo.glb exists, otherwise a stand-in built here.
import * as THREE from 'three';
import {GLTFLoader} from './vendor/jsm/loaders/GLTFLoader.js';
import {makeStick} from './device.js';
export async function addGlimo(S){
  const root=new THREE.Group(),body=new THREE.Group();root.add(body);let real=false;
  try{
    const r=await fetch('assets/glimo.glb',{method:'HEAD'});
    if(r.ok){
      const m=(await new GLTFLoader().loadAsync('assets/glimo.glb')).scene,b=new THREE.Box3().setFromObject(m),s=b.getSize(new THREE.Vector3()),c=b.getCenter(new THREE.Vector3());
      const GLOW={ant_glow:.8,tube:.9,cyan_glow:1,glimo_tummy:.7,wing:.45};m.traverse(o=>{if(o.isMesh)o.material.emissiveIntensity=GLOW[o.material.name]??0});
      m.position.set(-c.x,-b.min.y,-c.z);const w=new THREE.Group();w.add(m);w.scale.setScalar(2.2/s.y);body.add(w);real=true;
    }
  }catch(e){console.warn('glimo',e)}
  window.glimoReal=real;
  if(!real){
    const M=(c,o={})=>new THREE.MeshPhysicalMaterial({color:c,roughness:.42,clearcoat:.5,...o});
    const sp=(r,m,x,y,z,sx=1,sy=1,sz=1)=>{const o=new THREE.Mesh(new THREE.SphereGeometry(r,48,32),m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);body.add(o);return o};
    const v=M('#4a38a0'),w=M('#8fb4ff',{transparent:true,opacity:.75}),am=new THREE.MeshBasicMaterial({color:new THREE.Color('#ffb63a').multiplyScalar(1.2)}),wh=M('#fff'),dk=M('#120c2c',{roughness:.1});
    sp(.42,v,0,.48,0,1,1.05,.9);sp(.3,am,0,.46,.17,1,1,.8);sp(.58,v,0,1.28,0,1.05,.95,.95);
    for(const s of[-1,1]){
      sp(.12,dk,s*.21,1.32,.5,.8,1.15,.4);sp(.035,wh,s*.21+.03,1.38,.55);sp(.1,v,s*.17,.08,.08,1.1,.8,1.4);
      sp(.4,w,s*.5,.72,-.28,.95,1.3,.16).rotation.z=-s*.6;
      const c=new THREE.CatmullRomCurve3([[s*.18,1.75,0],[s*.26,1.95,.03],[s*.4,2.05,.06]].map(a=>new THREE.Vector3(...a)));
      body.add(new THREE.Mesh(new THREE.TubeGeometry(c,20,.035,12),v));sp(.085,am,s*.4,2.06,.06);
    }
    const mo=new THREE.Mesh(new THREE.TorusGeometry(.11,.02,12,32,Math.PI*.8),dk);mo.rotation.z=Math.PI*1.1;mo.position.set(0,1.18,.535);body.add(mo);
    sp(.12,v,-.56,.85,.2);const st=makeStick();st.scale.setScalar(.36);st.position.set(-.6,.62,.24);st.rotation.z=.25;body.add(st);
  }
  root.visible=false;S.s.add(root);S.extra.push(root);
  root.userData.pose=(t,k=1,x=-1.15)=>{root.position.set(x,.14+.05*Math.sin(t*2.2),0);root.scale.setScalar(.9*Math.max(.01,k));body.rotation.set(0,.28+.12*Math.sin(t*1.3),.03*Math.sin(t*2.2))};
  return root;
}
