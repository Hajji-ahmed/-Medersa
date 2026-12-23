# Étape 3 : cuisson de la lumière.  python cuire.py <dossier> preparer | cuire <ech. cartes> <ech. sommets>
# JEU=rue, terrasse, cour ou etages devant la commande : décor du jeu (jeu.py), dans son propre dossier de travail.
# preparer : ne garde que les faces visibles d'un endroit où l'on marche, les oriente, puis les déplie (xatlas) en quatre cartes.
# cuire    : lumière diffuse directe et indirecte (Cycles) sur les cartes et sur les sommets des petites pièces.
import sys,os,time,pickle; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode=True
import numpy as np
W=sys.argv[1]; QUOI=sys.argv[2]; CARTES=['rdc','etages','rue','toits']; TAILLE=2048
SPEC={'verre','flamme','reel:eauv'}
LOTS=dict(cour='rdc',salle='rdc',murs='rdc',etages='etages',facade='rue',fontaine='rue',sols='rue',portail='rue',mosquee='rue',terrasse='toits',proche='toits'); LOTS['en-face']='rue'
ECH=dict(cour=1.,salle=.8,murs=.75,etages=1.,facade=1.15,fontaine=1.6,sols=1.,portail=1.3,mosquee=.5,terrasse=1.,proche=.20); ECH['en-face']=.75
FINS={'mosq-porte':1.9,'mosq-vantail':1.9,'marche-mosq':1.7,'marche':1.4,'seuil':1.8,'seuil-face':1.8}      # matières plus finement éclairées
SOMMET={'reel:chapiteau','reel:volute','reel:torsade','reel:anneaux','reel:couronne','marbre-vasque','laiton','laiton-uni','laiton-vieux','patine','verre-lanterne','dorure','reel:cedre','reel:rivecedre','reel:tuile','reel:colonnette','bronze','iron','gold'}
JEU=os.environ.get('JEU','')      # « rue », « terrasse », « cour » ou « etages » : décor du jeu (jeu.py) ; sinon, la visite
if JEU: import jeu; CARTES,LOTS,ECH=jeu.CARTES,jeu.LOTS,jeu.ECH
POINTS_BOIS=jeu.BOIS if JEU else dict(proche=5.,mosquee=12.)      # points de lumière par mètre sur les petites pièces (24 ailleurs)
def points_de_vue():
    if JEU: return jeu.points_de_vue()
    g=np.random.default_rng(1); from rue import sol; P=[]
    def z(n,x0,x1,z0,z1,y,h=(1.35,1.75)): x=g.uniform(x0,x1,n); zz=g.uniform(z0,z1,n); P.append(np.stack([x,(y(x,zz) if callable(y) else np.full(n,y))+g.uniform(*h,n),zz],1))
    rue_=lambda x,zz:sol(zz-3.65)
    z(170,-15.2,-6.3,-19,8,rue_); z(60,-15.5,-8.2,3.8,8.3,lambda x,zz:np.clip((zz-3.8)/4.5,0,1)*1.6-1.1); z(30,-20,-14,1.5,6.5,rue_); z(30,-6.3,-2.4,3.0,4.3,0.); z(170,-4.6,4.4,-5.75,6.2,0.); z(90,-4.6,3.7,-11.1,-6.6,0.)
    z(50,-4.6,-3.0,-5.7,4.6,4.4); z(14,-2.9,-1.5,-5.7,-4.8,4.4); z(45,-4.6,-2.55,-9.3,-6.0,4.4); z(60,-2.6,4.5,4.8,6.2,6.8); z(70,4.05,4.6,-5.75,6.2,6.8); z(30,-4.7,-2.9,5.9,6.3,6.8)
    for y0,y1,x0,x1,za,zb in ((0,2.2,-4.6,-3.9,4.6,5.9),(2.2,4.4,-3.6,-2.9,5.9,4.6),(4.4,6.8,-4.6,-3.9,4.6,5.9),(6.8,9.15,-3.6,-2.9,5.9,4.6)): t=g.random(24); P.append(np.stack([g.uniform(x0,x1,24),y0+(y1-y0)*t+1.6,za+(zb-za)*t],1))
    z(20,-4.7,-2.9,5.9,6.3,2.2); z(90,-4.6,-3.1,-6.1,4.0,9.15); z(60,-3,7,-6.1,-4.9,9.15); z(60,-2.5,7,5.7,6.3,9.15); z(90,4.8,6.9,-6.1,6.3,9.15); return np.concatenate(P)
def groupes(V,T):   # triangles voisins d'un même plan : même numéro
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    n=len(T); _,h=np.unique(np.round(V*5e3).astype(np.int64),axis=0,return_inverse=True); t=h.reshape(-1)[T]; f=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]); f/=np.maximum(np.linalg.norm(f,axis=1),1e-12)[:,None]
    e=np.concatenate([np.sort(t[:,[a,b]],1) for a,b in ((0,1),(1,2),(2,0))]); k=np.tile(np.arange(n),3); o=np.lexsort((e[:,1],e[:,0])); e,k=e[o],k[o]; m=(e[1:]==e[:-1]).all(1); a,b=k[1:][m],k[:-1][m]; d=(f[a]*f[b]).sum(1)>.9995; a,b=a[d],b[d]
    return connected_components(coo_matrix((np.ones(len(a)),(a,b)),shape=(n,n)),directed=False)[1]
def bouche(V,T,vu,tours=4):   # surfaces courbes : une face oubliée entre deux voisines visibles est reprise (petits trous dans le linge, les tuiles, les paraboles)
    n=len(T); _,h=np.unique(np.round(V*5e3).astype(np.int64),axis=0,return_inverse=True); t=h.reshape(-1)[T]; e=np.concatenate([np.sort(t[:,[a,b]],1) for a,b in ((0,1),(1,2),(2,0))]); k=np.tile(np.arange(n),3); o=np.lexsort((e[:,1],e[:,0])); e,k=e[o],k[o]; m=(e[1:]==e[:-1]).all(1); a,b=k[1:][m],k[:-1][m]
    for _ in range(tours):
        c=np.zeros((n,2),int); [(np.add.at(c[:,j],a,vu[b,j]),np.add.at(c[:,j],b,vu[a,j])) for j in (0,1)]; w=vu|(c>=2)
        if (w==vu).all(): break
        vu=w
    return vu
def paves(V,T):   # triangles consécutifs formant un parallélogramme isolé : (indice, quatre coins dans l'ordre)
    n=len(T); L=[]; C=[]
    if n<2: return np.zeros(0,int),np.zeros((0,4),int)
    cnt=np.bincount(T.ravel(),minlength=len(V)); A,B=T[:-1],T[1:]; eq=A[:,:,None]==B[:,None,:]; sh=eq.any(2); ok=sh.sum(1)==2; ia=np.argmin(sh,1); ib=np.argmin(eq.any(1),1); k=np.arange(n-1); oa=A[k,ia]; ob=B[k,ib]; s1=A[k,(ia+1)%3]; s2=A[k,(ia+2)%3]
    e=np.linalg.norm(V[oa]+V[ob]-V[s1]-V[s2],axis=1); ok&=(e<2e-3)&(cnt[oa]==1)&(cnt[ob]==1)&(cnt[s1]==2)&(cnt[s2]==2); i=0
    while i<n-1:
        if ok[i]: L.append(i); C.append((oa[i],s1[i],ob[i],s2[i])); i+=2
        else: i+=1
    return np.array(L,int),np.array(C,int).reshape(-1,4)
LBOIS=1024
def preparer():
    from embreex import rtcore_scene as r; from embreex.mesh_construction import TriangleMesh; import xatlas
    from rendu import tout; t0=time.time(); L=jeu.tout(W) if JEU else tout(W); Q=[]
    for n in L:
        for m in L[n]:
            at='toits' if n=='murs' and m['mat']=='enduit' and not JEU else LOTS[n]; lit='s' if m['mat'] in SPEC else 'v' if m['mat'] in SOMMET else m['lit']; Q.append(dict(m,lot=n,carte=at,lit=lit,C=None if m['C'] is None else np.asarray(m['C'],float),k=ECH[n]*FINS.get(m['mat'],1.)*(jeu.FINS_JEU.get((n,m['mat']),jeu.FINS_JEU.get(m['mat'],1.)) if JEU else 1.)))
    P=np.concatenate([m['V'][m['T']] for m in Q]); ip=np.concatenate([np.full(len(m['T']),i) for i,m in enumerate(Q)]); sp=np.array([m['lit']=='s' for m in Q])[ip]; n=np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]); a=np.linalg.norm(n,axis=1)/2; n/=np.maximum(2*a,1e-12)[:,None]
    sc=r.EmbreeScene(); TriangleMesh(sc,P[~sp].astype(np.float32)); vrai=np.nonzero(~sp)[0]; vp=points_de_vue(); g=np.random.default_rng(2); vu=np.zeros((len(P),2),bool)
    # a) de chaque face vers les points de vue
    ns=np.clip(np.ceil(a/.12),1,10).astype(int); it=np.repeat(np.arange(len(P)),ns); u=g.random((len(it),2)); f=u.sum(1)>1; u[f]=1-u[f]; X=P[it,0]+u[:,:1]*(P[it,1]-P[it,0])+u[:,1:]*(P[it,2]-P[it,0]); X=X*.98+P[it].mean(1)*.02
    from scipy.spatial import cKDTree; _,pr=cKDTree(vp).query(X,k=20)
    for b in range(50):
        v=vp[pr[:,b]] if b<20 else vp[g.integers(0,len(vp),len(X))]; d=v-X; l=np.linalg.norm(d,axis=1); cs=(d*n[it]).sum(1)/l; cote=(cs<0).astype(int); k=np.nonzero(~vu[it,cote]&(np.abs(cs)>.004))[0]
        if not len(k): continue
        dd=d[k]/l[k,None]; q=sc.run((X[k]+dd*.004).astype(np.float32),dd.astype(np.float32),dists=(l[k]-.02).astype(np.float32),query='OCCLUDED'); ok=k[q==-1]; vu[it[ok],cote[ok]]=True
    n1=int(vu.sum())
    # b) des points de vue vers tout l'espace
    haut=np.nonzero(vp[:,1]>(-9 if JEU else 10.2))[0]      # vues de la terrasse : beaucoup de petites pièces au loin
    for b in range(48):
        o=vp[haut[g.integers(0,len(haut),1000000)] if b%2 else g.integers(0,len(vp),1000000)]+g.uniform(-.12,.12,(1000000,3))*[1,.6,1]; d=g.normal(size=(1000000,3)); d/=np.linalg.norm(d,axis=1)[:,None]; q=sc.run(o.astype(np.float32),d.astype(np.float32),query='INTERSECT'); k=q>=0; i=vrai[q[k]]; vu[i,((d[k]*n[i]).sum(1)>0).astype(int)]=True
    n2=int(vu.sum()); o=0
    # c) un pan de mur ou de sol est gardé entier
    for m in Q:
        k=len(m['T']); s=vu[o:o+k]
        if s.any() and k>1: c=groupes(m['V'],m['T']); z=np.zeros((c.max()+1,2),bool); [np.logical_or.at(z[:,j],c,s[:,j]) for j in (0,1)]; vu[o:o+k]=z[c]
        if m['lisse'] and s.any(): vu[o:o+k]=bouche(m['V'],m['T'],vu[o:o+k])
        o+=k
    vu[a<1e-9]=False      # triangles réduits à un segment (pôles des solides de révolution)
    vu[sp]=[True,False]; print('visibilité',round(time.time()-t0,1),'s ; faces',len(P),'vues',n1,n2,int(vu.sum()),'les deux',int(vu.all(1).sum()),'cachées',int((~vu.any(1)).sum()),flush=True)
    R=[]; cache=[]; o=0; B=[]; petits=0
    for m in Q:
        k=len(m['T']); s=vu[o:o+k]; ar=a[o:o+k]; o+=k; h=~s.any(1); deux=s.all(1).any()
        if h.any(): cache.append(dict(mat=m['mat'],V=m['V'],T=m['T'][h]))
        for j in (0,1):
            t=m['T'][s[:,j]]; at=ar[s[:,j]]
            if not len(t): continue
            if j: t=t[:,::-1]
            lots=[(m['lit'],np.ones(len(t),bool))]; iq=None
            if m['lit']=='v':   # grandes faces : carte ; pavés : carte des bois ; reste : sommets
                iq,cq=paves(m['V'],t); e=lambda x,y:np.linalg.norm(m['V'][cq[:,x]]-m['V'][cq[:,y]],axis=1); gr=(e(0,1)*e(1,2)>1.2) if len(iq) else np.zeros(0,bool); mq=np.zeros(len(t),bool); mq[iq[~gr]]=True; mq[iq[~gr]+1]=True; ml=~mq&(at>.03); lots=[('q',mq),('l',ml),('v',~mq&~ml)]
            for lit,sel in lots:
                if not sel.any(): continue
                i,inv=np.unique(t[sel],return_inverse=True); V=m['V'][i]; q=dict(mat=m['mat'],lot=m['lot'],carte=m['carte'],lit=lit,k=m['k'],lisse=m['lisse'],V=V,T=inv.reshape(-1,3),UV=m['UV'][i],C=None if m['C'] is None else m['C'][i])
                if j and deux: nn=np.zeros_like(V); T=q['T']; fn=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]); [np.add.at(nn,T[:,c],fn) for c in range(3)]; q['V']=V+nn/np.maximum(np.linalg.norm(nn,axis=1),1e-9)[:,None]*.0012
                if lit=='q': _,q['Q']=paves(q['V'],q['T']); assert len(q['Q'])*2==len(q['T']),(len(q['Q']),len(q['T']))
                R.append(q)
    # carte des bois : un petit rectangle de points par face, lu entre les centres des points extrêmes (donc sans marge)
    l=[q for q in R if q['lit']=='q']; dens=np.concatenate([np.full(len(q['Q']),POINTS_BOIS.get(q['lot'],24.)) for q in l]); c4=np.concatenate([q['V'][q['Q']] for q in l]); lu=np.linalg.norm(c4[:,1]-c4[:,0],axis=1); lv=np.linalg.norm(c4[:,3]-c4[:,0],axis=1); nb=lambda x:np.where(x<.07,1,np.clip(np.round(x*dens),2,96)).astype(int); nu,nv=nb(lu),nb(lv); tr=nv>nu; wq,hq=np.where(tr,nv,nu),np.where(tr,nu,nv); X0=np.zeros(len(wq),int); Y0=X0.copy(); x=y=0; hr=0
    for i in np.lexsort((-wq,-hq)):
        if hq[i]!=hr or x+wq[i]>LBOIS: y+=hr; x=0; hr=hq[i]
        X0[i],Y0[i]=x,y; x+=wq[i]
    HB=int(np.ceil((y+hr)/4)*4); f0=0
    for q in l:
        m=len(q['Q']); s=slice(f0,f0+m); f0+=m; q['R']=np.stack([X0[s],Y0[s],wq[s],hq[s],tr[s]],1); uv=np.zeros((len(q['V']),2)); fu=np.array([0,1,1,0]); fv=np.array([0,0,1,1]); t_=tr[s][:,None]; a_=np.where(t_,fv,fu); b_=np.where(t_,fu,fv); uv[q['Q'],0]=(X0[s][:,None]+.5+a_*(wq[s][:,None]-1))/LBOIS; uv[q['Q'],1]=(Y0[s][:,None]+.5+b_*(hq[s][:,None]-1))/HB; uv[:,1]=1-uv[:,1]; q['UV2']=uv
    print('carte des bois',LBOIS,HB,'points',int((wq*hq).sum()),'faces',len(wq),{t:sum(len(q['T']) for q in R if q['lit']==t) for t in 'lqvs'},flush=True)
    for c in CARTES:
        l=[q for q in R if q['carte']==c and q['lit']=='l']; o=np.cumsum([0]+[len(q['V']) for q in l]); V=np.concatenate([q['V']*q['k'] for q in l]); T=np.concatenate([q['T']+x for q,x in zip(l,o)]); t=time.time(); a=xatlas.Atlas(); a.add_mesh(V.astype(np.float32),T.astype(np.uint32)); co=xatlas.ChartOptions(); co.max_cost=3.; po=xatlas.PackOptions(); po.resolution=TAILLE; po.padding=3; po.bilinear=True; po.create_image=False
        tpu=0
        a.generate(co,po); tpu=a.texels_per_unit*min(1,TAILLE/max(a.width,a.height))*(1. if a.atlas_count==1 else .7)
        for _ in range(7):
            if a.atlas_count==1 and max(a.width,a.height)<=TAILLE: break
            tpu*=.965; po.resolution=0; po.texels_per_unit=tpu; b=xatlas.Atlas(); b.add_mesh(V.astype(np.float32),T.astype(np.uint32)); b.generate(co,po); a=b
        vm,ix,uv=a[0]; dim=max(a.width,a.height); uv=uv*np.array([a.width,a.height])/dim; uv[:,1]=1-uv[:,1]
        np.savez(W+'/lm-'+c+'.npz',vm=vm,ix=ix,uv=uv); print(c,'faces',len(T),'sommets',len(vm),'atlas',a.width,a.height,a.atlas_count,'texels/m',round(a.texels_per_unit,1),'occupation',round(a.get_utilization(0),2),round(time.time()-t,1),'s',flush=True)
    pickle.dump(dict(R=R,cache=cache,HB=HB),open(W+'/prep.pkl','wb')); print('total',round(time.time()-t0),'s')
def cuire(e1,e2,seules=None):
    import bpy; from rendu import scene,B,lampes,portails,reelle,moyenne,image,VERRE; from materiaux import MAT; reelle(W); D=pickle.load(open(W+'/prep.pkl','rb')); sc=scene(e1); c=sc.cycles; c.use_adaptive_sampling=False; c.max_bounces=8; c.diffuse_bounces=7; c.sample_clamp_indirect=4; lampes(sc); portails(sc); JEU and jeu.lampes(sc); mats={}
    def mat(n,img=None):
        k=(n,img.name if img else '')
        if k in mats: return mats[k]
        f,rep,alb,rug,br=MAT[n]; m=bpy.data.materials.new(n+k[1]); m.use_nodes=True; nt=m.node_tree; o=nt.nodes['Material Output']; new=nt.nodes.new; lk=nt.links.new
        if n=='verre': a=new('ShaderNodeBsdfTransparent'); a.inputs[0].default_value=(*VERRE,1); lk(a.outputs[0],o.inputs[0]); mats[k]=m; return m
        if f:
            im,mo=image(W,f); al=tuple(alb) if alb else tuple(mo)
        else: al=alb
        d=new('ShaderNodeBsdfDiffuse'); at=new('ShaderNodeAttribute'); at.attribute_name='teinte'; mx=new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=1; mx.inputs[7].default_value=(*al,1); lk(at.outputs['Color'],mx.inputs[6]); lk(mx.outputs[2],d.inputs[0]); lk(d.outputs[0],o.inputs[0])
        if n in('laiton','laiton-uni'): p=new('ShaderNodeLightPath'); a=new('ShaderNodeBsdfTransparent'); x=new('ShaderNodeMixShader'); lk(p.outputs['Is Shadow Ray'],x.inputs[0]); lk(d.outputs[0],x.inputs[1]); lk(a.outputs[0],x.inputs[2]); lk(x.outputs[0],o.inputs[0])      # tôle ajourée : la lampe du lustre éclaire la salle au travers
        if img: t=new('ShaderNodeTexImage'); t.image=img; nt.nodes.active=t; t.select=True
        mats[k]=m; return m
    def obj(nom,l,img=None,lm=None):
        o=np.cumsum([0]+[len(q['V']) for q in l]); V=B(np.concatenate([q['V'] for q in l])); T=np.concatenate([q['T']+x for q,x in zip(l,o)]); me=bpy.data.meshes.new(nom); me.vertices.add(len(V)); me.vertices.foreach_set('co',V.astype(np.float32).ravel()); me.loops.add(len(T)*3); me.loops.foreach_set('vertex_index',T.astype(np.int32).ravel()); me.polygons.add(len(T)); me.polygons.foreach_set('loop_start',np.arange(0,len(T)*3,3,dtype=np.int32)); me.polygons.foreach_set('use_smooth',np.concatenate([np.full(len(q['T']),bool(q.get('lisse'))) for q in l])); me.update(calc_edges=True)
        C=np.concatenate([q['C'] if q.get('C') is not None else np.ones((len(q['V']),3)) for q in l]); a=me.color_attributes.new('teinte','FLOAT_COLOR','POINT'); a.data.foreach_set('color',np.c_[C,np.ones(len(C))].astype(np.float32).ravel()); noms=sorted({q['mat'] for q in l}); [me.materials.append(mat(n,img)) for n in noms]; me.polygons.foreach_set('material_index',np.concatenate([np.full(len(q['T']),noms.index(q['mat'])) for q in l]).astype(np.int32))
        if lm is not None: u=me.uv_layers.new(name='lm'); u.data.foreach_set('uv',lm.astype(np.float32).ravel())
        ob=bpy.data.objects.new(nom,me); sc.collection.objects.link(ob); return ob
    R=D['R']; obj('cache',[q for q in D['cache'] if q['mat'] not in SPEC]); JEU or obj('verre',[q for q in R if q['mat']=='verre']); O={}; I={}
    for c_ in CARTES: z=np.load(W+'/lm-'+c_+'.npz'); I[c_]=bpy.data.images.new('lm-'+c_,TAILLE,TAILLE,float_buffer=True); I[c_].colorspace_settings.name='Non-Color'; O[c_]=obj('carte-'+c_,[q for q in R if q['carte']==c_ and q['lit']=='l'],I[c_],z['uv'][z['ix'].ravel()])
    obj('petites',[q for q in R if q['lit'] in('v','q')]); bk=sc.render.bake; bk.use_pass_direct=True; bk.use_pass_indirect=True; bk.use_pass_color=False
    # à l'intérieur, calculs séparés puis additionnés : lampes, petites fenêtres des chambres, soleil et ciel (sinon les plus faibles sont noyées dans le bruit)
    fond=sc.world.node_tree.nodes['Background'].inputs[1]; jour=fond.default_value; JEUX=lambda carte:{**dict(rdc=(('lampes',1.2),('ciel',.9)),etages=(('lampes',1.),('chambres',.5),('ciel',1.4))),**(dict(rue=(('ciel',.6),('echoppe',.4)),salle=(('lampes',1.2),('ciel',.9)),etages=(('lampes',1.2),('ciel',1.))) if JEU else {})}.get(carte,(('ciel',.6),))      # (lumières allumées, part des échantillons)
    def allume(carte,jeu):
        fond.default_value=jour if jeu=='ciel' else 0.
        for o in bpy.data.objects:
            if o.type!='LIGHT': continue
            p=o.data.type=='AREA' and o.data.cycles.is_portal; sien='ciel' if p or o.data.type=='SUN' else o.data.get('jeu','lampes'); o.hide_render=sien!=jeu or ('cartes' in o.data and carte not in o.data['cartes'].split())
    def choisir(o): [x.select_set(False) for x in bpy.data.objects]; o.select_set(True); bpy.context.view_layer.objects.active=o
    def points(P,N,ech):   # lumière reçue en des points donnés : de minuscules triangles, invisibles pour le reste de la scène
        N=np.where(np.linalg.norm(N,axis=1)[:,None]<.5,[[0.,1.,0.]],N)
        t=np.cross(N,np.where(np.abs(N[:,1:2])<.9,[[0,1,0]],[[1,0,0]])); t/=np.linalg.norm(t,axis=1)[:,None]; b=np.cross(N,t); V=np.stack([P+N*.0015+4e-4*(np.cos(a)*t+np.sin(a)*b) for a in (0,2.0944,4.1888)],1).reshape(-1,3); T=np.arange(len(V)).reshape(-1,3); o=obj('points',[dict(mat='lin',V=V,T=T)]); at=o.data.color_attributes.new('lum','FLOAT_COLOR','POINT'); o.data.color_attributes.active_color=at
        for x in ('visible_camera','visible_diffuse','visible_glossy','visible_transmission','visible_shadow','visible_volume_scatter'): setattr(o,x,False)
        c.samples=ech; choisir(o); bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'},target='VERTEX_COLORS'); v=np.empty(len(V)*4,np.float32); o.data.color_attributes['lum'].data.foreach_get('color',v); bpy.data.objects.remove(o); return v.reshape(-1,3,4)[...,:3].mean(1)
    if not seules or 'petites' in seules:
        t=time.time(); P=[];N=[];K=[];LK=[]; vs=[q for q in R if q['lit']=='v']; qs=[q for q in R if q['lit']=='q']
        for q in vs:
            V,T=q['V'],q['T']; fn=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]); q['ar']=np.linalg.norm(fn,axis=1); vn=np.zeros_like(V); [np.add.at(vn,T[:,k],fn) for k in range(3)]; vn/=np.maximum(np.linalg.norm(vn,axis=1),1e-12)[:,None]; fn=fn/np.maximum(q['ar'],1e-12)[:,None]
            for k in range(3): w=np.full(3,.2); w[k]=.6; P.append(np.einsum('k,nkj->nj',w,V[T])); m=np.einsum('k,nkj->nj',w,vn[T]) if q['lisse'] else fn; m=np.where((m*fn).sum(1)[:,None]>.2,m,fn); N.append(m/np.maximum(np.linalg.norm(m,axis=1),1e-9)[:,None]); K.append(q['carte']); LK.append(len(T))
        G=[]
        for q in qs:
            V=q['V'][q['Q']]; fn=np.cross(V[:,1]-V[:,0],V[:,3]-V[:,0]); fn/=np.maximum(np.linalg.norm(fn,axis=1),1e-12)[:,None]; f0=np.cross(q['V'][q['T'][::2,1]]-q['V'][q['T'][::2,0]],q['V'][q['T'][::2,2]]-q['V'][q['T'][::2,0]]); fn*=np.sign((fn*f0).sum(1))[:,None]
            for c4,n,(x,y,w,h,tr) in zip(V,fn,q['R']):
                a=c4[1]-c4[0]; b=c4[3]-c4[0]
                if tr: a,b=b,a
                j,i=np.mgrid[0:h,0:w]; j,i=j.ravel(),i.ravel(); G.append(np.stack([y+j,x+i],1))
                for su,sv in ((.25,.3),(.75,.7)): P.append(c4[0]+((i+su)/w)[:,None]*a+((j+sv)/h)[:,None]*b); N.append(np.broadcast_to(n,(len(i),3))); K.append(q['carte']); LK.append(len(i))
        # deux points par case, rangés case par case
        P,N=np.concatenate(P),np.concatenate(N); K=np.array([CARTES.index(k) for k in K]).repeat(LK); v=np.zeros((len(P),3),np.float32)
        for i,k in enumerate(CARTES):
            for j,part in JEUX(k):
                if (K==i).any(): allume(k,j); v[K==i]+=points(P[K==i],N[K==i],max(1,round(e2*part)))
        print('points',len(P),round(time.time()-t),'s',flush=True); k=0; S=[]
        for q in vs:
            T=q['T']; m=len(T); l=v[k:k+3*m].reshape(3,m,3); k+=3*m; lm=l.mean(2); hi=np.zeros(len(q['V'])); [np.maximum.at(hi,T[:,j],lm[j]) for j in range(3)]; num=np.zeros((len(q['V']),3)); den=np.zeros(len(q['V']))
            for j in range(3): w=q['ar']*np.where(lm[j]>.06*hi[T[:,j]],1.,.03); np.add.at(num,T[:,j],l[j]*w[:,None]); np.add.at(den,T[:,j],w)
            S.append(num/np.maximum(den,1e-12)[:,None])
        np.save(W+'/lum-sommets.npy',np.concatenate(S).astype(np.float32)); A=np.zeros((D['HB'],LBOIS,4),np.float32)
        for g_ in G: m=len(g_); A[g_[:,0],g_[:,1],:3]=(v[k:k+m]+v[k+m:k+2*m])/2; A[g_[:,0],g_[:,1],3]=1; k+=2*m
        for q in qs:   # lissage à l'intérieur de chaque face, cases noyées dans un mur ignorées
            for x,y,w,h,tr in q['R']:
                if w*h<3: continue
                z=A[y:y+h,x:x+w,:3]; lm=z.mean(2); ok=(lm>.04*np.percentile(lm,80)).astype(np.float32); f=lambda a:sum(p*np.pad(a,((1,1),(1,1))+((0,0),)*(a.ndim-2))[1+dy:h+1+dy,1+dx:w+1+dx] for dy,dx,p in ((0,0,4),(0,1,1),(0,-1,1),(1,0,1),(-1,0,1))); d=f(ok); m=f(z*ok[...,None]); A[y:y+h,x:x+w,:3]=np.where(d[...,None]>0,m/np.maximum(d,1e-6)[...,None],z)
        np.save(W+'/lum-bois.npy',A)
    for c_ in CARTES:
        if seules and c_ not in seules: continue
        t=time.time()
        A=0.
        for j,k in JEUX(c_): allume(c_,j); c.samples=max(1,round(e1*k)); choisir(O[c_]); bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'},margin=10,margin_type='EXTEND',use_clear=True,uv_layer='lm'); v=np.empty(TAILLE*TAILLE*4,np.float32); I[c_].pixels.foreach_get(v); v=v.reshape(TAILLE,TAILLE,4)[::-1]; A=A+v; os.environ.get('PASSES') and np.save(W+'/pas-'+c_+'-'+j+'.npy',v); print(' ',c_,j,round(time.time()-t),'s',flush=True)
        A[...,3]=np.clip(A[...,3],0,1); np.save(W+'/lum-'+c_+'.npy',A.astype(np.float32))
        print(c_,round(time.time()-t),'s',flush=True)
if __name__=='__main__':
    if QUOI=='preparer': preparer()
    else: cuire(int(sys.argv[3]),int(sys.argv[4]),sys.argv[5:] or None)
