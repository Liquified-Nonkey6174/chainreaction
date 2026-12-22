import json, sys, numpy as np
m = json.load(open(sys.argv[1])); H = m['H']; D = len(m['mu'])
W1 = np.array(m['W1']); mu = np.array(m['mu']); sd = np.array(m['sd'])
C = (W1 / sd[None, :])            # H x D
b1 = np.array(m['b1']) - C @ mu
def r(x, d=4): return [float('%.*g' % (d, v)) for v in x]
out = {'size': m['size'], 'H': H, 'D': D, 'folded': 1, 'C': r(C.T.ravel()), 'b1': r(b1, 6), 'W2': r(m['W2'], 5), 'b2': round(m['b2'], 5)}
s = json.dumps(out, separators=(',', ':')); open(sys.argv[2], 'w').write(s); print(len(s))
