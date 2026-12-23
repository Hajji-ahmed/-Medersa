"""Vêtements coupés à plat puis tombés sur le corps par simulation (Blender) : python etoffe.py <nom> [pas en m] [aperçu.png]

Une djellaba est un grand T cousu : deux panneaux, de larges manches. On part du corps aplati entre les deux panneaux,
on lui rend son volume, on baisse les bras dans la pose voulue, et l'étoffe retombe.
"""
import bpy, sys, json, math, time, os, numpy as np
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
import corps as C, gens
D2 = math.pi / 180; TAG = os.environ.get('TAG', '')


def ligne(pts, pas):
    """Ligne brisée redécoupée à pas régulier (sans le dernier point)."""
    L = []
    for a, b in zip(pts[:-1], pts[1:]):
        a, b = np.array(a, float), np.array(b, float); n = max(1, round(np.linalg.norm(b - a) / pas)); L += [a + (b - a) * k / n for k in range(n)]
    return L


def panneau(bord, pas, graine):
    """Triangulation régulière d'un contour fermé (liste de points)."""
    B = np.array(bord); R = np.random.RandomState(graine); x0, y0 = B.min(0); x1, y1 = B.max(0); P = []; j = 0; y = y0
    while y < y1:
        x = x0 + (pas / 2 if j % 2 else 0)
        while x < x1: P.append((x + R.uniform(-.12, .12) * pas, y + R.uniform(-.12, .12) * pas)); x += pas
        y += pas * .866; j += 1
    P = np.array(P); Q = np.roll(B, -1, 0)
    # dedans, et à plus d'un demi-pas du bord
    c = np.zeros(len(P), bool); d = np.full(len(P), 9.)
    for a, b in zip(B, Q):
        t = (a[1] > P[:, 1]) != (b[1] > P[:, 1])
        with np.errstate(divide='ignore', invalid='ignore'): c ^= t & (P[:, 0] < (b[0] - a[0]) * (P[:, 1] - a[1]) / (b[1] - a[1]) + a[0])
        ab = b - a; u = np.clip(((P - a) @ ab) / (ab @ ab), 0, 1); d = np.minimum(d, np.linalg.norm(P - a - u[:, None] * ab, axis=1))
    P = np.concatenate([B, P[c & (d > pas * .55)]]); n = len(B)
    v, e, f, *_ = delaunay_2d_cdt([Vector(p) for p in P], [], [list(range(n))], 1, 1e-6)
    assert len(v) == len(P), (len(v), len(P))
    return P, np.array([t for t in f if len(t) == 3])


def patron(V, r, pas):
    """Djellaba : contour des panneaux dans le plan de face, d'après les mesures du corps (bras tendus à « beta » sous l'horizontale)."""
    J = C.joints(V); b = r.get('beta', 28) * D2; S = J['upperarm_l'][0]; la = np.linalg.norm(J['lowerarm_l'][0] - S) + np.linalg.norm(J['hand_l'][0] - J['lowerarm_l'][0])
    d = np.array([math.cos(b), -math.sin(b)]); n = np.array([math.sin(b), math.cos(b)]); S2 = S[:2]; ne = J['neck_01'][0]
    W = S2 + d * (la + r.get('manche', .02)); g = r.get('col', .082); yc = ne[1] + r.get('haut_col', .012)
    haut = W + n * .058; bas = haut - n * r.get('ouverture', .23); ep = S2 + n * .068 + d * .01
    ais = (S2[0] + r.get('aisselle', .10), S2[1] - r.get('emmanchure', .25)); hem = (r.get('bas', .46), r.get('ourlet', .075))
    cote = [(g, yc), (g + .05, yc - .017), tuple(ep), tuple(haut)]          # couture d'épaule
    D = ligne(cote, pas); m1 = len(D); D += ligne([tuple(haut), tuple(bas)], pas); m2 = len(D)
    D += ligne([tuple(bas), ais, ((ais[0] + hem[0]) / 2 - .012, (ais[1] + hem[1]) / 2), hem], pas); m3 = len(D)
    D += ligne([hem, (hem[0] * .5, hem[1] - .012), (0, hem[1] - .015)], pas)
    D = np.array(D); G = D[1:].copy()[::-1]; G[:, 0] *= -1; G = np.concatenate([G, [[-g, yc]]])
    tour = np.concatenate([D, [[0, hem[1] - .015]], G[1:] if abs(G[0, 0]) < 1e-9 else G]); cou = {}
    for s, p in (('av', r.get('col_av', .062)), ('ar', r.get('col_ar', .012))):
        k = np.linspace(0, math.pi, max(5, round(math.pi * g / pas)) + 1)[1:-1]; cou[s] = np.stack([-g * np.cos(k), yc - p * np.sin(k)], 1)
    libre = np.zeros(len(tour), bool); nd = len(D); libre[m1 + 1:m2] = True; libre[m3 + 1:nd + 1 + (nd - m3) - 1] = True
    # côté gauche : bouche de manche
    N = len(tour); sym = lambda i: (2 * nd - i) % (2 * nd) if False else None
    for i in range(N):
        if tour[i, 0] < 0:
            q = np.argmin(np.linalg.norm(D - tour[i] * [-1, 1], axis=1)) if len(D) else 0
            if np.linalg.norm(D[q] - tour[i] * [-1, 1]) < 1e-6: libre[i] = libre[q]
    return tour, libre, cou


def robe(V, r, pas):
    tour, libre, cou = patron(V, r, pas); n = len(tour); av, fa = panneau(np.concatenate([tour, cou['av']]), pas, 1); ar, fb = panneau(np.concatenate([tour, cou['ar']]), pas, 2)
    if 'ourlet_ar' in r:
        yw, lb = C.joints(V)['spine_01'][0][1], r['bas']; k = np.clip((yw - ar[:, 1]) / (yw - r['ourlet']), 0, 1); m_ = np.clip(1 - (np.abs(ar[:, 0]) / lb) ** 2, 0, 1); ar[:, 1] += k * m_ * (r['ourlet_ar'] - r['ourlet'])
    # l'arrière partage avec l'avant les points de couture
    idx = np.zeros(len(ar), int); k = len(av)
    for i in range(len(ar)):
        if i < n and not libre[i]: idx[i] = i
        else: idx[i] = k; k += 1
    P = np.zeros((k, 3)); U = np.zeros((k, 2)); P[:len(av), :2] = av; P[idx, :2] = ar; z = np.zeros(k); cote = np.zeros(k, int); cote[len(av):] = 1
    seam = tour[~libre]
    dist = np.min(np.linalg.norm(P[:, None, :2] - seam[None], axis=2), 1) if k * len(seam) < 4e7 else np.concatenate([np.min(np.linalg.norm(q[:, None, :2] - seam[None], axis=2), 1) for q in np.array_split(P, 20)])
    e = .012 * np.minimum(1, dist / .03); P[:, 2] = np.where(cote == 0, e, -e); P[:n][~libre, 2] = 0
    F = np.concatenate([fa, idx[fb][:, ::-1]]); U = P[:, :2].copy()
    return P, F, U, cote, n


def objet(nom, V, F):
    me = bpy.data.meshes.new(nom); me.from_pydata([(v[0], -v[2], v[1]) for v in V], [], F.tolist() if hasattr(F, 'tolist') else F); me.update()
    for p in me.polygons: p.use_smooth = True
    o = bpy.data.objects.new(nom, me); bpy.context.scene.collection.objects.link(o); return o


def entre(a, b, t):
    if isinstance(a, dict): return {k: entre(a.get(k, b[k]), b[k], t) for k in b}
    if any(isinstance(x, tuple) for x in b): return b          # pouce refermé : directions données phalange par phalange
    a, b = np.array(a, float), np.array(b, float); n = max(len(a), len(b)); a = np.resize(a, n) if len(a) != n else a; b = np.resize(b, n) if len(b) != n else b
    return a + (b - a) * t


def tourner(R, t):
    """Fraction t d'une rotation."""
    a = math.acos(max(-1, min(1, (np.trace(R) - 1) / 2)))
    if a < 1e-6: return np.eye(3)
    x = np.array([R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1]]) / (2 * math.sin(a)); return C.rot(x, a * t)


def posee(p):
    """Pose finale, posée au sol (utile aux personnes assises)."""
    q = dict(p['pose']); V = C.forme(p); q['bras'] = {c: {'haut': (0, -1, 0), 'avant': (0, -1, 0), **a} for c, a in q['bras'].items()}
    if p.get('assis'): _, X = C.pose(V, q); W = C.squelette()[3]; n = C.squelette()[0]; k = np.unique(C.base()['F'][C.base()['G'] == 'body']); k = k[W[k][:, [i for i, b in enumerate(n) if b[-2:] in ('_l', '_r') and b[:4] not in ('thig', 'calf', 'foot', 'ball')]].sum(1) < .3]; q['decale'] = (0, .004 - X[k, 1].min(), 0)
    return C.resoudre(V, q)


DOIGTS0 = {k: (2, 3, 2) for k in ('index', 'middle', 'ring', 'pinky', 'thumb')}


def arc(a, b, t):
    """Directions des jambes entre debout et assis : la cuisse monte, le tibia se replie."""
    R = {}
    for k in b: u, v = C.unit(a[k]), C.unit(b[k]); w = math.acos(max(-1, min(1, u @ v))); R[k] = (u * math.sin((1 - t) * w) + v * math.sin(t * w)) / math.sin(w)
    return R


def tendu(beta):
    b = beta * D2; return {c: dict(haut=(s * math.cos(b), -math.sin(b), 0), avant=(s * math.cos(b), -math.sin(b), 0), main=(s * math.cos(b), -math.sin(b), 0), paume=(-s * math.sin(b), -math.cos(b), 0), doigts=DOIGTS0) for c, s in (('l', 1), ('r', -1))}


def simuler(nom, pas=.02, apercu=None, fin=None):
    p = gens.P[nom]; r = dict(p.get('robe', {})); r.update(json.loads(os.environ.get('ROBE', '{}'))); V = C.forme(p); beta = r.get('beta', 28); q0 = {'bras': tendu(beta)}; q1 = {k: v for k, v in posee(p).items() if k != 'decale'}; assis = bool(p.get('assis')); t0 = time.time()
    import vue; s, co = vue.scene(420, 760, 20)
    _, X0 = C.pose(V, q0); B = C.base(); kb = B['G'] == 'body'; F = B['F'][kb]
    plat = X0.copy(); zc = C.joints(V)['spine_02'][0][2]; plat[:, 2] = (plat[:, 2] - zc) * .035
    vol = X0.copy(); vol[:, 2] -= zc
    cles = [plat, vol]; K = 16 if assis else 10; JJ = C.joints(V); jambes0 = {c: dict(haut=C.unit((JJ['thigh_' + c][1] - JJ['thigh_' + c][0]) * [s_, 1, 1]), bas=C.unit((JJ['calf_' + c][1] - JJ['calf_' + c][0]) * [s_, 1, 1])) for c, s_ in (('l', 1), ('r', -1))}
    for k in range(1, K + 1):
        t = k / K; t = t * t * (3 - 2 * t); q = dict(q1); q['bras'] = {c: entre(q0['bras'][c], q1['bras'][c], t) for c in 'lr'}
        if assis: q['os'] = {b: tourner(R, t) for b, R in q1['os'].items()}; q['jambes'] = {c: arc(jambes0[c], q1['jambes'][c], t) for c in 'lr'}
        _, X = C.pose(V, q); X = X.copy(); X[:, 2] -= zc; cles.append(X)
    u = np.unique(F); inv = np.zeros(len(V), int); inv[u] = np.arange(len(u)); co_ = objet('corps', plat[u], inv[F]); co_.shape_key_add(name='Basis')
    f0, f1, f2 = 1, r.get('gonfle', 22), r.get('gonfle', 22) + r.get('geste', 34); images = [f0, f1] + [round(f1 + (f2 - f1) * k / K) for k in range(1, K + 1)]
    for k, X in enumerate(cles[1:], 1):
        sk = co_.shape_key_add(name=f'k{k}', from_mix=False); sk.data.foreach_set('co', np.stack([X[u, 0], -X[u, 2], X[u, 1]], 1).ravel())
        for f, v in ((images[k - 1], 0), (images[k], 1)) + (((images[k + 1], 0),) if k + 1 < len(images) else ()): sk.value = v; sk.keyframe_insert('value', frame=f)
    act = co_.data.shape_keys.animation_data.action
    try: fc = act.fcurves
    except AttributeError: fc = [c for l in act.layers for st in l.strips for cb in st.channelbags for c in cb.fcurves]
    for c in fc:
        for kf in c.keyframe_points: kf.interpolation = 'LINEAR'
    co_.modifiers.new('c', 'COLLISION'); cs = co_.collision; cs.thickness_outer = .004; cs.thickness_inner = .02; cs.cloth_friction = r.get('frottement', 6); cs.damping = .6
    ysol = None
    if assis:
        ysol = cles[-1][u, 1].min() - .004; g = objet('sol', np.array([[-2, 0, -2], [-2, 0, 2], [2, 0, 2], [2, 0, -2.]]), np.array([[0, 1, 2, 3]])); g.modifiers.new('c', 'COLLISION'); g.collision.thickness_outer = .006; g.collision.cloth_friction = 12
        for f, y in ((1, 0), (round(f1 + (f2 - f1) * .35), 0), (f2 + 4, ysol)): g.location[2] = y; g.keyframe_insert('location', index=2, frame=f)
    P, F2, U, cote, n = robe(V, r, pas); ob = objet('robe', P, F2); m = ob.modifiers.new('e', 'CLOTH'); st = m.settings; st.quality = r.get('qualite', 7); st.mass = r.get('masse', .35) * pas * pas / .0004 * .5
    st.tension_stiffness = st.compression_stiffness = r.get('tension', 40); st.shear_stiffness = r.get('cisaille', 14); st.bending_model = 'ANGULAR'; st.bending_stiffness = r.get('raideur', 2.2); st.tension_damping = st.compression_damping = 12; st.shear_damping = 8; st.bending_damping = .5; st.air_damping = 1.2
    cc = m.collision_settings; cc.use_collision = True; cc.distance_min = .004; cc.collision_quality = 3; cc.use_self_collision = True; cc.self_distance_min = .0035; cc.self_friction = 5
    fin = fin or f2 + r.get('pose', 50); m.point_cache.frame_start = 1; m.point_cache.frame_end = fin; s.frame_start = 1; s.frame_end = fin
    for f in range(1, fin + 1): s.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get(); e = ob.evaluated_get(dg).to_mesh(); X = np.zeros(len(e.vertices) * 3); e.vertices.foreach_get('co', X); X = X.reshape(-1, 3); X = np.stack([X[:, 0], X[:, 2], -X[:, 1]], 1)
    dy = -ysol if assis else 0; X[:, 1] += dy; cles[-1] = cles[-1] + [0, dy, 0]
    np.savez(f'sim-{nom}{TAG}.npz', robe=X, F=F2, U=U, cote=cote, zc=zc, corps=cles[-1], n=n, manche=np.r_[C.joints(X0)['upperarm_l'][0][:2], beta * D2, C.joints(X0)['upperarm_l'][0][0] + r.get('aisselle', .10)]); print(nom, len(P), 'sommets', len(F2), 'triangles', fin, 'images', round(time.time() - t0, 1), 's')
    if apercu: voir(nom, apercu, s, co)


def voir(nom, sortie, s=None, co=None, angles=(20, 200)):
    import vue; from PIL import Image
    s, co = vue.scene(420, 760, 16); d = np.load(f'sim-{nom}{TAG}.npz'); p = gens.P[nom]; B = C.base(); kb = B['G'] == 'body'
    o = vue.maillage('corps', d['corps'], B['F'][kb], B['T'], B['FT'][kb]); o.data.materials.append(vue.matiere('peau', vue.image('p', vue.peau(p)), sss=.012))
    r = objet('robe', d['robe'], d['F']); c = p.get('robe', {}).get('couleur', '#3E5B49'); r.data.materials.append(vue.matiere('laine', coul=[(int(c[i:i + 2], 16) / 255) ** 2.2 for i in (1, 3, 5)], rough=.9, spec=.2)); su = r.modifiers.new('s', 'SUBSURF'); su.levels = su.render_levels = 1
    so = r.modifiers.new('e', 'SOLIDIFY'); so.thickness = .003
    g = objet('sol', np.array([[-3, 0, -3], [-3, 0, 3], [3, 0, 3], [3, 0, -3.]]), np.array([[0, 1, 2, 3]])); g.data.materials.append(vue.matiere('sol', coul=(.35, .3, .25), rough=.9)); R = []
    for a in angles: vue.viser(co, (0, .93, 0), a, 4.2, .25, 72); s.render.filepath = f'_e_{nom}{TAG}.png'; bpy.ops.render.render(write_still=True); R.append(Image.open(f'_e_{nom}{TAG}.png').convert('RGB').copy())
    P = Image.new('RGB', (420 * len(R), 760)); [P.paste(x, (i * 420, 0)) for i, x in enumerate(R)]; P.save(sortie)


if __name__ == '__main__':
    if sys.argv[1] == 'voir': voir(sys.argv[2], sys.argv[3])
    else: simuler(sys.argv[1], float(sys.argv[2]) if len(sys.argv) > 2 else .02, sys.argv[3] if len(sys.argv) > 3 else None)
