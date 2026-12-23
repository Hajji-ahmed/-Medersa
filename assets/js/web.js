/*
 * Talib 1341 · Édition Web — jeu d'exploration (maquette).
 * En 3D à la première personne (monde3d.js) quand le navigateur le permet,
 * sinon en 2D (défilement latéral). On y apprend l'histoire réelle de la médersa
 * (chronique datée, personnages du lieu), dans un récit de fiction assumé.
 * 2D : ← → / Q D, E, J, M, N, Échap ; 3D : ZQSD / WASD ou flèches, souris, E.
 * Même récit, mêmes contenus et mêmes badges que la version mobile ;
 * se termine par un code de passage à présenter lors de la visite sur site.
 * Trilingue (français, arabe, anglais) : les textes sont écrits en français
 * et traduits à l'affichage (voir i18n.js et lang/).
 */
(function () {
  'use strict';

  var T = window.TALIB, A = T.webArt, icon = T.icon, sfx = T.sfx, _ = T._, N_ = T.N_;
  var KEY = 'talib1341.web.v1';
  var FLOOR = 640, VH = 720, SPEED = 330;
  var ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  T.initLang();
  var ORDER = T.stations.map(function (s) { return s.id; });

  // Affichage : 3D à la première personne par défaut, 2D si choisi ou sans WebGL.
  var MODE_KEY = 'talib1341.webmode';
  var MODE = (function () {
    var q = (location.search.match(/[?&]mode=(2d|3d)\b/) || [])[1], saved = null;
    try { saved = localStorage.getItem(MODE_KEY); } catch (e) { /* ignore */ }
    var m = q || saved || '3d';
    return m === '3d' && !(T.monde3d && T.monde3d.supported()) ? '2d' : m;
  })();

  // Téléphone et tablette : ni clavier ni souris. Aucune touche n'y est montrée (.doigt, web.css) et ces phrases s'y disent autrement.
  var DOIGT = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  var AU_DOIGT = {
    'Approche-toi du portail et appuie sur E : la Lentille du temps te montrera son secret.': N_('Approche-toi du portail et touche-le : la Lentille du temps te montrera son secret.'),
    'Je t’attends dans la cour. Et si tu as une question, appelle-moi avec la touche N !': N_('Je t’attends dans la cour. Et si tu as une question, touche la bulle en haut de l’écran !'),
    'Contrôles : ZQSD, WASD ou flèches pour marcher, glisser pour regarder, clic pour aller vers un lieu ou agir, E pour agir, J journal, M carte, N Idriss, Échap menu.': N_('Contrôles : glisse le doigt pour regarder, touche le sol pour avancer, touche une personne ou un objet pour agir.'),
    'Contrôles : ← → ou Q/D pour marcher, E pour agir, J journal, M carte, N Idriss, Échap menu. Souris ou tactile : clique pour te déplacer et interagir.': N_('Contrôles : touche le sol pour avancer, touche une personne ou un objet pour agir.'),
    'Clavier : flèches pour déplacer la lentille, Entrée pour examiner.': '',
    'Clavier : Tab pour choisir, R pour pivoter, Entrée pour prendre puis poser.': '',
    'Fais glisser le paysage (ou utilise les flèches) pour placer un repère au centre du viseur, puis identifie-le.': N_('Fais glisser le paysage pour placer un repère au centre du viseur, puis identifie-le.'),
    'Identifier (E)': N_('Identifier'),
    'Ces pages rejoignent ta chronique (touche J).': N_('Ces pages rejoignent ta chronique.'),
  };
  if (DOIGT) {
    document.body.classList.add('doigt');
    _ = function (s, v) { return T._(AU_DOIGT[s] != null ? AU_DOIGT[s] : s, v); };
  }

  /* ================================================================== */
  /* État                                                                */
  /* ================================================================== */

  function defaults() {
    return { v: 1, voice: true, mic: false, started: false, name: '', xp: 0, pages: [], badges: [], facts: [], chrono: [], flags: {}, visited: {}, scene: 'parvis', x: 260, p3: null, sound: true, chatAsked: 0, code: null, startedAt: null };
  }
  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY));
      if (s && s.v === 1) {
        var d = defaults(); for (var k in s) d[k] = s[k];
        if (d.flags && d.flags.metNour) { d.flags.metIdriss = true; delete d.flags.metNour; } // parties commencées avec l'ancien compagnon
        return d;
      }
    } catch (e) { /* stockage indisponible */ }
    return defaults();
  }
  var S = load();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* mode privé */ } }
  sfx.set(S.sound);

  var session = Math.random().toString(36).slice(2, 10);
  function track(verb, object, extra) {
    var e = { ts: new Date().toISOString(), session: session, site: T.site.id, platform: 'web', lang: T.lang, verb: verb, object: object };
    if (extra) for (var k in extra) e[k] = extra[k];
    if (window.parent && window.parent !== window) { try { window.parent.postMessage({ type: 'talib:event', event: e }, '*'); } catch (err) { /* ignore */ } }
  }

  function st(id) { for (var i = 0; i < T.stations.length; i++) if (T.stations[i].id === id) return T.stations[i]; return null; }
  function done(id) { return S.pages.indexOf(id) !== -1; }
  function canDo(id) {
    var i = ORDER.indexOf(id);
    if (i === 0) return !!S.flags.metIdriss;
    for (var j = 0; j < i; j++) if (!done(ORDER[j])) return false;
    return true;
  }
  function levelOf(xp) {
    var L = T.levels, cur = L[0], next = null;
    for (var i = 0; i < L.length; i++) if (xp >= L[i].min) { cur = L[i]; next = L[i + 1] || null; }
    return { cur: cur, next: next };
  }
  function award(id) { if (S.badges.indexOf(id) !== -1) return false; S.badges.push(id); track('earned', 'badge:' + id); return true; }
  function badge(id) { for (var i = 0; i < T.badges.length; i++) if (T.badges[i].id === id) return T.badges[i]; return null; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function h(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

  /* ================================================================== */
  /* Savoirs (codex)                                                     */
  /* ================================================================== */

  var FACTS = {
    mosquee: [N_('La Grande Mosquée'), N_("Voisine de la médersa, la Grande Mosquée de Salé doit son édifice actuel à l'époque almohade.")],
    niche: [N_('La fontaine de la rue'), N_("Coiffée de tuiles vertes et tapissée de zellige, cette fontaine est accolée à la façade, à côté du portail. Le plan de la médersa publié en 1921 la signale déjà.")],
    panneau: [N_('Médersa Abou al-Hassan'), N_('Fondée par le sultan mérinide Abou al-Hassan (r. 1331-1348), la médersa logeait et formait les étudiants venus à Salé.')],
    plaque: [N_('La plaque de fondation'), N_("Une plaque de marbre, dans la galerie nord-ouest, date l'achèvement de la médersa en 1341-1342.")],
    etoile: [N_("L'étoile à huit branches"), null],
    mihrab: [N_('Le mihrab'), N_('La niche du mihrab indique la direction de la prière (qibla). Stuc, zellige et calligraphie y sont concentrés.')],
    eleves: [N_('Les tolba'), N_('Les étudiants mémorisent leurs leçons et les recopient : le savoir passe par la voix et par l’écriture.')],
    cellules: [N_('Des chambres sans vue'), N_("À Salé, les chambres des étudiants n'ont pas de fenêtres donnant sur la cour : une particularité parmi les médersas mérinides.")],
    natte: [N_('Une cellule de talib'), N_('Les tolba dormaient dans ces petites cellules, logés gratuitement grâce aux biens habous.')],
    ecritoire: [N_("L'écritoire"), N_('Calame, encrier, papier : on étudiait le Coran, le droit (fiqh) et la grammaire arabe.')],
    astrolabe: [N_("L'astrolabe"), N_("Instrument d'astronomie utilisé notamment par le muwaqqit, chargé de calculer les heures de prière.")],
    maalem: [N_('Le geste du maâlem'), N_('Chaque pièce de zellige est taillée à la main, puis les pièces sont assemblées face contre terre avant d’être scellées.')],
    habous: [N_('Les biens habous'), N_('Des boutiques et des souks de Salé étaient constitués en habous au profit de la médersa : leurs loyers payaient l’entretien, les maîtres et le pain des étudiants.')],
  };
  var HS_STATIONS = ['portail', 'cour', 'terrasse'];
  HS_STATIONS.forEach(function (sid) { st(sid).hotspots.forEach(function (hs) { FACTS[hs.id] = [null, null]; }); });
  var FACT_IDS = Object.keys(FACTS);

  // Titre et texte d'un savoir dans la langue courante (contenus d'étapes ou chaînes traduites).
  function fact(id) {
    for (var i = 0; i < HS_STATIONS.length; i++) {
      var s = st(HS_STATIONS[i]);
      for (var j = 0; j < s.hotspots.length; j++) if (s.hotspots[j].id === id) return [s.hotspots[j].label, s.hotspots[j].fact];
    }
    if (id === 'etoile') return [_(FACTS.etoile[0]), st('colonnes').fact];
    return [_(FACTS[id][0]), _(FACTS[id][1])];
  }

  function learn(id, silent) {
    if (!FACTS[id]) return false;
    var fresh = S.facts.indexOf(id) === -1;
    if (fresh) { S.facts.push(id); S.xp += 10; save(); updateHUD(); track('learned', 'fact:' + id); }
    if (!silent) { var f = fact(id); factPop(f[0], f[1], fresh); }
    return fresh;
  }

  /* ================================================================== */
  /* Chronique : l'histoire réelle de la médersa, page après page        */
  /* ================================================================== */

  var CHRONO = [
    { id: 'mosquee1028', y: '1028-1029', t: N_('Une grande mosquée pour Salé'), d: N_('La première Grande Mosquée de Salé est fondée : elle devient le cœur religieux de la ville.'), src: N_('Chroniques médiévales') },
    { id: 'mosquee1196', y: '1196', t: N_('Les Almohades rebâtissent la mosquée'), d: N_('Le calife almohade Yacoub al-Mansour fait reconstruire la Grande Mosquée : l’édifice actuel date en grande partie de cette époque.'), src: N_('Chroniques ; architecture du bâtiment') },
    { id: 'raid1260', y: '1260', t: N_('Salé surprise par la Castille'), d: N_('En septembre 1260, une flotte castillane attaque Salé et l’occupe une quinzaine de jours. Le sultan mérinide Abou Youssef Yacoub reprend la ville, puis la fortifie : la porte Bab Mrisa ouvre sur un arsenal relié au fleuve.'), src: N_('Chroniques arabes (Ibn Khaldoun) et castillanes') },
    { id: 'merinides1269', y: '1269', t: N_('Les Mérinides au pouvoir'), d: N_('Les Mérinides prennent Marrakech : l’empire almohade disparaît et les nouveaux sultans règnent depuis Fès.'), src: N_('Chroniques médiévales') },
    { id: 'saffarine1271', y: '1271', t: N_('La première médersa mérinide'), d: N_('La médersa Saffarine ouvre à Fès. Les Mérinides multiplient ensuite ces collèges, qui logent et nourrissent les étudiants venus de loin.'), src: N_('Bâtiment conservé à Fès') },
    { id: 'sultan1331', y: '1331', t: N_('Abou al-Hassan, sultan'), d: N_('Abou al-Hassan Ali devient sultan mérinide. Il prend Tlemcen en 1337 et étend son royaume vers l’est.'), src: N_('Chroniques médiévales') },
    { id: 'chantier1333', y: '1332-1333', t: N_('Le chantier commence'), d: N_('Les travaux de la médersa de Salé commencent, d’après l’inscription sculptée dans le cèdre de l’auvent (733 de l’Hégire).'), src: N_('Inscription de l’auvent') },
    { id: 'tarifa1340', y: '1340', t: N_('La défaite du Río Salado'), d: N_('Allié au royaume de Grenade, Abou al-Hassan est battu près de Tarifa par les rois de Castille et de Portugal : c’est la dernière grande expédition marocaine en Andalousie.'), src: N_('Chroniques arabes et chrétiennes') },
    { id: 'fin1341', y: '1341-1342', t: N_('La médersa est achevée'), d: N_('Une plaque de marbre, dans la galerie nord-ouest de la cour, date l’achèvement des travaux : 742 de l’Hégire.'), src: N_('Plaque de fondation') },
    { id: 'chellah1351', y: '1348-1351', t: N_('La fin d’un règne'), d: N_('Détrôné par son fils Abou Inan en 1348, Abou al-Hassan meurt en 1351. Il repose dans la nécropole mérinide de Chellah, à Rabat, de l’autre côté du fleuve.'), src: N_('Chroniques ; tombeau de Chellah'), later: true },
    { id: 'khatib1360', y: N_('vers 1359-1362'), t: N_('Ibn al-Khatîb en exil à Salé'), d: N_('Le poète et vizir de Grenade Lisan ad-Din Ibn al-Khatîb vit son exil à Salé, sous la protection des sultans mérinides.'), src: N_('Ses propres écrits'), later: true },
    { id: 'resto1921', y: '1921', t: N_('Une première restauration'), d: N_('Sous le Protectorat, une campagne de restauration de la médersa commence.'), src: N_('Documents de restauration'), later: true },
    { id: 'resto2005', y: '2005', t: N_('La médersa restaurée'), d: N_('Après une nouvelle restauration, la médersa, la seule encore visible dans la médina de Salé, accueille aujourd’hui les visiteurs.'), src: N_('Documents de restauration'), later: true },
  ];
  function chronoOf(id) { for (var i = 0; i < CHRONO.length; i++) if (CHRONO[i].id === id) return CHRONO[i]; return null; }
  var chronoQueue = [], chronoTm = null;
  // Nouvelle page de chronique : +10 XP, annonce groupée si plusieurs pages arrivent ensemble.
  function chronicle(id, silent) {
    var c = chronoOf(id);
    if (!c || S.chrono.indexOf(id) !== -1) return false;
    S.chrono.push(id); S.xp += 10; save(); updateHUD();
    track('learned', 'chronique:' + id);
    if (silent) return true;
    chronoQueue.push(c);
    clearTimeout(chronoTm);
    chronoTm = setTimeout(function () {
      var list = chronoQueue.slice(); chronoQueue = [];
      var old = $('.chrono-toast'); if (old) old.remove();
      var t = h('div', 'chrono-toast', '<span class="ic">' + icon('timeline') + '</span><div><small>' + esc(list.length > 1 ? _('Chronique · {n} nouvelles pages · +{xp} XP', { n: list.length, xp: list.length * 10 }) : _('Chronique · nouvelle page · +10 XP')) + '</small>' +
        list.map(function (x) { return '<b><bdi dir="ltr">' + esc(_(x.y)) + '</bdi> — ' + esc(_(x.t)) + '</b>'; }).join('') + '</div>');
      t.setAttribute('role', 'status');
      t.onclick = function () { t.remove(); };
      document.body.appendChild(t);
      sfx.found();
      setTimeout(function () { t.remove(); }, 5200);
    }, 350);
    return true;
  }

  function factPop(title, text, fresh) {
    var old = $('.fact-pop'); if (old) old.remove();
    var p = h('div', 'fact-pop', '<span class="ic">' + icon('book') + '</span><div><small>' + (fresh ? _('Nouveau savoir · +10 XP') : _('Savoir')) + '</small><b>' + esc(title) + '</b><p>' + esc(text) + '</p></div>');
    p.setAttribute('role', 'status');
    p.onclick = function () { p.remove(); };
    document.body.appendChild(p);
    if (fresh) sfx.found(); else sfx.blip();
    setTimeout(function () { p.remove(); }, 6000);
  }

  /* ================================================================== */
  /* Scènes                                                              */
  /* ================================================================== */

  var SCENES = {
    parvis: {
      title: N_('Le parvis'), sub: N_('Médina de Salé · 1341'), W: 2200, min: 110, max: 2120, amb: null,
      spawn: { start: 260, fromCour: 1450 },
      npcs: [{ who: 'nour', x: 1010, show: function () { return !done('portail'); } }, { who: 'gardien', x: 1660 }, { who: 'marchand', x: 1860 }],
      objects: [
        { id: 'mosquee', x: 560, w: 260, h: 470, label: N_('Observer la Grande Mosquée'), act: function () { learn('mosquee'); chronicle('mosquee1028'); chronicle('mosquee1196'); } },
        { id: 'nour', x: 1010, w: 100, h: 180, label: N_('Parler à Idriss'), show: function () { return !done('portail'); }, quest: function () { return !S.flags.metIdriss; }, act: function () { talkIdrissParvis(); } },
        { id: 'niche', x: 1173, w: 96, h: 180, label: N_('Observer la fontaine'), act: function () { learn('niche'); } },
        { id: 'portail', x: 1450, w: 300, h: 500, label: function () { return done('portail') ? N_('Entrer dans la médersa') : N_('Observer le portail · Lentille du temps'); },
          quest: function () { return S.flags.metIdriss && !done('portail'); },
          act: function () {
            if (done('portail')) return goScene('cour', 'fromParvis');
            if (!S.flags.metIdriss) return talk([{ who: 'nour', t: N_('Hé ! Viens d’abord me voir, juste là, avant d’entrer.') }]);
            lensGame();
          } },
        { id: 'gardien', x: 1660, w: 90, h: 180, label: N_('Parler au gardien'), quest: function () { return !S.flags.metGardien; }, act: function () { talkGardien(); } },
        { id: 'marchand', x: 1860, w: 90, h: 180, label: N_('Parler au marchand'), quest: function () { return !S.flags.metMarchand; }, act: function () { talkMarchand(); } },
        { id: 'panneau', x: 2040, w: 120, h: 190, label: N_('Lire le panneau'), act: function () { learn('panneau'); } },
      ],
    },
    cour: {
      title: N_('La cour de lumière'), sub: N_('Médersa Abou al-Hassan'), W: 2600, min: 150, max: 2480, amb: 'fontaine',
      spawn: { fromParvis: 260, fromOratoire: 1800, fromEtages: 2390 },
      npcs: [{ who: 'nour', x: 400 }, { who: 'maalem', x: 800 }, { who: 'nadhir', x: 1150 }],
      objects: [
        { id: 'sortie', x: 260, w: 110, h: 170, label: N_('Sortir vers le parvis'), act: function () { goScene('parvis', 'fromCour'); } },
        { id: 'nour', x: 400, w: 100, h: 180, label: N_('Parler à Idriss'), quest: function () { return !done('cour') && !S.flags.hunt; }, act: function () { talkIdrissCour(); } },
        { id: 'plaque', x: 520, w: 130, h: 110, top: 470, label: N_('Examiner la plaque de fondation'), quest: function () { return canDo('plaque') && !done('plaque'); },
          act: function () {
            if (done('plaque')) return learn('plaque');
            if (!canDo('plaque')) return talk([{ who: 'player', t: N_('Une plaque de marbre couverte d’écriture… Je la déchiffrerai plus tard.') }]);
            chronoGame();
          } },
        { id: 'maalem', x: 800, w: 100, h: 180, label: N_('Parler au maâlem zelliji'), quest: function () { return canDo('colonnes') && !done('colonnes'); }, act: function () { talkMaalem(); } },
        { id: 'nadhir', x: 1150, w: 90, h: 180, label: N_('Parler au nadhir des habous'), quest: function () { return !S.flags.metNadhir; }, act: function () { talkNadhir(); } },
        { id: 'oratoire', x: 1800, w: 300, h: 380, label: N_('Entrer dans la salle de prière'), quest: function () { return canDo('oratoire') && !done('oratoire'); }, act: function () { goScene('oratoire', 'fromCour'); } },
        { id: 'escalier', x: 2390, w: 200, h: 260, label: N_('Monter aux étages'), quest: function () { return canDo('cellules') && !done('cellules'); },
          act: function () {
            if (canDo('cellules')) return goScene('etages', 'fromCour');
            talk([{ who: 'nour', t: N_('Les étages sont réservés aux tolba… Le maître doit d’abord t’accepter : retrouve le cinquième feuillet.') }]);
          } },
      ],
    },
    oratoire: {
      title: N_('La salle de prière'), sub: N_('Là où enseigne le maître'), W: 1600, min: 150, max: 1500, amb: null,
      spawn: { fromCour: 180 },
      npcs: [{ who: 'maitre', x: 1060, seated: true }, { who: 'eleve', x: 1210, color: '#8A6A4A', flip: true }, { who: 'eleve', x: 1300, color: '#6E7A5A', flip: true }],
      objects: [
        { id: 'sortie', x: 130, w: 130, h: 200, label: N_('Retourner dans la cour'), act: function () { goScene('cour', 'fromOratoire'); } },
        { id: 'mihrab', x: 800, w: 220, h: 420, label: N_('Observer le mihrab'), act: function () { learn('mihrab'); } },
        { id: 'maitre', x: 1060, w: 130, h: 150, label: N_('Parler au maître'), quest: function () { return canDo('oratoire') && !done('oratoire'); }, act: function () { talkMaitre(); } },
        { id: 'eleves', x: 1255, w: 180, h: 120, label: N_('Observer les étudiants'), act: function () { learn('eleves'); } },
      ],
    },
    etages: {
      title: N_('Les étages'), sub: N_('La nuit, chez les tolba'), W: 1800, min: 150, max: 1700, amb: 'nuit',
      spawn: { fromCour: 170, fromTerrasse: 1640 },
      npcs: [{ who: 'nour', x: 580 }],
      objects: [
        { id: 'descendre', x: 115, w: 150, h: 220, label: N_('Redescendre dans la cour'), act: function () { goScene('cour', 'fromEtages'); } },
        { id: 'nour', x: 580, w: 100, h: 180, label: N_('Parler à Idriss'), quest: function () { return !S.flags.candle; }, act: function () { talkIdrissEtages(); } },
        { id: 'porte', x: 740, w: 100, h: 200, label: N_('Écouter à la porte'), act: function () { talk([{ who: 'player', t: N_('… On entend un talib réciter sa leçon à voix basse. Mieux vaut ne pas le déranger.') }]); } },
        { id: 'cellule', x: 1050, w: 120, h: 190, label: N_('Entrer dans la cellule d’Idriss'), quest: function () { return S.flags.candle && !done('cellules'); },
          act: function () {
            if (!S.flags.candle) return talk([{ who: 'player', t: N_('Il fait bien trop sombre là-dedans… Idriss aura peut-être une lumière.') }]);
            if (W3) return goScene('cellule', 'fromEtages');
            if (done('cellules')) return learn('natte');
            candleGame();
          } },
        { id: 'echelle', x: 1680, w: 110, h: 520, label: N_('Monter sur la terrasse'), quest: function () { return canDo('terrasse') && !done('terrasse'); },
          act: function () {
            if (canDo('terrasse')) return goScene('terrasse', 'fromEtages');
            talk([{ who: 'nour', t: N_('Le toit attendra : retrouve d’abord le feuillet caché dans ma cellule !') }]);
          } },
      ],
    },
    terrasse: {
      title: N_('La terrasse'), sub: N_('Entre Salé et Rabat'), W: 2400, min: 150, max: 2300, amb: 'vent',
      spawn: { fromEtages: 190 },
      npcs: [{ who: 'nour', x: 820 }, { who: 'muwaqqit', x: 1430 }],
      objects: [
        { id: 'trappe', x: 150, w: 150, h: 140, label: N_('Redescendre aux étages'), act: function () { goScene('etages', 'fromTerrasse'); } },
        { id: 'nour', x: 820, w: 100, h: 180, label: N_('Parler à Idriss'), quest: function () { return !S.flags.astro && !done('terrasse'); }, act: function () { talkIdrissTerrasse(); } },
        { id: 'astrolabe', x: 1250, w: 150, h: 250, label: function () { return done('terrasse') ? N_("Observer l'astrolabe") : N_("Viser avec l'astrolabe"); }, quest: function () { return S.flags.astro && !done('terrasse'); },
          act: function () {
            if (done('terrasse')) return learn('astrolabe');
            if (!S.flags.astro) return talk([{ who: 'player', t: N_('Un astrolabe ! Idriss saura sûrement à quoi il sert.') }]);
            if (W3) { var nx = SKY.filter(function (x) { return !(S.flags.skyFound && S.flags.skyFound[x.id]); })[0]; if (nx) W3.hint(nx.id); return; }
            astroGame();
          } },
        { id: 'muwaqqit', x: 1430, w: 90, h: 180, label: N_('Parler au muwaqqit'), quest: function () { return !S.flags.metMuwaqqit; }, act: function () { talkMuwaqqit(); } },
      ],
    },
    // La cellule en 3D : on la fouille à la lueur de la bougie (en 2D, c'est un mini-jeu).
    cellule: {
      title: N_('Une cellule de talib'), sub: N_('À la lueur de la bougie'), W: 1280, min: 100, max: 1180, amb: 'nuit',
      spawn: { fromEtages: 640 },
      npcs: [],
      objects: [
        { id: 'natte', x: 300, w: 100, h: 100, label: N_('Examiner la natte'), quest: function () { return !done('cellules') && !cellFound('natte'); }, act: function () { cellFind('natte'); } },
        { id: 'ecritoire', x: 600, w: 100, h: 100, label: N_('Examiner l’écritoire'), quest: function () { return !done('cellules') && !cellFound('ecritoire'); }, act: function () { cellFind('ecritoire'); } },
        { id: 'feuillet', x: 400, w: 60, h: 60, label: N_('Ramasser le feuillet'), show: function () { return cellFound('natte') && !done('cellules'); }, quest: function () { return true; }, act: function () { cellFind('feuillet'); } },
        { id: 'sortie', x: 900, w: 100, h: 200, label: N_('Ressortir dans le couloir'), act: function () { goScene('etages', 'fromCellule'); } },
      ],
    },
  };

  // Terrasse (3D) : les trois repères à viser, comme la chasse de la cour.
  var SKY = [{ id: 'minaret' }, { id: 'regreg' }, { id: 'rabat' }];
  function activeHunt() {
    if (cur && cur.id === 'cour' && S.flags.hunt && !done('cour')) return { list: HUNT, key: 'huntFound', title: N_('Les quatre arts : {n}/4'), total: 4 };
    if (W3 && cur && cur.id === 'terrasse' && S.flags.astro && !done('terrasse')) return { list: SKY, key: 'skyFound', title: N_('Les trois repères : {n}/3'), total: 3 };
    return null;
  }
  var HUNT = [
    { id: 'zellige', x: 1170, y: 540, riddle: N_('Une colonne habillée de terre émaillée') },
    { id: 'stuc', x: 1040, y: 330, riddle: N_('Un mur sculpté comme une dentelle') },
    { id: 'cedre', x: 1300, y: 150, riddle: N_('Un bois parfumé venu de l’Atlas') },
    { id: 'vasque', x: 1300, y: 688, riddle: N_('Ce qui rafraîchit la cour') },
  ];

  /* ================================================================== */
  /* DOM                                                                 */
  /* ================================================================== */

  var stage = $('#stage'), world = $('#world'), back = $('#layer-back'), main = $('#layer-main');
  var fade = $('#fade'), prompt = $('#prompt'), dlg = $('#dialog');
  var playerEl = h('div', 'player', A.char('player'));
  var ui = { title: true, dialog: false, modal: null, reward: false, fade: false, finale: false };
  function canMove() { return !ui.title && !ui.dialog && !ui.modal && !ui.reward && !ui.fade && !ui.finale; }

  // Monde 3D (si disponible) : il reçoit les objets et personnages des scènes, et rend la main au jeu.
  var W3 = null;
  if (MODE === '3d') {
    try {
      W3 = T.monde3d.create(stage, {
        canMove: function () { return canMove(); },
        interact: function (o) { if (canMove() && cur) interact(o); },
        label: function (o) { return esc(lbl(o)); },
        hunt: function (id) { huntFind(id); },
        step: function () { if (S.sound) sfx.step(); },
        bougie: function () { return !!S.flags.candle; },
        promptEl: prompt,
        progres: function (k) { var b = $('#fade b'); if (b) b.textContent = _('Chargement du décor… {n} %', { n: Math.round(k * 100) }); },
      });
      document.body.classList.add('mode-3d');
      document.body.appendChild(prompt);
      prompt.classList.add('p3d');
    } catch (e) { W3 = null; MODE = '2d'; }
  }

  var cur = null; // scène courante
  var P = { x: 260, dir: 1, moving: false };
  var keys = { l: false, r: false };
  var target = null, pending = null;
  var cam = 0, scale = 1, viewW = 1280;
  var hitEls = [], npcEls = [], nearObj = null;

  function layout() {
    scale = stage.clientHeight / VH;
    viewW = stage.clientWidth / scale;
    world.style.transform = 'scale(' + scale + ')';
  }
  window.addEventListener('resize', function () { layout(); render(); });

  function lbl(o) { return _(typeof o.label === 'function' ? o.label() : o.label); }
  function shown(o) { return !o.show || o.show(); }

  function buildScene(id, suite) {   // suite (3D) : la pièce voisine, où l'on entre à pied
    cur = SCENES[id];
    cur.id = id;
    if (W3) {
      W3.load(id, { objects: cur.objects, npcs: cur.npcs }, suite);
      huntSync();
      refreshObjects();
      sfx.ambient(S.sound ? cur.amb : null);
      S.visited[id] = true;
      return;
    }
    var art = A.scenes[id];
    back.innerHTML = art.back ? art.back(cur.W) : '';
    main.innerHTML = art.main(cur.W);
    world.style.width = cur.W + 'px';
    main.style.width = cur.W + 'px';
    back.style.width = cur.W + 'px';
    npcEls = cur.npcs.map(function (n) {
      var e = h('div', 'npc' + (n.seated ? ' seated' : '') + (n.who === 'eleve' ? ' eleve' : ''), A.char(n.who, n.color));
      e.style.left = n.x + 'px';
      if (n.flip) e.classList.add('flip');
      e._n = n;
      main.appendChild(e);
      return e;
    });
    hitEls = cur.objects.map(function (o) {
      var b = h('button', 'hit', '<span class="spark">' + icon('sparkle') + '</span><span class="glow"></span>');
      var top = o.top != null ? o.top : FLOOR - o.h;
      b.style.left = (o.x - o.w / 2) + 'px';
      b.style.top = top + 'px';
      b.style.width = o.w + 'px';
      b.style.height = o.h + 'px';
      b._o = o;
      b.addEventListener('click', function (ev) { ev.stopPropagation(); if (canMove()) approach(o); });
      main.appendChild(b);
      return b;
    });
    main.appendChild(playerEl);
    main.appendChild(prompt);
    huntSync();
    refreshObjects();
    sfx.ambient(S.sound ? cur.amb : null);
    S.visited[id] = true;
  }

  function refreshObjects() {
    if (W3) { W3.refresh(); return; }
    hitEls.forEach(function (b) {
      var o = b._o, vis = shown(o);
      b.hidden = !vis;
      b.setAttribute('aria-label', lbl(o));
      b.classList.toggle('quest', !!(o.quest && o.quest()));
    });
    npcEls.forEach(function (e) { e.hidden = e._n.show ? !e._n.show() : false; });
  }

  /* ================================================================== */
  /* Boucle, déplacements, caméra                                        */
  /* ================================================================== */

  var last = performance.now();
  function loop(now) {
    if (W3) { W3.frame(now, !!cur && canMove()); requestAnimationFrame(loop); return; }
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (cur && canMove()) {
      var v = (keys.r ? 1 : 0) - (keys.l ? 1 : 0);
      if (v) { target = null; pending = null; }
      else if (target != null) {
        var dx = target - P.x;
        if (Math.abs(dx) < 6) { P.x = target; target = null; if (pending) { var o = pending; pending = null; interact(o); } }
        else v = dx > 0 ? 1 : -1;
      }
      if (v) { P.x += v * SPEED * dt; P.dir = v; }
      P.x = Math.max(cur.min, Math.min(cur.max, P.x));
      P.moving = !!v;
    } else P.moving = false;
    if (cur) render();
    requestAnimationFrame(loop);
  }

  function render() {
    if (!cur || W3) return;
    if (cur.W <= viewW) cam = (cur.W - viewW) / 2;
    else cam = Math.max(0, Math.min(cur.W - viewW, P.x - viewW / 2));
    main.style.transform = 'translateX(' + (-cam) + 'px)';
    back.style.transform = 'translateX(' + (cur.W <= viewW ? -cam : -cam * 0.4) + 'px)';
    playerEl.style.left = P.x + 'px';
    playerEl.classList.toggle('walking', P.moving);
    playerEl.classList.toggle('flip', P.dir < 0);
    npcEls.forEach(function (e) { if (!e._n.flip && e._n.who !== 'maitre') e.classList.toggle('flip', P.x < e._n.x); });
    var best = null, bd = 1e9;
    hitEls.forEach(function (b) {
      if (b.hidden) return;
      var o = b._o, d = Math.abs(P.x - o.x), range = Math.max(70, o.w / 2 + 20);
      if (d <= range && d < bd) { bd = d; best = b; }
    });
    if (nearObj !== best) {
      if (nearObj) nearObj.classList.remove('near');
      nearObj = best;
      if (best) best.classList.add('near');
    }
    if (best && canMove()) {
      var o2 = best._o, top = o2.top != null ? o2.top : FLOOR - o2.h;
      prompt.hidden = false;
      prompt.dir = T.langMeta().dir;
      prompt.style.left = Math.max(cam + 130, Math.min(cam + viewW - 130, o2.x)) + 'px';
      prompt.style.top = Math.max(70, top - 12) + 'px';
      prompt.innerHTML = '<kbd>E</kbd>' + esc(lbl(o2));
    } else prompt.hidden = true;
  }

  function approach(o) {
    var d = Math.abs(P.x - o.x), range = Math.max(70, o.w / 2 + 20);
    if (d <= range) return interact(o);
    target = Math.max(cur.min, Math.min(cur.max, o.x + (P.x < o.x ? -Math.min(60, o.w / 2) : Math.min(60, o.w / 2))));
    pending = o;
  }

  function interact(o) {
    if (!shown(o)) return;
    sfx.tap();
    track('interacted', cur.id + ':' + o.id);
    o.act();
  }

  // Au doigt, l'étiquette d'une personne ou d'un objet est un bouton
  if (DOIGT) prompt.addEventListener('click', function (ev) {
    ev.stopPropagation();
    if (!canMove()) return;
    if (W3) W3.act(); else if (nearObj) interact(nearObj._o);
  });

  stage.addEventListener('click', function (ev) {
    if (!canMove() || !cur || W3) return;
    if (ev.target.closest('.hit') || ev.target.closest('.hunt-spot')) return;
    var r = stage.getBoundingClientRect();
    var wx = (ev.clientX - r.left) / scale + cam;
    target = Math.max(cur.min, Math.min(cur.max, wx));
    pending = null;
  });

  function goScene(id, entry, rideauTire) {
    if (ui.fade) return;
    // De la cour à la salle, de la galerie à la chambre : on passe la porte en marchant, sans rideau
    var porte = W3 && !rideauTire ? W3.passer(id, function () { goScene(id, entry, true); }) : '';
    if (porte === 'marche') return;
    if (porte) {
      buildScene(id, true); S.p3 = W3.pos(); S.scene = id; save();
      updateHUD(); sceneTitle(); track('entered', 'scene:' + id);
      return;
    }
    ui.fade = true;
    fade.classList.add('on');
    target = null; pending = null; keys.l = keys.r = false;
    if (W3) W3.stop();
    setTimeout(function () {
      buildScene(id);
      if (W3) { W3.spawn(entry); courHuntView(); S.p3 = W3.pos(); }
      else P.x = (SCENES[id].spawn[entry] != null ? SCENES[id].spawn[entry] : SCENES[id].min + 60);
      S.scene = id; S.x = P.x; save();
      render();
      updateHUD();
      rideau(sceneTitle);
      track('entered', 'scene:' + id);
    }, 380);
  }

  // Le rideau se lève quand le lieu est là : décor (rue, terrasse) et personnages, téléchargés à la première entrée.
  function rideau(suite) {
    function lever() { fade.classList.remove('on', 'attente'); fade.innerHTML = ''; ui.fade = false; suite(); }
    if (!W3 || W3.avance() === 1) return lever();
    ui.fade = true; fade.classList.add('on', 'attente');
    fade.innerHTML = '<div role="status"><i></i><b>' + _('Chargement du décor… {n} %', { n: Math.round(W3.avance() * 100) }) + '</b></div>';
    W3.pret().then(lever, function () {
      fade.innerHTML = '<div role="alert"><b>' + _('Le décor n’a pas pu être chargé. Vérifie ta connexion.') + '</b><button class="btn btn-gold">' + _('Réessayer') + '</button></div>';
      fade.querySelector('button').onclick = function () { rideau(suite); };
    });
  }

  function sceneTitle() {
    var old = $('.scene-title'); if (old) old.remove();
    var t = h('div', 'scene-title', '<small>' + esc(_(cur.sub)) + '</small><b>' + esc(_(cur.title)) + '</b>');
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 3100);
  }

  /* ================================================================== */
  /* Clavier (touches physiques : fonctionne aussi en disposition arabe) */
  /* ================================================================== */

  function isLeft(e) { return e.key === 'ArrowLeft' || /^[qQaA]$/.test(e.key) || e.code === 'KeyA'; }
  function isRight(e) { return e.key === 'ArrowRight' || /^[dD]$/.test(e.key) || e.code === 'KeyD'; }
  function isAct(e) { return /^[eE]$/.test(e.key) || e.code === 'KeyE'; }
  function isKey(e, letter) { return e.key.toLowerCase() === letter || e.code === 'Key' + letter.toUpperCase(); }

  document.addEventListener('keydown', function (e) {
    var k = e.key, inInput = /INPUT|TEXTAREA/.test((e.target && e.target.tagName) || '');
    if (inInput && k !== 'Escape') return;
    if (ui.title || ui.finale) return;
    if (ui.reward) {
      var rb = $('.reward .btn');
      if (rb && document.activeElement !== rb && (k === 'Enter' || k === ' ' || isAct(e))) { e.preventDefault(); rb.click(); }
      return;
    }
    if (ui.modal) {
      if (k === 'Escape') { e.preventDefault(); ui.modal.close(); return; }
      if (ui.modal.onKey) ui.modal.onKey(e);
      return;
    }
    if (ui.dialog) {
      if (isAct(e) || k === 'Enter' || k === ' ') { e.preventDefault(); advance(); }
      else if (/^[1-4]$/.test(k)) { var cb = dlg.querySelectorAll('.choices button')[+k - 1]; if (cb) cb.click(); }
      return;
    }
    if (W3 && W3.key(e, true)) { e.preventDefault(); return; }
    if (!W3 && isLeft(e)) { keys.l = true; e.preventDefault(); }
    else if (!W3 && isRight(e)) { keys.r = true; e.preventDefault(); }
    else if (isAct(e) || k === 'Enter' || k === ' ') {
      if ((k === 'Enter' || k === ' ') && document.activeElement && /^(BUTTON|A)$/.test(document.activeElement.tagName)) return;
      e.preventDefault();
      if (!canMove()) return;
      if (W3) W3.act(); else if (nearObj) interact(nearObj._o);
    }
    else if (isKey(e, 'j')) journal();
    else if (isKey(e, 'm') || e.code === 'Semicolon') mapModal();
    else if (isKey(e, 'n')) chatModal();
    else if (k === 'Escape') menuModal();
  });
  document.addEventListener('keyup', function (e) {
    if (W3) { W3.key(e, false); return; }
    if (isLeft(e)) keys.l = false;
    if (isRight(e)) keys.r = false;
  });
  window.addEventListener('blur', function () { keys.l = keys.r = false; if (W3) W3.stop(); });

  /* ================================================================== */
  /* HUD et textes fixes                                                 */
  /* ================================================================== */

  function objective() {
    if (!S.flags.metIdriss) return _('Parle à Idriss, devant le portail de la médersa');
    var nx = null;
    for (var i = 0; i < ORDER.length; i++) if (!done(ORDER[i])) { nx = ORDER[i]; break; }
    var o = {
      portail: N_('Observe le portail avec la Lentille du temps'),
      cour: S.flags.hunt ? N_('Trouve les quatre arts de la cour') : N_('Entre dans la cour et parle à Idriss'),
      colonnes: N_('Aide le maâlem zelliji, près des colonnes'),
      plaque: N_('Déchiffre la plaque de fondation (galerie nord-ouest)'),
      oratoire: N_('Rejoins le maître dans la salle de prière'),
      cellules: S.flags.candle ? N_('Fouille la cellule d’Idriss à la bougie') : N_('Monte aux étages et retrouve Idriss'),
      terrasse: S.flags.astro ? N_("Vise les trois repères avec l'astrolabe") : N_('Grimpe sur la terrasse et parle à Idriss'),
    }[nx];
    return _(o || N_('La Risala du maître est complète : reçois ton Ijaza'));
  }

  function commandes() {
    return W3 ? _('Contrôles : ZQSD, WASD ou flèches pour marcher, glisser pour regarder, clic pour aller vers un lieu ou agir, E pour agir, J journal, M carte, N Idriss, Échap menu.') : _('Contrôles : ← → ou Q/D pour marcher, E pour agir, J journal, M carte, N Idriss, Échap menu. Souris ou tactile : clique pour te déplacer et interagir.');
  }
  // Au doigt, pas de barre : seulement un rappel, quelques secondes au début
  var rappelT = 0;
  function rappel() {
    var c = $('#controls'); c.classList.add('vu');
    clearTimeout(rappelT); rappelT = setTimeout(function () { c.classList.remove('vu'); }, 8000);
  }

  function controlsHint() {
    if (DOIGT) return W3 ? _('Glisse pour regarder · touche le sol pour avancer') : _('Touche le sol pour avancer');
    if (W3) return '<span><kbd>Z</kbd><kbd>Q</kbd><kbd>S</kbd><kbd>D</kbd> / <kbd>↑</kbd><kbd>↓</kbd><kbd>←</kbd><kbd>→</kbd> ' + _('se déplacer') + '</span><span>' + _('glisser : regarder') + '</span><span>' + _('clic : aller, agir') + '</span><span><kbd>E</kbd> ' + _('agir') + '</span><span><kbd>J</kbd> ' + _('journal') + '</span><span><kbd>M</kbd> ' + _('carte') + '</span><span><kbd>N</kbd> ' + _('Idriss') + '</span>';
    return '<span><kbd>←</kbd><kbd>→</kbd> ' + _('ou') + ' <kbd>Q</kbd><kbd>D</kbd> ' + _('marcher') + '</span><span><kbd>E</kbd> ' + _('agir') + '</span><span><kbd>J</kbd> ' + _('journal') + '</span><span><kbd>M</kbd> ' + _('carte') + '</span><span><kbd>N</kbd> ' + _('Idriss') + '</span><span>' + _('ou clic / toucher') + '</span>';
  }

  function renderStatic() {
    T.translateDOM(document);
    $('#controls').innerHTML = controlsHint();
    $('#hud-ed').textContent = W3 ? _('Édition Web 3D') : _('Édition Web');
    $('#hud-brand-name').textContent = _('Talib 1341');
    [['#btn-nour', N_('Demander à Idriss (N)')], ['#btn-journal', N_('Journal (J)')], ['#btn-carte', N_('Carte (M)')], ['#btn-son', N_('Son')], ['#btn-lang', N_('Langue')], ['#btn-menu', N_('Menu (Échap)')]].forEach(function (b) {
      var el = $(b[0]); el.title = _(b[1]); el.setAttribute('aria-label', _(b[1]));
    });
    $('#btn-lang .code').textContent = T.langMeta().short;
    document.title = _('Talib 1341 · Édition Web · Médersa Mérinide de Salé');
    if (ui.title) renderTitle();
  }

  function updateHUD() {
    $('#obj').textContent = objective();
    $('#xp').innerHTML = icon('star') + S.xp + ' XP';
    $('#leaves').innerHTML = ORDER.map(function (id, i) { return '<i class="' + (done(id) ? 'got' : '') + '" title="' + esc(_('Feuillet {r}', { r: ROMAN[i] })) + '">' + ROMAN[i] + '</i>'; }).join('');
    $('#btn-son').classList.toggle('off', !S.sound);
    $('#btn-son').innerHTML = icon('volume') + '<kbd></kbd>';
    if (cur) refreshObjects();
    updateHuntBar();
  }

  $('#btn-journal').onclick = function () { if (!ui.dialog && !ui.modal) journal(); };
  $('#btn-carte').onclick = function () { if (!ui.dialog && !ui.modal) mapModal(); };
  $('#btn-nour').onclick = function () { if (!ui.dialog && !ui.modal) chatModal(); };
  $('#btn-menu').onclick = function () { if (!ui.dialog && !ui.modal) menuModal(); };
  $('#btn-lang').onclick = function () { if (!ui.dialog && !ui.modal) langModal(); };
  $('#btn-son').onclick = function () { S.sound = !S.sound; sfx.set(S.sound); if (S.sound && cur) sfx.ambient(cur.amb); save(); updateHUD(); };

  // Choix de la langue, partout dans le jeu.
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-setlang]');
    if (!b) return;
    ev.preventDefault();
    var l = b.getAttribute('data-setlang');
    if (ui.modal && ui.modal.isLang) ui.modal.close();
    if (l !== T.lang) { T.setLang(l); track('changed', 'lang:' + l); }
  });
  T.onLang(function () {
    chatLog = [];
    if (ui.modal) ui.modal.close();
    renderStatic();
    updateHUD();
    if (cur) render();
  });

  /* ================================================================== */
  /* Dialogues                                                           */
  /* ================================================================== */

  var NAMES = { nour: N_('Idriss · talib'), maalem: N_('Le maâlem zelliji'), maitre: N_('Le maître'), player: N_('Toi'), gardien: N_('Le gardien du portail'), marchand: N_('Le marchand du souk'), nadhir: N_('Le nadhir des habous'), muwaqqit: N_('Le muwaqqit') };
  var D = { queue: [], typing: null, full: '', onEnd: null, choices: false };

  function visage(who) { return 'assets/gens/portrait-' + who + '.webp'; }

  function talk(seq, onEnd) {
    D.queue = seq.slice();
    D.onEnd = onEnd || null;
    ui.dialog = true;
    keys.l = keys.r = false; target = null;
    if (W3) W3.stop();
    dlg.hidden = false;
    prompt.hidden = true;
    nextLine();
  }

  function nextLine() {
    if (D.typing) { clearInterval(D.typing); D.typing = null; $('.text', dlg).textContent = D.full; showNext(); return; }
    if (D.choices) return;
    var line = D.queue.shift();
    if (!line) return closeDialog();
    if (line.fn && !line.t) { var more = line.fn(); if (Array.isArray(more)) D.queue = more.concat(D.queue); return nextLine(); }
    var who = line.who;
    var pt = $('.portrait', dlg); pt.innerHTML = '<img alt="" src="' + visage(who) + '">';
    pt.firstChild.onerror = function () { pt.innerHTML = A.portrait(who); };   // hors ligne : portrait dessiné
    $('.who', dlg).textContent = who === 'player' ? (S.name || _(NAMES.player)) : _(NAMES[who] || who);
    var txt = $('.text', dlg), ch = $('.choices', dlg), nx = $('.next', dlg);
    ch.innerHTML = ''; nx.hidden = true; D.choices = false; micButton();
    D.full = _(line.t, line.v);
    if (line.fn) line.fn();
    // la réplique est dite à voix haute ; sans choix, le dialogue avance tout seul à la fin
    var id = ++D.lineId, voiceOn = S.voice && T.voice.canSpeak;
    D.speaking = voiceOn;
    setVoiceState('');
    var debit = T.voice.debit(who), dit = D.full.replace(/[«»“”]/g, '');
    if (W3) W3.talking(who, dit, debit); // le personnage qui parle s'anime (lèvres, tête, gestes)
    if (voiceOn) T.voice.speak(D.full, who, function () {
      if (D.lineId !== id || dlg.hidden) return;
      D.speaking = false;
      if (W3) W3.talking(null);
      if (D.choices) { if (S.mic) listenChoices(); }
      else setTimeout(function () { if (D.lineId === id && !dlg.hidden && !D.choices) { if (D.typing) { clearInterval(D.typing); D.typing = null; } nextLine(); } }, 450);
    }, function (i) { if (W3 && D.lineId === id) W3.mot(i); });
    var afterType = function () {
      D.typing = null;
      if (!voiceOn && W3) setTimeout(function () { if (D.lineId === id) W3.talking(null); }, Math.max(500, dit.length * 1000 / debit - dit.length * 11));   // sans la voix, il parle le temps qu'il faudrait pour le dire
      if (line.choices) {
        D.choices = true;
        line.choices.forEach(function (c, i) {
          var b = h('button', null, '<kbd>' + (i + 1) + '</kbd><span>' + esc(_(c.t)) + '</span>');
          b.onclick = function () {
            sfx.tap();
            T.voice.stop(); setVoiceState('');
            D.choices = false;
            ch.innerHTML = '';
            var add = [];
            if (c.fn) { var r = c.fn(); if (Array.isArray(r)) add = add.concat(r); }
            if (c.go) add = add.concat(c.go);
            D.queue = add.concat(D.queue);
            nextLine();
          };
          ch.appendChild(b);
        });
        var first = ch.querySelector('button'); if (first) first.focus({ preventScroll: true });
        if (S.mic && !D.speaking) listenChoices();
      } else showNext();
      micButton();
    };
    if (reduceMotion) { txt.textContent = D.full; afterType(); return; }
    txt.textContent = '';
    var i = 0;
    D.typing = setInterval(function () {
      i += 2;
      txt.textContent = D.full.slice(0, i);
      if (i >= D.full.length) { clearInterval(D.typing); afterType(); }
    }, 22);
    D.after = afterType;
  }
  function showNext() { $('.next', dlg).hidden = D.choices; }

  /* ---------------- Voix : réplique dite, réponse à voix haute ---------------- */
  D.lineId = 0;
  function setVoiceState(t, on) { var el = $('.v-state', dlg); el.textContent = t || ''; dlg.classList.toggle('listening', !!on); }
  function micButton() { $('.v-mic', dlg).hidden = !(T.voice.canListen && D.choices); }
  function voiceButton() { var b = $('.v-mute', dlg); b.setAttribute('aria-pressed', String(!!S.voice)); b.classList.toggle('off', !S.voice); }
  var heard = 0;
  function listenChoices() {
    if (!D.choices || !T.voice.canListen) return;
    var btns = [].slice.call($('.choices', dlg).querySelectorAll('button')), opts = btns.map(function (b) { return b.textContent.replace(/^\d+/, ''); });
    setVoiceState(_('J’écoute… dis ta réponse.'), true);
    T.voice.listen(function (alts) {
      var i = T.voice.match(alts, opts);
      if (i >= 0 && btns[i] && D.choices) { heard = 0; setVoiceState('« ' + alts[0] + ' »'); btns[i].click(); return; }
      setVoiceState(_('Je n’ai pas compris « {t} ». Redis ta réponse, ou touche-la.', { t: alts[0] }));
      if (++heard < 2) setTimeout(function () { if (D.choices) listenChoices(); }, 700); else heard = 0;
    }, function (why) {
      dlg.classList.remove('listening');
      if (why === 'not-allowed' || why === 'service-not-allowed') { S.mic = false; save(); setVoiceState(_('Micro refusé : touche ta réponse.')); }
      else if (why === 'nothing' && D.choices && $('.v-state', dlg).textContent === _('J’écoute… dis ta réponse.')) setVoiceState(_('Je n’ai rien entendu. Touche le micro pour réessayer.'));
    });
  }
  $('.v-mic', dlg).onclick = function (e) {
    e.stopPropagation();
    if (S.micOk) { S.mic = true; save(); return listenChoices(); }
    var m = modal({ kicker: _('Voix'), title: _('Répondre à voix haute') });
    m.body.innerHTML = '<p style="margin:0 0 12px;line-height:1.55">' + _('Quand les réponses apparaissent, dis simplement celle que tu choisis (ou son numéro).') + '</p>' +
      '<p style="margin:0 0 16px;font-size:.86rem;color:var(--muted);line-height:1.5">' + _('Ta voix est transcrite par le service de reconnaissance vocale de ton navigateur (par exemple Google pour Chrome). Le jeu ne l’enregistre pas et ne la conserve pas. Tu peux toujours toucher les réponses.') + '</p>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-primary" data-ok>' + icon('chat') + _('Activer le micro') + '</button><button class="btn btn-ghost" data-no>' + _('Plus tard') + '</button></div>';
    m.body.querySelector('[data-ok]').onclick = function () { S.micOk = true; S.mic = true; save(); m.close(); listenChoices(); };
    m.body.querySelector('[data-no]').onclick = function () { m.close(); };
  };
  $('.v-mute', dlg).onclick = function (e) {
    e.stopPropagation();
    S.voice = !S.voice; save(); voiceButton();
    if (!S.voice) { T.voice.stop(); D.speaking = false; showNext(); if (D.choices && S.mic) listenChoices(); }
  };
  voiceButton();

  function advance() {
    if (D.speaking && !D.typing) { T.voice.stop(); D.speaking = false; }
    if (D.typing) { clearInterval(D.typing); D.typing = null; $('.text', dlg).textContent = D.full; if (D.after) D.after(); return; }
    if (D.choices) return;
    nextLine();
  }
  dlg.addEventListener('click', function (ev) { if (!ev.target.closest('button')) advance(); });

  function closeDialog() {
    T.voice.stop(); setVoiceState('');
    if (W3) W3.talking(null);
    dlg.hidden = true;
    ui.dialog = false;
    D.choices = false;
    var cb = D.onEnd; D.onEnd = null;
    updateHUD();
    if (cb) cb();
  }

  /* ---------------- Scripts ---------------- */

  function talkIdrissParvis() {
    if (S.flags.metIdriss) return talk([{ who: 'nour', t: N_('Approche-toi du portail et appuie sur E : la Lentille du temps te montrera son secret.') }]);
    var menu = { who: 'nour', t: N_('Tu veux bien m’aider ?'), choices: [] };
    menu.choices = [
      { t: N_('Bien sûr ! Par où commencer ?'), go: [
        { fn: function () { return [{ who: 'nour', t: W3 ? N_('Prends ma Lentille du temps et observe le portail : elle montre les choses telles qu’elles seront dans près de sept siècles !') : N_('Prends ma Lentille du temps et observe le portail : elle montre les choses telles qu’elles étaient le jour de leur création.') }]; } },
        { fn: function () { S.flags.metIdriss = true; S.startedAt = S.startedAt || Date.now(); award('premier-pas'); save(); } },
        { who: 'nour', t: N_('Je t’attends dans la cour. Et si tu as une question, appelle-moi avec la touche N !') },
      ] },
      { t: N_('C’est quoi, une médersa ?'), go: [{ who: 'nour', t: N_('Un collège où logent et étudient les tolba, les étudiants. On y apprend le Coran, le droit, la grammaire arabe…') }, menu] },
      { t: N_('Qui a construit ce lieu ?'), go: [{ who: 'nour', t: N_('Le sultan mérinide Abou al-Hassan. C’est pour ça qu’on l’appelle aussi la médersa Abou al-Hassan.') }, menu] },
    ];
    talk([
      { who: 'nour', t: N_('Salam ! Tu dois être le nouveau talib. Je m’appelle Idriss : je suis talib ici depuis six ans, je vais t’aider à t’installer.') },
      { who: 'player', t: N_('Salam, Idriss. J’arrive tout juste à Salé, avec une lettre pour le maître.') },
      { who: 'nour', t: N_('Tu tombes à pic… Le maître a perdu sept feuillets de sa copie de la Risala d’Ibn Abi Zayd, le livre de droit que tous les tolba étudient. Ils sont cachés quelque part dans la médersa !') },
      menu,
    ]);
  }

  function chatOffer(text) {
    return { who: 'nour', t: text || N_('Tu as une question sur la médersa ?'), choices: [
      { t: N_('Oui, j’ai des questions'), fn: function () { setTimeout(chatModal, 50); return []; } },
      { t: N_('Non merci, je continue'), go: [] },
    ] };
  }

  function talkIdrissCour() {
    if (!done('cour') && !S.flags.hunt) {
      return talk([
        { who: 'nour', t: N_('Écoute… le bruit de la rue a disparu.') },
        { who: 'nour', t: N_('Ici se rencontrent quatre arts : le zellige, le plâtre ciselé, le bois de cèdre… et l’eau.') },
        { who: 'nour', t: N_('Trouve-les dans la cour : clique sur chacun d’eux. Le deuxième feuillet t’attend !') },
        { who: 'nour', t: N_('Suis les étincelles dorées : une colonne de zellige, le plâtre sculpté au-dessus des arcs, la galerie de cèdre tout en haut et le bassin au centre.') },
        { fn: function () { startHunt(); } },
      ]);
    }
    if (!done('cour')) return talk([{ who: 'nour', t: N_('Quatre arts, quatre détails. Regarde en haut, en bas… et utilise l’indice si tu bloques.') }]);
    if (!done('colonnes')) return talk([{ who: 'nour', t: N_('Va voir le maâlem zelliji, près des colonnes : il a besoin d’aide.') }]);
    if (!done('plaque')) return talk([{ who: 'nour', t: N_('La plaque de fondation est dans la galerie nord-ouest, à gauche. Elle garde les dates de la médersa.') }]);
    if (!done('oratoire')) return talk([{ who: 'nour', t: N_('Le maître t’attend dans la salle de prière, sous le grand arc.') }]);
    talk([chatOffer()]);
  }

  function talkGardien() {
    var menu = { who: 'gardien', t: N_('Tu as d’autres questions, jeune talib ?'), choices: [] };
    menu.choices = [
      { t: N_('Pourquoi bâtir une médersa ici ?'), go: [{ who: 'gardien', t: N_('Pour faire de la Grande Mosquée, juste à côté, un vrai foyer de savoir. Les meilleurs étudiants du royaume viennent y apprendre.') }, menu] },
      { t: N_('Qui est le sultan Abou al-Hassan ?'), go: [{ who: 'gardien', t: N_('Un sultan mérinide, monté sur le trône en 1331. Il a pris Tlemcen il y a quatre ans et règne depuis Fès sur un grand royaume.'), fn: function () { chronicle('sultan1331'); } }, menu] },
      { t: N_('Merci, je vais entrer.'), go: [] },
    ];
    if (S.flags.metGardien) return talk([{ who: 'gardien', t: N_('Le chantier a commencé en 733 de l’Hégire : c’est sculpté dans le cèdre de l’auvent, au-dessus de ma tête.') }, menu]);
    talk([
      { who: 'gardien', t: N_('Halte ! Je suis le gardien de la médersa. Ici n’entrent que les étudiants et leurs maîtres.') },
      { who: 'player', t: N_('Je viens étudier : j’ai une lettre pour le maître.') },
      { who: 'gardien', t: N_('Alors sois le bienvenu dans la médersa de notre sultan, Abou al-Hassan.'), fn: function () { S.flags.metGardien = true; learn('panneau', true); save(); } },
      { who: 'gardien', t: N_('Le chantier a commencé il y a neuf ans, en 733 de l’Hégire : c’est sculpté dans le cèdre de l’auvent, au-dessus de ma tête.'), fn: function () { chronicle('chantier1333'); } },
      menu,
    ]);
  }

  function talkMarchand() {
    var menu = { who: 'marchand', t: N_('Autre chose, mon garçon ?'), choices: [] };
    menu.choices = [
      { t: N_('Salé a-t-elle toujours été aussi paisible ?'), go: [
        { who: 'marchand', t: N_('Pas toujours ! Mon grand-père racontait qu’en 1260, une flotte de Castille a surpris la ville et l’a tenue deux semaines.') },
        { who: 'marchand', t: N_('Le sultan mérinide l’a reprise, puis il a fait fortifier le port : la porte de Bab Mrisa ouvre sur un arsenal relié au fleuve.'), fn: function () { chronicle('raid1260'); } },
        menu] },
      { t: N_('Que vendez-vous ?'), go: [{ who: 'marchand', t: N_('Des dattes, des figues… et du papier de Fès pour les copistes de la médersa !') }, menu] },
      { t: N_('Au revoir !'), go: [] },
    ];
    if (S.flags.metMarchand) return talk([menu]);
    talk([
      { who: 'marchand', t: N_('Un nouveau talib ? Alors c’est un peu moi qui vais te nourrir !') },
      { who: 'player', t: N_('Comment ça ?') },
      { who: 'marchand', t: N_('Ma boutique fait partie des biens habous de la médersa : le loyer des boutiques et des souks paie son entretien, ses maîtres… et le pain des étudiants.'), fn: function () { S.flags.metMarchand = true; learn('habous', true); save(); } },
      menu,
    ]);
  }

  function talkNadhir() {
    var menu = { who: 'nadhir', t: N_('Que veux-tu savoir ?'), choices: [] };
    menu.choices = [
      { t: N_('Depuis quand existe-t-il des médersas ?'), go: [{ who: 'nadhir', t: N_('Au Maroc, ce sont les Mérinides qui les ont multipliées. La première, la Saffarine, a ouvert à Fès il y a soixante-dix ans.'), fn: function () { chronicle('saffarine1271'); } }, menu] },
      { t: N_('Que dit la plaque de marbre ?'), fn: function () { return [{ who: 'nadhir', t: done('plaque') ? N_('Tu l’as déchiffrée : elle date l’achèvement de notre médersa, 742 de l’Hégire.') : N_('Elle garde la date de l’achèvement des travaux. Elle est là, dans la galerie nord-ouest : va la déchiffrer !') }, menu]; } },
      { t: N_('Merci, nadhir.'), go: [] },
    ];
    if (S.flags.metNadhir) return talk([menu]);
    talk([
      { who: 'nadhir', t: N_('Je suis le nadhir : je tiens les comptes des habous de la médersa.') },
      { who: 'nadhir', t: N_('Avec les loyers des boutiques et des souks, je paie le maître, l’imam et le muezzin, et je fais distribuer le pain aux tolba.'), fn: function () { S.flags.metNadhir = true; learn('habous', true); save(); } },
      { who: 'nadhir', t: N_('Le logement est gratuit : chaque étudiant reçoit une cellule, à l’étage.') },
      menu,
    ]);
  }

  function talkMuwaqqit() {
    S.flags.metMuwaqqit = true; save();
    talk([
      { who: 'muwaqqit', t: N_('Je suis le muwaqqit de la Grande Mosquée : avec l’astrolabe, je calcule l’heure des prières d’après le soleil et les étoiles.') },
      { who: 'muwaqqit', t: N_('Regarde, sur l’autre rive : la grande tour de Rabat. Le calife almohade Yacoub al-Mansour l’a commencée il y a près de cent cinquante ans, et elle n’a jamais été achevée.') },
      { who: 'muwaqqit', t: N_('C’est lui aussi qui a fait rebâtir notre Grande Mosquée, en 1196.'), fn: function () { chronicle('mosquee1196'); } },
      done('terrasse') ? { who: 'muwaqqit', t: N_('Tu as bien visé, talib. Le ciel est un livre, lui aussi.') } : { who: 'muwaqqit', t: N_('Idriss t’attend près de l’astrolabe : il a une mission pour toi.') },
    ]);
  }

  function talkMaalem() {
    if (done('colonnes')) return talk([{ who: 'maalem', t: N_('Grâce à toi, mon panneau brille comme au premier jour !') }]);
    if (!canDo('colonnes')) return talk([{ who: 'maalem', t: N_('Doucement, jeune talib ! Regarde d’abord la cour : Idriss t’expliquera.') }]);
    var menu = { who: 'maalem', t: N_('Peux-tu reconstituer l’étoile à huit branches ?'), choices: [] };
    menu.choices = [
      { t: N_('Je m’en occupe !'), fn: function () { setTimeout(zelligeGame, 50); return []; } },
      { t: N_('Comment taille-t-on le zellige ?'), go: [{ who: 'maalem', t: N_('Chaque pièce est taillée à la main dans un carreau émaillé. Puis on les assemble face contre terre, comme un puzzle, avant de les sceller.'), fn: function () { learn('maalem', true); } }, menu] },
    ];
    talk([
      { who: 'maalem', t: N_('Ah, un talib ! Je suis maâlem zelliji : je taille et j’assemble le zellige.') },
      { who: 'maalem', t: N_('Mon apprenti a démonté mon panneau d’essai et mélangé les carreaux… Quelle catastrophe !') },
      menu,
    ]);
  }

  function talkMaitre() {
    if (done('oratoire')) return talk([{ who: 'maitre', t: N_('Que la lumière du savoir t’accompagne, talib. Les étages t’attendent.') }]);
    if (!canDo('oratoire')) return talk([{ who: 'maitre', t: N_('Bienvenue, mon enfant. Reviens quand tu connaîtras mieux notre médersa : retrouve d’abord quatre feuillets.') }]);
    var s = st('oratoire'), score = 0;
    function ask(i) {
      var q = s.quiz[i];
      return { who: 'maitre', t: q.q, choices: q.options.map(function (o, j) {
        return { t: o, fn: function () {
          var ok = j === q.answer;
          if (ok) { score++; sfx.success(); } else sfx.error();
          track('answered', 'quiz:oratoire:' + (i + 1), { result: { success: ok } });
          var r = [{ who: 'maitre', t: N_('{verdict} {explain}'), v: { verdict: ok ? _('Exactement.') : _('Non, mon enfant.'), explain: q.explain } }];
          if (i + 1 < s.quiz.length) r.push(ask(i + 1));
          else r.push({ who: 'maitre', t: score === s.quiz.length ? N_('Remarquable : pas une erreur ! Voici le cinquième feuillet.') : N_('Score : {s} sur {n}. On apprend aussi de ses erreurs. Voici le cinquième feuillet.'), v: { s: score, n: s.quiz.length } },
            { fn: function () { var perfect = score === s.quiz.length; completeStation('oratoire', { bonus: perfect ? 25 : 0, badges: perfect ? ['savant'] : [] }); } });
          return r;
        } };
      }) };
    }
    talk([
      { who: 'maitre', t: N_('Idriss m’a parlé de toi. Tu as déjà retrouvé quatre feuillets…') },
      { who: 'maitre', t: N_('L’an dernier, l’armée de notre sultan a été battue près de Tarifa, en Andalousie. Mais ici, le chantier ne s’est pas arrêté : le savoir aussi est une forteresse.'), fn: function () { chronicle('tarifa1340'); } },
      { who: 'maitre', t: N_('Avant de te confier le cinquième, réponds à mes questions. Prends ton temps.') },
      ask(0),
    ]);
  }

  function talkIdrissEtages() {
    if (!S.flags.candle) {
      return talk([
        { who: 'nour', t: N_('La nuit est tombée sur la médersa. Les tolba dorment dans ces petites cellules.') },
        { who: 'nour', t: N_('Tu as remarqué ? Elles n’ont pas de fenêtres sur la cour : c’est une particularité de Salé.'), fn: function () { learn('cellules', true); } },
        { who: 'nour', t: N_('Le sixième feuillet est dans ma cellule, la porte ouverte là-bas… mais je n’y vois rien. Prends cette bougie !') },
        { fn: function () { S.flags.candle = true; save(); } },
        chatOffer(N_('Et si tu te demandes comment vivent les tolba, pose-moi tes questions !')),
      ]);
    }
    if (!done('cellules')) return talk([{ who: 'nour', t: N_('Ma cellule est la porte éclairée. Promène la bougie partout : le feuillet n’est jamais loin de la natte…') }]);
    talk([chatOffer(N_('Il ne reste plus que le dernier feuillet, sur la terrasse. Une question avant de monter ?'))]);
  }

  function talkIdrissTerrasse() {
    if (done('terrasse')) return talk([{ who: 'nour', t: N_('La Risala du maître est complète. Merci, talib !') }, { fn: function () { finale(); } }]);
    talk([
      { who: 'nour', t: N_('Regarde : les toits de Salé, le Bou Regreg et, en face, Rabat !') },
      { who: 'nour', t: N_('Le vent a emporté le dernier feuillet… Le muwaqqit a laissé son astrolabe : vise avec l’alidade les trois repères du paysage.') },
      { fn: function () { S.flags.astro = true; save(); learn('astrolabe', true); } },
      { who: 'nour', t: N_('Quand tu les auras trouvés, le feuillet apparaîtra. C’est la règle du Livre !') },
      { fn: function () { return W3 ? [{ who: 'nour', t: N_('Regarde le paysage et clique sur les trois étincelles dorées : le minaret, le fleuve Bou Regreg et la tour de Rabat.') }] : []; } },
    ], function () { if (W3) { W3.huntView(); huntSync(); updateHUD(); } });
  }

  /* ================================================================== */
  /* Récompenses                                                         */
  /* ================================================================== */

  function completeStation(id, opts, then) {
    opts = opts || {};
    var s = st(id), first = !done(id), before = levelOf(S.xp).cur.name, gained = 0, newB = [];
    if (first) { S.pages.push(id); gained = s.xp + (opts.bonus || 0); S.xp += gained; }
    (opts.badges || []).forEach(function (b) { if (award(b)) newB.push(b); });
    if (S.pages.length === ORDER.length && award('ijaza')) newB.push('ijaza');
    save();
    track('completed', 'mission:' + id, { result: { xp: gained } });
    var after = levelOf(S.xp).cur.name;
    showReward(s, gained, newB, before !== after ? after : null, then);
  }

  function showReward(s, gained, newB, newLevel, then) {
    ui.reward = true;
    sfx.page();
    var gains = gained ? '<span class="gain">' + icon('star') + '<bdi>+' + gained + ' XP</bdi></span>' : '';
    if (newLevel) gains += '<span class="gain">' + icon('sparkle') + _('Rang : {r}', { r: newLevel }) + '</span>';
    newB.forEach(function (b) { var bd = badge(b); if (bd) gains += '<span class="gain badge-gain">' + icon(bd.icon) + bd.name + '</span>'; });
    var r = h('div', 'reward', '<div class="box" role="dialog" aria-modal="true" aria-labelledby="rw-t"><div class="top"><div class="rays"></div>' +
      '<p class="eyebrow" style="position:relative;color:var(--gold)">' + _('Feuillet retrouvé · {n}/7', { n: S.pages.length }) + '</p>' +
      '<div class="wleaf"><small>' + _('Feuillet') + '</small><span class="n">' + ROMAN[s.num - 1] + '</span></div></div>' +
      '<div class="bd"><h2 id="rw-t">' + s.page.title + '</h2><q>' + s.page.quote + '</q><p class="fiction">' + _('Note du maître en marge de sa Risala — récit fictif de la quête') + '</p>' +
      '<div class="gains">' + gains + '</div><button class="btn btn-primary btn-block">' + _('Continuer') + ' ' + icon('chev') + '</button></div></div>');
    document.body.appendChild(r);
    var b = r.querySelector('.btn');
    b.focus();
    b.onclick = function () {
      r.remove();
      ui.reward = false;
      updateHUD();
      if (s.id === 'terrasse') return talk([{ who: 'nour', t: N_('Les sept feuillets ! La Risala du maître est complète.') }, { who: 'maitre', t: N_('Tu as bien mérité ton Ijaza, talib. Le savoir ne demande qu’à être transmis.') }], finale);
      if (then) then();
    };
  }

  /* ================================================================== */
  /* Fenêtres                                                            */
  /* ================================================================== */

  function modal(o) {
    if (ui.modal) ui.modal.close();
    keys.l = keys.r = false; target = null;
    if (W3) W3.stop();
    var root = h('div', 'mg', '<div class="mg-card' + (o.dark ? ' dark' : '') + '" role="dialog" aria-modal="true" aria-label="' + esc(o.title) + '">' +
      '<div class="mg-head"><div class="ttl"><small>' + esc(o.kicker || '') + '</small><h2>' + esc(o.title) + '</h2></div>' +
      (o.count != null ? '<span class="mg-count" dir="ltr"></span>' : '') + '<button class="mg-close" aria-label="' + esc(_('Fermer (Échap)')) + '">' + icon('close') + '</button></div>' +
      (o.tabs || '') + '<div class="mg-body"></div></div>');
    document.body.appendChild(root);
    var cleanups = [];
    var api = {
      root: root, body: root.querySelector('.mg-body'), onKey: null,
      count: function (t) { var c = root.querySelector('.mg-count'); if (c) c.textContent = t; },
      cleanup: function (fn) { cleanups.push(fn); },
      close: function () { cleanups.forEach(function (f) { try { f(); } catch (e) { /* ignore */ } }); root.remove(); if (ui.modal === api) ui.modal = null; updateHUD(); },
    };
    if (o.count != null) api.count(o.count);
    root.querySelector('.mg-close').onclick = function () { api.close(); };
    root.addEventListener('click', function (ev) { if (ev.target === root && o.dismiss !== false) api.close(); });
    ui.modal = api;
    return api;
  }

  function checklist(items) {
    return '<ul class="checklist">' + items.map(function (it, i) { return '<li data-ci="' + i + '"><i></i><span>' + esc(it) + '</span></li>'; }).join('') + '</ul>';
  }
  function tick(root, i, label) {
    var li = root.querySelector('[data-ci="' + i + '"]');
    if (!li) return;
    li.classList.add('ok');
    li.querySelector('i').innerHTML = icon('check');
    if (label) li.querySelector('span').textContent = label;
  }
  function collectBtn(label) { return '<button class="btn btn-gold" data-collect>' + icon('star') + label + '</button>'; }

  /* ---------------- 1. Lentille du temps (portail) ---------------- */

  function lensGame() {
    var s = st('portail'), riddles = [_('Un détail en bois sculpté'), _('Une bande d’écriture'), _('Un arc festonné')];
    var m = modal({ kicker: _('Mission 1 · {t}', { t: s.title }), title: _('La Lentille du temps'), count: '0/3', dark: true });
    var k = Math.max(0.6, Math.min(1.12, (window.innerHeight - 190) / 560));
    var W = Math.round(400 * k), H = Math.round(560 * k), R = Math.round(88 * k);
    m.body.innerHTML = '<div class="lensw" dir="ltr" style="width:' + W + 'px;height:' + H + 'px;--r:' + R + 'px" tabindex="0" aria-label="' + esc(_('Portail : promenez la lentille et cliquez sur les détails')) + '">' +
      (W3 ? '<img src="assets/img/portail-1341.svg" alt="' + esc(_('Portail en 1341 (restitution hypothétique)')) + '"><img class="past" src="assets/img/portail-aujourdhui.svg" alt=""><span class="tag">' + _('1341 · la lentille montre le portail aujourd’hui, restauré') + '</span>'
        : '<img src="assets/img/portail-aujourdhui.svg" alt="' + esc(_('Portail aujourd’hui')) + '"><img class="past" src="assets/img/portail-1341.svg" alt=""><span class="tag">' + _('AUJOURD’HUI · la lentille montre 1341 (restitution hypothétique)') + '</span>') + '<div class="lring"></div></div>' +
      '<div class="mg-side"><p>' + (W3 ? _('Promène la lentille sur le portail : elle montre comment il aura traversé les siècles. Trouve les trois détails et clique dessus.') : _('Promène la lentille sur le portail : elle révèle ses couleurs de 1341. Trouve les trois détails et clique dessus.')) + '</p>' + checklist(riddles) +
      '<p class="msg-line" data-msg></p><div data-fact></div><div class="mg-actions"><button class="btn btn-ghost" data-hint>' + icon('bulb') + _('Indice') + '</button></div>' +
      '<p style="font-size:.78rem;opacity:.7">' + _('Clavier : flèches pour déplacer la lentille, Entrée pour examiner.') + '</p></div>';
    var box = m.body.querySelector('.lensw'), found = {}, n = 0, hints = 0, lx = W / 2, ly = H * 0.3;
    function setLens(x, y) { lx = Math.max(0, Math.min(W, x)); ly = Math.max(0, Math.min(H, y)); box.style.setProperty('--x', lx + 'px'); box.style.setProperty('--y', ly + 'px'); }
    setLens(lx, ly);
    box.addEventListener('pointermove', function (e) { var r = box.getBoundingClientRect(); setLens(e.clientX - r.left, e.clientY - r.top); });
    box.addEventListener('pointerdown', function (e) { var r = box.getBoundingClientRect(); setLens(e.clientX - r.left, e.clientY - r.top); probe(); });
    function probe() {
      var hit = -1, best = 62 * k;
      s.hotspots.forEach(function (hs, i) { var d = Math.hypot(hs.x / 100 * W - lx, hs.y / 100 * H - ly); if (!found[i] && d < best) { best = d; hit = i; } });
      var msg = m.body.querySelector('[data-msg]');
      if (hit < 0) { msg.className = 'msg-line'; msg.textContent = _('Rien de particulier ici… promène la lentille ailleurs.'); return; }
      var hs = s.hotspots[hit];
      found[hit] = true; n++;
      var mk = h('span', 'mk', icon('check')); mk.style.left = hs.x + '%'; mk.style.top = hs.y + '%'; box.appendChild(mk);
      tick(m.body, hit, hs.label);
      learn(hs.id, true);
      sfx.found();
      track('found', 'hotspot:portail:' + hs.id);
      msg.className = 'msg-line good'; msg.textContent = _('Trouvé : {t} !', { t: hs.label });
      m.body.querySelector('[data-fact]').innerHTML = '<div class="factbox"><b>' + esc(hs.label) + '</b>' + esc(hs.fact) + '</div>';
      m.count(n + '/3');
      if (n === 3) {
        var perfect = hints === 0;
        m.body.querySelector('.mg-actions').innerHTML = collectBtn(_('Récupérer le feuillet') + (perfect ? ' ' + _('(+20 XP sans indice)') : ''));
        m.body.querySelector('[data-collect]').onclick = function () { m.close(); completeStation('portail', { bonus: perfect ? 20 : 0, badges: perfect ? ['oeil'] : [] }); };
      }
    }
    m.body.querySelector('[data-hint]').onclick = function () {
      for (var i = 0; i < 3; i++) if (!found[i]) {
        hints++;
        var hs = s.hotspots[i];
        var pulse = h('span', 'mk'); pulse.style.left = hs.x + '%'; pulse.style.top = hs.y + '%'; pulse.style.background = 'transparent'; pulse.style.boxShadow = '0 0 0 4px var(--gold)';
        box.appendChild(pulse); setTimeout(function () { pulse.remove(); }, 1600);
        track('requested', 'hint:portail');
        break;
      }
    };
    m.onKey = function (e) {
      var step = 18 * k;
      if (e.key === 'ArrowLeft') setLens(lx - step, ly); else if (e.key === 'ArrowRight') setLens(lx + step, ly);
      else if (e.key === 'ArrowUp') setLens(lx, ly - step); else if (e.key === 'ArrowDown') setLens(lx, ly + step);
      else if (e.key === 'Enter' || e.key === ' ') { if (!e.target.closest('button')) probe(); else return; }
      else return;
      e.preventDefault();
    };
    box.focus({ preventScroll: true });
    track('attempted', 'mission:portail');
  }

  /* ---------------- 2. Cherche & trouve dans la cour ---------------- */

  var huntEls = [];
  function startHunt() { S.flags.hunt = true; save(); if (W3) W3.huntView(); huntSync(); updateHUD(); track('attempted', 'mission:cour'); }
  // Met à jour la chasse selon la scène : boutons en 2D, objets cliquables en 3D.
  function huntSync() {
    S.flags.huntFound = S.flags.huntFound || {};
    if (W3) {
      var ah = activeHunt();
      document.body.classList.toggle('hunting', !!ah);
      if (ah) S.flags[ah.key] = S.flags[ah.key] || {};
      W3.setHunt(ah ? {
        left: ah.list.filter(function (x) { return !S.flags[ah.key][x.id]; }).map(function (x) { return x.id; }),
        found: ah.list.filter(function (x) { return S.flags[ah.key][x.id]; }).map(function (x) { return x.id; }),
      } : null);
      return;
    }
    if (cur && cur.id === 'cour') buildHunt(); else { document.body.classList.remove('hunting'); huntEls.forEach(function (e) { e.remove(); }); huntEls = []; }
  }
  // Pendant la chasse, on se retrouve au centre de la cour, face aux quatre arts.
  function courHuntView() { if (W3 && activeHunt()) W3.huntView(); }
  function huntFind(id) {
    var ah = activeHunt();
    if (W3 && ah && ah.key === 'skyFound') {
      if (!canMove() || S.flags.skyFound[id]) return;
      S.flags.skyFound[id] = true; save();
      learn(id); track('found', 'hotspot:terrasse:' + id);
      huntSync(); updateHUD();
      if (SKY.every(function (x) { return S.flags.skyFound[x.id]; })) setTimeout(function () { completeStation('terrasse', {}); }, 900);
      return;
    }
    if (!canMove() || !S.flags.hunt || done('cour')) return;
    S.flags.huntFound = S.flags.huntFound || {};
    if (S.flags.huntFound[id]) return;
    S.flags.huntFound[id] = true; save();
    learn(id);
    track('found', 'hotspot:cour:' + id);
    huntSync(); updateHUD();
    if (HUNT.every(function (x) { return S.flags.huntFound[x.id]; })) {
      var perfect = !S.flags.huntHints;
      setTimeout(function () { completeStation('cour', { bonus: perfect ? 20 : 0, badges: perfect ? ['oeil'] : [] }, function () { huntSync(); }); }, 900);
    }
  }
  function buildHunt() {
    huntEls.forEach(function (e) { e.remove(); });
    huntEls = [];
    document.body.classList.toggle('hunting', !!(S.flags.hunt && !done('cour')));
    if (!S.flags.hunt || done('cour')) return;
    S.flags.huntFound = S.flags.huntFound || {};
    HUNT.forEach(function (hs, i) {
      if (S.flags.huntFound[hs.id]) { var mk = h('span', 'hunt-mark', icon('check')); mk.style.left = hs.x + 'px'; mk.style.top = hs.y + 'px'; main.appendChild(mk); huntEls.push(mk); return; }
      var b = h('button', 'hunt-spot');
      b.setAttribute('aria-label', _('Détail à examiner {n}', { n: i + 1 }));
      b.style.left = hs.x + 'px'; b.style.top = hs.y + 'px';
      b.onclick = function (ev) { ev.stopPropagation(); huntFind(hs.id); };
      main.insertBefore(b, playerEl);
      huntEls.push(b);
    });
  }
  function updateHuntBar() {
    var bar = $('#hunt');
    if (cur && cur.id === 'cellule' && !done('cellules')) {
      var cl = [['natte', N_('Où dort le talib ?')], ['ecritoire', N_('Où étudie-t-il ?')], ['feuillet', N_('Le feuillet perdu')]];
      var got = cl.filter(function (x) { return cellFound(x[0]); }).length, nx = cl.filter(function (x) { return !cellFound(x[0]); })[0];
      bar.hidden = false;
      $('#hunt-hint').hidden = true;
      $('#hunt-txt').textContent = _('À la lueur de la bougie : {n}/3', { n: got }) + (nx ? ' · ' + _(nx[1]) : '');
      return;
    }
    $('#hunt-hint').hidden = false;
    var ah = activeHunt();
    bar.hidden = !ah;
    if (!ah) return;
    var F = S.flags[ah.key] || {}, LIST = ah.list;
    var n = LIST.filter(function (x) { return F[x.id]; }).length;
    // les éléments à trouver, nommés et cochés ; un clic oriente le regard (compte comme indice)
    $('#hunt-txt').innerHTML = '<b>' + esc(_(ah.title, { n: n })) + '</b> <span class="hunt-tip">' + esc(_('Clique sur les étincelles dorées')) + '</span><span class="hunt-chips">' +
      LIST.map(function (x) { var got = F[x.id]; return '<button type="button" data-hunt="' + x.id + '" class="' + (got ? 'got' : '') + '"' + (got ? ' disabled' : '') + '>' + (got ? icon('check') : '') + esc(fact(x.id)[0]) + '</button>'; }).join('') + '</span>';
    $('#hunt-txt').querySelectorAll('[data-hunt]:not([disabled])').forEach(function (b) {
      b.onclick = function () { var id = b.getAttribute('data-hunt'); if (ah.key === 'huntFound') { S.flags.huntHints = (S.flags.huntHints || 0) + 1; save(); } track('requested', 'hint:' + cur.id); if (W3) W3.hint(id); else { var hx = HUNT.filter(function (x) { return x.id === id; })[0]; target = Math.max(cur.min, Math.min(cur.max, hx.x)); pending = null; } };
    });
    $('#hunt-hint-label').textContent = _('Indice');
  }
  $('#hunt-hint').onclick = function () {
    var ah = activeHunt();
    if (W3 && ah && ah.key === 'skyFound') { var nx = SKY.filter(function (x) { return !S.flags.skyFound[x.id]; })[0]; if (nx) W3.hint(nx.id); return; }
    var next = HUNT.filter(function (x) { return !S.flags.huntFound[x.id]; })[0];
    if (!next) return;
    S.flags.huntHints = (S.flags.huntHints || 0) + 1; save();
    if (W3) { W3.hint(next.id); track('requested', 'hint:cour'); return; }
    target = Math.max(cur.min, Math.min(cur.max, next.x)); pending = null;
    var spot = null;
    huntEls.forEach(function (e) { if (e.classList.contains('hunt-spot') && parseFloat(e.style.left) === next.x && parseFloat(e.style.top) === next.y) spot = e; });
    if (spot) { spot.classList.remove('hint'); void spot.offsetWidth; spot.classList.add('hint'); }
    track('requested', 'hint:cour');
  };

  /* ---------------- Glisser-déposer générique ---------------- */

  function draggable(el, o) {
    el.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 || (o.enabled && !o.enabled())) return;
      e.preventDefault();
      var sx = e.clientX, sy = e.clientY, ghost = null, over = null;
      try { el.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      function tgt(ev) { var n = document.elementFromPoint(ev.clientX, ev.clientY); return n && n.closest(o.targets); }
      function move(ev) {
        if (!ghost && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 6) { ghost = o.ghost(); document.body.appendChild(ghost); el.classList.add('ghosted'); }
        if (!ghost) return;
        ghost.style.left = ev.clientX + 'px'; ghost.style.top = ev.clientY + 'px';
        var t = tgt(ev);
        if (t !== over) { if (over) over.classList.remove('over'); over = t; if (over) over.classList.add('over'); }
      }
      function up(ev) {
        el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
        if (ghost) { ghost.remove(); el.classList.remove('ghosted'); if (over) over.classList.remove('over'); o.drop(ev.type === 'pointercancel' ? null : tgt(ev)); }
        else if (ev.type !== 'pointercancel') o.click();
      }
      el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    });
  }

  /* ---------------- 3. Atelier du maâlem (zellige) ---------------- */

  function zSymbol() {
    var ink = '#2A1D14', s8 = A.star8, out = '<rect width="300" height="300" fill="#F3EEE2"/>';
    [[0, 0], [300, 0], [0, 300], [300, 300]].forEach(function (p) { out += '<polygon points="' + s8(p[0], p[1], 72) + '" fill="#C99A3B" stroke="' + ink + '" stroke-width="3"/><polygon points="' + s8(p[0], p[1], 36) + '" fill="#F3EEE2" stroke="' + ink + '" stroke-width="2"/>'; });
    [[150, 0], [0, 150], [300, 150], [150, 300]].forEach(function (p) { out += '<polygon points="' + s8(p[0], p[1], 30) + '" fill="' + ink + '"/><polygon points="' + s8(p[0], p[1], 13) + '" fill="#F3EEE2"/>'; });
    for (var i = 0; i < 8; i++) {
      var a = (Math.PI / 4) * i + Math.PI / 8;
      var pt = function (r, d) { return (150 + r * Math.cos(a + d)).toFixed(1) + ',' + (150 + r * Math.sin(a + d)).toFixed(1); };
      out += '<polygon points="' + pt(64, 0) + ' ' + pt(96, 0.2) + ' ' + pt(122, 0) + ' ' + pt(96, -0.2) + '" fill="' + (i % 2 ? '#1D5866' : '#9C3D2E') + '" stroke="' + ink + '" stroke-width="2.5"/>';
    }
    out += '<polygon points="' + s8(150, 150, 76) + '" fill="#1F6E54" stroke="' + ink + '" stroke-width="3"/><polygon points="' + s8(150, 150, 42) + '" fill="#F3EEE2" stroke="' + ink + '" stroke-width="2.5"/><polygon points="' + s8(150, 150, 19) + '" fill="#C99A3B" stroke="' + ink + '" stroke-width="1.5"/>';
    return '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><symbol id="zpatw" viewBox="0 0 300 300">' + out + '</symbol></svg>';
  }
  function tileSVG(i, rot) { return '<svg viewBox="' + (i % 3) * 100 + ' ' + Math.floor(i / 3) * 100 + ' 100 100" style="transform:rotate(' + rot * 90 + 'deg)"><use href="#zpatw" width="300" height="300"/></svg>'; }

  function zelligeGame() {
    var s = st('colonnes');
    var m = modal({ kicker: _('Mission 3 · {t}', { t: s.title }), title: _('L’atelier du maâlem'), count: _('{n}/9 posés', { n: 1 }) });
    var idx = [0, 1, 2, 3, 5, 6, 7, 8].sort(function () { return Math.random() - 0.5; });
    var pieces = idx.map(function (i) { return { i: i, rot: 1 + Math.floor(Math.random() * 3) }; });
    var placed = 1, errors = 0, sel = null;
    m.body.innerHTML = zSymbol() + '<div class="zboard" data-board dir="ltr">' + [0, 1, 2, 3, 4, 5, 6, 7, 8].map(function (i) {
      return '<button class="cell" data-cell="' + i + '" aria-label="' + esc(_('Case {n}', { n: i + 1 })) + '">' + (i === 4 ? '<span class="placed">' + tileSVG(4, 0) + '</span>' : '<span class="ghost">' + tileSVG(i, 0) + '</span>') + '</button>';
    }).join('') + '</div>' +
      '<div class="mg-side"><p>' + _('Glisse chaque carreau sur la case où son motif apparaît en filigrane : il se tourne tout seul dans le bon sens.') + '</p>' +
      '<div class="tray" data-tray></div><p class="msg-line" data-msg></p><div data-fact></div>' +
      '<div style="display:flex;gap:12px;align-items:center"><div class="model"><svg viewBox="0 0 300 300" width="100%" height="100%"><use href="#zpatw" width="300" height="300"/></svg></div><p style="margin:0;font-size:.84rem">' + _('Le modèle du maâlem.') + '<br>' + _('Clavier : Tab pour choisir, R pour pivoter, Entrée pour prendre puis poser.') + '</p></div></div>';
    var tray = m.body.querySelector('[data-tray]'), board = m.body.querySelector('[data-board]'), msg = m.body.querySelector('[data-msg]');
    function say(t, good) { msg.textContent = t; msg.className = 'msg-line ' + (good ? 'good' : 'bad'); }
    function drawTray() {
      tray.innerHTML = '';
      pieces.forEach(function (p) {
        var b = h('button', 'piece' + (sel === p ? ' sel' : ''), tileSVG(p.i, p.rot));
        b.setAttribute('aria-label', _('Carreau, orientation {d} degrés', { d: (p.rot % 4) * 90 }));
        b._p = p;
        draggable(b, {
          targets: '[data-cell]',
          ghost: function () { return h('div', 'drag-ghost', tileSVG(p.i, p.rot)); },
          drop: function (cell) { if (cell) place(p, cell); },
          click: function () { rotate(p, b); },
        });
        b.addEventListener('keydown', function (e) {
          if (e.key === 'r' || e.key === 'R' || e.code === 'KeyR') { e.preventDefault(); rotate(p, b); }
          else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); sel = sel === p ? null : p; drawTray(); var f = tray.querySelector('.sel'); if (f) f.focus(); if (sel) say(_('Carreau pris : choisis une case et appuie sur Entrée.'), true); }
        });
        tray.appendChild(b);
      });
    }
    function rotate(p, b) { p.rot = (p.rot + 1) % 4; b.querySelector('svg').style.transform = 'rotate(' + p.rot * 90 + 'deg)'; sfx.tap(); }
    function place(p, cell) {
      var ci = +cell.getAttribute('data-cell');
      if (cell.querySelector('.placed')) { say(_('Cette case est déjà occupée.')); return; }
      if (ci === p.i) {
        cell.innerHTML = '<span class="placed" style="--r:' + (p.rot % 4) * 90 + 'deg">' + tileSVG(p.i, 0) + '</span>';
        pieces.splice(pieces.indexOf(p), 1);
        sel = null; placed++;
        sfx.found();
        say(placed < 9 ? _('Parfait, il s’emboîte !') : _('L’étoile est complète !'), true);
        m.count(_('{n}/9 posés', { n: placed }));
        drawTray();
        if (placed === 9) finish();
      } else {
        errors++;
        sfx.error();
        say(_('Ce motif ne s’emboîte pas ici… sa case s’allume en doré.'));
        var good = board.querySelector('[data-cell="' + p.i + '"]');
        if (good) { good.classList.remove('flash'); void good.offsetWidth; good.classList.add('flash'); }
        var b = [].filter.call(tray.children, function (x) { return x._p === p; })[0];
        if (b) { b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); }
      }
    }
    board.addEventListener('click', function (e) { var c = e.target.closest('[data-cell]'); if (c && sel) place(sel, c); });
    function finish() {
      board.classList.add('done');
      sfx.success();
      learn('etoile', true);
      var good = errors <= 2;
      track('solved', 'puzzle:colonnes', { result: { errors: errors } });
      m.body.querySelector('[data-fact]').innerHTML = '<div class="factbox"><b>' + esc(fact('etoile')[0]) + '</b>' + esc(s.fact) + (good ? ' ' + _('Presque sans erreur : bonus +20 XP.') : '') + '</div>' +
        '<div class="mg-actions">' + collectBtn(_('Récupérer le feuillet')) + '</div>';
      m.body.querySelector('[data-collect]').onclick = function () { m.close(); completeStation('colonnes', { bonus: good ? 20 : 0, badges: good ? ['zelliji'] : [] }); };
    }
    drawTray();
    track('attempted', 'mission:colonnes');
  }

  /* ---------------- 4. Frise de la plaque (glisser-déposer) ---------------- */

  function chronoGame() {
    var s = st('plaque');
    var m = modal({ kicker: _('Mission 4 · {t}', { t: s.title }), title: _('Remets l’histoire dans l’ordre'), count: _('Essai {n}', { n: 1 }) });
    var evs = s.events.slice().sort(function () { return Math.random() - 0.5; });
    var attempts = 1, locked = {};
    m.body.innerHTML = '<p style="margin:0;width:100%;color:var(--ink-2)">' + _('Glisse les événements sur la frise, du plus ancien au plus récent (ou clique un événement puis une case). Les dates apparaissent quand l’ordre est juste.') + '</p>' +
      '<div class="tl-slots" data-order-label="' + esc(_('Plus ancien → plus récent')) + '">' + s.events.map(function (e, i) { return '<div class="tl-slot" data-slot="' + i + '" tabindex="0" aria-label="' + esc(_('Case {n}', { n: i + 1 })) + '"></div>'; }).join('') + '</div>' +
      '<div class="tl-pool" data-pool></div><p class="msg-line" data-msg style="width:100%"></p><div data-end style="width:100%"></div>' +
      '<div class="mg-actions" style="width:100%"><button class="btn btn-primary" data-check disabled>' + icon('check') + _('Vérifier la frise') + '</button></div>';
    var pool = m.body.querySelector('[data-pool]'), msg = m.body.querySelector('[data-msg]'), checkBtn = m.body.querySelector('[data-check]');
    var sel = null;
    function card(e) {
      var c = h('button', 'tl-card', esc(e.label));
      c._e = e;
      draggable(c, {
        enabled: function () { return !c.closest('.tl-slot.ok'); },
        targets: '[data-slot], [data-pool]',
        ghost: function () { var g = h('div', 'drag-ghost', ''); g.style.cssText += ';width:200px;height:auto;padding:12px;background:var(--cedar);color:var(--cream);font-size:.86rem;transform:rotate(-3deg)'; g.textContent = e.label; return g; },
        drop: function (t) { if (t) put(c, t); },
        click: function () { if (c.closest('.tl-slot.ok')) return; sel = sel === c ? null : c; mark(); },
      });
      c.addEventListener('click', function (ev) { if (ev.detail === 0 && !c.closest('.tl-slot.ok')) { sel = sel === c ? null : c; mark(); } });
      return c;
    }
    function mark() { m.body.querySelectorAll('.tl-card').forEach(function (x) { x.classList.toggle('sel', x === sel); }); }
    function put(c, t) {
      if (t.hasAttribute('data-pool')) { pool.appendChild(c); }
      else {
        if (t.classList.contains('ok')) return;
        var occ = t.querySelector('.tl-card');
        var from = c.parentElement;
        if (occ && occ !== c) from.appendChild(occ);
        t.appendChild(c);
      }
      sel = null; mark(); sfx.tap();
      checkBtn.disabled = m.body.querySelectorAll('.tl-slot .tl-card').length < s.events.length;
    }
    evs.forEach(function (e) { pool.appendChild(card(e)); });
    m.body.querySelectorAll('[data-slot]').forEach(function (sl) {
      sl.addEventListener('click', function (ev) { if (sel && !ev.target.closest('.tl-card')) put(sel, sl); });
      sl.addEventListener('keydown', function (ev) { if (sel && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); put(sel, sl); } });
    });
    pool.addEventListener('click', function (ev) { if (sel && !ev.target.closest('.tl-card')) put(sel, pool); });
    checkBtn.onclick = function () {
      var wrong = 0;
      m.body.querySelectorAll('[data-slot]').forEach(function (sl, i) {
        if (locked[i]) return;
        var c = sl.querySelector('.tl-card');
        if (c && c._e.order === i + 1) {
          locked[i] = true;
          sl.classList.add('ok');
          sl.insertAdjacentHTML('afterbegin', '<span class="yr" dir="ltr">' + c._e.year + '</span>');
        } else if (c) { wrong++; pool.appendChild(c); c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); }
      });
      checkBtn.disabled = true;
      if (wrong) {
        attempts++; m.count(_('Essai {n}', { n: attempts })); sfx.error();
        msg.className = 'msg-line bad'; msg.textContent = _('Événements mal placés : {n}. Les cases vertes sont justes : réessaie !', { n: wrong });
        return;
      }
      sfx.success();
      var perfect = attempts === 1;
      learn('plaque', true);
      ['merinides1269', 'sultan1331', 'chantier1333', 'fin1341'].forEach(function (id) { chronicle(id); });
      track('solved', 'timeline:plaque', { result: { attempts: attempts } });
      msg.className = 'msg-line good'; msg.textContent = _('L’histoire est en ordre !');
      var f = fact('plaque');
      m.body.querySelector('[data-end]').innerHTML = '<div class="factbox"><b>' + esc(f[0]) + '</b>' + esc(f[1]) + (perfect ? ' ' + _('Du premier coup : bonus +20 XP.') : '') + '</div>';
      m.body.querySelector('.mg-actions').innerHTML = collectBtn(_('Récupérer le feuillet'));
      m.body.querySelector('[data-collect]').onclick = function () { m.close(); completeStation('plaque', { bonus: perfect ? 20 : 0, badges: perfect ? ['chroniqueur'] : [] }); };
    };
    track('attempted', 'mission:plaque');
  }

  /* ---------------- 6. La bougie (cellule) ---------------- */

  function candleGame() {
    var s = st('cellules');
    var m = modal({ kicker: _('Mission 6 · {t}', { t: s.title }), title: _('À la lueur de la bougie'), count: '0/3', dark: true });
    var W = Math.min(820, window.innerWidth - 120), H = Math.round(W * 560 / 900);
    var OBJ = {
      natte: { t: _('La natte'), f: 'natte' },
      ecritoire: { t: _('L’écritoire'), f: 'ecritoire' },
      feuillet: { t: _('Le sixième feuillet !'), f: null },
    };
    m.body.innerHTML = '<div class="candle-room" dir="ltr" style="width:' + W + 'px;height:' + H + 'px" tabindex="0" aria-label="' + esc(_('Cellule plongée dans le noir : promenez la bougie')) + '">' + A.cellRoom() + '<div class="dark-veil"></div><div class="flame"></div></div>' +
      '<div class="mg-side"><p>' + _('Promène la bougie dans la cellule et clique sur ce que tu découvres.') + '</p>' + checklist([_('Où dort le talib ?'), _('Où étudie-t-il ?'), _('Le feuillet perdu')]) + '<p class="msg-line" data-msg></p><div data-fact></div></div>';
    var room = m.body.querySelector('.candle-room'), found = {}, n = 0, cx = W * 0.5, cy = H * 0.6;
    function setC(x, y) { cx = Math.max(0, Math.min(W, x)); cy = Math.max(0, Math.min(H, y)); room.style.setProperty('--x', cx + 'px'); room.style.setProperty('--y', cy + 'px'); }
    setC(cx, cy);
    var flick = setInterval(function () { room.style.setProperty('--cr', (120 + Math.random() * 14) + 'px'); }, 120);
    m.cleanup(function () { clearInterval(flick); });
    room.addEventListener('pointermove', function (e) { var r = room.getBoundingClientRect(); setC(e.clientX - r.left, e.clientY - r.top); });
    room.addEventListener('pointerdown', function (e) { var r = room.getBoundingClientRect(); setC(e.clientX - r.left, e.clientY - r.top); probe(e.clientX, e.clientY); });
    function probe(x, y) {
      var n0 = document.elementFromPoint(x, y), g = n0 && n0.closest('[data-obj]'), msg = m.body.querySelector('[data-msg]');
      if (!g) { msg.className = 'msg-line'; msg.textContent = _('Seulement des ombres… cherche encore.'); return; }
      var id = g.getAttribute('data-obj');
      if (found[id]) return;
      if (id === 'feuillet' && !found.natte) { msg.className = 'msg-line'; msg.textContent = _('Un coin de papier dépasse de sous la natte… Regarde d’abord la natte !'); return; }
      found[id] = true; n++;
      var i = ['natte', 'ecritoire', 'feuillet'].indexOf(id);
      tick(m.body, i, OBJ[id].t);
      sfx.found();
      m.count(n + '/3');
      track('found', 'object:cellules:' + id);
      if (OBJ[id].f) { learn(OBJ[id].f, true); var f = fact(OBJ[id].f); m.body.querySelector('[data-fact]').innerHTML = '<div class="factbox"><b>' + esc(f[0]) + '</b>' + esc(f[1]) + '</div>'; }
      msg.className = 'msg-line good'; msg.textContent = id === 'feuillet' ? _('Le voilà, glissé sous la natte !') : _('Trouvé : {t} !', { t: OBJ[id].t });
      if (n === 3) {
        m.body.querySelector('[data-fact]').insertAdjacentHTML('beforeend', '<div class="mg-actions">' + collectBtn(_('Récupérer le feuillet')) + '</div>');
        m.body.querySelector('[data-collect]').onclick = function () { m.close(); completeStation('cellules', {}); };
      }
    }
    m.onKey = function (e) {
      var r = room.getBoundingClientRect(), step = 24;
      if (e.key === 'ArrowLeft') setC(cx - step, cy); else if (e.key === 'ArrowRight') setC(cx + step, cy);
      else if (e.key === 'ArrowUp') setC(cx, cy - step); else if (e.key === 'ArrowDown') setC(cx, cy + step);
      else if (e.key === 'Enter' || e.key === ' ') { if (e.target.closest('button')) return; probe(r.left + cx, r.top + cy); }
      else return;
      e.preventDefault();
    };
    room.focus({ preventScroll: true });
    track('attempted', 'mission:cellules');
  }

  /* ---------------- 6 bis. La cellule en 3D, à la bougie ---------------- */

  function cellFound(id) { return !!(S.flags.cell && S.flags.cell[id]); }
  function cellFind(id) {
    S.flags.cell = S.flags.cell || {};
    var fresh = !S.flags.cell[id];
    if (id === 'feuillet') {
      if (done('cellules')) return;
      S.flags.cell.feuillet = true; save();
      track('found', 'object:cellules:feuillet');
      return talk([{ who: 'player', t: N_('Le sixième feuillet, glissé sous la natte !') }], function () { completeStation('cellules', {}); });
    }
    S.flags.cell[id] = true; save();
    if (fresh) { track('found', 'object:cellules:' + id); if (!done('cellules')) track('attempted', 'mission:cellules'); }
    if (id === 'natte') {
      learn('natte', true);
      talk([{ who: 'player', t: N_('Une natte de jonc et une couverture : c’est ici que dort le talib… Tiens, un coin de papier dépasse !') }]);
      var f = fact('natte'); factPop(f[0], f[1], fresh);
    } else learn('ecritoire');
    refreshObjects(); updateHUD();
  }

  /* ---------------- 7. L'astrolabe (terrasse) ---------------- */

  function astroGame() {
    var s = st('terrasse'), PW = A.PANO_W;
    var LM = [
      { id: 'minaret', x: PW * 0.3 + 23, y: 330, riddle: _('Une tour blanche toute proche') },
      { id: 'regreg', x: 1250, y: 418, riddle: _('L’eau qui sépare les deux villes') },
      { id: 'rabat', x: PW * 0.72 + 23, y: 280, riddle: _('Une tour inachevée sur l’autre rive') },
    ];
    var m = modal({ kicker: _('Mission 7 · {t}', { t: s.title }), title: _('Viser avec l’astrolabe'), count: '0/3', dark: true });
    var D0 = Math.max(260, Math.min(440, window.innerHeight - 240));
    var ticks = '';
    for (var a = 0; a < 360; a += 10) { var rad = a * Math.PI / 180, ra = D0 / 2 - 2, rb = D0 / 2 - (a % 30 ? 10 : 18); ticks += '<line x1="' + (D0 / 2 + ra * Math.cos(rad)) + '" y1="' + (D0 / 2 + ra * Math.sin(rad)) + '" x2="' + (D0 / 2 + rb * Math.cos(rad)) + '" y2="' + (D0 / 2 + rb * Math.sin(rad)) + '" stroke="#8F6A1E" stroke-width="2"/>'; }
    m.body.innerHTML = '<div class="scope" dir="ltr" style="width:' + D0 + 'px;height:' + D0 + 'px" tabindex="0" aria-label="' + esc(_('Viseur : faites glisser ou utilisez les flèches')) + '"><div class="pano">' + A.panoramaSVG() + '</div><div class="cross"></div><div class="aim"></div><svg class="ticks" viewBox="0 0 ' + D0 + ' ' + D0 + '">' + ticks + '</svg></div>' +
      '<div class="mg-side"><p>' + _('Fais glisser le paysage (ou utilise les flèches) pour placer un repère au centre du viseur, puis identifie-le.') + '</p>' + checklist(LM.map(function (l) { return l.riddle; })) +
      '<p class="msg-line" data-msg></p><div data-fact></div><div class="mg-actions"><button class="btn btn-gold" data-id disabled>' + icon('locate') + _('Identifier (E)') + '</button></div></div>';
    var scope = m.body.querySelector('.scope'), pano = m.body.querySelector('.pano'), idBtn = m.body.querySelector('[data-id]');
    var px = 1050, py = 380, found = {}, n = 0, aimed = null;
    function upd() {
      px = Math.max(D0 / 2, Math.min(PW - D0 / 2, px)); py = Math.max(D0 / 2, Math.min(720 - D0 / 2, py));
      pano.style.transform = 'translate(' + (D0 / 2 - px) + 'px,' + (D0 / 2 - py) + 'px)';
      aimed = null;
      LM.forEach(function (l) { if (!found[l.id] && Math.hypot(l.x - px, l.y - py) < 44) aimed = l; });
      scope.classList.toggle('locked', !!aimed);
      if (idBtn) idBtn.disabled = !aimed;
    }
    upd();
    var drag = null;
    scope.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, y: e.clientY }; try { scope.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } });
    scope.addEventListener('pointermove', function (e) { if (!drag) return; px -= e.clientX - drag.x; py -= e.clientY - drag.y; drag = { x: e.clientX, y: e.clientY }; upd(); });
    scope.addEventListener('pointerup', function () { drag = null; });
    scope.addEventListener('pointercancel', function () { drag = null; });
    function identify() {
      if (!aimed) return;
      var l = aimed, i = LM.indexOf(l), hs = s.hotspots.filter(function (x) { return x.id === l.id; })[0];
      found[l.id] = true; n++;
      tick(m.body, i, hs.label);
      learn(l.id, true);
      sfx.found();
      track('found', 'hotspot:terrasse:' + l.id);
      m.count(n + '/3');
      m.body.querySelector('[data-fact]').innerHTML = '<div class="factbox"><b>' + esc(hs.label) + '</b>' + esc(hs.fact) + '</div>';
      upd();
      if (n === 3) {
        idBtn = null;
        m.body.querySelector('.mg-actions').innerHTML = collectBtn(_('Récupérer le dernier feuillet'));
        m.body.querySelector('[data-collect]').onclick = function () { m.close(); completeStation('terrasse', {}); };
      }
    }
    idBtn.onclick = identify;
    m.onKey = function (e) {
      if (e.key === 'ArrowLeft') px -= 30; else if (e.key === 'ArrowRight') px += 30;
      else if (e.key === 'ArrowUp') py -= 30; else if (e.key === 'ArrowDown') py += 30;
      else if (isAct(e) || ((e.key === 'Enter' || e.key === ' ') && !e.target.closest('button'))) { e.preventDefault(); identify(); return; }
      else return;
      e.preventDefault(); upd();
    };
    scope.focus({ preventScroll: true });
    track('attempted', 'mission:terrasse');
  }

  /* ================================================================== */
  /* Journal, carte, Idriss, langue, menu                                  */
  /* ================================================================== */

  function journal(tab) {
    tab = tab || 'quete';
    var tabs = '<div class="tabs" role="tablist">' + [['quete', _('Quête')], ['chronique', _('Chronique') + ' ' + S.chrono.length + '/' + CHRONO.length], ['savoirs', _('Savoirs') + ' ' + S.facts.length + '/' + FACT_IDS.length], ['badges', _('Badges') + ' ' + S.badges.length + '/' + T.badges.length]].map(function (t) {
      return '<button role="tab" data-tab="' + t[0] + '" aria-selected="' + (t[0] === tab) + '">' + t[1] + '</button>';
    }).join('') + '</div>';
    var m = modal({ kicker: _('Journal du talib'), title: S.name ? _('Le carnet de {name}', { name: S.name }) : _('Ton carnet'), tabs: tabs });
    var lv = levelOf(S.xp);
    if (tab === 'quete') {
      var nxt = null; ORDER.forEach(function (id) { if (!nxt && !done(id)) nxt = id; });
      m.body.innerHTML = '<p style="width:100%;margin:0;color:var(--ink-2)">' + _('Rang : {r}', { r: '<b>' + lv.cur.name + '</b>' }) + ' · <bdi>' + S.xp + ' XP</bdi>' + (lv.next ? ' · ' + _('prochain rang « {r} » à {n} XP', { r: lv.next.name, n: lv.next.min }) : '') + '</p>' +
        '<ul class="quest-list">' + T.stations.map(function (s) {
          var c = done(s.id) ? 'done' : s.id === nxt ? 'cur' : '';
          return '<li class="' + c + '"><span class="n">' + ROMAN[s.num - 1] + '</span><div><b>' + s.title + '</b><small>' + s.place + ' · ' + (done(s.id) ? _('feuillet retrouvé') : s.id === nxt ? objective() : _('à venir')) + '</small></div></li>';
        }).join('') + '</ul>';
    } else if (tab === 'chronique') {
      var sep = false;
      m.body.innerHTML = '<p style="width:100%;margin:0;color:var(--ink-2)">' + _('L’histoire réelle de la médersa et de Salé, page après page : parle aux habitants, observe, résous les énigmes.') + '</p><ol class="chrono-list">' + CHRONO.map(function (c) {
        var got = S.chrono.indexOf(c.id) !== -1, out = '';
        if (c.later && !sep) { sep = true; out += '<li class="chrono-sep">' + esc(_('Après 1341 : la suite de l’histoire')) + '</li>'; }
        return out + '<li class="' + (got ? '' : 'locked') + '"><span class="yr" dir="ltr">' + esc(_(c.y)) + '</span><div><b>' + (got ? esc(_(c.t)) : '???') + '</b><p>' + (got ? esc(_(c.d)) : (c.later ? _('Page révélée à la fin de la quête.') : _('Page encore cachée : explore et pose des questions !'))) + '</p>' +
          (got ? '<span class="src">' + icon('scroll', 'style="width:14px;height:14px;vertical-align:-2px"') + ' ' + esc(_('Comment le sait-on ? {s}', { s: _(c.src) })) + '</span>' : '') + '</div></li>';
      }).join('') + '</ol><p style="width:100%;font-size:.78rem;color:var(--muted);margin:0">' + _('Contenus issus de sources publiques, à valider par le comité scientifique.') + '</p>';
    } else if (tab === 'savoirs') {
      m.body.innerHTML = '<div class="codex">' + FACT_IDS.map(function (id) {
        var got = S.facts.indexOf(id) !== -1, f = got ? fact(id) : null;
        return '<div class="card-f' + (got ? '' : ' locked') + '"><b>' + (got ? esc(f[0]) : '???') + '</b>' + (got ? esc(f[1]) : _('Savoir encore caché : explore et observe !')) + '</div>';
      }).join('') + '</div><p style="width:100%;font-size:.78rem;color:var(--muted);margin:0">' + _('Contenus issus de sources publiques, à valider par le comité scientifique.') + '</p>';
    } else {
      m.body.innerHTML = '<div class="codex">' + T.badges.map(function (b) {
        var got = S.badges.indexOf(b.id) !== -1;
        return '<div class="card-f' + (got ? '' : ' locked') + '" style="display:flex;gap:10px;align-items:center"><span style="width:40px;height:40px;border-radius:50%;display:grid;place-items:center;flex:none;background:' + (got ? 'var(--gold)' : '#EDE3D1') + ';color:var(--cedar)">' + icon(got ? b.icon : 'lock', 'style="width:20px;height:20px"') + '</span><div><b>' + b.name + '</b>' + b.desc + '</div></div>';
      }).join('') + '</div>';
    }
    m.root.querySelectorAll('[data-tab]').forEach(function (b) { b.onclick = function () { journal(b.getAttribute('data-tab')); }; });
  }

  var MAP = [
    { id: 'parvis', t: N_('Le parvis'), thumb: 'portail-aujourdhui.svg', pos: 'center 30%' },
    { id: 'cour', t: N_('La cour'), thumb: 'cour.svg', pos: 'center 60%' },
    { id: 'oratoire', t: N_('Salle de prière'), thumb: 'cour.svg', pos: 'center 80%' },
    { id: 'etages', t: N_('Les étages'), thumb: 'cour.svg', pos: 'center 15%' },
    { id: 'terrasse', t: N_('La terrasse'), thumb: 'terrasse.svg', pos: 'center 45%' },
  ];
  var ENTRY = { parvis: 'fromCour', cour: 'fromParvis', oratoire: 'fromCour', etages: 'fromCour', terrasse: 'fromEtages' };

  function mapModal() {
    var m = modal({ kicker: _('Voyage rapide'), title: _('Carte de la médersa') });
    m.body.innerHTML = '<div class="map-nodes">' + MAP.map(function (n, i) {
      var ok = S.visited[n.id], here = cur && cur.id === n.id;
      return (i ? '<span class="map-link"></span>' : '') + '<button class="map-node' + (here ? ' here' : '') + '" data-go="' + n.id + '"' + (ok ? '' : ' disabled') + '><div class="thumb" style="background-image:url(assets/img/' + n.thumb + ');background-position:' + n.pos + '"></div><div class="lbl"><b>' + _(n.t) + '</b><small>' + (here ? _('Tu es ici') : ok ? _('Déjà visité · y aller') : _('Pas encore découvert')) + '</small></div></button>';
    }).join('') + '</div><p style="width:100%;margin:0;font-size:.82rem;color:var(--muted)">' + _('Plan narratif simplifié : la visite réelle suit le même enchaînement, du parvis au toit-terrasse.') + '</p>';
    m.body.querySelectorAll('[data-go]').forEach(function (b) {
      b.onclick = function () { var id = b.getAttribute('data-go'); m.close(); if (!cur || cur.id !== id) goScene(id, ENTRY[id]); };
    });
  }

  var chatLog = [];
  function chatModal() {
    var m = modal({ kicker: _('Compagnon IA · réponses sourcées'), title: _('Demander à Idriss') });
    if (!chatLog.length) chatLog.push({ me: false, text: T.nour.intro });
    function line(c) {
      if (c.me) return '<div class="msg me" dir="auto">' + esc(c.text) + '</div>';
      return '<div class="msg bot">' + esc(c.text) + (c.src === 'kb' ? '<span class="src">' + icon('shield') + _('Fiche vérifiée · {id}', { id: c.ref }) + '</span>' : c.src === 'out' ? '<span class="src warn">' + icon('info') + _('Hors corpus : pas de réponse inventée') + '</span>' : '') + '</div>';
    }
    m.body.innerHTML = '<div class="wchat"><div class="msgs" data-msgs aria-live="polite">' + chatLog.map(line).join('') + '</div>' +
      '<div class="sugg">' + T.nour.suggestions.map(function (q) { return '<button>' + esc(q) + '</button>'; }).join('') + '</div>' +
      '<form data-f>' + (T.voice.canListen ? '<button class="btn btn-ghost chat-mic" type="button" data-mic aria-label="' + esc(_('Poser ta question à voix haute')) + '" title="' + esc(_('Poser ta question à voix haute')) + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></button>' : '') + '<input data-in dir="auto" maxlength="200" autocomplete="off" placeholder="' + esc(_('Pose ta question à Idriss…')) + '" aria-label="' + esc(_('Ta question')) + '"><button class="btn btn-primary" type="submit">' + icon('send') + _('Envoyer') + '</button></form>' +
      '<p style="margin:0;font-size:.74rem;color:var(--muted)">' + _('Personnage fictif animé par une IA. En production : modèle de langage limité à un corpus validé (RAG), avec citations et refus hors corpus. Tes messages ne sont pas conservés.') + '</p></div>';
    var msgs = m.body.querySelector('[data-msgs]'), input = m.body.querySelector('[data-in]'), busy = false;
    msgs.scrollTop = msgs.scrollHeight;
    function push(c) { chatLog.push(c); msgs.insertAdjacentHTML('beforeend', line(c)); msgs.scrollTop = msgs.scrollHeight; }
    function ask(q) {
      q = q.trim(); if (!q || busy) return;
      busy = true; push({ me: true, text: q }); input.value = '';
      var hit = T.nourAnswer(q);
      track('asked', 'nour', { topic: hit ? hit.id : 'hors-corpus' });
      var tm = setTimeout(function () {
        push(hit ? { me: false, text: hit.a, src: 'kb', ref: '#' + (T.nour.kb.map(function (e) { return e.id; }).indexOf(hit.id) + 1) } : { me: false, text: T.nour.fallback, src: 'out' });
        if (S.voice) T.voice.speak(hit ? hit.a : T.nour.fallback, 'nour');
        sfx.blip();
        busy = false;
        S.chatAsked++;
        if (S.chatAsked >= 5 && award('curieux')) factPop(_('Badge « {b} »', { b: badge('curieux').name }), _('Cinq questions posées à Idriss : la curiosité est la clé du savoir !'), true);
        save();
      }, 600);
      m.cleanup(function () { clearTimeout(tm); });
    }
    m.body.querySelector('[data-f]').onsubmit = function (e) { e.preventDefault(); ask(input.value); };
    var micB = m.body.querySelector('[data-mic]');
    if (micB) micB.onclick = function () {
      T.voice.stop(); micB.classList.add('on'); input.placeholder = _('J’écoute… pose ta question.');
      T.voice.listen(function (alts) { input.value = alts[0]; ask(alts[0]); }, function () { micB.classList.remove('on'); input.placeholder = _('Pose ta question à Idriss…'); });
    };
    m.cleanup(function () { T.voice.stop(); });
    m.body.querySelector('.sugg').onclick = function (e) { var b = e.target.closest('button'); if (b) ask(b.textContent); };
    if (!DOIGT) input.focus(); // au doigt, le clavier de l'écran couvrirait la fenêtre dès l'ouverture
  }

  function langModal() {
    var m = modal({ kicker: _('Langue'), title: _('Choisis ta langue') });
    m.isLang = true;
    m.body.innerHTML = '<div class="mg-side" style="max-width:520px">' + T.langSwitch('block') + '<p style="margin-top:12px;font-size:.84rem;color:var(--muted)">' + _('Le choix est mémorisé et partagé avec la version mobile.') + '</p></div>';
  }

  function menuModal() {
    var m = modal({ kicker: _('Pause'), title: _('Menu') });
    m.body.innerHTML = '<div class="mg-side" style="display:grid;gap:10px;max-width:440px">' +
      '<button class="btn btn-primary" data-a="resume">' + _('Reprendre') + '</button>' +
      T.langSwitch('block') +
      '<button class="btn btn-ghost" data-a="son">' + icon('volume') + (S.sound ? _('Couper le son') : _('Activer le son')) + '</button>' +
      '<button class="btn btn-ghost" data-a="title">' + _('Écran titre') + '</button>' +
      (MODE === '3d' || (T.monde3d && T.monde3d.supported()) ? '<button class="btn btn-ghost" data-a="mode">' + icon('cube') + (W3 ? _('Passer en 2D (ordinateurs modestes)') : _('Passer en 3D')) + '</button>' : '') +
      '<button class="btn btn-ghost" data-a="reset" style="color:var(--terra)">' + _('Recommencer depuis le début') + '</button>' +
      '<a class="btn btn-ghost" href="visite3d.html">' + icon('cube') + _('Visite virtuelle 3D') + '</a>' +
      '<a class="btn btn-ghost" href="app.html">' + _('Version mobile (visite sur site)') + '</a><a class="btn btn-ghost" href="index.html">' + _('Présentation du projet') + '</a>' +
      '<p style="font-size:.8rem;color:var(--muted)">' + commandes() + '</p>' +
      (W3 ? '<p style="font-size:.78rem;color:var(--muted)">' + _('Décors 3D relevés sur les vraies photos de la médersa, prises par R Prazeres, Ismael Zniber et Anass Sedrati (Wikimedia Commons, CC BY-SA).') + ' <a href="https://github.com/Hajji-ahmed/-Medersa/blob/hajji/docs/CREDITS_PHOTOS.md" target="_blank" rel="noopener">' + _('Crédits des images') + '</a></p>' : '') + '</div>';
    m.body.querySelector('[data-a="resume"]').onclick = function () { m.close(); };
    m.body.querySelector('[data-a="son"]').onclick = function () { $('#btn-son').click(); m.close(); };
    m.body.querySelector('[data-a="title"]').onclick = function () { m.close(); showTitle(); };
    var mb = m.body.querySelector('[data-a="mode"]');
    if (mb) mb.onclick = function () {
      if (W3) S.p3 = W3.pos();
      save();
      try { localStorage.setItem(MODE_KEY, W3 ? '2d' : '3d'); } catch (e) { /* ignore */ }
      location.href = location.pathname;
    };
    m.body.querySelector('[data-a="reset"]').onclick = function () {
      if (!window.confirm(_('Effacer ta progression dans la version Web ?'))) return;
      try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
      S = defaults(); chatLog = []; m.close(); showTitle();
    };
  }

  /* ================================================================== */
  /* Écran titre, fin                                                    */
  /* ================================================================== */

  function renderTitle() {
    var name = $('#t-name') ? $('#t-name').value : (S.name || '');
    $('#title-main').innerHTML =
      '<div class="title-lang">' + T.langSwitch('on-dark') + '</div>' +
      '<p class="ar" lang="ar">' + T.BASE.site.nameAr + '</p>' +
      '<h1>' + _('Talib') + ' <span>1341</span></h1>' +
      '<span class="ed">' + (W3 ? _('Édition Web 3D · à distance') : _('Édition Web · à distance')) + '</span>' +
      '<p class="lead">' + (W3 ? _('Salé, 1341. Entre en 3D dans la médersa du sultan Abou al-Hassan : parle à ses habitants, apprends sa véritable histoire, résous leurs énigmes et retrouve les sept feuillets perdus de la Risala du maître — avant de venir la découvrir en vrai.') : _('Salé, 1341. Explore la médersa du sultan Abou al-Hassan, parle à ses habitants, résous leurs énigmes et retrouve les sept feuillets perdus de la Risala du maître — avant de venir la découvrir en vrai.')) + '</p>' +
      '<div class="row"><label class="sr-only" for="t-name">' + _('Ton prénom') + '</label><input id="t-name" dir="auto" maxlength="24" autocomplete="off" placeholder="' + esc(_('Ton prénom (facultatif)')) + '"><button class="btn btn-gold" id="t-new">' + (S.started ? _('Nouvelle partie') : _('Commencer la quête')) + '</button><button class="btn btn-light" id="t-continue"' + (S.started ? '' : ' hidden') + '>' + _('Continuer') + '</button></div>' +
      (DOIGT ? '<p class="keys">' + commandes() + '</p>' : W3 ? '<div class="keys"><span><kbd>Z</kbd><kbd>Q</kbd><kbd>S</kbd><kbd>D</kbd> <kbd>↑</kbd><kbd>↓</kbd></span><span>' + _('marcher (ou cliquer sur le sol)') + '</span><span>' + icon('eye', 'style="width:18px;height:18px;vertical-align:-4px"') + '</span><span>' + _('glisser la souris ou le doigt pour regarder') + '</span><span><kbd>E</kbd></span><span>' + _('parler, observer, entrer') + '</span><span><kbd>J</kbd> <kbd>M</kbd> <kbd>N</kbd></span><span>' + _('journal, carte, demander à Idriss') + '</span></div>'
        : '<div class="keys"><span><kbd>←</kbd><kbd>→</kbd> <kbd>Q</kbd><kbd>D</kbd></span><span>' + _('marcher (ou cliquer sur le sol)') + '</span><span><kbd>E</kbd></span><span>' + _('parler, observer, entrer') + '</span><span><kbd>J</kbd> <kbd>M</kbd> <kbd>N</kbd></span><span>' + _('journal, carte, demander à Idriss') + '</span><span><kbd>' + _('Échap') + '</kbd></span><span>' + _('menu et pause') + '</span></div>') +
      '<div class="links"><a href="app.html">' + _('Version mobile (visite sur site) →') + '</a><a href="visite3d.html">' + _('Visite virtuelle 3D') + '</a><a href="index.html">' + _('Présentation du projet') + '</a></div>';
    $('#t-name').value = name;
    $('#t-new').onclick = function () { startGame(true); };
    $('#t-continue').onclick = function () { startGame(false); };
    $('#t-name').addEventListener('keydown', function (e) { if (e.key === 'Enter') startGame(!S.started); });
  }

  function showTitle() {
    ui.title = true;
    document.body.classList.add('on-title');
    sfx.ambient(null);
    $('#title').hidden = false;
    renderTitle();
    $('#t-name').value = S.name || '';
    if (W3) { if (cur) { S.p3 = W3.pos(); S.scene = cur.id; save(); } $('#t-cast').innerHTML = ''; cur = null; W3.showcase(true); W3.pret().then(function () { document.body.classList.add('rue-prete'); }, function () { /* l'image fixe reste ; on réessaiera au départ */ }); }
    else $('#t-cast').innerHTML = A.char('nour') + A.char('player') + A.char('maalem');
  }

  function startGame(fresh) {
    sfx.unlock();
    if (fresh) {
      if (S.started && S.pages.length && !window.confirm(_('Recommencer une nouvelle partie ? Ta progression actuelle sera effacée.'))) return;
      var snd = S.sound; S = defaults(); S.sound = snd; chatLog = [];
    }
    S.name = ($('#t-name').value || '').trim().slice(0, 24);
    S.started = true;
    save();
    $('#title').hidden = true;
    ui.title = false;
    document.body.classList.remove('on-title');
    layout();
    if (W3) W3.showcase(false);
    if (!SCENES[S.scene]) S.scene = 'parvis';
    buildScene(S.scene);
    if (W3) { if (S.p3 && !fresh) W3.setPos(S.p3); else W3.spawn('start'); courHuntView(); }
    else P.x = S.x || SCENES[S.scene].spawn.start || 260;
    render();
    updateHUD();
    rideau(function () { sceneTitle(); if (DOIGT) rappel(); });
    track(fresh ? 'initialized' : 'resumed', 'quest');
  }

  setInterval(function () { if (cur && !ui.title) { if (W3) S.p3 = W3.pos(); else S.x = Math.round(P.x); S.scene = cur.id; save(); } }, 4000);

  // « Et après 1341 ? » : les pages de la chronique qui suivent la quête.
  function finale() {
    if (S.flags.epilogue) return certificate();
    ui.finale = true;
    S.flags.epilogue = true;
    var later = CHRONO.filter(function (c) { return c.later; });
    later.forEach(function (c) { chronicle(c.id, true); });
    save();
    var e = h('div', 'epilogue', '<div class="ep-box" role="dialog" aria-modal="true" aria-labelledby="ep-t"><p class="eyebrow">' + _('Épilogue') + '</p><h2 id="ep-t">' + _('Et après 1341 ?') + '</h2>' +
      '<p class="ep-lead">' + _('La Risala du maître se referme… et le temps file jusqu’à aujourd’hui. Voici ce que la médersa a traversé après ta quête :') + '</p>' +
      '<ol class="ep-list">' + later.map(function (c, i) { return '<li style="animation-delay:' + (0.25 + i * 0.45).toFixed(2) + 's"><b dir="ltr">' + esc(_(c.y)) + '</b><div><strong>' + esc(_(c.t)) + '</strong><span>' + esc(_(c.d)) + '</span></div></li>'; }).join('') + '</ol>' +
      '<p class="ep-note">' + _('Ces pages rejoignent ta chronique (touche J).') + '</p><button class="btn btn-gold">' + icon('seal') + _('Recevoir mon Ijaza') + '</button></div>');
    document.body.appendChild(e);
    var b = e.querySelector('.btn'); b.focus({ preventScroll: true });
    b.onclick = function () { e.remove(); certificate(); };
    track('viewed', 'epilogue');
  }

  function certificate() {
    ui.finale = true;
    sfx.success();
    award('voyageur');
    if (!S.code) S.code = T.visitCode.make();
    save();
    track('earned', 'ijaza');
    var lv = levelOf(S.xp), date = T.fmtDate(new Date(), { day: 'numeric', month: 'long', year: 'numeric' });
    var corner = function (c) { return '<svg class="corner ' + c + '" viewBox="0 0 40 40" aria-hidden="true"><polygon points="' + A.star8(20, 20, 16) + '" fill="#C99A3B"/><polygon points="' + A.star8(20, 20, 7) + '" fill="#FCF4E2"/></svg>'; };
    var f = h('div', 'finale', '<div class="wrap2"><article class="cert" aria-label="' + esc(_('Certificat Ijaza')) + '">' + corner('tl') + corner('tr') + corner('bl') + corner('br') +
      '<p class="ar" lang="ar">إجازة</p><h1>' + _('Ijaza') + '</h1><p class="sub">' + _('Certificat de talib · Médersa Mérinide de Salé') + '</p><p>' + _('Nous attestons que') + '</p>' +
      '<div class="name" dir="auto">' + esc(S.name || _('Talib')) + '</div><p>' + _('a retrouvé les sept feuillets de la Risala du maître et parcouru la médersa fondée par le sultan Abou al-Hassan.') + '</p>' +
      '<p class="meta">' + _('Édition Web') + ' · ' + date + ' · ' + _('Rang : {r}', { r: lv.cur.name }) + ' · <bdi>' + S.xp + ' XP</bdi> · ' + _('Savoirs : {n}', { n: S.facts.length }) + ' · ' + _('Chronique : {n}/{m}', { n: S.chrono.length, m: CHRONO.length }) + '</p></article>' +
      '<div class="side"><p class="eyebrow" style="color:var(--gold)">' + _('Quête accomplie') + '</p><h2>' + _('Et maintenant, viens la voir en vrai !') + '</h2>' +
      '<p>' + _('Ton code de passage relie cette partie à la visite sur site : saisis-le dans la version mobile (Passeport) en arrivant à la médersa pour débloquer le badge « {b} ».', { b: badge('voyageur').name }) + '</p>' +
      '<div class="passcode"><small>' + _('Code de passage') + '</small><b dir="ltr">' + S.code + '</b><small style="color:rgba(251,246,236,.6);letter-spacing:0;text-transform:none">' + _('Badge « {b} » débloqué ici aussi', { b: badge('voyageur').name }) + '</small></div>' +
      '<div style="display:grid;gap:10px"><button class="btn btn-gold" data-a="copy">' + icon('share') + _('Copier le code') + '</button><button class="btn btn-light" data-a="print">' + _('Imprimer mon Ijaza') + '</button>' +
      '<a class="btn btn-light" href="app.html#/passeport">' + _('Ouvrir la version mobile') + '</a><button class="btn btn-light" data-a="explore">' + _('Continuer à explorer') + '</button></div></div></div>');
    document.body.appendChild(f);
    f.querySelector('[data-a="copy"]').onclick = function () {
      var b = this;
      if (navigator.clipboard) navigator.clipboard.writeText(S.code).then(function () { b.textContent = _('Code copié !'); }, function () { b.textContent = S.code; });
    };
    f.querySelector('[data-a="print"]').onclick = function () { window.print(); };
    f.querySelector('[data-a="explore"]').onclick = function () { f.remove(); ui.finale = false; updateHUD(); };
  }

  /* ================================================================== */
  /* Démarrage                                                           */
  /* ================================================================== */

  layout();
  renderStatic();
  showTitle();
  updateHUD();
  requestAnimationFrame(loop);

  // Accès pour les tests automatisés uniquement (web.html?test).
  if (/[?&]test\b/.test(location.search)) window.__talib = { W3: W3, ui: ui, state: function () { return S; }, goScene: goScene, interact: function (id) { var o = cur && cur.objects.filter(function (x) { return x.id === id; })[0]; if (o) interact(o); return !!o; } };

  window.addEventListener('message', function (ev) {
    if (window.parent === window || ev.source !== window.parent) return;
    var d = ev.data;
    if (!d) return;
    if (d.type === 'talib:reset') { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } S = defaults(); chatLog = []; location.reload(); }
    else if (d.type === 'talib:lang' && typeof d.lang === 'string') T.setLang(d.lang);
  });
})();
