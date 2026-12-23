# Matières : carte (fichier), mètres par répétition (None : coordonnées déjà calées sur l'image), réflectance moyenne visée (linéaire), rugosité, brillance
T='tex/'; P='assets/img/tex/'
MAT={
 'fac-rue':(T+'fac-rue.png',None,(.50,.385,.275),.95,0),'enduit':(T+'enduit.png',(5.12,5.12),(.50,.385,.275),.95,0),'enduit-pale':(T+'enduit.png',(5.12,5.12),(.62,.56,.47),.95,0),
 'acrotere':(T+'acrotere.png',(2.4,2.4),(.47,.39,.30),.97,0),'bois-patine':(T+'bois-patine.png',(1.7,.85),(.155,.105,.068),.85,0),'pierre':(P+'rue-pierre.webp',(3.2,2.6),(.43,.31,.185),.95,0),
 'pierre-ocre':(T+'enduit.png',(5.12,5.12),(.47,.315,.145),.95,0),'rue-fontaine':(P+'rue-fontaine.webp',None,(.44,.295,.14),.95,0),'marche':(T+'pierre-usee.png',(2.6,2.6),(.27,.235,.195),.92,0),
 'pavage':(T+'pavage.png',None,None,.9,0),'marche-mosq':(T+'dalles.png',(5.12,2.56),(.37,.255,.185),.92,0),'mosq-porte':(T+'mosq-porte.png',None,(.46,.32,.165),.95,0),'mosq-vantail':(T+'mosq-vantail.png',None,(.112,.050,.030),.7,.1),'clou':(None,None,(.40,.38,.34),.4,.5),'pierre-mosq':(P+'rue-pierre.webp',(3.2,2.6),(.46,.315,.16),.95,0),
 'seuil-mosq':(T+'pierre-usee.png',(2.6,2.6),(.55,.475,.365),.9,0),'seuil':(T+'pierre-usee.png',(2.6,2.6),(.215,.20,.18),.92,0),'seuil-face':(T+'acrotere.png',(1.5,1.5),(.42,.35,.25),.95,0),
 'marbre':(T+'pierre-usee.png',(2.6,2.6),(.66,.64,.58),.4,.5),'chaux-blanche':(T+'chaux-fine.png',(3.1,3.1),(.76,.745,.71),.95,0),'creme':(T+'chaux-fine.png',(3.1,3.1),(.72,.62,.45),.95,0),'chaux':(T+'chaux.png',(4.76,4.76),(.66,.615,.54),.95,0),
 'terrasse':(T+'terrasse.png',(3.6,3.6),None,.93,0),'terre-claire':(T+'terrasse.png',(2,2),(.40,.33,.25),.95,0),'mousse':(T+'acrotere.png',(2.4,2.4),(.085,.090,.045),.97,0),'crepi-rouge':(T+'crepi-rouge.png',(.95,.46),None,.97,0),
 'porte-maison':(T+'porte-maison.png',None,None,.6,.3),'volet':(T+'volet.png',None,None,.7,0),'volet-gris':(T+'volet-gris.png',None,None,.75,0),'minaret':(T+'minaret.png',None,(.53,.345,.15),.95,0),'pierre-min':(P+'rue-pierre.webp',(3.2,2.6),(.54,.35,.155),.95,0),
 'panneau':(P+'rue-panneau.webp',None,(.62,.60,.56),.4,.3),'ocre-etage':(T+'ocre-etage.png',(2.4,1.46),(.52,.375,.195),.95,0),
 'cadre-stuc':(T+'cadre-stuc.png',None,(.62,.53,.40),.95,0),'stuc-uni':(T+'chaux-fine.png',(1.3,1.3),(.62,.53,.40),.95,0),
 'brique':('tex/js-bej.png',(.62,.62),(.22,.125,.072),.75,.1),'bejmat':(T+'bejmat.png',(1.24,1.24),(.225,.135,.080),.8,.1),'plancher':(T+'bois-patine.png',(2.4,.62),(.15,.105,.07),.7,.1),'natte':(T+'natte.png',(1.1,1.1),None,.95,0),'hanbel':(T+'hanbel.png',None,None,.98,0),'toile':(T+'chaux-fine.png',(1,1),(.55,.49,.38),.98,0),'lin':(None,None,(.62,.57,.47),.98,0),
 'mur-ville':(T+'chaux-fine.png',(3.1,3.1),(.72,.705,.67),.95,0),'toit-ville':(T+'terrasse.png',(3.6,3.6),(.43,.40,.36),.95,0),'ruelle':(T+'terrasse.png',(4,4),(.24,.20,.17),.95,0),'hassan':(P+'rue-pierre.webp',(9,7.3),(.47,.26,.14),.95,0),
 'toit-pale':(T+'toit-pale.png',(1.2,1.5),(.50,.45,.36),.95,0),
 # sans image : couleur seule (les tuiles portent leur teinte par sommet)
 'tuile':(None,None,(1,1,1),.32,.7),'tuile-pale':(None,None,(1,1,1),.95,0),'faitage':(None,None,(.68,.65,.57),.95,0),'faitage-vert':(None,None,(.07,.135,.065),.4,.5),'tuile-rouge':(None,None,(.27,.085,.045),.8,0),'gris':(None,None,(.16,.155,.15),.9,0),
 'vitre':(None,None,(.018,.022,.024),.05,1.),'menuis-brun':(None,None,(.15,.085,.05),.6,.1),'menuis-vert':(None,None,(.055,.13,.09),.6,.1),'menuis-bleu':(None,None,(.09,.17,.27),.6,.1),'menuis-blanc':(None,None,(.60,.59,.56),.6,.1),
 'noir':(None,None,(.012,.011,.010),.95,0),'noir-peint':(None,None,(.045,.046,.052),.6,.2),'fer':(None,None,(.05,.045,.042),.6,.3),'fer-gris':(None,None,(.30,.31,.32),.5,.3),'metal-blanc':(None,None,(.70,.71,.72),.4,.4),
 'bronze':(None,None,(.33,.22,.085),.35,.8),'cuivre':(None,None,(.17,.15,.105),.4,.6),'papier':(None,None,(.62,.54,.40),.9,0),'cuir-rouge':(None,None,(.115,.030,.020),.55,.2),'cuir-brun':(None,None,(.105,.056,.028),.55,.2),'cuir-vert':(None,None,(.030,.060,.040),.55,.2),'ceramique':(None,None,(.050,.125,.075),.2,.8),'terre-cuite':(None,None,(.33,.135,.065),.85,0),'roseau':(None,None,(.42,.29,.13),.7,0),'flamme':(None,None,(1,.6,.25),.9,0),'acier-blanc':(None,None,(.74,.75,.75),.45,.3),'verre':(None,None,(.8,.85,.85),.1,1),
 'stele':(T+'stele.png',None,None,.78,0),'laiton':(T+'laiton.png',(.16,.16),(.34,.25,.10),.26,.9),'laiton-uni':(None,None,(.57,.43,.185),.20,.9),'laiton-vieux':(T+'laiton.png',(.16,.16),(.135,.115,.075),.4,.6),'patine':(None,None,(.12,.105,.075),.4,.6),'dorure':(None,None,(.62,.41,.135),.28,.9),
 'verre-lanterne':(None,None,(.25,.26,.225),.12,.8),'marbre-vasque':(T+'marbre-vasque.png',(1.2,.6),(.62,.595,.53),.25,.6),'bassin-fond':(T+'bassin-fond.png',None,None,.3,.8),
 'terre':(T+'terre-battue.png',(2.56,2.56),(.355,.262,.172),.97,0),'vannerie':(T+'natte.png',(.42,.42),(.40,.28,.13),.9,0),'bois-clair':(T+'bois-patine.png',(1.7,.85),(.235,.155,.092),.8,0),'fruit':(None,None,(1,1,1),.6,0),
 'peint':(None,None,(1,1,1),.6,.1),'tissu':(None,None,(1,1,1),.95,0),'feuille':(None,None,(1,1,1),.7,.1),'tronc':(None,None,(.16,.12,.085),.95,0),'plaine':(None,None,(.24,.22,.15),.95,0),'eau':(None,None,(.045,.10,.12),.12,1),'panneau-bois':(None,None,(.085,.025,.022),.6,.2),
}
# matières venues de medersa-reelle.js : réflectances moyennes visées, d'après les photos (nom sans préfixe : cible, rugosité, brillance)
ST=(.60,.55,.465); CB=(.085,.070,.058)
REEL={'nord':(ST,),'sud':(ST,),'long':(ST,),'flanc':(ST,),'stuc':((.62,.565,.475),),'gradins':((.58,.53,.445),),'porche':((.52,.45,.355),),'etoile':((.57,.50,.395),),'etoile2':((.54,.47,.37),),'mihrab':((.53,.455,.35),),'colonnette':((.50,.43,.32),),
 'galerie':((.50,.415,.315),),'galerie2':((.55,.48,.38),),'platre':((.70,.675,.62),),'filet':((.45,.37,.28),),'cadre':((.62,.535,.415),),'chapiteau':((.60,.55,.46),.8,.2),'volute':((.55,.50,.42),),'torsade':((.42,.37,.29),),
 'cedre':((.072,.054,.041),),'cedre-nord':(CB,),'cedre-long':(CB,),'cedre-sud':(CB,),'fond-long':((.03,.024,.02),),'fond-nord':((.03,.024,.02),),'fond-sud':((.03,.024,.02),),'planche':((.06,.045,.034),),'cedreGris':((.115,.100,.085),),'rivecedre':((.085,.068,.054),),'auvent':((.135,.120,.105),),'riveAuvent':((.17,.15,.13),),'caissons':((.060,.044,.033),),
 'col-losanges':((.27,.265,.245),.22,1),'col-pastilles':((.235,.235,.215),.22,1),'col-carreaux':((.215,.245,.235),.22,1),'col-semis':((.25,.26,.245),.22,1),'couronne':((.22,.225,.215),.25,1),'anneaux':((.22,.225,.215),.25,1),'rive':((.20,.205,.195),.25,1),'lambris':((.235,.235,.22),.22,1),
 'damier':((.245,.23,.205),.34,.8),'sol':((.245,.23,.205),.34,.8),'tapis':((.235,.245,.215),.32,.8),'vasque':((.62,.595,.53),.25,.8),'margelle':((.52,.48,.40),.4,.5),'portail':((.47,.355,.23),),'pierre':((.43,.31,.185),),'enduit':((.50,.385,.275),),'vantail':((.050,.036,.030),.6,.3),'tuile':(None,.32,.7),'toiture':((.06,.10,.055),.5,.3)}
AUTRES={'bej':((.23,.125,.07),.7,.1),'bronze':((.33,.22,.085),.35,.8),'gold':((.50,.33,.11),.3,.9),'iron':((.045,.04,.037),.5,.4),'cedar':((.09,.058,.036),.7,.1),'cedarD':((.055,.036,.024),.7,.1),'ceilPhoto':((.10,.072,.052),.8,0),'door':((.075,.044,.030),.6,.25),'marble':((.66,.64,.58),.3,.8)}
SPECIAL={'reel:eau','reel:eauv','reel:gerbe','reel:laiton','reel:verre'}   # eau, jet, lustre, veilleuse : traités à part
def ajoute_reelle(d):
    for n,m in d['mats'].items():
        c=REEL.get(n[5:]) if n.startswith('reel:') else AUTRES.get(n)
        if n in SPECIAL: MAT[n]=(None,None,tuple(m['couleur']),m['rug'],1); continue
        if c is None: print('matière sans cible',n); c=(tuple(m['couleur']),)
        if n=='reel:tuile': MAT[n]=(None,None,(1,1,1),.32,.7); continue
        MAT[n]=(m['carte'],None,c[0],c[1] if len(c)>1 else m['rug'],c[2] if len(c)>2 else 0)
    for n,f in (('galerie','galerie'),('galerie2','galerie'),('etoile','etoile'),('etoile2','etoile'),('flanc','etoile'),('tapis','tapis')): MAT['reel:'+n]=(T+f+'.png',)+MAT['reel:'+n][1:] if 'reel:'+n in MAT else None      # images mises au net (details.py)
    MAT['lambris']=(MAT['reel:lambris'][0],REP_LAMBRIS,(.235,.235,.22),.22,1)
REP_LAMBRIS=(.338,.338)
