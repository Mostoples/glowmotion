"""Deterministic capture. python cap.py <page?query> <out> <t0,t1,.. | all> [W H]"""
import sys, asyncio, http.server, threading, functools, pathlib, subprocess, time
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).parent/'src'
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a):pass
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,'.js':'text/javascript','.mjs':'text/javascript'}
def serve(root=ROOT):
    s=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=str(root)));threading.Thread(target=s.serve_forever,daemon=True).start();return s
ARGS=['--use-angle=d3d11','--ignore-gpu-blocklist','--enable-gpu','--force-color-profile=srgb','--disable-lcd-text','--hide-scrollbars']
def open_page(p,url,W,Hh):
    b=p.chromium.launch(channel='chrome',headless=True,args=ARGS);pg=b.new_page(viewport=dict(width=W,height=Hh))
    pg.on('console',lambda m:print('[c]',m.text[:600]) if m.type in('error','warning') and 'GPU stall' not in m.text and 'X4122' not in m.text else None);pg.on('pageerror',lambda e:print('[err]',e))
    pg.goto(url);pg.wait_for_function('window.ready===true',timeout=120000);return b,pg
if __name__=='__main__':
    page,out,ts=sys.argv[1:4];W,Hh=(int(sys.argv[4]),int(sys.argv[5])) if len(sys.argv)>5 else (1920,1080)
    s=serve();u=f'http://127.0.0.1:{s.server_port}/{page}'
    with sync_playwright() as p:
        b,pg=open_page(p,u,W,Hh);t0=time.time()
        if ts=='all' or ':' in ts:
            a,z=(0,900) if ts=='all' else map(int,ts.split(':'))
            ff=subprocess.Popen(['ffmpeg','-y','-v','error','-f','image2pipe','-c:v','mjpeg','-r','30','-i','-','-c:v','libx264','-qp','8','-preset','veryfast','-pix_fmt','yuv420p','-vf','scale=in_color_matrix=bt601:in_range=pc:out_color_matrix=bt709:out_range=tv,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv',out],stdin=subprocess.PIPE)
            for f in range(a,z):
                pg.evaluate('t=>window.seek(t)',f/30);ff.stdin.write(pg.screenshot(type='jpeg',quality=97))
                if f%100==0:print(f,round(time.time()-t0,1),flush=True)
            ff.stdin.close();ff.wait()
        else:
            for t in ts.split(','):
                pg.evaluate('t=>window.seek(t)',float(t));pg.screenshot(path=f'{out}_{float(t):05.2f}.png')
            print('avg s/frame',(time.time()-t0)/len(ts.split(',')))
        b.close()
