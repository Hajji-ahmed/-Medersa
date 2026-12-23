# Étape 2 : matières de la visite, tirées des photos redressées (dossier de travail de la mise en place, voir pose.py)
import cv2, numpy as np, glob, os, sys
from posecam import *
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
# --- portail de la mosquée : relief lu sur B, bas du mur sur A
if veut('mosquee'):
    Sg=90; z0,z1,y0,y1=2.6,10.1,-.2,9.0; Xg=s['Xg']; o=lambda k:ortho(k,(Xg,y1,z0),(0,0,1),(0,-1,0),z1-z0,y1-y0,Sg).astype(np.float32)
    a,b=o('A'),o('B'); zz=lambda z:int((z-z0)*Sg); yy=lambda y:int((y1-y)*Sg); r=np.s_[yy(8.2):yy(1.6),zz(3.4):zz(9.4)]; ma,mb=a[r].reshape(-1,3),b[r].reshape(-1,3); a=(a-ma.mean(0))/ma.std(0).mean()*mb.std(0).mean()*.8+mb.mean(0)
    k=np.zeros(a.shape[:2],np.float32); k[yy(1.35):,:zz(5.05)]=1; k=cv2.GaussianBlur(k,(0,0),12)[...,None]; g=b*(1-k)+a*k; mk=np.zeros(g.shape[:2],bool); mk[r]=1; mk[yy(5.3):yy(.8),zz(5.1):zz(7.6)]=0; ecrit('mosq-porte',sharp(cale(np.clip(g,0,255),(.40,.275,.145),mk),.5))
# --- minaret
if veut('minaret'):
    m=cv2.imread('minar.png').astype(np.float32); m[int(20.6*44):]=m[int(19.0*44):int(19.0*44)+m.shape[0]-int(20.6*44)]; m=plat(m,80,.6); ecrit('minaret',sharp(cv2.resize(cale(m,(.46,.335,.205)),None,fx=1.6,fy=1.6,interpolation=cv2.INTER_CUBIC),.6,1.5))
# --- enduit de chaux patiné (mur aveugle de l'étage), blanc et crème
if veut('chaux'):
    p=ph('b5f3'); q=p[4:196,566:798]; q=cv2.resize(q,None,fx=1.7,fy=1.7,interpolation=cv2.INTER_CUBIC); q=raccord(plat(q,60),60); ecrit('chaux',sharp(cale(q,(.66,.62,.555)),.4))
# --- enduit ocre des étages
if veut('ocre'):
    p=ph('539f'); q=p[128:238,14:178]; q=cv2.resize(plat(q,14),None,fx=2.6,fy=2.6,interpolation=cv2.INTER_CUBIC); q=raccord(q,70); gr=rng.normal(0,1,q.shape[:2]).astype(np.float32); gr=cv2.GaussianBlur(gr,(0,0),1.1)*9; ecrit('ocre-etage',cale(q+gr[...,None],(.50,.355,.175)))
# --- crépi très patiné de l'acrotère (premier plan de la photo prise de la terrasse)
if veut('acrotere'):
    c=ph('5639'); q=c[545:640,2:62]; q=cv2.resize(plat(q,22),None,fx=1.6,fy=1.6,interpolation=cv2.INTER_CUBIC); q=quilt(q,420,420,56,18,80); q=raccord(q,60); ecrit('acrotere',cale(sharp(q,.4),(.47,.385,.29)))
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
# --- sol de la terrasse : enduit de chaux et brique pilée, taches de pluie, mousses, reprises
if veut('terrasse'):
    H=Wd=1024; g=np.random.default_rng(21); a=np.exp(.17*bruit(H,Wd,70,70,g)+.13*bruit(H,Wd,18,18,g)+.08*bruit(H,Wd,4,4,g)+.07*bruit(H,Wd,1,1,g)); col=np.array([.285,.355,.415],np.float32)*a[...,None]
    t=np.clip(bruit(H,Wd,45,45,g)-.55,0,2)/2; col*=1-.45*t[...,None]; mo=np.clip(bruit(H,Wd,30,30,g)+.35*bruit(H,Wd,5,5,g)-1.25,0,1)[...,None]; col=col*(1-.55*mo)+np.array([.085,.135,.115],np.float32)*.55*mo
    fi=np.abs(bruit(H,Wd,26,26,g)); fi=np.clip(1-fi/.012,0,1)*(bruit(H,Wd,60,60,g)>.35); fi=cv2.GaussianBlur(fi.astype(np.float32),(0,0),.8)[...,None]; col*=1-.5*fi; ecrit('terrasse',srgb(np.clip(col,0,1))*255)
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
    i=cv2.imread(T+'acrotere.png').astype(np.float32); n=bruit(*i.shape[:2],22,22,g); m_=cv2.GaussianBlur(i,(0,0),.9); m_=m_.mean((0,1))+(m_-m_.mean((0,1)))*.55; ecrit('acrotere-doux',m_*(1+.055*n[...,None]))
