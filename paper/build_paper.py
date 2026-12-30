"""Build GlowMotion_Full_Paper.docx and .pdf. Every result in the text is pulled from figures/data.json."""
import json, os, re, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "tools")); import team
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH as AL, WD_BREAK
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.section import WD_SECTION
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import qn, nsdecls
H = os.path.dirname(os.path.abspath(__file__)); FIG = os.path.join(H, "..", "figures")
D = json.load(open(os.path.join(FIG, "data.json"))); REF = json.load(open(os.path.join(H, "refs_verified.json"), encoding="utf8"))
SW, HR, EW, BOM = D["swing_detection"], D["heart_rate_control"], D["early_warning"], D["bom_estimate_idr_thousand"]
R = EW["results"]; LV = {r["level"]: r for r in SW["levels"]}; EF = {r["effect_size_sd"]: r for r in EW["effect_size_sensitivity"]}
F, A, C = HR["fixed"], HR["adaptive"], HR["adaptive_clinician_limit"]; BD = EW["bands"]; P, Q, L, RND = R["personal"], R["population"], R["logistic"], R["random_alerts"]
pc = lambda x, d=1: f"{100 * x:.{d}f}"; f1 = lambda x: f"{x:.1f}"; f2 = lambda x: f"{x:.2f}"; f0 = lambda x: f"{x:.0f}"
ci = lambda c, f=f2: f"{f(c[0])} to {f(c[1])}".replace('-', '−')
order = []
def cite(m):
    n = []
    for k in m.group(1).split(","):
        k = k.strip(); assert k in REF, k
        if k not in order: order.append(k)
        n.append(order.index(k) + 1)
    n.sort(); out = []; i = 0
    while i < len(n):
        j = i
        while j + 1 < len(n) and n[j + 1] == n[j] + 1: j += 1
        out.append(f"{n[i]}" if i == j else f"{n[i]},{n[j]}" if j == i + 1 else f"{n[i]}–{n[j]}"); i = j + 1
    return "[" + ",".join(out) + "]"
d = Document(); s = d.sections[0]
def page(s): s.page_width, s.page_height, s.left_margin, s.right_margin, s.top_margin, s.bottom_margin = Cm(21), Cm(29.7), Cm(4), Cm(3), Cm(3), Cm(3); s.footer_distance = Cm(1.5)
page(s)
def font(st, size=12, bold=None, italic=None):
    st.font.name = "Arial"; st.font.size = Pt(size); st.font.color.rgb = RGBColor(0, 0, 0)
    if bold is not None: st.font.bold = bold
    if italic is not None: st.font.italic = italic
    rf = st.element.get_or_add_rPr().get_or_add_rFonts()
    for a in ("w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"): rf.set(qn(a), "Arial")
    for a in ("w:asciiTheme", "w:hAnsiTheme", "w:cstheme", "w:eastAsiaTheme"):
        if rf.get(qn(a)) is not None: del rf.attrib[qn(a)]
def para(st, before=0, after=0, align=None, keep=None):
    p = st.paragraph_format; p.space_before, p.space_after, p.line_spacing = Pt(before), Pt(after), 1.0
    if align is not None: p.alignment = align
    if keep is not None: p.keep_with_next = keep
S = d.styles
font(S["Normal"]); para(S["Normal"], 0, 6, AL.JUSTIFY); S["Normal"].paragraph_format.widow_control = True
font(S["Heading 1"], 12, True); para(S["Heading 1"], 12, 6, AL.CENTER, True)
font(S["Heading 2"], 12, True); para(S["Heading 2"], 6, 3, AL.LEFT, True)
font(S["Caption"], 10, False, False); para(S["Caption"], 3, 8, AL.JUSTIFY)
for n in ("TOC 1", "TOC 2"):
    st = S.add_style(n, 1) if n not in [x.name for x in S] else S[n]; font(st, 12); para(st, 0, 4, AL.LEFT)
    st.paragraph_format.tab_stops.add_tab_stop(Cm(14), 2, 1); st.paragraph_format.left_indent = Cm(0 if n[-1] == "1" else .8)
lang = OxmlElement("w:lang"); lang.set(qn("w:val"), "en-GB"); S["Normal"].element.get_or_add_rPr().append(lang)
def runs(p, t, size=None):
    t = re.sub(r"\{([a-z, ]+)\}", cite, t)
    for i, seg in enumerate(re.split(r"(\*\*.+?\*\*|__.+?__)", t)):
        if not seg: continue
        b, it = seg.startswith("**"), seg.startswith("__"); r = p.add_run(seg[2:-2] if b or it else seg); r.bold = b or None; r.italic = it or None
        if size: r.font.size = Pt(size)
    return p
def T(t, **k): return runs(d.add_paragraph(), t)
def h1(t): return d.add_heading(t, 1)
def h2(t): return d.add_heading(t, 2)
def field(p, code, res="1", dirty=False):
    for typ, txt in (("begin", None), (None, code), ("separate", None), ("t", res), ("end", None)):
        r = p.add_run()
        if typ in ("begin", "separate", "end"):
            e = OxmlElement("w:fldChar"); e.set(qn("w:fldCharType"), typ)
            if dirty and typ == "begin": e.set(qn("w:dirty"), "true")
            r._r.append(e)
        elif typ is None:
            e = OxmlElement("w:instrText"); e.set(qn("xml:space"), "preserve"); e.text = f" {txt} "; r._r.append(e)
        else: r.text = txt
num = {"Figure": 0, "Table": 0}
def caption(kind, t):
    num[kind] += 1; p = d.add_paragraph(style="Caption"); p.add_run(f"{kind} ").bold = True; field(p, f"SEQ {kind} \\* ARABIC", str(num[kind]))
    for q in p.runs: q.bold = True
    runs(p, ". " + t); p.paragraph_format.keep_with_next = kind == "Table"
    if kind == "Table": p.paragraph_format.space_before, p.paragraph_format.space_after = Pt(4), Pt(3)
def fig(name, t, alt, w=14):
    p = d.add_paragraph(); p.alignment = AL.CENTER; p.paragraph_format.keep_with_next = True; p.paragraph_format.space_after = Pt(0); p.paragraph_format.space_before = Pt(4)
    sh = p.add_run().add_picture(os.path.join(FIG, f"fig_{name}.png"), width=Cm(w)); dp = sh._inline.docPr; dp.set("descr", alt); dp.set("name", name); caption("Figure", t)
def table(rows, widths, t, align=None, size=10):
    caption("Table", t); tb = d.add_table(len(rows), len(rows[0])); tb.alignment = WD_TABLE_ALIGNMENT.CENTER; tb.autofit = False
    pr = tb._tbl.tblPr; pr.append(parse_xml(f'<w:tblBorders {nsdecls("w")}><w:top w:val="single" w:sz="8" w:color="15102B"/><w:bottom w:val="single" w:sz="8" w:color="15102B"/><w:insideH w:val="single" w:sz="4" w:color="D9D4EA"/></w:tblBorders>'))
    for i, r in enumerate(rows):
        tp = tb.rows[i]._tr.get_or_add_trPr(); tp.append(OxmlElement("w:cantSplit"))
        if i == 0: tp.append(OxmlElement("w:tblHeader"))
        for j, v in enumerate(r):
            c = tb.cell(i, j); c.width = Cm(widths[j]); p = c.paragraphs[0]; p.paragraph_format.space_after = Pt(1); p.paragraph_format.space_before = Pt(1); p.alignment = AL.LEFT if j == 0 or align == "l" or (align == "p" and j == 2) else AL.CENTER
            p.paragraph_format.keep_with_next = i < len(rows) - 1; runs(p, v, size)
            if i == 0:
                for x in p.runs: x.bold = True
                c._tc.get_or_add_tcPr().append(parse_xml(f'<w:shd {nsdecls("w")} w:val="clear" w:fill="EFEBFB"/>'))
    e = d.add_paragraph(); e.paragraph_format.space_after = Pt(0); e.paragraph_format.line_spacing = Pt(8)
def eq(xml):
    p = d.add_paragraph(); p._p.append(parse_xml(f'<m:oMathPara xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"><m:oMath>{xml}</m:oMath></m:oMathPara>')); p.paragraph_format.space_after = Pt(6)
mr = lambda t: f'<m:r><m:t xml:space="preserve">{t}</m:t></m:r>'
sub = lambda a, b: f'<m:sSub><m:e>{mr(a)}</m:e><m:sub>{mr(b)}</m:sub></m:sSub>'
frac = lambda a, b: f'<m:f><m:num>{a}</m:num><m:den>{b}</m:den></m:f>'
def pb(): d.add_paragraph().add_run().add_break(WD_BREAK.PAGE)

# ---------------------------------------------------------------- cover
def cen(t, b=True, after=0, size=12):
    p = d.add_paragraph(); p.alignment = AL.CENTER; p.paragraph_format.space_after = Pt(after); r = p.add_run(t); r.bold = b; r.font.size = Pt(size); return p
cen("", after=20)
TITLE = "GlowMotion: A Light Stick Rhythm Exergame with Smartwatch Monitoring and AI Assistant for Relapse Prevention in Schizophrenia"
cen(TITLE.upper(), after=54)
tb = d.add_table(1, 1); tb.alignment = WD_TABLE_ALIGNMENT.CENTER; c = tb.cell(0, 0); c.width = Cm(5); tb.rows[0].height = Cm(4.4); c.vertical_alignment = 1
c._tc.get_or_add_tcPr().append(parse_xml(f'<w:tcBorders {nsdecls("w")}>' + "".join(f'<w:{e} w:val="dashed" w:sz="6" w:color="7A7590"/>' for e in ("top", "left", "bottom", "right")) + "</w:tcBorders>"))
p = c.paragraphs[0]; p.alignment = AL.CENTER; (p.add_run().add_picture(str(team.logo), width=Cm(4)) if team.logo else setattr(p.add_run("[Institution Logo]"), "bold", True))
cen("", after=30); cen("COMPILED BY", after=16)
for n in team.cover(): cen(n, after=3)
for _ in range(6 - len(team.cover())): cen("", after=3)   # keeps the cover layout
cen("", after=44); cen(team.institution.upper() or "[INSTITUTION NAME]", after=3); p = cen("2027")
# ---------------------------------------------------------------- body section with page numbers
s2 = d.add_section(WD_SECTION.NEW_PAGE); page(s2); s2.footer.is_linked_to_previous = False
fp = s2.footer.paragraphs[0]; fp.alignment = AL.CENTER; field(fp, "PAGE", "2")
p = cen("TABLE OF CONTENTS", after=10); p = d.add_paragraph(); field(p, 'TOC \\o "1-2" \\h \\z \\u', "Update field"); pb_ = True
h = h1("ABSTRACT"); h.paragraph_format.page_break_before = True
ABS = (f"People living with schizophrenia face a high risk of relapse, and exercise programmes that ease symptoms often lose participants. We designed GlowMotion, an adjunct to medication and psychiatric care that combines a handheld light stick controller for a rhythm exergame, a commercial smartwatch that tracks digital biomarkers, and an assistant with an explainable Early-Warning Score. This paper describes the design and tests its three algorithms in simulation. No patient, user or physical prototype was involved. "
 f"First, a detector written for firmware found swings in synthetic 100 Hz motion signals with a precision of {pc(LV['none']['precision'])}% and a recall of {pc(LV['none']['recall'])}% without tremor; with severe tremor precision fell to {pc(LV['severe']['precision'])}%. "
 f"Second, in {HR['n']:,} virtual players, heart-rate-adaptive tempo raised time in the 64–76% zone of estimated maximal heart rate from {f1(F['in_zone_pct'])}% to {f1(A['in_zone_pct'])}% compared with the best fixed tempo. For virtual beta-blocker users, however, the age formula made the controller push too hard: {f1(A['beta_blocker']['true_hrmax_above85_pct'])}% of their time was above 85% of true maximum, against {f1(C['beta_blocker']['true_hrmax_above85_pct'])}% when a clinician-entered limit was used. "
 f"Third, in {EW['n_test']} held-out virtual participants with {EW['relapses_test']} relapses, the personal-baseline score reached an area under the ROC curve of {f2(P['auroc'])} (95% CI {ci(P['auroc_ci'])}). At {f2(P['false_alerts_per_person_month'])} false alerts per person-month it flagged {pc(P['sensitivity'],0)}% of relapses, against {pc(RND['sensitivity'],0)}% for random alerts, with a median lead time of {f0(P['lead_time_median_days'])} days. The two upper score bands did not differ in risk. "
 "These values describe our assumptions, not patients, because the same team wrote the data generator and the score. They show that motion sensing and tempo control justify a bench prototype, that medication-aware heart-rate limits are a safety requirement, and that the score can only prompt a conversation. We propose an ethics-approved feasibility pilot as the next step.")
T(ABS); assert len(ABS.split()) <= 350, len(ABS.split()); print("abstract words", len(ABS.split()))
T("**Keywords:** schizophrenia; exergame; relapse prevention; digital biomarkers; wearable sensors; in-silico study")

h = h1("CHAPTER 1: INTRODUCTION"); h.paragraph_format.page_break_before = True
h2("1.1 Background")
T("About 1 in 300 people worldwide, or 27 million, live with schizophrenia, and more than two out of three people with psychosis receive no specialist mental health care {who}. In Indonesia, the 2018 national health survey put the number of people who had ever had a psychosis at an estimated 1.8 per 1,000 population {riskesdas}. Relapse is common. In a cohort followed after a first episode, 81.9% had relapsed at least once within five years, and stopping antipsychotic medication raised the risk almost five times {robinson}. In a large study in the United States, people with a recent relapse had about three times the mental health costs of those without {ascher}. Medication therefore remains the foundation of relapse prevention, and anything added must support it.")
T("Two gaps lie between clinic visits. The first is movement. Exercise can reduce symptoms, but about one in four participants drops out of physical activity programmes {dropout}. The second is attention: sleep, activity and mood can shift in the weeks before a relapse, often with nobody placed to notice.")
h2("1.2 Problem and objectives")
T("GlowMotion joins both gaps in one habit. A person swings a light stick to music for 10–15 minutes, with a target of three sessions a week, while a smartwatch follows heart rate. The same sessions and the watch then feed a personal baseline, so that a change can lead to a conversation. Before anyone is asked to use such a system, its algorithms should be tested where failure harms nobody. We asked three questions:")
for t in ("Can a low-cost motion sensor find and time swings reliably when the player has a tremor?", "Does tempo that adapts to heart rate keep different people in a moderate zone better than one fixed tempo, and for whom does it fail?", "How much warning could a transparent personal-baseline score give, at what cost in false alerts?"):
    p = d.add_paragraph(style="List Number"); font(S["List Number"]); para(S["List Number"], 0, 3, AL.JUSTIFY); runs(p, t)
h2("1.3 Significance")
T("The contribution is a complete design with a reproducible simulation, including the conditions in which it does not work. GlowMotion is not a diagnostic device and does not replace treatment.")

h1("CHAPTER 2: LITERATURE REVIEW")
h2("2.1 Exercise, exergames and rhythm")
T("A meta-analysis of 22 studies (N = 1,249) found a medium effect of exercise on negative symptoms (g = 0.434), with low study quality and high heterogeneity {vogel}. A 2025 network meta-analysis agreed on the direction and rated the certainty as low to moderate {wang}. An earlier review linked benefits to about 90 minutes of moderate-to-vigorous exercise a week {firth}. These outcomes are symptoms. Direct evidence that exercise prevents relapse is limited, and we do not claim it.")
T("Evidence for exergames is thinner. A Cochrane review found very limited evidence of possible gains in cognition and aerobic fitness {videogames}. A ten-week group programme with 52 older adults with serious mental illness reported fewer depressive and negative symptoms, but had no control group {heinbach}; participants in related work described social contact and a sense of competence {dobbins}. For dance therapy, a Cochrane review could neither support nor refute its use {dance}. Rhythmic auditory cueing improves gait in healthy young and older adults {cueing}, which suggests that a beat can organise movement. In schizophrenia, people reproduced tapped rhythms as accurately as controls but synchronised later with the external beat {sync}. Rhythm timing is therefore interesting to follow within a person, and unsuitable for comparing a person with a norm.")
h2("2.2 Digital biomarkers and relapse")
T("A digital biomarker is a characteristic, or set of characteristics, collected from digital health technologies and measured as an indicator of normal or pathogenic processes or of responses to an intervention {digbio}. Usage of the term varies widely {defs}. In this paper it means monitoring signals from the watch (heart rate, heart rate variability, sleep and activity). They are not diagnostic markers. Heart rate variability (HRV) is lower on average in schizophrenia {hrv}, and resting heart rate depends on the antipsychotic and its dose {olz}. Both facts argue for comparing people with themselves. Shorter sleep and poorer sleep quality preceded worse psychotic symptoms by roughly one to two weeks in a one-year study {sleep}.")
T("Several groups have studied sensing before relapse. CrossCheck showed that warning patterns differ from person to person {crosscheck}. Smartphone anomalies were 71% more frequent in the two weeks before relapse in a pilot {barnett}, and 2.12 times more frequent in the preceding month in a three-site study using the open mindLAMP platform {lamp,cohen}. The e-Prevention project recorded long-term smartwatch data {eprev}; on its challenge data, areas under the ROC curve were only 0.633 and 0.647 {yan}. The EMPOWER trial found daily self-monitoring with peer support and clinical triage feasible {empower}.")
h2("2.3 Safety, ethics and the research gap")
T("Moderate intensity corresponds to 64–76% of maximal heart rate (HRmax) {acsm}, and 208 − 0.7 × age is a common estimate of HRmax in healthy adults {tanaka}. Flash rate, screen area and long-wavelength red all matter in photosensitive epilepsy {photo}. Digital psychiatry research must also settle consent, privacy, return of results and the duty to warn {ethics}.")
T("Exergames for this group have mostly been studied as activity, and relapse sensing as passive monitoring. In the literature we reviewed, which was not a systematic search, we found no system that uses one rhythm game both as adaptive exercise and as a source of longitudinal timing data for an explainable personal score. Whether that combination helps anyone is unknown.")

h1("CHAPTER 3: RESEARCH METHOD")
h2("3.1 System design")
fig("architecture", "GlowMotion architecture (design specification). Alerts leave the phone only with the person’s consent.", "Block diagram: controller and smartwatch send data to the phone app, which coaches the person and, with consent, alerts a care contact.", 13.6)
T(f"Figure 1 shows the design and Figure 2 the hardware. The GlowStick Controller is a handheld motion controller about 310 mm long with a target mass of 220 g: a 180 mm frosted light tube above a 130 mm handle with a ribbed rubber grip. An ESP32-S3 reads a 6-axis inertial measurement unit (IMU) at 100 Hz and drives an RGB strip and a vibration motor. The 1000 mAh battery is meant to last 6 hours and recharges in a 95 mm dock. A commercial smartwatch supplies heart rate, HRV, sleep and activity; blood oxygen and skin temperature are optional and unused here. Notes arrive in four lanes (left, up, right, down) and are hit by swinging on the beat. Table 1 gives our cost estimate for one unit, IDR {BOM['total']},000 without watch and phone.")
fig("device", "GlowStick Controller, dock and smartwatch (3D design renders, not photographs; the watch is shown enlarged).", "Renders of the light stick controller in its dock next to a smartwatch, and an exploded view with labelled parts.", 12.6)
IT = [(i['item'], str(i['idr_thousand'])) for i in BOM['items']]
table([['Part', 'IDR ×1,000', 'Part', 'IDR ×1,000']] + [[*IT[i], *IT[i + 5]] for i in range(5)], [4.6, 2.2, 5.0, 2.2], f"Bill of materials for one unit (authors’ estimate, not a supplier quotation; total IDR {BOM['total']},000).", "p")
T("Light never strobes: large luminance changes are limited to two per second, saturated red flashes are excluded, and a Calm mode reduces motion. The assistant, Glimo, runs a one-minute daily check-in and explains the score. It never diagnoses or advises on medication, and red-flag answers lead to a caregiver, clinician or emergency help (119 ext. 8 in Indonesia).")
h2("3.2 Simulation studies")
T(f"All studies ran in Python with fixed seeds (base seed {D['seed']}); one script, __run_all.py__, regenerates every result and figure. Confidence intervals (CI) are 95% percentile bootstraps over sessions or participants.")
T(f"**Swing detection.** We synthesised {SW['sessions_per_level']} sessions of {SW['session_seconds']} s at each of five tremor levels. Swings followed a minimum-jerk speed profile with varying size, duration and timing, a slower return stroke, off-axis motion, uncued fidgets, unknown grip roll, 4–7 Hz tremor, sensor noise and bias. The detector processes one sample at a time. It tracks gravity to undo grip roll, low-pass filters yaw and pitch rate at 3 Hz, and picks peaks above an adaptive threshold (at least 3.2 rad/s) with a refractory time of 0.32 s; a smaller opposite peak is treated as the return stroke. Settings were chosen on separate development seeds. A detection counted as correct within {SW['match_tolerance_ms']} ms of the true hit.")
T(f"**Tempo control.** Heart rate followed a first-order response toward a steady state set by tempo, vigour and fitness, with slower recovery than onset, drift and watch errors. The {HR['n']:,} virtual players varied in age (18–60), fitness, resting heart rate (raised in {HR['adaptive']['raised_resting_hr']['n']} to mimic antipsychotic effects), beta-blocker use ({HR['adaptive']['beta_blocker']['n']} players) and how closely they followed the tempo. Every 10 s the controller adjusts tempo toward 70% of estimated HRmax. It eases above 76% and pauses for cool-down above 85%. The comparator was the best single tempo ({HR['fixed_tempo_bpm']} beats per minute), selected on a separate virtual population. A third arm replaced the age formula with a clinician-entered limit for beta-blocker users. We scored the {HR['main_phase_min']}-minute main phase of a {HR['session_min']}-minute session.")
T(f"**Early-Warning Score.** We generated {EW['n_participants']:,} virtual participants over {EW['follow_up_days']} days with six daily channels: sleep, resting heart rate, HRV, activity, rhythm timing and check-in (mood and medication). Each had a personal mean, day-to-day correlation and slow drift. Illness, bad weeks, travel and medication changes occurred without relapse, and data were missing singly and in blocks. In 80% of relapses, about 70% of channels drifted over a median of 21 days by {EW['effect_size_sd']} within-person standard deviations (SD) on average; the other 20% gave no sign. These values are assumptions, not estimates from patients.")
T("For each channel __c__, the deviation on day __t__ compares the last seven days with the person’s own days __t__ − 70 to __t__ − 15:")
eq(sub("z", "c,t") + mr(" = ") + sub("s", "c") + mr(" ") + frac(sub("mean", "7 days") + mr(" − ") + sub("median", "baseline"), mr("1.4826 × ") + sub("MAD", "baseline")))
T("where __s__ is +1 or −1 so that positive means concern, and MAD is the median absolute deviation. Resting heart rate and HRV are averaged into one signal, giving five. Each is clipped to 0–3, and their equal-weight mean is scaled to 0–100, with 40 and 70 placed at the 90th and 98th percentiles of relapse-free training days. The reasons for a score are simply its largest signals. The bands are Steady (0–39), Watch (40–69) and Reach out (70–100).")
T(f"We compared this score with the same formula using population norms, and with logistic regression on the five signals. Participants were split into training ({EW['n_train']}) and test ({EW['n_test']}) sets. The target was relapse within {EW['horizon_days']} days. Alert thresholds were set on training data to about {EW['alert_rate_target_per_person_month']} false alerts per person-month, and random alerts at a similar rate served as the chance reference. We repeated the study with effects from 0 to 1.5 SD.")

h1("CHAPTER 4: RESULTS AND DISCUSSION")
T("All results in this chapter are simulated (in silico).")
h2("4.1 Swing detection")
T(f"Without tremor the detector reached {pc(LV['none']['precision'])}% precision and {pc(LV['none']['recall'])}% recall; at moderate tremor the values were {pc(LV['moderate']['precision'])}% and {pc(LV['moderate']['recall'])}% (Figure 3). Direction was correct for {pc(LV['moderate']['direction_accuracy'])}% of matched swings at that level, and the mean absolute timing error rose from {f0(LV['none']['timing_mae_ms'])} to {f0(LV['moderate']['timing_mae_ms'])} ms. With severe tremor, recall was still {pc(LV['severe']['recall'])}% but precision dropped to {pc(LV['severe']['precision'])}%, because tremor peaks become as fast as small swings. The game should therefore forgive extra hits. Timing error also grows with tremor ({f0(LV['severe']['timing_mae_ms'])} ms at the severe level), so a new medication-related tremor could look like a change in rhythm. The assistant must name that alternative.")
fig("detection", "Swing detection on simulated signals. (a) Ten seconds with moderate tremor. (b) Precision and recall at each tremor level, with 95% CI.", "Left: angular speed trace with detected hits. Right: precision and recall fall as tremor rises.")
h2("4.2 Heart-rate-adaptive tempo")
T(f"Adaptive tempo raised time in the zone from {f1(F['in_zone_pct'])}% to {f1(A['in_zone_pct'])}%, a difference of {f1(HR['difference_in_zone_points'])} percentage points (95% CI {ci(HR['difference_ci'], f1)}), and cut time above 85% from {f1(F['above85_pct'])}% to {f1(A['above85_pct'])}% (Figure 4). Any single tempo is too slow for some players and too fast for others. These figures use the __estimated__ HRmax, which is all the app can know. Measured against each virtual player’s true HRmax, time in the zone with adaptive tempo was {f1(A['true_hrmax_in_zone_pct'])}%.")
fig("heart_rate", f"Simulated heart rate in {HR['n']:,} virtual players. Lines are medians; bands cover the middle 50% and 80%. (c) Mean share of the main phase.", "Heart rate spreads widely with a fixed tempo and stays near the target zone with adaptive tempo.")
table([["Beta-blocker users, share of time by true HRmax", "Fixed tempo", "Adaptive, age formula", "Adaptive, clinician limit"],
       ["In 64–76% zone (%)"] + [f1(x["beta_blocker"]["true_hrmax_in_zone_pct"]) for x in (F, A, C)], ["Above 85% (%)"] + [f1(x["beta_blocker"]["true_hrmax_above85_pct"]) for x in (F, A, C)]], [5.6, 2.5, 3.0, 2.9], f"Simulated beta-blocker users (n = {A['beta_blocker']['n']}): the age formula makes adaptive tempo unsafe.")
T(f"Table 2 shows the most important safety finding. Beta blockers lower HRmax, so the age formula sets the target too high and the controller works hard to reach it. Adaptive tempo then does worse than a fixed tempo. A clinician-entered limit removed most of the excess. GlowMotion must therefore ask about heart-rate-lowering medication and must not start adaptive mode in those users until a limit has been entered.")
h2("4.3 Early-Warning Score")
b = BD
T(f"Figure 5 shows how the score behaves in one case and Table 3 gives the overall result, which is modest. The personal score separated pre-relapse days from other days only slightly better than chance (AUROC {f2(P['auroc'])}). It flagged {P['detected']} of {EW['relapses_test']} relapses, and only {f1(EW['alert_ppv_pct'])}% of its alerts were followed by a relapse within {EW['horizon_days']} days. Its advantage over population norms was {f2(EW['auroc_difference_personal_minus_population'])} in AUROC with a CI that includes zero ({ci(EW['auroc_difference_ci'])}), so our data do not establish that personal baselines are better. The logistic model scored slightly higher. We keep the simpler score for the pilot because each point can be explained, not because it is more accurate.")
fig("ews_example", "One virtual participant from the test set, chosen by a fixed rule (a detected relapse with a lead time near the median and an earlier confounder). Grey cells are missing data.", "Heat strip of five signals and the score over the 120 days before a simulated relapse.")
def row(n, r): return [n, f"{f2(r['auroc'])} ({ci(r['auroc_ci'])})", f"{pc(r['sensitivity'],0)} ({ci(r['sensitivity_ci'], lambda x: pc(x,0))})", f2(r["false_alerts_per_person_month"]), f"{r['lead_time_median_days']:g} ({ci(r['lead_time_iqr_days'], lambda x: f'{x:g}')})"]
table([["Method", "AUROC (95% CI)", "Relapses flagged, % (95% CI)", "False alerts per person-month", "Median lead, days (IQR)"], row("Personal baseline", P), row("Logistic model", L), row("Population norms", Q), ["Random alerts", "0.50", pc(RND["sensitivity"], 0), f2(RND["false_alerts_per_person_month"]), "–"]],
      [3.4, 3.4, 2.4, 2.2, 2.6], f"Simulated test performance ({EW['n_test']} participants, {EW['relapses_test']} relapses). AUROC: area under the ROC curve; IQR: interquartile range.")
T(f"Performance depends on what we assume (Figure 6b). With no prodromal change the personal score fell to {f2(EF[0]['personal']['auroc'])}, as it should; at a shift of 1.5 SD it reached {f2(EF[1.5]['personal']['auroc'])}. Published results on real smartwatch data, 0.633 and 0.647 {{yan}}, come from different data and a different task, but give no reason to expect much more.".replace("{{", "{").replace("}}", "}"))
fig("roc_leadtime", "Early-warning performance in simulation. (a) ROC curves. (b) AUROC against the assumed prodromal shift; grey line: chance. (c) Lead time of the personal score.", "ROC curves close to the diagonal, AUROC rising with assumed effect size, and a histogram of lead times.")
T(f"The bands need work. Relapse within {EW['horizon_days']} days followed {f1(b[0]['relapse_within_28d_pct'])}% of Steady days, {f1(b[1]['relapse_within_28d_pct'])}% of Watch days and {f1(b[2]['relapse_within_28d_pct'])}% of Reach out days (95% CI {ci(b[2]['ci'], f1)}). Leaving Steady roughly doubles a small risk, but the top band is not riskier than the middle one, so 70–100 must not be presented as greater danger. Of the false alerts, {f0(EW['false_alert_sources_pct']['bad week'])}% coincided with or closely followed a bad week and {f0(EW['false_alert_sources_pct']['illness'])}% an illness (categories can overlap). A useful first message is therefore a question such as “Have you been ill or had a hard week?”, not an alarm.")
h2("4.4 Limitations")
T("The main limitation is circularity. We wrote both the generator, which makes channels drift before relapse, and the score, which looks for such drift. The simulation can show that the code works, how results depend on assumptions and where the design breaks. It cannot show that relapse is predictable in people. The virtual heart is a simple model, missing data did not depend on illness, and tremor was idealised. After a first run we corrected a sign error in the motion simulator and made virtual players follow the tempo imperfectly; the score and its cohort were left as first written. No hardware has been built or measured, and enjoyment, burden and the effect of alerts on worry are untested.")
h2("4.5 Proposed pilot")
T("The next step is a single-arm, 12-week feasibility study, starting only after approval by a research ethics committee.")
table([["Element", "Plan"], ["Participants", "About 20 clinically stable adults with schizophrenia; capacity to consent confirmed by a clinician not on the team; usual treatment unchanged"],
       ["Exclusions", "Photosensitive epilepsy, unstable heart disease, acute episode; clinician sets the heart-rate limit"], ["Primary", "Feasibility: recruitment, retention and attendance (target: at least 60% of three weekly sessions)"],
       ["Secondary", "System Usability Scale (SUS) {sus}; PANSS {panss} by a trained rater at weeks 0 and 12; adverse events"], ["Exploratory", "Relapse and score behaviour, described only; no efficacy claim"],
       ["Safeguards", "Score hidden from decisions; opt-in sharing that can be withdrawn; data minimised and encrypted; written plan for red flags and stopping"]], [2.6, 11.4], "Pilot protocol in brief (proposal; not yet submitted or approved).", "l")

h1("CHAPTER 5: CONCLUSION")
T("GlowMotion turns a familiar object, the concert light stick, into a motion controller for short, adaptive exercise, and uses the same routine to notice change. Simulation supported two of its three algorithms well enough to justify a bench prototype: swing sensing up to moderate tremor, and heart-rate-adaptive tempo when the limit is right for the person. It also exposed a hazard that a demonstration would have hidden, the age formula in people taking beta blockers, and gave a concrete rule to prevent it.")
T("The Early-Warning Score is not ready to guide care. Even with data built to contain a signal, it missed most relapses and most alerts were false. Its reasonable role is to open a conversation that a person has agreed to, alongside medication and regular care. Three steps follow: measure real swings and tremor on a prototype, redesign the upper bands, and run the pilot with people living with schizophrenia, their families and clinicians as partners in the design.")

# ---------------------------------------------------------------- references
h = h1("REFERENCES"); h.paragraph_format.page_break_before = True
JN = {"Archives of general psychiatry": "Archives of General Psychiatry", "BMC psychiatry": "BMC Psychiatry", "Psychiatry research": "Psychiatry Research", "Psychological medicine": "Psychological Medicine", "General hospital psychiatry": "General Hospital Psychiatry",
      "The Cochrane database of systematic reviews": "Cochrane Database of Systematic Reviews", "Aging & mental health": "Aging & Mental Health", "Frontiers in human neuroscience": "Frontiers in Human Neuroscience", "Aging and disease": "Aging and Disease", "Sensors (Basel, Switzerland)": "Sensors", "Scientific reports": "Scientific Reports",
      "Schizophrenia (Heidelberg, Germany)": "Schizophrenia", "Neuropsychopharmacology : official publication of the American College of Neuropsychopharmacology": "Neuropsychopharmacology", "The lancet. Psychiatry": "The Lancet Psychiatry", "Psychiatric rehabilitation journal": "Psychiatric Rehabilitation Journal",
      "The British journal of psychiatry : the journal of mental science": "The British Journal of Psychiatry", "PloS one": "PLoS ONE", "Medicine and science in sports and exercise": "Medicine and Science in Sports and Exercise", "Journal of medical Internet research": "Journal of Medical Internet Research", "Applied ergonomics": "Applied Ergonomics", "BMJ health & care informatics": "BMJ Health & Care Informatics", "Schizophrenia bulletin": "Schizophrenia Bulletin", "npj Digital Medicine": "npj Digital Medicine"}
def full(pg):
    m = re.fullmatch(r"(\d+)-(\d+)", pg or "")
    if m and len(m[2]) < len(m[1]): return f"{m[1]}–{m[1][:len(m[1]) - len(m[2])]}{m[2]}"
    return (pg or "").replace("-", "–")
def refline(k):
    r = REF[k]; au = [re.sub(r"^(.*) ([A-Z]+)$", lambda m: m[1] + " " + "".join(c + "." for c in m[2]), a) for a in r["authors"]]
    au = ", ".join(au) if len(au) <= 3 else ", ".join(au[:3]) + ", et al."
    if k == "who": return "World Health Organization, Schizophrenia: Fact Sheet, World Health Organization (11 September 2026), https://www.who.int/news-room/fact-sheets/detail/schizophrenia (accessed 30 December 2026)."
    if k == "sus": return "Brooke J., SUS: A ‘Quick and Dirty’ Usability Scale, in: Usability Evaluation in Industry, CRC Press (1996) 207–212."
    pg = full(r["pages"]) or {"eprev": "7544", "defs": "e100914"}[k]; vol = r["volume"] or "3(1)"
    return f"{au} {r['title']}, {JN.get(r['journal'], r['journal'])}, {vol} ({r['year']}) {pg}.".replace("..,", ".,").replace(".. ", ". ") if au.endswith(".") and False else f"{au}, {r['title']}, {JN.get(r['journal'], r['journal'])}, {vol} ({r['year']}) {pg}."
for i, k in enumerate(order):
    p = d.add_paragraph(); p.paragraph_format.left_indent = Cm(1); p.paragraph_format.first_line_indent = Cm(-1); p.paragraph_format.space_after = Pt(4); p.paragraph_format.tab_stops.add_tab_stop(Cm(1)); p.add_run(f"[{i+1}]\t{refline(k)}")
unused = set(REF) - set(order); print("references", len(order), "unused", unused); assert not unused
cp = d.core_properties; cp.title = TITLE; cp.author = cp.last_modified_by = ", ".join([team.leader, *team.members]) if team.leader else "[Author names]"; cp.subject = "AISEEF 2027 full paper"; cp.language = "en-GB"; cp.keywords = "schizophrenia; exergame; relapse prevention; digital biomarkers"; cp.comments = ""
out = os.path.join(H, "GlowMotion_Full_Paper.docx"); d.save(out)
import win32com.client as w
W = w.DispatchEx("Word.Application"); W.Visible = False; W.DisplayAlerts = 0
try:
    x = W.Documents.Open(out); x.TablesOfContents(1).Update(); x.Fields.Update(); x.Repaginate(); x.TablesOfContents(1).UpdatePageNumbers(); x.Save()
    x.ExportAsFixedFormat(os.path.join(H, "GlowMotion_Full_Paper.pdf"), 17, OptimizeFor=0, CreateBookmarks=1, DocStructureTags=True); print("pages", x.ComputeStatistics(2)); x.Close(False)
finally: W.Quit()
