"""Fetch bibliographic metadata for every reference (PubMed esummary or Crossref) -> refs_verified.json"""
import json, subprocess, os, html
P = {"robinson": 10078501, "ascher": 20059765, "vogel": 30879703, "wang": 40812252, "firth": 25650668, "dropout": 26719106, "videogames": 33539561, "heinbach": 33081505,
     "dobbins": 30586998, "sync": 29867416, "dance": 24092546, "cueing": 30271666, "eprev": 36236643, "yan": 40442361, "lamp": 34994710, "cohen": 36707524, "barnett": 29511333,
     "empower": 35569503, "crosscheck": 28368138, "hrv": 26729841, "olz": 30016331, "tanaka": 11153730, "acsm": 21694556, "ethics": 35138261, "photo": 18930180, "sleep": 33431090, "defs": 38589213, "panss": 3616518}
C = {"digbio": "10.1038/s41746-022-00583-z", "riskesdas": "10.22435/jpppk.v3i1.1882", "sus": "10.1201/9781498710411-35"}
get = lambda u: json.loads(subprocess.run(["curl", "-s", "-L", u], capture_output=True).stdout.decode("utf8"))
r = get("https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&retmode=json&id=" + ",".join(map(str, P.values())))["result"]; out = {}
for k, v in P.items():
    a = r[str(v)]; doi = next((i["value"] for i in a["articleids"] if i["idtype"] == "doi"), None)
    out[k] = dict(source="PubMed", pmid=v, doi=doi, authors=[x["name"] for x in a["authors"] if x["authtype"] == "Author"], title=html.unescape(a["title"]).rstrip("."), journal=html.unescape(a["fulljournalname"]), volume=a["volume"], issue=a["issue"], pages=a["pages"], elocation=a["elocationid"], year=a["pubdate"][:4])
for k, v in C.items():
    m = get("https://api.crossref.org/works/" + v)["message"]
    out[k] = dict(source="Crossref", doi=v, authors=[f"{x['family']} {''.join(p[0] for p in x.get('given', '').replace('.', ' ').split())}" for x in m.get("author", [])], title=m["title"][0], journal=(m.get("container-title") or [""])[0], volume=m.get("volume"), issue=m.get("issue"), pages=m.get("page") or m.get("article-number"), year=str(m["issued"]["date-parts"][0][0]), publisher=m.get("publisher"))
out["who"] = dict(source="who.int page read 2026-12-30", url="https://www.who.int/news-room/fact-sheets/detail/schizophrenia", page_date="2026-09-11", authors=["World Health Organization"], title="Schizophrenia: fact sheet")
json.dump(out, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "refs_verified.json"), "w", encoding="utf8"), indent=1, ensure_ascii=False)
for k, v in out.items(): print(k, v["authors"][:1], v["title"][:60].encode("ascii", "replace").decode(), "|", v.get("journal"), v.get("volume"), v.get("issue"), v.get("pages"), v.get("elocation"), v.get("year"))
