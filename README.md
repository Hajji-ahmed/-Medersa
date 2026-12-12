# Talib 1341 — les sept feuillets de la médersa

**Maquette interactive** préparée pour l’**AMI Gamification Lab** (Ministère de la Jeunesse, de la Culture et des Sports · CDG · CDG Invest · SMIT), **Domaine B : solutions spécifiques aux sites culturels**, site **Médersa Mérinide de Salé**.

Le visiteur incarne un jeune étudiant (*talib*) arrivé à la médersa en 1341. Guidé par Nour, un compagnon IA, il parcourt 7 étapes du monument et retrouve à chacune un feuillet perdu du « Livre des Étoiles ». Les 7 feuillets réunis lui valent son **Ijaza**, le certificat que les maîtres remettaient à leurs élèves.

La solution existe en **deux versions** qui partagent le récit, les contenus validés et les badges :

- **Version mobile** (`app.html`), pour la **visite sur site** : étapes géolocalisées, Lentille du temps en réalité augmentée, hors ligne.
- **Version Web** (`web.html`), pour jouer **à distance** (avant la visite, en classe, depuis l’étranger) : un jeu d’exploration où l’on déplace le talib dans la médersa, avec dialogues à choix et mini-jeux à la souris.

Une **visite virtuelle 3D** (`visite.html`) les complète : six lieux de la médersa à 360°, du parvis à la terrasse, avec points d’information lus à voix haute, visite guidée et « Remonter le temps » devant le portail. Elle s’adresse aussi aux visiteurs pour qui les étages et la terrasse restent difficiles d’accès. Le brainstorming qui a conduit à ce choix est dans [`docs/VISITE_VIRTUELLE.md`](docs/VISITE_VIRTUELLE.md).

La version mobile, la version Web et la visite 3D sont **trilingues — français, arabe et anglais** : le visiteur choisit sa langue dès l’écran d’accueil (puis à tout moment dans l’en-tête ou les réglages). L’arabe s’affiche de droite à gauche avec des polices dédiées, et Nour comprend les questions posées dans les trois langues.

![Le même écran en français, en arabe et en anglais](docs/captures/planche-langues.png)

La version Web se termine par un **code de passage** ; saisi sur place dans la version mobile, il débloque le badge « Voyageur du temps », ce qui permet de mesurer les visites générées par le jeu en ligne.

![Six écrans de la version mobile](docs/captures/planche-maquette.png)

![Version Web : la cour de la médersa](docs/captures/web-02-cour.png)

![Visite virtuelle 3D : la cour à 360°](docs/captures/visite-02-cour.jpg)

## Ouvrir la maquette

Aucune installation, aucune dépendance : ce sont des pages web statiques.

| Page | Contenu |
|------|---------|
| [`index.html`](index.html) | Présentation pour le jury : concept, réponse au Domaine B, principes, intégration, calendrier, avec la maquette jouable dans un cadre de téléphone |
| [`app.html`](app.html) | Version mobile : l’application de visite sur site (à ouvrir sur téléphone ou en vue mobile) |
| [`web.html`](web.html) | Version Web : le jeu d’exploration à distance (ordinateur ou tablette à l’horizontale) |
| [`visite.html`](visite.html) | Visite virtuelle 3D à 360° (ordinateur, tablette ou téléphone ; navigateur compatible WebGL) |
| [`dashboard.html`](dashboard.html) | La console du site pour les gestionnaires (données simulées) |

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
| Storytelling culturel | Récit de Nour par étape, lecture à voix haute (synthèse vocale du navigateur) |
| Solutions éducatives gamifiées | Puzzle du maâlem (zellige), frise chronologique, cherche-et-trouve, défi du maître (quiz) |
| Agent conversationnel IA | **Nour** : réponses issues d’un corpus vérifié, fiche source affichée, refus explicite hors corpus |

Les quatre principes directeurs de l’AMI :

- **Intégration** : module décrit par un manifeste ([`docs/touraty-module.json`](docs/touraty-module.json)), contenus séparés du code ([`assets/js/content.js`](assets/js/content.js)), événements anonymes au format xAPI (visibles en direct sous le téléphone de `index.html` et dans *Réglages* de l’app).
- **Sécurité et confidentialité** : aucun compte, progression stockée sur l’appareil, consentements explicites, aucune donnée personnelle transmise.
- **Accessibilité** : application web installable (PWA), hors ligne, texte agrandi, animations réduites, audio, mode sans caméra, contrastes vérifiés.
- **Expérience utilisateur** : profils (explorateur, famille, classe), retours immédiats, indices, aucune impasse.

Le texte de la **note méthodologique** (partie C du dossier, 40 points de la grille) est amorcé dans [`docs/NOTE_METHODOLOGIQUE.md`](docs/NOTE_METHODOLOGIQUE.md). Les captures haute définition pour le PDF sont dans [`docs/captures/`](docs/captures/).

## La version Web en détail

| Lieu | Ce qu’on y fait | Interaction |
|---|---|---|
| Le parvis | Rencontrer Nour, observer la Grande Mosquée, lire le panneau | Dialogue à choix |
| Le portail | Lentille du temps : la lentille suit la souris et révèle le portail de 1341 | Souris ou flèches |
| La cour | Trouver les quatre arts (zellige, plâtre, cèdre, eau) dans le décor | Cherche-et-trouve dans la scène |
| Les colonnes | Atelier du maâlem : reposer chaque carreau, dans le bon sens | Glisser-déposer + rotation |
| La galerie nord-ouest | Plaque de fondation : construire la frise chronologique | Glisser-déposer, vérification |
| La salle de prière | Le maître pose ses questions | Dialogue-quiz à choix |
| Les étages, la nuit | Fouiller la cellule de Nour à la bougie | Lumière qui suit la souris |
| La terrasse | Viser les repères du paysage avec l’alidade de l’astrolabe | Viseur à faire glisser |

Contrôles : ← → ou Q / D pour marcher, E pour agir, J journal des savoirs, M carte (voyage rapide), N demander à Nour, Échap menu. Tout se joue aussi à la souris ou au doigt. La progression est sauvegardée sur l’appareil. Sons d’ambiance et effets générés par le navigateur (aucun fichier audio).

## La visite virtuelle 3D

| Lieu | Ce qu’on y voit | Points d’information |
|---|---|---|
| 1. Le parvis | La rue, le portail surélevé, la Grande Mosquée et son minaret | Auvent de cèdre, frise épigraphique, arc polylobé, Grande Mosquée, niche au treillis, panneau |
| 2. La cour | Les quatre galeries, les colonnes de zellige, le bassin ; Nour et le maâlem | Zellige, plâtre ciselé, galerie de cèdre, point d’eau, plaque de fondation, geste du maâlem |
| 3. La salle de prière | Le mihrab, le maître et ses élèves | Mihrab, tolba |
| 4. Les étages | La galerie de nuit, les portes des cellules, l’échelle du toit | Chambres sans vue sur la cour |
| 5. Une cellule | La natte, l’écritoire, la bougie, la niche aux livres | Cellule de talib, écritoire |
| 6. La terrasse | Panorama sur Salé, le Bou Regreg et Rabat, l’astrolabe | Minaret, Bou Regreg, rive de Rabat, astrolabe |

- **Regarder** : glisser à la souris ou au doigt, flèches du clavier, molette ou pincement pour zoomer, gyroscope sur téléphone.
- **Avancer** : flèches dans la scène, plan cliquable, ou rangée des six lieux.
- **Écouter** : chaque fiche est lue dans la langue choisie (synthèse vocale de l’appareil) ; la **visite guidée** enchaîne les lieux et les fiches.
- **Remonter le temps** sur le parvis : le portail de 1341 (restitution hypothétique) apparaît en fondu.
- **Accessibilité** : liste des points d’intérêt utilisable au clavier et au lecteur d’écran, mouvement automatique coupé si l’appareil demande moins d’animations.
- Rendu WebGL avec [three.js](https://threejs.org) ; les décors sont des reconstitutions stylisées générées à partir des illustrations du projet (`assets/js/visite-art.js`), à remplacer par des photos 360° et un relevé photogrammétrique en production. Les mêmes événements anonymes que la quête sont envoyés (`entered`, `viewed`, `played`, `used`, `changed`).

![Remonter le temps devant le portail](docs/captures/visite-07-remonter-le-temps.jpg)

![Visite guidée, en arabe sur la terrasse](docs/captures/visite-09-arabe.jpg)

![La visite 3D sur téléphone](docs/captures/visite-10-mobile.jpg)

## Langues

| | Français | العربية | English |
|---|---|---|---|
| Interface (543 phrases) | langue source | ✓ (droite à gauche) | ✓ |
| Récits, missions, quiz, frise, badges | ✓ | ✓ | ✓ |
| Agent Nour (questions et réponses) | ✓ | ✓ | ✓ |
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
4. Raccourci *Agent IA* : poser une question à Nour, puis une question hors sujet pour voir le garde-fou.
5. Ouvrir la **console du site** : filtres de période et de profil, survol des graphiques, export CSV.
6. Bouton *Réinitialiser* pour recommencer.
7. Ouvrir `web.html` (version Web) : parler à Nour, utiliser la Lentille du temps à la souris, entrer dans la cour, aider le maâlem en glissant les carreaux.
8. Ouvrir `visite.html` (visite 3D) : *Visite guidée (audio)*, puis sur le parvis *Remonter le temps · 1341* ; changer de langue avec le globe.

## Structure

```
index.html              présentation (jury)
app.html                version mobile (visite sur site)
web.html                version Web (jeu d'exploration à distance)
visite.html             visite virtuelle 3D à 360°
dashboard.html          console du site
manifest.webmanifest    installation (PWA)
sw.js                   hors ligne (service worker)
assets/
  css/                  base (jetons de design), app, web, visite, landing, dashboard
  js/content.js         contenus : étapes, missions, quiz, corpus de Nour
  js/app.js             version mobile (routage, état, missions, récompenses, événements)
  js/shared.js          commun aux deux versions : sons, agent Nour, code de passage
  js/i18n.js            langues : choix, sens d'écriture, application des traductions
  js/lang/ar.js, en.js  traductions arabe et anglaise (interface + contenus)
  js/web.js             version Web (déplacements, dialogues, mini-jeux, journal, carte)
  js/web-art.js         décors et personnages de la version Web (SVG générés)
  js/visite.js          visite 3D (lieux, regard à 360°, fiches, visite guidée, plan)
  js/visite-art.js      textures des décors 3D (SVG générés à partir de web-art.js)
  vendor/three/         three.js r149 (licence MIT)
  js/icons.js           icônes
  js/dashboard.js       console (données simulées déterministes)
  js/landing.js         page de présentation
  img/                  illustrations SVG originales + icônes
  fonts/                Cormorant Garamond, Manrope, Amiri, IBM Plex Sans Arabic (licence OFL)
tools/generate-illustrations.js   génère les illustrations SVG
tools/i18n-check.js               vérifie que chaque phrase est traduite
docs/                   note méthodologique, brainstorming de la visite virtuelle, manifeste Touraty, captures
```

Pour régénérer les illustrations : `node tools/generate-illustrations.js`.

## Avant de déposer le dossier

- **Contenus historiques à valider.** Les faits utilisés (fondation par le sultan Abou al-Hassan, r. 1331-1351 ; début des travaux vers 1332-1333 d’après l’inscription de l’auvent ; achèvement en 1341-1342 d’après la plaque de marbre de la galerie nord-ouest ; chambres sans fenêtre sur la cour ; financement par des biens habous ; restauration récente) proviennent de sources publiques et doivent être relus par un·e historien·ne ou par la conservation du site. Le **plan** est schématique et la **restitution 1341** est hypothétique.
- **Fiction assumée.** Nour, le maître et le « Livre des Étoiles » sont des personnages et un objet fictifs ; les citations des feuillets sont inventées et signalées comme telles.
- **Visuels.** Toutes les illustrations sont des créations originales. Pour le dossier comme pour la production, utiliser des photos prises sur site (avec autorisation) ou sous licence : les images de banques d’images à filigrane ne sont pas réutilisables.
- **À compléter** : nom du studio, équipe, références, budget (`[Nom du studio]` dans le pied de page de `index.html`).

## De la maquette à la production

| Brique | Maquette | Production envisagée |
|---|---|---|
| Application mobile | HTML/CSS/JS sans dépendance | PWA (ou application native si exigé), même parcours |
| Version Web | Décors 2D vectoriels, déplacement latéral | Même moteur enrichi : décors issus des relevés 3D, voix des personnages, multilingue, mode classe (tableau interactif) |
| Visite virtuelle 3D | Décors stylisés en 3D temps réel (WebGL), 6 lieux | Photos 360° HDR et relevé photogrammétrique du monument, voix off enregistrée, option casque VR (WebXR) |
| Réalité augmentée | Illustration + curseur temporel | Suivi d’image du portail (WebXR / moteur RA web, ou Unity AR Foundation), modèles 3D issus d’un relevé photogrammétrique |
| Géolocalisation | Simulée | GPS sur le parvis, balises Bluetooth ou QR à l’intérieur |
| Nour | Appariement par mots-clés sur fiches vérifiées | LLM + recherche dans le corpus validé (RAG), garde-fous, citations, voix ; FR, AR, darija |
| Contenus | `content.js` | CMS (export JSON), validation par le comité scientifique |
| Données | Événements affichés localement | Collecte xAPI anonyme vers Touraty, agrégation, console du site |
| Langues | Français, arabe, anglais | + darija, tamazight, espagnol ; relecture par des traducteurs natifs |

## Licences

- Code et illustrations : © [Nom du studio], tous droits réservés (à préciser).
- Polices : Cormorant Garamond, Manrope, Amiri et IBM Plex Sans Arabic sous SIL Open Font License 1.1 (voir `assets/fonts/LICENSE-*.txt`).
- three.js sous licence MIT (voir `assets/vendor/three/LICENSE`).
