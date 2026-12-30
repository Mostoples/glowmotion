"""Luminance check (start tests/serve.py first).  python tests/flash.py startbeat seconds ["query"]
Counts opposing relative-luminance changes >= 0.1 inside any 1 s, for every 80x80 px window (stride 20) of a 640x400 frame and for the
whole picture. Same method as web/play/tests/flash.py. Limit in SPEC.md: 2. The script fails when the
whole picture goes above 2 or any window above 6 (three flashes, WCAG 2.3.1). Windows above 2 are moving objects and are reported."""
import io, sys, numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
start = float(sys.argv[1]) if len(sys.argv) > 1 else 58; secs = float(sys.argv[2]) if len(sys.argv) > 2 else 10; q = sys.argv[3] if len(sys.argv) > 3 else ""; F = []; B = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe", args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
    pg = b.new_page(viewport={"width": 640, "height": 400}); pg.goto(f"http://localhost:8157/run/?capture&auto=1&clean=1&quality=high&{q}"); pg.wait_for_function("document.body.dataset.ready", timeout=60000); pg.evaluate("b=>NeonRun.seek(b)", start)
    for _ in range(int(secs * 30)):
        B.append(pg.evaluate("NeonRun.step(1/30).beat")); a = np.asarray(Image.open(io.BytesIO(pg.screenshot(type="jpeg", quality=92))).convert("RGB")) / 255.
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
    s = [sum(s <= t < s + 30 for t in ts) for s in range(len(x))]; return max(s), int(np.argmax(s))
assert changes([0, .5] * 30)[0] >= 29 and changes([.1] * 60)[0] == 0
R = [[changes(F[:, r:r + 4, c:c + 4].mean((1, 2))) for c in range(29)] for r in range(17)]; W = np.array([[x[0] for x in y] for y in R]); print(W)
for r, c in np.argwhere(W > 2)[:6]: print("window", r, c, "from beat", round(B[R[r][c][1]], 1))
print("share of windows above 2: %.0f%%, above 6 (WCAG 2.3.1, three flashes): %.0f%%" % (100 * (W > 2).mean(), 100 * (W > 6).mean())); print("max per second, 80x80 windows:", W.max(), "| whole picture:", changes(F.mean((1, 2)))[0], "| mean luminance", F.mean().round(3), "max", F.mean((1, 2)).max().round(3)); sys.exit(bool(W.max() > 6 or changes(F.mean((1, 2)))[0] > 2))
