"""Capuche de la djellaba, simulée après la robe : montée autour de la tête, puis rabattue dans le dos (ou gardée sur la tête).
python capuche.py <nom> [haut|bas]"""
import bpy, sys, os, json, time, math, numpy as np
import corps as C, gens, etoffe as E
TAG = os.environ.get('TAG', '')


def encolure(P, F, ne):
    """Boucle de bord la plus proche du cou, ordonnée, en partant du milieu devant."""
    e = np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1); u, n = np.unique(e, axis=0, return_counts=True); u = u[n == 1]; A = {}
    for a, b in u.tolist(): A.setdefault(a, []).append(b); A.setdefault(b, []).append(a)
    L, vu = [], set()
    for s in A:
        if s in vu: continue
        l = [s]; vu.add(s)
        while True:
            q = [x for x in A[l[-1]] if x not in vu]
            if not q: break
            l.append(q[0]); vu.add(q[0])
        L.append(l)
    L.sort(key=lambda l: np.linalg.norm(P[l].mean(0) - ne)); return L


def simuler(nom, etat='bas', apercu=None):
    t0 = time.time(); p = gens.P[nom]; o = dict(p.get('capuche', {})); V = C.forme(p); d = np.load(f'sim-{nom}{TAG}.npz'); zc = float(d['zc']); R = d['robe']; F = d['F']; X = d['corps']; import vue; s, co = vue.scene(420, 760, 16); nn = C.squelette()[0]; M, _ = C.pose(V, E.posee(p)); mm = M[nn.index('neck_01')]; cou0 = mm[:3, :3] @ C.joints(V)['neck_01'][0] + mm[:3, 3] - [0, 0, zc]; B = C.base(); kb = B['G'] == 'body'; Fb = B['F'][kb]
    l = encolure(R, F, cou0)[0]; Q = R[l]; c = Q.mean(0); a = np.arctan2(Q[:, 0], Q[:, 2] - c[2]); i = np.argsort(a); Q = Q[i]; a = a[i]; h, g, fe = o.get('hauteur', .37), o.get('tour', .60), o.get('ouvert', .16); nu, nv = 45, 27
    # rangée du cou : du devant gauche au devant droit en passant par la nuque ; angle π = nuque
    t = np.linspace(-1, 1, nu); an = np.pi + t * (np.pi - fe); an = np.mod(an + np.pi, 2 * np.pi) - np.pi; w = lambda k: np.interp(an, np.r_[a - 2 * np.pi, a, a + 2 * np.pi], np.tile(Q[:, k], 3)); N0 = np.stack([w(0), w(1), w(2)], 1); N0[:, :] += (N0 - c) * [.03, 0, .03]; N0[:, 1] += .004
    J = C.joints(V); tx = X[np.unique(Fb)]; ht = tx[:, 1].max(); zt = tx[tx[:, 1] > ht - .12][:, 2]; z0, z1 = zt.min(), zt.max(); P = np.zeros((nv, nu, 3)); L_ = np.abs(t) * g / 2
    for j in range(nv):
        v = j / (nv - 1); y = N0[:, 1] + v * (ht + o.get('jeu', .035) - N0[:, 1] + .02 * (1 - np.abs(t))); demi = (o.get('demi', .125) + .02 * np.sin(np.pi * v)) * np.sqrt(np.clip(1 - v ** 3.2, 0, 1)); zar, zav = z0 - .045 - .05 * v ** 2, z1 + .005 - .03 * v
        u = 1 - np.abs(t); th = np.clip(np.abs(t) / .55, 0, 1) * np.pi / 2; x = np.sign(t) * demi * np.where(np.abs(t) < .55, np.sin(th), 1); z = np.where(np.abs(t) < .55, zar + (1 - np.cos(th)) * .09, zar + .09 + (np.abs(t) - .55) / .45 * (zav - zar - .09)); G = np.stack([-x, y, z], 1); k = np.clip(v / .3, 0, 1); k = k * k * (3 - 2 * k); P[j] = N0 + (G - N0) * k + [0, 0, 0]; P[j, :, 1] = y
    # sens : angle positif = x positif
    P[:, :, 0] *= 1; idx = np.arange(nv * nu).reshape(nv, nu); X0 = P.reshape(-1, 3); f = np.stack([idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]], 2).reshape(-1, 4)
    # couture du dessus : s et −s réunis
    m = np.arange(nv * nu); m[idx[-1]] = [idx[-1, min(q, nu - 1 - q)] for q in range(nu)]; f = m[f]; f = [tuple(dict.fromkeys(q)) for q in f.tolist()]; f = [q for q in f if len(q) > 2]; X0[idx[-1]] = X0[m[idx[-1]]]; X0[np.unique(m[idx[-1]]), 0] = 0
    u = np.unique(m); inv = np.zeros(nv * nu, int); inv[u] = np.arange(len(u)); f = [tuple(inv[list(q)]) for q in f]; X0 = X0[u]; U = np.stack([np.tile(t * g / 2, nv), np.repeat(np.linspace(0, h, nv), nu)], 1)[u]; cou = inv[m[idx[0]]]; haut = inv[np.unique(m[idx[-4:]])]
    uu = np.unique(Fb); iv = np.zeros(len(V), int); iv[uu] = np.arange(len(uu)); cb = E.objet('corps', X[uu], iv[Fb]); rb = E.objet('robe', R, F)
    for ob, e in ((cb, .006), (rb, .006)): ob.modifiers.new('c', 'COLLISION'); ob.collision.thickness_outer = e; ob.collision.thickness_inner = .02; ob.collision.cloth_friction = 8; ob.collision.damping = .7
    coif = p.get('coiffe')
    if coif and etat == 'haut':
        import coiffe as H; n = nn; k = H.FAIRE[coif['genre']](V, coif); mm = M[n.index('head')]; k3 = k['P'] @ mm[:3, :3].T + mm[:3, 3]; k3[:, 2] -= zc; kb_ = E.objet('coiffe', k3, k['F']); kb_.modifiers.new('c', 'COLLISION'); kb_.collision.thickness_outer = .006

    def tomber(X, repos, fixes, chemin, fin):
        ob = E.objet('capuche', X, f); vg = ob.vertex_groups.new(name='f'); vg.add([int(q) for q in fixes], 1., 'REPLACE'); ob.shape_key_add(name='Basis'); r = ob.shape_key_add(name='repos', from_mix=False); r.data.foreach_set('co', np.stack([repos[:, 0], -repos[:, 2], repos[:, 1]], 1).ravel()); r.value = 0
        for k_, (im, Y) in enumerate(chemin or []):
            sk = ob.shape_key_add(name=f'c{k_}', from_mix=False); sk.data.foreach_set('co', np.stack([Y[:, 0], -Y[:, 2], Y[:, 1]], 1).ravel()); ims = [1] + [c_[0] for c_ in chemin]
            for q, va in ((ims[k_], 0), (im, 1)) + (((ims[k_ + 2], 0),) if k_ + 2 < len(ims) else ()): sk.value = va; sk.keyframe_insert('value', frame=q)
        if chemin:
            act = ob.data.shape_keys.animation_data.action
            for c_ in [c_ for la in act.layers for st in la.strips for cb_ in st.channelbags for c_ in cb_.fcurves]:
                for kf in c_.keyframe_points: kf.interpolation = 'LINEAR'
        m_ = ob.modifiers.new('e', 'CLOTH'); st = m_.settings; st.quality = 8; st.mass = o.get('masse', .4); st.tension_stiffness = st.compression_stiffness = 25; st.shear_stiffness = 6; st.bending_model = 'ANGULAR'; st.bending_stiffness = o.get('raideur', .35); st.tension_damping = st.compression_damping = 10; st.shear_damping = 6; st.air_damping = .6; st.vertex_group_mass = 'f'; st.pin_stiffness = 1; st.rest_shape_key = r
        if o.get('bord'):          # ourlet du visage, cousu double : plus raide que le reste, il ne se plie pas en accordéon
            vb = ob.vertex_groups.new(name='bord')
            for co_, w_ in ((0, 1.), (1, .7), (2, .3)): vb.add([int(q) for q in np.unique(inv[m[idx[:, [co_, nu - 1 - co_]]]])], w_, 'REPLACE')
            st.vertex_group_bending = 'bord'; st.bending_stiffness_max = o['bord']; st.vertex_group_structural_stiffness = 'bord'; st.tension_stiffness_max = st.compression_stiffness_max = 60
        cc = m_.collision_settings; cc.distance_min = .005; cc.collision_quality = 4; cc.use_self_collision = True; cc.self_distance_min = .005; m_.point_cache.frame_end = fin; s.frame_end = fin
        for q in range(1, fin + 1): s.frame_set(q)
        e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); Y = np.zeros(len(e.vertices) * 3); e.vertices.foreach_get('co', Y); Y = Y.reshape(-1, 3); bpy.data.objects.remove(ob); return np.stack([Y[:, 0], Y[:, 2], -Y[:, 1]], 1)
    if etat == 'haut' and o.get('brut'): Y = X0
    elif etat == 'haut': Y = tomber(X0, X0 * 1., np.r_[cou, inv[np.unique(m[idx[-2:]])]] if o.get('faite') else cou, None, o.get('pose', 70))
    else:
        ch = []; piv = np.array([0, N0[:, 1].mean(), N0[:, 2].mean() - .02])
        for k_, an_ in enumerate(o.get('angles', (35, 70, 105, 135, 160))):
            Y = X0.copy(); a_ = -an_ * E.D2; v = Y[haut] - piv; lo = 1 + .10 * math.sin(an_ * E.D2); Y[haut] = piv + np.stack([v[:, 0] * (1 + an_ / 160 * 1.2), (v[:, 1] * math.cos(a_) - v[:, 2] * math.sin(a_)) * lo, (v[:, 1] * math.sin(a_) + v[:, 2] * math.cos(a_)) * lo - .06 * k_ / 4], 1); Y[haut, 1] -= o.get('tire', 0) * max(0, an_ - 100) / 75; ch.append((10 + 11 * k_, Y))
        Y = tomber(X0, X0, np.r_[cou, haut], ch, ch[-1][0] + 4); s.frame_set(1); Y = tomber(Y, X0, cou, None, o.get('pose', 80))
    T3 = np.array([t_ for q in f for t_ in ([q[:3]] if len(q) == 3 else [(q[0], q[1], q[2]), (q[0], q[2], q[3])])]); np.savez(f'sim-{nom}{TAG}-capuche.npz', P=Y, F=T3, U=U); print('capuche', nom, etat, len(Y), 'sommets', round(time.time() - t0, 1), 's')


if __name__ == '__main__': simuler(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else gens.P[sys.argv[1]].get('capuche', {}).get('etat', 'bas'))
