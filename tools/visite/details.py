# Étape 2 bis : images vues de près, tirées de celles du dépôt (assets/img/tex) : python details.py <dossier de travail> [cadre galerie stele etoile grain tapis laiton fontaine | facade]
# Agrandies, contours raffermis, taches de couleur de la compression retirées (la teinte est refaite d'après la clarté).
import cv2, numpy as np, os, sys, warnings; warnings.filterwarnings('ignore'); from assemblage import coupe
W=sys.argv[1]; QUOI=sys.argv[2:]; T=W+'/tex/'; os.makedirs(T,exist_ok=True); RAC=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..')); IMG=RAC+'/assets/img/tex/'
veut=lambda n:not QUOI or n in QUOI
def ecrit(n,i): cv2.imwrite(T+n+'.png',np.clip(np.round(i),0,255).astype(np.uint8)); print(n,i.shape[1::-1],i.reshape(-1,3).mean(0)[::-1].round())
def flou(i,s): return cv2.GaussianBlur(i,(0,0),s,borderType=cv2.BORDER_REFLECT)
def bruit(g,h,w,s): n=flou(np.tile(g.normal(0,1,(h,w)).astype(np.float32),(3,3)),s)[h:2*h,w:2*w]; return (n-n.mean())/n.std()
def teinte(i,sur=None,garde=0.):   # couleur refaite à partir de la clarté seule (polynôme), pour effacer les taches colorées
    i=i.astype(np.float32); y=i.mean(2); s=slice(None) if sur is None else sur; x=y[s].ravel()/255; o=[]
    for c in range(3): p=np.polyfit(x,i[...,c][s].ravel()/255,3); o.append(np.polyval(p,y/255)*255)
    o=np.stack(o,-1); o*=(y/np.maximum(o.mean(2),1))[...,None]; return o*(1-garde)+i*garde
def lisse(i,h): y=i.mean(2); d=cv2.fastNlMeansDenoising(np.clip(y,0,255).astype(np.uint8),None,h,5,15).astype(np.float32); return i*(d/np.maximum(y,1))[...,None]      # retire la trame de la compression
def net(i,k,force=1.1,boucle=False):   # agrandit k fois et raffermit les reliefs
    h,w=i.shape[:2]; b=8 if boucle else 0; j=cv2.copyMakeBorder(i.astype(np.float32),b,b,b,b,cv2.BORDER_WRAP) if boucle else i.astype(np.float32); j=cv2.resize(j,None,fx=k,fy=k,interpolation=cv2.INTER_CUBIC); j=j+force*(j-flou(j,k*.95))+.35*(j-flou(j,k*2.6)); return np.clip(j[b*k:b*k+h*k,b*k:b*k+w*k],0,255)
if veut('galerie'):
    i=cv2.imread(IMG+'cour-galerie.webp'); h,w=i.shape[:2]; Y,X=np.mgrid[0:h,0:w].astype(np.float32); b=(.0085+.0215*X/w)*h; i=cv2.remap(i,X,np.where(Y<b,2*b-Y,Y),cv2.INTER_LINEAR)      # une poutre passe en biais en haut de la photo : remplacée par le mur juste dessous
    g=np.random.default_rng(61); q=net(lisse(teinte(i,garde=.12),5),2,1.5); ecrit('galerie',q*(1+.030*bruit(g,*q.shape[:2],1.)+.03*bruit(g,*q.shape[:2],3.))[...,None])
if veut('stele'):   # stèle inscrite de la galerie : vraie photo, redressée d'après les quatre coins du marbre (proportions tirées de la perspective), avec son cadre et le plâtre ciselé voisin ; la frise du haut, hors champ, reprend les palmettes de celle du bas
    D=800; i=cv2.imread(RAC+'/assets/img/photos/stele-medersa-sale.jpg'); q=cv2.warpPerspective(i,cv2.getPerspectiveTransform(np.float32([(439,45),(899,33),(969,909),(306,911)]),np.float32([(.2075,.128),(.8675,.128),(.8675,1.348),(.2075,1.348)])*D),(860,1180),flags=cv2.INTER_LANCZOS4,borderMode=cv2.BORDER_REFLECT)
    b=q[-68:].copy(); b[:,433:730]=b[:,136:433][:,::-1]; q[:68]=b; q=np.clip(teinte(q,garde=.45),1,254); q=q+.55*(q-flou(q,1.1)); q=np.clip(q,1,254)/255; q=np.where(q<=.04045,q/12.92,((q+.055)/1.055)**2.4); m=np.zeros(q.shape[:2],np.float32); m[66:1114,132:737]=1; mb=np.zeros_like(m); mb[110:1070,175:685]=1
    k=lambda s,c:np.array(c[::-1])/q[s>.5].mean(0); k0,k1=k(1-m,(.54,.462,.365)),k(mb,(.62,.60,.50)); f=flou(m,2)[...,None]; q=q*(k0*(1-f)+k1*f); lo=flou(q,9); q=np.maximum(lo+(q-lo)*(1+1.3*flou(mb,3)[...,None]),.01); q=np.where(q<=.0031308,q*12.92,1.055*np.maximum(q,1e-9)**(1/2.4)-.055)*255; ecrit('stele',q)
if veut('etoile'):
    i=cv2.imread(IMG+'salle-etoile.webp'); g=np.random.default_rng(62); q=net(teinte(i,garde=.25),3,.9,True); ecrit('etoile',q*(1+.022*bruit(g,*q.shape[:2],1.)+.022*bruit(g,*q.shape[:2],3.))[...,None])
if veut('cadre'):   # cadre de stuc des portes de cellule : bandeau sculpté de la photo, champ uni, rosaces ; 1,15 × 1,30 m, le relief de l'arc est en volume (etages.py)
    i=cv2.imread(IMG+'porte-cellule.webp').astype(np.float32); g=np.random.default_rng(63); D=800; H,L=int(1.3*D),int(1.15*D); s=np.zeros(i.shape[:2],bool); s[:50]=1; s[:,5:46]=1; c=lisse(i,6); ref=np.array([150.,181.,203.],np.float32); e=int(.143*D)
    def bande(q,l,h): q=q.mean(2); q=q/np.maximum(flou(q,14),1); k=max(l/q.shape[1],h/q.shape[0]); z=cv2.resize(q,(l,h),interpolation=cv2.INTER_CUBIC); z=z+1.6*(z-flou(z,k*1.0))+.6*(z-flou(z,k*3)); z=np.clip(1+(z-z.mean())*1.55,.30,1.24)[...,None]; return ref*z**np.array([1.25,1.08,.95])
    q=np.ones((H,L,3),np.float32)*ref; v=bande(c[56:388,6:45],e,H-e); q[e:,:e]=v; q[e:,L-e:]=v[:,::-1]; q[:e]=bande(c[5:48,3:342],L,e)
    yy,xx=np.mgrid[0:H,0:L].astype(np.float32); h=np.zeros((H,L),np.float32); x=(xx+.5)/D-.575; y=2.15-(yy+.5)/D
    for sx in (-1,1):   # rosaces à huit pétales
        dx,dy=x-sx*.343,y-1.862; r=np.hypot(dx,dy); a=np.arctan2(dy,dx); R=.060; p=np.abs(np.cos(4*a)); h=np.maximum(h,np.where(r<R,.55*np.clip((R-r)/.006,0,1),0)+np.where(r<R*.82,.75*np.sqrt(np.clip(p-(r/(R*.86))**3,0,1))*np.clip((r-.010)/.008,0,1),0)+np.where(r<.012,1.2*np.sqrt(np.clip(1-(r/.012)**2,0,1)),0))
    h=flou(h,1.3); gy=np.gradient(h,axis=0); gx=np.gradient(h,axis=1); cr=flou(h,6)-h; q*=np.clip(1+2.6*gy+1.0*gx-.55*np.clip(cr,0,1),.35,1.35)[...,None]
    q*=(1+.03*bruit(g,H,L,1.)+.025*bruit(g,H,L,3.5)+.035*bruit(g,H,L,40))[...,None]; ecrit('cadre-stuc',q)
if 'facade' in QUOI:   # une seule fois, sur l'image sortie de matieres.py, donc seulement si on la demande. Mur caché par la fontaine et le portail : refait en morceaux du vrai mur de la photo, assemblés par le chemin de moindre écart ; teinte prolongée depuis la photo, pied de mur sali
    i=cv2.imread(T+'fac-rue.png').astype(np.float32); H,L=i.shape[:2]; g=np.random.default_rng(67); R=np.zeros((H,L),np.uint8); cv2.fillPoly(R,[np.int32([[1120,0],[1696,0],[1696,424],[1668,424],[1668,H],[690,H],[704,1010],[716,940],[724,860],[740,760],[800,640],[845,596],[1110,590],[1120,560]])],1)
    S=np.zeros((H,L),np.uint8); S[40:590,490:1105]=1; S[620:890,300:690]=1
    for x0,y0,x1,y1 in ((535,78,578,142),(545,276,606,362),(676,266,740,366),(928,263,992,354),(724,0,770,56),(894,0,940,52),(410,520,450,556),(408,640,444,680),(404,742,442,782),(280,852,310,886),(225,640,260,676),(455,850,490,890)): S[y0:y1,x0:x1]=0   # fenêtres et trous de boulin
    S=cv2.erode(S,np.ones((5,5),np.uint8)); m=S.astype(np.float32); lo=flou(i*m[...,None],48)/np.maximum(flou(m,48),.02)[...,None]; det=np.clip(i/np.maximum(lo,1),.5,1.6); b,o=172,46; st=b-o; ys,xs=np.nonzero(cv2.erode(S,np.ones((b,b),np.uint8),anchor=(0,0),borderValue=0)); X0,X1=660,1720; Q=np.zeros((H+b,X1-X0+b,3),np.float32)
    for y in range(0,H,st):
        for x in range(0,X1-X0,st):
            best=None
            for k in g.integers(0,len(ys),140):
                p=det[ys[k]:ys[k]+b,xs[k]:xs[k]+b]; e=(((p[:o]-Q[y:y+o,x:x+b])**2).mean() if y else 0)+(((p[:,:o]-Q[y:y+b,x:x+o])**2).mean() if x else 0)
                if best is None or e<best[0]: best=(e,p)
            p=best[1]; m=np.ones((b,b),np.float32)
            if x: m[:,:o]*=coupe(((p[:,:o]-Q[y:y+b,x:x+o])**2).sum(2))
            if y: m[:o]*=coupe(((p[:o]-Q[y:y+o,x:x+b])**2).sum(2).T).T
            if x or y: m=np.clip(flou(m,1.6),0,1)
            if x: m[:,0]=0
            if y: m[0]=0
            Q[y:y+b,x:x+b]=Q[y:y+b,x:x+b]*(1-m[...,None])+p*m[...,None]
    D=det; D[:,X0:X1]=Q[:H,:X1-X0]; k=12; inc=cv2.dilate(R,np.ones((25,25),np.uint8)); inc[:,1640:]=1; pt=(L//k,H//k); mq=np.uint8(cv2.resize(inc*255,pt,interpolation=cv2.INTER_AREA)>8); mq[930//k:,180//k:450//k]=1; e=cv2.inpaint(np.uint8(np.clip(cv2.resize(flou(i,22),pt,interpolation=cv2.INTER_AREA),0,255)),mq,4,cv2.INPAINT_TELEA).astype(np.float32); e=cv2.resize(flou(e,3.),(L,H),interpolation=cv2.INTER_CUBIC)
    w=np.clip(cv2.distanceTransform(inc,cv2.DIST_L2,5)/420,0,1)[...,None]; w=w*w*(3-2*w); E=(e*(1-w)+lo[S>0].mean(0)*w)*np.exp(bruit(g,H,L,110)*.022+bruit(g,H,L,34)*.012)[...,None]; yy,xx=np.mgrid[0:H,0:L].astype(np.float32); hs=9.1-yy/100-np.interp(np.arange(L)/100-14.65,[-14.65,-10,-7.4,-5,-2,3.9],[-2.65,-2.05,-1.65,-1.12,-.55,-.15])[None]      # hauteur au-dessus de la rue
    v=np.clip(2.2*np.clip(1-hs/(.50+.13*bruit(g,H,L,34)+.07*bruit(g,H,L,9)),0,1),0,1); v=v*v*(3-2*v)*np.clip(.72+.25*bruit(g,H,L,20),.2,1.1); E=E*(1-v[...,None]*np.array([.20,.145,.10])); f=np.clip(cv2.distanceTransform(R,cv2.DIST_L2,5)/26,0,1)[...,None]; f=f*f*(3-2*f); ecrit('fac-rue',i*(1-f)+np.clip(D*E,0,255)*f)
if veut('grain'):   # grain d'enduit et de pierre, plaqué en mètres par la visite : raclures de taloche, sable, petits trous ; moyenne exacte 0,5
    from PIL import Image; N=512; g=np.random.default_rng(8); br=lambda s:bruit(g,N,N,s); tuile=lambda:np.tile(g.normal(0,1,(N,N)).astype(np.float32),(3,3)); a=.55*br(1.1)+.45*br(2.4)+.40*br(6)+.28*br(16)
    for ang in (22,-38,71):
        n=tuile(); k=np.zeros((61,61),np.float32); c,s=np.cos(np.radians(ang)),np.sin(np.radians(ang)); [cv2.circle(k,(int(30+t*c),int(30+t*s)),0,1.,-1) for t in range(-28,29)]; n=cv2.filter2D(n,-1,k/k.sum())[N:2*N,N:2*N]; a+=.30*(n-n.mean())/n.std()
    t=np.zeros((3*N,3*N),np.float32)
    for _ in range(1500):
        x,y=g.integers(N,2*N,2); r=float(np.clip(g.lognormal(.25,.55),.6,5)); v=-1. if g.random()<.72 else .7; ax=(max(1,int(r)),max(1,int(r*g.uniform(.5,1)))); an=float(g.uniform(0,180)); [cv2.ellipse(t,(int(x+dx),int(y+dy)),ax,an,0,360,v,-1,cv2.LINE_AA) for dx in (-N,0,N) for dy in (-N,0,N)]
    t=flou(t,.7)[N:2*N,N:2*N]; a+=1.9*t+np.roll(np.roll(t,1,0),1,1)-np.roll(np.roll(t,-1,0),-1,1); a=(a-a.mean())/a.std(); f=np.exp(.115*np.clip(a,-3.2,2.6)); f/=f.mean(); Image.fromarray(np.round(np.clip(f*.5,0,1)*255).astype(np.uint8)).convert('RGB').save(RAC+'/assets/visite/grain.webp',quality=82,method=6); print('grain',N)
if veut('tapis'):   # panneau de zellige autour du bassin : la photo ne donne que 400 points par mètre ; trois couleurs d'émail, contours refaits nets, nuances gardées
    i=cv2.imread(IMG+'cour-bassin.webp').astype(np.float32); g=np.random.default_rng(66); k=3; j=cv2.resize(flou(i,.75),None,fx=k,fy=k,interpolation=cv2.INTER_CUBIC); j=j+.9*(j-flou(j,k*1.6)); y=flou(j,1.3).mean(2); lo=flou(y,60); y=y*(118/np.maximum(lo,40)); v=flou(j[...,1]-.5*(j[...,0]+j[...,2]),3.)*4.2; C=np.array([[38,2],[185,8],[112,92]],np.float32)
    d=np.stack([((y-c[0])/1.)**2+(v-c[1])**2 for c in C],-1); w=np.exp(-(d-d.min(-1,keepdims=True))/900.); w=np.stack([flou(w[...,c],.9) for c in range(3)],-1); w/=w.sum(-1,keepdims=True); P=np.array([[50,47,46],[172,190,198],[126,146,100]],np.float32); q=w@P; e=flou(j,14); n=np.clip(e/np.maximum(flou(q,14),1),.62,1.5); fin=np.clip(j/np.maximum(flou(j,2.2),1),.72,1.3).mean(2,keepdims=True); q=q*n**.7*(1+.8*(fin-1)); q=.56*q+.44*(j+1.0*(j-flou(j,2.6))); H,L=q.shape[:2]
    q*=(1+.035*bruit(g,H,L,1.1)+.03*bruit(g,H,L,4))[...,None]; ecrit('tapis',cv2.resize(q,(1536,1536),interpolation=cv2.INTER_AREA))
if veut('laiton'):   # tôle de laiton ajourée et ciselée (lustre de la salle, photo du mihrab) : rosaces et feuilles percées ; carreau de 16 cm
    N=2048; g=np.random.default_rng(64); t=np.zeros((3*N,3*N),np.float32); l=np.zeros_like(t); p=N/4
    def el(cx,cy,a,b,an,d=t): cv2.ellipse(d,(int(cx),int(cy)),(max(1,int(a)),max(1,int(b))),an,0,360,1.,-1,cv2.LINE_AA)
    for i in range(-1,14):
        for j in range(-1,14):
            x,y=(i+.5)*p,(j+.5)*p
            if (i+j)%2==0:   # rosace à huit pétales dans un anneau
                for k in range(8): a=np.radians(45*k+22.5); el(x+.215*p*np.cos(a),y+.215*p*np.sin(a),.115*p,.050*p,np.degrees(a))
                el(x,y,.050*p,.050*p,0); [cv2.circle(l,(int(x),int(y)),int(r*p),1.,int(.022*p),cv2.LINE_AA) for r in (.105,.375,.43)]
                for k in range(16): a=np.radians(22.5*k+11.25); el(x+.475*p*np.cos(a),y+.475*p*np.sin(a),.030*p,.030*p,0)
            else:            # entrelacs : quatre paires de feuilles en virgule
                for k in range(4):
                    a=np.radians(90*k+45); c,s=np.cos(a),np.sin(a); el(x+.30*p*c,y+.30*p*s,.13*p,.055*p,np.degrees(a)); el(x+.30*p*c-.16*p*s,y+.30*p*s+.16*p*c,.105*p,.042*p,np.degrees(a)+38); el(x+.30*p*c+.16*p*s,y+.30*p*s-.16*p*c,.105*p,.042*p,np.degrees(a)-38)
                    a=np.radians(90*k); el(x+.17*p*np.cos(a),y+.17*p*np.sin(a),.085*p,.040*p,np.degrees(a))
                el(x,y,.045*p,.045*p,0); cv2.circle(l,(int(x),int(y)),int(.10*p),1.,int(.02*p),cv2.LINE_AA)
    t=np.clip(t,0,1)[N:2*N,N:2*N]; l=np.clip(l,0,1)[N:2*N,N:2*N]; r=lambda a:cv2.resize(a,(512,512),interpolation=cv2.INTER_AREA); h=flou(np.tile(t,(3,3)),9)[N:2*N,N:2*N]; gx,gy=np.gradient(h,axis=1),np.gradient(h,axis=0); t,l,b=r(t),r(l),r((gx+gy)*26)
    m=1+.10*bruit(g,512,512,1.2)+.10*bruit(g,512,512,18); q=np.array([84.,163.,204.],np.float32)*np.clip(m*(1-.45*l)*(1+b),.2,1.35)[...,None]*(1-t)[...,None]+np.array([6.,11.,17.],np.float32)*t[...,None]; ecrit('laiton',q)
if veut('fontaine'):   # fond du bassin : zellige en couronnes (photos de la fontaine), vu de dessus, 1,20 m de côté ; marbre veiné de la vasque
    N=2048; g=np.random.default_rng(65); yy,xx=np.mgrid[0:N,0:N].astype(np.float32); x=((xx+.5)/N-.5)*1.2; y=((yy+.5)/N-.5)*1.2; r=np.hypot(x,y); a=np.arctan2(y,x); q=np.zeros((N,N,3),np.float32); J=np.zeros((N,N),np.float32); T0=np.ones((N,N),np.float32); vert=np.array([118.,134.,98.]); blanc=np.array([186.,205.,214.]); noir=np.array([44.,41.,42.]); gris=np.array([104.,112.,122.])
    def dents(r0,r1,n,c0,c1):   # chevrons : dents pointues, les unes vers le dehors, les autres vers le centre
        s=(a/(2*np.pi)*n)%1; tri=1-np.abs(2*s-1); u=(r-r0)/(r1-r0); z=(u>0)&(u<=1); d=u-tri; k=z&(d>0); q[z&~k]=c0; q[k]=c1; i=np.floor(a/(2*np.pi)*n).astype(int)%n; v=g.normal(1,.10,(2,n)); T0[z]=np.where(k,v[1][i],v[0][i])[z]; J[z&(np.abs(d)*(r1-r0)<.0011)]=1; J[z&((np.abs(u)*(r1-r0)<.001)|(np.abs(1-u)*(r1-r0)<.001))]=1
    def anneau(r0,r1,n,c): z=(r>r0)&(r<=r1); q[z]=c; s=a/(2*np.pi)*n; i=np.floor(s).astype(int)%n; T0[z]=g.normal(1,.09,n)[i][z]; J[z&(np.minimum(s%1,1-s%1)*2*np.pi*r/n<.0009)]=1; J[z&((np.abs(r-r0)<.001)|(np.abs(r-r1)<.001))]=1
    anneau(0,.345,20,vert); anneau(.345,.392,34,vert); dents(.392,.436,60,noir,blanc); dents(.436,.480,60,gris,blanc); anneau(.480,.497,48,vert); dents(.497,.540,72,noir,blanc); anneau(.540,.640,40,vert)
    k=lambda i:cv2.resize(i,(1024,1024),interpolation=cv2.INTER_AREA); q=k(q*T0[...,None]*(1-.55*J)[...,None]+30*J[...,None]); q=q*(1+.05*bruit(g,1024,1024,1.)+.06*bruit(g,1024,1024,5)+.07*bruit(g,1024,1024,60))[...,None]; s=np.clip(bruit(g,1024,1024,22)-1.1,0,1)[...,None]*.5; q=q*(1-s)+np.array([112.,138.,158.])*s; ecrit('bassin-fond',q)
    H,L=512,1024; b=lambda s:bruit(g,H,L,s); w=lambda s,am:cv2.remap(b(s).astype(np.float32),(np.tile(np.arange(L),(H,1))+am*b(40)).astype(np.float32),(np.tile(np.arange(H)[:,None],(1,L))+am*b(40)).astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_WRAP); v=np.exp(-(np.abs(w(38,26))/.055)**1.1)*np.clip(.55+.5*b(60),0,1)+.5*np.exp(-(np.abs(w(20,16))/.05)**1.1)*np.clip(.3+.5*b(50),0,1)
    q=np.ones((H,L,3),np.float32)*np.array([196.,208.,213.])*(1+.035*b(30)+.03*b(9)+.02*b(1.2))[...,None]; q=q*(1-.62*np.clip(v,0,1)[...,None]*np.array([.95,.9,.82])); s=np.clip(b(34)-.7,0,1.2)[...,None]*.30; q=q*(1-s)+np.array([120.,152.,176.])*s; ecrit('marbre-vasque',q)
