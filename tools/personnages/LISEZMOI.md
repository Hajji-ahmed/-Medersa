# Atelier des personnages du jeu

Les habitants de la médersa (`web.html`) sont préparés d'avance puis affichés et animés par `assets/js/gens3d.js`. Tous les visages sont **imaginaires** : ils sont composés par calcul et ne reproduisent aucune personne réelle.

## Sources

| Source | Sert à | Où la mettre | Licence |
|---|---|---|---|
| [makehumancommunity/mpfb2](https://github.com/makehumancommunity/mpfb2), dossier `src/mpfb/data` | corps de base, déformations du visage et du corps, squelette | `<travail>/sources/mpfb2/` ou variable `MPFB` | CC0 |
| [makehumancommunity/makehuman](https://github.com/makehumancommunity/makehuman), dossier `makehuman/data/eyes` | yeux | `<travail>/sources/makehuman/` ou variable `MAKEHUMAN` | CC0 |
| paquet Ubuntu `makehuman-data` 1.1.1, images `skins/textures/*_male_*` | photographies de peau | `<travail>/sources/peaux/` ou variable `PEAUX` | domaine public |

Tout le reste est fabriqué ici : vêtements, barbes, sourcils, cils, cheveux, dents, coiffes, babouches et objets.

## Refaire les personnages

Il faut Python 3.13 avec `bpy` (Blender 5.x), `numpy`, `scipy`, `pillow` et `opencv-python-headless`, plus Node.js avec Playwright pour les images fixes.

```bash
python tools/personnages/atelier.py travail-gens              # tout refaire et copier dans assets/gens/ (environ 10 min sur 4 cœurs)
python tools/personnages/atelier.py travail-gens gardien      # un seul personnage
python3 -m http.server 8765 &                                 # à la racine du dépôt, pour les images fixes
node   tools/personnages/portraits.js travail-gens            # portraits des dialogues
node   tools/personnages/portraits.js travail-gens ecrits     # planchette de l'élève, pages du livre
python tools/personnages/portraits.py travail-gens            # les finit et les range dans assets/gens/
```

Une étoffe déjà simulée n'est pas recalculée : effacer `travail-gens/sim-<nom>*.npz` après avoir changé la coupe, la pose ou la corpulence. Pour regarder un personnage de près : `tools/personnages/banc.html?n=gardien`.

## Qui fait quoi

| Fichier | Rôle |
|---|---|
| `gens.py` | les personnages : âge, taille, traits, peau, barbe, pose, coupe des vêtements, objets. **C'est le seul fichier à modifier pour changer quelqu'un** |
| `corps.py` | corps et visage à partir des données de MakeHuman, squelette, poses des bras et des doigts |
| `peau.py` | couleur et relief de la peau (1024²) : photographies mêlées selon le teint, joues rasées, racine de la barbe et des sourcils |
| `tete.py` | tête, mains, pieds, yeux, dents, expressions ; barbe, sourcils, cils et cheveux en mèches |
| `etoffe.py` | robe coupée à plat puis tombée sur le corps par simulation (Blender) |
| `capuche.py`, `manteau.py` | capuche et selham, simulés par-dessus la robe |
| `coiffe.py` | calotte de coton et turban enroulé, mesurés sur le crâne |
| `finitions.py`, `objets.py` | ourlets, galon, boutons de passementerie, babouches ; rouleau, bâton, livre, registre, outils, quart de cercle, planchettes, tablier |
| `trames.py`, `ecrits.html` | trame de l'étoffe ; textes en arabe de la planchette et du livre (police Amiri) |
| `assembler.py`, `paquet.py` | réunit le tout, calcule l'ombre propre et écrit `assets/gens/<nom>.bin.gz` |
| `vue.py` | aperçu des têtes dans Blender |
| `banc.html`, `portraits.js`, `portraits.py` | aperçu dans le navigateur, portraits des dialogues |

## Dans le jeu

`assets/js/gens3d.js` lit ces fichiers, règle les matières (peau, œil, poil, laine) et anime : respiration, regard, clignement, bouche au rythme de la voix, gestes des mains, tête qui se tourne vers le joueur. `assets/js/monde3d.js` place chacun (`PRESENTS`, `npc`), capte la lumière du lieu à hauteur de visage et la lui donne. Un lieu n'attend que ses propres personnages ; ceux du lieu suivant arrivent pendant la visite.

## Vêtements : ce que l'on sait, ce que l'on suppose

Les coupes suivent l'habit marocain traditionnel : djellaba à capuche, qamis, selham, turban, calotte, babouches. Aucune image d'un habitant de Salé vers 1341 n'est connue ; formes et couleurs sont une **restitution** à faire relire, comme les autres contenus historiques.
