"""Close-up contact sheet of the runner cycles. python tests/runner.py out.png [query]"""
import io, sys
from PIL import Image
from playwright.sync_api import sync_playwright
VIEW = """([yaw,pos])=>{const w=NeonRun.world;if(!w._cam)w._cam=w.camera.bind(w);w.camera=function(dt,rx,ry,b,i){this._cam(dt,rx,ry,b,i);const c=this.cam;c.fov=30;c.position.set(rx+Math.sin(yaw)*4.6,1.3+ry*.4,Math.cos(yaw)*4.6);c.lookAt(rx,.95+ry*.6,0);c.updateProjectionMatrix();c.updateMatrixWorld();this.post.fin.uniforms.speed.value=0;w.city.group.visible=false;w.glimo.group.visible=false;w.props.group.visible=false}}"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe", args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
    pg = b.new_page(viewport={"width": 360, "height": 480}); pg.on("console", lambda m: print("console", m.type, m.text[:900])); pg.on("pageerror", lambda e: print("ERR", str(e)[:400]))
    pg.goto("http://localhost:8157/run/?capture&auto=1&clean=1&hud=0&quality=high&" + (sys.argv[2] if len(sys.argv) > 2 else "")); pg.wait_for_function("document.body.dataset.ready"); pg.add_style_tag(content="header,#hud{display:none!important}"); im = []
    pg.evaluate("NeonRun.seek(24.4)")
    def snap(): im.append(Image.open(io.BytesIO(pg.screenshot())).convert("RGB"))
    for yaw in (0, 1.35):
        pg.evaluate(VIEW, [yaw, 0])
        for k in range(7): pg.evaluate("()=>{NeonRun.step(1/60);NeonRun.step(1/60);NeonRun.step(1/60);NeonRun.step(1/60)}"); snap()
    for act in ("up", "down", "left"):
        pg.evaluate(VIEW, [0.35, 0]); pg.evaluate("""a=>{let n=0;const N=NeonRun;while(n++<9000){const r=N.run;N.step(1/60);if(r.act===a&&N.run.clock.now()-r.actT<.03)break}}""", act)
        for k in range(7): pg.evaluate("()=>{for(let i=0;i<5;i++)NeonRun.step(1/60)}"); snap()
    s = Image.new("RGB", (7 * 230, 5 * 307)); [s.paste(x.resize((230, 307)), (i % 7 * 230, i // 7 * 307)) for i, x in enumerate(im)]; s.save(sys.argv[1]); b.close()
