"""Assemble dist/ from finished deliverables and check local links. Usage: python tools/build_dist.py [--allow-missing]"""
import shutil,sys,re,os
from pathlib import Path
R=Path(__file__).resolve().parent.parent; D=R/"dist"
SKIP=shutil.ignore_patterns("tools","shots","capture","tests","test","node_modules","*.md","__pycache__",".*","_*","*.log","package*.json")
files={"downloads/GlowMotion_Paper.pdf":"paper/GlowMotion_Full_Paper.pdf","downloads/GlowMotion_Poster.pdf":"print/poster/GlowMotion_Poster_A0.pdf",
"downloads/GlowMotion_Brochure.pdf":"print/brochure/GlowMotion_Brochure.pdf","downloads/glimo_statue_100mm.stl":"3d/print/glimo_statue_100mm.stl",
"media/GlowMotion_Showreel.mp4":"video/GlowMotion_Showreel_web.mp4","media/GlowMotion_CompanyProfile.mp4":"video/GlowMotion_CompanyProfile_web.mp4"}
miss=[s for s in files.values() if not (R/s).exists()]
if miss: print("MISSING:",*miss,sep="\n  ")
if miss and not {"--allow-missing","--interim"}&set(sys.argv): sys.exit(1)
assert D.name=="dist" and D.parent==R
if D.exists(): shutil.rmtree(D)
shutil.copytree(R/"web",D,ignore=SKIP)
# --hold=run,play : leave out parts that are still being built
HOLD=[x for a in sys.argv if a.startswith('--hold=') for x in a[7:].split(',')]
for x in HOLD: shutil.rmtree(D/x,ignore_errors=True)
for d,s in files.items():
    if (R/s).exists() and not ("--interim" in sys.argv and d.startswith("media/")): (D/d).parent.mkdir(parents=True,exist_ok=True); shutil.copy2(R/s,D/d)
if "--interim" in sys.argv:   # temporary release: videos shown as coming soon
    h=D/"index.html"; t=h.read_text("utf8")
    t,a=re.subn(r'<video[^>]*poster="([^"]+)"[^>]*>.*?</video>',r'<img src="\1" alt="" loading="lazy" style="width:100%;display:block;border-radius:inherit">',t)
    t,b=re.subn(r"<figcaption>(Showreel|Company profile)</figcaption>",r"<figcaption>\1 (coming soon)</figcaption>",t)
    assert (a,b)==(2,2),(a,b); h.write_text(t,"utf8")
import team   # sits next to this file
h=D/"index.html"; t=h.read_text("utf8"); ph="[Team Leader], [Team Members], [Supervisor], [Institution], [Contact Email]"; assert ph in t
if team.site(): h.write_text(t.replace(ph,team.site()),"utf8")
bad=0
for h in D.rglob("*.html"):
    for u in re.findall(r'(?:src|href|poster)="([^"#?]+)',h.read_text("utf8")):
        if re.match(r"[a-z]+:|//",u): continue
        t=(D/u.lstrip("/")) if u.startswith("/") else (h.parent/u)
        if not (t/"index.html" if t.is_dir() else t).exists(): print("BROKEN",h.relative_to(D),u); bad+=1
sec=[p for p in D.rglob("*") if p.is_file() and re.search(r"\.env|\.key$|\.pem$",p.name)]
print("files",sum(p.is_file() for p in D.rglob("*")),"MB",round(sum(p.stat().st_size for p in D.rglob("*") if p.is_file())/1e6,1),"broken",bad,"secret-like",sec)
sys.exit(1 if (bad and "--allow-missing" not in sys.argv) or sec else 0)
