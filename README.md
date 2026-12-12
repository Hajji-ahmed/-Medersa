# Talib 1341 — les sept feuillets de la médersa

**Maquette interactive** préparée pour l’**AMI Gamification Lab** (Ministère de la Jeunesse, de la Culture et des Sports · CDG · CDG Invest · SMIT), **Domaine B : solutions spécifiques aux sites culturels**, site **Médersa Mérinide de Salé**.

Le visiteur incarne un jeune étudiant (*talib*) arrivé à la médersa en 1341. Guidé par Nour, un compagnon IA, il parcourt 7 étapes du monument et retrouve à chacune un feuillet perdu du « Livre des Étoiles ». Les 7 feuillets réunis lui valent son **Ijaza**, le certificat que les maîtres remettaient à leurs élèves.

![Six écrans de la maquette](docs/captures/planche-maquette.png)

## Ouvrir la maquette

Aucune installation, aucune dépendance : ce sont des pages web statiques.

| Page | Contenu |
|------|---------|
| [`index.html`](index.html) | Présentation pour le jury : concept, réponse au Domaine B, principes, intégration, calendrier, avec la maquette jouable dans un cadre de téléphone |
| [`app.html`](app.html) | L’application visiteur (à ouvrir sur téléphone ou en vue mobile) |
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

## Parcours de démonstration (5 min)

1. Ouvrir `index.html` et jouer dans le téléphone : *Commencer l’aventure* → profil → autorisations.
2. Étape 1 « Le Portail du savoir » : écouter le récit, lancer la **Lentille du temps**, faire glisser le curseur vers 1341 et toucher l’auvent, la frise et l’arc.
3. Raccourci *Puzzle zellige* sous le téléphone : faire pivoter les carreaux pour reformer l’étoile.
4. Raccourci *Agent IA* : poser une question à Nour, puis une question hors sujet pour voir le garde-fou.
5. Ouvrir la **console du site** : filtres de période et de profil, survol des graphiques, export CSV.
6. Bouton *Réinitialiser* pour recommencer.

## Structure

```
index.html              présentation (jury)
app.html                application visiteur
dashboard.html          console du site
manifest.webmanifest    installation (PWA)
sw.js                   hors ligne (service worker)
assets/
  css/                  base (jetons de design), app, landing, dashboard
  js/content.js         contenus : étapes, missions, quiz, corpus de Nour
  js/app.js             application (routage, état, missions, récompenses, événements)
  js/icons.js           icônes
  js/dashboard.js       console (données simulées déterministes)
  js/landing.js         page de présentation
  img/                  illustrations SVG originales + icônes
  fonts/                Cormorant Garamond, Manrope, Amiri (licence OFL)
tools/generate-illustrations.js   génère les illustrations SVG
docs/                   note méthodologique, manifeste Touraty, captures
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
| Application | HTML/CSS/JS sans dépendance | PWA (ou application native si exigé), même parcours |
| Réalité augmentée | Illustration + curseur temporel | Suivi d’image du portail (WebXR / moteur RA web, ou Unity AR Foundation), modèles 3D issus d’un relevé photogrammétrique |
| Géolocalisation | Simulée | GPS sur le parvis, balises Bluetooth ou QR à l’intérieur |
| Nour | Appariement par mots-clés sur fiches vérifiées | LLM + recherche dans le corpus validé (RAG), garde-fous, citations, voix ; FR, AR, darija |
| Contenus | `content.js` | CMS (export JSON), validation par le comité scientifique |
| Données | Événements affichés localement | Collecte xAPI anonyme vers Touraty, agrégation, console du site |
| Langues | Français | Arabe, darija, tamazight, anglais, espagnol |

## Licences

- Code et illustrations : © [Nom du studio], tous droits réservés (à préciser).
- Polices : Cormorant Garamond, Manrope et Amiri sous SIL Open Font License 1.1 (voir `assets/fonts/LICENSE-*.txt`).
