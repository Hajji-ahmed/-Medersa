# Note méthodologique — projet de texte

> Base de rédaction pour la partie **C. Note méthodologique** du dossier de candidature
> (AMI Gamification Lab, Domaine B — Médersa Mérinide de Salé).
> Les passages entre crochets `[...]` sont à compléter par l’équipe candidate.

## 1. Compréhension des besoins

La Médersa Mérinide de Salé, fondée par le sultan Abou al-Hassan (travaux d’environ 1332-1333 à 1341-1342), est un monument compact mais d’une grande richesse : colonnes revêtues de zellige, plâtre ciselé, bois de cèdre sculpté, inscriptions, chambres d’étudiants aux étages et toit-terrasse ouvert sur le Bou Regreg. Sa valeur tient aux détails, que le visiteur pressé ne voit pas.

Les besoins identifiés :

- **Faire regarder** : transformer une visite courte en observation active du monument réel.
- **Transmettre** une histoire (les Mérinides, la vie des tolba, les savoir-faire) sans panneau ni texte long.
- **Attirer de nouveaux publics** : familles, jeunes, scolaires, touristes, y compris non francophones.
- **Rester accessible** : tous les téléphones, sans compte, sans réseau fiable, sans caméra si besoin.
- **S’intégrer** à Touraty Morocco et **mesurer l’impact** sur la fréquentation.

## 2. Solution proposée : « Talib 1341 »

Une quête narrative en 7 étapes : le visiteur incarne un jeune étudiant arrivé en 1341 et retrouve les feuillets perdus d’un manuscrit, guidé par Idriss, un compagnon IA. Chaque étape associe un lieu, un récit court et une mission :

| # | Étape | Mission | Expérience du Domaine B |
|---|-------|---------|-------------------------|
| 1 | Portail | Lentille du temps : portail aujourd’hui / restitution 1341 | Immersive (RA) |
| 2 | Cour | Cherche & trouve des matières et décors | Géolocalisée, éducative |
| 3 | Colonnes | Puzzle du maâlem (géométrie du zellige) | Éducative gamifiée |
| 4 | Plaque de fondation | Frise chronologique | Éducative gamifiée |
| 5 | Salle de prière | Défi du maître (quiz) | Éducative gamifiée |
| 6 | Chambres des tolba | Dialogue avec Idriss | Agent conversationnel IA |
| 7 | Terrasse | Panorama commenté | Immersive (RA) |

Le tout est porté par un **storytelling** commun et un **parcours gamifié** (points, rangs, badges, Ijaza finale). La maquette interactive jointe démontre chacune de ces briques.

### Deux versions complémentaires et une visite virtuelle

- **Version mobile, sur site** : déclenchement des étapes par la position, réalité augmentée sur le monument réel, fonctionnement hors ligne.
- **Version Web, à distance** : jeu d’exploration en 3D à la première personne, dans une restitution réaliste (et signalée comme hypothétique) de la médersa de 1341, du parvis à la terrasse, avec dialogues à choix et mini-jeux (lentille, zellige et frise en glisser-déposer, cellule à la bougie, astrolabe). Le joueur y **apprend l’histoire réelle** du lieu : le gardien, le marchand, le nadhir des habous, le maître et le muwaqqit racontent chacun une page datée (1028, 1196, 1260, 1271, 1331, 1332-1333, 1340…) ; un épilogue mène jusqu’aux restaurations de 1921 et 2005. Chaque page précise comment on le sait (inscription, plaque, chroniques). Elle sert à préparer la visite, à jouer en classe et à faire connaître le site au-delà de Salé ; un mode 2D léger reste disponible.
- **Visite virtuelle 3D** : six lieux à 360° (parvis, cour, salle de prière, étages, cellule, terrasse), fiches lues à voix haute, visite guidée, « Remonter le temps » devant le portail. Elle prépare la visite et ouvre les étages et la terrasse aux publics pour qui l’escalier reste un obstacle. Les pistes étudiées (photos 360°, photogrammétrie, casque VR, médiation en direct…) et le choix retenu sont détaillés dans `docs/VISITE_VIRTUELLE.md`.
- **Un pont mesurable** : la version Web se termine par un code de passage qui, saisi sur place, débloque le badge « Voyageur du temps ». La console du site compte ainsi les visites générées par le jeu en ligne, ce qui répond directement à l’objectif d’impact sur la fréquentation.

## 3. Adéquation avec les principes directeurs

- **Intégration** : module autonome décrit par un manifeste (`docs/touraty-module.json`), connexion unique Touraty facultative, contenus séparés du code et prêts pour un CMS, événements au format xAPI.
- **Sécurité et confidentialité** : aucun compte requis, progression stockée sur l’appareil, consentement explicite, statistiques anonymes et désactivables, ni position précise ni texte libre transmis, conformité loi 09-08 (CNDP), hébergement au Maroc `[à confirmer]`.
- **Accessibilité** : application web installable (PWA) compatible avec tous les smartphones et tablettes, fonctionnement hors ligne, texte agrandi, audio-description, animations réduites, mode sans caméra ; français, arabe et anglais au choix dès la maquette (arabe en droite à gauche), puis darija, tamazight et espagnol ; visite virtuelle 3D pour découvrir à distance les étages et la terrasse, navigable au clavier et au lecteur d’écran.
- **Expérience utilisateur** : parcours de 35 à 60 min selon le profil, retour immédiat, aucune impasse (indices, mode à distance), identité visuelle tirée des matières de la médersa.

## 4. Démarche, phasage et calendrier

| Phase | Mois | Activités | Livrables |
|-------|------|-----------|-----------|
| 0. Co-construction | M1 | Ateliers avec le Gamification Lab, besoins fonctionnels et techniques, modalités d’intégration | Spécifications validées |
| 1. Recherche & contenus | M1-M3 | Comité scientifique (historien·ne, conservation du site), relevés photo et 3D, panoramas 360° des six lieux, écriture du récit | Corpus validé, scénario |
| 2. Conception & tests UX | M2-M3 | Prototypes testés avec familles, classes et touristes | Maquettes validées |
| 3. Développement | M3-M6 | App, RA (suivi d’image du portail), agent IA (RAG + garde-fous), console, intégration Touraty | Version pilote |
| 4. Pilote sur site | M6-M7 | Expérimentation en conditions réelles, mesures, ajustements | Rapport de pilote |
| 5. Déploiement | M8 | Mise en production dans Touraty, formation des médiateurs | Version 1.0 |
| 6. Exploitation | M9+ | Maintenance, analyse mensuelle, nouvelles missions et langues | Rapports d’impact |

Équipe mobilisée `[à compléter : chef·fe de projet, game designer, UX/UI, développeurs web et RA, ingénieur·e IA, historien·ne, illustrateur·rice 3D, partenaires marocains]`.

## 5. Caractère innovant

- **Un agent IA qui n’invente pas** : réponses limitées à un corpus validé, source affichée, refus explicite hors corpus ; les questions sans réponse alimentent la production de contenus.
- **Lentille du temps** : comparaison directe entre le monument actuel et une restitution hypothétique de 1341, construite avec le comité scientifique.
- **Ijaza** : une récompense finale ancrée dans la tradition des médersas, partageable, qui transforme la visite en recommandation.
- **Pilotage par la donnée** : console du site (fréquentation, progression, apprentissages, questions des visiteurs) pour une amélioration continue.
- **Du jeu en ligne à la visite réelle** : un code de passage relie les deux versions et rend mesurable l’effet du jeu sur la fréquentation.
- **Visite virtuelle sans installation** : la médersa en 3D dans le navigateur, avec les mêmes fiches validées et la même restitution 1341 que la quête, pour préparer la visite ou la vivre à distance.
- **Réutilisable** : moteur de quête et format de contenu transposables aux autres sites de Touraty.

## 6. Indicateurs de suivi (cibles indicatives, année 1)

- 30 % des visiteurs du site équipés de la quête
- 60 % des quêtes terminées (Ijaza)
- Satisfaction ≥ 4,5 / 5
- +15 % de visiteurs de moins de 25 ans
