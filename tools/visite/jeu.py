# Décor du jeu (assets/jeu/) : les lieux de la visite, ramenés à 1341. Mêmes murs, mêmes portails, mêmes toits, d'après les mêmes photos ;
# rien de moderne (panneau, lampadaire, câbles, verrière, paraboles, citernes, pavés neufs), une rue de terre battue, la cour à ciel ouvert, la boutique du marchand.
# Quatre lieux : rue et terrasse (matin), cour et salle de prière (vers midi), étages et chambre du talib (nuit : lune, lanternes, lampe à huile).
# Chacun a son dossier de travail et ses fichiers :  JEU=rue|terrasse|cour|etages  python cuire.py <dossier> …, puis paquet.py (voir LISEZMOI.md). Boutique, portes cloutées, vantaux et objets : évocation.
import os, numpy as np
from bati import *
import rue, etages, ville
from rue import fac, sol, FX, DZ
from etages import plancher, UP
X_,Y_,Z_=A(1,0,0),A(0,1,0),A(0,0,1); LIEU=os.environ.get('JEU',''); TOIT=9.15
CARTES=dict(rue=['rue'],terrasse=['toits'],cour=['rdc','salle'],etages=['etages']).get(LIEU,[])
NOMS=('cour','salle','portail','facade','fontaine','sols','mosquee','en-face','etages','terrasse','murs','proche','boutique','toit','objets')
LOTS={n:CARTES[0] for n in NOMS} if CARTES else {}
if LIEU=='cour': LOTS={n:'rdc' if n in('cour','murs','objets') else 'salle' for n in NOMS}      # deux cartes : la cour ; la salle et ce qu'on voit au loin
ECH=dict(rue=dict(facade=1.15,fontaine=1.6,sols=1.,portail=1.3,mosquee=.5,boutique=2.,cour=.45,salle=.3,murs=.5,etages=.3,terrasse=.4,proche=.20,toit=.4,**{'en-face':.75}),
         terrasse=dict(terrasse=1.,toit=1.6,etages=.6,murs=.5,cour=.55,salle=.3,facade=.4,portail=.4,fontaine=.2,sols=.12,mosquee=.40,boutique=.2,proche=.20,**{'en-face':.40}),
         cour=dict(cour=1.,salle=1.,murs=.75,objets=1.1,etages=.7,terrasse=.35,toit=.2,facade=.35,portail=.8,fontaine=.2,sols=.35,mosquee=.2,boutique=.2,proche=.08,**{'en-face':.2}),
         etages=dict(etages=1.,objets=1.1,terrasse=.30,murs=.2,cour=.12,salle=.2,toit=.2,facade=.25,portail=.2,fontaine=.2,sols=.12,mosquee=.14,boutique=.2,proche=.06,**{'en-face':.2})).get(LIEU,{})
FINS_JEU=dict(cour={'reel:damier':1.6,'reel:sol':1.6,'reel:tapis':1.6,'gris':.15,('murs','enduit'):.2},etages={'gris':.3}).get(LIEU,{})      # sols où tombe le soleil : plus finement éclairés ; dessous de planchers : à peine
BOIS=dict(rue=dict(proche=5.,mosquee=12.,cour=10.,salle=8.,etages=8.,terrasse=8.),terrasse=dict(proche=5.,mosquee=8.,cour=9.,salle=6.,facade=8.,portail=9.,**{'en-face':7.}),
          cour=dict(etages=8.,terrasse=8.,proche=4.,mosquee=5.,facade=6.,**{'en-face':5.}),etages=dict(terrasse=10.,proche=4.,mosquee=5.,facade=6.,cour=8.,**{'en-face':5.})).get(LIEU,{})      # points par mètre sur les petites pièces de bois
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
def jarre(L,c,h,r,n=26,mat='terre-cuite',doux=0):
    P=[(r*.52,0),(r*.80,h*.16),(r,h*.42),(r*.95,h*.62),(r*.62,h*.82),(r*.44,h*.89),(r*.46,h*.94),(r*.56,h)]; L.tour(mat,c,[(0,0)]+[tuple(p) for p in (adouci(P,doux) if doux else P)]+[(r*.47,h*.99),(r*.40,h*.90),(.001,h*.86)],n,lit='v')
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
# ---------- dedans : ce qu'on trouvait dans la cour et la salle, un jour d'étude
def bejmat(f,n=1024,nc=8,nr=24):   # carreaux de terre cuite taillés à la main (bejmat), posés en quinconce, usés ; quelques-uns gardent leur émail vert ; image répétable de 1,24 m
    from PIL import Image; g=np.random.default_rng(77)
    def bruit(k,s=1.):   # bruit doux et répétable : grille aléatoire k x k agrandie
        a=g.normal(size=(k,k)); t=np.arange(n)/n*k; i=t.astype(int); u=t-i; u=u*u*(3-2*u); j=(i+1)%k; r=a[i]*(1-u)[:,None]+a[j]*u[:,None]; return s*(r[:,i]*(1-u)+r[:,j]*u)
    y,x=np.mgrid[0:n,0:n]/n; gx,gy=bruit(48,.0006)+bruit(170,.0003),bruit(48,.0006)+bruit(170,.0003); v=(y+gy)%1*nr; r=v.astype(int)%nr; u=((x+gx)+(r%2)*.5/nc)%1*nc; c=u.astype(int)%nc; fu,fv=(u%1)*1.24/nc,(v%1)*1.24/nr; W_,H_=1.24/nc,1.24/nr
    d=np.minimum(np.minimum(fu,W_-fu),np.minimum(fv,H_-fv)); coin=np.hypot(np.maximum(0,.007-np.minimum(fu,W_-fu)),np.maximum(0,.007-np.minimum(fv,H_-fv))); joint=np.clip((.0030-d+np.maximum(0,coin-.0052)*1.3)/.0012,0,1)
    P=np.array([(.52,.335,.205),(.47,.285,.165),(.56,.385,.245),(.42,.245,.145),(.50,.36,.235),(.38,.235,.155)]); t=P[g.integers(len(P),size=(nr,nc))]*np.exp(g.normal(0,.13,(nr,nc,1))); a=t[r,c]; a=a*np.exp(bruit(22,.10)+bruit(90,.085)+bruit(256,.07)+g.normal(0,.045,(n,n)))[...,None]
    verts=g.random((nr,nc))<.020; ev=verts[r,c]*np.clip((bruit(30,.8)+bruit(110,.5)+np.clip(d/.010,0,1)*1.6-.55)*2.2,0,1); a=a*(1-ev[...,None])+ev[...,None]*np.array([.045,.115,.075])*np.exp(bruit(60,.25))[...,None]
    fente=(g.random((nr,nc))<.05)[r,c]*np.clip(1-np.abs(fu-W_*(.35+.3*(fv/H_))+bruit(40,.003))/.0009,0,1); a=a*(1-.45*np.clip((.0075-d)/.0075,0,1)[...,None]**2)*(1-.6*fente[...,None]); m=np.array([.225,.170,.120])*np.exp(bruit(40,.16)+g.normal(0,.10,(n,n)))[...,None]; a=a*(1-joint[...,None])+m*joint[...,None]; a=a*np.exp(bruit(5,.10)+bruit(11,.07))[...,None]
    Image.fromarray((np.clip(np.where(a<=.0031308,a*12.92,1.055*np.maximum(a,1e-9)**(1/2.4)-.055),0,1)*255).round().astype(np.uint8)).save(f)
def carreler(l,g=np.random.default_rng(78)):   # sols et marches de brique : bejmat, décalé d'une marche à l'autre
    R=[]
    for m in l:
        if m['mat']=='brique': m=dict(m,mat='bejmat',UV=m['UV']+[g.integers(8)*.155,g.integers(12)*2*1.24/24])
        R.append(m)
    return R
def livre(L,o,l,p,h,ry,cuir):   # livre relié, posé à plat
    q=Lot('l'); q.lit='v'; q.boite('papier',-l/2+.004,l/2-.006,.004,h-.004,-p/2+.006,p/2-.006,'XzZ'); q.boite(cuir,-l/2,l/2,h-.004,h,-p/2,p/2); q.boite(cuir,-l/2,l/2,0,.004,-p/2,p/2); th=np.linspace(np.pi/2,3*np.pi/2,8); q.nappe(cuir,[[A(-l/2+.004+.012*np.cos(t),h/2+h/2*np.sin(t),z) for z in (-p/2,p/2)] for t in th]); L.ajoute(q,mat4(*o,ry))
def babouches(L,x,y,z,ry,C,g):   # une paire de babouches à bout pointu, talon rabattu
    for s in (-1,1):
        q=Lot('b'); q.lit='v'; w=lambda t:max(.0025,.031+.016*np.sin(np.pi*min(1,t/1.15))**1.2-(.043*max(0,(t-.72)/.28)**1.7 if t>.72 else 0)); T_=np.r_[np.linspace(0,.8,9),.86,.91,.95,.98,1.]; l=.265; k=lambda m,f:np.tile(A(*C)*f,(m,1))
        b=np.array([(w(t),l*t) for t in T_]+[(-w(t),l*t) for t in T_[::-1]]); b=np.vstack([[[-.018,-.012],[.018,-.012]],b]); q.plan('peint',A(0,.010,0),X_,-Z_,b,C=k(len(b),.62)); q.tranche('peint',A(0,0,0),X_,-Z_,Y_,b,0,.010,ext=-1,C=k(4*len(b),.5))
        G=[[A(w(t)*1.03*u,.010+(.047*(1-((t-.40)/.60)**2.3)+.004)*np.sqrt(max(0,1-u*u)),-l*t) for u in np.linspace(-1,1,11)] for t in np.linspace(.40,1,10)]; q.nappe('peint',G,C=k(110,1.)); L.ajoute(q,mat4(x,y,z,ry)@mat4(s*.058,0,g.normal(0,.012),-s*.07+g.normal(0,.05)))
EMAUX=dict(blanc=(.60,.57,.49),noir=(.020,.022,.025),vert=(.030,.115,.070),bleu=(.028,.075,.21),miel=(.36,.175,.045),turquoise=(.05,.21,.22))
def email(c,n): return np.tile(A(*EMAUX[c])/A(.050,.125,.075),(n,1))
def tesselles(L,P,c,g,t=(.013,.030)):   # petites pièces d'émail taillées au marteau : carrés, étoiles, navettes
    for p in P:
        r=g.uniform(*t); f=g.integers(3); n=(4,8,6)[f]; a=np.arange(n)*2*np.pi/n; b=np.stack([np.cos(a),np.sin(a)],1)*(r if f!=1 else np.where(np.arange(n)%2,r*.62,r)[:,None])*([1,.45] if f==2 else [1,1]); y,h=g.uniform(0,6.28),.009; q=Lot('t'); q.plan('ceramique',A(0,h,0),X_,-Z_,b,C=email(c,n),lit='v'); q.tranche('terre-cuite',A(0,0,0),X_,-Z_,Y_,b,0,h,ext=-1,lit='v'); M=mat4(*p,y); u=g.normal(0,.22,2); M[:3,:3]=M[:3,:3]@np.array([[1,0,0],[0,np.cos(u[0]),-np.sin(u[0])],[0,np.sin(u[0]),np.cos(u[0])]]); L.ajoute(q,M)
def etabli(L,x0,x1,z0,z1,g):   # établi du maâlem zelligeur : panneau en cours, bols de tesselles, marteau, carreaux émaillés à tailler
    h=.70; B='bois-clair'; k=dict(lit='v'); xm=(x0+x1)/2
    for i in range(3): w=(x1-x0)/3; L.poutre(B,A(x0+w*(i+.5),h-.022,z0+g.uniform(0,.02)),A(x0+w*(i+.5),h-.022,z1-g.uniform(0,.02)),w-.004,.044,**k)
    for z in (z0+.12,z1-.12): [L.poutre(B,A(x,0,z),A(x,h-.044,z),.07,.07,haut=X_,**k) for x in (x0+.07,x1-.07)]; L.poutre(B,A(x0+.07,h-.10,z),A(x1-.07,h-.10,z),.05,.09,**k); L.poutre(B,A(x0+.07,.16,z),A(x1-.07,.16,z),.045,.06,**k)
    L.poutre(B,A(xm,.16,z0+.12),A(xm,.16,z1-.12),.05,.05,**k); a,b=xm-.21,xm+.21; c,d=z0+.10,z0+.60; L.boite('bois-patine',a-.02,b+.02,h,h+.016,c-.02,d+.02,'xXzZY',**k); L.boite('lambris',a,b,h+.016,h+.026,c,c+.34,'xXzZY')      # panneau d'étoiles, presque fini
    g2=[(xm+u,h+.017,c+.36+v) for u in np.arange(-.19,.20,.042) for v in (.012,.052,.092) if g.random()<.82-v*4]; [tesselles(L,[p],c_,g,(.014,.019)) for p in g2 for c_ in (('blanc','noir','vert','miel','bleu')[g.integers(5)],)]
    for z,c_,x in ((z0+.80,'blanc',xm-.13),(z0+.83,'vert',xm+.12),(z0+1.03,'miel',xm-.10),(z0+1.04,'bleu',xm+.14)):
        L.tour('terre-cuite',A(x,h,z),[(0,.004),(.05,.004),(.085,.035),(.098,.062),(.092,.062),(.078,.036),(.045,.012),(.001,.012)],20,**k); tesselles(L,tas((x,h+.030,z),.082,.038,46,g),c_,g,(.011,.021))
    p=A(xm+.17,h+.030,z0+.70); L.poutre('iron',p-A(.10,0,.03),p+A(.10,0,.03),.026,.030,ch=.011,**k); L.poutre('bois-patine',p,p+A(-.05,-.012,.19),.022,.022,ch=.008,**k)      # menqach : marteau à deux tranchants
    x,z=x0+.17,z0+.34      # sous l'établi : piles de carreaux émaillés, billot, déchets de taille
    for i,(c_,n) in enumerate((('blanc',13),('noir',9),('vert',11),('bleu',6),('miel',8))):
        for j in range(n): q=Lot('c'); q.boite('ceramique',-.052,.052,.008,.0135,-.052,.052,'xXzZY',lit='v',C=email(c_,4)*g.uniform(.85,1.15)); q.boite('terre-cuite',-.053,.053,0,.008,-.053,.053,'xXzZ',lit='v'); L.ajoute(q,mat4(x+.14*(i%3)+g.normal(0,.003),.0138*j+.001,z+.15*(i//3)+g.normal(0,.003),g.normal(0,.05)))
    tesselles(L,np.stack([g.uniform(x0-.42,x0+.02,46),np.full(46,.001),g.uniform(z0-.05,z1-.2,46)],1),'blanc',g,(.006,.013)); tesselles(L,np.stack([g.uniform(x0-.38,x0,22),np.full(22,.001),g.uniform(z0,z1-.3,22)],1),'vert',g,(.006,.012))
    L.tour('marche',A(x0-.17,0,z1-.02),[(0,.30),(.10,.30),(.125,.27),(.135,.10),(.14,0)][::-1],14,**k); jarre(L,A(x1-.10,0,z1+.17),.36,.135,22,doux=1)
def coffre(L,x0,x1,z0,z1,h):   # coffre de cèdre ferré : registres des habous
    k=dict(lit='v'); L.boite('cedar',x0,x1,.05,h-.05,z0,z1,'xXzZ'); L.boite('cedar',x0-.012,x1+.02,h-.05,h,z0-.015,z1+.015,'xXzZyY'); [L.boite('cedarD',x,x+.06,0,.06,z,z+.06,**k) for x in (x0+.02,x1-.08) for z in (z0+.02,z1-.08)]
    for z in (z0+.03,(z0+z1)/2-.02,z1-.07): L.boite('fer',x1,x1+.004,.07,h-.055,z,z+.04,'XzZyY',**k); [L.tour('clou',A(x1+.004,y,z+.02),[(0,0),(.001,0)],6,**k) for y in ()]; L.boite('fer',x0,x1+.024,h,h+.003,z,z+.04,'XzZY',**k)
    zc=(z0+z1)/2; L.boite('fer',x1+.004,x1+.012,h-.17,h-.065,zc-.045,zc+.045,'XzZyY',**k); L.tube('fer',[A(x1+.018,h-.12+.022*np.cos(t),zc+.022*np.sin(t)) for t in np.linspace(0,2*np.pi,15)],.004,5,**k)
def lawh(L,x,y,z,ry,g):   # planchette d'écolier, blanchie à l'argile
    q=Lot('p'); q.lit='v'; b=[(-.125,0),(.125,0),(.125,.31),(.10,.33),(.035,.335),(.045,.375),(.03,.40),(-.03,.40),(-.045,.375),(-.035,.335),(-.10,.33),(-.125,.31)]; q.plan('stuc-uni',A(0,.014,0),X_,-Z_,b); q.tranche('bois-clair',A(0,0,0),X_,-Z_,Y_,b,0,.014,ext=-1); L.ajoute(q,mat4(x,y,z,ry))
def encrier(L,x,y,z,g): L.tour('ceramique',A(x,y,z),[(.0,0),(.03,0),(.036,.02),(.032,.045),(.014,.05),(.014,.056),(.0,.054)],16,lit='v'); [L.tube('roseau',[A(x-.05+i*.012,y+.006,z+.05),A(x+.10+i*.012,y+.006,z+.10+i*.01)],.0035,6,lit='v') for i in range(2)]
def objets_cour():
    L=Lot('objets'); g=np.random.default_rng(41); xE=lambda z:3.84+(z+5.92)*.92/12.33
    # la halqa : natte de jonc, tapis de laine du maître, ses livres ; planchettes et encriers des élèves
    L.boite('natte',-1.95,1.95,.001,.013,-10.55,-7.45,'xXzZY'); nx,nz=30,22; xs,zs=np.linspace(-.70,.70,nx),np.linspace(-.50,.50,nz); G=np.array([[A(x+.004*np.sin(9*z),.031+.0015*np.sin(7*x+3*z)-(.012 if j in(0,nx-1) or i in(0,nz-1) else 0),-10.15-z) for j,x in enumerate(xs)] for i,z in enumerate(zs)])
    L.nappe('hanbel',G,UV=np.stack(np.meshgrid(xs,zs),-1)[...,::-1]/[1.2,1.2]+[.5,.6],C=np.tile(A(1.30,.50,.42),(nx*nz,1)))
    for o,l,p,h,r,c in (((-.98,.013,-10.22),.21,.29,.045,.10,'cuir-brun'),((-.97,.058,-10.21),.19,.27,.035,-.14,'cuir-rouge'),((-.99,.093,-10.23),.17,.24,.03,.22,'cuir-vert'),((.96,.013,-10.32),.20,.28,.04,-.25,'cuir-rouge')): livre(L,o,l,p,h,r,c)
    encrier(L,.93,.013,-9.96,g); lawh(L,-1.72,.013,-8.42,.5,g); lawh(L,.52,.013,-7.86,-.35,g); encrier(L,-.55,.013,-8.02,g); encrier(L,1.70,.013,-8.70,g)
    # au seuil de la salle : les babouches qu'on y laisse
    for x,ry,C in ((1.12,3.05,(.52,.33,.105)),(1.40,3.22,(.19,.085,.045)),(1.70,3.10,(.46,.30,.12)),(2.03,3.30,(.105,.055,.032))): babouches(L,x,.012,-5.62,ry,C,g)
    etabli(L,3.66,4.24,1.62,2.86,g); coffre(L,-4.80,-4.36,-.02,.92,.50); livre(L,(-4.58,.503,.30),.24,.33,.055,.06,'cuir-rouge'); livre(L,(-4.57,.558,.31),.22,.30,.04,-.10,'cuir-brun')
    jarre(L,A(-2.42,0,6.02),.74,.27,36,doux=2); jarre(L,A(-1.86,0,6.08),.52,.20,32,doux=2); L.tour('cedar',A(-2.42,.735,6.02),[(0,.022),(.15,.022),(.155,.012),(.15,0)][::-1],24,lit='v'); L.tour('ceramique',A(-2.40,.757,6.0),[(0,.004),(.028,.004),(.05,.03),(.058,.055),(.054,.055),(.044,.03),(.001,.012)],18,lit='v'); return L
def vantail(L,M,ang=0.,prof=.16):   # porte de cellule : planches et clous, dans la baie lobée ; ang : entrebâillement (radians)
    if not _cl: _cl.extend(rue.CLOUS())
    b=BAIE_*[.985,.995]+[0,.018]; c,s=np.cos(ang),-np.sin(ang); R=np.array([[c,0,s,.41-.41*c],[0,1,0,0],[-s,0,c,-prof+.41*s],[0,0,0,1.]]); q=Lot('v'); uv=lambda P:np.stack([(P[:,0]+1.17)/2.34,(P[:,1]+.4)/4.36],1); q.plan('mosq-vantail',A(0,0,0),X_,Y_,b,uv=uv); q.plan('mosq-vantail',A(0,0,-.045),-X_,Y_,(b*[-1,1])[::-1],uv=uv); q.tranche('bois-patine',A(0,0,0),X_,Y_,Z_,b,-.045,0,ext=1,lit='v')
    for y in (.30,1.02,1.56): q.poutre('bois-patine',A(-.395,y,.010),A(.395 if y<1.5 else .345,y,.010),.02,.075,**dict(lit='v'))
    a=np.linspace(0,2*np.pi,8)[:-1]; ca,sa=np.cos(a)[:,None],np.sin(a)[:,None]
    for y in (.30,1.02,1.56):
        for x in np.linspace(-.35,.35 if y<1.5 else .30,8): p=A(x,y,.021); q.tri('clou',np.vstack([p+.0135*(ca*X_+sa*Y_),p+.009*(ca*X_+sa*Y_)+Z_*.008,(p+Z_*.011)[None]]),[t_ for j in range(7) for k in ((j+1)%7,) for t_ in ([j,k,7+k],[j,7+k,7+j],[7+j,7+k,14])],lit='v',lisse=True)
    q.tube('fer',[A(-.30+.045*np.cos(t),1.13+.045*np.sin(t),.022) for t in np.linspace(0,2*np.pi,15)],.006,6,lit='v'); L.ajoute(q,M@R)
def objets_nuit():
    L=Lot('objets'); g=np.random.default_rng(43); y=UP
    for k,(yy,z) in enumerate([(h,z) for h in (UP,etages.N2) for z in (-3.85,-1.1,1.65,4.0)]): vantail(L,mat4(etages.XE,yy,z,-np.pi/2),VOIX[1] if k==7 else 0.)
    # devant les portes et dans la chambre d'Idriss : babouches, natte sous la paillasse, coffre, feuille sur l'écritoire, manteau pendu
    babouches(L,-2.98,y+.004,-5.72,1.35,(.46,.30,.12),g); babouches(L,4.60,etages.N2+.004,3.36,-1.45,(.19,.085,.045),g); babouches(L,4.60,etages.N2+.004,.98,-1.75,(.52,.33,.105),g)
    L.boite('natte',-4.80,-3.76,y+.002,y+.011,-9.52,-7.36,'xXzZY',C=np.tile(A(.80,.68,.55),(4,1))); q=Lot('f'); q.lit='v'; q.rect('papier',A(-.11,0,.15),X_,-Z_,.22,.30); L.ajoute(q,mat4(-2.84,y+.3015,-8.36,1.35)); jarre(L,A(-4.60,y,-6.46),.50,.19,30,doux=2); return L
from etages import BAIE as BAIE_
VOIX=((etages.XE,etages.N2,4.0),.26)      # porte entrebâillée de la galerie, d'où viennent des voix : pied de la baie, angle
def lanterne(L,p,n):   # lanterne murale de laiton ajouré à six pans, une bougie dedans ; même place et même flamme que celle de la visite
    from objets import pans,boule; p,n=np.asarray(p,float),np.asarray(n,float); c=p+n*.17; k=dict(lit='v'); a0=np.arctan2(-n[2],n[0]); r=.068
    pans(L,'laiton-uni',c,[(.004,-.168),(.022,-.163),(.036,-.150),(.070,-.140),(.082,-.133),(.084,-.126),(.074,-.121),(.0,-.120)],6,1,a0,**k); boule(L,'laiton-uni',c-Y_*.176,.010,10,6,**k)
    pans(L,'laiton',c,[(.070,-.121),(.070,-.082)],6,2,a0,**k); pans(L,'laiton-uni',c,[(.070,-.082),(.074,-.079),(.070,-.076)],6,1,a0,**k); pans(L,'laiton-uni',c,[(.070,.108),(.084,.114),(.087,.123),(.078,.130)],6,1,a0,**k); pans(L,'laiton',c,[(.078,.130),(.075,.158),(.061,.186),(.041,.207),(.018,.219)],6,2,a0,**k)
    L.tour('laiton-uni',c,[(.019,.217),(.010,.229),(.014,.239),(.006,.250)],10,**k); boule(L,'laiton-uni',c+Y_*.262,.012,10,6,**k); t=np.linspace(0,2*np.pi,15); L.tube('laiton-uni',[c+Y_*(.288+.015*np.cos(q))+n*.015*np.sin(q) for q in t],.0026,5,**k)
    for i in range(6):
        a,b=a0+np.pi/3*i,a0+np.pi/3*(i+1); u,v=A(np.cos(a),0,-np.sin(a)),A(np.cos(b),0,-np.sin(b)); L.poutre('laiton-uni',c+u*r*1.02-Y_*.124,c+u*r*1.02+Y_*.116,.0085,.0085,haut=u,ch=.002,**k); e=(v-u)/np.linalg.norm(v-u); l=np.linalg.norm(v-u)*.070; o=c+u*.070; w=l/2-.007; q=np.linspace(0,1,8)
        arc=[(l/2-w*(1-s)**.75,.052+.046*np.sin(s*np.pi/2)**.8) for s in q]; L.plan('laiton-uni',o,e,Y_,[(0,.112),(0,.046),(.007,.046)]+arc+[(l-x,y) for x,y in arc[::-1][1:]]+[(l-.007,.046),(l,.046),(l,.112)],**k)      # arc brisé en haut de chaque pan
        for j in range(3): x=l*(j+.5)/3; h=l/3*.44; L.plan('laiton-uni',o,e,Y_,[(x-h,-.078),(x+h,-.078),(x+h,-.070),(x+h*.45,-.062),(x,-.050),(x-h*.45,-.062),(x-h,-.070)],**k)      # petits merlons de la galerie basse
    L.tour('laiton-uni',c,[(.010,-.119),(.033,-.119),(.035,-.111),(.031,-.109),(.022,-.113),(.0,-.113)],14,**k); P=[(.0170,-.113),(.0170,-.034),(.0155,-.028),(.0115,-.027),(.0060,-.031),(0,-.031)]; m=12; L.tour('lin',c,P,m,C=np.repeat(np.array([.95,1.,1.35,1.35,1.3,1.3])[:,None]*A(1.,.93,.78),m+1,0),**k); L.tour('noir',c,[(.0013,-.032),(.0013,-.016),(0,-.015)],5,**k)
    L.tour('flamme',c-Y_*.012,[(0,-.012),(.0060,-.006),(.0088,.004),(.0092,.012),(.0072,.024),(.0036,.040),(.0010,.054),(0,.058)],12,lit='v')
    h=c+Y_*.303; L.boite('iron',*sorted((p[0]-.017*abs(n[2]),p[0]+.017*abs(n[2])+n[0]*.009)),p[1]+.12,p[1]+.33,*sorted((p[2]-.017*abs(n[0]),p[2]+.017*abs(n[0])+n[2]*.009)),**k)      # platine et bras de fer forgé
    L.tube('iron',[p+Y_*.285,p+n*.05+Y_*.303,p+n*.11+Y_*.308,h,p+n*.198+Y_*.312,p+n*.206+Y_*.328,p+n*.192+Y_*.336],.0052,7,**k); L.tube('iron',[p+Y_*.150,p+n*.028+Y_*.172,p+n*.050+Y_*.215,p+n*.082+Y_*.262,p+n*.118+Y_*.300],.0042,6,**k)
def tout(W):
    import rendu
    if LIEU in('cour','etages'): etages.lanterne=lanterne
    L=rendu.tout(W); L['en-face']=rue.en_face([BAIE]).m
    for n in ('facade','sols','en-face','etages','mosquee'): L[n]=ancien(n,L[n])
    L['terrasse']=terrasse(); L['proche']=proche(); L['boutique']=boutique().m; L['toit']=toit().m
    if LIEU!='rue': L['cour']=cour_ouverte(L['cour'])
    if LIEU in('cour','etages'):
        os.path.exists(W+'/tex/bejmat.png') or bejmat(W+'/tex/bejmat.png'); L['etages']=carreler(L['etages'])
    if LIEU=='cour': L['objets']=objets_cour().m
    if LIEU=='etages':      # les chambres dont la porte est fermée ne se voient pas : un écran noir derrière le vantail suffit
        X=etages.XE; F=[(yy,z) for yy in (UP,etages.N2) for z in (-3.85,-1.1,1.65,4.0) if (yy,z) not in((etages.N2,4.0),(etages.N2,-1.1))]; c=lambda m:(m['V'].min(0)+m['V'].max(0))/2; L['objets']=objets_nuit().m
        L['etages']=[m for m in L['etages'] if not(m['V'][:,0].min()>X+.15 and any(abs(c(m)[2]-z)<1. and yy-.1<c(m)[1]<yy+2.3 for yy,z in F))]; q=Lot('e'); [q.rect('noir',A(X+.215,yy,z-.45),Z_,Y_,.9,1.95,lit='v') for yy,z in F]; L['objets']+=q.m
    hors=dict(terrasse=('flamme',),cour=(),etages=('reel:eauv',)).get(LIEU,('flamme','reel:eauv','reel:eau','reel:gerbe'))      # flammes et eau qu'on ne voit pas d'ici
    for n in L: L[n]=[m for m in L[n] if m['mat'] not in hors or n=='boutique']
    return L
def lampes(sc):   # petite lanterne au fond de l'échoppe ; la nuit, une lampe à huile derrière deux des portes de la galerie
    import bpy; from rendu import B
    for p,c,j,w in [(fac(A(*LAMPE)[None])[0],'rue','echoppe',11.)]+[((etages.XE+.95,etages.N2+.55,z),'etages','lampes',w) for z,w in ((3.75,3.2),(-1.25,2.2)) if LIEU=='etages']: l=bpy.data.lights.new('lampe','POINT'); l['cartes']=c; l['jeu']=j; l.energy=w; l.color=(1,.70,.42) if c=='rue' else (1,.62,.30); l.shadow_soft_size=.05; o=bpy.data.objects.new('lampe',l); o.location=B(np.array([p],float))[0]; sc.collection.objects.link(o)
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
    esc=lambda y0,y1,x0,x1,za,zb,a=0.,b=1.:(lambda t:P.append(np.stack([g.uniform(x0,x1,len(t)),y0+(y1-y0)*t+1.6,za+(zb-za)*t],1)))(g.uniform(a,b,24))      # dans un escalier
    if LIEU=='cour': z(200,-4.6,4.4,-5.75,6.2,0.); z(110,-4.6,3.7,-11.1,-6.6,0.); z(40,-5.6,-2.4,3.0,4.3,0.); z(20,-.75,.75,-6.95,-5.4,0.); esc(0,2.2,-4.6,-3.9,4.6,5.9,0,.7)
    elif LIEU=='etages': z(80,-4.6,-3.0,-5.7,4.6,UP); z(20,-2.9,-1.5,-5.7,-4.8,UP); z(70,-4.6,-2.55,-9.3,-6.0,UP); z(70,-2.6,4.5,4.8,6.2,etages.N2); z(80,4.05,4.6,-5.75,6.2,etages.N2); z(30,-4.7,-2.9,5.9,6.3,etages.N2); esc(2.2,4.4,-3.6,-2.9,5.9,4.6,.6,1); esc(4.4,6.8,-4.6,-3.9,4.6,5.9); esc(6.8,9.15,-3.6,-2.9,5.9,4.6,0,.6)
    elif LIEU=='rue': z(230,-15.2,-6.3,-19,8,r); z(60,-15.5,-8.2,3.8,8.3,lambda x,zz:np.clip((zz-3.8)/4.5,0,1)*1.6-1.1); z(40,-20,-14,1.5,6.5,r); z(24,-6.7,-5.4,2.8,4.3,-.5); z(60,-15,-7,-12,3,r,(1.8,2.7))
    else: z(120,-4.6,-3.1,-6.1,3.7,TOIT); z(12,-3.6,-2.95,3.5,4.4,TOIT); z(90,-4.6,6.9,-6.1,-5.1,TOIT); z(60,4.8,6.9,-6.1,-4,TOIT); z(80,-2.4,7,5.6,6.2,TOIT); z(20,-2.4,2.8,4.95,6.1,TOIT); z(130,4.8,6.9,-6.1,6.2,TOIT)
    return np.concatenate(P)
