"""Captures real product footage as image sequences. python cap_foot.py game|site"""
import sys,pathlib,shutil
from playwright.sync_api import sync_playwright
import cap
W=pathlib.Path(__file__).parent.parent/'web'; what=sys.argv[1]; N=int(sys.argv[2]) if len(sys.argv)>2 else None
out=pathlib.Path(__file__).parent/'src/assets/foot'/what; out.mkdir(parents=True,exist_ok=True)
s=cap.serve(W); base=f'http://127.0.0.1:{s.server_port}'
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',headless=True,args=cap.ARGS); tall='tall' in what; pg=b.new_page(viewport=dict(width=1080,height=1920) if tall else dict(width=1920,height=1080),device_scale_factor=4/3); pg.on('pageerror',lambda e:print('[err]',e))
    if what.startswith('game'):
        pg.goto(base+'/play/?auto=1&track=bright&clean=1&quality=high&manual=1&loop=0'); pg.wait_for_function('!!(window.GlowPlay&&GlowPlay.step)',timeout=90000,polling=500); pg.wait_for_timeout(2500)
        k=128/126; beat=60/126; start=0.25+240/126+16*beat      # start on a bar line, beats land on the 128 BPM score
        pg.evaluate('async([n,d])=>{for(let i=0;i<n;i++)await GlowPlay.step(d)}',[round(start*60),1/60])
        for f in range(N or 125):
            pg.evaluate('async d=>{await GlowPlay.step(d);await GlowPlay.step(d)}',k/60); pg.screenshot(path=out/f'{f+1:04d}.jpg',type='jpeg',quality=95)
    else:
        SHOTS=dict(site=[('swing',.25,.55,15),('measure',.4,.6,14),('understand',.4,.6,14),('reach',.35,.6,14)],probe=[(a,x,x,1) for a in('hero','raise','swing','measure','understand','reach','dawn') for x in(.15,.5,.85)],
            raise_=[('raise',.35,.9,75)],swing=[('swing',.2,.7,75)],dawn=[('dawn',.25,.85,110)],hero=[('hero',.1,.6,75)])
        pg.goto(base+'/index.html?capture',timeout=90000); pg.wait_for_function('window.__gm',timeout=90000); pg.evaluate('async()=>{await __gm.ready}'); print(pg.evaluate('__gm.acts'))
        f=0
        for a,l0,l1,n in SHOTS[what]:
            for i in range(n):
                k=i/max(1,n-1); pg.evaluate('([a,l,t])=>{__gm.set({nav:false,ui:false});__gm.act(a,l,t)}',[a,l0+(l1-l0)*k,10+f/30]); f+=1; pg.screenshot(path=out/f'{f:04d}.jpg',type='jpeg',quality=93)
    b.close()
