"""A4 tri-fold (letter fold). Outside, left to right: inner flap 97 | back 100 | front 100. Inside: 100 | 100 | 97.
Duplex on the SHORT edge: outside-left (97) backs inside-right (97)."""
from common import *
from poster import gauge, people, D

def lt(s, pt, extra=""): return f'<div class="lead" style="font-size:{pt}pt;{extra}">{s}</div>'
NIGHT = "background:radial-gradient(70mm 80mm at 55% 45%,#4A32B8 0,#2a1c69 45%,transparent 78%),radial-gradient(60mm 50mm at 60% 22%,#8a2a78 0,transparent 75%),linear-gradient(#15102B,#0A0718);color:#fff"

def build(bleed=False):
    A, F = D()['h']['adaptive'], D()['h']['fixed']
    B = 3 if bleed else 0; M = 8 if bleed else 0      # M = extra slug for marks
    W, H = 297 + 2 * (B + M), 210 + 2 * (B + M); o = B + M
    logo = (ROOT / "brand/logo.svg").as_uri(); logol = (ROOT / "brand/logo-light.svg").as_uri()
    def panel(x, w, cls, body, st=""):
        """background layer runs 3 mm past the trim on outer edges; text box stays inside the panel"""
        l = B if x == 0 else 0; r = B if x + w == 297 else 0
        return (f'<div class="bgp" style="left:{o+x-l}mm;top:{o-B}mm;width:{w+l+r}mm;height:{210+2*B}mm;{st}"></div>'
                f'<div class="panel {cls}" style="left:{o+x}mm;top:{o}mm;width:{w}mm;{"color:#fff" if cls=="front" else ""}">{body}</div>')
    def marks(folds):
        if not bleed: return ""
        s = ""
        for x in (0, 297): s += f"M{o+x} 1V{o-B-1}M{o+x} {H-1}V{H-o+B+1}"
        for y in (0, 210): s += f"M1 {o+y}H{o-B-1}M{W-1} {o+y}H{W-o+B+1}"
        f = "".join(f"M{o+x} 1V{o-B-1}M{o+x} {H-1}V{H-o+B+1}" for x in folds)
        return f'<svg viewBox="0 0 {W} {H}" style="position:absolute;inset:0;width:{W}mm;height:{H}mm;z-index:9"><path d="{s}" stroke="#000" stroke-width=".09" fill="none"/><path d="{f}" stroke="#000" stroke-width=".09" stroke-dasharray="1 .7" fill="none"/></svg>'
    fact = lambda n, t, c: f'<div class="fact">{lt(n, 31, "color:"+c)}<p>{t}</p></div>'
    flap = f"""{lt('Why it matters', 17.5)}<div class="bar"></div>
      <div style="margin-top:6mm">{fact('27 million','people live with schizophrenia, about 1 in 300 worldwide.<sup>1</sup>','#5A3BE0')}
      {fact('&gt;2 in 3','people with psychosis receive no specialist mental health care.<sup>1</sup>','#C81E78')}
      {fact('81.9%','relapsed within 5 years of recovering from a first episode.<sup>2</sup>','#C81E78')}
      {fact('2.12×','more smartphone anomalies in the month before relapse.<sup>3</sup> Change can show early.','#0B7A99')}</div>
      <div style="display:grid;grid-template-columns:34mm 1fr;gap:3mm;align-items:center;margin-top:-1mm">{pic('glimo_hero','width:34mm;max-height:44mm;object-fit:contain')}<div class="box" style="padding:3mm 3.5mm"><p class="s"><b>Hi, I’m Glimo.</b> Unfold me to see how it works.</p></div></div>
      <div class="foot"><p class="xs"><b>1</b> WHO fact sheet, Schizophrenia. <b>2</b> Robinson D, et al. Arch Gen Psychiatry 1999;56:241–7. <b>3</b> Cohen A, et al. Schizophrenia 2023;9:6.</p></div>"""
    back = f"""{lt('Try the rhythm', 17.5)}<div class="bar"></div>
      <p style="margin-top:4mm"><b>Two games in your browser:</b> dance with coach Nara, or light up a city in Neon Run. Arrow keys or touch. Calm mode is included.</p>
      <div style="display:flex;gap:5mm;margin-top:4mm;align-items:center"><div style="width:39mm;box-shadow:0 0 0 .3mm #D9D2F0;border-radius:2mm;overflow:hidden">{qr(PLAY)}</div>
      <div style="flex:1"><p><b>Play</b></p><p class="xs" style="margin-bottom:2mm">glowmotion-id<br>.web.app/play<br>and /run</p><div style="width:18mm;box-shadow:0 0 0 .3mm #D9D2F0;border-radius:1.5mm;overflow:hidden">{qr(SITE)}</div><p class="xs" style="margin-top:1mm">Project website</p></div></div>
      <div class="box" style="margin-top:5mm"><p><b>Good to know</b></p><p class="s" style="margin-top:1mm">GlowMotion supports relapse prevention beside medication and psychiatric care. It does not diagnose, and it does not replace treatment.</p><p class="s" style="margin-top:2mm">In an emergency in Indonesia, call <b>119 ext 8</b>.</p></div>
      <div style="margin-top:4mm"><p><b>What we know so far</b></p><p class="s" style="margin-top:1mm">Tested in simulation only, not yet with people. Adaptive tempo kept virtual players in the target heart-rate zone {A["in_zone_pct"]:.0f}% of the time, against {F["in_zone_pct"]:.0f}% at a fixed tempo. The Early-Warning Score was weak and is not ready to guide care.</p></div>
      <div class="foot"><p class="s" style="{"font-size:8.4pt;line-height:1.32" if team.leader else "line-height:1.75"}">{team.names()}<br>{team.span(team.supervisor,"Supervisor")}{", " if team.supervisor and team.institution else " "}{team.span(team.institution,"Institution")}<br>{team.span(team.email,"Email")}</p>
      <p class="xs" style="margin-top:2mm">8th AISEEF 2027 · 1–4 February 2027<br>Universitas Diponegoro, Semarang, Indonesia</p></div>"""
    front = f"""<img src="{logol}" style="width:62mm;display:block;margin-left:-1mm">
      <div style="position:absolute;left:0;right:0;top:27mm;height:123mm;display:flex;justify-content:center">{pic('stick_hero','height:123mm')}</div>
      <div class="foot">{lt('Move with<br>the light.', 28)}<p style="margin-top:3.5mm;color:#E6E0FA;font-weight:600">A light stick rhythm exergame with smartwatch monitoring and AI assistant for relapse prevention in schizophrenia</p></div>"""
    li = lambda *a: '<ul>' + "".join(f"<li>{x}</li>" for x in a) + "</ul>"
    num = lambda n, t, c: f'<div class="loop" style="color:{c}"><span style="background:{c}">{n}</span>{t}</div>'
    in1 = f"""{num(1,'Move','#C81E78')}{lt('GlowStick Controller', 16.5)}
      <p style="margin-top:2mm">The motion controller of the game. Swing left, up, right or down as each note lands.</p>
      <div class="stage" style="{NIGHT};height:130mm">{pic('stick_hero','height:123mm')}
       <div class="co" style="left:4mm;top:14mm">Light tube<i>cues every beat</i></div><div class="co" style="right:4mm;top:56mm">One button<i>start and pause</i></div><div class="co" style="left:4mm;top:82mm">Ribbed grip<i>vibration cue</i></div><div class="co" style="right:4mm;top:109mm">Dock<i>charging stand</i></div></div>
      {li('<b>Two light sticks</b>, one in each hand','<b>10–15 min</b> sessions, target 3 per week','Made light: design target 220 g')}"""
    in2 = f"""{num(2,'Measure','#5A3BE0')}{lt('Smartwatch', 16.5)}
      <p style="margin-top:2mm">A commercial watch monitors four digital biomarkers during play and daily life.</p>
      <div class="stage" style="background:#DCD5F5;height:81mm">{pic('watch','height:75mm;max-width:74mm;object-fit:contain')}</div>
      <div class="chips"><div>Heart rate</div><div>HRV</div><div>Sleep</div><div>Activity</div></div>
      <div class="box"><p><b>The music follows the heart</b></p>
      <svg viewBox="0 0 80 17" style="width:73.5mm;margin-top:1.5mm"><rect y="0" width="80" height="6.4" rx="3.2" fill="#E1DAF6"/><rect x="28" width="24" height="6.4" fill="#5A3BE0"/><path d="M70 0H76.8a3.2 3.2 0 0 1 0 6.4H70Z" fill="#C81E78"/><g font-family="Plus Jakarta Sans" font-weight="700" font-size="3.35" fill="{INK}"><text x="28" y="11">64%</text><text x="52" y="11" text-anchor="end">76%</text><text x="70" y="11">85%</text><text x="28" y="15.6" fill="#5A3BE0">moderate zone</text><text x="80" y="15.6" fill="#C81E78" text-anchor="end">pause</text></g></svg>
      <p class="s" style="margin-top:1mm">Tempo eases above 76% of maximum heart rate and pauses with a cool-down above 85%.</p><p class="s" style="margin-top:1.5mm"><b>On medicine that slows the heart?</b> Your clinician sets the limit.</p></div>"""
    band = lambda c, n, r, t: f'<div class="band"><i style="background:{c}"></i><b>{n}</b><span>{r}</span><em>{t}</em></div>'
    in3 = f"""{num(3,'Understand','#0B7A99')}{lt('AI Assistant Glimo', 16.5)}
      <p style="margin-top:2mm">A one-minute daily check-in and an Early-Warning Score that shows how this week differs from <b>your own</b> usual.</p>
      <div class="stage" style="{NIGHT};height:74mm;gap:4mm;margin:3.5mm 0 0;padding-bottom:6mm">{phone('home',28)}{phone('glimo',28)}<div class="t" style="position:absolute;bottom:1.6mm;left:0;right:0;text-align:center;font-size:8.5pt;font-weight:700">Companion app, simulated data</div></div>
      <p class="s" style="margin-top:3mm;color:{INK}"><b>Five signals:</b> sleep, resting heart rate and HRV, activity, rhythm timing, and check-in on mood and medication.</p>
      <div class="box" style="margin-top:3mm;padding:2.2mm 4mm">{band('#17A2C4','Steady','0–39','keep your rhythm')}{band('#7C5CFF','Watch','40–69','do a quiet check-in')}{band('#D42A84','Reach out','70–100','talk with someone')}</div>
      <div style="margin-top:4.5mm">{num(4,'Reach out','#9A5700')}{lt('A human decides', 14.5)}<p class="s" style="margin-top:1.5mm">The band only changes the suggested next step. With consent, a caregiver or clinician is told. Glimo never diagnoses and never changes medication.</p></div>
"""
    P1 = "background:#F7F5FF"; P2 = "background:#ECE7FB"
    return f"""<!doctype html><meta charset="utf-8"><title>GlowMotion brochure</title><style>{FONTCSS}
@page{{size:{W}mm {H}mm;margin:0}}.sheet{{position:relative;width:{W}mm;height:{H}mm;overflow:hidden;background:#fff;break-after:page}}.sheet:last-child{{break-after:auto}}
.bgp,.panel{{position:absolute}}.panel{{height:210mm;padding:10mm 9mm 9mm;overflow:hidden}}
.lead{{font-family:Unbounded;font-weight:700;line-height:1.1;letter-spacing:-.025em}}
.bar{{width:14mm;height:1mm;border-radius:1mm;background:var(--glowd);margin-top:2.6mm}}
p,li{{font-size:10.4pt;line-height:1.4;font-weight:500}}b{{font-weight:800}}.s{{font-size:9.4pt;line-height:1.4}}.xs{{font-size:8pt;line-height:1.4;color:var(--mut);font-weight:600}}
.foot{{position:absolute;left:9mm;right:9mm;bottom:9mm}}.fact{{margin-bottom:5mm}}.fact p{{margin-top:1mm}}
.box{{background:#fff;border-radius:3mm;padding:4mm;box-shadow:0 0 0 .25mm #D3CAF0}}
.loop{{font:800 9.5pt "Plus Jakarta Sans";display:flex;align-items:center;gap:2mm;margin-bottom:2.5mm}}.loop span{{color:#fff;width:6mm;height:6mm;border-radius:50%;text-align:center;font:700 9pt/6mm Unbounded}}
.stage{{position:relative;border-radius:4mm;margin:4mm 0;display:flex;align-items:center;justify-content:center;overflow:hidden}}
.co{{position:absolute;color:#fff;font-weight:800;font-size:9pt;line-height:1.2}}.co i{{display:block;font-style:normal;font-weight:600;font-size:8pt;color:#D8D0F5}}
ul{{list-style:none}}li{{padding-left:4.5mm;position:relative;margin-bottom:1.6mm}}li:before{{content:"";position:absolute;left:0;top:1.75mm;width:2mm;height:2mm;border-radius:50%;background:var(--glowd)}}
.chips{{display:grid;grid-template-columns:1fr 1fr;gap:2mm;margin-bottom:4mm}}.chips div{{background:#5A3BE0;color:#fff;font-weight:800;font-size:10pt;border-radius:2mm;padding:1.7mm 3mm}}
.band{{display:grid;grid-template-columns:3.4mm 17mm 13mm 1fr;gap:1.8mm;align-items:center;font-size:9.2pt;line-height:1.65;white-space:nowrap}}.band i{{width:3.4mm;height:3.4mm;border-radius:50%}}.band span{{font-weight:600;color:var(--mut)}}.band em{{font-style:normal;font-weight:600;text-align:left}}
</style>
<div class="sheet">{panel(0,97,'flap',flap,P2)}{panel(97,100,'back',back,P1)}{panel(197,100,'front',front,NIGHT)}{marks((97,197))}</div>
<div class="sheet">{panel(0,100,'in1',in1,P1)}{panel(100,100,'in2',in2,P2)}{panel(200,97,'in3',in3,P1)}{marks((100,200))}</div>"""
