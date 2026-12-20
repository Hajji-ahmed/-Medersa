# Visite virtuelle de la médersa — brainstorming et choix

> Note de travail pour le dossier (AMI Gamification Lab, Domaine B — Médersa Mérinide de Salé).
> La maquette correspondante se trouve dans [`visite.html`](../visite.html).

## 1. Pourquoi une visite virtuelle ?

La quête sur site (version mobile) et le jeu à distance (version Web) racontent la médersa. La visite virtuelle permet, elle, de **s’y promener librement**, sans enjeu de jeu :

- **avant la visite**, pour donner envie et préparer le parcours (familles, groupes, agences) ;
- **en classe**, sur tableau interactif, avec un enseignant qui guide le regard ;
- **pour les publics empêchés** (mobilité réduite, éloignement, hospitalisation) : le monument a des étages et une terrasse peu accessibles ;
- **à l’international**, comme vitrine du patrimoine de Salé sur Touraty Morocco ;
- **après la visite**, pour revoir un détail ou partager un souvenir.

## 2. Brainstorming : les pistes envisagées

| Piste | Ce que ça apporte | Limites | Verdict |
|---|---|---|---|
| **Panoramas 360° photographiques** (prises de vue sur site, navigation de point en point) | Réalisme immédiat, production rapide (1 à 2 jours de prise de vue) | Pas de liberté de mouvement, lumière figée | ✅ pour la production |
| **Jumeau numérique 3D** (photogrammétrie ou scanner laser) | Fidélité au centimètre, utile aussi pour la conservation du site | Coût et poids des fichiers, traitement long | ✅ phase 2, avec les équipes de conservation |
| **Reconstitution 3D stylisée temps réel** (WebGL) | Légère, cohérente avec l’identité visuelle, permet de montrer 1341 | Moins réaliste qu’une photo | ✅ **retenue pour la maquette** |
| **Réalité virtuelle au casque** (WebXR) | Immersion maximale, effet « waouh » en salle ou au musée | Matériel requis, usage collectif limité | 🔜 option pour un espace d’accueil |
| **Visite guidée en direct** (médiateur à distance pour les classes) | Lien humain, questions-réponses | Créneaux, personnel | 🔜 offre complémentaire pour les écoles |
| **Mode « 1341 / aujourd’hui »** | Fait comprendre la restauration et la vie du lieu | Restitution à valider scientifiquement | ✅ sur le portail dans la maquette |
| **Audioguide trilingue + audiodescription** | Accessibilité, confort | Enregistrements à produire | ✅ synthèse vocale dans la maquette, voix réelles ensuite |
| **Défis dans la visite** (trouver un détail, quiz, carte postale) | Engagement des jeunes | Risque de doublon avec la quête | 🔜 léger, renvoie vers la quête |
| **Langue des signes (vidéos)** | Inclusion des visiteurs sourds | Production vidéo | 🔜 production |

## 3. Ce que montre la maquette

Une **visite 3D temps réel** de la médersa, dans le navigateur (ordinateur, tablette, téléphone), en **français, arabe et anglais** :

- un **écran d’accueil** qui laisse choisir la langue, puis « Visite guidée (audio) » ou « Explorer librement » ;
- **6 lieux** reliés entre eux : le parvis, la cour, la salle de prière, les étages, une cellule d’étudiant, la terrasse, et **21 points d’information** (les mêmes textes validés que la quête) ;
- **regarder à 360°** en faisant glisser (souris, doigt, flèches du clavier) ; zoom à la molette ou en pinçant ; **gyroscope** du téléphone sur mobile ;
- **flèches** pour passer d’un lieu à l’autre, **points d’information** avec fiches lues à voix haute dans la langue choisie ;
- **visite guidée automatique** : la caméra se tourne vers chaque détail et la fiche est lue ;
- **« Remonter le temps »** devant le portail : le portail de 1341 (restitution hypothétique) apparaît en fondu ;
- **plan** cliquable et **liste des points d’intérêt** (accessible au clavier et aux lecteurs d’écran) ;
- personnages de l’histoire (Idriss, le maâlem, le maître et ses élèves) présents dans les lieux.

Les décors sont des reconstitutions stylisées générées à partir des illustrations du projet : ce ne sont pas des relevés. Les dimensions sont approximatives.

| | |
|---|---|
| ![Accueil de la visite](captures/visite-00-accueil.jpg) | ![Le parvis](captures/visite-01-parvis.jpg) |
| ![La cour](captures/visite-02-cour.jpg) | ![La salle de prière](captures/visite-03-oratoire.jpg) |
| ![Les étages](captures/visite-04-etages.jpg) | ![Une cellule de talib](captures/visite-05-cellule.jpg) |
| ![La terrasse](captures/visite-06-terrasse.jpg) | ![Remonter le temps · 1341](captures/visite-07-remonter-le-temps.jpg) |
| ![Visite guidée](captures/visite-08-visite-guidee.jpg) | ![En arabe](captures/visite-09-arabe.jpg) |

![Sur téléphone : accueil, parvis, fiche du mihrab](captures/visite-10-mobile.jpg)

**Technique** : three.js (WebGL), aucune dépendance de compilation ; chaque lieu est une petite scène chargée à la demande (textures générées en SVG, mises en cache) ; même système de langues que la quête (`assets/js/i18n.js`) ; événements anonymes `entered`, `viewed`, `played`, `used`, `changed` vers Touraty ; repli vers la version Web si le navigateur ne gère pas WebGL.

## 4. Passage en production

1. **Prise de vue** : panoramas 360° HDR aux 6 points de vue (et plus : galeries, escalier), drone pour la terrasse et le parvis si autorisé.
2. **Relevé 3D** (option) : photogrammétrie de la cour et du portail, maillage allégé pour le Web.
3. **Restitution 1341** : construite avec le comité scientifique, signalée comme hypothétique.
4. **Contenus** : fiches validées, voix off trilingue enregistrée, audiodescription.
5. **Intégration Touraty** : même moteur, même format de contenus et mêmes événements anonymes que la quête.
6. **Performance** : chargement progressif, version allégée pour les connexions lentes, mise en cache hors ligne.
7. **Casques VR** : activation WebXR pour un espace d’accueil (Office du tourisme, musée).

## 5. Indicateurs proposés

- Nombre de visites virtuelles et durée moyenne
- Lieux les plus vus, fiches les plus ouvertes, usage de la visite guidée
- Part des visiteurs virtuels qui viennent ensuite sur site (code de passage, enquête)
- Usage en classe (mode tableau interactif)
