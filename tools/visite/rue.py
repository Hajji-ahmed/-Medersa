# La place de la Tal'a : façade de la médersa, fontaine, rue en pente, portail et escalier de la Grande Mosquée, minaret, maisons.
# Cotes relevées sur les photos calées (voir docs/CREDITS_PHOTOS.md). Repère façade : X vers le sud, Y haut (seuil = 0), Z vers la rue.
from bati import *
FX,DZ=-5.24,3.65; fac=lambda P:np.stack([FX-P[:,2],P[:,1],DZ+P[:,0]],1)
UP,N2,ROOF=4.4,6.8,9.15; X_,Y_,Z_=A(1,0,0),A(0,1,0),A(0,0,1)
VERTS=[A(.070,.150,.062),A(.060,.128,.058),A(.090,.165,.070),A(.050,.105,.055),A(.085,.140,.080),A(.105,.150,.070)]
PALES=[A(.62,.56,.45),A(.55,.50,.41),A(.68,.62,.50),A(.48,.45,.38),A(.60,.52,.40)]
Xs=lambda x:np.where(np.asarray(x,float)<-10,-10+(np.asarray(x,float)+10)*1.161,x)      # bord de la photo : échelle corrigée d'après le plan de 1921
Xi=lambda x:np.where(np.asarray(x,float)<-10,-10+(np.asarray(x,float)+10)/1.161,x)
uvf=lambda P:np.stack([(Xi(P[:,0])+14.65)/18.55,(P[:,1]+2.7)/11.8],1)
def sol(x): x=np.asarray(x,float); return np.where(x<.2,-1.1+.14*x,-1.072+.15*(x-.2))
# fenêtres relevées : X, bas, haut, largeur, ouverte sur l'intérieur
FEN=[(-8.90,5.62,6.24,.34,1),(-7.55,5.56,6.34,.41,1),(-5.05,5.68,6.37,.41,1),(-2.77,5.50,6.30,.38,1),(2.55,5.72,6.53,.46,0),(2.82,4.08,4.73,.25,0),(-9.10,7.80,8.21,.20,0),(-7.20,8.64,9.02,.25,0),(-5.48,8.68,9.06,.26,0),(-3.40,8.73,9.06,.25,0),(-2.55,8.73,9.06,.27,0),(-1.52,8.76,9.02,.27,0)]
FENB=[(-12.36,5.86,6.46,.48,1),(-12.04,3.10,4.05,.66,1)]
def baie(L,x,y0,y1,w,ouv,mat='enduit',ep=.4):
    r=R4(x-w/2,x+w/2,y0,y1); L.tranche(mat,A(0,0,0),X_,Y_,Z_,r,-ep,0,ext=1,lit='l')
    L.boite('bois-patine',x-w/2-.02,x+w/2+.02,y1-.012,y1+.03,-ep+.02,-.03,lit='v')
    if not ouv: L.rect('noir',A(x-w/2,y0,-ep+.01),X_,Y_,w,y1-y0,lit='v')
def facade():
    L=Lot('facade').repere(fac); tr=lambda f:R4(f[0]-f[3]/2,f[0]+f[3]/2,f[1],f[2])
    porte=[[-.86,0],[.86,0],[.86,3.35],[-.86,3.35]]
    L.plan('fac-rue',A(0,0,0),X_,Y_,R4(-10,3.3,-2.65,9.1),[tr(f) for f in FEN]+[porte],uv=uvf)
    for f in FEN: baie(L,*f)
    fb=[(float(Xs(x)),a,b,w*1.161,o) for x,a,b,w,o in FENB]; pas=[[Xs(-12.22),-2.65],[Xs(-12.24),-.27],[Xs(-10.40),-.30],[Xs(-10.36),-2.65]]
    L.plan('fac-rue',A(0,0,0),X_,Y_,[[-15.4,-2.65],*pas,[-10,-2.65],[-10,6.66],[-15.4,6.60]],[tr(f) for f in fb],uv=uvf)
    for f in fb: baie(L,*f)
    x,a,b,w,_=fb[1]; [L.poutre('bois-patine',A(x-w/2,y,-.12),A(x+w/2,y,-.12),.028,.028,lit='v') for y in np.linspace(a+.08,b-.08,5)]
    for i in range(9): L.tour('bois-patine',A(x-w/2+w*(i+.5)/9,a,-.12),[(.008,0),(.014,.1),(.008,.18),(.016,.28),(.008,.4),(.016,.55),(.008,.7),(.014,.85),(.008,b-a)],8,lit='v')
    # soubassement sous la photo, passage couvert sous la salle de prière
    L.plan('pierre',A(0,0,.0),X_,Y_,R4(-15.4,float(Xs(-12.22)),-4,-2.65)); L.plan('pierre',A(0,0,0),X_,Y_,R4(float(Xs(-10.36)),-6,-4,-2.65))
    a,b=float(Xs(-12.22)),float(Xs(-10.38)); L.rect('pierre',A(a,-3.6,0),-Z_,Y_,9,3.4); L.rect('pierre',A(b,-3.6,-9),Z_,Y_,9,3.4)
    for i in range(18): L.poutre('bois-patine',A(a,-.42,-.25-i*.5),A(b,-.42,-.25-i*.5),.12,.16,lit='v')
    L.rect('bois-patine',A(a,-.33,0),X_,-Z_,b-a,9)
    L.plan('marche',A(0,-2.79,0),X_,-Z_,R4(a,b,-.12,14)); L.rect('enduit',A(a,-3,-9),-Z_,Y_,5,4.6); L.plan('chaux-blanche',A(b,-3,-14),Z_,Y_,[[0,0],[5,0],[5,2.9],[4.5,2.9],[4.5,4.2],[0,4.2]]); L.rect('creme',A(a,-3,-14),X_,Y_,b-a,5.4); L.rect('porte-maison',A(a+.62,-2.79,-13.97),X_,Y_,.95,2.05,uv=lambda P:P/[.95,2.05])
    # corps haut : corbeaux, égout de tuiles, acrotère ; corps bas : égout et acrotère
    for x in np.arange(-9.9,3.2,.235): L.poutre('bois-patine',A(x,9.17,-.05),A(x,9.17,.2),.09,.12,lit='v')
    L.boite('bois-patine',-10,3.3,9.235,9.275,-.05,.25,'yZ',lit='v')
    tuiles(L,'tuile',A(-10.05,9.29,.29),X_,A(0,.62,-.785)/np.hypot(.62,.785),13.4,.42,pas=.135,r=.06,teintes=[c*1.25+.02 for c in VERTS],fond='enduit')
    for x0,x1,y0,y1 in ((-10,3.3,9.5,10.0),(-15.4,-10,6.78,7.3)):
        L.rect('enduit',A(x0,y0-.12,-.02),X_,Y_,x1-x0,y1-y0+.08); th=np.linspace(0,np.pi,9); G=[[A(x,y1-.04+.075*np.sin(t),-.17+.17*np.cos(t)) for x in np.linspace(x0,x1,int((x1-x0)/.6)+2)] for t in th]; L.nappe('acrotere',G)
    tuiles(L,'tuile',A(-15.4,6.62,.16),X_,A(0,.5,-.6)/np.hypot(.5,.6),5.4,.24,pas=.135,r=.055,teintes=[c*1.25+.02 for c in VERTS],fond='enduit')
    # ressaut entre les deux corps et prolongement vers la mosquée, percé d'une porte en plein cintre
    L.rect('enduit',A(-10,6.5,-.4),Z_,Y_,.4,3.5)
    P=cintre(4.42,1.5,1.75,-1.2); L.plan('pierre',A(0,0,0),X_,Y_,np.vstack([[[3.3,-1.2]],P,[[5.7,-1.2],[5.7,4.87],[3.3,4.87]]])); L.plan('enduit',A(0,0,0),X_,Y_,R4(3.3,5.7,4.87,9.6)); L.tranche('pierre',A(0,0,0),X_,Y_,Z_,P,-.5,0,ferme=False,ext=-1)
    # le passage mène au derb : quatre mètres couverts, puis la ruelle à ciel ouvert
    a,b=3.545,5.295; L.nappe('marche',[[A(x,float(sol(x))+.004,z) for x in (a,4.42,b)] for z in (.05,-2.2,-4.4,-9,-14)],lisse=False); L.rect('enduit',A(a,-1.3,-.5),-Z_,Y_,3.9,4.1); L.rect('chaux',A(b,-1.3,-4.4),Z_,Y_,3.9,4.1); L.plan('bois-patine',A(a,2.72,-4.4),X_,Z_,R4(0,b-a,0,3.9))
    for z in np.arange(-.85,-4.4,-.55): L.poutre('bois-patine',A(a,2.63,z),A(b,2.63,z),.10,.16,lit='v')
    L.rect('enduit',A(3.1,-1.3,-4.4),-Z_,Y_,9.6,5.75); L.rect('chaux-blanche',A(b,-1.3,-14),Z_,Y_,9.6,5.6); L.rect('creme',A(3.0,-1.3,-14),X_,Y_,2.4,4.7); L.rect('porte-maison',A(3.95,-.46,-13.97),X_,Y_,.95,2.05,uv=lambda P:P/[.95,2.05])
    # marches usées de la porte (plan de 1921)
    M=[([(-1.53,0),(-1.53,1.31),(.64,1.31),(2.45,.05),(2.45,0)],-.74),([(-1.16,0),(-1.16,.96),(.6,.96),(1.9,0)],-.41),([(-.80,0),(-.80,.62),(.62,.62),(1.32,0)],-.09)]; g=np.random.default_rng(4)
    for P,y in M:   # blocs de pierre rongés : arêtes irrégulières, éclats, faces bosselées
        P=np.array(P,float); d=np.linalg.norm(np.diff(P,axis=0),axis=1); k=[1+int(l/.07) for l in d]; Q=np.vstack([P[a]+(P[a+1]-P[a])*np.linspace(0,1,k[a])[:-1,None] for a in range(len(d))]+[P[-1:]]); m=len(Q); t=np.gradient(Q,axis=0); t/=np.linalg.norm(t,axis=1)[:,None]; nn=np.stack([-t[:,1],t[:,0]],1)
        w=lambda s_,a:np.convolve(np.pad(g.normal(0,1,m),20,mode='reflect'),np.exp(-(np.arange(-15,16)/s_)**2/2)/np.sqrt(s_*1.77),'same')[20:-20]*a; ec=np.clip(w(1.3,1.)-1.5,0,1)*.045      # éclats
        def tour(r,dy,b=0.): return np.c_[Q[:,0]+nn[:,0]*(r+b),np.full(m,y)+dy,Q[:,1]+nn[:,1]*(r+b)]
        b0,b1,b2=w(3.,.007),w(2.,.009),w(2.5,.008); A0=tour(-.022-ec*1.6,0,b0); L.plan('seuil',A(0,y,0),X_,-Z_,np.vstack([A0[:1,[0,2]]*[1,0],A0[:,[0,2]],A0[-1:,[0,2]]*[1,0]])*[1,-1])
        L.nappe('seuil-face',[tour(0,-1.1,0),tour(0,-.36,0),tour(0,-.20,b2),tour(0,-.09,b1),tour(-ec*1.2,-.022-ec*.5,b0),A0][::-1])
    L.plan('seuil',A(0,.003,0),X_,-Z_,R4(-.86,.86,-.12,.45)); L.boite('seuil-face',-.86,.86,-.12,.003,0,.12,'xXZ')
    # muret qui ferme la venelle entre le pignon nord et la maison voisine
    L.boite('chaux-blanche',-16.42,-15.38,-4.3,-.35,-.36,-.10,'ZY')
    # panneau d'information
    [L.boite('panneau-bois',x-.03,x+.03,-.9,1.27,.2,.26,lit='v') for x in (2.2,3.17)]; L.boite('panneau-bois',2.2,3.17,.44,1.25,.215,.24,'xXyYz',lit='v'); L.plan('panneau',A(0,0,.243),X_,Y_,R4(2.23,3.14,.47,1.22),uv=lambda P:(P-[2.23,.47])/[.91,.75],lit='v')
    return L
def fontaine():
    L=Lot('fontaine').repere(fac); x0,x1,D,H=-5.88,-3.06,.95,1.98; y0=-2.2; xm=(x0+x1)/2
    S=A([-.35,.394],[-.35,.85],[-.33,.9],[-.325,.96],[-.335,1.03],[-.325,1.2],[-.3,1.32],[-.245,1.44],[-.175,1.53],[-.095,1.6],[.005,1.63],[.1,1.605],[.19,1.547],[.27,1.46],[.325,1.365],[.353,1.235],[.353,1.03],[.335,.94],[.353,.85],[.353,.394]); S=adouci(np.stack([xm+.16+S[:,0]*1.68,-1.78+S[:,1]*1.435],1))
    uv=lambda P:np.stack([(P[:,0]-x0)/(x1-x0),(P[:,1]+1.78)/3.76],1)
    L.plan('rue-fontaine',A(0,0,D),X_,Y_,R4(x0,x1,-1.78,H),[S],uv=uv); L.plan('pierre-ocre',A(0,0,D-.002),X_,Y_,R4(x0,x1,y0,-1.76)); L.tranche('pierre-ocre',A(0,0,0),X_,Y_,Z_,S,D-.16,D,ext=1)
    pent=(2.82-H)/D
    for x,e,o in ((x1,-Z_,A(x1,0,D)),(x0,Z_,A(x0,0,0))): L.plan('enduit',o,e,Y_,[[0,y0],[D,y0],[D,2.82 if x==x1 else H],[0,H if x==x1 else 2.82]])
    # niche de zellige, rebord de marbre
    a,b=S[:,0].min()-.06,S[:,0].max()+.06; L.rect('lambris',A(a,-1.25,.32),X_,Y_,b-a,2.0); L.rect('lambris',A(a,-1.25,D-.16),-Z_,Y_,D-.48,2.0); L.rect('lambris',A(b,-1.25,.32),Z_,Y_,D-.48,2.0); L.rect('enduit',A(a,.72,.32),X_,Z_,b-a,D-.48); L.boite('marbre',S[0,0]-.02,S[-1,0]+.02,-1.27,-1.21,.32,D+.05,'YZxX',lit='l')
    L.tube('bronze',[A(xm+.16,-.55,.33),A(xm+.16,-.53,.42),A(xm+.16,-.56,.47)],.018,8,lit='v')
    L.boite('pierre-ocre',x0-.03,x1+.03,H-.02,H+.09,0,D+.04,'ZyxXY'); l=np.hypot(D+.18,(D+.18)*pent); tuiles(L,'tuile',A(x0-.12,H+.07-.09*pent,D+.13),X_,A(0,(D+.13)*pent,-(D+.13))/np.hypot((D+.13)*pent,D+.13),x1-x0+.24,l,pas=.15,r=.066,teintes=VERTS,fond='enduit')
    # contrefort à chaperon moussu
    c0,c1,cz,ch=-2.98,-2.28,.72,-.25; L.boite('enduit',c0,c1,y0,ch,0,cz,'xXZ'); ap=A((c0+c1)/2,.45,0); q=[A(c0,ch,0),A(c0,ch,cz),A(c1,ch,cz),A(c1,ch,0)]
    for i in range(3): n=np.linalg.norm(q[i+1]-q[i]); L.tri('mousse',[q[i],q[i+1],ap],[[0,1,2]],[[0,0],[n,0],[n/2,.8]],lit='l')
    return L
def sols():
    L=Lot('sols').repere(fac); uv=lambda P:P/[1.6,2.4]; n=0; T=[]
    # pas d'âne : longues marches basses, un nez de pierre tous les 1,3 m
    Xk=-1.75; y=float(sol(Xk)); L.nappe('pavage',[[A(x,float(sol(x)),z) for z in (18.6,6,-.1)] for x in (Xk,-.8,.2,2.2,4.2,5.7)][::-1],UV=[[(x/1.6,-z/2.4) for z in (18.6,6,-.1)] for x in (5.7,4.2,2.2,.2,-.8,Xk)],lisse=False)
    for k in range(30):
        x0=Xk-1.3*k; x1=x0-1.3; y0=y-.13; y1=y0-.052; L.boite('marche',x0-.17,x0+.02,y0-.1,y+.004,-.1,11.6,'xY'); L.nappe('pavage',[[A(x1+.02,y1,z) for z in (11.6,-.1)],[A(x0-.17,y0,z) for z in (11.6,-.1)]][::-1],UV=[[(x/1.6+k*.37,-z/2.4) for z in (11.6,-.1)] for x in (x0,x1)],lisse=False); y=y1
    # plaque de fonte au pied de l'annexe blanche (photo 5639)
    g=lambda a,b,d:(lambda x,z:A(x,float(sol(x))+d,z))(2.22-.231*a+.973*b,14.42+.973*a+.231*b); q=lambda m,a0,a1,b0,b1,d:L.tri(m,[g(a0,b0,d),g(a1,b0,d),g(a1,b1,d),g(a0,b1,d)],[[0,1,2],[0,2,3]],[[a0,b0],[a1,b0],[a1,b1],[a0,b1]],lit='v')
    q('noir',-.26,.26,-.18,.18,.010); [q('fer',*c,.017) for c in ((-.29,-.24,-.21,.21),(.24,.29,-.21,.21),(-.24,.24,-.21,-.165),(-.24,.24,.165,.21))]; [q('fer',-.225+.066*k,-.190+.066*k,-.165,.165,.016) for k in range(7)]
    return L
# escalier de la mosquée : tracé du nez de la première et de la onzième marche, relevé sur les photos 31e4, 7cce et 5639 (contremarches de 16 cm)
BAS=A([5.72,.55],[1.81,2.87],[.45,5.12],[-.2,9.6],[.3,10.2],[.68,10.75],[.88,11.35],[1.02,12.],[1.2,12.55],[1.6,13.05],[2.2,13.4],[3.3,13.5]); HAUT=A([5.72,3.65],[4.02,5.02],[3.41,6.01],[2.95,8.25],[3.2,8.6],[3.42,8.97],[3.66,9.45],[3.85,9.95],[3.98,10.5],[4.08,11.1],[4.15,11.6],[4.2,12.1])
# portail : contour de l'ouverture sur l'image redressée (z, hauteur), puis en vraie hauteur
PORTE=A([5.13,1.14],[5.145,3.10],[5.18,3.22],[5.33,3.31],[5.24,3.44],[5.19,3.575],[5.16,3.71],[5.155,3.85],[5.155,4.0],[5.17,4.15],[5.21,4.3],[5.27,4.45],[5.34,4.59],[5.43,4.72],[5.53,4.84],[5.64,4.95],[5.76,5.05],[5.89,5.14],[6.27,5.32],[6.64,5.14],[6.77,5.05],[6.89,4.95],[7.0,4.84],[7.10,4.72],[7.19,4.59],[7.26,4.45],[7.32,4.3],[7.36,4.15],[7.375,4.0],[7.375,3.85],[7.37,3.71],[7.34,3.575],[7.29,3.44],[7.2,3.31],[7.35,3.22],[7.385,3.10],[7.40,1.14]); PORTE[:,1]=1.011*PORTE[:,1]-.133
def CLOUS(z0=6.265):   # vantail : rangs tous les 53 cm, double file au milieu, une file de chaque côté ; seuls les clous visibles dans l'ouverture
    l=[(z0+s*(.0625+.10225*k),1.065+.53*r) for r in range(8) for s in (-1,1) for k in range(1,10)]+[(z0+s*e,1.065+.106*k) for k in range(40) for s in (-1,1) for e in (.0625,1.085)]; n=len(PORTE)
    def dans(z,y): return sum((PORTE[i,1]>y)!=(PORTE[i-1,1]>y) and z<(PORTE[i-1,0]-PORTE[i,0])*(y-PORTE[i,1])/(PORTE[i-1,1]-PORTE[i,1])+PORTE[i,0] for i in range(n))%2
    return [q for q in l if dans(q[0]-.02,q[1]) and dans(q[0]+.02,q[1]) and dans(q[0],q[1]+.02)]
def mosquee():
    L=Lot('mosquee').repere(fac); Xg,Xw=4.75,5.68; n=10; yb,h=-1.09,.159; ys=yb+11*h
    # onze marches de dalles, du tracé du bas à celui du palier ; nez débordant, joints qui se suivent du dessus à la contremarche
    ks=[1+int(np.ceil(max(np.hypot(*(q[k+1]-q[k])) for q in (BAS,HAUT))/.4)) for k in range(3)]
    def ligne(t):   # pans droits en petits tronçons, la suite en courbe
        E=BAS*(1-t)+HAUT*t; Q=E[3:]
        for _ in range(2): Q=np.vstack([Q[:1],np.stack([.75*Q[:-1]+.25*Q[1:],.25*Q[:-1]+.75*Q[1:]],1).reshape(-1,2),Q[-1:]])
        return np.vstack([E[k]+(E[k+1]-E[k])*np.linspace(0,1,ks[k])[:-1,None] for k in range(3)]+[Q])
    m=lambda P,y:np.c_[P[:,0],np.full(len(P),y),P[:,1]]
    for i in range(n+1):
        F,R=ligne((i-.07)/n),ligne(i/n); y=yb+h*(i+1); u=np.r_[0,np.cumsum(np.linalg.norm(np.diff(R,axis=0),axis=1))]+i*1.37; v0=i%6*.32; uv=lambda *v:np.stack([np.stack([u,np.broadcast_to(v0+x,u.shape)],1) for x in v]); b=lambda P,ya,Q,yb_,*v:L.nappe('marche-mosq',[m(P,ya),m(Q,yb_)],UV=uv(*v),lisse=False)
        b(F,y-.055,F,y,.08,.02); b(R,y-.055,F,y-.055,.10,.08); L.nappe('marche-mosq',[m(R,y-h-.03),m(R,y-.055)],UV=np.stack([np.stack([u,np.full(u.shape,1.92+i%4*.16+x)],1) for x in (.158,.012)]),lisse=False)
        if i<n: B=ligne((i+1.1)/n); b(F,y,B,y,.012,.012+np.linalg.norm(B-F,axis=1))
        else: L.plan('marche-mosq',A(0,y,0),X_,-Z_,np.vstack([F,[[5.72,12.1]]])*[1,-1],uv=lambda P:np.stack([-P[:,1],P[:,0]+.02],1))
    # dalle de seuil aux angles arrondis, puis seuil dans l'ouverture
    a=np.linspace(0,np.pi/2,7); e=lambda p,r,d:np.vstack([[[Xg,4.77+d]],np.stack([Xg-p+r-r*np.sin(a),4.77+d+r-r*np.cos(a)],1),np.stack([Xg-p+r-r*np.cos(a),7.80-d-r+r*np.sin(a)],1),[[Xg,7.80-d]]]); G=[(.31,.20,0,ys-.02),(.31,.20,0,ys+.125),(.305,.195,.005,ys+.15),(.29,.18,.02,ys+.16)]
    L.nappe('seuil-mosq',[m(e(p,r,d),y) for p,r,d,y in G],lisse=False); L.plan('seuil-mosq',A(0,ys+.16,0),X_,-Z_,e(.29,.18,.02)*[1,-1]); L.boite('seuil-mosq',Xg-.045,Xg+.22,ys,1.02,5.10,7.43,'xzZY')
    # portail : photo redressée sur le mur ; vantail clouté en retrait
    nx=-X_; z0,z1=3.15,9.58; uv=lambda P:np.stack([(P[:,0]-2.8)/7.7,(P[:,1]+.133)/1.011/9.2],1); r=.22; D=PORTE; eu,ev=Z_,Y_
    L.plan('mosq-porte',A(Xg,0,0),eu,ev,np.vstack([[[z0,-.6]],[[D[0,0],-.6]],D,[[D[-1,0],-.6]],[[z1,-.6],[z1,7.36],[z0,7.36]]]),uv=uv); L.tranche('pierre-mosq',A(Xg,0,0),eu,ev,nx,D,-r,0,ferme=False,ext=-1); L.plan('mosq-vantail',A(Xg+r,0,0),eu,ev,D,uv=lambda P:np.stack([(P[:,0]-5.095)/2.34,(P[:,1]-.98)/4.36],1))
    a=np.linspace(0,2*np.pi,8)[:-1]
    for z,y in CLOUS(): L.tri('clou',np.vstack([np.stack([np.full(7,Xg+r-.001),y+.0165*np.sin(a),z+.0165*np.cos(a)],1),np.stack([np.full(7,Xg+r-.0095),y+.0115*np.sin(a),z+.0115*np.cos(a)],1),[[Xg+r-.0135,y,z]]]),[t for j in range(7) for k in ((j+1)%7,) for t in ([j,k,7+k],[j,7+k,7+j],[7+j,7+k,14])],lit='v',lisse=True)
    for z in (z0,z1): L.rect('pierre-mosq',A(Xw,-.6,z0),-X_,Y_,Xw-Xg,7.96) if z==z0 else L.rect('pierre-mosq',A(Xg,-.6,z1),X_,Y_,Xw-Xg,7.96)
    # corniche à deux rangs d'arcs, saillie relevée par triangulation ; l'image suit le point de vue de la photo
    pr=[(0,7.36),(.08,7.42),(.11,7.50),(.07,7.55),(.13,7.72),(.25,7.87),(.39,7.95),(.37,8.01),(.42,8.16),(.50,8.31),(.61,8.42),(.59,8.49),(.66,8.58),(.72,8.64),(.76,8.76)]; G=[]; U=[]; q=np.linspace(0,1,15)
    for d,y in pr:
        s=.03*min(1,d/.05)+(.07 if 7.4<y<7.53 else 0); t=(y+(y-6.85)*d/(10.09-d)+.133)/1.011; za,zb=np.interp(t,[7.4,7.6,8.9],[z0,3.33,3.40]),np.interp(t,[7.4,7.55,7.65,8.2,8.35,8.5,8.7,8.9],[z1,9.67,9.63,9.64,9.80,9.90,9.98,10.1]); G.append([A(Xg-d,y,z) for z in z0-s+(z1-z0+2*s)*q]); U.append([((z-2.8)/7.7,t/9.2) for z in za+(zb-za)*q])
    G,U=np.array(G),np.array(U); L.nappe('mosq-porte',G,UV=U,lisse=False)
    for j,sg in ((0,1),(-1,-1)): p=G[:,j]; w=p.copy(); w[:,0]=Xw; L.nappe('pierre-mosq',np.stack([w,p] if sg>0 else [p,w],1),lisse=False)
    # égout et toit de tuiles : trois pans vus de la place, le quatrième se perd dans la nef
    ye,yr=8.77,9.98; ze0,ze1,xe,xb=z0-.13,z1+.12,Xg-.87,Xw+.6; zr0,zr1,xr=4.52,8.2,5.02; pt=A(xr-xe,yr-ye); l=np.hypot(*pt); ev=A(pt[0],pt[1],0)/l
    tuiles(L,'tuile',A(xe,ye,ze0),Z_,ev,ze1-ze0,l,pas=.17,r=.077,long=.34,rec=.27,teintes=VERTS,coupe=lambda v:((zr0-ze0)*v/l,(ze1-ze0)-(ze1-zr1)*v/l),fond='enduit')
    for sg,z,zr in ((1,ze0,zr0),(-1,ze1,zr1)):
        w=abs(zr-z); ll=np.hypot(w,yr-ye); ev2=A(0,yr-ye,sg*w)/ll; lg=xb-xe; o=A(xb,ye,z) if sg>0 else A(xe,ye,z); tuiles(L,'tuile',o,-X_*sg,ev2,lg,ll,pas=.17,r=.077,long=.34,rec=.27,teintes=VERTS,coupe=(lambda v:((xb-xr)*v/ll,lg-(xr-xe)*v/ll)) if sg>0 else (lambda v:((xr-xe)*v/ll,lg-(xb-xr)*v/ll)),fond='enduit')
    lb=np.hypot(xb-xr,yr-ye); L.plan('toit-pale',A(xb,ye,ze1),-Z_,A(xr-xb,yr-ye,0)/lb,[[0,0],[ze1-ze0,0],[ze1-zr0,lb],[ze1-zr1,lb]])
    L.tube('faitage',[A(xr,yr+.05,zr0),A(xr,yr+.05,zr1)],.12,8,lit='v'); L.tube('faitage',[A(xe,ye+.08,ze0),A(xr,yr+.06,zr0)],.08,8,lit='v'); L.tube('faitage',[A(xe,ye+.08,ze1),A(xr,yr+.06,zr1)],.08,8,lit='v')
    # murs chaulés de part et d'autre, fenêtre grillée, annexe et sa coupole
    fg=(10.95,5.66,6.97); fz=R4(fg[0]-.2,fg[0]+.2,fg[1],fg[2]-.2); fz=np.vstack([fz[:2],[[fg[0]+.2,fg[2]-.2]],[[fg[0]+.1,fg[2]-.05],[fg[0],fg[2]],[fg[0]-.1,fg[2]-.05]],[[fg[0]-.2,fg[2]-.2]]])
    L.rect('chaux-blanche',A(Xw,-1.2,0),Z_,Y_,z0,9.6); L.plan('chaux-blanche',A(Xw,0,0),Z_,Y_,R4(z1,12.05,-.9,8.35),[fz]); L.tranche('chaux-blanche',A(Xw,0,0),Z_,Y_,-X_,fz,-.25,0,ext=1); L.rect('noir',A(Xw+.24,fg[1],fg[0]-.2),Z_,Y_,.4,1.4,lit='v')
    for i in range(7): L.poutre('bronze',A(Xw+.05,fg[1]+i*.2,fg[0]-.2),A(Xw+.05,fg[1]+.3+i*.2 if i<6 else fg[2]-.1,fg[0]+.2),.018,.018,lit='v'); L.poutre('bronze',A(Xw+.05,fg[1]+i*.2,fg[0]+.2),A(Xw+.05,fg[1]+.3+i*.2 if i<6 else fg[2]-.1,fg[0]-.2),.018,.018,lit='v')
    a1,a2,a3=A(5.68,12.05),A(3.54,12.05),A(2.15,17.9); ha=6.8
    def pan(p,q,y0,y1,mat='chaux-blanche',trous=()): d=np.r_[q-p]; l=np.hypot(*d); d/=l; L.plan(mat,A(p[0],0,p[1]),A(d[0],0,d[1]),Y_,R4(0,l,y0,y1),trous); return l,d
    pan(a1,a2,-1.2,ha); pan(a2,a3,-1.6,ha); L.plan('terrasse',A(0,ha-.12,0),X_,-Z_,A(a1,a2,a3,[5.68,17.9])*[1,-1]); th=np.linspace(0,np.pi/2,8); L.tour('chaux-blanche',A(4.75,ha-.12,14.7),[(.95*np.cos(t),.8*np.sin(t)) for t in th],20,lit='l')
    [L.boite('chaux-blanche',5.5,5.68,ha-.12,ha+.16,12.05,17.9,'xY')]
    # façade latérale : baies cintrées, nefs couvertes de vieilles tuiles pâles (arrêtées devant le pavillon)
    bz=[13.6,16.2,21.5,25.5,30,34.5,39]; tr=[cintre(z,.62,7.35 if z<20 else 6.35,6.85 if z<20 else 5.5,10) for z in bz]; L.plan('chaux-blanche',A(Xw,0,0),Z_,Y_,[[12.05,-1],[43,-1],[43,7.55],[20.3,7.55],[20.3,8.95],[12.05,8.95]],tr); L.rect('chaux-blanche',A(Xw,7,20.3),X_,Y_,5,1.95); L.plan('terrasse',A(0,8.9,0),X_,-Z_,R4(Xw,16,-20.3,-11.4))
    for t in tr: L.tranche('chaux-blanche',A(Xw,0,0),Z_,Y_,-X_,t,-.4,0,ext=1); L.plan('gris',A(Xw+.38,0,0),Z_,Y_,t,lit='v')
    for k in range(5):
        for za,zb,ye,yr in ((-14.5,11.6,8.42,10.15),(20.4,44,7.62,9.85)):
            if k in (1,2) and za>0 and 0: continue
            x0=Xw+5.3*k+(.25 if za>0 else 0); xm,x1=x0+2.65,x0+5.3; l=np.hypot(2.65,yr-ye); far=k>0
            for sg,xa in ((1,x0),(-1,x1)):
                if far: L.plan('toit-pale',A(xa,ye,za if sg>0 else zb),Z_*sg,A(sg*2.65,yr-ye,0)/l,[[0,0],[zb-za,0],[zb-za-(1.9 if za<0 and sg>0 else 0),l],[1.9 if za<0 and sg<0 else 0,l]],lit='l'); continue
                lg=zb-za; hip=(1.9 if za<0 else 0); tuiles(L,'tuile-pale',A(xa,ye,za if sg>0 else zb),Z_*sg,A(sg*2.65,yr-ye,0)/l,lg,l,pas=.30 if not far else .55,r=.13 if not far else .24,long=.62 if not far else 1.2,rec=.5 if not far else 1.0,teintes=PALES,n=4 if not far else 3,fond='terre-claire',coupe=(lambda v,l=l,lg=lg,h=hip,sg=sg:(0,lg-h*v/l) if sg>0 else (h*v/l,lg)))
            if za<0 and far: ll=np.hypot(1.9,yr-ye); L.plan('toit-pale',A(x1,ye,zb),-X_,A(0,yr-ye,-1.9)/ll,[[0,0],[5.3,0],[2.65,ll]],lit='l')
            elif za<0: ll=np.hypot(1.9,yr-ye); tuiles(L,'tuile-pale',A(x1,ye,zb),-X_,A(0,yr-ye,-1.9)/ll,5.3,ll,pas=.30,r=.13,long=.62,rec=.5,teintes=PALES,n=4,fond='terre-claire',coupe=lambda v,ll=ll:(2.65*v/ll,5.3-2.65*v/ll))
            L.boite('enduit-pale',xm-.16,xm+.16,yr-.02,yr+.12,za,zb-(1.9 if za<0 else 0),'xXYz')
            L.tri('chaux-blanche',[A(x0,ye-.05,za),A(x1,ye-.05,za),A(xm,yr,za)],[[0,2,1]],[[0,0],[5.3,0],[2.65,1.7]],lit='l')
            if za<0: L.rect('chaux-blanche',A(x1,-2,za),-X_,Y_,5.3,ye+2) if k<4 else None
    # pavillon carré à toit pyramidal
    kx,kz,h=10.0,17.08,3.07; L.boite('chaux-blanche',kx-h,kx+h,7,11.62,kz-h,kz+h,'xXzZ'); [L.boite('noir',kx-h-.01,kx-h+.05,9.0,9.38,kz-h+z,kz-h+z+.75,'x',lit='v') for z in (1.3,4.0)]; L.boite('chaux-blanche',kx-h-.03,kx+h+.03,9.72,9.77,kz-h-.03,kz+h+.03,'xXzZY')
    L.boite('tuile-rouge',kx-h-.12,kx+h+.12,11.62,11.74,kz-h-.12,kz+h+.12,'xXzZy',lit='v'); L.boite('chaux-blanche',kx-h-.26,kx+h+.26,11.82,11.95,kz-h-.26,kz+h+.26,'xXzZy',lit='v')
    for x in np.arange(-h,h+.01,.22):
        for q,d in ((A(kx+x,11.78,kz-h-.1),-Z_),(A(kx+x,11.78,kz+h+.1),Z_),(A(kx-h-.1,11.78,kz+x),-X_),(A(kx+h+.1,11.78,kz+x),X_)): L.poutre('tuile-rouge',q,q+d*.14,.09,.08,lit='v')
    pyramide(L,kx,kz,h+.34,h+.34,11.97,14.41)
    L.tour('bronze',A(kx,14.4,kz),[(.0,-.1),(.10,0),(.12,.12),(.05,.2),(.08,.3),(.02,.38),(.01,.6)],10,lit='v')
    minaret(L); return L
def pyramide(L,cx,cz,hx,hz,y0,y1,teintes=VERTS,pas=.165):
    for eu,ev,w,d in ((Z_,X_,2*hz,hx),(-Z_,-X_,2*hz,hx),(-X_,Z_,2*hx,hz),(X_,-Z_,2*hx,hz)):
        l=np.hypot(d,y1-y0); c=A(cx,y0,cz)-ev*d-eu*w/2; s=(ev*d+Y_*(y1-y0))/l; tuiles(L,'tuile',c,eu,s,w,l,pas=pas,r=pas*.45,long=.34,rec=.27,teintes=teintes,coupe=lambda v,w=w,l=l:(w/2*v/l,w-w/2*v/l),fond='enduit')
    for a in (-1,1):
        for b in (-1,1): L.tube('faitage-vert',[A(cx+a*hx,y0+.07,cz+b*hz),A(cx,y1+.05,cz)],.075,8,lit='v')
def minaret(L):
    cx,cz,w,top=19.9,44.2,2.4,20.7; H=21.5
    for eu,o in ((Z_,A(cx-w,top-H,cz-w)),(-Z_,A(cx+w,top-H,cz+w)),(-X_,A(cx+w,top-H,cz-w)),(X_,A(cx-w,top-H,cz+w))): L.rect('minaret',o,eu,Y_,2*w,H,uv=lambda P:P/[2*w,H])
    L.boite('pierre-min',cx-w-.1,cx+w+.1,top,top+.14,cz-w-.1,cz+w+.1); L.boite('pierre-min',cx-w,cx+w,top+.14,top+.62,cz-w,cz+w)
    for i in range(16):
        t=-w+.15+i*(2*w-.3)/15
        for q,d in ((A(cx+t,top+.38,cz-w),-Z_),(A(cx+t,top+.38,cz+w),Z_),(A(cx-w,top+.38,cz+t),-X_),(A(cx+w,top+.38,cz+t),X_)): L.poutre('pierre-min',q,q+d*.09,.09,.44,lit='v')
    L.boite('pierre-min',cx-w-.12,cx+w+.12,top+.62,top+.74,cz-w-.12,cz+w+.12); u=1.03; y=top+.74; L.boite('pierre-min',cx-u,cx+u,y,y+2.45,cz-u,cz+u,'xXzZY'); L.boite('pierre-min',cx-u-.07,cx+u+.07,y+2.45,y+2.55,cz-u-.07,cz+u+.07)
    for i in range(6):
        t=-u+.12+i*(2*u-.24)/5
        for x,z in ((cx+t,cz-u),(cx+t,cz+u),(cx-u,cz+t),(cx+u,cz+t)): L.boite('pierre-min',x-.09,x+.09,y+2.55,y+2.78,z-.07,z+.07,lit='v')
    # coupole côtelée, boules de cuivre
    G=[]; 
    for t in np.linspace(0,np.pi/2,9): G.append([A(cx,y+2.55,cz)+A(.86*(1+.05*np.cos(16*a))*np.cos(t)**.8*np.cos(-a),1.05*np.sin(t),.86*(1+.05*np.cos(16*a))*np.cos(t)**.8*np.sin(-a)) for a in np.linspace(0,2*np.pi,65)])
    L.nappe('pierre-min',G,lit='v'); L.tube('bronze',[A(cx,y+3.5,cz),A(cx,y+5.6,cz)],.03,6,lit='v')
    for r,h in ((.2,3.78),(.16,4.22),(.12,4.58),(.08,4.86)): L.tour('cuivre',A(cx,y+h,cz),[(r*np.sin(t),-r*np.cos(t)) for t in np.linspace(0,np.pi,8)],12,lit='v')
# ---------- maisons d'en face : enduits, soubassements peints, volets, portes (photos de Derb Jamaâ et Derb Hassouni)
def maison(L,x0,x1,z,prof,ys,yt,mur,soub,ouv,hs=.95,sens=1,toit=True,par=.8):
    """façade tournée vers la place (−Z), de x0 à x1 ; ouv : (type, x, bas au-dessus du sol local, largeur, hauteur)"""
    o=A(0,0,z); eu,ev=-X_,Y_; T=[]; P=lambda x:-x
    for t,x,y,w,h in ouv: T.append(R4(-x-w/2,-x+w/2,y,y+h))
    L.plan(mur,o,eu,ev,R4(-x1,-x0,ys,yt),T)
    for (t,x,y,w,h),r in zip(ouv,T):
        L.tranche(mur,o,eu,ev,-Z_,r,-.2,0,ext=1); b=A(x+w/2,y,z+.19)
        if t=='baie': continue      # ouverture nue, aménagée ailleurs (boutique du jeu, jeu.py)
        if t=='porte': L.rect('porte-maison',b,eu,ev,w,h,uv=lambda P,w=w,h=h:P/[w,h]); L.boite('marche',x-w/2-.12,x+w/2+.12,y-.25,y,z-.28,z+.1,'zxXY')
        elif t=='volet':
            chassis(L,b,eu,ev,w,h,('menuis-bleu','menuis-vert','menuis-brun')[int(abs(x)*7)%3])
            for sg in (-1,1): c=A(x+sg*w/2,y,z-.01); d=A(sg*.55,0,-.84); d/=np.linalg.norm(d); q=c if sg<0 else c; n='volet' if (int(x*3)%2) else 'volet-gris'; e=d if sg<0 else -d; q0=c if sg<0 else c+d*(w/2); L.rect(n,q0 if sg>0 else c,e if sg>0 else d,Y_,w/2,h,uv=lambda P,w=w,h=h:P/[w/2,h],lit='v'); L.rect(n,(c+d*(w/2)) if sg<0 else c,-d if sg<0 else d,Y_,w/2,h,uv=lambda P,w=w,h=h:P/[w/2,h],lit='v')
            L.boite('crepi-rouge',x-w/2-.14,x+w/2+.14,y+h+.10,y+h+.16,z-.3,z,lit='v')
        else:
            chassis(L,b,eu,ev,w,h,('menuis-brun','menuis-blanc','menuis-vert')[int(abs(x)*7)%3],1 if h<.8 else 2); [L.poutre('fer',A(x-w/2+w*(i+.5)/5,y,z+.03),A(x-w/2+w*(i+.5)/5,y+h,z+.03),.014,.014,haut=(0,0,1),lit='v') for i in range(5)]; [L.poutre('fer',A(x-w/2,y+h*q,z+.03),A(x+w/2,y+h*q,z+.03),.014,.014,lit='v') for q in (.25,.5,.75)]
            L.boite('crepi-rouge' if soub=='crepi-rouge' else mur,x-w/2-.1,x+w/2+.1,y+h+.06,y+h+.11,z-.2,z,lit='v')
    # soubassement peint, qui suit la pente
    xs=np.linspace(x0,x1,int((x1-x0)/1.3)+2); d=[(t,x,y,w,h) for t,x,y,w,h in ouv if t=='porte']
    for a,b in zip(xs[:-1],xs[1:]):
        if any(abs((a+b)/2-x)<w/2+.35 for _,x,_,w,_ in d): continue
        L.nappe(soub,[[A(b,float(sol(b))-.35,z-.012),A(a,float(sol(a))-.35,z-.012)],[A(b,float(sol(b))+hs,z-.012),A(a,float(sol(a))+hs,z-.012)]],lisse=False)
    for x,e in ((x0,Z_),(x1,-Z_)): L.rect(mur,A(x,ys,z if x==x0 else z+prof),e if x==x0 else e,Y_,prof,yt-ys) if x==x1 else L.rect(mur,A(x,ys,z),Z_,Y_,prof,yt-ys)
    if toit: L.plan('terrasse',A(0,yt-par,0),X_,-Z_,R4(x0+.2,x1-.2,-z-prof+.2,-z-.2)); [L.boite(mur,*q) for q in ((x0,x1,yt-par,yt,z,z+.2,'ZY'),(x0,x1,yt-par,yt,z+prof-.2,z+prof,'zZY'),(x0,x0+.2,yt-par,yt,z+.2,z+prof-.2,'XY'),(x1-.2,x1,yt-par,yt,z+.2,z+prof-.2,'xY'))]
def en_face(baies=()):      # baies : ouvertures en plus dans la première maison
    L=Lot('en-face').repere(fac); B='chaux-blanche'
    maison(L,-9.2,-1.9,10.45,5.2,-3.5,6.9,B,'noir-peint',[('grille',-3.6,2.35,.55,.75),('porte',-6.1,-1.68,1.05,2.15),('grille',-8.0,2.2,.7,.9),('grille',-5.0,2.6,.5,.7),*baies],hs=1.0)
    L.boite(B,-9.2,-1.2,-3.5,5.4,15.65,22,'xXzZ'); L.plan('terrasse',A(0,5.0,0),X_,-Z_,R4(-9,-1.4,-21.8,-15.8)); L.boite(B,-7.5,-3.9,5,8.3,17,21,'xXzZY')
    maison(L,-15.6,-9.2,10.75,8,-4.5,6.3,'creme','crepi-rouge',[('porte',-10.6,-2.32,1.0,2.1),('volet',-12.6,.6,.8,1.15),('volet',-10.7,3.1,.8,1.2),('volet',-13.6,3.2,.8,1.2),('grille',-14.4,-.4,.6,.7)],hs=1.25)
    # encorbellement de la maison crème
    L.boite('creme',-12.6,-10.9,2.6 if 0 else 2.35,5.4,9.75,10.75,'xXzyY'); [L.poutre('bois-patine',A(x,1.55,10.72),A(x,2.33,9.8),.09,.09,lit='v') for x in (-12.4,-11.75,-11.1)]
    maison(L,-22.5,-15.6,10.3,8,-5.5,3.6,B,'noir-peint',[('grille',-17,1.0,.6,.8),('porte',-19.3,-3.55,1.05,2.15),('volet',-20.9,.5,.75,1.05),('grille',-18.4,1.2,.5,.6)],hs=.9)
    # ruelle au sud-ouest : retour de la maison, mur du fond percé d'un passage
    P=cintre(.6,1.5,1.05,-1.1); f=R4(-.2,.7,2.6,3.7); L.plan(B,A(0,0,18.3),-X_,Y_,np.vstack([[[-2.6,-1.6]],np.array([[-1.35,-1.6],[-1.35,1.2],[-.1,1.2],[-.1,-1.6]]),[[2.4,-1.6],[2.4,5.2],[-2.6,5.2]]]),[R4(-1.2,-.4,2.3,3.4)]); L.rect('porte-maison',A(1.35,-1.0,18.45),-X_,Y_,1.25,2.2,uv=lambda P:P/[1.25,2.2]); chassis(L,A(1.2,2.3,18.48),-X_,Y_,.8,1.1,'menuis-bleu'); [L.poutre('fer',A(1.15-i*.13,2.3,18.33),A(1.15-i*.13,3.4,18.33),.016,.016,haut=(0,0,1),lit='v') for i in range(6)]
    # lampadaire, câbles
    L.tube('fer-gris',[A(-2.02,1.6,10.6),A(-1.7,2.1,10.5),A(-1.2,2.35,10.3),A(-.7,2.38,10.15)],.025,8,lit='v'); L.tour('metal-blanc',A(-.55,2.33,10.1),[(0,.09),(.10,.07),(.14,0),(.10,-.05),(0,-.06)],12,rx=2.0,lit='v')
    def cable(p,q,fl,r=.008): t=np.linspace(0,1,14)[:,None]; C=A(*p)*(1-t)+A(*q)*t; C[:,1]-=fl*4*(t*(1-t))[:,0]; L.tube('noir',C,r,4,lit='v')
    cable((-2.02,3.6,10.44),(-9.3,3.3,10.44),.10); cable((-2.0,2.9,10.4),(3.0,3.4,13.2),.45); cable((-9.3,4.2,10.7),(-15.5,3.5,10.7),.12); cable((-9.3,4.0,10.7),(-9.9,6.2,.05),.5)
    return L
