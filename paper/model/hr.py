"""(b) First-order heart-rate response over a virtual population; fixed vs adaptive tempo."""
import numpy as np
TMIN, TMAX = 60., 150.
WARM, MAIN, COOL = 180, 600, 120

def population(rng, n):
    age = rng.uniform(18, 60, n)
    fit = np.clip(rng.normal(0, 1, n), -2.5, 2.5)
    bb = rng.random(n) < 0.12                      # beta blocker
    ap = rng.random(n) < 0.55                      # antipsychotic with raised resting HR
    hrmax_est = 208 - 0.7 * age                    # what the app can know
    hrmax = hrmax_est + rng.normal(0, 7, n) - bb * rng.uniform(15, 35, n)
    rest = rng.normal(72, 7, n) - 4 * fit + ap * rng.normal(9, 4, n) - bb * rng.uniform(6, 14, n)
    rest = np.clip(rest, 46, 110)
    cap = np.exp(0.20 * fit - 0.006 * (age - 38))  # relative aerobic capacity
    vigour = np.exp(rng.normal(0, 0.18, n))        # how big the person swings
    tau_on = np.clip(rng.normal(45, 10, n) - 5 * fit, 20, 80)
    tau_off = tau_on * rng.uniform(1.1, 1.7, n)
    follow = rng.uniform(0.3, 1.0, n)              # how fully the person follows a tempo change
    drift = rng.uniform(0, 0.008, n)               # cardiovascular drift, fraction of reserve per min
    return dict(age=age, fit=fit, bb=bb, ap=ap, est=hrmax_est, hrmax=hrmax, rest=rest, cap=cap,
                vigour=vigour, tau_on=tau_on, tau_off=tau_off, drift=drift, follow=follow)

def simulate(P, rng, mode, tempo0=105.):
    """mode 'fixed' keeps tempo0; 'adaptive' changes tempo every 10 s from the watch reading."""
    n = len(P["age"]); T = WARM + MAIN + COOL
    hr = P["rest"] + rng.normal(4, 2, n); watch = hr.copy()
    tempo = np.full(n, 80.); integ = np.zeros(n); pause = np.zeros(n)
    H = np.zeros((T, n)); U = np.zeros((T, n)); slow = np.zeros(n)
    for t in range(T):
        warm, cool = t < WARM, t >= WARM + MAIN
        slow = 0.995 * slow + rng.normal(0, 0.015, n)          # slow variation in effort, SD about 15 %
        if mode == "fixed":
            tempo = np.full(n, 80 + (tempo0 - 80) * min(1, t / WARM)) if not cool else np.full(n, 70.)
        elif t % 10 == 0:
            frac = watch / P["est"]
            if cool: tempo = np.full(n, 70.)
            else:
                goal = 0.70 if not warm else 0.58 + 0.12 * t / WARM
                e = goal - frac
                integ = np.clip(integ + e * 10, -12, 12)
                want = 105 + 260 * e + 3.0 * integ
                want = np.where(frac > 0.76, np.minimum(want, tempo - 4), want)     # ease
                tempo = np.clip(np.clip(want, tempo - 8, tempo + 5), TMIN, TMAX)
                trip = frac > 0.85
                pause = np.where(trip, 60, np.maximum(pause - 10, 0))               # cool-down pause
        moving = 1 - 0.8 * (pause > 0) if mode == "adaptive" else 1.0
        eff = 105 + P["follow"] * (tempo - 105)                   # tempo actually moved to
        load = 0.50 * (eff / 105) ** 1.5 * P["vigour"] / P["cap"] * np.exp(slow) * moving
        frac_res = np.clip(load * (1 + P["drift"] * t / 60), 0.03, 1)
        target = P["rest"] + (P["hrmax"] - P["rest"]) * frac_res
        tau = np.where(target > hr, P["tau_on"], P["tau_off"])
        hr = hr + (target - hr) / tau
        meas = hr + rng.normal(0, 3, n) + (rng.random(n) < 0.03) * rng.normal(0, 18, n)
        valid = rng.random(n) > 0.05
        watch = np.where(valid, watch + (meas - watch) / 8, watch)                 # watch smoothing, about 8 s
        H[t], U[t] = hr, np.where(pause > 0, 0, tempo) if mode == "adaptive" else tempo
    return H, U

def summarise(H, ref, rng):
    M = H[WARM:WARM + MAIN] / ref
    z = ((M >= .64) & (M <= .76)).mean(0) * 100
    o = (M > .85).mean(0) * 100; lo = (M < .64).mean(0) * 100
    n = len(z); idx = rng.integers(n, size=(1000, n))
    ci = lambda x: list(np.percentile(x[idx].mean(1), [2.5, 97.5]))
    return dict(in_zone_pct=z.mean(), in_zone_ci=ci(z), above85_pct=o.mean(), above85_ci=ci(o),
                below_zone_pct=lo.mean(), any_above85_pct=(o > 0).mean() * 100, median_in_zone_pct=float(np.median(z))), z, o

def run(seed=2027, n=1000):
    # The fixed tempo is chosen on a separate population, so the comparator is a fair one.
    P0 = population(np.random.default_rng([seed, 2, 0]), n); best = []
    for tp in range(80, 141, 5):
        H, _ = simulate(P0, np.random.default_rng([seed, 2, 1]), "fixed", tp)
        best.append((summarise(H, P0["est"], np.random.default_rng(0))[0]["in_zone_pct"], tp))
    tp = max(best)[1]
    P = population(np.random.default_rng([seed, 2, 2]), n); out = {}; raw = {}
    # third arm: for beta-blocker users a clinician enters an exercise-tested HRmax (error SD 5 bpm)
    lim = np.where(P["bb"], P["hrmax"] + np.random.default_rng([seed, 2, 6]).normal(0, 5, n), P["est"])
    for m in ("fixed", "adaptive", "adaptive_clinician_limit"):
        Q = dict(P, est=lim) if m == "adaptive_clinician_limit" else P
        H, U = simulate(Q, np.random.default_rng([seed, 2, 3]), m.split("_")[0], tp)
        s, z, o = summarise(H, Q["est"], np.random.default_rng([seed, 2, 4]))
        s["true_hrmax_in_zone_pct"] = summarise(H, P["hrmax"], np.random.default_rng(1))[0]["in_zone_pct"]
        s["true_hrmax_above85_pct"] = summarise(H, P["hrmax"], np.random.default_rng(1))[0]["above85_pct"]
        for g, k in (("beta_blocker", P["bb"]), ("no_beta_blocker", ~P["bb"]), ("raised_resting_hr", P["ap"]), ("low_fitness", P["fit"] < -1)):
            s[g] = dict(n=int(k.sum()), in_zone_pct=z[k].mean(), above85_pct=o[k].mean())
        s["beta_blocker"]["true_hrmax_in_zone_pct"] = float((lambda M: ((M >= .64) & (M <= .76)).mean() * 100)((H[WARM:WARM + MAIN] / P["hrmax"])[:, P["bb"]]))
        s["beta_blocker"]["true_hrmax_above85_pct"] = float(((H[WARM:WARM + MAIN] / P["hrmax"])[:, P["bb"]] > .85).mean() * 100)
        out[m] = s; raw[m] = (H, U, z)
    d = raw["adaptive"][2] - raw["fixed"][2]; r = np.random.default_rng([seed, 2, 5]); ix = r.integers(n, size=(1000, n))
    out["difference_in_zone_points"] = d.mean(); out["difference_ci"] = list(np.percentile(d[ix].mean(1), [2.5, 97.5]))
    out.update(n=n, fixed_tempo_bpm=tp, main_phase_min=MAIN // 60, session_min=(WARM + MAIN + COOL) // 60)
    return out, raw, P
