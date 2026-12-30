"""Real-time browser tests (start tests/serve.py first). python tests/e2e.py [ui|touch|auto|calmauto|miss] [shot folder]"""
import sys, time
from playwright.sync_api import sync_playwright
part = sys.argv[1] if len(sys.argv) > 1 else "ui"; out = sys.argv[2] if len(sys.argv) > 2 else None; bad = []; ext = []; size = {}
def ok(c, n): print("ok  " if c else "FAIL", n); (None if c else bad.append(n))
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe", args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"])
    kw = dict(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True, device_scale_factor=2) if part == "touch" else dict(viewport={"width": 1280, "height": 720} if part == "miss" else {"width": 1440, "height": 900}); cx = b.new_context(**kw); pg = cx.new_page()
    pg.on("console", lambda m: (print("console", m.type, m.text[:400]), bad.append("console " + m.text[:80])) if m.type in ("error", "warning") and "GL Driver Message" not in m.text else None); pg.on("pageerror", lambda e: (print("ERR", str(e)[:400], (e.stack or "")[:300]), bad.append("pageerror")))
    def route(r):
        if "localhost:8157" not in r.request.url and not r.request.url.startswith(("data:", "blob:")): ext.append(r.request.url); return r.abort()
        r.continue_()
    pg.route("**/*", route); pg.on("response", lambda r: size.__setitem__(r.url.split("8157/")[-1], int(r.headers.get("content-length", 0))) if r.status == 200 else bad.append(f"{r.status} {r.url}"))
    J = lambda s, *a: pg.evaluate(s, *a); shot = lambda n: out and pg.screenshot(path=f"{out}/{n}.png")
    def fps(sec, name):
        a = J("NeonRun.stats.frames"); t = time.time(); pg.wait_for_timeout(sec * 1000); f = (J("NeonRun.stats.frames") - a) / (time.time() - t); print(f"fps {name}: {f:.0f}, draw calls {J('NeonRun.world.calls')}, tris {J('NeonRun.world.tris')}, tier {J('NeonRun.tier')}, res {J('NeonRun.world.res')}"); return f
    t = time.time(); url = "http://localhost:8157/run/" + {"auto": "?auto=1&loop=0", "calmauto": "?auto=1&loop=0&calm=1", "miss": "?capture&auto=1&hud=0"}.get(part, ""); pg.goto(url); pg.wait_for_function("document.body.dataset.ready", timeout=60000); print("ready s", round(time.time() - t, 1), "bytes", sum(size.values()), "without runner.glb", sum(v for k, v in size.items() if "glb" not in k))
    if part == "ui":
        ok(J("NeonRun.screen") == "home", "home first"); fps(3, "menu"); shot("home")
        pg.click("[data-go=full]"); ok(J("NeonRun.screen") == "setup", "medicine question first"); pg.click("#setup-go"); ok("choose" in pg.inner_text("#planline"), "needs an answer"); shot("setup")
        pg.click("[data-med=yes]"); ok("gentle" in pg.inner_text("#planline"), "medicine gives gentle pace"); pg.click("[data-med=no]"); pg.click("#setup-go"); pg.wait_for_function("NeonRun.screen=='play'", timeout=30000)
        pg.wait_for_function("NeonRun.run.beat>2"); ok(J("NeonRun.music.kind") == "full", "music running")
        J("""()=>{window.K=[];const t=setInterval(()=>{const r=NeonRun.run;if(!r||r.done)return clearInterval(t);const w=r.course.rows[r.ri];if(w&&w.id!==window._d&&w.state==='pending'&&r.beat>=w.beat-.05){window._d=w.id;const a=r.plan1(w,r.lane);if(a)K.push(a)}},4)}""")
        end = time.time() + 22; n = 0
        while time.time() < end:
            for a in J("()=>K.splice(0)"): pg.keyboard.press({"left": "ArrowLeft", "right": "KeyD", "up": "ArrowUp", "down": "KeyS"}[a]); n += 1
            pg.wait_for_timeout(8)
        s = J("NeonRun.run.summary()"); print("keys", n, s["counts"]); ok(n > 5 and s["counts"]["stumble"] == 0 and s["hits"] >= n - 2, "real keys clear the road"); shot("keys"); fps(3, "play")
        pg.keyboard.press("KeyF"); ok(J("NeonRun.run.clock.now()-NeonRun.run.strikeT[0]") < .5, "left hand strike"); pg.keyboard.press("KeyJ"); ok(J("NeonRun.run.clock.now()-NeonRun.run.strikeT[1]") < .5, "right hand strike")
        pg.keyboard.press("Escape"); ok(J("NeonRun.screen") == "pause", "pause"); x = J("NeonRun.run.beat"); pg.wait_for_timeout(900); ok(abs(J("NeonRun.run.beat") - x) < .02, "paused clock stands still"); shot("pause"); pg.click("#p-resume"); pg.wait_for_timeout(2600); d = J("NeonRun.run.beat") - x; ok(.8 < d < 3.5, f"resume continues ({d:.2f} beats)")
        m = J("(()=>{const m=NeonRun.music,r=NeonRun.run,c=r.clock;c.now();return (c.toCtx(r.t0)-m.t0)*1000})()"); ok(abs(m) < 25, f"music and road in sync after pause ({m:.1f} ms)")
        pg.click("#b-calm"); ok(J("JSON.parse(localStorage['gm.fx']).level") == "calm" and pg.inner_text("#b-calm") == "Calm", "calm one tap in play"); pg.click("#b-mute"); ok(J("JSON.parse(localStorage['gm.fx']).sound") is False, "mute"); pg.click("#b-mute")
        pg.wait_for_timeout(7000); ok(J("NeonRun.run.stumbles") > 0 and not J("NeonRun.run.done"), "stumble never ends the run"); pg.keyboard.press("Escape"); pg.click("#p-finish"); ok(J("NeonRun.screen") == "end" and "Simulated" in pg.inner_text("#end"), "summary"); pg.wait_for_timeout(300); shot("end")
        pg.click("#e-again"); pg.wait_for_function("NeonRun.screen=='play'"); ok(J("NeonRun.run.kind") == "calm", "calm score for the next run"); pg.wait_for_function("NeonRun.run.beat>12", timeout=30000); shot("calm"); pg.keyboard.press("Escape"); pg.click("#p-home"); pg.click("[data-opt=oneHand]"); pg.click("[data-go=tutorial]"); pg.wait_for_function("NeonRun.run&&NeonRun.run.kind=='tutorial'&&NeonRun.run.beat>18.5", timeout=30000); ok(pg.is_visible("#teach"), "tutorial text"); shot("tut"); pg.keyboard.press("Escape"); pg.click("#p-home"); pg.click("[data-show=settings]"); shot("settings"); pg.keyboard.press("Escape")
        pg.goto("http://localhost:8157/run/#tempo=fixed&hrlimit=120"); pg.reload(); pg.wait_for_function("document.body.dataset.ready"); ok("120" in pg.inner_text("#fromapp") and pg.input_value("#limit") == "120", "settings from the app"); pg.click("#setup-go"); ok(J("NeonRun.screen") == "home", "continue without the question")
    if part == "touch":
        cd = cx.new_cdp_session(pg); T = lambda k, pts: cd.send("Input.dispatchTouchEvent", {"type": k, "touchPoints": [{"x": x, "y": y, "id": i} for i, (x, y) in enumerate(pts)]})
        def swipe(dx, dy): T("touchStart", [(195, 500)]); [T("touchMove", [(195 + dx * i / 3, 500 + dy * i / 3)]) for i in (1, 2, 3)]; T("touchEnd", [])
        shot("m_home"); pg.tap("[data-go=full]"); shot("m_setup"); pg.tap("[data-med=no]"); pg.tap("#setup-go"); pg.wait_for_function("NeonRun.run&&NeonRun.run.beat>1", timeout=30000)
        J("NeonRun.run.lane=1"); swipe(-90, 0); ok(J("NeonRun.run.lane") == 0, "swipe left"); swipe(90, 5); ok(J("NeonRun.run.lane") == 1, "swipe right"); swipe(3, -90); ok(J("NeonRun.run.act") == "up", "swipe up"); pg.wait_for_timeout(900); swipe(0, 90); ok(J("NeonRun.run.act") == "down", "swipe down")
        T("touchStart", [(90, 600), (300, 600)]); T("touchEnd", []); ok(abs(J("NeonRun.run.strikeT[0]-NeonRun.run.strikeT[1]")) < .08 and J("NeonRun.run.clock.now()-NeonRun.run.strikeT[0]") < .5, "two thumbs strike both"); fps(4, "mobile viewport"); shot("m_play"); pg.tap("#b-pause"); ok(J("NeonRun.screen") == "pause", "pause button"); shot("m_pause"); pg.tap("#p-finish"); pg.wait_for_timeout(400); shot("m_end"); ok(J("document.documentElement.scrollWidth<=innerWidth"), "no sideways scroll")
    if part == "miss":  # nobody plays: every bumped or passed obstacle must be gone before it can stand in front of the camera
        J("NeonRun.seek(3)"); J("NeonRun.run.o.auto=false")
        q = J("""()=>{const r=NeonRun.run;let n=r.stumbles,hits=[],late=0,near=0;window.nextHit=()=>{const a=r.stumbles;let k=0;while(r.stumbles===a&&!r.done&&k++<3000)NeonRun.step(1/60);};
          for(let i=0;i<2400&&!r.done;i++){NeonRun.step(1/60);if(r.stumbles>n){n=r.stumbles;hits.push(i);}for(const w of r.course.rows){const z=(r.beat-w.beat-.62)*r.mpb;if(z>-1&&z<8&&w.state==='hit'){w._t=(w._t||0)+1;if(w._t>12&&!(w.out>=1))late++;}if(z>2.7&&z<8&&!(w.out>=1)&&!(w.fade<=0))near++;}}return{hits:hits.length,late,near}}""")
        print(q); ok(q["hits"] >= 5, "obstacles were bumped"); ok(q["late"] == 0, "a bumped obstacle is gone after 0.2 s"); ok(q["near"] == 0, "no passed obstacle reaches the camera")
        J("nextHit()")
        for i in range(4): J("()=>{for(let i=0;i<4;i++)NeonRun.step(1/60)}"); shot(f"miss{i}")
    if part in ("auto", "calmauto"):
        pg.wait_for_function("NeonRun.run&&NeonRun.run.beat>8", timeout=30000); lo = 999
        for k in range(20 if part == "auto" else 12): lo = min(lo, fps(5, f"{J('NeonRun.run.section.name')} beat {J('NeonRun.run.beat'):.0f}"))
        pg.wait_for_function("NeonRun.screen=='end'", timeout=90000); s = J("NeonRun.run.summary()"); print({k: s[k] for k in ("score", "distance", "accuracy", "stumbles", "surges", "orbs", "orbTotal", "zoneShare", "elapsed")}); ok(s["stumbles"] == 0 and s["accuracy"] > .95, "autoplay finishes clean"); print("lowest 5 s fps", round(lo)); shot("autoend")
        print("heap MB", J("performance.memory&&performance.memory.usedJSHeapSize/1e6"))
    ok(not ext, "no outside requests " + str(ext[:3])); b.close()
print("FAILED" if bad else "ALL OK", bad); sys.exit(bool(bad))
