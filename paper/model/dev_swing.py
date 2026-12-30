"""Choose detector settings on development seeds only (first seed element 99, never reported)."""
import numpy as np, itertools, swing
Z = {n: [swing.synth(np.random.default_rng([99, 1, l, k]), tr, noise_scale=ns) for k in range(8)] for l, (n, tr, ns) in enumerate(swing.LEVELS)}
for fc, on, ra in itertools.product((3, 5, 8), (2.0, 2.6, 3.2), (.45, .55)):
    o = []
    for n, S in Z.items():
        N = M = E = K = 0
        for g, a, T, D in S:
            d = swing.detect(g, a, on=on, ratio=ra, fc=fc); p = swing.match(T, d); N += len(T); E += len(d); M += len(p); K += sum(d[j, 1] == D[i] for i, j in p)
        o.append((M / E, M / N, K / M))
    print(fc, on, ra, "meanF1 %.3f" % np.mean([2*p*r/(p+r) for p, r, _ in o]), " ".join("%.2f/%.2f/%.2f" % x for x in o))
