// Materials and props: one skinned character shader with its own light rig, the two sticks, watch, stage, trails.
export const PAL = { cyan: '#4FE3FF', violet: '#7C5CFF', magenta: '#FF4FA3', amber: '#FFC24B' };

const LIGHT = /* glsl */`
uniform vec3 uCyan,uViolet,uMagenta; uniform vec4 uSA0,uSA1,uSB0,uSB1; uniform float uDim;
vec3 grad(float t){ return mix(mix(uCyan,uViolet,smoothstep(.0,.55,t)),uMagenta,smoothstep(.45,1.,t)); }
vec3 stick(vec4 a,vec4 b,vec3 lead,vec3 p,vec3 n,out vec3 ld){ vec3 ab=b.xyz-a.xyz; float t=clamp(dot(p-a.xyz,ab)/dot(ab,ab),.25,1.); vec3 d=a.xyz+ab*t-p; float r2=dot(d,d); ld=d/sqrt(r2);
  return mix(lead,uViolet,.25)*(.55*max(dot(n,ld)*.8+.2,0.))*.055/(r2+.035)*a.w; }`;

export function makeUniforms(THREE) {
  const c = (h) => ({ value: new THREE.Color(h) }), v4 = () => ({ value: new THREE.Vector4(0, 0, 0, 1) });
  return { uCyan: c(PAL.cyan), uViolet: c(PAL.violet), uMagenta: c(PAL.magenta), uSA0: v4(), uSA1: v4(), uSB0: v4(), uSB1: v4(), uDim: { value: 1 }, uTime: { value: 0 }, uPulse: { value: 0 }, uBlink: { value: 0 }, uSmile: { value: .4 }, uOcc: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) } };
}
export function bodyMaterial(THREE, U, high = true) {
  return new THREE.ShaderMaterial({
    uniforms: U, defines: high ? { HIGH: 1 } : {},
    vertexShader: `#include <common>
      #include <skinning_pars_vertex>
      attribute vec4 color; varying vec3 vB,vN,vW,vNb; varying vec4 vC;
      void main(){ vB=position; vNb=normal; vC=color;
        #include <beginnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        vec4 w=modelMatrix*vec4(transformed,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*objectNormal); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec3 vB,vN,vW,vNb; varying vec4 vC; uniform float uTime,uPulse,uBlink,uSmile; uniform vec4 uOcc[8]; ${LIGHT}
      float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); }
      float seg(vec2 p,vec2 a,vec2 b){ vec2 q=p-a,d=b-a; return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.)); }
      float line(float d,float w){ float f=fwidth(d); return 1.-smoothstep(w-f,w+f,d); }
      float ggx(vec3 n,vec3 v,vec3 l,float r){ vec3 h=normalize(v+l); float a=r*r,a2=a*a,d=dot(n,h); d=d*d*(a2-1.)+1.; return a2/(3.14*d*d+1e-4)*.25*max(dot(n,l),0.)/max(max(dot(n,l),dot(n,v)),.12); }
      void main(){
        int m=int(vC.r*8.+.5); float ao=vC.g; vec3 b=vB,n=normalize(vN),V=normalize(cameraPosition-vW); float ax=abs(b.x);
        vec3 alb=vec3(.5),emi=vec3(0.),sss=vec3(0.); float rough=.7,spec=.04,sheen=0.,face=0.;
        if(m==0){ // skin, with a simple calm face painted in bind space
          alb=vec3(.53,.27,.155); rough=.60; sss=vec3(.30,.07,.03);
          if(b.y>1.46&&b.z>.0){ vec2 q=vec2(ax,b.y); face=smoothstep(.0,.03,b.z);
            vec2 ck=(q-vec2(.040,1.5775))*vec2(46.,58.); alb=mix(alb,vec3(.66,.25,.19),(.34+.16*uSmile)*exp(-dot(ck,ck)));
            // large almond eyes; the upper lid travels down to the lower one for a blink, a smile lifts the lower lid a little
            vec2 e=q-vec2(.0312,1.6062); float hw=.0180; float ey=e.y+3.6*e.x*e.x-.10*e.x; float lid=sqrt(max(0.,1.-pow(abs(e.x)/hw,2.4)));
            float lo=-.0074*lid*(1.-.20*uSmile),up=mix(.0104*lid,lo+.0005,uBlink); float dU=ey-up,dL=lo-ey; float fw=max(fwidth(ey),.0002); float inside=max(max(dU,dL),abs(e.x)-hw);
            float eye=(1.-smoothstep(-fw,fw,inside))*(1.-smoothstep(.75,.95,uBlink)); vec2 ic=vec2(e.x+.0007,ey-.0012); float ir=length(ic);
            vec3 ec=vec3(.80,.78,.80)*(.74+.26*smoothstep(up,up-.006,ey)); vec3 iris=mix(vec3(.20,.085,.045),vec3(.055,.022,.020),smoothstep(-.006,.006,ic.y)); ec=mix(ec,iris,1.-smoothstep(.0084-fw,.0084+fw,ir)); ec=mix(ec,vec3(.010,.006,.010),1.-smoothstep(.0044-fw,.0044+fw,ir));
            vec2 hl=vec2(b.x-sign(b.x)*.0312,ey); float h1=1.-smoothstep(.0023,.0023+fw,length(hl-vec2(.0030,.0046))),h2=1.-smoothstep(.0011,.0011+fw,length(hl-vec2(-.0032,-.0024))); float far=clamp(.0011/fw,0.,1.); h1*=far; h2*=far*far; ec*=mix(.42,1.,far); ec=mix(ec,vec3(1.),max(h1,h2*.7)); // from far away the eyes stay dark and readable
             alb=mix(alb,ec,eye); rough=mix(rough,.34,eye); emi+=vec3(.55)*h1*far*eye;
            float lw=mix(.0009,.0017,smoothstep(-.012,.014,e.x)); float lash=(1.-smoothstep(lw,lw+fw*1.2,abs(dU)))*smoothstep(hw+.0012,hw-.001,abs(e.x)); alb=mix(alb,vec3(.035,.018,.03),lash*.92);
            // relaxed, softly arched brows, a little higher with a bigger smile
            float by=q.y-(1.6350+.0016*uSmile-6.5*(q.x-.029)*(q.x-.029)); float bw=mix(.0025,.0010,smoothstep(.024,.050,q.x)); float brow=(1.-smoothstep(bw-fw,bw+fw*1.6,abs(by)))*smoothstep(.0150,.0190,q.x)*smoothstep(.052,.047,q.x); alb=mix(alb,vec3(.075,.042,.055),brow*.74);
            // gentle closed smile: corners rise and spread
            float mw=.0195+.0055*uSmile,lx=ax/mw,arc=sqrt(max(0.,1.-lx*lx)); float ly=q.y-(1.5478+(.0010+.0052*uSmile)*lx*lx); float lip=smoothstep(1.,.75,lx)*(1.-smoothstep(-.0006,.0008,max(ly-.0036*arc,-ly-.0050*arc))); alb=mix(alb,vec3(.52,.205,.165),lip*.50);
            float mo=(1.-smoothstep(.0005,.0006+fw*1.4,abs(ly)))*smoothstep(1.06,.90,lx); alb=mix(alb,vec3(.26,.085,.075),mo*.78); vec2 cn=(vec2(ax,q.y)-vec2(mw+.0012,1.5488+.0052*uSmile))*vec2(520.,420.); alb*=1.-.16*uSmile*exp(-dot(cn,cn)); }
        } else if(m==1){ alb=vec3(.036,.024,.062); rough=.55; spec=.03; float an=atan(b.x-.03,b.z-.01); float s=sin(an*58.+sin(b.y*60.)*1.2+b.y*20.)*.5+sin(an*131.+b.y*36.)*.5; n=normalize(n+.13*s*normalize(cross(n,vec3(0.,1.,.2)))); alb*=1.+.35*s; }
        else if(m==2){ // long-sleeve top: pale body, ink-violet shoulder yoke and side panel, thin light piping
          alb=vec3(.345,.325,.465); rough=.8; sheen=.30; vec3 D=vec3(.819,-.574,0.); float t=dot(vec3(ax,b.y,b.z)-vec3(.168,1.392,-.012),D);
          float yoke=b.y-(1.205+.30*ax)+.02*smoothstep(.0,.06,-b.z); float panel=max(yoke,min(.150-t+.05*b.z,(ax-.150)+.25*(b.y-1.30)));
          float fw=fwidth(panel)+1e-5; float dark=smoothstep(-fw,fw,panel); vec3 ink=vec3(.075,.05,.20); alb=mix(alb,ink,dark);
          float side=smoothstep(.012,.0,abs(b.z+.004)-.022)*step(ax,.24)*step(.115,ax)*step(b.y,1.30); alb=mix(alb,ink,side*(1.-dark));
          float pipe=line(abs(panel),.0024); emi+=grad(clamp((b.y-1.18)/.28,0.,1.))*pipe*(1.15+.35*uPulse);
          float cuff=smoothstep(.466,.470,t)*step(.3,ax); float hem=smoothstep(.918,.914,b.y); float col=smoothstep(1.445,1.449,b.y)*step(ax,.09); float rib=max(max(cuff,hem),col); alb=mix(alb,ink*1.25,rib);
          float ang=cuff>.5?atan(b.z+.012,dot(vec3(ax,b.y,0.)-vec3(.168,1.392,0.),vec3(.574,.819,0.)))*22.:atan(b.x,b.z)*(col>.5?46.:95.); alb*=1.-rib*.35*smoothstep(-.2,.8,sin(ang));
          alb*=1.+.05*(hash(floor(b.xy*900.))-.5);
          // small two-bar mark on the chest
          vec2 k=b.xy-vec2(.066,1.262); if(b.z>0.){ float w=min(seg(k,vec2(-.010,-.012),vec2(-.002,.013)),seg(k,vec2(.004,-.012),vec2(.012,.013))); alb=mix(alb,vec3(.75,.72,.95),line(w,.0026)); }
        } else if(m==3){ alb=vec3(.058,.046,.165); rough=.74; sheen=.45; float sd=b.z+.004+.004*sin(b.y*9.); float out1=smoothstep(.02,.05,ax-.088-(.9-b.y)*.018); float st=line(abs(sd),.0085)*out1*step(.125,b.y); alb=mix(alb,vec3(.55,.52,.74),st);
          emi+=grad(clamp(b.y/.95,0.,1.))*line(abs(abs(sd)-.0115),.0013)*out1*step(.125,b.y)*(.95+.35*uPulse); float cf=smoothstep(.140,.137,b.y); alb=mix(alb,vec3(.05,.04,.15),cf); alb*=1.-cf*.3*smoothstep(-.2,.8,sin(atan(ax-.105,b.z+.01)*26.)); }
        else if(m==4){ alb=vec3(.46,.45,.56); rough=.5; float z=b.z+.015; float sw=line(abs(b.y-.050-.45*(z-.02)),.0052)*step(-.06,z)*step(z,.075); alb=mix(alb,vec3(.22,.12,.62),sw); alb=mix(alb,vec3(.13,.09,.32),smoothstep(-.045,-.050,z)*step(b.y,.085)); alb=mix(alb,vec3(.60,.58,.72),step(.135,z));
          float lx=ax-.112; if(z>.035&&z<.105&&abs(lx)<.024&&vNb.y>.2){ float l=abs(fract(z/.0145)-.5); alb=mix(alb,vec3(.16,.10,.36),smoothstep(.20,.12,l)*.9);} }
        else { alb=vec3(.58,.57,.68); rough=.55; float g=line(abs(b.y-.0165),.0022); emi+=mix(uCyan,uMagenta,smoothstep(-.09,.19,b.z))*g*(.7+.35*uPulse); alb=mix(alb,vec3(.10,.07,.22),step(b.y,.007)); }
        #ifdef HIGH
        // capsules of the arms and legs shade the body softly
        for(int i=0;i<4;i++){ vec3 a=uOcc[i*2].xyz,d=uOcc[i*2+1].xyz-a; float t=clamp(dot(vW-a,d)/dot(d,d),0.,1.); vec3 r=a+d*t-vW; float l2=dot(r,r),R=uOcc[i*2].w; float own=smoothstep(R*1.25,R*1.9,sqrt(l2)); ao*=1.-.55*own*max(dot(n,normalize(r)),0.)*R*R*2.2/(l2+1e-4)*smoothstep(R*5.,R*2.5,sqrt(l2)); }
        #endif
        ao=clamp(ao,.0,1.); ao=mix(ao,1.,.45*face); float fold=mix(vC.b,.5,.7*face); float F=1.-max(dot(n,V),0.);
        vec3 Lk=normalize(vec3(.38,.62,.72)); vec3 kc=vec3(1.,.93,.96)*1.85; float nl=dot(n,Lk); float wrap=m==0?.35:.18; float dif=clamp((nl+wrap)/(1.+wrap),0.,1.); dif*=mix(.55,1.,ao);
        vec3 amb=mix(vec3(.10,.075,.22),vec3(.30,.33,.58),n.y*.5+.5)*.95; amb+=vec3(.16,.11,.30)*max(dot(n,normalize(vec3(-.7,.1,.5))),0.);
        vec3 c=alb*(kc*dif/3.14*2.05+amb*ao*ao); c+=sss*alb*2.2*smoothstep(-.35,.25,nl)*smoothstep(.55,.0,nl)*ao;
        c*=mix(.80,1.16,smoothstep(.25,.75,fold));
        c+=kc*ggx(n,V,Lk,rough)*(spec/.04)*.12*ao; c+=vec3(.55,.6,1.)*ggx(n,V,normalize(vec3(-.8,.45,.25)),max(rough*.8,.3))*.12*ao; if(m==1){ vec3 T=normalize(cross(n,vec3(.2,.0,1.))); float th=dot(T,normalize(Lk+V)); c+=vec3(.42,.32,.75)*pow(max(0.,1.-th*th),30.)*.10*ao; }
        c+=alb*sheen*pow(F,2.2)*vec3(.55,.5,.9)*ao;
        vec3 ld,ld2; vec3 a1=stick(uSA0,uSA1,uCyan,vW,n,ld),b1=stick(uSB0,uSB1,uMagenta,vW,n,ld2); // stick light rolls off softly, on skin much earlier, so a passing stick never bleaches the face
        float cap=m==0?.16:m==1?.30:.42; a1/=1.+max(a1.r,max(a1.g,a1.b))/cap; b1/=1.+max(b1.r,max(b1.g,b1.b))/cap; float sp=m==0?.010:.035;
        c+=(a1*(alb*2.1+sp*pow(max(dot(reflect(-V,n),ld),0.),12.))+b1*(alb*2.1+sp*pow(max(dot(reflect(-V,n),ld2),0.),12.)))*mix(.4,1.,ao);
        // rim: cyan from the left, violet to magenta from the right, stronger toward the back lights
        float side=n.x*.5+.5; vec3 rimc=mix(mix(uCyan,uViolet,smoothstep(.15,.5,side)),uMagenta,smoothstep(.55,.95,side)); float rim=pow(F,2.6)*smoothstep(-.25,.55,abs(n.x)*.8+n.y*.35-n.z*.15); c+=rimc*rim*(m==0?.75:1.15)*mix(.45,1.,ao);
        c+=emi*.95; gl_FragColor=vec4(c*uDim,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

/** GlowStick Controller v2, slightly enlarged. Local +Y is the light end, origin at the grip point. rings: 1 (left) or 2 (right). */
export function makeStick(THREE, U, rings, lead, len) {
  const { base, tip } = len, H = tip - base, tube0 = base + H * .43, g = new THREE.Group(), pos = [], nor = [], idx = [], mat = [];
  const lathe = (pts, m, seg = 20) => { const s0 = pos.length / 3; pts.forEach(([r, y], i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; for (let k = 0; k <= seg; k++) { const t = k / seg * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); pos.push(r * c, y, r * s); nor.push(dy / l * c, -dx / l, dy / l * s); mat.push(m); } }); for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < seg; k++) { const a = s0 + i * (seg + 1) + k, b = a + seg + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); } };
  const R = .0150, h = .0178; lathe([[0, base], [h * .8, base], [h, base + .004], [h, base + .022]], 0); const g0 = base + .022, g1 = tube0 - .058; const rib = []; for (let i = 0; i <= 30; i++) rib.push([h * (i % 2 ? 1.02 : .93), g0 + (g1 - g0) * i / 30]); lathe(rib, 1, 14);
  lathe([[h * 1.0, g1], [h * 1.0, g1 + .030], [h * 1.16, tube0 - .008], [h * 1.10, tube0 - .006]], 0); lathe([[h * 1.05, tube0 - .007], [h * 1.05, tube0 - .001]], 2); lathe([[h * 1.13, tube0 - .001], [h * 1.17, tube0 + .001], [h * 1.10, tube0 + .003], [R, tube0 + .003]], 3);
  lathe([[R, tube0 + .002], [R, tip - .06], [R, tip - .004], [R * .86, tip - .0006], [0, tip]], 4, 22);
  const dome = (y, r, m) => { const s0 = pos.length / 3, z = h * 1.01; for (let k = 0; k <= 14; k++) { const t = k / 14 * 6.2832; pos.push(r * Math.cos(t), y + r * Math.sin(t), z + (k === 14 ? 0 : 0)); nor.push(0, 0, 1); mat.push(m); } pos.push(0, y, z + .0012); nor.push(0, 0, 1); mat.push(m); for (let k = 0; k < 14; k++) idx.push(s0 + 15, s0 + k, s0 + k + 1); }; dome(tube0 - .030, .0072, 5);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('aM', new THREE.Float32BufferAttribute(mat, 1)); geo.setIndex(idx); geo.computeBoundingSphere();
  const m = new THREE.ShaderMaterial({ uniforms: { ...U, uT: { value: new THREE.Vector2(tube0, tip) }, uLead: { value: lead }, uRings: { value: rings }, uGlow: { value: 1 } },
    vertexShader: `attribute float aM; varying float vM,vY,vX; varying vec3 vN,vW; void main(){ vM=aM; vY=position.y; vX=position.x; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying float vM,vY,vX; varying vec3 vN,vW; uniform vec2 uT; uniform vec3 uCyan,uViolet,uMagenta; uniform float uDim,uGlow; uniform int uLead,uRings; void main(){ int m=int(vM+.5); vec3 n=normalize(vN),V=normalize(cameraPosition-vW); float f=max(dot(n,V),0.); vec3 c;
      if(m==4){ float y=clamp((vY-uT.x)/(uT.y-uT.x),0.,1.); vec3 a=uCyan*vec3(.45,1.,1.05),v=uViolet*1.2,g=vec3(1.,.07,.50); // left stick keeps more cyan, right stick more magenta
          c=uLead==0?mix(mix(a,v,smoothstep(.55,.88,y)),g,smoothstep(.86,1.,y)):mix(mix(a,v,smoothstep(.0,.14,y)),g,smoothstep(.12,.42,y)); float core=smoothstep(.45,1.,f); c=c*(.62+.4*f)+mix(c,vec3(1.),.6)*core*core*.55;
          float r=min(abs(y-.10),uRings>1?abs(y-.19):9.); float w=fwidth(y); c=mix(c,vec3(.02,.01,.05),1.-smoothstep(.017-w,.017+w,r)); c*=uGlow; }
      else if(m==2){ c=uCyan*1.1; } else if(m==5){ c=vec3(.02); } else { vec3 al=m==1?vec3(.022,.02,.035):m==3?vec3(.6,.62,.75):vec3(.50,.51,.60); float d=max(dot(n,normalize(vec3(.38,.62,.72))),0.); c=al*(d*1.15+vec3(.18,.17,.34))+ (m==1?.05:.16)*pow(1.-f,3.)*uViolet; c+=(m==1?.05:.35)*pow(max(dot(reflect(-V,n),normalize(vec3(.3,.5,.8))),0.),m==3?18.:30.); }
      gl_FragColor=vec4(c*uDim,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; g.add(mesh);
  // soft halo card along the tube, turned to the camera in the vertex shader
  const hg = new THREE.PlaneGeometry(1, 1), hm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U, uT: m.uniforms.uT, uLead: m.uniforms.uLead, uGlow: m.uniforms.uGlow },
    vertexShader: `varying vec2 vU; uniform vec2 uT; void main(){ vec3 a=(modelMatrix*vec4(0.,uT.x,0.,1.)).xyz,b=(modelMatrix*vec4(0.,uT.y,0.,1.)).xyz; vec3 d=normalize(b-a),c=(a+b)*.5,v=normalize(cameraPosition-c),s=normalize(cross(d,v)+1e-5); float sc=length(modelMatrix[1].xyz),W=.085*sc,L=length(b-a)*.5+W; vU=vec2(position.x*2.*W,position.y*2.*L)/W; vec3 w=c+s*position.x*2.*W+d*position.y*2.*L+v*.01; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: `varying vec2 vU; uniform vec2 uT; uniform vec3 uCyan,uViolet,uMagenta; uniform float uDim,uGlow; uniform int uLead; void main(){ float hl=(uT.y-uT.x)*.5/.085; vec2 q=vec2(vU.x,max(abs(vU.y)-hl,0.)); float d=length(q); float a=pow(max(1.-d,0.),2.6)*.24; vec3 c=uLead==0?mix(uCyan,uViolet,smoothstep(.3,1.6,vU.y)):mix(uViolet,uMagenta,smoothstep(-2.,.0,vU.y)); gl_FragColor=vec4(c*a*uDim*uGlow,a); 
      #include <colorspace_fragment>
    }` });
  const halo = new THREE.Mesh(hg, hm); halo.frustumCulled = false; halo.renderOrder = 3; g.add(halo); g.userData = { mesh, halo, glow: m.uniforms.uGlow }; return g;
}

export function makeTrail(THREE, U, lead, n) { // ribbon of earlier stick positions
  const geo = new THREE.BufferGeometry(), p = new Float32Array(n * 2 * 3), u = new Float32Array(n * 2 * 2), idx = []; for (let i = 0; i < n; i++) { u.set([i / (n - 1), 0, i / (n - 1), 1], i * 4); if (i) { const a = i * 2 - 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } }
  geo.setAttribute('position', new THREE.BufferAttribute(p, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('uv', new THREE.BufferAttribute(u, 2)); geo.setIndex(idx);
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...U, uLead: { value: lead }, uA: { value: 1 } }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vU; uniform vec3 uCyan,uViolet,uMagenta; uniform float uDim,uA; uniform int uLead; void main(){ float a=pow(1.-vU.x,1.7)*smoothstep(0.,.75,vU.y)*uA*.34; vec3 c=uLead==0?mix(uCyan,uViolet,vU.x*.9):mix(uMagenta,uViolet,vU.x*.9); gl_FragColor=vec4(c*a*uDim,a);
      #include <colorspace_fragment>
    }` })); m.frustumCulled = false; m.renderOrder = 2; return m;
}

export function makeWatch(THREE, U) { // rounded-rectangle watch. Local +Z = out of the wrist, +Y = toward the hand
  const g = new THREE.Group(), shape = (w, h, r) => { const s = new THREE.Shape(); s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h); s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h); return s; };
  const mk = (frag) => new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec3 vP,vN,vW; void main(){ vP=position; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: `varying vec3 vP,vN,vW; uniform vec3 uCyan,uViolet,uMagenta; uniform float uDim; void main(){ vec3 n=normalize(vN),V=normalize(cameraPosition-vW); vec3 c; ${frag} gl_FragColor=vec4(c*uDim,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` });
  const body = mk('float d=max(dot(n,normalize(vec3(.38,.62,.72))),0.); c=vec3(.06,.055,.09)*(d+.4)+vec3(.5)*pow(max(dot(reflect(-V,n),normalize(vec3(.3,.5,.8))),0.),14.)+uViolet*.25*pow(1.-max(dot(n,V),0.),3.);');
  const cs = new THREE.Mesh(new THREE.ExtrudeGeometry(shape(.0185, .0220, .008), { depth: .008, bevelEnabled: true, bevelSize: .0018, bevelThickness: .0018, bevelSegments: 2, curveSegments: 5 }), body); cs.position.z = -.002;
  const sc = new THREE.Mesh(new THREE.ShapeGeometry(shape(.0172, .0207, .0072), 5), mk(`c=vec3(.006,.005,.014); vec2 p=vP.xy; vec2 q=p-vec2(0.,.004); float r=length(q),a=atan(q.x,q.y); float w=fwidth(r)+1e-5; float arc=(1.-smoothstep(.0013,.0013+w,abs(r-.0115)))*step(abs(a),2.35); vec3 g=mix(mix(uMagenta,uViolet,smoothstep(-2.,-.2,a)),uCyan,smoothstep(-.2,1.5,a)); c+=g*arc*1.5;
    float dg=min(max(abs(q.x)-.0052,abs(abs(q.y-.0008)-.0032)-.0008),1.); c+=vec3(.95)*(1.-smoothstep(.0,.0008,dg)); float x=p.x/.013,y=.0032*(exp(-pow((x+.35)*9.,2.))-.5*exp(-pow((x+.2)*10.,2.))+exp(-pow((x-.4)*9.,2.))-.5*exp(-pow((x-.55)*10.,2.))); c+=uCyan*1.4*(1.-smoothstep(.0005,.0014,abs(p.y+.0135-y)))*step(abs(x),1.);`)); sc.position.z = .0081;
  const strap = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, .023, 28, 1, true), body); strap.scale.set(.0355, 1, .0325); strap.position.z = -.0315; strap.material.side = THREE.DoubleSide; g.add(cs, sc, strap); return g;
}

export function makeStage(THREE, U) { // low round stage, soft reflections of the sticks, contact shadows
  const g = new THREE.Group(), S = { uF: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uH: { value: new THREE.Vector4() }, uSeat: { value: 0 } };
  const top = new THREE.Mesh(new THREE.CircleGeometry(1.15, 72).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, uniforms: { ...U, ...S }, vertexShader: 'varying vec3 vW,vP; void main(){ vP=position; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec3 vW,vP; uniform vec4 uF[2]; uniform vec4 uH; uniform float uPulse; ${LIGHT}
     vec3 refl(vec4 a,vec4 b,vec3 lead,vec3 V){ vec3 a2=a.xyz,b2=b.xyz; float s=0.; for(int i=0;i<4;i++){ vec3 q=mix(a2,b2,.4+.2*float(i)); vec3 L=q-vW; float d2=dot(L,L); vec3 R=reflect(-V,vec3(0.,1.,0.)); vec3 Lh=normalize(L); vec2 e=(R.xz-Lh.xz)*vec2(9.,2.6); s+=exp(-dot(e,e))*.25; s+=.012/(d2+.12); } return lead*s*a.w; }
     void main(){ vec3 V=normalize(cameraPosition-vW); float r=length(vP.xz); vec3 c=vec3(.016,.012,.040)+vec3(.02,.016,.055)*smoothstep(1.2,.1,r); c+=refl(uSA0,uSA1,uCyan,V)*.22+refl(uSB0,uSB1,uMagenta,V)*.22;
      float sh=0.; for(int i=0;i<2;i++){ float yw=uF[i].z; vec2 d=vP.xz-uF[i].xy; vec2 e=vec2(d.x*cos(yw)-d.y*sin(yw),d.x*sin(yw)+d.y*cos(yw)); float h=uF[i].w; float k=length(e/vec2(.062+h*.3,.150+h*.3)); sh=max(sh,smoothstep(1.25,.35,k)*(.88-min(h*3.,.55))); } vec2 q=(vP.xz-uH.xy)/vec2(.36,.27); sh=1.-(1.-sh)*(1.-.42*exp(-dot(q,q))); c*=1.-sh;
      float w=fwidth(r); float ring=1.-smoothstep(.007,.007+w,abs(r-1.09)); float ring2=(1.-smoothstep(.002,.002+w,abs(r-.80)))*.28; float an=atan(vP.x,vP.z)/3.14159; vec3 rc=mix(uCyan,uMagenta,sin(an*3.14159)*.5+.5); c+=rc*(ring*(.85+.2*uPulse)+ring2)*(1.-sh)+rc*.05*exp(-abs(r-1.09)*16.); gl_FragColor=vec4(c*uDim,.96);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
     }` })); top.renderOrder = -1;
  const side = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.10, .10, 72, 1, true), new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 vP; uniform vec3 uCyan,uMagenta; uniform float uDim; void main(){ float t=vP.y/.1+.5; vec3 c=vec3(.010,.008,.028)*(1.+t); c+=mix(uCyan,uMagenta,vP.x*.45+.5)*.10*exp(-(1.-t)*5.); gl_FragColor=vec4(c*uDim,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })); side.position.y = -.0505; g.add(top, side);
  const stool = new THREE.Mesh(new THREE.LatheGeometry([[0, .468], [.16, .470], [.185, .462], [.195, .445], [.188, .420], [.16, .405], [.05, .40], [.035, .36], [.035, .06], [.06, .035], [.19, .018], [.20, .004]].map((p) => new THREE.Vector2(...p)), 40), new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec3 vN,vW,vP; void main(){ vP=position; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec3 vN,vW,vP; ${LIGHT} void main(){ vec3 n=normalize(vN),V=normalize(cameraPosition-vW); float d=max(dot(n,normalize(vec3(.38,.62,.72))),0.); vec3 c=vec3(.10,.085,.20)*(d+.25)+uViolet*.35*pow(1.-max(dot(n,V),0.),3.)+uCyan*.7*(1.-smoothstep(.002,.004,abs(vP.y-.411)))*step(.12,length(vP.xz)); gl_FragColor=vec4(c*uDim,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })); stool.visible = false; g.add(stool); g.userData = { S, stool }; return g;
}
