# Le parvis vers 1341, hypothèse : bois neuf, couleurs vives, inscriptions peintes, rien de moderne.  python restitution.py <dossier de travail> : fabrique les trois images repeintes
# Le relief reste celui des photos ; seules les teintes changent (fonds bleus et rouges, reliefs ivoire et dorés).
import sys,os; sys.dont_write_bytecode=True; import numpy as np, cv2; from PIL import Image
RAC=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..')); IMG=RAC+'/assets/img/tex/'
lin=lambda a:np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4); srgb=lambda a:np.where(a<=.0031308,a*12.92,1.055*np.clip(a,1e-9,1)**(1/2.4)-.055)
def lit(f,k=2): i=Image.open(IMG+f).convert('RGB'); return lin(np.asarray(i.resize((i.width*k,i.height*k),Image.LANCZOS),np.float32)/255.)
def ecrit(W,n,a): Image.fromarray(np.round(np.clip(srgb(a),0,1)*255).astype(np.uint8)).save(W+'/tex/'+n+'.png'); return a
flou=lambda a,s:cv2.GaussianBlur(a.astype(np.float32),(0,0),s); pas=lambda a,b,x:np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1))
def relief(a,s):   # 0 au fond des sculptures, 1 sur leur dessus ; ombres et usure de la photo ; force du relief (nulle sur les surfaces lisses)
    l=np.log(a.mean(2)+.004); d=l-flou(l,s); e=np.sqrt(flou(d*d,s*2.5)); return pas(-1.1,.7,d/(e+.02)),np.exp(np.clip(l-flou(l,70),-1.2,.35))[...,None],pas(.07,.16,e)
BOIS=np.array([.36,.185,.085]); BLEU=np.array([.030,.085,.20]); ROUGE=np.array([.25,.035,.022]); VERT=np.array([.030,.13,.075]); OR=np.array([.66,.42,.13]); IVOIRE=np.array([.70,.60,.44]); PIERRE=np.array([.60,.455,.285])
mel=lambda a,b,k:a*(1-k[...,None])+b*k[...,None]
def bois(a,s=9): r,g,_=relief(a,s); return mel(BOIS*.38*np.ones_like(a),BOIS*1.12,r)*(.3+.7*g)
def peint(a,fond,dessus,base,s=9,f=.88): r,g,_=relief(a,s); return (mel(fond*np.ones_like(a),dessus*np.ones_like(a),r)*f+base*(1-f))*(.25+.75*g)      # peinture un peu usée : la matière reste visible dessous
def portail(W):
    k=2; a=lit('rue-portail.webp',k); H,L=a.shape[:2]; y,x=np.mgrid[0:H,0:L]/k; _,g,fort=relief(a,14); neuve=lambda t=1.:PIERRE*t*(.3+.7*g)*np.ones_like(a); p=neuve()      # pierre neuve
    z=lambda x0,x1,y0,y1,f=2.5:pas(x0-f,x0+f,x)*(1-pas(x1-f,x1+f,x))*pas(y0-f,y0+f,y)*(1-pas(y1-f,y1+f,y)); ray=np.hypot(x-396,(y-790)/1.12)
    c=mel(peint(a,VERT,IVOIRE,PIERRE),peint(a,ROUGE*.9,IVOIRE,PIERRE),pas(262,300,ray)); p=mel(p,c,z(84,700,432,926)*fort)                      # festons à fond vert, écoinçons à fond rouge
    for m in (z(20,760,372,432),z(20,72,372,930),z(690,760,372,930)): p=mel(p,peint(a,BLEU,OR,PIERRE,16),m)                                      # bandeau d'inscriptions : or sur bleu
    p=mel(p,bois(a),1-pas(318,324,y))                                                                                                            # poutre et consoles de cèdre
    for y0,y1,c in ((188,250,BLEU),(262,312,ROUGE*.8)): p=mel(p,peint(a,c,OR,BOIS,7),z(4,775,y0,y1)*.85)                                           # deux bandeaux sculptés de la poutre
    n=a.mean(2); p=mel(p,np.clip(a*np.array([4.6,3.1,2.2]),0,.5),flou(((x>250)&(x<552)&(y>640)&(y<1252)&(n<.17))*1.,1.))                             # vantail
    return ecrit(W,'portail-1341',p)
def frise(W): a=lit('cedre-frise.jpg',2); y=np.mgrid[0:a.shape[0],0:a.shape[1]][0]/a.shape[0]; p=bois(a); c=mel(peint(a,BLEU,OR*.8,BOIS),peint(a,ROUGE*.8,OR*.8,BOIS),pas(.53,.56,y)); return ecrit(W,'cedre-1341',mel(p,c,pas(.10,.13,y)*(1-pas(.93,.96,y))*.7))
def rive(W): a=lit('rue-rive.webp',2); y=np.mgrid[0:a.shape[0],0:a.shape[1]][0]/a.shape[0]; n=pas(.012,.05,flou(a.mean(2),3)); return ecrit(W,'rive-1341',mel(BOIS*.10*np.ones_like(a),mel(bois(a),peint(a,BLEU,OR,BOIS),(1-pas(.30,.34,y))*.8),n))
# matières changées ou retirées pour cette vue
T='tex/'; NEUF={'enduit-1341':(T+'chaux-fine.png',(3.1,3.1),(.64,.53,.40),.95,0),'terre-1341':(T+'terrasse.png',(2.4,2.4),(.42,.315,.205),.97,0),'bois-1341':(T+'bois-patine.png',(1.7,.85),(.29,.16,.08),.8,0),'pierre-1341':('assets/img/tex/rue-pierre.webp',(3.2,2.6),(.54,.41,.255),.95,0)}
RETIRE={'panneau','panneau-bois','fer','fer-gris','metal-blanc','noir-peint','gris','bronze'}
CHANGE={'fac-rue':'enduit-1341','enduit':'enduit-1341','acrotere':'enduit-1341','enduit-pale':'enduit-1341','pavage':'terre-1341','marche':'pierre-1341','seuil':'pierre-1341','seuil-face':'pierre-1341','pierre':'pierre-1341','bois-patine':'bois-1341','porte-maison':'bois-1341','volet':'bois-1341','volet-gris':'bois-1341','crepi-rouge':'enduit-1341','vitre':'noir','menuis-blanc':'bois-1341','menuis-bleu':'bois-1341','menuis-brun':'bois-1341','menuis-vert':'bois-1341','reel:enduit':'enduit-1341'}
def en1341(L):
    from materiaux import MAT; MAT.update(NEUF); D={'portail':(T+'portail-1341.png',None,None,.9,0),'auvent':(T+'portail-1341.png',None,None,.85,0),'vantail':(T+'portail-1341.png',None,(.13,.075,.042),.6,.2),'cedreGris':(T+'cedre-1341.png',None,(.24,.135,.075),.85,0),'riveAuvent':(T+'rive-1341.png',None,(.27,.17,.10),.85,0),'cedre':(None,None,(.27,.14,.065),.8,0),'caissons':(MAT['reel:caissons'][0],None,(.24,.12,.055),.8,0),'pierre':(MAT['reel:pierre'][0],None,(.54,.41,.255),.95,0)}
    for k,v in D.items(): MAT['reel:'+k]=v
    R={n:L[n] for n in L}
    for n in ('portail','facade','fontaine','sols','mosquee','en-face'): R[n]=[dict(m,mat=CHANGE.get(m['mat'],m['mat']) if n!='mosquee' else m['mat']) for m in L[n] if m['mat'] not in RETIRE and not(m['mat']=='noir' and n in('en-face','sols'))]
    return R
if __name__=='__main__': W=sys.argv[1]; [f(W) for f in (portail,frise,rive)]
