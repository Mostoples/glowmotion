"""Flash check on the bright track (start tests/serve.py first).  python tests/flash.py [seconds] [start] [lane|dance]
Counts opposing relative-luminance changes >= 0.1 inside any 1 s, for every 80x80 px window (stride 20) of a 640x400 frame,
about 2.5% of the picture, and for the whole picture. Limit in SPEC.md: 2."""
import io, os, sys, numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
secs = float(sys.argv[1]) if len(sys.argv) > 1 else 16; start = float(sys.argv[2]) if len(sys.argv) > 2 else 24; view = sys.argv[3] if len(sys.argv) > 3 else "lane"
F = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe", args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
    pg = b.new_page(viewport={"width": 640, "height": 400}); pg.goto(f"http://localhost:{os.environ.get('PORT', 8123)}/play/?auto=1&manual=1&clean=1&track=bright&quality=high&view=" + view); pg.wait_for_function("window.GlowPlay && GlowPlay.state", timeout=60000)
    pg.evaluate(f"for(let i=0;i<60*{start};i++)GlowPlay.step(1/60)")
    for _ in range(int(secs * 30)):
        pg.evaluate("GlowPlay.step(1/60);GlowPlay.step(1/60)"); a = np.asarray(Image.open(io.BytesIO(pg.screenshot())).convert("RGB")) / 255.
        F.append((np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4) @ [.2126, .7152, .0722]).reshape(20, 20, 32, 20).mean((1, 3)))
    b.close()
F = np.array(F)
def changes(x, th=.1):
    lo = hi = x[0]; d = 0; ts = []
    for i, v in enumerate(x):
        if d >= 0: hi = max(hi, v)
        if d <= 0: lo = min(lo, v)
        if d >= 0 and hi - v >= th: ts.append(i); d = -1; lo = v
        elif d <= 0 and v - lo >= th: ts.append(i); d = 1; hi = v
    n = [sum(s <= t < s + 30 for t in ts) for s in range(len(x))]; changes.at = int(np.argmax(n)); return max(n)
assert changes([0, .5] * 30) >= 29 and changes([.1] * 60) == 0  # the detector itself works
W = np.array([[changes(F[:, r:r + 4, c:c + 4].mean((1, 2))) for c in range(29)] for r in range(17)])
print(W)
for r, c in np.argwhere(W > 2): changes(F[:, r:r + 4, c:c + 4].mean((1, 2))); print(f"  over the limit: row {r} col {c} from {start + changes.at / 30:.1f} s", F[changes.at:changes.at + 30:3, r:r + 4, c:c + 4].mean((1, 2)).round(2))
print("max per second, 80x80 windows:", W.max(), "| whole picture:", changes(F.mean((1, 2)))); sys.exit(W.max() > 2)
