/*
 * Talib 1341 — « Marcher dans la médersa » : visite 3D libre, à la première personne.
 * La cour, ses galeries, la salle de prière, la façade sur rue et la fontaine viennent de l'architecture
 * relevée sur les photos réelles (assets/js/medersa-reelle.js), partagée avec le jeu. Ici s'ajoutent
 * l'escalier, les couloirs des cellules, la terrasse, le panorama et la déambulation.
 * Rez-de-chaussée d'après le plan publié par J. de La Nézière (Les monuments mauresques du Maroc, 1921,
 * fig. 32, domaine public), avec son mur est en biais ; étages d'après les photos des cellules ; terrasse :
 * restitution. Auteurs et licences des photos : docs/CREDITS_PHOTOS.md.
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
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = !coarse;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;   // décor immobile : ombres calculées une seule fois
  $('#stage').appendChild(renderer.domElement);
  var MAXANI = renderer.capabilities.getMaxAnisotropy();

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(70, 1, 0.05, 1100);
  camera.rotation.order = 'YXZ';

  /* ------------------------------------------------------------------ */
  /* Textures : photos réelles et motifs générés                          */
  /* ------------------------------------------------------------------ */

  var manager = THREE.DefaultLoadingManager;   // compte aussi les photos chargées par medersa-reelle.js et monde3d.js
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
    if (base !== 'rgba(0,0,0,0)') { g.fillStyle = base; g.fillRect(0, 0, w, h); }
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
    // Briquettes de terre cuite (bejmat) des étages : usées, joints sombres
    bejmat: function (base, seed) {
      return canvasTex(256, 256, function (g, w, h) {
        var R = rng(seed || 13), cw = w / 4, ch = h / 8;
        g.fillStyle = '#5E4330'; g.fillRect(0, 0, w, h);
        for (var j = 0; j < 8; j++) for (var i = -1; i < 5; i++) {
          var x = i * cw + (j % 2 ? cw / 2 : 0), y = j * ch, c = new THREE.Color(base || '#B07E55');
          c.offsetHSL((R() - 0.5) * 0.02, (R() - 0.5) * 0.1, (R() - 0.5) * 0.09);
          g.fillStyle = '#' + c.getHexString(); g.fillRect(x + 1.5, y + 1.5, cw - 3, ch - 3);
        }
        mottle(g, w, h, 'rgba(0,0,0,0)', 0.05, (seed || 13) + 1, 500);
      }, [0.56, 0.56]);
    },
    cedar: function () {
      return canvasTex(256, 256, function (g, w, h) {
        var R = rng(23); g.fillStyle = '#4A3020'; g.fillRect(0, 0, w, h);
        for (var i = 0; i < 160; i++) { g.strokeStyle = 'rgba(' + (R() < 0.5 ? '20,12,6' : '120,80,45') + ',' + (0.1 + R() * 0.25) + ')'; g.lineWidth = 1 + R() * 2; var y = R() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w / 3, y + R() * 8 - 4, 2 * w / 3, y + R() * 8 - 4, w, y); g.stroke(); }
      }, [1, 1]);
    },
    // Nattes de jonc tressé (hsira) : brins serrés, bandes rouges et noires
    mat: function () {
      return canvasTex(512, 512, function (g, w, h) {
        var R = rng(61);
        g.fillStyle = '#C3A366'; g.fillRect(0, 0, w, h);
        for (var x = 0; x < w; x += 4) { var c = new THREE.Color(R() < 0.5 ? '#C9AA6C' : '#B8975A'); c.offsetHSL(0, 0, (R() - 0.5) * 0.06); g.fillStyle = '#' + c.getHexString(); g.fillRect(x, 0, 3, h); }
        for (var y = 0; y < h; y += 6) { g.fillStyle = 'rgba(70,45,20,.18)'; g.fillRect(0, y, w, 1); }
        [[60, 10, '#7A2A1C'], [74, 4, '#1E1A16'], [82, 10, '#7A2A1C'], [316, 6, '#1E1A16'], [326, 14, '#8A3322'], [344, 6, '#1E1A16'], [430, 5, '#2E5B45']].forEach(function (b) {
          for (var x2 = 0; x2 < w; x2 += 4) { g.fillStyle = b[2]; g.fillRect(x2, b[0], 3, b[1]); }
        });
      }, [1.2, 1.2]);
    },
    door: function () {
      return canvasTex(256, 512, function (g, w, h) {
        var R = rng(51); g.fillStyle = '#3B2416'; g.fillRect(0, 0, w, h);
        for (var x = 0; x < w; x += 32) { g.fillStyle = 'rgba(0,0,0,' + (0.2 + R() * 0.2) + ')'; g.fillRect(x, 0, 3, h); }
        g.fillStyle = '#7D6A4E';
        for (var y = 30; y < h; y += 46) for (var xx = 24; xx < w; xx += 52) { g.beginPath(); g.arc(xx, y, 5, 0, TAU); g.fill(); }
      });
    },
    // Ciel équirectangulaire : dégradé, voile de brume à l'horizon, cumulus de l'Atlantique
    sky: function () {
      var t = canvasTex(2048, 1024, function (g, w, h) {
        var gr = g.createLinearGradient(0, 0, 0, h);
        gr.addColorStop(0, '#3C73B0'); gr.addColorStop(0.3, '#6E9ECB'); gr.addColorStop(0.44, '#B7D0E2');
        gr.addColorStop(0.5, '#E0E3DD'); gr.addColorStop(0.52, '#D8D4C8'); gr.addColorStop(1, '#C9BEA9');
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
        var R = rng(101);
        for (var c = 0; c < 70; c++) {
          var cx = R() * w, cy = h * (0.2 + R() * 0.27), sz = (0.4 + R()) * (cy / h) * 2.2, n = 8 + (R() * 10 | 0);
          for (var k = 0; k < n; k++) {
            var px = cx + (R() - 0.5) * 140 * sz, py = cy - R() * 26 * sz, r = (18 + R() * 40) * sz;
            [-w, 0, w].forEach(function (dx) {
              var rg = g.createRadialGradient(px + dx, py, 0, px + dx, py, r);
              rg.addColorStop(0, 'rgba(255,255,255,.55)'); rg.addColorStop(0.6, 'rgba(250,250,252,.22)'); rg.addColorStop(1, 'rgba(240,244,248,0)');
              g.fillStyle = rg; g.save(); g.translate(px + dx, py); g.scale(1, 0.62); g.translate(-(px + dx), -py);
              g.beginPath(); g.arc(px + dx, py, r, 0, TAU); g.fill(); g.restore();
            });
          }
        }
      });
      t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.repeat.set(1, 1);
      t.mapping = THREE.EquirectangularReflectionMapping;
      return t;
    },
    // Enduit de chaux des terrasses : taches, fissures fines, reprises
    limeRoof: function () {
      return canvasTex(512, 512, function (g, w, h) {
        mottle(g, w, h, '#E3DDD1', 0.035, 61, 1400);
        var R = rng(62);
        function blob(x, y, r, col) {
          [-w, 0, w].forEach(function (dx) { [-h, 0, h].forEach(function (dy) {
            var rg = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
            rg.addColorStop(0, col); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
          }); });
        }
        for (var i = 0; i < 26; i++) blob(R() * w, R() * h, 30 + R() * 90, 'rgba(105,96,80,' + (0.05 + R() * 0.08) + ')');
        for (var j = 0; j < 10; j++) blob(R() * w, R() * h, 20 + R() * 50, 'rgba(255,255,255,.25)');
        g.strokeStyle = 'rgba(85,75,60,.32)'; g.lineWidth = 1;
        for (var f = 0; f < 16; f++) {
          var x = R() * w, y = R() * h; g.beginPath(); g.moveTo(x, y);
          for (var s = 0; s < 8; s++) { x += (R() - 0.5) * 40; y += (R() - 0.5) * 40; g.lineTo(x, y); }
          g.stroke();
        }
        for (var p = 0; p < 5; p++) { g.fillStyle = 'rgba(' + (R() < 0.5 ? '255,255,255,.16' : '120,110,95,.08') + ')'; g.fillRect(R() * w, R() * h, 40 + R() * 90, 30 + R() * 70); }
      }, [3, 3]);
    },
    // Chaux des murs extérieurs : coulures grises depuis le haut, salissures au pied
    limeWall: function () {
      return canvasTex(512, 512, function (g, w, h) {
        mottle(g, w, h, '#EAE5DA', 0.025, 71, 900);
        var R = rng(72);
        for (var i = 0; i < 70; i++) {
          var x = R() * w, len = h * (0.15 + R() * 0.6), ww = 2 + R() * 9;
          var gr = g.createLinearGradient(0, 0, 0, len);
          gr.addColorStop(0, 'rgba(95,90,80,' + (0.06 + R() * 0.12) + ')'); gr.addColorStop(1, 'rgba(95,90,80,0)');
          g.fillStyle = gr; g.fillRect(x, 0, ww, len);
        }
      }, [2.5, 2.5]);
    },
    // Façades de la médina : badigeon clair, petites fenêtres grillagées, porte, pied sali
    facade: function () {
      return canvasTex(256, 256, function (g, w, h) {
        mottle(g, w, h, '#F2EFE8', 0.03, 81, 500);
        var gr = g.createLinearGradient(0, h * 0.82, 0, h); gr.addColorStop(0, 'rgba(120,105,85,0)'); gr.addColorStop(1, 'rgba(120,105,85,.35)');
        g.fillStyle = gr; g.fillRect(0, h * 0.82, w, h * 0.18);
        [[0.22, 0.2], [0.68, 0.22], [0.42, 0.5]].forEach(function (p) {
          var x = p[0] * w, y = p[1] * h; g.fillStyle = '#3A332C'; g.fillRect(x, y, 22, 26);
          g.strokeStyle = '#5F6F62'; g.lineWidth = 2; for (var k = 4; k < 22; k += 6) { g.beginPath(); g.moveTo(x + k, y); g.lineTo(x + k, y + 26); g.stroke(); }
        });
        g.fillStyle = '#5A3E28'; g.fillRect(w * 0.12, h * 0.7, 30, h * 0.3);
      }, [1, 1]);
    },
    // Toits-terrasses vus d'en haut : acrotère clair, ombre portée, trémie d'escalier
    roofTop: function () {
      return canvasTex(256, 256, function (g, w, h) {
        mottle(g, w, h, '#E2DCCF', 0.04, 91, 400);
        var R = rng(92);
        for (var i = 0; i < 6; i++) { g.fillStyle = 'rgba(110,100,85,.07)'; g.beginPath(); g.arc(R() * w, R() * h, 20 + R() * 40, 0, TAU); g.fill(); }
        g.fillStyle = 'rgba(70,60,50,.22)'; g.fillRect(8, 8, w - 16, 7); g.fillRect(8, 8, 7, h - 16);
        g.strokeStyle = '#F6F3EC'; g.lineWidth = 9; g.strokeRect(4, 4, w - 8, h - 8);
        g.fillStyle = '#D6CFC0'; g.fillRect(w * 0.66, h * 0.62, 46, 40); g.fillStyle = 'rgba(70,60,50,.25)'; g.fillRect(w * 0.66 - 6, h * 0.62, 6, 46);
      }, [1, 1]);
    },
    // Tuiles vertes vernissées, posées en canal et couvrant
    greenTile: function () {
      return canvasTex(256, 256, function (g, w, h) {
        var R = rng(111), cols = 8, rows = 6, cw = w / cols, rh = h / rows;
        g.fillStyle = '#123A28'; g.fillRect(0, 0, w, h);
        for (var j = 0; j < rows; j++) for (var i = 0; i < cols; i++) {
          var x = i * cw, y = j * rh, v = R() * 18 - 9;
          var gr = g.createLinearGradient(x, 0, x + cw, 0);
          gr.addColorStop(0, 'rgb(' + (18 + v) + ',' + (62 + v) + ',' + (42 + v) + ')'); gr.addColorStop(0.45, 'rgb(' + (70 + v) + ',' + (150 + v) + ',' + (108 + v) + ')');
          gr.addColorStop(0.6, 'rgb(' + (46 + v) + ',' + (116 + v) + ',' + (82 + v) + ')'); gr.addColorStop(1, 'rgb(' + (16 + v) + ',' + (54 + v) + ',' + (36 + v) + ')');
          g.fillStyle = gr; g.beginPath(); g.moveTo(x + 1, y); g.lineTo(x + cw - 1, y); g.lineTo(x + cw - 1, y + rh - 4);
          g.quadraticCurveTo(x + cw / 2, y + rh + 3, x + 1, y + rh - 4); g.closePath(); g.fill();
        }
      }, [1.1, 1.1]);
    },
    // Fût du minaret : panneaux d'arcs aveugles et réseau losangé (darj w ktaf) sur badigeon
    minaret: function () {
      return canvasTex(256, 384, function (g, w, h) {
        mottle(g, w, h, '#E9E1D0', 0.03, 121, 500);
        g.strokeStyle = 'rgba(150,130,100,.55)'; g.lineWidth = 3; g.strokeRect(22, 30, w - 44, h - 60);
        g.fillStyle = 'rgba(165,145,112,.28)';
        g.save(); g.beginPath(); g.rect(40, 50, w - 80, h * 0.5); g.clip();
        g.strokeStyle = 'rgba(140,118,86,.6)'; g.lineWidth = 4;
        for (var k = -4; k < 8; k++) { g.beginPath(); g.moveTo(40 + k * 36, 50); g.quadraticCurveTo(40 + k * 36 + 18, 50 + 40, 40 + k * 36 + 36, 50); g.stroke();
          g.beginPath(); g.moveTo(40 + k * 36, 50 + h * 0.5); g.lineTo(40 + k * 36 + 36, 50); g.stroke(); g.beginPath(); g.moveTo(40 + k * 36, 50); g.lineTo(40 + k * 36 + 36, 50 + h * 0.5); g.stroke(); }
        g.restore();
        var ax = w / 2, ay = h * 0.68; g.fillStyle = '#2E2822';
        g.beginPath(); g.moveTo(ax - 14, h - 50); g.lineTo(ax - 14, ay); g.quadraticCurveTo(ax, ay - 26, ax + 14, ay); g.lineTo(ax + 14, h - 50); g.closePath(); g.fill();
      }, [4, 6]);
    },
    // Tour Hassan : pierre ocre en assises, grands panneaux losangés en partie haute
    hassan: function () {
      return canvasTex(512, 704, function (g, w, h) {
        mottle(g, w, h, '#C99C68', 0.04, 131, 1200);
        var R = rng(132); g.strokeStyle = 'rgba(110,80,50,.35)'; g.lineWidth = 2;
        for (var y = 0; y < h; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); for (var x = R() * 40; x < w; x += 40 + R() * 30) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 16); g.stroke(); } }
        g.save(); g.beginPath(); g.rect(w * 0.18, h * 0.06, w * 0.64, h * 0.34); g.clip();
        g.strokeStyle = 'rgba(95,65,38,.7)'; g.lineWidth = 7;
        for (var k = -6; k < 12; k++) { var x0 = w * 0.18 + k * 44; g.beginPath(); g.moveTo(x0, h * 0.4); g.lineTo(x0 + 22, h * 0.06 + 30); g.lineTo(x0 + 44, h * 0.4); g.stroke(); }
        g.restore();
        g.fillStyle = '#3B2A1C'; [[0.5, 0.52, 26, 60], [0.5, 0.74, 22, 46], [0.5, 0.9, 20, 40]].forEach(function (a) {
          var cx = a[0] * w, cy = a[1] * h; g.beginPath(); g.moveTo(cx - a[2] / 2, cy + a[3] / 2); g.lineTo(cx - a[2] / 2, cy - a[3] / 4); g.quadraticCurveTo(cx, cy - a[3] / 2 - 10, cx + a[2] / 2, cy - a[3] / 4); g.lineTo(cx + a[2] / 2, cy + a[3] / 2); g.fill();
        });
      }, [16, 22]);
    },
  };

  function aoTex(disc) {
    var c = document.createElement('canvas'); c.width = disc ? 128 : 8; c.height = 128;
    var g = c.getContext('2d'), gr = disc ? g.createRadialGradient(64, 64, 0, 64, 64, 64) : g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(disc ? 0.45 : 0.25, 'rgba(0,0,0,.55)'); gr.addColorStop(disc ? 1 : 0.6, disc ? 'rgba(0,0,0,0)' : 'rgba(0,0,0,.15)'); if (!disc) gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, c.width, 128);
    return new THREE.CanvasTexture(c);
  }
  function std(o) { return new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.9, metalness: 0 }, o)); }
  var MAT = {
    plaster: null, ochre: null, tiles: null, lime: null,   // photos : medersa-reelle.js (affectées plus bas)
    stucco: (function () { var t = photoTex('assets/img/tex/stuc.jpg', [0.62, 1.1]); return std({ map: t, bumpMap: t, bumpScale: 0.012, roughness: 0.85 }); })(),   // relief du stuc sculpté
    bejmat: std({ map: TX.bejmat(), roughness: 0.85 }),
    bejmatD: std({ map: TX.bejmat('#9A6B48', 17), roughness: 0.85 }),
    cedar: std({ map: TX.cedar(), roughness: 0.75 }),
    mat: std({ map: TX.mat(), roughness: 1 }),
    roof: std({ map: TX.limeRoof(), roughness: 0.95 }),
    terracotta: std({ color: '#6E3A22', roughness: 0.9 }),
    leaf: std({ color: '#4F6F38', roughness: 0.9 }),
    door: std({ map: TX.door(), roughness: 0.7 }),
    dark: std({ color: '#140E0A', roughness: 1 }),
    white: std({ color: '#F1ECE2', roughness: 0.8 }),
    bronze: std({ color: '#A57E3C', roughness: 0.35, metalness: 0.85 }),
    glow: std({ color: '#FFD9A0', emissive: '#FFB55A', emissiveIntensity: 1.6 }),
    glass: new THREE.MeshStandardMaterial({ color: '#DDEBF2', transparent: true, opacity: 0.16, roughness: 0.1, metalness: 0, depthWrite: false, side: THREE.DoubleSide }),
    iron: std({ color: '#2A2724', roughness: 0.5, metalness: 0.5 }),
  };
  function photoMat(url) { var t = photoTex(url); return std({ map: t, bumpMap: t, bumpScale: 0.01, roughness: 0.85 }); }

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
  // Ombres de contact (pied des murs, sous les colonnes) : des dégradés sombres posés à plat, qui
  // assoient le décor sur le sol comme la lumière diffuse le fait dans la vraie médersa.
  var AOL = aoTex(false), AOD = aoTex(true);
  function aoM(t, op) { return new THREE.MeshBasicMaterial({ color: '#000000', map: t, transparent: true, opacity: op, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); }
  var AO_F = aoM(AOL, 0.42), AO_W = aoM(AOL, 0.3), AO_D = aoM(AOD, 0.5), AO_B = aoM(AOD, 0.28);
  function decal(geo, mat) { var m = new THREE.Mesh(geo, mat); m.raycast = function () {}; m.renderOrder = 1; m.rotation.order = 'YXZ'; world.add(m); return m; }
  // le long d'un mur de (x0, z0) à (x1, z1), du côté (nx, nz) ; wallH : hauteur assombrie sur le mur
  function aoSeg(x0, z0, x1, z1, nx, nz, y, wallH, depth, off) {
    var dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz), n = [dz / len, -dx / len];
    if (n[0] * nx + n[1] * nz < 0) n = [-n[0], -n[1]];
    var ry = Math.atan2(n[0], n[1]), dp = depth || 0.7, o = off || 0, mx = (x0 + x1) / 2 + n[0] * o, mz = (z0 + z1) / 2 + n[1] * o;
    var f = decal(new THREE.PlaneGeometry(len, dp), AO_F); f.rotation.set(-Math.PI / 2, ry, 0); f.position.set(mx + n[0] * dp / 2, y + 0.006, mz + n[1] * dp / 2);
    if (wallH) { var w = decal(new THREE.PlaneGeometry(len, wallH), AO_W); w.rotation.set(0, ry, Math.PI); w.position.set(mx + n[0] * 0.03, y + wallH / 2, mz + n[1] * 0.03); }
  }
  function aoDisc(r, x, y, z, mat) { var m = decal(new THREE.CircleGeometry(r, 24), mat || AO_D); m.rotation.set(-Math.PI / 2, 0, 0); m.position.set(x, y + 0.006, z); return m; }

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

  /* ---------- Plan : d'après J. de La Nézière, « Les monuments mauresques du Maroc », 1921, fig. 32 ---------- */
  // Mètres, origine au centre du patio, nord vers −z, est vers +x. Rez-de-chaussée relevé sur le plan
  // (échelle de 5 m) ; les étages, absents du plan, sont une restitution simplifiée.
  var WX = -4.84;                 // face intérieure du mur ouest
  var NZ = -5.92, HS = -6.55;     // portique nord / mur de la salle de prière (face sud de la salle)
  var HN = -11.35, SZ = 6.41;     // fond de la salle de prière (mur de la qibla) / mur sud
  var XE0 = 3.84, XE1 = 4.76;     // mur est, en biais : x à z = NZ et à z = SZ
  function xE(z) { return XE0 + (z - NZ) * (XE1 - XE0) / (SZ - NZ); }
  var CX = 2.6, CZ = 4.37;        // lignes de colonnes du patio
  var AR = 2.55, GH = 4.2, TOP = 9.2, UP = 4.4, ROOF = 8.0, TH = 0.4;
  var VZ0 = 2.83, VZ1 = 4.47;     // vestibule (entre le portique ouest et la cage d'escalier)
  var DOORZ = 3.65;               // porte sur la rue, façade ouest

  // Mur le long d'un segment (x0, z0) → (x1, z1) ; ouvertures : [abscisse depuis le début, largeur, naissance, 'arc' | 'rect' | hauteur bas]
  function seg(x0, z0, x1, z1, h, th, holes, mat, y) {
    var dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz), ang = Math.atan2(-dz, dx);
    var hp = (holes || []).map(function (o) {
      var c = o[0] - len / 2;
      if (o[3] === 'rect') return rectPath(c - o[1] / 2, c + o[1] / 2, -0.01, o[2]);
      if (typeof o[3] === 'number') return rectPath(c - o[1] / 2, c + o[1] / 2, o[3], o[2]);
      return archPath(c, o[1], o[2], -0.01);
    });
    return wall(len, h, th, hp, mat, (x0 + x1) / 2, y || 0, (z0 + z1) / 2, ang);
  }
  // Lampes : trois sources seulement, placées sur les lampes les plus proches du même niveau. Une lampe de
  // l'étage n'éclaire donc pas la cour à travers le plancher, et le calcul reste léger sur téléphone.
  var LAMPES = [], FEUX = [0, 1, 2].map(function () { var l = new THREE.PointLight('#FFFFFF', 0, 5, 1.8); scene.add(l); return l; }), feuT = -1e9;
  function lampe(c, i, d, k, x, y, z) { LAMPES.push({ c: new THREE.Color(c), i: i, d: d, k: k, p: new THREE.Vector3(x, y, z) }); }
  function allumer(now) {
    if (now - feuT < 200) return; feuT = now;
    var y = me.y, l = LAMPES.filter(function (q) { return y < 2.3 ? q.p.y < UP : y > ROOF - 0.3 ? q.p.y > ROOF : q.p.y > UP; });
    l.sort(function (a, b) { return Math.hypot(a.p.x - me.x, a.p.z - me.z) - Math.hypot(b.p.x - me.x, b.p.z - me.z); });
    FEUX.forEach(function (f, i) { var q = l[i]; f.intensity = q ? q.i : 0; if (q) { f.color.copy(q.c); f.distance = q.d; f.decay = q.k; f.position.copy(q.p); } });
  }

  // Architecture relevée sur les photos réelles, partagée avec le jeu (assets/js/medersa-reelle.js)
  var OU = T.monde3d.outils(world), REEL = T.medersaReelle(OU), MR = OU.MAT;
  MAT.plaster = MAT.lime = MR.limeWall(); MAT.ochre = REEL.mat.ocre(); MAT.tiles = REEL.toiture();

  /* ---------- Cour : façades, colonnes, galeries, bassin et porche relevés sur les photos ---------- */
  REEL.patio(world, { ouest: false, ouestX: -WX - 0.015, estX: function (z) { return xE(z) - 0.015; }, nordZ: -NZ, sudZ: SZ - 0.015 });
  floor(WX - TH, WX + 0.05, DOORZ - 0.8, DOORZ + 0.8, 0.004, REEL.damier());
  // verrière en berceau posée sur le patio (photo de la cour) : nervures claires, panneaux translucides
  (function () {
    var LX = 2.78, LZ = 4.56, Y0 = 8.92, fl = 0.95, i, j, blanc = std({ color: '#E9ECEB', roughness: 0.5 });
    function y(x) { return Y0 + fl * (1 - Math.pow(x / LX, 2)); }
    for (i = 0; i <= 7; i++) { var pts = []; for (j = 0; j <= 14; j++) { var x = -LX + j / 14 * LX * 2; pts.push(new THREE.Vector3(x, y(x), 0)); } var t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.026, 6), blanc); t.position.z = -LZ + i / 7 * LZ * 2; add(t, false, false); }
    for (i = 0; i <= 4; i++) { var xx = -LX + i / 4 * LX * 2; add(box(0.045, 0.045, LZ * 2, blanc, xx, y(xx), 0), false, false); }
    var g = new THREE.PlaneGeometry(1, 1, 16, 1), p = g.attributes.position; for (i = 0; i < p.count; i++) { var a = p.getX(i) * 2 * LX; p.setXYZ(i, a, y(a) - 0.02, p.getY(i) * 2 * LZ); } g.computeVertexNormals();
    var v = new THREE.Mesh(g, MAT.glass); v.renderOrder = 2; v.raycast = function () {}; world.add(v);
  })();

  /* ---------- Murs extérieurs (pierre au-dehors, plâtre et zellige au-dedans) ---------- */
  var WALLH = ROOF + 0.95, XN = xE(HN), XS = xE(SZ);
  // ouest : porte sur la rue
  seg(WX - 0.05, SZ + TH, WX - 0.05, HN - TH, WALLH, 0.1, [[SZ + TH - DOORZ, 1.62, 3.3, 'rect']], MAT.plaster);
  // nord (qibla), avec la niche du mihrab
  seg(WX - TH + 0.1, HN - TH / 2, XN + TH, HN - TH / 2, WALLH, TH, [[0.0 - WX + TH - 0.1, 1.26, 3.05, 'rect']], MAT.plaster);
  // est, en biais (passage de l'autre côté)
  seg(XN + TH / 2, HN - TH, XS + TH / 2, SZ + TH, WALLH, TH, [], MAT.plaster);
  // sud
  seg(XS + TH, SZ + TH / 2, WX - TH + 0.1, SZ + TH / 2, WALLH, TH, [], MAT.plaster);
  box(0.3, 0.75, SZ - HN + TH * 2 - 0.1, MAT.plaster, WX - TH + 0.19, WALLH - 0.375, (SZ + HN) / 2);   // acrotère au-dessus de la façade
  // mur entre galerie nord et salle de prière : baie de la grande porte (parements : medersa-reelle.js)
  seg(WX, (HS + NZ) / 2, xE(NZ), (HS + NZ) / 2, UP + 0.2, NZ - HS - 0.04, [[-WX, 1.96, 4.03, 'rect']], MAT.plaster);
  // vestibule : mur nord (vers la galerie ouest), mur sud (vers l'escalier), lambris et stuc
  var VX = -CX - 0.2, VL = VX - WX, VM = (VX + WX) / 2;
  seg(WX, VZ0, VX, VZ0, UP, 0.2, [], MAT.plaster); seg(WX, VZ1, VX, VZ1, UP, 0.2, [[1.04, 1.5, 2.0]], MAT.plaster);
  REEL.murGalerie(VL, VM, VZ0 + 0.105, 0, world); REEL.murGalerie(VL, VM, VZ0 - 0.105, Math.PI, world); REEL.murGalerie(0.2, VX + 0.004, VZ0, Math.PI / 2, world);
  REEL.murGalerie(DOORZ - 0.82 - VZ0, WX + 0.006, (DOORZ - 0.82 + VZ0) / 2, Math.PI / 2, world); REEL.murGalerie(VZ1 - DOORZ - 0.82, WX + 0.006, (VZ1 + DOORZ + 0.82) / 2, Math.PI / 2, world);
  REEL.murGalerie(SZ - VZ1 - 0.1, -CX - 0.065, (SZ + VZ1 + 0.1) / 2, Math.PI / 2, world);
  // plaque de fondation, galerie nord-ouest
  plane(0.9, 1.12, photoMat('assets/img/tex/plaque.jpg'), WX + 0.03, 2.35, -4.9, 0, Math.PI / 2, false);

  /* ---------- Salle de prière : trois nefs, travée centrale haute, vraie paroi du mihrab ---------- */
  var HMID = (HN + HS) / 2, HL = HS - HN, HX = 2.2;
  REEL.salle(world, HS, 0.6, { D: HL - 0.015, g: -WX - 0.015, d: [xE(HS) - 0.015, XN - 0.015] });
  lampe('#FFE0BA', 1.0, 9, 1.8, 0, 3.0, HMID);

  /* ---------- Rue : portail, auvent, fontaine et enduits relevés sur les photos ; trois marches montent au seuil ---------- */
  var FX = WX - TH, SOLR = -0.48, FZ0 = -1.05;      // nu de la façade, niveau de la rue, axe de la fontaine
  var RUE = new THREE.Group(); RUE.position.set(FX, SOLR, DOORZ); RUE.rotation.y = -Math.PI / 2; world.add(RUE);   // x local → z (nord à gauche)
  REEL.rue(RUE, 0, 0, HN - TH - DOORZ, SZ + TH - DOORZ, { HT: 8.82, passage: true, fen: [[-8.2, 5.4, 0.3, 0.5], [-9.6, 4.4, 0.3, 0.5], [-11.4, 5.8, 0.36, 0.6], [-13.4, 4.8, 0.3, 0.5], [-7.8, 8.2, 0.3, 0.36], [-9.4, 8.2, 0.3, 0.36], [-11, 8.2, 0.3, 0.36], [-12.6, 8.2, 0.3, 0.36], [-14.2, 8.2, 0.3, 0.36]] });
  REEL.fontaine(RUE, FZ0 - DOORZ, 0);
  // panneau d'information posé à droite du portail (photo)
  var pann = plane(1.02, 0.79, photoMat('assets/img/tex/rue-panneau.webp'), FX - 0.09, SOLR + 1.4, DOORZ + 2.68, 0, -Math.PI / 2, false);
  [2.14, 3.2].forEach(function (d) { box(0.05, 1.9, 0.05, std({ color: '#4A1F1A', roughness: 0.6 }), FX - 0.06, SOLR + 0.95, DOORZ + d); });
  floor(-13, FX, -16, 12.6, SOLR, MR.paving());
  // maisons de l'autre côté de la rue
  var R0 = rng(77);
  for (var hz = -15; hz < 12; hz += 3.4) {
    var hh = 5 + R0() * 2.5, hm = R0() < 0.6 ? MAT.lime : MR.limeWarm();
    box(1, hh, 3.4, hm, -13.4, hh / 2 + SOLR, hz + 1.7);
    box(0.06, 2.1, 0.95, MAT.cedar, -12.89, 1.05 + SOLR, hz + 1.7); plane(0.95, 2.1, MAT.door, -12.855, 1.05 + SOLR, hz + 1.7, 0, Math.PI / 2, false);
    if (R0() < 0.6) box(0.06, 0.7, 0.6, MAT.dark, -12.87, 4 + R0(), hz + 1.7 + (R0() - 0.5));
  }
  box(8.4, 6.6, 1, MAT.lime, -9.3, 3.3 + SOLR, -15.5); box(8.4, 6.6, 1, MR.limeWarm(), -9.3, 3.3 + SOLR, 12.5);

  /* ---------- Escalier (angle sud-ouest, à côté de l'entrée) ---------- */
  // Cage : x de WX à −CX, z de VZ1 à SZ. Quatre volées droites et raides, deux par niveau.
  var SA = WX, SM = -3.72, SB = -CX - 0.17, SZa = 4.62, SZb = 6.0;
  function flight(x0, x1, zFrom, zTo, y0, y1, n, base) {
    for (var i = 0; i < n; i++) {
      var t = (i + 0.5) / n, zz = zFrom + (zTo - zFrom) * t, yy = y0 + (y1 - y0) * (i + 1) / n, hh = yy - base;
      box(x1 - x0, hh, Math.abs(zTo - zFrom) / n + 0.02, i % 2 ? MAT.bejmat : MAT.bejmatD, (x0 + x1) / 2, base + hh / 2, zz); // marche pleine, en terre cuite
    }
    var r = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, Math.hypot(zTo - zFrom, y1 - y0)), std({ visible: false }));
    r.rotation.set(-Math.PI / 2 + Math.sign(zTo - zFrom) * Math.atan2(y1 - y0, Math.abs(zTo - zFrom)), 0, 0);
    r.position.set((x0 + x1) / 2, (y0 + y1) / 2, (zFrom + zTo) / 2); r.visible = false; world.add(r); floors.push(r);
  }
  var YM1 = UP / 2, YM2 = UP + (ROOF - UP) / 2;
  flight(SA, SM, SZa, SZb, 0, YM1, 9, 0);            // 1re volée, vers le sud
  box(SB - SA, YM1, SZ - SZb, MAT.bejmat, (SA + SB) / 2, YM1 / 2, (SZb + SZ) / 2); // palier
  flight(SM, SB, SZb, SZa, YM1, UP, 9, 0);           // 2e volée, vers le nord : arrivée à l'étage
  floor(SA, SB, VZ1, SZa, UP, MAT.bejmat);        // palier d'arrivée à l'étage
  flight(SA, SM, SZa, SZb, UP, YM2, 8, UP);           // 3e volée
  box(SB - SA, YM2 - UP, SZ - SZb, MAT.bejmat, (SA + SB) / 2, (YM2 + UP) / 2, (SZb + SZ) / 2);
  flight(SM, SB, SZb, SZa, YM2, ROOF, 8, UP);         // 4e volée : arrivée sur la terrasse
  box(0.12, UP, SZb - SZa, MAT.plaster, SM, UP / 2, (SZa + SZb) / 2);                  // mur d'échiffre
  box(0.12, ROOF - UP, SZb - SZa, MAT.plaster, SM, (UP + ROOF) / 2, (SZa + SZb) / 2);
  seg(-CX - 0.17, VZ1, -CX - 0.17, SZ, ROOF, 0.2, [], MAT.plaster);                 // cage fermée côté portique sud

  /* ---------- Étage : galerie autour du vide du patio, derrière les treillis ---------- */
  // Couloirs aveugles sur la cour (« des chambres sans vue ») : enduit ocre, solives de cèdre, portes à cadre de stuc.
  // Au nord, le haut porche de la salle de prière interrompt le couloir.
  var IX = 2.84, IZ = 4.61, PX2 = 1.31;
  var RING = [[WX, -IX, NZ, VZ1], [-IX, -PX2, NZ, -IZ], [PX2, IX, NZ, -IZ], [IX, XS, NZ, SZ], [-CX - 0.17, IX, IZ, SZ]];
  RING.forEach(function (r) {
    box(r[1] - r[0], 0.6, r[3] - r[2], MAT.plaster, (r[0] + r[1]) / 2, UP - 0.31, (r[2] + r[3]) / 2);
    floor(r[0], r[1], r[2], r[3], UP, MAT.bejmat);
    plane(r[1] - r[0], r[3] - r[2], MAT.cedar, (r[0] + r[1]) / 2, 7.6, (r[2] + r[3]) / 2, Math.PI / 2);
    var lx = r[1] - r[0], lz = r[3] - r[2], n = Math.round(Math.max(lx, lz) / 0.42);                      // solives
    for (var q = 0; q < n; q++) { var k = (q + 0.5) / n; if (lz > lx) box(lx, 0.14, 0.1, MR.cedarDark(), (r[0] + r[1]) / 2, 7.53, r[2] + k * lz); else box(0.1, 0.14, lz, MR.cedarDark(), r[0] + k * lx, 7.53, (r[2] + r[3]) / 2); }
  });
  // cloisons vers le patio et le porche, enduit des murs de fond
  [[-IX, 0, 0.06, IZ * 2], [IX, 0, 0.06, IZ * 2], [0, IZ, IX * 2, 0.06], [-(IX + PX2) / 2, -IZ, IX - PX2, 0.06], [(IX + PX2) / 2, -IZ, IX - PX2, 0.06], [-PX2, (NZ - IZ) / 2, 0.08, -NZ - IZ + 0.06], [PX2, (NZ - IZ) / 2, 0.08, -NZ - IZ + 0.06]].forEach(function (c) { box(c[2], 7.62 - UP, c[3], MAT.ochre, c[0], (UP + 7.62) / 2, c[1]); });
  [[WX, NZ, WX, VZ1, 1, 0], [xE(NZ), NZ, XS, SZ, -1, 0], [-CX - 0.07, SZ, XS, SZ, 0, -1]].forEach(function (d) { var len = Math.hypot(d[2] - d[0], d[3] - d[1]); box(len, 7.6 - UP, 0.02, MAT.ochre, (d[0] + d[2]) / 2 + d[4] * 0.012, (UP + 7.6) / 2, (d[1] + d[3]) / 2 + d[5] * 0.012, Math.atan2(-(d[3] - d[1]), d[2] - d[0])); });
  // portes des autres cellules, fermées, le long des couloirs
  [[WX + 0.024, Math.PI / 2, [3.9, 1.5, -0.9, -3.3]], [xE(0) - 0.05, -Math.PI / 2, [-3.2, -0.6, 2.0]], [0, Math.PI, [2.1, -0.3, -2.9]]].forEach(function (d, k) {
    var g = new THREE.Group(); g.rotation.y = k === 1 ? Math.atan2(-(SZ - NZ), XS - xE(NZ)) : d[1]; g.position.set(d[0], UP, k === 2 ? SZ - 0.024 : 0); world.add(g);
    d[2].forEach(function (x) { REEL.porteCellule(g, x, 0, false).children.forEach(function (m) { m.position.z += 0.125; }); });
  });
  // lampes à huile des couloirs
  [[-3.85, -1.6], [3.55, -1.2], [0.4, 5.5]].forEach(function (q) { lampe('#FFD9A6', 0.75, 6.5, 1.7, q[0], 6.9, q[1]); var c = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.1, 0.2, 10), MAT.bronze); c.position.set(q[0], 7.08, q[1]); add(c, false); add(new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.36, 5), MAT.iron), false).position.set(q[0], 7.34, q[1]); });
  // cellules au-dessus des nefs de la salle de prière ; une est ouverte
  box(-WX - HX - 0.05, 0.16, HL, MAT.plaster, (WX - HX - 0.05) / 2, UP - 0.09, HMID);
  box(XN - HX - 0.05, 0.16, HL, MAT.plaster, (XN + HX + 0.05) / 2, UP - 0.09, HMID);
  // mur des cellules : portes lobées à cadre de stuc sculpté, d'après les photos
  var ET = new THREE.Group(); ET.position.set(0, UP, NZ + 0.125); world.add(ET);
  var baie = REEL.sym(-3.5, REEL.BAIE), hm2 = ROOF - UP;
  REEL.plaque([[WX, 0]].concat(baie, [[-PX2, 0], [-PX2, hm2], [WX, hm2]]), 0, MAT.ochre, [0, 0, 1, 1], ET); REEL.plaque([[WX, 0]].concat(baie, [[-PX2, 0], [-PX2, hm2], [WX, hm2]]), -0.25, MAT.ochre, [0, 0, 1, 1], ET); REEL.tranche(baie, 0, -0.25, REEL.mat.stuc(), ET);
  REEL.plaque(REEL.rect(PX2, xE(NZ), 0, hm2), 0, MAT.ochre, [0, 0, 1, 1], ET); REEL.porteCellule(ET, -3.5, 0, true); REEL.porteCellule(ET, 3.0, 0, false).children.forEach(function (m) { m.position.z += 0.13; });
  seg(-HX - 0.16, HS, -HX - 0.16, HN, ROOF - UP, 0.25, [], MAT.ochre, UP); seg(HX + 0.16, HS, HX + 0.16, HN, ROOF - UP, 0.25, [], MAT.ochre, UP);
  seg(WX, -9.0, -HX, -9.0, ROOF - UP, 0.2, [], MAT.plaster, UP);
  var CEL = [WX, -HX - 0.12, -9.0, NZ];
  floor(CEL[0], CEL[1], CEL[2], CEL[3], UP + 0.001, MAT.mat);
  plane(CEL[1] - CEL[0], CEL[3] - CEL[2], MAT.cedar, (CEL[0] + CEL[1]) / 2, UP + 2.9, (CEL[2] + CEL[3]) / 2, Math.PI / 2);
  box(CEL[1] - CEL[0], ROOF - UP - 2.9, CEL[3] - CEL[2], MAT.plaster, (CEL[0] + CEL[1]) / 2, (UP + 2.9 + ROOF) / 2, (CEL[2] + CEL[3]) / 2);
  // natte, matelas et couverture de laine rayée (hanbel)
  var hanbel = canvasTex(256, 256, function (g, w, h) {
    var R = rng(151), y = 0, cols = ['#8E2E22', '#1E1A16', '#E8DCC4', '#8E2E22', '#C8782E', '#1E1A16', '#E8DCC4', '#2E4F45'];
    while (y < h) { var bh = 6 + R() * 22; g.fillStyle = cols[(R() * cols.length) | 0]; g.fillRect(0, y, w, bh); y += bh; }
    for (var k = 0; k < 900; k++) { g.fillStyle = 'rgba(255,255,255,' + (R() * 0.06) + ')'; g.fillRect(R() * w, R() * h, 2, 1); }
  }, [0.8, 0.8]);
  box(1.0, 0.08, 1.9, MAT.mat, -4.2, UP + 0.04, -7.9);
  box(0.82, 0.1, 1.75, std({ color: '#E6DCC8', roughness: 1 }), -4.2, UP + 0.13, -7.95);
  var blanket = box(0.86, 0.05, 1.15, std({ map: hanbel, roughness: 1 }), -4.2, UP + 0.205, -7.65); blanket.rotation.y = 0.03;
  box(0.5, 0.12, 0.3, std({ color: '#D9CDB3', roughness: 1 }), -4.2, UP + 0.24, -8.6);
  box(0.4, 0.32, 0.6, MAT.cedar, -2.75, UP + 0.16, -8.4);
  var book = box(0.2, 0.04, 0.26, std({ color: '#E8DDC2' }), -2.75, UP + 0.34, -8.4); book.rotation.y = 0.3;
  box(0.05, 0.12, 0.05, MAT.dark, -2.65, UP + 0.38, -8.6);
  // niche murale en arc, bordée de stuc, avec son étagère de cèdre et les livres du talib
  (function () {
    function archMesh(w, sp, mat, z) {
      var p = archPath(0, w, sp, 0), sh = new THREE.Shape(); sh.moveTo(p[0][0], p[0][1]); p.forEach(function (q) { sh.lineTo(q[0], q[1]); }); sh.lineTo(p[0][0], p[0][1]);
      var m = new THREE.Mesh(new THREE.ShapeGeometry(sh), mat); m.position.set(-3.5, UP + 0.95, z); add(m, false, true); return m;
    }
    archMesh(0.8, 0.82, MAT.stucco, -8.893);
    archMesh(0.62, 0.75, std({ color: '#3A2C20', roughness: 1 }), -8.889);
    box(0.62, 0.03, 0.2, MAT.cedar, -3.5, UP + 0.985, -8.8);
  })();
  ['#5C271E', '#2C4438', '#6E5630', '#43303E'].forEach(function (c, i) { box(0.05 + i * 0.01, 0.26, 0.17, std({ color: c, roughness: 0.8 }), -3.72 + i * 0.09, UP + 1.13, -8.8); });
  box(0.12, 0.18, 0.12, std({ color: '#F4EBD8' }), -2.95, UP + 0.41, -8.6);
  var flame = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), MAT.glow); flame.position.set(-2.95, UP + 0.53, -8.6); add(flame, false);
  lampe('#FFB45A', 0.9, 5, 1.8, -2.95, UP + 0.7, -8.6);
  plane(0.35, 0.45, std({ color: '#FFF4DC', emissive: '#FFE7B0', emissiveIntensity: 0.9 }), WX + 0.01, UP + 2.3, -7.5, 0, Math.PI / 2, false);
  lampe('#FFF1D6', 0.5, 4, 1.5, WX + 0.4, UP + 2.3, -7.5);

  /* ---------- Toit-terrasse ---------- */
  // Restitution : sol d'enduit de chaux, acrotères chaulés, rebord du patio couvert de tuiles vertes,
  // toit de tuiles vertes sur la travée centrale de la salle de prière, édicule d'escalier.
  var TERR = [[WX, xE(HN), HN, NZ], [WX, -IX, NZ, VZ1], [-IX, xE(NZ), NZ, -IZ], [IX, XS, -IZ, SZ], [-CX - 0.17, IX, IZ, SZ]];
  TERR.forEach(function (r) {
    box(r[1] - r[0], 0.22, r[3] - r[2], MAT.plaster, (r[0] + r[1]) / 2, ROOF - 0.11, (r[2] + r[3]) / 2);
    floor(r[0], r[1], r[2], r[3], ROOF + 0.001, MAT.roof);
  });
  box(SB - SM, 0.22, 0.4, MAT.plaster, (SM + SB) / 2, ROOF - 0.11, SZa - 0.15);      // arrivée de l'escalier
  floor(SM, SB, VZ1, SZa, ROOF + 0.001, MAT.roof);
  box(Math.abs(SM - SA), 0.9, 0.12, MAT.lime, (SA + SM) / 2, ROOF + 0.45, VZ1 + 0.06);   // garde-corps de la trémie

  // Bande le long d'un segment, décalée de off vers (nx, nz) : enduits, chaperons
  function band(x0, z0, x1, z1, y, h, th, mat, nx, nz, off) {
    var len = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(-(z1 - z0), x1 - x0);
    return box(len, h, th, mat, (x0 + x1) / 2 + nx * off, y + h / 2, (z0 + z1) / 2 + nz * off, ang);
  }
  // Acrotère : enduit de chaux côté terrasse, chaperon arrondi par-dessus
  var PH2 = WALLH - ROOF;
  [[WX, HN, WX, SZ, 1, 0], [WX, HN, XN, HN, 0, 1], [XN, HN, XS, SZ, -1, 0], [WX, SZ, XS, SZ, 0, -1]].forEach(function (e) {
    band(e[0], e[1], e[2], e[3], ROOF, PH2, 0.03, MAT.lime, e[4], e[5], 0.016);
    band(e[0] - e[4] * 0.2, e[1] - e[5] * 0.2, e[2] - e[4] * 0.2, e[3] - e[5] * 0.2, WALLH, 0.09, TH + 0.12, MAT.lime, e[4], e[5], 0);
  });
  // gargouilles d'évacuation des eaux de pluie
  [[WX - TH, -8.5, 1], [WX - TH, -1.5, 1], [xE(0.5) + TH, 0.5, -1], [xE(-9.0) + TH, -9.0, -1]].forEach(function (q) {
    box(0.5, 0.1, 0.12, MAT.terracotta, q[0] - q[2] * 0.22, ROOF + 0.05, q[1]);
  });

  // Rebord du patio au-dessus de la terrasse : muret chaulé à chaperon arrondi, sous la verrière
  [[-IX + 0.13, 0, 0.26, IZ * 2], [IX - 0.13, 0, 0.26, IZ * 2], [0, IZ - 0.13, IX * 2, 0.26], [0, -IZ + 0.13, IX * 2, 0.26]].forEach(function (c) {
    box(c[2], 0.86, c[3], MAT.lime, c[0], ROOF + 0.43, c[1]);
    var l = Math.max(c[2], c[3]), ch = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, l, 12), MAT.lime); ch.position.set(c[0], ROOF + 0.86, c[1]); ch.scale.set(1, 1, 1); if (c[2] > c[3]) ch.rotation.z = Math.PI / 2; else ch.rotation.x = Math.PI / 2; add(ch);
  });

  // Toit de tuiles vertes sur la travée centrale de la salle de prière
  function pyramid(w, d, hh, mat, x, y, z) {
    var c = [[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]], pos = [], uv = [];
    for (var i = 0; i < 4; i++) {
      var a = c[i], b = c[(i + 1) % 4], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      var mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, sl = Math.hypot(hh, Math.hypot(mx, mz));
      pos.push(a[0], 0, a[1], b[0], 0, b[1], 0, hh, 0); uv.push(0, 0, L, 0, L / 2, sl);
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    var m = new THREE.Mesh(g, mat); m.position.set(x, y, z); return add(m);
  }
  var tilesD = MAT.tiles.clone(); tilesD.side = THREE.DoubleSide;
  var OZ0 = HN + 0.1, OZ1 = HS, OW = HX * 2 + 0.3;
  box(OW, 0.55, OZ1 - OZ0, MAT.lime, 0, ROOF + 0.275, (OZ0 + OZ1) / 2);
  box(OW + 0.3, 0.1, OZ1 - OZ0 + 0.3, MAT.cedar, 0, ROOF + 0.6, (OZ0 + OZ1) / 2);
  pyramid(OW + 0.5, OZ1 - OZ0 + 0.5, 1.55, tilesD, 0, ROOF + 0.62, (OZ0 + OZ1) / 2);
  var finial = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), MAT.bronze); finial.position.set(0, ROOF + 2.25, (OZ0 + OZ1) / 2); add(finial);

  // Édicule coiffant l'escalier, porte au nord
  var KZ = 3.95, KH = 2.5;
  seg(SA - TH, KZ, SB + 0.15, KZ, KH, 0.2, [[-3.3 - (SA - TH), 0.95, 2.1, 'rect']], MAT.lime, ROOF);
  box(0.2, KH, SZ + TH - KZ, MAT.lime, SB + 0.05, ROOF + KH / 2, (KZ + SZ + TH) / 2);
  box(TH + 0.01, KH - PH2, SZ + TH - KZ, MAT.lime, WX - TH / 2 - 0.005, WALLH + (KH - PH2) / 2, (KZ + SZ + TH) / 2);
  box(SB + 0.15 - (SA - TH), KH - PH2, TH + 0.01, MAT.lime, (SB + 0.15 + SA - TH) / 2, WALLH + (KH - PH2) / 2, SZ + TH / 2 + 0.005);
  box(SB + 0.3 - (SA - TH), 0.14, SZ + TH - KZ + 0.25, MAT.lime, (SB + 0.15 + SA - TH) / 2, ROOF + KH + 0.07, (KZ + SZ + TH) / 2 - 0.1);
  var kcap = box(SB + 0.3 - (SA - TH), 0.07, 0.55, MAT.tiles, (SB + 0.15 + SA - TH) / 2, ROOF + 2.32, KZ - 0.3); kcap.rotation.x = -0.35;
  box(0.08, 2.1, 0.12, MAT.cedar, -3.3 - 0.5, ROOF + 1.05, KZ); box(0.08, 2.1, 0.12, MAT.cedar, -3.3 + 0.5, ROOF + 1.05, KZ); box(1.08, 0.1, 0.14, MAT.cedar, -3.3, ROOF + 2.12, KZ);
  var KDX = -0.34, KDZ = -0.94, kdoor = box(0.06, 2.0, 0.9, MAT.door, -2.84 + KDX * 0.45, ROOF + 1.0, KZ - 0.1 + KDZ * 0.45); kdoor.rotation.y = Math.atan2(KDX, KDZ);
  lampe('#FFE4BA', 0.5, 4, 1.8, -3.6, ROOF + 2.0, 5.2);

  // Vie de la terrasse : jarres de terre cuite, pots de basilic, natte mise à sécher
  var jarG = new THREE.LatheGeometry([[0, 0], [0.13, 0.02], [0.21, 0.18], [0.23, 0.32], [0.17, 0.5], [0.09, 0.56], [0.1, 0.62]].map(function (p) { return new THREE.Vector2(p[0], p[1]); }), 18);
  [[-4.5, -3.2, 1], [-4.48, -2.62, 0.85], [-4.52, -4.9, 1.1]].forEach(function (j) { var m = new THREE.Mesh(jarG, MAT.terracotta); m.position.set(j[0], ROOF, j[1]); m.scale.setScalar(j[2]); add(m); });
  [[4.0, 0.8], [4.1, 2.2], [-1.5, 6.15]].forEach(function (p) {
    var pot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.28, 14), MAT.terracotta); pot.position.set(p[0], ROOF + 0.14, p[1]); add(pot);
    var bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 1), MAT.leaf); bush.position.set(p[0], ROOF + 0.42, p[1]); bush.scale.set(1, 0.8, 1); add(bush);
  });
  var drying = box(0.9, 0.03, 1.7, MAT.mat, 0.6, ROOF + 0.02, 5.4); drying.rotation.y = 0.12;

  /* ---------- Grande Mosquée voisine : minaret et toits de tuiles vertes ---------- */
  var MNX = 13, MNZ = -13, minTex = std({ map: TX.minaret(), roughness: 0.9 });
  box(4, 24, 4, minTex, MNX, 12, MNZ);
  box(4.3, 0.35, 4.3, MAT.lime, MNX, 24.2, MNZ);
  for (var mi = 0; mi < 4; mi++) for (var mk = 0; mk < 4; mk++) {
    var side = mi < 2 ? (mi ? 1 : -1) : 0, side2 = mi >= 2 ? (mi === 3 ? 1 : -1) : 0, off = -1.5 + mk;
    box(0.42, 0.7, 0.42, MAT.lime, MNX + (side ? side * 1.95 : off), 24.72, MNZ + (side2 ? side2 * 1.95 : off));
  }
  box(4.1, 0.25, 4.1, MAT.tiles, MNX, 23.6, MNZ);
  box(1.8, 3.4, 1.8, minTex, MNX, 26.1, MNZ);
  var dome = new THREE.Mesh(new THREE.SphereGeometry(0.95, 18, 10, 0, TAU, 0, Math.PI / 2), MAT.tiles); dome.position.set(MNX, 27.8, MNZ); add(dome);
  var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.6, 6), MAT.bronze); pole.position.set(MNX, 29.3, MNZ); add(pole);
  [0.26, 0.21, 0.15].forEach(function (r, i) { var bl = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), MAT.bronze); bl.position.set(MNX, 28.95 + i * 0.5, MNZ); add(bl); });
  // salle de prière : murs chaulés et nefs parallèles au mur de qibla, couvertes de tuiles
  var MQ = { x0: 15.2, x1: 41, z0: -40, z1: -11.2 };
  box(MQ.x1 - MQ.x0, 7, MQ.z1 - MQ.z0, MAT.lime, (MQ.x0 + MQ.x1) / 2, 3.5, (MQ.z0 + MQ.z1) / 2);
  function gable(L, w, hh, mat, x, y, z) {
    var sh = new THREE.Shape(); sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(0, hh); sh.lineTo(-w / 2, 0);
    var g = new THREE.ExtrudeGeometry(sh, { depth: L, bevelEnabled: false }); g.translate(0, 0, -L / 2);
    var m = new THREE.Mesh(g, mat); m.position.set(x, y, z); m.rotation.y = Math.PI / 2; return add(m);
  }
  for (var nz = MQ.z0 + 2.3; nz < MQ.z1 - 9; nz += 4.6) gable(MQ.x1 - MQ.x0 + 0.4, 4.7, 1.6, MAT.tiles, (MQ.x0 + MQ.x1) / 2, 7, nz);
  plane(MQ.x1 - MQ.x0 - 0.8, 8.2, MAT.white, (MQ.x0 + MQ.x1) / 2, 7.01, MQ.z1 - 4.5, -Math.PI / 2);  // cour (sahn) à ciel ouvert

  /* ---------- Paysage : médina de Salé, remparts, Bou Regreg, Rabat et l'océan ---------- */
  var ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), std({ color: '#CDBF9F', roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.06; scene.add(ground);
  var RVZ0 = 52, RVZ1 = 112;
  var river = new THREE.Mesh(new THREE.PlaneGeometry(1000, RVZ1 - RVZ0), std({ color: '#3F6F78', roughness: 0.14, metalness: 0.15 }));
  river.rotation.x = -Math.PI / 2; river.position.set(260, -0.03, (RVZ0 + RVZ1) / 2); scene.add(river);
  var sea = new THREE.Mesh(new THREE.PlaneGeometry(900, 1400), std({ color: '#335F78', roughness: 0.18, metalness: 0.15 }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(-690, -0.035, 0); scene.add(sea);
  var shore = new THREE.Mesh(new THREE.PlaneGeometry(30, 1400), std({ color: '#D9C9A4', roughness: 1 }));
  shore.rotation.x = -Math.PI / 2; shore.position.set(-232, -0.04, 0); scene.add(shore);
  var HASX = -46, HASZ = 268;
  (function () {
    var R = rng(91), geo = new THREE.BoxGeometry(1, 1, 1), N = 2600;
    var face = std({ map: TX.facade(), roughness: 0.95 }), top = std({ map: TX.roofTop(), roughness: 0.95 });
    var city = new THREE.InstancedMesh(geo, [face, face, top, face, face, face], N), M4 = new THREE.Matrix4(), col = new THREE.Color(), n = 0;
    var huts = new THREE.InstancedMesh(geo, [face, face, top, face, face, face], 700), nh = 0;
    var tones = ['#FFFFFF', '#FBF8F2', '#F4EEE2', '#EFE6D4', '#E8DBC2', '#F7F3EA'];
    for (var i = 0; i < N * 4 && n < N; i++) {
      var x = -225 + R() * 560, z = -260 + R() * 680;
      if (x > -16 && x < 9 && z > -17 && z < 14) continue;                 // médersa et rue
      if (z > RVZ0 - 8 && z < RVZ1 + 4) continue;                          // fleuve, berges et remparts
      if (x > MQ.x0 - 3 && x < MQ.x1 + 2 && z > MQ.z0 - 2 && z < MQ.z1 + 1) continue;   // Grande Mosquée
      if (Math.hypot(x - MNX, z - MNZ) < 5) continue;
      if (Math.hypot(x - HASX, z - HASZ) < 34) continue;                   // esplanade de la tour Hassan
      var far2 = Math.hypot(x, z), rab = z > RVZ1;
      var w = 5 + R() * 7, d = 5 + R() * 7;
      var h = rab ? 6 + R() * (far2 > 260 ? 22 : 10) : z > 15 ? 3 + R() * 3 : 4.5 + R() * (far2 < 40 ? 4.5 : 5);
      var ry = (R() - 0.5) * 0.12;
      M4.makeRotationY(ry); M4.scale(new THREE.Vector3(w, h, d)); M4.setPosition(x, h / 2, z);
      city.setMatrixAt(n, M4); city.setColorAt(n, col.set(tones[(R() * tones.length) | 0])); n++;
      if (nh < 700 && R() < 0.3) {   // édicule d'escalier sur le toit
        var hw = 1.6 + R(), hx = x + (R() - 0.5) * (w - hw), hz = z + (R() - 0.5) * (d - hw);
        M4.makeScale(hw, 2.2, hw); M4.setPosition(hx, h + 1.1, hz); huts.setMatrixAt(nh, M4); huts.setColorAt(nh, col.set('#F5F1E8')); nh++;
      }
    }
    city.count = n; city.instanceMatrix.needsUpdate = true; city.receiveShadow = true; scene.add(city);
    huts.count = nh; huts.instanceMatrix.needsUpdate = true; scene.add(huts);
    // arbres des jardins et palmiers
    var tree = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), std({ color: '#55703F', roughness: 1 }), 260), nt = 0;
    var trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.25, 1, 6), std({ color: '#7A6448', roughness: 1 }), 120), np = 0;
    var crown = (function () {   // couronne de palmes retombantes
      var pos = [], K = 9;
      for (var f = 0; f < K; f++) {
        var a = f / K * TAU + (f % 2) * 0.2, ca = Math.cos(a), sa = Math.sin(a), px = -sa * 0.32, pz = ca * 0.32;
        var pts = [[0, 0.2], [1.3, 0.55], [2.6, -0.5]];
        for (var q = 0; q < 2; q++) {
          var A = pts[q], B = pts[q + 1], wa = q ? 1 : 0.3, wb = q ? 0.15 : 1;
          var a1 = [ca * A[0] + px * wa, A[1], sa * A[0] + pz * wa], a2 = [ca * A[0] - px * wa, A[1], sa * A[0] - pz * wa];
          var b1 = [ca * B[0] + px * wb, B[1], sa * B[0] + pz * wb], b2 = [ca * B[0] - px * wb, B[1], sa * B[0] - pz * wb];
          pos.push.apply(pos, a1.concat(b1, b2, a1, b2, a2));
        }
      }
      var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
    })();
    var palm = new THREE.InstancedMesh(crown, std({ color: '#4A6A34', roughness: 1, side: THREE.DoubleSide }), 120);
    for (var t = 0; t < 900 && (nt < 260 || np < 120); t++) {
      var tx = -220 + R() * 520, tz = -240 + R() * 640;
      if ((tx > -30 && tx < 20 && tz > -30 && tz < 20) || (tz > RVZ0 - 9 && tz < RVZ1 + 2)) continue;
      if (R() < 0.68 && nt < 260) { var s3 = 2 + R() * 2.5; M4.makeScale(s3, s3 * 0.85, s3); M4.setPosition(tx, 3 + s3 * 0.6, tz); tree.setMatrixAt(nt++, M4); }
      else if (np < 120) {
        var ph = 9 + R() * 8; M4.makeScale(1, ph, 1); M4.setPosition(tx, ph / 2, tz); trunk.setMatrixAt(np, M4);
        M4.makeRotationY(R() * TAU); M4.setPosition(tx, ph, tz); palm.setMatrixAt(np, M4); np++;
      }
    }
    tree.count = nt; trunk.count = np; palm.count = np; [tree, trunk, palm].forEach(function (m) { m.instanceMatrix.needsUpdate = true; scene.add(m); });
    // remparts de Salé le long du fleuve, merlons et tours
    var walls = std({ map: TX.stone(), roughness: 0.95, color: '#E2C9A5' });
    var rw = new THREE.Mesh(new THREE.BoxGeometry(430, 4.5, 2.4), walls); rw.position.set(-10, 2.25, RVZ0 - 5); scene.add(rw);
    var merl = new THREE.InstancedMesh(geo, walls, 300), nm = 0;
    for (var mx = -224; mx < 204 && nm < 300; mx += 1.5) { M4.makeScale(0.75, 0.9, 0.6); M4.setPosition(mx, 4.95, RVZ0 - 4); merl.setMatrixAt(nm++, M4); }
    merl.count = nm; merl.instanceMatrix.needsUpdate = true; scene.add(merl);
    for (var tw = -210; tw < 200; tw += 42) { var tower = new THREE.Mesh(geo, walls); tower.scale.set(5.5, 6.5, 5.5); tower.position.set(tw, 3.25, RVZ0 - 5); scene.add(tower); }
    // kasbah des Oudayas, à l'embouchure, sur la rive de Rabat
    var oud = new THREE.Mesh(new THREE.BoxGeometry(80, 10, 4), walls); oud.position.set(-180, 5, RVZ1 + 6); scene.add(oud);
    var oud2 = new THREE.Mesh(new THREE.BoxGeometry(4, 10, 46), walls); oud2.position.set(-218, 5, RVZ1 + 28); scene.add(oud2);
    var bab = new THREE.Mesh(new THREE.BoxGeometry(12, 14, 8), walls); bab.position.set(-160, 7, RVZ1 + 6); scene.add(bab);
  })();
  // tour Hassan (inachevée, 44 m) et mausolée Mohammed V, sur la rive de Rabat
  var hassan = new THREE.Mesh(new THREE.BoxGeometry(16, 44, 16), std({ map: TX.hassan(), roughness: 0.9 }));
  hassan.material.map.repeat.set(1, 1);
  hassan.position.set(HASX, 22, HASZ); scene.add(hassan);
  var mzl = new THREE.Mesh(new THREE.BoxGeometry(14, 10, 14), std({ map: TX.limeWall(), roughness: 0.6 })); mzl.position.set(HASX + 30, 5, HASZ + 8); scene.add(mzl);
  var mzr = new THREE.Mesh(new THREE.ConeGeometry(10.5, 6, 4), MAT.tiles); mzr.rotation.y = Math.PI / 4; mzr.position.set(HASX + 30, 13, HASZ + 8); scene.add(mzr);
  var esp = new THREE.Mesh(new THREE.PlaneGeometry(80, 60), std({ color: '#D8CDB8', roughness: 1 })); esp.rotation.x = -Math.PI / 2; esp.position.set(HASX + 10, -0.02, HASZ + 4); scene.add(esp);

  // le terrain suit le niveau de la rue, en contrebas du seuil
  scene.children.forEach(function (o) { if (o !== world && !o.isLight) o.position.y -= 0.5; });

  /* ---------- Ombres de contact (étage, terrasse, rue ; celles de la cour et de la salle : medersa-reelle.js) ---------- */
  [[WX, NZ, WX, VZ1, 1, 0], [xE(NZ), NZ, XS, SZ, -1, 0], [-CX - 0.07, SZ, XS, SZ, 0, -1], [WX, NZ + 0.125, -3.95, NZ + 0.125, 0, 1], [-3.05, NZ + 0.125, -PX2, NZ + 0.125, 0, 1], [PX2, NZ + 0.125, xE(NZ), NZ + 0.125, 0, 1],
    [-IX - 0.03, -IZ, -IX - 0.03, VZ1, -1, 0], [IX + 0.03, -IZ, IX + 0.03, IZ, 1, 0], [-CX - 0.07, IZ + 0.03, IX, IZ + 0.03, 0, 1], [-IX, -IZ - 0.03, -PX2, -IZ - 0.03, 0, -1], [PX2, -IZ - 0.03, IX, -IZ - 0.03, 0, -1], [-CX - 0.07, IZ, -CX - 0.07, SZ, 1, 0]].forEach(function (d) {
    aoSeg(d[0], d[1], d[2], d[3], d[4], d[5], UP, 0.8, 0.6, 0.0);
  });
  [[WX, -9.0, WX, NZ, 1, 0], [-HX - 0.12, -9.0, -HX - 0.12, NZ, -1, 0], [WX, -8.9, -HX - 0.12, -8.9, 0, 1], [WX, NZ - 0.125, -4.02, NZ - 0.125, 0, -1], [-2.98, NZ - 0.125, -HX - 0.12, NZ - 0.125, 0, -1]].forEach(function (d) {
    aoSeg(d[0], d[1], d[2], d[3], d[4], d[5], UP + 0.001, 0.7, 0.55, 0.0);
  });
  // terrasse : pied des acrotères, du rebord du patio et de l'édicule
  [[WX, HN, WX, SZ, 1, 0], [WX, HN, XN, HN, 0, 1], [XN, HN, XS, SZ, -1, 0], [WX, SZ, XS, SZ, 0, -1],
    [-IX, -IZ, -IX, IZ, -1, 0], [IX, -IZ, IX, IZ, 1, 0], [-IX, -IZ, IX, -IZ, 0, -1], [-IX, IZ, IX, IZ, 0, 1],
    [-HX - 0.15, HN + 0.1, -HX - 0.15, HS, -1, 0], [HX + 0.15, HN + 0.1, HX + 0.15, HS, 1, 0], [-HX - 0.15, HS, HX + 0.15, HS, 0, 1]].forEach(function (d) {
    aoSeg(d[0], d[1], d[2], d[3], d[4], d[5], ROOF, 0, 0.6, 0.0);
  });
  // rue : pied de la façade et des maisons d'en face
  [[FX, -14.5, FX, FZ0 - 0.75], [FX, FZ0 + 0.75, FX, DOORZ - 2.1], [FX, DOORZ + 2.1, FX, 6.8]].forEach(function (d) { aoSeg(d[0], d[1], d[2], d[3], -1, 0, SOLR, 0.8, 0.8, 0); });
  aoSeg(-12.9, -15, -12.9, 12, 1, 0, SOLR, 0.8, 0.8, 0);
  OU.fusionner(world);   // décor fixe : un seul objet par matière

  /* ------------------------------------------------------------------ */
  /* Lumière et ciel                                                     */
  /* ------------------------------------------------------------------ */

  scene.background = TX.sky();
  scene.fog = new THREE.Fog('#DCE0DA', 120, 900);
  scene.add(new THREE.HemisphereLight('#E4ECF4', '#8A7660', 0.38));
  var sun = new THREE.DirectionalLight('#FFF1D8', 1.5);
  sun.position.set(6, 20, 9); sun.target.position.set(0, 0, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  var sc = sun.shadow.camera; sc.left = -16; sc.right = 16; sc.top = 16; sc.bottom = -16; sc.near = 1; sc.far = 60;
  sun.shadow.bias = -0.0004;
  scene.add(sun); scene.add(sun.target);
  scene.add(new THREE.AmbientLight('#FFFFFF', 0.12));
  // rendu photographique (assets/js/rendu3d.js) : occlusion ambiante, vignettage, reflets du ciel
  var post = T.rendu3d ? T.rendu3d.create(renderer, scene, camera, { scale: coarse ? 0.4 : 0.5, samples: coarse ? 8 : 12, radius: 0.8, intensity: 1.5 }) : null;

  /* ------------------------------------------------------------------ */
  /* Déplacement : zones praticables (inset des murs), colonnes, bassin  */
  /* ------------------------------------------------------------------ */

  var AREAS = [
    { x: [-4.55, 3.5], z: [-5.65, 2.55], y: 0, zone: 'cour' },
    { x: [-2.3, 4.1], z: [2.4, 6.1], y: 0, zone: 'cour' },
    { x: [-4.55, -2.2], z: [3.08, 4.25], y: 0, zone: 'cour' },
    { x: [-5.7, -4.3], z: [3.1, 4.2], y: 0, zone: 'parvis' },
    { x: [-6.42, -5.6], z: [2.7, 4.6], y: function (x) { return SOLR * clamp((-5.66 - x) / 0.74, 0, 1); }, zone: 'parvis' },   // marches du seuil
    { x: [-12.6, -6.4], z: [-14.5, 11.5], y: SOLR, zone: 'parvis' }, { x: [-6.42, -5.45], z: [-14.5, 1.85], y: SOLR, zone: 'parvis' }, { x: [-6.42, -5.45], z: [5.45, 11.5], y: SOLR, zone: 'parvis' },
    { x: [-0.75, 0.75], z: [-6.85, -5.4], y: 0, zone: 'oratoire' },
    { x: [-4.5, 3.15], z: [-11.05, -6.85], y: 0, zone: 'oratoire' },
    { x: [-4.55, -2.95], z: [4.2, 4.65], y: 0, zone: 'etages', stair: 0 },   // tout le fond du vestibule mène à l'escalier
    { x: [-4.55, -3.85], z: [4.6, 6.0], y: function (x, z) { return YM1 * clamp((z - SZa) / (SZb - SZa), 0, 1); }, zone: 'etages', stair: 0 },
    { x: [-4.55, -2.95], z: [5.95, 6.15], y: YM1, zone: 'etages', stair: 0 },
    { x: [-3.6, -2.95], z: [4.55, 6.0], y: function (x, z) { return YM1 + (UP - YM1) * clamp((SZb - z) / (SZb - SZa), 0, 1); }, zone: 'etages', stair: 0 },
    { x: [-4.55, -2.95], z: [-5.65, 4.65], y: UP, zone: 'etages' },
    { x: [-4.55, -1.5], z: [-5.65, -4.8], y: UP, zone: 'etages' }, { x: [1.5, 3.5], z: [-5.65, -4.8], y: UP, zone: 'etages' },
    { x: [3.0, 3.55], z: [-5.65, 6.1], y: UP, zone: 'etages' },
    { x: [-2.45, 4.1], z: [4.8, 6.1], y: UP, zone: 'etages' },
    { x: [-4.55, -3.85], z: [4.6, 6.0], y: function (x, z) { return UP + (YM2 - UP) * clamp((z - SZa) / (SZb - SZa), 0, 1); }, zone: 'etages', stair: 1 },
    { x: [-4.55, -2.95], z: [5.95, 6.15], y: YM2, zone: 'etages', stair: 1 },
    { x: [-3.6, -2.95], z: [4.55, 6.0], y: function (x, z) { return YM2 + (ROOF - YM2) * clamp((SZb - z) / (SZb - SZa), 0, 1); }, zone: 'terrasse', stair: 1 },
    { x: [-3.9, -3.1], z: [-6.25, -5.4], y: UP, zone: 'cellule' },
    { x: [-4.55, -2.55], z: [-8.75, -6.05], y: UP, zone: 'cellule' },
    { x: [-4.55, -2.6], z: [-11.05, -5.65], y: ROOF, zone: 'terrasse' },
    { x: [2.6, 3.15], z: [-11.05, -5.65], y: ROOF, zone: 'terrasse' },
    { x: [-2.6, 2.6], z: [-6.2, -5.65], y: ROOF, zone: 'terrasse' },
    { x: [-4.55, -2.95], z: [-5.65, 3.75], y: ROOF, zone: 'terrasse' },
    { x: [-3.7, -2.95], z: [3.6, 4.65], y: ROOF, zone: 'terrasse' },
    { x: [-2.95, 3.55], z: [-5.65, -4.8], y: ROOF, zone: 'terrasse' },
    { x: [3.0, 3.55], z: [-4.8, 6.1], y: ROOF, zone: 'terrasse' },
    { x: [-2.45, 4.1], z: [4.8, 6.1], y: ROOF, zone: 'terrasse' },
  ];
  var BLOCKS = [{ x: 0, z: 0, r: 0.85 }, { x: FX - 0.3, z: FZ0, r: 0.95 }];
  [-1, 1].forEach(function (a) {
    [-1.29, 1.29, -2.8, 2.8].forEach(function (z) { BLOCKS.push({ x: a * 2.6, z: z, r: 0.33 }); });                                   // colonnes du patio
    [-1, 1].forEach(function (b) { BLOCKS.push({ x: a * 1.29, z: b * 4.37, r: 0.33 }, { x: a * 2.54, z: b * 4.3, r: 0.42 }); });
    [[HS - 0.15, 0.36], [HMID, 0.42], [HN + 0.15, 0.36]].forEach(function (q) { BLOCKS.push({ x: a * (HX + 0.2), z: q[0], r: q[1] }); });   // piles de la salle
  });

  // Escaliers guidés : dès qu'on pose le pied sur une volée, on suit tout l'escalier jusqu'à l'autre niveau.
  var STAIRS = [
    [[-4.2, 4.0, 0], [-4.2, SZa, 0], [-4.2, SZb, YM1], [-4.2, 6.08, YM1], [-3.3, 6.08, YM1], [-3.3, SZb, YM1], [-3.3, SZa, UP], [-3.3, 4.25, UP]],
    [[-4.2, 4.25, UP], [-4.2, SZa, UP], [-4.2, SZb, YM2], [-4.2, 6.08, YM2], [-3.3, 6.08, YM2], [-3.3, SZb, YM2], [-3.3, SZa, ROOF], [-3.3, 4.25, ROOF]],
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
    for (var i = 0; i < BLOCKS.length; i++) { var b = BLOCKS[i]; if (curY < 1 && Math.hypot(x - b.x, z - b.z) < b.r) return null; }
    var best = null;
    AREAS.forEach(function (a) {
      if (x < a.x[0] || x > a.x[1] || z < a.z[0] || z > a.z[1]) return;
      var y = areaY(a, x, z);
      if (Math.abs(y - curY) > 0.75) return;
      if (!best || Math.abs(y - curY) < Math.abs(best.y - curY)) best = { y: y, zone: a.zone, stair: a.stair };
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
    { id: 'auvent', z: 'parvis', p: [FX - 1.25, SOLR + 7.25, DOORZ], t: stHs('portail', 'auvent') },
    { id: 'arc', z: 'parvis', p: [FX - 0.35, 2.7, DOORZ - 1.15], t: stHs('portail', 'arc') },
    { id: 'frise', z: 'parvis', p: [FX - 0.35, 4.4, DOORZ + 1.2], t: stHs('portail', 'frise') },
    { id: 'panneau', z: 'parvis', p: [FX - 0.3, SOLR + 2.05, DOORZ + 2.68], t: fx(N_('Médersa Abou al-Hassan'), N_('Fondée par le sultan mérinide Abou al-Hassan (r. 1331-1348), la médersa logeait et formait les étudiants venus à Salé.')) },
    { id: 'niche', z: 'parvis', p: [FX - 0.95, SOLR + 2.15, FZ0], t: fx(N_('La fontaine de la rue'), N_("Coiffée de tuiles vertes et tapissée de zellige, cette fontaine est accolée à la façade, à côté du portail. Le plan de la médersa publié en 1921 la signale déjà.")) },
    { id: 'vasque', z: 'cour', p: [0, 0.75, 0], t: stHs('cour', 'vasque') },
    { id: 'zellige', z: 'cour', p: [2.2, 1.3, -1.29], t: stHs('cour', 'zellige') },
    { id: 'stuc', z: 'cour', p: [-2.15, 4.5, -2.06], t: stHs('cour', 'stuc') },
    { id: 'cedre', z: 'cour', p: [0, 6.85, -3.95], t: stHs('cour', 'cedre') },
    { id: 'plaque', z: 'cour', p: [WX + 0.35, 2.3, -4.9], t: fx(N_('La plaque de fondation'), N_("Une plaque de marbre, dans la galerie nord-ouest, date l'achèvement de la médersa en 1341-1342.")) },
    { id: 'mihrab', z: 'oratoire', p: [0, 2.3, HN + 0.6], t: fx(N_('Le mihrab'), N_('La niche du mihrab indique la direction de la prière (qibla). Stuc, zellige et calligraphie y sont concentrés.')) },
    { id: 'natte', z: 'cellule', p: [-4.2, UP + 0.9, -7.9], t: fx(N_('Une cellule de talib'), N_('Les tolba dormaient dans ces petites cellules, logés gratuitement grâce aux biens habous.')) },
    { id: 'ecritoire', z: 'cellule', p: [-2.75, UP + 0.85, -8.4], t: fx(N_("L'écritoire"), N_('Calame, encrier, papier : on étudiait le Coran, le droit (fiqh) et la grammaire arabe.')) },
    { id: 'minaret', z: 'terrasse', p: [MNX, 31, MNZ], t: stHs('terrasse', 'minaret') },
    { id: 'regreg', z: 'terrasse', p: [0, 6.5, (RVZ0 + RVZ1) / 2], t: stHs('terrasse', 'regreg') },
    { id: 'rabat', z: 'terrasse', p: [HASX, 47, HASZ], t: stHs('terrasse', 'rabat') },
    { id: 'cellules', z: 'etages', p: [-3.5, UP + 1.35, NZ + 0.55], t: fx(N_('Des chambres sans vue'), N_("À Salé, les chambres des étudiants n'ont pas de fenêtres donnant sur la cour : une particularité parmi les médersas mérinides.")) },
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
  // Panneaux d'escalier (texte traduit, redessiné au changement de langue)
  var SIGNS = [
    { z: 'cour etages', t: N_('Monter à l’étage'), up: true, p: [-3.75, 2.15, 4.3] },
    { z: 'cour', t: N_('Monter à l’étage'), up: true, p: [-2.75, 3.0, 3.65] },
    { z: 'etages', t: N_('Monter sur la terrasse'), up: true, p: [-4.2, UP + 2.2, 4.35] },
    { z: 'etages', t: N_('Descendre'), up: false, p: [-3.3, UP + 2.2, 4.35] },
    { z: 'terrasse', t: N_('Descendre'), up: false, p: [-3.3, ROOF + 2.75, 3.75] },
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
      tx.wrapS = tx.wrapT = THREE.ClampToEdgeWrapping; tx.repeat.set(1, 1);
      if (!sg.sprite) { sg.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false })); sg.sprite.scale.set(1.3, 0.325, 1); sg.sprite.renderOrder = 11; sg.sprite.position.set(sg.p[0], sg.p[1], sg.p[2]); scene.add(sg.sprite); if (post) post.overlay(sg.sprite); }
      if (sg.sprite.material.map) sg.sprite.material.map.dispose();
      sg.sprite.material.map = tx; sg.sprite.material.needsUpdate = true;
    });
  }
  drawSigns();
  INFO.forEach(function (h) {
    var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, depthTest: false, transparent: true }));
    sp.position.set(h.p[0], h.p[1], h.p[2]); sp.scale.set(0.42, 0.42, 1); sp.renderOrder = 10;
    if (/minaret|regreg|rabat/.test(h.id)) { sp.material.sizeAttenuation = false; sp.scale.set(0.05, 0.05, 1); }
    sp.userData.info = h; h.sprite = sp; scene.add(sp); if (post) post.overlay(sp);
  });

  /* ------------------------------------------------------------------ */
  /* Joueur, regard, déplacements                                        */
  /* ------------------------------------------------------------------ */

  var START = {
    parvis: { p: [-9.6, DOORZ], yaw: -Math.PI / 2, pitch: 0.16 }, cour: { p: [-1.9, 3.7], yaw: -0.45 }, oratoire: { p: [0, -7.2], yaw: 0 },
    etages: { p: [-3.75, 0.5], yaw: 0, pitch: 0 }, cellule: { p: [-3.5, -6.4], yaw: 0.25, pitch: -0.15 }, terrasse: { p: [-3.75, -2], yaw: Math.PI - 0.5, pitch: -0.04 },
  };
  var NAMES = { parvis: N_('Le parvis'), cour: N_('La cour de lumière'), oratoire: N_('La salle de prière'), etages: N_('Les étages'), cellule: N_('Une cellule de talib'), terrasse: N_('La terrasse') };
  var ORDER = ['parvis', 'cour', 'oratoire', 'etages', 'cellule', 'terrasse'];
  var me = { x: -9.6, z: 3.65, y: 0, yaw: 0, pitch: -0.02, zone: 'parvis' };
  var keys = {}, target = null, lastInput = performance.now(), walkHold = 0;
  T.m3d = { me: me, standAt: function (x, z, y) { return standAt(x, z, y); } }; // état lisible (tests, débogage)
  function place(id) {
    me.path = null;
    var s = START[id]; me.x = s.p[0]; me.z = s.p[1]; me.yaw = s.yaw; me.pitch = s.pitch || -0.02;
    var st = standAt(me.x, me.z, id === 'terrasse' ? ROOF : id === 'etages' || id === 'cellule' ? UP : 0); me.y = st ? st.y : 0; target = null;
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
      me.x = q[0]; me.z = q[1]; me.y = q[2];
      if (q[3] || q[4]) { var want = Math.atan2(-q[3], -q[4]), dy0 = ((want - me.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI; me.yaw += dy0 * Math.min(1, dt * 5); }
      me.pitch += ((P.pts[P.pts.length - 1][2] > P.pts[0][2] ? 0.25 : -0.3) - me.pitch) * Math.min(1, dt * 3);
      lastInput = performance.now();
      if (P.d >= P.len) { me.path = null; keys = {}; walkHold = 0; me.pitch = -0.02; var st0 = standAt(me.x, me.z, me.y); if (st0) setZone(st0.zone); }
      return;
    }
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
      if (st) {
        if (st.stair != null) { startStair(st.stair, me.x - dx, me.z - dz, me.y); return; }
        me.y = st.y; setZone(st.zone);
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
  function pick(cx, cy) {
    ndc.set(cx / window.innerWidth * 2 - 1, -(cy / window.innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    var hit = ray.intersectObjects(INFO.map(function (h) { return h.sprite; }).filter(function (sp) { return sp.visible; }))[0];
    if (hit) { openCard(hit.object.userData.info); return; }
    var all = ray.intersectObjects(world.children, true)[0];
    if (!all || !(floors.indexOf(all.object) !== -1 || (all.face && all.face.normal.clone().transformDirection(all.object.matrixWorld).y > 0.6))) return;
    var p = all.point;
    if (standAt(p.x, p.z, p.y) || standAt(p.x, p.z, me.y)) { target = { x: p.x, z: p.z }; showRing(p); }
  }
  var ring = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.22, 32), new THREE.MeshBasicMaterial({ color: '#F2D58A', transparent: true, opacity: 0.9, depthWrite: false }));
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
    var far = /minaret|regreg|rabat/.test(h.id), cx = far ? -1 : h.p[0], cz = far ? -8.5 : h.p[2];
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
  manager.onLoad = function () { renderer.shadowMap.needsUpdate = true; $('#intro-go').disabled = false; $('#intro-status').hidden = true; };
  setTimeout(function () { $('#intro-go').disabled = false; $('#intro-status').hidden = true; }, 8000); // filet de sécurité
  $('#intro-go').onclick = function () {
    if (!reduce && !START[startId]) me.yaw = START.parvis.yaw;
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

  if (T.rendu3d) T.rendu3d.environment(renderer, scene, scene.background, 0.6);
  var startId = (location.hash || '').replace('#', '');
  renderStatic();
  place(START[startId] ? startId : 'parvis');

  var last = performance.now(), mapCtx = $('#map3d').getContext('2d');
  function drawMap() {
    var c = mapCtx, W = 180, H = 150, s = 5, ox = 80, oz = 76;
    c.clearRect(0, 0, W, H);
    function R(x0, x1, z0, z1, col) { c.fillStyle = col; c.fillRect(ox + x0 * s, oz + z0 * s, (x1 - x0) * s, (z1 - z0) * s); }
    R(-13, WX - TH, -15, 12, 'rgba(251,246,236,.10)');
    c.fillStyle = 'rgba(251,246,236,.22)'; c.beginPath();
    [[WX, HN], [xE(HN), HN], [XS, SZ], [WX, SZ]].forEach(function (p, i) { c[i ? 'lineTo' : 'moveTo'](ox + p[0] * s, oz + p[1] * s); }); c.closePath(); c.fill();
    R(-CX, CX, -CZ, CZ, 'rgba(201,154,59,.32)'); R(WX, xE(HN), HN, HS, 'rgba(251,246,236,.16)');
    R(WX, -CX, VZ1, SZ, 'rgba(31,21,14,.35)');
    c.save(); c.translate(ox + me.x * s, oz + me.z * s); c.rotate(-me.yaw);
    c.fillStyle = 'rgba(201,154,59,.45)'; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 22, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5); c.closePath(); c.fill();
    c.fillStyle = '#F2D58A'; c.beginPath(); c.arc(0, 0, 4.5, 0, TAU); c.fill(); c.restore();
  }
  var EDICULE = [WX - TH, ROOF, 3.95, -CX, ROOF + 2.6, SZ + TH];
  function croise(a, b, B) {   // le segment a → b traverse-t-il la boîte B ?
    var t0 = 0, t1 = 1; for (var i = 0; i < 3; i++) { var o = a.getComponent(i), d = b.getComponent(i) - o; if (Math.abs(d) < 1e-6) { if (o < B[i] || o > B[i + 3]) return false; continue; } var p = (B[i] - o) / d, q = (B[i + 3] - o) / d; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); if (t0 > t1) return false; } return true;
  }
  // Chaque repère n'apparaît que dans son lieu : jamais à travers un mur.
  function reperes() {
    INFO.forEach(function (h) { h.sprite.visible = h.z === me.zone && !(h.z === 'terrasse' && croise(camera.position, h.sprite.position, EDICULE)); });
    SIGNS.forEach(function (sg, i) { if (sg.sprite) sg.sprite.visible = sg.z.indexOf(me.zone) !== -1 && (i !== 0 || (me.x < -2.6 && me.z > 2.9)); });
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
    if (introOpen && !reduce) me.yaw = START.parvis.yaw + Math.sin(now / 9000) * 0.22;   // face au portail pendant l'accueil
    var moving = keys.f || keys.b || keys.l || keys.r || walkHold || target || me.path;
    bob = moving && !reduce ? bob + dt * 9 : bob * 0.9;
    camera.position.set(me.x, me.y + EYE + (moving && !reduce ? Math.sin(bob) * 0.025 : 0), me.z);
    camera.rotation.set(me.pitch, me.yaw, 0);
    MR.water().bumpMap.offset.set(now * 3e-5, now * 2e-5);
    if (ring.visible && now - ring.userData.t > 1200) ring.visible = false;
    reperes(); allumer(now);
    renderer.render(scene, camera);
    if (post) post.render();
    drawMap();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
