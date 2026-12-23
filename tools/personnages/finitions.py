"""Finitions : étoffe affinée, ourlets, galon et boutons de passementerie, chemise de dessous, babouches, objets, lumière du jour masquée."""
import bpy, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import corps as C, tete as T, etoffe as E, peau as K
unit = T.C_unit


def lire(e):
    """Sommets, triangles et coordonnées de texture d'un maillage Blender."""
    V = np.zeros(len(e.vertices) * 3); e.vertices.foreach_get('co', V); q = np.zeros(len(e.loop_triangles) * 3, int); e.loop_triangles.foreach_get('vertices', q); l = np.zeros(len(e.loops), int); e.loops.foreach_get('vertex_index', l); w = np.zeros(len(e.loops) * 2, np.float32); e.uv_layers[0].data.foreach_get('uv', w); W = np.zeros((len(e.vertices), 2)); W[l] = w.reshape(-1, 2); return V.reshape(-1, 3), q.reshape(-1, 3), W


def relire(P, V, F, U):
    """Coordonnées de texture au point le plus proche d'un maillage plus fin."""
    a = BVHTree.FromPolygons([Vector(v) for v in V], F.tolist()); R = np.zeros((len(P), 2))
    for i, q in enumerate(P):
        c, _, k, _ = a.find_nearest(Vector(q)); A, B, C_ = V[F[k]]; v0, v1, v2 = B - A, C_ - A, np.array(c) - A; d00, d01, d11, d20, d21 = v0 @ v0, v0 @ v1, v1 @ v1, v2 @ v0, v2 @ v1; dt = max(d00 * d11 - d01 * d01, 1e-18); v = (d11 * d20 - d01 * d21) / dt; w = (d00 * d21 - d01 * d20) / dt; R[i] = U[F[k][0]] * (1 - v - w) + U[F[k][1]] * v + U[F[k][2]] * w
    return R


def affiner(P, F, U, cible, niveau=1, lisse=0):
    """Subdivise l'étoffe simulée puis la simplifie là où elle est plate ; garde les coordonnées du patron."""
    o = E.objet('fin', P, F); uv = o.data.uv_layers.new(name='uv').data; k = np.zeros(len(o.data.loops), int); o.data.loops.foreach_get('vertex_index', k); uv.foreach_set('uv', U[k].astype(np.float32).ravel()); bpy.context.view_layer.objects.active = o; o.select_set(True)
    if niveau: m = o.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = niveau
    if lisse: m = o.modifiers.new('l', 'SMOOTH'); m.iterations = lisse; m.factor = .4
    n = len(F) * 4 ** niveau
    if cible < n: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = cible / n; m.use_collapse_triangulate = True
    fin = None
    if cible < n: m.show_viewport = False; h = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); h.calc_loop_triangles(); fin = lire(h); m.show_viewport = True; o.data.update_tag(); bpy.context.view_layer.update()
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); V = np.zeros(len(e.vertices) * 3); e.vertices.foreach_get('co', V); V = V.reshape(-1, 3); q = np.zeros(len(e.loop_triangles) * 3, int); e.loop_triangles.foreach_get('vertices', q); l = np.zeros(len(e.loops), int); e.loops.foreach_get('vertex_index', l); w = np.zeros(len(e.loops) * 2, np.float32); e.uv_layers[0].data.foreach_get('uv', w); W = np.zeros((len(V), 2)); W[l] = w.reshape(-1, 2)
    if fin is not None: W = relire(V, *fin)
    bpy.data.objects.remove(o); X = np.stack([V[:, 0], V[:, 2], -V[:, 1]], 1); q = q.reshape(-1, 3); return X, q, W


def redresser(P, F):
    """Triangles retournés par la simplification : remis dans le sens de leurs voisins."""
    for _ in range(3):
        N = T.normales(P, F); k = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); s = (unit(k) * unit(N[F].sum(1))).sum(1) < -.15
        if not s.any(): break
        F = F.copy(); F[s] = F[s][:, ::-1]
    return F


def boucles(F):
    """Boucles de bord orientées comme les triangles (l'étoffe est à gauche)."""
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); s = set(map(tuple, e.tolist())); A = {a: b for a, b in s if (b, a) not in s}; L = []; vu = set()
    for a in A:
        if a in vu: continue
        l = []
        while a in A and a not in vu: vu.add(a); l.append(a); a = A[a]
        if len(l) > 5: L.append(np.array(l))
    return L


def bords_lisses(P, F, n=6, bas=None):
    """Adoucit les lignes de bord sans toucher au reste. bas : force pour l'ourlet et les manches, quand l'encolure (le bord le plus haut) garde n."""
    P = P.copy(); L = boucles(F); haut = max(range(len(L)), key=lambda i: P[L[i]][:, 1].mean())
    for i, l in enumerate(L):
        X = P[l]
        for _ in range(n if i == haut or bas is None else bas): X = .5 * X + .25 * (np.roll(X, 1, 0) + np.roll(X, -1, 0))
        P[l] = X
    return P


def coutures_lisses(P, F, cote, n=10):
    """Redresse les coutures (épaules, manches, côtés), que la simulation laisse en petites dents : chaque point va vers ses voisins de couture."""
    dos = (cote[F] == 1).any(1); e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); d = np.tile(dos, 3); e = np.sort(e, 1); o = np.lexsort((e[:, 1], e[:, 0])); e, d = e[o], d[o]
    k = np.nonzero((e[1:] == e[:-1]).all(1) & (d[1:] != d[:-1]))[0]; V = {}
    for a, b in e[k].tolist(): V.setdefault(a, []).append(b); V.setdefault(b, []).append(a)
    i = np.array([a for a in V if len(V[a]) == 2]); v = np.array([V[a] for a in i]); P = P.copy()
    for _ in range(n): P[i] = .5 * P[i] + .25 * (P[v[:, 0]] + P[v[:, 1]])
    return P


def rentrer(X, arb, NF, ep):
    """Ramène sous l'étoffe les points du repli qui la perceraient."""
    X = X.copy()
    for i, x in enumerate(X):
        c, _, k, _ = arb.find_nearest(Vector(x)); s = (x - np.array(c)) @ NF[k]
        if s > -ep * .7: X[i] = np.array(c) - NF[k] * ep
    return X


def ourlets(P, N, U, F, ep=.0032, larg=.009):
    """Bords repliés : l'étoffe a une épaisseur."""
    PP, NN, UU, FF = [P], [N], [U], [F]; n = len(P); som = np.zeros_like(P); c = P[F].mean(1); np.add.at(som, F.ravel(), np.repeat(c, 3, 0)); nb = np.bincount(F.ravel(), minlength=len(P))[:, None]; dedans = som / np.maximum(nb, 1) - P; su = np.zeros_like(U); np.add.at(su, F.ravel(), np.repeat(U[F].mean(1), 3, 0)); cu = su / np.maximum(nb, 1); arb = BVHTree.FromPolygons([Vector(v) for v in P], F.tolist()); NF = unit(N[F].sum(1))
    for l in boucles(F):
        X, n0 = P[l], N[l]; t = unit(np.roll(X, -1, 0) - np.roll(X, 1, 0)); i = np.cross(n0, t); i *= np.sign((i * dedans[l]).sum(1, keepdims=True) + 1e-9); i = unit(i); m = len(l)
        R = [X + n0 * .0004 - i * .0006, X - n0 * ep * .5 - i * .0018, X - n0 * ep + i * .0005, X - n0 * (ep * 1.1 + larg * .22) + i * larg]; Q = [unit(n0 - i * .5), -i, unit(-n0 - i * .3), -n0]
        # dans le patron, l'ourlet continue l'étoffe vers l'intérieur : sans cela, la trame y serait étirée en zébrures
        u = U[l]; du = np.roll(u, -1, 0) - np.roll(u, 1, 0); iu = np.stack([-du[:, 1], du[:, 0]], 1); iu *= np.sign((iu * (cu[l] - u)).sum(1, keepdims=True) + 1e-9); iu /= np.maximum(np.linalg.norm(iu, axis=1, keepdims=True), 1e-9)
        for a, e in ((2, ep * .8), (3, ep)):
            for _ in range(3): Y = rentrer(R[a], arb, NF, e); R[a] = .4 * Y + .3 * (np.roll(Y, 1, 0) + np.roll(Y, -1, 0))
            R[a] = rentrer(R[a], arb, NF, e * .6)
        for r, q, e in zip(R, Q, (.0006, .0024, .0045, .0045 + larg)): PP.append(r); NN.append(q); UU.append(u + iu * e)
        j = np.arange(m); k = np.roll(j, -1)
        for a in range(3): b, d = n + a * m, n + (a + 1) * m; FF += [np.stack([b + k, b + j, d + j], 1), np.stack([b + k, d + j, d + k], 1)]
        n += 4 * m
    return np.concatenate(PP), np.concatenate(NN), np.concatenate(UU), np.concatenate(FF)


def raccord(P, F, U, v0, col):
    """Bande cachée entre le bas de la capuche (ligne v0 du patron) et l'encolure de la robe (ligne col) : aucun jour entre les deux."""
    l = np.array(max(boucles(F), key=len)); k = np.abs(U[l][:, 1] - v0) < 1e-3; s = np.nonzero(k & ~np.roll(k, 1))[0]; s = max(s, key=lambda i: np.argmin(np.r_[np.roll(k, -i), False])); l = np.roll(l, -s); l = l[:np.argmin(np.r_[np.roll(k, -s), False])]
    c = col.mean(0); an = lambda X: np.arctan2(X[:, 0] - c[0], X[:, 2] - c[2]); o = np.argsort(an(col)); a, q = an(col)[o], col[o]; w = an(P[l]); B = np.stack([np.interp(w, np.r_[a - 2 * np.pi, a, a + 2 * np.pi], np.tile(q[:, j], 3)) for j in range(3)], 1)
    n = unit((P[l] - c) * [1, 0, 1]); m = len(l); i = np.arange(m - 1); R = [P[l] - n * .003 + [0, .006, 0], P[l] - n * .003, B - n * .003 - [0, .010, 0]]; f = np.concatenate([np.concatenate([np.stack([i + r * m, i + 1 + r * m, i + 1 + (r + 1) * m], 1), np.stack([i + r * m, i + 1 + (r + 1) * m, i + (r + 1) * m], 1)]) for r in (0, 1)]); X = np.concatenate(R); N = np.tile(n, (3, 1))
    return dict(P=X, N=N, U=np.concatenate([U[l] + [0, e] for e in (.006, 0, -.012)]), F=oriente(X, N, f), D={})


def cordon(X, N, larg, haut, ferme=False, nu=8, uv=1.):
    """Galon : bande bombée posée sur une ligne X, normales N."""
    n = len(X); t = (np.roll(X, -1, 0) - np.roll(X, 1, 0)) if ferme else np.gradient(X, axis=0); t = unit(t); b = unit(np.cross(N, t)); a = np.linspace(-np.pi / 2 - .5, np.pi / 2 + .5, nu); P = np.stack([X + b * np.sin(x) * larg / 2 + N * (np.cos(x) * haut) for x in a], 1); Q = np.stack([unit(b * np.sin(x) * haut / larg * 2 + N * np.cos(x)) for x in a], 1); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(X, axis=0), axis=1))]; U = np.stack(np.broadcast_arrays(s[:, None] * uv, a[None] * larg / 2 * uv), 2)
    i = np.arange(n if ferme else n - 1)[:, None] * nu + np.arange(nu - 1); k = (i + nu) % (n * nu); F = np.concatenate([np.stack([i, i + 1, k + 1], 2).reshape(-1, 3), np.stack([i, k + 1, k], 2).reshape(-1, 3)]); P = P.reshape(-1, 3); Q = Q.reshape(-1, 3); return dict(P=P, N=Q, U=U.reshape(-1, 2), F=oriente(P, Q, F))


def oriente(P, N, F):
    k = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); s = (k * N[F[:, 0]]).sum(1) < 0; F = F.copy(); F[s] = F[s][:, ::-1]; return F


def boule(c, r, n=8):
    a, b = np.meshgrid(np.linspace(0, 2 * np.pi, n + 1), np.linspace(0, np.pi, n // 2 + 1)); N = np.stack([np.sin(b) * np.cos(a), np.cos(b), np.sin(b) * np.sin(a)], 2).reshape(-1, 3); i = (np.arange(n // 2)[:, None] * (n + 1) + np.arange(n)).ravel(); F = np.concatenate([np.stack([i, i + 1, i + n + 2], 1), np.stack([i, i + n + 2, i + n + 1], 1)]); P = c + N * r; return dict(P=P, N=N, U=np.zeros((len(P), 2)) + .01 * np.stack([a, b], 2).reshape(-1, 2), F=oriente(P, N, F))


def joindre(L):
    n = 0; F = []
    for a in L: F.append(a['F'] + n); n += len(a['P'])
    return {**{k: np.concatenate([a[k] for a in L]) for k in L[0] if k not in ('F', 'D')}, 'F': np.concatenate(F), 'D': {}}


def patte(d, N, haut, bas, pas=.008):
    """Fente du devant : galon double et petits boutons noués, le long du milieu du panneau avant."""
    from scipy.interpolate import LinearNDInterpolator as I
    k = np.zeros(len(d['robe']), bool); k[np.unique(d['F'][(d['cote'][d['F']] == 0).all(1)])] = True; f = I(d['U'][k], np.c_[d['robe'][k], N[k]]); y = np.arange(haut, bas, -pas); q = f(np.c_[np.zeros(len(y)), y]); q = q[~np.isnan(q[:, 0])]; X, n = q[:, :3], unit(q[:, 3:]); g = np.exp(-.5 * (np.arange(-3, 4) / 1.5) ** 2); g /= g.sum(); li = lambda A: np.stack([np.convolve(np.pad(A[:, i], 3, 'edge'), g, 'valid') for i in range(3)], 1); X, n = li(X), unit(li(n)); b = unit(np.cross(n, np.gradient(X, axis=0))); L = [cordon(X + n * .001, n, .0125, .0026), cordon(X + b * .0078 + n * .001, n, .003, .003, nu=6), cordon(X - b * .0078 + n * .001, n, .003, .003, nu=6)]
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(X, axis=0), axis=1))]
    for t in np.arange(.012, s[-1] - .01, .0185): j = [np.interp(t, s, A[:, i]) for A in (X, n) for i in range(3)]; c, m = np.array(j[:3]), unit(np.array(j[3:])); L.append(boule(c + m * .0052, .0047))
    return joindre(L)


def chemise(X, F, loop, h=.012, bas=.03):
    """Col de la chemise blanche qui dépasse de l'encolure, posé sur la peau du cou."""
    arb = BVHTree.FromPolygons([Vector(v) for v in X], F.tolist()); c = loop.mean(0); a = np.arctan2(loop[:, 0], loop[:, 2] - c[2]); i = np.argsort(a); a, y = a[i], loop[i, 1]; n = 56; f = np.linspace(-np.pi, np.pi, n + 1); g = np.exp(-.5 * (np.arange(-4, 5) / 2) ** 2); g /= g.sum(); ye = np.interp(f, np.r_[a - 2 * np.pi, a, a + 2 * np.pi], np.tile(y, 3)); ye = np.convolve(np.pad(ye[:-1], 4, 'wrap'), g, 'valid'); ye = np.r_[ye, ye[0]]; L = []; prof = [(-bas, .004), (-.012, .0045), (h - .004, .0050), (h, .0042), (h + .0008, .0026), (h - .004, .0012)]
    for dy, e in prof:
        r = []
        for q, v in zip(f, ye):
            d = Vector((np.sin(q), 0, np.cos(q))); o = Vector((0, v + dy, c[2])); t = arb.ray_cast(o + d * .16, -d, .16); r.append(.16 - t[3] if t[0] is not None else np.nan)
        r = np.array(r); k = np.isnan(r); r[k] = np.interp(f[k], f[~k], r[~k]) if (~k).any() else .06; r = np.convolve(np.pad(r[:-1], 4, 'wrap'), g, 'valid'); r = np.r_[r, r[0]] + e; L.append(np.stack([np.sin(f) * r, ye + dy, c[2] + np.cos(f) * r], 1))
    G = np.stack(L); import coiffe as H; return H._grille(n, len(prof), G, np.stack(np.broadcast_arrays(f[None] * .06, np.array([q[0] for q in prof])[:, None]), 2))


def babouches(V, M, n):
    """Babouches de cuir : galbe mesuré sur le pied posé, bout pointu, talon bas."""
    F, _, z = T.topologie(); L = []; B_ = []; W = C.squelette()[3]; A = np.einsum('ij,jkl->ikl', W, M); Y = np.einsum('ikl,il->ik', A, np.c_[V, np.ones(len(V))])[:, :3]
    for s in (1, -1):
        k = np.unique(F[z == 'pied']); k = k[Y[k, 0] * 1 > -9]; k = k[V[k, 0] * s > 0]; Q = Y[k]; y0 = Q[:, 1].min(); q = Q[Q[:, 1] < y0 + .06]; c = q[:, [0, 2]].mean(0); d = np.linalg.svd(q[:, [0, 2]] - c)[2][0]; d = d * np.sign(d[1]); b = np.array([d[1], -d[0]]); t = (q[:, [0, 2]] - c) @ d; w = (q[:, [0, 2]] - c) @ b; t0, t1 = t.min() - .006, t.max() + .004; ns, nu = 26, 24; st = np.linspace(0, 1, ns); G = np.zeros((ns, nu + 1, 3)); lo = t1 - t0 + .022
        for i, x in enumerate(st):
            u = t0 + x * lo; m = np.abs(t - min(u, t1 - .02)) < .014; wl, wr = (w[m].min(), w[m].max()) if m.any() else (-.03, .03); h = max(Q[np.abs((Q[:, [0, 2]] - c) @ d - min(u, t1 - .012)) < .012][:, 1].max() - y0, .02) if (np.abs((Q[:, [0, 2]] - c) @ d - min(u, t1 - .012)) < .012).any() else .03
            bout = np.clip((x - .72) / .28, 0, 1); tal = np.clip((.13 - x) / .13, 0, 1); cw = (wl + wr) / 2 * (1 - bout ** 2); hw = ((wr - wl) / 2 + .0045 + .003 * np.exp(-((x - .55) / .14) ** 2)) * np.sqrt(np.clip(1 - bout ** 1.9, 0, 1)) * np.sqrt(np.clip(1 - tal ** 2.4 * .82, 0, 1)); hh = min(h + .005, .066) * (1 + .09 * np.exp(-((x - .56) / .10) ** 2)) * (1 - .55 * bout ** 1.4) if x > .46 else .05; ouv = 0 if x > .50 else np.pi * .5 * (1 - np.clip((x - .36) / .14, 0, 1) ** 2) ** .5; an = np.linspace(ouv, 2 * np.pi - ouv, nu + 1); hc = hh if x > .46 else min(h, .044) + .006
            ex = np.sign(np.sin(an)) * np.abs(np.sin(an)) ** .8; ey = np.cos(an); yy = np.where(ey > 0, ey * hc * (.62 if x <= .46 else .72) + hc * .28, .28 * hc * (1 - np.abs(ey) ** 1.6)); lev = .012 * bout ** 2.2
            if x <= .5: yy = np.where(ey > 0, np.minimum(yy, .040 - .006 * np.sin(np.pi * np.clip(x / .5, 0, 1))), yy)
            p = c + d * u + b[None] * (cw + ex * hw)[:, None]; G[i] = np.stack([p[:, 0], y0 - .002 + yy + lev, p[:, 1]], 1)
        G[-1] = G[-1].mean(0); i = np.arange(ns - 1)[:, None] * (nu + 1) + np.arange(nu); f = np.concatenate([np.stack([i, i + 1, i + nu + 2], 2).reshape(-1, 3), np.stack([i, i + nu + 2, i + nu + 1], 2).reshape(-1, 3)]); P = G.reshape(-1, 3); ce = np.array([c[0] + d[0] * (t0 + t1) / 2, y0 + .02, c[1] + d[1] * (t0 + t1) / 2]); k3 = np.cross(P[f[:, 1]] - P[f[:, 0]], P[f[:, 2]] - P[f[:, 0]]); f = f if (k3 * (P[f].mean(1) - ce)).sum() > 0 else f[:, ::-1]; N = T.normales(P, f); L.append(dict(P=P, N=N, U=np.stack(np.broadcast_arrays(st[:, None] * lo, np.linspace(0, .2, nu + 1)[None]), 2).reshape(-1, 2), F=f)); B_.append((s, c, d, t0, lo, y0))
    def dedans(P):
        """Partie du pied que la babouche recouvre."""
        k = np.zeros(len(P), bool)
        for s, c, d, t0, lo, y0 in B_: q = np.sign(P[:, 0]) == s; t = ((P[:, [0, 2]] - c) @ d - t0) / lo; k |= q & (((t > .57) & (P[:, 1] < y0 + .09)) | (P[:, 1] < y0 + .008))
        return k
    return joindre(L), dedans


def jour_masque(L, gris=.55, spp=48, dist=None):
    """Part de la lumière du ciel qui atteint chaque sommet, rebonds compris (Cycles). L : maillages dict(P, F, opaque)."""
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = spp; s.cycles.max_bounces = 3; w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1; O = []
    for i, m in enumerate(L):
        o = E.objet(f'm{i}', m['P'], m['F']); a = bpy.data.materials.new(f'a{i}'); a.use_nodes = True; b = a.node_tree.nodes['Principled BSDF']; g = m.get('gris', gris); b.inputs['Base Color'].default_value = (g, g, g, 1); b.inputs['Roughness'].default_value = 1; b.inputs['Specular IOR Level'].default_value = 0; o.data.materials.append(a); O.append(o)
        if m.get('cible', True): o.data.attributes.new('jour', 'FLOAT_COLOR', 'POINT'); o.data.color_attributes.active_color = o.data.color_attributes['jour']; n = np.zeros((len(m['P']), 3), np.float32); n[:] = np.stack([m['N'][:, 0], -m['N'][:, 2], m['N'][:, 1]], 1); o.data.normals_split_custom_set_from_vertices(n)
    sol = E.objet('sol', np.array([[-4, 0, -4], [-4, 0, 4], [4, 0, 4], [4, 0, -4.]]), np.array([[0, 1, 2, 3]])); b = bpy.data.materials.new('s'); b.use_nodes = True; b.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.35, .3, .25, 1); sol.data.materials.append(b)
    k = s.render.bake; k.target = 'VERTEX_COLORS'; k.use_pass_color = False; k.use_pass_direct = k.use_pass_indirect = True; k.margin = 0; R = []
    for m, o in zip(L, O):
        if not m.get('cible', True): R.append(None); continue
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type='DIFFUSE'); q = np.zeros(len(m['P']) * 4, np.float32); o.data.color_attributes['jour'].data.foreach_get('color', q); a = q.reshape(-1, 4)[:, 0]; F = m['F']; e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]])
        for _ in range(m.get('lisse', 1)): v = np.zeros(len(a)); np.add.at(v, e[:, 0], a[e[:, 1]]); a = a * .5 + .5 * v / np.maximum(np.bincount(e[:, 0], minlength=len(a)), 1)
        R.append(np.clip(a, 0, 1))
    return R
