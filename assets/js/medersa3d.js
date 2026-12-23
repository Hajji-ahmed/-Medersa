/*
 * Talib 1341 — « Marcher dans la médersa » : visite 3D libre, à la première personne.
 * Le décor est la médersa et sa place telles que les montrent les photos : façades, portails, escalier, fontaine et
 * minaret redressés et mis à l'échelle en croisant plusieurs prises de vue, rez-de-chaussée d'après le plan de 1921
 * (J. de La Nézière, fig. 32, domaine public). Sa lumière (soleil, ciel, rebonds, lampes) est calculée une fois pour
 * toutes par lancer de rayons, puis enregistrée : voir tools/visite/. Ce fichier ne fait que l'afficher et s'y déplacer.
 * Auteurs et licences des photos : docs/CREDITS_PHOTOS.md.
 */
(function () {
  'use strict';

  var T = window.TALIB, _ = T._, N_ = T.N_, THREE = window.THREE;
  T.initLang();
  function $(s) { return document.querySelector(s); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  var TAU = Math.PI * 2, EYE = 1.6;
  var coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var session = Math.random().toString(36).slice(2, 10);
  function track(verb, object) {
    var e = { ts: new Date().toISOString(), session: session, site: T.site.id, platform: 'visite3d', lang: T.lang, verb: verb, object: object };
    if (window.parent && window.parent !== window) { try { window.parent.postMessage({ type: 'talib:event', event: e }, '*'); } catch (err) { /* ignore */ } }
  }

  function webgl() {
    try { var c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; }
  }
  if (!THREE || !webgl()) { $('#fallback').hidden = false; $('#intro').hidden = true; return; }

  /* ------------------------------------------------------------------ */
  /* Rendu                                                               */
  /* ------------------------------------------------------------------ */

  var renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.75 : 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  $('#stage').appendChild(renderer.domElement);

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(70, 1, 0.06, 1200);
  camera.rotation.order = 'YXZ';
  var post = T.rendu3d ? T.rendu3d.create(renderer, scene, camera, { enabled: false }) : null;   // couche nette des repères

  /* ------------------------------------------------------------------ */
  /* Décor : géométrie et lumière enregistrées (tools/visite/)            */
  /* ------------------------------------------------------------------ */

  // Chargement et affichage : assets/js/decor3d.js, commun à la visite et au jeu.
  // Reflets recalés sur les murs du lieu [mini, maxi, point de prise de vue] : ils restent à leur place quand on marche.
  var DOSSIER = 'assets/visite/', D = T.decor3d.create(renderer, { tactile: coarse, calme: reduce, boites: { cour: [[-2.62, 0, -4.45], [2.62, 9.4, 4.45], [0, 1.6, 0.9]], salle: [[-4.8, 0, -11.3], [3.6, 6.0, -6.6], [0, 1.7, -8.9]] } });
  var canvasTex = D.canvasTex, manager = D.manager, uT = D.uT, uCam = D.uCam, world = new THREE.Group(); world.visible = false; scene.add(world);   // montré une fois ses images et sa lumière chargées
  var ciel = D.ciel(); scene.add(ciel); D.horizon(DOSSIER).forEach(function (m) { scene.add(m); });
  // Halo des flammes : lanternes (tools/visite/etages.py), lampe à huile de la cellule
  var halos = D.halos([[-3.72, 3.95, 6.24, 1], [-3.72, 8.52, 6.24, 1], [-3.01, 6.02, -3.2, 1], [-3.01, 6.02, 1.9, 1], [0.4, 8.38, 4.78, 1], [4.59, 8.35, -2.47, 0.8], [4.59, 8.35, 2.85, 0.8], [-3.325, 5.33, -9.72, 0.55]]); halos.forEach(function (m) { scene.add(m); });
  var jet = D.jet(); scene.add(jet);

  /* ------------------------------------------------------------------ */
  /* Plan : mètres, origine au centre du patio (plan de 1921, photos)     */
  /* ------------------------------------------------------------------ */

  var WX = -4.84, HS = -6.55, HN = -11.35, SZ = 6.41, CX = 2.6, CZ = 4.37, TH = 0.4, HX = 2.2, HMID = (HN + HS) / 2;
  var FX = WX - TH, DOORZ = 3.65, UP = 4.4, N2 = 6.8, ROOF = 9.15, YM1 = 2.2, SZa = 4.62, SZb = 5.85;
  function xE(z) { return 3.84 + (z + 5.92) * 0.92 / 12.33; }
  var XS = xE(SZ), VZ1 = 4.47;
  var solRue = T.decor3d.plan.solRue, solPlace = T.decor3d.plan.solPlace;   // relief de la rue et des marches, commun avec le jeu

  /* ------------------------------------------------------------------ */
  /* Déplacement : zones praticables, obstacles, escaliers                */
  /* ------------------------------------------------------------------ */

  // e : exposition de base du lieu, corrigée ensuite selon la direction du regard
  var AREAS = [
    { x: [-4.55, 3.5], z: [-5.65, 2.55], y: 0, zone: 'cour', e: 4 },
    { x: [-2.3, 4.1], z: [2.4, 6.1], y: 0, zone: 'cour', e: 4 },
    { x: [-4.7, -2.2], z: [3.08, 4.25], y: 0, zone: 'cour', e: 3.2 },
    { x: [-5.35, -4.5], z: [3.08, 4.22], y: 0, zone: 'parvis', e: 1.25 },
    { x: [-6.75, -5.3], z: [2.75, 4.35], y: function (x, z) { return solRue(z) * clamp((-5.45 - x) / 1.1, 0, 1); }, zone: 'parvis', e: 0.72 },   // marches du seuil
    { x: [-15.2, -5.62], z: [-19.2, 3.4], y: solPlace, zone: 'parvis', e: 0.62 },
    { x: [-15.2, -6.6], z: [3.3, 8.15], y: solPlace, zone: 'parvis', e: 0.62 }, { x: [-16.6, -15.1], z: [3.3, 6.4], y: solPlace, zone: 'parvis', e: 0.62 }, { x: [-22.6, -15.1], z: [2.2, 5.3], y: solPlace, zone: 'parvis', e: 0.75 },
    { x: [-0.75, 0.75], z: [-6.95, -5.4], y: 0, zone: 'oratoire', e: 4 },
    { x: [-4.5, 3.15], z: [-11.05, -6.85], y: 0, zone: 'oratoire', e: 5.6 },
    // escalier du rez-de-chaussée au premier niveau
    { x: [-4.6, -3.75], z: [4.2, 4.66], y: 0, zone: 'cour', stair: 0, e: 4 },
    { x: [-4.55, -3.85], z: [4.6, SZb], y: function (x, z) { return YM1 * clamp((z - SZa) / (SZb - SZa), 0, 1); }, zone: 'etages', stair: 0, e: 6 },
    { x: [-4.55, -2.95], z: [5.8, 6.2], y: YM1, zone: 'etages', stair: 0, e: 6 },
    { x: [-3.6, -2.95], z: [4.58, SZb], y: function (x, z) { return YM1 + (UP - YM1) * clamp((SZb - z) / (SZb - SZa), 0, 1); }, zone: 'etages', stair: 0, e: 6.5 },
    // premier niveau : couloir sur la rue, cellule
    { x: [-4.55, -2.95], z: [-5.65, 4.55], y: UP, zone: 'etages', e: 7.5 }, { x: [-3.1, -1.5], z: [-5.65, -4.8], y: UP, zone: 'etages', e: 9 },
    { x: [-4.55, -3.85], z: [4.6, SZb], y: function (x, z) { return UP + (N2 - UP) * clamp((z - SZa) / (SZb - SZa), 0, 1); }, zone: 'etages', stair: 1, e: 6.5 },
    { x: [-3.86, -3.14], z: [-6.6, -5.4], y: UP, zone: 'cellule', e: 15 },
    { x: [-4.5, -2.6], z: [-7.35, -6.35], y: UP, zone: 'cellule', e: 21 }, { x: [-3.72, -2.6], z: [-7.95, -7.2], y: UP, zone: 'cellule', e: 21 }, { x: [-3.72, -3.2], z: [-9.25, -7.8], y: UP, zone: 'cellule', e: 19 },
    // deuxième niveau : palier, couloir, galerie de bois au bord du puits de lumière
    { x: [-4.55, -2.95], z: [5.95, 6.22], y: N2, zone: 'etages', e: 6.5 }, { x: [-3.0, -2.25], z: [5.96, 6.24], y: N2, zone: 'etages', e: 6.5 },
    { x: [-2.4, 2.75], z: [4.92, 6.15], y: N2, zone: 'etages', e: 6.5 }, { x: [2.6, 4.48], z: [5.25, 6.15], y: N2, zone: 'etages', e: 6 }, { x: [4.12, 4.48], z: [-5.62, 5.4], y: N2, zone: 'etages', e: 5.6 },
    { x: [-3.6, -2.95], z: [4.58, SZb], y: function (x, z) { return N2 + (ROOF - N2) * clamp((SZb - z) / (SZb - SZa), 0, 1); }, zone: 'terrasse', stair: 2, e: 2 },
    // terrasse : le tour de la verrière et du puits de lumière
    { x: [-3.68, -2.92], z: [3.55, 4.66], y: ROOF, zone: 'terrasse', e: 1.1 },
    { x: [-4.6, -3.12], z: [-6.1, 3.72], y: ROOF, zone: 'terrasse', e: 0.62 }, { x: [-4.6, 6.9], z: [-6.1, -5.12], y: ROOF, zone: 'terrasse', e: 0.62 },
    { x: [4.85, 6.9], z: [-6.1, 6.15], y: ROOF, zone: 'terrasse', e: 0.62 }, { x: [-2.35, 6.9], z: [5.85, 6.15], y: ROOF, zone: 'terrasse', e: 0.62 }, { x: [-2.35, 2.75], z: [4.95, 6.15], y: ROOF, zone: 'terrasse', e: 0.62 },
  ];
  // obstacles : [x, z, rayon, y bas, y haut]
  var BLOCKS = [[0, 0, 0.78, 0, 1], [-6.2, -0.82, 1.35, -3, 0], [-5.9, 1.05, 0.55, -3, 0], [-5.55, 6.35, 0.5, -3, 0.2], [6.12, -2.97, 0.48, 9, 10]];
  [-1, 1].forEach(function (a) {
    [-1.29, 1.29, -2.8, 2.8].forEach(function (z) { BLOCKS.push([a * 2.6, z, 0.33, 0, 1]); });                                   // colonnes du patio
    [-1, 1].forEach(function (b) { BLOCKS.push([a * 1.29, b * 4.37, 0.33, 0, 1], [a * 2.54, b * 4.3, 0.42, 0, 1]); });
    [[HS - 0.15, 0.36], [HMID, 0.42], [HN + 0.15, 0.36]].forEach(function (q) { BLOCKS.push([a * (HX + 0.2), q[0], q[1], 0, 1]); });   // piles de la salle
  });

  // Escaliers guidés : dès qu'on pose le pied sur une volée, on la suit jusqu'au palier.
  var STAIRS = [
    [[-4.18, 4.05, 0], [-4.2, SZa, 0], [-4.2, SZb, YM1], [-4.2, 6.12, YM1], [-3.27, 6.12, YM1], [-3.27, SZb, YM1], [-3.27, SZa, UP], [-3.35, 4.2, UP]],
    [[-4.2, 4.3, UP], [-4.2, SZa, UP], [-4.2, SZb, N2], [-4.1, 6.1, N2], [-3.45, 6.1, N2]],
    [[-3.27, 6.08, N2], [-3.27, SZb, N2], [-3.27, SZa, ROOF], [-3.3, 3.6, ROOF]],
  ];
  function pathLen(pts) { var L = 0; for (var i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]); return L; }
  function pathAt(pts, d) {
    for (var i = 1; i < pts.length; i++) {
      var a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      if (d <= l || i === pts.length - 1) { var t = l ? clamp(d / l, 0, 1) : 1; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, b[0] - a[0], b[1] - a[1]]; }
      d -= l;
    }
    return pts[pts.length - 1];
  }
  function startStair(k, fromX, fromZ, fromY) {
    var pts = STAIRS[k].slice(), a = pts[0], b = pts[pts.length - 1];
    var da = Math.hypot(fromX - a[0], fromZ - a[1], fromY - a[2]), db = Math.hypot(fromX - b[0], fromZ - b[1], fromY - b[2]);
    if (db < da) pts.reverse();
    me.path = { pts: pts, d: 0, len: pathLen(pts) }; target = null;
  }

  function areaY(a, x, z) { return typeof a.y === 'function' ? a.y(x, z) : a.y; }
  function standAt(x, z, curY) {
    for (var i = 0; i < BLOCKS.length; i++) { var b = BLOCKS[i]; if (curY > b[3] - 0.5 && curY < b[4] + 0.4 && Math.hypot(x - b[0], z - b[1]) < b[2]) return null; }
    var best = null;
    AREAS.forEach(function (a, i) {
      if (x < a.x[0] || x > a.x[1] || z < a.z[0] || z > a.z[1]) return;
      var y = areaY(a, x, z);
      if (Math.abs(y - curY) > 0.75) return;
      if (!best || Math.abs(y - curY) < Math.abs(best.y - curY)) best = { y: y, zone: a.zone, stair: a.stair, e: a.e, i: i };
    });
    return best;
  }

  /* ------------------------------------------------------------------ */
  /* Points d'information                                                */
  /* ------------------------------------------------------------------ */

  function stHs(station, id) {
    return function () {
      var s = null, h = null;
      T.stations.forEach(function (x) { if (x.id === station) s = x; });
      s.hotspots.forEach(function (x) { if (x.id === id) h = x; });
      return [h.label, h.fact];
    };
  }
  function fx(title, text) { return function () { return [_(title), _(text)]; }; }
  var LOIN = /minaret|regreg|rabat/;
  // p : place du repère ; v : point de vue d'où l'objet se voit le mieux ; r : point regardé, s'il diffère du repère
  var INFO = [
    { id: 'auvent', v: [-13.6, 1], z: 'parvis', p: [FX - 1.5, 6.35, DOORZ], t: stHs('portail', 'auvent') },
    { id: 'arc', v: [-10.4, 3], z: 'parvis', p: [FX - 0.4, 2.7, DOORZ - 1.15], t: stHs('portail', 'arc') },
    { id: 'frise', v: [-10.6, 4.2], z: 'parvis', p: [FX - 0.4, 4.4, DOORZ + 1.2], t: stHs('portail', 'frise') },
    { id: 'panneau', v: [-7.7, 5.5], z: 'parvis', p: [FX - 0.34, 1.5, DOORZ + 2.68], t: fx(N_('Médersa Abou al-Hassan'), N_('Fondée par le sultan mérinide Abou al-Hassan (r. 1331-1348), la médersa logeait et formait les étudiants venus à Salé.')) },
    { id: 'niche', v: [-10.2, -0.6], z: 'parvis', p: [FX - 1.05, 0.9, -0.82], t: fx(N_('La fontaine de la rue'), N_("Coiffée de tuiles vertes et tapissée de zellige, cette fontaine est accolée à la façade, à côté du portail. Le plan de la médersa publié en 1921 la signale déjà.")) },
    { id: 'mosquee', v: [-10.2, 1.2], z: 'parvis', p: [FX - 6.3, 4.6, 8.6], t: fx(N_('La porte de la Grande Mosquée'), N_("La médersa et la Grande Mosquée de Salé ouvrent sur la même place. Un escalier mène à cette haute porte de pierre sculptée ; la mosquée, plus ancienne, remonte à l'époque almohade.")) },
    { id: 'vasque', v: [0.9, 3], z: 'cour', p: [0, 0.8, 0], t: stHs('cour', 'vasque') },
    { id: 'zellige', v: [0.2, 0.9], z: 'cour', p: [2.2, 1.3, -1.29], t: stHs('cour', 'zellige') },
    { id: 'stuc', v: [1.6, 0.6], z: 'cour', p: [-2.15, 4.5, -2.06], t: stHs('cour', 'stuc') },
    { id: 'cedre', v: [0, 2.9], z: 'cour', p: [0, 6.85, -3.95], t: stHs('cour', 'cedre') },
    { id: 'plaque', v: [-2.95, -3.1], z: 'cour', p: [WX + 0.12, 1.6, -3.3], r: [WX, 2.4, -3.3], t: fx(N_('La plaque de fondation'), N_("Une plaque de marbre, dans la galerie nord-ouest, date l'achèvement de la médersa en 1341-1342.")) },
    { id: 'mihrab', v: [0.35, -7.7], z: 'oratoire', p: [0, 2.3, HN + 0.6], t: fx(N_('Le mihrab'), N_('La niche du mihrab indique la direction de la prière (qibla). Stuc, zellige et calligraphie y sont concentrés.')) },
    { id: 'natte', v: [-3.1, -6.5], z: 'cellule', p: [-4.3, UP + 0.55, -8.3], t: fx(N_('Une cellule de talib'), N_('Les tolba dormaient dans ces petites cellules, logés gratuitement grâce aux biens habous.')) },
    { id: 'ecritoire', v: [-3.4, -7.1], z: 'cellule', p: [-2.8, UP + 0.75, -8.5], t: fx(N_("L'écritoire"), N_('Calame, encrier, papier : on étudiait le Coran, le droit (fiqh) et la grammaire arabe.')) },
    { id: 'galerie', v: [4.35, 2.9], z: 'etages', n: 2, p: [3.95, N2 + 1.25, -0.6], t: fx(N_('La galerie de bois'), N_("En haut de la médersa, un couloir étroit longe un puits de lumière, derrière une balustrade de bois. Il éclaire les étages, dont les chambres n'ont pas de fenêtres sur la cour.")) },
    { id: 'cellules', v: [-3.5, -2.2], z: 'etages', n: 1, p: [-3.5, UP + 1.5, -5.45], t: fx(N_('Des chambres sans vue'), N_("À Salé, les chambres des étudiants n'ont pas de fenêtres donnant sur la cour : une particularité parmi les médersas mérinides.")) },
    { id: 'minaret', v: [-3.9, -2], z: 'terrasse', p: [-49.4, 19.2, 23.6], t: stHs('terrasse', 'minaret') },
    { id: 'regreg', v: [6.1, -1], z: 'terrasse', p: [386, 1.2, -110], t: stHs('terrasse', 'regreg') },
    { id: 'rabat', v: [6.1, -4], z: 'terrasse', p: [262, 17, -302], t: stHs('terrasse', 'rabat') },
  ];
  var dotTex = canvasTex(128, 128, function (g, w, h) {
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(251,246,236,.95)'; g.beginPath(); g.arc(64, 64, 44, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(251,246,236,.7)'; g.lineWidth = 6; g.beginPath(); g.arc(64, 64, 56, 0, TAU); g.stroke();
    g.fillStyle = '#154D3B'; g.font = 'italic 700 58px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('i', 64, 68);
  });
  var seenTex = canvasTex(128, 128, function (g, w, h) {
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(242,224,170,.95)'; g.beginPath(); g.arc(64, 64, 44, 0, TAU); g.fill();
    g.fillStyle = '#8A6420'; g.font = 'italic 700 58px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('i', 64, 68);
  });
  var seen = {};
  // Panneaux d'escalier (texte traduit, redessiné au changement de langue) ; y : niveau d'où on les voit
  var SIGNS = [
    { z: 'cour', y: 0, t: N_('Monter à l’étage'), up: true, p: [-3.9, 2.15, 4.35], si: function () { return me.x < -2.6 && me.z > 2.9; } },
    { z: 'cour', y: 0, t: N_('Monter à l’étage'), up: true, p: [-2.75, 3.0, 3.65], si: function () { return !(me.x < -2.6 && me.z > 2.9); } },
    { z: 'etages', y: UP, t: N_('Monter à la galerie'), up: true, p: [-4.2, UP + 2.0, 4.4] },
    { z: 'etages', y: UP, t: N_('Descendre'), up: false, p: [-3.3, UP + 1.72, 4.4] },
    { z: 'etages', y: N2, t: N_('Monter sur la terrasse'), up: true, p: [-3.27, N2 + 2.0, 5.75] },
    { z: 'etages', y: N2, t: N_('Descendre'), up: false, p: [-4.2, N2 + 1.72, 5.75] },
    { z: 'terrasse', y: ROOF, t: N_('Descendre'), up: false, p: [-3.3, ROOF + 2.3, 3.8] },
  ];
  function drawSigns() {
    SIGNS.forEach(function (sg) {
      var label = (sg.up ? '↑ ' : '↓ ') + _(sg.t);
      var tx = canvasTex(512, 128, function (g, w, h) {
        g.clearRect(0, 0, w, h);
        g.fillStyle = sg.up ? 'rgba(31,110,84,.92)' : 'rgba(42,29,20,.9)';
        var r = 30; g.beginPath(); g.moveTo(r, 6); g.lineTo(w - r, 6); g.quadraticCurveTo(w - 6, 6, w - 6, r); g.lineTo(w - 6, h - r); g.quadraticCurveTo(w - 6, h - 6, w - r, h - 6); g.lineTo(r, h - 6); g.quadraticCurveTo(6, h - 6, 6, h - r); g.lineTo(6, r); g.quadraticCurveTo(6, 6, r, 6); g.fill();
        g.fillStyle = '#FFFFFF'; g.font = '700 52px ' + (T.lang === 'ar' ? '"IBM Plex Sans Arabic",' : '') + 'Manrope, system-ui, sans-serif';
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, w / 2, h / 2 + 2, w - 40);
      });
      if (!sg.sprite) { sg.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, toneMapped: false })); sg.sprite.scale.set(1.05, 0.2625, 1); sg.sprite.renderOrder = 11; sg.sprite.position.set(sg.p[0], sg.p[1], sg.p[2]); scene.add(sg.sprite); if (post) post.overlay(sg.sprite); }
      if (sg.sprite.material.map) sg.sprite.material.map.dispose();
      sg.sprite.material.map = tx; sg.sprite.material.needsUpdate = true;
    });
  }
  drawSigns();
  INFO.forEach(function (h) {
    var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, depthTest: false, transparent: true, toneMapped: false }));
    sp.position.set(h.p[0], h.p[1], h.p[2]); sp.scale.set(0.34, 0.34, 1); sp.renderOrder = 10;
    if (LOIN.test(h.id)) { sp.material.sizeAttenuation = false; sp.scale.set(0.05, 0.05, 1); }
    sp.userData.info = h; h.sprite = sp; sp.visible = false; scene.add(sp); if (post) post.overlay(sp);
  });

  /* ------------------------------------------------------------------ */
  /* Joueur, regard, déplacements                                        */
  /* ------------------------------------------------------------------ */

  // n : hauteur du sol au point d'arrivée
  var START = {
    parvis: { p: [-13, -2.2], n: -1.92, yaw: -2.2, pitch: 0.2 }, cour: { p: [-1.9, 3.7], yaw: -0.45 }, oratoire: { p: [0, -7.2], yaw: 0 },
    etages: { p: [4.3, -5.3], n: N2, yaw: Math.PI, pitch: -0.06 }, cellule: { p: [-3.5, -6.35], n: UP, yaw: 0.05, pitch: -0.16 }, terrasse: { p: [6.2, -5.5], n: ROOF, yaw: 1.9, pitch: -0.05 },
  };
  var NAMES = { parvis: N_('Le parvis'), cour: N_('La cour de lumière'), oratoire: N_('La salle de prière'), etages: N_('Les étages'), cellule: N_('Une cellule de talib'), terrasse: N_('La terrasse') };
  var ORDER = ['parvis', 'cour', 'oratoire', 'etages', 'cellule', 'terrasse'];
  var me = { x: -13, z: -2.2, y: -1.92, yaw: 0, pitch: -0.02, zone: 'parvis', expo: 0.62 }, ici = { e: 0.62, i: 5 }, EXPO = null;
  var ySol = 0, keys = {}, target = null, lastInput = performance.now(), walkHold = 0;
  // Exposition, comme un appareil photo : mesurée d'avance par endroit et par direction (tools/visite/exposer.js) ; me.expo la rejoint peu à peu.
  function expose() {
    var P = EXPO && EXPO[ici.i], s = 0, w = 0, k = ((me.yaw / TAU * 8) % 8 + 8) % 8, a = Math.floor(k), f = k - a, b = (a + 1) % 8; if (!P || !P.length || T.m3d.fixe) return ici.e;
    P.forEach(function (p) { var d = (p[0] - me.x) * (p[0] - me.x) + (p[1] - me.z) * (p[1] - me.z), q = 1 / (d * d + 0.02); s += q * (Math.log(p[2][a % 8]) * (1 - f) + Math.log(p[2][b]) * f); w += q; });
    return Math.exp(s / w);
  }
  if (!/sans-expo/.test(location.search)) fetch(DOSSIER + 'expo.json').then(function (r) { return r.json(); }).then(function (j) { EXPO = j; me.expo = expose(); }).catch(function () {});
  T.m3d = { areas: AREAS, areaY: areaY, oeil: function (p) { uCam.value.copy(p); }, me: me, standAt: function (x, z, y) { return standAt(x, z, y); }, scene: scene, camera: camera, renderer: renderer, poser: function (y, e, z) { me.path = target = null; me.y = ySol = y; ici = standAt(me.x, me.z, y) || ici; if (e) ici.e = e; me.expo = expose(); if (z) setZone(z); } }; // état lisible (tests, débogage)
  function place(id) {
    me.path = null;
    var s = START[id]; me.x = s.p[0]; me.z = s.p[1]; me.yaw = s.yaw; me.pitch = s.pitch || -0.02;
    var st = standAt(me.x, me.z, s.n || 0) || solAu(me.x, me.z, id); me.y = ySol = st ? st.y : s.n || 0; target = null; if (st) { ici = st; me.expo = expose(); }
    setZone(st ? st.zone : id, true);
  }
  function setZone(z, force) {
    if (z === me.zone && !force) return;
    me.zone = z; renderChips(); showTitle(); track('entered', 'zone:' + z);
  }
  function step(dt) {
    if (me.path) {
      var P = me.path; P.d += 1.6 * dt;
      var q = pathAt(P.pts, P.d);
      me.x = q[0]; me.z = q[1]; me.y = q[2]; var sp = standAt(me.x, me.z, me.y); if (sp) ici = sp;
      if (q[3] || q[4]) { var want = Math.atan2(-q[3], -q[4]), dy0 = ((want - me.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI; me.yaw += dy0 * Math.min(1, dt * 5); }
      me.pitch += ((P.pts[P.pts.length - 1][2] > P.pts[0][2] ? 0.25 : -0.3) - me.pitch) * Math.min(1, dt * 3);
      lastInput = performance.now();
      if (P.d >= P.len) { me.path = null; keys = {}; walkHold = 0; me.pitch = -0.02; ySol = me.y; var st0 = standAt(me.x, me.z, me.y); if (st0) { setZone(st0.zone); ici = st0; } }
      return;
    }
    me.y += (ySol - me.y) * Math.min(1, dt * 9);
    var f = 0, s = 0, turn = 0;
    if (keys.f) f += 1; if (keys.b) f -= 1; if (keys.l) s -= 1; if (keys.r) s += 1;
    if (keys.tl) turn += 1; if (keys.tr) turn -= 1;
    if (walkHold) f += walkHold;
    me.yaw += turn * 1.8 * dt;
    var speed = (keys.run ? 3.4 : 1.9) * dt, dx = 0, dz = 0;
    if (f || s) {
      target = null;
      dx = (-Math.sin(me.yaw) * f + Math.cos(me.yaw) * s) * speed;
      dz = (-Math.cos(me.yaw) * f - Math.sin(me.yaw) * s) * speed;
    } else if (target) {
      var tx = target.x - me.x, tz = target.z - me.z, d = Math.hypot(tx, tz);
      if (d < 0.08) target = null;
      else {
        var k = Math.min(1, speed / d); dx = tx * k; dz = tz * k;
        var want = Math.atan2(-tx, -tz), dy = ((want - me.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI;
        me.yaw += dy * Math.min(1, dt * 3);
      }
    }
    if (dx || dz) {
      lastInput = performance.now();
      var moved = false, st = standAt(me.x + dx, me.z + dz, ySol);
      if (st) { me.x += dx; me.z += dz; moved = true; }
      else {
        // glisser le long des murs et se laisser guider dans les portes
        var tries = [0.35, -0.35, 0.7, -0.7, 1.05, -1.05], len = Math.hypot(dx, dz);
        for (var i = 0; i < tries.length && !moved; i++) {
          var a = Math.atan2(dz, dx) + tries[i], ex = Math.cos(a) * len * Math.cos(tries[i]), ez = Math.sin(a) * len * Math.cos(tries[i]);
          var s2 = standAt(me.x + ex, me.z + ez, ySol);
          if (s2) { me.x += ex; me.z += ez; st = s2; moved = true; }
        }
      }
      if (!moved) target = null;
      if (st) {
        if (st.stair != null) { startStair(st.stair, me.x - dx, me.z - dz, me.y); return; }
        ySol = st.y; ici = st; setZone(st.zone);
      }
    }
  }

  // regard : glisser (souris, doigt)
  var stage = $('#stage'), drag = null;
  stage.addEventListener('pointerdown', function (e) {
    drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now() };
    try { stage.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    lastInput = performance.now();
  });
  stage.addEventListener('pointermove', function (e) {
    if (!drag) return;
    var k = 0.0042;
    me.yaw += (e.clientX - drag.x) * k; me.pitch = clamp(me.pitch + (e.clientY - drag.y) * k, -1.2, 1.2);
    drag.x = e.clientX; drag.y = e.clientY; lastInput = performance.now();
  });
  stage.addEventListener('pointerup', function (e) {
    if (!drag) return;
    var click = Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 6 && performance.now() - drag.t < 400;
    drag = null;
    if (click) pick(e.clientX, e.clientY);
  });
  stage.addEventListener('pointercancel', function () { drag = null; });

  var ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  ray.layers.enableAll();   // les points d'information sont sur la couche des repères (voir rendu3d.js)
  var solide = null;   // sols et murs en grands triangles : pour viser le sol et savoir si un repère est caché
  function pick(cx, cy) {
    ndc.set(cx / window.innerWidth * 2 - 1, -(cy / window.innerHeight) * 2 + 1); ray.far = Infinity;
    ray.setFromCamera(ndc, camera);
    var hit = ray.intersectObjects(INFO.map(function (h) { return h.sprite; }).filter(function (sp) { return sp.visible; }))[0];
    if (hit) { openCard(hit.object.userData.info); return; }
    if (!solide) return; solide.material.side = THREE.FrontSide;
    var all = ray.intersectObject(solide)[0]; if (!all || all.face.normal.y < 0.6) return;
    var p = all.point, st = standAt(p.x, p.z, p.y) || standAt(p.x, p.z, ySol);
    if (st) { target = { x: p.x, z: p.z }; showRing(p); }
  }
  var ring = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.22, 32), new THREE.MeshBasicMaterial({ color: '#F2D58A', transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }));
  ring.rotation.x = -Math.PI / 2; ring.visible = false; scene.add(ring); if (post) post.overlay(ring);
  function showRing(p) { ring.position.set(p.x, p.y + 0.02, p.z); ring.visible = true; ring.userData.t = performance.now(); }

  var KEYMAP = { KeyW: 'f', KeyZ: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', KeyQ: 'l', KeyD: 'r', ArrowLeft: 'tl', ArrowRight: 'tr', ShiftLeft: 'run', ShiftRight: 'run' };
  document.addEventListener('keydown', function (e) {
    if (/INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === 'Escape') { closeCard(); closeList(); return; }
    var k = KEYMAP[e.code]; if (!k || introOpen) return;
    keys[k] = true; e.preventDefault(); lastInput = performance.now();
  });
  document.addEventListener('keyup', function (e) { var k = KEYMAP[e.code]; if (k) keys[k] = false; });
  window.addEventListener('blur', function () { keys = {}; walkHold = 0; });
  // boutons tactiles : avancer / reculer en maintenant
  [['#btn-fwd', 1], ['#btn-back', -1]].forEach(function (b) {
    var el = $(b[0]);
    el.addEventListener('pointerdown', function (e) { e.preventDefault(); walkHold = b[1]; target = null; });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { el.addEventListener(ev, function () { walkHold = 0; }); });
  });

  /* ------------------------------------------------------------------ */
  /* Interface : titre, puces, fiche, liste, langue                       */
  /* ------------------------------------------------------------------ */

  function showTitle() {
    if (introOpen) return;
    var el = $('#place');
    el.innerHTML = '<small>' + esc(_('Marcher dans la médersa')) + '</small><b>' + esc(_(NAMES[me.zone])) + '</b>';
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  }
  function renderChips() {
    $('#chips').innerHTML = ORDER.map(function (id, i) {
      return '<button data-go="' + id + '"' + (id === me.zone ? ' aria-current="true"' : '') + '><b>' + (i + 1) + '</b><span>' + esc(_(NAMES[id])) + '</span></button>';
    }).join('');
    [].forEach.call($('#chips').querySelectorAll('[data-go]'), function (b) { b.onclick = function () { closeCard(); place(b.getAttribute('data-go')); }; });
  }

  var PHOTOS = T.visitePhotos || [];
  function photoFor(id) { for (var i = 0; i < PHOTOS.length; i++) if (PHOTOS[i].hs === id) return PHOTOS[i]; return null; }
  var cardInfo = null, speaking = false;
  function openCard(h) {
    var t = h.t();
    cardInfo = h; seen[h.id] = true; h.sprite.material.map = seenTex; h.sprite.material.needsUpdate = true;
    $('#card-place').textContent = _(NAMES[me.zone]);
    $('#card-title').textContent = t[0];
    $('#card-text').textContent = t[1];
    var ph = photoFor(h.id), fig = $('#card-photo');
    fig.hidden = !ph;
    if (ph) {
      fig.querySelector('img').src = ph.src; fig.querySelector('img').alt = _(ph.cap);
      fig.querySelector('figcaption').innerHTML = esc(_('Photo : {a}', { a: ph.author })) + ' · <a href="' + esc(ph.licUrl) + '" target="_blank" rel="noopener">' + esc(ph.lic) + '</a> · <a href="' + esc(ph.page) + '" target="_blank" rel="noopener">Wikimedia Commons</a>';
    }
    $('#card').hidden = false; setListen(false);
    // regarder le point, au centre de ce que la fiche laisse libre
    var o = h.r || h.p, dx = o[0] - me.x, dz = o[2] - me.z, dy = o[1] - (me.y + EYE), q = $('#card').getBoundingClientRect(), tv = Math.tan(camera.fov * Math.PI / 360), cote = q.width < innerWidth * 0.6;
    var y = Math.atan2(-dx, -dz) + (cote ? Math.atan((q.left + q.width / 2 > innerWidth / 2 ? -1 : 1) * q.width / innerWidth * tv * camera.aspect) : 0), i = Math.atan2(dy, Math.hypot(dx, dz)) - (cote ? 0 : Math.atan(q.height / innerHeight * tv));
    look = { y0: me.yaw, p0: me.pitch, y1: me.yaw + (((y - me.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI), p1: clamp(i, -1.1, 1.1), t0: performance.now() };
    track('viewed', 'info:' + h.id);
  }
  var look = null;
  function closeCard() { $('#card').hidden = true; cardInfo = null; stopSpeech(); }
  $('#card-close').onclick = closeCard;
  function setListen(on) { speaking = on; $('#card-listen').innerHTML = T.icon(on ? 'pause' : 'volume') + '<span>' + esc(on ? _('Arrêter') : _('Écouter')) + '</span>'; }
  function stopSpeech() { if (window.speechSynthesis) window.speechSynthesis.cancel(); setListen(false); }
  $('#card-listen').onclick = function () {
    if (speaking) return stopSpeech();
    if (!cardInfo || !window.speechSynthesis) return;
    var t = cardInfo.t(), u = new SpeechSynthesisUtterance(t[0] + '. ' + t[1]);
    u.lang = T.lang === 'ar' ? 'ar-MA' : T.lang === 'en' ? 'en-GB' : 'fr-FR';
    u.onend = u.onerror = function () { setListen(false); };
    window.speechSynthesis.cancel(); window.speechSynthesis.speak(u); setListen(true);
  };

  function closeList() { $('#list').hidden = true; }
  $('#btn-list').onclick = function () {
    var l = $('#list'); l.hidden = !l.hidden; if (l.hidden) return;
    var ul = $('#list-items'); ul.innerHTML = '';
    INFO.forEach(function (h) {
      var li = document.createElement('li'), b = document.createElement('button');
      b.innerHTML = '<span class="dot">i</span><span>' + esc(h.t()[0]) + '</span>' + (seen[h.id] ? T.icon('check') : '');
      b.onclick = function () { closeList(); goToInfo(h); };
      li.appendChild(b); ul.appendChild(li);
    });
  };
  $('#list-close').onclick = closeList;
  // aller au point de vue d'un point d'information, puis l'ouvrir
  function solAu(x, z, zone, n) {
    if (zone !== 'parvis') return standAt(x, z, zone === 'terrasse' ? ROOF : n === 2 ? N2 : n === 1 || zone === 'cellule' ? UP : 0);
    for (var y = 1, s; y > -6; y -= 0.6) if ((s = standAt(x, z, y)) && s.zone === zone) return s;   // la rue est en pente
    return null;
  }
  function goToInfo(h) {
    var st = solAu(h.v[0], h.v[1], h.z, h.n);
    if (st) { me.path = null; target = null; me.x = h.v[0]; me.z = h.v[1]; me.y = ySol = st.y; ici = st; setZone(st.zone); }
    openCard(h);
    if (st) { me.yaw = look.y1; me.expo = expose(); me.yaw = look.y0 = look.y1 + 0.3; me.pitch = look.p0 = look.p1 * 0.6; }
  }

  function closeLang() { var m = $('.lang-menu'); if (m) m.remove(); }
  $('#btn-lang').onclick = function (e) {
    e.stopPropagation();
    if ($('.lang-menu')) return closeLang();
    var m = document.createElement('div'); m.className = 'lang-menu'; m.innerHTML = T.langSwitch('vertical'); document.body.appendChild(m);
  };
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-setlang]');
    if (b) { e.preventDefault(); closeLang(); var l = b.getAttribute('data-setlang'); if (l !== T.lang) { T.setLang(l); track('changed', 'lang:' + l); } return; }
    if (!e.target.closest('.lang-menu')) closeLang();
  });
  function renderStatic() {
    T.translateDOM(document);
    document.title = _('Marcher dans la médersa') + ' · ' + _('Médersa Mérinide de Salé') + ' · ' + _('Talib 1341');
    $('#lang-code').textContent = T.langMeta().short;
    $('#intro-lang').innerHTML = T.langSwitch('on-dark');
  }
  T.onLang(function () { stopSpeech(); renderStatic(); renderChips(); showTitle(); drawSigns(); if (cardInfo) openCard(cardInfo); });
  $('#btn-full').onclick = function () {
    var d = document;
    if (d.fullscreenElement) d.exitFullscreen && d.exitFullscreen(); else d.documentElement.requestFullscreen && d.documentElement.requestFullscreen();
  };

  /* ------------------------------------------------------------------ */
  /* Accueil, chargement, boucle                                         */
  /* ------------------------------------------------------------------ */

  var introOpen = true;
  document.body.classList.add('intro-open');
  var pret = false, images = false;
  function avancer(k) { var e = $('#intro-pct'); if (e) e.textContent = Math.round(k * 100) + ' %'; }
  function ouvrir() {
    if (!pret || !images) return; avancer(1); world.visible = true; INFO.concat(SIGNS).forEach(function (h) { h.sprite.visible = false; }); D.capturer(scene, { salle: [0, 1.7, -8.9], cour: [0, 1.6, 0.9], etages: [3.45, 8.3, -0.6], rue: [-9.6, 2.2, 1.5], air: [-4.2, 11.2, -2] }, 'air'); $('#intro-go').disabled = false; $('#intro-status').hidden = true; document.body.classList.add('decor-pret');   // les repères, absents des reflets, reviennent ensuite un à un
  }
  manager.onProgress = function (u, n, total) { if (pret) avancer(0.6 + 0.4 * n / total); };
  manager.onLoad = function () { if (pret && !images) { images = true; ouvrir(); } };
  setTimeout(function () { if (pret && !images) { images = true; ouvrir(); } }, 25000);   // filet de sécurité : une image peut manquer
  D.fichier(DOSSIER, function (k) { avancer(0.6 * k); }).then(function (b) { D.construire(b, DOSSIER, world); solide = D.solide(world); pret = true; }).catch(function (e) {
    if (window.console) console.error(e); $('#intro').hidden = true; $('#fallback .lead').textContent = _('Le décor de la visite n’a pas pu être chargé. Vérifiez votre connexion, puis rechargez la page.'); $('#fallback').hidden = false;
  });
  $('#intro-go').onclick = function () {
    if (!reduce && !START[startId]) me.yaw = START.parvis.yaw;
    $('#intro').hidden = true; introOpen = false; document.body.classList.remove('intro-open');
    lastInput = performance.now(); showTitle(); track('launched', 'visite3d');
    var h = $('#hint'); h.hidden = false; setTimeout(function () { h.hidden = true; }, 8000);
  };

  function resize() {
    var w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h); camera.aspect = w / h; jet.material.uniforms.h.value = h * renderer.getPixelRatio() / 2;
    camera.fov = w / h < 0.8 ? 82 : 70; camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize); resize();

  var startId = (location.hash || '').replace('#', '');
  renderStatic();
  place(START[startId] ? startId : 'parvis');

  var last = performance.now(), mapCtx = $('#map3d').getContext('2d');
  function drawMap() {
    var c = mapCtx, W = 180, H = 150, s = 5, ox = 80, oz = 76;
    c.clearRect(0, 0, W, H);
    function R(x0, x1, z0, z1, col) { c.fillStyle = col; c.fillRect(ox + x0 * s, oz + z0 * s, (x1 - x0) * s, (z1 - z0) * s); }
    R(-15.5, WX - TH, -15, 8.3, 'rgba(251,246,236,.10)');
    c.fillStyle = 'rgba(251,246,236,.22)'; c.beginPath();
    [[WX, HN], [xE(HN), HN], [XS, SZ], [WX, SZ]].forEach(function (p, i) { c[i ? 'lineTo' : 'moveTo'](ox + p[0] * s, oz + p[1] * s); }); c.closePath(); c.fill();
    R(-CX, CX, -CZ, CZ, 'rgba(201,154,59,.32)'); R(WX, xE(HN), HN, HS, 'rgba(251,246,236,.16)');
    R(WX, -CX, VZ1, SZ, 'rgba(31,21,14,.35)');
    c.save(); c.translate(ox + me.x * s, oz + me.z * s); c.rotate(-me.yaw);
    c.fillStyle = 'rgba(201,154,59,.45)'; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 22, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5); c.closePath(); c.fill();
    c.fillStyle = '#F2D58A'; c.beginPath(); c.arc(0, 0, 4.5, 0, TAU); c.fill(); c.restore();
  }
  // Chaque repère n'apparaît que dans son lieu, et jamais à travers un mur : un rayon par image, à tour de rôle.
  var tour = 0, dir = new THREE.Vector3();
  function reperes() {
    if (T.m3d.nu) { INFO.forEach(function (h) { h.sprite.visible = false; }); SIGNS.forEach(function (g) { if (g.sprite) g.sprite.visible = false; }); return; }   // captures sans repères
    var ici = INFO.filter(function (h) { var ok = h.z === me.zone && (!h.n || Math.abs((h.n === 2 ? N2 : UP) - me.y) < 1.2); if (!ok) h.sprite.visible = false; return ok; })
      .concat(SIGNS.filter(function (g) { var ok = g.sprite && !me.path && g.z === me.zone && Math.abs(g.y - me.y) < 1.2 && (!g.si || g.si()); if (!ok && g.sprite) g.sprite.visible = false; return ok; }));
    if (ici.length && solide) {
      var h = ici[tour++ % ici.length], d = dir.copy(h.sprite.position).sub(camera.position).length(); dir.divideScalar(d);
      ray.set(camera.position, dir); ray.far = d - (LOIN.test(h.id) ? 8 : 0.45); solide.material.side = THREE.DoubleSide;
      h.sprite.visible = (!h.id && d < 4.5) || !ray.intersectObject(solide).length;   // au pied d'un escalier, son panneau reste toujours lisible
    }
  }
  var bob = 0;
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!introOpen) step(dt);
    if (look && !me.path) {
      var k = Math.min(1, (now - look.t0) / 700), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      me.yaw = look.y0 + (look.y1 - look.y0) * e; me.pitch = look.p0 + (look.p1 - look.p0) * e;
      if (k >= 1 || drag) look = null;
    }
    if (introOpen && !reduce && !START[startId]) me.yaw = START.parvis.yaw + Math.sin(now / 9000) * 0.16;   // face au portail pendant l'accueil
    var moving = keys.f || keys.b || keys.l || keys.r || walkHold || target || me.path;
    bob = moving && !reduce ? bob + dt * 9 : bob * 0.9;
    camera.position.set(me.x, me.y + EYE + (moving && !reduce ? Math.sin(bob) * 0.025 : 0), me.z);
    camera.rotation.set(me.pitch, me.yaw, 0);
    me.expo *= Math.pow(expose() / me.expo, Math.min(1, dt * 1.7)); renderer.toneMappingExposure = me.expo;   // l'œil s'habitue en une à deux secondes
    ciel.position.copy(camera.position); uCam.value.copy(camera.position); uT.value = now / 1000; jet.visible = me.y > -0.5 && Math.hypot(me.x, me.z) < 14;
    if (ring.visible && now - ring.userData.t > 1200) ring.visible = false;
    halos.forEach(function (h, i) { h.material.opacity = Math.min(1, me.expo / 7) * (0.80 + 0.07 * Math.sin(now * 0.011 + i * 2.1) + 0.05 * Math.sin(now * 0.027 + i)); });   // flamme qui vacille
    reperes();
    renderer.render(scene, camera);
    if (post) post.render();
    drawMap();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
