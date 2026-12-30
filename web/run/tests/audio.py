"""Render the score offline in Chrome and measure it. python tests/audio.py [full|calm] [out.wav]  (start tests/serve.py first)
Prints per section: LUFS (BS.1770 K-weighting, gated), sample peak, crest factor, band balance, stereo correlation, mono loss."""
import base64, io, sys, numpy as np
from scipy.io import wavfile
from scipy.signal import lfilter, resample_poly
from playwright.sync_api import sync_playwright
kind = sys.argv[1] if len(sys.argv) > 1 else "full"; out = sys.argv[2] if len(sys.argv) > 2 else None
JS = """async(k)=>{const m=await import('/run/js/music.js');const b=await m.renderScore(k);const w=m.toWav(b);const u=new Uint8Array(await w.arrayBuffer());let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));let t=0;return {wav:btoa(s),lead:b.lead,bar:240/m.FORMS[k].bpm,sec:m.FORMS[k].sections}}"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe"); pg = b.new_page(); pg.on("console", lambda m: print("console:", m.text)); pg.goto("http://localhost:8157/run/tests/blank.html"); r = pg.evaluate(JS, kind); b.close()
raw = base64.b64decode(r["wav"]);
if out: open(out, "wb").write(raw)
sr, x = wavfile.read(io.BytesIO(raw)); x = x.astype(float) / 32768
def kw(x):
    y = lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585], x, axis=0); return lfilter([1, -2, 1], [1, -1.99004745483398, .99007225036621], y, axis=0)
K = kw(x)
def lufs(a, z):
    s = K[int(a * sr):int(z * sr)]; w, h = int(.4 * sr), int(.1 * sr); P = np.array([(s[i:i + w] ** 2).mean(0).sum() for i in range(0, max(1, len(s) - w), h)]) + 1e-12; L = -.691 + 10 * np.log10(P); g = P[L > -70]; 
    if not len(g): return -99
    t = -.691 + 10 * np.log10(g.mean()) - 10; return -.691 + 10 * np.log10(P[(L > -70) & (L > t)].mean())
db = lambda v: 20 * np.log10(max(v, 1e-9)); B = [20, 60, 120, 250, 500, 1000, 2000, 4000, 8000, 16000]
def row(n, a, z):
    s = x[int(a * sr):int(z * sr)]; m = s.mean(1); N = 8192; F = np.mean([np.abs(np.fft.rfft(m[i:i + N] * np.hanning(N))) ** 2 for i in range(0, len(m) - N, N)], 0); f = np.fft.rfftfreq(N, 1 / sr); T = F.sum()
    bd = " ".join(f"{10 * np.log10(F[(f >= lo) & (f < hi)].sum() / T + 1e-9):5.0f}" for lo, hi in zip(B, B[1:])); pk = np.abs(s).max(); rms = np.sqrt((s ** 2).mean()); c = np.corrcoef(s[:, 0], s[:, 1])[0, 1]
    print(f"{n:9s} {lufs(a, z):6.1f} LUFS pk {db(pk):5.1f} crest {db(pk) - db(rms):4.1f} corr {c:4.2f} mono {db(np.sqrt((m ** 2).mean())) - db(rms):4.1f} | {bd}")
print("bands Hz:", B); t = r["lead"]
for n, bars, *_ in r["sec"]: row(n, t, t + bars * r["bar"]); t += bars * r["bar"]
row("ALL", 0, len(x) / sr); tp = max(np.abs(resample_poly(x[i:i + sr * 5], 4, 1, axis=0)).max() for i in range(0, len(x), sr * 5)); print("true peak dBTP %.2f" % db(tp), "clipped samples", int((np.abs(x) >= .999).sum()))
if kind == "full":
    d = r["lead"] + 16 * r["bar"]; b1 = r["bar"] / 4; print("dead air dB", round(db(np.sqrt((x[int((d - b1 * .7) * sr):int((d - .03) * sr)] ** 2).mean())), 1), "first drop beat dB", round(db(np.sqrt((x[int(d * sr):int((d + b1) * sr)] ** 2).mean())), 1))
