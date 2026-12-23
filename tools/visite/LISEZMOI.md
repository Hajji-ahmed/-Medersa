# Atelier de la visite 3D

« Marcher dans la médersa » (`visite3d.html`) n'éclaire rien en direct : la lumière du soleil, du ciel et des lanternes est **calculée d'avance** par lancer de rayons (Blender Cycles), rebonds compris, puis enregistrée. Le navigateur n'a plus qu'à l'afficher : l'image est celle d'un rendu photographique et la visite reste légère sur téléphone.

## Refaire la visite après une modification

Il faut Python 3.13 avec `bpy` (Blender 5.x), `numpy`, `scipy`, `pillow`, `opencv-python-headless`, `mapbox_earcut`, `embreex`, `xatlas` et `pyoidn`, plus Node.js avec Playwright pour la première et la dernière étape.

```bash
python3 -m http.server 8765 &                              # à la racine du dépôt
python tools/visite/atelier.py travail                     # dossier de travail, images déjà en ligne
node   tools/visite/exporter.js travail                    # cour, salle et portail modélisés en JavaScript d'après les photos
python tools/visite/details.py travail                     # met au net les images vues de près, fabrique le laiton, le fond du bassin et le grain des enduits
python tools/visite/cuire.py travail preparer              # garde ce qui se voit, déplie les surfaces (1 min)
python tools/visite/cuire.py travail cuire 48 32           # calcule la lumière (40 min sur 4 cœurs ; « 4 4 » pour un essai de 4 min)
python tools/visite/pano.py travail 8192 36                # horizon à 360° vu de la terrasse
python tools/visite/paquet.py travail                      # débruite, compresse, écrit assets/visite/
node   tools/visite/exposer.js                             # règle l'exposition de chaque endroit, dans huit directions
python tools/visite/tour360.py travail terrasse 6144 28    # image à 360° de la terrasse pour visite.html
python tools/visite/restitution.py travail                 # portail repeint tel qu'il a pu être vers 1341
python tools/visite/tour360.py travail parvis-1341 6144 28 # puis son image à 360°
```

## Refaire les décors du jeu

`web.html` reprend les lieux de la visite, ramenés à 1341 par `jeu.py`, en quatre décors : `rue`, `cour` (avec la salle de prière), `etages` (la nuit, avec la chambre d'Idriss) et `terrasse`. Chacun a son dossier de travail, préparé comme celui de la visite (`atelier.py`, `exporter.js`, `details.py`), et ses fichiers dans `assets/jeu/`. La variable `JEU` dit ce que l'on calcule :

```bash
JEU=rue      python tools/visite/cuire.py travail-rue preparer
JEU=rue      python tools/visite/cuire.py travail-rue cuire 48 32          # 6 min sur 4 cœurs
JEU=rue      python tools/visite/paquet.py travail-rue cartes bois decor   # écrit assets/jeu/rue/
JEU=terrasse python tools/visite/cuire.py travail-terrasse preparer
JEU=terrasse python tools/visite/cuire.py travail-terrasse cuire 48 32     # 4 min
JEU=terrasse python tools/visite/paquet.py travail-terrasse cartes bois decor
JEU=cour     python tools/visite/cuire.py travail-cour preparer
JEU=cour     python tools/visite/cuire.py travail-cour cuire 48 32         # 23 min
JEU=cour     python tools/visite/paquet.py travail-cour cartes bois decor
JEU=etages   python tools/visite/cuire.py travail-etages preparer
JEU=etages   python tools/visite/cuire.py travail-etages cuire 48 32       # 20 min
JEU=etages   python tools/visite/paquet.py travail-etages cartes bois decor
node tools/visite/exposer-jeu.js                                           # exposition de la cour, de la salle, des étages et de la chambre
JEU=horizon  python tools/visite/pano.py travail-horizon 8192 36           # Salé et l'autre rive vers 1341
JEU=horizon  python tools/visite/paquet.py travail-horizon horizon         # écrit assets/jeu/horizon-*.webp
```

Empaqueter toujours `cartes`, `bois` et `decor` ensemble après un nouveau `preparer` : la lumière ne va qu'avec la géométrie dépliée en même temps qu'elle. Un décor contient deux scènes quand on passe de l'une à l'autre à pied : la cour et la salle de prière, le couloir et la chambre.

Les personnages (atelier : `tools/personnages/`) ne sont pas dans ces calculs : le jeu leur donne le jour capté sur place dans le décor et, dehors, le même soleil et une ombre au sol (`assets/js/monde3d.js`). La lueur de la bougie que porte le joueur la nuit s'ajoute en direct (`assets/js/decor3d.js`). Si le soleil de `rendu.py` change, reporter sa direction dans `soleil`, au début de `monde3d.js`.

## Qui fait quoi

| Fichier | Rôle |
|---|---|
| `exporter.js`, `medersa-reelle.js`, `outils3d.js` | cour, salle de prière, portail et portes de cellules : architecture modélisée en JavaScript d'après les photos et le plan de 1921, puis exportée vers l'atelier |
| `bati.py` | bibliothèque de construction : murs percés, poutres, tuiles, arcs, lanternes |
| `rue.py` | façade, fontaine, rue en pente, escalier et portail de la Grande Mosquée, maisons d'en face |
| `etages.py` | escaliers, couloir, cellule, galerie de bois, puits de lumière, terrasse |
| `objets.py` | lustre de laiton ajouré, veilleuse, vasque et fontaine, mesurés sur les photos ; stèle inscrite de la galerie, tirée de sa photo |
| `ville.py` | maisons voisines, médina, Bou Regreg, Rabat |
| `jeu.py` | décor du jeu : ce qui change en 1341 (rien de moderne, terre battue, portes cloutées, cour ouverte, boutique du marchand, établi du maâlem, nattes et livres de la salle, lanternes à chandelle, chambre d'Idriss, objets de la terrasse, Salé dans ses remparts et l'autre rive) |
| `materiaux.py` | matières : image, taille réelle, clarté mesurée sur les photos |
| `matieres.py` | fabrication des images. La plupart partent de photos redressées qui ne sont pas dans le dépôt (voir `docs/CREDITS_PHOTOS.md`) ; leurs résultats sont gardés dans `assets/visite/`. `mosquee` fait deux images : le mur du portail, tiré de la photo, et le vantail, dessiné par calcul aux mesures de la photo. Ordre à suivre : `facade`, puis `details.py … facade`, puis `enduit` ; `pierre-usee`, puis `dalles` |
| `assemblage.py` | agrandit un petit échantillon de vrai mur sans répétition visible ; taches, coulures et trous des vieux enduits |
| `details.py` | images vues de près : stèle inscrite (photo redressée d'après ses quatre coins), pan de façade caché par la fontaine (cible `facade`, seulement sur demande), encadrement sculpté des portes, stucs de la galerie et de la salle, tapis de zellige, laiton ciselé, fond du bassin et marbre de la vasque, grain des enduits |
| `rendu.py` | soleil, ciel, lanternes, aperçus |
| `cuire.py`, `paquet.py` | calcul de la lumière, puis fichiers chargés par la visite. Les cartes de lumière (`lum-*.webp`) sont grises : clarté en haut, teinte réduite en bas ; en couleurs, la compression tachait les murs des pièces sombres |
| `exposer.js` | exposition selon l'endroit et la direction du regard, comme le posemètre d'un appareil photo (`assets/visite/expo.json`) |
| `exposer-jeu.js` | la même chose pour les intérieurs du jeu (`assets/jeu/cour/expo.json`, `assets/jeu/etages/expo.json`) |
| `pano.py`, `ciel.py` | horizon et ciel (mêmes formules que dans `assets/js/decor3d.js`) |
| `tour360.py`, `restitution.py` | images à 360° de la visite en photos : terrasse, parvis vers 1341 |

Tout est en mètres, dans le repère de la visite : x vers l'est, y vers le haut, z vers le sud, origine au centre du bassin.

## Ce qui est relevé, ce qui est restitué

La cour, la salle de prière, la façade, la fontaine, le portail et l'escalier de la mosquée et la place sont **mesurés sur des photos**. L'intérieur des étages suit les photos des cellules et de la galerie, mais leur plan exact n'est pas publié. Les maisons voisines, la médina, le fleuve et Rabat sont une **restitution** placée d'après la carte.
