"""Les personnages : traits, âge, corpulence, peau. Visages imaginaires, composés à partir des données libres de MakeHuman."""
P = {
    'nour': dict(age=25, taille=1.76, muscle=.55, poids=.42, origine=(.66, .16, .18), peau=('young_lightskinned_male_diffuse2', 'young_darkskinned_male_diffuse', .22), asym=5, fasym=.22,
                 traits={'nose/nose-hump': .35, 'nose/nose-scale-vert': .25, 'nose/nose-width1': -.25, 'lr:eyes/eye-scale': .12, 'mouth/mouth-lowerlip-volume': .25, 'chin/chin-prominent': .2, 'head/head-oval': .5, 'lr:cheek/cheek-bones': .3, 'eyebrows/eyebrows-trans': -.15}),
    'gardien': dict(age=43, taille=1.82, muscle=.78, poids=.62, origine=(.52, .34, .14), peau=('middleage_lightskinned_male_diffuse2', 'middleage_darkskinned_male_diffuse', .38), asym=11, fasym=.4,
                    traits={'nose/nose-hump': .5, 'nose/nose-width2': .35, 'nose/nose-width3': .3, 'nose/nose-volume': .3, 'chin/chin-width': .55, 'chin/chin-bones': .4, 'head/head-square': .55, 'forehead/forehead-nubian': .3, 'eyebrows/eyebrows-trans': -.4, 'lr:eyes/eye-height2': -.25, 'neck/neck-scale-horiz': .4}),
    'marchand': dict(age=39, taille=1.71, muscle=.45, poids=.74, origine=(.72, .16, .12), peau=('middleage_lightskinned_male_diffuse2', 'middleage_darkskinned_male_diffuse', .24), asym=23, fasym=.35,
                     traits={'nose/nose-volume': .45, 'nose/nose-point': -.2, 'lr:cheek/cheek-volume': .45, 'head/head-round': .55, 'neck/neck-double': .35, 'mouth/mouth-scale-horiz': .25, 'lr:eyes/eye-bag': .2, 'nose/nose-curve': .3}),
    'maalem': dict(age=52, taille=1.72, muscle=.6, poids=.36, origine=(.6, .24, .16), peau=('middleage_lightskinned_male_diffuse2', 'middleage_darkskinned_male_diffuse', .34), asym=31, fasym=.45,
                   traits={'nose/nose-hump': .7, 'nose/nose-scale-depth': .25, 'lr:cheek/cheek-inner': -.4, 'lr:cheek/cheek-bones': .5, 'head/head-rectangular': .5, 'chin/chin-height': .25, 'lr:eyes/eye-eyefold': -.3, 'mouth/mouth-laugh-lines': .4}),
    'maitre': dict(age=70, taille=1.72, muscle=.4, poids=.38, origine=(.78, .1, .12), peau=('old_lightskinned_male_diffuse2', 'old_darkskinned_male_diffuse', .08), asym=43, fasym=.4,
                   traits={'nose/nose-hump': .55, 'nose/nose-scale-vert': .4, 'nose/nose-point': -.35, 'lr:ears/ear-scale': .3, 'head/head-oval': .4, 'lr:eyes/eye-bag': .35, 'lr:cheek/cheek-inner': -.3, 'forehead/forehead-scale-vert': .25}),
    'nadhir': dict(age=54, taille=1.75, muscle=.5, poids=.6, origine=(.8, .08, .12), peau=('middleage_lightskinned_male_diffuse2', 'middleage_darkskinned_male_diffuse', .12), asym=59, fasym=.3,
                   traits={'nose/nose-hump': .35, 'nose/nose-width1': -.2, 'nose/nose-scale-vert': .35, 'head/head-rectangular': .35, 'mouth/mouth-scale-horiz': -.15, 'mouth/mouth-upperlip-height': -.3, 'lr:eyes/eye-bag': .3, 'eyebrows/eyebrows-angle': .3, 'neck/neck-double': .2}),
    'muwaqqit': dict(age=63, taille=1.77, muscle=.42, poids=.4, origine=(.62, .24, .14), peau=('old_lightskinned_male_diffuse2', 'old_darkskinned_male_diffuse', .3), asym=71, fasym=.4,
                     traits={'nose/nose-hump': .6, 'nose/nose-scale-depth': .35, 'nose/nose-width2': -.15, 'head/head-invertedtriangular': .45, 'lr:cheek/cheek-bones': .55, 'lr:cheek/cheek-volume': -.3, 'forehead/forehead-scale-vert': .4, 'lr:eyes/eye-push1': .3}),
    'eleve1': dict(age=25, taille=1.70, muscle=.42, poids=.42, origine=(.7, .12, .18), peau=('young_lightskinned_male_diffuse3', 'young_darkskinned_male_diffuse', .12), asym=83, fasym=.25,
                   traits={'head/head-age': -.45, 'lr:eyes/eye-scale': .3, 'nose/nose-scale-vert': -.2, 'head/head-round': .3, 'mouth/mouth-scale-horiz': -.1}),
    'eleve2': dict(age=25, taille=1.73, muscle=.45, poids=.36, origine=(.5, .36, .14), peau=('young_lightskinned_male_diffuse2', 'young_darkskinned_male_diffuse', .5), asym=97, fasym=.25,
                   traits={'head/head-age': -.35, 'lr:eyes/eye-scale': .25, 'nose/nose-width3': .3, 'mouth/mouth-lowerlip-volume': .4, 'mouth/mouth-upperlip-volume': .3, 'head/head-oval': .5}),
    'eleve3': dict(age=25, taille=1.68, muscle=.4, poids=.55, origine=(.66, .1, .24), peau=('young_lightskinned_male_diffuse3', 'young_darkskinned_male_diffuse', .25), asym=101, fasym=.25,
                   traits={'head/head-age': -.4, 'lr:cheek/cheek-volume': .35, 'head/head-round': .5, 'nose/nose-point-width': .3, 'lr:eyes/eye-scale': .15}),
}

# ---------------------------------------------------------------- poses (directions dans le repère du personnage) et coupe des vêtements
SOUPLE = {'index': (14, 20, 12), 'middle': (18, 24, 14), 'ring': (22, 28, 16), 'pinky': (26, 30, 18), 'thumb': (6, 10, 8)}
def _bras(c, haut, avant, main, paume, doigts=SOUPLE):
    s = 1 if c == 'l' else -1; f = lambda a: (a[0] * s, a[1], a[2]); return dict(haut=f(haut), avant=f(avant), main=f(main), paume=f(paume), doigts=doigts)
def _main(c, poignet, main, paume, doigts=SOUPLE, coude=(.5, -.75, -.5)):
    """Bras défini par la position du poignet (x vers l'extérieur) ; le coude suit."""
    s = 1 if c == 'l' else -1; f = lambda a: (a[0] * s, a[1], a[2]); return dict(poignet=f(poignet), main=f(main), paume=f(paume), coude=f(coude), doigts=doigts)
import corps as _C
_r = lambda x, y, z: _C.rot((0, 0, 1), z * .0174533) @ _C.rot((0, 1, 0), y * .0174533) @ _C.rot((1, 0, 0), x * .0174533)
DEBOUT = {'thigh_l': _r(-3, 0, -5.5), 'thigh_r': _r(2, 0, 5), 'calf_l': _r(5, 0, 0), 'calf_r': _r(1, 0, 0), 'foot_l': _r(-2, 6, 5), 'foot_r': _r(-3, -6, -5)}
APPUI = {'pelvis': _r(0, 0, 2), 'spine_01': _r(0, 0, -2.5), 'thigh_l': _r(-9, 0, -7.5), 'thigh_r': _r(1, 0, 1.5), 'calf_l': _r(12, 0, 0), 'calf_r': _r(1, 0, 0), 'foot_l': _r(-3, 12, 5), 'foot_r': _r(-2, -8, -3)}
PRISE = {'index': (58, 84, 48), 'middle': (62, 86, 48), 'ring': (66, 86, 48), 'pinky': (68, 86, 48), 'thumb': ((.35, .26, .90, 30), (.80, -.24, .56), (.91, -.39, .12))}
PLAT = {'index': (10, 14, 8), 'middle': (13, 15, 9), 'ring': (17, 17, 11), 'pinky': (22, 20, 12), 'thumb': (2, 6, 8)}          # main ouverte qui présente un petit objet
TIENT = {'index': (34, 44, 22), 'middle': (36, 46, 24), 'ring': (38, 48, 26), 'pinky': (40, 48, 26), 'thumb': (10, 18, 16, 28)}
OUVERTE = {'index': (6, 10, 6), 'middle': (10, 14, 8), 'ring': (14, 18, 10), 'pinky': (18, 20, 12), 'thumb': (2, 4, 4)}


def _tailleur(pen=6, tete=4):
    """Assis en tailleur : cuisses écartées, tibias croisés devant ; dos un peu penché."""
    os_ = {'pelvis': _r(-8, 0, 0), 'spine_01': _r(6, 0, 0), 'spine_02': _r(pen, 0, 0), 'spine_03': _r(pen * .7, 0, 0), 'neck_01': _r(-pen * .5, 0, 0), 'head': _r(tete - pen * .4, 0, 0), 'foot_l': _r(62, 0, 0), 'foot_r': _r(66, 0, 0)}
    return dict(os=os_, jambes={'l': dict(haut=(.74, .16, .65), bas=(-.97, -.17, .12)), 'r': dict(haut=(.77, .14, .62), bas=(-.97, -.12, -.17))})


SOL = dict(raideur=.10, tension=20, cisaille=4, aisselle=.16, bas=.50, ourlet=.26, ourlet_ar=.60, ouverture=.24, geste=58, pose=60)          # robe d'une personne assise : juste ce qu'il faut d'étoffe
LONGUE = dict(raideur=.12, tension=20, cisaille=4, aisselle=.16, bas=.43, ourlet=.055, ouverture=.26)
BLANC = '#E4DED0'


def _p(nom, **k): P[nom].update(k)


_p('maitre', fade=.34, teint=(.97, 1.03, 1.06)); _p('muwaqqit', fade=.30, teint=(.97, 1.02, 1.05)); _p('nadhir', fade=.2)


_p('nour', barbe=dict(couleur='#33241A', longueur=(.009, .014, .008), n=1700, larg=.008), sourcils=dict(couleur='#2A1C13'), cheveux=dict(couleur='#2E2017', n=700, longueur=.009),
   coiffe=dict(genre='calotte', couleur='#E6DECD'), pose={'os': DEBOUT, 'bras': {'l': _bras('l', (.2, -1, .02), (.1, -1, .3), (.04, -1, .3), (-1, -.1, .25)), 'r': _bras('r', (.24, -1, .06), (-.12, -.35, 1), (-.25, -.1, 1), (-.75, .75, .1))}},
   robe=dict(LONGUE, couleur='#40533F', galon='#B8A878'), capuche={}, objet='rouleau')
_p('gardien', barbe=dict(couleur='#2A1E16', longueur=(.011, .021, .010), n=1900, larg=.009, gris=.12), sourcils=dict(couleur='#241911', densite=1.25), cheveux=dict(couleur='#2A1E16', n=500, longueur=.010), iris=(1.5, 1.05, .7),
   coiffe=dict(genre='calotte', couleur='#5A4632', front=.050), pose={'os': APPUI, 'bras': {'l': _bras('l', (.24, -1, -.04), (.12, -1, .22), (.02, -1, .22), (-1, -.1, .2)), 'r': _main('r', (.37, 1.17, .33), (-.05, .12, 1), (-1, 0, 0), PRISE)}},
   robe=dict(LONGUE, couleur='#5F452F', bas=.45, galon='#3A2A1C', patte=.20), capuche=dict(etat='haut', faite=1, demi=.108, jeu=.030, raideur=2.5, bord=40, masse=.35, pose=45, hauteur=.40, tour=.64), objet='baton', cuir='#6E4A2A')
_p('marchand', barbe=dict(couleur='#2C2018', longueur=(.013, .027, .013), n=2000, larg=.0095, gris=.05), sourcils=dict(couleur='#261A12', densite=1.1), cheveux=dict(couleur='#2C2018', n=350, longueur=.009),
   coiffe=dict(genre='turban', couleur='#CDB98F', tours=9, gros=1.0, graine=3), assis=True, pose=dict(_tailleur(3, 2), bras={'l': _main('l', (.33, .265, .17), (.22, -.30, .9), (.05, -1, -.3)), 'r': _bras('r', (.30, -1, .26), (.10, -.05, 1), (.05, .02, 1), (-.45, 1, .05), OUVERTE)}),
   robe=dict(SOL, couleur='#CDB78F', bas=.52, triangles=12000, raies=dict(pas=.116, bandes=[[.0, .19, '#6B4A2E', .92], [.27, .31, '#7C5B38', .85], [.50, .55, '#6B4A2E', .9], [.62, .65, '#7C5B38', .7], [.70, .73, '#7C5B38', .7], [.88, .92, '#7C5B38', .85]]), galon='#5E4128'), capuche=dict(raideur=.07, masse=.5, angles=(35, 70, 110, 145, 175), tire=.10, pose=70))
_p('maalem', barbe=dict(couleur='#33271F', longueur=(.010, .018, .010), n=1900, larg=.0085, gris=.42), sourcils=dict(couleur='#2E231B', gris=.2), cheveux=dict(couleur='#33271F', n=350, longueur=.009, gris=.4),
   coiffe=dict(genre='turban', couleur='#C9B892', tours=8, gros=.88, haut=.054, graine=8), pose={'os': DEBOUT, 'bras': {'l': _main('l', (.19, 1.03, .27), (-.38, .06, 1), (-.10, 1, -.10), PLAT), 'r': _main('r', (.26, .99, .29), (-.08, .02, 1), (-1, .05, 0), PRISE)}},
   robe=dict(LONGUE, couleur='#55666C', manche=-.15, ouverture=.21, ourlet=.16, patte=.16, galon='#3E4A50'), tablier='#6B4A2C', objet='marteau', cuir='#7A5530', avant_bras=.27)
_p('maitre', barbe=dict(couleur=BLANC, longueur=(.022, .085, .022), n=2600, larg=.0105, troncons=3, chute=.9, courbe=.45, lever=42, ombre=.45, fond=.86), sourcils=dict(couleur='#B9B2A6', gris=.6, densite=1.1), cheveux=dict(couleur='#C9C3B6', n=350, longueur=.010), iris=(1.3, 1.05, .85),
   coiffe=dict(genre='turban', couleur='#EFEAE0', tours=12, gros=1.12, haut=.076, graine=5), assis=True, pose=dict(_tailleur(9, 9), bras={'l': _main('l', (.175, .275, .20), (-.22, .30, .93), (-.62, .75, -.15), TIENT), 'r': _main('r', (.175, .275, .20), (-.22, .30, .93), (-.62, .75, -.15), TIENT)}),
   robe=dict(SOL, couleur='#E2DACA', bas=.52, ourlet=.30, ourlet_ar=.56, triangles=12000, galon='#C9BC9E', chemise=None), objet='livre')
_p('nadhir', barbe=dict(couleur='#3E332B', longueur=(.010, .026, .010), n=2000, larg=.009, gris=.34), sourcils=dict(couleur='#33281F', gris=.15), cheveux=dict(couleur='#4A3E35', n=350, longueur=.009, gris=.3), iris=(1.7, 1.3, .8),
   coiffe=dict(genre='turban', couleur='#ECE6DA', tours=11, gros=1.06, haut=.070, graine=12), pose={'os': APPUI, 'bras': {'l': _main('l', (.175, 1.03, .20), (-.50, .22, .84), (-.60, .78, .1), TIENT), 'r': _main('r', (.165, 1.05, .20), (-.50, .16, .84), (-.75, .62, .15), TIENT)}},
   robe=dict(LONGUE, couleur='#D6CAB2', galon='#A8946A'), manteau=dict(couleur='#66503F'), objet='registre', cuir='#8A6A3E')
_p('muwaqqit', barbe=dict(couleur='#6E655C', longueur=(.013, .046, .013), n=2300, larg=.0095, troncons=3, chute=.6, gris=.62, ombre=.7, fond=.7), sourcils=dict(couleur='#574D44', gris=.4), cheveux=dict(couleur='#7A7067', n=350, longueur=.009, gris=.6), iris=(1.5, 1.4, 1.1),
   coiffe=dict(genre='turban', couleur='#E3DCCB', tours=10, gros=.98, haut=.066, graine=21), pose={'os': DEBOUT, 'bras': {'l': _main('l', (.16, 1.16, .27), (-.30, .62, .72), (-.85, .0, -.5), TIENT), 'r': _main('r', (.20, 1.10, .25), (-.42, .42, .80), (-.55, -.35, -.75), SOUPLE)}},
   robe=dict(LONGUE, couleur='#3C4860', galon='#8C7B52'), objet='quart', cuir='#7A5530')
_e = lambda l, r, pen=9, t=10: dict(_tailleur(pen, t), bras={'l': l, 'r': r})
_p('eleve1', sourcils=dict(couleur='#241911'), cheveux=dict(couleur='#241911', n=750, longueur=.012), coiffe=dict(genre='calotte', couleur='#E2D9C6'), assis=True, robe=dict(SOL, couleur='#7F6140', galon='#5E4128', patte=.16), objet='planche',
   pose=_e(_main('l', (.168, .30, .27), (-.30, .55, .78), (-.80, .20, -.55), TIENT), _main('r', (.115, .40, .215), (-.32, -.18, .93), (-.55, -.80, -.1), TIENT), 11, 12))
_p('eleve2', sourcils=dict(couleur='#1C130D', densite=1.1), cheveux=dict(couleur='#1C130D', n=750, longueur=.010), coiffe=dict(genre='calotte', couleur='#D9CDB4', front=.044), assis=True, robe=dict(SOL, couleur='#5E6B52', galon='#3E4636', patte=.16), objet='planche',
   pose=_e(_main('l', (.168, .30, .27), (-.30, .55, .78), (-.80, .20, -.55), TIENT), _main('r', (.168, .30, .27), (-.30, .55, .78), (-.80, .20, -.55), TIENT), 7, 7))
_p('eleve3', sourcils=dict(couleur='#2A1C13'), cheveux=dict(couleur='#33241A', n=750, longueur=.013), coiffe=dict(genre='calotte', couleur='#E9E1D0', front=.050), assis=True, robe=dict(SOL, couleur='#6E5240', galon='#B09A70', patte=.16), objet='planche',
   pose=_e(_main('l', (.168, .30, .27), (-.30, .55, .78), (-.80, .20, -.55), TIENT), _main('r', (.34, .245, .16), (.22, -.28, .9), (.05, -1, -.3)), 8, 9))
P['joueur'] = dict(age=25, taille=1.72, muscle=.48, poids=.42, origine=(.62, .2, .18), peau=('young_lightskinned_male_diffuse3', 'young_darkskinned_male_diffuse', .3), asym=113, fasym=.22,
                   traits={'head/head-age': -.2, 'head/head-oval': .35, 'nose/nose-hump': .2, 'nose/nose-scale-vert': .1, 'lr:eyes/eye-scale': .2, 'mouth/mouth-lowerlip-volume': .3, 'chin/chin-prominent': .15, 'lr:cheek/cheek-bones': .2},
                   barbe=dict(couleur='#2E2119', longueur=(.003, .004, .003), n=0, densite=.35, ombre=.5), sourcils=dict(couleur='#241911'), cheveux=dict(couleur='#261A12', n=750, longueur=.012), coiffe=dict(genre='calotte', couleur='#E9E1D0'),
                   pose={'os': DEBOUT, 'bras': {'l': _bras('l', (.2, -1, .02), (.1, -1, .3), (.04, -1, .3), (-1, -.1, .25)), 'r': _bras('r', (.2, -1, .04), (.08, -1, .3), (.04, -1, .3), (-1, -.1, .25))}}, robe=dict(LONGUE, couleur='#6E5236', galon='#B99A70'), capuche={})
