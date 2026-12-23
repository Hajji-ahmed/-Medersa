"""Tête, mains, pieds, yeux, dents et poils (barbe, sourcils, cils, cheveux en mèches) d'un personnage."""
import functools, numpy as np
import corps as C, peau as K

EXPR = {   # formes animées : mélanges d'expressions MakeHuman
    'cligne': {'eye-left-closure': 1, 'eye-right-closure': 1},
    'a': {'mouth-open': .62, 'mouth-part-later': .1},
    'o': {'mouth-open': .34, 'mouth-pursing': .55, 'mouth-protusion': .35},
    'i': {'mouth-open': .16, 'mouth-part-later': .45, 'mouth-retraction': .5},
    'm': {'mouth-compression': .75},
    'rit': {'mouth-corner-puller': .75, 'eye-left-slit': .25, 'eye-right-slit': .25},
    'sourcils': {'eyebrows-left-up': 1, 'eyebrows-right-up': 1, 'eyebrows-left-inner-up': .5, 'eyebrows-right-inner-up': .5},
}
MORPHS = list(EXPR)


@functools.lru_cache(None)
def topologie():
    """Îlots de la peau : faces de la tête, des mains, des pieds, de la bouche et des orbites."""
    B = C.base(); k = B['G'] == 'body'; F, FT = B['F'][k], B['FT'][k]; par = np.arange(len(B['T']))
    def f(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    for q in FT.tolist():
        for a in q[1:]: par[f(a)] = f(q[0])
    r = np.array([f(q[0]) for q in FT.tolist()]); u = B['T'][FT].mean(1); z = np.full(len(F), '', object); c = {}
    for i in np.unique(r):
        m = r == i; a, b = u[m].min(0), u[m].max(0); n = m.sum()
        z[m] = 'corps' if n > 3500 else 'tete' if n > 2500 else 'main' if n > 1300 else 'pied' if n > 800 else 'bouche' if n > 350 else 'orbite'
    return F, FT, z


def normales(V, F):
    n = np.zeros_like(V); a = np.cross(V[F[:, 2]] - V[F[:, 0]], V[F[:, 3 if F.shape[1] > 3 else 2]] - V[F[:, 1]]) if F.shape[1] > 3 else np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    for j in range(F.shape[1]): np.add.at(n, F[:, j], a)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)


def formes(p, V):
    """Déplacements (au repos, en mètres) de chaque expression."""
    e = C.base()['V']; k = .1 * p['taille'] / 1.7; R = {}
    for n, d in EXPR.items():
        D = np.zeros_like(V)
        for c, w in d.items(): i, x = C.cible('expression/units/caucasian/' + c); D[i] += x * w * k
        R[n] = D
    return R


def piece(V, N, D, F, FT, uvpx, W, taille=1024, garde=0):
    """Maillage triangulé, sommets dédoublés aux coutures de texture."""
    cle = np.stack([F.ravel(), FT.ravel()], 1); u, inv = np.unique(cle, axis=0, return_inverse=True); q = inv.reshape(F.shape); i = u[:, 0]
    T = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]) if F.shape[1] == 4 else q; T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
    return dict(P=V[i], N=N[i], U=np.stack([uvpx[u[:, 1], 0] / taille, 1 - uvpx[u[:, 1], 1] / taille], 1), F=T, W=W[i], G=np.full(len(i), garde), D={k: d[i] for k, d in D.items()})


def reunir(L):
    n = 0; F = []
    for a in L: F.append(a['F'] + n); n += len(a['P'])
    R = {k: np.concatenate([a[k] for a in L]) for k in L[0] if k not in ('F', 'D')}; R['F'] = np.concatenate(F); R['D'] = {k: np.concatenate([a['D'][k] for a in L]) for k in L[0]['D']}; return R


def peau(p, V, D):
    """Peau visible : visage et cou, mains et poignets, chevilles, intérieur de la bouche, dents, langue."""
    F, FT, z = topologie(); B = C.base(); T = B['T']; N = normales(V, F); W = C.squelette()[3]; J = C.joints(V); L = []; c = V[F].mean(1)
    lo = {s: J['hand_' + s][0] for s in 'lr'}; av = {s: C.unit(J['lowerarm_' + s][0] - J['hand_' + s][0]) for s in 'lr'}
    col = J['neck_01'][0][1] - p.get('col_bas', .10); hc = p.get('sous_coiffe')
    for zone in ('tete', 'corps', 'main', 'pied', 'bouche', 'orbite'):
        m = z == zone; px = K.uv_atlas(T, zone if zone != 'corps' else 'tete')
        if zone == 'corps':
            m &= (c[:, 1] > col) & (np.abs(c[:, 0]) < .17)          # haut du torse, sous le col : couleur du cou
            q = np.array([[480, 40], [520, 40], [520, 60], [480, 60]], float); px = np.tile(q.mean(0), (len(T), 1)) + (T - T.mean(0)) * [60, -60]
            for s in 'lr':
                k = (z == 'corps') & (((c - lo[s]) @ av[s]) < p.get('avant_bras', .13)) & (np.linalg.norm(c - lo[s], axis=1) < .35) & (c[:, 0] * (1 if s == 'l' else -1) > .3)
                if k.any(): L.append(piece(V, N, D, F[k], FT[k], K.uv_atlas(T, 'bras'), W))
            if not p.get('assis') or p.get('tibias'):          # bas des jambes, visibles sous la robe
                k = (z == 'corps') & (c[:, 1] < p.get('robe', {}).get('ourlet', .06) + .16)
                if k.any(): L.append(piece(V, N, D, F[k], FT[k], K.uv_atlas(T, 'jambe'), W))
        if zone == 'pied' and p.get('sans_pieds'): continue
        if zone == 'tete' and hc is not None: m &= ~hc(c)
        L.append(piece(V, N, D, F[m], FT[m], px, W, garde=1 if zone == 'bouche' else 3 if zone == 'pied' else 0))
    # dents et langue : les incisives du haut dépassent un peu sous la lèvre quand il parle ; la langue repose derrière celles du bas et suit la mâchoire
    V, D = V.copy(), {e: d.copy() for e, d in D.items()}; hau, ba, la = (np.unique(B['F'][B['G'] == 'helper-' + g]) for g in ('upper-teeth', 'lower-teeth', 'tongue'))
    k = np.intersect1d(np.unique(F[z == 'tete']), np.unique(F[z == 'bouche'])); yl = V[k[np.abs(V[k][:, 0]) < .006], 1].mean(); V[hau, 1] += yl - .0038 - V[hau, 1].min(); V[ba] += [0, yl - .0030 - V[ba, 1].max(), -.0008]; V[la] += [0, yl - .0050 - V[la, 1].max(), -.006]
    for e in D:
        q = np.polyfit(V[ba, 2], D[e][ba], 1); D[e][la] = V[la, 2:3] * q[0] + q[1]
    for g, (x, y, l, h) in {'helper-upper-teeth': (664, 668, 128, 26), 'helper-lower-teeth': (664, 698, 128, 26), 'helper-tongue': (800, 668, 60, 60)}.items():
        k = B['G'] == g; t = T[np.unique(B['FT'][k])]; a, b = t.min(0), t.max(0); px = np.stack([x + (T[:, 0] - a[0]) / (b[0] - a[0]) * l, y + h - (T[:, 1] - a[1]) / (b[1] - a[1]) * h], 1); L.append(piece(V, normales(V, B['F'][k]), D, B['F'][k], B['FT'][k], px, W, garde=2))
    return reunir(L)


def globes(V):
    """Yeux : partie avant des globes, centre de rotation ; image commune (iris au centre)."""
    Y, T, F, FT = C.yeux(V); par = np.arange(len(Y))
    def f(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    for q in F.tolist():
        for x in q[1:]: par[f(x)] = f(q[0])
    r = np.array([f(q[0]) for q in F.tolist()]); L = []; O = []
    for i in np.unique(r):
        m = r == i; u = T[np.unique(FT[m])]
        if np.ptp(u[:, 0]) < .3: continue          # cornée transparente : refaite à l'affichage
        k = np.unique(F[m]); X = Y[k]; s = 1 if X[:, 0].mean() > 0 else -1; q = m & (Y[F].mean(1)[:, 2] > X[:, 2].min() + .006); a, b = u.min(0), u.max(0); e = (T - a) / (b - a)
        A = np.c_[2 * X, np.ones(len(X))]; sol = np.linalg.lstsq(A, (X ** 2).sum(1), rcond=None)[0]; O.append((s, sol[:3], np.sqrt(sol[3] + sol[:3] @ sol[:3])))
        W = np.zeros((len(Y), 1), np.float32); x = piece(Y, normales(Y, F[m]), {}, F[q], FT[q], np.stack([e[:, 0], 1 - e[:, 1]], 1), W, 1); x['O'] = np.full(len(x['P']), s); L.append(x)
    return reunir(L), dict((s, (c, r)) for s, c, r in O)


# ---------------------------------------------------------------- poils
class Mailles:
    """Triangles du visage, avec leurs coordonnées dépliées (a, b)."""
    def __init__(s, V, D):
        F, FT, z = topologie(); m = z == 'tete'; q, t = F[m], FT[m]; s.T = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]); u = np.concatenate([t[:, [0, 1, 2]], t[:, [0, 2, 3]]]); T = C.base()['T']
        s.ab = np.stack([T[u][..., 0] * 2048 - 1290, (1 - T[u][..., 1]) * 2048 - 360], 2); s.V, s.D = V, D; s.N = normales(V, F); s.W = C.squelette()[3]; e1, e2 = V[s.T[:, 1]] - V[s.T[:, 0]], V[s.T[:, 2]] - V[s.T[:, 0]]; s.aire = np.linalg.norm(np.cross(e1, e2), axis=1) / 2
        d1, d2 = s.ab[:, 1] - s.ab[:, 0], s.ab[:, 2] - s.ab[:, 0]; det = d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]; det = np.where(np.abs(det) < 1e-9, 1e-9, det)
        s.da = (e1 * d2[:, 1:2] - e2 * d1[:, 1:2]) / det[:, None]; s.db = (e2 * d1[:, 0:1] - e1 * d2[:, 0:1]) / det[:, None]

    def semer(s, M, n, R):
        """n racines au hasard, selon la densité M (image 1400 × 758) et la surface réelle."""
        c = s.ab.mean(1); d = M[np.clip(c[:, 1].astype(int), 0, 1399), np.clip(c[:, 0].astype(int), 0, 757)] * s.aire; k = R.choice(len(d), n * 3, p=d / d.sum()); r = R.rand(len(k), 2); r[r.sum(1) > 1] = 1 - r[r.sum(1) > 1]; b = np.c_[1 - r.sum(1), r]
        ab = (s.ab[k] * b[..., None]).sum(1); g = M[np.clip(ab[:, 1].astype(int), 0, 1399), np.clip(ab[:, 0].astype(int), 0, 757)]; o = np.nonzero(R.rand(len(k)) < g / max(M.max(), 1e-6))[0][:n]; return k[o], b[o], ab[o]

    def lire(s, X, k, b): return (X[s.T[k]] * b[..., None]).sum(1)


def meches(R, P0, N0, F0, lon, larg, lever, courbe, chute, K_, col, teinte, roulis=35, fond=.55):
    """Mèches : bandes de K_ tronçons. P0 racines, N0 normales, F0 sens de pousse ; chute : part de la pesanteur ; col : colonne de l'image."""
    n = len(P0); u = lambda a: a / np.maximum(np.linalg.norm(a, axis=1, keepdims=True), 1e-9); F0 = u(F0 - N0 * (F0 * N0).sum(1, keepdims=True)); th = (np.radians(lever) * R.uniform(.6, 1.4, n))[:, None]; d = u(F0 * np.cos(th) + N0 * np.sin(th) + R.normal(0, .13, (n, 3)))
    B0 = u(np.cross(d, N0)); a = np.radians(R.normal(0, roulis, n))[:, None]; X = P0 - N0 * .0006; L, Q, U, G = [], [], [], []; flip = R.rand(n) < .5; g = np.array([0, -1, .12]); side = R.normal(0, 1, n)[:, None]
    for j in range(K_ + 1):
        t = j / K_; e = u(np.cross(d, N0)); w = u(e * np.cos(a) + np.cross(d, e) * np.sin(a)) * (larg * (1 - .25 * t))[:, None] / 2
        for s in (-1, 1): L.append(X + w * s); U.append(np.stack([(col + .5 + s * np.where(flip, -1, 1) * .46) / 8, np.full(n, 1 - (.02 + .96 * t))], 1)); Q.append(u(N0 * .85 + d * .3 + w / np.maximum(larg, 1e-6)[:, None] * s * .9)); G.append(teinte * (fond + (1 - fond) * t ** .7))
        X = X + d * (lon / K_)[:, None]; d = u(d - N0 * courbe[:, None] / K_ + g * chute[:, None] / K_ + B0 * side * .10 / K_)
    r = 2 * (K_ + 1); P = np.stack(L, 1).reshape(-1, 3); idx = np.arange(n)[:, None] * r; F = np.concatenate([np.stack([idx + 2 * j, idx + 2 * j + 1, idx + 2 * j + 3], 2).reshape(-1, 3) for j in range(K_)] + [np.stack([idx + 2 * j, idx + 2 * j + 3, idx + 2 * j + 2], 2).reshape(-1, 3) for j in range(K_)])
    return dict(P=P, N=np.stack(Q, 1).reshape(-1, 3), U=np.stack(U, 1).reshape(-1, 2), F=F, C=np.stack(G, 1).reshape(-1, 3)), r


def poils(p, V, D, coupe=None):
    """Toutes les mèches du personnage. coupe(P) : vrai là où une coiffe cache les cheveux."""
    A = Mailles(V, D); M = K.masques(); R = np.random.RandomState(p.get('asym', 1)); L = []

    def zone(masque, n, lon, larg, lever, courbe, chute, K_, cols, couleur, gris=0, sens=None, roulis=35, filtre=None, fond=.55, fins=None):
        k, b, ab = A.semer(masque, n, R); P0, N0 = A.lire(V, k, b), A.lire(A.N, k, b); a, t = ab[:, 0], np.abs(ab[:, 1] - K.MIL)
        if filtre is not None: o = filtre(a, t, P0); k, b, ab, P0, N0, a, t = (x[o] for x in (k, b, ab, P0, N0, a, t))
        n = len(k); N0 /= np.linalg.norm(N0, axis=1, keepdims=True); s = np.where(ab[:, 1] >= K.MIL, 1, -1); S = np.array([sens(x, y) for x, y in zip(a, t)]); F0 = A.da[k] * S[:, :1] + A.db[k] * (S[:, 1] * s)[:, None]; f = lambda x: x(a, t) if callable(x) else np.full(n, float(x))
        te = np.tile(K.coul(couleur), (n, 1)) * R.uniform(.7, 1.35, (n, 1)); gr = R.rand(n) < (gris(a, t) if callable(gris) else gris); fo = R.uniform(.35, 1, (gr.sum(), 1)) ** 1.2; te[gr] = te[gr] * (1 - fo) + K.coul('#A9A298') * R.uniform(.75, 1.1, (gr.sum(), 1)) * fo
        co = R.choice(cols, n); lo_, la_ = f(lon) * R.uniform(.65, 1.2, n), f(larg)
        if fins is not None: b_ = fins(a, t, masque[np.clip(ab[:, 1].astype(int), 0, 1399), np.clip(ab[:, 0].astype(int), 0, 757)] / masque.max()); co[b_] = R.choice([5, 6], b_.sum()); lo_ = np.where(b_, lo_ * .8, lo_); la_ = np.where(b_, la_ * .62, la_)          # au bord : poils clairsemés
        if fins is not None: su = (a < 562) & (t < 50); lo_ = np.where(su, np.minimum(lo_, ((558 - a) * .000626 + .0015) / np.maximum(S[:, 0] / np.maximum(np.linalg.norm(S, axis=1), 1e-6), .4)), lo_)          # moustache taillée au bord de la lèvre
        m, r = meches(R, P0, N0, F0, lo_, la_, f(lever), f(courbe), f(chute), K_, co, np.clip(te, 0, 1), roulis, fond)
        m['W'] = np.repeat(A.lire(A.W, k, b), r, 0); m['R'] = np.repeat(P0, r, 0); m['D'] = {e: np.repeat(A.lire(d, k, b), r, 0) for e, d in D.items()}; L.append(m)
    ba, so, ch = p.get('barbe'), p.get('sourcils', {}), p.get('cheveux', {})
    if ba:
        co, me, mo = ba['longueur']; q = ba.get('densite', 1)          # joues, menton, moustache
        lon = lambda a, t: np.where((a < 562) & (t < 78), mo, co + (me - co) * np.exp(-(t / 105) ** 2) * np.clip((a - 545) / 70, 0, 1)) * np.clip(1.15 - .55 * np.clip((470 - a) / 80, 0, 1), .4, 1.2)
        lev = lambda a, t: np.where((a < 562) & (t < 78), 26, ba.get('lever', 38)); lar = lambda a, t: np.where((a < 562) & (t < 78), .0062, ba.get('larg', .0095)); cb = lambda a, t: np.full(len(a), ba.get('courbe', .55)); chu = lambda a, t: np.where((a < 562) & (t < 78), .15, ba.get('chute', .35))
        if ba.get('n', 1500): zone(M['barbe'], int(ba.get('n', 1500) * q * 1.12), lon, lar, lev, cb, chu, ba.get('troncons', 2), [0, 1, 2, 3, 4], ba['couleur'], ba.get('gris', 0), K.sens_barbe, fond=ba.get('fond', .55), fins=lambda a, t, d: (d < .72) | ((a < 562) & (t < 80) & (R.rand(len(a)) < .7)))
    zone(M['sourcil'], int(130 * so.get('densite', 1)), .0066, .0034, 12, .35, 0, 2, [5, 6], so.get('couleur', '#1C130D'), so.get('gris', 0), K.sens_sourcil, 20)
    if ch.get('n', 900):
        zone(M['cheveux'], ch.get('n', 900) * 3, ch.get('longueur', .012), ch.get('larg', .0065), 16, .4, .1, 2, [0, 1, 2, 3, 4], ch.get('couleur', '#1C130D'), ch.get('gris', 0), lambda a, t: (.9, .25 if t < 300 else -.1), 25, filtre=(lambda a, t, P: ~coupe(P) & ~((a < 330) & (t < 100))) if coupe else None, fond=.85)
    L.append(cils(p, V, D, R)); return reunir(L)


def cils(p, V, D, R):
    """Cils plantés sur le bord des paupières (frontière entre la peau du visage et l'orbite)."""
    F, _, z = topologie(); bord = np.intersect1d(F[z == 'tete'], F[z == 'orbite']); J = C.joints(V) if False else None; W = C.squelette()[3]; L = []; O = globes(V)[1]
    for s in (1, -1):
        b = bord[V[bord, 0] * s > 0]; X = V[b]; c = O[s][0]; an = np.arctan2(X[:, 1] - X[:, 1].mean(), (X[:, 0] - X[:, 0].mean())); b = b[np.argsort(an)]; X = V[b]
        g, d = np.argmin(X[:, 0]), np.argmax(X[:, 0]); y = X[g, 1] + (X[d, 1] - X[g, 1]) * (X[:, 0] - X[g, 0]) / (X[d, 0] - X[g, 0])
        for haut, m, lon, nb in ((1, X[:, 1] > y + 1e-5, .0082, 26), (0, X[:, 1] < y - 1e-5, .0045, 15)):
            i = b[m]; i = i[np.argsort(V[i, 0])]; t = np.linspace(.04, .96, nb) * (len(i) - 1); j = np.minimum(t.astype(int), len(i) - 2); f = (t - j)[:, None]; le = lambda Z: Z[i[j]] * (1 - f) + Z[i[j + 1]] * f
            col = R.choice([7], nb); r = (np.linspace(-1, 1, nb) * s)

            def faire(Z):
                Q = le(Z); n = C_unit(Q - c); up = np.array([0, 1. if haut else -1., 0]); ou = np.stack([r * .55, np.zeros(nb), np.zeros(nb)], 1); d0 = C_unit(n * 1 + ou * .7 + up * (.12 if haut else .35)); d1 = C_unit(n * .55 + ou * .8 + up * (.95 if haut else .5)); w = C_unit(np.cross(d0, up)) * .0021; o = []
                for v, pos in ((0, Q), (.5, Q + d0 * lon * .5), (1, Q + d0 * lon * .5 + d1 * lon * .5)): o += [pos - w * (1 + .3 * v), pos + w * (1 + .3 * v)]
                return np.stack(o, 1).reshape(-1, 3)
            P = faire(V); U = np.tile(np.array([[(7 + .04) / 8, .98], [(7 + .96) / 8, .98], [(7 + .04) / 8, .5], [(7 + .96) / 8, .5], [(7 + .04) / 8, .02], [(7 + .96) / 8, .02]]), (nb, 1)); k = np.arange(nb)[:, None] * 6; T = np.concatenate([np.stack([k + 2 * q, k + 2 * q + 1, k + 2 * q + 3], 2).reshape(-1, 3) for q in (0, 1)] + [np.stack([k + 2 * q, k + 2 * q + 3, k + 2 * q + 2], 2).reshape(-1, 3) for q in (0, 1)])
            DD = {e: faire(V + D[e]) - P if e in ('cligne', 'rit') else np.repeat(le(D[e]), 6, 0) for e in D}; te = K.coul(p.get('sourcils', {}).get('couleur', '#120C08')) * .5
            L.append(dict(P=P, N=np.repeat(C_unit(le(V) - c), 6, 0), U=U, F=T, C=np.tile(te, (nb * 6, 1)), W=np.repeat(le(W), 6, 0), R=np.repeat(le(V), 6, 0), D=DD))
    return reunir(L)


def C_unit(a): return a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)


def image_poils(sortie, l=1024, h=512, S=4):
    """Image commune des mèches : 8 colonnes ; 0-4 barbe et cheveux, 5-6 sourcils, 7 cils. Gris : éclat du brin ; alpha : présence."""
    import cv2; from PIL import Image
    R = np.random.RandomState(7); A = np.zeros((h * S, l * S), np.uint8); G = np.zeros((h * S, l * S), np.uint8); w = l * S // 8
    for c in range(8):
        n = [46, 42, 38, 34, 28, 13, 10, 5][c]; ep = [2.0, 2.0, 2.0, 2.1, 2.1, 3.4, 3.6, 5.5][c]
        for i in range(n):
            x0 = R.uniform(.1, .9) if c != 7 else (i + .5) / n * .84 + .08; xm = .5 + (x0 - .5) * (R.uniform(.12, .75) if c < 5 else R.uniform(.55, 1.15) if c < 7 else 1.05) + R.normal(0, .05 if c < 7 else .02); b = R.normal(0, .06 if c < 7 else .03); fin = R.uniform(.45, 1) if c < 5 else R.uniform(.62, 1) if c < 7 else R.uniform(.8, 1); g = int(R.uniform(105, 255)); t = np.linspace(0, 1, 40)
            x = (c + np.clip(x0 + (xm - x0) * t ** 1.4 + b * np.sin(t * np.pi), .03, .97)) * w; y = t * fin * (h * S - 1)
            for j in range(39):
                e = max(1, ep * S * (1 - (t[j] ** 1.8) * .88) / 2); q = ((int(x[j] * 16), int(y[j] * 16)), (int(x[j + 1] * 16), int(y[j + 1] * 16))); cv2.line(A, *q, 255, max(1, round(e)), cv2.LINE_AA, 4); cv2.line(G, *q, int(g * (.8 + .2 * t[j])), max(1, round(e)), cv2.LINE_AA, 4)
    a = cv2.resize(A, (l, h), interpolation=cv2.INTER_AREA).astype(np.float32) / 255; g = cv2.resize(G, (l, h), interpolation=cv2.INTER_AREA).astype(np.float32) / 255; f = np.where(a > .02, g / np.maximum(a, .02), 0); k = (a > .02).astype(np.float32); s1, s2 = cv2.GaussianBlur(f * k, (0, 0), 5), cv2.GaussianBlur(k, (0, 0), 5); f = np.where(a > .02, f, s1 / np.maximum(s2, 1e-3)); f = np.clip(np.where(f < .05, .5, f), 0, 1); a = np.clip(a * 1.25, 0, 1)
    Image.fromarray(np.stack([(f * 255).astype(np.uint8)] * 3 + [(a * 255).astype(np.uint8)], 2), 'RGBA').save(sortie)


if __name__ == '__main__':
    import gens, time, sys
    t0 = time.time(); n = sys.argv[1]; p = gens.P[n]; V = C.forme(p); D = formes(p, V); a = peau(p, V, D); y, O = globes(V); h = poils(p, V, D); image_poils('poils.png'); print('peau', len(a['P']), len(a['F']), 'yeux', len(y['P']), len(y['F']), {k: (v[0].round(3).tolist(), round(v[1], 4)) for k, v in O.items()}, 'poils', len(h['P']), len(h['F']), round(time.time() - t0, 1), 's')
