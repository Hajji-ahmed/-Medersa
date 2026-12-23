"""Manteau (selham) : demi-cercle de laine posé sur les épaules, tenu au cou, simulé par-dessus la robe. python manteau.py <nom>"""
import bpy, sys, math, time, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import corps as C, gens, etoffe as E, capuche as K


def simuler(nom):
    t0 = time.time(); p = gens.P[nom]; o = dict(p['manteau']); V = C.forme(p); d = np.load(f'sim-{nom}.npz'); zc = float(d['zc']); R, F, X = d['robe'], d['F'], d['corps']; import vue; s, co = vue.scene(200, 200, 4); B = C.base(); Fb = B['F'][B['G'] == 'body']; nn = C.squelette()[0]; M, _ = C.pose(V, E.posee(p)); mm = M[nn.index('neck_01')]; ne = mm[:3, :3] @ C.joints(V)['neck_01'][0] + mm[:3, 3] - [0, 0, zc]
    l = K.encolure(R, F, ne)[0]; Q = R[l]; c = Q.mean(0); zc_ = c[2]; aq = np.arctan2(Q[:, 0], Q[:, 2] - zc_); oq = np.argsort(aq); hy = lambda t: np.interp(t, np.r_[aq[oq] - 2 * np.pi, aq[oq], aq[oq] + 2 * np.pi], np.tile(Q[oq, 1], 3))
    long_, ang, ouv, pas = o.get('long', 1.12), math.radians(o.get('angle', 215)), math.radians(o.get('ouvert', 62)), .024; r0 = .085; nr = int(long_ / pas) + 1; nt = 118; rr = np.linspace(r0, r0 + long_, nr); u = np.linspace(-1, 1, nt); th = np.pi + u * (np.pi - ouv)          # π = milieu du dos ; ouvert devant
    arb = BVHTree.FromPolygons([Vector(v) for v in R], F.tolist()); P = np.zeros((nr, nt, 3))
    # départ : nappe posée au-dessus des épaules, puis tombante, toujours hors de la robe
    for j in range(nt):
        di = np.array([math.sin(th[j]), 0, math.cos(th[j])])
        for i in range(nr):
            q = rr[i]; h = q * (ang / 2 / (np.pi - ouv)); ho = min(h, .30) + max(0, h - .30) * .55; y = hy(th[j]) + .012 - .10 * min(q - r0, .22) / .22 * .5 - max(0, q - r0 - .22) * .80; P[i, j] = np.array([0, y, zc_]) + di * (ho + .012)
            t = arb.ray_cast(Vector((P[i, j, 0], c[1] + .4, P[i, j, 2])), Vector((0, -1, 0)), 1.2)
            if t[0] is not None and t[0][1] + .014 > P[i, j, 1] and i < nr * .45: P[i, j, 1] = t[0][1] + .014
    repos = np.stack([rr[:, None] * np.sin(u * ang / 2), np.zeros((nr, nt)), -rr[:, None] * np.cos(u * ang / 2)], 2).reshape(-1, 3); idx = np.arange(nr * nt).reshape(nr, nt); f = np.stack([idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]], 2).reshape(-1, 4); X0 = P.reshape(-1, 3)
    uu = np.unique(Fb); iv = np.zeros(len(V), int); iv[uu] = np.arange(len(uu))
    for ob, e in ((E.objet('corps', X[uu], iv[Fb]), .006), (E.objet('robe', R, F), .007)): ob.modifiers.new('c', 'COLLISION'); ob.collision.thickness_outer = e; ob.collision.thickness_inner = .03; ob.collision.cloth_friction = 9; ob.collision.damping = .7
    ob = E.objet('manteau', X0, f); vg = ob.vertex_groups.new(name='f'); vg.add([int(q) for q in idx[:2].ravel()], 1., 'REPLACE'); ob.shape_key_add(name='Basis'); r = ob.shape_key_add(name='repos', from_mix=False); r.data.foreach_set('co', np.stack([repos[:, 0], -repos[:, 2], repos[:, 1]], 1).ravel()); r.value = 0
    m = ob.modifiers.new('e', 'CLOTH'); st = m.settings; st.quality = 9; st.mass = .28; st.tension_stiffness = st.compression_stiffness = 28; st.shear_stiffness = 6; st.bending_model = 'ANGULAR'; st.bending_stiffness = o.get('raideur', .22); st.tension_damping = st.compression_damping = 12; st.shear_damping = 7; st.air_damping = 1.; st.vertex_group_mass = 'f'; st.pin_stiffness = 1; st.rest_shape_key = r
    cc = m.collision_settings; cc.distance_min = .005; cc.collision_quality = 4; cc.use_self_collision = True; cc.self_distance_min = .005; fin = o.get('images', 90); m.point_cache.frame_end = fin; s.frame_end = fin
    for q in range(1, fin + 1): s.frame_set(q)
    e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); Y = np.zeros(len(e.vertices) * 3); e.vertices.foreach_get('co', Y); Y = Y.reshape(-1, 3); Y = np.stack([Y[:, 0], Y[:, 2], -Y[:, 1]], 1); T3 = np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]])
    np.savez(f'sim-{nom}-manteau.npz', P=Y, F=T3, U=np.stack([repos[:, 0], repos[:, 2]], 1), agrafe=np.array([Y[idx[2, 0]], Y[idx[2, -1]]])); print('manteau', nom, len(Y), 'sommets', round(time.time() - t0, 1), 's')


if __name__ == '__main__': simuler(sys.argv[1])
