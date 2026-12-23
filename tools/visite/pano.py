# Horizon à 360° vu de la terrasse : python pano.py <dossier de travail> <largeur> <échantillons>
import sys,os,time; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode=True
from rendu import *; import ville
LAT0,LAT1=-26.,13.; OEIL=(0.,10.75,0.)
def exr(sc,f):
    sc.render.filepath=f; sc.render.image_settings.file_format='OPEN_EXR'; sc.render.image_settings.color_depth='16'; sc.render.image_settings.color_mode='RGBA'; bpy.ops.render.render(write_still=True); i=bpy.data.images.load(f); a=np.empty(len(i.pixels),np.float32); i.pixels.foreach_get(a); w,h=i.size; bpy.data.images.remove(i); os.remove(f); return a.reshape(h,w,4)[::-1].copy()
def cam_pano(sc,l,la0,la1):
    cam=bpy.data.cameras.new('p'); cam.type='PANO'; cam.panorama_type='EQUIRECTANGULAR'; cam.latitude_min=math.radians(la0); cam.latitude_max=math.radians(la1); cam.longitude_min=-math.pi; cam.longitude_max=math.pi; cam.clip_end=60000; cam.clip_start=.1
    o=bpy.data.objects.new('p',cam); sc.collection.objects.link(o); o.location=B(np.array([OEIL]))[0]; o.rotation_euler=(math.pi/2,0,0); sc.camera=o; sc.render.resolution_x=l; sc.render.resolution_y=int(round(l*(la1-la0)/360)); sc.render.resolution_percentage=100
if __name__=='__main__':
    W,l,ech=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); t=time.time(); sc=scene(ech); 
    V=ville
    if os.environ.get('JEU'): import jeu as V      # JEU=horizon : la ville et l'autre rive vers 1341 (jeu.py)
    for f in (V.loin,V.horizon): L=f(); objet(W,L.nom,L.m)
    print('montage',round(time.time()-t),'s',flush=True); cam_pano(sc,l,LAT0,LAT1); sc.render.film_transparent=True; t=time.time(); a=exr(sc,W+'/p.exr'); print('ville',round(time.time()-t),'s',flush=True)
    # distance, pour le voile d'air marin
    m=bpy.data.materials.new('dist'); m.use_nodes=True; n=m.node_tree; e=n.nodes.new('ShaderNodeEmission'); c=n.nodes.new('ShaderNodeCameraData'); n.links.new(c.outputs['View Distance'],e.inputs[1]); n.links.new(e.outputs[0],n.nodes['Material Output'].inputs[0]); sc.view_layers[0].material_override=m; sc.cycles.use_denoising=False; sc.cycles.samples=6; sc.cycles.use_adaptive_sampling=False; sc.world.node_tree.nodes['Background'].inputs[1].default_value=0; sc.world.node_tree.nodes['Background'].inputs[0].default_value=(0,0,0,1)
    for q in list(sc.world.node_tree.links): sc.world.node_tree.links.remove(q)
    d=exr(sc,W+'/d.exr')[...,0]; np.savez_compressed(W+'/pano-%d.npz'%l,a=a.astype(np.float16),d=d.astype(np.float32)); print('distance',round(time.time()-t),'s')
