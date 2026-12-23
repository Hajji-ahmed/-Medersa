"""Corps humains du jeu, modelés à partir des données libres de MakeHuman / MPFB (domaine public, CC0).

Unités : mètres. x vers la gauche du personnage, y vers le haut, z vers l'avant (le visage regarde vers +z).
"""
import functools, gzip, json, os
import numpy as np

MPFB = os.environ.get('MPFB', 'sources/mpfb2/src/mpfb/data/')
MH = os.environ.get('MAKEHUMAN', 'sources/makehuman/makehuman/data/')


@functools.lru_cache(None)
def base():
    """Maillage de base : sommets (dm), coordonnées de texture, faces (4 sommets, 4 uv), groupes."""
    V, T, F, FT, G, g = [], [], [], [], [], ''
    for l in open(MPFB + '3dobjs/base.obj'):
        p = l.split()
        if not p: continue
        if p[0] == 'v': V.append([float(a) for a in p[1:4]])
        elif p[0] == 'vt': T.append([float(a) for a in p[1:3]])
        elif p[0] == 'g': g = p[1]
        elif p[0] == 'f':
            q = [a.split('/') for a in p[1:]]
            if len(q) == 3: q.append(q[2])
            F.append([int(a[0]) - 1 for a in q]); FT.append([int(a[1]) - 1 for a in q]); G.append(g)
    return dict(V=np.array(V), T=np.array(T), F=np.array(F), FT=np.array(FT), G=np.array(G))


@functools.lru_cache(None)
def cible(nom):
    """Déplacements d'une « cible » MakeHuman."""
    p = MPFB + 'targets/' + nom + '.target.gz'
    I, D = [], []
    for l in gzip.open(p, 'rt'):
        q = l.split()
        if len(q) == 4 and not l.startswith('#'): I.append(int(q[0])); D.append([float(a) for a in q[1:]])
    return np.array(I, int), np.array(D, float).reshape(-1, 3)


def coupe(v, bas, moy, haut):
    """Poids des formes extrêmes et moyenne pour un curseur entre 0 et 1."""
    return {bas: 1 - v / .5, moy: v / .5} if v < .5 else {moy: 1 - (v - .5) / .5, haut: (v - .5) / .5}


def forme(s):
    """Sommets du personnage. s : age (ans), muscle, poids, haut, prop (0…1), taille (m), origine (3 poids), traits {cible: valeur}."""
    V = base()['V'].copy()

    def plus(nom, w):
        if abs(w) > 1e-4:
            i, d = cible(nom); V[i] += d * w
    a = min(1, max(0, (s.get('age', 30) - 25) / 65)); ages = {'young': 1 - a, 'old': a}
    M = coupe(s.get('muscle', .5), 'minmuscle', 'averagemuscle', 'maxmuscle')
    P = coupe(s.get('poids', .5), 'minweight', 'averageweight', 'maxweight')
    H = coupe(s.get('haut', .5), 'minheight', '', 'maxheight')
    Q = coupe(s.get('prop', .6), 'uncommonproportions', '', 'idealproportions')
    o = np.array(s.get('origine', (.7, .2, .1)), float); o /= o.sum()
    for ag, wa in ages.items():
        for r, wr in zip(('caucasian', 'african', 'asian'), o): plus(f'macrodetails/{r}-male-{ag}', wa * wr)
        for m, wm in M.items():
            for p, wp in P.items():
                w = wa * wm * wp
                plus(f'macrodetails/universal-male-{ag}-{m}-{p}', w)
                for h, wh in H.items():
                    if h: plus(f'macrodetails/height/male-{ag}-{m}-{p}-{h}', w * wh)
                for q, wq in Q.items():
                    if q: plus(f'macrodetails/proportions/male-{ag}-{m}-{p}-{q}', w * wq)
    for n, w in s.get('traits', {}).items():
        # « nose/nose-hump » : +incr / −decr ; « lr:eyes/eye-scale » : des deux côtés
        noms = [n]
        if n.startswith('lr:'): d, b = n[3:].split('/'); noms = [f'{d}/l-{b}', f'{d}/r-{b}']
        for m in noms:
            for plusn, moins in (('incr', 'decr'), ('up', 'down'), ('forward', 'backward'), ('out', 'in'), ('convex', 'concave'), ('', '')):
                f = m + ('-' + plusn if plusn else '')
                if os.path.exists(MPFB + 'targets/' + f + '.target.gz'):
                    if w < 0 and plusn: f = m + '-' + moins
                    plus(f, abs(w) if plusn else w); break
            else: raise ValueError('cible inconnue ' + m)
    if s.get('asym'):
        R = np.random.RandomState(s['asym'])
        for n in sorted(os.listdir(MPFB + 'targets/asym')):
            n = n[:-len('.target.gz')]
            if n.startswith('asym-') and n.endswith('-l'):
                w = R.uniform(-1, 1) * s.get('fasym', .35); plus('asym/' + (n if w > 0 else n[:-1] + 'r'), abs(w))
    V *= .1
    k = np.unique(base()['F'][base()['G'] == 'body'])
    h = V[k, 1].max() - V[k, 1].min(); V *= s.get('taille', 1.72) / h
    V[:, 1] -= V[k, 1].min(); return V


# ---------------------------------------------------------------- squelette
@functools.lru_cache(None)
def squelette():
    R = json.load(open(MPFB + 'rigs/standard/rig.game_engine.json')); W = json.load(open(MPFB + 'rigs/standard/weights.game_engine.json'))['weights']
    R = R.get('bones', R); os_ = []
    def aj(n):
        if n in os_: return
        p = R[n].get('parent')
        if p: aj(p)
        os_.append(n)
    for n in R: aj(n)
    P = np.zeros((len(base()['V']), len(os_)), np.float32)
    for j, n in enumerate(os_):
        for i, w in W.get(n, []): P[i, j] = w
    s = P.sum(1, keepdims=True); P = np.where(s > 0, P / np.maximum(s, 1e-9), 0)
    return os_, [os_.index(R[n]['parent']) if R[n].get('parent') else -1 for n in os_], R, P


def _point(V, d):
    s = d['strategy']
    if s == 'CUBE':
        k = np.unique(base()['F'][base()['G'] == d['cube_name']]); return V[k].mean(0)
    if s == 'VERTEX': return V[d['vertex_index']]
    if s == 'MEAN': return V[d['vertex_indices']].mean(0)
    if s == 'XYZ': return np.array([V[d['vertex_indices'][i], i] for i in range(3)])
    raise ValueError(s)


def joints(V):
    n, _, R, _ = squelette(); return {b: (_point(V, R[b]['head']), _point(V, R[b]['tail'])) for b in n}


def unit(a): a = np.asarray(a, float); return a / np.linalg.norm(a)


def rot(axe, ang):
    x, y, z = unit(axe); c, s = np.cos(ang), np.sin(ang); C = 1 - c
    return np.array([[c + x * x * C, x * y * C - z * s, x * z * C + y * s], [y * x * C + z * s, c + y * y * C, y * z * C - x * s], [z * x * C - y * s, z * y * C + x * s, c + z * z * C]])


def vers(a, b):
    """Plus petite rotation qui amène la direction a sur b."""
    a, b = unit(a), unit(b); v = np.cross(a, b); s = np.linalg.norm(v)
    if s < 1e-8: return np.eye(3) if a @ b > 0 else rot(np.cross(a, [1, 0, 0]) if abs(a[0]) < .9 else np.cross(a, [0, 1, 0]), np.pi)
    return rot(v, np.arctan2(s, a @ b))


def repere(d, n):
    """Repère orthonormé : première colonne d, troisième colonne au plus près de n."""
    d = unit(d); n = unit(np.asarray(n, float) - d * (np.asarray(n, float) @ d)); return np.stack([d, np.cross(n, d), n], 1)


def pose(V, p):
    """Pose le corps. p : {'pelvis': (dy…), 'tourne': {os: matrice globale voulue relative au repos}, …} → (matrices 4×4 par os, sommets).

    p['os'] : {nom: R} rotation propre de l'os (dans le repère du monde au repos), appliquée après celle du parent.
    p['jambes'] : {'l'|'r': dict(haut=dir de la cuisse, bas=dir du tibia)} (x compté vers l'extérieur).
    p['bras'] : {'l'|'r': dict(haut=dir, avant=dir, main=dir, paume=dir, doigts=…)} directions voulues dans le monde.
    """
    n, par, _, W = squelette(); J = joints(V); G = {}
    tr = np.array(p.get('decale', (0, 0, 0)), float)
    for j, b in enumerate(n):
        P = G[n[par[j]]] if par[j] >= 0 else np.eye(4); h, t = J[b]; R = p.get('os', {}).get(b, np.eye(3)); c = b[-1]; a = p.get('bras', {}).get(c) if b[-2:] in ('_l', '_r') else None; q = b[:-2]; g = p.get('jambes', {}).get(c) if b[-2:] in ('_l', '_r') else None
        if g and q in ('thigh', 'calf'):          # jambes pliées : directions de la cuisse et du tibia ; la charnière du genou suit
            f = lambda k: np.array(g[k], float) * [1 if c == 'l' else -1, 1, 1]; d1, d2 = unit(f('haut')), unit(f('bas')); ch = np.cross(d1, d2); ch = unit(ch if np.linalg.norm(ch) > .02 else [1, 0, 0]); R = P[:3, :3].T @ repere(d1 if q == 'thigh' else d2, ch) @ repere(t - h, [1, 0, 0]).T
        if a:
            if q == 'upperarm': R = P[:3, :3].T @ vers(t - h, a['haut'])
            elif q == 'lowerarm':
                hb = J['hand_' + c][0]; ph = P[:3, :3] @ unit(hb - h); R = P[:3, :3].T @ vers(ph, a['avant']) @ P[:3, :3]
            elif q == 'hand':
                d0 = J['middle_01_' + c][0] - h; tr_ = J['index_01_' + c][0] - J['pinky_01_' + c][0]; n0 = np.cross(d0, tr_) * (1 if c == 'l' else -1)
                R = P[:3, :3].T @ repere(a['main'], a['paume']) @ repere(d0, n0).T
            elif q[:-3] in ('index', 'middle', 'ring', 'pinky', 'thumb'):
                f, k = q[:-3], int(q[-1]) - 1; H = J['hand_' + c][0]; d0 = J['middle_01_' + c][0] - H; tr_ = J['index_01_' + c][0] - J['pinky_01_' + c][0]; n0 = unit(np.cross(d0, tr_) * (1 if c == 'l' else -1))
                fl = a.get('doigts', {}).get(f, (12, 16, 10)); dirf = unit(t - h)
                if isinstance(fl[k], tuple):          # pouce refermé : direction de chaque phalange dans la main (doigts, vers l'index, hors de la paume)
                    t0 = np.cross(n0, unit(d0)); t0 = t0 * np.sign(t0 @ tr_); Gh = G['hand_' + c][:3, :3].T @ P[:3, :3]; q_ = vers(Gh @ dirf, unit(d0) * fl[k][0] + t0 * fl[k][1] + n0 * fl[k][2]); ro_ = np.radians(fl[k][3]) * (1 if c == 'l' else -1) if len(fl[k]) > 3 else 0
                    R = Gh.T @ rot(q_ @ Gh @ dirf, ro_) @ q_ @ Gh; L = np.eye(4); L[:3, :3] = R; L[:3, 3] = h - R @ h; G[b] = P @ L; continue
                axe = np.cross(dirf, n0)
                R = rot(axe, np.radians(fl[k]))
                if f == 'thumb' and k == 0 and len(fl) > 3: R = rot(d0, np.radians(fl[3]) * (1 if c == 'l' else -1)) @ R
                if f != 'thumb' and k == 0 and len(fl) > 3: R = rot(n0, np.radians(fl[3]) * (1 if c == 'l' else -1)) @ R
        L = np.eye(4); L[:3, :3] = R; L[:3, 3] = h - R @ h
        G[b] = P @ L
    M = np.stack([G[b] for b in n]); M[:, :3, 3] += tr
    H = np.concatenate([V, np.ones((len(V), 1))], 1); X = np.einsum('ij,jkl,il->ik', W, M, H)[:, :3]
    s = W.sum(1) < .5; X[s] = V[s] + tr
    return M, X


def resoudre(V, p):
    """Bras dont on donne le poignet : a['poignet'] = position voulue (repère final), a['coude'] = côté du coude. → directions du bras et de l'avant-bras."""
    n = squelette()[0]; J = joints(V); q = dict(p); q['bras'] = {c: dict(a) for c, a in p.get('bras', {}).items()}; neutre = {c: {**a, 'haut': a.get('haut', (0, -1, 0)), 'avant': a.get('avant', (0, -1, 0))} for c, a in q['bras'].items()}; M = pose(V, {**q, 'bras': neutre})[0]
    for c, a in q['bras'].items():
        if 'poignet' not in a: continue
        h, e, w = (J[b + c][0] for b in ('upperarm_', 'lowerarm_', 'hand_')); m = M[n.index('upperarm_' + c)]; S = m[:3, :3] @ h + m[:3, 3]; L1, L2 = np.linalg.norm(e - h), np.linalg.norm(w - e); W = np.array(a['poignet'], float); d = np.linalg.norm(W - S)
        if d > (L1 + L2) * .995: print('bras', c, 'trop loin de', round(d - L1 - L2, 3)); d = (L1 + L2) * .995
        x = unit(W - S); k = np.array(a.get('coude', ((.5 if c == 'l' else -.5), -.75, -.5)), float); k = unit(k - x * (k @ x)); u = (L1 ** 2 - L2 ** 2 + d ** 2) / (2 * d); E = S + x * u + k * np.sqrt(max(L1 ** 2 - u ** 2, 0)); W = S + x * d; a['haut'], a['avant'] = unit(E - S), unit(W - E)
    return q


@functools.lru_cache(None)
def yeux_ref():
    L = open(MH + 'eyes/high-poly/high-poly.mhclo').read().split('\n'); i = next(k for k, l in enumerate(L) if l.startswith('verts')); I, W, D = [], [], []; sc = {}
    for l in L[:i]:
        q = l.split()
        if q and q[0] in ('x_scale', 'y_scale', 'z_scale'): sc[q[0][0]] = (int(q[1]), int(q[2]), float(q[3]))
    for l in L[i + 1:]:
        q = l.split()
        if len(q) == 9: I.append([int(a) for a in q[:3]]); W.append([float(a) for a in q[3:6]]); D.append([float(a) for a in q[6:]])
        elif len(q) == 1 and q[0].isdigit(): I.append([int(q[0])] * 3); W.append([1, 0, 0]); D.append([0, 0, 0])
        elif q and I: break
    v, T, F, FT = [], [], [], []
    for l in open(MH + 'eyes/high-poly/high-poly.obj'):
        p = l.split()
        if not p: continue
        if p[0] == 'v': v.append([float(a) for a in p[1:4]])
        elif p[0] == 'vt': T.append([float(a) for a in p[1:3]])
        elif p[0] == 'f': q = [a.split('/') for a in p[1:]]; q = q + [q[2]] if len(q) == 3 else q; F.append([int(a[0]) - 1 for a in q]); FT.append([int(a[1]) - 1 for a in q])
    return np.array(I), np.array(W), np.array(D), sc, np.array(T), np.array(F), np.array(FT)


def yeux(V):
    """Globes oculaires ajustés au visage : sommets, uv, faces, faces uv."""
    I, W, D, sc, T, F, FT = yeux_ref(); k = np.array([abs(V[sc[a][0], i] - V[sc[a][1], i]) / sc[a][2] if a in sc else .1 for i, a in enumerate('xyz')])
    return (V[I] * W[:, :, None]).sum(1) + D * k, T, F, FT
