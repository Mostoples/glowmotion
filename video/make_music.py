"""Original scores. Showreel: 128 BPM, F# minor, 16 bars = 30.000 s. Profile: 80 BPM, D major, 10 bars = 30.000 s."""
import sys, pathlib; from dsp import *; from dsp import _env, _saw
A=pathlib.Path(__file__).parent/'audio'; D=30.; N=int(D*SR); T=np.arange(N)/SR
def auto(pts): x,y=zip(*pts); return np.interp(T,x,y)
def showreel():
    B=60/128; bar=4*B; DR=Bus(D);HT=Bus(D);BS=Bus(D);CH=Bus(D);PD=Bus(D);PL=Bus(D);FX=Bus(D);LD=Bus(D)
    F=[(42,(54,57,61,66)),(38,(54,57,62,66)),(45,(52,57,61,64)),(40,(52,56,59,64))]   # F#m D A E
    prog=[0,1, 0,1,2,3, 0,1,2, 1,0, 1,3, 2, 0,0]
    k=kick();cl=clap();h1=hat(70);h2=hat(16,15,.3);sh=shaker(); kt=[]
    for b in range(16):
        t0=b*bar; root,ch=F[prog[b]]
        full= 2<=b<9; groove=b in(5,6,7,8)
        # drums
        if full or b in(11,):
            for q in range(4): DR.add(t0+q*B,k,.95); kt.append(t0+q*B)
        if b in(0,9,10):   # heartbeat (lub-dub)
            for q in((0,.5) if 0 else (0,)):
                DR.add(t0,k,.5);DR.add(t0+.62*B,k,.3);DR.add(t0+2*B,k,.5);DR.add(t0+2.62*B,k,.3);kt+= [t0,t0+2*B]
        if full:
            for q in(1,3): DR.add(t0+q*B,cl,.62)
            for q in range(4): HT.add(t0+(q+.5)*B,h2,.55)
            for s in range(16): HT.add(t0+s*B/4,pan(sh,.35*(-1)**s),(.34 if s%2 else .2))
            if b%2: HT.add(t0+3.75*B,h1,.5)
        if groove:
            for q in(.75,2.25,3.5): HT.add(t0+q*B,h1,.55)
            for i,(q,f) in enumerate(((2.5,150),(2.75,125),(3.25,105))):  # toms
                m=int(.3*SR);t=np.arange(m)/SR; DR.add(t0+q*B,pan(np.sin(2*np.pi*np.cumsum(f*(1+.6*np.exp(-t*30)))/SR)*np.exp(-t*12)*np.clip((.3-t)/.05,0,1),(-.4,0,.4)[i]),.4)
        if b==11:
            for q in(1,3): DR.add(t0+q*B,cl,.4)
        if b==12:  # snare build
            for i in range(24):
                s=i/8 if i<16 else 2+(i-16)/4*1 ; 
            tt=[0,.5,1,1.5,2,2.25,2.5,2.75]+[3+j/8 for j in range(7)]
            for i,s in enumerate(tt): DR.add(t0+s*B,hp(cl[0],400),.16+.4*i/len(tt))
        # bass: offbeat 8ths with sub
        if full or b==11:
            pat=[(.5,0),(1.5,0),(2.5,0),(3.25,12),(3.5,0)] if not groove else [(.25,0),(.75,0),(1.5,12),(2.25,0),(2.75,0),(3.5,7)]
            for q,o in pat:
                f=mtof(root-12+o); n=int(.30*SR); t=np.arange(n)/SR
                s=_saw(f,0,n,SR)*.55+_saw(f*1.006,.4,n,SR)*.45; s=lp(s,180+1700*np.exp(-t*13),.55)+.75*np.sin(2*np.pi*f*t)
                BS.add(t0+q*B,np.tanh(s*1.2)*adsr(n,.004,.16,.55,.07),.62)
        # chords
        n=int((bar+.25)*SR)
        for i,m in enumerate(ch):
            PD.add(t0,supersaw(mtof(m),n,5,.10,b*10+i)*adsr(n,.25,2,.8,.25,bar),.16)
        if full:
            for q in((0,.75,1.5,2.5,3.25) if not groove else (0,1.5,3)):
                n=int(.42*SR)
                for i,m in enumerate(ch+(ch[1]+12,)): CH.add(t0+q*B,supersaw(mtof(m+12),n,7,.2,b*10+i)*adsr(n,.004,.14,.35,.16,.2),.17)
        # arpeggio
        if b!=14 and b<14:
            ar=[ch[0],ch[2],ch[3],ch[1]+12,ch[2]+12,ch[3],ch[2],ch[1]]
            for s in range(16):
                f=mtof(ar[s%8]+12); n=int(.24*SR); t=np.arange(n)/SR
                x=lp(_saw(f,.1,n,SR)*.6+np.sign(np.sin(2*np.pi*f*t))*.25,500+4200*np.exp(-t*20),.5)*np.exp(-t*11)*np.clip(t/.002,0,1)
                PL.add(t0+s*B/4,pan(x,.6*np.sin(s*1.7+b)),.32 if s%4 else .42)
    # lead motif (bells doubled with a soft square)
    mot=[(0,73),(.75,69),(1.5,71),(2.5,69),(3,66), (4,69),(4.75,66),(5.5,69),(6.5,71),(7,73)]
    for start,g in((2,.55),(4,.55),(11,.45)):
        for q,m in mot:
            if start==4 and q>=4: m={69:71,66:68,71:73,73:76}[m]
            f=mtof(m+12); LD.add(start*bar+q*B,bell(f,1.6),g*.6)
            n=int(.5*SR);t=np.arange(n)/SR; LD.add(start*bar+q*B,lp(_saw(f/2,0,n,SR)+_saw(f/2*1.007,.3,n,SR),900+2500*np.exp(-t*8),.3)*adsr(n,.01,.2,.4,.2,.28),g*.3)
    for i,m in enumerate((66,69,73,78,81,85)): LD.add(14*bar+i*.0,bell(mtof(m),3.4),.42 if i<4 else .2)
    for i,(q,m) in enumerate(((1,85),(2,81),(3,78),(4.5,73))): LD.add(14*bar+q*B,bell(mtof(m),2.6),.3)
    # final chord
    n=int(3.7*SR)
    for i,m in enumerate((42,54,57,61,66,69,73)): CH.add(14*bar,supersaw(mtof(m+(12 if i else 0)),n,7,.16,300+i)*adsr(n,.005,1.2,.35,1.6,1.8),.16)
    # fx
    n=int(bar*SR);p=np.linspace(0,1,n); FX.add(12*bar,lp(_saw(110,.0,n,SR)*0+np.sin(2*np.pi*np.cumsum(220*2**(p*2))/SR),3000)*p**2,.10)
    # sidechain
    sc=np.ones(N)
    for t in kt:
        i=int(t*SR);m=min(N-i,int(.36*SR)); sc[i:i+m]=np.minimum(sc[i:i+m],.22+.78*np.clip(np.arange(m)/m,0,1)**1.4)
    sm=int(.003*SR);sc=np.convolve(sc,np.ones(sm)/sm,'same')
    s2=.45+.55*sc
    cutp=auto([(0,150),(.95,170),(2.95,1300),(3.3,1500),(16.8,2200),(16.9,700),(20.6,1400),(22.5,2200),(24.3,4200),(24.42,500),(25.62,6500),(26.25,5000),(30,500)])
    pd=np.stack([lp(PD.b[c],cutp) for c in(0,1)]); cutl=auto([(0,190),(.95,240),(2.95,3600),(3.3,5000),(16.85,5000),(16.9,1100),(20.6,2400),(24.3,7000),(24.42,700),(25.62,9000),(30,6000)])
    pl=np.stack([lp(PL.b[c],cutl) for c in(0,1)]); pg=auto([(0,.9),(3.7,1.2),(3.76,.55),(11.2,.6),(16.8,.5),(16.9,1.0),(24.3,1.1),(24.42,.7),(25.62,1.5),(26.2,.6)])
    ch=eq_hp(CH.b,180);ch=np.stack([lp(c,7500) for c in ch])
    ir=reverb_ir(2.6,1);big=reverb_ir(4.2,2,4000)
    dl=pingpong(pl*pg*.8+LD.b*.5,B*.75)
    mus=pd*sc*.95*auto([(0,1.5),(3.7,1.5),(3.76,.75),(16.8,.75),(16.95,1.35),(24.3,1.4),(24.42,.9),(25.62,1.9),(26.2,.9),(30,1)])+ch*sc*.85+pl*pg*s2*.8+LD.b*.9+dl*.42*s2
    mix=DR.b*.92+HT.b*.55*s2+BS.b*(.35+.65*sc)*.9+mus+FX.b*.7
    mix+=verb(eq_hp(ch*.5*sc+LD.b*.6+pl*pg*.25+HT.b*.05+pd*.2,250),ir)*.30+verb(eq_hp(FX.b*.5+LD.b*.25,200),big)*.24
    # L-cut: the groove of the game echoes on, far away, under the watch shot
    ec=np.zeros((2,N)); i0=int((9*bar-2*B)*SR);i1=int(9*bar*SR); seg=mix[:,i0:i1]*np.linspace(0,1,i1-i0)**.5; ec[:,i0:i1]=seg; e=pingpong(ec,B*1.5,.5,5); e=np.stack([lp(e[c],1100) for c in(0,1)])
    # dead air before the reveal (0.40 s) and a shorter breath before the end card
    gate=auto([(0,0),(.03,1),(2.94,1),(2.97,0),(3.748,0),(3.75,1),(25.60,1),(25.64,0),(26.248,0),(26.25,1),(28.6,1),(29.95,0),(30,0)])
    mix=shelf_low_mono(eq_hp(mix*gate+verb(e,big)*.35+e*.5,28))*.55
    return dict(music=comp(mix),sfx=showreel_sfx(B,bar,ir,big),ambience=ambience(N,3)*auto([(0,.0),(.5,1),(2.93,1.15),(3.02,.12),(3.3,.12),(3.75,.5),(16.6,.35),(17.2,1.),(20.4,.9),(21,.6),(24.3,.4),(24.5,.25),(25.5,1.3),(25.66,.9),(25.9,.8),(26.3,.5),(28,1),(29.95,0),(30,0)])*.055)
def ambience(n,seed):
    """night sea (slow decorrelated swells) + low venue air"""
    r=np.random.default_rng(seed); t=np.arange(n)/SR; out=[]
    for c in(0,1):
        w=r.standard_normal(n); sw=.5+.5*np.sin(2*np.pi*t/7.3+c*.9); sw2=.5+.5*np.sin(2*np.pi*t/4.7+1.4+c*.6)
        out.append(lp(w,380+900*sw**2,.1)*(.35+.9*sw**2)+hp(lp(r.standard_normal(n),5200,0),1500)*.10*sw2**3+lp(r.standard_normal(n),140,0)*1.6)
    x=np.stack(out); m=x.mean(0); return x*.75+m*.25
def braam(f,dur=2.6,bright=1500):
    """warm brass-like braam: root, fifth, octave; a swell that opens, plus sub. No dissonance."""
    n=int(dur*SR);t=np.arange(n)/SR; e=np.clip(t/.035,0,1)*np.exp(-np.maximum(0,t-.25)*1.7)*np.clip((dur-t)/.3,0,1); x=np.zeros((2,n))
    for r,g in((1,1),(1.5,.45),(2,.6),(3,.18)): x+=supersaw(f*r,n,5,.11,int(r*9))*g
    c=120+bright*np.exp(-np.maximum(0,t-.12)*2.6)*np.clip(t/.10,0,1); x=np.stack([lp(np.tanh(x[k]*.8),c,.25) for k in(0,1)])*e
    return x+np.sin(2*np.pi*f*t)*e*.7
def reverse_cym(d,seed=31):
    n=int(d*SR);p=np.arange(n)/n; w=np.random.default_rng(seed).standard_normal((2,n)); return np.stack([hp(lp(w[k],2500+7500*p**2,0),900) for k in(0,1)])*p**4*np.clip((1-p)*d/.006,0,1)*.7
def riser(d,seed=32,f0=110):
    n=int(d*SR);p=np.arange(n)/n; tone=supersaw(1,2)*0; ph=2*np.pi*np.cumsum(f0*2**(p*2))/SR
    return noise_sweep(d,260,6500,seed)*.55+st(lp(np.sin(ph)+.4*np.sin(2*ph)+.25*np.sin(3.01*ph),2500)*p**2.2*np.clip((1-p)*d/.01,0,1))*.22
def click(seed=33):
    n=int(.09*SR);t=np.arange(n)/SR;r=np.random.default_rng(seed); a=lambda d,f,g:np.where(t>=d,np.exp(-(t-d)*190)*np.sin(2*np.pi*f*(t-d)),0)*g
    return a(0,2300,.5)+a(0,410,.7)+a(.042,3100,.35)+a(.042,620,.35)+hp(r.standard_normal(n),3000)*(np.exp(-t*900)+.6*np.where(t>=.042,np.exp(-(t-.042)*900),0))*.5
def undock(seed=34):
    n=int(.5*SR);t=np.arange(n)/SR;r=np.random.default_rng(seed); s=bp(r.standard_normal(n),900+2600*t/.5,.4)*np.sin(np.pi*np.clip(t/.28,0,1))**2*.35
    k=np.where(t>=.2,np.exp(-(t-.2)*60)*(np.sin(2*np.pi*190*(t-.2))+.5*np.sin(2*np.pi*870*(t-.2))+.25*np.sin(2*np.pi*2140*(t-.2))),0); return s+k*.7
def tap(seed=35):
    n=int(.12*SR);t=np.arange(n)/SR; return np.exp(-t*95)*(np.sin(2*np.pi*1150*t)*.4+np.sin(2*np.pi*260*t)*.6)+hp(np.random.default_rng(seed).standard_normal(n),4000)*np.exp(-t*1200)*.4
def lubdub():
    n=int(.55*SR);t=np.arange(n)/SR; o=lambda d,f,g:np.where(t>=d,np.exp(-(t-d)*21)*np.clip((t-d)/.008,0,1)*(np.sin(2*np.pi*f*(t-d)*(1+.25*np.exp(-np.maximum(t-d,0)*30)))+.35*np.sin(4*np.pi*f*(t-d))),0)*g
    x=o(0,58,1)+o(.21,74,.62); return np.tanh((x+lp(np.random.default_rng(3).standard_normal(n),240,0)*(o(0,1e-9,0)+np.exp(-t*24))*.35)*1.3)
def hum(d,f=92.5):
    n=int(d*SR);t=np.arange(n)/SR; x=sum(np.sin(2*np.pi*f*k*t+k)*a for k,a in((1,.6),(2,.5),(3,.22),(4,.12),(6,.05))); return lp(x,150+1600*(t/d)**1.5,.2)*np.clip(t/.25,0,1)*np.clip((d-t)/.03,0,1)*(.4+.6*t/d)
def zoom(d,out=False,seed=50,peak=.86):
    """whoosh that follows an exponential camera move: slow air, then a rush that is loudest just before the camera stops. out=True opens downwards and wide."""
    n=int(d*SR);p=np.arange(n)/n; r=np.random.default_rng(seed); v=np.where(p<peak,(p/peak)**3.2,np.clip((1-p)/(1-peak),0,1)**1.3)
    c=(4200*(1-.82*p) if out else 260+5200*np.clip(p/peak,0,1)**2.4); w=[bp(r.standard_normal(n),c*(1+.12*k),.38) for k in(0,1)]; lo=lp(r.standard_normal(n),160+260*v,.1)*1.6
    tone=np.sin(2*np.pi*np.cumsum((190*2**(-1.6*p) if out else 70*2**(1.6*p)))/SR)*.35
    return np.stack([(w[k]+lo*.6+tone)*v for k in(0,1)])*1.25
def crowd_wave(seed):
    """thousands of light sticks moving at once: a wide, soft swish. No voices."""
    n=int(.42*SR);p=np.arange(n)/n;r=np.random.default_rng(seed); e=np.sin(np.pi*p**.5)**2*(1-p)**.6
    return np.stack([bp(r.standard_normal(n),700+2200*(1-p),.15)*e for _ in(0,1)])*1.1
def showreel_sfx(B,bar,ir,big):
    S=Bus(D);W=Bus(D)  # S dry/close, W sends to the big hall
    def land(t,g=1.,f=46): S.add(t,boom(1.5,f),.34*g);W.add(t,boom(1.2,f),.10*g)     # the sub lands on the frame the camera stops
    def move(t0,t1,g=.4,out=False): d=(t1-t0)*1.16; x=zoom(d,out,int(t1*20)); S.add(t0,x,g);W.add(t0,x,g*.35)   # loudest at t1
    # 0-2.95 the camera sinks into the light: click, hum, riser, suck-back. 2.95-3.30 dead air. 3.30-3.75 thrown back. 3.75 braam and sub.
    S.add(2*B,click(),.55);W.add(2*B,click(),.18);S.add(2*B+.05,hum(2.95-2*B-.05),.19);S.add(.75,riser(2.2),.36);S.add(2.0,reverse_cym(.95),.34)
    move(3.30,3.75,.62,True)
    for t,f,g in((2*bar,46.25,.62),(14*bar,46.25,.52)): S.add(t,braam(f),g*.55);W.add(t,braam(f),g*.35);S.add(t,boom(2.8,40),.5*g*1.4);S.add(t,noise_sweep(1.6,8000,900,int(t*9),False,.2),.20)
    move(3*bar-.32,3*bar+.05,.42);land(3*bar+.05,.8)
    S.add(3*bar+.25,hum(1.2,69.3),.10)                       # dolly zoom: a rising hum while the world stretches
    move(7.05,4*bar,.55);land(4*bar,1.05)
    # the closed controller leaves its dock (soft contact, then air) while the camera orbits; then the crowd answers each beat
    move(4*bar-.02,4*bar+.45,.22,True);S.add(4*bar+.30,undock(40),.34);W.add(4*bar+.30,undock(40),.12);S.add(4*bar+.35,hum(1.35,92.5),.12);S.add(4*bar+.9,whoosh(1.1,61),.20)
    move(5*bar-.38,5*bar,.40,True);land(5*bar,.7)
    for i in range(4): W.add(5*bar+i*B+.03,crowd_wave(90+i),.26);S.add(5*bar+i*B+.03,crowd_wave(90+i),.13)     # the crowd answers every swing
    # four swings on four beats, panned with the picture: left, up, right, down
    for i,pans in enumerate((((.0,-.95),),((-.95,-.35),(.95,.35)),((.0,.95),),((-.4,-.95),(.4,.95)))):
        for h,(a,b) in enumerate(pans):
            n=int(.36*SR);p=np.arange(n)/n; w=bp(np.random.default_rng(70+i*3+h).standard_normal(n),(350+60*h)+3600*np.sin(np.pi*p)**2,.4)*np.sin(np.pi*p**.75)**3; q=((a+(b-a)*p)+1)*np.pi/4
            x=np.stack([w*np.cos(q),w*np.sin(q)])*(1.25 if len(pans)==1 else .95); S.add(5*bar+i*B-.20,x,.62);W.add(5*bar+i*B-.20,x,.2)
    S.add(5*bar-.30,reverse_cym(.3),.16)
    # game one: hits with the coach, a push, a pull-back
    move(6*bar-.30,6*bar,.46);land(6*bar,.9)
    for i in range(6): S.add(6*bar+i*B,pan(bell(mtof((78,81,85,81,78,73)[i]+12),.5,.5),(-.6,-.2,.2,.6)[i%4]),.10)
    move(6.5*bar-.2,6.5*bar+.2,.30,True);land(6.5*bar+.02,.45)
    # game two: dive in, two beats of lane, the drop on bar 8, the train passing left to right
    move(7.5*bar-.28,7.5*bar,.46);land(7.5*bar,.8);S.add(8*bar-.9,riser(.88,64,110),.26);S.add(8*bar-.5,reverse_cym(.48,65),.20)
    S.add(8*bar,braam(46.25,1.5,1900),.30);W.add(8*bar,braam(46.25,1.5,1900),.12);land(8*bar,1.1,40);move(8*bar,8*bar+.7,.22,True)
    n=int(1.2*SR);p=np.arange(n)/n;v=np.sin(np.pi*p)**2;tr=(bp(np.random.default_rng(66).standard_normal(n),900-420*p,.3)+.5*lp(np.random.default_rng(67).standard_normal(n),160))*v*(1+.35*np.sin(2*np.pi*13*p*1.2));g=p*np.pi/2
    S.add(8.5*bar-.25,np.stack([tr*np.cos(g),tr*np.sin(g)]),.34)
    # watch: the air opens up, close-mic heartbeat (mono, dry) at about 96 BPM, and into the pulse wave
    move(9*bar-.32,9*bar,.44);land(9*bar,.55,42);S.add(9*bar+.02,tap(),.34)
    h=lubdub()
    for i in range(3): S.add(9*bar+.18+i*.625,h,.66)
    move(10*bar-.40,10*bar,.46);land(10*bar,.6);move(10*bar,10*bar+.40,.20,True)
    for i in range(4): S.add(10*bar+.30+i*.12,pan(tap(80+i),-.4),.15)
    move(11*bar-.24,11*bar,.34);land(11*bar,.45)
    for i,m in enumerate((78,85,90)): W.add(11*bar+.02+i*.07,bell(mtof(m),2.2),.14);S.add(11*bar+.02+i*.07,bell(mtof(m),1.6),.09)
    move(12*bar-.38,12*bar,.46);land(12*bar,.7);move(12*bar,12*bar+.45,.22,True)
    for i in range(3): S.add(12*bar+.2+i*B,pan(tap(90+i),(-.45,0,.45)[i]),.26)
    # powers of ten: one point of sound opens to the whole sea, a held breath, then through the ring
    x=zoom(1.45,True,77,.62); S.add(24.40,x,.60);W.add(24.40,x,.35); S.add(24.375,hum(1.2,92.5),.16);S.add(24.1,riser(1.5,41,92.5),.40)
    for i in range(26): r=np.random.default_rng(400+i); t=24.75+.85*(i/26)**.7; W.add(t,pan(bell(mtof((78,81,85,88,90,93)[int(r.integers(6))]),1.4,.6),float(r.uniform(-.95,.95))),.035+.002*i)
    move(25.90,14*bar,.62)
    x=S.b+verb(eq_hp(S.b*.22,180),ir)*.35+verb(eq_hp(W.b,110),big)*.55+pingpong(W.b,B*1.5,.45,5)*.35
    x*=auto([(0,1),(2.94,1),(2.965,0),(3.29,0),(3.31,1),(25.62,1),(25.70,.22),(25.88,.12),(25.92,1),(28.7,1),(29.95,0),(30,0)])
    return shelf_low_mono(eq_hp(x,24))*.62
def profile():
    B=.75;bar=3.; PN=Bus(D);ST=Bus(D);BS=Bus(D);PC=Bus(D);BL=Bus(D);FX=Bus(D)
    #      Dadd9            Bm7              Gmaj9            A sus             ...
    C=[(38,(57,62,66,69)),(35,(57,62,66,69)),(43,(59,62,66,69)),(45,(59,61,64,69)),(38,(57,62,66,69)),(42,(57,61,64,69)),(43,(59,62,66,71)),(45,(57,62,64,69)),(43,(59,62,66,69)),(38,(57,62,66,69))]
    rng=np.random.default_rng(12)
    for b,(r,ch) in enumerate(C):
        t0=b*bar; hum=lambda:rng.uniform(-.008,.010)
        if b==9:
            for i,m in enumerate((38,50,57,62,66,69,74)): PN.add(t0+i*.045,felt(mtof(m),3,.62),.95)
            BL.add(t0+.9,bell(mtof(81),2),.22);BL.add(t0+1.5,bell(mtof(86),1.5),.18)
        else:
            PN.add(t0+max(0,hum()),felt(mtof(r+(12 if r<40 else 0)),3.4,.55),.9)
            pat=[(0.0,1),(.5,2),(1,3),(1.5,2),(2,1),(2.5,3),(3,2),(3.5,0)] if b>1 else [(0,1),(1,2),(2,3),(3,2)]
            for q,i in pat: PN.add(t0+q*B+max(0,hum()),felt(mtof(ch[i]),2.6,.42+.12*(q%2==0)+rng.uniform(-.04,.04),b),.62)
        # string pad: filtered detuned saws, slow attack, vibrato by detune
        n=int((bar+1.3)*SR)
        for i,m in enumerate(ch[:3]+(r+12,)): ST.add(t0-.25,supersaw(mtof(m),n,5,.09,b*9+i)*adsr(n,.9,3,.85,1.2,bar+.1),.2)
        if b>=2 and b<9:
            nb=int(1.5*SR);t=np.arange(nb)/SR
            for q,o in((0,0),(2.5,0)):
                f=mtof(r if r<40 else r-12 if r-12>=33 else r); BS.add(t0+q*B,(np.sin(2*np.pi*f*t)+.25*np.sin(4*np.pi*f*t))*adsr(nb,.02,.7,.4,.3,1.1),.42)
            sh=shaker()
            for s in range(8): PC.add(t0+s*B/2+max(0,hum()),pan(sh,.3*(-1)**s),.16 if s%2 else .10)
            k=lp(kick(.35,110,46,.03),700)
            for q in(0,2.5): PC.add(t0+q*B,k,.42)
            m=int(.14*SR);tt=np.arange(m)/SR; rim=(np.sin(2*np.pi*820*tt)*.5+bp(rng.standard_normal(m),1900,.6)*.6)*np.exp(-tt*48)
            for q in(1,3): PC.add(t0+q*B,pan(rim,.15),.17)
    # sparse melody with bells, avoids crowding the voice
    for q,m in((8,74),(9.5,78),(11,81),(16,78),(17.5,76),(19,74),(24,79),(25.5,78),(27,74),(28,76),(32,81),(33.5,79),(35,78)): BL.add(q*B,bell(mtof(m),2.2,.6),.17)
    stg=np.stack([lp(ST.b[c],auto([(0,320),(5.5,420),(7.2,1500),(18,1700),(24,2100),(27,1900),(30,700)])) for c in(0,1)])
    ir=reverb_ir(3.0,5,4200)
    pn=np.stack([lp(c,auto([(0,900),(5.6,1100),(7.4,5200),(30,5200)])) for c in PN.b])
    mix=pn*.95+stg*.55+BS.b*.7+PC.b*.8+BL.b*.7+FX.b
    mix+=verb(eq_hp(pn*.5+BL.b*.9+stg*.25+PC.b*.12,200),ir)*.34+pingpong(BL.b,B*.75,.4)*.35
    # muffled until the light wakes at 7.0 s, with a soft 0.3 s breath before it
    mix*=auto([(0,0),(.02,1),(6.62,1),(6.70,.06),(6.97,.06),(7.0,1),(28.7,1),(29.95,0),(30,0)])
    S=Bus(D)
    S.add(5.7,riser(.98,51,73.4),.07);S.add(5.95,reverse_cym(.72,52),.07);S.add(6.90,click(),.16);S.add(7.0,braam(36.7*1,2.6,700),.10);S.add(7.0,boom(2.4,38),.16)
    # zoom-throughs: air that follows the camera in, a soft low landing, and out again
    for i,t in enumerate((7.0,9.2,11.4,15.15,16.95)): S.add(t-.42,zoom(.49,False,200+i),.10);S.add(t,zoom(.75,True,210+i,.2),.06);S.add(t,boom(1.4,44),.06)
    for t in(18.6,21.4): S.add(t-.3,whoosh(1.0,int(t*7)),.045)
    S.add(27.3,zoom(2.1,True,230,.5),.13);S.add(27.2,riser(1.0,53,73.4),.05);S.add(28.0,braam(36.7,2.2,600),.07)   # one light, then many
    for i in range(18): r=np.random.default_rng(500+i); S.add(27.9+1.5*i/18,pan(bell(mtof((74,78,81,86,90)[int(r.integers(5))]),1.3,.5),float(r.uniform(-.9,.9))),.014)
    for t in(11.75,13.4,17.3): S.add(t,tap(int(t)),.11)
    for i in range(4): S.add(11.75+i*.625,lubdub(),.15)
    S.add(27.45,bell(mtof(81),2.2),.05)
    sf=S.b+verb(eq_hp(S.b,150),reverb_ir(3.6,6,3500))*.35
    m=comp(shelf_low_mono(eq_hp(mix,30))*.6,-18,1.8,.02,.25)
    return dict(music=m,sfx=shelf_low_mono(sf)*auto([(0,1),(28.8,1),(29.95,0),(30,0)]),ambience=ambience(N,8)*auto([(0,0),(1,1),(6.6,.9),(6.75,.35),(7,.8),(27,.7),(29.9,0),(30,0)])*.022)
def wide(x,k=1.9):
    m=(x[0]+x[1])/2; d=(x[0]-x[1])/2; d=eq_hp(np.stack([d,d]),180)[0]*k; return np.stack([m+d,m-d])
def monocheck(x,name):
    m=x.mean(0); l=lambda y:10*np.log10((y**2).mean()+1e-12); c=np.corrcoef(x[0],x[1])[0,1]; print(name,'stereo corr %.2f'%c,'mono loss %.1f dB'%(l(m)-(l(x[0])+l(x[1]))/2))
def finish(name,st_,target=-14.):
    st_={k:(wide(v) if k in('music','ambience') else v) for k,v in st_.items()}; mix=sum(st_.values()); g=master(mix,A/f'{name}_mix.wav',target,-2.9 if name=='showreel' else -2.0); monocheck(g,name)
    sc=.9/max(.9,max(np.abs(v).max() for v in st_.values()))  # one common gain, so the stems sum to the pre-master mix
    for k,v in st_.items(): save(A/f'{name}_stem_{k}.wav',v*sc); print('  stem',k,'rms %.1f dB'%(20*np.log10(np.sqrt((v**2).mean())+1e-9)))
def vo_stem():
    """places the voice lines, light EQ/compression, small room"""
    from scipy.io import wavfile as wf; sch=json.load(open(A/'vo_schedule.json')); V=Bus(D)
    for i,x in enumerate(sch):
        sr,w=wf.read(A/f'vo{i}.wav'); w=w.astype(float)/32768; V.add(x['at'],st(w))
    v=eq_hp(V.b,85); pres=np.stack([bp(c,3800,.2) for c in v]); v=v+pres*.12; v=v/np.abs(v).max()*.8; v=comp(v,-22,2.6,.006,.12); v=v/np.abs(v).max()*.8
    return v+verb(eq_hp(v,250),reverb_ir(.7,9,3500,.008))*.05
if __name__=='__main__':
    w=sys.argv[1:] or['showreel','profile']
    if 'showreel' in w: finish('showreel',showreel())
    if 'profile' in w:
        p=profile(); v=vo_stem(); e=_env(np.abs(v).max(0),np.exp(-1/(.03*SR)),np.exp(-1/(.35*SR))); duck=1-.66*np.clip(e/.08,0,1)
        p['music']=p['music']*duck*.72; p['sfx']*=.85-.35*np.clip(e/.10,0,1); p['voice']=v; finish('profile',p)
