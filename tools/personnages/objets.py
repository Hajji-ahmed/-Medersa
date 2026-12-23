"""Objets tenus ou posés : rouleau, bâton, livre, registre, marteau et carreau, quart de cercle, planchettes ; tablier de cuir."""
import numpy as np
import corps as C, tete as T, peau as K, paquet as Q
unit = T.C_unit


def cyl(a, b, r0, r1, n=16, bouts=True):
    a, b = np.array(a, float), np.array(b, float); d = C.unit(b - a); u = C.unit(np.cross(d, [0, 0, 1] if abs(d[2]) < .9 else [1, 0, 0])); v = np.cross(d, u); t = np.linspace(0, 2 * np.pi, n + 1); e = np.cos(t)[:, None] * u + np.sin(t)[:, None] * v; P = np.concatenate([a + e * r0, b + e * r1]); N = np.concatenate([e, e]); i = np.arange(n); F = np.concatenate([np.stack([i, i + 1, i + n + 2], 1), np.stack([i, i + n + 2, i + n + 1], 1)])
    if bouts:
        k = len(P); P = np.concatenate([P, a + e * r0, [a], b + e * r1, [b]]); N = np.concatenate([N, np.tile(-d, (n + 2, 1)), np.tile(d, (n + 2, 1))]); F = np.concatenate([F, np.stack([k + i, k + i + 1, np.full(n, k + n + 1)], 1), np.stack([k + n + 2 + i, k + n + 3 + i, np.full(n, k + 2 * n + 3)], 1)])
    import finitions as FI; return dict(P=P, N=N, U=np.zeros((len(P), 2)), F=FI.oriente(P, N, F))


def tube(X, r, n=14, pas=None):
    """Tige d'un seul tenant le long de la ligne X, rayon r par point ; bouts arrondis."""
    X = np.array(X, float); r = np.array(r, float); d0, d1 = C.unit(X[0] - X[1]), C.unit(X[-1] - X[-2]); X = np.concatenate([[X[0] + d0 * r[0] * .5, X[0] + d0 * r[0] * .38], X, [X[-1] + d1 * r[-1] * .38, X[-1] + d1 * r[-1] * .5]]); r = np.r_[1e-4, r[0] * .72, r, r[-1] * .72, 1e-4]
    t = np.gradient(X, axis=0); t = unit(t); u = C.unit(np.cross(t[len(t) // 2], [0, 0, 1] if abs(t[len(t) // 2][2]) < .9 else [1, 0, 0])); u = unit(u - t * (t @ u)[:, None]); v = np.cross(t, u); a = np.linspace(0, 2 * np.pi, n + 1); e = np.cos(a)[None, :, None] * u[:, None] + np.sin(a)[None, :, None] * v[:, None]; P = (X[:, None] + e * r[:, None, None]).reshape(-1, 3); m = len(X)
    i = (np.arange(m - 1)[:, None] * (n + 1) + np.arange(n)).ravel(); F = np.concatenate([np.stack([i, i + 1, i + n + 2], 1), np.stack([i, i + n + 2, i + n + 1], 1)]); N = e.reshape(-1, 3).copy(); N[:n + 1] = d0; N[-n - 1:] = d1; import finitions as FI; F = FI.oriente(P, N, F); return dict(P=P, N=N, U=np.zeros((len(P), 2)), F=F, T=np.repeat(np.linspace(0, 1, m), n + 1), Q=np.tile(a, m))


def bois(m, c, graine=0, long_=1.7):
    """Bois : veines claires et sombres le long de la tige, quelques nœuds."""
    R = np.random.RandomState(graine); t, a = m.pop('T'), m.pop('Q'); g = 1 + .10 * np.sin(3 * a + 5 * np.sin(t * 7)) + .07 * np.sin(5 * a - 9 * t) + .05 * np.sin(t * long_ * 31 + 2 * a)
    for _ in range(5): t0, a0 = R.uniform(.05, .95), R.uniform(0, 2 * np.pi); g -= .28 * np.exp(-((t - t0) * long_ / .018) ** 2 - ((np.angle(np.exp(1j * (a - a0)))) / .6) ** 2)
    m['C'] = np.clip(np.tile(K.coul(c), (len(t), 1)) * g[:, None], 0, 1); return m


def plaque(contour, R, c, ep, ar=.0015):
    """Plaque d'épaisseur ep : contour (x, y) dans le plan, R colonnes = axes x, y, normale. Bords adoucis."""
    k = np.array(contour, float); n = len(k); m = k.mean(0); s = (k - m) * (1 - ar / np.linalg.norm(k - m, axis=1, keepdims=True)) + m; t = np.roll(k, -1, 0) - np.roll(k, 1, 0); e = unit(np.stack([t[:, 1], -t[:, 0]], 1)); e = e * np.sign(((k - m) * e).sum(1, keepdims=True).mean() + 1e-9); P, N, F = [], [], []; tri = triangule(s)
    for sg in (1, -1): b = sum(len(x) for x in P); P.append(np.c_[s, np.full(n, sg * ep / 2)]); N.append(np.tile([0, 0, sg], (n, 1))); F.append(tri + b)
    b = sum(len(x) for x in P); P += [np.c_[k, np.full(n, ep / 2 - ar)], np.c_[k, np.full(n, -ep / 2 + ar)]]; N += [unit(np.c_[e, np.full(n, .35)]), unit(np.c_[e, np.full(n, -.35)])]; i = np.arange(n); j = np.roll(i, -1)
    for a, c_ in ((0, b), (b, b + n), (b + n, n)): F += [np.stack([a + i, a + j, c_ + j], 1), np.stack([a + i, c_ + j, c_ + i], 1)]
    P = np.concatenate(P); N = np.concatenate(N).astype(float); F = np.concatenate(F); L = P.copy(); P = P @ np.array(R).T + c; N = N @ np.array(R).T; import finitions as FI; return dict(P=P, N=N, U=L[:, :2].copy(), F=FI.oriente(P, N, F))


def triangule(s):
    import bpy; from mathutils import Vector; from mathutils.geometry import tessellate_polygon
    return np.array(tessellate_polygon([[Vector((a, b, 0)) for a, b in s]]))


def rect(l, h, r=.004, n=3):
    P = []
    for cx, cy, a0 in ((l / 2 - r, h / 2 - r, 0), (-l / 2 + r, h / 2 - r, 90), (-l / 2 + r, -h / 2 + r, 180), (l / 2 - r, -h / 2 + r, 270)): P += [(cx + r * np.cos(np.radians(a0 + 90 * i / n)), cy + r * np.sin(np.radians(a0 + 90 * i / n))) for i in range(n + 1)]
    return P


def teint(m, c, alea=0): C_ = np.tile(K.coul(c), (len(m['P']), 1)); m['C'] = np.clip(C_ * (1 + alea * np.random.RandomState(1).normal(0, 1, (len(C_), 1))), 0, 1); return m


def axes(n, haut):
    """Repère d'un objet : normale n, direction « haut » dans le plan → colonnes x, y, n."""
    n = C.unit(n); y = np.array(haut, float); y = C.unit(y - n * (y @ n)); return np.stack([np.cross(y, n), y, n], 1)


def metal(m): return dict(m, metal=True)


def paume(M, J, n, c):
    """Centre de la paume et repère de la main posée : direction des doigts, normale de la paume, travers."""
    h = M[n.index('hand_' + c)]; f = lambda b: h[:3, :3] @ J[b + '_' + c][0] + h[:3, 3]; H, m, i, p = f('hand'), f('middle_01'), f('index_01'), f('pinky_01'); d = C.unit(m - H); t = C.unit(i - p); k = C.unit(np.cross(d, t)) * (1 if c == 'l' else -1); return H, m, d, k, t


def ecrit_uv(U, l, h, col):
    """Coordonnées dans l'image des écrits : trois colonnes (planchette, page de droite, page de gauche)."""
    return np.stack([(col + .015 + .97 * np.clip(U[:, 0] / l + .5, 0, 1)) / 3, 1 - 372 / 512 * np.clip(.5 - U[:, 1] / h, 0, 1)], 1)


def planche(c, R, g):
    """Planchette de l'élève (louh) : bois blanchi à l'argile, lignes d'encre brune, poignée en haut."""
    l, h = .235, .33; ct = rect(l, h, .012, 4); m = teint(plaque(ct, R, c, .011), '#C9B48E'); L = [m]; po = plaque([(-.035, 0), (.035, 0), (.030, .032), (.016, .050), (-.016, .050), (-.030, .032)], R, c + R[:, 1] * (h / 2 - .002), .010); L.append(teint(po, '#8A6A44'))
    a = teint(plaque(rect(l * .92, h * .92, .008, 3), R, c + R[:, 2] * .0052, .0016), '#DDD2B8'); a['U'] = ecrit_uv(a['U'], l * .92, h * .92, 0); a['texte'] = True; L.append(a)
    return L


def livre(c, R, l, h, ep, ouvert, g):
    """Livre : couverture de cuir, tranches de papier ; ouvert = angle de chaque côté (degrés), 0 = fermé."""
    L = []
    if not ouvert:
        L.append(teint(plaque(rect(l, h, .003, 2), R, c + R[:, 2] * (ep / 2 - .002), .004), '#5E2F1E')); L.append(teint(plaque(rect(l, h, .003, 2), R, c - R[:, 2] * (ep / 2 - .002), .004), '#5E2F1E')); L.append(teint(plaque(rect(l - .012, h - .010, .002, 1), R, c + R[:, 0] * .003, ep - .007), '#D8C8A4')); L.append(teint(plaque(rect(.006, h, .002, 1), R, c - R[:, 0] * (l / 2 - .002), ep), '#54281A'))
        for a, b in ((l * .74, h * .80), (l * .66, h * .72)): L += cadre(c + R[:, 2] * (ep / 2 + .0004), R, a, b, '#B08A3E')
        L.append(teint(plaque([(.030 * np.cos(t) * (1 + .22 * np.cos(8 * t)), .038 * np.sin(t) * (1 + .22 * np.cos(8 * t))) for t in np.linspace(0, 2 * np.pi, 49)[:-1]], R, c + R[:, 2] * (ep / 2 + .0004), .0012, .0004), '#B08A3E')); return L
    for s in (1, -1):
        a = np.radians(ouvert) * s; X = R[:, 0] * np.cos(a) * s + R[:, 2] * abs(np.sin(a)); N_ = C.unit(np.cross(X, R[:, 1])) * s; N_ = N_ if N_ @ R[:, 2] > 0 else -N_; q = np.stack([X * s, R[:, 1], N_], 1); m = c + X * l / 2
        L.append(teint(plaque(rect(l + .006, h + .010, .003, 2), q, m - N_ * ep * .62, .004), '#5E2F1E')); b_ = teint(plaque(rect(l, h, .002, 1), q, m, ep), '#E4D7B8'); b_['U'] = ecrit_uv(b_['U'], l, h, 1 if s > 0 else 2); b_['texte'] = True; L.append(b_)
    return L


def cadre(c, R, l, h, col, e=.0022):
    return [teint(plaque(rect(l, e, .0005, 1), R, c + R[:, 1] * s * h / 2, .0008, .0003), col) for s in (1, -1)] + [teint(plaque(rect(e, h, .0005, 1), R, c + R[:, 0] * s * l / 2, .0008, .0003), col) for s in (1, -1)]


def quart(c, R, r):
    """Quart de cercle de laiton : bord gradué, fil à plomb."""
    t = np.linspace(0, np.pi / 2, 19); L = [teint(plaque([(0, 0)] + [(r * np.cos(a), r * np.sin(a)) for a in t], R, c, .0035, .0008), '#D2A24A')]
    for q, w, k in ((.90, .0014, '#6E4E1C'), (.80, .0012, '#6E4E1C'), (.55, .001, '#6E5020'), (.34, .001, '#6E5020')):
        L.append(teint(plaque([(r * q * np.cos(a), r * q * np.sin(a)) for a in t] + [((r * q - w) * np.cos(a), (r * q - w) * np.sin(a)) for a in t[::-1]], R, c + R[:, 2] * .0019, .0004, .0001), k))
    for i in range(1, 18): a = np.pi / 2 * i / 18; e = np.array([np.cos(a), np.sin(a)]); f = np.array([-e[1], e[0]]) * .0005; u = .82 if i % 3 else .74; L.append(teint(plaque([e * r * u - f, e * r * .90 - f, e * r * .90 + f, e * r * u + f], R, c + R[:, 2] * .0019, .0004, .0001), '#6E4E1C'))
    return L


def tablier(p, X, F, haut, bas, axe_z, couleur):
    """Tablier de cuir posé sur la robe : on suit le volume de l'étoffe sans entrer dans ses plis."""
    import bpy; from mathutils import Vector; from mathutils.bvhtree import BVHTree; from scipy.ndimage import gaussian_filter as gf, maximum_filter as mf; import finitions as FI
    arb = BVHTree.FromPolygons([Vector(v) for v in X], F.tolist()); na, ny = 61, 45; an = np.radians(np.linspace(-100, 100, na)); ys = np.linspace(bas, haut, ny); R = np.full((ny, na), np.nan)
    for i, y in enumerate(ys):
        for j, a in enumerate(an): d = Vector((np.sin(a), 0, np.cos(a))); h = arb.ray_cast(Vector((0, y, axe_z)) + d * .5, -d, .5); R[i, j] = .5 - h[3] if h[0] is not None else np.nan
    for i in range(ny): k = np.isnan(R[i]); R[i, k] = np.interp(an[k], an[~k], R[i, ~k]) if (~k).any() else .16
    R = mf(R, (7, 7)); R = gf(R, (2.6, 2.4), mode='nearest')
    for i in range(ny - 2, -1, -1): R[i] = np.maximum(R[i], R[i + 1] - .006 * (ys[1] - ys[0]) / .015)          # le cuir ne rentre pas sous la taille
    R += .006; lar = np.interp(ys, [bas, bas + .25, haut - .30, haut - .16, haut], [.27, .285, .285, .15, .125]); u = np.linspace(-1, 1, 33); P = np.zeros((ny, 33, 3))
    for i, y in enumerate(ys):
        s = np.r_[0, np.cumsum(np.hypot(np.diff(np.sin(an) * R[i]), np.diff(np.cos(an) * R[i])))]; s -= np.interp(0, an, s); a = np.interp(u * lar[i], s, an); r = np.interp(a, an, R[i]); P[i] = np.stack([np.sin(a) * r, np.full(33, y), axe_z + np.cos(a) * r], 1)
    P[:6, :, 1] += (np.linspace(1, 0, 6) ** 2)[:, None] * .02 * (u ** 4); i = np.arange(ny - 1)[:, None] * 33 + np.arange(32); f = np.concatenate([np.stack([i, i + 1, i + 34], 2).reshape(-1, 3), np.stack([i, i + 34, i + 33], 2).reshape(-1, 3)]); X_ = P.reshape(-1, 3); N = T.normales(X_, f); s = (N * (X_ - [0, 0, axe_z]) * [1, 0, 1]).sum() < 0; f = f[:, ::-1] if s else f; N = -N if s else N; Uv = np.stack(np.broadcast_arrays(u[None] * lar[:, None], ys[:, None]), 2).reshape(-1, 2); q = FI.ourlets(X_, N, Uv, f, .004, .010); m = teint(dict(P=q[0], N=q[1], U=q[2], F=q[3]), couleur); r = np.random.RandomState(3); g = gf(r.randn(ny, 33), 2.5, mode='nearest'); g /= g.std(); m['C'][:len(X_)] *= (1 + .07 * g.ravel())[:, None]; L = [m]
    # liens : autour du cou et de la taille
    def tour(y0, y1, a0, a1, n=70):
        Q_ = []
        for t in np.linspace(0, 1, n): a = a0 + (a1 - a0) * t; y = y0 + (y1 - y0) * np.sin(np.pi * t); d = Vector((np.sin(a), 0, np.cos(a))); h = arb.ray_cast(Vector((0, y, axe_z)) + d * .45, -d, .45); r = .45 - h[3] if h[0] is not None else .16; Q_.append((min(r, .21), y, a))
        q = np.array(Q_); q[:, 0] = gf(q[:, 0], 2); return np.stack([np.sin(q[:, 2]) * (q[:, 0] + .003), q[:, 1], axe_z + np.cos(q[:, 2]) * (q[:, 0] + .003)], 1)
    yt = haut - .27; it = np.argmin(abs(ys - yt)); aa = np.arctan2(P[it, -1, 0], P[it, -1, 2] - axe_z); q = tour(yt, yt - .01, aa, 2 * np.pi - aa); n_ = unit((q - [0, 0, axe_z]) * [1, 0, 1]); L.append(teint(FI.cordon(q, n_, .012, .003, nu=6), '#4A3220'))
    from scipy.interpolate import RegularGridInterpolator as RGI
    S = np.stack([np.r_[0, np.cumsum(np.hypot(np.diff(np.sin(an) * R[i]), np.diff(np.cos(an) * R[i])))] for i in range(ny)]); S -= np.stack([np.interp(0, an, x) for x in S])[:, None]; fr, fs = RGI((ys, an), R, bounds_error=False, fill_value=None), RGI((ys, an), S, bounds_error=False, fill_value=None)

    def presse(X):
        """La robe passe sous le tablier : les plis qui le traverseraient sont aplatis."""
        a, r = np.arctan2(X[:, 0], X[:, 2] - axe_z), np.hypot(X[:, 0], X[:, 2] - axe_z); q = np.c_[np.clip(X[:, 1], bas, haut), np.clip(a, an[0], an[-1])]; R0, s = fr(q), np.abs(fs(q)); k = (np.abs(a) < an[-1]) & (X[:, 1] > bas - .004) & (X[:, 1] < haut + .006) & (s < np.interp(X[:, 1], ys, lar) + .004) & (r > R0 - .007) & (r < R0 + .085)
        X = X.copy(); n = R0 - .007; X[k, 0] = np.sin(a[k]) * n[k]; X[k, 2] = axe_z + np.cos(a[k]) * n[k]; return X
    return L, presse


def carreau(c, R, b, os_):
    """Étoile de zellige à huit branches : terre cuite taillée, émail vert à éclats."""
    e = [((.0265 if i % 2 else .036) * np.cos(np.pi * i / 8), (.0265 if i % 2 else .036) * np.sin(np.pi * i / 8)) for i in range(16)]; z = np.array(e) * .965
    return [os_(teint(plaque([(x * .93, y * .93) for x, y in e], R, c, .011, .0012), '#B98A62'), b), os_(teint(plaque(z, R, c + R[:, 2] * .0058, .0022, .0007), '#1F7A55'), b)]


def objets(p, X, M, J, n, robe=None):
    """Objets du personnage, attachés à la main qui les tient (ou posés : os du bassin)."""
    import finitions as FI
    o = p.get('objet'); os_ = lambda m, b: dict(m, W=np.tile(np.eye(len(Q.OS), dtype=np.float32)[Q.OS.index(b)], (len(m['P']), 1)), D={}); L = []
    if o == 'rouleau':
        H, m, d, k, t = paume(M, J, n, 'r'); c = m + k * .026 - d * .006; a, b = c - t * .15, c + t * .13; L = [teint(cyl(a, b, .0155, .0155, 20), '#D9C7A0'), teint(cyl(a - t * .0004, a - t * .001, .009, .009, 14), '#8F7A52'), teint(cyl(c + t * .055, c + t * .063, .0163, .0163, 20, False), '#7A2B20')]; L = [os_(q, 'hand_r') for q in L]
    if o == 'baton':
        H, m, d, k, t = paume(M, J, n, 'r'); c = m + k * .027 - d * .014; h = 1.74; b = np.array([c[0] - .015, .0, c[2] + .05]); e = C.unit(c - b); r = np.random.RandomState(2); s = np.linspace(0, h, 34); x = np.convolve(np.pad(r.normal(0, .010, 34), 4, 'edge'), np.ones(9) / 9, 'valid'); y = np.convolve(np.pad(r.normal(0, .010, 34), 4, 'edge'), np.ones(9) / 9, 'valid'); w = 1 - np.exp(-((s - np.linalg.norm(c - b)) / .12) ** 2); q = b + e * s[:, None] + np.c_[x * w, 0 * x, y * w]; ra = np.linspace(.0128, .0160, 34) * (1 + r.normal(0, .025, 34)); L = [os_(bois(tube(q, ra, 14), '#6E5033', 4, h), 'hand_r')]
    if o == 'marteau':
        H, m, d, k, t = paume(M, J, n, 'r'); c = m + k * .026 - d * .014; b = c + t * .150; s = np.linspace(0, 1, 16)[:, None]; L = [bois(tube((c - t * .085) * (1 - s) + b * s, .0104 + .0016 * np.cos(np.linspace(0, 1, 16) * 6) , 14), '#8A6238', 2, .24)]; a0, a1 = b - d * .075, b + d * .065; L += [metal(teint(cyl(b - d * .022, b + d * .022, .0165, .0165, 10), '#8A8782')), metal(teint(cyl(b + d * .022, a1, .0150, .0040, 10), '#9A9792')), metal(teint(cyl(b - d * .022, a0, .0150, .0040, 10), '#9A9792'))]; L = [os_(x, 'hand_r') for x in L]
        H, m, d, k, t = paume(M, J, n, 'l'); R = axes(k, d); e = [((.030 if i % 2 else .041) * np.cos(np.pi * i / 8), (.030 if i % 2 else .041) * np.sin(np.pi * i / 8)) for i in range(16)]; L += carreau(m + d * .012 + k * .021, R, 'hand_l', os_)
    if o == 'livre': n_ = C.unit([0, .80, -.60]); R = axes(n_, [0, .6, .8]); L = [os_(x, 'spine_02') for x in livre(np.array([0, .325, .315]), R, .155, .225, .022, 14, 4)]
    if o == 'registre': n_ = C.unit([0, .92, -.38]); R = axes(n_, [0, .38, .92]); L = [os_(x, 'spine_03') for x in livre(np.array([0, 1.108, .325]), R, .20, .285, .042, 0, 4)]
    if o == 'quart': H, m, d, k, t = paume(M, J, n, 'l'); n_ = C.unit([.30, .10, -1]); R = axes(n_, [0, 1, .1]); c = m + k * .020 - R[:, 0] * .030 - R[:, 1] * .035; L = [os_(metal(x), 'hand_l') for x in quart(c, R, .165)]; a = c + R[:, 2] * .004; L += [os_(teint(cyl(a, a - np.array([0, .10, 0]), .0006, .0006, 5, False), '#E4DAC2'), 'hand_l'), os_(metal(teint(FI.boule(a - np.array([0, .104, 0]), .006), '#B08A3E')), 'hand_l')]
    if o == 'planche':
        n_ = C.unit([0, .62, -.78]); R = axes(n_, [0, .78, .62]); g = p['asym']; L = [os_(x, 'spine_03') for x in planche(np.array([0, .352, .345]), R, g)]
        if g == 83:          # calame : tenu entre le pouce et l'index, la pointe s'arrête sur la planchette
            bout = lambda b: (M[n.index(b)] @ np.r_[J[b][1], 1])[:3]; a = (bout('thumb_03_r') + bout('index_03_r')) / 2; b = R @ C.unit([-.30, -.55, -.78]); q = a + b * (((np.array([0, .352, .345]) + n_ * .0062 - a) @ n_) / (b @ n_)); L.append(os_(teint(cyl(q, q - b * .16, .0011, .0036, 8), '#B08D50'), 'hand_r'))
    return L
