"""Peau : image de couleur et de relief (1024²) recomposée à partir des photographies de peau MakeHuman (CC0),
avec la barbe rasée, les sourcils et la racine des cheveux peints dessous.

Repère du visage déplié (pixels de l'image d'origine) : x = 1290 + a (a : du front vers le menton), y = 360 + b (b = 698 au milieu du visage).
"""
import os, cv2, numpy as np
from PIL import Image, ImageDraw, ImageFilter
SK = os.environ.get('PEAUX', 'sources/peaux/')
MIL = 698.

# ---------------------------------------------------------------- découpage : (a0, a1, …) → atlas
XA = [(15, 190, 0, 58), (190, 752, 58, 654)]; YB = [(8, 330, 0, 106), (330, 1070, 106, 906), (1070, 1390, 906, 1012)]
MAIN = ((739, 1644, 1135, 2024), (664, 0, 1024, 346)); BOUCHE = ((1552, 1769, 1893, 2020), (664, 352, 844, 484)); ORBITE = ((24, 751, 158, 928), (850, 352, 950, 484)); PIED = ((47, 1702, 391, 2028), (664, 490, 840, 655)); BRAS = ((1264, 255, 1544, 493), (664, 735, 902, 937)); JAMBE = ((1044, 1552, 1304, 1770), (908, 735, 1020, 829))


def _bandes(v, T):
    r = np.empty_like(v)
    for i, (a, b, c, d) in enumerate(T):
        m = ((v >= a) if i else np.ones(v.shape, bool)); r[m] = c + (v[m] - a) * (d - c) / (b - a)
    return r


def uv_atlas(T, zone):
    """Coordonnées MakeHuman (0…1) → pixels de l'atlas, selon la zone du corps."""
    x, y = T[:, 0] * 2048, (1 - T[:, 1]) * 2048
    if zone == 'tete': return np.stack([_bandes(x - 1290, XA), _bandes(y - 360, YB)], 1)
    (a, b, c, d), (e, f, g, h) = dict(main=MAIN, bouche=BOUCHE, orbite=ORBITE, pied=PIED, bras=BRAS, jambe=JAMBE)[zone]
    if zone == 'main': x = np.where(x > 1150, 1.124 * 2048 - x, x)
    if zone == 'orbite': x = np.where(x > 165, x - .074 * 2048, x)
    if zone == 'pied': x = np.where(x > 398, .389 * 2048 - x, x)
    if zone in ('bras', 'jambe'): x = np.where(x < 780, 1559 - x, x)          # côté droit : image du côté gauche retournée
    return np.stack([e + (x - a) * (g - e) / (c - a), f + (y - b) * (h - f) / (d - b)], 1)


def lisser(X, s): return cv2.GaussianBlur(np.asarray(X, np.float32), (0, 0), s, borderType=cv2.BORDER_REFLECT)


def photo(p):
    a, b, t = p['peau']; f = lambda n: np.asarray(Image.open(SK + n + '.png').convert('RGB'), np.float32) / 255
    A, B = f(a), f(b); X = np.exp(np.log(A + .02) * (1 - t) + np.log(B + .02) * t) - .02
    c = p.get('teint', (1, 1, 1)); X = X * np.array(c, np.float32); g = X @ np.array([.35, .5, .15], np.float32); d = p.get('fade', .16); X = np.clip(X * (1 - d) + g[..., None] * d, 0, 1); X[1530:, 1985:] = X[1500:1520, 1955:1975].mean((0, 1)); return X          # coin sans peau : mention du domaine public


# ---------------------------------------------------------------- zones de poils : contours dans le visage déplié, (a, t) avec t = |b − 698|
BARBE = [(524, 0), (525, 26), (533, 46), (550, 68), (566, 96), (556, 138), (528, 182), (490, 214), (440, 236), (396, 246), (384, 250), (384, 282), (430, 290), (478, 288), (520, 296), (566, 290), (606, 268), (652, 214), (694, 130), (716, 60), (720, 0)]
LEVRES = (573.5, 17.5, 50)
SOURCIL = [(393, 23), (386, 25), (380, 50), (375, 76), (378, 97), (387, 112), (388, 110), (382, 94), (381, 75), (387, 48)]
CHEVEUX = [(0, 0), (286, 0), (290, 70), (302, 112), (326, 142), (346, 176), (364, 214), (384, 246), (400, 250), (400, 284), (372, 296), (380, 330), (440, 344), (486, 352), (512, 390), (534, 440), (540, 700), (0, 700)]


def contour(poly, flou, S=2):
    """Masque doux d'un contour symétrique, dans le visage déplié (758 × 1400)."""
    I = Image.new('L', (758 * S, 1400 * S)); d = ImageDraw.Draw(I)
    for s in (1, -1): d.polygon([(a * S, (MIL + s * t) * S) for a, t in poly], fill=255)
    return np.asarray(I.filter(ImageFilter.GaussianBlur(flou * S)).resize((758, 1400), Image.LANCZOS), np.float32) / 255


def masques():
    b = contour(BARBE, 9); y, x = np.mgrid[0:1400, 0:758].astype(np.float32); t = np.abs(y - MIL)
    le = ((x - LEVRES[0]) / LEVRES[1]) ** 2 + (t / LEVRES[2]) ** 2; b = b * np.clip((le - .92) / .35, 0, 1)
    b *= 1 - .30 * np.exp(-(((x - 603) / 11) ** 2 + ((t - 33) / 15) ** 2))          # de part et d'autre de la mouche
    b *= 1 - .5 * np.exp(-((t / 4.5) ** 2) - ((x - 528) / 9) ** 2)                    # sillon sous le nez
    return dict(barbe=b, sourcil=contour(SOURCIL, 2.0) * np.clip(.45 + (t - 24) / 34, .3, 1), cheveux=contour(CHEVEUX, 7))


def bruit(h, w, s, g):
    R = np.random.RandomState(g); X = lisser(R.randn(h, w).astype(np.float32), s); return X / X.std()


def brins(M, n, lon, larg, sens, graine, S=3, jeu=.35):
    """Traits fins semés selon le masque M (758 × 1400), orientés par sens(a, t) → (da, dt)."""
    R = np.random.RandomState(graine); I = Image.new('L', (758 * S, 1400 * S)); d = ImageDraw.Draw(I); p = M.ravel() / M.sum(); k = R.choice(len(p), n, p=p); y, x = k // 758 + R.rand(n), k % 758 + R.rand(n)
    for i in range(n):
        s = 1 if y[i] >= MIL else -1; da, dt = sens(x[i], abs(y[i] - MIL)); a = np.arctan2(dt * s, da) + R.normal(0, jeu); L = lon * R.uniform(.5, 1.3); c = R.normal(0, .5) * L * .25
        P = [(x[i] + np.cos(a) * L * u - np.sin(a) * c * u * u, y[i] + np.sin(a) * L * u + np.cos(a) * c * u * u) for u in (0, .33, .66, 1)]; g = int(R.uniform(120, 255))
        for j, (q, r) in enumerate(zip(P[:-1], P[1:])): d.line([(q[0] * S, q[1] * S), (r[0] * S, r[1] * S)], fill=g, width=max(1, round(larg * S * (1 - .3 * j))))
    return np.asarray(I.resize((758, 1400), Image.LANCZOS), np.float32) / 255


def sens_barbe(a, t):
    if a < 556 and t < 75: return (.75, .25 + t / 45.)             # moustache : du milieu vers les coins
    if a > 640: return (.9, -.25)
    return (1, .12)


def sens_sourcil(a, t):
    u = np.clip((t - 20) / 95, 0, 1); return (-.75 + 1.25 * u, .8 + .3 * u)


def coul(h): return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32)


def fabriquer(p, sortie=None):
    X = photo(p); X0 = X.copy(); v = X[360:1760, 1290:2048].copy(); M = masques(); ba, so, ch = p.get('barbe'), p.get('sourcils', {}), p.get('cheveux', {}); noir = coul(so.get('couleur', '#1C130D'))
    # rougeurs naturelles : nez, joues, oreilles ; creux des yeux plus sombres
    y, x = np.mgrid[0:1400, 0:758].astype(np.float32); t = np.abs(y - MIL)
    g = lambda a, b, sa, sb: np.exp(-((x - a) / sa) ** 2 - ((t - b) / sb) ** 2)
    ro = .5 * g(495, 0, 26, 30) + .42 * g(490, 120, 42, 52) + .35 * g(450, 290, 60, 40); v *= 1 + ro[..., None] * np.array([.05, -.05, -.05]) * p.get('rougeur', 1)
    v *= 1 - (.13 * g(425, 62, 26, 46) + .07 * g(452, 66, 12, 40))[..., None] * np.array([.8, 1, 1])
    v *= (1 + .013 * bruit(1400, 758, 22, 5) + .012 * bruit(1400, 758, 2, 6))[..., None]
    H = np.zeros((1400, 758), np.float32)
    ch_c = coul(ch.get('couleur', '#20160F')); R = brins(M['cheveux'], 26000, 9, .8, lambda a, t: (.8, .5), 11); m = np.clip(M['cheveux'] * .62 + R * .5 * (M['cheveux'] > .02), 0, .93)[..., None] * ch.get('densite', 1); v = v * (1 - m) + ch_c * m; H += R * .3
    if ba:
        c = coul(ba['couleur']); d = ba.get('densite', 1); R = brins(M['barbe'], int(15000 * d), 7, .75, sens_barbe, 12); m = np.clip(M['barbe'] * .5 * d + R * .55, 0, .9)[..., None] * ba.get('ombre', 1); v = v * (1 - m) + (c * .75) * m; H += R * .5
    else:
        R = brins(M['barbe'], 5000, 1.2, .7, sens_barbe, 12); m = (M['barbe'] * .05 + R * .1)[..., None]; v = v * (1 - m) + noir * m
    R = brins(M['sourcil'], int(1100 * so.get('densite', 1)), 9, .8, sens_sourcil, 13, jeu=.26); m = np.clip(M['sourcil'] * .24 + R * .62, 0, .85)[..., None]; v = v * (1 - m) + noir * m; H += R * .6
    X[360:1760, 1290:2048] = v
    A = np.zeros((1024, 1024, 3), np.float32) + X[360:1760, 1290:2048].reshape(-1, 3).mean(0); N = np.zeros((1024, 1024), np.float32)
    # relief : fines rides et grain de peau, tirés de la photographie (le plus sombre est en creux)
    L = np.log(X0.mean(2) + .05); D = lisser(L, .7) - lisser(L, 5); D = np.clip(D * p.get('relief', 1), -.16, .12); D0 = D.copy(); D[360:1760, 1290:2048] += H * .02

    def poser(src, dst, brut=False):
        (a, b, c, d), (e, f, g_, h) = src, dst; k = (g_ - e, h - f)
        for Z, O in ((X0, A), (D0, N)) if brut else ((X, A), (D, N)):
            q = [np.asarray(Image.fromarray(z.astype(np.float32), 'F').crop((a, b, c, d)).resize(k, Image.LANCZOS)) for z in (Z.transpose(2, 0, 1) if Z.ndim == 3 else [Z])]; O[f:h, e:g_] = np.stack(q, 2) if Z.ndim == 3 else q[0]
    for a, b, c, d in XA:
        for e, f, g_, h in YB: poser((1290 + a, 360 + e, 1290 + b, 360 + f), (c, g_, d, h))
    for Z in (MAIN, BOUCHE, ORBITE, PIED): poser(*Z)
    for Z in (BRAS, JAMBE): poser(*Z, brut=True)          # ces zones touchent celle du visage repeint : photographie d'origine
    # dents (deux rangées) et langue
    u = np.linspace(0, 1, 128)[None]; w = np.linspace(0, 1, 26)[:, None]; de = np.array([.60, .56, .48], np.float32) * p.get('dents', 1) * (1 - .62 * np.abs(2 * u - 1) ** 2.2)[..., None]; trait = np.exp(-((((u * 14) % 1) - .5) / .5) ** 10)[..., None]
    for y0, bas in ((668, True), (698, False)): g_ = (w if bas else 1 - w); A[y0:y0 + 26, 664:792] = de * (.35 + .65 * trait) * (.62 + .38 * g_ ** .6)[..., None] * (1 if bas else .72)
    A[668:728, 800:860] = np.array([.58, .215, .19], np.float32) * (1 + .06 * bruit(60, 60, 2, 8))[..., None]
    # pores
    P = np.random.RandomState(3).rand(1024, 1024).astype(np.float32); P = lisser((P > .955).astype(np.float32), .8); P = P / P.max(); N -= P * .028 * p.get('pores', 1); N += lisser(np.random.RandomState(4).randn(1024, 1024), .9) * .012
    gx = (np.roll(N, -1, 1) - np.roll(N, 1, 1)) * p.get('force', 3.2); gy = (np.roll(N, -1, 0) - np.roll(N, 1, 0)) * p.get('force', 3.2); n = np.stack([-gx, gy, np.ones_like(gx)], 2); n /= np.linalg.norm(n, axis=2, keepdims=True)
    A = np.clip(A, 0, 1); n = n * .5 + .5
    if sortie:
        Image.fromarray((A * 255 + .5).astype(np.uint8)).save(sortie + '-peau.png'); Image.fromarray((n * 255 + .5).astype(np.uint8)).save(sortie + '-relief.png')
    return A, n


if __name__ == '__main__':
    import sys, gens, time; t0 = time.time(); fabriquer(gens.P[sys.argv[1]], sys.argv[2]); print(round(time.time() - t0, 1), 's')
