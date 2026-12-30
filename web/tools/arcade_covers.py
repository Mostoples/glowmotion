"""Cover pictures for web/arcade (real gameplay, played by the built-in demo player) and a flash check on the way.
Usage: serve web/ first, then: python web/tools/arcade_covers.py THEME [BASE_URL] [game ...]
Flash check: 32x20 luminance grid every frame; reports the most opposing changes of 10% or more in one second that cover a quarter of the picture (WCAG limit: 3 flashes = 6 changes)."""
import io, os, sys
from PIL import Image
from playwright.sync_api import sync_playwright
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'arcade', 'covers'); th = sys.argv[1]; U = sys.argv[2] if len(sys.argv) > 2 else 'http://127.0.0.1:8391'
AT = dict(echo=9.3, prism=9.0, river=10.6, stadium=9.5, firefly=5.6, weaver=7.0, lantern=16.6, tower=10.4, comet=8, shift=8.2)
JS = """()=>{const k=__k,c=document.createElement('canvas');c.width=32;c.height=20;const g=c.getContext('2d',{willReadFrequently:true}),f=k.frame.bind(k);window.FL=[];k.frame=t=>{f(t);g.drawImage(k.canvas,0,0,32,20);const d=g.getImageData(0,0,32,20).data,o=new Float32Array(640);for(let i=0;i<640;i++){const L=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4};o[i]=.2126*L(d[i*4])+.7152*L(d[i*4+1])+.0722*L(d[i*4+2])}FL.push([t,o])}}"""
CNT = """()=>{const T=FL.map(x=>x[0]),ev=[];for(let i=0;i<640;i++){let ref=FL[0][1][i],dir=0;for(let n=1;n<FL.length;n++){const v=FL[n][1][i];if(dir>=0&&v>ref||dir<=0&&v<ref){if(Math.abs(v-ref)>=.1&&Math.min(v,ref)<.8&&dir===0){dir=v>ref?1:-1}ref=dir?v:ref;if(!dir)ref=ref;continue}if(dir&&Math.abs(v-ref)>=.1&&Math.min(v,ref)<.8){dir=-dir;ref=v;ev.push([T[n],i])}}}
 ev.sort((a,b)=>a[0]-b[0]);let best=0;for(let s=T[0];s<T[T.length-1]-1000;s+=100){const m=new Uint8Array(640);for(const[t,i]of ev)if(t>=s&&t<s+1000)m[i]++;const a=[...m].sort((x,y)=>y-x);best=Math.max(best,a[159])}return [best,FL.length,Math.round(1000*(FL.length-1)/(T[T.length-1]-T[0]))]}"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', args=['--use-angle=d3d11', '--enable-gpu', '--autoplay-policy=no-user-gesture-required', '--mute-audio'])
    for g in sys.argv[3:] or AT:
        pg = b.new_page(viewport=dict(width=1120, height=700)); er = []; pg.on('pageerror', lambda e: er.append(str(e)[:200])); pg.goto(f'{U}/arcade/?theme={th}&auto=1&bare=1#{g}'); pg.wait_for_function('window.__k&&__k.running'); pg.evaluate(JS); pg.wait_for_timeout(int(AT[g] * 1000))
        Image.open(io.BytesIO(pg.screenshot())).convert('RGB').resize((960, 600), Image.LANCZOS).save(os.path.join(OUT, f'{g}_{th}.webp'), quality=80, method=6); print(th, g, 'changes/s, frames, fps', pg.evaluate(CNT), er, flush=True); pg.close()
    b.close()
