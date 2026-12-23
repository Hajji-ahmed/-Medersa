# Petite bibliothèque de construction : surfaces en mètres, coordonnées de la visite (x est, y haut, z sud)
import numpy as np, mapbox_earcut as ec
A=lambda *a:np.array(a,float)
class Lot:
    """Morceaux de géométrie. mat : matière ; lit : 'l' (carte de lumière) ou 'v' (lumière par sommet, petites pièces)."""
    def __init__(s,nom): s.nom=nom; s.m=[]; s.f=lambda P:P; s.lit='l'
    def repere(s,f): s.f=f; return s
    def tri(s,mat,V,T,UV=None,lit=None,C=None,lisse=False):
        V=np.asarray(V,float).reshape(-1,3); T=np.asarray(T,int).reshape(-1,3)
        if UV is None: UV=np.zeros((len(V),2))
        W=s.f(V)
        # un repère qui retourne l'espace (façade -> monde) inverse le sens des faces
        if np.linalg.det(np.stack([s.f(A(1,0,0)[None])[0]-s.f(A(0,0,0)[None])[0],s.f(A(0,1,0)[None])[0]-s.f(A(0,0,0)[None])[0],s.f(A(0,0,1)[None])[0]-s.f(A(0,0,0)[None])[0]]))<0: T=T[:,::-1]
        s.m.append(dict(mat=mat,V=W,T=T,UV=np.asarray(UV,float),lit=lit or s.lit,C=C,lisse=lisse)); return s
    # plan : origine O, axes eu, ev (unitaires), contour 2D en mètres, trous ; vu depuis eu x ev
    def plan(s,mat,O,eu,ev,pts,trous=(),uv=None,**k):
        O,eu,ev=map(np.asarray,(O,eu,ev)); R=[np.asarray(pts,float)]+[np.asarray(t,float) for t in trous]; P=np.concatenate(R); e=np.cumsum([len(r) for r in R]).astype(np.uint32); T=ec.triangulate_float64(P,e).reshape(-1,3)
        a,b,c=P[T[:,0]],P[T[:,1]],P[T[:,2]]; ar=(b[:,0]-a[:,0])*(c[:,1]-a[:,1])-(b[:,1]-a[:,1])*(c[:,0]-a[:,0]); T=np.where(ar[:,None]<0,T[:,::-1],T)
        V=O+P[:,:1]*eu+P[:,1:]*ev; U=P if uv is None else uv(P); return s.tri(mat,V,T,U,**k)
    def rect(s,mat,O,eu,ev,w,h,uv=None,**k): return s.plan(mat,O,eu,ev,[[0,0],[w,0],[w,h],[0,h]],uv=uv,**k)
    # tranche : bande entre z0 et z1 le long d'un contour 2D (normale à gauche du parcours si ext=1)
    def tranche(s,mat,O,eu,ev,en,pts,z0,z1,ferme=True,ext=1,lisse=False,**k):
        O,eu,ev,en=map(np.asarray,(O,eu,ev,en)); P=np.asarray(pts,float); P=np.vstack([P,P[:1]]) if ferme else P; L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]; V=[];T=[];U=[]
        for i in range(len(P)-1):
            a,b=P[i],P[i+1]; n=len(V); V+=[O+a[0]*eu+a[1]*ev+z*en for z in (z0,z1)]+[O+b[0]*eu+b[1]*ev+z*en for z in (z0,z1)]; U+=[[L[i],z0],[L[i],z1],[L[i+1],z0],[L[i+1],z1]]; q=[[n,n+2,n+1],[n+1,n+2,n+3]]; T+=q if ext>0 else [t[::-1] for t in q]
        return s.tri(mat,V,T,U,lisse=lisse,**k)
    def boite(s,mat,x0,x1,y0,y1,z0,z1,faces='xXyYzZ',**k):
        x0,x1=sorted((x0,x1)); y0,y1=sorted((y0,y1)); z0,z1=sorted((z0,z1)); a,b,c=x1-x0,y1-y0,z1-z0
        for f in faces:
            if f=='x': s.rect(mat,A(x0,y0,z0),A(0,0,1),A(0,1,0),c,b,**k)
            if f=='X': s.rect(mat,A(x1,y0,z1),A(0,0,-1),A(0,1,0),c,b,**k)
            if f=='y': s.rect(mat,A(x0,y0,z0),A(1,0,0),A(0,0,1),a,c,**k)
            if f=='Y': s.rect(mat,A(x0,y1,z1),A(1,0,0),A(0,0,-1),a,c,**k)
            if f=='z': s.rect(mat,A(x1,y0,z0),A(-1,0,0),A(0,1,0),a,b,**k)
            if f=='Z': s.rect(mat,A(x0,y0,z1),A(1,0,0),A(0,1,0),a,b,**k)
        return s
    # poutre à arêtes abattues, de a à b, section w x h (h selon l'axe « haut »)
    def poutre(s,mat,a,b,w,h,haut=(0,1,0),ch=.006,**k):
        a,b=map(lambda q:np.asarray(q,float),(a,b)); d=b-a; L=np.linalg.norm(d); d/=L; u=np.asarray(haut,float); r=np.cross(d,u); r/=np.linalg.norm(r); u=np.cross(r,d); w/=2; h/=2
        c=[(-w+ch,-h),(w-ch,-h),(w,-h+ch),(w,h-ch),(w-ch,h),(-w+ch,h),(-w,h-ch),(-w,-h+ch)]; V=[];T=[];U=[]; t=0
        for i in range(8):
            p,q=c[i],c[(i+1)%8]; l=np.hypot(q[0]-p[0],q[1]-p[1]); n=len(V); V+=[a+p[0]*r+p[1]*u,a+q[0]*r+q[1]*u,b+q[0]*r+q[1]*u,b+p[0]*r+p[1]*u]; U+=[[0,t],[0,t+l],[L,t+l],[L,t]]; t+=l; T+=[[n,n+1,n+2],[n,n+2,n+3]]
        for e,sg in ((a,-1),(b,1)):
            n=len(V); V+=[e+p[0]*r+p[1]*u for p in c]; U+=[[p[0],p[1]] for p in c]; T+=[[n,n+i+1,n+i] if sg<0 else [n,n+i,n+i+1] for i in range(1,7)]
        return s.tri(mat,V,np.asarray(T)[:,::-1],U,**k)
    # surface réglée : grille de points (ny, nx, 3), vue du côté eu x ev
    def nappe(s,mat,G,UV=None,lisse=True,ferme=False,**k):
        G=np.asarray(G,float); n,m=G.shape[:2]; I=np.arange(n*m).reshape(n,m); a,b,c,d=I[:-1,:-1],I[:-1,1:],I[1:,1:],I[1:,:-1]; T=np.concatenate([np.stack([a,b,c],-1).reshape(-1,3),np.stack([a,c,d],-1).reshape(-1,3)])
        if UV is None:
            u=np.concatenate([np.zeros((n,1)),np.cumsum(np.linalg.norm(np.diff(G,axis=1),axis=2),1)],1); v=np.concatenate([np.zeros((1,m)),np.cumsum(np.linalg.norm(np.diff(G,axis=0),axis=2),0)],0); UV=np.stack([u,v],-1)
        return s.tri(mat,G.reshape(-1,3),T,np.asarray(UV).reshape(-1,2),lisse=lisse,**k)
    # solide de révolution (profil r, y) autour de la verticale passant par c
    def tour(s,mat,c,prof,n=24,a0=0,a1=2*np.pi,rx=1,rz=1,**k):
        c=np.asarray(c,float); th=np.linspace(a0,a1,n+1); return s.nappe(mat,[[c+A(r*np.cos(-t)*rx,y,r*np.sin(-t)*rz) for t in th] for r,y in prof],**k)
    def tube(s,mat,P,r,n=8,**k):
        P=np.asarray(P,float); t=np.gradient(P,axis=0); t/=np.linalg.norm(t,axis=1)[:,None]; up=A(0,1,0) if abs(t[0][1])<.95 else A(1,0,0); G=[]
        for p,d in zip(P,t): x=np.cross(up,d); x/=np.linalg.norm(x); y=np.cross(d,x); G.append([p+r*(np.cos(a)*x+np.sin(a)*y) for a in np.linspace(0,2*np.pi,n+1)])
        return s.nappe(mat,G,**k)
    def ajoute(s,autre,M=None):   # recopie un lot, déplacé par une matrice 4x4
        for m in autre.m:
            q=dict(m); 
            if M is not None: q['V']=m['V']@M[:3,:3].T+M[:3,3]
            s.m.append(q)
        return s
def mat4(x=0,y=0,z=0,ry=0,e=1.): c,n=np.cos(ry),np.sin(ry); return np.array([[c*e,0,n*e,x],[0,e,0,y],[-n*e,0,c*e,z],[0,0,0,1.]])
# Toit de tuiles rondes : rangs de demi-cylindres posés sur un pan (O en bas à gauche, eu le long de l'égout, ev montant la pente)
def tuiles(L,mat,O,eu,ev,larg,haut,pas=.15,r=.068,long=.30,rec=.24,g=None,coupe=None,teintes=None,n=6,fond=None,lit='v'):
    g=g or np.random.default_rng(3); O,eu,ev=map(np.asarray,(O,eu,ev)); en=np.cross(eu,ev); nc=max(1,int(round(larg/pas))); pas=larg/nc; nr=int(np.ceil(haut/rec)); V=[];T=[];C=[];U=[]; th=np.linspace(0,np.pi,n+1); cs=np.stack([-np.cos(th),np.sin(th)],1)
    for i in range(nc):
        u=(i+.5)*pas
        for j in range(nr):
            v=j*rec; 
            if coupe is not None:
                a,b=coupe(v+rec*.5)
                if u<a or u>b: continue
            v1=min(v+long,haut); du=g.normal(0,.004); k0,k1=r*1.02,r*.88; z0,z1=.014+g.normal(0,.003),.0; b=len(V)
            for q,(k,z) in ((v,(k0,z0+.012)),(v1,(k1,z1))):
                for c in cs: V.append(O+(u+du+c[0]*k)*eu+q*ev+(z+c[1]*k*.92)*en)
            for q in range(n): T+=[[b+q+1,b+q,b+n+1+q],[b+q+1,b+n+1+q,b+n+2+q]]
            U+=[[q/n,0] for q in range(n+1)]+[[q/n,1] for q in range(n+1)]; c=(teintes[g.integers(len(teintes))] if teintes is not None else A(1,1,1))*np.exp(g.normal(0,.13)); C+=[c]*(2*n+2)
    if len(V): L.tri(mat,V,np.asarray(T)[:,::-1],U,lit=lit,C=np.asarray(C),lisse=True)
    if fond:
        if coupe is None: L.rect(fond,O,eu,ev,larg,haut,lit='v')
        else: a0,b0=coupe(0); a1,b1=coupe(haut); L.plan(fond,O,eu,ev,[[a0,0],[b0,0],[b1,haut],[a1+1e-3,haut]],lit='v')
    return L
def arc(cx,larg,naiss,k=.12,n=14,y0=0.,f=.82):   # arc brisé outrepassé
    w=larg/2; e=larg*k; R=w+e; t=np.pi-np.arccos(e/R); a=np.linspace(np.pi,t,n+1); g=np.stack([cx+e+R*np.cos(a),naiss+R*np.sin(a)*f],1); d=g[::-1].copy(); d[:,0]=2*cx-d[:,0]; return np.vstack([[cx-w,y0],g,d[1:],[cx+w,y0]])
def adouci(P,n=2):   # contour lissé (Chaikin), les deux premiers et les deux derniers points gardés
    P=np.asarray(P,float); a,b,Q=P[:1],P[-1:],P[1:-1]
    for _ in range(n): Q=np.vstack([Q[:1],np.stack([.75*Q[:-1]+.25*Q[1:],.25*Q[:-1]+.75*Q[1:]],1).reshape(-1,2),Q[-1:]])
    return np.vstack([a,Q,b])
def chassis(L,b,eu,ev,w,h,mat='menuis-brun',nt=2):   # fenêtre vitrée à deux vantaux ; b : coin bas gauche vu du dehors
    b,eu,ev=map(np.asarray,(b,eu,ev)); en=np.cross(eu,ev); e=.045; L.rect('vitre',b,eu,ev,w,h,lit='v'); lat=lambda x,y,l,t,d:L.rect(mat,b+eu*x+ev*y+en*d,eu,ev,l,t,lit='v')
    lat(0,0,w,e,.02); lat(0,h-e,w,e,.02); lat(0,e,e,h-2*e,.02); lat(w-e,e,e,h-2*e,.02); lat(w/2-.03,e,.06,h-2*e,.025)
    for i in range(1,nt+1): lat(e,h*i/(nt+1)-.011,w-2*e,.022,.016)
def lanterne(L,p,n):   # petite lanterne de fer à une bougie ; p : fixation au mur, n : normale du mur
    p,n=np.asarray(p,float),np.asarray(n,float); Y=A(0,1,0); c=p+n*.17; r=.052; L.poutre('iron',p+Y*.24,c+Y*.24,.012,.02,lit='v'); L.tube('iron',[c+Y*.24,c+Y*.17],.005,5,lit='v')
    for a,b in ((1,1),(1,-1),(-1,1),(-1,-1)): L.poutre('iron',c+A(a*r,-.12,b*r),c+A(a*r,.11,b*r),.009,.009,haut=(0,0,1),lit='v')
    L.tour('iron',c+Y*.11,[(0,.075),(.02,.06),(.045,.022),(.085,0)][::-1],8,lit='v'); L.tour('iron',c-Y*.14,[(0,0),(.066,0),(.066,.018),(0,.018)],8,lit='v'); L.tour('lin',c-Y*.122,[(.018,0),(.018,.10),(0,.103)],10,lit='v'); L.tour('flamme',c-Y*.012,[(0,-.012),(.0075,0),(.010,.012),(.007,.028),(.002,.048),(0,.055)],10,lit='v')
def cintre(cx,larg,naiss,y0,n=16): w=larg/2; a=np.linspace(np.pi,0,n+1); return np.vstack([[cx-w,y0],np.stack([cx+w*np.cos(a),naiss+w*np.sin(a)],1),[cx+w,y0]])
R4=lambda x0,x1,y0,y1:[[x0,y0],[x1,y0],[x1,y1],[x0,y1]]
