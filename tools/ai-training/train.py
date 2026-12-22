import numpy as np, sys, json, glob
from feats import load, features
size = int(sys.argv[1]); out = sys.argv[2]
import os
files = sorted(glob.glob(os.environ.get('FILES', 'd%d_*.txt' % size))); val = [files[-1]]; tr = files[:-1] if len(files) > 1 else files
def prep(fs):
    m, w, o, d = load(fs, size)
    X = np.concatenate([features(o[k:k + 100000], d[k:k + 100000], m[k:k + 100000], size) for k in range(0, len(m), 100000)])
    y = (w == m).astype(np.float32)
    if os.environ.get('TD') == '1':
        y = np.concatenate([np.fromfile(f + '.td', dtype=np.float32) for f in fs])
        assert len(y) == len(X)
    if os.environ.get('HAND') == '1':
        Hd = np.concatenate([np.fromfile(f + '.hand', dtype=np.float32).reshape(-1, 26) for f in fs])
        assert len(Hd) == len(X), (len(Hd), len(X))
        X = np.concatenate([X, Hd], axis=1)
    return X, y
if len(files) == 1:
    X, y = prep(files); cut = int(len(y) * 0.85); Xt, yt, Xv, yv = X[:cut], y[:cut], X[cut:], y[cut:]
else:
    Xt, yt = prep(tr); Xv, yv = prep(val)
mu = Xt.mean(0); sd = Xt.std(0) + 1e-3
Zt = (Xt - mu) / sd; Zv = (Xv - mu) / sd
print('train', Zt.shape, 'val', Zv.shape, 'mover wins', yt.mean())
H = int(sys.argv[3]) if len(sys.argv) > 3 else 0
rng = np.random.default_rng(0)
D = Zt.shape[1]
if H:
    W1 = rng.normal(0, 1 / np.sqrt(D), (D, H)).astype(np.float32); b1 = np.zeros(H, np.float32)
    W2 = rng.normal(0, 1 / np.sqrt(H), H).astype(np.float32); b2 = np.float32(0)
    params = [W1, b1, W2]
else:
    W = np.zeros(D, np.float32); b = np.float32(0)
def fwd(Z):
    if H:
        h = np.maximum(0, Z @ W1 + b1); return h @ W2 + b2, h
    return Z @ W + b, None
def loss(Z, y):
    z, _ = fwd(Z); p = 1 / (1 + np.exp(-np.clip(z, -30, 30)))
    return float(-np.mean(y * np.log(p + 1e-9) + (1 - y) * np.log(1 - p + 1e-9))), float(np.mean((p > 0.5) == (y > 0.5)))
lr, l2, bs = 0.003, 1e-5, 4096
m_ = {}; v_ = {}; t = 0
def adam(name, p, g):
    global t
    m_[name] = 0.9 * m_.get(name, 0) + 0.1 * g; v_[name] = 0.999 * v_.get(name, 0) + 0.001 * g * g
    return p - lr * (m_[name] / (1 - 0.9 ** t)) / (np.sqrt(v_[name] / (1 - 0.999 ** t)) + 1e-8)
best = (9, None)
for ep in range(int(sys.argv[4]) if len(sys.argv) > 4 else 8):
    idx = rng.permutation(len(yt))
    for k in range(0, len(idx), bs):
        j = idx[k:k + bs]; Z = Zt[j]; y = yt[j]; t += 1
        z, h = fwd(Z); p = 1 / (1 + np.exp(-np.clip(z, -30, 30))); g = (p - y) / len(j)
        if H:
            gW2 = h.T @ g + l2 * W2; gb2 = g.sum(); gh = np.outer(g, W2) * (h > 0)
            gW1 = Z.T @ gh + l2 * W1; gb1 = gh.sum(0)
            W1 = adam('W1', W1, gW1); b1 = adam('b1', b1, gb1); W2 = adam('W2', W2, gW2); b2 = adam('b2', b2, gb2)
        else:
            W = adam('W', W, Z.T @ g + l2 * W); b = adam('b', b, g.sum())
    lt, at = loss(Zt[:200000], yt[:200000]); lv, av = loss(Zv, yv)
    print('epoch', ep, 'train', round(lt, 4), round(at, 3), 'val', round(lv, 4), round(av, 3)); sys.stdout.flush()
    if lv < best[0]:
        best = (lv, ep)
        model = {'size': size, 'mu': mu.tolist(), 'sd': sd.tolist()}
        if H: model.update({'H': H, 'W1': W1.T.round(5).tolist(), 'b1': b1.round(5).tolist(), 'W2': W2.round(5).tolist(), 'b2': float(b2)})
        else: model.update({'H': 0, 'W': W.round(5).tolist(), 'b': float(b)})
        json.dump(model, open(out, 'w'))
print('best val', best)
