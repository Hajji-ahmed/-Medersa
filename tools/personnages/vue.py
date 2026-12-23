"""Aperçu Cycles des têtes : python vue.py <sortie.png> <angles> <nom,nom…>"""
import bpy, sys, os, numpy as np, math
from PIL import Image
import corps as C, gens
from peau import SK
def maillage(nom, V, F, T=None, FT=None):
    me = bpy.data.meshes.new(nom); me.from_pydata([(v[0], -v[2], v[1]) for v in V], [], [tuple(dict.fromkeys(f)) for f in F.tolist()]); me.update()
    if T is not None:
        uv = me.uv_layers.new(name='uv').data; k = 0
        for f, ft in zip(F.tolist(), FT.tolist()):
            vu = []
            for a, b in zip(f, ft):
                if a in vu: continue
                vu.append(a); uv[k].uv = T[b]; k += 1
    for p in me.polygons: p.use_smooth = True
    o = bpy.data.objects.new(nom, me); bpy.context.scene.collection.objects.link(o); return o
def matiere(nom, img=None, coul=None, rough=.5, sss=0, alpha=False, spec=.5):
    m = bpy.data.materials.new(nom); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rough
    b.inputs['Specular IOR Level'].default_value = spec
    if img is not None:
        t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = img; m.node_tree.links.new(t.outputs[0], b.inputs['Base Color'])
        if alpha: m.node_tree.links.new(t.outputs[1], b.inputs['Alpha'])
    if coul: b.inputs['Base Color'].default_value = (*coul, 1)
    if sss: b.inputs['Subsurface Weight'].default_value = 1; b.inputs['Subsurface Radius'].default_value = (1, .35, .2); b.inputs['Subsurface Scale'].default_value = sss
    return m
def peau(p):
    a, b, t = p['peau']; A = np.asarray(Image.open(SK + a + '.png').convert('RGB'), float) / 255; B = np.asarray(Image.open(SK + b + '.png').convert('RGB'), float) / 255
    X = np.exp(np.log(A + .02) * (1 - t) + np.log(B + .02) * t) - .02; return np.clip(X, 0, 1)
def image(nom, X):
    h, w = X.shape[:2]; im = bpy.data.images.new(nom, w, h, alpha=X.shape[2] == 4); Y = np.ones((h, w, 4), np.float32); Y[:, :, :X.shape[2]] = X[::-1]; im.pixels.foreach_set(Y.ravel()); im.update(); im.pack(); return im
def scene(w, h, spp=24):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = spp; s.cycles.use_denoising = True; s.render.resolution_x = w; s.render.resolution_y = h; s.view_settings.view_transform = 'AgX'
    wo = bpy.data.worlds.new('w'); s.world = wo; wo.use_nodes = True; wo.node_tree.nodes['Background'].inputs[0].default_value = (.55, .65, .8, 1); wo.node_tree.nodes['Background'].inputs[1].default_value = .8
    l = bpy.data.lights.new('s', 'SUN'); l.energy = 3.2; l.angle = .03; l.color = (1, .93, .82); o = bpy.data.objects.new('s', l); o.rotation_euler = (math.radians(48), 0, math.radians(38)); s.collection.objects.link(o)
    c = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', c); s.collection.objects.link(co); s.camera = co; return s, co
def viser(co, cible, ang, dist, haut=0, f=60):
    import mathutils
    a = math.radians(ang); p = mathutils.Vector((cible[0] + math.sin(a) * dist, -(cible[2] + math.cos(a) * dist), cible[1] + haut)); co.location = p; t = mathutils.Vector((cible[0], -cible[2], cible[1])); co.rotation_euler = (t - p).to_track_quat('-Z', 'Y').to_euler(); co.data.lens = f
if __name__ == '__main__':
    out, angs, noms = sys.argv[1], [float(a) for a in sys.argv[2].split(',')], sys.argv[3].split(','); w, h = 300, 380; L = []
    for n in noms:
        s, co = scene(w, h); p = gens.P[n]; V = C.forme(p); B = C.base(); k = B['G'] == 'body'; F, FT = B['F'][k], B['FT'][k]; y = V[F].mean(1)[:, 1]; q = y > C.joints(V)['neck_01'][0][1] - .12
        o = maillage('corps', V, F[q], B['T'], FT[q]); o.data.materials.append(matiere('peau', image('p', peau(p)), rough=.5, sss=.012)); sub = o.modifiers.new('s', 'SUBSURF'); sub.levels = sub.render_levels = 1
        Y = C.yeux(V); e = maillage('yeux', Y[0], Y[2], Y[1], Y[3]); im = bpy.data.images.load(C.MH + 'eyes/materials/brown_eye.png'); e.data.materials.append(matiere('oeil', im, rough=.08, alpha=True))
        H = C.joints(V)['head']; ce = (0, H[0][1] + .055, H[0][2] + .02); R = []
        for a in angs:
            viser(co, ce, a, 1.25, .02, 118); s.render.filepath = f'{os.getcwd()}/_v_{n}.png'; bpy.ops.render.render(write_still=True); R.append(Image.open(s.render.filepath).convert('RGB').copy())
        L.append(R)
    P_ = Image.new('RGB', (w * len(noms), h * len(angs)))
    for i, R in enumerate(L):
        for j, r in enumerate(R): P_.paste(r, (i * w, j * h))
    P_.save(out)
