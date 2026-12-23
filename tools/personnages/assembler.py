"""Réunit tête, mains, poils, vêtements d'un personnage dans sa pose, puis l'écrit : python assembler.py <nom> <dossier>"""
import sys, time, os, numpy as np
import corps as C, tete as T, peau as K, gens, paquet as Q, coiffe as H, finitions as FI, objets as OB


def poser(m, M, W):
    """Applique la pose (matrices par os) à un morceau de maillage au repos."""
    A = np.einsum('ij,jkl->ikl', W, M); h = np.c_[m['P'], np.ones(len(m['P']))]; m = dict(m); m['P'] = np.einsum('ikl,il->ik', A, h)[:, :3]; n = np.einsum('ikl,il->ik', A[:, :3, :3], m['N']); m['N'] = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    m['D'] = {k: np.einsum('ikl,il->ik', A[:, :3, :3], d) for k, d in m['D'].items()}; return m


def poids_etoffe(X, F, corps, W, pas=6):
    """Poids de l'étoffe : ceux de la peau la plus proche, adoucis de proche en proche."""
    from scipy.spatial import cKDTree
    d, i = cKDTree(corps).query(X, k=6); w = 1 / (d + .01) ** 2; R = (W[i] * w[..., None]).sum(1) / w.sum(1, keepdims=True); E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); E = np.concatenate([E, E[:, ::-1]])
    for _ in range(pas):
        S = np.zeros_like(R); np.add.at(S, E[:, 0], R[E[:, 1]]); c = np.bincount(E[:, 0], minlength=len(X))[:, None]; R = R * .4 + S / np.maximum(c, 1) * .6
    return R / R.sum(1, keepdims=True)


def poids_robe(X, F, U, corps, W, manche, pas=6):
    """Robe : les manches suivent le bras qu'elles couvrent, le corps du vêtement suit le buste et le bassin, jamais les mains.
    manche = (épaule x, épaule y, pente, emmanchure x) dans le patron ; au-dessus de la bissectrice partant de l'aisselle, c'est la manche."""
    br = {c: [Q.OS.index(b + c) for b in ('upperarm_', 'lowerarm_', 'hand_')] for c in 'lr'}; sb = {c: W[:, br[c]].sum(1) for c in 'lr'}; tr = sb['l'] + sb['r'] < .35; i = np.where(tr)[0]; Wt = W[i].copy()
    for c in 'lr': Wt[:, br[c]] = 0
    Wt /= Wt.sum(1, keepdims=True); R = poids_etoffe(X, F, corps[i], Wt, 0); u, v = np.abs(U[:, 0]), U[:, 1]; a = np.array([manche[3], manche[1] - .25]); d = np.array([np.cos(manche[2]), -np.sin(manche[2])]); s = (u - a[0]) * d[0] + (v - a[1]) * d[1]; b = np.array([np.sin(np.radians(57)), np.cos(np.radians(57))]); dessus = (u - a[0]) * b[0] + (v - a[1]) * b[1] > -.01
    k = np.clip((s + .10) / .16, 0, 1); k = k * k * (3 - 2 * k) * (dessus & (v < 2)); B = np.zeros_like(R)
    for c in 'lr':
        q = (U[:, 0] > 0) == (c == 'l'); i = np.where(sb[c] > .5)[0]; Wb = np.zeros((len(i), W.shape[1]), np.float32); h = W[i][:, br[c]]; Wb[:, br[c][0]] = h[:, 0]; Wb[:, br[c][1]] = h[:, 1] + h[:, 2]; Wb /= Wb.sum(1, keepdims=True); B[q] = poids_etoffe(X[q], np.zeros((0, 3), int), corps[i], Wb, 0)
    R = R * (1 - k[:, None]) + B * k[:, None]; E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); E = np.concatenate([E, E[:, ::-1]])
    for _ in range(pas):
        S = np.zeros_like(R); np.add.at(S, E[:, 0], R[E[:, 1]]); c = np.bincount(E[:, 0], minlength=len(X))[:, None]; R = np.where(c > 0, R * .4 + S / np.maximum(c, 1) * .6, R)
    return R / R.sum(1, keepdims=True)


def sans(R, noms, vers):
    """Retire des os aux poids d'une étoffe (la robe ne suit pas la tête)."""
    R = R.copy()
    for q in noms: i = Q.OS.index(q); R[:, Q.OS.index(vers)] += R[:, i]; R[:, i] = 0
    return R


def tete_seule(m, M, n, os_='head'):
    W = np.zeros((len(m['P']), len(n)), np.float32); W[:, n.index(os_)] = 1; m = {k: v for k, v in m.items() if not k.startswith('cache')}; m = poser(dict(m, D=m.get('D', {})), M, W); m['W'] = Q.reduire(W); return m


def teinter(m, c): m = dict(m); m['C'] = np.tile(np.sqrt(np.clip(K.coul(c) ** 2.2, 0, 1)), (len(m['P']), 1)); return m


def gris_de(m, p):
    """Clarté moyenne d'une étoffe, pour le calcul des rebonds de lumière."""
    c = m['info'].get('couleur'); return .5 if c is None else float(np.clip(K.coul(c).mean() ** 2.2 * 1.6, .12, .7))


def au_dessus(L, robe, e=.004):
    """Ligne posée sur l'étoffe."""
    from mathutils import Vector; from mathutils.bvhtree import BVHTree
    a = BVHTree.FromPolygons([Vector(v) for v in robe['P']], robe['F'].tolist()); L = L.copy()
    for i, q in enumerate(L):
        h = a.ray_cast(Vector((q[0], q[1], q[2] + .3)), Vector((0, 0, -1)), .6)
        if h[0] is not None: L[i, 2] = max(q[2], h[0][2] + e)
    for _ in range(4): L[1:-1] = .5 * L[1:-1] + .25 * (L[2:] + L[:-2])
    return L


def info_coiffe(c, p, chemin):
    """Matière de la coiffe ; les plis du turban partent en image."""
    from PIL import Image
    d = dict(nom='coiffe', mat='coton', couleur=p['coiffe']['couleur']); im = c.pop('plis', None)
    if im is not None: Image.fromarray(im).save(chemin + '-plis.webp', quality=84, method=6); d['plis'] = [round(1 / (2 * np.pi * .115), 5), 5.]
    else: d['raies'] = dict(pas=.0079, bandes=[[0, .16, '#1A140C', .22]])
    return d


def repos(V, p, M):
    """Orientation de la tête au repos (quaternion) et des mains (direction des doigts, normale de la paume) : l'animation part de là."""
    from mathutils import Matrix
    n = C.squelette()[0]; J = C.joints(V); q = Matrix(M[n.index('head')][:3, :3].tolist()).to_quaternion(); m = {}
    for c in 'lr':
        R = M[n.index('hand_' + c)][:3, :3]; h = J['hand_' + c][0]; d = C.unit(J['middle_01_' + c][0] - h); t = J['index_01_' + c][0] - J['pinky_01_' + c][0]; m[c] = np.r_[R @ d, R @ C.unit(np.cross(d, t) * (1 if c == 'l' else -1))].round(3).tolist()
    return dict(tete=[round(v, 4) for v in (q.x, q.y, q.z, q.w)], mains=m)


def assembler(nom, dossier, jour=True):
    from scipy.spatial import cKDTree
    t0 = time.time(); p = gens.P[nom]; V = C.forme(p); D = T.formes(p, V); import etoffe as E; p = dict(p, pose=E.posee(p)); M, X = C.pose(V, p['pose']); W0 = C.squelette()[3]; L = []; n = C.squelette()[0]; J = C.joints(V); B = C.base(); kb = B['G'] == 'body'; corps = np.unique(B['F'][kb]); Wc = Q.reduire(W0[corps])
    co = H.FAIRE[p['coiffe']['genre']](V, p['coiffe']) if 'coiffe' in p else None; p = dict(p, sous_coiffe=co['cache_f'] if co else None)
    a = T.peau(p, V, D); a = poser(a, M, a['W']); a['W'] = Q.reduire(a['W']); a['info'] = dict(nom='peau')
    y, O = T.globes(V); s = y.pop('O'); y = tete_seule(y, M, n); R = np.zeros_like(y['W']); R[s > 0, Q.OS.index('oeil_l')] = 1; R[s < 0, Q.OS.index('oeil_r')] = 1; y['W'] = R; y['info'] = dict(nom='yeux')
    h = T.poils(p, V, D, co['cache'] if co else None); rac = h.pop('R'); Wh = h['W']; h = poser(h, M, Wh); h['W'] = Q.reduire(Wh); h['info'] = dict(nom='poils'); rac = poser(dict(P=rac, N=rac, D={}), M, Wh)['P']
    if co: c = tete_seule(co, M, n); c['info'] = info_coiffe(c, p, f'{dossier}/{nom}')
    div = []; r = p['robe']; d = dict(np.load(f'sim-{nom}.npz')); d['robe'] = FI.coutures_lisses(d['robe'], d['F'], d['cote']) + [0, 0, float(d['zc'])]; ro = []; piv = ['head', 'neck_01', 'oeil_l', 'oeil_r']
    P, F, U = FI.affiner(d['robe'], d['F'], d['U'], r.get('triangles', 9000)); P = FI.bords_lisses(P, F, 6, 14); F = FI.redresser(P, F); N = T.normales(P, F); W = sans(poids_etoffe(P, F, X[corps], Wc), piv, 'spine_03'); lo = min(FI.boucles(F), key=lambda l: np.linalg.norm(P[l].mean(0) - (M[n.index('neck_01')][:3, :3] @ J['neck_01'][0] + M[n.index('neck_01')][:3, 3]))); boucle = P[lo]
    q = FI.ourlets(P, N, U, F); m = dict(P=q[0], N=q[1], U=q[2], F=q[3], D={}); m['W'] = sans(poids_robe(m['P'], m['F'], m['U'], X[corps], Wc, d['manche']), piv, 'spine_03'); ro.append(m)
    f = f'sim-{nom}-capuche.npz'; capu = None
    if 'capuche' in p and os.path.exists(f):
        e = np.load(f); P, F, U = FI.affiner(e['P'] + [0, 0, float(d['zc'])], e['F'], e['U'] + [0, 3], p['capuche'].get('triangles', 3600), 2, 2); P = FI.bords_lisses(P, F, 10); F = FI.redresser(P, F); q = FI.ourlets(P, T.normales(P, F), U, F, larg=.010); m = dict(P=q[0], N=q[1], U=q[2], F=q[3], D={}); m['W'] = np.tile(np.eye(len(Q.OS), dtype=np.float32)[Q.OS.index('spine_03')], (len(m['P']), 1))
        if p['capuche'].get('etat') == 'haut': yh = (M[n.index('head')] @ np.r_[J['head'][0], 1])[1]; k = np.clip((m['P'][:, 1] - yh + .150) / .09, 0, 1); k = k * k * (3 - 2 * k) * .97; m['W'] = m['W'] * (1 - k[:, None]) + np.eye(len(Q.OS), dtype=np.float32)[Q.OS.index('head')] * k[:, None]
        if p['capuche'].get('etat') == 'haut': g = FI.raccord(P, F, U, 3, boucle); ro.append(dict(g, W=np.tile(np.eye(len(Q.OS), dtype=np.float32)[Q.OS.index('spine_03')], (len(g['P']), 1))))
        capu = m if 'manteau' in p else None; ro += [] if capu else [m]
    robe = FI.joindre(ro); robe['info'] = dict(nom='robe', mat='laine', couleur=r['couleur'], **({'raies': r['raies'], 'manche': d['manche'].round(4).tolist()} if 'raies' in r else {}))
    spine = lambda m: dict(m, W=np.tile(np.eye(len(Q.OS), dtype=np.float32)[Q.OS.index('spine_03')], (len(m['P']), 1)), D={}); root = lambda m: dict(m, W=np.tile(np.eye(len(Q.OS), dtype=np.float32)[0], (len(m['P']), 1)), D={})
    if r.get('patte', .24): g = FI.patte(dict(d), T.normales(d['robe'], d['F']), d['U'][:, 1][(np.abs(d['U'][:, 0]) < .02) & (d['cote'] == 0)].max() - .004, d['U'][:, 1][(np.abs(d['U'][:, 0]) < .02) & (d['cote'] == 0)].max() - r.get('patte', .24)); tr = Wc[:, [Q.OS.index(b + c) for b in ('upperarm_', 'lowerarm_', 'hand_') for c in 'lr']].sum(1) < .2; g['W'] = sans(poids_etoffe(g['P'], g['F'], X[corps][tr], Wc[tr], 0), piv, 'spine_03'); g['D'] = {}; div.append(teinter(g, r.get('galon', '#B9A67C')))
    fc = np.concatenate([B['F'][kb][:, [0, 1, 2]], B['F'][kb][:, [0, 2, 3]]])
    if r.get('chemise'): div.append(teinter(spine(FI.chemise(X, fc, boucle)), r['chemise']))
    if not p.get('assis'):
        bb, dedans = FI.babouches(V, M, n); div.append(teinter(root(bb), p.get('cuir', '#A8803F'))); a['F'] = a['F'][~dedans(a['P'][a['F']].mean(1))]
    if 'tablier' in p:
        hc = boucle[:, 1].mean(); wb = robe['W'][:, [Q.OS.index(b) for b in ('upperarm_l', 'lowerarm_l', 'hand_l', 'upperarm_r', 'lowerarm_r', 'hand_r')]].sum(1); t_, presse = OB.tablier(p, robe['P'], robe['F'][(wb[robe['F']] < .45).all(1)], hc - .23, hc - .98, float(d['zc']), p['tablier']); robe['P'] = presse(robe['P']); kr = np.nonzero(wb < .05)[0]; ar = cKDTree(robe['P'][kr])
        for g in t_: dk, ik = ar.query(g['P'], k=8); wk = 1 / (dk + .004); div.append(dict(g, W=((robe['W'][kr][ik] * wk[..., None]).sum(1) / wk.sum(1)[:, None]).astype(np.float32), D={}))          # le tablier suit la robe qu'il recouvre
    div += OB.objets(p, X, M, J, n); cape = None; f = f'sim-{nom}-manteau.npz'
    if 'manteau' in p and os.path.exists(f):
        e = np.load(f); P, F, U = FI.affiner(e['P'] + [0, 0, float(d['zc'])], e['F'], e['U'] + [0, 3], p['manteau'].get('triangles', 8000)); P = FI.bords_lisses(P, F); F = FI.redresser(P, F); q = FI.ourlets(P, T.normales(P, F), U, F); cape = dict(P=q[0], N=q[1], U=q[2], F=q[3], D={}); cape['W'] = sans(poids_etoffe(cape['P'], cape['F'], X[corps], Wc, 8), piv + ['lowerarm_l', 'lowerarm_r', 'hand_l', 'hand_r'], 'spine_03')
        if capu: cape = FI.joindre([cape, capu])
        cape['info'] = dict(nom='manteau', mat='laine', couleur=p['manteau']['couleur']); g0, g1 = e['agrafe'] + [0, 0, float(d['zc'])]; t = np.linspace(0, 1, 24)[:, None]; li = g0 * (1 - t) + g1 * t - [0, .030, 0] * np.sin(np.pi * t); li = au_dessus(li, robe); div.append(teinter(spine(FI.cordon(li, np.tile([0, 0, 1.], (24, 1)), .0042, .0030, nu=8)), '#7A6740'))
    for g in div: g['U'] = g['U'] if g.get('texte') else np.zeros((len(g['P']), 2))
    lot = lambda k: [{q: v for q, v in g.items() if q not in ('info', 'texte', 'metal')} for g in div if bool(g.get('metal')) == k]; met = FI.joindre(lot(True)) if lot(True) else None; div = FI.joindre(lot(False)); div['info'] = dict(nom='divers', mat='divers'); ex = [div]
    if met: met['info'] = dict(nom='metal', mat='metal'); ex.append(met)
    if cape: ex.insert(0, cape)
    L = [a, y, h] + ([c] if co else []) + [robe] + ex
    if jour:
        occ = [dict(a, gris=.45, lisse=1), dict(y, gris=.7, lisse=0)] + ([dict(c, gris=.75, lisse=1)] if co else []) + [dict(m, gris=gris_de(m, p), lisse=0 if m is met else 1) for m in [robe] + ex]; A = FI.jour_masque(occ, spp=r.get('spp', 40)); k = 0
        for m in L:
            if m is h: continue
            m['A'] = A[k]; k += 1
        i = cKDTree(a['P']).query(rac)[1]; ha = a['A'][i]; h['A'] = np.clip(.25 + .75 * ha, 0, 1); a['A'] = np.where(a['G'] == 1, np.maximum(a['A'], .10), np.where(a['G'] == 2, .42, a['A']))
        v = (a['A'][a['F']] > .006).any(1) | (a['G'][a['F']] > 0).any(1); a['F'] = a['F'][v]; v = (c['A'][c['F']] > .01).any(1) if co else None
        if co: c['F'] = c['F'][v]
    def J1(b):
        if b.startswith('oeil'): c_ = O[1 if b[-1] == 'l' else -1][0]; m = M[n.index('head')]
        else: c_ = J[b][0]; m = M[n.index(b)]
        return (m[:3, :3] @ c_ + m[:3, 3]).round(4).tolist()
    info = dict(nom=nom, os=Q.OS, parent=Q.PARENT, joints=[J1(b) for b in Q.OS], taille=p['taille'], assis=int(bool(p.get('assis'))), **repos(V, p, M), **({'iris': p['iris']} if 'iris' in p else {})); r_ = Q.ecrire(f'{dossier}/{nom}.bin.gz', info, L); K.fabriquer(p, f'{dossier}/{nom}')
    from PIL import Image
    for q in ('peau', 'relief'): Image.open(f'{dossier}/{nom}-{q}.png').save(f'{dossier}/{nom}-{q}.webp', quality=88 if q == 'peau' else 82, method=6); os.remove(f'{dossier}/{nom}-{q}.png')
    print(nom, [(len(l['P']), len(l['F'])) for l in L], 'octets', r_, {q: os.path.getsize(f'{dossier}/{nom}-{q}.webp') for q in ('peau', 'relief')}, round(time.time() - t0, 1), 's')


def tetes(nom, dossier):
    """Buste seul, sans vêtement ni pose : pour juger vite un visage, une barbe, une coiffe."""
    t0 = time.time(); p = gens.P[nom]; V = C.forme(p); D = T.formes(p, V); W0 = C.squelette()[3]; n = C.squelette()[0]; J = C.joints(V); co = H.FAIRE[p['coiffe']['genre']](V, p['coiffe']) if 'coiffe' in p else None; p = dict(p, sous_coiffe=co['cache_f'] if co else None); a = T.peau(p, V, D); a['W'] = Q.reduire(a['W']); a['info'] = dict(nom='peau')
    y, O = T.globes(V); s = y.pop('O'); R = np.zeros((len(y['P']), len(Q.OS)), np.float32); R[s > 0, Q.OS.index('oeil_l')] = 1; R[s < 0, Q.OS.index('oeil_r')] = 1; y['W'] = R; y['info'] = dict(nom='yeux'); h = T.poils(p, V, D, co['cache'] if co else None); h.pop('R'); h['W'] = Q.reduire(h['W']); h['info'] = dict(nom='poils'); L = [a, y, h]; a.pop('G')
    if co: c = {k: v for k, v in co.items() if not k.startswith('cache')}; ic = info_coiffe(c, p, f'{dossier}/{nom}'); c['W'] = np.tile(np.eye(len(Q.OS), dtype=np.float32)[Q.OS.index('head')], (len(c['P']), 1)); c['info'] = ic; L.append(c)
    j = lambda b: (O[1 if b[-1] == 'l' else -1][0] if b.startswith('oeil') else J[b][0]).round(4).tolist(); Q.ecrire(f'{dossier}/{nom}.bin.gz', dict(nom=nom, os=Q.OS, parent=Q.PARENT, joints=[j(b) for b in Q.OS], taille=p['taille'], iris=p.get('iris')), L); K.fabriquer(p, f'{dossier}/{nom}')
    from PIL import Image
    for q in ('peau', 'relief'): Image.open(f'{dossier}/{nom}-{q}.png').save(f'{dossier}/{nom}-{q}.webp', quality=88, method=4); os.remove(f'{dossier}/{nom}-{q}.png')
    print(nom, round(time.time() - t0, 1), 's')


if __name__ == '__main__':
    if '--tete' in sys.argv: tetes(sys.argv[1], sys.argv[2])
    else: assembler(sys.argv[1], sys.argv[2], '--vite' not in sys.argv)
