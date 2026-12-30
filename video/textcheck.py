"""Lists every word that is visible on screen (page text at 4 fps, plus SRT and VO) and checks it against a list of component words.  python textcheck.py"""
import re,json,pathlib; from playwright.sync_api import sync_playwright; import cap
V=pathlib.Path(__file__).parent
BAN=re.compile(r"esp32|bluetooth|\bble\b|\bimu\b|axis|\d+ ?hz|li-?po|lithium|\bmah\b|\bleds?\b|\brgb\b|vibrat|haptic|motor\b|circuit|\bpcb\b|board|batter|chip|sensor|specification|explod|core\b|component|firmware|usb",re.I)
JS="""()=>{const o=[],w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);while(w.nextNode()){const n=w.currentNode,e=n.parentElement,t=n.textContent.trim();if(!t||/SCRIPT|STYLE/.test(e.tagName))continue;const s=getComputedStyle(e);if(s.visibility==='hidden')continue;let a=1;for(let x=e;x;x=x.parentElement)a*=+getComputedStyle(x).opacity;if(a>.03)o.push(t)}return o.join(' ')}"""
s=cap.serve();bad=0
with sync_playwright() as p:
    for page,W,H in(('showreel.html?quick',1920,1080),('showreel.html?tall&quick',1080,1920),('profile.html',1920,1080)):
        b,pg=cap.open_page(p,f'http://127.0.0.1:{s.server_port}/{page}',W,H);seen=[]
        for i in range(120):
            pg.evaluate('t=>window.seek(t)',i/4);x=pg.evaluate(JS)
            if BAN.search(x): bad+=1;print('!! COMPONENT WORD',page,i/4,BAN.findall(x),x)
            if x not in seen: seen.append(x)
        b.close();print('==',page);print('\n'.join('  '+x for x in seen))
for f in(V/'GlowMotion_CompanyProfile.srt',V/'audio/vo.json'):
    x=f.read_text(encoding='utf8');m=BAN.findall(x);bad+=len(m);print('==',f.name,'component words:',m)
print('TOTAL HITS',bad)
