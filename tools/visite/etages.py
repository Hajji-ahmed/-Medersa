# Étages et terrasse : couloir sur rue, cellule, escalier, galerie de bois à ciel ouvert (photos des cellules), toit.
# Repère de la visite : x vers l'est, y haut, z vers le sud ; niveaux 0 / 4,4 / 6,8 / 9,15 m relevés sur la façade.
from bati import *
from rue import UP,N2,ROOF,VERTS,FEN,FENB,Xs,DZ,pyramide
X_,Y_,Z_=A(1,0,0),A(0,1,0),A(0,0,1)
WX,IX,IZ,NZ,SZ,HS,HN=-4.84,2.84,4.61,-5.92,6.41,-6.55,-11.35; XE,XM=4.76,7.15; SM,SB,SZa,SZb=-3.72,-2.77,4.62,5.85; YM1,YM2=2.2,6.8; PX2=1.31
# lanternes des escaliers, couloirs et galerie : fixation, normale du mur, puissance (W)
LANTERNES=[((-3.72,3.95,SZ),(0,0,-1),5.),((-3.72,8.52,SZ),(0,0,-1),5.),((-IX,UP+1.62,-3.2),(-1,0,0),4.5),((-IX,UP+1.62,1.9),(-1,0,0),4.5),((.4,N2+1.58,IZ),(0,0,1),4.5),((XE,N2+1.55,-2.47),(-1,0,0),3.),((XE,N2+1.55,2.85),(-1,0,0),3.)]
def fenetres(z0,z1,y0,y1): return [(DZ+float(Xs(x)),a,b,w*(1.161 if x<-10 else 1)) for x,a,b,w,o in FEN+FENB if o and z0<DZ+float(Xs(x))<z1 and a>y0 and b<y1]
def solives(L,x0,x1,z0,z1,y,sens='x',pas=.42,w=.10,h=.15,planches=True):
    if sens=='x':
        for z in np.arange(z0+pas/2,z1,pas): L.poutre('bois-patine',A(x0,y-h/2,z),A(x1,y-h/2,z),w,h,lit='v')
        if planches: L.rect('bois-patine',A(x0,y,z0),X_,Z_,x1-x0,z1-z0) if 0 else L.plan('bois-patine',A(x0,y,z0),Z_,X_,R4(0,z1-z0,0,x1-x0)) if 0 else L.plan('bois-patine',A(x0,y,z0),X_,Z_,R4(0,x1-x0,0,z1-z0),uv=lambda P:P[:,::-1])
    else:
        for x in np.arange(x0+pas/2,x1,pas): L.poutre('bois-patine',A(x,y-h/2,z0),A(x,y-h/2,z1),w,h,lit='v')
        L.plan('bois-patine',A(x0,y,z0),X_,Z_,R4(0,x1-x0,0,z1-z0))
def plancher(L,mat,x0,x1,z0,z1,y,uv=None): L.plan(mat,A(x0,y,z1),X_,-Z_,R4(0,x1-x0,0,z1-z0),uv=uv)
# Porte d'une cellule, d'après la photo de la galerie : arc festonné, nervures, champ uni à rosaces, bandeau sculpté en saillie. Repère local : x le long du mur, y vers le haut, z vers le couloir.
PIED=A([.42,1.42],[.405,1.50],[.372,1.585],[.322,1.662],[.258,1.732],[.182,1.792],[.094,1.842],[0,1.888])
def feston(d=0.,y0=0.,fl=.020):   # contour à la distance d de la baie, du pied droit au pied gauche ; chaque lobe est un arc de cercle
    C=[]
    for p,q in zip(PIED[:-1],PIED[1:]): e=q-p; c=np.linalg.norm(e); r=(c*c/4+fl*fl)/(2*fl); C.append(((p+q)/2+A(e[1],-e[0])/c*(fl-r),r+d))
    xj=.42+min(d,.012); (cx,cy),r=C[0]; J=[A(xj,cy-np.sqrt(r*r-(xj-cx)**2))]
    for (a,ra),(b,rb) in zip(C[:-1],C[1:]): e=b-a; l=np.linalg.norm(e); e/=l; t=(ra*ra-rb*rb+l*l)/(2*l); J.append(a+e*t+A(e[1],-e[0])*np.sqrt(ra*ra-t*t))
    (cx,cy),r=C[-1]; J.append(A(0,cy+np.sqrt(r*r-cx*cx))); P=[A(xj,y) for y in np.linspace(y0,J[0][1],4)[:-1]]
    for i,(c,r) in enumerate(C): a,b=[np.arctan2(*(J[k]-c)[::-1]) for k in (i,i+1)]; P+=[c+r*A(np.cos(t),np.sin(t)) for t in np.linspace(a,b,8)[(i>0):]]
    P=np.array(P); return np.vstack([P,(P[:-1]*[-1,1])[::-1]])
BAIE=feston()[::-1]
def porte(L,M,prof=.22):
    q=Lot('porte'); uv=lambda P:(P-[-.575,.85])/[1.15,1.3]; g=lambda d,z,y0:np.c_[feston(d,y0),np.full(len(BAIE),z)]
    q.nappe('ocre-etage',[g(0,z,0) for z in (-prof,-prof*.55,-.025,.010)],lit='v')
    G=np.array([g(d,z,.85) for d,z in ((0,.010),(.002,.017),(.006,.0225),(.011,.0235),(.016,.021),(.019,.015),(.021,.012),(.025,.012),(.027,.017),(.031,.0205),(.035,.017),(.038,.012),(.046,.0115))]); q.nappe('cadre-stuc',G,UV=uv(G[...,:2]),lit='v')
    c=feston(.046,.85)[3:-3]; q.plan('cadre-stuc',A(0,0,.0115),X_,Y_,np.vstack([[[.50,c[0][1]],[.50,2.05],[-.50,2.05],[-.50,c[0][1]]],c[::-1]]),uv=uv,lit='l'); G=[]
    for e,z in ((0,.008),(0,.036),(.003,.042),(.011,.042),(.015,.036),(.019,.0345),(.060,.036),(.100,.036),(.124,.0345),(.128,.036),(.132,.042),(.140,.042),(.143,.036),(.143,0)):
        x,h=.432+e,2.007+e; G.append([A(x,y,z) for y in np.linspace(.85,h,11)]+[A(t,h,z) for t in np.linspace(x,-x,10)[1:-1]]+[A(-x,y,z) for y in np.linspace(h,.85,11)])
    G=np.array(G); q.nappe('cadre-stuc',G,UV=uv(G[...,:2]),lit='v'); L.ajoute(q,M)
def chambre(L,O,eu,en,prof=1.5,larg=1.9,haut=2.15):   # pièce sombre derrière une porte ouverte ; O : pied de la porte, eu le long du mur, en vers l'intérieur
    o=O-eu*larg/2; L.rect('chaux',o+en*prof,eu if np.dot(np.cross(eu,Y_),-en)>0 else -eu,Y_,larg,haut) if np.dot(np.cross(eu,Y_),-en)>0 else L.rect('chaux',o+en*prof+eu*larg,-eu,Y_,larg,haut)
    for q,s in ((o,1),(o+eu*larg,-1)): n=eu*s; a=en if np.dot(np.cross(en,Y_),n)>0 else -en; L.rect('chaux',q if (a==en).all() else q+en*prof,a,Y_,prof,haut)
    a=eu if np.cross(eu,en)[1]>0 else -eu; b=o if (a==eu).all() else o+eu*larg; L.rect('brique',b,a,en,larg,prof); a=-a; b=o if (a==eu).all() else o+eu*larg; L.rect('bois-patine',b+Y_*haut,a,en,larg,prof)
def etages(portes):
    L=Lot('etages')
    # --- niveau 1, couloir sur la rue, éclairé par les fenêtres de la façade
    F=fenetres(NZ,4.47,UP,N2); L.plan('ocre-etage',A(WX,0,0),-Z_,Y_,R4(-4.47,-NZ,UP,6.65),[R4(-z-w/2,-z+w/2,a,b) for z,a,b,w in F])
    L.rect('ocre-etage',A(-IX,UP,-IZ),Z_*1,Y_,.01,.01) if 0 else None
    L.rect('ocre-etage',A(-IX,UP,-IZ),Z_,Y_,0.0+4.47+IZ,2.25) if 0 else L.plan('ocre-etage',A(-IX,0,0),Z_,Y_,R4(-IZ,4.47,UP,6.65)) if 0 else L.plan('ocre-etage',A(-IX,0,0),Z_*1,Y_*1,R4(-IZ,4.47,UP,6.65),lit='l')
    L.plan('ocre-etage',A(0,0,-IZ),-X_,Y_,R4(PX2,IX,UP,6.65)); L.plan('ocre-etage',A(-PX2,0,0),-Z_,Y_,R4(IZ,-NZ,UP,6.65)) if 0 else L.plan('ocre-etage',A(-PX2,0,0),Z_,Y_,R4(NZ,-IZ,UP,6.65))
    b=BAIE+[-3.5,0]; L.plan('ocre-etage',A(0,UP,NZ),X_,Y_,np.vstack([[[WX,0]],b,[[-PX2,0],[-PX2,2.25],[WX,2.25]]])); L.plan('ocre-etage',A(0,UP,NZ-.25),-X_,Y_,np.vstack([[[2.36,0]],BAIE+[3.5,0],[[-WX,0],[-WX,2.2],[2.36,2.2]]]))
    porte(L,mat4(-3.5,UP,NZ),.25)
    plancher(L,'brique',WX,-IX,NZ-.25,4.62,UP); plancher(L,'brique',-IX,-PX2,NZ,-IZ,UP); solives(L,WX,-IX,NZ,4.47,6.65); solives(L,-IX,-PX2,NZ,-IZ,6.65)
    # --- la cellule ouverte
    z0=-9.6; F=fenetres(z0,-6.2,UP,6.62); L.plan('chaux',A(WX,0,0),-Z_,Y_,R4(6.17,-z0,UP,6.6),[R4(-z-w/2,-z+w/2,a,b) for z,a,b,w in F]); L.rect('chaux',A(-2.36,UP,z0),Z_,Y_,-6.17-z0,2.2) if 0 else L.plan('chaux',A(-2.36,0,0),Z_*1,Y_,R4(z0,-6.17,UP,6.6))
    n=arc(-3.55,.74,UP+1.28,y0=UP+.78,k=.06,f=.95); L.plan('chaux',A(0,0,z0),X_,Y_,R4(WX,-2.36,UP,6.6),[n]); L.tranche('chaux',A(0,0,z0),X_,Y_,Z_,n,-.30,0,ext=1); L.plan('chaux',A(0,0,z0-.30),X_,Y_,n)
    plancher(L,'natte',WX,-2.36,z0,-6.17,UP+.002); solives(L,WX,-2.36,z0,-6.17,6.6,pas=.38,w=.09,h=.13); mobilier(L)
    # --- escalier : volées de brique à nez de bois, dans une cage chaulée
    for y0,ya,x0,x1,za,zb,n,bas in ((0,YM1,WX,SM,SZa,SZb,9,0),(YM1,UP,SM,SB,SZb,SZa,9,0),(UP,YM2,WX,SM,SZa,SZb,9,UP),(YM2,ROOF,SM,SB,SZb,SZa,9,UP)):
        for i in range(n):
            a,b=za+(zb-za)*i/n,za+(zb-za)*(i+1)/n; y=y0+(ya-y0)*(i+1)/n; yb=y-(ya-y0)/n; s=np.sign(zb-za); L.boite('brique',x0,x1,yb-.02,y,a,b,'Y'); L.rect('brique',A(x1 if s>0 else x0,yb-.01,a),-X_*s,Y_,x1-x0,y-yb+.01); L.poutre('bois-patine',A(x0+.01,y-.022,a+s*.02),A(x1-.01,y-.022,a+s*.02),.055,.05,lit='v')
        d=A(0,ya-y0,zb-za); l=np.linalg.norm(d); dn=d/l; L.plan('chaux',A(x0,y0-.24+(0 if y0>0 else .0),za),X_ if zb<za else X_,dn,R4(0,x1-x0,.08/dn[1],l)) if y0>0 else None
    for y in (YM1,YM2): plancher(L,'brique',WX,SB,SZb,SZ,y); L.plan('chaux',A(WX,y-.16,SZb-.042),X_,Z_,R4(0,SB-WX,0,SZ-SZb+.042))      # rejoint la pente sous la volée du dessus
    plancher(L,'brique',WX,SB,4.47,SZa,ROOF); L.boite('chaux',SM-.06,SM+.06,0,UP,SZa,SZb,'xXzZ'); L.boite('chaux',SM-.06,SM+.06,UP,ROOF+.92,SZa-.12,SZb,'xXzZY')
    # mur au-dessus du couloir (linteau, retour d'angle), garde-corps du vide et bout de seuil en haut
    L.plan('chaux',A(0,0,SZa),X_,Y_,R4(WX,SB,6.5,ROOF)); L.plan('chaux',A(WX,6.5,4.47),X_,Z_,R4(0,SB-WX,0,SZa-4.47)); L.plan('ocre-etage',A(0,0,4.47),-X_,Y_,R4(IX,-WX,6.5,6.66)); L.plan('chaux',A(0,0,4.47),X_,Y_,R4(-IX,SB,UP,6.6))
    L.boite('chaux',WX,SM-.06,ROOF,ROOF+.92,SZa-.12,SZa,'zZY'); plancher(L,'terrasse',-IX,SB,4.18,4.47,ROOF)
    L.plan('chaux',A(WX,0,0),-Z_,Y_,R4(-SZ,-4.47,0,ROOF)); L.plan('chaux',A(0,0,SZ),-X_,Y_,R4(-SB,-WX,0,ROOF)); pt=R4(-(SZb+.02),0,0,0); d=arc(6.13,.52,YM2+1.62,y0=YM2,k=.1); L.plan('chaux',A(SB,0,0),Z_,Y_,R4(4.47,SZ,0,ROOF),[d]); L.tranche('bois-patine',A(SB,0,0),Z_,Y_,-X_,d,-.2,0,ext=1,lit='l')
    # --- niveau 2 : couloir sud puis galerie de bois à l'est, au bord d'un puits de lumière
    ze,zw=NZ,4.95; xr=3.92
    L.plan('ocre-etage',A(SB+.2,0,0),-Z_,Y_,R4(-SZ,-IZ,N2,ROOF-.2),[np.stack([-d[:,0],d[:,1]],1)[::-1]]) if 0 else L.plan('ocre-etage',A(SB+.2,0,0),-Z_,Y_,R4(-SZ,-IZ,N2,9.0),[np.stack([-d[:,0],d[:,1]],1)])
    f2=[R4(-3.9,-3.55,N2+1.02,N2+1.55)]; f1=[R4(-3.62,-3.22,UP+1.1,UP+1.62)]; L.plan('ocre-etage',A(0,0,SZ),-X_,Y_,R4(-XE,-(SB+.2),N2-.15,9.0),f2+[R4(.2,.52,N2+1.05,N2+1.5)]); L.plan('ocre-etage',A(0,0,SZ),-X_,Y_,R4(-XE,-IX,UP,N2-.15),f1)
    for t in f2+f1+[R4(.2,.52,N2+1.05,N2+1.5)]: L.tranche('ocre-etage',A(0,0,SZ),-X_,Y_,-Z_,t,-.4,0,ext=1)
    L.plan('ocre-etage',A(0,0,IZ),X_,Y_,R4(SB+.2,IX,N2,9.0)); plancher(L,'plancher',SB,IX,IZ,SZ,N2); plancher(L,'plancher',IX,XE,zw,SZ,N2); solives(L,SB+.2,IX,IZ,SZ,9.0,'z' if 0 else 'x' if 0 else 'z'); solives(L,IX,XE,zw,SZ,9.0,'z')
    # mur des cellules (est), portes lobées à cadre de stuc aux deux niveaux
    zp=[-3.85,-1.1,1.65,4.0]
    for y0,y1,pz in ((UP,N2-.15,zp),(N2,9.0,zp)):
        tr=[np.stack([-(BAIE[:,0]+z),BAIE[:,1]+y0],1) for z in pz]; O=A(XE,0,0); c=[[-SZ,y0]]
        for z in sorted(pz,reverse=True): c+=[[-z+q[0],y0+q[1]] for q in BAIE]
        L.plan('ocre-etage',O,-Z_,Y_,c+[[-NZ,y0],[-NZ,y1],[-SZ,y1]])
        for z in pz: porte(L,mat4(XE,y0,z,-np.pi/2)); plancher(L,'brique',XE,XE+.22,z-.42,z+.42,y0); chambre(L,A(XE+.22,y0,z),Z_,X_)
    L.plan('ocre-etage',A(0,0,NZ),X_,Y_,R4(IX,XE,UP,9.0)); plancher(L,'brique',IX,XE,NZ,SZ,UP)
    # mur aveugle du patio : enduit de chaux patiné, dos cintré du grand arc de la cour
    L.plan('chaux',A(IX,0,0),-Z_,Y_,[[-SZ,UP],[-NZ,UP],[-NZ,9.14],[IZ,9.14],[IZ,9.46],[-IZ,9.46],[-IZ,9.14],[-SZ,9.14],[-SZ,9.0],[-IZ,9.0],[-IZ,N2-.05],[-SZ,N2-.05]]); g=cintre(0,1.25,7.75,UP,18); L.plan('chaux',A(IX+.24,0,0),-Z_,Y_,g); L.tranche('chaux',A(IX,0,0),-Z_,Y_,X_,g,0,.24,ferme=False,ext=1,lisse=False)
    # charpente de la galerie : solives, longrine, poteaux à consoles, poutre haute, corbeaux, tuiles
    plancher(L,'plancher',xr-.06,XE,NZ,zw,N2,uv=lambda P:P[:,::-1]); L.plan('bois-patine',A(xr-.06,N2-.045,NZ),X_,Z_,R4(0,XE-xr+.06,0,zw-NZ),uv=lambda P:P[:,::-1])
    for z in np.arange(NZ+.2,zw,.36): L.poutre('bois-patine',A(xr-.17,N2-.125,z),A(XE,N2-.125,z),.095,.16,lit='v')
    L.poutre('bois-patine',A(xr,N2-.265,NZ),A(xr,N2-.265,zw),.13,.12,lit='v'); L.poutre('bois-patine',A(IX,N2-.12,zw),A(xr+.1,N2-.12,zw),.14,.2,haut=(0,1,0),lit='v'); L.poutre('bois-patine',A(IX,N2+.0,zw),A(xr+.1,N2+.0,zw),.16,.05,lit='v')
    P=[NZ+.09,-3.75,-1.55,.65,2.85,zw]; h1=8.66
    for z in P:
        L.poutre('bois-patine',A(xr,N2,z),A(xr,h1-.17,z),.125,.125,haut=(1,0,0),ch=.012,lit='v'); c=[(-.30,0),(-.30,-.05),(-.24,-.065),(-.20,-.11),(-.13,-.125),(-.09,-.17),(.09,-.17),(.13,-.125),(.20,-.11),(.24,-.065),(.30,-.05),(.30,0)]
        for sg in (-1,1): L.plan('bois-patine',A(xr+sg*.065,h1,z),-Z_*sg*1.0*-1 if 0 else (Z_ if sg<0 else -Z_),Y_,[(a if sg<0 else -a,b) for a,b in c],lit='v')
        L.tranche('bois-patine',A(xr,h1,z),Z_,Y_,X_,c,-.065,.065,ext=1 if 0 else -1,lit='v')
    L.poutre('bois-patine',A(xr,h1+.09,NZ),A(xr,h1+.09,zw+.1),.15,.18,lit='v'); L.poutre('bois-patine',A(IX,h1+.09,zw),A(xr,h1+.09,zw),.15,.18,lit='v')
    for z in np.arange(NZ+.12,zw,.215): L.poutre('bois-patine',A(3.60,h1+.245,z),A(XE,h1+.245,z),.085,.11,lit='v')
    for x in np.arange(IX+.12,xr-.1,.215): L.poutre('bois-patine',A(x,h1+.245,zw-.32),A(x,h1+.245,zw+.3),.085,.11,lit='v')
    L.boite('bois-patine',3.58,XE,h1+.30,h1+.335,NZ,zw+.12,'xyYZ'); L.boite('bois-patine',IX,xr,h1+.30,h1+.335,zw-.34,zw+.3,'zyY')
    e=A(.80,.40,0); l=np.hypot(*e[:2]); tuiles(L,'tuile',A(3.52,h1+.345,NZ),Z_,e/l,zw-NZ+.2,l,pas=.16,r=.072,teintes=[c*1.1+A(.03,.03,.015) for c in VERTS],fond='enduit')
    e=A(0,.40,.80); tuiles(L,'tuile',A(3.70,h1+.345,zw-.40),-X_,e/l,3.70-IX,l,pas=.16,r=.072,teintes=[c*1.1+A(.03,.03,.015) for c in VERTS],fond='enduit')
    for a,b in zip(P[:-1],P[1:]): rambarde(L,A(xr,N2,a+.06),A(xr,N2,b-.06))
    rambarde(L,A(IX+.02,N2,zw),A(xr-.06,N2,zw)); [lanterne(L,p,n) for p,n,w in LANTERNES]; return L
BAL=A([.02,0],[.034,.03],[.034,.09],[.018,.115],[.03,.15],[.05,.215],[.045,.27],[.024,.33],[.018,.365],[.034,.39],[.034,.42],[.02,.45]); BAL=np.vstack([BAL,BAL[::-1]*[-1,1]])
def rambarde(L,a,b,g=np.random.default_rng(12)):   # deux rangs de balustres chantournés dans la planche
    d=b-a; l=np.linalg.norm(d); d/=l; n=np.cross(d,Y_)
    for y,h in ((.07,.06),(.56,.055),(1.06,.07)): L.poutre('bois-patine',a+Y_*y,b+Y_*y,.075,h,lit='v')
    k=max(2,int(round(l/.158)))
    for i in range(k):
        for y in (.10,.59):
            o=a+d*((i+.5)*l/k+g.normal(0,.004))+Y_*y; s=1+g.normal(0,.03); q=BAL*[s,.98]
            for sg in (-1,1): L.plan('bois-patine',o+n*sg*.014,d if sg>0 else -d,Y_,q if sg>0 else q*[-1,1],uv=lambda P:P[:,::-1]+g.random(2),lit='v')
            L.tranche('bois-patine',o,d,Y_,n,q,-.014,.014,ext=-1 if 0 else 1,lit='v')
def mobilier(L):
    g=np.random.default_rng(6); y=UP
    # paillasse, couverture de laine rayée aux plis souples, oreiller
    x0,x1,z0,z1=-4.74,-3.90,-9.40,-7.55; L.boite('toile',x0,x1,y,y+.13,z0,z1,'xXzZY'); nx,nz=44,60; G=np.zeros((nz,nx,3)); xs=np.linspace(-.10,x1-x0+.20,nx); zs=np.linspace(0,1.34,nz); ph=g.random(8)*6.28
    for i,z in enumerate(zs):
        for j,x in enumerate(xs):
            pl=.010*np.sin(9*x+4*z+ph[0])+.007*np.sin(17*z-6*x+ph[1])+.006*np.sin(25*x+9*z+ph[2]); h=.161+pl+.02*np.exp(-((z-.05)/.05)**2); t=max(0,x-(x1-x0)); u=max(0,-x); X=x0+min(max(x,-.012),x1-x0+.016+.02*np.sin(8*z+ph[3])); h-=min(.135,(t+u)*.95*(1+.0*z)); G[i,j]=(X+.012*np.sin(13*z+ph[4])*(t>0),y+max(h,.012),z1-1.42+z+.012*np.sin(11*x+ph[5]))
    L.nappe('hanbel',G[::-1],UV=np.stack(np.meshgrid(xs,zs[::-1]),-1)/[1.2,1.2],lit='l'); c=A((x0+x1)/2,y+.20,z0+.22); G=[]
    for v in np.linspace(-np.pi/2,np.pi/2,18): G.append([c+A(.33*np.sign(np.cos(u))*abs(np.cos(u))**.55*np.cos(v)**.42,.078*np.sin(v)*(1-.25*abs(np.cos(u))**6)+.006*np.sin(7*u),.175*np.sign(np.sin(u))*abs(np.sin(u))**.55*np.cos(v)**.42) for u in np.linspace(0,-2*np.pi,49)])
    L.nappe('lin',G,lit='v')
    # table basse, livres reliés, calames et encrier, cruche
    tx,tz=-2.78,-8.55; L.boite('cedar',tx-.25,tx+.25,y+.27,y+.30,tz-.36,tz+.36,lit='v'); [L.boite('cedar',tx+a*.22-.02,tx+a*.22+.02,y,y+.27,tz+b*.33-.02,tz+b*.33+.02,lit='v') for a in (-1,1) for b in (-1,1)]; [L.boite('cedar',tx-.22,tx+.22,y+.19,y+.27,tz+b*.335-.008,tz+b*.335+.008,lit='v') for b in (-1,1)]
    def livre(o,l,p,h,ry,cuir):
        q=Lot('l'); q.lit='v'; q.boite('papier',-l/2+.004,l/2-.006,.004,h-.004,-p/2+.006,p/2-.006,'XzZ'); q.boite(cuir,-l/2,l/2,h-.004,h,-p/2,p/2); q.boite(cuir,-l/2,l/2,0,.004,-p/2,p/2); th=np.linspace(np.pi/2,3*np.pi/2,8); q.nappe(cuir,[[A(-l/2+.004+.012*np.cos(t),h/2+h/2*np.sin(t),z) for z in (-p/2,p/2)] for t in th]); return q,mat4(*o,ry)
    for o,l,p,h,r,c in (((tx-.03,y+.30,tz-.13),.17,.24,.035,.15,'cuir-rouge'),((tx-.02,y+.335,tz-.12),.155,.22,.028,-.12,'cuir-brun'),((tx+.06,y+.30,tz+.17),.15,.21,.03,.5,'cuir-vert')): q,M=livre(o,l,p,h,r,c); L.ajoute(q,M)
    L.tour('ceramique',A(tx-.14,y+.30,tz+.08),[(.0,0),(.03,0),(.036,.02),(.032,.045),(.014,.05),(.014,.056),(.0,.054)],16,lit='v'); [L.tube('roseau',[A(tx-.12+i*.012,y+.306,tz+.13+i*.01),A(tx-.02+i*.012,y+.306+.0,tz+.28+i*.004)],.0035,6,lit='v') for i in range(2)]
    L.tour('terre-cuite',A(-2.60,y,-7.75),[(0,.0),(.075,.0),(.115,.06),(.135,.15),(.12,.24),(.07,.31),(.048,.35),(.05,.40),(.062,.425),(.05,.42),(.04,.36)],28,lit='v'); L.tube('terre-cuite',[A(-2.60,y+.40,-7.80),A(-2.60,y+.42,-7.88),A(-2.60,y+.34,-7.92),A(-2.60,y+.24,-7.865)],.013,8,lit='v')
    # niche : rayonnage de cèdre, livres, lampe à huile vernissée
    ny=UP+.78; L.boite('cedar',-3.93,-3.17,ny-.03,ny+.004,-9.9,-9.56,lit='v'); x=-3.86
    for l,h,c in ((.034,.225,'cuir-rouge'),(.045,.245,'cuir-brun'),(.030,.21,'cuir-vert'),(.040,.235,'cuir-brun'),(.028,.20,'cuir-rouge')): q=Lot('l'); q.lit='v'; q.boite(c,0,l,0,h,-.08,.08); L.ajoute(q,mat4(x,ny+.004,-9.76)); x+=l+.003
    L.tour('ceramique',A(-3.36,ny+.004,-9.72),[(0,0),(.04,0),(.044,.01),(.014,.02),(.012,.075),(.02,.085),(.05,.095),(.055,.115),(.047,.118),(.02,.105),(0,.103)],20,lit='v'); L.tour('flamme',A(-3.325,ny+.128,-9.72),[(0,-.012),(.0055,0),(.007,.008),(.005,.02),(.0015,.034),(0,.04)],10,lit='v')
def terrasse():
    L=Lot('terrasse'); y=ROOF; xw,xe,zn,zs=WX,XM,-6.35,SZ; B='enduit'
    # sol
    for x0,x1,z0,z1 in ((xw,-IX,zn,4.47),(-IX,IX,zn,-IZ),(IX,4.42,zn,NZ),(4.42,xe,zn,zs),(SB+.2,4.42,IZ+.0,zs)):
        if x0==SB+.2: plancher(L,'terrasse',SB,IX,IZ,zs,y,uv=lambda P:P+[2.07,0]); plancher(L,'terrasse',IX,4.42,5.45,zs,y,uv=lambda P:P+[7.68,0]); continue
        plancher(L,'terrasse',x0,x1,z0,z1,y,uv=lambda P,x0=x0,z1=z1:P+[x0+4.84,6.41-z1])
    # acrotères : enduit rose, dessus arrondi très patiné
    def muret(p,q,h,ep=.32,y=y,m=B,s0=0,s1=0):   # s0, s1 : ±1 si le bout est coupé d'onglet contre le muret voisin (côté +nn : -1 raccourci, +1 rallongé)
        p,q=A(p[0],0,p[1]),A(q[0],0,q[1]); d=q-p; l=np.linalg.norm(d); d/=l; nn=np.cross(d,Y_); k=int(l/.5)+2; g=np.random.default_rng(int(abs(p[0]*31+p[2]*17+l*7))); f=g.normal(0,.009,k); u=f[np.arange(k)*3%k]; G=[]
        for e,s in ((0,s0),(-1,s1)):
            if s: f[e]=u[e]=0
        for i,(a,b) in enumerate([(ep/2,0),(ep/2,h-.10),(ep/2*.93,h-.045),(ep/2*.62,h-.008),(0,h),(-ep/2*.62,h-.008),(-ep/2*.93,h-.045),(-ep/2,h-.10),(-ep/2,0)]): G.append([p+d*t+nn*(a+f[j]*(b>.1))+Y_*(y+b+u[j]*(b>.1)) for j,t in enumerate(np.linspace(s0*a,l+s1*a,k))])
        G=np.array(G); s=[(0,2,m),(1,8,'acrotere'),(7,9,m)]; L.nappe(m,G[0:2][:, ::-1]); L.nappe('acrotere',G[1:8][:, ::-1]); L.nappe(m,G[7:9][:, ::-1])
        for e,c in ((0,p),)*(not s0)+((-1,q),)*(not s1): a=nn if e else -nn; b=G[:,e]-(c+Y_*y); L.plan(m,c+Y_*y,a,Y_,np.stack([b@a,b@Y_],1))      # bout du muret, au profil de son couronnement
    a_,b_,c_,d_=xw-.17,xe+.17,zn-.17,zs+.17; muret((a_,c_),(a_,4.1),.85,.34,s0=-1); muret((SB+.1,d_),(b_,d_),.85,.34,s1=1); muret((b_,d_),(b_,c_),.85,.34,s0=-1,s1=1); muret((b_,c_),(a_,c_),.85,.34,s0=-1,s1=1)
    # mur du ressaut, au-dessus du toit bas de la salle de prière
    L.plan(B,A(0,0,zn-.32),-X_,Y_,[[-xe-.32,6.5],[-4.05,6.5],[-4.05,6.655],[-xw+.4,6.655],[-xw+.4,y+.02],[-xe-.32,y+.02]]); L.plan(B,A(xe+.33,0,0),-Z_,Y_,R4(-zs-.3,-zn+.3,0,y+.02)); L.plan(B,A(0,0,zs+.34),X_,Y_,R4(SB,xe+.33,UP-.02,y+.02),[R4(3.55,3.9,N2+1.02,N2+1.55),R4(3.22,3.62,UP+1.1,UP+1.62),R4(-.52,-.2,N2+1.05,N2+1.5)])
    # puits de lumière : garde-corps maçonné côté terrasse
    muret((4.50,NZ-.02),(4.50,5.52),.62,.2,m='chaux',s0=1,s1=-1); muret((4.50,5.52),(IX,5.52),.62,.2,m='chaux',s0=1); muret((IX,NZ-.02),(4.50,NZ-.02),.62,.2,m='chaux',s1=-1)
    # verrière du patio : muret chaulé, châssis d'acier blanc en berceau
    a_,b_,c_,d_=-IX+.14,IX-.155,-IZ+.14,IZ-.14
    for p,q,s0,s1 in (((a_,c_),(a_,4.06),-1,0),((SB+.12,d_),(b_,d_),0,1),((b_,d_),(b_,c_),-1,1),((b_,c_),(a_,c_),-1,1)): muret(p,q,.42,.28,m='chaux',s0=s0,s1=s1)
    X,Zv,Y0,fl=2.62,4.40,y+.44,.92; v=lambda x:Y0+fl*(1-(x/X)**2)
    for i in range(10): z=-Zv+i*2*Zv/9; L.tube('acier-blanc',[A(x,v(x),z) for x in np.linspace(-X,X,21)],.028,6,lit='v')
    for x in (-X,-X*.66,-X*.33,0,X*.33,X*.66,X): L.poutre('acier-blanc',A(x,v(x)+(.0 if abs(x)<X else -.0),-Zv),A(x,v(x),Zv),.045,.045,lit='v')
    for s in (-1,1):
        for x in (-X*.66,-X*.33,0,X*.33,X*.66): L.poutre('acier-blanc',A(x,Y0,s*Zv),A(x,v(x),s*Zv),.035,.035,haut=(1,0,0),lit='v')
        L.poutre('acier-blanc',A(-X,Y0,s*Zv),A(X,Y0,s*Zv),.05,.05,lit='v')
    zb=Zv+.02; L.nappe('verre',[[A(x,v(x)+.03,z) for z in (zb,-zb)] for x in np.linspace(-X,X,25)],lit='v'); xx=np.linspace(-X,X,25); [L.nappe('verre',[[A(s*X,Y0+.03,z*s) for z in (zb,-zb)],[A(s*(X+.024),Y0-.01,z*s) for z in (zb,-zb)]],lit='v') for s in (-1,1)]
    for s in (-1,1): L.plan('verre',A(0,0,s*(Zv+.02)),X_*s,Y_,np.vstack([[[-X,Y0-.01],[X,Y0-.01]],[[x,v(x)+.03] for x in xx[::-1]]]),lit='v')
    # édicule de l'escalier
    x0,x1,z0,z1,h=xw-.34,SB+.18,3.98,zs+.34,2.28; d=arc(-3.28,.86,y+1.55,y0=y,k=.1); L.plan('enduit',A(0,0,z0),-X_,Y_,R4(-x1,-x0,y,y+h),[]) if 0 else L.plan('enduit',A(0,0,z0),-X_,Y_,np.vstack([[[-x1,y]],np.stack([-d[::-1][:,0],d[::-1][:,1]],1),[[-x0,y],[-x0,y+h],[-x1,y+h]]])); L.tranche('enduit',A(0,0,z0),-X_,Y_,-Z_,np.stack([-d[::-1][:,0],d[::-1][:,1]],1),-.22,0,ferme=False,ext=-1)
    L.plan('chaux',A(0,0,z0+.22),X_,Y_,np.vstack([[[WX,y]],d,[[SB,y],[SB,y+h-.12],[WX,y+h-.12]]])); L.plan('enduit',A(x1,0,0),-Z_,Y_,R4(-z1,-z0,y,y+h)); L.plan('enduit',A(x0,0,0),Z_,Y_,R4(z0,z1,y-.1,y+h)); L.plan('enduit',A(0,0,z1),X_,Y_,R4(x0,x1,y-.1,y+h))
    L.plan('chaux',A(SB,0,0),Z_,Y_,R4(z0+.2,SZ,y,y+h-.12)); L.plan('chaux',A(WX,0,0),-Z_,Y_,R4(-SZ,-z0-.2,y,y+h-.12)); L.plan('chaux',A(0,0,SZ),-X_,Y_,R4(-SB,-WX,y,y+h-.12)); solives(L,WX,SB,z0+.22,SZ,y+h-.12)
    plancher(L,'terrasse',x0,x1,z0,z1,y+h); muret((x0+.2,z0+.1),(x1-.2,z0+.1),.16,.2,y+h); muret((x1-.1,z0),(x1-.1,z1),.16,.2,y+h); muret((x0+.1,z1),(x0+.1,z0),.16,.2,y+h); muret((x1-.2,z1-.1),(x0+.2,z1-.1),.16,.2,y+h)
    for x in np.arange(-4.1,-2.4,.2): L.poutre('bois-patine',A(x,y+2.02,z0+.02),A(x,y+2.02,z0-.40),.07,.09,lit='v')
    L.boite('bois-patine',-4.2,-2.36,y+2.065,y+2.095,z0-.44,z0,'yYz'); e=A(0,.27,.44); l=np.hypot(.27,.44); tuiles(L,'tuile',A(-2.34,y+2.10,z0-.46),-X_,e/l,1.88,l,pas=.15,r=.067,teintes=VERTS,fond='enduit')
    L.boite('porte-bois',-2.82,-2.78,y+.02,y+1.98,z0-.84,z0-.0,lit='v') if 0 else L.boite('cedar',-3.655,-3.61,y+.02,y+2.0,z0+.24,z0+1.02,lit='v')
    # évacuations, gaine, petites choses vraies d'un toit : souches, câble de paratonnerre
    [L.boite('enduit',*q) for q in ((5.9,6.35,y,y+.75,-3.2,-2.75),(5.95,6.3,y+.86,y+.93,-3.17,-2.78))]; [L.boite('enduit',x,x+.07,y+.72,y+.88,z,z+.07,lit='v') for x in (5.95,6.23) for z in (-3.17,-2.85)]
    L.tube('fer-gris',[A(xw+.02,y+.05,-3),A(xw+.02,y+.05,3.9)],.012,6,lit='v'); toit_salle(L); return L
def toit_salle(L):   # toit bas de la salle de prière : lanterne de la travée centrale sous sa pyramide de tuiles vertes
    y=6.66; x0,x1=-5.24,4.05; z0,z1=HN-.4,-6.65; plancher(L,'terrasse',x0+.3,x1,z0+.3,z1,y); a,b,c,d=-2.42,2.42,HN-.02,-7.10; h=8.86
    L.boite('chaux-blanche',a,b,y,h,c,d,'xXzZ'); L.boite('tuile-rouge',a-.07,b+.07,h,h+.09,c-.07,d+.07,'xXzZy',lit='v'); L.boite('chaux-blanche',a-.2,b+.2,h+.15,h+.25,c-.2,d+.2,'xXzZy',lit='v')
    for t in np.arange(a,b+.01,.2):
        for q,e in ((A(t,h+.12,c-.05),-Z_),(A(t,h+.12,d+.05),Z_)): L.poutre('tuile-rouge',q,q+e*.13,.08,.07,lit='v')
    for t in np.arange(c,d+.01,.2):
        for q,e in ((A(a-.05,h+.12,t),-X_),(A(b+.05,h+.12,t),X_)): L.poutre('tuile-rouge',q,q+e*.13,.08,.07,lit='v')
    pyramide(L,0,(c+d)/2,2.42+.30,(d-c)/2+.30,h+.27,11.05); L.tour('cuivre',A(0,11.05,(c+d)/2),[(0,-.1),(.09,0),(.11,.1),(.05,.18),(.075,.27),(.02,.35),(.008,.55)],10,lit='v')
    # acrotères du toit bas (nord, est) ; celui de la rue est sur la façade
    L.boite('enduit',x0,x1+.35,6.5,7.3,z0-.02,z0+.3,'zZY'); L.boite('enduit',x1,x1+.35,-4,7.3,z0,z1-.05,'xXY'); L.rect('enduit',A(x0+.33,y,z0),Z_,Y_,z1-z0,.64)
def murs():   # murs et parements du rez-de-chaussée qui ne viennent pas de medersa-reelle.js : vestibule, pignons, dessous de l'étage
    L=Lot('murs'); m='chaux'; W2=-4.84; xE=lambda z:3.84+(z+5.92)*.92/12.33
    # épaisseur du mur de façade à la porte, vestibule au-dessus du lambris, trumeaux
    for z0,z1 in ((2.83,DZ-.86),(DZ+.86,4.47)): L.rect('enduit',A(-5.24,0,z0),Z_,Y_,.01,.01) if 0 else None
    for z,s in ((DZ-.86,1),(DZ+.86,-1)): L.plan('pierre',A(0,0,z),X_*s,Y_,R4(-5.24,W2,0,3.35) if s>0 else R4(-W2,5.24,0,3.35))
    L.plan('bois-patine',A(-5.24,3.35,DZ-.86),X_,Z_,R4(0,.4,0,1.72)); L.plan('chaux',A(W2-.004,0,0),-Z_,Y_,R4(-4.51,-2.79,3.35,4.2))
    # paroi sud du vestibule, percée de la porte de l'escalier
    d=arc(-4.18,.98,1.62,y0=0,k=.1); L.plan(m,A(0,0,4.47),-X_,Y_,np.vstack([[[2.80,0]],np.stack([-d[::-1][:,0],d[::-1][:,1]],1),[[-W2,0],[-W2,3.68],[2.80,3.68]]])); L.tranche('chaux',A(0,0,4.47),-X_,Y_,-Z_,np.stack([-d[::-1][:,0],d[::-1][:,1]],1),-.15,0,ferme=False,ext=-1); L.plan(m,A(0,0,4.62),X_,Y_,np.vstack([[[W2,0]],d,[[-2.77,0],[-2.77,4.39],[W2,4.39]]]))
    # au-dessus des galeries du patio et de la salle : corps du bâtiment (arrête la lumière)
    n='gris'
    for q in ((-4.84,-2.84,4.15,UP-.004,-5.92,4.47),(-2.84,-1.35,4.15,UP-.004,-5.92,-4.7),(1.35,2.84,4.15,UP-.004,-5.92,-4.7),(2.84,XE,4.15,UP-.004,-5.92,6.41),(-2.70,2.84,4.15,UP-.004,4.62,6.41)): L.boite(n,*q,'yxXzZ')
    L.boite(n,-4.84,-2.36,4.25,UP-.003,-11.35,-6.1,'y'); L.boite(n,2.3,4.05,4.25,6.6,-11.35,-6.1,'yxX'); L.boite(n,-4.84,-2.3,4.25,6.6,-11.34,-9.95,'xXzZ')
    t=np.linspace(0,2*np.pi,41)[:-1]; L.plan(n,A(0,-.02,0),X_,-Z_,R4(-5.0,4.3,-SZ-.4,-HN+.4),[np.stack([.581*np.cos(t),.581*np.sin(t)],1)]); L.boite(n,-5.0,4.3,-.5,-.45,HN-.4,SZ+.4,'Y')      # dalle percée au droit du bassin
    # murs extérieurs : qibla, est, sud, et ressaut
    L.plan('enduit',A(0,0,HN-.42),-X_,Y_,[[-4.4,-4],[5.24,-4],[5.24,6.7],[-4.4,6.7]],[R4(-.8,.8,0,3.25)]); L.boite(n,-.8,.8,-.02,3.25,HN-1.3,HN-.42,'xXzyY'); L.plan('enduit',A(0,0,0),X_,Y_,[[0,0],[.01,0],[.01,.01]]) if 0 else None
    q0,q1=A(4.02,0,HN-.4),A(5.2,0,SZ+.35); e=(q1-q0); l=np.linalg.norm(e); e/=l; L.plan('enduit',q0,-e,Y_,R4(-l,0,-4,4.4)); L.plan('enduit',A(0,4.38,0),X_,Z_,R4(4.4,7.48,-6.4,6.75)); L.plan('enduit',A(0,0,SZ+.36),X_,Y_,[[-5.24,-3],[5.2,-3],[5.2,UP],[-2.6,UP],[-2.6,ROOF],[-5.24,ROOF]])
    return L
