# Agrandit un échantillon réel sans répétition ni couture : morceaux pris au hasard, raccordés par le chemin de moindre écart ; le résultat se répète sans bord.
import cv2, numpy as np
def coupe(d):   # d : écarts sur la bande commune ; renvoie 1 à droite du chemin de moindre écart, de haut en bas
    c=d.copy(); M=np.zeros_like(d)
    for r in range(1,len(c)): v=np.pad(c[r-1],1,constant_values=1e9); c[r]+=np.minimum(np.minimum(v[:-2],v[1:-1]),v[2:])
    j=int(c[-1].argmin())
    for r in range(len(c)-1,-1,-1):
        M[r,j:]=1
        if r: j=max(0,j-1)+int(c[r-1,max(0,j-1):j+2].argmin())
    return M
def assemble(D,S,H,L,b,o,n,g):   # D : image ; S : zones utilisables ; H, L : multiples de b-o
    st=b-o; assert H%st==0 and L%st==0; D=D.astype(np.float32); ys,xs=np.nonzero(cv2.erode(np.pad(S.astype(np.uint8),((0,1),(0,1)))[:-1,:-1],np.ones((b,b),np.uint8),anchor=(0,0),borderType=cv2.BORDER_CONSTANT,borderValue=0)); Q=np.zeros((H,L,3),np.float32); F=np.zeros((H,L),bool); pris=np.zeros(len(ys))
    for y in range(0,H,st):
        for x in range(0,L,st):
            ix=np.ix_((y+np.arange(b))%H,(x+np.arange(b))%L); q,f=Q[ix],F[ix]; K=g.integers(0,len(ys),n if f.any() else 1); e=[(((D[ys[k]:ys[k]+b,xs[k]:xs[k]+b]-q)[f]**2).sum()+1)*(1+pris[k]) for k in K]; k=K[np.argsort(e)[g.integers(0,min(3,len(K)))]]
            pris+=1.2*np.exp(-((ys-ys[k])**2+(xs-xs[k])**2)/(.35*b)**2)      # un morceau déjà employé revient moins volontiers
            p=D[ys[k]:ys[k]+b,xs[k]:xs[k]+b]; e=((p-q)**2).sum(2); a=np.ones((b,b),np.float32)
            if f[b//2,0]: a[:,:o]*=coupe(e[:,:o])
            if f[b//2,-1]: a[:,-o:]*=coupe(e[:,-o:][:,::-1])[:,::-1]
            if f[0,b//2]: a[:o]*=coupe(e[:o].T).T
            if f[-1,b//2]: a[-o:]*=coupe(e[-o:][::-1].T).T[::-1]
            a=np.where(f,np.clip(cv2.GaussianBlur(a,(0,0),1.6),0,1),1.)[...,None]; Q[ix]=q*(1-a)+p*a; F[ix]=True
    return Q
# --- vieux enduits : le détail fin vient de la photo, les taches et les coulures sont refaites avec ses propres teintes
flou=lambda i,s:cv2.GaussianBlur(i.astype(np.float32),(0,0),s)
marche=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def bruit(g,N,sy,sx): n=g.normal(0,1,(N,N)).astype(np.float32); n=cv2.GaussianBlur(np.pad(n,3*int(max(sy,sx))+3,mode='wrap'),(0,0),sigmaX=sx,sigmaY=sy); k=(n.shape[0]-N)//2; n=n[k:k+N,k:k+N]; return (n-n.mean())/n.std()
def tord(g,n,k,s): N=len(n); yy,xx=np.mgrid[0:N,0:N].astype(np.float32); return cv2.remap(np.tile(n,(3,3)),xx+N+bruit(g,N,s,s)*k,yy+N+bruit(g,N,s,s)*k,cv2.INTER_LINEAR)      # bords irréguliers
def moyen(f,S,s):   # flou qui ignore ce qui est hors de la zone
    r=int(2.5*s)+2; p=lambda a:np.pad(a,((r,r),(r,r))+((0,0),)*(a.ndim-2),mode='reflect'); m=S.astype(np.float32); return (flou(p(f*m[...,None]),s)/np.maximum(flou(p(m),s),.02)[...,None])[r:-r,r:-r]
def detail(f,S,s,N,g,b,o,n=90): d=np.where(S[...,None]>0,f/np.maximum(moyen(f,S,s),1),1.).astype(np.float32); w=d.shape[1]; d=np.concatenate([d,d[:, ::-1]],1); S=np.concatenate([S,S[:, ::-1]],1).astype(np.uint8); S[:,w-1:w+1]=0; return assemble(d*128,S,N,N,b,o,n,g)/128
def teintes(lo,S):  # nuances de la photo, de la plus sombre à la plus claire
    L=lo[S>0]; L=L[np.argsort(L.mean(1))]; m=max(2,len(L)//90); return np.stack([L[max(0,a-m):a+m].mean(0) for a in np.linspace(0,len(L)-1,257).astype(int)])
def peint(n,T): r=np.empty(n.size,np.float32); r[np.argsort(n.ravel())]=np.linspace(0,1,n.size); return np.stack([np.interp(r,np.linspace(0,1,len(T)),T[:,c]) for c in range(3)],1).reshape(*n.shape,3)
def coulures(g,N,k=1.):   # mur : traînées d'eau et de badigeon, de haut en bas
    n=.62*tord(g,bruit(g,N,46*k,13*k),2.5*k,5)+.42*tord(g,bruit(g,N,19*k,7*k),2*k,4)+.55*bruit(g,N,95*k,70*k)+.28*bruit(g,N,5,3); a=marche(tord(g,bruit(g,N,40*k,9*k),2.5*k,4)+.35*bruit(g,N,80*k,60*k),1.15,1.75); b=marche(tord(g,bruit(g,N,24*k,20*k),4*k,6)+.5*bruit(g,N,90*k,90*k),1.5,2.5); return n+1.5*a-1.4*b*(.6+.4*bruit(g,N,9,5))
def creux(g,N,t,nb,l=1.,f=.42):   # petits trous ronds, plus serrés par endroits, éclairés d'en haut à gauche ; renvoie un facteur de clarté
    d=marche(tord(g,bruit(g,N,70,70),12,12),-.6,1.8)+.12; d=d.ravel()/d.sum(); p=np.zeros((N,N),np.float32)
    for r,k in ((.6*t,.62),(t,.29),(1.6*t,.09)):
        z=np.zeros(N*N,np.float32); q=g.choice(N*N,int(nb*k),p=d); z[q]=g.uniform(.45,1.25,len(q)); m=int(4*r)+3; e=flou(np.pad(z.reshape(N,N),m,mode='wrap'),r)[m:-m,m:-m]*(2*np.pi*r*r); p=np.maximum(p,marche(e,.35,.95)*min(1,.55+.25*r/t))
    h=flou(np.pad(-p,8,mode='wrap'),.8)[8:-8,8:-8]; return np.clip(1-f*p+l*(np.roll(h,(-1,-1),(0,1))-np.roll(h,(1,1),(0,1))),.35,1.4)[...,None]
