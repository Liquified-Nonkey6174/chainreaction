# TD(lambda) targets: python3 td.py <model.json> <size> <lambda> files...  -> writes <file>.td (float32)
import json, sys, os, numpy as np
import feats
from feats import load, features
feats.EXTRA = True
M = json.load(open(sys.argv[1])); size = int(sys.argv[2]); lam = float(sys.argv[3])
mu, sd = np.array(M['mu']), np.array(M['sd']); W1, b1, W2, b2 = np.array(M['W1']), np.array(M['b1']), np.array(M['W2']), M['b2']
for f in sys.argv[4:]:
    m, w, o, d = load([f], size)
    V = []
    for k in range(0, len(m), 100000):
        X = features(o[k:k + 100000], d[k:k + 100000], m[k:k + 100000], size)
        z = np.maximum(0, ((X - mu) / sd) @ W1.T + b1) @ W2 + b2
        V.append(1 / (1 + np.exp(-z)))
    V = np.concatenate(V)
    # games: total dots go up by exactly one every move, so a drop starts a new game
    tot = np.where(o >= 0, d, 0).sum(1)
    start = np.ones(len(m), bool); start[1:] = tot[1:] != tot[:-1] + 1
    out = np.zeros(len(m), np.float32)
    nxt = None  # lambda-return of the next position, from its mover's point of view
    for i in range(len(m) - 1, -1, -1):
        last = (i == len(m) - 1) or start[i + 1]
        z = 1.0 if w[i] == m[i] else 0.0
        if last: G = z
        else:
            same = m[i + 1] == m[i]
            vn = V[i + 1] if same else 1 - V[i + 1]
            gn = nxt if same else 1 - nxt
            G = (1 - lam) * vn + lam * gn
        out[i] = G; nxt = G
    out.tofile(f + '.td')
    print(f, len(m), 'games', int(start.sum()), 'mean target', round(float(out.mean()), 3), 'corr with outcome', round(float(np.corrcoef(out, (w == m))[0, 1]), 3))
