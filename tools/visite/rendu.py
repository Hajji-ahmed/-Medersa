# Atelier Blender : assemble les lieux, éclaire (soleil et ciel réels), rend des aperçus ou calcule les cartes de lumière.
import bpy, numpy as np, sys, os, time, json, math
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode=True
from materiaux import MAT, ajoute_reelle
RAC=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..'))
B=lambda V:np.stack([V[:,0],-V[:,2],V[:,1]],1)             # repère de la visite -> Blender (z en haut)
SOLEIL=np.array(dict(cour=[-.1155,.9613,-.2503],etages=[-.42,.82,-.39]).get(os.environ.get('JEU'),[-.281,.743,-.609])); SOLEIL/=np.linalg.norm(SOLEIL)      # dans le jeu, la cour est vue vers midi, les étages au clair de lune
METAUX={'bronze','cuivre','laiton','laiton-uni','laiton-vieux','patine','dorure'}
_im={}
def reelle(W):
    """morceaux exportés par exporter.js, rangés par lot (cour, salle, portail, porteFermee, porteOuverte)"""
    d=json.load(open(W+'/reelle.json')); b=open(W+'/reelle.bin','rb').read(); ajoute_reelle(d); L={}
    f=lambda o,n,k:np.frombuffer(b,np.float32,n*k,o).reshape(n,k).astype(float)
    for m in d['morceaux']:
        C=f(m['c'],m['nv'],3)*.45 if m['c']>=0 else None; N=f(m['n'],m['nv'],3); T=np.frombuffer(b,np.uint32,m['ni'],m['i']).reshape(-1,3).astype(int)
        L.setdefault(m['lot'],[]).append(dict(mat=m['mat'],V=f(m['p'],m['nv'],3),T=T,UV=f(m['uv'],m['nv'],2),N=N,C=C,lisse=True,lit='v' if m['inst']>1 else 'l'))
    return L
def image(W,c):
    f=os.path.join(W,c) if c.startswith('tex/') else os.path.join(RAC,c)
    if f not in _im: i=bpy.data.images.load(f); _im[f]=(i,moyenne(i))
    return _im[f]
def moyenne(i):
    a=np.empty(len(i.pixels),np.float32); i.pixels.foreach_get(a); a=a.reshape(-1,4)[::7,:3].astype(float); return np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4).mean(0)
def matiere(W,nom,plat=False):
    c,rep,alb,rug,br=MAT[nom]; m=bpy.data.materials.new(nom); m.use_nodes=True; nt=m.node_tree; bs=nt.nodes['Principled BSDF']; bs.inputs['Roughness'].default_value=rug; bs.inputs['Specular IOR Level'].default_value=.5 if br else .15
    if nom in METAUX: bs.inputs['Metallic'].default_value=.8
    att=nt.nodes.new('ShaderNodeAttribute'); att.attribute_name='teinte'; mx=nt.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=1; nt.links.new(att.outputs['Color'],mx.inputs[6])
    if c:
        im,mo=image(W,c); k=np.array(alb)/mo if alb else np.ones(3); m['k']=k.tolist(); m['moy']=(mo*k).tolist()
        if plat: mx.inputs[7].default_value=(*(mo*k),1)
        else:
            t=nt.nodes.new('ShaderNodeTexImage'); t.image=im; u=nt.nodes.new('ShaderNodeUVMap'); u.uv_map='uv'; nt.links.new(u.outputs[0],t.inputs[0]); g=nt.nodes.new('ShaderNodeMix'); g.data_type='RGBA'; g.blend_type='MULTIPLY'; g.inputs[0].default_value=1; g.inputs[7].default_value=(*k,1); nt.links.new(t.outputs[0],g.inputs[6]); nt.links.new(g.outputs[2],mx.inputs[7])
    else: m['k']=list(alb); m['moy']=list(alb); mx.inputs[7].default_value=(*alb,1)
    nt.links.new(mx.outputs[2],bs.inputs['Base Color']); return m
def tout(W):
    """tous les lieux : {lot: morceaux}"""
    import rue, etages, ville, objets; from bati import Lot, mat4; R=reelle(W); port={}
    for k in ('porteOuverte','porteFermee'): q=Lot(k); q.m=R[k]; port[k]=q
    for k,o in (('cour',(objets.fontaine,objets.veilleuse,objets.stele)),('salle',(objets.lustre,))): R[k]=[m for m in R[k] if m['mat'] not in objets.REMPLACE]+[m for f in o for m in f().m]
    L={'cour':R['cour'],'salle':R['salle'],'portail':[dict(m,V=rue.fac(m['V']),N=rue.fac(m['N'])-rue.fac(np.zeros((1,3)))) for m in R['portail']]}
    # vantail de la porte : rabattu à plat contre le mur du vestibule
    a=.208; R2=np.array([[np.cos(a),0,-np.sin(a)],[0,1,0],[np.sin(a),0,np.cos(a)]])
    for m in L['portail']:
        if m['mat'] in('reel:vantail','cedarD') and m['V'][:,2].max()<2.95 and m['V'][:,0].min()>-4.9: m['V']=(m['V']-[-4.82,0,2.85])@R2.T+[-4.80,0,2.982]; m['N']=m['N']@R2.T
    for f in (rue.facade,rue.fontaine,rue.sols,rue.mosquee,rue.en_face,lambda:etages.etages(port),etages.terrasse,etages.murs,ville.proche): q=f(); L[q.nom]=q.m
    return L
# Verrière laiteuse (photos) : un peu de soleil passe tout droit, le reste est diffusé vers le bas par une surface éclairante
VERRE=(.112,.116,.116); DIFFUS=np.array([1.506,1.632,1.871])*[.60,.62,.62]     # luminance reçue au-dessus du verre × part diffusée
def speciales():
    """verre de la verrière, eau, flamme, laiton ajouré"""
    for (n,_),m in list(_mt.items()):
        nt=m.node_tree; o=nt.nodes['Material Output']; new=nt.nodes.new; lk=nt.links.new
        if n=='verre': a=new('ShaderNodeBsdfTransparent'); a.inputs[0].default_value=(*VERRE,1); lk(a.outputs[0],o.inputs[0])
        if n=='reel:eauv': a=new('ShaderNodeBsdfTransparent'); lk(a.outputs[0],o.inputs[0])
        if n=='flamme': e=new('ShaderNodeEmission'); e.inputs[0].default_value=(1,.62,.28,1); e.inputs[1].default_value=60; lk(e.outputs[0],o.inputs[0])
        if n in('laiton','laiton-uni'): p=new('ShaderNodeLightPath'); a=new('ShaderNodeBsdfTransparent'); x=new('ShaderNodeMixShader'); lk(p.outputs['Is Shadow Ray'],x.inputs[0]); lk(nt.nodes['Principled BSDF'].outputs[0],x.inputs[1]); lk(a.outputs[0],x.inputs[2]); lk(x.outputs[0],o.inputs[0])      # la lampe du lustre éclaire à travers la tôle ajourée
LAMPES=[((-3.325,4.4+.78+.16,-9.60),(1,.60,.27),1.1),((0,2.72,-8.94),(1,.80,.56),2.6)]     # lampe à huile de la cellule, lustre de la salle (position, teinte, watts)
from etages import LANTERNES
LAMPES+=[(tuple(np.array(p)+np.array(n)*.17+[0,.02,0]),(1,.70,.42),w) for p,n,w in LANTERNES]
JOURS=[((x,5.45,-6.62),(0,-.55,-1),.62,.95,6.) for x in (-1.05,0,1.05)]+[((s*2.15,5.4,-8.95),(-s,-.6,0),1.6,.8,4.5) for s in (-1,1)]+[((6.0,y+1.75,z+.9),(-.5,-.35,-1),.4,.5,w) for y,w in ((4.4,1.6),(6.8,2.6)) for z in (-3.85,-1.1,1.65,4.0)]     # claustras hautes de la salle, petite fenêtre de chaque chambre : jour du ciel (position, direction, largeur, hauteur, watts)
def lampes(sc):
    JEU=os.environ.get('JEU','')
    for i,(p,c,w) in enumerate(LAMPES): l=bpy.data.lights.new('lampe','POINT'); l['cartes']='rdc salle' if i==1 else 'rdc salle etages' if i==2 else 'etages'; l.energy=w; l.color=c; l.shadow_soft_size=.05; o=bpy.data.objects.new('lampe',l); o.location=B(np.array([p]))[0]; sc.collection.objects.link(o)
    import mathutils
    for p,d,w,h,e in [] if JEU=='etages' else JOURS: l=bpy.data.lights.new('jour','AREA'); l['cartes']='rdc salle' if p[0]<4 else 'etages'; l['jeu']='lampes' if p[0]<4 else 'chambres'; l.shape='RECTANGLE'; l.size=w; l.size_y=h; l.energy=e; l.color=(1,.97,.92); o=bpy.data.objects.new('jour',l); o.location=B(np.array([p]))[0]; o.rotation_euler=mathutils.Vector(-B(np.array([d],float))[0]).to_track_quat('Z','Y').to_euler(); sc.collection.objects.link(o)
    if JEU: return      # la cour du jeu est à ciel ouvert
    a=(5.3,8.8); l=bpy.data.lights.new('verriere','AREA'); l['cartes']='rdc'; l.shape='RECTANGLE'; l.size,l.size_y=a; m=float(DIFFUS.max()); l.color=tuple(DIFFUS/m); l.energy=math.pi*a[0]*a[1]*m; o=bpy.data.objects.new('verriere',l); o.location=(0,0,9.60); sc.collection.objects.link(o)
def portails(sc):   # ouvertures par où entre le jour du ciel : Cycles y dirige ses rayons (bien moins de bruit à l'intérieur)
    import mathutils; from etages import fenetres,WX,NZ,UP,N2; L=[((3.38,9.10,-.48),(0,-1,0),1.06,10.9),((-5.23,1.65,3.65),(1,0,0),1.7,3.3),((-3.25,10.2,4.46),(0,0,1),.95,2.1)]+[((0,8.24,0),(0,-1,0),3.2,6.72)]*(os.environ.get('JEU')=='cour')+[((WX+.01,(a+b)/2,z),(1,0,0),w,b-a) for z,a,b,w in fenetres(-9.6,4.47,UP,N2)]; R=[]
    for i,(p,d,w,h) in enumerate(L): l=bpy.data.lights.new('portail','AREA'); l['cartes']='rdc salle etages' if os.environ.get('JEU') else 'rdc' if i==1 else 'etages'; l.shape='RECTANGLE'; l.size=w; l.size_y=h; l.cycles.is_portal=True; o=bpy.data.objects.new('portail',l); o.location=B(np.array([p]))[0]; o.rotation_euler=mathutils.Vector(-B(np.array([d],float))[0]).to_track_quat('Z','Y').to_euler(); sc.collection.objects.link(o); R.append(o)
    return R
_mt={}
def objet(W,nom,morceaux,plat=False):
    """un objet Blender par matière"""
    par={}; res=[]
    for m in morceaux: par.setdefault(m['mat'],[]).append(m)
    for mt,l in par.items():
        nv=np.cumsum([0]+[len(m['V']) for m in l]); V=B(np.concatenate([m['V'] for m in l])); T=np.concatenate([m['T']+o for m,o in zip(l,nv)]); rep=MAT[mt][1] if mt in MAT else None; U=np.concatenate([m['UV'] for m in l]); U=U/rep if rep else U
        me=bpy.data.meshes.new(nom+':'+mt); me.vertices.add(len(V)); me.vertices.foreach_set('co',V.astype(np.float32).ravel()); me.loops.add(len(T)*3); me.loops.foreach_set('vertex_index',T.astype(np.int32).ravel()); me.polygons.add(len(T)); me.polygons.foreach_set('loop_start',np.arange(0,len(T)*3,3,dtype=np.int32))
        me.polygons.foreach_set('use_smooth',np.concatenate([np.full(len(m['T']),bool(m['lisse'])) for m in l])); me.update(calc_edges=True); uv=me.uv_layers.new(name='uv'); uv.data.foreach_set('uv',U[T.ravel()].astype(np.float32).ravel())
        C=np.concatenate([np.asarray(m['C'],float) if m['C'] is not None else np.ones((len(m['V']),3)) for m in l]); a=me.color_attributes.new('teinte','FLOAT_COLOR','POINT'); a.data.foreach_set('color',np.c_[C,np.ones(len(C))].astype(np.float32).ravel())
        k=(mt,plat)
        if k not in _mt: _mt[k]=matiere(W,mt,plat)
        me.materials.append(_mt[k]); o=bpy.data.objects.new(me.name,me); bpy.context.scene.collection.objects.link(o); res.append(o)
    return res
def scene(ech=48,l=900,h=600,fort=1.):
    bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; sc.render.engine='CYCLES'; c=sc.cycles; c.samples=ech; c.use_denoising=True; c.max_bounces=6; c.diffuse_bounces=4; c.glossy_bounces=2; c.transparent_max_bounces=8; c.use_adaptive_sampling=True; c.adaptive_threshold=.03; c.sample_clamp_indirect=6; sc.render.resolution_x=l; sc.render.resolution_y=h; sc.render.use_persistent_data=True
    sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=0
    w=bpy.data.worlds.new('ciel'); sc.world=w; w.use_nodes=True; n=w.node_tree.nodes; s=n.new('ShaderNodeTexSky'); s.sky_type='MULTIPLE_SCATTERING'; s.sun_disc=False; s.sun_elevation=math.asin(SOLEIL[1]); d=B(SOLEIL[None])[0]; s.sun_rotation=math.atan2(d[0],d[1]); s.altitude=30; s.air_density=1.15; s.aerosol_density=.55; s.ozone_density=1.6
    w.node_tree.links.new(s.outputs[0],n['Background'].inputs[0]); n['Background'].inputs[1].default_value=.115*fort
    nuit=os.environ.get('JEU')=='etages'
    if nuit: import mathutils; r=n.new('ShaderNodeRGB'); r.outputs[0].default_value=(.32,.52,1.,1); w.node_tree.links.new(r.outputs[0],n['Background'].inputs[0]); n['Background'].inputs[1].default_value=.0075*fort      # nuit de pleine lune
    L=bpy.data.lights.new('soleil','SUN'); L.energy=(.11 if nuit else 5.2)*fort; L.color=(.48,.68,1.) if nuit else (1,.915,.77); L.angle=.0093; o=bpy.data.objects.new('soleil',L); sc.collection.objects.link(o); import mathutils; o.rotation_euler=mathutils.Vector(d).to_track_quat('Z','Y').to_euler(); return sc
def camera(sc,C,F,U,f,l,cx=None):
    """C position, F direction, U haut (repère visite), f focale en pixels pour une image large de l"""
    import mathutils; C,F,U=[B(np.asarray(q,float)[None])[0] for q in (C,F,U)]; F=F/np.linalg.norm(F); R=np.cross(F,U); R/=np.linalg.norm(R); U=np.cross(R,F); cam=bpy.data.cameras.new('c'); cam.sensor_fit='HORIZONTAL'; cam.sensor_width=36; cam.lens=36*f/l; cam.clip_end=4000; cam.clip_start=.03
    o=bpy.data.objects.new('c',cam); sc.collection.objects.link(o); o.matrix_world=mathutils.Matrix(((R[0],U[0],-F[0],C[0]),(R[1],U[1],-F[1],C[1]),(R[2],U[2],-F[2],C[2]),(0,0,0,1))); sc.camera=o; return o
def aces(c,expo):   # même courbe que THREE.ACESFilmicToneMapping, puis sRGB
    M1=np.array([[.59719,.35458,.04823],[.07600,.90834,.01566],[.02840,.13383,.83777]]); M2=np.array([[1.60475,-.53108,-.07367],[-.10208,1.10813,-.00605],[-.00327,-.07276,1.07602]])
    c=np.maximum(c,0)*expo/.6@M1.T; c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081); c=np.clip(c@M2.T,0,1); return np.where(c<=.0031308,c*12.92,1.055*np.maximum(c,1e-9)**(1/2.4)-.055)
def rend(sc,f,expo=1.):
    from PIL import Image
    e=f.replace('.png','.exr'); sc.render.filepath=e; sc.render.image_settings.file_format='OPEN_EXR'; sc.render.image_settings.color_depth='16'; t=time.time(); bpy.ops.render.render(write_still=True)
    i=bpy.data.images.load(e); a=np.empty(len(i.pixels),np.float32); i.pixels.foreach_get(a); w,h=i.size; a=a.reshape(h,w,4)[::-1,:,:3]; bpy.data.images.remove(i); os.remove(e); Image.fromarray((aces(a,expo)*255).astype(np.uint8)).save(f); print(os.path.basename(f),round(time.time()-t,1),'s',flush=True); return a
def vue(x,y,z,lacet,tang,fov,l,h):   # comme dans la visite : lacet 0 = vers le nord (−z)
    F=np.array([-math.sin(lacet)*math.cos(tang),math.sin(tang),-math.cos(lacet)*math.cos(tang)]); return (x,y,z),F,(0,1,0),h/2/math.tan(math.radians(fov)/2)
