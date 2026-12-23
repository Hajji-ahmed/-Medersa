"""Assemble un personnage et l'écrit pour le jeu (assets/gens/<nom>.bin.gz)."""
import gzip, json, struct, sys, numpy as np
import corps as C, tete as T, gens
OS = ['pelvis', 'spine_02', 'spine_03', 'neck_01', 'head', 'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r', 'oeil_l', 'oeil_r']
PARENT = [-1, 0, 1, 2, 3, 2, 5, 6, 7, 2, 9, 10, 11, 4, 4]


def reduire(W):
    """Poids du squelette complet → os gardés dans le jeu (les doigts suivent la main, les jambes le bassin)."""
    n, par, _, _ = C.squelette(); R = np.zeros((len(W), len(OS)), np.float32)
    for j, b in enumerate(n):
        k = b
        while k not in OS:
            i = par[n.index(k)]
            if i < 0: k = 'pelvis'; break
            k = n[i]
        if b == 'spine_01': k = 'pelvis'
        R[:, OS.index(k)] += W[:, j]
    s = R.sum(1); R[s < .5] = 0; R[s < .5, 0] = 1; return R / R.sum(1, keepdims=True)


class Ecrit:
    """Tableaux rangés composante par composante, en différences « zigzag », octets de poids faible puis de poids fort : gzip les réduit bien mieux."""
    def __init__(s): s.b, s.n = [], 0

    def __call__(s, a, t, delta=False):
        a = np.asarray(a); r = []; w = 2 if t == 'u16' else 1
        for p in (a.T if a.ndim == 2 else [a]):
            q = np.round(p).astype(np.int64)
            if delta: q = np.diff(q, prepend=0); m = 1 << (8 * w); q = (q + m // 2) % m - m // 2; q = np.where(q >= 0, 2 * q, -2 * q - 1)
            elif t == 'i8': q = np.where(q >= 0, 2 * q, -2 * q - 1)
            for k in range(w): r.append(((q >> (8 * k)) & 255).astype('u1'))
        b = np.concatenate(r).tobytes(); o = s.n; s.b.append(b); s.n += len(b); return dict(t=t, o=o, n=int(a.size), **({'d': 1} if delta else {}))


def triangles(F):
    """Indices codés par rapport au plus grand sommet déjà vu : 0 = sommet nouveau."""
    r = np.zeros(F.size, np.int64); h = 0
    for i, v in enumerate(F.ravel().tolist()):
        r[i] = h - v
        if v == h: h += 1
    assert r.min() >= 0; return r


def ordre(m, trier=True):
    """Triangles rangés de proche en proche, sommets par première utilisation : meilleure compression."""
    F = m['F']
    if trier:
        from collections import defaultdict
        E = defaultdict(list)
        for i, (a, b, c) in enumerate(F.tolist()):
            for e in ((a, b), (b, c), (c, a)): E[e if e[0] < e[1] else e[::-1]].append(i)
        c = m['P'][F].mean(1); vu = np.zeros(len(F), bool); O = []; dep = np.argsort(c[:, 1] * 1000 // 40 * 10 + c[:, 0]); L = F.tolist()
        for d in dep:
            if vu[d]: continue
            pile = [d]
            while pile:
                t = pile.pop()
                if vu[t]: continue
                vu[t] = True; O.append(t); a, b, c_ = L[t]
                for e in ((a, b), (b, c_), (c_, a)): pile += [k for k in E[e if e[0] < e[1] else e[::-1]] if not vu[k]]
        F = F[O]
        # chaque triangle commence par son sommet le plus ancien
    f = F.ravel(); u, i = np.unique(f, return_index=True); o = u[np.argsort(i)]; inv = np.zeros(len(m['P']), int); inv[o] = np.arange(len(o)); r = {k: v[o] for k, v in m.items() if k not in ('F', 'D')}; r['F'] = inv[F]; r['D'] = {k: v[o] for k, v in m.get('D', {}).items()}; return r


def oct_(N, mx=1023):
    n = N / np.maximum(np.abs(N).sum(1, keepdims=True), 1e-9); q = np.where(n[:, 2:3] >= 0, n[:, :2], (1 - np.abs(n[:, 1::-1])) * np.where(n[:, :2] >= 0, 1, -1)); return (q * .5 + .5) * mx


PREC = {'poils': dict(P=4095, N=31, C=31, D=31), 'robe': dict(P=16383, N=255, C=63, D=63), 'divers': dict(P=16383, N=255, C=63, D=63)}


def ecrire(chemin, info, mailles):
    e = Ecrit(); M = []
    for m in mailles:
        g = m.pop('info'); m = ordre(m, g['nom'] != 'poils'); q_ = PREC.get(g['nom'], dict(P=16383, N=511, C=255, D=127)); lo = m['P'].min(0); sc = np.maximum(np.ptp(m['P'], axis=0), 1e-6); ul = m['U'].min(0); us = np.maximum(np.ptp(m['U'], axis=0), 1e-6); um = 1023 if g['nom'] == 'poils' else 4095 if g['nom'] in ('peau', 'yeux') else 8191
        d = dict(g, s=len(m['P']), f=len(m['F']), pb=lo.round(5).tolist(), pe=sc.round(5).tolist(), ub=ul.round(5).tolist(), ue=us.round(5).tolist(), pm=q_['P'], nm=q_['N'], um=um, cm=q_['C'])
        assert len(m['P']) < 65536; d['F'] = e(triangles(m['F']), 'u16'); d['P'] = e((m['P'] - lo) / sc * q_['P'], 'u16', True); d['N'] = e(oct_(m['N'], q_['N']), 'u16' if q_['N'] > 255 else 'u8', True); d['U'] = e((m['U'] - ul) / us * um, 'u16', True)
        w = m['W']; k = np.argsort(-w, 1)[:, :4]; v = np.take_along_axis(w, k, 1); v /= v.sum(1, keepdims=True); q = np.round(v * 63); q[:, 0] += 63 - q.sum(1); q = q * 4; q[:, 0] += 3; d['I'] = e(np.where(q > 0, k, 0), 'u8'); d['W'] = e(q, 'u8')
        if 'A' in m: d['A'] = e(np.clip(m['A'], 0, 1) * 63, 'u8', True)
        if 'C' in m: d['C'] = e(np.clip(m['C'], 0, 1) * q_['C'], 'u8', True)
        D = {}
        for n, x in m['D'].items():
            a = np.abs(x).max()
            if a > 2e-5: D[n] = dict(e(x / a * q_['D'], 'i8'), k=float('%.6g' % (a / q_['D'])))
        if D: d['D'] = D
        M.append(d)
    j = json.dumps(dict(info, mailles=M), separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); b = b'GEN2' + struct.pack('<I', len(j)) + j + b''.join(e.b); z = gzip.compress(b, 9, mtime=0); open(chemin, 'wb').write(z); return len(b), len(z)
