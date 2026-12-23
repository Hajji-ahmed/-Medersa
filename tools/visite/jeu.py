# Décor du jeu (assets/jeu/) : la rue et la terrasse de la visite, ramenées à 1341. Mêmes murs, mêmes portails, mêmes toits, d'après les mêmes photos ;
# rien de moderne (panneau, lampadaire, câbles, verrière, paraboles, citernes, pavés neufs), une rue de terre battue, la cour à ciel ouvert, la boutique du marchand.
# Chaque lieu a son dossier de travail et ses fichiers :  JEU=rue|terrasse  python cuire.py <dossier> …, puis paquet.py (voir LISEZMOI.md). Boutique, portes cloutées et objets : évocation.
import os, numpy as np
from bati import *
import rue, etages, ville
from rue import fac, sol, FX, DZ
from etages import plancher, UP
X_,Y_,Z_=A(1,0,0),A(0,1,0),A(0,0,1); LIEU=os.environ.get('JEU',''); TOIT=9.15
CARTES=dict(rue=['rue'],terrasse=['toits']).get(LIEU,[])
NOMS=('cour','salle','portail','facade','fontaine','sols','mosquee','en-face','etages','terrasse','murs','proche','boutique','toit')
LOTS={n:CARTES[0] for n in NOMS} if CARTES else {}
ECH=dict(rue=dict(facade=1.15,fontaine=1.6,sols=1.,portail=1.3,mosquee=.5,boutique=2.,cour=.45,salle=.3,murs=.5,etages=.3,terrasse=.4,proche=.20,toit=.4,**{'en-face':.75}),
         terrasse=dict(terrasse=1.,toit=1.6,etages=.6,murs=.5,cour=.55,salle=.3,facade=.4,portail=.4,fontaine=.2,sols=.12,mosquee=.40,boutique=.2,proche=.20,**{'en-face':.40})).get(LIEU,{})
BOIS=dict(rue=dict(proche=5.,mosquee=12.,cour=10.,salle=8.,etages=8.,terrasse=8.),terrasse=dict(proche=5.,mosquee=8.,cour=9.,salle=6.,facade=8.,portail=9.,**{'en-face':7.})).get(LIEU,{})      # points par mètre sur les petites pièces de bois
# ---------- ce qui change
RETIRE={'panneau','panneau-bois','verre','acier-blanc','fer-gris','metal-blanc','noir-peint'}
CHANGE={'crepi-rouge':'enduit','vitre':'noir','menuis-brun':'bois-patine','menuis-blanc':'bois-patine','menuis-vert':'bois-patine','menuis-bleu':'bois-patine'}
TEINTES=[A(1.05,1.10,1.15),A(1.22,2.0,2.55),A(.80,.98,1.10),A(1.35,1.75,1.85)]      # bois des portes : cèdre roux, grisé, sombre, passé
_cl=[]
def porte_cloutee(V,n):   # porte de planches à clous de fer, à la place d'une porte récente ; V : coins de l'ancienne
    if not _cl: _cl.extend(rue.CLOUS())
    q=Lot('porte'); o,eu,ev=V[0],V[1]-V[0],V[3]-V[0]; w,h=np.linalg.norm(eu),np.linalg.norm(ev); eu=eu/w; ev=ev/h; en=np.cross(eu,ev); z0,y0=6.265-w/2,1.01; a=np.linspace(0,2*np.pi,8)[:-1]; ca,sa=np.cos(a)[:,None],np.sin(a)[:,None]
    q.rect('mosq-vantail',o,eu,ev,w,h,uv=lambda P:np.stack([(P[:,0]+z0-5.095)/2.34,(P[:,1]+y0-.98)/4.36],1),C=np.tile(TEINTES[n%4],(4,1)))
    for z,y in _cl:
        s,t=z-z0,y-y0
        if .07<s<w-.07 and .05<t<h-.09: p=o+eu*s+ev*t; q.tri('clou',np.vstack([p+.0165*(ca*eu+sa*ev)+en*.001,p+.0115*(ca*eu+sa*ev)+en*.0095,(p+en*.0135)[None]]),[t_ for j in range(7) for k in ((j+1)%7,) for t_ in ([j,k,7+k],[j,7+k,7+j],[7+j,7+k,14])],lit='v',lisse=True)
    for s in (.035,w-.035): q.poutre('bois-patine',o+eu*s+en*.02,o+eu*s+ev*h+en*.02,.08,.06,haut=en,lit='v')
    q.poutre('bois-patine',o+ev*(h-.04)+en*.02,o+ev*(h-.04)+eu*w+en*.02,.09,.07,haut=en,lit='v'); q.poutre('bois-patine',o+ev*.012+en*.10,o+ev*.012+eu*w+en*.10,.20,.05,haut=ev,lit='v'); c=o+eu*(w*.5+.17)+ev*(h*.52)+en*.022; q.tube('fer',[c+.055*(np.cos(t)*eu+np.sin(t)*ev) for t in np.linspace(0,2*np.pi,15)],.0065,6,lit='v'); return q.m      # montants, linteau, anneau
def ancien(n,l):
    R=[]; k=0
    for m in l:
        c=m['mat']
        if c in RETIRE or c in('noir','fer') and n=='sols' or c=='noir' and n=='en-face': continue      # plaque de fonte, câbles
        if c=='pavage': m=dict(m,mat='terre',UV=m['UV']*[1.6,2.4])
        elif c in('volet','volet-gris'): m=dict(m,mat='bois-patine',UV=np.stack([m['UV'][:,1]*1.15,m['UV'][:,0]*.42+k*.13],1),C=np.tile(A(1.25,1.15,1.05) if c=='volet' else A(1.,1.,1.),(len(m['V']),1))); k+=1
        elif c=='porte-maison': R+=porte_cloutee(m['V'],k); k+=1; continue
        elif c in CHANGE: m=dict(m,mat=CHANGE[c])
        R.append(m)
    return R
def sans_bleu(l):   # ni bleu ni vert de peinture, ni gris de ciment
    R=[]
    for m in l:
        if m['mat'] in('peint','mur-ville') and m['C'] is not None: C=np.asarray(m['C'],float); y=C.mean(1,keepdims=True); f_=(C[:,2:]>C[:,:1]*1.02)|(C[:,1:2]>C[:,:1]*1.25); C=np.where(f_,y*(A(1.35,1.,.68) if m['mat']=='peint' else A(1.10,1.,.84)),C); m=dict(m,C=C)
        R.append(m)
    return R
def proche():   # les mêmes maisons, sans leurs équipements : le tirage au hasard est conservé, ce qu'il pose en plus est jeté
    f=ville.parabole,ville.citerne,ville.linge,ville.LINGE; lin=f[2]
    def laine(L,a,b,g,h=1.75):
        q=Lot('x'); lin(q,a,b,g,h); [m.update(mat='tronc') for m in q.m if m['mat']=='fer-gris']; L.m+=q.m
    ville.parabole=lambda *a,**k:None; ville.citerne=lambda L,*a:f[1](Lot('x'),*a); ville.linge=laine; ville.LINGE=[(.66,.63,.55),(.60,.56,.46),(.52,.42,.29),(.30,.12,.07),(.09,.11,.19),(.50,.40,.24),(.27,.19,.12),(.68,.65,.58),(.43,.28,.14),(.58,.53,.42)]      # laines et lins, garance, indigo
    try: L=ville.proche()
    finally: ville.parabole,ville.citerne,ville.linge,ville.LINGE=f
    return sans_bleu(m for m in L.m if m['mat']!='fer-gris')
def terrasse():
    R=[]
    for m in ancien('terrasse',etages.terrasse().m):
        V=m['V']; a,b=V.min(0),V.max(0)
        if a[0]>5.85 and b[0]<6.4 and a[2]>-3.25 and b[2]<-2.7 and b[1]<10.2: continue      # gaine de ventilation
        if m['mat'] in('chaux','acrotere') and a[1]>=TOIT-.01 and b[1]<TOIT+.45 and a[0]>-2.9 and b[0]<2.9 and abs(V[:,2]).max()<4.65: V=V.copy(); V[:,1]=TOIT+(V[:,1]-TOIT)*1.55; m=dict(m,V=V)      # garde-corps de la cour ouverte
        R.append(m)
    return R
def cour_ouverte(l):   # le patio vu d'en haut : ses quatre toits en vraies tuiles jusqu'aux noues des angles, et le mur au-dessus d'eux, sous le garde-corps
    L=Lot('cour'); L.m=[m for m in l if m['mat'] not in('reel:toiture','reel:tuile')]; g=np.random.default_rng(31); hx,hz,y0,k,run=1.60,3.36,8.232,.447,1.0; c=1/np.hypot(1,k); l_=run/c
    for eu,ev,b,o in ((X_,-Z_,hx,A(0,y0,-hz)),(-X_,Z_,hx,A(0,y0,hz)),(Z_,X_,hz,A(hx,y0,0)),(-Z_,-X_,hz,A(-hx,y0,0))): w=b+run; tuiles(L,'tuile',o-eu*w,eu,(ev+Y_*k)*c,2*w,l_,pas=.15,r=.067,g=g,teintes=etages.VERTS,coupe=lambda v,w=w:(run-v*c,2*w-run+v*c),fond='enduit')
    for sx in (-1,1):
        for sz in (-1,1): p=lambda t:A(sx*(hx+t),y0+k*t+.035,sz*(hz+t)); L.poutre('tuile',p(-.02),p(run),.13,.05,lit='v',C=np.tile(A(*etages.VERTS[0])*.8,(48,1)))      # noue
    x0,x1,z0,z1=-2.56,2.545,-4.33,4.33; h=lambda x,z:8.42; [L.rect('chaux',A(*o),eu,Y_,w,TOIT-8.42,uv=lambda P:P+[.7,0]) for o,eu,w in (((x0,8.42,z0),X_,x1-x0),((x1,8.42,z1),-X_,x1-x0),((x0,8.42,z1),-Z_,z1-z0),((x1,8.42,z0),Z_,z1-z0))]
    q=8.70; [L.poutre('chaux',A(*a_),A(*b_),.10,.09,lit='v') for a_,b_ in (((x0,q,z0+.02),(x1,q,z0+.02)),((x0,q,z1-.02),(x1,q,z1-.02)),((x0+.02,q,z0),(x0+.02,q,z1)),((x1-.02,q,z0),(x1-.02,q,z1)))]; return L.m      # solin
# ---------- objets
def hauteur(x):   # sol de terre de la rue, marche par marche (rue.py, sols)
    y=float(sol(-1.75))
    if x>-1.92: return float(sol(x))
    for k in range(30):
        x0=-1.75-1.3*k; y0=y-.13; y1=y0-.052
        if x>x0-1.28: return y0+(y1-y0)*np.clip((x0-.17-x)/1.11,0,1)
        y=y1
    return y
def fruits(L,P,dim,C,g):   # petits fruits : solides à vingt faces, étirés et posés au hasard ; dim : longueur, largeur, épaisseur
    a=np.arange(5)*2*np.pi/5; b=a+np.pi/5; V0=np.array([[0,0,-1.]]+[[.894*np.cos(t),.894*np.sin(t),-.447] for t in a]+[[.894*np.cos(t),.894*np.sin(t),.447] for t in b]+[[0,0,1.]])*[dim[1]/2,dim[2]/2,dim[0]/2]; T0=[]
    for j in range(5): k=(j+1)%5; T0+=[[0,1+k,1+j],[1+j,1+k,6+j],[6+j,1+k,6+k],[11,6+j,6+k]]
    V=[];K=[]
    for p in P:
        y,t=g.uniform(0,6.28),g.normal(0,.35); R=np.array([[np.cos(y),0,np.sin(y)],[0,1,0],[-np.sin(y),0,np.cos(y)]])@np.array([[1,0,0],[0,np.cos(t),-np.sin(t)],[0,np.sin(t),np.cos(t)]]); V.append(V0*g.uniform(.85,1.15)@R.T+p); K.append(np.tile(np.asarray(C[g.integers(len(C))])*np.exp(g.normal(0,.16)),(12,1)))
    L.tri('fruit',np.concatenate(V),np.concatenate([np.array(T0)+12*i for i in range(len(P))]),C=np.concatenate(K),lit='v',lisse=True)
def tas(c,r,h,n,g): t=np.sqrt(g.random(n))*.96; a=g.uniform(0,6.28,n); return np.stack([c[0]+r*t*np.cos(a),c[1]+h*(1-t**2.2),c[2]+r*t*np.sin(a)],1)
DATTES=[(.150,.060,.028),(.115,.043,.021),(.20,.088,.038)]; FIGUES=[(.33,.215,.115),(.27,.165,.085),(.40,.275,.155)]; MURES=[(.065,.030,.045),(.095,.040,.050),(.05,.026,.036)]; AMANDES=[(.42,.255,.130),(.36,.205,.10)]
def panier(L,c,r,h,C,dim,n,g):   # couffin de vannerie et son contenu, en tas
    c=np.asarray(c,float); L.tour('vannerie',c,[(r*.70,0),(r*.80,h*.22),(r*.93,h*.66),(r,h),(r*.955,h+.006),(r*.90,h*.80)],22,lit='v'); t=np.linspace(0,2*np.pi,25); L.tube('vannerie',np.stack([c[0]+r*.985*np.cos(t),np.full(25,c[1]+h+.004),c[2]+r*.985*np.sin(t)],1),.013,6,lit='v')
    b=c+A(0,h*.88,0); H=r*.40; L.tour('fruit',b,[(r*.92,0),(r*.70,H*.52),(r*.35,H*.86),(.001,H*.96)],16,lit='v',C=np.tile(np.asarray(C[0])*.45,(4*17,1))); fruits(L,tas(b,r*.90,H,n,g),dim,C,g)
def jarre(L,c,h,r,n=26,mat='terre-cuite'): L.tour(mat,c,[(0,0),(r*.52,0),(r*.80,h*.16),(r,h*.42),(r*.95,h*.62),(r*.62,h*.82),(r*.44,h*.89),(r*.46,h*.94),(r*.56,h),(r*.47,h*.99),(r*.40,h*.90),(.001,h*.86)],n,lit='v')
def rame(L,x,y,z,l,p,h,ry,g):   # feuilles de papier empilées, un peu décalées
    q=Lot('r'); q.lit='v'; k=max(1,int(h/.018)); [q.boite('papier',-l/2+dx,l/2+dx,h*i/k,h*(i+1)/k-.0015,-p/2+dz,p/2+dz,'xXzZY') for i in range(k) for dx,dz in (g.normal(0,.004,2),)]; [q.boite('roseau',s*l*.24-.004,s*l*.24+.004,0,h+.002,-p/2-.006,p/2+.006,'xXYzZ') for s in (-1,1)]
    return q,mat4(x,y,z,ry)
def ici(L,q,M): W=Lot('w'); W.ajoute(q,M); [L.tri(m['mat'],m['V'],m['T'],m['UV'],lit=m['lit'],C=m['C'],lisse=m['lisse']) for m in W.m]      # pose un objet dans le repère du lot
BX,BZ,BF,BT,BL=-3.4,10.45,-.98,.74,.92      # boutique : axe, mur de la rue, sol, haut de la baie, demi-largeur (repère de la façade)
BAIE=('baie',BX,BF,2*BL,BT-BF); LAMPE=(BX+.30,BF+1.50,BZ+.95)      # lanterne pendue dans l'échoppe
def boutique():   # échoppe de souk : baie surélevée, volet du bas rabattu en étal, volet du haut relevé en auvent ; dattes, figues, papier de Fès
    L=Lot('boutique').repere(fac); g=np.random.default_rng(21); x0,x1=BX-BL,BX+BL; a,b=x0-.36,x1+.28; z0,z1=BZ+.2,BZ+1.95; h=BF+2.05; B='bois-clair'; k=dict(lit='v')
    plancher(L,'brique',a,b,BZ-.0,z1,BF); L.rect('chaux',A(b,BF,z1),-X_,Y_,b-a,h-BF); L.rect('chaux',A(a,BF,z1),-Z_,Y_,z1-z0,h-BF); L.rect('chaux',A(b,BF,z0),Z_,Y_,z1-z0,h-BF); L.plan(B,A(a,h,z0),X_,Z_,R4(0,b-a,0,z1-z0),uv=lambda P:P[:,::-1]); [L.poutre(B,A(x,h-.06,z0),A(x,h-.06,z1),.09,.12,**k) for x in np.arange(a+.2,b,.42)]
    L.rect('chaux',A(a,BF,z0),X_,Y_,x0-a,h-BF); L.rect('chaux',A(x1,BF,z0),X_,Y_,b-x1,h-BF); L.rect('chaux',A(x0,BT,z0),X_,Y_,x1-x0,h-BT)
    plancher(L,'natte',x0+.12,x1-.12,BZ+.24,z1-.32,BF+.006)
    # encadrement de la baie, étal, auvent
    for x in (x0+.01,x1-.01): L.poutre(B,A(x,BF-.02,BZ-.02),A(x,BT+.06,BZ-.02),.10,.09,haut=-Z_,**k)
    L.poutre(B,A(x0-.12,BT+.05,BZ-.03),A(x1+.12,BT+.05,BZ-.03),.12,.13,haut=(0,1,0),**k); L.poutre(B,A(x0-.04,BF-.03,BZ-.04),A(x1+.04,BF-.03,BZ-.04),.12,.10,**k)
    for i in range(4): z=BZ-.17-.128*i; L.poutre(B,A(x0+.03+g.uniform(0,.02),BF-.035-.012*i,z),A(x1-.03-g.uniform(0,.02),BF-.035-.012*i,z),.122,.034,**k)      # étal
    for x in (x0+.2,x1-.2): L.poutre(B,A(x,BF-.075,BZ-.60),A(x,BF-.040,BZ-.06),.06,.05,**k); L.poutre(B,A(x,BF-.09,BZ-.54),A(x,BF-.50,BZ-.03),.05,.05,**k)
    e=A(0,.31,-.70); e/=np.linalg.norm(e); n=np.cross(X_,e); n*=np.sign(n[1])
    for i in range(6): p=A(0,BT+.12,BZ-.05)+e*(.065+.131*i); L.poutre(B,p+X_*(x0+.02+g.uniform(0,.03)),p+X_*(x1-.02-g.uniform(0,.03)),.126,.030,haut=n,**k)      # auvent
    for x in (x0+.25,x1-.25): q=A(x,BT+.12,BZ-.05)-n*.035; L.poutre(B,q+e*.02,q+e*.78,.055,.04,haut=n,**k)
    for x in (x0+.06,x1-.06): L.poutre(B,A(x,BT+.12,BZ-.05)+e*.70-n*.04,A(x,BT-.50,BZ-.05),.035,.035,haut=X_,**k)
    L.boite('marche',BX-.42,BX+.38,-2.1,hauteur(BX+.38)+.17,BZ-.40,BZ,'xXzY')      # pierre pour monter
    # dattes, figues sèches et figues fraîches sur l'étal ; amandes, papier, jarres dedans
    y=BF-.012; panier(L,(x0+.27,y-.02,BZ-.36),.185,.16,DATTES,(.040,.020,.019),95,g); panier(L,(x0+.66,y-.02,BZ-.37),.165,.13,FIGUES,(.040,.040,.024),62,g); panier(L,(x1-.30,y-.02,BZ-.36),.19,.15,MURES,(.044,.038,.038),66,g); panier(L,(x1-.68,y-.02,BZ-.38),.15,.12,DATTES[::-1],(.040,.020,.019),66,g)
    panier(L,(x0+.13,BF+.006,BZ+.52),.24,.30,AMANDES,(.036,.023,.015),70,g); panier(L,(x0+.10,BF+.006,BZ+1.06),.23,.34,DATTES,(.042,.021,.020),60,g); panier(L,(x1-.10,BF+.006,BZ+1.02),.25,.30,FIGUES,(.042,.042,.026),70,g)
    [ici(L,*rame(L,x,yy,z,.34,.25,hh,ry,g)) for x,yy,z,hh,ry in ((x1-.20,BF+.006,BZ+.46,.20,.12),(x1-.22,BF+.21,BZ+.47,.07,-.15),(x1-.02,BF+.006,BZ+1.55,.26,.05))]
    for yy in (BF+.78,BF+1.24):      # rayons de cèdre
        L.boite('cedar',a+.02,b-.02,yy-.028,yy,z1-.30,z1-.002,'xXyYz',**k); [L.poutre('cedar',A(x,yy-.05,z1-.27),A(x,yy-.25,z1-.02),.04,.035,**k) for x in (a+.25,BX,b-.25)]
    x=a+.24
    for i,hh in enumerate((.10,.16,.07,.13,.18)): ici(L,*rame(L,x,BF+.78,z1-.155,.34,.25,hh,g.normal(0,.05),g)); x+=.405
    for x,hh,r in ((a+.17,.27,.10),(a+.42,.20,.085),(BX-.2,.30,.11),(BX+.62,.23,.095),(b-.22,.29,.105)): jarre(L,A(x,BF+1.24,z1-.15),hh,r,18,'ceramique' if x in(a+.42,BX+.62) else 'terre-cuite')
    for i in range(5): L.tube('papier',[A(BX+.10+i*.058,BF+1.268+.026*(i%2),z1-.27),A(BX+.10+i*.058,BF+1.268+.026*(i%2),z1-.03)],.026,9,**k)      # rouleaux
    # balance de laiton pendue au plafond
    c=A(x1-.24,BF+1.30,BZ+.30); L.tube('laiton-uni',[c+Y_*(h-c[1]),c],.004,5,**k); L.poutre('laiton-uni',c-X_*.20,c+X_*.20,.012,.018,**k)
    for s in (-1,1):
        p=c+X_*.19*s; o=p-Y_*(.36+.02*s); [L.tube('laiton-uni',[p,o+A(.085*np.cos(t),.010,.085*np.sin(t))],.0016,4,**k) for t in (.5,2.6,4.7)]; pr=[(.0,-.022),(.055,-.014),(.088,.010)]; L.tour('laiton-uni',o,pr,18,**k); L.tour('laiton-uni',o+A(0,.002,0),pr[::-1],18,**k)
    c=A(*LAMPE); L.tube('iron',[A(c[0],h,c[2]),c+Y_*.17],.004,5,**k); [L.poutre('iron',c+A(a*.052,-.12,b_*.052),c+A(a*.052,.11,b_*.052),.009,.009,haut=(0,0,1),**k) for a in (-1,1) for b_ in (-1,1)]; L.tour('iron',c+Y_*.11,[(0,.075),(.02,.06),(.045,.022),(.085,0)][::-1],8,**k); L.tour('iron',c-Y_*.14,[(0,0),(.066,0),(.066,.018),(0,.018)],8,**k); L.tour('flamme',c-Y_*.06,[(0,-.012),(.0075,0),(.010,.012),(.007,.028),(.002,.048),(0,.055)],10,**k)
    # chapelets de figues sèches
    for x,l in ((x0+.18,.42),(x0+.33,.55),(x0+.47,.38)):
        L.tube('roseau',[A(x,BT-.02,BZ+.12),A(x,BT-l,BZ+.12)],.003,4,**k); fruits(L,[A(x+g.normal(0,.004),BT-.07-i*.034,BZ+.12) for i in range(int((l-.07)/.034))],(.036,.036,.026),FIGUES,g)
    # au pied du mur : grande jarre, couffin
    x=x0-.42; jarre(L,A(x,hauteur(x)-.01,BZ-.27),.62,.235,30); x=x1+.30; panier(L,(x,hauteur(x-.2)-.005,BZ-.26),.23,.27,AMANDES,(.036,.023,.015),110,g); return L
def toit():   # sur la terrasse : coin du muwaqqit (natte, table basse, cadran solaire), figues qui sèchent, jarres, linge de laine
    L=Lot('toit'); g=np.random.default_rng(23); y=TOIT; k=dict(lit='v')
    plancher(L,'natte',5.82,6.94,-4.55,-2.55,y+.008); tx,tz=6.60,-2.95; L.boite('cedar',tx-.24,tx+.24,y+.27,y+.30,tz-.34,tz+.34,**k); [L.boite('cedar',tx+a*.21-.02,tx+a*.21+.02,y,y+.27,tz+b*.31-.02,tz+b*.31+.02,**k) for a in (-1,1) for b in (-1,1)]
    q=Lot('l'); q.lit='v'; [(q.nappe('papier',[[A(s*(.004+.15*t),.012+.020*np.sin(np.pi*min(1,t*1.15))**.7,z) for t in np.linspace(0,1,9)] for z in ((-.115,.115) if s<0 else (.115,-.115))],lisse=True),q.boite('cuir-brun',min(0,s*.165),max(0,s*.165),0,.006,-.125,.125)) for s in (-1,1)]; [q.boite('noir',s*.03+(0 if s>0 else -.095),s*.03+(.095 if s>0 else 0),.0335,.0338,-.09+.017*i,-.0875+.017*i,'Y') for s in (-1,1) for i in range(11)]; L.ajoute(q,mat4(tx-.03,y+.30,tz+.07,np.pi/2+.12))      # registre ouvert
    L.tour('ceramique',A(tx+.06,y+.30,tz-.22),[(.0,0),(.03,0),(.036,.02),(.032,.045),(.014,.05),(.014,.056),(.0,.054)],16,**k); [L.tube('roseau',[A(tx-.12+i*.014,y+.306,tz-.24),A(tx-.10+i*.02,y+.306,tz-.08)],.0035,6,**k) for i in range(2)]
    # cadran solaire : dalle de marbre gravée sur un pilier chaulé, style de bronze tourné vers le nord
    c=A(6.62,y,-.75); L.boite('chaux',c[0]-.17,c[0]+.17,y,y+.84,c[2]-.17,c[2]+.17,'xXzZ'); L.boite('marbre',c[0]-.23,c[0]+.23,y+.84,y+.885,c[2]-.23,c[2]+.23,**k); o=c+Y_*.886
    for t in np.radians(np.arange(-75,76,15)): d=A(np.sin(t),0,-np.cos(t)); s=np.cross(Y_,d); p0,p1=o+d*.05+Z_*.12,o+d*.23*min(1,1/max(abs(np.cos(t)),abs(np.sin(t))*1.12))+Z_*.12; p1[2]=max(p1[2],o[2]-.20); L.tri('noir',[p0-s*.0014,p1-s*.0014,p1+s*.0014,p0+s*.0014],[[0,1,2],[0,2,3]],lit='v')
    P=[o+Z_*.12,o-Z_*.06,o-Z_*.06+Y_*.125]; [L.tri('bronze',[p+X_*.003*s for p in P],[[0,1,2]] if s>0 else [[0,2,1]],lit='v') for s in (-1,1)]
    # claie de roseaux : figues au soleil
    X0,X1,Z0,Z1,h=5.98,6.88,3.35,4.95,.17; [L.tube('roseau',[A(x,y+h,Z0-.05),A(x,y+h,Z1+.05)],.011,6,**k) for x in np.linspace(X0,X1,4)]; [L.tube('roseau',[A(X0-.05,y+h+.016,z),A(X1+.05,y+h+.016,z)],.0055,4,**k) for z in np.arange(Z0,Z1+.01,.0335)]; [L.boite('marche',x-.07,x+.07,y-.01,y+h-.012,z-.09,z+.09,'xXzZY',**k) for x in (X0+.05,X1-.05) for z in (Z0+.12,Z1-.12)]
    P=np.array([(X0+.06+.063*i+g.normal(0,.007),y+h+.034,Z0+.05+.064*j+g.normal(0,.007)) for i in range(13) for j in range(24) if g.random()<.90]); fruits(L,P,(.040,.040,.022),FIGUES+MURES[:1],g)
    jarre(L,A(6.62,y,1.55),.66,.25,30); jarre(L,A(6.72,y,2.13),.48,.185,26); jarre(L,A(-4.42,y,-5.92),.60,.23,28); ville_linge(L,g); return L
def ville_linge(L,g):
    f=ville.LINGE; ville.LINGE=[(.66,.63,.55),(.60,.56,.46),(.52,.42,.29),(.68,.65,.58),(.30,.12,.07)]
    try: q=Lot('x'); ville.linge(q,(-1.95,TOIT,6.27),(1.95,TOIT,6.27),g); [m.update(mat='tronc') for m in q.m if m['mat']=='fer-gris']; L.m+=q.m
    finally: ville.LINGE=f
def tout(W):
    import rendu; L=rendu.tout(W); L['en-face']=rue.en_face([BAIE]).m
    for n in ('facade','sols','en-face','etages','mosquee'): L[n]=ancien(n,L[n])
    L['terrasse']=terrasse(); L['proche']=proche(); L['boutique']=boutique().m; L['toit']=toit().m
    if LIEU=='terrasse': L['cour']=cour_ouverte(L['cour'])
    for n in L: L[n]=[m for m in L[n] if m['mat'] not in(('flamme',) if LIEU=='terrasse' else ('flamme','reel:eauv','reel:eau','reel:gerbe')) or n=='boutique']      # flammes et eau qu'on ne voit pas d'ici
    return L
def lampes(sc):   # petite lanterne au fond de l'échoppe
    import bpy; from rendu import B; l=bpy.data.lights.new('lampe','POINT'); l['cartes']='rue'; l['jeu']='echoppe'; l.energy=11.; l.color=(1,.70,.42); l.shadow_soft_size=.05; o=bpy.data.objects.new('lampe',l); o.location=B(fac(A(*LAMPE)[None]))[0]; sc.collection.objects.link(o)
# ---------- Salé et l'autre rive vers 1341 : la ville dans ses remparts, jardins autour ; en face, la tour Hassan et le chantier abandonné de sa mosquée, la kasbah, l'enceinte almohade, des vergers ; barques à voile. Évocation.
MUR=[(-455,-560),(-120,-700),(300,-650),(462,-470),(478,-120),(440,190),(250,352),(-90,385),(-380,300),(-470,20)]      # rempart mérinide
def dedans(x,z,P=MUR,m=0.):
    n=len(P); d=1e9
    for i in range(n): a,b=np.array(P[i],float),np.array(P[(i+1)%n],float); e=(b-a)/np.linalg.norm(b-a); d=min(d,-(e[1]*(x-a[0])-e[0]*(z-a[1])))
    return d>m
def rempart(L,P,h,tour,pas,mat='mur-ville',C=(.76,.58,.39),ferme=True,ht=2.6):   # courtine crénelée et tours carrées
    B=[];K=[]
    for i in range(len(P)-(not ferme)):
        a,b=np.array(P[i],float),np.array(P[(i+1)%len(P)],float); l=np.linalg.norm(b-a); e=(b-a)/l; an=np.arctan2(e[1],e[0]); n=max(1,int(round(l/pas)))
        for j in range(n):
            q=a+(b-a)*(j+.5)/n; y=float(ville.relief(*q)); B.append((*q,l/n+.3,1.8,an,y-3,y+h)); K.append(np.array(C)*(.94+.06*np.cos(i*3+j*1.7)))
            for t in np.arange(-l/n/2+1,l/n/2,2.4): B.append((*(q+e*t),1.2,.6,an,y+h-.1,y+h+.95)); K.append(K[-1])
            q=a+(b-a)*j/n; y=float(ville.relief(*q)); B.append((*q,tour,tour,an,y-3,y+h+ht)); K.append(np.array(C)*(.97+.05*np.sin(i+j*2.3))); [B.append((*(q+e*u*tour*.38+np.array([-e[1],e[0]])*v*tour*.38),1.2,1.2,an,y+h+ht-.1,y+h+ht+.9)) or K.append(K[-1]) for u in (-1,0,1) for v in (-1,1)]
    ville.blocs(L,B,K,np.array(K)*.8,mur=mat)
def voile(L,x,z,y,l,a,g,hissee=True):   # barque à voile latine
    c,s=np.cos(a),np.sin(a); f=lambda u,v,h:(x+c*u-s*v,y+h,z+s*u+c*v); w=l*.15; n=7; G=[[f(l*(t-.5),k*w*np.sin(np.pi*(.08+.84*t))**.7,.05+l*.10*r+l*.05*(2*t-1)**2*r) for t in np.linspace(0,1,n)] for k,r in ((-1,1),(-.75,0),(.75,0),(1,1))]; L.nappe('peint',G,C=np.tile(A(.085,.05,.03)*g.uniform(.7,1.5),(4*n,1)),lit='v'); L.nappe('peint',[G[0],G[3]],C=np.tile(A(.20,.14,.09),(2*n,1)),lit='v'); L.nappe('peint',[G[3],G[0]],C=np.tile(A(.20,.14,.09),(2*n,1)),lit='v')
    L.poutre('tronc',f(l*.05,0,0),f(l*.05,0,l*.72),l*.022,l*.022,haut=(1,0,0),lit='v'); p,q=f(-l*.42,0,l*1.02),f(l*.46,0,l*.20); L.poutre('tronc',p,q,l*.014,l*.014,lit='v')
    if hissee: C=np.tile(A(.72,.66,.54)*g.uniform(.85,1.05),(3,1)); r=f(-l*.36,l*.16,l*.13); L.tri('tissu',[p,q,r],[[0,1,2]],C=C,lit='v'); L.tri('tissu',[p,q,r],[[0,2,1]],C=C,lit='v')
def verger(L,g,n,x,z,h=(3.2,6.),dens=60,ech=2.2,teintes=((.055,.095,.035),(.075,.105,.050),(.10,.115,.065))):
    for _ in range(n): a,b=x(),z(); L.lit='v'; ville.arbre(L,(a,float(ville.relief(a,b))-.4,b),g.uniform(*h),g.uniform(2.2,4.),g,dens,teinte=teintes[g.integers(len(teintes))],ech=ech)
def loin():   # la ville au-delà du quartier proche
    g=np.random.default_rng(1341); L=Lot('loin'); pas=46; B=[];C=[];S=[]; f=ville.parabole,ville.citerne,ville.linge,ville.MURS,ville.SOLS; rien=lambda *a,**k:None; ville.parabole=ville.citerne=ville.linge=rien; ville.MURS=[(1.0,.985,.95)]*6+[(.97,.90,.78)]*4+[(.93,.84,.68)]*3+[(.90,.76,.60)]*3+[(.80,.66,.50)]*2; ville.SOLS=[(1.,1.,1.)]*3+[(1.15,1.08,.95)]*4+[(.95,.80,.62)]*2; K=lambda l:np.asarray(l[g.integers(len(l))]); r=lambda x,z:float(ville.relief(x,z))
    try:
        for ix in range(-23,17):
            for iz in range(-27,18):
                X,Z=ix*pas,iz*pas; d=np.hypot(X,Z)
                if d>1150 or X>560 or Z>690+.1*abs(X) or (-50<X+pas/2 and X-pas/2<46 and -46<Z+pas/2 and Z-pas/2<36): continue
                if not dedans(X,Z,m=16):      # hors les murs : vergers clos, champs, quelques maisons basses
                    if dedans(X,Z,m=-24): continue
                    if g.random()<.62: q=g.uniform(-20,20,(int(g.integers(3,9)),2)); [ville.arbre(L,(X+u,r(X+u,Z+v)-.3,Z+v),g.uniform(3.5,6.5),g.uniform(2.2,3.8),g,46,teinte=((.055,.095,.035),(.080,.105,.055))[g.integers(2)],ech=2.6) for u,v in q]
                    if g.random()<.20: ville.palmier(L,(X+g.uniform(-16,16),r(X,Z),Z+g.uniform(-16,16)),g.uniform(6,12),g,14)
                    if g.random()<.10: b=r(X,Z); w=g.uniform(5,9); B.append((X,Z,w,g.uniform(4,7),g.uniform(-.5,.5),b-1,b+g.uniform(3,4.2))); C.append(K(ville.MURS)*.92); S.append(K(ville.SOLS)*.9)
                    continue
                if g.random()<.10 and d>95:      # jardin entre les maisons
                    m=60 if d>450 else 170 if d>220 else 420; [ville.arbre(L,(X+g.uniform(-14,14),r(X,Z),Z+g.uniform(-14,14)),g.uniform(4.5,8),g.uniform(2.4,3.9),g,m) for _ in range(6)]; [ville.palmier(L,(X+g.uniform(-16,16),r(X,Z),Z+g.uniform(-16,16)),g.uniform(6,13),g,34 if d<250 else 12) for _ in range(3)]; continue
                a=.12*np.sin(ix*.7)+.10*np.cos(iz*.5); c,s=np.cos(a),np.sin(a)
                for x0,x1,z0,z1 in ville.parcelles(-pas/2,pas/2,-pas/2,pas/2,g,mx=12 if d<500 else 16):
                    u,v=(x0+x1)/2,(z0+z1)/2; cx,cz=X+c*u-s*v,Z+s*u+c*v; b=r(cx,cz); w,dd=x1-x0,z1-z0; yt=b+g.choice([1,1,2,2,2])*3.05+g.uniform(.4,1.8)
                    if d<165: ville.maison(L,cx,cz,w,dd,a,b-1,yt,g,1); continue
                    m=K(ville.MURS)*g.uniform(.84,1.03); t=K(ville.SOLS)*g.uniform(.7,.98); B.append((cx,cz,w,dd,a,b-1,yt)); C.append(m); S.append(t); i=len(B)-1
                    if min(w,dd)>6.5: e=g.uniform(.30,.42); B.append((cx,cz,w*e,dd*e,a,yt-.05,yt+.03)); C.append(m*.5); S.append(A(.10,.085,.07))      # patio
                    if g.random()<.35: hw,hd=g.uniform(1.8,3.2),g.uniform(2,3.2); u2,v2=g.choice([-1,1])*(w-hw)/2,g.choice([-1,1])*(dd-hd)/2; B.append((cx+c*u2-s*v2,cz+s*u2+c*v2,hw,hd,a,yt-.1,yt+g.uniform(1.8,2.5))); C.append(m*.98); S.append(t)
                    if d<600 and g.random()<.12: B.append((cx+g.uniform(-w,w)*.3,cz+g.uniform(-dd,dd)*.3,g.uniform(.6,2.2),.06,a,yt+.3,yt+1.4)); C.append(K([(.66,.63,.55),(.60,.56,.46),(.30,.12,.07),(.50,.40,.24)])); S.append(C[-1])
    finally: ville.parabole,ville.citerne,ville.linge,ville.MURS,ville.SOLS=f
    L.m=sans_bleu(m for m in L.m if m['mat']!='fer-gris'); L.lit='l'; P=ville.blocs(L,B,C,S); B=np.asarray(B,float); V=[];F=[]
    for q,b in zip(P,B):      # petites ouvertures
        if np.hypot(b[0],b[1])>600 or b[2]<4 or b[6]-b[5]<3: continue
        for i in range(4):
            a,e=q[i],q[(i+1)%4]; l=np.hypot(*(e-a)); u=(e-a)/l; n=np.array([-u[1],u[0]]); n=-n if np.dot(n,a-b[:2])<0 else n; y=b[6]-2.3
            while y>b[5]+1.6:
                for k in range(int(l/3.6)):
                    if g.random()<.34: w,h=g.uniform(.4,.75),g.uniform(.5,1.0); m=a+u*(l*(k+.5)/max(1,int(l/3.6))+g.uniform(-.3,.3))+n*.04; V+=[(m[0]-u[0]*w/2,y,m[1]-u[1]*w/2),(m[0]+u[0]*w/2,y,m[1]+u[1]*w/2),(m[0]+u[0]*w/2,y+h,m[1]+u[1]*w/2),(m[0]-u[0]*w/2,y+h,m[1]-u[1]*w/2)]; F+=[[(.04,.035,.03),(.05,.04,.03),(.18,.10,.055)][g.integers(3)]]*4
                y-=3.05
    k=np.arange(len(V)//4)[:,None]*4; L.tri('peint',V,np.concatenate([k+[0,1,2],k+[0,2,3]]),C=F,lit='v'); L.tri('peint',V,np.concatenate([k+[0,2,1],k+[0,3,2]]),C=F,lit='v')
    for x,z,h in ((-160,-330,20),(210,-420,19),(390,60,18),(-300,-60,20),(-190,250,16)): b=r(x,z); ville.blocs(L,[(x,z,3.6,3.6,.1,b,b+h),(x,z,1.5,1.5,.1,b+h,b+h+2.8),(x,z,3.8,3.8,.1,b+h-1.2,b+h-.7)],[(.98,.90,.74),(.98,.90,.74),(.10,.24,.13)],[(.9,.82,.65)]*3)      # minarets de quartier
    rempart(L,MUR,7.,6.,38.)
    x,z,a=470,-330,np.arctan2(350,16); b=r(x,z); ville.blocs(L,[(x-6,z,9,30,0,b-3,b+15),(x-6,z-19,10,9,0,b-3,b+19),(x-6,z+19,10,9,0,b-3,b+19)],[(.78,.60,.41)]*3,[(.66,.52,.37)]*3); L.plan('noir',A(x-1.4,b-3,z+7),-Z_,Y_,arc(7,11,7.5,n=16,k=.06),lit='v')      # grande porte du port (Bab Mrissa)
    return L
def horizon():   # le fleuve et l'autre rive
    g=np.random.default_rng(1342); L=Lot('horizon'); H0=ville.H0; xs=np.r_[np.linspace(-6000,-1300,8),np.linspace(-1200,1300,70),np.linspace(1500,6000,8)]; zs=np.r_[np.linspace(-7000,-2100,8),np.linspace(-2000,900,80)]; r=lambda x,z:float(ville.relief(x,z)); un=g.uniform; no=lambda a:abs(g.normal(0,a))
    G=np.array([[A(x,float(ville.relief(np.clip(x,-1200,1300),np.clip(z,-1900,900)))-.3+(14*np.clip((np.hypot(x,z)-1800)/3000,0,1)*(1+.5*np.sin(x*.0013)*np.cos(z*.0011)) if x<700 or z<-2000 else 0),z) for x in xs] for z in zs]); P_=np.array([(1.,1.,1.),(.72,.95,.62),(.60,.88,.50),(1.35,1.18,.86),(1.10,1.10,.72),(.85,.98,.70)])[g.integers(6,size=(len(zs),len(xs)))]*g.uniform(.85,1.12,(len(zs),len(xs),1)); L.nappe('plaine',G[::-1],lisse=True,C=P_[::-1].reshape(-1,3))      # champs, jachères
    L.plan('eau',A(0,-H0,0),X_,-Z_,[[-30000,-800],[-1600,-1250],[-630,-890],[0,-790],[520,-735],[760,-900],[800,0],[790,1700],[1010,1700],[1090,300],[1105,-200],[1110,-900],[1400,-1000],[4000,-900],[30000,-1500],[30000,-40000],[-30000,-40000]])
    verger(L,g,150,lambda:un(500,770),lambda:un(-1100,600)); verger(L,g,500,lambda:1122+no(150),lambda:un(-2300,640),h=(5,9),dens=34,ech=3.4); verger(L,g,300,lambda:1250+no(520),lambda:un(-2600,820),h=(5,9),dens=26,ech=4.)
    for _ in range(90):      # vergers plantés en rangs
        x0,z0,a_=1135+no(260),un(-2300,700),un(-.5,.5); c_,s_=np.cos(a_),np.sin(a_); t=[(.055,.095,.035),(.080,.105,.055),(.060,.085,.030)][g.integers(3)]; p=un(7,10)
        for i in range(int(g.integers(3,7))):
            for j in range(int(g.integers(3,8))): X,Z=x0+c_*i*p-s_*j*p,z0+s_*i*p+c_*j*p; L.lit='v'; ville.arbre(L,(X,r(X,Z)-.3,Z),un(3.6,5.4),un(2.4,3.6),g,24,teinte=t,ech=3.4)
    for _ in range(80): x,z=1135+no(130),un(-1900,500); ville.palmier(L,(x,r(x,z),z),un(8,14),g,16)
    Q=[];C=[]
    for i in range(150): x,z=1180+no(330),un(-1100,330) if i<100 else un(-2400,800); b=r(x,z); Q.append((x,z,un(6,13),un(5,10),un(-.4,.4),b-1,b+un(3.2,6))); C.append(A(*[(1.,.97,.9),(.95,.85,.68),(.90,.76,.58)][g.integers(3)])*un(.82,1.))      # maisons isolées
    x,z,a=1168,-1344,.35; b=r(x,z); ville.boitec(L,'hassan',x,z,16,16,a,b-1,b+44,(1,1,1)); ca,sa=np.cos(a),np.sin(a); R=lambda u,v:(x+ca*u-sa*v,z+sa*u+ca*v)      # tour Hassan, murs et piliers de la mosquée inachevée
    for u0,v0,w,d in ((0,-12,140,2.2),(0,-190,140,2.2),(-70,-101,2.2,178),(70,-101,2.2,178)): p=R(u0,v0); Q.append((*p,w,d,a,b-2,b+un(6,9))); C.append((.95,.80,.60))
    for u in np.linspace(-58,58,13):
        for v in np.linspace(-178,-24,14):
            if g.random()<.75: p=R(u,v); Q.append((*p,1.5,1.5,a,b-1,b+un(2,6.4))); C.append((.92,.80,.62))
    ville.blocs(L,Q,C,np.asarray(C)*.8)
    K=[(1150,58),(1158,205),(1172,396),(1300,410),(1312,60)]; rempart(L,K,9.5,9.,48.,C=(.76,.52,.34),ht=3.); B=[];C=[]
    for i in range(210): x,z=1162+no(62),un(72,384); b=r(x,z); B.append((x,z,un(6,10),un(5,9),un(-.2,.2),b-1,b+un(4,8))); C.append(A(1,.97,.90)*un(.86,1.))
    b=r(1215,215); B+=[(1215,215,5,5,.1,b,b+27),(1215,215,2.2,2.2,.1,b+27,b+31)]; C+=[(.98,.86,.66)]*2; ville.blocs(L,B,C,np.asarray(C)*.85)      # kasbah des Oudayas et sa mosquée
    rempart(L,[(1312,60),(1405,-300),(1475,-900),(1500,-1500),(1390,-2050),(1185,-2140)],8.,8.,60.,ferme=False)      # enceinte almohade de Rabat
    for i in range(16): voile(L,un(850,1080),un(-900,620),-H0+.05,un(9,17),un(0,6.28) if i%3 else 1.5+un(-.3,.3),g)
    for i in range(12): voile(L,un(800,822),un(-520,60),-H0+.05,un(8,13),1.57+un(-.2,.2),g,False)
    for i in range(5): voile(L,un(-500,1500),un(1050,2600),-H0+.05,un(14,20),un(0,6.28),g)
    return L
def points_de_vue():   # là où l'on marche dans le jeu
    g=np.random.default_rng(1); P=[]; r=lambda x,z:sol(z-3.65)
    def z(n,x0,x1,z0,z1,y,h=(1.35,1.8)): x=g.uniform(x0,x1,n); zz=g.uniform(z0,z1,n); P.append(np.stack([x,(y(x,zz) if callable(y) else np.full(n,y))+g.uniform(*h,n),zz],1))
    if LIEU=='rue': z(230,-15.2,-6.3,-19,8,r); z(60,-15.5,-8.2,3.8,8.3,lambda x,zz:np.clip((zz-3.8)/4.5,0,1)*1.6-1.1); z(40,-20,-14,1.5,6.5,r); z(24,-6.7,-5.4,2.8,4.3,-.5); z(60,-15,-7,-12,3,r,(1.8,2.7))
    else: z(120,-4.6,-3.1,-6.1,3.7,TOIT); z(12,-3.6,-2.95,3.5,4.4,TOIT); z(90,-4.6,6.9,-6.1,-5.1,TOIT); z(60,4.8,6.9,-6.1,-4,TOIT); z(80,-2.4,7,5.6,6.2,TOIT); z(20,-2.4,2.8,4.95,6.1,TOIT); z(130,4.8,6.9,-6.1,6.2,TOIT)
    return np.concatenate(P)
