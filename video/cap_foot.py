"""Captures real product footage as image sequences. python cap_foot.py game|site"""
import sys,pathlib,shutil
from playwright.sync_api import sync_playwright
import cap
W=pathlib.Path(__file__).parent.parent/'web'; what=sys.argv[1]; N=int(sys.argv[2]) if len(sys.argv)>2 else None
out=pathlib.Path(__file__).parent/'src/assets/foot'/what; out.mkdir(parents=True,exist_ok=True)
TRAIN=84.5
s=cap.serve(W); base=f'http://127.0.0.1:{s.server_port}'
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',headless=True,args=cap.ARGS); tall='tall' in what; pg=b.new_page(viewport=dict(width=1080,height=1920) if tall else dict(width=1920,height=1080),device_scale_factor=4/3); pg.on('pageerror',lambda e:print('[err]',e))
    beats=lambda bpm:128/bpm/60   # game time per 1/60 s of film, so game beats land on the 128 BPM score
    shot=lambda f:pg.screenshot(path=out/f'{f:04d}.jpg',type='jpeg',quality=95)
    if what.startswith(('dance','lane')):      # web/play with the coach: dance, dance_tall, lane
        pg.goto(base+f"/play/?auto=1&track=bright&clean=1&quality=high&manual=1&loop=0&view={what.split('_')[0]}"); pg.wait_for_function('!!(window.GlowPlay&&GlowPlay.step)',timeout=90000,polling=500); pg.wait_for_timeout(2500)
        start=0.25+240/126+32*60/126
        for i in range(0,round(start*60),120): pg.evaluate('async([n,d])=>{for(let i=0;i<n;i++)await GlowPlay.step(d)}',[min(120,round(start*60)-i),1/60])
        for f in range(1,(N or 125)+1):
            pg.evaluate('async d=>{await GlowPlay.step(d);await GlowPlay.step(d)}',beats(126)); shot(f)
    elif what.startswith('run'):               # web/run: frames 1-28 = Old Lane from beat 34, 29-56 = the drop from beat 64, from 57 = the train
        pg.goto(base+'/run/?capture&auto=1&clean=1&hud=0&quality=high'); pg.wait_for_function('!!(window.NeonRun&&NeonRun.step)',timeout=90000,polling=500); pg.wait_for_timeout(2500)
        pg.evaluate("()=>{for(const b of document.querySelectorAll('button'))if(/Full|Calm/.test(b.textContent)){const w=b.parentElement;w.style.visibility='hidden'}}")
        f=0
        pg.evaluate('async()=>{for(let i=0;i<400&&!NeonRun.run;i++)await NeonRun.step(1/60)}')
        for beat,n in(((22,160),) if 'calm' in what else ((34,28),(64,28),(TRAIN,40))):
            pg.evaluate('async b=>{for(let i=0;i<900;i++){const r=await NeonRun.seek(b-.6);if(r>=b-.7)break;await NeonRun.step(1/60)}let r;do{r=await NeonRun.step(1/240)}while(r&&r.beat<b)}',beat)
            for i in range(n):
                f+=1; shot(f); r=pg.evaluate('async d=>{await NeonRun.step(d);return await NeonRun.step(d)}',beats(140))
            print(beat,'->',r)
    else:
        SHOTS=dict(site=[('swing',.25,.55,15),('measure',.4,.6,14),('understand',.4,.6,14),('reach',.35,.6,14)],probe=[(a,x,x,1) for a in('hero','raise','swing','measure','understand','reach','dawn') for x in(.15,.5,.85)],
            raise_=[('raise',.35,.9,75)],swing=[('swing',.2,.7,75)],dawn=[('dawn',.25,.85,110)],hero=[('hero',.1,.6,75)])
        pg.goto(base+'/index.html?capture',timeout=90000); pg.wait_for_function('window.__gm',timeout=90000); pg.evaluate('async()=>{await __gm.ready}'); print(pg.evaluate('__gm.acts'))
        f=0
        for a,l0,l1,n in SHOTS[what]:
            for i in range(n):
                k=i/max(1,n-1); pg.evaluate('([a,l,t])=>{__gm.set({nav:false,ui:false});__gm.act(a,l,t)}',[a,l0+(l1-l0)*k,10+f/30]); f+=1; pg.screenshot(path=out/f'{f:04d}.jpg',type='jpeg',quality=93)
    b.close()
