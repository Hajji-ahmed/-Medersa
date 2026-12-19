/*
 * Talib 1341 — « Marcher dans la médersa » : visite 3D libre, à la première personne.
 * Reconstitution d'après les photos réelles (assets/img/photos) : portail de pierre et auvent
 * de cèdre, cour étroite et haute sous verrière, colonnes de zellige, sol en damier, bassin,
 * murs de stuc blanc, frise de cèdre sombre, salle de prière et son mihrab, étage des cellules.
 * Les textures du portail, de l'auvent, du stuc, de la frise, du plafond et de la plaque
 * sont découpées dans ces photos (assets/img/tex, licences libres, voir docs/CREDITS_PHOTOS.md).
 * Dimensions estimées à partir des photos : ce n'est pas un relevé du monument.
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

  var renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = !coarse;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  $('#stage').appendChild(renderer.domElement);
  var MAXANI = renderer.capabilities.getMaxAnisotropy();

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(70, 1, 0.05, 220);
  camera.rotation.order = 'YXZ';

  /* ------------------------------------------------------------------ */
  /* Textures : photos réelles et motifs générés                          */
  /* ------------------------------------------------------------------ */

  var manager = new THREE.LoadingManager();
  var loader = new THREE.TextureLoader(manager);
  function photoTex(url, tile) {
    var t = loader.load(url);
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = MAXANI;
    if (tile) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / tile[0], 1 / tile[1]); }
    return t;
  }
  function rng(seed) { var s = seed >>> 0; return function () { s = (s + 0x6D2B79F5) | 0; var t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function canvasTex(w, h, draw, tile) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    var t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding; t.anisotropy = MAXANI;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (tile) t.repeat.set(1 / tile[0], 1 / tile[1]);
    return t;
  }
  function mottle(g, w, h, base, amt, seed, n) {
    var R = rng(seed);
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (var i = 0; i < (n || 900); i++) {
      var r = 3 + R() * 18, x = R() * w, y = R() * h, a = R() * amt;
      g.fillStyle = (R() < 0.5 ? 'rgba(255,255,255,' : 'rgba(60,40,20,') + a + ')';
      g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
      // raccord des bords
      if (x < r) { g.beginPath(); g.arc(x + w, y, r, 0, TAU); g.fill(); }
      if (y < r) { g.beginPath(); g.arc(x, y + h, r, 0, TAU); g.fill(); }
    }
  }
  var TX = {
    plaster: function () { return canvasTex(256, 256, function (g, w, h) { mottle(g, w, h, '#EFEAE0', 0.012, 3, 500); }, [2, 2]); },
    ochre: function () { return canvasTex(256, 256, function (g, w, h) { mottle(g, w, h, '#C99A62', 0.014, 5, 600); }, [2.2, 2.2]); },
    stone: function () {
      return canvasTex(512, 512, function (g, w, h) {
        mottle(g, w, h, '#C8A272', 0.03, 7, 900);
        var R = rng(11), rows = 8;
        g.strokeStyle = 'rgba(120,88,55,.45)'; g.lineWidth = 2;
        for (var r = 0; r < rows; r++) {
          var y = r * h / rows; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
          var x = R() * 80;
          while (x < w) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + h / rows); g.stroke(); x += 90 + R() * 90; }
        }
      }, [3, 3]);
    },
    checker: function () {
      return canvasTex(256, 256, function (g, w, h) {
        var n = 4, s = w / n, R = rng(17);
        for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) {
          var dark = (i + j) % 2 === 0, v = R() * 14;
          g.fillStyle = dark ? 'rgb(' + (28 + v) + ',' + (30 + v) + ',' + (32 + v) + ')' : 'rgb(' + (226 + v / 2) + ',' + (224 + v / 2) + ',' + (216 + v / 2) + ')';
          g.fillRect(i * s, j * s, s, s);
        }
        g.strokeStyle = 'rgba(150,140,125,.8)'; g.lineWidth = 2;
        for (var k = 0; k <= n; k++) { g.beginPath(); g.moveTo(k * s, 0); g.lineTo(k * s, h); g.stroke(); g.beginPath(); g.moveTo(0, k * s); g.lineTo(w, k * s); g.stroke(); }
      }, [0.5, 0.5]);
    },
    // Colonnes : mosaïque en losanges noir, blanc et bleu-vert (d'après les photos de la cour)
    zelCol: function () {
      return canvasTex(256, 256, function (g, w, h) {
        g.fillStyle = '#E8E4DA'; g.fillRect(0, 0, w, h);
        var n = 8, s = w / n, cols = ['#1E2A2C', '#2F6F73', '#1E2A2C', '#3E7F6C'];
        for (var j = 0; j <= n * 2; j++) for (var i = 0; i <= n; i++) {
          var cx = i * s + (j % 2 ? s / 2 : 0), cy = j * s / 2;
          g.fillStyle = (j % 4 === 0) ? cols[i % 4] : (j % 2 ? '#1E2A2C' : '#E8E4DA');
          g.beginPath(); g.moveTo(cx, cy - s / 2 + 2); g.lineTo(cx + s / 2 - 2, cy); g.lineTo(cx, cy + s / 2 - 2); g.lineTo(cx - s / 2 + 2, cy); g.closePath(); g.fill();
        }
      }, [0.36, 0.36]);
    },
    // Lambris de zellige : treillis diagonal noir sur fond blanc, touches vertes
    dado: function () {
      return canvasTex(256, 256, function (g, w, h) {
        g.fillStyle = '#ECE8DE'; g.fillRect(0, 0, w, h);
        g.strokeStyle = '#1C2526'; g.lineWidth = 9;
        for (var k = -4; k <= 8; k++) {
          g.beginPath(); g.moveTo(k * w / 4, 0); g.lineTo(k * w / 4 + h, h); g.stroke();
          g.beginPath(); g.moveTo(k * w / 4, 0); g.lineTo(k * w / 4 - h, h); g.stroke();
        }
        g.fillStyle = '#2E7466';
        for (var i = 0; i < 4; i++) for (var j = 0; j < 4; j++) { g.beginPath(); g.arc(i * w / 4 + w / 8, j * h / 4 + h / 8, 7, 0, TAU); g.fill(); }
      }, [0.5, 0.5]);
    },
    cedar: function () {
      return canvasTex(256, 256, function (g, w, h) {
        var R = rng(23); g.fillStyle = '#4A3020'; g.fillRect(0, 0, w, h);
        for (var i = 0; i < 160; i++) { g.strokeStyle = 'rgba(' + (R() < 0.5 ? '20,12,6' : '120,80,45') + ',' + (0.1 + R() * 0.25) + ')'; g.lineWidth = 1 + R() * 2; var y = R() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w / 3, y + R() * 8 - 4, 2 * w / 3, y + R() * 8 - 4, w, y); g.stroke(); }
      }, [1, 1]);
    },
    lattice: function () {
      return canvasTex(128, 128, function (g, w, h) {
        g.clearRect(0, 0, w, h); g.strokeStyle = '#2B1C12'; g.lineWidth = 7;
        for (var k = -2; k <= 4; k++) {
          g.beginPath(); g.moveTo(k * w / 2, 0); g.lineTo(k * w / 2 + h, h); g.stroke();
          g.beginPath(); g.moveTo(k * w / 2, 0); g.lineTo(k * w / 2 - h, h); g.stroke();
        }
        g.lineWidth = 10; g.strokeRect(0, 0, w, h);
      }, [0.3, 0.3]);
    },
    mat: function () {
      return canvasTex(256, 256, function (g, w, h) {
        var R = rng(31); g.fillStyle = '#B98F55'; g.fillRect(0, 0, w, h);
        for (var y = 0; y < h; y += 4) { g.fillStyle = 'rgba(' + (R() < 0.5 ? '90,60,30' : '230,200,140') + ',' + (0.15 + R() * 0.2) + ')'; g.fillRect(0, y, w, 2); }
        g.fillStyle = 'rgba(140,40,30,.55)'; g.fillRect(0, h * 0.1, w, 10); g.fillRect(0, h * 0.85, w, 10);
      }, [1.2, 1.2]);
    },
    tiles: function () {
      return canvasTex(128, 128, function (g, w, h) {
        g.fillStyle = '#2F6B4C'; g.fillRect(0, 0, w, h);
        for (var i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#3D8460' : '#24563C'; g.fillRect(i * w / 4, 0, w / 4 - 3, h); }
        g.fillStyle = 'rgba(0,0,0,.25)'; for (var j = 0; j < 4; j++) g.fillRect(0, j * h / 4, w, 4);
      }, [0.6, 0.6]);
    },
    paving: function () {
      return canvasTex(512, 512, function (g, w, h) {
        var R = rng(41); g.fillStyle = '#6E655A'; g.fillRect(0, 0, w, h);
        for (var i = 0; i < 70; i++) {
          var cx = R() * w, cy = R() * h, r = 26 + R() * 30, n = 6 + (R() * 3 | 0), v = 120 + R() * 50;
          g.fillStyle = 'rgb(' + (v | 0) + ',' + ((v - 8) | 0) + ',' + ((v - 20) | 0) + ')';
          g.beginPath();
          for (var k = 0; k < n; k++) { var a = k / n * TAU, rr = r * (0.75 + R() * 0.3); g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
          g.closePath(); g.fill();
        }
      }, [2.5, 2.5]);
    },
    rosette: function () {
      var t = canvasTex(512, 512, function (g, w, h) {
        var c = w / 2;
        g.fillStyle = '#ECE8DE'; g.fillRect(0, 0, w, h);
        var rings = [[250, '#2E7466'], [228, '#ECE8DE'], [214, '#1C2526'], [200, '#ECE8DE'], [170, '#3E8A74'], [150, '#ECE8DE']];
        rings.forEach(function (r) { g.fillStyle = r[1]; g.beginPath(); g.arc(c, c, r[0], 0, TAU); g.fill(); });
        g.strokeStyle = '#1C2526'; g.lineWidth = 6;
        for (var k = 0; k < 16; k++) { var a = k / 16 * TAU; g.beginPath(); g.moveTo(c + Math.cos(a) * 150, c + Math.sin(a) * 150); g.lineTo(c + Math.cos(a) * 200, c + Math.sin(a) * 200); g.stroke(); }
      });
      t.repeat.set(1, 1); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
      return t;
    },
    door: function () {
      return canvasTex(256, 512, function (g, w, h) {
        var R = rng(51); g.fillStyle = '#3B2416'; g.fillRect(0, 0, w, h);
        for (var x = 0; x < w; x += 32) { g.fillStyle = 'rgba(0,0,0,' + (0.2 + R() * 0.2) + ')'; g.fillRect(x, 0, 3, h); }
        g.fillStyle = '#7D6A4E';
        for (var y = 30; y < h; y += 46) for (var xx = 24; xx < w; xx += 52) { g.beginPath(); g.arc(xx, y, 5, 0, TAU); g.fill(); }
      });
    },
    sky: function () {
      var t = canvasTex(16, 256, function (g, w, h) {
        var gr = g.createLinearGradient(0, 0, 0, h);
        gr.addColorStop(0, '#5F93C8'); gr.addColorStop(0.55, '#A9C9E3'); gr.addColorStop(1, '#E9E2D2');
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
      });
      t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.repeat.set(1, 1);
      return t;
    },
  };

  function std(o) { return new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.9, metalness: 0 }, o)); }
  var MAT = {
    plaster: std({ map: TX.plaster() }),
    stucco: std({ map: photoTex('assets/img/tex/stuc.jpg', [0.62, 1.1]), roughness: 0.85 }),
    ochre: std({ map: TX.ochre() }),
    stone: std({ map: TX.stone() }),
    checker: std({ map: TX.checker(), roughness: 0.45 }),
    zelCol: std({ map: TX.zelCol(), roughness: 0.35 }),
    dado: std({ map: TX.dado(), roughness: 0.4 }),
    cedar: std({ map: TX.cedar(), roughness: 0.75 }),
    frieze: std({ map: photoTex('assets/img/tex/cedre-frise.jpg', [6.4, 1]), roughness: 0.8 }),
    ceiling: std({ map: photoTex('assets/img/tex/plafond.jpg', [2.6, 3.4]), roughness: 0.8 }),
    lattice: std({ map: TX.lattice(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8 }),
    mat: std({ map: TX.mat(), roughness: 1 }),
    tiles: std({ map: TX.tiles(), roughness: 0.4 }),
    paving: std({ map: TX.paving(), roughness: 0.95 }),
    door: std({ map: TX.door(), roughness: 0.7 }),
    dark: std({ color: '#140E0A', roughness: 1 }),
    white: std({ color: '#F1ECE2', roughness: 0.8 }),
    water: std({ color: '#3B7F86', roughness: 0.08, metalness: 0.2 }),
    bronze: std({ color: '#A57E3C', roughness: 0.35, metalness: 0.85 }),
    glow: std({ color: '#FFD9A0', emissive: '#FFB55A', emissiveIntensity: 1.6 }),
    glass: new THREE.MeshStandardMaterial({ color: '#DDEBF2', transparent: true, opacity: 0.16, roughness: 0.1, metalness: 0, depthWrite: false, side: THREE.DoubleSide }),
    iron: std({ color: '#2A2724', roughness: 0.5, metalness: 0.5 }),
  };
  function photoMat(url) { return std({ map: photoTex(url), roughness: 0.85 }); }

  /* ------------------------------------------------------------------ */
  /* Géométrie                                                           */
  /* ------------------------------------------------------------------ */

  var world = new THREE.Group(); scene.add(world);
  var floors = []; // surfaces où l'on peut cliquer pour marcher
  function add(m, cast, recv) { m.castShadow = cast !== false; m.receiveShadow = recv !== false; world.add(m); return m; }
  // Boîte aux coordonnées de texture en mètres (motifs répétés à l'échelle réelle)
  function box(w, h, d, mat, x, y, z, ry) {
    var g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (var f = 0; f < 6; f++) for (var k = 0; k < 4; k++) { var i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0], uv.getY(i) * dims[f][1]); }
    var m = new THREE.Mesh(g, mat); m.position.set(x, y, z); if (ry) m.rotation.y = ry;
    return add(m);
  }
  function plane(w, h, mat, x, y, z, rx, ry, meters) {
    var g = new THREE.PlaneGeometry(w, h);
    if (meters !== false) { var uv = g.attributes.uv; for (var i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h); }
    var m = new THREE.Mesh(g, mat); m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, 0);
    return add(m, true, true);
  }
  function floor(x0, x1, z0, z1, y, mat) { var m = plane(x1 - x0, z1 - z0, mat, (x0 + x1) / 2, y, (z0 + z1) / 2, -Math.PI / 2); floors.push(m); return m; }

  // Arc brisé outrepassé mérinide : piédroits jusqu'à s, puis deux arcs qui se rejoignent au sommet.
  function archPath(cx, w, s, y0) {
    var hw = w / 2, e = w * 0.12, R = hw + e, pts = [], N = 14;
    var top = Math.acos(e / R);
    pts.push([cx - hw, y0]);
    for (var i = 0; i <= N; i++) { var a = Math.PI - (Math.PI - top) * i / N; pts.push([cx + e + R * Math.cos(a), s + R * Math.sin(a) * 0.82]); }
    for (var j = N; j >= 0; j--) { var b = Math.PI - (Math.PI - top) * j / N; pts.push([cx - e - R * Math.cos(b), s + R * Math.sin(b) * 0.82]); }
    pts.push([cx + hw, y0]);
    return pts;
  }
  function archApex(w, s) { var hw = w / 2, e = w * 0.12, R = hw + e; return s + Math.sqrt(R * R - e * e) * 0.82; }
  function rectPath(x0, x1, y0, y1) { return [[x0, y0], [x0, y1], [x1, y1], [x1, y0]]; }
  // Mur percé (dans le plan x/y, épaisseur selon z), puis posé : centre (x, z), rotation ry.
  function wall(len, h, th, holes, mat, x, y, z, ry) {
    // Les ouvertures qui touchent le sol (portes, arcades) sont découpées dans le contour ;
    // les autres (fenêtres) sont des trous.
    var notches = [], inner = [];
    (holes || []).forEach(function (pts) { if (Math.min.apply(null, pts.map(function (q) { return q[1]; })) <= 0.001) notches.push(pts); else inner.push(pts); });
    notches.sort(function (a, b) { return a[0][0] - b[0][0]; });
    var sh = new THREE.Shape();
    sh.moveTo(-len / 2, 0);
    notches.forEach(function (pts) { pts.forEach(function (q) { sh.lineTo(q[0], Math.max(0, q[1])); }); });
    sh.lineTo(len / 2, 0); sh.lineTo(len / 2, h); sh.lineTo(-len / 2, h); sh.lineTo(-len / 2, 0);
    inner.forEach(function (pts) {
      var p = new THREE.Path(); p.moveTo(pts[0][0], pts[0][1]);
      for (var i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
      p.lineTo(pts[0][0], pts[0][1]); sh.holes.push(p);
    });
    var g = new THREE.ExtrudeGeometry(sh, { depth: th, bevelEnabled: false, curveSegments: 1 });
    g.translate(0, 0, -th / 2);
    var m = new THREE.Mesh(g, mat); m.position.set(x, y, z); m.rotation.y = ry || 0;
    return add(m);
  }

  /* ---------- Dimensions (mètres, estimées d'après les photos) ---------- */
  var CX = 3, CZ = 3.6;          // cour à ciel ouvert : 6 × 7,2 m
  var GX = 4.7, GZ = 5.3;        // murs extérieurs des galeries
  var AR = 2.7;                  // naissance des arcs
  var GH = 4.2;                  // plafond des galeries
  var TOP = 9;                   // verrière
  var HALL = [-11.3, -5.6];      // salle de prière (z)
  var UP = 4.4;                  // étage des cellules

  /* ---------- Sols ---------- */
  floor(-GX, GX, -GZ, GZ, 0, MAT.checker);                    // cour et galeries
  floor(-GX, GX, HALL[0], HALL[1], 0.001, MAT.mat);           // salle de prière (nattes)
  floor(-1, 1, HALL[1], -GZ, 0.002, MAT.checker);             // seuil
  floor(-0.9, 0.9, GZ, 7.6, 0, MAT.checker);                  // vestibule
  floor(-14, 14, 7.6, 14, -0.002, MAT.paving);                // rue
  floor(GX, 6.1, -GZ, GZ, 0, MAT.checker);                    // cage d'escalier (bas)

  /* ---------- Bassin central ---------- */
  var ros = new THREE.Mesh(new THREE.CircleGeometry(1.25, 48), std({ map: TX.rosette(), roughness: 0.4 }));
  ros.rotation.x = -Math.PI / 2; ros.position.y = 0.004; add(ros, false, true);
  var rim = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.07, 10, 48), MAT.white); rim.rotation.x = -Math.PI / 2; rim.position.y = 0.06; add(rim);
  var water = new THREE.Mesh(new THREE.CircleGeometry(0.6, 40), MAT.water); water.rotation.x = -Math.PI / 2; water.position.y = 0.03; add(water, false, true);
  var jet = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.22, 10), MAT.bronze); jet.position.y = 0.12; add(jet);

  /* ---------- Arcades de la cour (stuc blanc ciselé, jusqu'à la verrière) ---------- */
  var colPos = [];
  function arcade(axis, fixed, spans) {
    // spans : positions des colonnes le long du côté ; arcs entre deux colonnes successives
    var len = spans[spans.length - 1] - spans[0], mid = (spans[0] + spans[spans.length - 1]) / 2, holes = [], i;
    for (i = 0; i < spans.length - 1; i++) {
      var a = spans[i] - mid + 0.2, b = spans[i + 1] - mid - 0.2, w = b - a;
      holes.push(archPath((a + b) / 2, w, AR, -0.01));
    }
    // fenêtres à treillis de l'étage, au-dessus de chaque arc
    for (i = 0; i < spans.length - 1; i++) {
      var c = (spans[i] + spans[i + 1]) / 2 - mid, ww = Math.min(1.1, (spans[i + 1] - spans[i]) * 0.5);
      holes.push(rectPath(c - ww / 2, c + ww / 2, 5.2, 6.6));
    }
    var th = 0.34, x = axis === 'x' ? mid : fixed, z = axis === 'x' ? fixed : mid, ry = axis === 'x' ? 0 : Math.PI / 2;
    wall(len + 0.4, TOP, th, holes, MAT.stucco, x, 0, z, ry);
    for (i = 0; i < spans.length - 1; i++) {
      var cc = (spans[i] + spans[i + 1]) / 2, w2 = Math.min(1.1, (spans[i + 1] - spans[i]) * 0.5);
      // moucharabieh de cèdre et linteau sombre
      var lx = axis === 'x' ? cc : fixed, lz = axis === 'x' ? fixed : cc;
      plane(w2, 1.4, MAT.lattice, lx, 5.9, lz, 0, ry);
      var sg = fixed > 0 ? 1 : -1;
      plane(w2 + 0.1, 1.5, MAT.dark, axis === 'x' ? lx : lx + sg * 0.3, 5.9, axis === 'x' ? lz + sg * 0.3 : lz, 0, ry);
      box(axis === 'x' ? w2 + 0.3 : 0.4, 0.14, axis === 'x' ? 0.4 : w2 + 0.3, MAT.cedar, lx, 6.67, lz);
    }
    spans.forEach(function (s) {
      var px = axis === 'x' ? s : fixed, pz = axis === 'x' ? fixed : s;
      colPos.push([px, pz]);
    });
    // frise de cèdre sculpté sous la verrière, et bandeau sombre du premier étage
    var fx = axis === 'x' ? mid : fixed + (fixed > 0 ? -0.2 : 0.2), fz = axis === 'x' ? fixed + (fixed > 0 ? -0.2 : 0.2) : mid;
    box(axis === 'x' ? len + 0.4 : 0.12, 1.05, axis === 'x' ? 0.12 : len + 0.4, MAT.frieze, fx, 7.85, fz);
    box(axis === 'x' ? len + 0.4 : 0.12, 0.5, axis === 'x' ? 0.12 : len + 0.4, MAT.frieze, fx, 4.6, fz);
    // corbeaux sous l'avant-toit
    for (var k = 0; k <= Math.round(len / 0.45); k++) {
      var t = spans[0] + k * len / Math.round(len / 0.45);
      box(axis === 'x' ? 0.12 : 0.5, 0.28, axis === 'x' ? 0.5 : 0.12, MAT.cedar, axis === 'x' ? t : fixed + (fixed > 0 ? -0.35 : 0.35), 8.4, axis === 'x' ? fixed + (fixed > 0 ? -0.35 : 0.35) : t);
    }
  }
  var LONG = [-CZ, -CZ / 2, 0, CZ / 2, CZ];
  arcade('z', -CX, LONG);
  arcade('z', CX, LONG);
  arcade('x', -CZ, [-CX, -1.3, 1.3, CX]);
  arcade('x', CZ, [-CX, -1.3, 1.3, CX]);
  // colonnes revêtues de zellige, chapiteaux de stuc
  var seenCol = {};
  colPos.forEach(function (p) {
    var k = p[0].toFixed(2) + ',' + p[1].toFixed(2); if (seenCol[k]) return; seenCol[k] = 1;
    var colG = new THREE.CylinderGeometry(0.21, 0.23, AR - 0.35, 20, 1, true), uv = colG.attributes.uv;
    for (var i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.4, uv.getY(i) * (AR - 0.35));
    var c = new THREE.Mesh(colG, MAT.zelCol); c.position.set(p[0], (AR - 0.35) / 2 + 0.12, p[1]); add(c);
    box(0.5, 0.12, 0.5, MAT.white, p[0], 0.06, p[1]);
    box(0.52, 0.32, 0.52, MAT.stucco, p[0], AR - 0.08, p[1]);
  });

  // verrière moderne qui couvre aujourd'hui la cour
  var roofG = new THREE.Mesh(new THREE.PlaneGeometry(CX * 2 + 0.6, CZ * 2 + 0.6), MAT.glass);
  roofG.rotation.x = -Math.PI / 2; roofG.position.y = TOP; roofG.renderOrder = 2; world.add(roofG);
  for (var gx = -CX; gx <= CX + 0.01; gx += 1) { var bar = box(0.05, 0.07, CZ * 2 + 0.6, MAT.iron, gx, TOP + 0.02, 0); bar.receiveShadow = false; }
  for (var gz = -CZ; gz <= CZ + 0.01; gz += 1.2) { var bar2 = box(CX * 2 + 0.6, 0.07, 0.05, MAT.iron, 0, TOP + 0.02, gz); bar2.receiveShadow = false; }
  // toits et murs au-dessus des galeries (fermeture du volume)
  box(GX * 2 + 0.6, 0.3, GZ - CZ, MAT.cedar, 0, TOP + 0.15, -(GZ + CZ) / 2);
  box(GX * 2 + 0.6, 0.3, GZ - CZ, MAT.cedar, 0, TOP + 0.15, (GZ + CZ) / 2);
  box(GX - CX, 0.3, CZ * 2, MAT.cedar, -(GX + CX) / 2, TOP + 0.15, 0);
  box(GX - CX, 0.3, CZ * 2, MAT.cedar, (GX + CX) / 2, TOP + 0.15, 0);

  // plafonds des galeries (cèdre) et murs du fond avec lambris de zellige
  [[-GX, -CX, -GZ, GZ], [CX, GX, -GZ, GZ], [-CX, CX, -GZ, -CZ], [-CX, CX, CZ, GZ]].forEach(function (r) {
    plane(r[1] - r[0], r[3] - r[2], MAT.cedar, (r[0] + r[1]) / 2, GH, (r[2] + r[3]) / 2, Math.PI / 2);
  });
  function dado(len, x, z, ry) { var m = plane(len, 1.3, MAT.dado, x, 0.65, z, 0, ry); return m; }

  // mur ouest des galeries
  wall(GZ * 2, GH, 0.3, [], MAT.plaster, -GX - 0.15, 0, 0, Math.PI / 2);
  dado(GZ * 2, -GX + 0.005, 0, Math.PI / 2);
  // mur est, avec la porte de l'escalier (z ≈ −4,6)
  wall(GZ * 2, GH, 0.3, [archPath(-4.65, 0.95, 1.9, -0.01)], MAT.plaster, GX + 0.15, 0, 0, -Math.PI / 2);
  dado(GZ * 2 - 1.6, GX - 0.005, 0.8, -Math.PI / 2);
  // mur nord des galeries, avec la grande porte de la salle de prière
  var hallDoor = archPath(0, 1.9, 2.5, -0.01);
  wall(GX * 2, 6.6, 0.3, [hallDoor], MAT.plaster, 0, 0, HALL[1] + 0.15);
  dado(GX - 1.4, -(GX + 1.4) / 2, -GZ + 0.005, 0); dado(GX - 1.4, (GX + 1.4) / 2, -GZ + 0.005, 0);
  // encadrement de stuc ciselé autour de la porte de la salle
  box(0.36, 3.7, 0.08, MAT.stucco, -1.18, 1.85, -GZ + 0.06); box(0.36, 3.7, 0.08, MAT.stucco, 1.18, 1.85, -GZ + 0.06);
  box(2.72, 0.5, 0.08, MAT.stucco, 0, 3.75, -GZ + 0.06);
  var lamp1 = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 0.3, 8), MAT.bronze); lamp1.position.set(0, 3.55, -GZ + 0.55); add(lamp1);
  var ch1 = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.5, 4), MAT.iron); ch1.position.set(0, 3.95, -GZ + 0.55); add(ch1, false);
  // mur sud des galeries, porte vers le vestibule
  wall(GX * 2, GH, 0.3, [archPath(0, 1.2, 2.3, -0.01)], MAT.plaster, 0, 0, GZ + 0.15);
  dado(GX - 1.0, -(GX + 1.0) / 2, GZ - 0.005, Math.PI); dado(GX - 1.0, (GX + 1.0) / 2, GZ - 0.005, Math.PI);

  // plaque de fondation (galerie nord-ouest) : texture tirée de la photo de la stèle
  var plaque = plane(0.9, 1.12, photoMat('assets/img/tex/plaque.jpg'), -GX + 0.02, 2.2, -4.3, 0, Math.PI / 2, false);

  /* ---------- Salle de prière ---------- */
  var HW = GX, HZ0 = HALL[0], HZ1 = HALL[1], HH = 6.4, hallMid = (HZ0 + HZ1) / 2, hallLen = HZ1 - HZ0;
  wall(hallLen, HH, 0.3, [], MAT.plaster, -HW - 0.15, 0, hallMid, Math.PI / 2);
  wall(hallLen, HH, 0.3, [], MAT.plaster, HW + 0.15, 0, hallMid, -Math.PI / 2);
  dado(hallLen, -HW + 0.005, hallMid, Math.PI / 2); dado(hallLen, HW - 0.005, hallMid, -Math.PI / 2);
  // mur de la qibla, percé du mihrab
  var mihrab = archPath(0, 1.25, 1.9, -0.01);
  wall(HW * 2, HH, 0.3, [mihrab], MAT.plaster, 0, 0, HZ0 - 0.15);
  dado(HW - 1.2, -(HW + 1.2) / 2, HZ0 + 0.005, 0); dado(HW - 1.2, (HW + 1.2) / 2, HZ0 + 0.005, 0);
  // niche du mihrab (polygonale), encadrement et inscriptions en stuc
  for (var s = 0; s < 5; s++) {
    var a = Math.PI * (s + 0.5) / 5, r = 0.62;
    box(0.42, 2.9, 0.06, MAT.stucco, Math.cos(a) * r, 1.45, HZ0 - 0.3 - Math.sin(a) * r, Math.PI / 2 - a);
  }
  box(1.3, 0.06, 1.0, MAT.stucco, 0, 2.95, HZ0 - 0.6);
  floor(-0.7, 0.7, HZ0 - 1.0, HZ0, 0.002, MAT.mat);
  // encadrement : deux bandes latérales et un panneau au-dessus de l'arc
  box(0.62, 3.3, 0.06, MAT.stucco, -0.95, 1.65, HZ0 + 0.03); box(0.62, 3.3, 0.06, MAT.stucco, 0.95, 1.65, HZ0 + 0.03);
  box(2.6, 1.6, 0.06, MAT.stucco, 0, 4.1, HZ0 + 0.03);
  // plafond de cèdre peint (photo du plafond de la médersa)
  plane(HW * 2, hallLen, MAT.ceiling, 0, HH, hallMid, Math.PI / 2);
  // lustre de bronze
  var chain = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 2.4, 4), MAT.iron); chain.position.set(0, HH - 1.2, hallMid); add(chain, false);
  var lant = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 0.9, 8), MAT.bronze); lant.position.set(0, HH - 2.85, hallMid); add(lant);
  var lantG = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8), MAT.glow); lantG.position.set(0, HH - 2.95, hallMid); add(lantG, false);
  var hallLight = new THREE.PointLight('#FFC27A', 1.3, 14, 1.6); hallLight.position.set(0, HH - 3.1, hallMid); scene.add(hallLight);

  /* ---------- Vestibule et façade sur la rue ---------- */
  var FZ = 7.6;
  wall(FZ - GZ, 3.6, 0.3, [], MAT.plaster, -1.05, 0, (FZ + GZ) / 2, Math.PI / 2);
  wall(FZ - GZ, 3.6, 0.3, [], MAT.plaster, 1.05, 0, (FZ + GZ) / 2, -Math.PI / 2);
  dado(FZ - GZ, -0.895, (FZ + GZ) / 2, Math.PI / 2); dado(FZ - GZ, 0.895, (FZ + GZ) / 2, -Math.PI / 2);
  plane(2.1, FZ - GZ, MAT.cedar, 0, 3.6, (FZ + GZ) / 2, Math.PI / 2);
  // mur de pierre ocre de la façade (percé pour la porte)
  wall(28, 9, 0.4, [rectPath(-0.86, 0.86, -0.01, 3.55)], MAT.stone, 0, 0, FZ + 0.2);
  // portail : photo réelle (cadre de pierre sculpté), percée de la vraie forme de la porte
  var PW = 5.6, PH = PW * 896 / 903, PU = 0.407, PX = (0.5 - PU) * PW, PY0 = -0.078 * PH;
  (function () {
    var u0 = 0.256, u1 = 0.558, vs = 0.594, va = 0.703;
    var dl = (u0 - 0.5) * PW, dr = (u1 - 0.5) * PW, dw = dr - dl, ys = vs * PH, ya = va * PH;
    var sh = new THREE.Shape();
    sh.moveTo(-PW / 2, 0); sh.lineTo(PW / 2, 0); sh.lineTo(PW / 2, PH); sh.lineTo(-PW / 2, PH); sh.lineTo(-PW / 2, 0);
    var hole = new THREE.Path(), N = 16, cx = (dl + dr) / 2, hw = dw / 2;
    hole.moveTo(dl, 0.068 * PH);
    hole.lineTo(dl, ys);
    for (var i = 1; i <= N; i++) { var t = i / N; hole.lineTo(cx - hw * Math.cos(t * Math.PI / 2), ys + (ya - ys) * Math.sin(t * Math.PI / 2)); }
    for (var j = N - 1; j >= 0; j--) { var t2 = j / N; hole.lineTo(cx + hw * Math.cos(t2 * Math.PI / 2), ys + (ya - ys) * Math.sin(t2 * Math.PI / 2)); }
    hole.lineTo(dr, 0.068 * PH);
    sh.holes.push(hole);
    var g = new THREE.ShapeGeometry(sh, 1), pos = g.attributes.position, uv = g.attributes.uv;
    for (var k = 0; k < pos.count; k++) uv.setXY(k, pos.getX(k) / PW + 0.5, pos.getY(k) / PH);
    var m = new THREE.Mesh(g, photoMat('assets/img/tex/portail.jpg'));
    m.position.set(PX, PY0, FZ + 0.42); add(m, false, true);
  })();
  // vantaux de cèdre cloutés, ouverts vers l'intérieur
  var leafL = box(0.85, 3.2, 0.08, MAT.door, -0.75, 1.6, FZ - 0.45); leafL.rotation.y = -1.2;
  var leafR = box(0.85, 3.2, 0.08, MAT.door, 0.75, 1.6, FZ - 0.45); leafR.rotation.y = 1.2;
  // auvent de cèdre sculpté (face avant : photo réelle), toit de tuiles vertes
  var CW = 5.0, CY = PY0 + PH + 0.05;
  var canopy = new THREE.Mesh(new THREE.BoxGeometry(CW, 1.35, 1.05), [MAT.cedar, MAT.cedar, MAT.cedar, MAT.cedar, photoMat('assets/img/tex/auvent.jpg'), MAT.cedar]);
  canopy.position.set(PX - 0.1, CY + 0.68, FZ + 0.95); add(canopy);
  var roof = box(CW + 0.4, 0.14, 1.45, MAT.tiles, PX - 0.1, CY + 1.55, FZ + 0.92); roof.rotation.x = 0.28;
  // niche-fontaine au toit de tuiles vertes (à gauche du portail)
  box(1.3, 2.6, 0.35, MAT.plaster, -5.2, 1.3, FZ + 0.55);
  box(0.7, 1.4, 0.06, MAT.dark, -5.2, 1.15, FZ + 0.72);
  plane(0.62, 1.1, MAT.lattice, -5.2, 1.3, FZ + 0.77, 0, 0);
  box(1.6, 0.12, 0.7, MAT.tiles, -5.2, 2.7, FZ + 0.75).rotation.x = 0.3;
  var basinF = box(0.9, 0.5, 0.5, MAT.stone, -5.2, 0.25, FZ + 0.85);
  // maisons de l'autre côté de la rue
  var R0 = rng(77);
  for (var hx = -14; hx < 14; hx += 3.5) {
    var hh = 4.5 + R0() * 2.5, hm = R0() < 0.5 ? MAT.plaster : MAT.ochre;
    box(3.5, hh, 1, hm, hx + 1.75, hh / 2, 13.2);
    box(0.9, 2.1, 0.06, MAT.door, hx + 1.75, 1.05, 12.67);
    if (R0() < 0.6) box(0.6, 0.7, 0.06, MAT.dark, hx + 1.75 + (R0() - 0.5), 4 + R0(), 12.67);
  }
  box(1, 6, 6, MAT.plaster, -14.5, 3, 10.6); box(1, 6, 6, MAT.plaster, 14.5, 3, 10.6);
  // minaret de la Grande Mosquée, visible depuis la rue
  box(3.2, 22, 3.2, MAT.plaster, -10, 11, -4); box(3.4, 0.4, 3.4, MAT.tiles, -10, 22.2, -4);
  box(1.6, 3, 1.6, MAT.plaster, -10, 23.9, -4);
  // volume du bâtiment (au-delà des murs, pour fermer la silhouette)
  box(GX * 2 + 1.2, TOP + 0.6, 0.3, MAT.stone, 0, (TOP + 0.6) / 2, HZ0 - 1.4);

  /* ---------- Escalier et étage des cellules ---------- */
  var SX0 = GX, SX1 = 6.1, SZ0 = -4.3, SZ1 = 2.9, NST = 22;
  for (var st = 0; st < NST; st++) {
    var zz = SZ0 + (st + 0.5) * (SZ1 - SZ0) / NST, yy = (st + 1) * UP / NST;
    box(SX1 - SX0, yy, (SZ1 - SZ0) / NST, MAT.plaster, (SX0 + SX1) / 2, yy / 2, zz).material = st % 2 ? MAT.plaster : MAT.ochre;
  }
  var ramp = new THREE.Mesh(new THREE.PlaneGeometry(SX1 - SX0, Math.hypot(SZ1 - SZ0, UP)), std({ visible: false }));
  ramp.rotation.x = -Math.PI / 2 + Math.atan2(UP, SZ1 - SZ0); ramp.position.set((SX0 + SX1) / 2, UP / 2, (SZ0 + SZ1) / 2); ramp.visible = false; world.add(ramp); floors.push(ramp);
  wall(GZ * 2, UP, 0.2, [], MAT.ochre, SX1 + 0.1, 0, 0, Math.PI / 2);         // mur sous l'étage
  wall(GZ * 2, 4.85, 0.3, [], MAT.ochre, GX + 0.45, GH, 0, Math.PI / 2);         // mur haut, côté cour (parapet de la terrasse)
  plane(SX1 - SX0 + 0.3, GZ * 2, MAT.cedar, (SX0 + SX1) / 2, 8, 0, Math.PI / 2);
  // étage : coursive autour d'un puits de lumière ocre, balustrade de bois tourné
  var UX1 = 11, WX0 = 7.6, WX1 = 9.6, WZ0 = -3, WZ1 = 2.9;
  var ROOF = 8, T0 = 6.5, TX1 = 10.5, T1 = -4.1; // terrasse, escalier de la terrasse (x de T0 à TX1, z < T1)
  floor(SX1, UX1, -GZ, WZ0, UP, MAT.ochre); floor(SX1, UX1, WZ1, GZ, UP, MAT.ochre);
  floor(SX1, WX0, WZ0, WZ1, UP, MAT.ochre); floor(WX1, UX1, WZ0, WZ1, UP, MAT.ochre);
  floor(SX0, SX1, SZ1, GZ, UP, MAT.ochre);
  floor(WX0, WX1, WZ0, WZ1, 0.01, MAT.ochre);
  box(SX1 - SX0, 0.2, GZ - SZ1, MAT.ochre, (SX0 + SX1) / 2, UP - 0.1, (SZ1 + GZ) / 2);
  [[SX1, UX1, -GZ, WZ0], [SX1, UX1, WZ1, GZ], [SX1, WX0, WZ0, WZ1], [WX1, UX1, WZ0, WZ1]].forEach(function (r) {
    box(r[1] - r[0], 0.2, r[3] - r[2], MAT.ochre, (r[0] + r[1]) / 2, UP - 0.1, (r[2] + r[3]) / 2);
    if (r[2] === -GZ) { // coursive nord : trémie de l'escalier de la terrasse
      plane(r[1] - r[0], WZ0 - T1, MAT.cedar, (r[0] + r[1]) / 2, 7.4, (T1 + WZ0) / 2, Math.PI / 2);
      plane(T0 - r[0], T1 + GZ, MAT.cedar, (r[0] + T0) / 2, 7.4, (T1 - GZ) / 2, Math.PI / 2);
      plane(r[1] - TX1, T1 + GZ, MAT.cedar, (TX1 + r[1]) / 2, 7.4, (T1 - GZ) / 2, Math.PI / 2);
      return;
    }
    plane(r[1] - r[0], r[3] - r[2], MAT.cedar, (r[0] + r[1]) / 2, 7.4, (r[2] + r[3]) / 2, Math.PI / 2);
  });
  // murs du puits (sous la coursive) et murs extérieurs de l'étage
  wall(WZ1 - WZ0, UP, 0.2, [], MAT.ochre, WX0 - 0.1, 0, (WZ0 + WZ1) / 2, Math.PI / 2);
  wall(WZ1 - WZ0, UP, 0.2, [], MAT.ochre, WX1 + 0.1, 0, (WZ0 + WZ1) / 2, -Math.PI / 2);
  wall(WX1 - WX0, UP, 0.2, [], MAT.ochre, (WX0 + WX1) / 2, 0, WZ0 - 0.1);
  wall(WX1 - WX0, UP, 0.2, [], MAT.ochre, (WX0 + WX1) / 2, 0, WZ1 + 0.1);
  // portes des cellules (arcs outrepassés, vantaux de cèdre)
  function cellDoor(x, z, ry) {
    var g = new THREE.Group();
    var fr = new THREE.Mesh(new THREE.ShapeGeometry((function () { var s2 = new THREE.Shape(), p = archPath(0, 1.05, 1.6, 0); s2.moveTo(p[0][0], p[0][1]); p.forEach(function (q) { s2.lineTo(q[0], q[1]); }); return s2; })()), MAT.door);
    fr.position.set(0, 0, 0.02); g.add(fr);
    g.position.set(x, UP, z); g.rotation.y = ry; world.add(g);
  }
  wall(GZ * 2, 3.6, 0.3, [archPath(-1.4, 1.0, 1.55, -0.01)], MAT.ochre, UX1 + 0.15, UP, 0, -Math.PI / 2);
  wall(UX1 - SX0, 3.6, 0.3, [], MAT.ochre, (SX0 + UX1) / 2, UP, -GZ - 0.15);
  wall(UX1 - SX0, 3.6, 0.3, [], MAT.ochre, (SX0 + UX1) / 2, UP, GZ + 0.15, Math.PI);
  cellDoor(UX1 - 0.01, -1.4, -Math.PI / 2);
  cellDoor(7.4, GZ - 0.01, Math.PI); cellDoor(9.2, GZ - 0.01, Math.PI);

  /* ---------- Une cellule de talib, ouverte ---------- */
  var CL = [UX1 + 0.3, 13.6, 0.1, 2.7], CH = 2.9;
  floor(UX1, CL[1], CL[2], CL[3], UP, MAT.mat);
  wall(CL[3] - CL[2], CH, 0.2, [], MAT.plaster, CL[1] + 0.1, UP, (CL[2] + CL[3]) / 2, -Math.PI / 2);
  wall(CL[1] - UX1, CH, 0.2, [], MAT.plaster, (UX1 + CL[1]) / 2, UP, CL[2] - 0.1);
  wall(CL[1] - UX1, CH, 0.2, [], MAT.plaster, (UX1 + CL[1]) / 2, UP, CL[3] + 0.1, Math.PI);
  plane(CL[1] - UX1, CL[3] - CL[2], MAT.cedar, (UX1 + CL[1]) / 2, UP + CH, (CL[2] + CL[3]) / 2, Math.PI / 2);
  box(CL[1] - UX1 + 0.4, 0.3, CL[3] - CL[2] + 0.4, MAT.ochre, (UX1 + CL[1]) / 2, UP + CH + 0.15, (CL[2] + CL[3]) / 2);
  box(1.9, 0.08, 0.9, MAT.mat, 12.6, UP + 0.04, 2.15);                       // natte
  box(1.7, 0.16, 0.7, std({ color: '#7A3B2A', roughness: 1 }), 12.6, UP + 0.12, 2.2); // couverture
  box(0.6, 0.32, 0.4, MAT.cedar, 13.2, UP + 0.16, 0.6);                       // écritoire basse
  var book = box(0.26, 0.04, 0.2, std({ color: '#E8DDC2' }), 13.2, UP + 0.34, 0.6); book.rotation.y = 0.3;
  box(0.05, 0.12, 0.05, MAT.dark, 13.38, UP + 0.38, 0.52);                    // encrier
  box(0.22, 0.9, 0.62, MAT.dark, 13.5, UP + 1.45, 1.4);                         // niche aux livres
  ['#7A2E22', '#2F5E4A', '#8C6A2E', '#5A3A6A'].forEach(function (c, i) { box(0.2, 0.26, 0.05 + i * 0.01, std({ color: c, roughness: 0.8 }), 13.42, UP + 1.13, 1.22 + i * 0.09); });
  box(0.2, 0.05, 0.4, std({ color: '#E8DDC2' }), 13.42, UP + 1.45, 1.45);
  plane(0.35, 0.45, std({ color: '#FFF4DC', emissive: '#FFE7B0', emissiveIntensity: 0.9 }), 13.49, UP + 2.3, 2.0, 0, -Math.PI / 2, false); // lucarne haute
  var day = new THREE.PointLight('#FFF1D6', 0.5, 4, 1.5); day.position.set(13.2, UP + 2.3, 2.0); scene.add(day);
  box(0.12, 0.18, 0.12, std({ color: '#F4EBD8' }), 12.95, UP + 0.41, 0.48);   // bougie
  var flame = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), MAT.glow); flame.position.set(12.95, UP + 0.53, 0.48); add(flame, false);
  var candle = new THREE.PointLight('#FFB45A', 0.9, 5, 1.8); candle.position.set(12.95, UP + 0.7, 0.48); scene.add(candle);
  // balustrades de bois tourné (puits de lumière et cage d'escalier)
  var balG = new THREE.CylinderGeometry(0.035, 0.05, 0.85, 6);
  function balustrade(x0, z0, x1, z1) {
    var len = Math.hypot(x1 - x0, z1 - z0), n = Math.round(len / 0.16), ang = Math.atan2(x1 - x0, z1 - z0);
    for (var i = 0; i <= n; i++) { var b = new THREE.Mesh(balG, MAT.cedar); b.position.set(x0 + (x1 - x0) * i / n, UP + 0.43, z0 + (z1 - z0) * i / n); add(b, true, false); }
    var rail = box(0.1, 0.08, len, MAT.cedar, (x0 + x1) / 2, UP + 0.9, (z0 + z1) / 2, ang);
    box(0.08, 0.05, len, MAT.cedar, (x0 + x1) / 2, UP + 0.03, (z0 + z1) / 2, ang);
    return rail;
  }
  balustrade(WX0, WZ0, WX0, WZ1); balustrade(WX1, WZ0, WX1, WZ1); balustrade(WX0, WZ0, WX1, WZ0); balustrade(WX0, WZ1, WX1, WZ1);
  balustrade(SX1, -GZ, SX1, SZ1);
  // poteaux et avant-toit de tuiles vertes autour du puits
  [[WX0, WZ0], [WX1, WZ0], [WX0, WZ1], [WX1, WZ1]].forEach(function (p) { box(0.16, 3.0, 0.16, MAT.cedar, p[0], UP + 1.5, p[1]); });
  box(WX1 - WX0 + 0.8, 0.12, 0.7, MAT.tiles, (WX0 + WX1) / 2, 7.5, WZ0 + 0.15).rotation.x = -0.35;
  box(WX1 - WX0 + 0.8, 0.12, 0.7, MAT.tiles, (WX0 + WX1) / 2, 7.5, WZ1 - 0.15).rotation.x = 0.35;
  box(0.7, 0.12, WZ1 - WZ0, MAT.tiles, WX0 + 0.15, 7.5, (WZ0 + WZ1) / 2).rotation.z = 0.35;
  box(0.7, 0.12, WZ1 - WZ0, MAT.tiles, WX1 - 0.15, 7.5, (WZ0 + WZ1) / 2).rotation.z = -0.35;


  /* ---------- Escalier et toit-terrasse ---------- */
  var NST2 = 18;
  for (var s2i = 0; s2i < NST2; s2i++) {
    var xx2 = T0 + (s2i + 0.5) * (TX1 - T0) / NST2, yy2 = (s2i + 1) * (ROOF - UP) / NST2;
    box((TX1 - T0) / NST2, 0.18, 0.85, s2i % 2 ? MAT.ochre : MAT.plaster, xx2, UP + yy2 - 0.09, -GZ + 0.62);
  }
  box(TX1 - T0, 0.08, 0.06, MAT.cedar, (T0 + TX1) / 2, (UP + ROOF) / 2 + 0.9, -GZ + 1.08).rotation.z = Math.atan2(ROOF - UP, TX1 - T0);
  var ramp2 = new THREE.Mesh(new THREE.PlaneGeometry(Math.hypot(TX1 - T0, ROOF - UP), 0.85), std({ visible: false }));
  ramp2.rotation.set(-Math.PI / 2, Math.atan2(ROOF - UP, TX1 - T0), 0, 'YXZ'); ramp2.position.set((T0 + TX1) / 2, (UP + ROOF) / 2, -GZ + 0.62);
  ramp2.visible = false; world.add(ramp2); floors.push(ramp2);
  // sol de la terrasse (en pièces, autour du puits et de la trémie)
  [[SX0, T0, -GZ, T1], [TX1, UX1, -GZ, T1], [SX0, UX1, T1, WZ0], [SX0, WX0, WZ0, WZ1], [WX1, UX1, WZ0, WZ1], [SX0, UX1, WZ1, GZ]].forEach(function (r) {
    box(r[1] - r[0], 0.22, r[3] - r[2], MAT.plaster, (r[0] + r[1]) / 2, ROOF - 0.11, (r[2] + r[3]) / 2);
    floor(r[0], r[1], r[2], r[3], ROOF + 0.001, MAT.ochre);
  });
  // parapets, et muret autour du puits de lumière
  box(0.25, 1.05, GZ * 2 + 0.5, MAT.ochre, UX1 + 0.15, ROOF + 0.52, 0);
  box(UX1 - SX0 + 0.3, 1.05, 0.25, MAT.ochre, (SX0 + UX1) / 2, ROOF + 0.52, -GZ - 0.15);
  box(UX1 - SX0 + 0.3, 1.05, 0.25, MAT.ochre, (SX0 + UX1) / 2, ROOF + 0.52, GZ + 0.15);
  box(0.2, 0.7, WZ1 - WZ0, MAT.ochre, WX0 - 0.1, ROOF + 0.35, (WZ0 + WZ1) / 2); box(0.2, 0.7, WZ1 - WZ0, MAT.ochre, WX1 + 0.1, ROOF + 0.35, (WZ0 + WZ1) / 2);
  box(WX1 - WX0 + 0.4, 0.7, 0.2, MAT.ochre, (WX0 + WX1) / 2, ROOF + 0.35, WZ0 - 0.1); box(WX1 - WX0 + 0.4, 0.7, 0.2, MAT.ochre, (WX0 + WX1) / 2, ROOF + 0.35, WZ1 + 0.1);
  box(TX1 - T0, 0.7, 0.15, MAT.ochre, (T0 + TX1) / 2, ROOF + 0.35, T1 + 0.05);
  box(0.15, 0.7, T1 + GZ, MAT.ochre, T0 - 0.05, ROOF + 0.35, (T1 - GZ) / 2);

  /* ---------- Paysage : toits de Salé, Bou Regreg, rive de Rabat ---------- */
  var ground = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), std({ color: '#CDB89A', roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.06; scene.add(ground);
  var river = new THREE.Mesh(new THREE.PlaneGeometry(420, 34), std({ color: '#3C7480', roughness: 0.12, metalness: 0.1 }));
  river.rotation.x = -Math.PI / 2; river.position.set(0, -0.03, 72); scene.add(river);
  (function () {
    var R = rng(91), geo = new THREE.BoxGeometry(1, 1, 1), N = 900;
    var mat = std({ roughness: 0.95 }), city = new THREE.InstancedMesh(geo, mat, N), M4 = new THREE.Matrix4(), col = new THREE.Color(), n = 0;
    var tones = ['#F1EDE4', '#EDE6D8', '#E4D6BE', '#D8BF97', '#F4F1EA'];
    for (var i = 0; i < N * 3 && n < N; i++) {
      var x = (R() - 0.5) * 260, z = (R() - 0.5) * 260;
      if (Math.abs(x) < 18 && z > -16 && z < 16) continue;      // médersa et rue
      if (z > 52 && z < 92) continue;                            // fleuve et berges
      if (Math.hypot(x + 10, z + 4) < 4) continue;               // Grande Mosquée
      var far2 = Math.hypot(x, z), w = 5 + R() * 8, d = 5 + R() * 8, h = z > 92 ? 5 + R() * 14 : z > 15 ? 2.5 + R() * 2.5 : 3 + R() * (far2 < 40 ? 4 : 6); // côté fleuve : maisons basses, la vue passe
      M4.makeScale(w, h, d); M4.setPosition(x, h / 2, z);
      city.setMatrixAt(n, M4); city.setColorAt(n, col.set(tones[(R() * tones.length) | 0])); n++;
    }
    city.count = n; city.instanceMatrix.needsUpdate = true; city.receiveShadow = true;
    scene.add(city);
  })();
  // tour Hassan, sur la rive de Rabat
  var hassan = new THREE.Mesh(new THREE.BoxGeometry(16, 44, 16), std({ map: TX.stone(), roughness: 0.9 }));
  hassan.position.set(38, 22, 112); scene.add(hassan);

  /* ------------------------------------------------------------------ */
  /* Lumière et ciel                                                     */
  /* ------------------------------------------------------------------ */

  scene.background = TX.sky();
  scene.fog = new THREE.Fog('#E6DFD0', 70, 300);
  scene.add(new THREE.HemisphereLight('#E8F0F8', '#8A7660', 0.85));
  var sun = new THREE.DirectionalLight('#FFF1D8', 1.25);
  sun.position.set(6, 20, 9); sun.target.position.set(0, 0, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  var sc = sun.shadow.camera; sc.left = -16; sc.right = 16; sc.top = 16; sc.bottom = -16; sc.near = 1; sc.far = 60;
  sun.shadow.bias = -0.0004;
  scene.add(sun); scene.add(sun.target);
  scene.add(new THREE.AmbientLight('#FFFFFF', 0.12));

  /* ------------------------------------------------------------------ */
  /* Déplacement : zones praticables (inset des murs), colonnes, bassin  */
  /* ------------------------------------------------------------------ */

  var AREAS = [
    { x: [-4.4, 4.4], z: [-5.0, 5.0], y: 0, zone: 'cour' },
    { x: [-0.65, 0.65], z: [-6.0, -4.8], y: 0, zone: 'cour' },
    { x: [-4.4, 4.4], z: [-11.0, -5.9], y: 0, zone: 'oratoire' },
    { x: [-0.5, 0.5], z: [4.8, 5.9], y: 0, zone: 'cour' },
    { x: [-0.6, 0.6], z: [5.6, 7.5], y: 0, zone: 'parvis' },
    { x: [-0.55, 0.55], z: [7.2, 8.4], y: 0, zone: 'parvis' },
    { x: [-13.5, 13.5], z: [8.1, 12.4], y: 0, zone: 'parvis' },
    { x: [4.2, 5.3], z: [-5.0, -4.3], y: 0, zone: 'cour' },
    { x: [5.0, 5.8], z: [-5.0, -4.3], y: 0, zone: 'etages' },
    { x: [5.0, 5.8], z: [-4.3, 2.9], y: function (x, z) { return UP * (z - SZ0) / (SZ1 - SZ0); }, zone: 'etages' },
    { x: [5.0, 7.3], z: [2.9, 5.0], y: UP, zone: 'etages' },
    { x: [5.0, 10.7], z: [3.2, 5.0], y: UP, zone: 'etages' },
    { x: [6.4, 7.3], z: [-5.0, 5.0], y: UP, zone: 'etages' },
    { x: [6.4, 10.7], z: [-4.15, -3.3], y: UP, zone: 'etages' },
    { x: [6.4, 6.6], z: [-5.0, -3.3], y: UP, zone: 'etages' },
    { x: [9.9, 10.7], z: [-5.0, 5.0], y: UP, zone: 'etages' },
    { x: [10.5, 11.6], z: [1.0, 1.8], y: UP, zone: 'cellule' },
    { x: [11.3, 13.3], z: [0.4, 2.4], y: UP, zone: 'cellule' },
    { x: [T0 - 0.1, TX1], z: [-5.0, -4.25], y: function (x) { return UP + (ROOF - UP) * clamp((x - T0) / (TX1 - T0), 0, 1); }, zone: 'terrasse' },
    { x: [TX1 - 0.1, 10.8], z: [-5.0, -3.3], y: ROOF, zone: 'terrasse' },
    { x: [5.5, 10.8], z: [-3.9, -3.3], y: ROOF, zone: 'terrasse' },
    { x: [5.5, 7.35], z: [-3.9, 5.05], y: ROOF, zone: 'terrasse' },
    { x: [9.85, 10.8], z: [-3.9, 5.05], y: ROOF, zone: 'terrasse' },
    { x: [5.5, 10.8], z: [3.15, 5.05], y: ROOF, zone: 'terrasse' },
  ];
  var BLOCKS = [{ x: 0, z: 0, r: 0.95 }, { x: -5.2, z: FZ + 0.85, r: 0.5 }];
  Object.keys(seenCol).forEach(function (k) { var p = k.split(','); BLOCKS.push({ x: +p[0], z: +p[1], r: 0.42 }); });

  function areaY(a, x, z) { return typeof a.y === 'function' ? a.y(x, z) : a.y; }
  function standAt(x, z, curY) {
    for (var i = 0; i < BLOCKS.length; i++) { var b = BLOCKS[i]; if (curY < 1 && Math.hypot(x - b.x, z - b.z) < b.r) return null; }
    var best = null;
    AREAS.forEach(function (a) {
      if (x < a.x[0] || x > a.x[1] || z < a.z[0] || z > a.z[1]) return;
      var y = areaY(a, x, z);
      if (Math.abs(y - curY) > 0.75) return;
      if (!best || Math.abs(y - curY) < Math.abs(best.y - curY)) best = { y: y, zone: a.zone };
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
  var INFO = [
    { id: 'auvent', p: [0, CY + 0.7, FZ + 1.6], t: stHs('portail', 'auvent') },
    { id: 'arc', p: [-1.25, 2.2, FZ + 0.5], t: stHs('portail', 'arc') },
    { id: 'frise', p: [1.55, 3.5, FZ + 0.5], t: stHs('portail', 'frise') },
    { id: 'panneau', p: [PX + 0.4 * PW, 0.27 * PH + PY0 + 0.35, FZ + 0.5], t: fx(N_('Médersa Abou al-Hassan'), N_('Fondée par le sultan mérinide Abou al-Hassan (r. 1331-1348), la médersa logeait et formait les étudiants venus à Salé.')) },
    { id: 'niche', p: [-5.2, 2.0, FZ + 1.0], t: fx(N_('La niche au treillis'), N_("Coiffée de tuiles vertes et fermée d'un treillis de bois : dans la médina, même les détails de la rue sont ornés.")) },
    { id: 'vasque', p: [0, 0.9, 0], t: stHs('cour', 'vasque') },
    { id: 'zellige', p: [CX - 0.45, 1.5, CZ / 2], t: stHs('cour', 'zellige') },
    { id: 'stuc', p: [-CX + 0.3, 5.0, -0.9], t: stHs('cour', 'stuc') },
    { id: 'cedre', p: [0, 7.85, -CZ + 0.5], t: stHs('cour', 'cedre') },
    { id: 'plaque', p: [-GX + 0.35, 2.3, -4.3], t: fx(N_('La plaque de fondation'), N_("Une plaque de marbre, dans la galerie nord-ouest, date l'achèvement de la médersa en 1341-1342.")) },
    { id: 'mihrab', p: [0, 2.3, HZ0 + 0.6], t: fx(N_('Le mihrab'), N_('La niche du mihrab indique la direction de la prière (qibla). Stuc, zellige et calligraphie y sont concentrés.')) },
    { id: 'natte', p: [12.6, UP + 0.9, 2.1], t: fx(N_('Une cellule de talib'), N_('Les tolba dormaient dans ces petites cellules, logés gratuitement grâce aux biens habous.')) },
    { id: 'ecritoire', p: [13.2, UP + 0.85, 0.6], t: fx(N_("L'écritoire"), N_('Calame, encrier, papier : on étudiait le Coran, le droit (fiqh) et la grammaire arabe.')) },
    { id: 'minaret', p: [-10, 25.6, -4], t: stHs('terrasse', 'minaret') },
    { id: 'regreg', p: [0, 3, 66], t: stHs('terrasse', 'regreg') },
    { id: 'rabat', p: [38, 48, 112], t: stHs('terrasse', 'rabat') },
    { id: 'cellules', p: [UX1 - 0.4, UP + 1.6, -1.4], t: fx(N_('Des chambres sans vue'), N_("À Salé, les chambres des étudiants n'ont pas de fenêtres donnant sur la cour : une particularité parmi les médersas mérinides.")) },
  ];
  var dotTex = canvasTex(128, 128, function (g, w, h) {
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(251,246,236,.95)'; g.beginPath(); g.arc(64, 64, 44, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(251,246,236,.7)'; g.lineWidth = 6; g.beginPath(); g.arc(64, 64, 56, 0, TAU); g.stroke();
    g.fillStyle = '#154D3B'; g.font = 'italic 700 58px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('i', 64, 68);
  });
  dotTex.wrapS = dotTex.wrapT = THREE.ClampToEdgeWrapping; dotTex.repeat.set(1, 1);
  var seenTex = canvasTex(128, 128, function (g, w, h) {
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(242,224,170,.95)'; g.beginPath(); g.arc(64, 64, 44, 0, TAU); g.fill();
    g.fillStyle = '#8A6420'; g.font = 'italic 700 58px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('i', 64, 68);
  });
  seenTex.wrapS = seenTex.wrapT = THREE.ClampToEdgeWrapping; seenTex.repeat.set(1, 1);
  var seen = {};
  INFO.forEach(function (h) {
    var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, depthTest: false, transparent: true }));
    sp.position.set(h.p[0], h.p[1], h.p[2]); sp.scale.set(0.42, 0.42, 1); sp.renderOrder = 10;
    if (/minaret|regreg|rabat/.test(h.id)) { sp.material.sizeAttenuation = false; sp.scale.set(0.05, 0.05, 1); }
    sp.userData.info = h; h.sprite = sp; scene.add(sp);
  });

  /* ------------------------------------------------------------------ */
  /* Joueur, regard, déplacements                                        */
  /* ------------------------------------------------------------------ */

  var START = {
    parvis: { p: [0, 12.1], yaw: 0, pitch: 0.16 }, cour: { p: [0, 4.2], yaw: 0 }, oratoire: { p: [0, -6.6], yaw: 0 }, etages: { p: [6.9, 4.2], yaw: -0.4 },
    cellule: { p: [11.6, 1.2], yaw: -Math.PI / 2 + 0.15, pitch: -0.18 }, terrasse: { p: [10.3, 0.5], yaw: 1.2, pitch: 0.05 },
  };
  var NAMES = { parvis: N_('Le parvis'), cour: N_('La cour de lumière'), oratoire: N_('La salle de prière'), etages: N_('Les étages'), cellule: N_('Une cellule de talib'), terrasse: N_('La terrasse') };
  var ORDER = ['parvis', 'cour', 'oratoire', 'etages', 'cellule', 'terrasse'];
  var me = { x: 0, z: 11.2, y: 0, yaw: 0, pitch: -0.02, zone: 'parvis' };
  var keys = {}, target = null, lastInput = performance.now(), walkHold = 0;
  T.m3d = { me: me, standAt: function (x, z, y) { return standAt(x, z, y); } }; // état lisible (tests, débogage)
  function place(id) {
    var s = START[id]; me.x = s.p[0]; me.z = s.p[1]; me.yaw = s.yaw; me.pitch = s.pitch || -0.02;
    var st = standAt(me.x, me.z, id === 'terrasse' ? ROOF : id === 'etages' || id === 'cellule' ? UP : 0); me.y = st ? st.y : 0; target = null;
    setZone(st ? st.zone : id, true);
  }
  function setZone(z, force) {
    if (z === me.zone && !force) return;
    me.zone = z; renderChips(); showTitle(); track('entered', 'zone:' + z);
  }
  function step(dt) {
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
      var moved = false, st = standAt(me.x + dx, me.z + dz, me.y);
      if (st) { me.x += dx; me.z += dz; moved = true; }
      else {
        // glisser le long des murs et se laisser guider dans les portes
        var tries = [0.35, -0.35, 0.7, -0.7, 1.05, -1.05], len = Math.hypot(dx, dz);
        for (var i = 0; i < tries.length && !moved; i++) {
          var a = Math.atan2(dz, dx) + tries[i], ex = Math.cos(a) * len * Math.cos(tries[i]), ez = Math.sin(a) * len * Math.cos(tries[i]);
          var s2 = standAt(me.x + ex, me.z + ez, me.y);
          if (s2) { me.x += ex; me.z += ez; st = s2; moved = true; }
        }
      }
      if (!moved) target = null;
      if (st) { me.y = st.y; setZone(st.zone); }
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
  function pick(cx, cy) {
    ndc.set(cx / window.innerWidth * 2 - 1, -(cy / window.innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    var hit = ray.intersectObjects(INFO.map(function (h) { return h.sprite; }))[0];
    if (hit) { openCard(hit.object.userData.info); return; }
    var all = ray.intersectObjects(world.children, true)[0];
    if (!all || floors.indexOf(all.object) === -1) return;
    var p = all.point;
    if (standAt(p.x, p.z, p.y) || standAt(p.x, p.z, me.y)) { target = { x: p.x, z: p.z }; showRing(p); }
  }
  var ring = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.22, 32), new THREE.MeshBasicMaterial({ color: '#F2D58A', transparent: true, opacity: 0.9, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.visible = false; scene.add(ring);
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
    // regarder le point
    var dx = h.p[0] - me.x, dz = h.p[2] - me.z, dy = h.p[1] - (me.y + EYE);
    look = { y0: me.yaw, p0: me.pitch, y1: me.yaw + (((Math.atan2(-dx, -dz) - me.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI), p1: clamp(Math.atan2(dy, Math.hypot(dx, dz)), -1.1, 1.1), t0: performance.now() };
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
  // aller près d'un point d'information puis l'ouvrir
  function goToInfo(h) {
    var best = null;
    var far = /minaret|regreg|rabat/.test(h.id), cx = far ? 9 : h.p[0], cz = far ? 0 : h.p[2];
    for (var r = far ? 1.2 : 1.0, rmax = far ? 4.2 : 4.6; r <= rmax && !best; r += 0.5) for (var a = 0; a < 16; a++) {
      var x = cx + Math.cos(a / 16 * TAU) * r, z = cz + Math.sin(a / 16 * TAU) * r;
      var lvl = /minaret|regreg|rabat/.test(h.id) ? ROOF : (h.id === 'cellules' || h.id === 'natte' || h.id === 'ecritoire') ? UP : 0;
      var st = standAt(x, z, lvl);
      if (st) { best = { x: x, z: z, st: st }; break; }
    }
    if (best) { me.x = best.x; me.z = best.z; me.y = best.st.y; setZone(best.st.zone); target = null; }
    openCard(h);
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
  T.onLang(function () { stopSpeech(); renderStatic(); renderChips(); showTitle(); if (cardInfo) openCard(cardInfo); });
  $('#btn-full').onclick = function () {
    var d = document;
    if (d.fullscreenElement) d.exitFullscreen && d.exitFullscreen(); else d.documentElement.requestFullscreen && d.documentElement.requestFullscreen();
  };

  /* ------------------------------------------------------------------ */
  /* Accueil, chargement, boucle                                         */
  /* ------------------------------------------------------------------ */

  var introOpen = true;
  document.body.classList.add('intro-open');
  manager.onLoad = function () { $('#intro-go').disabled = false; $('#intro-status').hidden = true; };
  setTimeout(function () { $('#intro-go').disabled = false; $('#intro-status').hidden = true; }, 8000); // filet de sécurité
  $('#intro-go').onclick = function () {
    $('#intro').hidden = true; introOpen = false; document.body.classList.remove('intro-open');
    lastInput = performance.now(); showTitle(); track('launched', 'visite3d');
    var h = $('#hint'); h.hidden = false; setTimeout(function () { h.hidden = true; }, 8000);
  };

  function resize() {
    var w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h); camera.aspect = w / h;
    camera.fov = w / h < 0.8 ? 82 : 70; camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize); resize();

  var startId = (location.hash || '').replace('#', '');
  renderStatic();
  place(START[startId] ? startId : 'parvis');

  var last = performance.now(), mapCtx = $('#map3d').getContext('2d');
  function drawMap() {
    var c = mapCtx, W = 180, H = 150, s = 6.2, ox = 62, oz = 86;
    c.clearRect(0, 0, W, H);
    function R(x0, x1, z0, z1, col) { c.fillStyle = col; c.fillRect(ox + x0 * s, oz + z0 * s, (x1 - x0) * s, (z1 - z0) * s); }
    R(-13.5, 13.5, 8, 12.4, 'rgba(251,246,236,.10)');
    R(-GX, GX, -GZ, GZ, 'rgba(251,246,236,.22)'); R(-CX, CX, -CZ, CZ, 'rgba(201,154,59,.30)');
    R(-GX, GX, HZ0, HZ1, 'rgba(251,246,236,.18)'); R(-0.9, 0.9, GZ, FZ, 'rgba(251,246,236,.18)');
    R(SX0, UX1, -GZ, GZ, 'rgba(251,246,236,.12)'); R(UX1, CL[1], CL[2], CL[3], 'rgba(251,246,236,.12)');
    c.save(); c.translate(ox + me.x * s, oz + me.z * s); c.rotate(-me.yaw);
    c.fillStyle = 'rgba(201,154,59,.45)'; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 22, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5); c.closePath(); c.fill();
    c.fillStyle = '#F2D58A'; c.beginPath(); c.arc(0, 0, 4.5, 0, TAU); c.fill(); c.restore();
  }
  var bob = 0;
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!introOpen) step(dt);
    if (look) {
      var k = Math.min(1, (now - look.t0) / 700), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      me.yaw = look.y0 + (look.y1 - look.y0) * e; me.pitch = look.p0 + (look.p1 - look.p0) * e;
      if (k >= 1 || drag) look = null;
    }
    if (introOpen && !reduce) me.yaw = Math.sin(now / 9000) * 0.35;
    var moving = keys.f || keys.b || keys.l || keys.r || walkHold || target;
    bob = moving && !reduce ? bob + dt * 9 : bob * 0.9;
    camera.position.set(me.x, me.y + EYE + (moving && !reduce ? Math.sin(bob) * 0.025 : 0), me.z);
    camera.rotation.set(me.pitch, me.yaw, 0);
    water.material.color.offsetHSL(0, 0, Math.sin(now / 700) * 0.0004);
    if (ring.visible && now - ring.userData.t > 1200) ring.visible = false;
    renderer.render(scene, camera);
    drawMap();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
