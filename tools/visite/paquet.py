# Étape 4 : débruite la lumière, compresse et écrit ce que charge la visite : assets/visite/decor.bin(.gz), lum-*.webp, mat-*.webp, horizon-*.webp (avec JEU=… : le décor du jeu, assets/jeu/)
import sys,os,json,pickle,gzip,time; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode=True
import numpy as np; from PIL import Image
W=sys.argv[1]; RAC=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..')); S=os.path.join(RAC,'assets','visite'); CARTES=['rdc','etages','rue','toits']; JEU=os.environ.get('JEU','')
if JEU: from jeu import CARTES; S=os.path.join(RAC,'assets','jeu',*[JEU]*bool(CARTES))      # JEU=rue|terrasse : assets/jeu/<lieu>/ ; JEU=horizon : assets/jeu/
os.makedirs(S,exist_ok=True)
srgb=lambda l:np.where(l<=.0031308,l*12.92,1.055*np.maximum(l,1e-9)**(1/2.4)-.055); lin=lambda a:np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4); g=np.random.default_rng(3)
# luminance maximale gardée dans chaque carte (au-delà : blanc éclatant)
MAXI=dict(rdc=1.0,etages=.75,rue=2.0,toits=2.0,bois=2.0)
if JEU: MAXI['salle']=1.0      # la cour du jeu a deux cartes : la cour, la salle de prière
TEINTE=((-1.1,2.4),(-3.2,4.4))      # rouge/clarté et bleu/clarté : plus petite valeur et étendue, en puissances de deux (mêmes nombres dans LUMIERE, medersa3d.js)
# à l'intérieur, l'écart entre clair et sombre est resserré, comme sur les photos au téléphone : puissance, luminance qui reste inchangée
SERRE=dict(rdc=(.66,.22),etages=(.82,.08))
if JEU: SERRE.update(rdc=(.56,.22),salle=SERRE['rdc'])      # la cour à ciel ouvert : grand soleil et galeries à l'ombre dans la même vue
def serre(a,c):
    if c not in SERRE: return a
    p,r=SERRE[c]; l=np.maximum(a@np.array([.2126,.7152,.0722]),2e-4)
    if JEU=='cour': a=a+(l[...,None]-a)*(.55*np.clip((a[...,2]-a[...,0])/np.maximum(a[...,2],1e-4)/.45,0,1))[...,None]      # l'œil s'habitue au bleu du ciel dans l'ombre
    return a*((l/r)**(p-1))[...,None]
def debruite(a):
    import pyoidn; d=pyoidn.Device(); d.commit(); a=np.ascontiguousarray(a.astype(np.float32)); o=np.zeros_like(a); f=pyoidn.Filter(d,'RTLightmap') if True else None
    f.set_image('color',a,pyoidn.OIDN_FORMAT_FLOAT3,a.shape[1],a.shape[0]); f.set_image('output',o,pyoidn.OIDN_FORMAT_FLOAT3,a.shape[1],a.shape[0]); f.set_bool('hdr',True); f.commit(); f.execute(); return o
def remplir(a,al,n=24):   # prolonge les bords des îlots, pour que rien de noir ne bave au filtrage
    import cv2; a=a.copy(); m=(al>0).astype(np.float32); k=np.ones((3,3),np.float32)
    for _ in range(n):
        if m.all(): break
        s=cv2.filter2D(m,-1,k,borderType=cv2.BORDER_CONSTANT); b=np.stack([cv2.filter2D(a[...,c]*m,-1,k,borderType=cv2.BORDER_CONSTANT) for c in range(3)],-1); n_=(m==0)&(s>0); a[n_]=b[n_]/s[n_][:,None]; m[n_]=1
    a[m==0]=a[m>0].mean(0); return a
def calme(v):   # lumière prête à débruiter ; les surfaces cachées, où ne tombent que quelques rayons égarés, deviennent unies
    import cv2; ok=v[...,:3].mean(2)>2e-4; a=remplir(v[...,:3],v[...,3]*ok); w=np.clip((cv2.blur(ok.astype(np.float32),(33,33))-.1)/.15,0,1)[...,None]; return (a*w+cv2.GaussianBlur(v[...,:3],(0,0),12)*(1-w)).astype(np.float32)      # cases sans lumière du tout : noyées dans un mur
def planche(a,c,n):
    """image grise d'une carte de lumière : la clarté en grand (racine quatrième), puis, réduits et côte à côte, rouge/clarté et bleu/clarté en puissances de deux. Les couleurs d'un WebP sont trop grossières pour les pièces sombres."""
    import cv2; d=lambda x,s:cv2.resize(x.astype(np.float32),(s,s),interpolation=cv2.INTER_AREA) if x.shape[0]!=s else x; k=np.array([.2126,.7152,.0722]); m=n//256; s=n//2-2*m; l=np.clip(np.hypot(d(a,n)@k,.0012)/MAXI[c],0,1)**.25*255+g.uniform(-.5,.5,(n,n)); p=np.maximum(d(a,s),1e-5); y=p@k; w=np.clip((y-.0015)/.0045,0,1); f=cv2.GaussianBlur(p,(0,0),n/170); z=f@k      # presque sans lumière : ni bruit ni teinte propre, celle des environs
    T=[np.pad(np.clip((w*np.log2(p[...,i]/y)+(1-w)*np.log2(f[...,i]/z)-o)/e,0,1)*255,m,mode='edge') for i,o,e in ((0,*TEINTE[0]),(2,*TEINTE[1]))]; return Image.fromarray(np.clip(np.round(np.concatenate([l,np.repeat(l[-1:],2*m,0),np.concatenate(T,1)])),0,255).astype(np.uint8))
def cartes(q=84):
    for c in CARTES:
        f=W+'/lum-'+c+'.npy'
        if not os.path.exists(f): continue
        t=time.time(); v=np.load(f); a=serre(debruite(calme(v)),c)
        planche(a,c,2048).save(S+'/lum-'+c+'.webp',quality=q,method=6); planche(a,c,1024).save(S+'/lum-'+c+'-m.webp',quality=q+2,method=6); print(c,'moy',a.mean((0,1)).round(3),'p99',np.percentile(a,99.7).round(2),os.path.getsize(S+'/lum-'+c+'.webp')//1024,'Ko',round(time.time()-t,1),'s',flush=True)
def bois():
    v=np.load(W+'/lum-bois.npy')[...,:3].copy()
    for q in pickle.load(open(W+'/prep.pkl','rb'))['R']:
        if q['lit']=='q' and q['carte'] in SERRE:
            for x,y,w,h,_ in q['R']: v[y:y+h,x:x+w]=serre(v[y:y+h,x:x+w],q['carte'])
    a=np.clip(srgb(np.clip(v/MAXI['bois'],0,1))*255,0,255); m=a.mean(2,keepdims=True); a=np.round(m/2)*2+np.round((a-m)/4)*4; Image.fromarray(np.clip(a,0,255).astype(np.uint8)).save(S+'/lum-bois.webp',lossless=True,method=6,quality=100); print('bois',v.shape,os.path.getsize(S+'/lum-bois.webp')//1024,'Ko')
def matieres(noms):
    """copie en webp les images fabriquées ; renvoie {matière: description}"""
    from materiaux import MAT; from rendu import moyenne; M={}; vus={}
    for n in noms:
        f,rep,alb,rug,br=MAT[n]; d=dict(rep=None if rep is None else list(rep),br=br,rug=rug)
        if f:
            if f.startswith('tex/'):
                if f not in vus:
                    im=Image.open(W+'/'+f); a=im.mode=='RGBA' and np.asarray(im)[...,3].min()<250; im=im if a else im.convert('RGB'); k='mat-'+os.path.basename(f)[:-4].replace('js-','').replace('reel_','')+'.webp'; d_='assets/jeu/' if JEU and not os.path.exists(RAC+'/assets/visite/'+k) else 'assets/visite/'; JEU and d_=='assets/visite/' or im.save(RAC+'/'+d_+k,quality=84,method=6); vus[f]=d_+k      # le jeu reprend les images de la visite
                d['carte']=vus[f]
            else: d['carte']=f
            p=np.asarray(Image.open(W+'/'+f if f.startswith('tex/') else os.path.join(RAC,f)).convert('RGB')).reshape(-1,3)[::5].astype(float)/255; d['k']=(np.array(alb)/lin(p).mean(0)).round(4).tolist() if alb else [1,1,1]
        else: d['k']=[round(float(x),4) for x in alb]
        M[n]=d
    return M
def decor():
    from rendu import reelle; from materiaux import MAT; reelle(W); D=pickle.load(open(W+'/prep.pkl','rb')); R=D['R']; lum=np.load(W+'/lum-sommets.npy'); o=0
    for q in R:
        if q['lit']=='v': q['L']=serre(lum[o:o+len(q['V'])],q['carte']); o+=len(q['V'])
    LM={}
    for c in CARTES:
        l=[q for q in R if q['carte']==c and q['lit']=='l']; z=np.load(W+'/lm-'+c+'.npz'); vm,ix,uv=z['vm'],z['ix'],z['uv']; of=np.cumsum([0]+[len(q['V']) for q in l]); ft=np.cumsum([0]+[len(q['T']) for q in l])
        for q,a,f0,f1 in zip(l,of,ft[:-1],ft[1:]): t=ix[f0:f1]; u,inv=np.unique(t,return_inverse=True); s=vm[u]-a; q['T']=inv.reshape(-1,3); q['UV2']=uv[u]; q['V']=q['V'][s]; q['UV']=q['UV'][s]; q['C']=None if q['C'] is None else q['C'][s]
    G={}
    SONDE=dict(salle='salle',cour='cour',murs='cour',etages='etages',terrasse='air',proche='air')      # lieu dont la matière brillante reflète l'image
    if JEU: SONDE=dict.fromkeys(SONDE,dict(terrasse='air',cour='cour',etages='etages').get(JEU,'rue')); JEU=='cour' and SONDE.update(salle='salle')
    sonde=lambda q:'salle' if JEU=='cour' and q['lot']=='objets' and q['V'][:,2].mean()<-6.5 else SONDE.get(q['lot'],dict(terrasse='air',cour='cour',etages='etages').get(JEU,'rue'))
    for q in R: b=MAT[q['mat']][4]>0; G.setdefault((q['lit'],q['carte'] if q['lit']=='l' else zone(q),q['mat'],sonde(q) if b else '',q['lot'] if q['lot'] in('mosquee','proche') else ''),[]).append(q)
    noms=sorted({k[2] for k in G}); M=matieres(noms); blob=bytearray(); H=dict(mat=M,maxi=MAXI,morceaux=[]); nv=nt=0
    def ajoute(a): 
        while len(blob)%4: blob.append(0)
        p=len(blob); blob.extend(a.tobytes()); return p
    def delta(a): d=np.diff(a.astype(np.int32),axis=0,prepend=np.zeros((1,a.shape[1]),np.int32)); return (d&0xffff).astype(np.uint16).T.copy()      # écarts successifs, par colonne : se compresse bien
    for (lit,c,m,sd,_),l in sorted(G.items()):
        V=[];T=[];U=[];U2=[];C=[];N=[]; o=0
        for q in l:
            r=M[m]['rep']; V.append(q['V']); T.append(q['T']+o); U.append(q['UV']/r if r else q['UV']); o+=len(q['V']); t=q['C'] if q['C'] is not None else np.ones((len(q['V']),3))
            if lit in 'lq': U2.append(q['UV2']); C.append(t)
            else: C.append(np.clip(t*q['L'],0,4) if lit=='v' else t)
            if M[m]['br']>0 or lit=='s':
                n=np.zeros_like(q['V']); fn=np.cross(q['V'][q['T'][:,1]]-q['V'][q['T'][:,0]],q['V'][q['T'][:,2]]-q['V'][q['T'][:,0]]); [np.add.at(n,q['T'][:,i],fn) for i in range(3)]; N.append(n/np.maximum(np.linalg.norm(n,axis=1),1e-9)[:,None])
        V,T,U,C=map(np.concatenate,(V,T,U,C)); U=U-np.floor(U.min(0)) if M[m].get('carte') else U*0
        for s0 in range(0,1):
            d=dict(m=m,lit=lit,c=c,z=sd,nv=len(V),nt=len(T)); k=2.**-11      # sommets posés sur une grille commune d'un demi-millimètre : aucune fente entre deux pièces voisines
            while (np.ceil(V.max(0)/k)-np.floor(V.min(0)/k)).max()>65535: k*=2
            a=np.floor(V.min(0)/k); d['p']=[ajoute(delta((np.round(V/k)-a).astype(np.uint16))),(a*k).tolist(),[k*65535]*3]
            if M[m].get('carte'): a,b=U.min(0),U.max(0); e=np.maximum(b-a,1e-6); d['uv']=[ajoute(delta(np.round((U-a)/e*65535).astype(np.uint16))),a.round(6).tolist(),e.round(7).tolist()]
            if lit in 'lq': d['uv2']=ajoute(delta(np.round(np.clip(np.concatenate(U2),0,1)*65535).astype(np.uint16)))
            if lit=='v' or np.abs(C-1).max()>1e-3: e=float(np.percentile(C,99.9))+1e-4 if lit=='v' else float(C.max()); d['c4']=[ajoute(np.round(np.sqrt(np.clip(C/e,0,1))*255).astype(np.uint8).T.copy()),round(e,5)]
            if N: d['n']=ajoute(np.round(np.concatenate(N)*127).astype(np.int8).T.copy())
            i=T.ravel().astype(np.int64); d['i']=[ajoute((np.diff(i,prepend=0)&0xffffffff).astype(np.uint32) if len(V)>65535 else (np.diff(i,prepend=0)&0xffff).astype(np.uint16)),4 if len(V)>65535 else 2]; H['morceaux'].append(d); nv+=len(V); nt+=len(T)
    h=json.dumps(H,separators=(',',':'),ensure_ascii=False).encode(); h+=b' '*(-len(h)%4); b=np.array([len(h)],np.uint32).tobytes()+h+bytes(blob); open(S+'/decor.bin','wb').write(b); z=gzip.compress(b,9); open(S+'/decor.bin.gz','wb').write(z); print('morceaux',len(H['morceaux']),'sommets',nv,'triangles',nt,'brut',len(b)//1024,'Ko, compressé',len(z)//1024,'Ko')
def zone(q):   # petites pièces regroupées par lieu, pour ne dessiner que ce qui peut se voir
    x,y,z=q['V'].mean(0); l=q['lot']; l=('salle' if z<-6.5 else 'cour') if JEU=='cour' and l=='objets' else 'etages' if l=='objets' else l; return l if l in('cour','salle','etages','terrasse','proche','mosquee') else 'rue'
def horizon():
    from ciel import directions,ciel,voile_air; z=np.load(W+'/pano-8192.npz'); a,d=z['a'].astype(np.float32),z['d']; w,h=a.shape[1],a.shape[0]; D=directions(-26,13,w,h); al=np.clip(a[...,3:],0,1); dd=np.where(al[...,0]>.02,d/np.maximum(al[...,0],.02),0); c=voile_air(a[...,:3]/np.maximum(al,.02),dd,D); c=c*al+ciel(D)*(1-al); b=np.clip(srgb(np.clip(c/1.6,0,1))*255+g.uniform(-.5,.5,c.shape),0,255).astype(np.uint8); im=Image.fromarray(b)
    for i in (0,1): k=im.crop((i*w//2,0,(i+1)*w//2,h)); k.save(S+'/horizon-%d.webp'%i,quality=82,method=6); k.resize((2048,h//2),Image.LANCZOS).save(S+'/horizon-%d-m.webp'%i,quality=84,method=6); print('horizon',i,k.size,os.path.getsize(S+'/horizon-%d.webp'%i)//1024,'Ko')
if __name__=='__main__':
    for q in sys.argv[2:] or ['cartes','bois','decor','horizon']: globals()[q]()
