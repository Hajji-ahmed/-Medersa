# Objets refaits d'après les photos, à la place de ceux du jeu : fontaine de la cour, lustre de laiton de la salle, lanterne du porche ; et stèle inscrite de la galerie.
import numpy as np; from bati import *
REMPLACE={'reel:eau','reel:eauv','reel:gerbe','reel:laiton','reel:verre','reel:vasque','reel:margelle','bronze','iron','gold'}      # pièces du jeu à retirer de la cour et de la salle
LUSTRE=(0,2.15,-8.94); VEILLEUSE=(0,5.55,-5.244)
def pans(L,mat,c,prof,n=8,k=2,a0=np.pi/8,**kw):   # volume à n pans plats : prof = (rayon, hauteur) du bas vers le haut, k mailles par pan
    c=np.asarray(c,float)
    for i in range(n):
        a,b=a0+2*np.pi*i/n,a0+2*np.pi*(i+1)/n; p,q=A(np.cos(a),0,-np.sin(a)),A(np.cos(b),0,-np.sin(b)); G=[[c+r*(p*(1-t)+q*t)+A(0,y,0) for t in np.linspace(0,1,k+1)] for r,y in prof]; G=np.array(G); w=np.linalg.norm(q-p); v=np.r_[0,np.cumsum([np.hypot(prof[j+1][0]-prof[j][0],prof[j+1][1]-prof[j][1]) for j in range(len(prof)-1)])]
        L.nappe(mat,G,UV=[[[r*w*(t-.5)+i*.31,h] for t in np.linspace(0,1,k+1)] for (r,_),h in zip(prof,v)],lisse=False,**kw)
def boule(L,mat,c,r,n=20,m=10,**k): L.tour(mat,c,[(r*np.sin(t),-r*np.cos(t)) for t in np.linspace(.12,np.pi-.12,m+1)],n,**k)
def chaine(L,mat,x,z,y0,y1,pas=.030,r=.0085):   # maillons alternés, vus de loin
    n=int((y1-y0)/pas); [L.boite(mat,x-(r if i%2 else .0025),x+(r if i%2 else .0025),y0+i*pas,y0+(i+1.25)*pas,z-(.0025 if i%2 else r),z+(.0025 if i%2 else r),'xXzZ',lit='v') for i in range(n)]
def lustre():
    """lustre de laiton ajouré à huit pans et huit étages de fleurons (photo « Mihrab médersa salé » ; mesures : photo DSCF6645)"""
    L=Lot('salle'); c=np.array(LUSTRE,float); k=dict(lit='v')
    pans(L,'laiton',c,[(.012,.012),(.080,.030),(.155,.068),(.215,.120),(.262,.185),(.285,.235)],k=2,**k); boule(L,'laiton-uni',c,.022,14,8,**k)                         # culot
    pans(L,'laiton-uni',c,[(.285,.235),(.318,.240),(.326,.252),(.318,.266),(.300,.270)],k=1,**k); pans(L,'laiton',c,[(.300,.270),(.322,.325),(.352,.395)],k=2,**k)       # tambour
    pans(L,'laiton-uni',c,[(.352,.395),(.402,.398),(.412,.412),(.402,.428),(.380,.432)],k=1,**k); N=8; H=.66; R=lambda t:.405*(1-t)**1.04+.040
    for e in range(N):   # étages : bandeau ajouré, frise de fleurons au-dessus
        t0,t1=e/N,(e+1)/N; r0,r1=R(t0),R(t1); y0,h=.432+H*t0,H/N; pans(L,'laiton',c,[(r0*.955,y0),(r0*.955-.012,y0+h*.62)],k=2,**k); pans(L,'laiton-uni',c,[(r0*.955-.012,y0+h*.62),(r1*.955-.02,y0+h*1.02)],k=1,**k); nf=max(2,int(round(r0*.765/.066)))
        for i in range(8):
            a,b=np.pi/8+np.pi/4*i,np.pi/8+np.pi/4*(i+1); p,q=A(np.cos(a),0,-np.sin(a)),A(np.cos(b),0,-np.sin(b)); u=(q-p)/np.linalg.norm(q-p); nn=(p+q)/np.linalg.norm(p+q); l=np.linalg.norm(q-p)*r0; w=l/nf; v=A(0,1,0)+nn*.10; v/=np.linalg.norm(v)
            for j in range(nf): o=c+r0*p+u*w*(j+.5)+A(0,y0-.004,0); f=np.array([(-.46,0),(.46,0),(.46,.34),(.27,.52),(.17,.72),(0,1),(-.17,.72),(-.27,.52),(-.46,.34)])*[w,h*1.18]; L.plan('laiton',o,u,v,f,uv=lambda P,j=j,e=e:P+[.02+.04*j,.02+.04*e],**k)
    y=.432+H; prof=[(.052,y-.012),(.030,y+.03),(.021,y+.075),(.030,y+.105)]; L.tour('laiton-uni',c,prof,14,**k)
    for h,r in ((.20,.088),(.435,.066),(.655,.078)): boule(L,'laiton-uni',c+A(0,y+h,0),r,22,12,**k)
    for h0,h1 in ((.28,.375),(.495,.582),(.725,.80)): L.tour('laiton-uni',c,[(.026,y+h0),(.013,y+(h0+h1)/2),(.024,y+h1)],10,**k)
    chaine(L,'laiton-uni',c[0],c[2],c[1]+y+.79,6.0); return L
def veilleuse():
    """lanterne vitrée du porche de la salle, au-dessus de l'arc (photos DSCF6640 et DSCF6645)"""
    L=Lot('cour'); c=np.array(VEILLEUSE,float); k=dict(lit='v'); r=.150; pans(L,'patine',c,[(.008,0),(.045,.012),(.10,.028),(.146,.045),(.158,.052),(.152,.064)],k=1,**k); boule(L,'patine',c+A(0,-.006,0),.013,10,6,**k)
    pans(L,'verre-lanterne',c,[(r-.010,.064),(r-.004,.20),(r-.004,.375)],k=1,**k)
    for i in range(8): a=np.pi/8+np.pi/4*i; p=A(np.cos(a),0,-np.sin(a))*r; L.poutre('patine',c+p*.96+A(0,.058,0),c+p+A(0,.385,0),.011,.011,haut=(np.cos(a),0,-np.sin(a)),**k)
    pans(L,'patine',c,[(r+.002,.200),(r+.006,.207),(r+.002,.214)],k=1,**k); pans(L,'patine',c,[(.152,.375),(.162,.383),(.158,.397),(.140,.402)],k=1,**k); pans(L,'laiton-vieux',c,[(.140,.402),(.132,.440),(.105,.482),(.066,.512),(.036,.528)],k=1,**k); L.tour('patine',c,[(.040,.526),(.024,.545),(.030,.560),(.012,.580)],10,**k)
    chaine(L,'patine',c[0],c[2],c[1]+.575,6.47); return L
STELE=(-4.825,1.70,-3.3)      # milieu du pied du panneau, sur le mur ouest de la galerie nord-ouest
def stele():
    """stèle de marbre inscrite, son cadre mouluré et le plâtre ciselé qui l'entoure (photo « Stèle médersa salé »)"""
    L=Lot('cour'); x,y,z=STELE; l,h=1.075,1.475; U=np.array([0,.005,.1625,.172,.198,.2075,.8675,.880,.908,.9195,l-.005,l]); V=np.array([0,.005,.085,.094,.118,.127,1.347,1.356,1.380,1.390,h-.005,h]); p=np.array([0,0,0,.25,.75,1,1,.75,.25,0,0,0]); bord=np.array([1,0,0,0,0,0,0,0,0,0,0,1])
    e=np.interp(np.minimum(p[:,None],p[None]),[0,.25,.75,1],[.012,.026,.023,.007]); e=np.where(np.maximum(bord[:,None],bord[None])>0,-.002,e); vv,uu=np.meshgrid(V,U,indexing='ij'); return L.nappe('stele',np.stack([x+e,y+vv,z+l/2-uu],-1),UV=np.stack([uu/l,vv/h],-1),lisse=False)
def fontaine():
    """bassin de la cour : margelle de marbre encaissée, zellige en couronnes, vasque godronnée, fleur de bronze (photo de la fontaine)"""
    L=Lot('cour'); c=A(0,0,0); y0,yr=-.080,.013; g=np.random.default_rng(12); n=15
    for i in range(n):   # dalles de marbre de la margelle
        a,b=2*np.pi*(i+.006)/n,2*np.pi*(i+.994)/n; th=np.linspace(a,b,9); o=g.uniform(0,1.2,2); P=lambda r,y:[A(r*np.cos(t),y,-r*np.sin(t)) for t in th[::-1]]; R=[(.575,y0),(.574,yr-.004),(.577,yr),(.604,yr)]; h=np.r_[0,np.cumsum([np.hypot(R[j+1][0]-R[j][0],R[j+1][1]-R[j][1]) for j in range(3)])]; L.nappe('marbre-vasque',[P(r,y) for r,y in R],UV=[[[o[0]+t*.58,o[1]+d] for t in th] for d in h],lisse=False,lit='v')
    L.tour('gris',c,[(.5795,y0),(.5795,yr-.002)][::-1],60,lit='v'); th=np.linspace(0,2*np.pi,61)[:-1]; pt=np.stack([.578*np.cos(th),.578*np.sin(th)],1); L.plan('bassin-fond',A(0,y0,0),A(1,0,0),A(0,0,-1),pt,uv=lambda P:P/1.2+.5)
    # vasque : 18 godrons ; profil extérieur, lèvre, creux
    G=18; m=G*7; t=np.linspace(0,2*np.pi,m+1); lob=np.abs(np.sin(G/2*t))**.62; onde=.0035*np.sin(3*t+.7)+.0025*np.sin(5*t+2.1); prof=[(.262,y0,.2),(.284,y0+.012,.45),(.303,y0+.042,.8),(.316,y0+.080,1.),(.326,y0+.112,1.),(.331,y0+.126,1.),(.326,y0+.136,1.),(.314,y0+.138,1.),(.302,y0+.132,1.),(.293,y0+.118,.95),(.280,y0+.098,.8),(.255,y0+.078,.5),(.20,y0+.064,.2),(.11,y0+.057,0.),(.03,y0+.055,0.)]; Q=[]; U=[]; h=0
    for j,(r,y,w) in enumerate(prof):
        rr=r*(1-.060*w*(1-lob))+onde*w; yy=y+(.006*(lob-.5)+onde*.9)*(j in(4,5,6,7,8)); h+=0 if j==0 else np.hypot(r-prof[j-1][0],y-prof[j-1][1]); Q.append(np.stack([rr*np.cos(t),np.full(m+1,0.)+yy,-rr*np.sin(t)],1)); U.append(np.stack([t*.382,np.full(m+1,h)],1))
    j=8; Q=np.array(Q); L.nappe('marbre-vasque',Q[:j+1],UV=U[:j+1],lisse=True,lit='v'); L.nappe('marbre-vasque',Q[j:],UV=np.stack([Q[j:,:,0]+.62,Q[j:,:,2]*.96+.27],-1),lisse=True,lit='v'); e=np.linspace(0,2*np.pi,m+1)[:-1]; w=np.abs(np.sin(G/2*e))**.62; ye=y0+.116; re=.2915*(1-.057*(1-w)); L.plan('reel:eauv',A(0,ye,0),A(1,0,0),A(0,0,-1),np.stack([re*np.cos(e),re*np.sin(e)],1),lit='s')
    # fleur de bronze doré : tige moulurée, huit pétales retombants, ajutage
    yb=y0+.055; L.tour('bronze',c,[(.026,yb),(.026,yb+.010),(.017,yb+.018),(.015,yb+.060),(.020,yb+.066),(.020,yb+.074),(.014,yb+.080),(.013,yb+.105),(.018,yb+.118)],14,lit='v')
    for i in range(8):
        a=2*np.pi*i/8+.2; er=A(np.cos(a),0,-np.sin(a)); et=A(np.sin(a),0,np.cos(a)); S=[(.010,.152,.007),(.022,.158,.013),(.037,.152,.0185),(.051,.134,.0205),(.060,.111,.0165),(.063,.092,.0075),(.0625,.086,.0015)]; P=[[er*(r-.006*abs(s)**1.6)+et*(w*s)+A(0,yb+y-.0135*abs(s)**1.8,0) for s in np.linspace(-1,1,7)] for r,y,w in S]; L.nappe('dorure',np.array(P)[:,::-1],lisse=True,lit='v')
    L.tour('bronze',c,[(.012,yb+.146),(.020,yb+.152),(.0225,yb+.160),(.020,yb+.168),(.012,yb+.170),(.0,yb+.168)],16,lit='v'); return L
