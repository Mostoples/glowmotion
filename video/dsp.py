"""Small synthesis toolkit (numpy + numba). Everything is generated, no samples, no licences."""
import numpy as np, subprocess, json, re
from numba import njit
from scipy.signal import fftconvolve, butter, sosfilt
from scipy.io import wavfile
SR=48000
def mtof(m): return 440*2**((np.asarray(m,float)-69)/12)
@njit(cache=True)
def _saw(freq,phase,n,sr):
    out=np.empty(n); p=phase; dt=freq/sr
    for i in range(n):
        v=2*p-1
        if p<dt: x=p/dt; v-=x+x-x*x-1
        elif p>1-dt: x=(p-1)/dt; v-=x*x+x+x+1
        out[i]=v; p+=dt
        if p>=1:p-=1
    return out
@njit(cache=True)
def svf(x,cut,res,mode,sr):
    """TPT state variable filter, per-sample cutoff. mode 0 LP 1 HP 2 BP"""
    a=0.;b=0.;out=np.empty(len(x)); k=2-2*res
    for i in range(len(x)):
        g=np.tan(np.pi*min(max(cut[i],20.),sr*.45)/sr); h=1/(1+g*(g+k))
        v1=h*(a+g*(x[i]-b)); v2=b+g*v1; a=2*v1-a; b=2*v2-b
        out[i]=v2 if mode==0 else (x[i]-k*v1-v2 if mode==1 else v1)
    return out
def lp(x,c,res=.2): 
    c=np.broadcast_to(np.asarray(c,float),len(x)).copy(); return svf(x,c,res,0,SR)
def hp(x,c,res=.2):
    c=np.broadcast_to(np.asarray(c,float),len(x)).copy(); return svf(x,c,res,1,SR)
def bp(x,c,res=.5):
    c=np.broadcast_to(np.asarray(c,float),len(x)).copy(); return svf(x,c,res,2,SR)
def adsr(n,a,d,s,r,hold=None):
    """hold = gate length in s"""
    t=np.arange(n)/SR; hold=(n/SR-r) if hold is None else hold
    e=np.where(t<a,t/max(a,1e-4),s+(1-s)*np.exp(-(t-a)/max(d,1e-4)))
    g=np.interp(hold,t,e); return np.where(t<hold,e,g*np.exp(-(t-hold)/max(r/4,1e-4)))*np.clip((n/SR-t)/.005,0,1)
def st(l,r=None): return np.stack([l,l if r is None else r])
def pan(x,p): a=(p+1)*np.pi/4; return np.stack([x*np.cos(a),x*np.sin(a)])*1.2
def supersaw(f,n,voices=7,det=.14,seed=0):
    rng=np.random.default_rng(seed); L=np.zeros(n);R=np.zeros(n)
    for v in range(voices):
        d=(v/(voices-1)*2-1); s=_saw(f*2**(d*det/12),rng.random(),n,SR); a=(d*.9+1)*np.pi/4*(1); L+=s*np.cos(a);R+=s*np.sin(a)
    return np.stack([L,R])/voices**.6
def reverb_ir(sec=2.5,seed=1,dark=5000,pre=.02):
    rng=np.random.default_rng(seed); n=int(sec*SR); t=np.arange(n)/SR; out=[]
    for c in range(2):
        x=rng.standard_normal(n)*np.exp(-t*6.9/sec); x=lp(x,300+dark*np.exp(-t*3/sec),0); x=hp(x,220,0)
        out.append(np.concatenate([np.zeros(int(pre*SR)),x*np.clip(t/.015,0,1)]))
    ir=np.stack(out); return ir/np.sqrt((ir**2).sum(1,keepdims=True))
def verb(x,ir): return np.stack([fftconvolve(x[c],ir[c])[:x.shape[1]] for c in (0,1)])
def pingpong(x,t,fb=.42,n=6):
    out=np.zeros_like(x); d=int(t*SR); y=x
    for k in range(1,n):
        y=lp(y[0],4500*.85**k),lp(y[1],4500*.85**k); y=np.stack([y[1],y[0]])*fb
        s=d*k
        if s>=x.shape[1]:break
        out[:,s:]+=y[:,:x.shape[1]-s]
    return out
class Bus:
    def __init__(s,dur): s.b=np.zeros((2,int(dur*SR)),np.float32)
    def add(s,t,x,g=1.):
        if x.ndim==1:x=st(x)
        i=int(round(t*SR)); j=0
        if i<0:j=-i;i=0
        m=min(x.shape[1]-j,s.b.shape[1]-i)
        if m>0:s.b[:,i:i+m]+=x[:,j:j+m]*g
def kick(n=.42,f0=165,f1=47,click=.35,seed=3):
    m=int(n*SR);t=np.arange(m)/SR; f=f1+(f0-f1)*np.exp(-t*34)+260*np.exp(-t*260)
    x=np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*7.5)*np.clip((n-t)/.03,0,1)
    x+=click*hp(np.random.default_rng(seed).standard_normal(m),2500)*np.exp(-t*420)
    return np.tanh(x*1.7)*.85
def clap(seed=4):
    m=int(.35*SR);t=np.arange(m)/SR;x=np.random.default_rng(seed).standard_normal((2,m)); e=np.zeros(m)
    for d in(0,.011,.021):e+=np.where(t>=d,np.exp(-(t-d)*170),0)*.6
    e+=np.where(t>=.028,np.exp(-(t-.028)*17),0)*.75
    return np.stack([hp(bp(x[c],1500,.45),500)*e for c in(0,1)])*1.5
def hat(dec=55,seed=5,m=.2):
    m=int(m*SR);t=np.arange(m)/SR; x=np.random.default_rng(seed).standard_normal((2,m))
    return np.stack([hp(hp(x[c],7500),6500) for c in(0,1)])*np.exp(-t*dec)*np.clip(t/.001,0,1)*.5
def shaker(seed=6):
    m=int(.11*SR);t=np.arange(m)/SR;return bp(np.random.default_rng(seed).standard_normal(m),6500,.3)*np.sin(np.pi*np.clip(t/.11,0,1))**2*.5
def noise_sweep(dur,c0,c1,seed=7,up=True,q=.45):
    m=int(dur*SR);p=np.linspace(0,1,m);x=np.random.default_rng(seed).standard_normal((2,m)); c=c0*(c1/c0)**p
    e=p**2.2 if up else (1-p)**2.4
    return np.stack([bp(x[k],c,q) for k in(0,1)])*e*np.clip((dur-np.arange(m)/SR)/.01,0,1)*np.clip(np.arange(m)/SR/.004,0,1)
def whoosh(dur=.6,seed=8):
    m=int(dur*SR);p=np.linspace(0,1,m);x=np.random.default_rng(seed).standard_normal(m); e=np.sin(np.pi*p**.8)**3
    y=bp(x,300+3800*np.sin(np.pi*p)**2,.35)*e; a=p*np.pi/2; return np.stack([y*np.cos(a),y*np.sin(a)])*1.3
def boom(dur=2.4,f=43):
    m=int(dur*SR);t=np.arange(m)/SR; x=np.sin(2*np.pi*np.cumsum(f+70*np.exp(-t*9))/SR)*np.exp(-t*2.1)
    n=lp(np.random.default_rng(9).standard_normal(m),900*np.exp(-t*5)+80)*np.exp(-t*5); return np.tanh(x*1.5+n*.8)*.8*np.clip((dur-t)/.1,0,1)
def bell(f,dur=1.8,b=1.,seed=0):
    m=int(dur*SR);t=np.arange(m)/SR; x=np.zeros(m)
    for r,a,d in((1,1,2.6),(2.0,.42*b,4.2),(3.01,.2*b,6),(4.2,.1*b,9),(6.8,.05*b,14)):x+=a*np.sin(2*np.pi*f*r*t+r)*np.exp(-t*d)
    return x*np.clip(t/.003,0,1)*np.clip((dur-t)/.05,0,1)*.5
def felt(f,dur=3.,vel=.7,seed=0):
    """soft felt-piano: inharmonic partials with velocity-dependent brightness, hammer noise, two strings"""
    m=int(dur*SR);t=np.arange(m)/SR; out=[]; rng=np.random.default_rng(int(f*10)+seed)
    for c in(0,1):
        x=np.zeros(m)
        for k in range(1,13):
            fk=f*k*np.sqrt(1+.00035*k*k)
            if fk>9000:break
            a=(1/k**(2.35-.9*vel)); dc=.75+f/420+k*.55
            for s in(-1,1): x+=a*.5*np.sin(2*np.pi*fk*(1+s*.00035*(1+.3*c))*t+rng.random()*6.28)*(.75*np.exp(-t*dc*2)+.25*np.exp(-t*dc*.6))
        x+=.05*lp(rng.standard_normal(m),1400)*np.exp(-t*60); out.append(x)
    return np.stack(out)*np.clip(t/.004,0,1)*np.clip((dur-t)/.25,0,1)*vel*.6
def eq_hp(x,f):
    s=butter(2,f,'hp',fs=SR,output='sos');return sosfilt(s,x,axis=1)
def shelf_low_mono(x,f=130):
    s=butter(2,f,'lp',fs=SR,output='sos'); side=(x[0]-x[1])/2; low=sosfilt(s,side); side=side-low; mid=(x[0]+x[1])/2; return np.stack([mid+side,mid-side])
@njit(cache=True)
def _limit(x,thr,rel,look):
    n=x.shape[1]; pk=np.maximum(np.abs(x[0]),np.abs(x[1])); g=np.ones(n)
    tgt=np.minimum(1.,thr/np.maximum(pk,1e-9)); cur=1.
    # look-ahead minimum
    for i in range(n):
        m=1.
        for j in range(i,min(n,i+look),4):
            if tgt[j]<m:m=tgt[j]
        if m<cur: cur=cur+(m-cur)*.06
        else: cur=cur+(m-cur)*rel
        g[i]=cur
    return g
def comp(x,thr=-16,ratio=2.2,att=.012,rel=.16):
    e=_env(np.abs(x).max(0),np.exp(-1/(att*SR)),np.exp(-1/(rel*SR))); db=20*np.log10(e+1e-6); return x*10**(-np.maximum(0,db-thr)*(1-1/ratio)/20)
@njit(cache=True)
def _env(x,a,r):
    y=0.;o=np.empty(len(x))
    for i in range(len(x)):
        c=a if x[i]>y else r; y=c*y+(1-c)*x[i]; o[i]=y
    return o
def measure(p):
    e=subprocess.run(['ffmpeg','-hide_banner','-nostats','-i',str(p),'-af','ebur128=peak=true','-f','null','-'],capture_output=True,text=True).stderr
    e=e[e.rindex('Summary'):]; return float(re.search(r'I:\s+(-?[\d.]+) LUFS',e)[1]),float(re.search(r'Peak:\s+(-?[\d.]+) dBFS',e)[1])
def save(p,x): wavfile.write(str(p),SR,(np.clip(x,-1,1)*32767).astype(np.int16).T) if False else wavfile.write(str(p),SR,x.T.astype(np.float32))
def master(x,path,target=-14.,ceil=-1.6):
    """gain into look-ahead limiter until the loudness target is met"""
    g=1.; thr=10**(ceil/20)
    for k in range(7):
        y=np.tanh(x*g*.9)/.9*.6+x*g*.4; y=y*_limit(y,thr,.00035,240); y=np.clip(y,-thr,thr); save(path,y)
        i,tp=measure(path)
        if abs(i-target)<.08:break
        g*=10**((target-i)/20)
    print(path,'LUFS',i,'TP',tp,'gain',round(g,2)); return y
