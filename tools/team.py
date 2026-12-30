"""Team details from team.json (see team.example.json). Empty fields stay visible as [placeholders].
Used by paper/build_paper.py, print/lib/*.py and tools/build_dist.py. After filling team.json run:  python tools/fill_team.py"""
import html, json
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
F = ROOT / "team.json"
D = json.loads(F.read_text("utf-8-sig")) if F.exists() else {}
g = lambda k: str(D.get(k) or "").strip()
leader, supervisor, institution, email = (g(k) for k in ("leader", "supervisor", "institution", "email"))
members = [str(m).strip() for m in (D.get("members") or []) if str(m).strip()]
logo = (ROOT / g("institution_logo")) if g("institution_logo") else None
if logo and not logo.exists(): raise SystemExit(f"team.json: logo not found: {logo}")
missing = [k for k, v in dict(leader=leader, supervisor=supervisor, institution=institution, email=email, institution_logo=logo).items() if not v]
def span(v, label):
    """HTML for print: the value, or a marked placeholder"""
    return f"<span>{html.escape(v)}</span>" if v else f'<span class="ph">[{label}]</span>'
def names(): return span(leader, "Team Leader") + (", " if leader and members else " ") + (span(", ".join(members), "") if members or leader else span("", "Members"))
def cover():
    """author lines for the paper cover"""
    return [f"{leader} / Team Leader", *members] if leader else [f"[Author {i}{' / Team Leader' if i == 1 else ''}]" for i in range(1, 7)]
def site():
    if not leader: return None
    return html.escape(", ".join(x for x in [leader, *members, f"supervised by {supervisor}" if supervisor else "", institution, email] if x))
