# Étape 2 : matières de la visite, tirées des photos redressées (dossier de travail de la mise en place, voir pose.py)
import cv2, numpy as np, glob, os, sys
from posecam import *
from assemblage import assemble,flou,marche,tord,moyen,detail,teintes,peint,coulures,creux,bruit as bruite
from rue import CLOUS
W=sys.argv[1]; QUOI=sys.argv[2:]; T=W+'/tex/'; os.makedirs(T,exist_ok=True); rng=np.random.default_rng(5); ph=lambda k:cv2.imread(glob.glob(G+k+'*.jpg')[0])
lin=lambda i:np.where(i<=.04045,i/12.92,((i+.055)/1.055)**2.4); srgb=lambda l:np.where(l<=.0031308,l*12.92,1.055*np.maximum(l,1e-9)**(1/2.4)-.055)
def sharp(i,a=.5,r=1.2): i=i.astype(np.float32); return np.clip(i+a*(i-cv2.GaussianBlur(i,(0,0),r)),0,255)
def cale(i,alb,masque=None,force=1.):   # clarté moyenne ramenée à une réflectance réaliste (alb : r, v, b linéaires)
    l=lin(np.clip(i.astype(np.float64),0,255)/255); m=l.reshape(-1,3) if masque is None else l[masque]; g=np.array(alb[::-1])/m.mean(0); g=g**force; return np.clip(srgb(np.clip(l*g,0,1))*255,0,255).astype(np.uint8)
def plat(i,s,k=1.): i=i.astype(np.float32); L=cv2.GaussianBlur(i,(0,0),s,borderType=cv2.BORDER_REFLECT); return i*(1-k+k*L.mean((0,1))/np.maximum(L,1))
def raccord(d,e,f=None):
    f=f or e; h,w=d.shape[:2]; d=d.astype(np.float32); a=np.linspace(0,1,e)[None,:,None]; t=d[:,:w-e].copy(); t[:,:e]=d[:,w-e:]*(1-a)+d[:,:e]*a; h=t.shape[0]; a=np.linspace(0,1,f)[:,None,None]; u=t[:h-f].copy(); u[:f]=t[h-f:]*(1-a)+t[:f]*a; return u
def quilt(src,H,Wd,b=48,o=14,n=60):   # agrandit un petit échantillon réel sans répétition visible
    s=src.astype(np.float32); h,w=s.shape[:2]; st=b-o; out=np.zeros((H+b,Wd+b,3),np.float32)
    for y in range(0,H+o,st):
        for x in range(0,Wd+o,st):
            best=None
            for _ in range(n):
                i,j=rng.integers(0,h-b+1),rng.integers(0,w-b+1); p=s[i:i+b,j:j+b]; e=0
                if y: e+=((p[:o]-out[y:y+o,x:x+b][:, :])**2).sum()
                if x: e+=((p[:,:o]-out[y:y+b,x:x+o])**2).sum()
                if best is None or e<best[0]: best=(e,p)
            p=best[1]; m=np.ones((b,b,1),np.float32); 
            if y: m[:o]*=np.linspace(0,1,o)[:,None,None]
            if x: m[:,:o]*=np.linspace(0,1,o)[None,:,None]
            out[y:y+b,x:x+b]=out[y:y+b,x:x+b]*(1-m)+p*m
    return out[:H,:Wd]
def ecrit(n,i): cv2.imwrite(T+n+'.png',np.clip(i,0,255).astype(np.uint8)); print(n,i.shape[1::-1],np.clip(i,0,255).reshape(-1,3).mean(0)[::-1].round())
def veut(n): return not QUOI or n in QUOI
# --- façade entière (zones cachées complétées avec la matière du mur)
if veut('facade'):
    exec(open('facade2.py').read().split("# éclaircissement")[0].replace("cv2.erode(ok,np.ones((7,7),np.uint8))","cv2.erode(ok,np.ones((7,7),np.uint8)); ok[:,X(-4.3):X(2.42)]*=(z!=0); ok*=cv2.erode((cv2.GaussianBlur(o.mean(2),(0,0),1)>92).astype(np.uint8),np.ones((9,9),np.uint8))").replace("poly([(2.0,-2.8)","poly([(-3.2,4.9),(-3.2,-2.8),(-2.,-2.8),(-2.,4.9)]); poly([(1.9,5.),(1.9,7.6),(2.28,7.6),(2.28,5.)]); poly([(3.3,3.9),(3.3,-2.8),(4.2,-2.8),(4.2,3.9)]); poly([(2.0,-2.8)"))
    f=out[Y(9.1):Y(-2.7),X(-14.65):X(3.9)]; ecrit('fac-rue',sharp(cale(f,(.50,.385,.275)),.5))
# --- portail de la mosquée : photo 7cce remise d'équerre, prolongée là où les marches, l'auvent voisin et le ciel la coupent ; le vantail est refait à part
if veut('mosquee'):
    S=160; z0,z1,y0,y1=2.8,10.5,0.,9.2; w,h=int(round((z1-z0)*S)),int(round((y1-y0)*S)); K=cv2.getPerspectiveTransform(np.float32([[3.5,7.4896],[9.2,7.4896],[3.5,1.1785],[9.5,1.1785]]),np.float32([[3.5,7.55],[9.2,7.42],[3.5,1.47],[9.5,.81]]))
    M=CAM['B'][0]@np.array([[0,0,s['Xg']],[0,1.,0],[1.,0,0],[0,0,1.]])@K@np.array([[1/S,0,z0],[0,-1/S,y1],[0,0,1.]]); f=cv2.warpPerspective(ph('7cce'),np.linalg.inv(M),(w,h),flags=cv2.INTER_CUBIC).astype(np.float32)
    Z,Y=np.meshgrid(z0+(np.arange(w)+.5)/S,y1-(np.arange(h)+.5)/S); I=lambda x,*p:np.interp(x,*zip(*p)); prend=lambda a,b:cv2.remap(f,((a-z0)*S-.5).astype(np.float32),((y1-b)*S-.5).astype(np.float32),cv2.INTER_CUBIC,borderMode=cv2.BORDER_REFLECT)
    zl=I(Y,(0,3.14),(1,3.17),(2,3.19),(3,3.22),(5,3.24),(6,3.26),(7,3.29),(7.45,3.31),(7.95,3.39),(8.0,3.53),(8.42,3.53),(8.46,3.33),(8.9,3.38)); zr=I(Y,(0,9.55),(3,9.56),(3.6,9.6),(3.95,9.54),(5,9.51),(6,9.48),(7,9.46),(7.35,9.48),(7.5,9.69),(7.6,9.65),(8.2,9.66),(8.35,9.83),(8.5,9.92),(8.7,10.01),(8.85,10.15))
    D=np.float32([[5.13,1.0],[5.145,3.10],[5.18,3.22],[5.33,3.31],[5.19,3.575],[5.155,3.85],[5.17,4.15],[5.27,4.45],[5.43,4.72],[5.64,4.95],[5.89,5.14],[6.27,5.32],[6.64,5.14],[6.89,4.95],[7.10,4.72],[7.26,4.45],[7.36,4.15],[7.375,3.85],[7.34,3.575],[7.2,3.31],[7.35,3.22],[7.385,3.10],[7.40,1.0]])
    bas=I(Z,(2.8,.24),(3.46,.24),(3.62,.46),(4.0,.63),(4.3,.70),(4.7,.92),(4.78,1.02),(7.8,1.02),(7.85,.82),(8.1,.80),(8.9,.76),(9.6,.72)); trou=cv2.fillPoly(np.zeros((h,w),np.uint8),[np.round((D-[z0,y1])*[S,-S]*16).astype(np.int32)],1,cv2.LINE_8,4); trou=cv2.dilate(trou,np.ones((7,7),np.uint8))>0
    zs=np.where(Z<zl,2*zl-Z,np.where(Z>zr,2*zr-Z,Z)); zs=np.where(trou,np.where(Z<6.265,10.24-Z,14.8-Z),zs); ys=np.where(Y>8.84,17.68-Y,Y); d=1.05; k=marche(ys-bas,0,.10)[...,None]; g=prend(zs,ys)*k+prend(zs,ys+d)*(1-k)
    sain=((Z>zl+.03)&(Z<zr-.03)&(Y>bas+.1)&(Y<8.8)&~trou).astype(np.float32); lo=moyen(g,np.ones((h,w)),95); e=(.62+.25*marche(Y,7.3,7.8))[...,None]; g=g*(g[sain>0].mean(0)/np.maximum(lo,1))**e
    g=np.maximum(g,1); L=g.mean(2,keepdims=True); c=g[sain>0].mean(0); g=.6*g+.4*L*c/c.mean(); c=moyen(g,np.ones((h,w)),30); g=c*(g/c)**1.3      # reflets verts et bleus de la vieille photo ; joints un peu plus nets
    q=np.random.default_rng(80); b=lambda s:bruite(q,1536,s,s*1.3); g=g*(np.exp(.026*b(.8)+.022*b(1.5)+.026*b(3.2)+.020*b(8))[...,None]*creux(q,1536,1.2,1500,.25,.32)*creux(q,1536,.8,5000,.12,.20))[:h,:w]      # grain et piqûres du grès, plus fins que la photo
    g=cale(np.clip(g,0,255),(.475,.32,.145),sain>0); ecrit('mosq-porte',sharp(g,.75,1.3))
    # vantail : seize planches, aux mesures de la photo ; les clous sont en relief (rue.py), seule leur ombre est peinte ici
    g=np.random.default_rng(81); S=256; N=1152; h,w=1116,599; b=lambda sy,sx:bruite(g,N,sy,sx)[:h,:w]; x=(np.arange(w)+.5)/S; y=4.36-(np.arange(h)+.5)/S; p=.14625; i=(x//p).astype(int); d=np.minimum(x/p-i,1-x/p+i)*p; t=g.normal(0,1,(17,4))
    v=.12*b(75,1.)+.07*b(210,2.8)+.05*b(45,14)+.05*b(1.,.8); v=np.stack([np.roll(v[:,j],int(977*t[i[j],3])) for j in range(w)],1); v+=.10*marche(b(120,30),.4,2.2)-.10*marche(b(90,40),.6,2.4)+(.20*marche(.45-y,0,.45)+.10*marche(.9-np.abs(y-1.15),0,.9))[:,None]*(1+.5*b(30,9))
    a=np.exp(v[...,None]+t[i][None,:,:3]*[.045,.04,.04]+.07*t[i][None,:,:1])*np.array([.105,.054,.033]); a*=(1-.80*np.exp(-(d/np.where(np.abs(x-1.17)<.03,.0042,.0021))**2)+.16*np.exp(-((d-.0065)/.004)**2))[None,:,None]
    o=np.zeros((h,w),np.float32)
    for z_,y_ in CLOUS(): cv2.circle(o,(int((z_-5.095-.003)*S*16),int((4.36-(y_-.98)+.007)*S*16)),int(.0185*S*16),1.,-1,cv2.LINE_AA,4)
    a*=(1-.62*flou(o,1.7))[...,None]; ecrit('mosq-vantail',srgb(np.clip(a[...,::-1],0,1))*255)
# --- minaret
if veut('minaret'):
    m=cv2.imread('minar.png').astype(np.float32); m[int(20.6*44):]=m[int(19.0*44):int(19.0*44)+m.shape[0]-int(20.6*44)]; m=plat(m,80,.6); ecrit('minaret',sharp(cv2.resize(cale(m,(.46,.335,.205)),None,fx=1.6,fy=1.6,interpolation=cv2.INTER_CUBIC),.6,1.5))
# --- vieux enduits, sans répétition : chaux du mur aveugle de l'étage (photo redressée), enduit de la façade, dessus des parapets
N=1024
def chaux_photo():
    M=cv2.getPerspectiveTransform(np.float32([[497,209],[620,5],[700.5,169.5],[514,372.5]]),np.float32([[0,0],[442,0],[442,306],[0,306]])); f=cv2.warpPerspective(ph('b5f3'),M,(442,306),flags=cv2.INTER_CUBIC)[4:-14,6:-4].astype(np.float32); S=np.ones(f.shape[:2]); return f*f.mean((0,1))/moyen(f,S,70),S
if veut('chaux'):
    g=np.random.default_rng(71); f,S=chaux_photo(); ecrit('chaux',cale(peint(coulures(g,N),teintes(moyen(f,S,5),S))*detail(f,S,5,N,g,96,32),(.66,.615,.54)))
if veut('enduit'):   # d'après fac-rue.png, donc après la façade
    g=np.random.default_rng(72); i=cv2.imread(T+'fac-rue.png').astype(np.float32); S=np.zeros(i.shape[:2],np.uint8); S[40:590,490:1105]=1
    for x0,y0,x1,y1 in ((535,78,578,142),(545,276,606,362),(676,266,740,366),(928,263,992,354),(724,0,770,56),(894,0,940,52)): S[y0:y1,x0:x1]=0
    r=np.s_[40:590,490:1105]; f=cv2.resize(i[r],None,fx=2,fy=2,interpolation=cv2.INTER_CUBIC); f=np.clip(f+.3*(f-flou(f,1.6)),0,255); S=cv2.resize(cv2.erode(S,np.ones((5,5),np.uint8))[r],(f.shape[1],f.shape[0]),interpolation=cv2.INTER_NEAREST)
    ecrit('enduit',cale(peint(coulures(g,N,1.25),teintes(moyen(f,S,9),S))*detail(f,S,9,N,g,160,32)*creux(g,N,1.1,900,.15,.30)*np.exp(.035*bruite(g,N,.8,.8))[...,None],(.50,.385,.275)))
# --- enduit ocre des étages
if veut('ocre'):
    p=ph('539f'); q=p[128:238,14:178]; q=cv2.resize(plat(q,14),None,fx=2.6,fy=2.6,interpolation=cv2.INTER_CUBIC); q=raccord(q,70); gr=rng.normal(0,1,q.shape[:2]).astype(np.float32); gr=cv2.GaussianBlur(gr,(0,0),1.1)*9; ecrit('ocre-etage',cale(q+gr[...,None],(.50,.355,.175)))
# --- dessus des parapets, rongé et piqué, d'après le premier plan de la photo prise de la terrasse (5639)
if veut('acrotere'):
    g=np.random.default_rng(73); f,S=chaux_photo(); D=detail(f,S,4,N,g,96,32); T_=np.array([[.235,.19,.145],[.33,.275,.21],[.40,.335,.26],[.45,.38,.295],[.50,.43,.335],[.56,.495,.395],[.66,.61,.52]])[:, ::-1]
    n=.6*tord(g,bruite(g,N,52,52),9,8)+.55*tord(g,bruite(g,N,17,17),5,5)+.35*bruite(g,N,6,6)+.3*bruite(g,N,2,2)+.35*bruite(g,N,130,130); o=tord(g,bruite(g,N,60,60),10,9)
    c=peint(n,T_); c=c.mean((0,1))*(c/c.mean((0,1)))**.6; q=c*np.exp(np.stack([-.045*o,-.010*o,.016*o],-1))*(D**1.5)*creux(g,N,2.0,4200,.35,.50)*creux(g,N,1.0,9000,.20,.38)*np.exp(.07*bruite(g,N,.9,.9))[...,None]; ecrit('acrotere',cale(srgb(np.clip(q,0,1))*255,(.47,.39,.30)))
# --- bois de cèdre grisé par le temps : fil du bois, fentes, nœuds (teinte relevée sur la galerie)
def bruit(h,w,sy,sx,g=rng):
    n=g.normal(0,1,(h,w)).astype(np.float32); n=cv2.GaussianBlur(np.tile(n,(3,3)),(0,0),sigmaX=sx,sigmaY=sy)[h:2*h,w:2*w]; return (n-n.mean())/n.std()
if veut('bois'):
    h,w=512,1024; v=.55*bruit(h,w,1.1,70)+.35*bruit(h,w,2.5,120)+.35*bruit(h,w,9,260)+.18*bruit(h,w,.7,9); f=bruit(h,w,.8,55)<-2.15; f=cv2.GaussianBlur(f.astype(np.float32),(0,0),.8); l=np.exp(.27*v)*(1-.62*np.clip(f*1.6,0,1)); t=bruit(h,w,30,90)
    q=np.stack([.075*l*(1-.10*t),.112*l*(1-.03*t),.168*l*(1+.06*t)],-1); ecrit('bois-patine',srgb(np.clip(q,0,1))*255)
# --- dallage de la place : carreaux striés et bandes lisses, d'après l'orthophoto du sol (0,2 m)
if veut('pavage'):
    n,m,c=12,8,64; H,Wd=n*c,m*c; base=np.zeros((H,Wd,3),np.float32); yy_,xx_=np.mgrid[0:H,0:Wd]; g=np.random.default_rng(9)
    for j in range(n):
        lisse=j in (4,5,11)
        for i in range(m):
            v=1+g.normal(0,.085); col=np.array([.175,.200,.250] if lisse else [.165,.235,.360])*v*(1+g.normal(0,.03,3)); base[j*c:(j+1)*c,i*c:(i+1)*c]=col
        if not lisse: k=np.sin((yy_[j*c:(j+1)*c]%c)/c*2*np.pi*7); base[j*c:(j+1)*c]*=(1-.34*np.clip(k,0,1)[...,None])
    e=np.minimum(np.minimum(yy_%c,c-1-yy_%c),np.minimum(xx_%c,c-1-xx_%c)); jt=np.clip(1-e/1.8,0,1)[...,None]; base=base*(1-.66*jt); w1=bruit(H,Wd,40,40,g); w2=bruit(H,Wd,5,5,g); base*=np.exp(.16*w1+.10*w2+.07*bruit(H,Wd,.8,.8,g))[...,None]; ecrit('pavage',srgb(np.clip(base,0,1))*255)
# --- sol de la terrasse : enduit de chaux et brique pilée, taches de pluie, fissures, un peu de mousse ; pierre usée des marches (sans fissures)
for nom_,gr_ in (('terrasse',74),('pierre-usee',75)):
    if not veut(nom_): continue
    g=np.random.default_rng(gr_); f,S=chaux_photo(); D=detail(f,S,4,N,g,96,32); D=np.sqrt(np.clip(D*np.rot90(D),.2,4)); T_=np.array([[.235,.20,.16],[.295,.253,.203],[.345,.297,.24],[.385,.333,.27],[.425,.37,.302],[.475,.42,.348],[.56,.51,.435]])[:, ::-1]
    n=.62*tord(g,bruite(g,N,85,85),14,12)+.5*tord(g,bruite(g,N,30,30),8,7)+.30*tord(g,bruite(g,N,10,10),4,4)+.22*bruite(g,N,3,3); c=peint(n,T_); fi=np.zeros((N,N),np.float32)
    if nom_=='terrasse':
        c=c*np.exp(np.stack([-.025*bruite(g,N,70,70)]+[np.zeros((N,N))]*2,-1))
        for _ in range(9):      # fissures : marches au hasard qui gardent leur direction
            y,x,a=g.uniform(0,N),g.uniform(0,N),g.uniform(0,6.28); l=int(g.uniform(120,420)); e=g.uniform(.45,1)
            for k in range(l): a+=g.normal(0,.16); y+=np.sin(a); x+=np.cos(a); fi[int(y)%N,int(x)%N]=max(fi[int(y)%N,int(x)%N],e*min(1,(l-k)/60,k/20+.2))
        mo=marche(tord(g,bruite(g,N,11,11),5,4)+.8*bruite(g,N,60,60)+.5*bruite(g,N,3,3),1.9,3.4)[...,None]*.30; c=c*(1-mo)+np.array([.12,.185,.165])*mo
    else: c=c.mean((0,1))*(c/c.mean((0,1)))**.62      # pierre : nuances plus calmes
    F=np.clip(flou(np.pad(fi,12,mode='wrap'),.75)[12:-12,12:-12]*2.3,0,1)
    ecrit(nom_,cale(srgb(np.clip(c*(D**1.25)*creux(g,N,1.2,2600,.2,.34)*(1-.62*F+.25*np.roll(F,(1,1),(0,1)))[...,None]*np.exp(.06*bruite(g,N,.9,.9))[...,None],0,1))*255,(.3965,.3402,.2722)))
# --- terre battue de la rue en 1341 (jeu) : poussière tassée, cailloux à demi enfouis, brins de paille ; 2,56 m
if veut('terre'):
    g=np.random.default_rng(90); T_=np.array([[.200,.142,.092],[.262,.190,.124],[.312,.228,.150],[.352,.260,.172],[.395,.296,.200],[.445,.342,.238],[.520,.415,.305]])[:, ::-1]
    n=.60*tord(g,bruite(g,N,95,95),16,14)+.50*tord(g,bruite(g,N,34,34),9,8)+.34*tord(g,bruite(g,N,12,12),5,4)+.22*bruite(g,N,3.5,3.5); c=peint(n,T_); c=c.mean((0,1))*(c/c.mean((0,1)))**.60; h=.9*bruite(g,N,26,26)+.45*bruite(g,N,8,8)+.22*bruite(g,N,2.6,2.6)+.13*bruite(g,N,1.1,1.1); om=np.zeros((N,N),np.float32)      # couleur, hauteur (px), creux autour des pierres
    PAL=np.array([[.42,.37,.30],[.50,.45,.37],[.36,.30,.23],[.46,.34,.22],[.30,.27,.24],[.55,.50,.43]])[:, ::-1]; yy0,xx0=np.mgrid[0:N,0:N].astype(np.float32); am=marche(bruite(g,N,70,70)+.4*bruite(g,N,22,22),-.9,1.5)+.10; pr=(am/am.sum()).ravel()      # cailloux par plages
    for nb,r0,r1 in ((1500,1.3,3.2),(330,3.2,7.5),(44,8.,14.),(5,16.,23.)):
        for q in g.choice(N*N,nb,p=pr if r0<8 else None):
            y,x=divmod(int(q),N); r=g.uniform(r0,r1)*(1 if r0<8 else g.uniform(.8,1.1)); m=int(r*1.9)+4; iy,ix=(np.arange(-m,m+1)+y)%N,(np.arange(-m,m+1)+x)%N; v,u=np.mgrid[-m:m+1,-m:m+1].astype(np.float32); a=g.uniform(0,np.pi); e=g.uniform(.58,.95); p_,q_=(u*np.cos(a)+v*np.sin(a))/r,(v*np.cos(a)-u*np.sin(a))/(r*e); t=np.arctan2(q_,p_); d=np.hypot(p_,q_)*(1+.10*np.sin(2*t+g.uniform(0,6))+.07*np.sin(3*t+g.uniform(0,6))+.05*np.sin(5*t+g.uniform(0,6)))
            k=1-marche(d,1-1.3/r,1+.6/r); z=np.ix_(iy,ix); f=g.uniform(.45,.95); col=PAL[g.integers(len(PAL)-(r0>=8))]*np.exp(g.normal(0,.10))*(.80 if r0>=8 else 1.); c[z]=c[z]*(1-(k*f)[...,None])+(col*(1-.25*(1-f)))*(k*f)[...,None]; h[z]=h[z]*(1-k)+k*(h[z].mean()+min(r,16)*.42*np.sqrt(np.clip(1-.8*d*d,0,1))*f); om[z]=np.maximum(om[z],np.exp(-np.maximum(d-1,0)*r/2.4)*(1-k)*f*min(1,.45+r/14))
    for _ in range(150):      # paille
        y,x,a,l=g.uniform(0,N),g.uniform(0,N),g.uniform(0,6.28),g.uniform(9,34); co=np.array([.27,.42,.56])*g.uniform(.7,1.05)
        for k in np.arange(0,l,.6): a+=g.normal(0,.012); i,j=int(y+k*np.sin(a))%N,int(x+k*np.cos(a))%N; c[i,j]=c[i,j]*.35+co*.65; h[i,j]+=.5; om[(i+1)%N,(j+1)%N]=max(om[(i+1)%N,(j+1)%N],.35)
    w=lambda a_,s_:flou(np.pad(a_,12,mode='wrap'),s_)[12:-12,12:-12]; h=w(h,.55); gy,gx=(np.roll(h,-1,0)-np.roll(h,1,0))/2,(np.roll(h,-1,1)-np.roll(h,1,1))/2; o=np.clip(1+.34*(gx+gy)/np.sqrt(1+.5*(gx*gx+gy*gy)),.45,1.5)      # modelé doux, éclairé de biais
    ecrit('terre-battue',cale(srgb(np.clip(c*o[...,None]*(1-.55*w(om,.7))[...,None]*np.exp(.075*bruite(g,N,.8,.8))[...,None],0,1))*255,(.355,.262,.172)))
# --- escalier de la mosquée : rangs de dalles de 32 cm, brun rouge et gris mêlés, joints creux, nez usé, crasse au fond (d'après la photo 5639)
if veut('dalles'):   # après pierre-usee
    g=np.random.default_rng(77); H,Wd,r=512,1024,64; c=np.zeros((H,Wd,3),np.float32); j=np.zeros((H,Wd),np.float32); pal=np.array([[.41,.275,.19],[.365,.255,.18],[.335,.275,.22],[.42,.315,.23]])
    for k in range(H//r):
        w=g.uniform(.42,.78,60); w=np.cumsum(w[:int(np.searchsorted(np.cumsum(w),5.0))]); x=np.r_[0,np.round(w/w[-1]*Wd)].astype(int); x=(x+0)
        for a_,b_ in zip(x[:-1],x[1:]): c[k*r:(k+1)*r,a_:b_]=pal[g.choice(4,p=[.40,.35,.11,.14])][::-1]*np.exp(g.normal(0,.075)); j[k*r:(k+1)*r,a_]=g.uniform(.6,1)
        j[k*r]=np.maximum(j[k*r],.8)
    for k in range(4):   # les deux derniers rangs : quatre contremarches de 16 cm, coulures de chaux et traces d'eau
        z=np.s_[384+k*32:416+k*32]; c[z]=np.array([.385,.27,.19])[::-1]*np.exp(.10*cv2.resize(bruite(g,N,200,26)[:32],(Wd,32)))[...,None]; e=marche(cv2.resize(bruite(g,N,60,3.2)[:32],(Wd,32)),1.0,2.2)*np.linspace(1,.35,32)[:,None]; c[z]=c[z]*(1-.55*e[...,None])+np.array([.62,.56,.48])[::-1]*.55*e[...,None]; j[z]=0; j[z][:,::97]=.7*g.uniform(.5,1,len(range(0,Wd,97)))[None]
    wrap=lambda a_,s_:flou(np.pad(a_,12,mode='wrap'),s_)[12:-12,12:-12]; J=np.clip(wrap(j,.8)*1.9*(.8+.25*cv2.resize(bruite(g,N,6,6),(Wd,H),interpolation=cv2.INTER_AREA)),0,1); bord=np.clip(wrap(j,3.2)*5,0,1); q=(np.arange(H)%r)/r
    p_=cv2.resize(cv2.imread(T+'pierre-usee.png'),(1024,1024)).astype(np.float32); p_=p_/p_.mean((0,1)); d=p_[:H]*np.where(np.arange(H)[:,None,None]<24,np.linspace(0,1,24)[np.minimum(np.arange(H),23)][:,None,None],1)+p_[H:]*np.where(np.arange(H)[:,None,None]<24,1-np.linspace(0,1,24)[np.minimum(np.arange(H),23)][:,None,None],0)
    ecrit('dalles',cale(srgb(np.clip(c*d**1.5*(1-.62*J-.10*bord)[...,None]*np.where(np.arange(H)<384,1+.16*np.exp(-((q-.10)/.06)**2)-.16*marche(q,.72,1.)*(q<.985),.86+.14*marche((np.arange(H)%32)/32,.0,.45))[:,None,None]*np.exp(.05*bruite(g,N,.9,.9)[:H])[...,None],0,1))*255,(.37,.255,.185))[::-1])      # v = 0 en bas de l'image
# --- volets, fenêtre grillée et porte d'une maison de Salé (Derb Jamaâ)
if veut('maison'):
    from PIL import Image,ImageOps
    p=np.array(ImageOps.exif_transpose(Image.open(glob.glob(G+'affa*.jpg')[0])).convert('RGB').rotate(-90,expand=True))[...,::-1].copy()
    def red(q,w,h): return cv2.warpPerspective(p,cv2.getPerspectiveTransform(np.float32(q),np.float32([[0,0],[w,0],[w,h],[0,h]])),(w,h),flags=cv2.INTER_CUBIC)
    ecrit('porte-maison',sharp(cale(red([(410,501),(486,501),(498,676),(417,677)],260,560),(.055,.06,.085)),.7)); ecrit('volet',sharp(cale(red([(130,205),(157,225),(151,304),(129,286)],150,330),(.30,.135,.06)),.6)); ecrit('volet-gris',sharp(cale(red([(100,165),(122,186),(118,272),(99,254)],150,330),(.24,.19,.14)),.6))
    ecrit('crepi-rouge',cale(cv2.resize(raccord(plat(p[590:760,4:98],30),24),None,fx=2,fy=2,interpolation=cv2.INTER_CUBIC),(.27,.095,.075)))
# --- chaux entretenue : blanche, grain de truelle, coulures discrètes sous les bords (murs de la mosquée et des maisons)
if veut('chauxfine'):
    H=Wd=768; g=np.random.default_rng(31); a=.030*bruit(H,Wd,46,46,g)+.022*bruit(H,Wd,7,13,g)+.016*bruit(H,Wd,2,2,g)+.012*bruit(H,Wd,.8,.8,g); c=np.clip(bruit(H,Wd,150,3.2,g)-.9,0,2)*np.clip(.5+.5*bruit(H,Wd,60,60,g),0,1); sal=np.clip(bruit(H,Wd,26,26,g)-1.5,0,1)
    l=np.exp(a)*(1-.055*c)*(1-.13*sal); q=np.stack([.690*l*(1-.03*c-.05*sal),.725*l*(1-.012*c-.02*sal),.745*l],-1); ecrit('chaux-fine',srgb(np.clip(q,0,1))*255)
# --- natte d'alfa tressée et couverture de laine rayée (hanbel)
if veut('tissus'):
    H=Wd=768; g=np.random.default_rng(41); yy_,xx_=np.mgrid[0:H,0:Wd].astype(np.float32); br=8; k=(xx_//br+yy_//br)%2; f=np.where(k>0,np.sin((xx_%br+.5)/br*np.pi),np.sin((yy_%br+.5)/br*np.pi)); a=(.55+.45*f)*np.exp(.10*bruit(H,Wd,1,14,g)+.10*bruit(H,Wd,14,1,g)+.09*bruit(H,Wd,60,60,g)); q=np.array([.115,.265,.395],np.float32)*a[...,None]
    for y0,w,c in ((60,10,(.035,.05,.20)),(78,4,(.03,.03,.04)),(700,10,(.035,.05,.20)),(684,4,(.03,.03,.04))): m=((yy_>=y0)&(yy_<y0+w)); q[m]=np.array(c)*a[m][:,None]
    ecrit('natte',srgb(np.clip(q,0,1))*255)
    c={'r':(.032,.040,.20),'n':(.018,.017,.020),'b':(.40,.50,.56),'o':(.045,.20,.40),'v':(.075,.10,.055)}; seq='rrrnbbnrrronnbrrrrnvvnbbbbnrronorrrrbnbrrrnnobbonnrrrr'; L=np.concatenate([np.tile(np.array(c[s_]),(int(g.integers(9,20)),1)) for s_ in seq*2])[:H]; q=np.repeat(L[:,None,:],Wd,1).astype(np.float32); t=.80+.20*np.sin(xx_*np.pi/2.0)*np.where((yy_//2)%2,1,-1); q*=(t*np.exp(.16*bruit(H,Wd,1.4,5,g)+.07*bruit(H,Wd,40,40,g)))[...,None]; ecrit('hanbel',srgb(np.clip(q,0,1))*255)
# --- vieilles tuiles pâles des nefs éloignées (relief peint) ; dessus d'acrotère adouci
if veut('tuiles'):
    g=np.random.default_rng(51); H,Wd=640,512; yy_,xx_=np.mgrid[0:H,0:Wd].astype(np.float32); u=(xx_%128)/128; v=(yy_%(H/3))/(H/3); r=np.sqrt(np.clip(1-((u-.5)/.42)**2,0,1)); l=np.where(r>0,.42+.62*r,.20)*(1-.16*(u-.5)); l*=.72+.28*np.clip(v*6,0,1); te=np.repeat(np.repeat(g.normal(1,.14,(3,4)),128,1),H//3+1,0)[:H]; q=np.array([.36,.45,.50],np.float32)*(l*te*np.exp(.12*bruit(H,Wd,9,9,g)+.10*bruit(H,Wd,2,2,g)))[...,None]; ecrit('toit-pale',srgb(np.clip(q,0,1))*255)
