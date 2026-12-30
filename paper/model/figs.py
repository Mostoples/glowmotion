"""Figures from cache.pkl / data.json. Print palette validated for colour-vision deficiency on white."""
import os, pickle
import numpy as np, matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch, Circle
from sklearn.metrics import roc_curve
import gc, swing, ews, hr
HERE = os.path.dirname(os.path.abspath(__file__)); FIG = os.path.normpath(os.path.join(HERE, "..", "..", "figures"))
CY, VI, MG, AM = "#0E8FB5", "#6D3FE0", "#C81E8C", "#C77700"
INK, MUT, GRID, PALE = "#15102B", "#5E587A", "#E4E0F0", "#F3F0FC"
plt.rcParams.update({"font.family": "Arial", "font.size": 8.5, "axes.titlesize": 9, "axes.titleweight": "bold", "axes.titlelocation": "left", "axes.edgecolor": "#B9B2D6",
    "axes.linewidth": .7, "axes.spines.top": False, "axes.spines.right": False, "axes.labelcolor": INK, "text.color": INK, "xtick.color": MUT, "ytick.color": MUT,
    "xtick.major.size": 2.5, "ytick.major.size": 2.5, "axes.grid": True, "grid.color": GRID, "grid.linewidth": .6, "axes.axisbelow": True, "legend.frameon": False,
    "legend.fontsize": 8, "svg.fonttype": "path", "lines.linewidth": 1.6})
def save(f, n):
    for e in ("png", "svg"): f.savefig(os.path.join(FIG, f"fig_{n}.{e}"), dpi=300, facecolor="white", bbox_inches="tight", pad_inches=.04)
    plt.close(f); gc.collect()

def architecture():
    f, ax = plt.subplots(figsize=(6.2, 2.95)); ax.set(xlim=(-.6, 100.6), ylim=(-.8, 48)); ax.axis("off")
    def box(x, y, w, h, title, body, c):
        ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0,rounding_size=1.6", fc="white", ec=c, lw=1.4))
        ax.add_patch(FancyBboxPatch((x + 1.3, y + h - 1.9), 5, .7, boxstyle="round,pad=0,rounding_size=.3", fc=c, ec="none"))
        ax.text(x + 1.3, y + h - 5.0, title, fontsize=8.6, weight="bold", va="center")
        ax.text(x + 1.3, y + h - 7.2, body, fontsize=7.2, va="top", color=INK, linespacing=1.32)
    def arr(a, b, t="", dx=0, dy=0, st="-|>", c=MUT, rad=0, ha="center"):
        ax.add_patch(FancyArrowPatch(a, b, arrowstyle=st, mutation_scale=8, lw=1.2, color=c, shrinkA=1, shrinkB=1, connectionstyle=f"arc3,rad={rad}"))
        if t: ax.text((a[0] + b[0]) / 2 + dx, (a[1] + b[1]) / 2 + dy, t, fontsize=6.8, color=MUT, ha=ha, va="center", linespacing=1.15)
    box(0, 25, 27, 22, "GlowStick Controller", "ESP32-S3, BLE\n6-axis IMU at 100 Hz\nRGB LED light tube\nvibration motor\n1000 mAh Li-Po, dock", CY)
    box(0, 0, 27, 20, "Smartwatch", "digital biomarkers:\nheart rate, HRV,\nsleep, activity (SpO$_2$ and\nskin temp. optional)", VI)
    box(39.5, 11, 25.5, 28.5, "Phone app", "rhythm game, 4 lanes\nadaptive tempo\n(64–76 % of HRmax)\nGlimo assistant: daily\ncheck-in and coaching\nEarly-Warning Score\nagainst own baseline", MG)
    box(77, 25, 23, 22, "Person", "plays, sees the\nscore and reasons,\ndecides what is\nshared and with\nwhom", AM)
    box(77, 0, 23, 20, "Care contact", "", AM); ax.text(78.3, 12.8, "caregiver or clinician\nreceives a consented\nalert, talks with the\nperson, decides", fontsize=7.2, va="top", linespacing=1.32)
    arr((27, 38), (39.5, 33.5), "swings", dx=.4, dy=2.6); arr((39.5, 30), (27, 34), "light,\nhaptics", dx=-.6, dy=-3.9)
    arr((27, 9), (39.5, 16), "heart rate,\ndaily data", dx=2.2, dy=-4.6)
    arr((65, 32), (77, 36), "coaching", dx=-.6, dy=2.6, st="<|-|>"); arr((65, 18), (77, 10), "alert, with\nconsent", dx=-.9, dy=-5.4)
    arr((88.5, 25), (88.5, 20), st="<|-|>", c=AM)
    save(f, "architecture")

def device():
    """Labelled renders from 3d/renders (design visuals, not photographs)."""
    from PIL import Image
    R = os.path.join(HERE, "..", "..", "3d", "renders"); f = plt.figure(figsize=(6.2, 3.0)); H = 3.0
    def put(n, x0, h, y0):
        i = Image.open(os.path.join(R, n)).convert("RGBA"); i = i.crop(i.getbbox()); w = h * i.width / i.height; i.thumbnail((1500, 1500))
        b = Image.new("RGBA", i.size, "white"); b.alpha_composite(i); a = f.add_axes([x0 / 6.2, y0 / H, w / 6.2, h / H]); a.imshow(b.convert("RGB")); a.axis("off"); return a, i.width, i.height, w
    put("system.png", .1, 2.7, .02); a, W, h, _ = put("stick_exploded.png", 3.45, 2.7, .02)
    f.text(.0, .955, "a  Controller in dock, and smartwatch", fontsize=9, weight="bold"); f.text(2.75 / 6.2, .955, "b  Main parts", fontsize=9, weight="bold")
    def lab(t, x, y, side):
        tx = -.06 * W if side == "l" else 1.12 * W
        a.annotate(t, xy=(x * W, y * h), xytext=(tx, y * h), fontsize=7.6, va="center", ha="right" if side == "l" else "left", annotation_clip=False, arrowprops=dict(arrowstyle="-", color="#8E88A6", lw=.8, shrinkA=2, shrinkB=0))
    for t, x, y in (("frosted light tube", .29, .24), ("chrome and light ring", .26, .485), ("button, status LEDs", .27, .59), ("ribbed rubber grip", .27, .75), ("bottom cap", .27, .875), ("charging dock", .13, .945)): lab(t, x, y, "l")
    for t, x, y in (("RGB LED core", .90, .21), ("6-axis IMU", .92, .445), ("ESP32-S3 board", .93, .615), ("1000 mAh Li-Po", .93, .76), ("vibration motor", .89, .858)): lab(t, x, y, "r")
    save(f, "device")

def detection(D):
    g, a, T, dr, det = swing.example(); t = np.arange(len(g)) / swing.FS
    f, ax = plt.subplots(1, 2, figsize=(6.2, 2.35), gridspec_kw=dict(width_ratios=[1.3, 1], wspace=.24))
    lo, hi = 20, 30; m = (t >= lo) & (t < hi); w = np.linalg.norm(g, axis=1)
    ax[0].plot(t[m] - lo, w[m], color=CY, lw=1.1, label="angular speed")
    k = (T >= lo) & (T < hi); [ax[0].axvline(x - lo, color="#B9B2D6", lw=1, ls=(0, (3, 2)), zorder=0, label="true hit" if i == 0 else None) for i, x in enumerate(T[k])]
    q = (det[:, 0] >= lo) & (det[:, 0] < hi); ax[0].plot(det[q, 0] - lo, np.interp(det[q, 0], t, w), "o", ms=5.5, color=MG, mec="white", mew=.9, label="detected")
    ax[0].set(title="a  Simulated swings, moderate tremor", xlabel="Time (s)", ylabel="Angular speed (rad/s)", ylim=(0, w[m].max() * 1.32), xlim=(0, 10)); ax[0].grid(axis="x", visible=False)
    ax[0].legend(ncol=3, loc="upper left", handlelength=1.4, columnspacing=1, borderaxespad=.1, frameon=True, facecolor="white", edgecolor="none", framealpha=1, borderpad=.15)
    L = D["swing_detection"]["levels"]; x = np.arange(len(L))
    for key, c, n, mk, o in (("precision", VI, "precision", "o", -.05), ("recall", MG, "recall", "s", .05)):
        y = np.array([r[key] for r in L]) * 100; ci = np.array([r[key + "_ci"] for r in L]) * 100
        ax[1].errorbar(x + o, y, yerr=[y - ci[:, 0], ci[:, 1] - y], color=c, marker=mk, ms=5, mec="white", mew=.8, elinewidth=1, label=n)
    ax[1].set(title="b  Simulated detection rates", ylabel="%", xticks=x, xticklabels=[f"{r['level']}\n{r['tremor_rms_rad_s']:g}" for r in L], xlabel="Tremor level (RMS, rad/s)"); ax[1].tick_params(axis="x", labelsize=6.6)
    lo_ = min(min(r["precision_ci"][0], r["recall_ci"][0]) for r in L) * 100; ax[1].set_ylim(np.floor(lo_ / 10) * 10, 101.5); ax[1].grid(axis="x", visible=False); ax[1].legend(loc="lower left")
    save(f, "detection")

def heart(D, C):
    h = D["heart_rate_control"]; est = C["hr"]["est"]; f, ax = plt.subplots(1, 3, figsize=(6.2, 2.4), gridspec_kw=dict(width_ratios=[1.05, 1.05, .9], wspace=.12)); t = np.arange(900) / 60
    ax[1].sharey(ax[0])
    for a, m, c, n in ((ax[0], "fixed", AM, f"a  Fixed tempo, {h['fixed_tempo_bpm']} bpm"), (ax[1], "adaptive", VI, "b  Adaptive tempo")):
        P = C["hr"][m][0] / est * 100; q = np.percentile(P, [10, 25, 50, 75, 90], 1)
        a.axhspan(64, 76, color="#DDF1F6", lw=0, zorder=0); a.axhline(85, color=MG, lw=1, ls=(0, (4, 2)))
        a.fill_between(t, q[0], q[4], color=c, alpha=.16, lw=0); a.fill_between(t, q[1], q[3], color=c, alpha=.28, lw=0); a.plot(t, q[2], color=c)
        a.set(title=n, xlabel="Time (min)", ylim=(36, 104), xlim=(0, 15), xticks=[0, 5, 10, 15]); a.grid(False)
    ax[0].set_ylabel("Heart rate (% of estimated HRmax)"); ax[0].text(14.8, 86, "85 % pause limit", fontsize=7, ha="right", color=INK); ax[0].text(.3, 73.4, "target 64–76 %", fontsize=7, color=INK)
    plt.setp(ax[1].get_yticklabels(), visible=False)
    k = [("in_zone_pct", "in zone"), ("above85_pct", "above\n85 %")]; x = np.arange(2)
    for o, m, c, n in ((-.2, "fixed", AM, "fixed"), (.2, "adaptive", VI, "adaptive")):
        v = [h[m][q] for q, _ in k]; b = ax[2].bar(x + o, v, .36, color=c, label=n)
        for xx, vv in zip(x + o, v): ax[2].text(xx, vv + 1.5, f"{vv:.1f}", ha="center", fontsize=7.4)
    ax[2].set(title="c  Main phase, % of time", xticks=x, xticklabels=[n for _, n in k], ylim=(0, 118), yticks=range(0, 101, 20)); ax[2].grid(axis="x", visible=False); ax[2].legend(loc="upper right", handlelength=1, ncol=2, columnspacing=.8, borderaxespad=0); b0 = ax[2].get_position(); ax[2].set_position([b0.x0 + .045, b0.y0, b0.width - .045, b0.height])
    save(f, "heart_rate")

def pick(C):
    """Illustration rule: among detected test persons who also had a bad week or illness well before relapse, lead time closest to the median."""
    K = C["K"]; R = K["keep"]["personal_R"]; med = C["D"]["early_warning"]["results"]["personal"]["lead_time_median_days"]; c = []
    for i in K["te"]:
        r = K["rel"][i]
        if r < 150 or not np.isfinite(R[i, 2]): continue
        e = [v for v in K["conf"][i] if v[0] in ("bad week", "illness") and 60 < v[1] < r - 45]
        if e and np.isfinite(K["score"][i, 60:r]).mean() > .85: c.append((abs(R[i, 2] - med), i))
    return min(c)[1]

def example(C):
    K = C["K"]; i = pick(C); r = K["rel"][i]; lo = max(ews.START, r - 120); d = np.arange(lo, r); x = d - r; F = K["F"][i]; s = K["score"][i]
    f, ax = plt.subplots(2, 1, figsize=(6.2, 3.35), sharex=True, gridspec_kw=dict(height_ratios=[1.15, 1], hspace=.28)); n = list(ews.DOM)
    from matplotlib.colors import LinearSegmentedColormap
    cm = LinearSegmentedColormap.from_list("v", ["#F6F4FC", "#A98BF0", "#4A22B0"]); cm.set_bad("#CFCBD8")
    im = ax[0].imshow(np.ma.masked_invalid(np.clip(F[d], 0, 3).T), aspect="auto", cmap=cm, vmin=0, vmax=2.5, extent=(x[0] - .5, x[-1] + .5, 4.5, -.5), interpolation="nearest")
    ax[0].set_yticks(range(5), n); ax[0].grid(False); [ax[0].axhline(j + .5, color="white", lw=2) for j in range(4)]; ax[0].tick_params(axis="y", length=0, colors=INK)
    ax[0].set_title("a  Deviation from own baseline, one virtual person"); cb = f.colorbar(im, ax=ax, fraction=.022, pad=.015, aspect=32); cb.outline.set_visible(False); cb.set_label("Deviation toward concern (SD)", fontsize=7.5); cb.ax.tick_params(labelsize=7)
    a = ax[1]
    for y0, y1, c, t in ((0, 40, "#F3F8FA", "Steady"), (40, 70, "#FBF1DF", "Watch"), (70, 100, "#F9E2F0", "Reach out")):
        a.axhspan(y0, y1, color=c, lw=0); a.text(x[0] + 1, y1 - 8, t, fontsize=7.5, va="center", color=MUT)
    a.plot(x, s[d], color=VI); a.set(ylim=(0, 100), yticks=[0, 40, 70, 100], ylabel="Score", xlabel="Days before relapse", xlim=(x[0] - .5, 1.5)); a.grid(False); a.set_title("b  Early-Warning Score")
    a.axvline(0, color=INK, lw=1.2); a.text(-1, 6, "relapse", ha="right", fontsize=7.5)
    for nme, u, v in K["conf"][i]:
        u, v = max(u - r, x[0]), min(v - r, 0)
        if nme != "medication change" and v > u:
            a.plot([u, v], [94, 94], color=INK, lw=3, solid_capstyle="butt"); a.text((u + v) / 2, 89, nme, ha="center", va="top", fontsize=7)
    al = [t for t in ews.alerts(np.where(K["m"][i], K["S"]["personal"][i], np.nan)[None], C["thr"])[0] if t >= lo]
    a.plot(np.array(al) - r, s[al], "o", ms=6.5, color=MG, mec="white", mew=1, label="alert at study threshold"); a.legend(loc="upper left", bbox_to_anchor=(.62, 1.24), handletextpad=.2)
    save(f, "ews_example"); return int(i)

def performance(D, C):
    K = C["K"]; e = D["early_warning"]; mm = K["mm"]; f, ax = plt.subplots(1, 3, figsize=(6.2, 2.45), gridspec_kw=dict(wspace=.42))
    M = (("personal", VI, "personal", "-", "o"), ("logistic", CY, "logistic", (0, (5, 1.5)), "s"), ("population", AM, "population", (0, (1.5, 1.2)), "^"))
    for k, c, n, ls, _ in M:
        a, b, _t = roc_curve(K["pos"][mm], K["S"][k][mm]); ax[0].plot(a * 100, b * 100, color=c, ls=ls, label=f"{n} {e['results'][k]['auroc']:.2f}")
    ax[0].plot([0, 100], [0, 100], color="#B9B2D6", lw=1); ax[0].set(title="a  Simulated test set", xlabel="1 − specificity (%)", ylabel="Sensitivity (%)", xlim=(0, 100), ylim=(0, 100), aspect="auto"); ax[0].legend(loc="lower right", fontsize=7, handlelength=1.8, borderaxespad=.1, title="AUROC", title_fontsize=7)
    S = e["effect_size_sensitivity"]; x = [s["effect_size_sd"] for s in S]
    for k, c, n, ls, mk in M: ax[1].plot(x, [s[k]["auroc"] for s in S], color=c, ls=ls, marker=mk, ms=4.5, mec="white", mew=.7, label=n)
    ax[1].axhline(.5, color="#B9B2D6", lw=1); ax[1].set(title="b  Assumed effect", xlabel="Prodromal shift (SD)", ylabel="AUROC", ylim=(.45, 1), xlim=(-.05, 1.55), xticks=[0, .5, 1, 1.5]); ax[1].legend(loc="upper left", fontsize=7, handlelength=1.8)
    R = K["keep"]["personal_R"][K["te"]]; L = R[:, 2]; L = L[np.isfinite(L)]
    ax[2].hist(L, bins=np.arange(.5, 29, 4), color=VI, rwidth=.9); md = np.median(L); ax[2].axvline(md, color=INK, lw=1, ls=(0, (3, 2)))
    ax[2].set(title="c  Lead time", xlabel="Days before relapse", ylabel="Relapses detected", xlim=(0, 29), xticks=[0, 7, 14, 21, 28]); ax[2].set_ylim(0, ax[2].get_ylim()[1] * 1.18); ax[2].text(md, ax[2].get_ylim()[1] * .985, f"median {md:.0f} d", ha="center", va="top", fontsize=7.5, bbox=dict(fc="white", ec="none", pad=1)); ax[2].grid(axis="x", visible=False)
    save(f, "roc_leadtime")

def main():
    C = pickle.load(open(os.path.join(HERE, "cache.pkl"), "rb")); D = C["D"]
    architecture(); device(); detection(D); heart(D, C); print("example person", example(C)); performance(D, C)
if __name__ == "__main__": main()
