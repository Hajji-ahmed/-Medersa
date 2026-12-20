/*
 * Contenus de la quête « Talib 1341 ».
 *
 * Les faits historiques sont tirés de sources publiques et DOIVENT être
 * validés par le comité scientifique du projet (historiens, conservation
 * du site) avant toute mise en production. Le récit (Idriss, le « Livre des
 * Étoiles ») est une fiction pédagogique.
 *
 * Contenus séparés du code : en production, ce fichier est remplacé par
 * un export du CMS de la plateforme Touraty (format JSON équivalent).
 */
window.TALIB = window.TALIB || {};

TALIB.site = {
  id: 'ma-sale-medersa-merinide',
  name: 'Médersa Mérinide de Salé',
  nameAr: 'المدرسة المرينية بسلا',
  city: 'Salé',
  founder: 'Sultan mérinide Abou al-Hassan (r. 1331-1348)',
  dates: 'vers 1332-1333 → 1341-1342',
};

TALIB.levels = [
  { min: 0, name: 'Visiteur curieux' },
  { min: 250, name: 'Talib' },
  { min: 500, name: 'Copiste' },
  { min: 800, name: 'Lettré de Salé' },
];

TALIB.profiles = [
  { id: 'explorateur', label: 'Explorateur', hint: 'Adulte · 45 min', icon: 'compass' },
  { id: 'famille', label: 'En famille', hint: 'Enfants 8-12 ans · 35 min', icon: 'family' },
  { id: 'classe', label: 'Sortie scolaire', hint: 'Collège · lycée · 60 min', icon: 'school' },
];

TALIB.languages = [
  { id: 'fr', label: 'Français', ready: true },
  { id: 'ar', label: 'العربية', ready: true },
  { id: 'ary', label: 'Darija', ready: false },
  { id: 'zgh', label: 'Tamazight', ready: false },
  { id: 'en', label: 'English', ready: true },
  { id: 'es', label: 'Español', ready: false },
];

TALIB.badges = [
  { id: 'premier-pas', name: 'Premier pas', desc: 'Commencer la quête', icon: 'door' },
  { id: 'oeil', name: 'Œil de lynx', desc: 'Tout trouver sans indice', icon: 'eye' },
  { id: 'zelliji', name: 'Apprenti zelliji', desc: 'Puzzle résolu sans un tour de trop', icon: 'star' },
  { id: 'chroniqueur', name: 'Chroniqueur', desc: 'Frise remise en ordre sans erreur', icon: 'scroll' },
  { id: 'savant', name: 'Esprit savant', desc: 'Défi du maître : 100 %', icon: 'book' },
  { id: 'curieux', name: 'Curieux', desc: '5 questions posées à Idriss', icon: 'chat' },
  { id: 'ijaza', name: 'Ijaza', desc: 'Les 7 feuillets réunis', icon: 'seal' },
  { id: 'voyageur', name: 'Voyageur du temps', desc: 'Quête terminée sur la version Web', icon: 'cloud' },
];

TALIB.stations = [
  {
    id: 'portail',
    num: 1,
    title: 'Le Portail du savoir',
    place: 'Entrée monumentale',
    type: 'ar',
    typeLabel: 'Lentille du temps · RA',
    mission: 'Trouve les 3 éléments-clés du portail avec la Lentille du temps.',
    duration: '6 min',
    xp: 100,
    art: 'portail-aujourdhui.svg',
    artAlt: 'portail-1341.svg',
    focus: '50% 30%',
    story: [
      "Salé, an 742 de l'Hégire — 1341 de notre ère. Tu arrives de ton village avec une lettre de recommandation pour la nouvelle médersa du sultan Abou al-Hassan.",
      "Devant toi : un portail de pierre ocre coiffé d'un auvent de cèdre sculpté. Sur les marches, un talib plus âgé t'attend.",
      "« Je m'appelle Idriss. Le maître a égaré sept feuillets de sa copie de la Risala d'Ibn Abi Zayd : ils sont cachés dans la médersa. Aide-moi à les retrouver ! »",
    ],
    hotspots: [
      { id: 'auvent', x: 50, y: 22, label: "L'auvent de cèdre", fact: "Cet auvent en bois de cèdre sculpté protège le portail. Une inscription qui y figure situe le début des travaux vers 1332-1333." },
      { id: 'frise', x: 50, y: 33, label: 'La frise épigraphique', fact: "Les bandeaux d'écriture font partie du décor : la calligraphie est un art majeur de l'architecture mérinide." },
      { id: 'arc', x: 50, y: 57, label: "L'arc polylobé", fact: "L'arc de l'entrée est festonné de petits lobes, un motif hérité des dynasties almoravide et almohade, typique des portails mérinides." },
    ],
    page: { title: 'Feuillet I — Le Seuil', quote: 'Celui qui franchit ce seuil entre dans la maison du savoir.' },
  },
  {
    id: 'cour',
    num: 2,
    title: 'La Cour de lumière',
    place: 'Patio central',
    type: 'hunt',
    typeLabel: 'Cherche & trouve',
    mission: 'Repère les 4 matières et décors de la cour.',
    duration: '5 min',
    xp: 100,
    art: 'cour.svg',
    focus: '50% 55%',
    story: [
      "Idriss te fait entrer. Le bruit de la rue s'éteint : la cour, étroite et lumineuse, est entourée d'une galerie.",
      'Chaque surface est couverte de décor : zellige, plâtre ciselé, bois de cèdre.',
      "« Le deuxième feuillet est caché là où se rencontrent les arts de la médersa », chuchote Idriss.",
    ],
    hotspots: [
      { id: 'zellige', x: 32.5, y: 75, label: 'Les colonnes de zellige', fact: 'Le zellige est une mosaïque de petites pièces de terre cuite émaillée, taillées une à une à la main par le maâlem.' },
      { id: 'stuc', x: 21, y: 45, label: 'Le plâtre ciselé', fact: "Le plâtre (gebs) est sculpté lorsqu'il est encore frais : entrelacs, palmettes et calligraphie couvrent les murs." },
      { id: 'cedre', x: 50, y: 19, label: 'La galerie de cèdre', fact: "Le cèdre de l'Atlas, résistant et parfumé, est sculpté pour les galeries, les auvents et les plafonds." },
      { id: 'vasque', x: 50, y: 95, label: "Le point d'eau", fact: "Au centre de la cour, l'eau apporte fraîcheur et reflets de lumière." },
    ],
    page: { title: 'Feuillet II — La Lumière', quote: 'La lumière descend du ciel et se pose sur chaque motif.' },
  },
  {
    id: 'colonnes',
    num: 3,
    title: "Les Colonnes d'étoiles",
    place: 'Galerie de la cour',
    type: 'zellige',
    typeLabel: 'Puzzle du maâlem',
    mission: "Fais pivoter les carreaux pour reformer l'étoile à huit branches.",
    duration: '4 min',
    xp: 100,
    art: 'cour.svg',
    focus: '30% 75%',
    story: [
      'Les colonnes de la galerie sont habillées de zellige, un décor remarquable de la médersa de Salé.',
      "Le maître zelliji a laissé un panneau d'essai… mais un apprenti maladroit a fait tourner les carreaux.",
      "« Remets l'étoile dans le bon sens et le troisième feuillet apparaîtra », dit Idriss.",
    ],
    fact: "L'étoile à huit branches naît de deux carrés superposés et tournés de 45°. Tout le zellige repose sur la géométrie, tracée au compas et à la règle.",
    page: { title: "Feuillet III — L'Étoile", quote: "Deux carrés qui s'embrassent font naître une étoile." },
  },
  {
    id: 'plaque',
    num: 4,
    title: 'La Plaque de fondation',
    place: 'Galerie nord-ouest',
    type: 'chrono',
    typeLabel: 'Frise chronologique',
    mission: "Remets les événements dans l'ordre chronologique.",
    duration: '4 min',
    xp: 100,
    art: 'cour.svg',
    focus: '15% 45%',
    story: [
      "Dans la galerie nord-ouest, une plaque de marbre gravée garde la mémoire de l'achèvement des travaux.",
      'Mais les dates se sont mélangées dans la tête d’Idriss !',
      'Aide-le à remettre les événements dans le bon ordre pour reconstituer le quatrième feuillet.',
    ],
    events: [
      { order: 1, year: '1269', label: "Les Mérinides prennent Marrakech : fin de l'empire almohade" },
      { order: 2, year: '1331', label: 'Abou al-Hassan devient sultan mérinide' },
      { order: 3, year: '1332-1333', label: "Début des travaux, d'après l'inscription de l'auvent" },
      { order: 4, year: '1341-1342', label: 'Achèvement de la médersa (plaque de fondation)' },
      { order: 5, year: '1351', label: "Mort d'Abou al-Hassan, inhumé à Chellah" },
    ],
    page: { title: 'Feuillet IV — Le Temps', quote: 'Le marbre se souvient quand les hommes oublient.' },
  },
  {
    id: 'oratoire',
    num: 5,
    title: "L'Oratoire des maîtres",
    place: 'Salle de prière',
    type: 'quiz',
    typeLabel: 'Défi du maître',
    mission: 'Réponds aux 5 questions du maître.',
    duration: '5 min',
    xp: 100,
    art: 'cour.svg',
    focus: '50% 70%',
    story: [
      "Au fond de la cour s'ouvre la salle de prière, où le maître réunit aussi ses étudiants.",
      "Il pose son calame et te regarde avec bienveillance.",
      "« Avant de te confier le cinquième feuillet, voyons ce que tu as appris. »",
    ],
    quiz: [
      {
        q: 'Qui a fondé la médersa de Salé ?',
        options: ['Le sultan mérinide Abou al-Hassan', "L'émir almoravide Youssef Ibn Tachfine", 'Le calife almohade Yacoub al-Mansour', 'Le sultan alaouite Moulay Ismaïl'],
        answer: 0,
        explain: "La médersa porte aussi son nom : « médersa Abou al-Hassan ». Il a régné de 1331 à 1348 et il est mort en 1351.",
      },
      {
        q: 'À quoi servait une médersa ?',
        options: ['Loger et former les étudiants (tolba)', 'Abriter une garnison', 'Servir de marché couvert', "Accueillir la cour du sultan l'été"],
        answer: 0,
        explain: 'Les tolba y logeaient et y étudiaient le Coran, le droit, la grammaire arabe…',
      },
      {
        q: "Comment l'hébergement des étudiants était-il financé ?",
        options: ['Par un loyer payé chaque mois', 'Par des biens habous (waqf), dont des revenus de souks', 'Par un impôt sur la pêche', 'Par les pèlerins de passage'],
        answer: 1,
        explain: 'Des revenus, notamment de boutiques et de souks, étaient consacrés à la médersa : les étudiants étaient logés gratuitement.',
      },
      {
        q: 'Quel bois noble est sculpté pour les galeries et les auvents ?',
        options: ['Le palmier', "Le cèdre de l'Atlas", "L'olivier", 'Le chêne-liège'],
        answer: 1,
        explain: "Le cèdre de l'Atlas est apprécié pour sa résistance, son parfum et la finesse de sa sculpture.",
      },
      {
        q: 'Quelle dynastie a rebâti la Grande Mosquée voisine, en 1196 ?',
        options: ['Les Almohades', 'Les Mérinides', 'Les Saadiens', 'Les Alaouites'],
        answer: 0,
        explain: 'Le calife almohade Yacoub al-Mansour la fait reconstruire en 1196. Un siècle et demi plus tard, la médersa mérinide vient l’épauler comme foyer de savoir.',
      },
    ],
    page: { title: 'Feuillet V — La Parole', quote: 'Le maître parle, le talib écoute, le savoir grandit.' },
  },
  {
    id: 'cellules',
    num: 6,
    title: 'Les Chambres des tolba',
    place: 'Étages',
    type: 'chat',
    typeLabel: 'Dialogue avec Idriss · IA',
    mission: 'Pose 2 questions à Idriss, ton compagnon IA.',
    duration: '5 min',
    xp: 100,
    art: 'cour.svg',
    focus: '50% 15%',
    story: [
      'Un escalier étroit mène aux étages, où logent les étudiants.',
      "Les cellules sont petites et, fait singulier à Salé, elles n'ont pas de fenêtres donnant sur la cour.",
      "Idriss s'assied près de ta porte : « Pose-moi tes questions sur la vie à la médersa… le sixième feuillet est dans ma mémoire. »",
    ],
    chatGoal: 2,
    page: { title: 'Feuillet VI — La Veille', quote: 'À la lueur de la lampe, chaque question est une porte.' },
  },
  {
    id: 'terrasse',
    num: 7,
    title: 'La Terrasse des deux rives',
    place: 'Toit-terrasse',
    type: 'panorama',
    typeLabel: 'Panorama · RA',
    mission: 'Identifie les 3 repères du paysage.',
    duration: '5 min',
    xp: 150,
    art: 'terrasse.svg',
    focus: '50% 45%',
    story: [
      'Par une ouverture, tu te hisses sur le toit. Le vent de l’Atlantique, les terrasses blanches de Salé, le fleuve… et en face, Rabat.',
      "Le dernier feuillet s'est envolé !",
      'Retrouve-le en identifiant les repères du paysage.',
    ],
    hotspots: [
      { id: 'minaret', x: 21, y: 43, label: 'Le minaret de la Grande Mosquée', fact: "La médersa jouxte la Grande Mosquée de Salé, dont l'édifice actuel remonte à l'époque almohade." },
      { id: 'regreg', x: 62, y: 50.5, label: 'Le Bou Regreg', fact: "Le fleuve Bou Regreg sépare Salé de Rabat avant de se jeter dans l'océan Atlantique." },
      { id: 'rabat', x: 75, y: 36, label: 'La rive de Rabat', fact: 'Sur la rive opposée, Rabat. La tour Hassan, minaret inachevé de l’époque almohade, se dresse face au fleuve.' },
    ],
    page: { title: 'Feuillet VII — Les Deux Rives', quote: 'Du haut du savoir, on voit plus loin que le fleuve.' },
  },
];

TALIB.facts = [
  "La médersa est aussi appelée « médersa Abou al-Hassan », du nom de son fondateur.",
  "D'après ses inscriptions, le chantier a duré une dizaine d'années, de 1332-1333 à 1341-1342.",
  "À Salé, les chambres des étudiants n'ont pas de fenêtres sur la cour : une particularité parmi les médersas mérinides.",
  'Le logement des étudiants était gratuit, financé par des biens habous.',
  'Depuis le toit-terrasse, la vue porte sur Salé, le Bou Regreg et Rabat.',
];

/* Base de connaissances d’Idriss (maquette : appariement par mots-clés).
 * En production : LLM + RAG sur un corpus validé, garde-fous et citations. */
TALIB.nour = {
  intro: "Salam ! Je suis Idriss, talib de la médersa. Je suis un personnage fictif animé par une IA : je ne réponds qu'à partir de sources vérifiées. Que veux-tu savoir ?",
  suggestions: [
    'Qui a construit la médersa ?',
    'Comment vivaient les étudiants ?',
    "C'est quoi le zellige ?",
    'Qui payait pour les étudiants ?',
    'Que voit-on depuis la terrasse ?',
  ],
  fallback: "Bonne question ! Je préfère ne pas inventer : je ne parle que de ce que les historiens du projet ont vérifié. Essaie une question sur le fondateur, les étudiants, le zellige, le cèdre ou la terrasse — ou demande à un médiateur sur place.",
  kb: [
    { id: 'fondateur', strong: ['fond', 'sultan', 'abou al', 'abu', 'hassan', 'hasan', 'construit', 'bâti', 'bati', 'qui a'], weak: ['roi'], a: "La médersa a été fondée par le sultan mérinide Abou al-Hassan Ali, qui a régné de 1331 à 1348 (il meurt en 1351). On l'appelle d'ailleurs aussi « médersa Abou al-Hassan »." },
    { id: 'date', strong: ['quand', 'date', 'année', 'annee', 'siècle', 'siecle', '1341', '1333', 'âge', 'age', 'vieille', 'ancien'], weak: [], a: "D'après les inscriptions, les travaux ont commencé vers 1332-1333 (inscription de l'auvent d'entrée) et se sont achevés en 1341-1342 (plaque de fondation en marbre de la galerie nord-ouest). La médersa a donc près de 700 ans !" },
    { id: 'medersa', strong: ['servait', 'sert', 'rôle', 'role', 'fonction', 'école', 'ecole', 'apprend', 'enseign', 'cours', 'collège', 'college'], weak: ['médersa', 'medersa', 'madrasa'], a: "Une médersa est un collège où logeaient et étudiaient les tolba. On y apprenait le Coran, le droit (fiqh), la grammaire arabe… Les leçons se donnaient dans la salle de prière ou autour de la cour." },
    { id: 'tolba', strong: ['vivai', 'vie', 'chambre', 'cellule', 'dorm', 'loge', 'tolba', 'talib', 'élève', 'eleve', 'nuit', 'mange', 'fenêtre', 'fenetre'], weak: ['étudiant', 'etudiant'], a: "Les tolba logeaient dans de petites cellules aux étages. Particularité de Salé : ces chambres n'ont pas de fenêtres donnant sur la cour. Le logement était gratuit, offert par le sultan aux étudiants venus parfois de loin." },
    { id: 'habous', strong: ['pay', 'argent', 'gratuit', 'financ', 'waqf', 'habous', 'souk', 'coût', 'cout', 'bourse'], weak: [], a: "L'entretien de la médersa et des étudiants était assuré par des biens habous (waqf) : des revenus, notamment de boutiques et de souks de Salé, lui étaient consacrés. Les étudiants étaient ainsi logés gratuitement." },
    { id: 'zellige', strong: ['zellige', 'zelij', 'mosaïque', 'mosaique', 'carreau', 'étoile', 'etoile', 'colonne', 'géométri', 'geometri'], weak: ['motif'], a: "Le zellige est une mosaïque de petites pièces de terre cuite émaillée, taillées à la main par le maâlem zelliji. À Salé, même les colonnes de la galerie en sont revêtues. Les motifs reposent sur la géométrie, comme l'étoile à huit branches." },
    { id: 'cedre', strong: ['bois', 'cèdre', 'cedre', 'auvent', 'plafond', 'corbeau', 'menuis'], weak: ['sculpt'], a: "Le cèdre de l'Atlas est le bois noble de l'architecture marocaine : résistant, parfumé, facile à sculpter. On le retrouve dans l'auvent de l'entrée et dans les galeries des étages." },
    { id: 'stuc', strong: ['plâtre', 'platre', 'stuc', 'gebs', 'gibs', 'ciselé', 'cisele'], weak: ['mur', 'décor', 'decor', 'sculpt'], a: "Le plâtre ciselé (gebs) est taillé lorsqu'il est encore frais. Les artisans y creusent entrelacs, palmettes, rosaces et inscriptions calligraphiées." },
    { id: 'inscription', strong: ['inscription', 'écrit', 'ecrit', 'calligraph', 'plaque', 'marbre', 'poème', 'poeme', 'texte'], weak: ['arabe', 'lettre'], a: "La médersa porte plusieurs inscriptions : celle de l'auvent d'entrée évoque le début des travaux, et une plaque de marbre de la galerie nord-ouest date leur achèvement (1341-1342). Pour le texte exact, demande à un médiateur : je ne veux rien inventer !" },
    { id: 'merinides', strong: ['mérinide', 'merinide', 'marinide', 'dynastie', 'fès', 'fes'], weak: [], a: "Les Mérinides sont une dynastie berbère zénète qui a régné sur le Maroc du XIIIe au XVe siècle, avec Fès pour capitale. Ils ont fondé de nombreuses médersas : à Fès, à Meknès, à Salé…" },
    { id: 'terrasse', strong: ['terrasse', 'toit', 'vue', 'rabat', 'fleuve', 'regreg', 'panorama', 'océan', 'ocean'], weak: [], a: "Depuis le toit-terrasse, la vue s'étend sur les toits de Salé et, de l'autre côté du Bou Regreg, sur Rabat." },
    { id: 'mosquee', strong: ['mosquée', 'mosquee', 'minaret', 'prière', 'priere', 'prier', 'mihrab', 'oratoire'], weak: [], a: "La médersa est voisine de la Grande Mosquée de Salé, dont l'édifice actuel remonte à l'époque almohade. Dans la médersa, une salle de prière accueillait aussi les leçons." },
    { id: 'sale', strong: ['ville', 'médina', 'medina'], weak: ['salé'], a: "Salé s'étend sur la rive nord du Bou Regreg, face à Rabat. Sa médina abrite la Grande Mosquée, la médersa mérinide et de nombreux monuments, témoins d'une longue tradition savante et commerçante." },
    { id: 'restauration', strong: ['restauration', 'restauré', 'restaurer', 'rénov', 'renov', 'conserv', 'protég', 'proteg'], weak: ['état', 'etat'], a: "La médersa a bénéficié de plusieurs campagnes de restauration, la plus récente dans les années 2000. Les détails seront précisés avec les équipes de conservation du site." },
    { id: 'jeu', strong: ['aide', 'jeu', 'feuillet', 'quête', 'quete', 'indice', 'points', 'xp', 'badge', 'ijaza'], weak: ['comment'], a: "Ta quête : retrouver les 7 feuillets de la Risala du maître, un par étape du parcours. Chaque mission rapporte des points ; les 7 feuillets réunis te valent une Ijaza, le certificat que les maîtres remettaient à leurs élèves." },
    { id: 'salut', strong: ['bonjour', 'salam', 'salut', 'hello', 'bonsoir', 'merci', 'ça va', 'ca va'], weak: [], a: "Salam ! Ravi de t'accompagner. Pose-moi une question sur la médersa, ses bâtisseurs ou ses étudiants." },
  ],
};

// Base française figée : les traductions (lang/ar.js, lang/en.js) s'appliquent dessus par identifiant.
TALIB.BASE = JSON.parse(JSON.stringify({
  site: TALIB.site, levels: TALIB.levels, profiles: TALIB.profiles, languages: TALIB.languages,
  badges: TALIB.badges, stations: TALIB.stations, facts: TALIB.facts, nour: TALIB.nour,
}));
