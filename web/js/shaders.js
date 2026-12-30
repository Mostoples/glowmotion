// GlowMotion GLSL library. All colours are linear HDR; ACES happens once, in the final pass.

export const NOISE = /* glsl */`
// Simplex 2D (Ashima Arts / Ian McEwan, MIT)
vec3 permute(vec3 x){return mod(((x*34.)+1.)*x,289.);}
float snoise(vec2 v){
  const vec4 C=vec4(.211324865405187,.366025403784439,-.577350269189626,.024390243902439);
  vec2 i=floor(v+dot(v,C.yy)),x0=v-i+dot(i,C.xx);
  vec2 i1=(x0.x>x0.y)?vec2(1.,0.):vec2(0.,1.);
  vec4 x12=x0.xyxy+C.xxzz;x12.xy-=i1;i=mod(i,289.);
  vec3 p=permute(permute(i.y+vec3(0.,i1.y,1.))+i.x+vec3(0.,i1.x,1.));
  vec3 m=max(.5-vec3(dot(x0,x0),dot(x12.xy,x12.xy),dot(x12.zw,x12.zw)),0.);m=m*m;m=m*m;
  vec3 x=2.*fract(p*C.www)-1.,h=abs(x)-.5,ox=floor(x+.5),a0=x-ox;
  m*=1.79284291400159-.85373472095314*(a0*a0+h*h);
  vec3 g;g.x=a0.x*x0.x+h.x*x0.y;g.yz=a0.yz*x12.xz+h.yz*x12.yw;
  return 130.*dot(m,g);
}
float fbm(vec2 p,int oct){float a=.5,s=0.;for(int i=0;i<6;i++){if(i>=oct)break;s+=a*snoise(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}
float hash12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 hash22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
`;

// Shared world: sky gradient, fog colour, light of the stick.
export const WORLD = /* glsl */`
uniform float uTime,uDawn,uLightI,uFog,uRefl;
uniform vec3 uSun,uLightPos,uLightCol;
vec3 skyGrad(vec3 d){
  float h=max(d.y,0.);
  float az=dot(normalize(d.xz+1e-5),normalize(uSun.xz))*.5+.5;
  float az3=az*az*az;
  vec3 zN=vec3(.0015,.0023,.0085),hN=vec3(.0095,.0215,.056);
  vec3 zP=vec3(.006,.014,.055),hP=vec3(.020,.056,.145);
  vec3 zD=vec3(.026,.082,.25),hD=vec3(.10,.165,.33);
  float a=smoothstep(0.,.55,uDawn),b=smoothstep(.45,1.,uDawn);
  vec3 z=mix(mix(zN,zP,a),zD,b),hz=mix(mix(hN,hP,a),hD,b);
  float k=mix(7.,mix(5.2,3.4,b),a);
  vec3 c=mix(z,hz,exp(-h*k));
  // ember line of the blue hour, then the wide gold of sunrise
  float az8=az3*az3*az*az;
  c+=vec3(.62,.21,.085)*az8*az8*exp(-h*19.)*a*(1.-b)+vec3(1.25,.47,.115)*az8*exp(-h*6.)*b;
  // violet shoulder between the ember horizon and the blue zenith
  c+=vec3(.034,.020,.075)*a*a*exp(-pow((h-.20)*6.,2.))*mix(.45,1.3,b)*az;
  return c;
}
vec3 fogColor(vec3 d){return skyGrad(vec3(d.x,max(d.y,.0),d.z));}
float fogAmount(float dist,float y){return 1.-exp(-pow(dist*.0125*uFog,1.25)*mix(1.,.72,clamp(y/26.,0.,1.)));}
// closed form of the 1/d^2 light gathered along a ray (point light in thin mist)
float airlight(vec3 ro,vec3 rd,float dist,vec3 L){
  vec3 q=ro-L;float b=dot(rd,q),c=dot(q,q)+.35;float s=1./sqrt(max(c-b*b,.02));
  return s*(atan((dist+b)*s)-atan(b*s));
}
vec3 brand(float t){
  vec3 c=vec3(.077,.767,1.),v=vec3(.202,.105,1.),m=vec3(1.,.078,.366),a=vec3(1.,.539,.07);
  t=clamp(t,0.,1.)*3.;return t<1.?mix(c,v,t):t<2.?mix(v,m,t-1.):mix(m,a,t-2.);
}
`;

// Baked tileable texture: RG slope of ripples, B height, A Voronoi caustics.
export const BAKE_FRAG = /* glsl */`
precision highp float;varying vec2 vUv;
vec2 h2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float grad(vec2 p,float per){vec2 i=floor(p),f=fract(p);vec2 u=f*f*f*(f*(f*6.-15.)+10.);
  #define G(o) dot(normalize(h2(mod(i+o,per)+per*3.1)-.5+1e-4),f-o)
  return mix(mix(G(vec2(0,0)),G(vec2(1,0)),u.x),mix(G(vec2(0,1)),G(vec2(1,1)),u.x),u.y);}
float height(vec2 uv){float s=0.,a=.5,p=6.;for(int i=0;i<6;i++){float n=grad(uv*p+float(i)*3.7,p);s+=a*(1.-abs(n)*2.)*.5+a*n*.5;p*=2.;a*=.5;}return s;}
float voro(vec2 uv,float per){vec2 p=uv*per,i=floor(p),f=fract(p);float a=8.,b=8.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(x,y);vec2 r=o+h2(mod(i+o,per)+11.)-f;float d=dot(r,r);if(d<a){b=a;a=d;}else if(d<b)b=d;}
  return sqrt(b)-sqrt(a);}
void main(){
  float e=1./1024.;float h=height(vUv);
  vec2 g=vec2(height(vUv+vec2(e,0.))-h,height(vUv+vec2(0.,e))-h)/e;
  vec2 w=vUv+.018*vec2(sin(vUv.y*25.13),cos(vUv.x*18.85));
  float c=pow(1.-smoothstep(0.,.32,voro(w,9.)),2.2);
  gl_FragColor=vec4(g*.014,h,c);
}`;

export const SKY_VERT = /* glsl */`
varying vec3 vDir;void main(){vDir=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`;
export const SKY_FRAG = /* glsl */`
precision highp float;varying vec3 vDir;uniform int uOct;
${NOISE}${WORLD}
void main(){
  vec3 d=normalize(vDir);vec3 col=skyGrad(d);
  float sd=max(dot(d,uSun),0.);
  float b=smoothstep(.45,1.,uDawn),a=smoothstep(.1,.6,uDawn);
  // sun: disc, aureole, wide Mie glow
  vec3 sc=mix(vec3(1.,.25,.12),vec3(1.,.62,.32),b);
  col+=sc*(pow(sd,6.)*.10+pow(sd,48.)*.35+pow(sd,600.)*1.2)*a*(.25+.75*b);
  col+=sc*smoothstep(.99955,.99975,sd)*22.*b;
  if(d.y>.0){
    // domain-warped FBM cloud deck
    vec2 p=d.xz/(d.y+.11)*.62;p.x*=.55;
    vec2 q=p+vec2(uTime*.006,uTime*.002);
    float w=fbm(q*.55+3.,2);
    float n=fbm(q+w*.75,uOct);
    float cov=smoothstep(-.12,.62,n+.10);
    float up=smoothstep(.012,.16,d.y)*(1.-smoothstep(.62,1.,d.y)*.6);
    // light from below the deck, toward the sun
    vec2 sdv=normalize(uSun.xz)*.16;
    float n2=fbm(q+sdv+w*.75,max(uOct-2,1));
    float lit=clamp((n-n2)*1.5+.42,0.,1.);
    float near=pow(sd,3.);
    vec3 nightC=skyGrad(vec3(d.x,.06,d.z))*.75+vec3(.0025,.0022,.007);
    vec3 dawnC=mix(vec3(.013,.026,.075),vec3(.80,.25,.17),lit*(.03+.97*near*near*near));
    dawnC=mix(dawnC,mix(vec3(.060,.085,.20),vec3(1.30,.52,.24),lit*(.07+.93*near*near)),b);
    vec3 cc=mix(nightC,dawnC,a);
    float dens=cov*up*mix(.55,.80,a);
    // stars, only through the gaps
    vec3 sp=d*190.;vec2 suv=vec2(atan(d.x,d.z)*120.,d.y*150.);vec2 id=floor(suv);vec2 rnd=hash22(id);
    float st=step(.955,rnd.x)*smoothstep(.36,.0,length(fract(suv)-.5-(rnd-.5)*.4));
    float tw=.75+.25*sin(uTime*.7+rnd.y*40.);
    col+=vec3(.75,.82,1.)*st*tw*rnd.y*rnd.y*.55*(1.-a)*smoothstep(.06,.4,d.y)*(1.-dens);
    col=mix(col,cc,dens);
  }
  col+=uRefl*uLightCol*uLightI*airlight(cameraPosition,d,260.,uLightPos)*.0030;
  gl_FragColor=vec4(col,1.);
}`;

export const OCEAN_VERT = /* glsl */`
uniform float uTime,uSwell;uniform mat4 uMirror;uniform vec2 uCam;
varying vec3 vW;varying vec4 vRef;varying vec2 vS;
const int NW=6;
void main(){
  vec3 p=position;p.xz+=uCam;vec2 x0=p.xz;
  float r=length(position.xz);float fade=1./(1.+r*.012);
  vec3 o=vec3(0.);vec2 s=vec2(0.);
  // Gerstner swell: direction, wavelength, amplitude
  vec4 W[NW];
  W[0]=vec4(.35,.94,17.,.115);W[1]=vec4(-.55,.83,11.,.070);W[2]=vec4(.88,.47,7.3,.042);
  W[3]=vec4(-.21,.98,4.7,.026);W[4]=vec4(.72,-.69,3.1,.015);W[5]=vec4(-.93,.36,2.1,.009);
  for(int i=0;i<NW;i++){
    vec2 d=normalize(W[i].xy);float k=6.28318/W[i].z;float c=sqrt(9.8/k)*.55;
    float A=W[i].w*uSwell*(i<3?fade:fade*fade);float f=k*(dot(d,x0)-c*uTime)+float(i)*1.7;
    o.xz+=d*(A*.75*cos(f));o.y+=A*sin(f);s+=d*(k*A*cos(f));
  }
  p+=o;vS=s;vW=p;vRef=uMirror*vec4(p.x,0.,p.z,1.);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;
export const OCEAN_FRAG = /* glsl */`
precision highp float;varying vec3 vW;varying vec4 vRef;varying vec2 vS;
uniform sampler2D tRef,tBake;uniform float uCaus,uHasRef;uniform vec3 uPool;uniform vec2 uE[3];
${WORLD}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){
  vec3 V=cameraPosition-vW;float dist=length(V);V/=dist;vec2 x=vW.xz;float t=uTime;
  vec4 b1=texture2D(tBake,x*.021+vec2(.0045,.0062)*t);
  vec4 b2=texture2D(tBake,x*.067+vec2(-.011,.0085)*t);
  vec4 b3=texture2D(tBake,x.yx*.19+vec2(.021,-.017)*t);
  // wind patches: calm slicks beside ruffled water
  float gust=smoothstep(.12,.42,texture2D(tBake,x*.0043+vec2(.0009,.0004)*t).b);
  vec2 sl=vS+(b1.rg*.16+b2.rg*.20+b3.rg*.13)*mix(.35,1.1,gust);
  // energy rings running out from the stick: x radius, y strength (0 = no change at all)
  float eg=0.;vec2 eo=x-uPool.xz;float er=length(eo)+1e-4;
  for(int i=0;i<3;i++){if(uE[i].y>0.){float d=er-uE[i].x;float w=1.+uE[i].x*.035;float q=exp(-d*d/(w*w))*uE[i].y;sl+=eo/er*q*sin(d*2.6)*.24;eg+=exp(-d*d/(w*w*.10))*uE[i].y+q*.10;}}
  vec3 N=normalize(vec3(-sl.x,1.,-sl.y));
  float nv=max(dot(N,V),0.);
  float F=.02+.98*pow(1.-nv,5.);F*=.94;
  vec3 R=reflect(-V,N);R.y=abs(R.y);
  // planar reflection, smeared along the view like real rough water
  vec3 refl;
  if(uHasRef>.5){
    vec2 uv=vRef.xy/vRef.w;
    float rough=mix(.010,.034,gust)*(.45+.55*smoothstep(2.,50.,dist));
    uv+=vec2(sl.x*.16,sl.y*.30)*(.35+.65/(1.+dist*.03));
    float j=ign(gl_FragCoord.xy)-.5;vec3 acc=vec3(0.);float ws=0.;
    for(int i=-3;i<=3;i++){float f=(float(i)+j)/3.;float w=exp(-f*f*1.8);
      vec2 u2=clamp(uv+vec2(f*.10*rough,f*rough*2.2),.002,.998);
      acc+=min(texture2D(tRef,u2).rgb,vec3(14.))*w;ws+=w;}
    refl=acc/ws;
  }else{
    refl=skyGrad(R);float sdr=max(dot(R,normalize(uLightPos-vW)),0.);
    refl+=uLightCol*uLightI*(pow(sdr,90.)*.5+pow(sdr,900.)*2.5)*.35;
  }
  // body colour: what comes back up from the water
  vec3 up=skyGrad(vec3(0.,1.,0.))+skyGrad(vec3(0.,.25,1.))*.5;
  vec3 body=up*vec3(.05,.115,.14)+vec3(.0004,.0011,.0022);
  // light of the stick entering the sea: scatter plus Voronoi caustics
  vec3 Lv=uLightPos-vW;float d2=dot(Lv,Lv);float ld=sqrt(d2);
  float pool=length(x-uPool.xz);
  float c1=texture2D(tBake,x*.085+vec2(.012,.004)*t+sl*.05).a,c2=texture2D(tBake,x*.071-vec2(.006,.011)*t).a;
  float caus=min(c1,c2)*2.6+.12;
  float ndl=max(dot(N,Lv/ld),0.);
  body+=uLightCol*vec3(.45,.9,1.)*uLightI*ndl/(d2+8.)*(.10+uCaus*caus*exp(-pool*.16))*1.1;
  vec3 col=mix(body,refl,F);
  // crest translucency toward the sun, and sun glitter
  float b=smoothstep(.4,1.,uDawn);
  vec3 sc=mix(vec3(1.,.28,.14),vec3(1.,.62,.34),b);
  vec4 g=texture2D(tBake,x*.41+vec2(-.03,.026)*t);
  vec3 Ng=normalize(vec3(-sl.x-g.x*.30,1.,-sl.y-g.y*.30));
  vec3 H=normalize(V+uSun);float spec=pow(max(dot(Ng,H),0.),260.);
  col+=sc*spec*13.*b*smoothstep(-.02,.05,uSun.y);
  // sparkle of the stick on ruffled facets
  vec3 HL=normalize(V+Lv/ld);col+=uLightCol*uLightI*pow(max(dot(Ng,HL),0.),700.)*1.1/(1.+ld*.12);
  if(eg>0.)col+=mix(vec3(.10,.75,1.),vec3(.85,.20,.95),smoothstep(4.,26.,er))*eg*.30;
  float fa=fogAmount(dist,0.);
  col=mix(col,fogColor(-V),fa);
  gl_FragColor=vec4(col,1.);
}`;

export const STONE_VERT = /* glsl */`
attribute vec2 aSE;varying vec3 vW,vN;varying vec2 vSE;varying float vTint;
#ifdef USE_INSTANCING
attribute float aTint;
#endif
void main(){vec4 p=vec4(position,1.);vec3 n=normal;vTint=0.;
#ifdef USE_INSTANCING
  p=instanceMatrix*p;n=mat3(instanceMatrix)*(n/vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz)));vTint=aTint;
#endif
  p=modelMatrix*p;vW=p.xyz;vN=normalize(mat3(modelMatrix)*n);vSE=aSE;gl_Position=projectionMatrix*viewMatrix*p;}`;
export const STONE_FRAG = /* glsl */`
precision highp float;varying vec3 vW,vN;varying vec2 vSE;varying float vTint;
uniform sampler2D tBake;uniform float uRing,uBeat,uWake;uniform vec3 uTintCol;
${WORLD}
vec4 tri(vec3 p,vec3 w){return texture2D(tBake,p.zy)*w.x+texture2D(tBake,p.xz)*w.y+texture2D(tBake,p.xy)*w.z;}
float ggx(float nh,float r){float a=r*r;float d=nh*nh*(a*a-1.)+1.;return a*a/(3.14159*d*d);}
void main(){
  vec3 V=cameraPosition-vW;float dist=length(V);V/=dist;
  vec3 N=normalize(vN);vec3 w=pow(abs(N),vec3(4.));w/=w.x+w.y+w.z;
  vec4 n1=tri(vW*.055,w),n2=tri(vW*.31,w);
  float grainy=n1.b*.6+n2.b*.4;
  N=normalize(N+vec3(n1.r+n2.r*.9,n1.g*.4+n2.g*.5,n1.g-n2.r*.4)*.10);
  // board-marked pours: a fine shadow line every 1.6 m
  float yl=vW.y/1.6;float line=smoothstep(.035,.0,abs(fract(yl)-.5))*(1.-w.y);
  float tone=mix(.045,.105,grainy)*(1.-.35*line)*(.9+.2*fract(sin(floor(yl+.5)*12.7)*43.));
  vec3 alb=tone*vec3(.92,.94,1.08);
  // wet below, dry above
  float wet=1.-smoothstep(.15,2.8+n1.b*2.5,vW.y);wet=max(wet,w.y*.85);
  alb*=mix(1.,.45,wet);float rough=mix(.62,.20,wet)+n2.b*.12;
  vec3 col=vec3(0.);
  // sky light
  vec3 amb=mix(skyGrad(normalize(vec3(N.x,.03,N.z)))*.5,skyGrad(vec3(N.x*.3,1.,N.z*.3)),clamp(N.y*.5+.5,0.,1.));
  amb+=skyGrad(normalize(vec3(N.x,.05,N.z)))*.55;
  col+=alb*amb*1.15;
  // the stick, a warm point light
  vec3 L=uLightPos-vW;float d2=dot(L,L);L/=sqrt(d2);float nl=max(dot(N,L),0.);vec3 H=normalize(L+V);
  vec3 Li=uLightCol*uLightI/(d2+3.);
  col+=Li*nl*(alb*2.4+ggx(max(dot(N,H),0.),max(rough,.16))*.045*(.25+wet));
  // the sun
  float b=smoothstep(.3,1.,uDawn);vec3 sc=mix(vec3(1.,.25,.12),vec3(1.,.60,.36),b)*b*1.9;
  float ns=dot(N,uSun);vec3 Hs=normalize(uSun+V);
  col+=sc*(max(ns,0.)*alb+ggx(max(dot(N,Hs),0.),max(rough,.25))*.035*max(ns,0.)+pow(1.-max(dot(N,V),0.),4.)*.10*max(dot(-V,uSun),0.));
  // caustics thrown up from the water onto the walls
  vec2 cu=vec2(vW.x+vW.z*.7,vW.y*1.3)*.11;
  float c=min(texture2D(tBake,cu+vec2(.013,.02)*uTime).a,texture2D(tBake,cu*.83-vec2(.017,.012)*uTime).a);
  float cy=exp(-max(vW.y,0.)*.42)*(1.-w.y*.8);
  col+=(uLightCol*uLightI/(d2+30.)*6.+sc*.10)*c*cy*.35;
  // wet mirror
  float F=(.03+.97*pow(1.-max(dot(N,V),0.),5.))*(wet*.85+.08);
  vec3 R=reflect(-V,N);R.y=abs(R.y);
  col+=F*(skyGrad(R)+uLightCol*uLightI*airlight(vW,R,60.,uLightPos)*.004);
#ifdef RING
  // the inlaid line of light on the inner face
  float e=abs(vSE.y);float fw=fwidth(vSE.y)*1.3,wd=max(.022,fw);float inl=smoothstep(wd,wd*.35,e)*min(1.,.022/fw)*step(vSE.y,.9),halo=exp(-e*9.);
  float run=smoothstep(uRing*1.25-.25,uRing*1.25-.27,vSE.x);
  vec3 bc=brand(.05+vSE.x*.72);
  col+=bc*(inl*5.5+halo*.16)*run*(.72+.28*uBeat);
#endif
#ifdef STEP
  float rr=vSE.x;float rim=exp(-abs(rr)*70.)+.10*exp(-abs(rr)*9.);
  col+=mix(vec3(1.,.36,.08),brand(vTint),uWake)*rim*(.8+.6*uWake+.35*uBeat*uWake)*(1.-smoothstep(.55,.95,uDawn));
#endif
#ifdef PYLON
  float cap=smoothstep(.965,.985,vSE.x);
  col+=brand(vTint)*cap*uWake*1.5*(.6+.4*uBeat);
#endif
  col=mix(col,fogColor(-V),fogAmount(dist,vW.y));
  gl_FragColor=vec4(col,1.);
}`;

// Crowd of light: camera-facing capsules, thousands of instances.
export const CROWD_VERT = /* glsl */`
attribute vec3 iPos;attribute vec4 iRnd;
uniform float uTime,uBeatPh,uSway,uWake,uPx,uS1,uS2,uS3,uForm,uFog,uDim;
varying vec2 vUv;varying vec3 vC;varying float vA;
vec3 brandc(float t){vec3 c=vec3(.077,.767,1.),v=vec3(.202,.105,1.),m=vec3(1.,.078,.366),a=vec3(1.,.539,.07);t=clamp(t,0.,1.)*3.;return t<1.?mix(c,v,t):t<2.?mix(v,m,t-1.):mix(m,a,t-2.);}
void main(){
  vUv=position.xy;vec3 c=iPos;float r=length(c.xz);
  c.y+=.10*sin(uTime*.6+iRnd.x*6.28);
  float I,a=1.;vec3 col;
#ifdef STORY
  // 300 lights: every one stands for a person
  float id=iRnd.w;
  float s1=id<.5?1.:0.;                       // 1 in 300
  float s2=iRnd.y<.3334?1.:0.;                // fewer than 1 in 3 reach specialist care
  float s3=iRnd.z<.819?1.:0.;                 // 81.9 in 100
  vec3 cool=vec3(.20,.22,.62),warm=vec3(1.,.47,.10);
  float on=mix(.38,mix(.22,2.6,s1),uS1);vec3 k=mix(cool,mix(cool,warm,s1),uS1);
  on=mix(on,mix(.13,1.5,s2),uS2);k=mix(k,mix(cool*.7,vec3(.10,.72,1.),s2),uS2);
  on=mix(on,mix(1.2,.34,s3),uS3);k=mix(k,mix(vec3(.13,.70,1.),vec3(.62,.13,.50),s3),uS3);
  c.y-=uS3*s3*.55;
  float ap=smoothstep(iRnd.x*.6,iRnd.x*.6+.4,uForm);
  I=on*ap;col=k;
#else
  float w=smoothstep(0.,.25,uWake*1.25-(r-14.)/130.-iRnd.x*.08);
  I=w*(.45+iRnd.y*iRnd.y*1.0);col=brandc(fract(iRnd.z));
  col=mix(col,vec3(1.,.50,.16),step(.86,iRnd.w));
#endif
  float ang=sin(uBeatPh*3.14159+r*.055+c.x*.02+iRnd.x*.22)*(.46+iRnd.y*.06)*uSway;
  vec4 mv=viewMatrix*vec4(c,1.);
  vec2 up=vec2(sin(ang),cos(ang)),rt=vec2(up.y,-up.x);
  float h=.44+iRnd.y*.12;
  float px=uPx/max(-mv.z,1.);                   // pixels per world unit
  float wd=max(.27,1.5/px);I*=min(1.,.27*px/1.5);
  mv.xy+=up*(position.y*.5+.5)*(h+wd)+rt*position.x*wd;
  float d=-mv.z;
  I*=exp(-pow(d*.0098*uFog,1.25))*smoothstep(2.,9.,d)*uDim;
  vC=col*I;vA=wd/(h+wd);
  gl_Position=I<.002?vec4(2.,2.,2.,1.):projectionMatrix*mv;
}`;
export const CROWD_FRAG = /* glsl */`
precision highp float;varying vec2 vUv;varying vec3 vC;varying float vA;
void main(){
  vec2 p=vec2(vUv.x*vA,vUv.y);p.y-=clamp(p.y,-(1.-vA)*.86,(1.-vA)*.86);
  float d=length(p)/vA;if(d>1.)discard;
  float core=smoothstep(.27,.12,d),halo=pow(1.-d,3.);
  gl_FragColor=vec4(vC*(halo*.55)+mix(vC,vec3(dot(vC,vec3(.33))),.45)*core*2.6,1.);
}`;

// Frosted tube: gradient core with subsurface-like falloff, layered on MeshPhysicalMaterial.
export const TUBE_GLSL = /* glsl */`
uniform float uGlow,uWarm,uTube0,uTube1,uCoreOnly,uTubeT;varying float vTy;
vec3 tubeGrad(float t){
  vec3 c=vec3(.06,.74,1.),v=vec3(.36,.16,1.),m=vec3(1.,.10,.62);
  vec3 k=mix(c,v,smoothstep(.12,.56,t));k=mix(k,m,smoothstep(.48,.92,t));
  return mix(k,mix(vec3(1.,.42,.10),vec3(1.,.60,.26),t),uWarm);
}`;

export const HALO_FRAG = /* glsl */`
precision highp float;varying vec2 vUv;uniform vec3 uC;uniform float uI,uP;
void main(){float d=length(vUv*2.-1.);gl_FragColor=vec4(uC*uI*pow(max(1.-d,0.),uP),1.);}`;
export const UV_VERT = /* glsl */`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
export const FS_VERT = /* glsl */`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;

// Light painting: the surface swept by the glowing tube.
export const TRAIL_VERT = /* glsl */`attribute vec2 aTU;varying vec2 vT;void main(){vT=aTU;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;
export const TRAIL_FRAG = /* glsl */`
precision highp float;varying vec2 vT;uniform float uI;
void main(){
  vec2 q=clamp(vT,0.,1.);                       // multisampling can extrapolate past the edge: pow of a negative is NaN, and bloom turns it into a white bar
  vec3 c=vec3(.06,.74,1.),v=vec3(.36,.16,1.),m=vec3(1.,.10,.62);float t=q.y;
  vec3 k=mix(c,v,smoothstep(.12,.56,t));k=mix(k,m,smoothstep(.48,.92,t));
  float a=pow(max(1.-q.x,1e-4),2.4);
  float edge=.34+1.4*exp(-(1.-t)*22.)+.35*exp(-t*16.);
  float fil=.86+.14*sin(t*60.);
  gl_FragColor=vec4(k*a*edge*fil*uI,1.);
}`;

export const RING_FRAG = /* glsl */`
precision highp float;varying vec2 vUv;uniform vec3 uC;uniform float uR,uW,uI,uSoft;
void main(){vec2 p=vUv*2.-1.;float d=abs(length(p)-uR);float l=smoothstep(uW,uW*.35,d)+exp(-d*uSoft)*.22;
  l*=smoothstep(1.,.9,length(p));gl_FragColor=vec4(uC*uI*l,1.);}`;

// Half-resolution raymarched mist: stick halo, drifting banks, sun shafts cut by the stone ring.
export const FOG_FRAG = /* glsl */`
precision highp float;precision highp sampler3D;varying vec2 vUv;
uniform sampler2D tDepth;uniform sampler3D tVol;uniform mat4 uInvPV;uniform vec3 uCamP;uniform int uSteps;uniform float uFrame;
uniform vec4 uRingG;uniform float uMist;
${WORLD}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float vol(vec3 p){return texture(tVol,p).r;}
float ringOcc(vec3 p){ // analytic shadow of the monumental ring (plane z=0)
  if(p.z*uSun.z>=0.)return 1.;float s=-p.z/uSun.z;vec2 q=p.xy+uSun.xy*s-uRingG.xy;
  float r=length(q),a=atan(q.y,q.x);float gap=smoothstep(0.,.06,a)*smoothstep(1.05,.99,a);
  float s2=((a<0.?a+6.28318:a)-1.05)/5.233;float th=mix(.75,1.6,clamp(s2,0.,1.));
  float o=smoothstep(th,th+.7,abs(r-uRingG.z));return mix(o,1.,gap);
}
void main(){
  float z=texture2D(tDepth,vUv).x;vec4 w=uInvPV*vec4(vUv*2.-1.,z*2.-1.,1.);vec3 P=w.xyz/w.w;
  vec3 rd=P-uCamP;float D=length(rd);rd/=D;if(z>=.99999)D=1e4;
  // stop at the sea
  if(rd.y<-1e-4)D=min(D,-uCamP.y/rd.y);
  float T=min(D,120.);float dt=T/float(uSteps);
  float j=fract(ign(gl_FragCoord.xy)+uFrame*.618);
  vec3 acc=vec3(0.);float tr=1.;
  float b=smoothstep(.35,1.,uDawn);
  vec3 sunC=mix(vec3(1.,.26,.13),vec3(1.,.60,.34),b)*b;
  float mu=max(dot(rd,uSun),0.);float hg=.10+.9*pow(mu,5.);
  vec3 ambc=fogColor(rd)*1.12;
  for(int i=0;i<uSteps;i++){
    float t=(float(i)+j)*dt;vec3 p=uCamP+rd*t;
    float n=vol(p*vec3(.016,.034,.016)+vec3(uTime*.0022,0.,uTime*.0012));
    float n2=vol(p*vec3(.052,.11,.052)+vec3(-uTime*.005,uTime*.001,0.));
    float bank=smoothstep(.42,.80,n*.7+n2*.36);
    float den=bank*exp(-max(p.y,0.)*.20)*.030*uMist;
    float thin=exp(-max(p.y,0.)*.045)*.0052*uMist*(.55+.9*n);
    vec3 Lv=uLightPos-p;float d2=dot(Lv,Lv);
    vec3 li=ambc*den+uLightCol*uLightI*(den*1.1+thin*.35)/(d2+2.5);
    li+=sunC*(thin*.95+den*.8)*hg*ringOcc(p)*.24;
    float e=exp(-den*dt);acc+=tr*li*dt;tr*=e;
  }
  // smooth core of the halo, so the light never bands
  float nz=vol(uLightPos*.03+rd*.35+vec3(0.,-uTime*.006,uTime*.004));
  acc+=uLightCol*uLightI*airlight(uCamP,rd,D,uLightPos)*.0034*uMist*(.65+.8*nz);
  gl_FragColor=vec4(acc,tr);
}`;
export const COMP_FRAG = /* glsl */`
precision highp float;varying vec2 vUv;uniform sampler2D tScene,tFog;uniform vec2 uHalf;
void main(){vec4 f=vec4(0.);vec2 o=uHalf*.75;
  f+=texture2D(tFog,vUv+vec2(o.x,o.y));f+=texture2D(tFog,vUv+vec2(-o.x,o.y));f+=texture2D(tFog,vUv+vec2(o.x,-o.y));f+=texture2D(tFog,vUv-o);
  f+=texture2D(tFog,vUv)*2.;f/=6.;
  gl_FragColor=vec4(min(texture2D(tScene,vUv).rgb,vec3(40.))*f.a+f.rgb,1.);}`;

export const FINAL_FRAG = /* glsl */`
#include <common>
#include <tonemapping_pars_fragment>
varying vec2 vUv;uniform sampler2D tDiffuse;uniform float uTimeG,uVig,uGrain,uFade,uSat,uSplit;uniform vec2 uRes;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){
  vec2 c=vUv-.5;float r2=dot(c,c);vec2 ca=c*r2*.0045;if(uSplit>0.)ca+=c*uSplit*(.006+r2*.030)+vec2(uSplit*.0022,0.);
  vec3 col=vec3(texture2D(tDiffuse,vUv-ca).r,texture2D(tDiffuse,vUv).g,texture2D(tDiffuse,vUv+ca).b);
  col*=1.-uVig*smoothstep(.12,.62,r2);
  col=max(mix(vec3(dot(col,vec3(.2126,.7152,.0722))),col,uSat),0.);
  col=ACESFilmicToneMapping(col);
  col=mix(col*12.92,1.055*pow(max(col,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,col));
  // film grain, strongest in the lower mids
  float g=h(floor(vUv*uRes)+fract(uTimeG*7.13)*311.)+h(floor(vUv*uRes)+fract(uTimeG*3.71)*177.+9.)-1.;
  float l=dot(col,vec3(.3,.6,.1));col+=g*uGrain*(.35+.65*smoothstep(0.,.25,l)*(1.-smoothstep(.55,1.,l)));
  gl_FragColor=vec4(col*uFade,1.);
}`;
