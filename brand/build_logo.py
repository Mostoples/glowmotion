import math, asyncio, os
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
H=os.path.dirname(os.path.abspath(__file__))
def word(txt,wght,size,x,y,track=0):
    f=instantiateVariableFont(TTFont(f"{H}/fonts/Unbounded.ttf"),{"wght":wght}); gs=f.getGlyphSet(); cm=f.getBestCmap(); s=size/f["head"].unitsPerEm; o=""
    for c in txt:
        g=cm[ord(c)]; p=SVGPathPen(gs); gs[g].draw(p)
        o+=f'<path transform="translate({x:.2f} {y}) scale({s:.5f} {-s:.5f})" d="{p.getCommands()}"/>'; x+=gs[g].width*s+track
    return o,x
def P(r,a): a=math.radians(a); return 256+r*math.cos(a),256+r*math.sin(a)
def trail(r0,w0,w1,a0,a1,n=90):
    # tapered motion trail, a0 (thin tail) -> a1 (thick head); round head
    o=[];i=[]
    for k in range(n+1):
        t=k/n;a=a0+(a1-a0)*t;w=w0+(w1-w0)*t**.8
        o.append(P(r0+w/2,a)); i.append(P(r0-w/2,a))
    s="M"+" L".join(f"{x:.1f} {y:.1f}" for x,y in o); hx,hy=i[-1]; s+=f" A{w1/2:.1f} {w1/2:.1f} 0 0 {1 if a1>a0 else 0} {hx:.1f} {hy:.1f} L"+" L".join(f"{x:.1f} {y:.1f}" for x,y in reversed(i[:-1]))
    tx,ty=o[0]; return s+f" A{w0/2:.1f} {w0/2:.1f} 0 0 0 {tx:.1f} {ty:.1f}Z"
ARC=trail(176,26,62,-62,-360+8)   # G bowl: upper right, over the top, left, bottom, back to the right
DEFS='''<defs><linearGradient id="a" x1="420" y1="70" x2="330" y2="450" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#4FE3FF"/><stop offset=".42" stop-color="#7C5CFF"/><stop offset="1" stop-color="#FF4FA3"/></linearGradient>
<linearGradient id="b" x1="250" y1="0" x2="470" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#FFC24B"/><stop offset="1" stop-color="#FF4FA3"/></linearGradient></defs>'''
def mark(arc="url(#a)",stick="url(#b)",handle="#FFFFFF"):
    # light stick = crossbar of the G
    return f'''<path d="{ARC}" fill="{arc}"/><g transform="rotate(-38 268 262)"><rect x="150" y="241" width="92" height="42" rx="15" fill="{handle}"/><rect x="250" y="229" width="192" height="66" rx="33" fill="{stick}"/></g>'''
def svg(vb,b): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}">{DEFS}{b}</svg>'
INK="#0A0718"
out={"mark":svg("0 0 512 512",mark(handle=INK)),"mark-light":svg("0 0 512 512",mark()),
"mark-white":svg("0 0 512 512",mark("#fff","#fff","#fff")),"mark-black":svg("0 0 512 512",mark("#000","#000","#000")),
"app-icon":svg("0 0 512 512",f'<rect width="512" height="512" rx="116" fill="{INK}"/><g transform="translate(56 56) scale(.78)">{mark()}</g>')}
for n,c,k in (("logo",INK,"mark"),("logo-light","#FFFFFF","mark-light"),("logo-white","#fff","mark-white"),("logo-black","#000","mark-black")):
    w,x=word("GlowMotion",600,210,540,330,-4); m={"logo":mark(handle=INK),"logo-light":mark(),"logo-white":mark("#fff","#fff","#fff"),"logo-black":mark("#000","#000","#000")}[n]
    out[n]=svg(f"0 0 {x+30:.0f} 512",m+f'<g fill="{c}">{w}</g>')
for n,s in out.items(): open(f"{H}/{n}.svg","w",encoding="utf8").write(s)
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(); 
    for n,s in out.items():
        vb=s.split('viewBox="')[1].split('"')[0].split(); w,h=float(vb[2]),float(vb[3]); W=2048 if w==512 else 3200
        pg=b.new_page(viewport={"width":W,"height":round(W*h/w)}); pg.set_content(f'<body style="margin:0;background:transparent">{s.replace("<svg",f"<svg width={W}",1)}'); pg.screenshot(path=f"{H}/{n}.png",omit_background=True)
    pg=b.new_page(viewport={"width":1200,"height":620}); im=lambda f,w:f'<div style="width:{w}px">{open(f"{H}/{f}.svg").read()}</div>'
    pg.set_content(f'<body style="margin:0;font:0/0 a"><div style="background:#fff;padding:20px;display:flex;gap:40px;align-items:center;height:270px">{im("logo",700)}{im("mark-black",140)}{im("mark",40)}</div><div style="background:#0A0718;padding:20px;display:flex;gap:40px;align-items:center;height:270px">{im("logo-light",700)}{im("app-icon",180)}{im("mark-light",40)}</div>'); pg.screenshot(path=f"{H}/_sheet.png")
