/*
 * Talib 1341 — visite virtuelle 3D de la médersa (maquette).
 * Six lieux reliés, regard à 360° (souris, doigt, clavier, gyroscope),
 * points d'information trilingues lus à voix haute, visite guidée, plan.
 * Rendu WebGL (three.js, MIT) ; décors stylisés générés en SVG (visite-art.js).
 * « Voir en vrai » : photos réelles sous licences libres (visite-photos.js), avec leurs crédits.
 */
(function () {
  'use strict';

  var T = window.TALIB, _ = T._, N_ = T.N_, icon = T.icon, VA = T.visiteArt;
  T.initLang();
  var U = VA.U, EYE = 1.6, TAU = Math.PI * 2;
  function $(s) { return document.querySelector(s); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  var session = Math.random().toString(36).slice(2, 10);
  function track(verb, object) {
    var e = { ts: new Date().toISOString(), session: session, site: T.site.id, platform: 'visite', lang: T.lang, verb: verb, object: object };
    if (window.parent && window.parent !== window) { try { window.parent.postMessage({ type: 'talib:event', event: e }, '*'); } catch (err) { /* ignore */ } }
  }

  /* ------------------------------------------------------------------ */
  /* Textes                                                              */
  /* ------------------------------------------------------------------ */

  function stHs(station, id) {
    return function () {
      var s = null;
      T.stations.forEach(function (x) { if (x.id === station) s = x; });
      var h = null;
      s.hotspots.forEach(function (x) { if (x.id === id) h = x; });
      return [h.label, h.fact];
    };
  }
  function fx(title, text) { return function () { return [_(title), _(text)]; }; }

  var INFO = {
    auvent: stHs('portail', 'auvent'), frise: stHs('portail', 'frise'), arc: stHs('portail', 'arc'),
    zellige: stHs('cour', 'zellige'), stuc: stHs('cour', 'stuc'), cedre: stHs('cour', 'cedre'), vasque: stHs('cour', 'vasque'),
    minaret: stHs('terrasse', 'minaret'), regreg: stHs('terrasse', 'regreg'), rabat: stHs('terrasse', 'rabat'),
    mosquee: fx(N_('La Grande Mosquée'), N_("Voisine de la médersa, la Grande Mosquée de Salé doit son édifice actuel à l'époque almohade.")),
    niche: fx(N_('La fontaine de la rue'), N_("Coiffée de tuiles vertes et tapissée de zellige, cette fontaine est accolée à la façade, à côté du portail. Le plan de la médersa publié en 1921 la signale déjà.")),
    panneau: fx(N_('Médersa Abou al-Hassan'), N_('Fondée par le sultan mérinide Abou al-Hassan (r. 1331-1348), la médersa logeait et formait les étudiants venus à Salé.')),
    plaque: fx(N_('La plaque de fondation'), N_("Une plaque de marbre, dans la galerie nord-ouest, date l'achèvement de la médersa en 1341-1342.")),
    mihrab: fx(N_('Le mihrab'), N_('La niche du mihrab indique la direction de la prière (qibla). Stuc, zellige et calligraphie y sont concentrés.')),
    eleves: fx(N_('Les tolba'), N_('Les étudiants mémorisent leurs leçons et les recopient : le savoir passe par la voix et par l’écriture.')),
    cellules: fx(N_('Des chambres sans vue'), N_("À Salé, les chambres des étudiants n'ont pas de fenêtres donnant sur la cour : une particularité parmi les médersas mérinides.")),
    natte: fx(N_('Une cellule de talib'), N_('Les tolba dormaient dans ces petites cellules, logés gratuitement grâce aux biens habous.')),
    ecritoire: fx(N_("L'écritoire"), N_('Calame, encrier, papier : on étudiait le Coran, le droit (fiqh) et la grammaire arabe.')),
    astrolabe: fx(N_("L'astrolabe"), N_("Instrument d'astronomie utilisé notamment par le muwaqqit, chargé de calculer les heures de prière.")),
    maalem: fx(N_('Le geste du maâlem'), N_('Chaque pièce de zellige est taillée à la main, puis les pièces sont assemblées face contre terre avant d’être scellées.')),
  };

  // Libellés des passages d'un lieu à l'autre (repris de la version Web).
  var GO = {
    'parvis>cour': N_('Entrer dans la médersa'), 'cour>oratoire': N_('Entrer dans la salle de prière'), 'cour>parvis': N_('Sortir vers le parvis'),
    'cour>etages': N_('Monter aux étages'), 'oratoire>cour': N_('Retourner dans la cour'), 'etages>cellule': N_('Entrer dans une cellule'),
    'etages>cour': N_('Redescendre dans la cour'), 'etages>terrasse': N_('Grimper sur la terrasse'), 'cellule>etages': N_('Ressortir dans la galerie'),
    'terrasse>etages': N_('Redescendre aux étages'),
  };
  function goLabel(to) { return _(GO[nodeId + '>' + to] || NAMES[to]); }

  var ORDER = ['parvis', 'cour', 'oratoire', 'etages', 'cellule', 'terrasse'];
  var NAMES = { parvis: N_('Le parvis'), cour: N_('La cour de lumière'), oratoire: N_('La salle de prière'), etages: N_('Les étages'), cellule: N_('Une cellule de talib'), terrasse: N_('La terrasse') };

  /* ------------------------------------------------------------------ */
  /* WebGL                                                               */
  /* ------------------------------------------------------------------ */

  function hasWebGL() {
    try { var c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl'))); } catch (e) { return false; }
  }

  function renderStatic() {
    T.translateDOM(document);
    document.title = _('Visite virtuelle 3D') + ' · ' + _('Médersa Mérinide de Salé') + ' · ' + _('Talib 1341');
    $('#lang-code').textContent = T.langMeta().short;
    $('#intro-lang').innerHTML = T.langSwitch('on-dark');
  }

  if (!window.THREE || !hasWebGL()) {
    renderStatic();
    $('#loading').hidden = true;
    $('#intro').hidden = true;
    $('#fallback').hidden = false;
    return;
  }

  var THREE = window.THREE;
  // Couleurs hexadécimales lues en sRGB (comme les textures), sinon elles sortent éclaircies.
  if (THREE.ColorManagement) THREE.ColorManagement.legacyMode = false;
  var renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.outputEncoding = THREE.sRGBEncoding;
  $('#stage').appendChild(renderer.domElement);
  var scene = new THREE.Scene();
  scene.background = new THREE.Color(0x120d09);
  var camera = new THREE.PerspectiveCamera(72, 1, 0.05, 800);
  camera.rotation.order = 'YXZ';

  /* ------------------------------------------------------------------ */
  /* Textures (SVG → canvas → texture), mises en cache                   */
  /* ------------------------------------------------------------------ */

  var cache = {};
  function pot(n) { return clamp(Math.pow(2, Math.round(Math.log(n) / Math.LN2)), 64, 1024); }
  function svgTex(key, make, scale, tile) {
    if (cache[key]) return cache[key];
    cache[key] = new Promise(function (resolve, reject) {
      var svg = make();
      var m = svg.match(/width="([\d.]+)" height="([\d.]+)"/);
      var w = +m[1], h = +m[2];
      var k = Math.min(scale || 1.6, 4096 / Math.max(w, h));
      var cw = Math.max(2, Math.round(w * k)), ch = Math.max(2, Math.round(h * k));
      if (tile) { cw = pot(cw); ch = pot(ch); } // motifs répétés : côtés en puissance de deux (WebGL 1)
      var img = new Image();
      img.onload = function () {
        var c = document.createElement('canvas');
        c.width = cw; c.height = ch;
        c.getContext('2d').drawImage(img, 0, 0, cw, ch);
        var t = new THREE.CanvasTexture(c);
        t.encoding = THREE.sRGBEncoding;
        t.anisotropy = renderer.capabilities.getMaxAnisotropy();
        resolve(t);
      };
      img.onerror = function () { reject(new Error('texture ' + key)); };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    });
    return cache[key];
  }
  function tileTex(name) { return svgTex('tile-' + name, VA.tiles[name], 2, true); }
  function rep(t, rx, ry) { var c = t.clone(); c.wrapS = c.wrapT = THREE.RepeatWrapping; c.repeat.set(rx, ry); c.needsUpdate = true; return c; }
  function canvasTex(w, h, paint) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    paint(c.getContext('2d'), w, h);
    var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
  }
  var GLOW = canvasTex(128, 128, function (g) {
    var r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  });

  /* ------------------------------------------------------------------ */
  /* Construction des lieux                                              */
  /* ------------------------------------------------------------------ */

  var group = null, tickers = [];
  function V(x, y, z) { return new THREE.Vector3(x, y, z); }
  function mat(tex, o) {
    o = o || {};
    return new THREE.MeshBasicMaterial({ map: tex || null, color: o.color != null ? o.color : 0xffffff, transparent: !!o.transparent, alphaTest: o.alphaTest || 0, side: o.side || THREE.FrontSide, opacity: o.opacity != null ? o.opacity : 1, depthWrite: o.depthWrite !== false });
  }
  function add(m) { group.add(m); return m; }
  function wallMesh(tex, w, h, pos, ry, o) {
    var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat(tex, Object.assign({ alphaTest: 0.5 }, o)));
    m.position.copy(pos); m.rotation.y = ry || 0;
    return add(m);
  }
  // Façade en unités de dessin : renvoie la fonction at(u, v) qui donne un point 3D sur la façade.
  function facade(tex, Wu, Hu, pos, ry, o) {
    var w = Wu * U, h = Hu * U;
    wallMesh(tex, w, h, pos, ry, o);
    return function (u, v, off) {
      var p = V((u / Wu - 0.5) * w, (0.5 - v / Hu) * h, off == null ? 0.1 : off);
      p.applyEuler(new THREE.Euler(0, ry || 0, 0));
      return p.add(pos);
    };
  }
  function floor(tex, w, d, pos, color) {
    var m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat(tex, { color: color }));
    m.rotation.x = -Math.PI / 2; m.position.copy(pos);
    return add(m);
  }
  function ceiling(tex, w, d, pos, color) {
    var m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat(tex, { color: color }));
    m.rotation.x = Math.PI / 2; m.position.copy(pos);
    return add(m);
  }
  function shaded(color) {
    var c = new THREE.Color(color);
    return [0.78, 0.78, 1, 0.55, 0.9, 0.9].map(function (f) { return mat(null, { color: c.clone().multiplyScalar(f) }); });
  }
  function box(w, h, d, color, pos) {
    var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), shaded(color));
    m.position.copy(pos);
    return add(m);
  }
  function sprite(tex, w, h, pos) {
    var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, alphaTest: 0.5 }));
    s.scale.set(w, h, 1); s.position.copy(pos);
    return add(s);
  }
  function glow(color, size, pos, opacity) {
    var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: color, transparent: true, opacity: opacity || 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
    s.scale.set(size, size, 1); s.position.copy(pos);
    return add(s);
  }
  function sky(stops) {
    var t = canvasTex(8, 256, function (g, w, h) {
      var lg = g.createLinearGradient(0, 0, 0, h);
      stops.forEach(function (s) { lg.addColorStop(s[0], s[1]); });
      g.fillStyle = lg; g.fillRect(0, 0, w, h);
    });
    add(new THREE.Mesh(new THREE.SphereGeometry(500, 32, 16), mat(t, { side: THREE.BackSide })));
  }
  var DAY_SKY = [[0, '#7FB1CF'], [0.42, '#CFE2EA'], [0.5, '#F3EEE2'], [1, '#D8CDB8']];
  function person(who, h, pos, color) {
    return svgTex('chr-' + who + (color || ''), function () { return VA.character(who, color); }, 3).then(function (t) {
      return sprite(t, h * t.image.width / t.image.height, h, V(pos.x, pos.y + h / 2, pos.z));
    });
  }

  var NODES = {
    parvis: function () {
      return Promise.all([svgTex('parvis', VA.parvisWall, 1.2), svgTex('p1341', VA.portal1341, 2), svgTex('street', VA.streetBack, 1.2),
        svgTex('end', VA.streetEnd, 1.4), svgTex('minaret', VA.minaretFace, 1.4), tileTex('pave')]).then(function (t) {
        sky(DAY_SKY);
        var BASE = 0.64; // le portail est surélevé de trois marches
        var at = facade(t[0], 2200, 600, V(0, BASE + 4.8, -6), 0);
        var pb = VA.PORTAL_BOX;
        var p1341 = new THREE.Mesh(new THREE.PlaneGeometry(pb.w * U, pb.h * U), mat(t[1], { transparent: true, alphaTest: 0.02, opacity: 0, depthWrite: false }));
        var c = at(pb.x + pb.w / 2, pb.y + pb.h / 2, 0.02);
        p1341.position.copy(c);
        add(p1341);
        lens.mesh = p1341; lens.on = false; lens.t = 0;
        wallMesh(null, 35.2, BASE, V(0, BASE / 2, -5.995), 0, { color: 0xE2D9C8, alphaTest: 0 });
        [[(1450 / 2200 - 0.5) * 35.2, 6.2], [(560 / 2200 - 0.5) * 35.2, 4.45]].forEach(function (s) {
          for (var k = 0; k < 3; k++) box(s[1] + k * 0.5, (3 - k) * 0.21, 0.36, [0xCDBB9E, 0xC4B193, 0xBBA889][k], V(s[0], (3 - k) * 0.105, -6 + 0.36 * (k + 0.5)));
        });
        facade(t[2], 2200, 600, V(0, 4.8, 8), Math.PI);
        wallMesh(t[3], 14, 9.6, V(-17.6, 4.8, 1), Math.PI / 2);
        wallMesh(t[3], 14, 9.6, V(17.6, 4.8, 1), -Math.PI / 2);
        floor(rep(t[5], 18, 16), 36, 14, V(0, 0, 1));
        var mx = (560 / 2200 - 0.5) * 35.2;
        var tower = new THREE.Mesh(new THREE.BoxGeometry(3.5, 20.8, 3.5), [mat(t[4], { alphaTest: 0.5, color: 0xD9D0C2 }), mat(t[4], { alphaTest: 0.5, color: 0xD9D0C2 }), mat(null, { color: 0xE5DACA }), mat(null, { color: 0xE5DACA }), mat(t[4], { alphaTest: 0.5 }), mat(t[4], { alphaTest: 0.5 })]);
        tower.position.set(mx, 10.4 + 2, -12); add(tower);
        box(1.6, 2.6, 1.6, 0xE9DFCF, V(mx, 24, -12));
        var cap = new THREE.Mesh(new THREE.ConeGeometry(1.2, 1.4, 4), mat(null, { color: 0x2E7A57 }));
        cap.position.set(mx, 26, -12); cap.rotation.y = Math.PI / 4; add(cap);
        return person('nour', 1.7, V(3.4, 0, -4.4)).then(function () {
          return {
            eye: V(5.6, EYE, 2.4), yaw: 0, pitch: 0.12, lens: true,
            hotspots: [
              { type: 'info', id: 'auvent', pos: at(1450, 200) },
              { type: 'info', id: 'frise', pos: at(1450, 266) },
              { type: 'info', id: 'arc', pos: at(1372, 392) },
              { type: 'info', id: 'mosquee', pos: at(560, 330) },
              { type: 'info', id: 'niche', pos: at(1173, 520) },
              { type: 'info', id: 'panneau', pos: at(2038, 500) },
              { type: 'go', to: 'cour', pos: at(1450, 540, 0.3) },
            ],
          };
        });
      });
    },

    cour: function () {
      return Promise.all([svgTex('cN', function () { return VA.courFacade(625, [0, 160, 465, 625], { big: 1 }); }, 1.8),
        svgTex('cS', function () { return VA.courFacade(625, [0, 200, 425, 625], { door: 1 }); }, 1.8),
        svgTex('cE', function () { return VA.courFacade(500, [0, 167, 333, 500], { stairs: 1 }); }, 1.8),
        svgTex('cW', function () { return VA.courFacade(500, [0, 167, 333, 500], { plaque: 2 }); }, 1.8),
        tileTex('zellige')]).then(function (t) {
        sky(DAY_SKY);
        var H = 640 * U / 2;
        var N = facade(t[0], 625, 640, V(0, H, -4), 0);
        var S = facade(t[1], 625, 640, V(0, H, 4), Math.PI);
        var E = facade(t[2], 500, 640, V(5, H, 0), -Math.PI / 2);
        var W = facade(t[3], 500, 640, V(-5, H, 0), Math.PI / 2);
        floor(rep(t[4], 8, 6.4), 10, 8, V(0, 0, 0));
        var rim = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.1, 0.16, 48), mat(null, { color: 0xE8DFCC }));
        rim.position.set(0, 0.08, 0); add(rim);
        var ring = new THREE.Mesh(new THREE.RingGeometry(0.74, 0.98, 48), mat(null, { color: 0x1F6E54 }));
        ring.rotation.x = -Math.PI / 2; ring.position.set(0, 0.165, 0); add(ring);
        var water = canvasTex(256, 256, function (g) {
          var r = g.createRadialGradient(128, 128, 10, 128, 128, 128);
          r.addColorStop(0, '#B7E2DD'); r.addColorStop(1, '#2F7F78');
          g.fillStyle = r; g.fillRect(0, 0, 256, 256);
          g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 3;
          for (var i = 0; i < 6; i++) { g.beginPath(); g.arc(128, 128, 30 + i * 16, 0.3 * i, 0.3 * i + 1.2); g.stroke(); }
        });
        water.center.set(0.5, 0.5);
        var wm = new THREE.Mesh(new THREE.CircleGeometry(0.74, 48), mat(water));
        wm.rotation.x = -Math.PI / 2; wm.position.set(0, 0.17, 0); add(wm);
        tickers.push(function (time) { water.rotation = time * 0.15; });
        return Promise.all([person('nour', 1.7, V(-2.6, 0, -1.2)), person('maalem', 1.75, V(3.6, 0, -1.4))]).then(function () {
          return {
            eye: V(0, EYE, 2.6), yaw: 0, pitch: 0.08,
            hotspots: [
              { type: 'info', id: 'zellige', pos: E(167, 540) },
              { type: 'info', id: 'stuc', pos: W(250, 330) },
              { type: 'info', id: 'cedre', pos: N(312, 150) },
              { type: 'info', id: 'vasque', pos: V(0, 0.5, 0) },
              { type: 'info', id: 'plaque', pos: W(416, 509) },
              { type: 'info', id: 'maalem', pos: V(3.6, 2.05, -1.4) },
              { type: 'go', to: 'oratoire', pos: N(312, 540, 0.3) },
              { type: 'go', to: 'parvis', pos: S(312, 560, 0.3) },
              { type: 'go', to: 'etages', pos: E(250, 560, 0.3) },
            ],
          };
        });
      });
    },

    oratoire: function () {
      return Promise.all([svgTex('mihrab', VA.mihrabWall, 2), svgTex('hside', VA.hallSide, 2), svgTex('hback', VA.hallBack, 2), tileTex('carpet'), tileTex('ceiling')]).then(function (t) {
        var front = facade(t[0], 625, 375, V(0, 3, -4.5), 0);
        wallMesh(t[1], 7.5, 6, V(-5, 3, -0.75), Math.PI / 2);
        wallMesh(t[1], 7.5, 6, V(5, 3, -0.75), -Math.PI / 2);
        var back = facade(t[2], 625, 375, V(0, 3, 3), Math.PI);
        floor(rep(t[3], 8.3, 12.5), 10, 7.5, V(0, 0, -0.75));
        ceiling(rep(t[4], 10, 7.5), 10, 7.5, V(0, 6, -0.75));
        for (var b = 0; b < 5; b++) box(10, 0.18, 0.22, 0x1E140D, V(0, 5.88, -4 + b * 1.6));
        [-2.6, 2.6].forEach(function (lx) {
          box(0.03, 1.6, 0.03, 0x5A4535, V(lx, 5.2, -1));
          var lamp = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.5, 12, 1, true), mat(null, { color: 0xB88A3E, side: THREE.DoubleSide }));
          lamp.position.set(lx, 4.2, -1); lamp.rotation.x = Math.PI; add(lamp);
          glow(0xFFD58A, 2.4, V(lx, 4.0, -1), 0.75);
        });
        return Promise.all([person('maitre', 1.15, V(0, 0, -2.7)), person('eleve', 0.95, V(-0.95, 0, -1.6), '#8A6A4A'), person('eleve', 0.95, V(0.95, 0, -1.6), '#6E7A5A')]).then(function () {
          return {
            eye: V(0, EYE, 1.8), yaw: 0, pitch: 0.02,
            hotspots: [
              { type: 'info', id: 'mihrab', pos: front(312, 250) },
              { type: 'info', id: 'eleves', pos: V(0.95, 1.25, -1.6) },
              { type: 'go', to: 'cour', pos: back(312, 300, 0.3) },
            ],
          };
        });
      });
    },

    etages: function () {
      return Promise.all([svgTex('corridor', VA.corridorWall, 2), svgTex('rail', VA.corridorRail, 2), tileTex('planks'), tileTex('beams')]).then(function (t) {
        var front = facade(t[0], 875, 200, V(0, 1.6, -1.2), 0);
        wallMesh(t[1], 14, 3.2, V(0, 1.6, 1.2), Math.PI);
        wallMesh(null, 2.4, 3.2, V(-7, 1.6, 0), Math.PI / 2, { color: 0x3A3646, alphaTest: 0 });
        wallMesh(null, 2.4, 3.2, V(7, 1.6, 0), -Math.PI / 2, { color: 0x2B2834, alphaTest: 0 });
        wallMesh(null, 1.4, 2.2, V(-6.98, 1.1, 0), Math.PI / 2, { color: 0x15111A, alphaTest: 0 });
        floor(rep(t[2], 9.3, 5), 14, 2.4, V(0, 0, 0));
        ceiling(rep(t[3], 7, 1.2), 14, 2.4, V(0, 3.2, 0));
        // échelle contre le mur du fond, vers la trappe de la terrasse
        for (var r = 0; r < 7; r++) box(0.06, 0.06, 0.7, 0x8A6E52, V(6.78, 0.25 + r * 0.42, 0.2));
        box(0.07, 3.2, 0.07, 0x6E5642, V(6.8, 1.6, -0.15)); box(0.07, 3.2, 0.07, 0x6E5642, V(6.8, 1.6, 0.55));
        wallMesh(null, 1.0, 0.7, V(6.4, 3.19, 0.2), 0, { color: 0x9DB4E8, alphaTest: 0 }).rotation.x = Math.PI / 2;
        glow(0xBFD4FF, 1.6, V(6.5, 2.9, 0.2), 0.35);
        box(0.1, 0.24, 0.08, 0x2A1D14, V(-1.6, 2.45, -1.15));
        glow(0xFFC772, 1.4, V(-1.6, 2.45, -1.05), 0.7);
        var cell = glow(0xFFB458, 2.4, front(450, 150, 0.15), 0.6);
        tickers.push(function (time) { cell.material.opacity = 0.5 + Math.sin(time * 9) * 0.05 + Math.random() * 0.05; });
        return person('nour', 1.7, V(-2.9, 0, 0.5)).then(function () {
          return {
            eye: V(-6.2, EYE, 0.55), yaw: -1.22, pitch: 0.02,
            hotspots: [
              { type: 'info', id: 'cellules', pos: front(110, 80) },
              { type: 'go', to: 'cellule', pos: front(450, 130, 0.3) },
              { type: 'go', to: 'cour', pos: V(-6.8, 1.2, 0) },
              { type: 'go', to: 'terrasse', pos: V(6.4, 2.3, 0.2) },
            ],
          };
        });
      });
    },

    cellule: function () {
      return Promise.all([svgTex('cellF', function () { return VA.cellWall(true); }, 3), svgTex('cellS', function () { return VA.cellWall(false); }, 3), tileTex('mat')]).then(function (t) {
        var warm = 0xF0CFA0;
        facade(t[0], 187, 175, V(0, 1.4, -1.3), 0, { color: warm });
        wallMesh(t[1], 2.7, 2.9, V(-1.5, 1.4, 0), Math.PI / 2, { color: warm });
        wallMesh(t[1], 2.7, 2.9, V(1.5, 1.4, 0), -Math.PI / 2, { color: warm });
        wallMesh(t[1], 3.1, 2.9, V(0, 1.4, 1.3), Math.PI, { color: warm });
        wallMesh(null, 0.9, 1.9, V(0, 0.95, 1.29), Math.PI, { color: 0x2A1E1A, alphaTest: 0 });
        floor(null, 3.1, 2.7, V(0, 0, 0), 0x8C6A4A);
        ceiling(null, 3.1, 2.7, V(0, 2.8, 0), 0x3A2A1F);
        var m = floor(t[2], 2.0, 0.9, V(-0.55, 0.012, -0.35));
        m.rotation.z = 0.06;
        box(0.5, 0.12, 0.3, 0xD7C9A8, V(-1.25, 0.07, -0.35));
        box(1.1, 0.06, 0.5, 0x6E4A30, V(0.85, 0.42, -0.85));
        [[0.35, -0.65], [1.35, -0.65], [0.35, -1.05], [1.35, -1.05]].forEach(function (p) { box(0.06, 0.4, 0.06, 0x5A3A24, V(p[0], 0.2, p[1])); });
        box(0.5, 0.005, 0.34, 0xF0E6CF, V(0.7, 0.455, -0.85));
        var ink = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.1, 16), mat(null, { color: 0x1A120C }));
        ink.position.set(1.2, 0.5, -0.8); add(ink);
        box(0.8, 0.45, 0.45, 0x6E4A30, V(0.95, 0.225, 0.75));
        var candle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.16, 12), mat(null, { color: 0xF3E6C4 }));
        candle.position.set(1.05, 0.53, -1.0); add(candle);
        var flame = glow(0xFFB347, 0.18, V(1.05, 0.65, -1.0), 1);
        var halo = glow(0xFFC772, 2.6, V(1.05, 0.7, -1.0), 0.45);
        tickers.push(function () { var f = 0.9 + Math.random() * 0.2; flame.scale.set(0.16 * f, 0.22 * f, 1); halo.material.opacity = 0.38 + Math.random() * 0.1; });
        return {
          eye: V(0, 1.4, 0.75), yaw: 0, pitch: -0.25,
          hotspots: [
            { type: 'info', id: 'natte', pos: V(-0.55, 0.25, -0.35) },
            { type: 'info', id: 'ecritoire', pos: V(0.8, 0.72, -0.85) },
            { type: 'go', to: 'etages', pos: V(0, 1.2, 1.2) },
          ],
        };
      });
    },

    terrasse: function () {
      return Promise.all([svgTex('panoF', VA.panoramaFront, 1.6), svgTex('panoB', VA.panoramaBack, 1.6), tileTex('clay'), svgTex('astro', VA.astrolabe, 2)]).then(function (t) {
        sky([[0, '#C98A5E'], [0.35, '#E3A877'], [0.5, '#F3D6B0'], [1, '#CDB08A']]);
        // 2 × 2400 px sur 360° : hauteur = 720 px à la même densité ; l'horizon du dessin (y ≈ 390) à hauteur des yeux.
        var R = 60, FRONT = Math.PI, H = 720 * (Math.PI * R) / 2400, CY = EYE + (390 / 720) * H - H / 2;
        function cyl(tex, start, len) {
          var tx = tex.clone(); tx.wrapS = THREE.RepeatWrapping; tx.repeat.x = -1; tx.offset.x = 1; tx.needsUpdate = true;
          var m = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 96, 1, true, start, len), mat(tx, { side: THREE.BackSide }));
          m.position.y = CY; return add(m);
        }
        var start = Math.PI - FRONT / 2;
        cyl(t[0], start, FRONT);
        cyl(t[1], start + FRONT, TAU - FRONT);
        function pano(px, ty) {
          var th = start + (1 - px / 2400) * FRONT;
          return V((R - 2) * Math.sin(th), CY + H / 2 - (ty / 720) * H, (R - 2) * Math.cos(th));
        }
        floor(rep(t[2], 7.5, 15), 12, 12, V(0, 0, 0));
        [[0, -6, 12, 0.3], [0, 6, 12, 0.3], [-6, 0, 0.3, 12], [6, 0, 0.3, 12]].forEach(function (w) {
          box(w[2], 0.9, w[3], 0xE2CBA4, V(w[0], 0.45, w[1]));
          var n = Math.round(Math.max(w[2], w[3]) / 1.2);
          for (var i = 0; i < n; i++) {
            var off = -Math.max(w[2], w[3]) / 2 + 0.6 + i * 1.2;
            box(w[2] > 1 ? 0.6 : 0.3, 0.5, w[2] > 1 ? 0.3 : 0.6, 0xE7D2AE, V(w[0] + (w[2] > 1 ? off : 0), 1.15, w[1] + (w[2] > 1 ? 0 : off)));
          }
        });
        box(1.1, 0.6, 1.1, 0x2A1D14, V(-4.6, 0.01, 4.4));
        var astro = sprite(t[3], 0.7, 1.05, V(2.2, 0.525, -2.2));
        return person('nour', 1.7, V(-1.9, 0, -1.6)).then(function () {
          return {
            eye: V(0, EYE, 2), yaw: 0, pitch: -0.02,
            hotspots: [
              { type: 'info', id: 'minaret', pos: pano(743, 330) },
              { type: 'info', id: 'regreg', pos: pano(1250, 420) },
              { type: 'info', id: 'rabat', pos: pano(1751, 270) },
              { type: 'info', id: 'astrolabe', pos: V(astro.position.x, 1.0, astro.position.z) },
              { type: 'go', to: 'etages', pos: V(-4.6, 0.6, 4.4) },
            ],
          };
        });
      });
    },
  };

  /* ------------------------------------------------------------------ */
  /* Navigation entre les lieux                                          */
  /* ------------------------------------------------------------------ */

  var view = { yaw: 0, pitch: 0, zoom: 0, vy: 0, vp: 0 };
  var anim = null, lastInput = performance.now(), busy = false;
  var node = null, nodeId = null, hotspots = [], seen = {};
  var lens = { mesh: null, on: false, t: 0 };

  function dispose(g) {
    g.traverse(function (o) {
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) {
        if (m.map && !isCached(m.map)) m.map.dispose();
        m.dispose();
      });
    });
  }
  function isCached(tex) { return tex === GLOW; }

  function fade(on) { $('#fade').classList.toggle('on', on); }

  function goTo(id, done) {
    if (busy || !NODES[id]) return;
    busy = true;
    stopSpeech();
    closeCard();
    fade(true);
    var first = !group;
    if (first && !introOpen) $('#loading').hidden = false;
    setTimeout(function () {
      var prev = group;
      group = new THREE.Group();
      tickers = [];
      lens.mesh = null; lens.on = false;
      NODES[id]().then(function (n) {
        if (prev) { scene.remove(prev); dispose(prev); }
        scene.add(group);
        node = n; nodeId = id;
        camera.position.copy(n.eye);
        view.yaw = n.yaw; view.pitch = n.pitch; view.vy = view.vp = 0; anim = null;
        $('#btn-1341').hidden = !n.lens;
        setLensButton();
        buildHotspots();
        updateUI();
        $('#loading').hidden = true;
        if (first) { $('#intro-free').disabled = $('#intro-guided').disabled = false; $('#intro-status').hidden = true; }
        fade(false);
        busy = false;
        lastInput = performance.now();
        showTitle();
        history.replaceState(null, '', '#' + id);
        track('entered', 'place:' + id);
        if (done) setTimeout(done, 450);
      }).catch(function (e) {
        group = prev;
        busy = false;
        fade(false);
        $('#loading').hidden = true;
        toast(_('Ce lieu n’a pas pu être chargé.') + ' (' + String(e && e.message || e) + ')');
      });
    }, first ? 0 : 280);
  }

  function showTitle() {
    if (introOpen) return;
    var el = $('#place');
    el.innerHTML = '<small>' + esc(_('Lieu {n} sur {m}', { n: ORDER.indexOf(nodeId) + 1, m: ORDER.length })) + '</small><b>' + esc(_(NAMES[nodeId])) + '</b>';
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  }

  /* ------------------------------------------------------------------ */
  /* Points d'intérêt                                                    */
  /* ------------------------------------------------------------------ */

  function infoText(hs) { return INFO[hs.id](); }

  function buildHotspots() {
    var layer = $('#hotspots');
    layer.innerHTML = '';
    hotspots = node.hotspots;
    hotspots.forEach(function (hs) {
      var b = document.createElement('button');
      if (hs.type === 'go') {
        b.className = 'hs go';
        b.innerHTML = '<span class="ring">' + icon('up') + '</span><span class="lbl">' + esc(goLabel(hs.to)) + '</span>';
        b.setAttribute('aria-label', goLabel(hs.to));
        b.onclick = function () { stopTour(); goTo(hs.to); };
      } else {
        var t = infoText(hs);
        b.className = 'hs info' + (seen[hs.id] ? ' seen' : '');
        b.innerHTML = '<span class="dot">i</span><span class="lbl">' + esc(t[0]) + '</span>';
        b.setAttribute('aria-label', _('En savoir plus : {t}', { t: t[0] }));
        b.onclick = function () { stopTour(); openCard(hs); };
      }
      hs.el = b;
      layer.appendChild(b);
    });
    renderList();
  }

  var tmp = new THREE.Vector3();
  function placeHotspots() {
    var w = renderer.domElement.clientWidth, h = renderer.domElement.clientHeight;
    hotspots.forEach(function (hs) {
      tmp.copy(hs.pos).applyMatrix4(camera.matrixWorldInverse);
      var visible = tmp.z < -0.2;
      if (visible) {
        tmp.copy(hs.pos).project(camera);
        visible = Math.abs(tmp.x) < 1.05 && Math.abs(tmp.y) < 1.05;
      }
      hs.el.style.display = visible ? '' : 'none';
      if (!visible) return;
      hs.el.style.transform = 'translate(' + Math.round((tmp.x + 1) / 2 * w) + 'px,' + Math.round((1 - tmp.y) / 2 * h) + 'px) translate(-50%, -50%)';
      if (hs.type === 'info') hs.el.classList.toggle('near', Math.abs(tmp.x) < 0.3 && Math.abs(tmp.y) < 0.4);
    });
  }

  var cardHs = null;
  function openCard(hs) {
    var t = infoText(hs);
    cardHs = hs;
    seen[hs.id] = true;
    if (hs.el) hs.el.classList.add('seen');
    $('#card-place').textContent = _(NAMES[nodeId]);
    $('#card-title').textContent = t[0];
    $('#card-text').textContent = t[1];
    var ph = photoFor(hs.id), fig = $('#card-photo');
    if (ph && photoActive() && VIEWS[nodeId].photo === ph.id) ph = null;
    fig.hidden = !ph;
    if (ph) {
      fig.querySelector('img').src = ph.src;
      fig.querySelector('img').alt = _(ph.cap);
      fig.querySelector('figcaption').innerHTML = creditHtml(ph);
      $('#card-photo-open').onclick = function () { openGallery(ph.id); };
    }
    $('#card').hidden = false;
    setListenButton(false);
    lookAt(hs.pos, 700);
    track('viewed', 'info:' + hs.id);
  }
  function closeCard() { $('#card').hidden = true; cardHs = null; stopSpeech(); }
  $('#card-close').onclick = function () { stopTour(); closeCard(); };

  /* Lecture à voix haute dans la langue choisie */
  var speaking = false, readTimer = null;
  function voiceFor(lang) {
    var vs = window.speechSynthesis.getVoices() || [], pre = lang.slice(0, 2).toLowerCase();
    if (!vs.length) return undefined; // liste pas encore chargée : on tente quand même
    for (var i = 0; i < vs.length; i++) if ((vs[i].lang || '').toLowerCase().indexOf(pre) === 0) return vs[i];
    return null;
  }
  function speak(text, onEnd) {
    var synth = window.speechSynthesis, readMs = Math.max(4500, text.length * 60);
    var later = function (ms) { if (onEnd) readTimer = setTimeout(onEnd, Math.max(0, ms)); };
    var voice = synth && window.SpeechSynthesisUtterance ? voiceFor(T.langMeta().speech) : null;
    if (voice === null) { if (!onEnd) toast(_('Aucune voix de synthèse n’est disponible dans cette langue sur cet appareil.')); later(readMs); return; }
    synth.cancel();
    var u = new SpeechSynthesisUtterance(text), t0 = Date.now(), finished = false;
    u.lang = T.langMeta().speech; u.rate = 0.95;
    if (voice) u.voice = voice;
    var end = function (failed) {
      if (finished) return;
      finished = true; speaking = false; setListenButton(false);
      later(failed ? readMs - (Date.now() - t0) : 0);
    };
    u.onend = function () { end(false); }; u.onerror = function () { end(true); };
    speaking = true; setListenButton(true);
    synth.speak(u);
    setTimeout(function () { if (speaking && !synth.speaking && !synth.pending) end(true); }, 1500);
  }
  function stopSpeech() { clearTimeout(readTimer); if (window.speechSynthesis) window.speechSynthesis.cancel(); speaking = false; setListenButton(false); }
  function setListenButton(on) {
    var b = $('#card-listen');
    b.innerHTML = icon(on ? 'pause' : 'volume') + '<span>' + esc(on ? _('Arrêter') : _('Écouter')) + '</span>';
  }
  $('#card-listen').onclick = function () { if (speaking) stopSpeech(); else if (cardHs) speak(infoText(cardHs)[0] + '. ' + infoText(cardHs)[1]); };

  /* Liste accessible des points d'intérêt */
  /* ------------------------------------------------------------------ */
  /* Voir en vrai : photos réelles du lieu (licences libres, crédits)     */
  /* ------------------------------------------------------------------ */

  var PHOTOS = T.visitePhotos || [];
  function photosOf(place) { return PHOTOS.filter(function (p) { return p.place === place; }); }
  function photoFor(hsId) { for (var i = 0; i < PHOTOS.length; i++) if (PHOTOS[i].hs === hsId) return PHOTOS[i]; return null; }
  function creditHtml(p) {
    return esc(_('Photo : {a}', { a: p.author })) + ' · <a href="' + esc(p.licUrl) + '" target="_blank" rel="noopener">' + esc(p.lic) + '</a> · <a href="' + esc(p.page) + '" target="_blank" rel="noopener">Wikimedia Commons</a>';
  }
  var gal = { list: [], i: 0, back: null };
  function galOpen() { return !$('#gal').hidden; }
  function showPhoto(i) {
    var n = gal.list.length;
    gal.i = (i + n) % n;
    var p = gal.list[gal.i], img = $('#gal-img');
    img.classList.remove('in'); void img.offsetWidth; img.classList.add('in');
    img.src = p.src; img.alt = _(p.cap);
    img.width = p.w; img.height = p.h;
    $('#gal-cap').textContent = _(p.cap) + (n > 1 ? '  ·  ' + (gal.i + 1) + ' / ' + n : '');
    $('#gal-credit').innerHTML = creditHtml(p);
    $('#gal-prev').hidden = $('#gal-next').hidden = n < 2;
    [].forEach.call($('#gal-thumbs').children, function (b, j) { b.setAttribute('aria-current', j === gal.i); });
    var cur = $('#gal-thumbs').children[gal.i];
    if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest', inline: 'center' });
    // Précharge la suivante
    if (n > 1) { var nx = new Image(); nx.src = gal.list[(gal.i + 1) % n].src; }
  }
  function openGallery(photoId) {
    stopTour(); stopSpeech(); toggleList(false);
    var here = photosOf(nodeId);
    gal.list = here.length ? here : PHOTOS;
    if (photoId && !gal.list.some(function (p) { return p.id === photoId; })) gal.list = PHOTOS;
    $('#gal-place').textContent = here.length ? _(NAMES[nodeId]) : _('Toute la médersa');
    var th = $('#gal-thumbs');
    th.innerHTML = '';
    th.hidden = gal.list.length < 2;
    gal.list.forEach(function (p, j) {
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-label', _(p.cap));
      b.innerHTML = '<img alt="" loading="lazy" src="' + esc(p.src) + '">';
      b.onclick = function () { showPhoto(j); };
      th.appendChild(b);
    });
    gal.back = document.activeElement;
    closeCard();
    $('#gal').hidden = false;
    var start = 0;
    gal.list.forEach(function (p, j) { if (p.id === photoId) start = j; });
    showPhoto(start);
    $('#gal-close').focus();
    track('viewed', 'photos:' + nodeId);
  }
  function closeGallery() {
    if (!galOpen()) return;
    $('#gal').hidden = true;
    if (gal.back && gal.back.focus) gal.back.focus();
  }
  function setPhotosButton() {
    var b = $('#btn-photos'), here = photosOf(nodeId), first = (here[0] || PHOTOS[0]);
    b.hidden = !PHOTOS.length;
    if (!first) return;
    b.querySelector('.ph-thumb').style.backgroundImage = 'url("' + first.src + '")';
    b.title = here.length ? _('{n} photos réelles de ce lieu', { n: here.length }) : _('Photos réelles de la médersa');
  }
  $('#btn-photos').onclick = function () { openGallery(); };
  $('#gal-close').onclick = closeGallery;
  $('#gal-prev').onclick = function () { showPhoto(gal.i - 1); };
  $('#gal-next').onclick = function () { showPhoto(gal.i + 1); };
  $('#gal').addEventListener('click', function (e) { if (e.target.id === 'gal') closeGallery(); });
  (function () { // balayage au doigt sur la photo
    var x0 = null;
    $('#gal-img').addEventListener('pointerdown', function (e) { x0 = e.clientX; });
    $('#gal-img').addEventListener('pointerup', function (e) {
      if (x0 == null) return;
      var dx = e.clientX - x0; x0 = null;
      if (Math.abs(dx) > 40) showPhoto(gal.i + ((dx < 0) !== (document.dir === 'rtl') ? 1 : -1));
    });
  })();

  /* ------------------------------------------------------------------ */
  /* Vue photo : la vraie photo du lieu devient la vue principale         */
  /* ------------------------------------------------------------------ */

  // Photo principale de chaque lieu et position des points (en % de la photo).
  var VIEWS = {
    parvis: { photo: 'sale-madrasa-dscf6823', spots: { auvent: [45, 20], frise: [45, 45], arc: [45, 60], panneau: [87, 82] }, go: { cour: [43, 76] } },
    cour: { photo: 'sale-madrasa-dscf6640', spots: { cedre: [62, 15], stuc: [30, 28], zellige: [17, 62], vasque: [51, 86] }, go: { oratoire: [50, 62] } },
    oratoire: { photo: 'mihrab-medersa-sale', spots: { mihrab: [45, 72] }, go: {} },
    etages: { photo: 'cellules-des-etudiants-a-la-medersa-de-sale', spots: { cellules: [55, 30] }, go: { cellule: [33, 84] } },
    cellule: { photo: 'cellules-medersa-sale', spots: { natte: [30, 45] }, go: {} },
  };
  var MODE_KEY = 'talib-visite-vue';
  var mode = 'photo';
  var pv = { pan: 0, min: 0, drag: null };
  function photoById(id) { for (var i = 0; i < PHOTOS.length; i++) if (PHOTOS[i].id === id) return PHOTOS[i]; return null; }
  function viewOf(id) { var v = VIEWS[id]; return v && photoById(v.photo) ? v : null; }
  function photoActive() { return mode === 'photo' && !!nodeId && !!viewOf(nodeId) && !lens.on; }
  function setMode(m) {
    mode = m;
    try { localStorage.setItem(MODE_KEY, m); } catch (e) { /* ignore */ }
    track('changed', 'vue:' + m);
    renderPhotoView();
  }
  function setModeButton() {
    var b = $('#btn-mode'), p = photoActive();
    b.hidden = !viewOf(nodeId) || lens.on;
    b.innerHTML = p ? icon('cube') + '<span>' + esc(_('Vue 3D')) + '</span>' : icon('eye') + '<span>' + esc(_('Vue photo')) + '</span>';
    b.setAttribute('aria-pressed', p);
    b.title = p ? _('Voir la reconstitution en 3D') : _('Voir la vraie photo du lieu');
  }
  // « Vue 3D » : la visite 3D relevée sur les photos (visite3d.html), au même endroit
  $('#btn-mode').onclick = function () { stopTour(); if (photoActive()) location.href = 'visite3d.html#' + nodeId; else setMode('photo'); };

  function layoutPhoto() {
    var v = viewOf(nodeId); if (!v) return;
    var p = photoById(v.photo), vw = window.innerWidth, vh = window.innerHeight;
    var sc = vh / p.h, bw = p.w * sc, bh = vh;
    if (bw < vw && p.w > p.h) { sc = vw / p.w; bw = vw; bh = p.h * sc; } // paysage sur écran large : remplir la largeur
    var box = $('#pv-box');
    box.style.width = bw + 'px'; box.style.height = bh + 'px';
    box.style.top = ((vh - bh) / 2) + 'px';
    if (bw <= vw) { pv.min = pv.pan = (vw - bw) / 2; }
    else { pv.min = vw - bw; if (pv.fresh) pv.pan = pv.min / 2; pv.pan = clamp(pv.pan, pv.min, 0); }
    pv.fresh = false;
    box.style.transform = 'translateX(' + pv.pan + 'px)';
  }
  function renderPhotoView() {
    var on = photoActive();
    document.body.classList.toggle('pmode', on);
    $('#pview').hidden = !on;
    setModeButton();
    $('#pv-go').innerHTML = '';
    if (!on) return;
    var v = viewOf(nodeId), p = photoById(v.photo), img = $('#pv-img');
    if (img.getAttribute('src') !== p.src) {
      img.src = p.src;
      $('#pv-bg').style.backgroundImage = 'url("' + p.src + '")';
      pv.fresh = true;
    }
    img.alt = _(p.cap);
    $('#pv-credit').innerHTML = esc(_(p.cap)) + ' — ' + creditHtml(p);
    var layer = $('#pv-hs');
    layer.innerHTML = '';
    hotspots.forEach(function (hs) {
      var pos = hs.type === 'info' ? v.spots[hs.id] : v.go[hs.to];
      var b = document.createElement('button');
      if (hs.type === 'go') {
        b.className = 'hs go';
        b.innerHTML = '<span class="ring">' + icon('up') + '</span><span class="lbl">' + esc(goLabel(hs.to)) + '</span>';
        b.setAttribute('aria-label', goLabel(hs.to));
        b.onclick = function () { stopTour(); goTo(hs.to); };
        if (!pos) { b.className = 'vbtn'; b.innerHTML = icon('up') + '<span>' + esc(goLabel(hs.to)) + '</span>'; $('#pv-go').appendChild(b); return; }
      } else {
        if (!pos) return;
        var t = infoText(hs);
        b.className = 'hs info near' + (seen[hs.id] ? ' seen' : '');
        b.innerHTML = '<span class="dot">i</span><span class="lbl">' + esc(t[0]) + '</span>';
        b.setAttribute('aria-label', _('En savoir plus : {t}', { t: t[0] }));
        b.onclick = function () { stopTour(); openCard(hs); };
      }
      b.style.left = pos[0] + '%'; b.style.top = pos[1] + '%';
      layer.appendChild(b);
    });
    if (img.complete) layoutPhoto(); else img.onload = layoutPhoto;
    layoutPhoto();
  }
  window.addEventListener('resize', function () { if (photoActive()) layoutPhoto(); });
  (function () { // glisser pour parcourir la photo
    var el = $('#pview');
    el.addEventListener('pointerdown', function (e) { if (e.target.closest('button,a')) return; pv.drag = { x: e.clientX, p: pv.pan }; userInput(); });
    window.addEventListener('pointermove', function (e) { if (pv.drag) setPan(pv.drag.p + e.clientX - pv.drag.x); });
    window.addEventListener('pointerup', function () { pv.drag = null; });
  })();
  function setPan(x) {
    if (pv.min >= 0) return;
    pv.pan = clamp(x, pv.min, 0);
    $('#pv-box').style.transform = 'translateX(' + pv.pan + 'px)';
  }

  function renderList() {
    var ul = $('#list-items');
    ul.innerHTML = '';
    hotspots.forEach(function (hs) {
      var li = document.createElement('li');
      var b = document.createElement('button');
      if (hs.type === 'go') { b.className = 'go'; b.innerHTML = icon('chev') + '<span>' + esc(goLabel(hs.to)) + '</span>'; b.onclick = function () { toggleList(false); stopTour(); goTo(hs.to); }; }
      else { b.innerHTML = '<span class="dot">i</span><span>' + esc(infoText(hs)[0]) + '</span>' + (seen[hs.id] ? icon('check') : ''); b.onclick = function () { toggleList(false); stopTour(); openCard(hs); }; }
      li.appendChild(b); ul.appendChild(li);
    });
  }
  function toggleList(on) {
    var p = $('#list');
    p.hidden = on == null ? !p.hidden : !on;
    if (!p.hidden) { renderList(); closeCard(); }
  }
  $('#btn-list').onclick = function () { toggleList(); };
  $('#list-close').onclick = function () { toggleList(false); };

  /* ------------------------------------------------------------------ */
  /* Regard : souris, toucher, clavier, gyroscope                        */
  /* ------------------------------------------------------------------ */

  function baseFov() { return camera.aspect < 0.8 ? 88 : 72; }
  function lookAt(pos, ms, done) {
    var d = pos.clone().sub(camera.position);
    var yaw = Math.atan2(-d.x, -d.z), pitch = Math.atan2(d.y, Math.sqrt(d.x * d.x + d.z * d.z));
    var dy = ((yaw - view.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI;
    anim = { y0: view.yaw, p0: view.pitch, y1: view.yaw + dy, p1: clamp(pitch, -1.2, 1.2), t0: performance.now(), ms: ms || 900, done: done };
  }

  var stage = $('#stage'), pointers = {}, drag = null, pinch = null;
  stage.addEventListener('pointerdown', function (e) {
    pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
    try { stage.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    var ids = Object.keys(pointers);
    if (ids.length === 2) { var a = pointers[ids[0]], b = pointers[ids[1]]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: view.zoom }; drag = null; }
    else { drag = { x: e.clientX, y: e.clientY, t: performance.now() }; }
    userInput();
  });
  stage.addEventListener('pointermove', function (e) {
    if (!pointers[e.pointerId]) return;
    pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
    var ids = Object.keys(pointers);
    if (pinch && ids.length === 2) {
      var a = pointers[ids[0]], b = pointers[ids[1]];
      view.zoom = clamp(pinch.z - (Math.hypot(a.x - b.x, a.y - b.y) - pinch.d) * 0.08, -35, 20);
      return;
    }
    if (!drag) return;
    var k = (camera.fov * Math.PI / 180) / stage.clientHeight;
    var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    view.yaw += dx * k; view.pitch = clamp(view.pitch + dy * k, -1.35, 1.35);
    view.vy = dx * k; view.vp = dy * k;
    drag.x = e.clientX; drag.y = e.clientY;
    anim = null;
    userInput();
  });
  function up(e) {
    delete pointers[e.pointerId];
    if (Object.keys(pointers).length < 2) pinch = null;
    if (!Object.keys(pointers).length) drag = null;
  }
  stage.addEventListener('pointerup', up);
  stage.addEventListener('pointercancel', up);
  stage.addEventListener('wheel', function (e) { e.preventDefault(); view.zoom = clamp(view.zoom + e.deltaY * 0.03, -35, 20); userInput(); }, { passive: false });

  document.addEventListener('keydown', function (e) {
    if (/INPUT|TEXTAREA/.test(e.target.tagName)) return;
    var k = e.key, step = 0.06;
    if (galOpen()) {
      var rtl = document.dir === 'rtl';
      if (k === 'Escape') closeGallery();
      else if (k === 'ArrowRight') showPhoto(gal.i + (rtl ? -1 : 1));
      else if (k === 'ArrowLeft') showPhoto(gal.i + (rtl ? 1 : -1));
      else return;
      e.preventDefault();
      return;
    }
    if (photoActive() && (k === 'ArrowLeft' || k === 'ArrowRight')) { setPan(pv.pan + (k === 'ArrowLeft' ? 60 : -60)); e.preventDefault(); return; }
    if (k === 'ArrowLeft') view.yaw += step;
    else if (k === 'ArrowRight') view.yaw -= step;
    else if (k === 'ArrowUp') view.pitch = clamp(view.pitch + step, -1.35, 1.35);
    else if (k === 'ArrowDown') view.pitch = clamp(view.pitch - step, -1.35, 1.35);
    else if (k === '+' || k === '=') view.zoom = clamp(view.zoom - 4, -35, 20);
    else if (k === '-') view.zoom = clamp(view.zoom + 4, -35, 20);
    else if (k === 'Escape') { closeCard(); toggleList(false); closeLang(); return; }
    else return;
    e.preventDefault();
    anim = null;
    userInput();
  });

  function userInput() { lastInput = performance.now(); $('#hint').hidden = true; if (tour.on) stopTour(); }

  var gyro = { on: false, base: null };
  function onOrient(e) {
    if (e.alpha == null) return;
    if (!gyro.base) gyro.base = { a: e.alpha, yaw: view.yaw };
    view.yaw = gyro.base.yaw + (e.alpha - gyro.base.a) * Math.PI / 180;
    view.pitch = clamp(((e.beta || 90) - 90) * Math.PI / 180, -1.3, 1.3);
    lastInput = performance.now();
  }
  function gyroToggle() {
    if (gyro.on) { window.removeEventListener('deviceorientation', onOrient); gyro.on = false; updateUI(); return; }
    var start = function () { gyro.on = true; gyro.base = null; window.addEventListener('deviceorientation', onOrient); updateUI(); track('used', 'gyroscope'); };
    var DOE = window.DeviceOrientationEvent;
    if (DOE && typeof DOE.requestPermission === 'function') DOE.requestPermission().then(function (r) { if (r === 'granted') start(); else toast(_('Le gyroscope n’est pas disponible sur cet appareil.')); }).catch(function () { toast(_('Le gyroscope n’est pas disponible sur cet appareil.')); });
    else start();
  }
  if ('DeviceOrientationEvent' in window && ('ontouchstart' in window || navigator.maxTouchPoints > 0)) $('#btn-gyro').hidden = false;
  $('#btn-gyro').onclick = gyroToggle;

  $('#btn-full').onclick = function () {
    var d = document;
    if (d.fullscreenElement) { if (d.exitFullscreen) d.exitFullscreen(); }
    else if (d.documentElement.requestFullscreen) d.documentElement.requestFullscreen().catch(function () {});
  };
  $('#btn-zin').onclick = function () { view.zoom = clamp(view.zoom - 8, -35, 20); userInput(); };
  $('#btn-zout').onclick = function () { view.zoom = clamp(view.zoom + 8, -35, 20); userInput(); };

  function toast(msg) {
    var t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toast.tm); toast.tm = setTimeout(function () { t.hidden = true; }, 3200);
  }

  /* ------------------------------------------------------------------ */
  /* Remonter le temps (portail en 1341)                                 */
  /* ------------------------------------------------------------------ */

  function setLensButton() {
    var b = $('#btn-1341');
    var label = lens.on ? _('Revenir à aujourd’hui') : _('Remonter le temps · 1341');
    b.innerHTML = icon('sparkle') + '<span>' + esc(label) + '</span><b class="yr" aria-hidden="true">' + (lens.on ? '2026' : '1341') + '</b>';
    b.setAttribute('aria-label', label);
    b.setAttribute('aria-pressed', lens.on);
    $('#lens-note').hidden = !lens.on;
    document.body.classList.toggle('past', lens.on && !!lens.mesh);
  }
  $('#btn-1341').onclick = function () {
    lens.on = !lens.on;
    setLensButton();
    renderPhotoView();
    if (lens.on) { lookAt(camera.position.clone().add(V(0, 2.2, -8)), 800); track('used', 'time-lens'); }
  };

  /* ------------------------------------------------------------------ */
  /* Visite guidée                                                       */
  /* ------------------------------------------------------------------ */

  var tour = { on: false, timer: null };
  function setTourButton() {
    var b = $('#btn-tour');
    b.innerHTML = icon(tour.on ? 'pause' : 'play') + '<span>' + esc(tour.on ? _('Mettre en pause') : _('Visite guidée')) + '</span>';
    b.setAttribute('aria-pressed', tour.on);
  }
  function stopTour() { if (!tour.on) return; tour.on = false; clearTimeout(tour.timer); setTourButton(); }
  function startTour() {
    tour.on = true; setTourButton(); track('played', 'guided-tour');
    var i = Math.max(0, ORDER.indexOf(nodeId));
    runNode(i, nodeId === ORDER[i]);
  }
  function runNode(i, here) {
    if (!tour.on) return;
    if (i >= ORDER.length) { stopTour(); closeCard(); toast(_('Fin de la visite guidée. Bonne découverte sur place !')); return; }
    var play = function () {
      var infos = hotspots.filter(function (h) { return h.type === 'info'; });
      playInfo(infos, 0, function () { if (tour.on) runNode(i + 1, false); });
    };
    if (here) play(); else goTo(ORDER[i], play);
  }
  function playInfo(list, j, done) {
    if (!tour.on) return;
    if (j >= list.length) return done();
    var hs = list[j];
    lookAt(hs.pos, 1300, function () {
      if (!tour.on) return;
      openCard(hs);
      var t = infoText(hs);
      speak(t[0] + '. ' + t[1], function () { if (tour.on) tour.timer = setTimeout(function () { playInfo(list, j + 1, done); }, 700); });
    });
  }
  $('#btn-tour').onclick = function () { if (tour.on) { stopTour(); stopSpeech(); } else startTour(); };

  /* ------------------------------------------------------------------ */
  /* Plan, lieux, langue                                                 */
  /* ------------------------------------------------------------------ */

  var MAP = { parvis: [60, 118], cour: [60, 70], oratoire: [60, 24], etages: [112, 70], cellule: [146, 92], terrasse: [130, 26] };
  var LINKS = [['parvis', 'cour'], ['cour', 'oratoire'], ['cour', 'etages'], ['etages', 'cellule'], ['etages', 'terrasse']];
  function renderMap() {
    var s = '<svg viewBox="0 0 180 140" aria-hidden="true"><rect x="34" y="8" width="104" height="94" rx="6" fill="rgba(251,246,236,.08)" stroke="rgba(251,246,236,.25)"/>';
    LINKS.forEach(function (l) { var a = MAP[l[0]], b = MAP[l[1]]; s += '<line x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] + '" stroke="rgba(201,154,59,.55)" stroke-width="2" stroke-dasharray="2 4" stroke-linecap="round"/>'; });
    s += '<g id="wedge"><path d="M0 0L-16 -30A34 34 0 0 1 16 -30Z" fill="rgba(201,154,59,.35)"/></g>';
    ORDER.forEach(function (id, i) {
      var p = MAP[id];
      s += '<g class="mp' + (id === nodeId ? ' here' : '') + '" data-go="' + id + '"><circle cx="' + p[0] + '" cy="' + p[1] + '" r="9"/><text x="' + p[0] + '" y="' + (p[1] + 3.5) + '" text-anchor="middle">' + (i + 1) + '</text></g>';
    });
    $('#map').innerHTML = s + '</svg>';
    $('#map').querySelectorAll('[data-go]').forEach(function (g) { g.addEventListener('click', function () { stopTour(); goTo(g.getAttribute('data-go')); }); });
  }
  function renderChips() {
    $('#chips').innerHTML = ORDER.map(function (id, i) {
      return '<button data-go="' + id + '"' + (id === nodeId ? ' aria-current="true"' : '') + '><b>' + (i + 1) + '</b><span>' + esc(_(NAMES[id])) + '</span></button>';
    }).join('');
    $('#chips').querySelectorAll('[data-go]').forEach(function (b) { b.onclick = function () { stopTour(); goTo(b.getAttribute('data-go')); }; });
  }
  function updateUI() {
    renderMap(); renderChips(); setTourButton(); setLensButton(); setPhotosButton(); renderPhotoView();
    $('#btn-gyro').classList.toggle('on', gyro.on);
    $('#btn-gyro').setAttribute('aria-pressed', gyro.on);
  }

  function closeLang() { var m = $('.lang-menu'); if (m) m.remove(); }
  $('#btn-lang').onclick = function (e) {
    e.stopPropagation();
    if ($('.lang-menu')) return closeLang();
    var m = document.createElement('div'); m.className = 'lang-menu'; m.innerHTML = T.langSwitch('vertical');
    document.body.appendChild(m);
  };
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-setlang]');
    if (b) { e.preventDefault(); closeLang(); var l = b.getAttribute('data-setlang'); if (l !== T.lang) { T.setLang(l); track('changed', 'lang:' + l); } return; }
    if (!e.target.closest('.lang-menu')) closeLang();
  });
  T.onLang(function () {
    stopSpeech();
    renderStatic();
    if (node) { buildHotspots(); updateUI(); showTitle(); }
    if (cardHs) openCard(cardHs);
    if (galOpen()) { var cur = gal.list[gal.i]; openGallery(cur && cur.id); }
  });

  /* ------------------------------------------------------------------ */
  /* Accueil et prise en main                                            */
  /* ------------------------------------------------------------------ */

  var introOpen = !$('#intro').hidden;
  document.body.classList.toggle('intro-open', introOpen);
  function showHint() {
    var h = $('#hint');
    h.firstElementChild.textContent = photoActive() ? _('Glissez pour parcourir la photo · touchez les points i pour en savoir plus') : _('Glissez pour regarder autour de vous · touchez les flèches pour avancer');
    h.hidden = false;
    clearTimeout(showHint.tm);
    showHint.tm = setTimeout(function () { h.hidden = true; }, 7000);
  }
  function closeIntro(guided) {
    $('#intro').hidden = true;
    introOpen = false;
    document.body.classList.remove('intro-open');
    lastInput = performance.now();
    if (node) showTitle();
    track('launched', guided ? 'visite:guidee' : 'visite:libre');
    if (guided) startTour(); else showHint();
  }
  $('#intro-free').onclick = function () { closeIntro(false); };
  $('#intro-guided').onclick = function () { closeIntro(true); };

  /* ------------------------------------------------------------------ */
  /* Boucle de rendu                                                     */
  /* ------------------------------------------------------------------ */

  function resize() {
    var w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;
  }
  window.addEventListener('resize', resize);
  resize();

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

  function frame(now) {
    if (anim) {
      var k = Math.min(1, (now - anim.t0) / anim.ms), e = ease(k);
      view.yaw = anim.y0 + (anim.y1 - anim.y0) * e;
      view.pitch = anim.p0 + (anim.p1 - anim.p0) * e;
      if (k >= 1) { var d = anim.done; anim = null; if (d) d(); }
    } else if (!drag && !gyro.on) {
      view.yaw += view.vy; view.pitch = clamp(view.pitch + view.vp, -1.35, 1.35);
      view.vy *= 0.92; view.vp *= 0.92;
      if (!reduce && !tour.on && (introOpen || now - lastInput > 9000) && $('#card').hidden) view.yaw += 0.0012;
    }
    camera.fov = clamp(baseFov() + view.zoom, 35, 100);
    camera.updateProjectionMatrix();
    camera.rotation.y = view.yaw;
    camera.rotation.x = view.pitch;
    camera.updateMatrixWorld();
    if (lens.mesh) {
      lens.t += ((lens.on ? 1 : 0) - lens.t) * 0.08;
      lens.mesh.material.opacity = lens.t;
      lens.mesh.visible = lens.t > 0.01;
    }
    var time = now / 1000;
    tickers.forEach(function (f) { f(time); });
    var ph = photoActive();
    if (!ph) renderer.render(scene, camera);
    if (node && !ph) placeHotspots();
    if (ph && !reduce && !pv.drag && !tour.on && $('#card').hidden && pv.min < 0 && now - lastInput > 4000) {
      pv.dir = pv.dir || -1;
      setPan(pv.pan + pv.dir * 0.25);
      if (pv.pan <= pv.min || pv.pan >= 0) pv.dir = -pv.dir;
    }
    var w = document.getElementById('wedge');
    if (w && MAP[nodeId]) w.setAttribute('transform', 'translate(' + MAP[nodeId][0] + ' ' + MAP[nodeId][1] + ') rotate(' + (-view.yaw * 180 / Math.PI) + ')');
    requestAnimationFrame(frame);
  }

  renderStatic();
  setTourButton();
  var startId = (location.hash || '').replace('#', '');
  if (NODES[startId]) { $('#intro').hidden = true; introOpen = false; document.body.classList.remove('intro-open'); }
  goTo(NODES[startId] ? startId : 'parvis');
  requestAnimationFrame(frame);

  window.addEventListener('message', function (ev) {
    if (window.parent === window || ev.source !== window.parent) return;
    var d = ev.data;
    if (d && d.type === 'talib:lang' && typeof d.lang === 'string') T.setLang(d.lang);
  });
})();
