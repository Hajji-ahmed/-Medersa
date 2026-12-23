# Talib 1341 — les sept feuillets de la médersa

**Maquette interactive** préparée pour l’**AMI Gamification Lab** (Ministère de la Jeunesse, de la Culture et des Sports · CDG · CDG Invest · SMIT), **Domaine B : solutions spécifiques aux sites culturels**, site **Médersa Mérinide de Salé**.

Le visiteur incarne un jeune étudiant (*talib*) arrivé à la médersa en 1341. Guidé par Idriss, un compagnon IA, il parcourt 7 étapes du monument et retrouve à chacune un feuillet perdu du « Risala » du maître. Les 7 feuillets réunis lui valent son **Ijaza**, le certificat que les maîtres remettaient à leurs élèves.

La solution existe en **deux versions** qui partagent le récit, les contenus validés et les badges :

- **Version mobile** (`app.html`), pour la **visite sur site** : étapes géolocalisées, Lentille du temps en réalité augmentée, hors ligne.
- **Version Web** (`web.html`), pour jouer **à distance** (avant la visite, en classe, depuis l’étranger) : un jeu d’exploration **en 3D, à la première personne**, dans une restitution réaliste de la médersa de 1341 (lumière du soleil, ombres, zellige, stuc, cèdre). On y **apprend l’histoire réelle** du lieu : une chronique de 13 dates, de la Grande Mosquée (1028) à la restauration de 2005, racontée par les habitants. Un mode 2D léger reste disponible.

Une **visite virtuelle 3D** (`visite.html`) les complète : six lieux de la médersa à 360°, du parvis à la terrasse, avec points d’information lus à voix haute, visite guidée et « Remonter le temps » devant le portail. Elle s’adresse aussi aux visiteurs pour qui les étages et la terrasse restent difficiles d’accès. Le brainstorming qui a conduit à ce choix est dans [`docs/VISITE_VIRTUELLE.md`](docs/VISITE_VIRTUELLE.md).

La version mobile, la version Web et la visite 3D sont **trilingues — français, arabe et anglais** : le visiteur choisit sa langue dès l’écran d’accueil (puis à tout moment dans l’en-tête ou les réglages). L’arabe s’affiche de droite à gauche avec des polices dédiées, et Idriss comprend les questions posées dans les trois langues.

![Le même écran en français, en arabe et en anglais](docs/captures/planche-langues.png)

La version Web se termine par un **code de passage** ; saisi sur place dans la version mobile, il débloque le badge « Voyageur du temps », ce qui permet de mesurer les visites générées par le jeu en ligne.

![Six écrans de la version mobile](docs/captures/planche-maquette.png)

![Version Web en 3D : la cour de la médersa](docs/captures/jeu3d-03-cour.jpg)

![Marcher dans la médersa : parvis, cour, salle de prière, galerie, chambre, terrasse](docs/captures/visite3d-planche.jpg)

## Ouvrir la maquette

Aucune installation, aucune dépendance : ce sont des pages web statiques.

| Page | Contenu |
|------|---------|
| [`index.html`](index.html) | Présentation : le jeu (versions Web et mobile), la visite virtuelle 3D et l’assistante IA Idriss (qu’on peut interroger directement sur la page), avec la maquette jouable dans un cadre de téléphone |
| [`app.html`](app.html) | Version mobile : l’application de visite sur site (à ouvrir sur téléphone ou en vue mobile) |
| [`web.html`](web.html) | Version Web : le jeu d’exploration en 3D à distance (`web.html?mode=2d` pour la version 2D) |
| [`visite.html`](visite.html) | Visite en photos : chaque lieu dans une vraie photo ; la terrasse et le portail en 1341 en images à 360° (ordinateur, tablette ou téléphone ; navigateur compatible WebGL) |
| [`visite3d.html`](visite3d.html) | **Marcher dans la médersa** : visite 3D libre à la première personne ; rez-de-chaussée d’après le plan de 1921 ([`docs/plan-medersa-sale-1921.jpg`](docs/plan-medersa-sale-1921.jpg), domaine public), décors relevés sur les photos réelles et **lumière calculée d’avance** par lancer de rayons (rue en pente, portail et fontaine, parvis de la Grande Mosquée, cour sous verrière, salle de prière, escaliers, couloir et chambres, galerie de bois, toit-terrasse avec vue sur Salé, le Bou Regreg et Rabat) |
| [`dashboard.html`](dashboard.html) | La console du site pour les gestionnaires (données simulées ; elle n’est plus présentée sur la page d’accueil) |

Double-cliquer sur `index.html` suffit. Pour tester l’installation sur téléphone et le **mode hors ligne**, servir le dossier en HTTP :

```bash
python3 -m http.server 8000
```

puis ouvrir `http://localhost:8000` (ou l’adresse de l’ordinateur sur le réseau local depuis un téléphone). Le dépôt est prêt pour GitHub Pages (fichier `.nojekyll`).

## Ce que montre la maquette

| Expérience attendue (Domaine B) | Dans la maquette |
|---|---|
| Expériences immersives | **Lentille du temps** (RA) : un curseur révèle le portail tel qu’en 1341 (restitution hypothétique) ; panorama commenté depuis la terrasse |
| Parcours gamifiés | 7 étapes, points, rangs (Visiteur curieux → Talib → Copiste → Lettré de Salé), 7 badges, Ijaza finale |
| Découverte géolocalisée | Plan des étapes, déclenchement à proximité (simulé), mode à distance |
| Photos réelles | « La médersa en vrai » : à chaque étape, les vraies photos du lieu (Wikimedia Commons, licences libres, auteurs cités), en plein écran |
| Storytelling culturel | Récit d’Idriss par étape, lecture à voix haute (synthèse vocale du navigateur) |
| Solutions éducatives gamifiées | Puzzle du maâlem (zellige), frise chronologique, cherche-et-trouve, défi du maître (quiz) |
| Agent conversationnel IA | **Idriss** : réponses issues d’un corpus vérifié, fiche source affichée, refus explicite hors corpus |

Les quatre principes directeurs de l’AMI :

- **Intégration** : module décrit par un manifeste ([`docs/touraty-module.json`](docs/touraty-module.json)), contenus séparés du code ([`assets/js/content.js`](assets/js/content.js)), événements anonymes au format xAPI (visibles en direct sous le téléphone de `index.html` et dans *Réglages* de l’app).
- **Sécurité et confidentialité** : aucun compte, progression stockée sur l’appareil, consentements explicites, aucune donnée personnelle transmise.
- **Accessibilité** : application web installable (PWA), hors ligne, texte agrandi, animations réduites, audio, mode sans caméra, contrastes vérifiés.
- **Expérience utilisateur** : profils (explorateur, famille, classe), retours immédiats, indices, aucune impasse.

Le texte de la **note méthodologique** (partie C du dossier, 40 points de la grille) est amorcé dans [`docs/NOTE_METHODOLOGIQUE.md`](docs/NOTE_METHODOLOGIQUE.md). Les captures haute définition pour le PDF sont dans [`docs/captures/`](docs/captures/).

## La version Web en détail

Le joueur marche dans la médersa telle qu’elle pouvait être en 1341 : la rue et le portail, la cour et ses galeries, la salle de prière, les étages la nuit, une cellule éclairée à la bougie, la terrasse en plein jour. Le rendu se fait dans le navigateur (three.js). **La rue et la terrasse sont celles de « Marcher dans la médersa »** : mêmes murs, mêmes portails, mêmes toits, avec la même lumière calculée d’avance, mais ramenés à 1341 : rue de terre battue, échoppe du marchand, cour à ciel ouvert, ni câbles, ni panneaux, ni citernes ; au loin, Salé dans ses remparts, le fleuve, la tour Hassan et la kasbah. **Les autres décors sont relevés sur les vraies photos de la médersa** : façades de la cour, porche, mur du mihrab, portail, auvent et fontaine sont des photos redressées et mises à l’échelle en mètres, posées sur une architecture en volume (arcs festonnés, consoles, linteaux de cèdre, modillons, chapiteaux) ; colonnes, lambris, sol usé et bassin reprennent les mosaïques photographiées. Les personnages ont un visage modelé, une barbe, un turban ou une calotte et une djellaba à plis ; leurs portraits apparaissent dans les dialogues. Cela reste une **restitution hypothétique** de 1341 (cour à ciel ouvert, sans la verrière actuelle). La cour et la salle de prière suivent le même plan que « Marcher dans la médersa » (plan de 1921 : patio de 5,2 × 8,7 m, colonnes rondes de zellige, sol en damier, tapis de zellige carré et vasque ronde, entrée et escalier à l’angle sud-ouest, salle de prière à trois nefs et mihrab central) ; les étages suivent les photos des cellules. L’échoppe, les objets, les jardins et la rive de Rabat en 1341 sont une évocation.

| Lieu | Ce qu’on y fait | Interaction |
|---|---|---|
| Le parvis | Rencontrer Idriss, le gardien du portail et le marchand du souk, observer la Grande Mosquée | Dialogues à choix |
| Le portail | Lentille du temps : la lentille suit la souris et révèle le portail de 1341 | Souris ou flèches |
| La cour | Trouver les quatre arts (zellige, plâtre, cèdre, eau) dans le décor | Cherche-et-trouve dans la scène |
| Les colonnes | Atelier du maâlem : reposer chaque carreau, dans le bon sens | Glisser-déposer + rotation |
| La galerie nord-ouest | Plaque de fondation : construire la frise chronologique | Glisser-déposer, vérification |
| La cour, galerie ouest | Le nadhir explique les biens habous et les premières médersas | Dialogue à choix |
| La salle de prière | Le maître évoque l’année 1340, puis pose ses 5 questions | Dialogue-quiz à choix |
| Les étages, la nuit | Entrer dans la cellule d’Idriss : seule la bougie éclaire (natte, écritoire, feuillet) | Exploration en 3D |
| La terrasse | Le muwaqqit raconte la tour de Rabat ; viser les repères du paysage avec l’astrolabe | Dialogue, viseur à faire glisser |

Contrôles en 3D : ZQSD / WASD ou flèches pour marcher, glisser la souris ou le doigt pour regarder, clic sur le sol pour y aller, clic ou E sur un personnage ou un objet pour agir, J journal, M carte (voyage rapide), N demander à Idriss, Échap menu. En 2D : ← → ou Q / D, E. **Sur téléphone et tablette**, aucune touche n’est affichée : glisser le doigt pour regarder, toucher le sol pour avancer, toucher une personne, un objet ou son étiquette pour agir ; dialogues, mini-jeux et récompenses s’adaptent à un écran bas. La progression est sauvegardée sur l’appareil. Sons d’ambiance et pas générés par le navigateur (aucun fichier audio).

### Parler avec les personnages

Les personnages ont un **visage, une peau, une barbe et des vêtements réalistes**. Ils sont **animés** : la bouche suit les mots de la réplique, les yeux regardent le joueur et clignent, la tête se tourne, les mains accompagnent la parole ; les autres respirent, regardent autour d’eux et écoutent. Les visages sont imaginaires : aucun ne reproduit une personne réelle. Les dialogues se font **à la voix** : chaque personnage dit ses répliques (synthèse vocale du navigateur, avec un timbre propre à chacun : le maître grave et posé, le marchand vif…), puis le dialogue avance tout seul. Pour répondre, on touche **« Répondre à voix haute »** et l’on dit sa réponse (ou son numéro) ; le jeu la reconnaît parmi les choix et continue d’écouter aux questions suivantes. On peut aussi poser ses questions à Idriss à voix haute (touche N, bouton micro), et il répond oralement. Les sous-titres et les boutons restent disponibles (accessibilité, navigateurs sans reconnaissance vocale, lieux bruyants), et un bouton coupe les voix.

- **Confidentialité** : la reconnaissance vocale est celle du navigateur ; selon le navigateur, l’audio est traité par son éditeur (par exemple Google pour Chrome). Le joueur en est informé avant d’activer le micro ; le jeu n’enregistre ni ne conserve la voix.
- **Navigateurs** : voix des personnages partout ; réponse à voix haute dans Chrome, Edge et Safari (pas Firefox). La qualité et la langue des voix dépendent de l’appareil.
- **En production** : voix enregistrées par des comédiens en français, arabe (et darija) et anglais.

### Apprendre l’histoire en jouant

Chaque rencontre ajoute une page à la **chronique** (journal, touche J), avec sa date, son récit et la réponse à « Comment le sait-on ? » (inscription, plaque, chroniques…) :

| Date | Page de chronique | Qui la raconte |
|---|---|---|
| 1028-1029 | Fondation de la Grande Mosquée de Salé | la Grande Mosquée (parvis) |
| 1196 | Les Almohades rebâtissent la mosquée | la Grande Mosquée, le muwaqqit |
| 1260 | Une flotte castillane surprend Salé ; Bab Mrisa | le marchand |
| 1269 | Les Mérinides prennent Marrakech | la frise de la plaque |
| 1271 | La Saffarine, première médersa mérinide, à Fès | le nadhir des habous |
| 1331 | Abou al-Hassan devient sultan (Tlemcen, 1337) | le gardien, la frise |
| 1332-1333 | Début du chantier, d’après l’inscription de l’auvent | le gardien, la frise |
| 1340 | Défaite du Río Salado, près de Tarifa | le maître |
| 1341-1342 | Achèvement, daté par la plaque de marbre | la frise de la plaque |
| 1348-1351 | Abou Inan détrône son père, mort en 1351, inhumé à Chellah | épilogue |
| vers 1359-1362 | Exil d’Ibn al-Khatîb à Salé | épilogue |
| 1921 | Première restauration, sous le Protectorat | épilogue |
| 2005 | Nouvelle restauration ; la médersa accueille les visiteurs | épilogue |

Le savoir sur le fonctionnement du lieu passe aussi par les personnages : les loyers des boutiques et des souks (biens habous) paient l’entretien, les maîtres et le pain des étudiants ; le muwaqqit calcule l’heure des prières à l’astrolabe. Le récit des « sept feuillets » reste une fiction assumée, signalée comme telle ; les dates et les faits viennent de sources publiques et sont à valider par le comité scientifique.

![Le jeu Web en 3D : rencontres, chronique et épilogue](docs/captures/jeu3d-planche.jpg)

## La visite virtuelle 3D

| Lieu | Ce qu’on y voit | Points d’information |
|---|---|---|
| 1. Le parvis | La rue, le portail surélevé, la Grande Mosquée et son minaret | Auvent de cèdre, frise épigraphique, arc polylobé, Grande Mosquée, fontaine, panneau |
| 2. La cour | Les quatre galeries, les colonnes de zellige, le bassin | Zellige, plâtre ciselé, galerie de cèdre, point d’eau, plaque de fondation, geste du maâlem |
| 3. La salle de prière | Le mihrab et son décor de stuc | Mihrab, tolba |
| 4. Les étages | La galerie de bois et les portes des chambres | Chambres sans vue sur la cour |
| 5. Une cellule | Une chambre d’étudiant et sa petite fenêtre | Cellule de talib, écritoire |
| 6. La terrasse | Panorama à 360° sur la Grande Mosquée, Salé, le Bou Regreg et Rabat | Minaret, Bou Regreg, rive de Rabat |

- **Regarder** : glisser à la souris ou au doigt, flèches du clavier, molette ou pincement pour zoomer, gyroscope sur téléphone.
- **Avancer** : flèches dans la scène, plan cliquable, ou rangée des six lieux.
- **Écouter** : chaque fiche est lue dans la langue choisie (synthèse vocale de l’appareil) ; la **visite guidée** enchaîne les lieux et les fiches.
- **Remonter le temps** sur le parvis : le portail tel qu’il a pu être vers 1341 (restitution hypothétique : bois neuf, couleurs vives, inscriptions peintes), dans une image à 360°.
- **Vue photo** (par défaut) : chaque lieu s’affiche en vraie photo de la médersa, avec les points d’information placés sur la photo et les passages vers les autres lieux ; on parcourt la photo en la faisant glisser. Le bouton **Vue 3D** ouvre « Marcher dans la médersa » au même endroit, et **Remonter le temps · 1341** restitue le portail ; la terrasse, sans photo libre, est une image à 360° calculée d’après les relevés.
- **Voir en vrai** : de vraies photos de la médersa (16 photos sous licences libres, Wikimedia Commons) accompagnent chaque lieu, dans une galerie plein écran, et illustrent les fiches (portail, auvent, zellige, stuc, cèdre, plaque, mihrab, cellules). L’auteur et la licence s’affichent sous chaque photo ; la liste complète est dans [`docs/CREDITS_PHOTOS.md`](docs/CREDITS_PHOTOS.md).
- **Accessibilité** : liste des points d’intérêt utilisable au clavier et au lecteur d’écran, mouvement automatique coupé si l’appareil demande moins d’animations.
- Rendu avec [three.js](https://threejs.org). Les deux images à 360° (`assets/visite/terrasse.webp`, `parvis-1341.webp`) sortent du même atelier que la visite 3D ([`tools/visite/`](tools/visite/LISEZMOI.md)) ; un relevé photogrammétrique du monument les remplacera en production. Les mêmes événements anonymes que la quête sont envoyés (`entered`, `viewed`, `played`, `used`, `changed`).

### Marcher dans la médersa

`visite3d.html` permet de circuler à pied dans toute la médersa : la rue et le parvis, la cour, la salle de prière, les escaliers, le couloir et une chambre du premier niveau, la galerie de bois du second, la terrasse.

- **Des photos aux volumes** : les murs, le portail, la fontaine, les colonnes, les portes des chambres et la porte de la Grande Mosquée sont modelés sur des photos libres redressées et mesurées ; le rez-de-chaussée suit le plan de 1921.
- **Une lumière juste** : soleil, ciel, lanternes et rebonds sont calculés d’avance (Blender Cycles) puis enregistrés. Le navigateur n’a plus qu’à les afficher : l’image est celle d’un rendu photographique et la visite reste fluide sur téléphone.
- **Ce qui est restitué** : le plan exact des étages n’est pas publié ; les maisons voisines, la médina, le fleuve et Rabat sont placés d’après la carte.
- La méthode et les outils sont décrits dans [`tools/visite/LISEZMOI.md`](tools/visite/LISEZMOI.md), les photos utilisées dans [`docs/CREDITS_PHOTOS.md`](docs/CREDITS_PHOTOS.md).

![Remonter le temps devant le portail](docs/captures/visite-07-remonter-le-temps.jpg)

![La terrasse à 360°, en arabe](docs/captures/visite-09-arabe.jpg)

![Les deux visites sur téléphone](docs/captures/visite-10-mobile.jpg)

## Langues

| | Français | العربية | English |
|---|---|---|---|
| Interface (741 phrases) | langue source | ✓ (droite à gauche) | ✓ |
| Récits, missions, quiz, frise, badges | ✓ | ✓ | ✓ |
| Agent Idriss (questions et réponses) | ✓ | ✓ | ✓ |
| Visite 3D : fiches et lecture à voix haute | ✓ | ✓ | ✓ |

- Le choix est mémorisé sur l’appareil et partagé entre la version mobile, la version Web et la visite 3D.
- Mise en page miroir en arabe (sens de lecture, flèches, chiffres isolés) ; les décors, le plan, la lentille et le puzzle restent orientés comme le monument.
- Polices : Amiri (titres) et IBM Plex Sans Arabic (interface) pour l’arabe ; Cormorant Garamond et Manrope pour le français et l’anglais.
- Ajouter ou relire une langue : `assets/js/lang/<code>.js` (interface indexée sur le texte français, contenus indexés par identifiant), puis `node tools/i18n-check.js` signale toute phrase manquante.
- Les traductions de la maquette sont à faire relire par des traducteurs natifs avant diffusion ; darija, tamazight et espagnol sont prévus ensuite.

## Parcours de démonstration (5 min)

1. Ouvrir `index.html` et jouer dans le téléphone (version mobile) : *Commencer l’aventure* → profil → autorisations.
2. Étape 1 « Le Portail du savoir » : écouter le récit, lancer la **Lentille du temps**, faire glisser le curseur vers 1341 et toucher l’auvent, la frise et l’arc.
3. Raccourci *Puzzle zellige* sous le téléphone : faire pivoter les carreaux pour reformer l’étoile.
4. Raccourci *Agent IA* : poser une question à Idriss, puis une question hors sujet pour voir le garde-fou.
5. Ouvrir la **console du site** : filtres de période et de profil, survol des graphiques, export CSV.
6. Bouton *Réinitialiser* pour recommencer.
7. Ouvrir `web.html` (version Web en 3D) : marcher jusqu’au portail, parler à Idriss, au gardien et au marchand (nouvelles pages de chronique), utiliser la Lentille du temps, entrer dans la cour, ouvrir le journal (J) à l’onglet *Chronique*.
8. Ouvrir `visite.html` (visite 3D) : *Visite guidée (audio)*, puis sur le parvis *Remonter le temps · 1341* ; changer de langue avec le globe.

## Structure

```
index.html              présentation (jury)
app.html                version mobile (visite sur site)
web.html                version Web (jeu d'exploration en 3D, repli 2D)
visite.html             visite en photos et images à 360°
visite3d.html           « Marcher dans la médersa » : visite 3D libre
dashboard.html          console du site
manifest.webmanifest    installation (PWA)
sw.js                   hors ligne (service worker)
assets/
  css/                  base (jetons de design), app, web, visite, landing, dashboard
  js/content.js         contenus : étapes, missions, quiz, corpus d’Idriss
  js/app.js             version mobile (routage, état, missions, récompenses, événements)
  js/shared.js          commun aux deux versions : sons, agent Idriss, code de passage
  js/i18n.js            langues : choix, sens d'écriture, application des traductions
  js/lang/ar.js, en.js  traductions arabe et anglaise (interface + contenus)
  js/web.js             version Web (récit, dialogues, chronique, mini-jeux, journal, carte, mode 2D)
  js/monde3d.js         monde 3D du jeu Web (lieux, passages, personnages, déplacements, chasse, bougie, exposition)
  js/decor3d.js         affichage des décors à lumière calculée d'avance, commun à la visite 3D et au jeu
  js/gens3d.js          personnages réalistes : lecture, peau, étoffes, regard, parole, gestes
  js/rendu3d.js         couche des repères dessinée par-dessus l'image, commune au jeu et à la visite 3D
  js/web-art.js         décors et personnages de la version Web (SVG générés)
  js/visite.js          visite en photos (lieux, images à 360°, fiches, visite guidée, plan)
  js/medersa3d.js       « Marcher dans la médersa » : affichage de la visite calculée, déplacement libre, fiches
  js/visite-photos.js   photos réelles (Wikimedia Commons) : légendes, auteurs, licences
  vendor/three/         three.js r149 (licence MIT)
  js/icons.js           icônes
  js/dashboard.js       console (données simulées déterministes)
  js/landing.js         page de présentation
  visite/               visite 3D prête à afficher : géométrie, matières, lumière calculée, horizon, images à 360°
  jeu/                  les lieux du jeu vers 1341, prêts à afficher : rue, cour et salle de prière, étages la nuit, terrasse (mêmes matières que la visite)
  gens/                 les personnages du jeu, prêts à afficher, et leurs portraits pour les dialogues
  img/                  illustrations SVG originales + icônes
  fonts/                Cormorant Garamond, Manrope, Amiri, IBM Plex Sans Arabic (licence OFL)
tools/generate-illustrations.js   génère les illustrations SVG
tools/i18n-check.js               vérifie que chaque phrase est traduite
tools/visite/                     atelier de la visite 3D et des décors du jeu : relevés, matières, calcul de la lumière (voir LISEZMOI.md)
tools/personnages/                atelier des personnages du jeu : visages, peaux, barbes, vêtements simulés (voir LISEZMOI.md)
docs/                   note méthodologique, brainstorming de la visite virtuelle, manifeste Touraty, captures
```

Pour régénérer les illustrations : `node tools/generate-illustrations.js`.

## Avant de déposer le dossier

- **Contenus historiques à valider.** Les faits utilisés (fondation par le sultan Abou al-Hassan, r. 1331-1348, mort en 1351 ; début des travaux vers 1332-1333 d’après l’inscription de l’auvent ; achèvement en 1341-1342 d’après la plaque de marbre de la galerie nord-ouest ; chambres sans fenêtre sur la cour ; financement par des biens habous ; restauration récente) proviennent de sources publiques et doivent être relus par un·e historien·ne ou par la conservation du site. Le **plan** est schématique et la **restitution 1341** est hypothétique.
- **Fiction assumée.** Idriss et le maître sont des personnages fictifs. La **Risala d’Ibn Abi Zayd al-Qayrawani** est un livre réel (le manuel de droit malikite étudié par les tolba), mais la copie du maître, ses sept feuillets perdus et les phrases qu’on y lit sont inventés : elles sont présentées comme des notes du maître en marge, jamais comme des citations de la Risala.
- **Visuels.** Toutes les illustrations sont des créations originales. Pour le dossier comme pour la production, utiliser des photos prises sur site (avec autorisation) ou sous licence : les images de banques d’images à filigrane ne sont pas réutilisables.
- **À compléter** : nom du studio, équipe, références, budget (`[Nom du studio]` dans le pied de page de `index.html`).

## De la maquette à la production

| Brique | Maquette | Production envisagée |
|---|---|---|
| Application mobile | HTML/CSS/JS sans dépendance | PWA (ou application native si exigé), même parcours |
| Version Web | 3D temps réel (three.js), décors relevés sur photos, personnages réalistes animés ; repli 2D | Géométrie et textures issues du relevé photogrammétrique, voix de comédiens, costumes validés par un·e historien·ne, mode classe (tableau interactif) |
| Visite virtuelle 3D | Décors relevés sur photos, lumière calculée d’avance, visite libre et photos commentées | Photos 360° HDR et relevé photogrammétrique du monument, voix off enregistrée, option casque VR (WebXR) |
| Réalité augmentée | Illustration + curseur temporel | Suivi d’image du portail (WebXR / moteur RA web, ou Unity AR Foundation), modèles 3D issus d’un relevé photogrammétrique |
| Géolocalisation | Simulée | GPS sur le parvis, balises Bluetooth ou QR à l’intérieur |
| Idriss | Appariement par mots-clés sur fiches vérifiées | LLM + recherche dans le corpus validé (RAG), garde-fous, citations, voix ; FR, AR, darija |
| Contenus | `content.js` | CMS (export JSON), validation par le comité scientifique |
| Données | Événements affichés localement | Collecte xAPI anonyme vers Touraty, agrégation, console du site |
| Langues | Français, arabe, anglais | + darija, tamazight, espagnol ; relecture par des traducteurs natifs |

## Licences

- Code et illustrations : © [Nom du studio], tous droits réservés (à préciser).
- Polices : Cormorant Garamond, Manrope, Amiri et IBM Plex Sans Arabic sous SIL Open Font License 1.1 (voir `assets/fonts/LICENSE-*.txt`).
- three.js sous licence MIT (voir `assets/vendor/three/LICENSE`).
- Personnages du jeu (`assets/gens/`) : corps, yeux et photographies de peau issus de MakeHuman (CC0 et domaine public) ; vêtements, barbes et objets : créations originales. Détail dans [`docs/CREDITS_PHOTOS.md`](docs/CREDITS_PHOTOS.md).
- Photos réelles de la médersa (`assets/img/photos/`) : Wikimedia Commons, licences CC BY 2.0, CC BY-SA 3.0 et CC BY-SA 4.0 ; auteurs et liens dans [`docs/CREDITS_PHOTOS.md`](docs/CREDITS_PHOTOS.md).
