import numpy as np
def load(files, size, limit=None):
    rows = []
    for f in files:
        with open(f) as fh:
            for line in fh:
                line = line.strip()
                if len(line) != size * size + 2: continue
                rows.append(line)
                if limit and len(rows) >= limit: break
    mover = np.array([int(r[0]) for r in rows], dtype=np.int8)
    winner = np.array([int(r[1]) for r in rows], dtype=np.int8)
    pos = np.frombuffer(''.join(r[2:] for r in rows).encode(), dtype=np.uint8).reshape(len(rows), size * size).astype(np.int16) - 48
    owner = pos // 8 - 1; dots = np.clip(pos % 8, 0, 3)
    return mover, winner, owner, dots
def graph(size):
    nb = []
    for r in range(size):
        for c in range(size):
            a = []
            if r > 0: a.append((r - 1) * size + c)
            if r < size - 1: a.append((r + 1) * size + c)
            if c > 0: a.append(r * size + c - 1)
            if c < size - 1: a.append(r * size + c + 1)
            nb.append(a)
    cls = np.array([len(a) - 2 for a in nb])  # 0 corner, 1 edge, 2 inside
    ei = np.array([i for i in range(size * size) for j in nb[i]]); ej = np.array([j for i in range(size * size) for j in nb[i]])
    return nb, cls, ei, ej
NU, NP = 21, 147
import os
EXTRA = os.environ.get('EXTRA') == '1'
def features(owner, dots, mover, size):
    nb, cls, ei, ej = graph(size)
    N = owner.shape[0]
    me = mover[:, None]
    s = np.where(owner < 0, 0, np.where(owner == me, dots, 3 + dots)).astype(np.int64)  # 0..6
    s = np.where((owner >= 0) & (dots == 0), 0, s)
    uni = cls[None, :] * 7 + s
    pair = cls[ei][None, :] * 49 + s[:, ei] * 7 + s[:, ej]
    off = np.arange(N)[:, None]
    U = np.bincount((off * NU + uni).ravel(), minlength=N * NU).reshape(N, NU)
    P = np.bincount((off * NP + pair).ravel(), minlength=N * NP).reshape(N, NP)
    feats = [U, P]
    if EXTRA:
        # largest connected group of 3s for the player to move and for the other player
        is3 = (dots == 3) & (owner >= 0)
        BIG = size * size
        lab = np.where(is3, np.arange(size * size)[None, :], BIG)
        same = is3[:, ei] & is3[:, ej] & (owner[:, ei] == owner[:, ej])
        for it in range(size * size):
            new = lab.copy()
            cand = np.where(same, lab[:, ej], BIG)
            np.minimum.at(new.T, ei, cand.T) if False else None
            for e in range(len(ei)):
                new[:, ei[e]] = np.minimum(new[:, ei[e]], cand[:, e])
            if (new == lab).all(): break
            lab = new
        cnt = np.zeros((N, size * size + 1), np.int64)
        np.add.at(cnt, (np.repeat(np.arange(N), size * size), lab.ravel()), 1)
        cnt[:, BIG] = 0
        root_owner = np.take_along_axis(owner, np.minimum(np.arange(size * size)[None, :].repeat(N, 0), BIG - 1), 1)
        sizes = cnt[:, :BIG]
        mine_root = (root_owner == me) & is3
        their_root = (root_owner != me) & (root_owner >= 0) & is3
        G = np.stack([np.where(mine_root, sizes, 0).max(1), np.where(their_root, sizes, 0).max(1)], 1)
        feats.append(G)
    X = np.concatenate(feats, axis=1).astype(np.float32)
    return X
