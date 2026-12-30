"""Frame-exact screenshots. python tests/shot.py outdir WxH "query" beat1 beat2 ...   ("menu:sec" for the menu)"""
import sys, time
from playwright.sync_api import sync_playwright
out, size, q, *beats = sys.argv[1:]; w, h = map(int, size.split("x"))
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe", args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
    pg = b.new_page(viewport={"width": w, "height": h}); pg.on("console", lambda m: print("console", m.type, m.text[:1500])); pg.on("pageerror", lambda e: print("ERR", str(e)[:600], (e.stack or "")[:500]))
    t = time.time(); pg.goto(f"http://localhost:8157/run/?capture&{q}"); pg.wait_for_function("document.body.dataset.ready", timeout=60000); print("ready", round(time.time() - t, 1))
    for x in beats:
        if x.startswith("menu:"): pg.evaluate("n=>{for(let i=0;i<n;i++)NeonRun.step(1/30)}", int(float(x[5:]) * 30))
        else: pg.evaluate("b=>NeonRun.seek(b)", float(x))
        f = f"{out}/{w}_{x.replace(':', '')}.png"; pg.screenshot(path=f); print(f, pg.evaluate("[NeonRun.world.calls,NeonRun.world.tris,NeonRun.run?.beat,NeonRun.run?.stumbles]"))
    b.close()
