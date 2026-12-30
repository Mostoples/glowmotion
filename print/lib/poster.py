"""A0 poster, AISEEF layout. All lengths in mm; text sizes in pt (>= 24 pt everywhere)."""
from common import *
import common as C

def tx(x, y, s, pt, fill=INK, w=600, a="start", f="body", extra=""):
    fam = "Unbounded" if f == "d" else "Plus Jakarta Sans"
    return f'<text x="{x}" y="{y}" font-family="{fam}" font-weight="{w}" font-size="{pt*.3528:.2f}" fill="{fill}" text-anchor="{a}" {extra}>{s}</text>'
def svgmm(w, h, b, st=""): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" style="width:{w}mm;height:{h}mm;overflow:visible;{st}">{b}</svg>'

def D():
    d = C.DATA
    if not d: return None
    h, e, s = d["heart_rate_control"], d["early_warning"], d["swing_detection"]
    return dict(d=d, h=h, e=e, s=s, lv=s["levels"], bands=e["bands"], res=e["results"])

def bars(w, rows, vmax, bh=20, pt=27, vpt=56, gap=41, vw=66, fmt="{:.0f}%"):
    """horizontal bars; rows = (label, value, ci or None, colour, value colour)"""
    full = w - vw; o = ""; X = lambda v: full * v / vmax
    for i, (n, v, ci, c, vc) in enumerate(rows):
        y = 9 + i * gap
        o += tx(0, y, n, pt, w=700) + f'<rect y="{y+4}" width="{full}" height="{bh}" rx="{bh*.2}" fill="#DCD5F3"/><rect y="{y+4}" width="{max(X(v),1.2):.2f}" height="{bh}" rx="{min(bh*.2, X(v)/2):.2f}" fill="{c}"/>'
        if ci: m = y + 4 + bh / 2; o += f'<path d="M{X(ci[0]):.2f} {m}H{X(ci[1]):.2f}M{X(ci[0]):.2f} {m-3.5}v7M{X(ci[1]):.2f} {m-3.5}v7" stroke="{INK}" stroke-width=".9"/>'
        o += tx(w, y + 4 + bh / 2 + vpt * .3528 * .36, fmt.format(v), vpt, vc, 700, "end", "d")
    return svgmm(w, 9 + gap * (len(rows) - 1) + 4 + bh, o)

def chart_swing(w, h, lv):
    """precision and recall over simulated tremor levels, y axis 40 to 100%"""
    L, Rr, top, base = 24, w - 12, 13, h - 12; X = lambda i: L + 8 + i * (Rr - L - 16) / 4; Y = lambda v: base - (v * 100 - 40) / 60 * (base - top); o = ""
    for t in (40, 60, 80, 100): o += f'<path d="M{L} {Y(t/100):.2f}H{Rr}" stroke="#D3CAF0" stroke-width=".6"/>' + tx(L - 3, Y(t / 100) + 3, f"{t}%", 24, "#4A4468", 600, "end")
    for k, c in (("recall", "#0B7A99"), ("precision", "#5A3BE0")):
        P = [(X(i), Y(l[k])) for i, l in enumerate(lv)]
        o += "".join(f'<path d="M{x:.2f} {Y(l[k+"_ci"][0]):.2f}V{Y(l[k+"_ci"][1]):.2f}" stroke="{c}" stroke-width="1"/>' for (x, _), l in zip(P, lv))
        o += '<path d="M' + "L".join(f"{x:.2f} {y:.2f}" for x, y in P) + f'" fill="none" stroke="{c}" stroke-width="2.4" stroke-linejoin="round"/>' + "".join(f'<circle cx="{x:.2f}" cy="{y:.2f}" r="2.6" fill="{c}" stroke="#F7F5FF" stroke-width=".8"/>' for x, y in P)
    for i, l in enumerate(lv): o += tx(X(i), h - 1, l["level"].capitalize(), 24, "#4A4468", 700, "middle")
    o += tx(X(4) + 5, Y(lv[4]["recall"]) - 7, f'Recall {lv[4]["recall"]*100:.1f}%', 27, "#0B7A99", 800, "end") + tx(X(4) - 9, Y(lv[4]["precision"]) + 3, f'Precision {lv[4]["precision"]*100:.1f}%', 27, "#5A3BE0", 800, "end")
    return svgmm(w, h, o)

def gauge(w):
    segs = [(0, 39.5, "#17A2C4"), (39.5, 69.5, "#F0A81E"), (69.5, 100, "#D42A84")]; o = ""; A = lambda v: 180 + v * 1.8
    for a, b, c in segs: o += f'<path d="{arc(50,50,38,A(a)+1.2,A(b)-1.2)}" fill="none" stroke="{c}" stroke-width="13"/>'
    ang = math.radians(A(27)); o += f'<path d="M50 50L{50+31*math.cos(ang):.1f} {50+31*math.sin(ang):.1f}" stroke="{INK}" stroke-width="3.4" stroke-linecap="round"/><circle cx="50" cy="50" r="5.4" fill="{INK}"/>'
    return f'<svg viewBox="4 4 92 54" style="width:{w}mm">{o}</svg>'

def people(n=3, on=2, h=34):
    b = lambda x, c: f'<g transform="translate({x} 0)" fill="{c}"><circle cx="11" cy="8" r="7.4"/><path d="M0 40V28a11 11 0 0 1 22 0V40a3 3 0 0 1-3 3H3a3 3 0 0 1-3-3Z"/></g>'
    return f'<svg viewBox="0 0 {n*27-5} 43" style="height:{h}mm">{"".join(b(i*27, "#D42A84" if i<on else "#C9C2E2") for i in range(n))}</svg>'

FLAG = '<svg viewBox="0 0 3 2" style="width:{w}mm;height:{h}mm;border-radius:.6mm"><rect width="3" height="2" fill="#fff"/><rect width="3" height="1" fill="#CE1126"/></svg>'

def build():
    k = D(); a, f, cl = (k["h"][q] for q in ("adaptive", "fixed", "adaptive_clinician_limit")); pe, rn, lv = k["res"]["personal"], k["res"]["random_alerts"], k["lv"]
    bb, bc = a["beta_blocker"], cl["beta_blocker"]
    # wording guards: the printed claims must stay true if the simulation is re-run
    assert a["in_zone_ci"][0] > f["in_zone_ci"][1] and pe["auroc"] < .7 and bb["true_hrmax_above85_pct"] > 5 * bc["true_hrmax_above85_pct"] and lv[0]["precision"] > lv[-1]["precision"]
    refs = [
        "World Health Organization. <i>Schizophrenia: fact sheet.</i> who.int (accessed 30 Dec 2026).",
        "Robinson D, et al. Predictors of relapse following response from a first episode. <i>Arch Gen Psychiatry</i> 1999;56:241–7.",
        "Idaiani S, et al. Prevalensi psikosis di Indonesia, Riskesdas 2018. <i>J Penelit Pengemb Pelayanan Kesehat</i> 2019;3(1):9–16.",
        "Vogel JS, et al. Mind-body and aerobic exercise on negative symptoms. <i>Psychiatry Res</i> 2019;279:295–305.",
        "Wang Z, et al. Exercise modalities, network meta-analysis of 32 RCTs. <i>Psychiatry Res</i> 2025;352:116665.",
        "Cohen A, et al. Relapse prediction with smartphone digital phenotyping. <i>Schizophrenia</i> 2023;9:6.",
    ]
    html_ = f"""<!doctype html><meta charset="utf-8"><title>GlowMotion A0 poster</title><style>{FONTCSS}
@page{{size:841mm 1189mm;margin:0}}
body{{width:841mm;height:1189mm;overflow:hidden;background:var(--ink);position:relative}}
.bg{{position:absolute;inset:0;background:radial-gradient(330mm 330mm at 412mm 400mm,#5B3BD8 0,#33227e 38%,transparent 72%),radial-gradient(260mm 220mm at 430mm 250mm,#A02C86 0,transparent 70%),radial-gradient(300mm 200mm at 400mm 640mm,#0F6E93 0,transparent 70%),linear-gradient(#15102B,#0A0718)}}
.p{{position:absolute;background:var(--paper);border-radius:7mm;padding:10mm 11mm}}
h2{{font-family:Unbounded;font-weight:700;font-size:46pt;line-height:1;letter-spacing:-.02em;white-space:nowrap}}
h2:after{{content:"";display:block;width:26mm;height:2.4mm;border-radius:2mm;background:var(--glowd);margin-top:4.5mm}}
p,li{{font-size:31pt;line-height:1.32;font-weight:500}}.sm{{font-size:25pt;line-height:1.3;color:var(--mut);font-weight:600}}b{{font-weight:800}}
.lead{{font-family:Unbounded;font-weight:700;line-height:1.08;letter-spacing:-.025em}}
.tag{{display:inline-block;background:#D42A84;color:#fff;font-weight:800;font-size:24pt;border-radius:3mm;padding:1.6mm 4.5mm;letter-spacing:.01em;white-space:nowrap}}
.step{{display:grid;grid-template-columns:67mm 1fr;gap:8mm;align-items:center;position:relative}}
.step .im{{height:100%;border-radius:5mm;display:flex;align-items:center;justify-content:center;position:relative}}
.step h3{{font-family:Unbounded;font-weight:700;font-size:38pt;line-height:1.05;letter-spacing:-.02em}}
.step .dev{{font-size:29pt;font-weight:800;color:var(--vio2);margin:1.5mm 0 1.6mm;line-height:1.15}}
.step p{{font-size:28pt;line-height:1.26}}
.num{{position:absolute;left:-4mm;top:-4mm;width:15mm;height:15mm;border-radius:50%;background:var(--ink);color:#fff;font:700 27pt/15mm Unbounded;text-align:center}}
ol{{list-style:none}}
.fc{{border-radius:5mm;padding:6mm 7mm 6mm}}.fc .lead{{font-size:31pt}}.fc .sm{{font-size:24pt;margin:2mm 0 2mm;color:var(--ink)}}
</style><div class="bg"></div>

<!-- HEADER -->
<div class="p" id="org" style="left:14mm;top:14mm;width:178mm;height:204mm;padding:0;overflow:hidden;background:#fff">
 <div style="height:112mm;display:flex;align-items:center;justify-content:center"><img src="{(PRINT/'assets/logo_iysa.png').as_uri()}" style="width:146mm" data-logo="IYSA"></div>
 <div style="height:92mm;background:var(--ink2);display:flex;align-items:center;justify-content:center"><img src="{(PRINT/'assets/logo_ftundip.png').as_uri()}" style="width:158mm" data-logo="FT UNDIP"></div></div>
<div class="p" style="left:200mm;top:14mm;width:441mm;height:62mm;display:flex;align-items:center;justify-content:center;padding:0;background:rgba(10,7,24,.55);box-shadow:inset 0 0 0 .8mm rgba(185,166,255,.75)">{FLAG.format(w=73.5, h=49)}</div>
<div class="p" id="title" style="left:200mm;top:84mm;width:441mm;height:134mm;background:rgba(10,7,24,.82);color:#fff;text-align:center;padding:8mm 8mm;box-shadow:inset 0 0 0 .8mm #7C5CFF">
 <div style="font-weight:800;font-size:31pt;letter-spacing:.32em;color:#fff;margin-right:-.32em">INDONESIA</div>
 <div style="height:.8mm;width:120mm;background:var(--glow);margin:3mm auto 3mm"></div>
 {grad_title("GlowMotion:", 45.5, 45, 425)}
 <div style="font-weight:700;font-size:44pt;line-height:1.16;margin-top:2.5mm;text-wrap:balance">A Light Stick Rhythm Exergame with Smartwatch Monitoring and AI Assistant for Relapse Prevention in Schizophrenia</div>
</div>
<div class="p" id="ev" style="left:649mm;top:14mm;width:178mm;height:204mm;background:#fff;padding:0;text-align:center">
 <div style="height:{94 if team.leader else 112}mm;display:flex;align-items:center;justify-content:center"><img src="{(PRINT/'assets/logo_aiseef.svg').as_uri()}" style="width:148mm" data-logo="AISEEF"></div>
 <div style="margin:0 12mm;border-top:.7mm solid #D9D2F0;padding-top:{4 if team.leader else 6}mm;font-size:{25 if team.leader else 28}pt;line-height:{1.26 if team.leader else 1.62};text-align:left;font-weight:600">
 {team.names()}<br>{team.span(team.supervisor,"Supervisor")}<br>{team.span(team.institution,"Institution")}<br>{team.span(team.email,"Email")}</div></div>

<!-- ROW 2 -->
<div class="p" id="intro" style="left:14mm;top:226mm;width:240mm;height:440mm">
 <h2>INTRODUCTION</h2>
 <div class="lead" style="font-size:49pt;margin:8mm 0 5mm">Relapse is common. Specialist care is&nbsp;not.</div>
 <div class="lead" style="font-size:172pt;line-height:.95;color:#C81E78;letter-spacing:-.06em;margin-left:-1.5mm">81.9%</div>
 <p style="margin-top:3mm">relapsed within <b>5 years</b> of recovering from a first episode.<sup>2</sup> Stopping medication raised the risk almost <b>5×</b>.<sup>2</sup></p>
 <div style="display:flex;gap:9mm;align-items:center;margin:8mm 0 0">{people(3,2,31)}<div class="lead" style="font-size:74pt;color:#C81E78;white-space:nowrap">&gt;2 in 3</div></div>
 <p style="margin-top:4mm">More than two out of three people with psychosis receive <b>no specialist mental health care.</b><sup>1</sup></p>
 <div class="lead" style="font-size:58pt;color:#4A2BD0;margin-top:7mm">27 million</div><p style="margin-top:2mm">people live with schizophrenia, about 1&nbsp;in&nbsp;300.<sup>1</sup> In Indonesia, an estimated 1.8 per 1,000 have ever had a psychosis.<sup>3</sup></p>
 <div style="position:absolute;left:0;right:0;bottom:0;background:var(--ink2);color:#fff;border-radius:0 0 7mm 7mm;padding:9mm 11mm 9.5mm;display:grid;grid-template-columns:auto 1fr;gap:8mm;align-items:center">
  <div class="lead" style="font-size:66pt;color:var(--cya)">2.12×</div><p style="font-size:27pt;line-height:1.25">more smartphone anomalies in the month before relapse.<sup>6</sup> <b style="color:var(--amb)">Change can show early.</b></p></div>
</div>

<div id="obj" style="position:absolute;left:262mm;top:226mm;width:296mm;height:440mm;border-radius:7mm;color:#fff;padding:10mm 11mm;box-shadow:inset 0 0 0 .8mm rgba(185,166,255,.75);background:linear-gradient(rgba(10,7,24,.62),rgba(10,7,24,.25) 40%,rgba(10,7,24,.55));overflow:hidden">
 <h2>OBJECTIVE/PURPOSE</h2>
 <div class="lead" style="font-size:56pt;margin-top:8mm;position:relative;z-index:3">Make movement feel like play, and change <span style="color:var(--amb)">easier to talk about.</span></div>
 {hero()}
 <div style="position:absolute;left:0;right:0;bottom:0;padding:9mm 11mm 9.5mm;background:rgba(10,7,24,.9);z-index:4"><p style="font-size:28pt;line-height:1.28">To design an <b>adjunct</b> to medication and psychiatric care: rhythm exercise, <b>digital biomarkers</b> and a reason to talk.</p></div>
</div>

<div class="p" id="method" style="left:566mm;top:226mm;width:261mm;height:440mm;display:flex;flex-direction:column">
 <h2>METHOD</h2>
 <div style="flex:1;display:grid;grid-template-rows:repeat(4,1fr);gap:9mm;margin-top:9mm;position:relative">
 <div style="position:absolute;left:29mm;top:10mm;bottom:10mm;width:4mm;background:linear-gradient(#FF4FA3,#7C5CFF 40%,#22B8DE 70%,#FFC24B)"></div>
 {step(1,'Move','GlowStick Controller','Swing on the beat in 4 lanes. Motion sensor (IMU) at 100 Hz, light and vibration cues. 10–15 min, target 3× a week.', pic('stick_hero','height:88mm;max-width:56mm;object-fit:contain'),'#17112F')}
 {step(2,'Measure','Smartwatch','Digital biomarkers: heart rate, HRV, sleep, activity. Tempo adapts to hold 64–76% of HRmax. A clinician can set the limit.', pic('watch','height:76mm;max-width:54mm;object-fit:contain'),'#D9D3F3')}
 {step(3,'Understand','App + AI Assistant Glimo','An Early-Warning Score shows how this week differs from the person’s <b>own</b> usual. It starts a conversation.', '<div style="display:flex;flex-direction:column;align-items:center;gap:1.5mm">'+phone('home',37)+'<div class="t" style="font-size:24pt;font-weight:800;line-height:1;color:#fff;white-space:nowrap">simulated data</div></div>','#17112F')}
 {step(4,'Reach out','A human decides','With consent, caregiver or clinician is told. Glimo never diagnoses or changes medication.', pic('glimo_hero','height:80mm;max-width:58mm;object-fit:contain'),'#FFE7B3')}
 </div>
</div>

<!-- ROW 3 -->
<div class="p" id="data" style="left:14mm;top:674mm;width:500mm;height:287mm">
 <div style="display:flex;justify-content:space-between;align-items:flex-start"><h2>DATA &amp; DISCUSSION</h2><span class="tag">SIMULATED · no patient data</span></div>
 <div style="display:grid;grid-template-columns:1fr 1fr;gap:18mm;margin-top:7mm">
 <div><div class="lead" style="font-size:35pt;margin-bottom:2mm">Adaptive tempo doubles time in the heart-rate zone</div><p class="sm" style="margin-bottom:4mm">64–76% of estimated HRmax, {k['h']['n']:,} virtual players</p>{bars(230, [("Adaptive tempo (GlowMotion)", a["in_zone_pct"], a["in_zone_ci"], "#5A3BE0", "#4A2BD0"), (f"Fixed tempo ({k['h']['fixed_tempo_bpm']} BPM)", f["in_zone_pct"], f["in_zone_ci"], "#A39DBD", "#5B5576")], 100)}</div>
 <div><div class="lead" style="font-size:35pt;margin-bottom:2mm">Swings are read well until tremor is marked</div><p class="sm" style="margin-bottom:4mm">No tremor: precision {lv[0]['precision']*100:.1f}%, recall {lv[0]['recall']*100:.1f}%</p>{chart_swing(230, 80, lv)}</div></div>
 <div style="position:absolute;left:11mm;right:11mm;bottom:9mm;display:grid;grid-template-columns:1fr 1fr;gap:10mm">
  <div class="fc" style="background:#FFF0CF"><div class="lead">Safety: on beta blockers, a clinician sets the limit</div><p class="sm">Time above 85% of true HRmax, {bb['n']} virtual players</p>{bars(220, [("Limit from age formula", bb["true_hrmax_above85_pct"], None, "#B4530A", "#8F3F00"), ("Limit set by clinician", bc["true_hrmax_above85_pct"], None, "#0B7A99", "#0B6480")], 25, bh=8, pt=25, vpt=40, gap=22, vw=64, fmt="{:.1f}%")}</div>
  <div class="fc" style="background:#ECE7FB"><div class="lead">The Early-Warning Score is weak. It only starts a talk</div><p class="sm">{k['e']['n_test']} virtual people. AUROC {pe['auroc']:.2f} ({pe['auroc_ci'][0]:.2f}–{pe['auroc_ci'][1]:.2f})</p>{bars(220, [("Relapses flagged by the score", pe["sensitivity"]*100, None, "#5A3BE0", "#4A2BD0"), ("Relapses flagged by random alerts", rn["sensitivity"]*100, None, "#A39DBD", "#5B5576")], 100, bh=8, pt=25, vpt=40, gap=22, vw=64)}</div>
 </div></div>

<div class="p" id="con" style="left:522mm;top:674mm;width:305mm;height:287mm">
 <h2>CONCLUSION</h2>
 <div class="lead" style="font-size:52pt;margin:8mm 0 6mm">One light. One loop. A&nbsp;human in charge.</div>
 <p style="font-size:31pt">In simulation, swing sensing and adaptive tempo work well enough to justify a <b>bench prototype</b>, if the heart-rate limit is right for the person. The Early-Warning Score is <b>not ready to guide care</b>.</p>
 <p style="margin-top:4mm;font-size:31pt">Exercise can ease symptoms.<sup>4,5</sup> Direct evidence that it prevents relapse is limited.</p>
 <div style="position:absolute;left:0;right:0;bottom:0;height:101mm;background:var(--ink2);border-radius:0 0 7mm 7mm;color:#fff;display:grid;grid-template-columns:76mm 1fr 58mm;gap:9mm;padding:0 11mm;align-items:center">
  <div style="background:#fff;border-radius:4mm;padding:1mm" data-qr="{PLAY}">{qr(PLAY)}</div>
  <div><div class="lead" style="font-size:46pt">Scan.<br>Swing.<br>Play.</div><p class="sm" style="color:#fff;margin-top:4mm;font-size:24pt">Free in your browser</p></div>
  <div style="text-align:center"><div style="background:#fff;border-radius:4mm;padding:1mm;width:46mm;margin:0 auto" data-qr="{SITE}">{qr(SITE)}</div><p style="font-size:24pt;font-weight:700;line-height:1.15;margin-top:3mm">Project website</p></div>
 </div></div>

<!-- ROW 4, 5 -->
<div class="p" id="rec" style="left:14mm;top:969mm;width:813mm;height:93mm;display:grid;grid-template-columns:196mm 1fr;gap:8mm;padding:9mm 11mm">
 <div><h2 style="font-size:43pt">RECOMMENDATION</h2><p style="margin-top:6mm;font-size:31pt">Next steps, with people living with schizophrenia as <b>co-designers</b>.</p></div>
 <ol style="display:grid;grid-template-columns:repeat(4,1fr);gap:7mm">{''.join(rec(i, t, b) for i, (t, b) in enumerate((("Measure", "Real swings, tremor, timing and battery on a bench prototype."), ("Redesign", "The upper score bands, together with users, families and clinicians."), ("Pilot", "12 weeks, about 20 adults, only after ethics approval."), ("Trial", "A controlled trial with relapse as an outcome, if the pilot is feasible."))))}</ol></div>
<div class="p" id="ref" style="left:14mm;top:1070mm;width:813mm;height:105mm;padding:9mm 11mm">
 <h2 style="font-size:36pt;margin-bottom:5mm">REFERENCES</h2>
 <ol style="columns:2;column-gap:14mm">{''.join(f'<li style="font-size:24pt;line-height:1.2;break-inside:avoid;margin-bottom:2.2mm;padding-left:10mm;text-indent:-10mm"><b style="display:inline-block;width:10mm;text-indent:0">{i+1}</b>{r}</li>' for i, r in enumerate(refs))}</ol></div>
"""
    return html_

def rec(i, t, b):
    c = ("#0B7A99", "#5A3BE0", "#C81E78", "#A85F00")[i]
    return f'<li style="border-left:2mm solid {c};padding:1mm 0 0 6mm"><div class="lead" style="font-size:36pt;color:{c};margin-bottom:3mm">{i+1} {t}</div><p style="font-size:33pt;line-height:1.24">{b}</p></li>'
def kpi(v, t): return f'<div style="background:#ECE7FB;border-radius:5mm;padding:6mm 7mm"><div class="lead" style="font-size:47pt;color:#4A2BD0;white-space:nowrap">{v}</div><p class="sm" style="font-size:25pt;color:var(--ink);margin-top:2mm;line-height:1.22">{t}</p></div>'
def step(n, h, dev, t, im, bg): return f'<div class="step"><div class="im" style="background:{bg}"><span class="num">{n}</span>{im}</div><div><h3>{h}</h3><div class="dev">{dev}</div><p>{t}</p></div></div>'
def hero():
    lab = lambda x, y, a, b, al="left": f'<div style="position:absolute;left:{x}mm;top:{y}mm;z-index:5;text-align:{al};line-height:1.15;font-size:27pt;font-weight:800;background:rgba(10,7,24,.78);border-radius:3mm;padding:2.6mm 4mm;color:#fff">{a}<div style="font-size:24pt;font-weight:600;color:#D8D0F5">{b}</div></div>'
    calls = lab(12, 168, 'GlowStick<br>Controller', 'motion controller<br>for the game') + lab(176, 272, 'Smartwatch', 'digital biomarkers<br>(shown enlarged)')
    return calls + f'<div style="position:absolute;left:0;top:117mm;width:296mm;height:270mm;display:flex;justify-content:center;align-items:flex-end">{pic("system","height:270mm;max-width:276mm;object-fit:contain")}</div>'
