"""Rebuild the paper, poster, brochure and dist/ after editing team.json.   python tools/fill_team.py"""
import subprocess, sys
from pathlib import Path
import team
R = Path(__file__).resolve().parent.parent
if team.missing: print("Still empty in team.json:", ", ".join(team.missing))
if not team.leader: sys.exit("Fill in at least the leader first.")
for c in (["paper/build_paper.py"], ["paper/check_paper.py"], ["print/build.py", "--poster", "--brochure", "--check"], ["tools/build_dist.py"]):
    print("==", *c, flush=True)
    if subprocess.run([sys.executable, *c], cwd=R).returncode: sys.exit(f"stopped at {c[0]}")
print("Done. Look at the PDFs, then deploy.")
