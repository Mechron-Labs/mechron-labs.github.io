"""Onshape GLTF export -> web GLB (hierarchy by joint, decimated, baked AO).

Usage: python build_model.py <AssyGripper_ForURDF.gltf> <out.glb>
Deps:  numpy scipy trimesh embreex fast-simplification
Source CAD: K-Bot by K-Scale Labs (CERN-OHL-S v2). See public/models/NOTICE.txt
"""
import base64, json, sys
import numpy as np, trimesh, fast_simplification
from trimesh.ray.ray_pyembree import RayMeshIntersector

SRC, OUT = sys.argv[1], sys.argv[2]
CX, CY, Z0 = 0.5443, 0.1343, -0.0263          # robot centre line / torso bottom in CAD space
R3 = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]], float)  # CAD (Z up, front -Y) -> three (Y up, front +Z)
def to3(p): return (np.asarray(p, float) - [CX, CY, Z0]) @ R3.T
def dir3(d): return np.asarray(d, float) @ R3.T

# ---------- read ----------
g = json.load(open(SRC)); buf = base64.b64decode(g['buffers'][0].pop('uri').split(',', 1)[1])
CT = {5126: 'f4', 5125: 'u4', 5123: 'u2', 5121: 'u1'}; NC = {'VEC3': 3, 'SCALAR': 1, 'VEC2': 2}
def acc(i):
    a = g['accessors'][i]; bv = g['bufferViews'][a['bufferView']]
    r = np.frombuffer(buf, '<' + CT[a['componentType']], a['count'] * NC[a['type']], bv.get('byteOffset', 0) + a.get('byteOffset', 0))
    return r.reshape(-1, NC[a['type']]) if NC[a['type']] > 1 else r
parts = []
def walk(n, M, root):
    nd = g['nodes'][n]
    if nd.get('name', '').startswith('Legs'): return
    if 'matrix' in nd: M = M @ np.array(nd['matrix']).reshape(4, 4).T
    if 'mesh' in nd:
        P, Q, I, o = [], [], [], 0
        for p in g['meshes'][nd['mesh']]['primitives']:
            v = acc(p['attributes']['POSITION']); P.append(v); Q.append(acc(p['attributes']['NORMAL'])); I.append(acc(p['indices']).astype(np.int64) + o); o += len(v)
        parts.append(dict(name=nd['name'], M=M, v=np.concatenate(P).astype(float), n=np.concatenate(Q).astype(float), f=np.concatenate(I).reshape(-1, 3)))
    for c in nd.get('children', []): walk(c, M, root)
for r in g['scenes'][0]['nodes']: walk(r, np.eye(4), None)

# ---------- part table: index -> (link, sub, material, triangle budget) ----------
T = {}
def put(link, sub, mat, tris, *ks):
    for k in ks: T[k] = (link, sub, mat, tris)
put('torso', 'head', 'shell', 6000, 9); put('torso', 'head', 'shell', 3500, 5); put('torso', 'head', 'shell', 9000, 14)
put('torso', 'head', 'glass', 900, 3); put('torso', 'head', 'lens', 3000, 4, 6); put('torso', 'head', 'shell', 1500, 0)
put('torso', 'head', 'shell', 5000, 7); put('torso', 'head', 'rubber', 3000, 8)
put('torso', 'body', 'shell', 6500, 83, 97); put('torso', 'body', 'shell', 7000, 85); put('torso', 'body', 'shell', 6000, 100)
put('torso', 'body', 'shell', 2600, 81, 92, 95, 98); put('torso', 'panel', 'panel', 1420, 82, 93, 88)
put('torso', 'body', 'metal', 1600, 86); put('torso', 'body', 'shell', 4500, 99, 89); put('torso', 'body', 'metal', 2500, 87)
put('torso', 'motorR', 'motor', 4500, 28); put('torso', 'motorL', 'motor', 4500, 15); put('torso', 'body', 'shell', 800, 27, 38)
for s, yd, yi, rm, bd, bi, ym, lb, li, hs, em, fd, fi, wm, pr, wr, cf, ck in [
    ('R', 49, 29, 47, 37, 42, 44, 17, 23, 78, 36, 45, 16, 43, 32, 18, 19, 25),
    ('L', 40, 21, 48, 46, 26, 80, 30, 79, 22, 33, 31, 41, 24, 20, 35, 34, 39)]:
    put(s + '1', 'a', 'shell', 5500, yd); put(s + '1', 'b', 'shell', 5000, yi)
    put(s + '2', 'a', 'shell', 5500, bd); put(s + '2', 'b', 'shell', 5500, bi); put(s + '2', 'm', 'motor', 4500, rm, ym)
    put(s + '3', 'a', 'shell', 6000, lb); put(s + '3', 'b', 'shell', 5000, li); put(s + '3', 'm', 'motor', 4500, em); put(s + '3', 'a', 'shell', 700, hs)
    put(s + '4', 'a', 'shell', 6500, fd); put(s + '4', 'b', 'shell', 5000, fi); put(s + '4', 'm', 'motor', 5500, wm)
    put(s + '5', 'm', 'metal', 2000, pr, cf, ck); put(s + '5', 'm', 'shell', 2600, wr)
G = {'R': [50, 52, 53, 56, 59, 60, 62, 64, 65, 66, 67, 69, 70, 74], 'L': [51, 54, 55, 57, 58, 61, 63, 68, 71, 72, 73, 75, 76, 77]}
GM = {'Linkage': ('shell', 1100), 'FingerTip': ('rubber', 1400), 'Rotor': ('metal', 2200), 'Stator': ('shell', 3500), '6709': ('metal', 900),
      'Main_C': ('metal', 2200), 'RS05': ('motor', 5000), 'Gripper': ('shell', 5500)}
for s, ks in G.items():
    for k in ks:
        n = parts[k]['name']; mat, tr = next(v for p, v in GM.items() if n.startswith(p))
        link = s + '5'
        if n.startswith(('FingerTip', 'LinkageTo', 'Main_C', 'Linkage')):
            link = s + 'f'                       # moving jaw half, decided by side below
        put(link, 'grip', mat, tr, k)

# ---------- joint axes from motor transforms ----------
def axis(k, ax=2):
    M = parts[k]['M']; d = dir3(M[:3, ax]); return to3(M[:3, 3]), d / np.linalg.norm(d)
J = {'R1': axis(28), 'R2': axis(47), 'R3': axis(44), 'R4': axis(36), 'R5': axis(43),
     'L1': axis(15), 'L2': axis(48), 'L3': axis(80), 'L4': axis(33), 'L5': axis(24)}
PARENT = {'torso': None, **{s + str(i): (s + str(i - 1) if i > 1 else 'torso') for s in 'RL' for i in range(1, 6)}}
def gframe(s):                                   # gripper assembly frame, identical for every gripper child
    M = parts[{'R': 53, 'L': 54}[s]]['M']; return M
GC = np.array([0.213, 0.0124, -0.176])           # between finger tips, gripper local
for s in 'RL':
    M = gframe(s); c = to3(M[:3, :3] @ GC + M[:3, 3]); slide = dir3(M[:3, 1])
    J[s + 'fa'] = (c, slide); J[s + 'fb'] = (c, -slide); PARENT[s + 'fa'] = PARENT[s + 'fb'] = s + '5'
for k, (l, sub, mat, tr) in list(T.items()):
    if l in ('Rf', 'Lf'):
        c = to3((parts[k]['v'] @ parts[k]['M'][:3, :3].T + parts[k]['M'][:3, 3]).mean(0)); o, d = J[l[0] + 'fa']
        T[k] = (l + ('a' if (c - o) @ d > 0 else 'b'), sub, mat, tr)

# ---------- mesh helpers ----------
def weld(v, f, tol=2e-5):
    from scipy.spatial import cKDTree; import scipy.sparse as sp, scipy.sparse.csgraph as cg
    pr = cKDTree(v).query_pairs(tol, output_type='ndarray'); n = len(v)
    k, lab = cg.connected_components(sp.coo_matrix((np.ones(len(pr)), (pr[:, 0], pr[:, 1])), (n, n)), directed=False)
    i = np.zeros(k, int); i[lab] = np.arange(n); f = lab[f]; f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]
    return v[i], f
def cull_inside(v, f, rt=None, n=72, keep=0.02): # drop faces that cannot see out of their own part (or of the whole robot)
    rt = rt or RayMeshIntersector(trimesh.Trimesh(v, f, process=False), scale_to_box=False)
    c = v[f].mean(1); nn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-20
    i = np.arange(n) + .5; ph = np.arccos(1 - 2 * i / n); th = np.pi * (1 + 5 ** .5) * i
    D = np.stack([np.cos(th) * np.sin(ph), np.sin(th) * np.sin(ph), np.cos(ph)], 1); seen = np.zeros(len(f)); tot = np.zeros(len(f))
    for d in D:
        dd = np.repeat(d[None], len(f), 0); up = (nn @ d) > .05
        if up.any(): seen[up] += ~rt.intersects_any(c[up] + nn[up] * 3e-4, dd[up]); tot[up] += 1
    return f[seen / np.maximum(tot, 1) > keep]
def drop_small(v, f, min_ext):
    import scipy.sparse as sp, scipy.sparse.csgraph as cg
    e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]]]); n = len(v)
    _, lab = cg.connected_components(sp.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)), directed=False)
    k = lab.max() + 1; lo = np.full((k, 3), 9e9); hi = -lo
    np.minimum.at(lo, lab, v); np.maximum.at(hi, lab, v)
    return f[((hi - lo).max(1) > min_ext)[lab[f[:, 0]]]]
def subdivide(v, f, cn, maxe, mina=1e-4):        # conformal: shared long edges are split once; cn = corner normals (F,3,3)
    for _ in range(8):
        e = np.sort(np.stack([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]], 1).reshape(-1, 2), 1)
        u, inv = np.unique(e, axis=0, return_inverse=True); inv = inv.reshape(-1, 3)
        ar = np.linalg.norm(np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]), axis=1) / 2; big = np.zeros(len(u)); np.maximum.at(big, inv.reshape(-1), np.repeat(ar, 3))
        long = (np.linalg.norm(v[u[:, 0]] - v[u[:, 1]], axis=1) > maxe) & (big > mina)
        if not long.any(): break
        mid = np.full(len(u), -1); mid[long] = len(v) + np.arange(long.sum())
        v = np.concatenate([v, (v[u[long, 0]] + v[u[long, 1]]) / 2]); m = mid[inv]; cnt = (m >= 0).sum(1)
        F, C = [f[cnt == 0]], [cn[cnt == 0]]
        def emit(ids, ns): F.append(np.stack(ids, 1)); C.append(np.stack(ns, 1))
        for want in (3, 1, 2):
            for r in range(1 if want == 3 else 3):
                ff, mm, nn = np.roll(f, -r, 1), np.roll(m, -r, 1), np.roll(cn, -r, 1)
                s = cnt == want
                if want == 1: s &= mm[:, 0] >= 0
                if want == 2: s &= mm[:, 2] < 0
                a, b, c = ff[s].T; x, y, z = mm[s].T; na, nb, nc = nn[s, 0], nn[s, 1], nn[s, 2]; nx, ny, nz = (na + nb) / 2, (nb + nc) / 2, (nc + na) / 2
                if want == 3: emit((a, x, z), (na, nx, nz)); emit((x, b, y), (nx, nb, ny)); emit((z, y, c), (nz, ny, nc)); emit((x, y, z), (nx, ny, nz))
                if want == 1: emit((a, x, c), (na, nx, nc)); emit((x, b, c), (nx, nb, nc))
                if want == 2: emit((x, b, y), (nx, nb, ny)); emit((a, x, c), (na, nx, nc)); emit((x, y, c), (nx, ny, nc))
        f, cn = np.concatenate(F), np.concatenate(C)
    return v, f, cn
def corner_normals(v, f, sv, sn):                # exact CAD normals: nearest source vertices, best aligned with the face
    from scipy.spatial import cKDTree
    n = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); A = np.linalg.norm(n, axis=1); ok = A > 1e-14; f, n = f[ok], n[ok] / A[ok, None]
    d, i = cKDTree(sv).query(v[f.reshape(-1)], k=14); fn = np.repeat(n, 3, 0)
    dot = np.einsum('ijk,ik->ij', sn[i], fn); dot[d > d[:, :1] + 2.5e-5] = -2
    best = dot.argmax(1); r = np.arange(len(best)); cn = sn[i[r, best]]; bad = dot[r, best] < 0.55; cn[bad] = fn[bad]
    # a decimated flat face must stay flat: snap when all three corners nearly agree with it
    cn = cn.reshape(-1, 3, 3); flat = np.einsum('ijk,ik->ij', cn, n).min(1) > 0.9985; cn[flat] = n[flat, None]
    return f, cn
def split(v, f, cn):                             # corner normals -> indexed vertices
    P = v[f.reshape(-1)]; N = cn.reshape(-1, 3); N = N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-20)
    key = np.concatenate([np.round(P / 1e-6), np.round(N * 127)], 1).astype(np.int64)
    _, i, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    return P[i], N[i], inv.reshape(-1, 3)

# ---------- process ----------
world = lambda p: to3(p['v'] @ p['M'][:3, :3].T + p['M'][:3, 3])
VA, FA, o = [], [], 0
for k in T: VA.append(world(parts[k])); FA.append(parts[k]['f'] + o); o += len(VA[-1])
whole = RayMeshIntersector(trimesh.Trimesh(np.concatenate(VA), np.concatenate(FA), process=False), scale_to_box=False); del VA, FA
items = []
for k, (link, sub, mat, tris) in T.items():
    p = parts[k]; v, f = weld(p['v'], p['f']); f = drop_small(v, f, 0.0035)
    u, f2 = np.unique(f, return_inverse=True); v, f = v[u], f2.reshape(-1, 3)
    if k in (14, 89): f = cull_inside(to3(v @ p['M'][:3, :3].T + p['M'][:3, 3]), f, whole, n=160, keep=0.001); u, f2 = np.unique(f, return_inverse=True); v, f = v[u], f2.reshape(-1, 3)
    elif len(p['f']) > 12000: f = cull_inside(v, f); u, f2 = np.unique(f, return_inverse=True); v, f = v[u], f2.reshape(-1, 3)
    if not len(f): continue                      # fully enclosed, never visible
    for agg in (4.0, 7.0):
        if len(f) > tris * 1.15:
            a, b = fast_simplification.simplify(v.astype(np.float32), f.astype(np.int32), target_count=tris, agg=agg)
            v, f = weld(a.astype(float), b.astype(np.int64), 5e-6)
    groups = [(mat, f)]
    if mat == 'motor':                           # bright machined output flange, black can
        lo, hi = v.min(0), v.max(0); c = (lo + hi) / 2; R = (hi - lo)[:2].min() / 2
        cen = v[f].mean(1); r = np.hypot(cen[:, 0] - (0 if abs(c[0]) < .1 else c[0]), cen[:, 1] - (0 if abs(c[0]) < .1 else c[1]))
        hot = r < R * 0.62; groups = [('motor', f[~hot]), ('metal', f[hot])]
    R = p['M'][:3, :3]; w = to3(v @ R.T + p['M'][:3, 3]); sv, sn = world(p), dir3(p['n'] @ R.T)
    for m, ff in groups:
        if len(ff):
            uu, inv = np.unique(ff, return_inverse=True); a, b = w[uu], inv.reshape(-1, 3)
            b, cn = corner_normals(a, b, sv, sn); a, b, cn = subdivide(a, b, cn, 0.026)
            if '--stats' in sys.argv: print(p['name'][:28], m, 'src', len(p['f']), 'budget', tris, 'decim', len(ff), 'sub', len(b))
            items.append([link, sub, m, *split(a, b, cn)])
if '--stats' in sys.argv: print('tris', sum(len(i[5]) for i in items)); sys.exit()
print('tris', sum(len(i[5]) for i in items), 'verts', sum(len(i[3]) for i in items))

# ---------- AO (embree, CAD pose) ----------
V = np.concatenate([i[3] for i in items]); o = 0; F = []
for i in items: F.append(i[5] + o); o += len(i[3])
scene = trimesh.Trimesh(V, np.concatenate(F), process=False)
rt = RayMeshIntersector(scene, scale_to_box=False)
N = 144; MAXD = 0.075                            # same Fibonacci hemisphere everywhere: banding-free, noise-free on flat panels
u1 = (np.arange(N) + .5) / N; ph = np.pi * (1 + 5 ** .5) * np.arange(N); r = np.sqrt(u1); DX, DY, DZ = r * np.cos(ph), r * np.sin(ph), np.sqrt(1 - u1)
for it in items:
    P, Nn = it[3], it[4]; occ = np.zeros(len(P))
    t = np.where(np.abs(Nn[:, :1]) > .9, [[0, 1, 0]], [[1, 0, 0]]); t = np.cross(Nn, t); t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-20; b = np.cross(Nn, t)
    for s in range(N):
        d = t * DX[s] + b * DY[s] + Nn * DZ[s]; org = P + Nn * 6e-4
        loc, ri, _ = rt.intersects_location(org, d, multiple_hits=False)
        dist = np.linalg.norm(loc - org[ri], axis=1); k = dist < MAXD; occ[ri[k]] += 1 - (dist[k] / MAXD) ** 1.5
    it.append(np.clip(1 - occ / N, 0, 1))

# ---------- write GLB ----------
blob = bytearray(); views, accs, meshes, nodes = [], [], [], []
def add(arr, target, typ, ct, norm=False, mm=False):
    while len(blob) % 4: blob.append(0)
    views.append(dict(buffer=0, byteOffset=len(blob), byteLength=arr.nbytes, target=target)); blob.extend(arr.tobytes())
    a = dict(bufferView=len(views) - 1, componentType=ct, count=len(arr), type=typ)
    if norm: a['normalized'] = True
    if mm: a['min'], a['max'] = arr.min(0).tolist(), arr.max(0).tolist()
    accs.append(a); return len(accs) - 1
MATS = ['shell', 'panel', 'motor', 'metal', 'rubber', 'glass', 'lens']
links = {}
for l in PARENT:
    piv = J[l][0] if l in J else np.zeros(3); links[l] = len(nodes); nodes.append(dict(name=l, children=[], _p=piv))
cen = lambda link: np.mean([np.mean(i[3], 0) for i in items if i[0] == link], 0)
groups = {}
for it in items: groups.setdefault((it[0], it[1], it[2]), []).append(it)
for (l, sub, m), its in sorted(groups.items()):
    P = np.concatenate([i[3] for i in its]) - nodes[links[l]]['_p']; Nn = np.concatenate([i[4] for i in its]); A = np.concatenate([i[6] for i in its]); o = 0; I = []
    for i in its: I.append(i[5] + o); o += len(i[3])
    I = np.concatenate(I).astype(np.uint32).reshape(-1); c = (np.repeat(A[:, None], 4, 1) * 255).round().astype(np.uint8); c[:, 3] = 255
    prim = dict(attributes=dict(POSITION=add(P.astype(np.float32), 34962, 'VEC3', 5126, mm=True), NORMAL=add(Nn.astype(np.float32), 34962, 'VEC3', 5126),
                COLOR_0=add(c, 34962, 'VEC4', 5121, True)), indices=add(I, 34963, 'SCALAR', 5125), material=MATS.index(m))
    meshes.append(dict(name=f'{l}_{sub}_{m}', primitives=[prim])); nodes.append(dict(name=f'{l}_{sub}_{m}', mesh=len(meshes) - 1, extras=dict(link=l, sub=sub)))
    nodes[links[l]]['children'].append(len(nodes) - 1)
for l, par in PARENT.items():
    nd = nodes[links[l]]; pp = nodes[links[par]]['_p'] if par else np.zeros(3); nd['translation'] = (nd['_p'] - pp).tolist()
    if l in J: nd['extras'] = dict(axis=J[l][1].round(5).tolist())
    if par: nodes[links[par]]['children'].append(links[l])
M = parts[3]['M']; scr = to3(M[:3, :3] @ np.array([0, 0, -0.0049]) + M[:3, 3])
nodes[links['torso']]['extras'] = dict(screen=scr.tolist(), screenNormal=dir3(-M[:3, 2]).tolist(), gripR=J['Rfa'][0].tolist(), gripL=J['Lfa'][0].tolist())
for nd in nodes:
    nd.pop('_p', None)
    if not nd.get('children'): nd.pop('children', None)
j = dict(asset=dict(version='2.0', generator='mechron/tools/build_model.py', copyright='CAD (c) K-Scale Labs, CERN-OHL-S v2, modified by Mechron'),
         scene=0, scenes=[dict(nodes=[links['torso']])], nodes=nodes, meshes=meshes, accessors=accs, bufferViews=views, buffers=[dict(byteLength=len(blob))],
         materials=[dict(name=m, pbrMetallicRoughness=dict()) for m in MATS])
js = json.dumps(j).encode(); js += b' ' * (-len(js) % 4); blob += b'\0' * (-len(blob) % 4)
open(OUT, 'wb').write(b'glTF' + np.array([2, 28 + len(js) + len(blob), len(js)], '<u4').tobytes() + b'JSON' + js + np.array([len(blob)], '<u4').tobytes() + b'BIN\0' + bytes(blob))
assert all(abs(np.linalg.norm(a[1]) - 1) < 1e-3 for a in J.values()), 'joint axes must be unit length'
print('wrote', OUT, len(blob) / 1e6, 'MB', {k: (v[0].round(3).tolist(), v[1].round(3).tolist()) for k, v in J.items()})
