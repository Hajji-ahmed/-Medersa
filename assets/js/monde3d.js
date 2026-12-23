/*
 * Talib 1341 · Édition Web — le monde en 3D, à la première personne.
 * Restitution réaliste mais hypothétique de la médersa telle qu'en 1341. Tous les lieux partagent le décor éclairé
 * d'avance de la visite 3D (decor3d.js), ramené à 1341 par l'atelier (tools/visite/jeu.py) : la rue, la cour et la salle
 * de prière, les étages et la chambre d'Idriss la nuit, la terrasse. Personnages : gens3d.js.
 * La logique du jeu (récit, missions, récompenses) reste dans web.js.
 * Dimensions d'après le plan de 1921 : à remplacer par le relevé du monument en production.
 */
window.TALIB = window.TALIB || {};
(function () {
  'use strict';
  var T = window.TALIB, THREE = window.THREE, TAU = Math.PI * 2, EYE = 1.62;

  function supported() {
    if (!THREE) return false;
    try {
      var c = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
    } catch (e) { return false; }
  }
  if (!THREE) { T.monde3d = { supported: function () { return false; } }; return; }
  // Couleurs hexadécimales lues en sRGB, comme les textures.
  if (THREE.ColorManagement) THREE.ColorManagement.legacyMode = false;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function borne(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* ================================================================== */
  /* Textures dessinées : repères des quêtes, ombres de contact, astrolabe */
  /* ================================================================== */

  function rng(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) | 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function canvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h || w; return c; }
  function poly(g, pts) { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.closePath(); }
  function starPts(cx, cy, r, ri, rot) {
    var p = [];
    for (var i = 0; i < 16; i++) { var a = rot + i * Math.PI / 8, rr = i % 2 ? ri : r; p.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]); }
    return p;
  }
  var TX = {};
  function once(k, f) { return TX[k] || (TX[k] = f()); }
  function srgb(c) { var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t; }
  // Fil du cèdre, pour le pied de l'astrolabe
  function txCedre() {
    return once('cedre', function () {
      var S = 512, c = canvas(S), g = c.getContext('2d'), R = rng(22), i, t;
      g.fillStyle = '#3A2516'; g.fillRect(0, 0, S, S);
      for (i = 0; i < 260; i++) {
        var x = R() * S, ph = R() * TAU; g.strokeStyle = R() < 0.62 ? 'rgba(30,16,7,' + (0.08 + R() * 0.2).toFixed(3) + ')' : 'rgba(255,214,160,' + (0.05 + R() * 0.1).toFixed(3) + ')'; g.lineWidth = 0.6 + R() * 2.4;
        [-S, 0, S].forEach(function (d) { g.beginPath(); for (var y = 0; y <= S; y += 16) g.lineTo(x + d + Math.sin(y / S * TAU * 2 + ph) * 3, y); g.stroke(); });
      }
      t = srgb(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
    });
  }
  function txSpark() {
    return once('spark', function () {
      var S = 128, c = canvas(S), g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      r.addColorStop(0, 'rgba(255,226,150,.9)'); r.addColorStop(0.5, 'rgba(230,170,60,.25)'); r.addColorStop(1, 'rgba(230,170,60,0)');
      g.fillStyle = r; g.fillRect(0, 0, S, S);
      poly(g, starPts(64, 64, 34, 15, -Math.PI / 2)); g.fillStyle = '#FFE08A'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#8F6A1E'; g.stroke();
      var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
    });
  }
  // Ombre de contact, sous les pieds
  function txAODisc() {
    return once('aod', function () {
      var c = canvas(128), g = c.getContext('2d'), rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      rg.addColorStop(0, 'rgba(0,0,0,1)'); rg.addColorStop(0.45, 'rgba(0,0,0,.6)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
      return new THREE.CanvasTexture(c);
    });
  }
  function txCheck() {
    return once('check', function () {
      var S = 96, c = canvas(S), g = c.getContext('2d');
      g.fillStyle = '#1F6E54'; g.beginPath(); g.arc(48, 48, 40, 0, TAU); g.fill();
      g.strokeStyle = '#FFFFFF'; g.lineWidth = 9; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(28, 50); g.lineTo(42, 64); g.lineTo(68, 34); g.stroke();
      var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
    });
  }

  /* ================================================================== */
  /* Matières et formes                                                  */
  /* ================================================================== */

  var MATS = {};
  function std(o) { return new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.92, metalness: 0 }, o)); }
  function M(k, f) { if (!MATS[k]) { MATS[k] = f(); MATS[k].name = MATS[k].name || k; } return MATS[k]; }
  function cedreSombre() { return M('cedreSombre', function () { return std({ map: txCedre(), bumpMap: txCedre(), bumpScale: 0.0015, roughness: 0.75 }); }); }
  function fer() { return M('fer', function () { return std({ color: '#2B2724', roughness: 0.5, metalness: 0.6 }); }); }
  function boxGeo(w, h, d) {
    var g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, s = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (var f = 0; f < 6; f++) for (var k = 0; k < 4; k++) { var i = f * 4 + k; uv.setXY(i, uv.getX(i) * s[f][0], uv.getY(i) * s[f][1]); }
    return g;
  }

  // Outils de construction autour d'un groupe racine
  function outils(racine) {
    function add(o, parent) { (parent || racine).add(o); return o; }
    function mesh(geo, mat, x, y, z, ry, parent) {
      var m = new THREE.Mesh(geo, mat);
      m.position.set(x || 0, y || 0, z || 0);
      if (ry) m.rotation.y = ry;
      m.castShadow = m.receiveShadow = true;
      return add(m, parent);
    }
    function box(w, h, d, mat, x, y, z, ry, parent) { return mesh(boxGeo(w, h, d), mat, x, y + h / 2, z, ry, parent); }
    // ombre de contact, posée à plat
    function aoDisc(r, x, y, z, parent, op) {
      var m = new THREE.Mesh(new THREE.CircleGeometry(r, 24), M('contact' + op, function () { return new THREE.MeshBasicMaterial({ color: '#000000', map: txAODisc(), transparent: true, opacity: op, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); }));
      m.raycast = function () {}; m.renderOrder = 1; m.rotation.x = -Math.PI / 2; m.position.set(x, y + 0.004, z); return add(m, parent);
    }
    return { add: add, mesh: mesh, box: box, aoDisc: aoDisc };
  }

  // Astrolabe de laiton pendu à son pied de cèdre. Tympan gravé pour la latitude de Salé (34°) : tropiques et équateur, cercles
  // de hauteur et d'azimut, heures inégales ; l'araignée porte l'écliptique et dix-sept étoiles à leur place de 1341.
  function txTympan() {
    return once('tympan', function () {
      var S = 1024, C = S / 2, K = 0.8 * C, E = K / 1.526, f = 34.04 * Math.PI / 180, c = canvas(S), g = c.getContext('2d'), b = canvas(S), h = b.getContext('2d'), R = rng(34), i;
      g.fillStyle = '#C09247'; g.fillRect(0, 0, S, S); h.fillStyle = '#B4B4B4'; h.fillRect(0, 0, S, S);
      for (i = 0; i < 260; i++) { var gr = g.createRadialGradient(0, 0, 0, 0, 0, 1), a = R() < 0.6; gr.addColorStop(0, a ? 'rgba(92,62,24,.13)' : 'rgba(255,226,150,.12)'); gr.addColorStop(1, 'rgba(120,80,30,0)'); g.save(); g.translate(R() * S, R() * S); g.scale(20 + R() * 90, 20 + R() * 90); g.fillStyle = gr; g.fillRect(-1, -1, 2, 2); g.restore(); }
      [[g, 'rgba(58,36,12,', 1], [h, 'rgba(0,0,0,', 1]].forEach(function (q) {
        var x = q[0]; x.translate(C, C); x.scale(1, -1); x.lineCap = 'round';
        function trait(w, o) { x.lineWidth = w; x.strokeStyle = q[1] + o + ')'; }
        function cercle(cx, cy, r) { x.beginPath(); x.arc(cx, cy, Math.abs(r), 0, TAU); x.stroke(); }
        // limbe : degrés, cinq et dix degrés
        trait(2, 0.8); [0.985, 0.915, 0.85, 0.815].forEach(function (r) { cercle(0, 0, r * C); });
        for (i = 0; i < 360; i++) { var a = i * Math.PI / 180, d = i % 10 === 0 ? 0.85 : i % 5 === 0 ? 0.885 : 0.9; trait(i % 5 ? 1.2 : 2, 0.75); x.beginPath(); x.moveTo(Math.cos(a) * 0.915 * C, Math.sin(a) * 0.915 * C); x.lineTo(Math.cos(a) * d * C, Math.sin(a) * d * C); x.stroke(); }
        x.beginPath(); x.arc(0, 0, K, 0, TAU); x.clip();
        trait(2.2, 0.75); cercle(0, 0, E); cercle(0, 0, E * 0.6553); x.beginPath(); x.moveTo(-K, 0); x.lineTo(K, 0); x.moveTo(0, -K); x.lineTo(0, K); x.stroke();
        for (i = 0; i < 90; i += 6) { var al = i * Math.PI / 180, q1 = Math.sin(f) + Math.sin(al); trait(i ? 1.5 : 3, i ? 0.62 : 0.85); cercle(0, E * Math.cos(f) / q1, E * Math.cos(al) / q1); }
        // azimuts, au-dessus de l'horizon seulement ; heures inégales au-dessous
        var hy = E / Math.tan(f), hr = E / Math.sin(f);
        x.save(); x.beginPath(); x.arc(0, hy, hr, 0, TAU); x.clip(); trait(1.3, 0.5);
        for (i = -80; i < 90; i += 10) { var az = i * Math.PI / 180; cercle(E * Math.tan(az) / Math.cos(f), -E * Math.tan(f), E / (Math.cos(f) * Math.cos(az))); }
        x.restore(); trait(1.5, 0.62);
        for (i = 1; i < 12; i++) { x.beginPath(); [0.6553, 1, 1.526].forEach(function (r, j) { var rr = r * E, sn = (rr * rr + hy * hy - hr * hr) / (2 * rr * hy), a0 = Math.asin(Math.max(-1, Math.min(1, sn))), a1 = -Math.PI - a0, an = a0 + (a1 - a0) * i / 12; x[j ? 'lineTo' : 'moveTo'](Math.cos(an) * rr, Math.sin(an) * rr); }); x.stroke(); }
      });
      function t(k, srgb) { var q = new THREE.CanvasTexture(k); q.anisotropy = 8; if (srgb) q.encoding = THREE.sRGBEncoding; return q; }
      return { map: t(c, true), bump: t(b, false) };
    });
  }
  function astrolabe() {
    var G = new THREE.Group(), OU = outils(G), mesh = OU.mesh, box = OU.box, A = new THREE.Group(), R = 0.18, K = R * 0.8, E = K / 1.526, tx = txTympan(), laiton = std({ color: '#E6BE6C', metalness: 0.86, roughness: 0.3 }), tympan = std({ map: tx.map, bumpMap: tx.bump, bumpScale: 0.0016, metalness: 0.5, roughness: 0.46 }), bois = cedreSombre(), i;
    function plat(sh, e, z, mat) { var g = new THREE.ExtrudeGeometry(sh, { depth: e, bevelEnabled: false, curveSegments: 24 }); return mesh(g, mat || laiton, 0, 0, z, 0, A); }
    A.position.set(0, 1.38, 0.1); A.rotation.x = -0.05; G.add(A);
    mesh(new THREE.CylinderGeometry(R, R, 0.014, 72), laiton, 0, 0, 0, 0, A).rotation.x = Math.PI / 2;
    var fa = mesh(new THREE.CircleGeometry(R * 0.995, 72), tympan, 0, 0, 0.0074, 0, A); fa.castShadow = false;
    var li = mesh(new THREE.TorusGeometry(R, 0.0045, 8, 72), laiton, 0, 0, 0.004, 0, A); li.castShadow = false;
    // araignée : écliptique, barre des équinoxes, étoiles en flammèches
    var an = new THREE.Shape(), ec = new THREE.Shape(), Rc = E * 0.6553, re = (K + Rc) / 2, ce = (K - Rc) / 2; an.absarc(0, 0, K * 0.99, 0, TAU); an.holes.push(new THREE.Path().absarc(0, 0, K * 0.94, 0, TAU)); ec.absarc(0, ce, re, 0, TAU); ec.holes.push(new THREE.Path().absarc(0, ce, re - 0.0085, 0, TAU));
    var ar = [an, ec]; [[-K * 0.97, -0.0035, K * 1.94, 0.007], [-0.003, -K * 0.97, 0.006, K * 0.97 + ce - re + 0.004]].forEach(function (q) { var s = new THREE.Shape(); s.moveTo(q[0], q[1]); s.lineTo(q[0] + q[2], q[1]); s.lineTo(q[0] + q[2], q[1] + q[3]); s.lineTo(q[0], q[1] + q[3]); ar.push(s); });
    [[274, 38], [290, 7], [305, 43], [206, 22], [193, -8], [143, 15], [134, -6], [106, 6], [94, -16], [80, 7], [71, -9], [67, 45], [60, 15], [256, 13], [227, 29], [338, 12], [37, 38]].forEach(function (e) {
      var a = (e[0] + 180) * Math.PI / 180, r = E * Math.tan((90 - e[1]) / 2 * Math.PI / 180), x = Math.cos(a) * r, y = Math.sin(a) * r, dx = x, dy = y - ce, l = Math.hypot(dx, dy) || 1, bx = dx / l * (re - 0.004), by = ce + dy / l * (re - 0.004), d = Math.hypot(x - bx, y - by); if (d < 0.004) return;
      var ux = (x - bx) / d, uy = (y - by) / d, w = Math.min(0.0075, d * 0.3), s = new THREE.Shape(); s.moveTo(bx - uy * w, by + ux * w); s.quadraticCurveTo(bx + ux * d * 0.3 + uy * w * 0.9, by + uy * d * 0.3 - ux * w * 0.9, x, y); s.quadraticCurveTo(bx + ux * d * 0.35 + uy * w * 2.2, by + uy * d * 0.35 - ux * w * 2.2, bx + uy * w, by - ux * w); ar.push(s);
    });
    var ag = plat(ar, 0.0022, 0.0082); ag.rotation.z = 0.7; ag.receiveShadow = true;
    // règle, axe et cheval ; trône ajouré, anneau et cordon
    var rg = new THREE.Shape(); rg.moveTo(-R * 0.97, 0); rg.lineTo(-0.02, 0.0085); rg.lineTo(0.02, 0.0085); rg.lineTo(R * 0.97, 0); rg.lineTo(0.02, -0.0085); rg.lineTo(-0.02, -0.0085); plat(rg, 0.002, 0.0112).rotation.z = 0.95;
    mesh(new THREE.CylinderGeometry(0.0065, 0.0075, 0.02, 20), laiton, 0, 0, 0.012, 0, A).rotation.x = Math.PI / 2;
    var tr = new THREE.Shape(); tr.moveTo(-0.062, R - 0.006); tr.quadraticCurveTo(-0.05, R + 0.022, -0.03, R + 0.02); tr.quadraticCurveTo(-0.026, R + 0.046, 0, R + 0.052); tr.quadraticCurveTo(0.026, R + 0.046, 0.03, R + 0.02); tr.quadraticCurveTo(0.05, R + 0.022, 0.062, R - 0.006); tr.lineTo(-0.062, R - 0.006);
    [[0, 0.029, 0.009], [-0.03, 0.007, 0.005], [0.03, 0.007, 0.005]].forEach(function (q) { tr.holes.push(new THREE.Path().absarc(q[0], R + q[1], q[2], 0, TAU)); }); plat(tr, 0.01, -0.005);
    mesh(new THREE.TorusGeometry(0.017, 0.0032, 8, 28), laiton, 0, R + 0.062, 0, Math.PI / 2, A); mesh(new THREE.TorusGeometry(0.021, 0.0028, 8, 28), laiton, 0, R + 0.094, 0, 0, A);
    // pied : trois jambes, montant, potence
    for (i = 0; i < 3; i++) { var a = i * TAU / 3 + Math.PI / 6, l = mesh(new THREE.CylinderGeometry(0.014, 0.02, 1.02, 10), bois, Math.cos(a) * 0.145, 0.49, Math.sin(a) * 0.145, 0, G); l.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-Math.cos(a) * 0.25, 0.98, -Math.sin(a) * 0.25).normalize()); }
    mesh(new THREE.CylinderGeometry(0.017, 0.022, 0.98, 12), bois, 0, 1.31, 0, 0, G); [0.86, 0.96, 1.78].forEach(function (y, k) { mesh(new THREE.SphereGeometry(k === 2 ? 0.027 : 0.034, 14, 10), bois, 0, y, 0, 0, G).scale.y = 0.7; });
    box(0.026, 0.026, 0.17, bois, 0, 1.688, 0.055, 0, G); mesh(new THREE.TorusGeometry(0.012, 0.0028, 6, 18), fer(), 0, 1.68, 0.1, Math.PI / 2, G);
    return G;
  }

  /* ================================================================== */
  /* Les lieux                                                           */
  /* ================================================================== */

  // Quatre décors préparés par tools/visite/jeu.py. La cour et la salle de prière n'en font qu'un, les étages et la chambre
  // d'Idriss aussi : entre les deux scènes d'un même décor, on passe la porte sans rideau.
  // sondes : où sont pris les reflets ; soleil : sa direction (la nuit, celle de la lune) ; fond : clarté du sol à l'ombre, relevée
  // sur les cartes de lumière ; gens : [x, z, orientation, hauteur du sol] ; voit(n, c) : le personnage n peut être vu du point c.
  var JOUR = [-0.281, 0.743, -0.609], TOIT = 9.15, NIV1 = 4.4, NIV2 = 6.8;   // hauteurs des planchers
  function decors() {
    var rue = {
      dossier: 'assets/jeu/rue/', horizon: 'assets/jeu/', sondes: { rue: [-9.6, 2.2, 1.5] }, soleil: JOUR, direct: { c: [-11.2, 0, 2], R: 9 }, fond: [0.30, 0.30, 0.31],
      gens: { nour: [-8.5, 2.7, -2.4, -1.233], gardien: [-5.88, 5.75, -Math.PI / 2, -0.787], marchand: [-16.39, 0.25, Math.PI / 2, -0.974] },
      pente: { nour: [0, 0.142], gardien: [0, 0.150] },   // la rue monte vers la mosquée
      abri: { marchand: 1 }, force: { marchand: 1.4 },   // au fond de l'échoppe : le visage reste lisible
    };
    var cour = {
      dossier: 'assets/jeu/cour/', sondes: { cour: [0, 1.6, 0.9], salle: [0, 1.7, -8.9] }, soleil: [-0.1155, 0.9613, -0.2503], releve: true,
      force: { nour: 2.2, maalem: 2.3, nadhir: 2.3, maitre: 1.7, eleve1: 1.8, eleve2: 1.8, eleve3: 1.8 },   // les cartes de lumière éclaircissent l'ombre (tools/visite/paquet.py, serre) : les personnages aussi
      gens: { nour: [-1.5, 2.4, 0.6], maalem: [3.8, 1.12, -Math.PI / 2], nadhir: [-3.9, -0.6, Math.PI / 2], maitre: [0, -10.15, 0, 0.031], eleve1: [-1.2, -8.55, Math.PI - 0.35, 0.013], eleve2: [0, -8.2, Math.PI, 0.013], eleve3: [1.2, -8.55, Math.PI + 0.35, 0.013] },
      voit: function (n, c) { var S = -5.95; return (n.z < S) === (c.z < S) || Math.abs(c.x + (n.x - c.x) * (S - c.z) / (n.z - c.z)) < 1.35; },   // d'une pièce à l'autre : seulement par la porte
    };
    var etages = {
      dossier: 'assets/jeu/etages/', nuit: true, sondes: { etages: [3.45, 8.3, -0.6] }, soleil: [-0.42, 0.82, -0.39], releve: true,
      gens: { nour: [-4.3, -5.2, 0.3, NIV1] }, force: { nour: 2.6 },
      voit: function (n, c) { return Math.abs(c.y - n.y - EYE) < 2.6; },
      // flammes de laiton des lanternes : [x, y, z, taille du halo, force (W)]
      flammes: [[-3.72, 3.95, 6.24, 1, 5], [-3.72, 8.52, 6.24, 1, 5], [-3.01, 6.02, -3.2, 1, 4.5], [-3.01, 6.02, 1.9, 1, 4.5], [0.4, 8.38, 4.78, 1, 4.5], [4.59, 8.35, -2.47, 0.8, 3], [4.59, 8.35, 2.85, 0.8, 3], [-3.325, 5.33, -9.72, 0.55, 0]],
    };
    var terrasse = {
      dossier: 'assets/jeu/terrasse/', horizon: 'assets/jeu/', sondes: { air: [-4.2, 11.2, -2] }, soleil: JOUR, direct: { c: [5.6, TOIT, -4.4], R: 6 }, fond: [0.22, 0.30, 0.48],
      gens: { nour: [6.5, -4.15, -2.1, TOIT + 0.012], muwaqqit: [5.28, -1.85, 0.9, TOIT] },
    };
    return { parvis: rue, cour: cour, oratoire: cour, etages: etages, cellule: etages, terrasse: terrasse };
  }

  // Volée d'escalier : hauteur au point z, entre za (hauteur a) et zb (hauteur b)
  function volee(z, za, a, zb, b) { return a + (b - a) * borne((z - za) / (zb - za), 0, 1); }
  function piles(l) { return l.map(function (q) { return { x: q[0], z: q[1], r: q[2] }; }); }

  // Six scènes. walk : zones où l'on marche (celles de la visite 3D, élargies de la carrure du joueur) [x0, z0, x1, z1] ; block :
  // obstacles ; pass : zones qui mènent au lieu suivant ; voisin : pour les passages sans rideau, la scène d'à côté et le chemin pour
  // franchir la porte ; anchor : ce qu'on peut toucher ; regards : ouvertures sombres [axe, position, limites, exposition, distance].
  var PLANS = {
    // La rue devant la médersa : elle monte vers la Grande Mosquée ; portail, fontaine, échoppe du marchand de dattes.
    parvis: {
      sol: function (x, z) { return x > -5.45 ? 0 : x > -6.55 && z > 2.75 && z < 4.35 ? T.decor3d.plan.solRue(z) * borne((-5.45 - x) / 1.1, 0, 1) : T.decor3d.plan.solPlace(x, z); }, v: 2,
      walk: [[-15.42, -19.42, -5.4, 3.62], [-15.42, 3.08, -6.38, 8.37], [-16.82, 3.08, -14.88, 6.62], [-22.82, 1.98, -14.88, 5.52], [-6.97, 2.53, -5.08, 4.57]],
      pass: { portail: [-5.75, 3.05, -5.1, 4.25] },
      block: [{ x: -6.2, z: -0.82, r: 1.13 }, { x: -5.9, z: 1.05, r: 0.33 }, { x: -5.55, z: 6.35, r: 0.28 }],
      spawn: { start: [-10, -12, Math.PI, 0.02], fromCour: [-6.35, 3.65, Math.PI / 2] },
      anchor: {
        mosquee: { p: [-11.5, 3.2, 8.6], r: 6.5, box: [3, 4, 0.8], pied: [-11.2, 5.6] },
        niche: { p: [-5.7, 0.4, -0.82], r: 3.4, box: [0.9, 2.6, 2.2], pied: [-8.1, -0.9] },
        portail: { p: [-5.3, 1.5, 3.65], r: 3.6, box: [0.6, 3.2, 2.2], pied: [-7.4, 3.65] },
        nour: { npc: 'nour' }, gardien: { npc: 'gardien' }, marchand: { npc: 'marchand', r: 3.2, pied: [-14.7, 0.25] },
      },
      regards: [['x', -15.69, -0.67, 1.17, -0.98, 0.95, 1.35, 6], ['x', -5.24, 2.95, 4.35, 0, 2.8, 1.15, 6]],   // échoppe, vestibule
      title: { de: [-12.4, 0.2, -5.6], a: [-10.9, 0.35, -2.6], cible: [-5.6, 1.9, 3.9] },
    },
    // La cour, à ciel ouvert comme en 1341 : façades relevées sur les photos, plan de 1921 (J. de La Nézière, fig. 32) ;
    // entrée et escalier à l'angle sud-ouest, salle de prière au nord.
    cour: {
      sol: function (x, z) { return x < -3.6 && z > 4.62 ? volee(z, 4.62, 0, 5.85, 2.2) : 0; }, v: 2, e: 3.8,
      walk: [[-4.77, -5.87, 3.80, 2.77], [-2.52, -0.5, 4.20, 6.32], [-4.92, 2.86, -1.98, 4.47], [-5.57, 2.86, -4.28, 4.44], [-0.97, -7.17, 0.97, -5.18], [-4.82, 3.98, -3.53, 4.88], [-4.77, 4.38, -3.63, 5.62]],
      pass: { oratoire: [-0.97, -7.2, 0.97, -6.3], sortie: [-5.6, 3.05, -5.15, 4.25], escalier: [-4.8, 5.0, -3.6, 5.7] },
      voisin: { oratoire: { id: 'oratoire', par: [[0, -5.35], [0, -6.6]] } },
      block: piles([[0, 0, 0.56], [-2.42, 6.02, 0.27], [-1.86, 6.08, 0.2], [3.49, 2.84, 0.17]].concat([].concat.apply([], [-1, 1].map(function (s) {
        return [[s * 2.6, -2.8, 0.12], [s * 2.6, -1.29, 0.12], [s * 2.6, 1.29, 0.12], [s * 2.6, 2.8, 0.12], [s * 1.29, -4.37, 0.12], [s * 1.29, 4.37, 0.12], [s * 2.54, -4.3, 0.2], [s * 2.54, 4.3, 0.2]];
      })))).concat([[3.66, 1.62, 4.24, 2.86], [-4.80, -0.02, -4.36, 0.92]]),   // établi du maâlem, coffre du nadhir
      spawn: { fromParvis: [-1.95, 3.95, -0.25, 0.05], fromOratoire: [0, -5.3, Math.PI], fromEtages: [-4.18, 4.1, -1.32] },
      anchor: {
        sortie: { p: [-5.0, 1.2, 3.65], r: 2.6, box: [0.4, 2.4, 1.4] },
        plaque: { p: [-4.83, 2.05, -3.3], r: 2.8, box: [0.3, 0.9, 1.1] },
        oratoire: { p: [0, 1.8, -6.1], r: 3.2, box: [1.9, 3.4, 0.8] },
        escalier: { p: [-4.18, 1.3, 4.6], r: 2.6, box: [1.0, 2.3, 0.5], pied: [-4.18, 4.2] },
        nour: { npc: 'nour' }, maalem: { npc: 'maalem' }, nadhir: { npc: 'nadhir' },
      },
      // les quatre arts, tous visibles depuis le sud du patio, face au nord ; arts : on peut aussi toucher la matière elle-même
      huntPos: { zellige: [1.29, 1.1, -4.15], stuc: [-1.9, 4.3, -4.1], cedre: [0.95, 5.85, -4.05], vasque: [0, 0.35, 0] },
      huntView: [0, 3.2, 0, 0.24],
      arts: { zellige: /^(reel:(col-.*|couronne|lambris|rive|damier|sol)|lambris)$/, stuc: /^(reel:(chapiteau|galerie2?|stuc|flanc|porche|platre|nord|sud|long)|stuc-uni)$/, cedre: /^(cedar|reel:(cedre.*|rivecedre|fond-.*|torsade|volute|planche|gradins))$/, vasque: /^(marbre-vasque|bassin-fond|bronze)$/ },
    },
    // La salle de prière : la vraie paroi du mihrab (photo), trois nefs séparées par des arcs ; le maître et sa halqa.
    oratoire: {
      v: 2, e: 5,
      walk: [[-4.72, -11.27, 3.37, -6.63], [-0.97, -7.17, 0.97, -4.9]],
      pass: { sortie: [-0.97, -5.9, 0.97, -4.9] },
      voisin: { sortie: { id: 'cour', par: [[0, -6.9], [0, -5.4]] } },
      block: piles([].concat.apply([], [-1, 1].map(function (s) { return [[s * 2.4, -6.7, 0.14], [s * 2.4, -8.95, 0.2], [s * 2.4, -11.2, 0.14]]; }))),
      spawn: { fromCour: [0, -6.95, 0] },
      anchor: {
        sortie: { p: [0, 1.6, -5.95], r: 2.6, box: [1.9, 3.4, 0.6] },
        mihrab: { p: [0, 1.9, -11.45], r: 4.4, box: [1.4, 3, 0.8] },
        maitre: { npc: 'maitre', r: 3.2 },
        eleves: { p: [0, 0.48, -8.4], r: 2.8, box: [3, 0.95, 1] },
      },
    },
    // Les étages, la nuit : le couloir sur la rue et la porte d'Idriss ; au-dessus, la galerie de bois des cellules, au bord du puits de
    // lumière ; un escalier d'angle, dont une volée passe sous l'autre (à l'est de x = −3,72, la limite est à z = 5,15).
    etages: {
      sol: function (x, z) {
        if (x > 3 || z > 5.85 || x > -2.62 && z > 0) return NIV2;   // galerie, palier, couloir du haut
        return z < 4.62 ? NIV1 : x < -3.72 ? volee(z, 4.62, NIV1, 5.85, NIV2) : z < 5.15 ? volee(z, 4.62, NIV1, 5.85, 2.2) : volee(z, 4.62, TOIT, 5.85, NIV2);
      }, v: 2, e: 8, niveaux: true,
      walk: [[-4.77, -5.87, -2.73, 4.77], [-3.32, -5.87, -1.28, -4.58], [-4.08, -6.57, -2.92, -5.18], [-4.77, 4.2, -3.63, 6.07], [-4.77, 5.6, -2.73, 6.44], [-3.22, 5.74, -2.03, 6.46], [-2.62, 4.70, 2.97, 6.37], [2.38, 5.03, 4.70, 6.37], [3.90, -5.84, 4.70, 5.62], [-3.82, 4.2, -2.73, 5.13], [-3.82, 5.17, -2.73, 6.3]],
      pass: { descendre: [-3.82, 4.72, -2.73, 5.15], echelle: [-3.82, 5.15, -2.73, 5.62], cellule: [-4.08, -6.6, -2.92, -6.05] },
      voisin: { cellule: { id: 'cellule', par: [[-3.5, -5.35], [-3.5, -6.6]] } },
      block: [],
      spawn: { fromCour: [-3.5, 4.3, 0.04], fromTerrasse: [-3.3, 6.1, -1.5], fromCellule: [-3.5, -5.5, Math.PI] },
      anchor: {
        descendre: { p: [-3.25, 5.0, 4.75], r: 2.0, box: [0.9, 1.9, 0.4], pied: [-3.25, 4.3] },
        porte: { p: [4.72, 7.9, 4.0], r: 2.2, box: [0.3, 1.9, 1.0], pied: [4.2, 4.3] },
        cellule: { p: [-3.5, 5.4, -5.95], r: 2.1, box: [0.9, 1.9, 0.5], pied: [-3.5, -5.3] },
        echelle: { p: [-4.28, 5.6, 4.8], r: 2.0, box: [1, 2.2, 0.5], pied: [-4.2, 4.2], haut: { p: [-3.25, 8.0, 5.5], pied: [-3.3, 6.1] } },   // haut : quand on est déjà au second niveau
        nour: { npc: 'nour' },
      },
    },
    // La chambre d'Idriss : une petite lampe dans sa niche, et la bougie qu'on tient à la main.
    cellule: {
      sol: function () { return NIV1; }, v: 2, e: 11.5,
      walk: [[-4.72, -7.57, -2.38, -6.13], [-3.94, -8.17, -2.38, -6.98], [-3.94, -9.47, -2.98, -7.58], [-4.08, -6.82, -2.92, -5.18]],
      pass: { sortie: [-4.08, -5.9, -2.92, -5.18] },
      voisin: { sortie: { id: 'etages', par: [[-3.5, -6.6], [-3.5, -5.5]] } },
      block: [],
      spawn: { fromEtages: [-3.45, -6.6, 0.05, -0.18] },
      anchor: {
        natte: { p: [-4.3, 4.55, -8.4], r: 1.9, box: [0.9, 0.35, 2] },
        ecritoire: { p: [-2.78, 4.75, -8.55], r: 1.9, box: [0.6, 0.6, 0.9] },
        feuillet: { p: [-3.78, 4.43, -7.9], r: 1.9, box: [0.35, 0.15, 0.35] },
        sortie: { p: [-3.5, 5.4, -6.05], r: 1.5, box: [0.9, 1.9, 0.3] },
      },
    },
    // La terrasse, au-dessus de la cour ouverte : minaret voisin, toits de Salé, Bou Regreg, Rabat et la tour Hassan inachevée.
    terrasse: {
      sol: function () { return TOIT; }, v: 2,
      walk: [[-3.9, 3.33, -2.7, 4.88], [-4.82, -6.32, -2.9, 3.94], [-4.82, -6.32, 7.12, -4.9], [4.63, -6.32, 7.12, 6.37], [-2.57, 5.63, 7.12, 6.37], [-2.57, 4.73, 2.97, 6.37]],
      pass: { trappe: [-3.68, 4.05, -2.92, 4.66] },
      // les trois repères du paysage : minaret voisin, le fleuve, la tour Hassan sur l'autre rive
      huntPos: { minaret: [-49.4, 19.2, 23.6], regreg: [386, 1.2, -110], rabat: [262, 17, -302] },
      huntSize: 30, huntSizes: { minaret: 4 },
      huntView: [6.3, -4.95, -0.98, 0.0],
      block: [{ x: 6.55, z: -5.78, r: 0.32 }, { x: 6.6, z: -2.95, r: 0.42 }, { x: 6.62, z: -0.75, r: 0.3 }, [5.95, 3.3, 6.9, 5.0], { x: 6.62, z: 1.55, r: 0.28 }, { x: 6.72, z: 2.13, r: 0.22 }, { x: -4.42, z: -5.92, r: 0.26 }],
      spawn: { fromEtages: [-3.9, 3.2, -0.9, -0.1] },
      anchor: {
        trappe: { p: [-3.28, TOIT + 1.1, 3.98], r: 2.2, box: [0.9, 2.0, 0.5] },
        astrolabe: { p: [6.55, TOIT + 1.35, -5.78], r: 2.4, box: [0.6, 1.7, 0.6] },
        nour: { npc: 'nour' }, muwaqqit: { npc: 'muwaqqit' },
      },
      regards: [['y', 8.2, -2.3, 2.3, -4.1, 4.1, 0.82, 12]],   // la cour, en contrebas
    },
  };

  /* ================================================================== */
  /* Le monde                                                            */
  /* ================================================================== */

  function create(host, hooks) {
    var renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    var touch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
    renderer.setPixelRatio(Math.min(touch ? 1.5 : 1.75, window.devicePixelRatio || 1));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // Les ombres reçues par les personnages sont recalculées quelques fois par seconde.
    renderer.shadowMap.autoUpdate = false;
    var frameN = 0, HAUT = new THREE.Vector3(0, 1, 0);
    renderer.domElement.className = 'w3-canvas';
    host.appendChild(renderer.domElement);
    var scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, 1, 0.05, 600);
    camera.rotation.order = 'YXZ';
    scene.add(camera);
    // world : personnages, lumières et objets du décor courant ; proxies : zones à toucher et repères de la scène
    var world = new THREE.Group(), proxies = new THREE.Group();
    scene.add(world); scene.add(proxies);
    // couche des repères (étincelles, coches, anneau), dessinée par-dessus l'image : assets/js/rendu3d.js
    var post = T.rendu3d ? T.rendu3d.create(renderer, scene, camera, { enabled: false }) : null;
    var raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2(), tmp = new THREE.Vector3();

    var lay = null, curId = null, objs = [], npcs = [], hunt = null, huntMarks = [];
    var P = { x: 0, z: 0, yaw: 0, pitch: -0.04 }, keys = {}, walkTo = null, approachO = null, stuck = 0;
    var walking = false, bobPhase = 0, bob = 0, stepT = 0, focus = null, hover = null, show = null, last = performance.now();
    var ring = null, ringT = 0;

    function resize() {
      var w = host.clientWidth || window.innerWidth, h = host.clientHeight || window.innerHeight;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.fov = camera.aspect < 0.8 ? 82 : 70;
      camera.updateProjectionMatrix();
    }
    window.addEventListener('resize', resize);
    resize();

    var OU = outils(world), add = OU.add, mesh = OU.mesh, box = OU.box, aoDisc = OU.aoDisc;

    /* ---------- décor, lumière et personnages d'un lieu ---------- */

    // Géométrie et lumière sont téléchargées à la première entrée (assets/js/decor3d.js) ; les personnages et les objets du jeu
    // reçoivent le même soleil, le jour capté sur place, et dehors leur ombre est dessinée sur le sol.
    var OMBRE = 3;   // couche de rendu des ombres portées
    var DECOR = T.decor3d.create(renderer, { tactile: touch, calme: reduceMotion, ombre: true, bougie: true, rayonCiel: 560, boites: { cour: [[-2.62, 0, -4.45], [2.62, 9.4, 4.45], [0, 1.6, 0.9]], salle: [[-4.8, 0, -11.3], [3.6, 6.0, -6.6], [0, 1.7, -8.9]] } });
    var LIEUX = decors(), cielJour = DECOR.ciel(), cielNuit = DECOR.ciel(true), pmrem = null; cielJour.visible = cielNuit.visible = false; scene.add(cielJour); scene.add(cielNuit);
    // Personnages (assets/js/gens3d.js) : ceux qu'il faut avoir reçus pour lever le rideau, et les lieux chargés d'avance ensuite
    var GENS = T.gens3d({ renderer: renderer, lire: DECOR.telecharger });
    var PRESENTS = { parvis: ['nour', 'gardien', 'marchand'], cour: ['nour', 'maalem', 'nadhir'], oratoire: ['maitre', 'eleve1', 'eleve2', 'eleve3'], etages: ['nour'], cellule: ['nour'], terrasse: ['nour', 'muwaqqit'] };
    var ENSUITE = { parvis: ['cour'], cour: ['oratoire', 'etages'], oratoire: ['cour', 'etages'], etages: ['terrasse'], cellule: ['terrasse'] };
    var YEUX = { nour: 1.65, gardien: 1.70, maalem: 1.61, nadhir: 1.64, muwaqqit: 1.64, marchand: 0.76, maitre: 0.72, eleve1: 0.69, eleve2: 0.74, eleve3: 0.71 };   // hauteur des yeux (m) ; moins de 1 m : assis
    // Télécharge le décor d'un lieu (une seule fois)
    function decor(id) {
      var L = LIEUX[id], releve; if (L.attente) return L.attente;
      releve = L.releve ? DECOR.telecharger(L.dossier + 'expo.json').then(function (b) { return JSON.parse(new TextDecoder().decode(b)); }).catch(function () { return null; }) : null;   // sans lui : exposition unique (e, plus bas)
      return (L.attente = Promise.all([DECOR.lieu(L.dossier, L.horizon, function (k) { L.k = k; avancer(id); }, L.nuit), releve]).then(function (r) {
        var g = r[0], d = g.userData.decor; L.expo = r[1];
        d.children.forEach(function (m) { if (!m.material.transparent) { m.castShadow = true; m.material.shadowSide = THREE.DoubleSide; } });
        L.solide = DECOR.solide(d, 0, /^(reel:col-|marbre-vasque)/); g.visible = false; scene.add(g); L.groupe = g; L.k = 1; L.feux = d.children.filter(function (m) { return m.material.name === 'flamme'; }).map(function (m) { return m.material; });
      }, function (e) { L.attente = null; throw e; }));
    }
    // Tout ce qu'il faut pour montrer un lieu : son décor et ses personnages
    function amener(id) {
      return Promise.all([decor(id)].concat((PRESENTS[id] || []).map(function (n) { return GENS.charger(n).then(function () { avancer(id); }); }))).then(function () {
        if (curId === id && !lay.pret) { peupler(); montrer(); lay.pret = true; } else if (LIEUX[curId] === LIEUX[id]) peupler();   // la pièce voisine se remplit pendant qu'on est dans celle-ci
      });
    }
    function avance(id) { var L = LIEUX[id]; return ((L.groupe ? 1 : (L.k || 0) * 0.99) + GENS.avance(PRESENTS[id] || [])) / 2; }
    function avancer(id) { if (LIEUX[curId] === LIEUX[id] && hooks.progres) hooks.progres(avance(curId)); }
    // Lumière reçue à un endroit : le lieu photographié à 360°. Une seconde passe borne les valeurs (une lampe vue de tout près) et
    // adoucit le bleu du ciel, comme le fait l'œil à l'ombre : sans elle, la peau devient grise.
    var tamis = null;
    function jour(p) {
      var rt = DECOR.capture(scene, p, 64), r2 = new THREE.WebGLCubeRenderTarget(64, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), tm = renderer.toneMapping, t;
      if (!tamis) {
        tamis = new THREE.Scene(); tamis.add(new THREE.Mesh(new THREE.BoxGeometry(4, 4, 4), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { vue: { value: null } }, vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
          fragmentShader: 'uniform samplerCube vue; varying vec3 d; float borne( float v ) { return v > 24.0 ? 24.0 : v > 0.0 ? v : 0.0; } void main() { vec3 c = textureCube( vue, d ).rgb; c = vec3( borne( c.r ), borne( c.g ), borne( c.b ) ); c = mix( c, vec3( dot( c, vec3( 0.213, 0.715, 0.072 ) ) ), 0.55 * smoothstep( 0.0, 0.45, ( c.b - c.r ) / ( c.b + 0.001 ) ) ); gl_FragColor = vec4( c, 1.0 ); }' })));
        tamis.userData.cam = new THREE.CubeCamera(0.1, 10, r2); tamis.add(tamis.userData.cam); pmrem = pmrem || new THREE.PMREMGenerator(renderer);
      }
      renderer.toneMapping = THREE.NoToneMapping; tamis.children[0].material.uniforms.vue.value = rt.texture; tamis.userData.cam.renderTarget = r2; tamis.userData.cam.update(renderer, tamis); renderer.toneMapping = tm;
      t = pmrem.fromCubemap(r2.texture).texture; rt.dispose(); r2.dispose(); return t;
    }
    function eclairer(o3, t, plus) {
      if (o3.userData.gens) { GENS.eclairer(o3, t, plus || 1, 1); o3.traverse(function (o) { if (o.castShadow) o.layers.enable(OMBRE); }); return; }
      var C = {}; o3.traverse(function (o) { var m = o.material; if (!o.isMesh || !m.isMeshStandardMaterial) return; if (!C[m.uuid]) { C[m.uuid] = m.clone(); C[m.uuid].envMap = t; } o.material = C[m.uuid]; if (o.castShadow) o.layers.enable(OMBRE); });
    }
    // Les personnages, une fois leurs fichiers reçus, prennent la place qui leur est gardée (voir load)
    function peupler() {
      var L = LIEUX[curId];
      npcs.forEach(function (n) {
        var I = GENS.fini(n.key), g; if (!I || n.fig.userData.gens) return;
        g = GENS.creer(I); g.position.copy(n.fig.position); g.rotation.y = n.fig.rotation.y; world.remove(n.fig); n.fig = g; world.add(g); if (L.jours && L.jours[n.key]) eclairer(g, L.jours[n.key], L.force && L.force[n.key]);
      });
    }
    // Le décor du lieu courant devient visible ; reflets et lumières y sont captés à la première entrée, puis appliqués aux personnages
    function montrer() {
      var L = LIEUX[curId], J = L.jours || (L.jours = {}); Object.keys(LIEUX).forEach(function (k) { if (LIEUX[k].groupe) LIEUX[k].groupe.visible = LIEUX[k] === L; });
      cielJour.visible = !L.nuit && !!L.groupe; cielNuit.visible = !!L.nuit && !!L.groupe; [cielJour, cielNuit].forEach(function (c) { c.position.set(0, 0, 0); c.material.uniforms.S.value.fromArray(L.soleil).normalize(); });
      if (DECOR.ombre) DECOR.ombre.uOmK.value = 0; if (DECOR.bougie) DECOR.bougie.uBoC.value.set(0, 0, 0);
      if (!L.groupe) return;
      world.visible = proxies.visible = bougie.visible = false; (L.feux || []).forEach(function (m) { m.color.setRGB(2.4, 1.25, 0.42); });
      if (!L.capte) { L.capte = true; DECOR.capturer(scene, L.sondes, Object.keys(L.sondes)[0], L.dossier); }
      if (L.fond) L.groupe.userData.decor.children.forEach(function (m) { var u = m.material.userData; if (u.fond) u.fond.value.set(L.fond[0], L.fond[1], L.fond[2]).divideScalar(u.maxi); });
      npcs.forEach(function (n) { if (!J[n.key]) J[n.key] = jour([n.x, n.y + n.tete * 0.72, n.z]); if (n.fig.userData.gens) eclairer(n.fig, J[n.key], L.force && L.force[n.key]); });
      (L.objets || []).forEach(function (o, i) { eclairer(o, J['objet' + i] || (J['objet' + i] = jour([o.position.x, o.position.y + (o.userData.haut || 1.3), o.position.z]))); });
      world.visible = proxies.visible = true; viserOmbres(); refresh();
    }
    // Ombres portées sur le décor : les personnages dessinés vus du soleil (profondeur seule), image que le décor relit (decor3d.js, ombre)
    var vuSoleil = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 24), omRT = new THREE.WebGLRenderTarget(1024, 1024, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), omMat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), omC = new THREE.Color();
    vuSoleil.layers.set(OMBRE); vuSoleil.matrixAutoUpdate = true;
    function auSoleil() { return LIEUX[curId].direct ? npcs.filter(function (n) { return n.la && !n.abri; }).map(function (n) { return n.fig; }).concat(LIEUX[curId].objets || []) : []; }
    function viserOmbres() {
      if (!DECOR.ombre) return;
      var b = new THREE.Box3(), l = auSoleil(), c = new THREE.Vector3(), S = LIEUX[curId].soleil; DECOR.ombre.uOmK.value = l.length ? 1 : 0; if (!l.length) return;
      l.forEach(function (o) { b.expandByPoint(o.position); b.expandByPoint(c.copy(o.position).setY(o.position.y + 1.9)); }); b.getCenter(c);
      var R = b.getSize(tmp).length() / 2 + 0.5; vuSoleil.left = vuSoleil.bottom = -R; vuSoleil.right = vuSoleil.top = R; vuSoleil.updateProjectionMatrix();
      vuSoleil.position.set(c.x + S[0] * 12, c.y + S[1] * 12, c.z + S[2] * 12); vuSoleil.lookAt(c); vuSoleil.updateMatrixWorld();
      DECOR.ombre.uOmM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(vuSoleil.projectionMatrix).multiply(vuSoleil.matrixWorldInverse); DECOR.ombre.uOm.value = omRT.texture;
    }
    function dessinerOmbres() {
      if (!DECOR.ombre || !DECOR.ombre.uOmK.value) return;
      var ca = renderer.getClearAlpha(), bg = scene.background; renderer.getClearColor(omC); renderer.setClearColor(0xffffff, 1); scene.background = null; scene.overrideMaterial = omMat;
      renderer.setRenderTarget(omRT); renderer.clear(); renderer.render(scene, vuSoleil); renderer.setRenderTarget(null);
      scene.overrideMaterial = null; scene.background = bg; renderer.setClearColor(omC, ca);
    }

    // Ce qui n'est pas dans le décor préparé : lumières des personnages, halos des lanternes, jet du bassin, objets que l'on touche
    var MONTER = {
      cour: function (L) { var j = DECOR.jet(); add(j); L.jet = j; },
      etages: function (L) {
        L.halos = DECOR.halos(L.flammes); L.halos.forEach(function (h) { add(h); });
        L.flammes.forEach(function (f) { if (f[4] && Math.hypot(f[0] + 4.3, f[2] + 5.2) < 4 && f[1] > NIV1 && f[1] < NIV2) lampe(world, [f[0], f[1], f[2]], f[4], 2.4); });   // les lanternes qui éclairent Idriss
        L.objets = [feuillet()]; L.choses = { feuillet: L.objets[0] };
      },
      terrasse: function (L) { var a = astrolabe(); a.position.set(6.55, TOIT, -5.78); a.rotation.y = -0.45; add(a); aoDisc(0.3, 6.55, TOIT + 0.002, -5.78, null, 0.35); L.objets = [a]; },
    };
    function monter(id) {
      var L = LIEUX[id], k = Object.keys(MONTER).filter(function (n) { return LIEUX[n] === L; })[0];
      scene.fog = null; scene.background = new THREE.Color(L.nuit ? '#020308' : '#B9C6D2'); L.objets = []; L.choses = null;
      if (L.direct) {   // plein soleil ; c : centre de la zone où se tiennent les personnages, R : son rayon
        var c = L.direct.c, R = L.direct.R, S = L.soleil, sun = new THREE.DirectionalLight(new THREE.Color(1, 0.915, 0.77), 5.2 / Math.PI), sc = sun.shadow.camera;
        sun.position.set(c[0] + S[0] * 30, c[1] + S[1] * 30, c[2] + S[2] * 30); sun.target.position.set(c[0], c[1], c[2]); sun.castShadow = true;
        sun.shadow.mapSize.set(touch ? 1024 : 2048, touch ? 1024 : 2048); sc.left = sc.bottom = -R; sc.right = sc.top = R; sc.near = 1; sc.far = 60; sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.02;
        add(sun); add(sun.target);
      }
      if (k) MONTER[k](L);
    }
    // Lampe à huile ou bougie de W watts, même teinte et même force que dans l'atelier (tools/visite/rendu.py) à la distance d
    var ROUX = new THREE.Color(1, 0.70, 0.42);
    function clarte(W, d) { return W / (4 * Math.PI * Math.PI * d * d); }
    function lampe(parent, p, W, d) { var l = new THREE.PointLight(ROUX, clarte(W, d) / Math.pow(1 - d / 9, 2), 9, 2); l.position.set(p[0], p[1], p[2]); parent.add(l); return l; }

    // La bougie que l'on porte la nuit : bougeoir de laiton, cire, flamme ; sa lueur s'ajoute à la lumière du décor (decor3d.js, bougie)
    var bougie = (function () {
      var G = new THREE.Group(), laiton = new THREE.MeshBasicMaterial({ vertexColors: true }), cire = laiton, V = THREE.Vector2, FL = [0, 0.062, 0], pl = lampe(G, FL, 1.5, 1.2);
      // éclairé par sa propre flamme : la couleur est posée aux sommets selon la distance et l'orientation
      function tour(pr, teinte, lueur) {
        var g = new THREE.LatheGeometry(pr.map(function (p) { return new V(p[0], p[1]); }), 28), q = g.attributes.position, n = g.attributes.normal, c = new Float32Array(q.count * 3), v = new THREE.Vector3(), m = new THREE.Vector3(), i;
        for (i = 0; i < q.count; i++) { m.fromBufferAttribute(n, i); v.set(FL[0] - q.getX(i), FL[1] - q.getY(i), FL[2] - q.getZ(i)); var d = v.length(), k = lueur(q.getY(i), Math.max(0, v.normalize().dot(m)), d); c[i * 3] = teinte[0] * k; c[i * 3 + 1] = teinte[1] * k; c[i * 3 + 2] = teinte[2] * k; }
        g.setAttribute('color', new THREE.BufferAttribute(c, 3)); var o = new THREE.Mesh(g, laiton); o.raycast = function () {}; G.add(o); return o;
      }
      // cire : la lumière la traverse en haut ; coupelle ; pied tourné
      tour([[0, -0.115]].concat([-0.115, -0.09, -0.065, -0.045, -0.03, -0.016, -0.004, 0.006, 0.014, 0.022, 0.030].map(function (y) { return [0.0115, y]; }), [[0.0105, 0.034], [0.0060, 0.031], [0, 0.029]]), [1.0, 0.62, 0.27], function (y) { return 0.055 + 0.62 * Math.exp(-(0.034 - y) / 0.034); });
      tour([[0.0118, -0.098], [0.0155, -0.096], [0.0165, -0.092], [0.036, -0.086], [0.040, -0.081], [0.0385, -0.079], [0.020, -0.084], [0.0142, -0.088], [0.0142, -0.070], [0.0158, -0.067], [0.0142, -0.064], [0.0120, -0.064]], [0.92, 0.60, 0.22], function (y, l, d) { return 0.012 + 0.0052 * Math.pow(l, 1.5) / (d * d); });
      tour([[0, -0.30], [0.012, -0.30], [0.0095, -0.27], [0.017, -0.262], [0.0095, -0.254], [0.0085, -0.20], [0.0150, -0.150], [0.0100, -0.140], [0.0155, -0.128], [0.0155, -0.115], [0.0100, -0.098]], [0.92, 0.60, 0.22], function (y, l, d) { return 0.012 + 0.0032 * l / (d * d); });
      var me = new THREE.Mesh(new THREE.CylinderGeometry(0.0009, 0.0011, 0.012, 6), new THREE.MeshBasicMaterial({ color: '#1A0E08' })); me.position.y = 0.036; me.raycast = function () {}; G.add(me);
      var fl = new THREE.Mesh(new THREE.LatheGeometry([[0, 0.030], [0.0035, 0.034], [0.0056, 0.041], [0.0060, 0.047], [0.0048, 0.058], [0.0026, 0.070], [0.0009, 0.080], [0, 0.084]].map(function (p) { return new V(p[0], p[1]); }), 14), new THREE.ShaderMaterial({ uniforms: { k: { value: 1 } },
        vertexShader: 'varying float vH; varying vec3 vN, vV; void main() { vH = (position.y - 0.030) / 0.054; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
        fragmentShader: 'uniform float k; varying float vH; varying vec3 vN, vV; void main() { float c = pow(max(dot(normalize(vN), vV), 0.0), 0.7); vec3 b = mix(vec3(0.16, 0.24, 0.75), vec3(2.3, 1.18, 0.36), smoothstep(0.02, 0.30, vH)); gl_FragColor = vec4(b * k * (0.45 + 0.85 * c) * (1.0 - 0.45 * vH), 1.0);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}' })); fl.raycast = function () {}; G.add(fl);
      var ha = DECOR.halos([[FL[0], FL[1], FL[2], 0.36]])[0]; ha.renderOrder = 5; G.add(ha);
      G.scale.setScalar(0.5); G.position.set(0.128, -0.118, -0.26); G.rotation.z = -0.03;   // à demi-échelle et deux fois plus près : la même image, sans traverser les murs
      G.visible = false; camera.add(G); G.userData = { flamme: fl, halo: ha, lampe: pl, force: pl.intensity, monde: new THREE.Vector3(), k: 0 };
      return G;
    })();
    function porter(t, dt) {   // tenue, vacillement, lueur
      var L = LIEUX[curId], u = bougie.userData, tenue = !!(L.nuit && !show && hooks.bougie && hooks.bougie()), v = reduceMotion ? 1 : 1 + 0.05 * Math.sin(t * 9.1) + 0.035 * Math.sin(t * 23.7 + 1.3) + 0.02 * Math.sin(t * 41.0);
      u.k += ((tenue ? 1 : 0) - u.k) * Math.min(1, dt * 3); if (!tenue && u.k < 0.01) u.k = 0;
      bougie.visible = u.k > 0; bougie.position.set(Math.min(0.128, 0.19 * Math.tan(camera.fov * Math.PI / 360) * camera.aspect), -0.118 - 0.12 * (1 - u.k) + bob * 0.2, -0.26); u.lampe.intensity = u.force * u.k * v; if (!DECOR.bougie) return;
      u.flamme.localToWorld(u.monde.set(0, 0.055, 0)); DECOR.bougie.uBoP.value.copy(u.monde); DECOR.bougie.uBoC.value.set(ROUX.r, ROUX.g, ROUX.b).multiplyScalar(clarte(1.5, 1) * u.k * v);
      if (!u.k) return; u.flamme.scale.set(1, v * v, 1); u.flamme.material.uniforms.k.value = 1 / expo; u.halo.material.opacity = 0.4 * v;
      bougie.children.forEach(function (c) { if (c.material === undefined || !c.material.vertexColors) return; c.material.color.setScalar(1.35 * v / expo); });
    }

    // Le feuillet de la Risala, glissé sous la natte : une page écrite, un peu ondulée
    function feuillet() {
      var g = new THREE.PlaneGeometry(0.20, 0.27, 10, 12), p = g.attributes.position, u = g.attributes.uv, i, t = once('ecrits', function () { var q = new THREE.TextureLoader().load('assets/gens/ecrits.webp'); q.encoding = THREE.sRGBEncoding; q.anisotropy = 8; return q; }), G = new THREE.Group();
      for (i = 0; i < p.count; i++) { var x = p.getX(i), y = p.getY(i); p.setZ(i, 0.004 + 0.006 * Math.sin(x * 21 + y * 9) * Math.sin(y * 17 + 0.6) + 0.5 * Math.max(0, x - 0.05) * Math.max(0, x - 0.05) * 4); u.setXY(i, (262 + u.getX(i) * 243) / 768, 1 - (6 + (1 - u.getY(i)) * 360) / 512); }
      g.computeVertexNormals(); var m = mesh(g, std({ map: t, color: '#E6D3AC', roughness: 0.95, side: THREE.DoubleSide }), 0, 0, 0, 0, G); m.rotation.x = -Math.PI / 2; m.castShadow = false;
      G.position.set(-3.78, NIV1 + 0.014, -7.9); G.rotation.y = 0.45; G.userData.haut = 0.5; aoDisc(0.17, 0, -0.002, 0, G, 0.42); return add(G);
    }

    // L'œil s'habitue à ce qu'il regarde. Dedans et la nuit, l'exposition a été relevée d'avance dans huit directions
    // (tools/visite/exposer-jeu.js) ; dehors, elle s'ouvre devant les baies sombres (regards).
    var expo = 0.62, dirV = new THREE.Vector3();
    function exposition() {
      var c = camera.position, L = LIEUX[curId], E = L.expo && L.expo[curId], e = lay.e || 0.62;
      if (E && E.length) {
        var s = 0, w = 0, k = ((P.yaw / TAU * 8) % 8 + 8) % 8, a = Math.floor(k), f = k - a, b = (a + 1) % 8;
        E.forEach(function (p) { var q = 1 / ((p[0] - P.x) * (p[0] - P.x) + (p[1] - P.z) * (p[1] - P.z) + 0.02); s += q * (Math.log(p[2][a % 8]) * (1 - f) + Math.log(p[2][b]) * f); w += q; }); e = Math.exp(s / w);
      }
      if (lay.regards) camera.getWorldDirection(dirV);
      (lay.regards || []).forEach(function (r) {
        var k = r[0], d = (r[1] - c[k]) / dirV[k]; if (!(d > 0) || d > r[7]) return;
        var u = k === 'x' ? 'z' : 'x', w = k === 'y' ? 'z' : 'y', a = c[u] + dirV[u] * d, b = c[w] + dirV[w] * d, q = Math.max(r[2] - a, a - r[3], r[4] - b, b - r[5], 0);   // écart au bord de l'ouverture
        e = Math.max(e, 0.62 + (r[6] - 0.62) * Math.max(0, 1 - q / 0.7) * Math.min(1, 2 * (1 - d / r[7])));
      });
      return e / (1 + 0.35 * bougie.userData.k);   // la bougie suffit à y voir de près
    }
    function habituer(dt) { var e = exposition(); expo = dt === undefined ? e : expo + (e - expo) * Math.min(1, dt * 2.4); renderer.toneMappingExposure = expo; }

    /* ---------- personnages ---------- */
    // Regard, paupières, lèvres et gestes : gens3d.js (vivre). Ici : qui parle, à qui, et vers où se tourne le corps.
    var speaker = null, interlocuteur = null, visage = new THREE.Vector3();
    function animer(n, t, dt) {
      if (!n.fig.userData.gens) return;
      var dx = P.x - n.x, dz = P.z - n.z, d = Math.hypot(dx, dz), engage = interlocuteur === n.who, autre = null;
      if (!n.seated) {   // la tête suit d'abord ; le corps ne pivote que si l'écart devient trop grand
        var a = n.fig.rotation.y, but = !show && (engage || d < 4.5) ? Math.atan2(dx, dz) : n.yaw0, e = angDiff(a, but);
        if (!n.pivote && Math.abs(e) > (engage ? 0.45 : 0.75)) n.pivote = true; if (n.pivote) { n.cap = a + e; if (Math.abs(e) < 0.12) n.pivote = false; }
        n.vit += (7 * angDiff(a, n.cap) - 5.3 * n.vit) * dt; n.fig.rotation.y = a + n.vit * dt; if (n.pente) GENS.pencher(n.fig, n.pente[0], n.pente[1]);
      }
      if (speaker && speaker !== 'player' && !engage) npcs.forEach(function (q) { if (q.who === speaker) autre = visage.set(q.x, q.y + q.tete, q.z); });
      GENS.vivre(n.fig, { t: t, dt: dt, cible: show ? null : camera.position, d: d, parle: !!speaker && n.who === speaker, ecoute: speaker === 'player' && engage, engage: engage, autre: autre, calme: reduceMotion });
    }
    // Le joueur s'adresse à quelqu'un, ou touche un objet
    function agir(o) { faceTo(o); if (o.npc) interlocuteur = o.npc.who; hooks.interact(o.def); }

    /* ---------- chargement d'un lieu ---------- */

    function disposeTree(o) {
      o.traverse(function (n) {
        if (n.geometry) n.geometry.dispose();
        if (n.material) (Array.isArray(n.material) ? n.material : [n.material]).forEach(function (m) {
          var cached = false; for (var k in MATS) if (MATS[k] === m) cached = true;
          if (!cached) { if (n.userData.ownTex && m.map) m.map.dispose(); m.dispose(); }
        });
      });
    }
    // suite : on passe dans la pièce voisine, seuls les repères et les zones à toucher changent
    function clear(suite) {
      if (!suite) {
        npcs.forEach(function (n) { if (n.fig.userData.gens) { world.remove(n.fig); GENS.liberer(n.fig); } }); interlocuteur = null; npcs = [];
        disposeTree(world); while (world.children.length) world.remove(world.children[0]);
      }
      disposeTree(proxies); while (proxies.children.length) proxies.remove(proxies.children[0]);
      objs = []; huntMarks = []; hunt = null; focus = hover = approachO = ring = hintS = null; if (!suite) walkTo = null;
    }

    function sparkSprite(size) {
      var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: txSpark(), transparent: true, depthTest: false, depthWrite: false }));
      s.scale.set(size, size, 1); s.renderOrder = 10; s.raycast = function () {};
      if (post) post.overlay(s);   // repère net, dessiné après l'occlusion
      return s;
    }

    function load(id, ctx, suite) {
      var L = LIEUX[id]; suite = !!suite && LIEUX[curId] === L;
      clear(suite);
      curId = id; lay = PLANS[id]; lay.id = id; lay.pret = suite;
      if (!suite) {
        monter(id);
        // personnages : leur place est réservée ; ils y apparaissent dès que leurs fichiers sont reçus (peupler)
        Object.keys(L.gens).forEach(function (k) {
          var p = L.gens[k], y = p[3] || 0, fig = new THREE.Group(), assis = YEUX[k] < 1, a = p[2] || 0, pente = L.pente && L.pente[k] || null;
          fig.position.set(p[0], y, p[1]); fig.rotation.y = a; world.add(fig);
          npcs.push({ key: k, who: k.replace(/\d+$/, ''), fig: fig, la: true, tete: YEUX[k], pied: aoDisc(assis ? 0.92 : 0.27, p[0], y + (assis ? 0.001 : 0.002), p[1], null, L.nuit ? 0.6 : 0.42), x: p[0], y: y, z: p[1], abri: !!(L.abri && L.abri[k]), pente: pente, yaw0: a, cap: a, vit: 0, def: null, seated: assis });
          if (pente) npcs[npcs.length - 1].pied.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(-pente[0], 1, -pente[1]).normalize());
        });
      }
      npcs.forEach(function (n) { n.def = (ctx && ctx.npcs || []).filter(function (d) { return d.who === n.who; })[0] || n.def; });
      // objets du jeu
      (ctx && ctx.objects || []).forEach(function (def) {
        var a = lay.anchor && lay.anchor[def.id];
        if (!a) return;
        var o = { def: def, r: a.r || 2.6, npc: null, mesh: L.choses && L.choses[def.id] || null, pied: a.pied || null };
        if (a.npc) {
          var n = npcs.filter(function (x) { return x.key === a.npc; })[0];
          if (!n) return;
          o.npc = n; o.pos = new THREE.Vector3(n.x, n.y + n.tete - 0.25, n.z); o.r = a.r || 2.8;
          o.size = n.seated ? [1.1, 1.3, 1.1] : [0.8, 1.9, 0.8];
          o.top = n.y + n.tete + 0.5;
        } else {
          o.pos = new THREE.Vector3(a.p[0], a.p[1], a.p[2]); o.size = a.box || [1, 1.6, 1]; o.top = a.p[1] + o.size[1] / 2 + 0.35;
        }
        var px = new THREE.Mesh(new THREE.BoxGeometry(o.size[0], o.size[1], o.size[2]), new THREE.MeshBasicMaterial());
        px.visible = false; px.userData.obj = o;
        px.position.set(o.pos.x, o.npc ? o.npc.y + o.size[1] / 2 : o.pos.y, o.pos.z);
        proxies.add(px); o.proxy = px;
        o.marker = sparkSprite(0.42); o.marker.position.set(o.pos.x, o.top, o.pos.z); proxies.add(o.marker);
        if (a.haut) o.niv = [{ p: a.p, pied: a.pied }, a.haut];
        objs.push(o);
      });
      if (L.choses) Object.keys(L.choses).forEach(function (k) { L.choses[k].visible = false; });
      if (suite) { passIn = passAt(P.x, P.z); refresh(); }
      else {
        renderer.shadowMap.needsUpdate = true;
        spawn('');
        refresh();
        if (avance(id) === 1) { peupler(); lay.pret = true; }
        montrer();
      }
      if (post) post.refresh();
      // puis, d'avance, la pièce voisine et le lieu suivant
      amener(id).then(function () { return (ENSUITE[id] || []).reduce(function (q, s) { return q.then(function () { if (curId === id) return amener(s); }); }, Promise.resolve()); }).catch(function () { /* signalé par pret() ; le lieu suivant sera redemandé en y entrant */ });
      return lay;
    }
    // Hauteur du sol sous les pieds, et des yeux
    function sol(x, z) { return lay && lay.sol ? lay.sol(x, z) : 0; }

    // Passages : franchir un arc, une porte, un escalier mène au lieu suivant (une fois par entrée dans la zone).
    var passIn = null;
    function passAt(x, z) {
      var ps = lay && lay.pass; if (!ps) return null;
      for (var k in ps) { var r = ps[k]; if (x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3]) return k; }
      return null;
    }
    // La scène id est la pièce voisine (même décor), ses personnages sont là : on peut y entrer sans rideau
    function voisin(id) { return !!curId && id !== curId && LIEUX[id] === LIEUX[curId] && avance(id) === 1; }
    function checkPass() {
      var k = passAt(P.x, P.z);
      if (k && k !== passIn) {
        passIn = k;
        var o = objs.filter(function (x) { return x.def.id === k && x.on; })[0], v = lay.voisin && lay.voisin[k];
        if (o) { if (!v || !voisin(v.id)) { keys = {}; walkTo = null; } approachO = null; hooks.interact(o.def); }
      } else if (!k) passIn = null;
    }
    // Passer dans la pièce voisine : « ici » si l'on est déjà dans l'embrasure, « marche » si l'on s'y rend à pied (sinon : ce qu'il faut
    // faire si le chemin est barré), rien si ce n'est pas possible.
    function passer(id, sinon) {
      var q = lay.voisin || {}, k = Object.keys(q).filter(function (n) { return q[n].id === id; })[0], v = q[k]; if (!k || !voisin(id)) return '';
      if (passAt(P.x, P.z) === k) return 'ici';
      walkTo = { x: v.par[0][0], z: v.par[0][1], sinon: sinon, suite: { x: v.par[1][0], z: v.par[1][1], sinon: sinon } }; approachO = null; stuck = 0; return 'marche';
    }
    function spawn(name) {
      var s = (lay.spawn && (lay.spawn[name] || lay.spawn[Object.keys(lay.spawn)[0]])) || [0, 0, 0];
      P.x = s[0]; P.z = s[1]; P.yaw = s[2]; P.pitch = s[3] != null ? s[3] : -0.04; P.y = sol(P.x, P.z);
      walkTo = approachO = null;
      passIn = passAt(P.x, P.z); placer();
    }
    // La caméra à la place du joueur, l'exposition déjà faite à ce lieu
    function placer() { camera.position.set(P.x, P.y + EYE, P.z); camera.rotation.set(P.pitch, P.yaw, 0); camera.updateMatrixWorld(); habituer(); }

    function refresh() {
      npcs.forEach(function (n) { n.la = n.def && n.def.show ? !!n.def.show() : true; n.fig.visible = n.la; if (n.pied) n.pied.visible = n.la; });
      objs.forEach(function (o) {
        var on = (!o.def.show || o.def.show()) && (!o.npc || o.npc.la);
        o.on = on;
        o.marker.visible = on && !!(o.def.quest && o.def.quest());
        if (o.mesh) o.mesh.visible = on;
      });
      renderer.shadowMap.needsUpdate = true;
      if (focus && !focus.on) focus = null;
    }

    /* ---------- déplacements ---------- */

    function dans(r, x, z, m) {
      for (var i = 0; i < r.length; i++) if (x >= r[i][0] + m && x <= r[i][2] - m && z >= r[i][1] + m && z <= r[i][3] - m) return true;
      return false;
    }
    function insideWalk(x, z, m) { return dans(lay.walk, x, z, m); }
    // Distance libre autour du point : jusqu'au premier obstacle ou à la première personne
    function degage(x, z) {
      var g = 9, b = lay.block || [], i, o, n, dx, dz;
      for (i = 0; i < b.length; i++) { o = b[i]; if (o.r) { dx = x - o.x; dz = z - o.z; g = Math.min(g, Math.sqrt(dx * dx + dz * dz) - o.r); } else g = Math.min(g, Math.max(o[0] - x, x - o[2], o[1] - z, z - o[3])); }
      for (i = 0; i < npcs.length; i++) { n = npcs[i]; if (n.la) { dx = x - n.x; dz = z - n.z; g = Math.min(g, Math.sqrt(dx * dx + dz * dz) - (n.seated ? 0.55 : 0.4)); } }
      return g;
    }
    // Peut-on se tenir là, en venant d'un sol de hauteur y, à g mètres au moins des obstacles ?
    function libre(x, z, y, g) { return insideWalk(x, z, 0.22) && (!lay.sol || Math.abs(sol(x, z) - y) <= 0.5) && degage(x, z) >= g; }
    function free(x, z) { return libre(x, z, sol(P.x, P.z), 0.22); }

    /* Itinéraire du joueur jusqu'au point w, ou jusqu'à portée de l'objet visé : A* sur une grille de 15 cm, puis chemin tendu comme un
       fil. Le bassin, les colonnes et les personnes sont contournés à bonne distance ; on ne traverse pas un passage par mégarde.
       Renvoie la suite des points à rejoindre, ou null. Si le but est hors d'atteinte : l'endroit accessible le plus proche. */
    var PAS = 0.15, COTE = 512, cout = null, venu = null;
    function empiler(T, f, k) { var i = T.length, p; T.push(null); while (i && T[p = (i - 1) >> 1][0] > f) { T[i] = T[p]; i = p; } T[i] = [f, k]; }
    function depiler(T) { var r = T[0], q = T.pop(), n = T.length, i = 0, c; if (n) { while ((c = 2 * i + 1) < n) { if (c + 1 < n && T[c + 1][0] < T[c][0]) c++; if (T[c][0] >= q[0]) break; T[i] = T[c]; i = c; } T[i] = q; } return r[1]; }
    function portee(o) { return Math.min(o.r * 0.6, 1.5); }
    function tracer(w) {
      var but = approachO && !approachO.pied ? approachO : null, pr = but ? portee(but) - 0.04 : 0, bx = but ? but.pos.x : w.x, bz = but ? but.pos.z : w.z;
      var ici = passAt(P.x, P.z), la = passAt(w.x, w.z), M = COTE / 2, dep = M * COTE + M, T = [], pres = dep, dp = 1e9, fin = -1, L = [], R = [], k, a, s;
      function interdit(x, z) { var q = passAt(x, z); return !!q && q !== ici && q !== la; }
      function reste(x, z) { return Math.max(0, Math.sqrt((bx - x) * (bx - x) + (bz - z) * (bz - z)) - pr); }
      if (!cout) { cout = new Float32Array(COTE * COTE); venu = new Int32Array(COTE * COTE); }
      cout.fill(1e9); cout[dep] = 0; venu[dep] = -1; empiler(T, 0, dep);
      while (T.length && fin < 0) {
        k = depiler(T); var i = k % COTE, j = (k - i) / COTE, x = P.x + (i - M) * PAS, z = P.z + (j - M) * PAS, y = sol(x, z), d = reste(x, z), c = cout[k];
        if (c < 0) continue;
        cout[k] = -1;   // vu
        if (d < dp - 1e-4) { dp = d; pres = k; }
        if (but ? !d && !(lay.niveaux && Math.abs(but.pos.y - y - 1.2) > 2.2) : Math.abs(bx - x) <= PAS * 0.51 && Math.abs(bz - z) <= PAS * 0.51) { fin = k; break; }
        for (var u = -1; u < 2; u++) for (var v = -1; v < 2; v++) {
          var n = k + v * COTE + u, nx = x + u * PAS, nz = z + v * PAS, g;
          if (i + u < 0 || i + u >= COTE || j + v < 0 || j + v >= COTE || cout[n] <= c || !insideWalk(nx, nz, 0.22) || Math.abs(sol(nx, nz) - y) > 0.5 || (g = degage(nx, nz)) < 0.225 || interdit(nx, nz)) continue;
          if (u && v && !(libre(nx, z, y, 0.22) && libre(x, nz, y, 0.22))) continue;   // on ne coupe pas les angles
          g = c + (u && v ? 1.4142 : 1) * PAS * (g < 0.34 ? 2.5 : 1);
          if (g < cout[n] - 1e-5) { cout[n] = g; venu[n] = k; empiler(T, g + reste(nx, nz), n); }
        }
      }
      for (k = fin < 0 ? pres : fin; k >= 0; k = venu[k]) L.unshift([P.x + (k % COTE - M) * PAS, P.z + (Math.floor(k / COTE) - M) * PAS]);
      if (fin >= 0 && !but && libre(bx, bz, sol(bx, bz), 0.22)) { if (L.length > 1) L.pop(); L.push([bx, bz]); }
      if (L.length < 2) return null;
      function vue(a, b) {
        var m = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.04), y = sol(a[0], a[1]), g = Math.min(0.34, degage(a[0], a[1]), degage(b[0], b[1])) - 0.01;
        for (var i = 1; i < m; i++) { var x = a[0] + (b[0] - a[0]) * i / m, z = a[1] + (b[1] - a[1]) * i / m; if (!libre(x, z, y, g) || interdit(x, z)) return false; y = sol(x, z); }
        return true;
      }
      for (a = L[0], k = 2; k < L.length; k++) if (!vue(a, L[k])) { a = L[k - 1]; R.push(a); }
      R.push(L[L.length - 1]);
      for (s = w.suite || null, k = R.length - 1; k >= 0; k--) s = { x: R[k][0], z: R[k][1], trace: true, sinon: w.sinon, suite: s };
      return s;
    }
    // Le chemin est barré : on s'arrête là, assez près peut-être
    function renoncer() { var o = approachO, w = walkTo; if (o && distTo(o) <= o.r + 0.6) arrive(); else { walkTo = approachO = null; if (w && w.sinon) w.sinon(); } }
    function angDiff(a, b) { var d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }
    function autreNiveau(o) { return !!lay.niveaux && Math.abs(o.pos.y - P.y - 1.2) > 2.2; }   // à l'étage du dessus ou du dessous
    function distTo(o) { return autreNiveau(o) ? 99 : Math.hypot(o.pos.x - P.x, o.pos.z - P.z); }
    // Se tourner vers l'objet ou la personne, en douceur. On vise le visage, placé au-dessus du cadre de dialogue.
    var vise = null;
    function faceTo(o) {
      var dx = o.pos.x - P.x, dz = o.pos.z - P.z, d = Math.max(0.6, Math.hypot(dx, dz));
      vise = { yaw: Math.atan2(-dx, -dz), pitch: o.npc ? Math.max(-0.75, Math.min(0.2, Math.atan2(o.npc.y + o.npc.tete - sol(P.x, P.z) - EYE, d) - 0.13)) : null, t: 0 };
    }
    function viser(dt) {
      if (!vise) return;
      vise.t += dt; var k = Math.min(1, dt * 7);
      P.yaw += angDiff(P.yaw, vise.yaw) * k; if (vise.pitch !== null) P.pitch += (vise.pitch - P.pitch) * k;
      if (vise.t > 0.9 || drag) vise = null;
    }
    function approach(o) {
      var dx = o.pos.x - P.x, dz = o.pos.z - P.z, d = Math.hypot(dx, dz) || 1;
      walkTo = o.pied ? { x: o.pied[0], z: o.pied[1] } : { x: o.pos.x - dx / d * Math.min(o.r * 0.55, 1.3), z: o.pos.z - dz / d * Math.min(o.r * 0.55, 1.3) };
      approachO = o; stuck = 0;
    }
    function arrive() {
      var o = approachO; walkTo = null; approachO = null;
      if (o && o.on && distTo(o) <= o.r + 0.6) { agir(o); }
    }
    function move(dt) {
      var f = (keys.f ? 1 : 0) - (keys.b ? 1 : 0), s = (keys.r ? 1 : 0) - (keys.l ? 1 : 0), turn = (keys.tl ? 1 : 0) - (keys.tr ? 1 : 0);
      if (turn) P.yaw += turn * 1.8 * dt;
      var vx = 0, vz = 0, sp = keys.run ? 3.2 : 2.0;
      if (f || s) {
        walkTo = approachO = null;
        var fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
        vx = fx * f + rx * s; vz = fz * f + rz * s;
        var l = Math.hypot(vx, vz); vx = vx / l * sp; vz = vz / l * sp;
      } else if (walkTo && approachO && distTo(approachO) <= portee(approachO)) arrive();
      else if (walkTo) {
        if (!walkTo.trace) { var voulu = walkTo; walkTo = tracer(voulu); stuck = 0; if (!walkTo) { walkTo = voulu; renoncer(); } }
        if (walkTo) {
          var dx = walkTo.x - P.x, dz = walkTo.z - P.z, d = Math.hypot(dx, dz);
          if (d < 0.1) { if (walkTo.suite) walkTo = walkTo.suite; else if (approachO) arrive(); else walkTo = null; stuck = 0; }
          else {
            if (walkTo.mieux === undefined || d < walkTo.mieux - 0.004) { walkTo.mieux = d; stuck = 0; } else stuck += dt;   // avance-t-on encore ?
            if (stuck > 0.5) renoncer();
            else { sp = Math.min(sp, d / Math.max(dt, 0.001)); vx = dx / d * sp; vz = dz / d * sp; P.yaw += angDiff(P.yaw, Math.atan2(-dx, -dz)) * Math.min(1, dt * 5); }
          }
        }
      }
      walking = false;
      if (vx || vz) {
        var nx = P.x + vx * dt, nz = P.z + vz * dt, moved = true;
        if (free(nx, nz)) { P.x = nx; P.z = nz; }
        else if (free(nx, P.z) && Math.abs(vx) > 0.05) P.x = nx;
        else if (free(P.x, nz) && Math.abs(vz) > 0.05) P.z = nz;
        else {
          // contourner l'obstacle : essayer en biais, à gauche puis à droite
          moved = false;
          [0.8, -0.8, 1.4, -1.4].some(function (a) {
            var c = Math.cos(a), sn = Math.sin(a), tx = P.x + (vx * c - vz * sn) * dt, tz = P.z + (vx * sn + vz * c) * dt;
            if (free(tx, tz)) { P.x = tx; P.z = tz; moved = true; return true; }
            return false;
          });
        }
        if (moved) { checkPass(); walking = true; stepT += dt; bobPhase += dt * 8.5; if (stepT > 0.46) { stepT = 0; if (hooks.step) hooks.step(); } }
      }
      bob = reduceMotion ? 0 : walking ? Math.sin(bobPhase) * 0.022 : bob * 0.85;
    }

    /* ---------- regard, pointeur, focus ---------- */

    var drag = null, pointers = {}, hoverT = 0;
    function setNDC(cx, cy) { var r = renderer.domElement.getBoundingClientRect(); ndc.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1); }
    function pick(cx, cy, objectsOnly) {
      setNDC(cx, cy);
      raycaster.setFromCamera(ndc, camera);
      raycaster.far = 700;
      if (!objectsOnly && hunt) {
        // les étincelles de la chasse restent cliquables même derrière un muret
        var hh = raycaster.intersectObjects([proxies], true).filter(function (h) { return h.object.userData.huntProxy; })[0];
        if (hh) return { hunt: hh.object.userData.huntProxy, point: hh.point };
      }
      raycaster.far = 60;
      var L = LIEUX[curId], hits = raycaster.intersectObjects(objectsOnly ? [proxies] : [proxies, L.solide].filter(Boolean), true);
      for (var i = 0; i < hits.length; i++) {
        var h = hits[i], o = h.object;
        if (o.userData.huntProxy) { if (objectsOnly) continue; return { hunt: o.userData.huntProxy, point: h.point }; }
        if (o.userData.obj) { if (o.userData.obj.on) return { obj: o.userData.obj, point: h.point }; continue; }
        if (objectsOnly) continue;
        if (o !== L.solide) continue;
        var m = o.userData.matieres[h.faceIndex], hn = Object.keys(lay.arts || {}).filter(function (a) { return lay.arts[a].test(m); })[0] || null;   // zellige, stuc, cèdre ou marbre sous le doigt
        return { hunt: hn, point: h.point };
      }
      return null;
    }
    var cvs = renderer.domElement;
    cvs.addEventListener('pointerdown', function (e) {
      pointers[e.pointerId] = true;
      try { cvs.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: false };
    });
    cvs.addEventListener('pointermove', function (e) {
      if (drag && pointers[e.pointerId]) {
        var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > (e.pointerType === 'mouse' ? 6 : 14)) drag.moved = true;
        if (drag.moved && !show && hooks.canMove()) {
          var k = (camera.fov * Math.PI / 180) / cvs.clientHeight;
          P.yaw += dx * k; P.pitch = Math.max(-1.2, Math.min(1.2, P.pitch + dy * k));
        }
        drag.x = e.clientX; drag.y = e.clientY;
        return;
      }
      if (e.pointerType === 'mouse' && hooks.canMove() && !show) {
        var nowT = performance.now();
        if (nowT - hoverT < 60) return;
        hoverT = nowT;
        var h = pick(e.clientX, e.clientY);
        hover = h && h.obj ? h.obj : null;
        cvs.style.cursor = hover || (h && h.hunt && hunt && hunt.left.indexOf(h.hunt) !== -1) ? 'pointer' : 'grab';
      }
    });
    function up(e) {
      delete pointers[e.pointerId];
      if (!drag) return;
      var d = drag; drag = null;
      if (!d.moved && performance.now() - d.t < 700) click(e.clientX, e.clientY);
    }
    cvs.addEventListener('pointerup', up);
    cvs.addEventListener('pointercancel', function (e) { delete pointers[e.pointerId]; drag = null; });
    cvs.addEventListener('pointerleave', function () { hover = null; });
    cvs.addEventListener('wheel', function (e) { e.preventDefault(); camera.fov = Math.max(45, Math.min(85, camera.fov + e.deltaY * 0.02)); camera.updateProjectionMatrix(); }, { passive: false });

    function click(cx, cy) {
      if (!hooks.canMove() || show) return;
      var h = pick(cx, cy);
      if (!h) return;
      if (hunt && h.hunt && hunt.left.indexOf(h.hunt) !== -1) { hooks.hunt(h.hunt); return; }
      if (h.obj) { if (distTo(h.obj) <= h.obj.r) agir(h.obj); else approach(h.obj); return; }
      // un clic sur le devant d'une marche vaut un clic sur le sol
      var x = h.point.x, z = h.point.z;
      function aller(x, z, p) { if (Math.abs(h.point.y - sol(x, z)) > 0.35) return false; walkTo = { x: x, z: z }; approachO = null; stuck = 0; showRing(p); return true; }
      if (insideWalk(x, z, 0.22) && aller(x, z, h.point)) return;
      // le sol de la pièce voisine, vu par la porte : on franchit la porte, puis on y va
      if (Object.keys(lay.voisin || {}).some(function (k) {
        var v = lay.voisin[k], q = PLANS[v.id]; if (!voisin(v.id) || !dans(q.walk, x, z, 0.22) || Math.abs(h.point.y - (q.sol ? q.sol(x, z) : 0)) > 0.35) return false;
        walkTo = { x: v.par[0][0], z: v.par[0][1], suite: { x: v.par[1][0], z: v.par[1][1], suite: { x: x, z: z } } }; approachO = null; stuck = 0; showRing(h.point); return true;
      })) return;
      // au pied d'un mur ou d'un meuble : on va juste à côté
      var pres = lay.walk.map(function (w) { var a = borne(x, w[0] + 0.23, w[2] - 0.23), b = borne(z, w[1] + 0.23, w[3] - 0.23); return [Math.hypot(a - x, b - z), a, b]; }).sort(function (a, b) { return a[0] - b[0]; })[0];
      if (pres[0] < 0.9) aller(pres[1], pres[2], new THREE.Vector3(pres[1], sol(pres[1], pres[2]), pres[2]));
    }
    function showRing(p) {
      if (!ring) {
        ring = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.22, 32), new THREE.MeshBasicMaterial({ color: '#F2C46A', transparent: true, opacity: 0.9, depthWrite: false }));
        ring.rotation.x = -Math.PI / 2; ring.raycast = function () {}; proxies.add(ring); if (post) post.overlay(ring);
      }
      ring.position.set(p.x, p.y + 0.02, p.z); ringT = 1; ring.visible = true;
    }

    function updateFocus() {
      var best = null, bs = 1e9, fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
      objs.forEach(function (o) {
        if (!o.on || autreNiveau(o)) return;
        var dx = o.pos.x - P.x, dz = o.pos.z - P.z, d = Math.hypot(dx, dz);
        if (d > o.r) return;
        var c = d > 0.01 ? (dx * fx + dz * fz) / d : 1, ang = Math.acos(Math.max(-1, Math.min(1, c)));
        if (ang > 0.7 && d > 1.1) return;
        var sc = d + ang * 2.2;
        if (sc < bs) { bs = sc; best = o; }
      });
      focus = (hover && hover.on) ? hover : best;
    }

    var promptEl = hooks.promptEl;
    function placePrompt() {
      if (!promptEl) return;
      if (!focus || !hooks.canMove() || show) { promptEl.hidden = true; return; }
      tmp.set(focus.pos.x, focus.top - 0.2, focus.pos.z).project(camera);
      if (tmp.z > 1 || Math.abs(tmp.x) > 1.1 || Math.abs(tmp.y) > 1.1) { promptEl.hidden = true; return; }
      var r = cvs.getBoundingClientRect(), near = distTo(focus) <= focus.r;
      var html = (near ? '<kbd>E</kbd>' : '<kbd class="far">→</kbd>') + hooks.label(focus.def);
      promptEl.hidden = false;
      if (promptEl._html !== html) { promptEl.innerHTML = html; promptEl._html = html; promptEl._l = promptEl.offsetWidth / 2 + 10; promptEl._h = promptEl.offsetHeight; }
      promptEl.classList.toggle('far', !near);
      // entière à l'écran, et jamais sous la barre du haut
      promptEl.style.left = Math.max(promptEl._l, Math.min(r.width - promptEl._l, (tmp.x + 1) / 2 * r.width)) + 'px';
      promptEl.style.top = Math.max(68 + promptEl._h, Math.min(r.height - 8, (1 - tmp.y) / 2 * r.height)) + 'px';
    }

    /* ---------- chasse aux quatre arts ---------- */

    function setHunt(h) {
      huntMarks.forEach(function (m) { (m.parent || proxies).remove(m); if (m.material) m.material.dispose(); if (m.geometry) m.geometry.dispose(); });
      huntMarks = [];
      hunt = h && h.left ? h : null;
      if (!h || !lay || !lay.huntPos) return;
      // une étincelle dorée (cliquable) sur chaque art encore à trouver
      (h.left || []).forEach(function (id) {
        var p = lay.huntPos[id]; if (!p) return;
        var sz = (lay.huntSizes && lay.huntSizes[id]) || lay.huntSize || 0.55;
        var sp = sparkSprite(sz); sp.position.set(p[0], p[1], p[2]); sp.userData.huntSpark = sz; proxies.add(sp); huntMarks.push(sp);
        var px = new THREE.Mesh(new THREE.SphereGeometry(sz, 10, 8), new THREE.MeshBasicMaterial());
        px.visible = false; px.userData.huntProxy = id; px.position.copy(sp.position); proxies.add(px); huntMarks.push(px);
      });
      (h.found || []).forEach(function (id) {
        var p = lay.huntPos[id]; if (!p) return;
        var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: txCheck(), transparent: true, depthTest: false }));
        var cs = ((lay.huntSizes && lay.huntSizes[id]) || lay.huntSize || 0.55) * 0.6; s.scale.set(cs, cs, 1); s.position.set(p[0], p[1], p[2]); s.renderOrder = 11; s.raycast = function () {};
        if (post) post.overlay(s);
        proxies.add(s); huntMarks.push(s);
      });
    }
    var hintS = null, hintT = 0;
    function hint(id) {
      var p = lay && lay.huntPos && lay.huntPos[id]; if (!p) return;
      // on revient au centre de la cour, d'où les quatre arts sont visibles
      if (lay.huntView && Math.hypot(P.x - lay.huntView[0], P.z - lay.huntView[1]) > 1.2) { P.x = lay.huntView[0]; P.z = lay.huntView[1]; walkTo = approachO = null; }
      if (!hintS) { hintS = sparkSprite(0.9); proxies.add(hintS); }
      hintS.position.set(p[0], p[1], p[2]); hintT = 2.6; hintS.visible = true;
      var dx = p[0] - P.x, dz = p[2] - P.z; P.yaw = Math.atan2(-dx, -dz);
      P.pitch = Math.max(-0.8, Math.min(0.9, Math.atan2(p[1] - sol(P.x, P.z) - EYE, Math.hypot(dx, dz))));
    }

    /* ---------- vitrine de l'écran titre ---------- */

    function showcase(on) {
      if (on) { if (curId !== 'parvis') load('parvis', null); show = { t0: performance.now() }; }
      else show = null;
    }

    /* ---------- boucle ---------- */

    function frame(now, active) {
      var dt = Math.min(0.05, (now - last) / 1000), t = now / 1000;
      last = now;
      if (!lay) return;
      if (show && lay.title) {
        var k = (now - show.t0) / 1000, ti = lay.title, u = reduceMotion ? 0 : 0.5 - 0.5 * Math.cos(k * 0.07);
        camera.position.set(ti.de[0] + (ti.a[0] - ti.de[0]) * u, ti.de[1] + (ti.a[1] - ti.de[1]) * u + Math.sin(k * 0.2) * 0.04, ti.de[2] + (ti.a[2] - ti.de[2]) * u);
        camera.lookAt(ti.cible[0], ti.cible[1], ti.cible[2]);
        if (host.clientWidth > 760) camera.rotateOnWorldAxis(HAUT, document.documentElement.dir === 'rtl' ? -0.42 : 0.42);   // le portail se tient du côté laissé libre par le texte
      } else {
        if (active) move(dt); else { walkTo = approachO = null; walking = false; }
        viser(dt);
        updateFocus();
        var ys = sol(P.x, P.z); P.y = P.y === undefined || Math.abs(ys - P.y) > 1 ? ys : P.y + (ys - P.y) * Math.min(1, dt * 9);   // les marches se montent en douceur
        camera.position.set(P.x, P.y + EYE + bob, P.z);
        camera.rotation.set(P.pitch, P.yaw, 0);
      }
      if (interlocuteur && hooks.canMove()) interlocuteur = null;
      var L = LIEUX[curId], maj = ++frameN % 6 === 0;
      npcs.forEach(function (n) { n.fig.visible = n.la && (!L.voit || L.voit(n, camera.position)); if (n.fig.visible) animer(n, t, dt); });
      objs.forEach(function (o) {
        if (o.niv) { var h = o.niv[P.y > (NIV1 + NIV2) / 2 ? 1 : 0]; if (o.pos.y !== h.p[1]) { o.pos.fromArray(h.p); o.pied = h.pied; o.top = h.p[1] + o.size[1] / 2 + 0.35; o.proxy.position.copy(o.pos); o.marker.position.set(o.pos.x, o.top, o.pos.z); } }   // repère qui suit l'étage où l'on est
        if (o.marker.visible) o.marker.position.y = o.top + Math.sin(t * 2.4) * 0.06;
      });
      huntMarks.forEach(function (m) { if (m.userData.huntSpark) { var k = m.userData.huntSpark * (0.9 + Math.sin(t * 4) * 0.15); m.scale.set(k, k, 1); } });
      if (hintS && hintS.visible) { hintT -= dt; var sc = 0.7 + Math.sin(t * 8) * 0.2; hintS.scale.set(sc, sc, 1); if (hintT <= 0) hintS.visible = false; }
      if (ring && ring.visible) { ringT -= dt * 1.5; ring.material.opacity = Math.max(0, ringT); if (ringT <= 0) ring.visible = false; }
      if (!L.groupe) return;
      cielJour.position.copy(camera.position); cielNuit.position.copy(camera.position); camera.updateMatrixWorld(); DECOR.uCam.value.copy(camera.position); DECOR.uT.value = t;
      if (!show) habituer(dt); else renderer.toneMappingExposure = expo = 0.62;
      porter(t, dt);
      (L.feux || []).forEach(function (m) { m.color.setRGB(2.4, 1.25, 0.42).multiplyScalar(Math.min(1, 1.3 / expo)); });   // une flamme reste une flamme, même quand l'œil s'ouvre dans la nuit
      if (L.halos) L.halos.forEach(function (h, i) { h.material.opacity = Math.min(1, expo / 7) * (reduceMotion ? 0.8 : 0.80 + 0.07 * Math.sin(t * 11 + i * 2.1) + 0.05 * Math.sin(t * 27 + i)); });
      if (L.jet) L.jet.material.uniforms.h.value = renderer.domElement.height;
      if (maj && L.direct) renderer.shadowMap.needsUpdate = true;
      renderer.render(scene, camera);
      if (maj) dessinerOmbres();
      if (post) post.render();
      placePrompt();
    }

    /* ---------- clavier ---------- */

    var KEYMAP = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', KeyD: 'r', ArrowLeft: 'tl', ArrowRight: 'tr', ShiftLeft: 'run', ShiftRight: 'run' };
    function key(e, down) {
      var k = KEYMAP[e.code] || ({ ArrowUp: 'f', ArrowDown: 'b', ArrowLeft: 'tl', ArrowRight: 'tr' })[e.key];
      if (!k) return false;
      keys[k] = down;
      return true;
    }
    function stop() { keys = {}; walkTo = approachO = null; }
    function act() {
      if (!focus) return false;
      if (distTo(focus) <= focus.r) agir(focus); else approach(focus);
      return true;
    }

    return {
      load: load, spawn: spawn, refresh: refresh, frame: frame, key: key, stop: stop, act: act,
      setHunt: setHunt, hint: hint, voisin: voisin, passer: passer,
      huntView: function () { if (lay && lay.huntView) { var v = lay.huntView; P.x = v[0]; P.z = v[1]; P.yaw = v[2]; P.pitch = v[3]; P.y = sol(P.x, P.z); passIn = passAt(P.x, P.z); walkTo = approachO = null; placer(); } }, showcase: showcase, resize: resize,
      // personnage qui parle (clé « who »), « player » quand c'est le joueur, null sinon ; ses lèvres suivent le texte, à « vitesse » lettres par seconde
      talking: function (who, texte, vitesse) {
        speaker = who || null; if (who && who !== 'player') interlocuteur = who;
        npcs.forEach(function (n) { if (texte && n.who === who && n.fig.userData.gens) GENS.dire(n.fig, texte, vitesse, performance.now() / 1000); });
      },
      // la voix en est à la lettre i de la réplique
      mot: function (i) { npcs.forEach(function (n) { if (n.who === speaker && n.fig.userData.gens) GENS.mot(n.fig, i, performance.now() / 1000); }); },
      get id() { return curId; },
      pos: function () { return { x: +P.x.toFixed(2), z: +P.z.toFixed(2), yaw: +P.yaw.toFixed(3), v: lay ? lay.v : undefined }; },   // v : version du plan
      setPos: function (p) { if (p && p.v === lay.v && isFinite(p.x) && isFinite(p.z) && insideWalk(p.x, p.z, 0.2)) { P.x = p.x; P.z = p.z; P.yaw = p.yaw || 0; P.y = sol(P.x, P.z); passIn = passAt(P.x, P.z); placer(); } },
      // décor et personnages du lieu courant prêts (promesse) ; avancement du téléchargement, de 0 à 1
      pret: function () { return amener(curId); }, avance: function () { return lay && lay.pret ? 1 : Math.min(0.99, avance(curId)); },
      interactById: function (id) { var o = objs.filter(function (x) { return x.def.id === id; })[0]; if (o && o.on) { agir(o); return true; } return false; },
      screenOf: function (id) { var p = lay && lay.huntPos && lay.huntPos[id]; if (!p) return null; tmp.set(p[0], p[1], p[2]).project(camera); var r = cvs.getBoundingClientRect(); return { x: r.left + (tmp.x + 1) / 2 * r.width, y: r.top + (1 - tmp.y) / 2 * r.height }; },
      huntClick: function (id) { if (hunt && hunt.left.indexOf(id) !== -1) { hooks.hunt(id); return true; } return false; },
      debug: function () { return { P: P, camera: camera, scene: scene, renderer: renderer, decor: DECOR, decors: Object.keys(LIEUX).map(function (k) { return LIEUX[k].groupe; }), plans: PLANS, gens: Object.keys(LIEUX).reduce(function (q, k) { q[k] = LIEUX[k].gens; return q; }, {}), bougie: bougie, expo: expo, oeil: exposition, lay: lay, pick: pick, sol: sol, chemin: function (x, z) { return tracer({ x: x, z: z }); }, objets: objs, npcs: npcs, focus: focus && focus.def.id, objs: objs.map(function (o) { return o.def.id + (o.on ? '' : '(off)'); }) }; },
    };
  }

  T.monde3d = { supported: supported, create: create };
})();
