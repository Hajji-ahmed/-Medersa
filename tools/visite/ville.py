# Salé autour de la médersa. Directions et distances réelles (mihrab orienté à 125° : −z = sud-est, +x = sud-ouest, −x = nord-est, +z = nord-ouest) :
# tour Hassan à 1,78 km (166°), kasbah des Oudayas à 1,25 km (223°), fleuve à 950 m, océan à 800 m au nord-ouest. Les maisons sont une évocation, à l'échelle.
from bati import *
X_,Y_,Z_=A(1,0,0),A(0,1,0),A(0,0,1); H0=22.   # la médersa domine le fleuve d'environ 22 m
MURS=[(1.0,.985,.95)]*7+[(.97,.90,.78)]*4+[(.93,.84,.68)]*2+[(.90,.76,.60)]*2+[(.86,.84,.80)]*3+[(.80,.66,.56)]+[(.70,.72,.74)]
SOLS=[(1.,1.,1.)]*4+[(.80,.52,.42)]*3+[(.70,.70,.70)]*3+[(1.15,1.08,.95)]*2+[(.62,.40,.32)]
LINGE=[(.80,.80,.78),(.75,.76,.80),(.55,.08,.07),(.08,.14,.40),(.05,.05,.06),(.70,.55,.12),(.12,.35,.40),(.65,.62,.55),(.30,.06,.18),(.78,.70,.62)]
def relief(x,z):
    x,z=np.asarray(x,float),np.asarray(z,float); d=np.hypot(x,z); y=-1.1-.14*np.clip(3.65-z,0,41)-.055*np.clip(x-6,0,60)-.05*np.clip(-x-24,0,60); b=np.clip((d-60)/420,0,1); y=y*(1-b)+(-H0+4.5)*b; f=np.clip((x-240)/260,0,1); y=y*(1-f)+(-H0+1.2)*f
    r=np.clip((x-1130)/110,0,1); h=6+9*np.exp(-((z+1300)/420)**2)+5*np.exp(-((z-180)/220)**2); y=y*(1-r)+h*r; lit=np.clip((x-775)/30,0,1)*np.clip((1125-x)/18,0,1); mer=np.clip((z-(745+.11*np.abs(x-520)))/45,0,1)*(x<1010); return y-5*lit-9*mer
def murs4(L,mat,P,y0,y1,C,ext=1):   # P : contour (x,z) direct vu de dessus
    n=len(P); V=[];T=[];U=[]
    for i in range(n):
        a,b=(P[i],P[(i+1)%n]); l=np.hypot(b[0]-a[0],b[1]-a[1]); k=len(V); V+=[(a[0],y0,a[1]),(b[0],y0,b[1]),(b[0],y1,b[1]),(a[0],y1,a[1])]; U+=[(i*1.7,y0),(i*1.7+l,y0),(i*1.7+l,y1),(i*1.7,y1)]; q=[(k,k+1,k+2),(k,k+2,k+3)]; T+=q if ext>0 else [t[::-1] for t in q]
    L.tri(mat,V,T,U,C=np.tile(np.asarray(C,float),(len(V),1)))
def dessus(L,mat,P,y,C,lit=None): L.tri(mat,[(p[0],y,p[1]) for p in P],[(0,i+1,i) for i in range(1,len(P)-1)][::1] if aire(P)>0 else [(0,i,i+1) for i in range(1,len(P)-1)],[(p[0],-p[1]) for p in P],C=np.tile(np.asarray(C,float),(len(P),1)),lit=lit)
def aire(P): P=np.asarray(P); return .5*np.sum(P[:,0]*np.roll(P[:,1],-1)-np.roll(P[:,0],-1)*P[:,1])
def rectangle(cx,cz,w,d,a):
    c,s=np.cos(a),np.sin(a); return [(cx+c*u*w/2-s*v*d/2,cz+s*u*w/2+c*v*d/2) for u,v in ((-1,1),(1,1),(1,-1),(-1,-1))]   # sens : murs vers l'extérieur
def boitec(L,mat,cx,cz,w,d,a,y0,y1,C,lit='v'):
    P=rectangle(cx,cz,w,d,a); q=L.lit; L.lit=lit; murs4(L,mat,P,y0,y1,C); dessus(L,mat,P,y1,C,lit); L.lit=q
def parabole(L,x,y,z,az,r,g,C=(.78,.78,.76)):
    d=A(np.sin(az)*.77,.64,np.cos(az)*.77); u=np.cross(d,Y_); u/=np.linalg.norm(u); v=np.cross(u,d); c=A(x,y+.62+r*.5,z); G=[[c+d*(.36*r*(t*t))+(u*np.cos(a)+v*np.sin(a))*r*t for a in np.linspace(0,2*np.pi,13)] for t in np.linspace(.02,1,5)]
    f=len(L.m); L.nappe('peint',np.array(G),C=np.tile(np.asarray(C,float),(65,1)),lit='v'); L.nappe('peint',np.array(G)[:, ::-1]-d*.012,C=np.tile(np.asarray(C,float)*.8,(65,1)),lit='v'); L.tube('fer-gris',[A(x,y,z),c],.022,5,lit='v'); L.tube('fer-gris',[c-v*r*.9+d*.33*r,c+d*r*.95],.012,4,lit='v'); q=c+d*r*.95; L.poutre('peint',q,q+d*.09,.05,.05,lit='v',C=np.tile(A(.2,.2,.2),(48,1)))
def citerne(L,x,y,z,g):
    C=[(.80,.80,.78),(.75,.77,.80),(.08,.18,.42),(.80,.80,.78)][g.integers(4)]; r=g.uniform(.38,.55); h=g.uniform(.9,1.3); n=14; pr=[(0,h*1.10),(r*.35,h*1.08),(r*.9,h),(r,h*.94),(r,.02),(0,0)]; L.tour('peint',A(x,y+.18,z),pr[::-1],n,lit='v',C=np.tile(np.asarray(C,float),(len(pr)*(n+1),1))); L.boite('peint',x-r,x+r,y,y+.18,z-r,z+r,'xXzZ',lit='v')
def linge(L,a,b,g,h=1.75):
    a,b=np.asarray(a,float),np.asarray(b,float); d=b-a; l=np.linalg.norm(d); d/=l; n=np.cross(d,Y_); cr=lambda t:a+d*t*l+Y_*(h-.10*4*t*(1-t))
    for p in (a,b): L.tube('fer-gris',[p,p+Y_*(h+.05)],.018,5,lit='v')
    L.tube('noir',[cr(t) for t in np.linspace(0,1,7)],.005,3,lit='v'); t=.06
    while t<.92:
        w=g.uniform(.35,1.15); 
        if t+w/l>.95: break
        hh=g.uniform(.45,1.25); C=np.asarray(LINGE[g.integers(len(LINGE))],float); ph=g.uniform(0,6); am=g.uniform(.03,.09); G=[]
        for v in np.linspace(0,1,5): G.append([cr(t+u*w/l)-Y_*hh*v+n*am*v*np.sin(ph+u*w*9+v*1.5) for u in np.linspace(0,1,8)])
        G=np.array(G)[::-1]; L.nappe('tissu',G,C=np.tile(C,(40,1)),lit='v'); L.nappe('tissu',G[:, ::-1]-n*.004,C=np.tile(C,(40,1)),lit='v'); t+=w/l+g.uniform(.04,.16)
def fenetre(L,o,eu,en,w,h,g,det):
    c=[(.03,.03,.035),(.035,.033,.03)][g.integers(2)]; V=lambda x,y,z:o+eu*x+Y_*y+en*z; q=lambda x0,x1,y0,y1,z,C,m='peint':L.tri(m,[V(x0,y0,z),V(x1,y0,z),V(x1,y1,z),V(x0,y1,z)],[(0,1,2),(0,2,3)],[(x0,y0),(x1,y0),(x1,y1),(x0,y1)],C=np.tile(np.asarray(C,float),(4,1)),lit='v')
    q(-w/2,w/2,0,h,.012,c); s=g.random()
    if s<.45:
        k=np.asarray([(.30,.14,.07),(.10,.20,.12),(.10,.17,.32),(.55,.52,.45),(.24,.20,.16)][g.integers(5)]); ou=g.random()
        if ou<.5: [q(sg*w/2+(0 if sg>0 else -w/2),sg*w/2+(w/2 if sg>0 else 0),0,h,.03,k) for sg in (-1,1)]
        else: q(-w/2,0,0,h,.03,k); q(.02,w/2,0,h,.03,k*.9)
    elif det>1: [q(-w/2+w*(i+.42)/5,-w/2+w*(i+.58)/5,0,h,.05,(.05,.05,.05)) for i in range(5)]; [q(-w/2,w/2,h*(i+.46)/3,h*(i+.54)/3,.052,(.05,.05,.05)) for i in range(3)]
    if det>1: q(-w/2-.08,w/2+.08,h+.03,h+.12,.10,(.52,.50,.46))
def maison(L,cx,cz,w,d,a,yb,yt,g,det=2):
    P=rectangle(cx,cz,w,d,a); C=np.asarray(MURS[g.integers(len(MURS))])*g.uniform(.86,1.03); S=np.asarray(SOLS[g.integers(len(SOLS))])*g.uniform(.75,1.02); par=g.uniform(.65,1.15); murs4(L,'mur-ville',P,yb,yt,C); e=.2
    if det==0: dessus(L,'toit-ville',P,yt-.02,S*.92)
    else:
        I=rectangle(cx,cz,w-2*e,d-2*e,a); murs4(L,'mur-ville',I,yt-par,yt,C*.97,ext=-1); dessus(L,'toit-ville',I,yt-par,S)
        for i in range(4): p,q,r,s_=P[i],P[(i+1)%4],I[(i+1)%4],I[i]; L.tri('mur-ville',[(p[0],yt,p[1]),(q[0],yt,q[1]),(r[0],yt,r[1]),(s_[0],yt,s_[1])],[(0,1,2),(0,2,3)],[(0,0),(3,0),(3,.2),(0,.2)],C=np.tile(C*.93,(4,1)))
    y=yt-par if det else yt; c,s=np.cos(a),np.sin(a); loc=lambda u,v:(cx+c*u-s*v,cz+s*u+c*v)
    # baies sur les quatre faces
    for i in range(4):
        p,q=A(P[i][0],0,P[i][1]),A(P[(i+1)%4][0],0,P[(i+1)%4][1]); eu=q-p; l=np.linalg.norm(eu); eu/=l; en=np.cross(eu,Y_); ym=yt-1.1-1.35
        while ym>yb+1.0:
            n=int(l/3.0)
            for k in range(n):
                if g.random()<(.62 if det else .55): wf=g.uniform(.5,1.05); hf=g.uniform(.6,1.25); fenetre(L,p+eu*(l*(k+.5)/max(n,1)+g.uniform(-.35,.35))+Y_*(ym+g.uniform(-.1,.2)),eu,en,wf,hf,g,det if det>1 else 0)
            ym-=3.05
    if det==0 and g.random()<.45: q=loc(g.uniform(-w/4,w/4),g.uniform(-d/4,d/4)); boitec(L,'mur-ville',*q,g.uniform(1.8,3),g.uniform(1.8,3),a,yt-.1,yt+g.uniform(1.6,2.6),C*.98,L.lit)
    if det:
        if g.random()<.62:
            hw,hd=g.uniform(1.9,2.9),g.uniform(2.0,3.4); u=(w/2-e-hw/2)*g.choice([-1,1]); v=(d/2-e-hd/2)*g.choice([-1,1]); q=loc(u,v); hh=g.uniform(2.1,2.6); R=rectangle(*q,hw,hd,a); murs4(L,'mur-ville',R,y,y+hh,C); dessus(L,'toit-ville',R,y+hh,S*.9); k=int(g.integers(4)); p,q2=A(R[k][0],0,R[k][1]),A(R[(k+1)%4][0],0,R[(k+1)%4][1]); eu=(q2-p)/np.linalg.norm(q2-p); en=np.cross(eu,Y_); o=(p+q2)/2; kc=np.asarray([(.16,.24,.34),(.28,.16,.09),(.35,.35,.35),(.12,.22,.15)][g.integers(4)]); L.tri('peint',[o-eu*.4+Y_*y+en*.015,o+eu*.4+Y_*y+en*.015,o+eu*.4+Y_*(y+1.9)+en*.015,o-eu*.4+Y_*(y+1.9)+en*.015],[(0,1,2),(0,2,3)],C=np.tile(kc,(4,1)),lit='v')
        for _ in range(g.integers(0,3)): u,v=g.uniform(-w/2+.7,w/2-.7),g.uniform(-d/2+.7,d/2-.7); parabole(L,*A(loc(u,v)[0],y,loc(u,v)[1]),g.normal(-.6,.12),g.uniform(.38,.55),g,[(.78,.78,.76),(.60,.60,.60),(.42,.30,.22)][g.integers(3)])
        if g.random()<.4: u,v=g.uniform(-w/2+.8,w/2-.8),g.uniform(-d/2+.8,d/2-.8); q=loc(u,v); citerne(L,q[0],y,q[1],g)
        if g.random()<.5 and det>1 or g.random()<.25: v=g.uniform(-d/2+.8,d/2-.8); p,q=loc(-w/2+.5,v),loc(w/2-.5,v+g.uniform(-.4,.4)); linge(L,(p[0],y,p[1]),(q[0],y,q[1]),g)
        for _ in range(g.integers(0,4)): u,v=g.uniform(-w/2+.6,w/2-.6),g.uniform(-d/2+.6,d/2-.6); q=loc(u,v); boitec(L,'peint',*q,g.uniform(.25,.9),g.uniform(.25,.8),a+g.uniform(-.4,.4),y,y+g.uniform(.15,.75),np.asarray([(.42,.30,.18),(.50,.50,.48),(.30,.12,.08),(.12,.25,.36),(.62,.58,.50),(.22,.22,.22)][g.integers(6)]))
        if g.random()<.3: q=loc(g.uniform(-w/3,w/3),g.uniform(-d/3,d/3)); L.tube('fer-gris',[A(q[0],y,q[1]),A(q[0],y+3.1,q[1])],.018,4,lit='v'); [L.tube('fer-gris',[A(q[0]-.45*c,y+2.5+.14*i,q[1]-.45*s),A(q[0]+.45*c,y+2.5+.14*i,q[1]+.45*s)],.008,3,lit='v') for i in range(4)]
def parcelles(x0,x1,z0,z1,g,mn=5.2,mx=11.5,ruelle=1.9,niv=0):
    w,d=x1-x0,z1-z0
    if max(w,d)<mx or (max(w,d)<mx*1.35 and g.random()<.25): return [(x0,x1,z0,z1)] if min(w,d)>3.2 else []
    k=g.uniform(.38,.62); r=(ruelle if niv<2 and max(w,d)>26 else 0)/2
    if w>d: m=x0+w*k; return parcelles(x0,m-r,z0,z1,g,mn,mx,ruelle,niv+1)+parcelles(m+r,x1,z0,z1,g,mn,mx,ruelle,niv+1)
    m=z0+d*k; return parcelles(x0,x1,z0,m-r,g,mn,mx,ruelle,niv+1)+parcelles(x0,x1,m+r,z1,g,mn,mx,ruelle,niv+1)
def proche():   # maisons à moins d'une quarantaine de mètres : volumes réels
    L=Lot('proche'); g=np.random.default_rng(77)
    for Z in ((-4.9,16,-22.3,-12.6),(-9.6,16,-44,-23.6),(16.8,44,-44,-13),(8.4,24,-12.2,8.2),(25.2,44,-12.4,8.8),(10.5,44,9.8,34),(-24.4,-16.6,-44,-19.6),(-46,-25.4,-44,9)):
        for x0,x1,z0,z1 in parcelles(*Z,g):
            cx,cz=(x0+x1)/2,(z0+z1)/2; b=float(relief(cx,cz)); et=g.choice([2,2,2,3]); yt=b+et*3.05+g.uniform(.6,1.6); d=np.hypot(cx-2,cz+1)
            if Z[0]==-4.9: yt=min(yt,g.uniform(1.0,3.2) if x0<4 else g.uniform(3.5,5.6))     # maisons basses au pied de la façade nord (photo)
            if Z[0] in(8.4,10.5): yt=min(max(yt,4.6),7.6)
            maison(L,cx,cz,x1-x0,z1-z0,0,b-1.5,yt,g,2 if d<40 else 1)
    G=[[A(x,float(relief(-10,z))-.03,z) for x in (-17,-13,-9)] for z in np.linspace(-46,-36.9,5)]; L.nappe('ruelle',np.array(G)[::-1],lisse=False); G=[[A(x,min(float(relief(x,z)),float(relief(-10,z)))-.55,z) for x in np.linspace(-50,48,16)] for z in np.linspace(-48,36,14)]; L.nappe('ruelle',np.array(G)[::-1],lisse=False); return L
def arbre(L,c,h,r,g,n=700,teinte=(.055,.095,.035),ech=1.):
    c=np.asarray(c,float); L.tube('tronc',[c,c+A(.1*h*.2,h*.35,0),c+A(0,h*.6,.05*h)],h*.03,6,lit='v'); V=[];T=[];C=[]; k=[(g.normal(0,1,3)*A(r*.5,r*.32,r*.5)+c+Y_*h*.72,r*g.uniform(.35,.6)) for _ in range(9)]
    for i in range(n):
        o,rr=k[g.integers(9)]; u=g.normal(0,1,3); u/=np.linalg.norm(u); p=o+u*rr*g.uniform(.75,1.05); a=g.normal(0,1,3); a/=np.linalg.norm(a); b=np.cross(u,a); b/=np.linalg.norm(b); s=r*.085*ech*g.uniform(.6,1.4); q=len(V); V+=[p-a*s,p+b*s*.6,p+a*s,p-b*s*.6]; T+=[(q,q+1,q+2),(q,q+2,q+3)]; C+=[np.asarray(teinte)*g.uniform(.55,1.7)*(1+.5*max(0,u[1]))]*4
    L.tri('feuille',V,T,C=C,lit='v')
def palmier(L,c,h,g,nf=34):
    c=np.asarray(c,float); t=np.linspace(0,1,7)[:,None]; L.tube('tronc',c+A(g.normal(0,.03)*h,h,g.normal(0,.03)*h)*t+A(.02*h,0,0)*np.sin(t*3),.17,7,lit='v'); o=c+A(0,h,0); V=[];T=[];C=[]
    for i in range(nf):
        az=i*2.4+g.normal(0,.1); el=np.interp(i/nf,[0,1],[1.25,-.55])+g.normal(0,.08); l=g.uniform(2.1,2.9); d=A(np.cos(az),0,np.sin(az)); s=np.cross(d,Y_); P=[]; p=o.copy(); e=el
        for k in range(9): P.append(p.copy()); p=p+(d*np.cos(e)+Y_*np.sin(e))*l/8; e-=.16+.02*k
        for k in range(1,9):
            for q in range(3):
                m=P[k-1]+(P[k]-P[k-1])*(q/3); w=.42*np.sin(np.pi*min(1,(k+q/3)/8.6+.12))**.7; dr=(P[k]-P[k-1])/(l/8)
                for sg in (-1,1): f=m+s*sg*w+dr*.24-Y_*.12; b=len(V); V+=[m,m+dr*.045,f]; T+=[(b,b+1,b+2) if sg>0 else (b+1,b,b+2)]; C+=[A(.075,.115,.040)*g.uniform(.6,1.5)*(1. if i<26 else .75)]*3
    L.tri('feuille',V,T,C=C,lit='v')
def blocs(L,B,C,S,mur='mur-ville',toit='toit-ville'):   # B : n x (cx, cz, w, d, angle, bas, haut) ; C, S : teintes des murs et des toits
    B=np.asarray(B,float); n=len(B); c,s=np.cos(B[:,4]),np.sin(B[:,4]); P=np.stack([np.stack([B[:,0]+c*u*B[:,2]/2-s*v*B[:,3]/2,B[:,1]+s*u*B[:,2]/2+c*v*B[:,3]/2],-1) for u,v in ((-1,1),(1,1),(1,-1),(-1,-1))],1); V=[];U=[]
    for i in range(4):
        a,b=P[:,i],P[:,(i+1)%4]; l=np.linalg.norm(b-a,axis=1); o=B[:,0]*.37+i*1.7
        for q,y,u in ((a,B[:,5],o),(b,B[:,5],o+l),(b,B[:,6],o+l),(a,B[:,6],o)): V.append(np.stack([q[:,0],y,q[:,1]],-1)); U.append(np.stack([u,y],-1))
    V=np.stack(V,1).reshape(-1,3); U=np.stack(U,1).reshape(-1,2); k=np.arange(n*4)[:,None]*4; T=np.concatenate([k+[0,1,2],k+[0,2,3]]); L.tri(mur,V,T,U,C=np.repeat(np.asarray(C,float),16,0),lit='l')
    if toit: V=np.stack([P[:,:,0],np.repeat(B[:,6:7],4,1),P[:,:,1]],-1).reshape(-1,3); k=np.arange(n)[:,None]*4; L.tri(toit,V,np.concatenate([k+[0,1,2],k+[0,2,3]]),V[:,[0,2]],C=np.repeat(np.asarray(S,float),4,0),lit='l')
    return P
def loin():   # ville au-delà du quartier proche, pour l'horizon
    g=np.random.default_rng(5); L=Lot('loin'); pas=46; B=[];C=[];S=[]; K=lambda l:np.asarray(l[g.integers(len(l))])
    for ix in range(-23,17):
        for iz in range(-27,18):
            X,Z=ix*pas,iz*pas; d=np.hypot(X,Z)
            if d>1100 or X>495 or Z>690+.1*abs(X): continue
            if -50<X+pas/2 and X-pas/2<46 and -46<Z+pas/2 and Z-pas/2<36: continue
            if g.random()<.045 and d>120:
                m=60 if d>450 else 170 if d>220 else 420; [arbre(L,(X+g.uniform(-14,14),float(relief(X,Z)),Z+g.uniform(-14,14)),g.uniform(5,9),g.uniform(2.6,4.2),g,m) for _ in range(5)]; [palmier(L,(X+g.uniform(-16,16),float(relief(X,Z)),Z+g.uniform(-16,16)),g.uniform(7,14),g,34 if d<250 else 12) for _ in range(3)]; continue
            a=.12*np.sin(ix*.7)+.10*np.cos(iz*.5); c,s=np.cos(a),np.sin(a)
            for x0,x1,z0,z1 in parcelles(-pas/2,pas/2,-pas/2,pas/2,g,mx=12 if d<500 else 17):
                u,v=(x0+x1)/2,(z0+z1)/2; cx,cz=X+c*u-s*v,Z+s*u+c*v; b=float(relief(cx,cz)); w,dd=x1-x0,z1-z0; et=g.choice([1,2,2,2,3]) if d<420 else g.choice([2,2,3,3,4]); et=min(et,2 if X<400 else g.choice([1,1,2])) if X>180 else et; yt=b+et*3.05+g.uniform(.4,1.8)
                if d<165: maison(L,cx,cz,w,dd,a,b-1,yt,g,1); continue
                m=K(MURS)*g.uniform(.86,1.03); t=K(SOLS)*g.uniform(.7,.98); B.append((cx,cz,w,dd,a,b-1,yt)); C.append(m); S.append(t)
                if g.random()<.55: hw,hd=g.uniform(1.8,3.4),g.uniform(2,3.6); u2,v2=g.uniform(-1,1)*(w-hw)/2,g.uniform(-1,1)*(dd-hd)/2; B.append((cx+c*u2-s*v2,cz+s*u2+c*v2,hw,hd,a,yt-.1,yt+g.uniform(1.8,2.6))); C.append(m*.98); S.append(t)
                if d<600 and g.random()<.35: B.append((cx+g.uniform(-w,w)*.35,cz+g.uniform(-dd,dd)*.35,.9,.9,a,yt-.1,yt+1.25)); C.append(np.asarray((.8,.8,.8) if g.random()<.7 else (.1,.2,.42))); S.append(C[-1])
                if d<600 and g.random()<.35: B.append((cx+g.uniform(-w,w)*.3,cz+g.uniform(-dd,dd)*.3,g.uniform(.6,2.2),.06,a,yt+.3,yt+1.4)); C.append(K(LINGE)); S.append(C[-1])
    P=blocs(L,B,C,S); B=np.asarray(B,float); V=[];F=[]     # baies des volumes à moins de 650 m
    for q,b in zip(P,B):
        if np.hypot(b[0],b[1])>650 or b[2]<4 or b[6]-b[5]<3: continue
        for i in range(4):
            a,e=q[i],q[(i+1)%4]; l=np.hypot(*(e-a)); u=(e-a)/l; n=np.array([-u[1],u[0]]); n=-n if np.dot(n,a-b[:2])<0 else n; y=b[6]-2.5
            while y>b[5]+1.6:
                for k in range(int(l/3.1)):
                    if g.random()<.55: w,h=g.uniform(.5,1.1),g.uniform(.7,1.3); m=a+u*(l*(k+.5)/max(1,int(l/3.1))+g.uniform(-.3,.3))+n*.04; V+=[(m[0]-u[0]*w/2,y,m[1]-u[1]*w/2),(m[0]+u[0]*w/2,y,m[1]+u[1]*w/2),(m[0]+u[0]*w/2,y+h,m[1]+u[1]*w/2),(m[0]-u[0]*w/2,y+h,m[1]-u[1]*w/2)]; F+=[[(.04,.04,.045),(.05,.045,.04),(.20,.12,.07),(.12,.17,.24)][g.integers(4)]]*4
                y-=3.05
    k=np.arange(len(V)//4)[:,None]*4; L.tri('peint',V,np.concatenate([k+[0,1,2],k+[0,2,3]]),C=F,lit='v')
    for (x,z,h) in ((-160,-330,22),(210,-420,20),(420,120,19),(-420,-60,21),(-250,330,17)): b=float(relief(x,z)); blocs(L,[(x,z,3.4,3.4,.1,b,b+h),(x,z,1.5,1.5,.1,b+h,b+h+3),(x,z,3.6,3.6,.1,b+h-1.2,b+h-.7)],[(.98,.93,.80),(.98,.93,.80),(.10,.24,.13)],[(.9,.85,.7)]*3)      # minarets de quartier
    return L
def horizon(g=None):   # fleuve, rive de Rabat, kasbah, tour Hassan, océan
    g=g or np.random.default_rng(15); L=Lot('horizon'); xs=np.r_[np.linspace(-6000,-1300,8),np.linspace(-1200,1300,70),np.linspace(1500,6000,8)]; zs=np.r_[np.linspace(-7000,-2100,8),np.linspace(-2000,900,80)]
    G=np.array([[A(x,float(relief(np.clip(x,-1200,1300),np.clip(z,-1900,900)))-.3+(14*np.clip((np.hypot(x,z)-1800)/3000,0,1)*(1+.5*np.sin(x*.0013)*np.cos(z*.0011)) if x<700 or z<-2000 else 0),z) for x in xs] for z in zs]); L.nappe('plaine',G[::-1],lisse=True)
    L.plan('eau',A(0,-H0,0),X_,-Z_,[[-30000,-800],[-1600,-1250],[-630,-890],[0,-790],[520,-735],[760,-900],[800,0],[790,1700],[1010,1700],[1090,300],[1105,-200],[1110,-900],[1400,-1000],[4000,-900],[30000,-1500],[30000,-40000],[-30000,-40000]])
    # Rabat : immeubles, arbres du plateau de Hassan
    for i in range(210): x=g.choice([798,812,826,840])+g.uniform(-3,3); z=g.uniform(-560,-120); a=g.choice([0,np.pi/2])+g.normal(0,.05); l=g.uniform(7,14); boitec(L,'peint',x,z,l,l*.3,a,-H0-.2,-H0+l*.16,(.82,.83,.84)); g.random()<.4 and L.tube('fer-gris',[A(x,-H0,z),A(x,-H0+l*1.2,z)],.10,3,lit='v')
    for i in range(90): x=g.uniform(560,760); z=g.uniform(-900,620); b=float(relief(x,z)); g.random()<.6 and palmier(L,(x,b,z),g.uniform(8,13),g,14) or arbre(L,(x,b,z),g.uniform(5,8),g.uniform(2.5,4),g,60)
    Q=[];QC=[]
    for i in range(1500):
        x=1150+abs(g.normal(0,1))*650; z=g.uniform(-2600,820); b=float(relief(x,z))
        if np.hypot(x-1168,z+1344)<150: continue
        h=g.uniform(6,14)+(g.random()<.10)*g.uniform(8,24); Q.append((x,z,g.uniform(10,26),g.uniform(10,22),g.uniform(-.3,.3),b-1,b+h)); QC.append(np.asarray(MURS[g.integers(len(MURS))])*g.uniform(.8,1.))
    for i in range(1300): z=g.uniform(-2300,600); x=1128+abs(g.normal(0,1))*(48 if i<900 else 260); arbre(L,(x,float(relief(x,z))-1.5,z),g.uniform(7,12),g.uniform(4.5,8.5),g,34,ech=3.6)
    for i in range(70): z=-1344+g.normal(0,120); x=1150+abs(g.normal(0,40)); palmier(L,(x,float(relief(x,z)),z),g.uniform(8,14),g,18)
    hx,hz=1168,-1344; b=float(relief(hx,hz)); boitec(L,'hassan',hx,hz,16,16,.35,b-1,b+44,(1,1,1)); boitec(L,'mur-ville',hx-70,hz-60,22,22,.35,b,b+14,(1,1,1)); L.tour('peint',A(hx-70,b+14,hz-60),[(13.5,0),(0,9)],4,a0=.35+np.pi/4,a1=.35+np.pi/4+2*np.pi,lit='v',C=np.tile(A(.05,.15,.07),(10,1)))
    for i in range(14): boitec(L,'hassan',1150+g.uniform(-8,8),60+i*24,9,24.5,0,float(relief(1240,60+i*24))-9,float(relief(1240,60+i*24))+5,(.95,.85,.72))        # remparts de la kasbah des Oudayas
    for i in range(260): x=1165+abs(g.normal(0,60)); z=70+g.uniform(0,310); b=float(relief(x,z)); Q.append((x,z,g.uniform(6,11),g.uniform(6,11),g.uniform(-.2,.2),b-1,b+g.uniform(4,9))); QC.append((1,.99,.96))
    blocs(L,Q,QC,np.asarray(QC)*.8)
    return L
