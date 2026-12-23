/*
 * Atelier de la visite 3D — outils de construction de exporter.js : textures dessinées, matières, plans et boîtes dont les
 * coordonnées de texture sont en mètres, ombres de contact. Le site ne charge pas ce fichier : il lit le décor préparé
 * (assets/visite/, assets/jeu/). Utilisé avec medersa-reelle.js, qui modèle la médersa d'après les photos.
 */
window.TALIB = window.TALIB || {};
(function () {
  'use strict';
  var T = window.TALIB, THREE = window.THREE, TAU = Math.PI * 2;
  if (THREE.ColorManagement) THREE.ColorManagement.legacyMode = false;   // couleurs hexadécimales lues en sRGB, comme les textures

  /* ---------- hasard reproductible, bruit, canevas ---------- */

  function rng(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) | 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // Bruit fractal périodique : le motif se raccorde sur ses bords.
  function noise(size, cells, octaves, R) {
    var out = new Float32Array(size * size), amp = 1, total = 0;
    for (var o = 0; o < octaves && cells <= size; o++, cells *= 2, amp *= 0.5) {
      var grid = new Float32Array(cells * cells), k = cells / size;
      for (var i = 0; i < grid.length; i++) grid[i] = R();
      for (var y = 0; y < size; y++) {
        var gy = y * k, y0 = gy | 0, fy = gy - y0;
        fy = fy * fy * (3 - 2 * fy);
        var r0 = y0 * cells, r1 = ((y0 + 1) % cells) * cells;
        for (var x = 0; x < size; x++) {
          var gx = x * k, x0 = gx | 0, fx = gx - x0, x1 = (x0 + 1) % cells;
          fx = fx * fx * (3 - 2 * fx);
          var a = grid[r0 + x0] + (grid[r0 + x1] - grid[r0 + x0]) * fx;
          var b = grid[r1 + x0] + (grid[r1 + x1] - grid[r1 + x0]) * fx;
          out[y * size + x] += (a + (b - a) * fy) * amp;
        }
      }
      total += amp;
    }
    for (var j = 0; j < out.length; j++) out[j] /= total;
    return out;
  }
  function canvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h || w; return c; }
  function tex(c, srgb, tile) {
    var t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (srgb) t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 8;
    if (tile) t.repeat.set(1 / tile[0], 1 / tile[1]);
    return t;
  }
  // Taches et grain sur un canevas déjà peint ; renvoie le grain fin (pour le relief).
  function mottle(g, W, H, R, big, fine) {
    var S = Math.max(W, H), n1 = noise(S, 4, 4, R), n2 = noise(S, Math.min(S, 64), 2, R);
    var img = g.getImageData(0, 0, W, H), d = img.data;
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      var i = y * S + x, p = (y * W + x) * 4, f = 1 + (n1[i] - 0.5) * big + (n2[i] - 0.5) * fine;
      d[p] *= f; d[p + 1] *= f; d[p + 2] *= f;
    }
    g.putImageData(img, 0, 0);
    return n2;
  }
  function grayCanvas(S, n, lo, hi) {
    var c = canvas(S), g = c.getContext('2d'), img = g.createImageData(S, S), d = img.data;
    for (var i = 0, p = 0; i < n.length; i++, p += 4) { var v = lo + (hi - lo) * n[i]; d[p] = d[p + 1] = d[p + 2] = v; d[p + 3] = 255; }
    g.putImageData(img, 0, 0);
    return c;
  }
  // Copie adoucie, en mosaïque pour garder le raccord.
  function soften(src, px) {
    var c = canvas(src.width, src.height), g = c.getContext('2d');
    g.filter = 'blur(' + px + 'px)';
    for (var i = -1; i <= 1; i++) for (var j = -1; j <= 1; j++) g.drawImage(src, i * src.width, j * src.height);
    return c;
  }
  function jitter(hex, R, amt) { var c = new THREE.Color(hex); c.offsetHSL((R() - 0.5) * amt * 0.08, (R() - 0.5) * amt * 0.4, (R() - 0.5) * amt); return '#' + c.getHexString(); }

  /* ---------- textures (dessinées une fois, puis gardées) ---------- */

  var TX = {};
  function once(k, f) { return TX[k] || (TX[k] = f()); }
  function txPlaster(k, base, seed, tile, big) {
    return once(k, function () {
      var S = 256, c = canvas(S), g = c.getContext('2d');
      g.fillStyle = base; g.fillRect(0, 0, S, S);
      var n = mottle(g, S, S, rng(seed), big || 0.12, 0.035);
      return { map: tex(c, true, tile), bump: tex(grayCanvas(S, n, 70, 190), false, tile) };
    });
  }
  // Bejmat : petites briques émaillées des galeries.
  function txBejmat() {
    return once('bej', function () {
      var S = 256, c = canvas(S), g = c.getContext('2d'), b = canvas(S), h = b.getContext('2d'), R = rng(13), cw = S / 4, ch = S / 8;
      g.fillStyle = '#6E4B30'; g.fillRect(0, 0, S, S);
      h.fillStyle = '#000000'; h.fillRect(0, 0, S, S);
      for (var j = 0; j < 8; j++) for (var i = -1; i < 5; i++) {
        var x = i * cw + (j % 2 ? cw / 2 : 0), y = j * ch;
        g.fillStyle = jitter(j % 4 === 1 && i % 3 === 0 ? '#2E6E58' : '#B9875A', R, 0.16);
        g.fillRect(x + 1.5, y + 1.5, cw - 3, ch - 3);
        h.fillStyle = '#FFFFFF'; h.fillRect(x + 2, y + 2, cw - 4, ch - 4);
      }
      mottle(g, S, S, rng(23), 0.1, 0.06);
      return { map: tex(c, true, [0.6, 0.6]), bump: tex(soften(b, 1), false, [0.6, 0.6]) };
    });
  }
  // Cèdre : fil du bois, éventuellement sculpté (frises, consoles).
  function txCedar(k, base, seed, carved) {
    return once(k, function () {
      var S = 512, c = canvas(S), g = c.getContext('2d'), b = canvas(S), h = b.getContext('2d'), R = rng(seed);
      g.fillStyle = base; g.fillRect(0, 0, S, S);
      h.fillStyle = '#808080'; h.fillRect(0, 0, S, S);
      for (var i = 0; i < 240; i++) {
        var x = R() * S, w = 0.6 + R() * 2.4, dark = R() < 0.62, ph = R() * TAU;
        var col = dark ? 'rgba(45,24,10,' + (0.06 + R() * 0.16).toFixed(3) + ')' : 'rgba(255,214,160,' + (0.05 + R() * 0.1).toFixed(3) + ')';
        [-S, 0, S].forEach(function (off) {
          g.strokeStyle = col; g.lineWidth = w; g.beginPath();
          for (var y = 0; y <= S; y += 16) { var xx = x + off + Math.sin(y / S * TAU * 2 + ph) * 3; if (!y) g.moveTo(xx, y); else g.lineTo(xx, y); }
          g.stroke();
        });
      }
      if (carved) {
        // entrelacs et rosaces taillés dans le bois
        [g, h].forEach(function (x, j) {
          x.lineWidth = 14; x.lineCap = 'round';
          x.strokeStyle = j ? '#1A1A1A' : 'rgba(40,20,8,.55)';
          for (var row = 0; row < 2; row++) {
            var yc = S * (0.25 + row * 0.5);
            x.beginPath();
            for (var xx = 0; xx <= S; xx += 4) { var y = yc + Math.sin(xx / S * TAU * 4) * S * 0.12; if (!xx) x.moveTo(xx, y); else x.lineTo(xx, y); }
            x.stroke();
            x.beginPath();
            for (xx = 0; xx <= S; xx += 4) { var y2 = yc - Math.sin(xx / S * TAU * 4) * S * 0.12; if (!xx) x.moveTo(xx, y2); else x.lineTo(xx, y2); }
            x.stroke();
            for (var r = 0; r < 4; r++) { x.beginPath(); x.arc(S * (r + 0.5) / 4, yc, S * 0.04, 0, TAU); x.stroke(); }
          }
        });
      }
      mottle(g, S, S, rng(seed + 1), 0.12, 0.06);
      return { map: tex(c, true, [1, 1]), bump: tex(soften(b, carved ? 2 : 1), false, [1, 1]) };
    });
  }
  // Tuiles vertes vernissées (toitures, auvents).
  function txTiles() {
    return once('til', function () {
      var S = 256, c = canvas(S), g = c.getContext('2d'), b = canvas(S), h = b.getContext('2d'), R = rng(31), cols = 8, rows = 4, w = S / cols, rh = S / rows;
      g.fillStyle = '#0F3D29'; g.fillRect(0, 0, S, S);
      h.fillStyle = '#000000'; h.fillRect(0, 0, S, S);
      for (var r = 0; r < rows; r++) for (var i = -1; i <= cols; i++) {
        var x = i * w + (r % 2 ? w / 2 : 0), y = r * rh;
        var base = new THREE.Color(jitter('#2F7E57', R, 0.12));
        var gr = g.createLinearGradient(x, 0, x + w, 0);
        gr.addColorStop(0, '#103D2A'); gr.addColorStop(0.35, '#' + base.getHexString()); gr.addColorStop(0.5, '#7CCB9F'); gr.addColorStop(0.62, '#' + base.getHexString()); gr.addColorStop(1, '#0E3524');
        g.fillStyle = gr; g.fillRect(x + 1, y, w - 2, rh + 6);
        var hb = h.createLinearGradient(x, 0, x + w, 0);
        hb.addColorStop(0, '#202020'); hb.addColorStop(0.5, '#FFFFFF'); hb.addColorStop(1, '#202020');
        h.fillStyle = hb; h.fillRect(x + 1, y, w - 2, rh);
      }
      for (r = 0; r < rows; r++) { var sh = g.createLinearGradient(0, r * rh, 0, r * rh + 14); sh.addColorStop(0, 'rgba(0,0,0,.45)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = sh; g.fillRect(0, r * rh, S, 14); }
      return { map: tex(c, true, [0.6, 0.6]), bump: tex(b, false, [0.6, 0.6]) };
    });
  }
  function txMarble() {
    return once('mar', function () {
      var S = 256, c = canvas(S), g = c.getContext('2d'), R = rng(51), n = noise(S, 4, 5, R), img = g.createImageData(S, S), d = img.data;
      for (var y = 0; y < S; y++) for (var x = 0; x < S; x++) {
        var i = y * S + x, v = Math.abs(Math.sin((x / S * 2 + y / S + n[i] * 3) * Math.PI)), vein = v < 0.07 ? 0.78 + v * 3 : 1;
        var base = (0.93 + n[i] * 0.07) * vein, p = i * 4;
        d[p] = 238 * base; d[p + 1] = 234 * base; d[p + 2] = 226 * base; d[p + 3] = 255;
      }
      g.putImageData(img, 0, 0);
      return { map: tex(c, true, [1, 1]) };
    });
  }
  // Porte de cèdre cloutée (une image par vantail : coordonnées normalisées).
  function txDoor() {
    return once('door', function () {
      var W = 256, H = 512, c = canvas(W, H), g = c.getContext('2d'), b = canvas(W, H), h = b.getContext('2d'), R = rng(81);
      g.fillStyle = '#5A3520'; g.fillRect(0, 0, W, H);
      h.fillStyle = '#606060'; h.fillRect(0, 0, W, H);
      for (var i = 0; i < 160; i++) { var x = R() * W; g.strokeStyle = 'rgba(30,15,5,' + (0.08 + R() * 0.18).toFixed(2) + ')'; g.lineWidth = 0.6 + R() * 2; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (R() - 0.5) * 6, H); g.stroke(); }
      g.fillStyle = 'rgba(20,10,4,.8)'; g.fillRect(W / 2 - 2, 0, 4, H);
      [W / 4, W * 3 / 4].forEach(function (x) { g.fillStyle = 'rgba(20,10,4,.35)'; g.fillRect(x - 1, 0, 2, H); });
      for (var y = 40; y < H - 10; y += 46) for (var xx = 22; xx < W; xx += 42) {
        var gr = g.createRadialGradient(xx - 2, y - 2, 1, xx, y, 8);
        gr.addColorStop(0, '#F3D27A'); gr.addColorStop(0.6, '#B08530'); gr.addColorStop(1, '#4A3214');
        g.fillStyle = gr; g.beginPath(); g.arc(xx, y, 7.5, 0, TAU); g.fill();
        h.fillStyle = '#FFFFFF'; h.beginPath(); h.arc(xx, y, 7, 0, TAU); h.fill();
      }
      mottle(g, W, H, rng(82), 0.12, 0.06);
      return { map: tex(c, true), bump: tex(soften(b, 1), false) };
    });
  }
  function txRipple() {
    return once('rip', function () {
      var S = 128, R = rng(101), n = noise(S, 8, 3, R);
      return tex(grayCanvas(S, n, 0, 255), false, [0.6, 0.6]);
    });
  }
  // Ombres de contact : dégradé noir → transparent (bord sombre en haut du canevas), et disque.
  function txAO() {
    return once('ao', function () {
      var c = canvas(8, 128), g = c.getContext('2d'), lg = g.createLinearGradient(0, 0, 0, 128);
      lg.addColorStop(0, 'rgba(0,0,0,1)'); lg.addColorStop(0.25, 'rgba(0,0,0,.55)'); lg.addColorStop(0.6, 'rgba(0,0,0,.15)'); lg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = lg; g.fillRect(0, 0, 8, 128);
      return new THREE.CanvasTexture(c);
    });
  }
  function txAODisc() {
    return once('aod', function () {
      var c = canvas(128), g = c.getContext('2d'), rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      rg.addColorStop(0, 'rgba(0,0,0,1)'); rg.addColorStop(0.45, 'rgba(0,0,0,.6)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
      return new THREE.CanvasTexture(c);
    });
  }
  var photoLoader = new THREE.TextureLoader();
  // Photo répétée à l'échelle réelle : les plans et boîtes du jeu ont des coordonnées de texture en mètres.
  function photoTile(url, w, h) { return once('tile:' + url + w + 'x' + h, function () { var t = photoLoader.load(url); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / w, 1 / h); return t; }); }

  /* ---------- matières ---------- */

  var MATS = {};
  function std(o) { return new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.92, metalness: 0 }, o)); }
  function M(k, f) { if (!MATS[k]) { MATS[k] = f(); MATS[k].name = MATS[k].name || k; } return MATS[k]; }
  function surf(t, o) { return std(Object.assign({ map: t.map, bumpMap: t.bump || null }, o)); }
  var MAT = {
    plaster: function () { return M('plaster', function () { return surf(txPlaster('pl', '#EFE7D6', 3, [2, 2]), { bumpScale: 0.0025 }); }); },
    bejmat: function () { return M('bej', function () { return surf(txBejmat(), { bumpScale: 0.003, roughness: 0.55 }); }); },
    cedar: function () { return M('cedar', function () { return surf(txCedar('ce', '#5E3D22', 21), { bumpScale: 0.0015, roughness: 0.72 }); }); },
    cedarDark: function () { return M('cedarD', function () { return surf(txCedar('ced', '#3A2516', 22), { bumpScale: 0.0015, roughness: 0.75 }); }); },
    carved: function () { return M('carved', function () { var t = photoTile('assets/img/tex/cedre-frise.jpg', 2.3, 0.36); return std({ map: t, bumpMap: t, bumpScale: 0.012, color: '#F2E6D8', roughness: 0.72 }); }); },
    ceilPhoto: function () { return M('ceilPhoto', function () { var t = photoTile('assets/img/tex/plafond.jpg', 2.6, 3.4); return std({ map: t, bumpMap: t, bumpScale: 0.012, roughness: 0.8 }); }); },
    tiles: function () { return M('tiles', function () { return surf(txTiles(), { bumpScale: 0.008, roughness: 0.38, color: '#B4AB9E' }); }); },
    marble: function () { return M('marble', function () { return surf(txMarble(), { roughness: 0.25 }); }); },
    door: function () { return M('door', function () { return surf(txDoor(), { bumpScale: 0.005, roughness: 0.6 }); }); },
    dark: function () { return M('dark', function () { return std({ color: '#120C08', roughness: 1 }); }); },
    shade: function () { return M('shade', function () { return std({ color: '#2A1E16', roughness: 1 }); }); },
    iron: function () { return M('iron', function () { return std({ color: '#2B2724', roughness: 0.5, metalness: 0.6 }); }); },
    bronze: function () { return M('bronze', function () { return std({ color: '#A57E3C', roughness: 0.35, metalness: 0.85 }); }); },
    gold: function () { return M('gold', function () { return std({ color: '#D9B04A', roughness: 0.25, metalness: 1 }); }); },
    water: function () { return M('water', function () { return std({ color: '#2C6E6A', roughness: 0.05, metalness: 0.15, bumpMap: txRipple(), bumpScale: 0.004 }); }); },
    limeWall: function () { return M('limeW', function () { var t = photoTile('assets/img/tex/rue-chaux.webp', 2.6, 1.5); return std({ map: t, bumpMap: t, bumpScale: 0.012, color: '#F3EDE4' }); }); },
  };

  /* ---------- géométrie : coordonnées de texture en mètres ---------- */

  function boxGeo(w, h, d) {
    var g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, s = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (var f = 0; f < 6; f++) for (var k = 0; k < 4; k++) { var i = f * 4 + k; uv.setXY(i, uv.getX(i) * s[f][0], uv.getY(i) * s[f][1]); }
    return g;
  }
  function planeGeo(w, h) {
    var g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
    for (var i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h);
    return g;
  }

  // Outils de construction autour d'un groupe racine : voir medersa-reelle.js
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
    // Ombres de contact (pied des murs, sous les colonnes) : elles posent le décor sur le sol.
    function aoMat(k, t, op) { return M(k + op, function () { return new THREE.MeshBasicMaterial({ color: '#000000', map: t, transparent: true, opacity: op, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); }); }
    function decal(geo, mat, parent) { var m = new THREE.Mesh(geo, mat); m.raycast = function () {}; m.renderOrder = 1; m.rotation.order = 'YXZ'; return add(m, parent); }
    // bande sombre au sol devant un mur ; (x, z) : pied du mur ; ry : le mur regarde vers (sin ry, cos ry)
    function aoFloor(len, depth, x, y, z, ry, parent, op) {
      ry = ry || 0;
      var m = decal(new THREE.PlaneGeometry(len, depth), aoMat('aoF', txAO(), op || 0.45), parent);
      m.rotation.set(-Math.PI / 2, ry, 0); m.position.set(x + Math.sin(ry) * depth / 2, y + 0.004, z + Math.cos(ry) * depth / 2);
      return m;
    }
    // assombrissement du bas d'un mur
    function aoWall(len, hgt, x, y, z, ry, parent, op) {
      ry = ry || 0;
      var m = decal(new THREE.PlaneGeometry(len, hgt), aoMat('aoW', txAO(), op || 0.35), parent);
      m.rotation.set(0, ry, Math.PI); m.position.set(x + Math.sin(ry) * 0.006, y + hgt / 2, z + Math.cos(ry) * 0.006);
      return m;
    }
    function aoDisc(r, x, y, z, parent, op) {
      var m = decal(new THREE.CircleGeometry(r, 24), aoMat('aoD', txAODisc(), op || 0.5), parent);
      m.rotation.set(-Math.PI / 2, 0, 0); m.position.set(x, y + 0.004, z);
      return m;
    }
    return { M: M, once: once, std: std, canvas: canvas, rng: rng, jitter: jitter, MAT: MAT, add: add, mesh: mesh, box: box, aoFloor: aoFloor, aoWall: aoWall, aoDisc: aoDisc };
  }

  T.outils3d = outils;
})();
