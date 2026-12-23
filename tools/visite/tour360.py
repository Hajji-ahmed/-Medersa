# Images à 360° pour visite.html : python tour360.py <dossier de travail> terrasse|parvis-1341 <largeur> <échantillons>
# Les lieux proches sont calculés par lancer de rayons, puis posés sur l'horizon déjà calculé (pano.py) et sur le ciel (ciel.py).
import sys,os,time; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode=True
import numpy as np; from PIL import Image
import rendu, pano, rue; from rendu import scene,tout,objet,speciales,lampes,aces; from ciel import directions,ciel,disque,voile_air
W,QUOI,l,ech=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]); t=time.time(); ANCIEN=QUOI=='parvis-1341'
OEIL=(-13.6,float(rue.sol(0.))+1.62,4.0) if ANCIEN else (6.0,10.78,-5.4); EXPO=.62     # sur le parvis, face au portail ; sur la terrasse, au coin nord-est, d'où l'on voit à la fois le minaret, le fleuve et Rabat
POINTS=dict(auvent=(-6.7,7.1,3.65),frise=(-5.3,5.25,4.3),arc=(-5.3,3.6,2.45),mosquee=(-11.6,4.6,7.8),niche=(-6.2,.6,-.8),cour=(-5.2,1.0,3.65)) if ANCIEN else dict(minaret=(-49.4,19.2,23.6),regreg=(386,1.2,-110),rabat=(262,17,-302),etages=(-3.3,10.1,4.0))
for n,p in POINTS.items(): d=np.array(p)-OEIL; print(n,'lacet',round(float(np.arctan2(-d[0],-d[2])),3),'tangage',round(float(np.arctan2(d[1],np.hypot(d[0],d[2]))),3))
sc=scene(ech); L=tout(W)
if ANCIEN: from restitution import en1341; L=en1341(L)
for n in L: objet(W,n,L[n])
speciales()
for (n,_),m in rendu._mt.items():   # verrière laiteuse vue du dessus : un voile clair, le reflet du ciel, et la cour devinée dessous
    if n!='verre': continue
    nt=m.node_tree; o=nt.nodes['Material Output']; mx=nt.nodes.new('ShaderNodeMixShader'); mx.inputs[0].default_value=.62; q=nt.nodes.new('ShaderNodeBsdfTransparent'); b=nt.nodes.new('ShaderNodeBsdfPrincipled'); b.inputs['Base Color'].default_value=(.33,.37,.40,1); b.inputs['Roughness'].default_value=.10; b.inputs['Specular IOR Level'].default_value=.6
    for i,k in ((1,q),(2,b)): nt.links.new(k.outputs[0],mx.inputs[i])
    nt.links.new(mx.outputs[0],o.inputs[0])
lampes(sc); pano.OEIL=OEIL; pano.cam_pano(sc,l,-90,90); sc.cycles.max_bounces=5; sc.render.film_transparent=True; print('montage',round(time.time()-t),'s',flush=True); a=pano.exr(sc,W+'/p360-'+QUOI+'.exr'); print('rendu',round(time.time()-t),'s',flush=True)
def lit(I,x,y):   # lecture bilinéaire, en boucle dans la largeur
    h,w=I.shape[:2]; x0=np.floor(x).astype(int); y0=np.clip(np.floor(y).astype(int),0,h-2); fx=(x-x0)[...,None]; fy=np.clip(y-y0,0,1)[...,None]; g=lambda i,j:I[j,i%w]; return (g(x0,y0)*(1-fx)+g(x0+1,y0)*fx)*(1-fy)+(g(x0,y0+1)*(1-fx)+g(x0+1,y0+1)*fx)*fy
D=directions(-90,90,l,l//2); fond=ciel(D)+disque(D)
# horizon : même sphère de 420 m que dans la visite, centrée sur l'œil de pano.py
P=np.array(OEIL)-np.array((0.,10.75,0.)); b=(D*P).sum(-1); r=-b+np.sqrt(b*b-(P*P).sum()+420.**2); E=(P+D*r[...,None])/420.; z=np.load(W+'/pano-8192.npz'); I=z['a'].astype(np.float32); dist=z['d']; h,w=I.shape[:2]; al=np.clip(I[...,3:],0,1); dd=np.where(al[...,0]>.02,dist/np.maximum(al[...,0],.02),0); H=voile_air(I[...,:3]/np.maximum(al,.02),dd,directions(-26,13,w,h))*al
la=np.degrees(np.arcsin(np.clip(E[...,1],-1,1))); lo=np.arctan2(E[...,0],-E[...,2]); ok=(la>-26)&(la<13); x=(lo+np.pi)/(2*np.pi)*w-.5; y=(13-la)/39*h-.5; v=lit(np.concatenate([H,al],-1),x,y); v[~ok]=0; fond=v[...,:3]+fond*(1-v[...,3:])
al=np.clip(a[...,3:],0,1); c=a[...,:3]+fond*(1-al); np.save(W+'/p360-'+QUOI+'.npy',c.astype(np.float16)); im=Image.fromarray(np.clip(np.round(aces(c,EXPO)*255+np.random.default_rng(1).uniform(-.5,.5,c.shape)),0,255).astype(np.uint8)); im.save(W+'/p360-'+QUOI+'.png')
if l>=4096:   # et une version réduite pour les téléphones
    S=os.path.join(rendu.RAC,'assets','visite',QUOI); im.save(S+'.webp',quality=82,method=6); im.resize((4096,2048),Image.LANCZOS).save(S+'-m.webp',quality=80,method=6); print('écrit',im.size,os.path.getsize(S+'.webp')//1024,'Ko')
print(round(time.time()-t),'s')
