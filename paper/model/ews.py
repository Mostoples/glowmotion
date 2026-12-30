"""(c) Synthetic longitudinal cohort and three early-warning models.
All assumptions below were set before the test split was scored; see limitations in the paper."""
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score
CH = ["sleep", "rhr", "hrv", "activity", "timing", "checkin"]
SIGN = np.array([-1, 1, -1, -1, 1, -1])       # direction of concern
DOM = {"Sleep": [0], "Resting HR and HRV": [1, 2], "Activity": [3], "Rhythm timing": [4], "Check-in": [5]}
#        sleep h, RHR bpm, ln RMSSD, ln steps, timing SD ms, check-in 0-10
MEAN = np.array([7.4, 77, 3.35, 8.45, 62, 6.6])
BETW = np.array([0.9, 9, 0.40, 0.45, 15, 1.2])    # between-person SD
WITH = np.array([1.1, 3.5, 0.22, 0.40, 11, 1.1])  # within-person daily SD
RHO = np.array([.25, .5, .4, .3, .2, .5])
DAYS, HORIZON, START = 270, 28, 42

def cohort(seed, n, effect):
    """effect = mean peak prodromal shift in within-person SD units per responsive channel."""
    X = np.full((n, DAYS, 6), np.nan); relapse = np.full(n, -1); conf = []
    for i in range(n):
        r = np.random.default_rng([seed, 3, i])
        mu = MEAN + BETW * r.normal(0, 1, 6); sd = WITH * np.exp(r.normal(0, .25, 6))
        e = np.zeros((DAYS, 6)); e[0] = r.normal(0, 1, 6)
        z = r.normal(0, 1, (DAYS, 6))
        for t in range(1, DAYS): e[t] = RHO * e[t - 1] + np.sqrt(1 - RHO**2) * z[t]
        walk = np.cumsum(r.normal(0, 0.03, (DAYS, 6)), 0)          # slow life/season drift
        s = np.zeros((DAYS, 6)); ev = []
        def add(name, rate, lo, hi, shift):
            for _ in range(r.poisson(rate * DAYS / 365)):
                a = r.integers(0, DAYS); L = r.integers(lo, hi + 1); b = min(DAYS, a + L)
                s[a:b] += np.array(shift) * SIGN * r.uniform(.5, 1.5); ev.append((name, int(a), int(b)))
        #                          sleep rhr hrv act tim chk   (SD units toward concern)
        add("illness", 1.5, 3, 8, [.3, 1.8, 1.3, 1.5, .5, .8])
        add("bad week", 3.0, 5, 10, [1.0, .4, .5, .7, .4, 1.4])
        add("travel", 1.5, 3, 10, [.9, .3, .3, -.8, .5, 0])
        for _ in range(r.poisson(.5 * DAYS / 365)):                # medication change: lasting step
            a = r.integers(0, DAYS); s[a:, 1] += r.normal(.6, .8); s[a:, 2] -= r.normal(.4, .6)
            ev.append(("medication change", int(a), DAYS))
        # relapse: constant hazard, 30 % per year
        T = int(r.exponential(1 / (-np.log(1 - .30) / 365)))
        u = r.random(4); resp = r.random(6) < .7; g = r.gamma(4, 1 / 4); L = int(np.clip(r.lognormal(np.log(21), .45), 7, 56))
        if START + HORIZON <= T < DAYS:
            relapse[i] = T
            if u[0] > .20:                                         # 20 % relapse with no prodrome
                d = np.arange(DAYS); ramp = np.clip((d - (T - L)) / L, 0, 1) * (d < T)
                s += (effect * g * ramp)[:, None] * SIGN * resp
        elif T < START + HORIZON: T = None                         # not enrolled as an early event
        x = mu + sd * (e + walk + s)
        miss = r.random((DAYS, 6)) < np.array([.15, .10, .15, .10, 0, .25])
        for _ in range(r.poisson(2.5)):                            # watch left off for some days
            a = r.integers(0, DAYS); miss[a:a + r.integers(2, 12), :4] = True
        play = r.random(DAYS) < 3 / 7 * r.uniform(.5, 1)           # game sessions, below target
        miss[:, 4] |= ~play
        x[miss] = np.nan
        if relapse[i] >= 0: x[relapse[i]:] = np.nan
        X[i] = x; conf.append(ev)
    return X, relapse, conf

def nanmean(a, ax, minn):
    k = np.isfinite(a).sum(ax); s = np.nansum(a, ax)
    return np.where(k >= minn, s / np.maximum(k, 1), np.nan)

def features(X, pop=None):
    """Seven-day means as deviations in the direction of concern.
    personal: median/MAD of the person's own days t-70..t-15; population: training mean/SD."""
    n, D, C = X.shape; Z = np.full((n, D, C), np.nan)
    for t in range(START, D):
        w = nanmean(X[:, t - 6:t + 1], 1, np.array([3, 3, 3, 3, 1, 2]))
        if pop is None:
            b = X[:, max(0, t - 70):t - 14]
            with np.errstate(all="ignore"):
                import warnings; warnings.simplefilter("ignore")
                m = np.nanmedian(b, 1); s = 1.4826 * np.nanmedian(np.abs(b - m[:, None]), 1)
            k = np.isfinite(b).sum(1); s = np.maximum(s, 0.3 * WITH)
            Z[:, t] = np.where(k >= np.array([10, 10, 10, 10, 5, 8]), (w - m) / s, np.nan)
        else: Z[:, t] = (w - pop[0]) / pop[1]
    Z = Z * SIGN
    return np.stack([nanmean(Z[..., c], -1, 1) for c in DOM.values()], -1)

def combine(F):
    """Equal-weight mean of the five clipped domain deviations; at least three domains needed."""
    return nanmean(np.where(np.isfinite(F), np.clip(F, 0, 3), np.nan), -1, 3)

def labels(X, rel):
    d = np.arange(X.shape[1])[None]; r = rel[:, None]
    at_risk = (d >= START) & ((r < 0) | (d < r))
    pos = (r >= 0) & (d >= r - HORIZON) & (d < r)
    seen = (r >= 0) | (d < X.shape[1] - HORIZON)      # full 28-day follow-up is known
    return at_risk & seen, pos

def alerts(score, thr, gap=14):
    out = []
    for s in score:
        last, a = -99, []
        for t in np.flatnonzero(np.nan_to_num(s, nan=-9) >= thr):
            if t - last >= gap: a.append(int(t)); last = t
        out.append(a)
    return out

def person_stats(score, thr, risk, pos, rel):
    """per person: relapsed, detected, lead, false alerts, non-window days"""
    R = []
    for i, a in enumerate(alerts(np.where(risk, score, np.nan), thr)):
        inw = [t for t in a if pos[i, t]]
        R.append((rel[i] >= 0, len(inw) > 0, rel[i] - inw[0] if inw else np.nan, len(a) - len(inw), (risk[i] & ~pos[i]).sum()))
    return np.array(R, float)

def agg(R):
    c = R[R[:, 0] == 1]; L = c[:, 2][np.isfinite(c[:, 2])]
    return [c[:, 1].mean() if len(c) else np.nan, R[:, 3].sum() / R[:, 4].sum() * 30.4, np.median(L) if len(L) else np.nan]

def find_thr(score, risk, pos, rel, target):
    v = score[risk & np.isfinite(score)]
    grid = np.quantile(v, np.linspace(.5, .9995, 160))
    f = [agg(person_stats(score, g, risk, pos, rel))[1] for g in grid]
    return float(grid[int(np.argmin(np.abs(np.array(f) - target)))])

class FastAUC:
    """AUROC under participant-level resampling, by re-weighting pre-sorted person-days (ties averaged)."""
    def __init__(self, s, y, who):
        o = np.argsort(s, kind="stable"); v = s[o]; self.y = y[o]; self.who = who[o]
        self.start = np.flatnonzero(np.r_[True, v[1:] != v[:-1]])
    def __call__(self, w):
        w = w[self.who].astype(float); p = np.add.reduceat(w * self.y, self.start); q = np.add.reduceat(w * ~self.y, self.start)
        return float((p * (np.cumsum(q) - q / 2)).sum() / (p.sum() * q.sum()))

def evaluate(seed, n, effect, boots=1000, target=0.25, full=True):
    X, rel, conf = cohort(seed, n, effect)
    perm = np.random.default_rng([seed, 4]).permutation(n); tr, te = np.sort(perm[: n // 2]), np.sort(perm[n // 2:])
    risk, pos = labels(X, rel)
    pop = (np.nanmean(X[tr], (0, 1)), np.nanstd(X[tr], (0, 1)))
    Fp, Fq = features(X), features(X, pop)
    S = {"personal": combine(Fp), "population": combine(Fq)}
    ok = np.isfinite(S["personal"]) & np.isfinite(S["population"])
    imp = np.nan_to_num(np.clip(Fp, -3, 3), nan=0.0)
    m = ok & risk; mt = m.copy(); mt[te] = False
    lr = LogisticRegression(C=1.0, max_iter=500).fit(imp[mt], pos[mt])
    p = lr.decision_function(imp.reshape(-1, 5)).reshape(n, -1); S["logistic"] = np.where(ok, p, np.nan)
    mm = m.copy(); mm[tr] = False; res = {}; keep = {}
    rb = np.random.default_rng([seed, 5]); ids = [te[rb.integers(len(te), size=len(te))] for _ in range(boots)]
    for k, s in S.items():
        thr = find_thr(s[tr], m[tr], pos[tr], rel[tr], target)
        R = person_stats(s, thr, m, pos, rel)
        auc = roc_auc_score(pos[mm], s[mm]); se, fa, le = agg(R[te])
        res[k] = dict(auroc=auc, sensitivity=se, false_alerts_per_person_month=fa, lead_time_median_days=le)
        L = R[te][:, 2]; L = L[np.isfinite(L)]
        res[k]["lead_time_iqr_days"] = list(np.percentile(L, [25, 75])) if len(L) else None
        res[k]["detected"] = int(np.isfinite(R[te][:, 2]).sum())
        if boots:
            fa_ = FastAUC(s[mm], pos[mm], np.nonzero(mm)[0]); B = []
            assert abs(fa_(np.ones(n)) - auc) < 1e-9
            for ix in ids: B.append([fa_(np.bincount(ix, minlength=n))] + agg(R[ix]))
            lo, hi = np.nanpercentile(np.array(B), [2.5, 97.5], 0)
            for q, l, h in zip(("auroc", "sensitivity", "false_alerts_per_person_month", "lead_time_median_days"), lo, hi): res[k][q + "_ci"] = [l, h]
            keep[k] = np.array(B)
        keep[k + "_thr"] = thr; keep[k + "_R"] = R
    # chance reference: alerts at random days at the same rate
    rc = np.random.default_rng([seed, 6]); q = np.where(m, rc.random(m.shape), np.nan)
    thr = find_thr(q[tr], m[tr], pos[tr], rel[tr], target); R = person_stats(q, thr, m, pos, rel)
    # a single random draw is noisy: average 40 draws
    ch = []
    for _ in range(40 if full else 5):
        q = np.where(m, rc.random(m.shape), np.nan); ch.append(agg(person_stats(q, thr, m, pos, rel)[te])[:2])
    res["random_alerts"] = dict(sensitivity=float(np.mean([c[0] for c in ch])), false_alerts_per_person_month=float(np.mean([c[1] for c in ch])))
    info = dict(n_participants=n, n_train=len(tr), n_test=len(te), relapses_train=int((rel[tr] >= 0).sum()), relapses_test=int((rel[te] >= 0).sum()),
                follow_up_days=DAYS, person_days_test=int(mm.sum()), base_rate_28d_pct=float(pos[mm].mean() * 100), effect_size_sd=effect)
    return dict(info=info, results=res), dict(X=X, rel=rel, conf=conf, S=S, F=Fp, m=m, mm=mm, pos=pos, tr=tr, te=te, lr=lr, keep=keep)

def score100(s, q90, q98):
    """Piecewise-linear display scale: 0 at no deviation, 40 and 70 at the training 90th and 98th
    percentiles of relapse-free days, 100 at a mean deviation 1.6 times the 98th percentile."""
    return np.interp(s, [0, q90, q98, 1.6 * q98], [0, 40, 70, 100])
