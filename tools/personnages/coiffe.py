"""Coiffes : calotte de coton, turban enroulé. Surfaces mesurées sur le crâne du personnage."""
import numpy as np
import bpy  # noqa: F401 (charge mathutils)
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import corps as C, peau as K, tete as T
TAU = 2 * np.pi


class Crane:
    """Rayon du crâne (sans les oreilles) autour de l'axe vertical, selon l'angle (0 = devant) et la hauteur."""
    def __init__(s, V):
        F, FT, z = T.topologie(); m = z == 'tete'; q, t = F[m], C.base()['T'][FT[m]].mean(1); a, b = t[:, 0] * 2048 - 1290, np.abs((1 - t[:, 1]) * 2048 - 360 - K.MIL); o = ((a - 445) / 62) ** 2 + ((b - 296) / 46) ** 2 < 1
        s.haut = V[q].reshape(-1, 3)[:, 1].max(); h = C.joints(V)['head'][0]; s.zc = V[q][~o].reshape(-1, 3)[V[q][~o].reshape(-1, 3)[:, 1] > s.haut - .09][:, 2]; s.zc = (s.zc.min() + s.zc.max()) / 2; q = q[~o]
        s.arbre = BVHTree.FromPolygons([Vector(v) for v in V], q.tolist()); an = np.linspace(0, TAU, 73)[:-1]; ys = np.linspace(s.haut - .17, s.haut - .004, 42); s.an, s.ys = an, ys; s.R = np.zeros((len(ys), len(an)))
        for i, y in enumerate(ys):
            for j, f in enumerate(an):
                d = Vector((np.sin(f), 0, np.cos(f))); r = s.arbre.ray_cast(Vector((0, y, s.zc)) + d * .3, -d, .3); s.R[i, j] = .3 - r[3] if r[0] is not None else np.nan
        for i in range(len(ys)):
            k = np.isnan(s.R[i])
            if k.any() and not k.all(): s.R[i, k] = np.interp(an[k], np.r_[an[~k] - TAU, an[~k], an[~k] + TAU], np.tile(s.R[i, ~k], 3))
        # les oreilles laissent un creux : lissage
        for _ in range(3): s.R = (np.roll(s.R, 1, 1) + s.R * 2 + np.roll(s.R, -1, 1)) / 4
        yb = K.uv_atlas; f = V[F[m]].mean(1); br = (np.abs(a - 386) < 8) & (b < 30); s.sourcil = f[br][:, 1].mean()

    def r(s, f, y):
        f = np.mod(f, TAU) / TAU * len(s.an); j = np.floor(f).astype(int); u = f - j; j %= len(s.an); k = (j + 1) % len(s.an); v = np.clip((y - s.ys[0]) / (s.ys[-1] - s.ys[0]), 0, 1) * (len(s.ys) - 1); i = np.minimum(v.astype(int), len(s.ys) - 2); w = v - i; g = lambda a, b: s.R[a, b]
        q = (g(i, j) * (1 - u) + g(i, k) * u) * (1 - w) + (g(i + 1, j) * (1 - u) + g(i + 1, k) * u) * w; return np.where(y > s.ys[-1], q * np.sqrt(np.clip((s.haut - y) / (s.haut - s.ys[-1]), 0, 1)), q)


def _grille(nu, nv, X, Uv):
    """Nappe fermée en u : (nv, nu + 1, 3) → maillage."""
    i = np.arange(nv - 1)[:, None] * (nu + 1) + np.arange(nu); a, b, c, d = i, i + 1, i + nu + 1, i + nu + 2; F = np.concatenate([np.stack([a, b, d], 2).reshape(-1, 3), np.stack([a, d, c], 2).reshape(-1, 3)]); P = X.reshape(-1, 3)
    Y = np.pad(X[:, :-1], ((1, 1), (0, 0), (0, 0)), 'edge'); Z = X[:, :-1]; du = np.roll(Z, -1, 1) - np.roll(Z, 1, 1); dv = Y[2:] - Y[:-2]; N = np.cross(du, dv); N /= np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-12); h = N[-2].mean(0); N[-1] = h / np.linalg.norm(h) if np.linalg.norm(h) > 1e-6 else [0, 1, 0]; N = np.concatenate([N, N[:, :1]], 1); return dict(P=P, N=N.reshape(-1, 3), U=Uv.reshape(-1, 2), F=F, D={})


def bruit1(f, y, g, n=5, e=1.):
    R = np.random.RandomState(g); q = np.zeros(np.broadcast(f, y).shape)
    for i in range(1, n + 1): q += np.sin(f * i + R.rand() * TAU + y * R.uniform(-60, 60)) * R.uniform(.4, 1) / i ** e
    return q / 1.6


def calotte(V, o):
    """Calotte ajustée : bord ourlé, dessus légèrement souple."""
    c = Crane(V); nu, nv = 64, 22; f = np.linspace(0, TAU, nu + 1)[None]; y0 = c.sourcil + o.get('front', .047); y1 = c.sourcil + o.get('nuque', .020); bord = (y0 + y1) / 2 + (y0 - y1) / 2 * np.cos(f); h = c.haut + o.get('air', .010); v = np.linspace(0, 1, nv)[:, None]
    # profil : ourlet rentré, bord droit, montée, dessus
    s = np.r_[np.array([0, 0, .012, .03]), np.linspace(.07, 1, nv - 4)][:, None]; e = np.r_[np.array([.0008, .0042, .0052, .0046]), np.full(nv - 4, .0048)][:, None]; th = s * np.pi / 2; y = bord + (h - bord) * np.sin(th) ** o.get('forme', .92); y[0] += .004
    R = c.r(f, np.minimum(y, c.haut - .002)); r0 = c.r(f, bord); R = np.maximum(R + e, 0); R = np.minimum(R, r0 + e) if False else R; k = np.clip((y - (c.haut - .035)) / (h - c.haut + .035), 0, 1); R = R * (1 - k) + (r0 + .004) * np.sqrt(np.clip(1 - ((y - bord) / (h - bord)) ** 2.6, 0, 1)) * k; R = R + bruit1(f, y * 1., 5, 7, .7) * .0011 * np.sin(np.pi * np.clip(s * 1.1, 0, 1)); R[-1] = 0
    X = np.stack([np.sin(f) * R, y + bruit1(f, y, 9, 4) * .0010 * s, c.zc + np.cos(f) * R], 2); m = _grille(nu, nv, X, np.stack(np.broadcast_arrays(f * .09, s * .14), 2)); m['cache'] = lambda P: _dessus(P, c, y0, y1, .004); m['cache_f'] = lambda P: _dessus(P, c, y0, y1, -.012); return m


def _dessus(P, c, y0, y1, marge):
    f = np.arctan2(P[:, 0], P[:, 2] - c.zc); return P[:, 1] > (y0 + y1) / 2 + (y0 - y1) / 2 * np.cos(f) - marge


def turban(V, o):
    """Turban : longue bande plissée enroulée autour du crâne. Les tours sont modelés un à un ; on en garde la surface
    extérieure, en maillage léger, et le détail des plis en image (normales + creux)."""
    c = Crane(V); g = np.random.RandomState(o.get('graine', 1)); y0 = c.sourcil + o.get('front', .034); y1 = c.sourcil + o.get('nuque', .002); n = o.get('tours', 9); gr = o.get('gros', 1.); L = []; nf, nq = 260, 64; f = np.linspace(0, TAU, nf + 1)[None]; q = np.linspace(0, TAU, nq + 1)[:, None]; bas = (y0 + y1) / 2 + (y0 - y1) / 2 * np.cos(f)
    for i in range(n):
        t = i / (n - 1); a = g.uniform(.017, .023) * gr; b = g.uniform(.0085, .0120) * gr; h = .012 + t * o.get('haut', .062) + g.uniform(-.004, .004); tz = (1 if i % 2 else -1) * g.uniform(.10, .27) * (1 - .45 * t) * (0 if i == 0 else 1); tx = g.uniform(-.06, .06)
        y = bas + h + (np.sin(f) * tz + np.cos(f) * tx) * .085 + bruit1(f, 0 * f, i * 5 + 2, 4) * .0016; R = c.r(f, np.minimum(y - .006, c.haut - .03)) + .006 + b * .75 + np.sin(np.pi * t) * .013 * gr + g.uniform(0, .004); R = R + bruit1(f, 0 * f, i * 7 + o.get('graine', 1), 5, .8) * .0024
        # plis le long de la bande : arêtes vives, qui se resserrent et tournent un peu
        k = g.randint(6, 10); w = g.choice([-1, 1]) * g.randint(0, 3); serre = 1 + .16 * bruit1(f, 0 * f, i * 13 + 3, 4); ph = q * k / 2 + f * w / 2 + g.rand() * 6 + .5 * bruit1(f, 0 * f, i * 17 + 1, 6, .6); pli = 1 - np.abs(np.sin(ph)) ** .55; ph2 = q * (k + 5) / 2 + g.rand() * 6 + .6 * bruit1(f, 0 * f, i * 19 + 1, 7, .5); pli = pli + .45 * (1 - np.abs(np.sin(ph2)) ** .6); m = serre * (1.05 - .15 * pli)
        pente = np.clip((y - (c.haut - .075)) / .075, 0, 1) * .9; er = np.cos(q) * b * m; eu = np.sin(q) * a * m; rr = R + er * np.cos(pente) - eu * np.sin(pente); yy = y + er * np.sin(pente) + eu * np.cos(pente)
        X = np.stack([np.sin(f) * rr, np.broadcast_to(yy, rr.shape), c.zc + np.cos(f) * rr], 2); j = np.arange(nq)[:, None] * (nf + 1) + np.arange(nf); F = np.stack([j, j + 1, j + nf + 2, j + nf + 1], 2).reshape(-1, 4); L.append((X.reshape(-1, 3), F))
    d = calotte(V, dict(front=.05, nuque=.03, air=o.get('air', .017))); L.append((d['P'], np.c_[d['F'], d['F'][:, 2]])); P = np.concatenate([x[0] for x in L]); k = 0; F = []          # calotte sous les tours
    for X, q_ in L: F += [tuple(dict.fromkeys(a)) for a in (q_ + k).tolist()]; k += len(X)
    arb = BVHTree.FromPolygons([Vector(v) for v in P], F); NU, NV = 640, 208; yc = y1 + .038; ce = Vector((0, yc, c.zc)); D = np.zeros((NV, NU)); fi = np.linspace(0, TAU, NU + 1)[:-1]; yb = (y0 + y1) / 2 + (y0 - y1) / 2 * np.cos(fi) - .012; e0 = np.arctan2(yb - yc, c.r(fi, yb) + .010); v = (np.arange(NV) / (NV - 1)) ** .92; E = e0[None] + (np.pi / 2 - e0[None]) * v[:, None]; di = np.stack([np.sin(fi) * np.cos(E), np.sin(E), np.cos(fi) * np.cos(E)], 2)
    for i in range(NV):
        for j in range(NU):
            u = Vector(di[i, j]); r = arb.ray_cast(ce + u * .4, -u, .4); D[i, j] = .4 - r[3] if r[0] is not None else (D[i - 1, j] if i else .1)
    from scipy.ndimage import gaussian_filter as gf
    lis = lambda A, s: gf(A, (s, s * 1.2), mode=('nearest', 'wrap')); D = lis(D, .8); D[-1] = D[-1].mean(); G = lis(D, 5); c0 = np.array([0, yc, c.zc]); pt = lambda A: c0 + di * A[..., None]

    def nor(A):
        X = pt(A); du = np.roll(X, -1, 1) - np.roll(X, 1, 1); dv = np.gradient(X, axis=0); N = np.cross(du, dv); N /= np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-12); T_ = du / np.maximum(np.linalg.norm(du, axis=2, keepdims=True), 1e-9); return N, T_, np.cross(N, T_)
    N1, T1, B1 = nor(G); N0 = nor(D)[0]; tn = np.stack([(N0 * T1).sum(2), (N0 * B1).sum(2)], 2); tn[-8:] *= np.linspace(1, 0, 8)[:, None, None]; creux = np.clip(1 - np.clip((lis(D, 9) - D) / .0055, 0, 1) * .62 - np.clip((lis(D, 3) - D) / .0022, 0, 1) * .25, 0, 1); ra = np.clip((np.arange(NV) - 3) / 12, 0, 1)[:, None]; creux = .86 + (creux - .86) * ra; tn *= ra[..., None]; im = np.clip(np.stack([tn[..., 0] * .5 + .5, tn[..., 1] * .5 + .5, creux], 2), 0, 1)[::-1]
    nu, nv = o.get('nu', 88), o.get('nv', 26); ii = np.linspace(0, NV - 1, nv).round().astype(int); jj = (np.arange(nu + 1) * NU / nu).round().astype(int) % NU; X = pt(G)[ii][:, jj]; X[-1] = X[-1, :-1].mean(0); Uv = np.stack(np.broadcast_arrays(np.arange(nu + 1)[None] / nu * TAU * .115, (ii / (NV - 1))[:, None] * .2), 2)
    b = X[:1].copy(); r = np.hypot(b[..., 0], b[..., 2] - c.zc); s = (r - .011) / r; b[..., 0] *= s; b[..., 2] = c.zc + (b[..., 2] - c.zc) * s; b[..., 1] += .006; e = b.copy(); fj = (np.arange(nu + 1) / nu * TAU)[None]; e[..., 1] += .006; rh = np.minimum(c.r(fj, e[..., 1]) - .003, r - .013); e[..., 0], e[..., 2] = np.sin(fj) * rh, c.zc + np.cos(fj) * rh          # bas refermé contre la peau
    X = np.concatenate([e, b, X]); Uv = np.concatenate([Uv[:1], Uv[:1], Uv]); m = _grille(nu, nv + 2, X, Uv); m['plis'] = (im * 255 + .5).astype(np.uint8); m['cache'] = lambda P: _dessus(P, c, y0, y1, -.004); m['cache_f'] = lambda P: _dessus(P, c, y0, y1, -.02); return m


FAIRE = {'calotte': calotte, 'turban': turban}
