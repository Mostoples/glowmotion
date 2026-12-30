"""Reproduce every number and figure: python run_all.py  (seed fixed)"""
import os
os.environ.setdefault('OPENBLAS_NUM_THREADS', '1')
import json, sys, time, pickle, platform
import numpy as np, scipy, sklearn
import swing, hr, ews
SEED = 2027; HERE = os.path.dirname(os.path.abspath(__file__)); FIG = os.path.normpath(os.path.join(HERE, "..", "..", "figures"))
def clean(o):
    if isinstance(o, dict): return {k: clean(v) for k, v in o.items()}
    if isinstance(o, (list, tuple)): return [clean(v) for v in o]
    if isinstance(o, (np.floating, float)): return None if not np.isfinite(o) else round(float(o), 4)
    if isinstance(o, np.integer): return int(o)
    return o
STAGE = os.path.join(HERE, "_stages")
def stage(name, f):
    """Keep finished stages on disk so that an interrupted run resumes; delete _stages/ for a clean run."""
    p = os.path.join(STAGE, name + ".pkl")
    if os.path.exists(p): return pickle.load(open(p, "rb"))
    v = f(); os.makedirs(STAGE, exist_ok=True); pickle.dump(v, open(p, "wb")); return v
def main():
    t0 = time.time(); D = {"_note": "All values are IN-SILICO (simulated) results from paper/model/run_all.py. No patient, user or prototype data.",
                           "seed": SEED, "versions": dict(python=platform.python_version(), numpy=np.__version__, scipy=scipy.__version__, sklearn=sklearn.__version__)}
    D["swing_detection"] = dict(sessions_per_level=60, session_seconds=90, match_tolerance_ms=150, levels=swing.run(SEED)); print("swing", time.time() - t0)
    H, raw, P = hr.run(SEED); D["heart_rate_control"] = H; print("hr", time.time() - t0)
    main_, K = stage("ews_main", lambda: ews.evaluate(SEED, 1600, 0.75)); print("ews", time.time() - t0)
    s = K["S"]["personal"]; m, pos, tr, te = K["m"], K["pos"], K["tr"], K["te"]
    neg = m & ~pos; ntr = neg.copy(); ntr[te] = False
    q90, q98 = np.quantile(s[ntr], [.9, .98]); sc = ews.score100(s, q90, q98); sc[~np.isfinite(s)] = np.nan; K["score"] = sc
    bands = []; mm = K["mm"]; rb = np.random.default_rng([SEED, 7]); ids = [te[rb.integers(len(te), size=len(te))] for _ in range(1000)]
    for name, lo, hi in (("Steady", -1, 40), ("Watch", 40, 70), ("Reach out", 70, 101)):
        b = mm & (sc >= lo) & (sc < hi); kp, kn = (b & pos).sum(1), b.sum(1)
        ci = np.percentile([kp[i].sum() / max(kn[i].sum(), 1) * 100 for i in ids], [2.5, 97.5])
        bands.append(dict(band=name, range=[max(lo, 0), min(hi - 1, 100)], person_days=int(b.sum()), share_of_days_pct=b.sum() / mm.sum() * 100, relapse_within_28d_pct=kp.sum() / kn.sum() * 100, ci=list(ci)))
    R = ews.person_stats(np.where(mm, sc, np.nan), 70, m, pos, K["rel"])[te]; a = ews.agg(R)
    op = dict(threshold=70, sensitivity=a[0], false_alerts_per_person_month=a[1], lead_time_median_days=a[2])
    # what sets off false alerts at the matched threshold
    thr = K["keep"]["personal_thr"]; al = ews.alerts(np.where(m, s, np.nan), thr); c = {"illness": 0, "bad week": 0, "travel": 0, "none of these": 0}; nf = 0
    for i in te:
        for t in al[i]:
            if pos[i, t]: continue
            nf += 1; hit = [n for n, x, y in K["conf"][i] if n in c and x <= t <= y + 6]
            for h in set(hit) or {"none of these"}: c[h] += 1
    sens = []
    for eff in (0, .25, .5, .75, 1.0, 1.5):
        r = stage(f"effect_{eff}", lambda: ews.evaluate(SEED, 1600, eff, boots=200, full=False)[0])
        sens.append(dict(effect_size_sd=eff, **{k: {q: r["results"][k].get(q) for q in ("auroc", "auroc_ci", "sensitivity", "sensitivity_ci", "false_alerts_per_person_month", "lead_time_median_days")} for k in ("personal", "population", "logistic")}))
        print("effect", eff, time.time() - t0)
    tp = K["keep"]["personal_R"][te]; tpn = tp[:, 3].sum(); det = tp[:, 1].sum()
    D["early_warning"] = dict(horizon_days=28, alert_rate_target_per_person_month=.25, **main_["info"], results=main_["results"], bands=bands, band_cutpoints_raw=[q90, q98], reach_out_operating_point=op,
        alert_ppv_pct=det / (det + tpn) * 100, false_alert_sources_pct={k: v / nf * 100 for k, v in c.items()}, effect_size_sensitivity=sens, logistic_weights=dict(zip(ews.DOM, K["lr"].coef_[0])),
        auroc_difference_personal_minus_population=main_["results"]["personal"]["auroc"] - main_["results"]["population"]["auroc"],
        auroc_difference_ci=list(np.percentile(K["keep"]["personal"][:, 0] - K["keep"]["population"][:, 0], [2.5, 97.5])))
    bom = [("ESP32-S3 module", 65), ("6-axis IMU", 35), ("RGB LED strip core", 40), ("Vibration motor and driver", 15), ("Li-Po 1000 mAh with protection", 55), ("Charger, regulator, PCB, passives", 75),
           ("Frosted tube, collar, handle, rubber grip", 120), ("Button, status LEDs, fasteners", 20), ("Charging dock (shell, contacts, LED ring, cable)", 85), ("Consumables and contingency (about 10 %)", 50)]
    D["bom_estimate_idr_thousand"] = dict(_note="ESTIMATE by the authors for single-unit prototype parts; not supplier quotations. Smartwatch and phone excluded.", items=[dict(item=i, idr_thousand=c_) for i, c_ in bom], total=sum(c_ for _, c_ in bom))
    D = clean(D); os.makedirs(FIG, exist_ok=True); json.dump(D, open(os.path.join(FIG, "data.json"), "w"), indent=1)
    K.pop('X'); K['F'] = K['F'].astype('f4')
    pickle.dump(dict(D=D, hr=dict(fixed=[raw["fixed"][0].astype("f4")], adaptive=[raw["adaptive"][0].astype("f4")], est=P["est"]), K=K, thr=thr, example_note="chosen by rule in figs.pick"), open(os.path.join(HERE, "cache.pkl"), "wb"))
    print("data.json written", time.time() - t0)
    import figs; figs.main()
if __name__ == "__main__": main()
