"""Solve arm poses (joint angles, radians, relative to the CAD pose) for the scroll story.
Usage: python solve_poses.py public/models/t799.glb > src/three/poses.json"""
import json, struct, sys
import numpy as np
from scipy.optimize import minimize
b = open(sys.argv[1], 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + n])
N = {x['name']: x for x in g['nodes']}; T = N['torso']['extras']
def chain(s):
    p = np.zeros(3); out = []
    for i in range(1, 6): p = p + N[f'{s}{i}']['translation']; out.append((p.copy(), np.array(N[f'{s}{i}']['extras']['axis'])))
    return out
def rot(a, t):
    a = a / np.linalg.norm(a); K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K
def fk(s, q):
    R = np.eye(3); o = np.zeros(3); piv = []; prev = np.zeros(3)
    for (p, a), t in zip(CH[s], q):
        o = o + R @ (p - prev); prev = p; R = R @ rot(a, t); piv.append(o.copy())
    tip = np.array(T['grip' + s]); grip = o + R @ (tip - prev)
    ap = tip - prev; ap = ap / np.linalg.norm(ap)
    return piv, grip, R @ ap, R @ np.array(N[s + 'fa']['extras']['axis'])
CH = {s: chain(s) for s in 'RL'}
# target: elbow, grip, approach dir, jaw axis (None = free) -- right arm; left is mirrored in x
POSES = {
    'rest':    dict(elbow=(-.255, .075, -.03), grip=(-.262, -.135, .07), ap=(0, -.9, .42)),
    'ready':   dict(elbow=(-.27, .085, -.02), grip=(-.20, .06, .20), ap=(.15, -.15, 1)),
    'present': dict(elbow=(-.30, .13, .07), grip=(-.30, .20, .29), ap=(0, .3, 1), jaw=(1, 0, 0)),
    'side':    dict(elbow=(-.47, .335, .02), grip=(-.715, .335, .03), ap=(-1, 0, 0), jaw=(0, 1, 0)),
    'hover':   dict(elbow=(-.275, .115, .02), grip=(-.175, .14, .255), ap=(.1, -.35, 1), jaw=(1, 0, 0)),
    'grasp':   dict(elbow=(-.262, .10, .06), grip=(-.175, .075, .325), ap=(.1, -.3, 1), jaw=(1, 0, 0)),
    'lift':    dict(elbow=(-.28, .145, .085), grip=(-.175, .21, .30), ap=(.1, .1, 1), jaw=(1, 0, 0)),
    'place':   dict(elbow=(-.30, .13, .045), grip=(-.365, .105, .285), ap=(-.1, -.1, 1), jaw=(1, 0, 0)),
}
def solve(s, t):
    m = np.array([1 if s == 'R' else -1, 1, 1]); e, gr, ap = (np.array(t[k], float) * m for k in ('elbow', 'grip', 'ap')); ap /= np.linalg.norm(ap)
    jaw = np.array(t['jaw'], float) if 'jaw' in t else None
    def cost(q):
        piv, g_, a, j = fk(s, q); c = 60 * np.sum((g_ - gr) ** 2) + 14 * np.sum((piv[3] - e) ** 2) + .25 * (1 - a @ ap) + .004 * q @ q
        if jaw is not None: c += .25 * (1 - abs(j @ jaw) / np.linalg.norm(jaw))
        return c
    rng = np.random.default_rng(1); best = None
    for _ in range(40):
        r = minimize(cost, rng.uniform(-1, 1, 5), bounds=[(-2.2, 2.2)] * 5)
        if best is None or r.fun < best.fun: best = r
    piv, g_, a, j = fk(s, best.x)
    print(s, 'err', np.linalg.norm(g_ - gr).round(4), 'ap', a.round(2), 'jaw', j.round(2), 'elbow', piv[3].round(3), file=sys.stderr)
    return best.x.round(4).tolist()
out = {k: {s: solve(s, t) for s in 'RL'} for k, t in POSES.items()}
assert np.allclose(fk('R', [0] * 5)[1], T['gripR'], atol=1e-3), 'FK must reproduce the CAD pose at zero'
json.dump(out, sys.stdout, indent=1)
