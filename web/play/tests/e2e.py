"""Browser tests with real key presses and touches. Start tests/serve.py first.  python tests/e2e.py [outdir] [test ...]"""
import json, os, pathlib, sys, time
from playwright.sync_api import sync_playwright
OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "."); OUT.mkdir(exist_ok=True, parents=True)
ONLY = sys.argv[2:]
BASE = f"http://localhost:{os.environ.get('PORT', 8123)}/"; URL = BASE + "play/"
D, M = (1440, 900), (390, 844)
errors = []; results = []
OVERLAP = r"""() => { const vis=e=>{for(let x=e;x;x=x.parentElement){const s=getComputedStyle(x);if(s.display==='none'||s.visibility==='hidden'||+s.opacity<.05)return false}return true};
 const T=[];const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){if(!n.textContent.trim()||!vis(n.parentElement)||n.parentElement.closest('script,style,noscript,option,#pop,#kiosk,#s-play[inert]'))continue;
 const r=document.createRange();r.selectNodeContents(n);for(const b of r.getClientRects()){if(b.width>1&&b.bottom>0&&b.top<innerHeight)T.push([n.textContent.trim().slice(0,30),b.left,b.top,b.right,b.bottom])}}
 const o=[];for(let i=0;i<T.length;i++){const a=T[i];if(a[1]<-1||a[3]>innerWidth+1)o.push('OFF '+a[0]);for(let j=i+1;j<T.length;j++){const b=T[j];if(a[0]!==b[0]&&Math.min(a[3],b[3])-Math.max(a[1],b[1])>2&&Math.min(a[4],b[4])-Math.max(a[2],b[2])>4)o.push(a[0]+' x '+b[0])}}return o}"""

def check(name, ok, info=""): results.append(ok); print(("PASS " if ok else "FAIL ") + name, info, flush=True)
def st(pg): return pg.evaluate("GlowPlay.state")
def shot(pg, name):
    o = pg.evaluate(OVERLAP); check("layout " + name, not o, o[:5] if o else "")
    for _ in range(4):
        try: pg.screenshot(path=str(OUT / (name + ".png"))); return
        except Exception: pg.wait_for_timeout(1000)
def page(b, size, q="", **kw):
    mob = size[0] < 500
    c = b.new_context(viewport={"width": size[0], "height": size[1]}, has_touch=mob, is_mobile=mob, device_scale_factor=2 if mob else 1, **kw); pg = c.new_page()
    pg.on("console", lambda m: errors.append(m.text[:300]) if m.type in ("error", "warning") else None); pg.on("pageerror", lambda e: errors.append("PAGEERROR " + str(e)))
    pg.goto(URL + q); pg.wait_for_function("window.GlowPlay && document.body.dataset.screen!=='load'", timeout=60000); return pg
def play_notes(pg, seconds, act):
    end = time.time() + seconds
    while time.time() < end:
        s = st(pg)
        if not s or s["done"]: return
        n = pg.evaluate("GlowPlay.next(1)")
        if not n: pg.wait_for_timeout(50); continue
        w = n[0]["in"]
        if w > 0.3: pg.wait_for_timeout(min(200, int((w - 0.2) * 1000))); continue
        if w > 0.012: pg.wait_for_timeout(max(1, int((w - 0.008) * 1000)))
        act(n[0]["lane"])

def t_keys(b):
    pg = page(b, D); pg.wait_for_timeout(1200); shot(pg, "d_home"); pg.click("text=Choose a track"); pg.wait_for_timeout(700); shot(pg, "d_tracks")
    pg.click("[data-track=calm]"); pg.wait_for_timeout(500); check("asks about medicine first", st(pg) is None and pg.is_disabled("#setupgo")); pg.click("[data-meds=yes]"); shot(pg, "d_setup"); check("medicine without limit explains gentle tempo", "gentle" in pg.inner_text("#setupplan"))
    pg.click("#setupgo"); pg.wait_for_timeout(1500); check("gentle tempo", st(pg)["tempo"] == 0.85 and "Gentle" in pg.inner_text("#wstate")); shot(pg, "d_gentle"); pg.keyboard.press("Escape"); pg.click("#quit"); pg.click("#planrow button"); pg.click("[data-meds=no]"); pg.click("#setupgo"); pg.click("[data-track=calm]"); keys = [["ArrowLeft", "d"], ["ArrowUp", "f"], ["ArrowRight", "j"], ["ArrowDown", "k"]]; k = [0]
    def press(l): k[0] += 1; pg.keyboard.press(keys[l][k[0] % 2])
    play_notes(pg, 22, press); s = st(pg); c = s["counts"]; hits = c["perfect"] + c["great"] + c["good"]
    check("real key presses hit notes", hits >= 12 and c["miss"] <= 2, json.dumps(c)); shot(pg, "d_play")
    pg.keyboard.press("Escape"); pg.wait_for_timeout(700); a = st(pg); shot(pg, "d_pause"); pg.wait_for_timeout(1500); e = st(pg)
    check("pause freezes the session", a["screen"] == "pause" and a["beat"] == e["beat"] and a["now"] == e["now"], f"{a['beat']:.2f}")
    pg.click("#resume"); pg.wait_for_timeout(1000); shot(pg, "d_resume"); pg.wait_for_timeout(2600); f = st(pg)
    check("resume continues", f["screen"] == "play" and 0.3 < f["beat"] - e["beat"] < 5, f"{f['beat']:.2f}")
    before = sum(f["counts"][x] for x in ("perfect", "great", "good")); play_notes(pg, 8, press); g = st(pg)
    check("hits after resume", sum(g["counts"][x] for x in ("perfect", "great", "good")) - before >= 3, json.dumps(g["counts"]))
    # mouse swipes
    before = sum(g["counts"][x] for x in ("perfect", "great", "good")); v = [(-1, 0), (0, -1), (1, 0), (0, 1)]
    def swipe(l):
        pg.mouse.move(700, 450)
        pg.wait_for_timeout(60)
        for i in range(1, 5): pg.mouse.move(700 + v[l][0] * 45 * i, 450 + v[l][1] * 45 * i)
        pg.wait_for_timeout(130); pg.mouse.move(700, 450); pg.wait_for_timeout(100)
    play_notes(pg, 9, swipe); h = st(pg); check("mouse swipes hit notes", sum(h["counts"][x] for x in ("perfect", "great", "good")) - before >= 2, json.dumps(h["counts"]))
    check("no page zoom or scroll", pg.evaluate("scrollY===0 && document.documentElement.scrollWidth<=innerWidth")); pg.context.close()

def t_cool(b):
    pg = page(b, D); pg.click("text=Choose a track"); pg.click("[data-track=groove]"); pg.click("[data-meds=yes]"); pg.fill("[data-health=limit]", "130"); check("limit explained", "130" in pg.inner_text("#setupplan")); pg.click("#setupgo"); pg.wait_for_timeout(2500); pg.click("[data-effort=high]"); pg.wait_for_timeout(500)
    pg.wait_for_function("GlowPlay.state.tempo<1", timeout=60000); pg.wait_for_timeout(1500); shot(pg, "d_easing"); pg.click("[data-effort=max]")
    pg.wait_for_function("GlowPlay.state.phase==='cooldown'", timeout=60000); pg.wait_for_timeout(2500); shot(pg, "d_cooldown"); s = st(pg); shown = pg.inner_text("#coolmsg")
    pg.wait_for_function("GlowPlay.state.phase==='play'", timeout=40000); e = st(pg); check("cool-down names the limit", "130" in shown); check("cool-down ends below 70%", e["pct"] < 0.70, f"{s['pct']:.2f}->{e['pct']:.2f}")
    b0 = e["beat"]; pg.wait_for_timeout(5000); check("music restarts after cool-down", st(pg)["beat"] > b0 + 3); pg.context.close()

def t_offline(b):
    """no request may leave the local server; bottom bar and HUD at 360 and 390 px"""
    for w in (360, 390):
        c = b.new_context(viewport={"width": w, "height": 740 if w == 360 else 844}, has_touch=True, is_mobile=True, device_scale_factor=2); pg = c.new_page(); out = []
        c.route("**/*", lambda r: r.continue_() if r.request.url.startswith((BASE, "data:", "blob:")) else (out.append(r.request.url), r.abort()))
        pg.on("console", lambda m: errors.append(m.text[:300]) if m.type in ("error", "warning") else None); pg.goto(URL + "?auto=1"); pg.wait_for_function("window.GlowPlay && GlowPlay.state", timeout=60000)
        pg.wait_for_timeout(5000); check(f"runs with other hosts blocked ({w})", not out and pg.evaluate("GlowPlay.state.beat") > 0, out[:3])
        pg.evaluate("setInterval(()=>document.querySelector('#kiosksound').hidden=false,1)"); pg.wait_for_timeout(200)
        box = pg.evaluate("""()=>{const r=s=>document.querySelector(s).getBoundingClientRect();const k=r('#kiosk'),b=r('#kiosksound'),p=r('#kioskplay'),e=r('#effort'),w=r('.watchwrap');return {bar:k.left>=0&&k.right<=innerWidth&&k.bottom<=innerHeight&&b.right<=k.right&&p.left>=k.left,gap:w.left-e.right}}""")
        check(f"kiosk bar inside, effort clear of watch ({w})", box["bar"] and box["gap"] >= 8, box); shot(pg, f"m_kiosk{w}"); c.close()

def t_app(b):
    """from the companion app into the game"""
    c = b.new_context(viewport={"width": M[0], "height": M[1]}, has_touch=True, is_mobile=True); pg = c.new_page()
    pg.goto(BASE + "app/"); pg.wait_for_timeout(2000); pg.tap("#on"); pg.wait_for_timeout(300)
    pg.tap("#hq [role=radio]:has-text('Yes')"); pg.fill("#hl", "120"); pg.tap("#on"); pg.wait_for_timeout(300); pg.tap("#on"); pg.wait_for_timeout(900)
    pg.tap(".nav a[href='#play']"); pg.wait_for_timeout(1200); href = pg.get_attribute("#start", "href"); check("app link carries the limit", "hrlimit=120" in href, href); pg.tap("#start")
    pg.wait_for_function("window.GlowPlay && document.body.dataset.screen==='setup'", timeout=60000); pg.wait_for_timeout(600)
    check("game shows the app setting", "limit 120" in pg.inner_text("#fromapp") and pg.input_value("[data-health=limit]") == "120", pg.inner_text("#fromapp")); shot(pg, "m_fromapp")
    pg.tap("#setupgo"); pg.wait_for_function("GlowPlay.state && GlowPlay.state.screen==='play'"); s = st(pg); pg.wait_for_timeout(800); s = st(pg)
    check("limit is applied in the session", abs(s["hr"] / s["pct"] * 0.85 - 120) < 0.01 and "#" in pg.url and "120" not in (pg.evaluate("localStorage.getItem('glowmotion.play.v1')") or "")); c.close()
    for h, ask, txt in (("#tempo=fixed", False, "gentle"), ("#tempo=adaptive", True, "answer this question"), ("#tempo=adaptive&hrlimit=999", False, "could not be read")):
        pg = page(b, M, "?track=calm&calm=0" + h); check("handoff " + h, pg.is_disabled("#setupgo") == ask and txt in pg.inner_text("#fromapp"), pg.inner_text("#fromapp"))
        if ask: pg.tap("[data-meds=no]")
        pg.tap("#setupgo"); pg.wait_for_function("GlowPlay.state && GlowPlay.state.screen==='play'"); check("  tempo", st(pg)["tempo"] == (1 if ask else 0.85)); pg.context.close()

def t_fx(b):
    pg = page(b, D); pg.wait_for_timeout(800); vis = lambda q: pg.evaluate("q=>[...document.querySelectorAll(q)].some(e=>e.offsetParent&&!e.closest('[hidden]'))", q)
    check("Calm and sound visible on home", vis("#s-home [data-fxset=calm]") and vis("#s-home [data-fxset=sound]"))
    pg.click("#s-home [data-fxset=calm]"); check("Calm uses the shared gm.fx state", '"calm"' in pg.evaluate("localStorage.getItem('gm.fx')")); pg.click("#s-home [data-fxset=calm]")
    pg.click("text=Choose a track"); pg.click("[data-track=calm]"); pg.click("[data-meds=no]"); pg.click("#setupgo"); pg.wait_for_timeout(1500)
    pg.evaluate("window.S=[];(function f(){const t=document.querySelector('#score').style.transform;S.push(GlowPlay.shake);requestAnimationFrame(f)})()")
    play_notes(pg, 16, lambda l: pg.keyboard.press(["ArrowLeft", "ArrowUp", "ArrowRight", "ArrowDown"][l])); s = st(pg); c = s["counts"]; e = [abs(x) for x in s["errors"]]
    check("hits stay accurate with FX on", s["combo"] >= 10 and c["miss"] == 0 and sum(e) / len(e) < 45, f"mean error {sum(e) / len(e):.0f} ms " + json.dumps(c)); m = pg.evaluate("Math.max(...S)"); check("camera shake runs", m > 0.02, f"{m:.2f}")
    check("Calm and sound visible in HUD", vis("#s-play [data-fxset=calm]") and vis("#s-play [data-fxset=sound]")); pg.click("#s-play [data-fxset=calm]"); pg.wait_for_timeout(700); pg.evaluate("S.length=0"); pg.click("#s-play [data-fxset=sound]"); check("mute silences the music", pg.evaluate("GlowPlay.volume") == 0)
    play_notes(pg, 5, lambda l: pg.keyboard.press(["ArrowLeft", "ArrowUp", "ArrowRight", "ArrowDown"][l])); check("no shake in Calm", pg.evaluate("Math.max(...S)") == 0)
    pg.click("#pausebtn"); pg.wait_for_timeout(300); check("Calm and sound visible in pause", vis("#s-pause [data-fxset=calm]") and vis("#s-pause [data-fxset=sound]")); pg.context.close()

def doubles(pg, seconds, act):
    """act() on both notes of every double, nothing else; returns states of the doubles"""
    end = time.time() + seconds
    while time.time() < end:
        n = [x for x in pg.evaluate("GlowPlay.next(4)") if x.get("pair") is not None and x["in"] > 0.03]
        if len(n) < 2: pg.wait_for_timeout(40); continue
        w = n[0]["in"]
        if w > 0.3: pg.wait_for_timeout(min(200, int((w - 0.2) * 1000))); continue
        pg.wait_for_timeout(max(1, int((w - 0.012) * 1000))); act(); pg.wait_for_timeout(120)
def t_two(b):
    # groove: doubles every 8 beats from beat 16 on. Only doubles are played, so each double adds 2 hits
    def go(pg, tr="groove"): pg.click("text=Choose a track"); pg.click(f"[data-track={tr}]"); pg.click("[data-meds=no]"); pg.click("#setupgo"); pg.wait_for_function("GlowPlay.state && GlowPlay.state.screen==='play'")
    hits = lambda pg: (lambda c: c["perfect"] + c["great"] + c["good"])(st(pg)["counts"])
    pg = page(b, D); go(pg); k = [0]
    def two_keys(): k[0] += 1; pg.keyboard.down("d"); pg.keyboard.down("j"); pg.keyboard.up("d"); pg.keyboard.up("j")
    doubles(pg, 24, two_keys); check("two keys hit both notes of a double", k[0] >= 3 and hits(pg) >= 2 * k[0] - 1, f"{k[0]} doubles, {hits(pg)} hits"); pg.context.close()
    pg = page(b, M); go(pg); pg.wait_for_timeout(1500); cdp = pg.context.new_cdp_session(pg); pg.wait_for_function("document.querySelectorAll('#lanes span')[3]?.style.left"); xs = [pg.evaluate(f"parseFloat(document.querySelectorAll('#lanes span')[{i}].style.left)") for i in range(4)]; k = [0]
    def two_touches():
        k[0] += 1; cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": xs[0], "y": 700, "id": 0}, {"x": xs[2], "y": 700, "id": 1}]}); cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    doubles(pg, 24, two_touches); check("two touches hit both notes of a double", k[0] >= 3 and hits(pg) >= 2 * k[0] - 1, f"{k[0]} doubles, {hits(pg)} hits"); pg.context.close()
    # two controllers (future hardware) through the same input layer, one arm each
    pg = page(b, D); go(pg); k = [0]
    def ctl(): k[0] += 1; pg.evaluate("()=>{for(const [h,x] of [['left',-18],['right',18]]){GlowPlay.controller(h,{x:0,y:0,z:0});GlowPlay.controller(h,{x,y:0,z:0})}}")
    doubles(pg, 24, ctl); check("two controllers hit both notes of a double", k[0] >= 3 and hits(pg) >= 2 * k[0] - 1, f"{k[0]} doubles, {hits(pg)} hits"); pg.context.close()
    # one hand
    pg = page(b, D); pg.click("text=Choose a track"); pg.click("label:has([data-set=onehand]) .switch >> nth=0"); shot(pg, "d_tracks_onehand"); pg.click("[data-track=bright]"); pg.click("[data-meds=no]"); pg.click("#setupgo"); pg.wait_for_function("GlowPlay.state && GlowPlay.state.screen==='play'")
    seen = []; t = time.time()
    while time.time() - t < 14: seen += pg.evaluate("GlowPlay.next(6).map(n=>n.pair==null)"); pg.wait_for_timeout(300)
    check("one hand has no double notes", st(pg)["oneHand"] and seen and all(seen)); shot(pg, "d_onehand"); pg.context.close()

COACH = """()=>{const S=GlowPlay.stage,g=S.coach.group,V=S.cam.position.constructor,p=(y)=>{const v=new V(0,y,0).applyMatrix4(g.matrixWorld).project(S.cam);return [(v.x*.5+.5)*innerWidth,(.5-v.y*.5)*innerHeight]};const h=p(1.76),f=p(0);return {x:h[0],top:h[1],foot:f[1],size:(f[1]-h[1])/innerHeight}}"""
def t_coach(b):
    """coach size, both views, the switch, move cards on the beat, steady during shake, seated"""
    for size, n, want in ((D, "d", (.36, .50)), (M, "m", (.26, .34))):
        pg = page(b, size); pg.wait_for_timeout(300); check(f"coach loaded, Lane view is the default ({n})", pg.evaluate("!!GlowPlay.stage.coach && document.body.dataset.view==='lane'"))
        pg.click("text=Choose a track"); pg.click("[data-track=groove]"); pg.click("[data-meds=no]"); pg.click("#setupgo"); pg.wait_for_timeout(3500); q = pg.evaluate(COACH); check(f"coach size in Lane view ({n})", want[0] <= q["size"] <= want[1] and q["top"] > 0, f"{q['size']:.2f} of the height")
        pg.click("#pausebtn"); pg.wait_for_timeout(400); shot(pg, n + "_pause_view"); pg.click("#s-pause [data-view=dance]"); pg.click("#resume"); pg.wait_for_timeout(3200); q2 = pg.evaluate(COACH); check(f"Dance view shows a larger coach ({n})", q2["size"] > q["size"] * 1.25 and st(pg)["view"] == "dance", f"{q2['size']:.2f}")
        act = (lambda l: pg.keyboard.press(["ArrowLeft", "ArrowUp", "ArrowRight", "ArrowDown"][l])) if size == D else (lambda l: pg.touchscreen.tap((l + .5) * M[0] / 4, 700))
        c0 = st(pg)["counts"]; play_notes(pg, 9, act); c = st(pg)["counts"]; ok = sum(c[x] - c0[x] for x in ("perfect", "great", "good")); check(f"Dance view is playable ({n})", ok >= 8 and c["miss"] - c0["miss"] <= 2, json.dumps(c)); shot(pg, n + "_dance"); pg.context.close()
    pg = page(b, D, "?auto=1&manual=1&clean=1&track=bright&view=dance"); pg.evaluate("for(let i=0;i<60*12;i++)GlowPlay.step(1/60)")
    r = pg.evaluate("""()=>{const F=document.querySelector('#cards .frame').getBoundingClientRect();let worst=0,n=0;for(let i=0;i<600;i++){GlowPlay.step(1/60);const b=GlowPlay.state.beat,q=GlowPlay.next(1)[0];if(!q||Math.abs(q.in)>.009)continue;let m=1e9;for(const c of document.querySelectorAll('.card-m'))if(c.style.display!=='none')m=Math.min(m,Math.abs(c.getBoundingClientRect().x-F.x));worst=Math.max(worst,m);n++}return [worst,n]}"""); check("cards reach the frame on the beat", r[1] > 5 and r[0] < 8, f"worst {r[0]:.1f} px, {r[1]} notes"); pg.context.close()
    pg = page(b, D, "?auto=1&manual=1&clean=1&track=bright&view=lane"); pg.evaluate("for(let i=0;i<60*12;i++)GlowPlay.step(1/60)")
    r = pg.evaluate("(q)=>{const f=eval(q);let a=1e9,b=-1e9,sh=0;for(let i=0;i<600;i++){GlowPlay.step(1/60);const p=f();a=Math.min(a,p.foot);b=Math.max(b,p.foot);sh=Math.max(sh,GlowPlay.shake)}return [b-a,sh]}", COACH); check("coach stays steady while the camera shakes", r[1] > .05 and r[0] < 6, f"moves {r[0]:.1f} px, shake {r[1]:.2f}"); pg.context.close()
    pg = page(b, D); pg.click("text=Choose a track"); pg.click("[data-set=seated] >> nth=0"); pg.click("[data-track=calm]"); pg.click("[data-meds=no]"); pg.click("#setupgo"); pg.wait_for_timeout(3500); hip = pg.evaluate("GlowPlay.stage.coach.solver.G.hips.p.y"); check("seated coach sits", hip < .7, f"hip {hip:.2f} m"); shot(pg, "d_seated"); pg.context.close()
    pg = page(b, M); pg.click("text=Choose a track"); pg.evaluate("document.querySelector('[data-input=motion]').click()"); pg.click("#motionallow"); pg.wait_for_timeout(150); pg.evaluate("dispatchEvent(new DeviceMotionEvent('devicemotion',{acceleration:{x:0,y:0,z:0},accelerationIncludingGravity:{x:0,y:9.8,z:0}}))"); pg.click("#motiondone"); check("phone motion starts in Dance view", pg.evaluate("document.body.dataset.view") == "dance"); pg.context.close()

def t_auto(b):
    for tr, size in (("bright", D), ("calm", M), ("groove", D)):
        pg = page(b, size, f"?auto=1&loop=0&track={tr}"); pg.wait_for_function("document.body.dataset.screen==='results'", timeout=130000); pg.wait_for_timeout(900); s = st(pg)
        check(f"autoplay finishes {tr}", s["done"] and s["counts"]["miss"] == 0, json.dumps(s["counts"]) + f" fps {s.get('fps')} {s['tier']} silent {s['silent']}"); n = "d" if size == D else "m"; shot(pg, n + "_results")
        if size == M: pg.evaluate("document.querySelector('#s-results').scrollTop=9999"); pg.wait_for_timeout(300); shot(pg, "m_results2")
        pg.context.close()

def t_touch(b):
    pg = page(b, M); pg.wait_for_timeout(1200); shot(pg, "m_home"); pg.tap("text=Choose a track"); pg.wait_for_timeout(700); shot(pg, "m_tracks"); pg.tap("[data-track=calm]"); pg.tap("[data-meds=unsure]"); pg.wait_for_timeout(400); shot(pg, "m_setup"); pg.tap("[data-meds=no]"); pg.tap("#setupgo")
    pg.wait_for_timeout(2500); pg.wait_for_function("document.querySelectorAll('#lanes span')[3]?.style.left"); xs = [pg.evaluate(f"parseFloat(document.querySelectorAll('#lanes span')[{i}].style.left)") for i in range(4)]
    play_notes(pg, 18, lambda l: pg.touchscreen.tap(xs[l], 700)); s = st(pg); c = s["counts"]; check("touch taps hit notes", c["perfect"] + c["great"] + c["good"] >= 9 and c["miss"] <= 2, json.dumps(c)); shot(pg, "m_play")
    pg.tap("#pausebtn"); pg.wait_for_timeout(600); shot(pg, "m_pause"); pg.tap("#quit"); pg.wait_for_timeout(400)
    # swipe mode with real touch events
    pg.tap("[data-input=swipe]"); pg.tap("[data-track=calm]"); cdp = pg.context.new_cdp_session(pg); v = [(-1, 0), (0, -1), (1, 0), (0, 1)]
    def sw(l):
        cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": 195, "y": 600}]})
        for i in (1, 2, 3): cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": 195 + v[l][0] * 22 * i, "y": 600 + v[l][1] * 22 * i}]})
        cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    play_notes(pg, 14, sw); c = st(pg)["counts"]; check("touch swipes hit notes", c["perfect"] + c["great"] + c["good"] >= 5, json.dumps(c))
    # phone motion: synthetic sensor events through the real handler
    pg.tap("#pausebtn"); pg.tap("#quit"); pg.tap("[data-input=motion]"); pg.wait_for_timeout(300); shot(pg, "m_motion"); fire = "(a)=>dispatchEvent(new DeviceMotionEvent('devicemotion',{acceleration:{x:a[0],y:a[1],z:0},accelerationIncludingGravity:{x:a[0],y:a[1]+9.8,z:0}}))"
    pg.tap("#motionallow"); pg.wait_for_timeout(100); pg.evaluate(fire, [0, 0]); pg.wait_for_timeout(100); pg.tap("#motiondone"); pg.tap("[data-track=calm]")
    def mo(l): pg.evaluate(fire, [0, 0]); pg.evaluate(fire, [v[l][0] * 18, -v[l][1] * 18])
    play_notes(pg, 14, mo); c = st(pg)["counts"]; check("phone-motion swings hit notes (synthetic sensor)", c["perfect"] + c["great"] + c["good"] >= 5, json.dumps(c)); pg.context.close()

def t_misc(b):
    for size, n in ((D, "d"), (M, "m")):
        pg = page(b, size); pg.click("text=Meet Glimo")
        for i, w in enumerate((3500, 5500, 9500)): pg.wait_for_timeout(w); shot(pg, f"{n}_tutorial{i}")
        pg.click("#pausebtn"); pg.click("#quit"); pg.click("#s-tracks .back"); pg.click(".corner [data-go=settings]"); pg.wait_for_timeout(600); shot(pg, f"{n}_settings"); pg.click("#s-settings [data-act=setup]"); pg.fill("[data-health=age]", "50"); pg.click("#setupgo"); pg.click("label:has([data-set=assist]) .switch >> nth=0")
        pg.click("[data-go=calibrate]"); pg.wait_for_timeout(500); shot(pg, f"{n}_calibrate")
        if size == D:
            pg.click("#calstart"); t0 = pg.evaluate("performance.now()"); pg.wait_for_timeout(2900)
            for i in range(12):
                w = 500 + (4 + i) * 600 + 60 - (pg.evaluate("performance.now()") - t0); pg.wait_for_timeout(max(1, int(w))); pg.keyboard.press("Space")
            pg.wait_for_timeout(300); v = pg.evaluate("JSON.parse(localStorage.getItem('glowmotion.play.v1')).offset"); check("timing check completes with a plausible offset", "Done" in pg.inner_text("#calmsg") and abs(v) < 100, f"{v} ms"); pg.click("#calreset")
        d = pg.evaluate("localStorage.getItem('glowmotion.play.v1')"); check("settings saved, health answers not saved", '"assist":true' in d and "age" not in d and "meds" not in d); pg.context.close()

def t_reduced(b):
    pg = page(b, D, "?auto=1&calm=1&clean=1&track=calm", reduced_motion="reduce"); pg.wait_for_timeout(9000); shot(pg, "d_reduced"); pg.context.close()
    pg = page(b, D, "?auto=1&manual=1&clean=1&track=bright"); pg.evaluate("for(let i=0;i<480;i++)GlowPlay.step(1/60)"); s = st(pg); check("manual stepping", abs(s["now"] - 8) < 0.01 and s["counts"]["miss"] == 0, f"beat {s['beat']:.2f}"); shot(pg, "d_manual"); pg.context.close()

with sync_playwright() as p:
    for f in (t_keys, t_cool, t_touch, t_misc, t_reduced, t_offline, t_app, t_fx, t_two, t_coach, t_auto):
        if ONLY and f.__name__ not in ONLY: continue
        b = p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe", args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"])
        try: f(b)
        except Exception as e: check(f.__name__, False, str(e)[:400])
        b.close()
check("no console errors", not errors, errors[:6])
print(sum(results), "of", len(results), "passed"); sys.exit(0 if all(results) else 1)
