"""(a) Synthetic 100 Hz 6-axis IMU swings and a causal, firmware-style swing detector."""
import math
import numpy as np
FS = 100.0
DT = 1 / FS
DIRS = ("Left", "Up", "Right", "Down")
G = 9.81
R_IMU = 0.35          # m, elbow/shoulder pivot to IMU in the handle

def bell(t, t0, dur):
    """Minimum-jerk speed profile, peak = 1 at t0."""
    s = (t - t0) / dur + 0.5
    return np.where((s > 0) & (s < 1), 16 * s**2 * (1 - s)**2, 0.0)

def synth(rng, tremor_rms, seconds=90, noise_scale=1.0):
    """One session excerpt. Returns gyro (rad/s), accel (m/s2), true hit times and directions."""
    t = np.arange(0, seconds, DT)
    bpm = rng.uniform(80, 130)
    step = 2 * 60 / bpm                       # one cued swing every two beats
    wp, wy = np.zeros_like(t), np.zeros_like(t)   # pitch rate, yaw rate
    T, D = [], []
    for tb in np.arange(3, seconds - 2, step):
        if rng.random() < 0.06:               # person skips the note
            continue
        d = rng.integers(4)
        t0 = tb + rng.normal(0, 0.06)         # human timing scatter
        pk = 6.0 * np.exp(rng.normal(0, 0.28))    # peak angular speed, rad/s
        dur = rng.uniform(0.28, 0.45)
        ret = rng.uniform(0.30, 0.70)         # return stroke, slower and longer
        tr = t0 + dur / 2 + rng.uniform(0.03, 0.15) + dur / ret / 2
        w = pk * (bell(t, t0, dur) - ret * bell(t, tr, dur / ret))
        sgn = 1 if d in (0, 1) else -1        # Left, Up positive
        (wy if d in (0, 2) else wp)[:] += sgn * w
        (wp if d in (0, 2) else wy)[:] += rng.normal(0, 0.18) * w     # off-axis leak
        T.append(t0); D.append(d)
    for _ in range(rng.poisson(seconds / 30)):    # uncued fidgets, about 2 per minute
        t0 = rng.uniform(2, seconds - 1)
        (wy if rng.random() < .5 else wp)[:] += rng.choice([-1, 1]) * rng.uniform(1, 4) * bell(t, t0, rng.uniform(.3, .8))
    f = rng.uniform(4, 7)                     # tremor with slow amplitude modulation
    env = 1 + 0.5 * np.sin(2 * np.pi * rng.uniform(.05, .2) * t + rng.uniform(0, 6))
    for w in (wp, wy):
        w += tremor_rms * np.sqrt(2) * env * np.sin(2 * np.pi * f * t + rng.uniform(0, 6))
    pitch = np.cumsum(wp) * DT; pitch -= np.convolve(pitch, np.ones(400) / 400, "same")
    roll = rng.uniform(-0.8, 0.8) + 0.15 * np.sin(2 * np.pi * 0.03 * t)   # unknown grip roll
    c, s = np.cos(roll), np.sin(roll)
    # body x lateral, y up (before roll), z along the tube
    # sign convention: d(up)/dt = -w x up must hold, so raising the tube is a negative lateral rate
    gx = -wp * c + wy * np.cos(pitch) * s
    gy = wp * s + wy * np.cos(pitch) * c
    gz = wy * np.sin(pitch)
    ap, ay_ = np.gradient(wp, DT), np.gradient(wy, DT)
    up, lat = G * np.cos(pitch) + R_IMU * ap, R_IMU * ay_
    ax, ay = lat * c + up * s, -lat * s + up * c
    az = G * np.sin(pitch) - R_IMU * (wp**2 + wy**2)
    n = noise_scale
    gyro = np.c_[gx, gy, gz] + rng.normal(0, 0.03 * n, (len(t), 3)) + rng.normal(0, 0.03, 3)
    acc = np.c_[ax, ay, az] + rng.normal(0, 0.15 * n, (len(t), 3)) + rng.normal(0, 0.1, 3)
    gyro = np.clip(np.round(gyro / 0.00106) * 0.00106, -34.9, 34.9)      # +-2000 dps, 16 bit
    acc = np.clip(np.round(acc / 0.00479) * 0.00479, -156.9, 156.9)      # +-16 g
    return gyro, acc, np.array(T), np.array(D)

def detect(gyro, acc, on=3.2, ratio=0.45, refractory=0.32, fc=3.0, kg=0.004):
    """Sample-by-sample detector: O(1) memory, no look-ahead beyond one sample (10 ms).
    0 gyro bias from the first second (the start screen asks the player to hold still)
    1 track the 'up' vector (gyro propagation + slow accelerometer correction) to undo grip roll
    2 project to yaw and pitch rate, first-order low-pass at fc
    3 peak picker with threshold max(on, ratio * running swing size) and refractory time
    4 an opposite-sign peak soon after a hit and smaller than it is the return stroke: ignored
    Settings were chosen on development seeds that are not used in the reported results."""
    al = 1 - math.exp(-2 * math.pi * fc * DT); lag = DT * (1 - al) / al
    b0, b1, b2 = gyro[:100].mean(0).tolist(); u0, u1, u2 = acc[:100].mean(0).tolist()
    n = math.sqrt(u0*u0 + u1*u1 + u2*u2); u0 /= n; u1 /= n; u2 /= n
    y = [0., 0.]; h1 = [0., 0.]; h0 = [0., 0.]; size = 5.0
    last_t, last_ax, last_sg, last_pk = -9., -1, 0, 0.; out = []
    for i, (w, m) in enumerate(zip(gyro.tolist(), acc.tolist())):
        w0, w1, w2 = w[0] - b0, w[1] - b1, w[2] - b2
        d0, d1, d2 = w1*u2 - w2*u1, w2*u0 - w0*u2, w0*u1 - w1*u0
        u0 += -d0 * DT + kg * (m[0] / G - u0); u1 += -d1 * DT + kg * (m[1] / G - u1); u2 += -d2 * DT + kg * (m[2] / G - u2)
        n = math.sqrt(u0*u0 + u1*u1 + u2*u2); u0 /= n; u1 /= n; u2 /= n
        r = math.hypot(u0, u1) + 1e-6; ux, uy = u0 / r, u1 / r
        h0, h1 = h1, y
        y = [y[0] + al * (w0*ux + w1*uy - y[0]), y[1] + al * (w1*ux - w0*uy - y[1])]
        k = 0 if abs(h1[0]) >= abs(h1[1]) else 1
        p = abs(h1[k]); sg = 1 if h1[k] > 0 else -1
        if p < max(on, ratio * size) or p < abs(h0[k]) or p <= abs(y[k]): continue
        tp = (i - 1) * DT - lag
        if tp - last_t < refractory: continue
        if tp - last_t < 1.0 and k == last_ax and sg == -last_sg and p < 0.8 * last_pk: continue
        out.append((tp, (0 if sg > 0 else 2) if k == 0 else (1 if sg > 0 else 3)))
        last_t, last_ax, last_sg, last_pk = tp, k, sg, p; size += 0.15 * (p - size)
    return np.array(out).reshape(-1, 2)

def match(T, det, tol=0.15):
    used = np.zeros(len(det), bool); pairs = []
    for i, t in enumerate(T):
        if len(det) == 0: break
        e = np.abs(det[:, 0] - t); e[used] = 9
        j = int(np.argmin(e))
        if e[j] <= tol: used[j] = True; pairs.append((i, j))
    return pairs

LEVELS = [("none", 0.0, 1), ("mild", 0.3, 1), ("moderate", 0.8, 1.5), ("marked", 1.5, 2), ("severe", 2.5, 3)]

def run(seed=2027, sessions=60):
    rows = []
    for li, (name, tr, ns) in enumerate(LEVELS):
        S = []
        for k in range(sessions):
            rng = np.random.default_rng([seed, 1, li, k])
            g, a, T, D = synth(rng, tr, noise_scale=ns)
            det = detect(g, a); pr = match(T, det)
            err = [1000 * (det[j, 0] - T[i]) for i, j in pr]
            ok = sum(det[j, 1] == D[i] for i, j in pr)
            S.append((len(T), len(det), len(pr), ok, err))
        def stat(idx):
            n = sum(S[i][0] for i in idx); d = sum(S[i][1] for i in idx)
            m = sum(S[i][2] for i in idx); ok = sum(S[i][3] for i in idx)
            e = np.concatenate([S[i][4] for i in idx])
            p, r = m / max(d, 1), m / n
            return [p, r, 2 * p * r / (p + r), ok / m, np.mean(np.abs(e)), np.mean(e), np.percentile(np.abs(e), 95)]
        base = stat(range(sessions)); rng = np.random.default_rng([seed, 11, li])
        B = np.array([stat(rng.integers(sessions, size=sessions)) for _ in range(500)])
        lo, hi = np.percentile(B, [2.5, 97.5], 0)
        keys = ["precision", "recall", "f1", "direction_accuracy", "timing_mae_ms", "timing_bias_ms", "timing_p95_ms"]
        row = dict(level=name, tremor_rms_rad_s=tr, sensor_noise_scale=ns, swings=sum(s[0] for s in S))
        for q, b, l, h in zip(keys, base, lo, hi): row[q] = b; row[q + "_ci"] = [l, h]
        rows.append(row)
    return rows

def example(seed=2027):
    g, a, T, D = synth(np.random.default_rng([seed, 1, 2, 3]), 0.8, noise_scale=1.5)
    return g, a, T, D, detect(g, a)
