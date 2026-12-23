/*
 * Talib 1341 · Édition Web — le monde en 3D, à la première personne.
 * Restitution réaliste mais hypothétique de la médersa telle qu'en 1341. La rue et la terrasse
 * partagent le décor éclairé d'avance de la visite 3D (decor3d.js), ramené à 1341 par l'atelier
 * (tools/visite/jeu.py) ; la cour, la salle, les étages et la cellule sont construits ici, avec
 * les façades relevées sur les photos (medersa-reelle.js). Personnages : gens3d.js.
 * La logique du jeu (récit, missions, récompenses) reste dans web.js.
 * Dimensions approximatives : à remplacer par le relevé du monument en production.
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

  /* ================================================================== */
  /* Hasard reproductible, bruit, canevas                                */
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
  function retile(t, tile) { var c = t.clone(); c.repeat.set(1 / tile[0], 1 / tile[1]); c.needsUpdate = true; return c; }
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
  function poly(g, pts) { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.closePath(); }
  function starPts(cx, cy, r, ri, rot) {
    var p = [];
    for (var i = 0; i < 16; i++) { var a = rot + i * Math.PI / 8, rr = i % 2 ? ri : r; p.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]); }
    return p;
  }
  function jitter(hex, R, amt) { var c = new THREE.Color(hex); c.offsetHSL((R() - 0.5) * amt * 0.08, (R() - 0.5) * amt * 0.4, (R() - 0.5) * amt); return '#' + c.getHexString(); }

  /* ================================================================== */
  /* Textures (générées une fois, puis gardées)                          */
  /* ================================================================== */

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
  // Nattes de jonc tressé (hsira) des salles de prière : brins serrés, bandes rouges et noires.
  function txCarpet() {
    return once('car', function () {
      var S = 512, c = canvas(S), g = c.getContext('2d'), b = canvas(S), h = b.getContext('2d'), R = rng(61);
      g.fillStyle = '#C3A366'; g.fillRect(0, 0, S, S);
      h.fillStyle = '#808080'; h.fillRect(0, 0, S, S);
      for (var x = 0; x < S; x += 4) {
        g.fillStyle = jitter(R() < 0.5 ? '#C9AA6C' : '#B8975A', R, 0.18); g.fillRect(x, 0, 3, S);
        h.fillStyle = '#C8C8C8'; h.fillRect(x, 0, 2, S); h.fillStyle = '#404040'; h.fillRect(x + 3, 0, 1, S);
      }
      for (var y = 0; y < S; y += 6) { g.fillStyle = 'rgba(70,45,20,.18)'; g.fillRect(0, y, S, 1); }
      [[60, 10, '#7A2A1C'], [74, 4, '#1E1A16'], [82, 10, '#7A2A1C'], [316, 6, '#1E1A16'], [326, 14, '#8A3322'], [344, 6, '#1E1A16'], [430, 5, '#2E5B45']].forEach(function (s2) {
        for (var x2 = 0; x2 < S; x2 += 4) { g.fillStyle = jitter(s2[2], R, 0.15); g.fillRect(x2, s2[0], 3, s2[1]); }
      });
      mottle(g, S, S, R, 0.1, 0.12);
      return { map: tex(c, true, [1.2, 1.2]), bump: tex(b, false, [1.2, 1.2]) };
    });
  }
  function txTerracotta() {
    return once('ter', function () {
      var S = 256, c = canvas(S), g = c.getContext('2d'), b = canvas(S), h = b.getContext('2d'), R = rng(71), w = S / 4;
      g.fillStyle = '#8E6040'; g.fillRect(0, 0, S, S);
      h.fillStyle = '#000000'; h.fillRect(0, 0, S, S);
      for (var i = 0; i < 4; i++) for (var j = 0; j < 4; j++) {
        g.fillStyle = jitter('#C98F5E', R, 0.16); g.fillRect(i * w + 2, j * w + 2, w - 4, w - 4);
        h.fillStyle = '#FFFFFF'; h.fillRect(i * w + 3, j * w + 3, w - 6, w - 6);
      }
      mottle(g, S, S, R, 0.16, 0.1);
      return { map: tex(c, true, [1, 1]), bump: tex(soften(b, 1), false, [1, 1]) };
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
  function txFabric() {
    return once('fab', function () {
      var S = 128, c = canvas(S), g = c.getContext('2d'), R = rng(91);
      g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, S, S);
      for (var i = 0; i < 9; i++) { var x = i * S / 9 + R() * 6, gr = g.createLinearGradient(x - 8, 0, x + 8, 0); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, 'rgba(0,0,0,.16)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - 8, 0, 16, S); }
      mottle(g, S, S, R, 0.1, 0.14);
      var t = tex(c, true); t.repeat.set(1, 1);
      return t;
    });
  }
  function txRipple() {
    return once('rip', function () {
      var S = 128, R = rng(101), n = noise(S, 8, 3, R);
      return tex(grayCanvas(S, n, 0, 255), false, [0.6, 0.6]);
    });
  }
  function txPaper() {
    return once('pap', function () {
      var W = 256, H = 320, c = canvas(W, H), g = c.getContext('2d');
      g.fillStyle = '#EFE3C4'; g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(40,25,10,.75)';
      for (var y = 40; y < H - 30; y += 22) { var x = 24; while (x < W - 30) { var w = 8 + Math.random() * 30; g.fillRect(W - x - w, y, w, 3); x += w + 6; } }
      g.strokeStyle = 'rgba(150,40,30,.6)'; g.lineWidth = 3; g.strokeRect(10, 10, W - 20, H - 20);
      mottle(g, W, H, rng(111), 0.08, 0.06);
      return tex(c, true);
    });
  }
  // Plaque de fondation : marbre gravé (formule d'ouverture et date en lettres ; le reste illisible).
  function txPlaque() {
    return once('plq', function () {
      var W = 512, H = 384, c = canvas(W, H), g = c.getContext('2d'), b = canvas(W, H), h = b.getContext('2d');
      var draw = function () {
        g.drawImage(txMarble().map.image, 0, 0, W, H);
        h.fillStyle = '#FFFFFF'; h.fillRect(0, 0, W, H);
        [g, h].forEach(function (x, i) {
          x.strokeStyle = i ? '#000' : 'rgba(110,95,70,.55)'; x.lineWidth = 6; x.strokeRect(18, 18, W - 36, H - 36);
          x.fillStyle = i ? '#000' : 'rgba(90,75,55,.85)';
          x.font = '700 34px Amiri, "Noto Naskh Arabic", serif'; x.textAlign = 'center'; x.direction = 'rtl'; x.textBaseline = 'middle';
          x.fillText('بسم الله الرحمن الرحيم', W / 2, 62);
          x.fillStyle = i ? '#222' : 'rgba(90,75,55,.55)';
          for (var y = 112; y < H - 90; y += 40) for (var xx = 46; xx < W - 46;) { var w = 14 + ((xx * 7 + y) % 37); x.fillRect(xx, y, w, 5); xx += w + 8; }
          x.fillStyle = i ? '#000' : 'rgba(90,75,55,.85)';
          x.font = '700 28px Amiri, "Noto Naskh Arabic", serif';
          x.fillText('عام اثنين وأربعين وسبعمائة', W / 2, H - 58);
        });
        out.map.needsUpdate = out.bump.needsUpdate = true;
      };
      var out = { map: tex(c, true), bump: tex(b, false) };
      draw();
      if (document.fonts && document.fonts.load) document.fonts.load('700 34px Amiri', 'بسم').then(draw, function () {});
      return out;
    });
  }
  function txGlow(color) {
    return once('glow' + color, function () {
      var S = 128, c = canvas(S), g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      r.addColorStop(0, color); r.addColorStop(0.3, color.replace(/,1\)$/, ',.45)')); r.addColorStop(1, color.replace(/,1\)$/, ',0)'));
      g.fillStyle = r; g.fillRect(0, 0, S, S);
      var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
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
  // Badigeon de chaux vieilli : taches, coulures grises depuis le haut, éclats d'enduit.
  function txLimeWall(k, base, seed) {
    return once(k, function () {
      var S = 512, c = canvas(S), g = c.getContext('2d'), R = rng(seed);
      g.fillStyle = base; g.fillRect(0, 0, S, S);
      var n = mottle(g, S, S, R, 0.14, 0.05);
      for (var i = 0; i < 55; i++) {
        var x = R() * S, len = S * (0.2 + R() * 0.8), w = 2 + R() * 10, a = 0.04 + R() * 0.1;
        var lg = g.createLinearGradient(0, 0, 0, len); lg.addColorStop(0, 'rgba(92,84,70,' + a.toFixed(3) + ')'); lg.addColorStop(1, 'rgba(92,84,70,0)');
        g.fillStyle = lg; g.fillRect(x, 0, w, len); if (x + w > S) g.fillRect(x - S, 0, w, len);
      }
      for (var j = 0; j < 7; j++) { var px = R() * S, py = R() * S, pr = 5 + R() * 14; g.fillStyle = 'rgba(165,138,105,.16)'; g.beginPath(); g.ellipse(px, py, pr * 1.6, pr, R() * Math.PI, 0, TAU); g.fill(); }
      return { map: tex(c, true, [3, 3]), bump: tex(grayCanvas(S, n, 70, 190), false, [3, 3]) };
    });
  }
  var photoLoader = new THREE.TextureLoader();
  // Photo répétée à l'échelle réelle : les plans et boîtes du jeu ont des coordonnées de texture en mètres.
  function photoTile(url, w, h) { return once('tile:' + url + w + 'x' + h, function () { var t = photoLoader.load(url); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / w, 1 / h); return t; }); }
  function txCheck() {
    return once('check', function () {
      var S = 96, c = canvas(S), g = c.getContext('2d');
      g.fillStyle = '#1F6E54'; g.beginPath(); g.arc(48, 48, 40, 0, TAU); g.fill();
      g.strokeStyle = '#FFFFFF'; g.lineWidth = 9; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(28, 50); g.lineTo(42, 64); g.lineTo(68, 34); g.stroke();
      var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
    });
  }
  // Ciel équirectangulaire (sphère du ciel) : dégradé, brume à l'horizon, cumulus.
  // La nuit garde un simple dégradé (les étoiles sont à part).
  function txSky(kind) {
    return once('sky' + kind, function () {
      var stops = {
        day: [[0, '#3D72AE'], [0.28, '#6C9CCB'], [0.42, '#AFCBE0'], [0.49, '#E2E6E1'], [0.5, '#E9E4D8'], [1, '#C9BBA2']],
        night: [[0, '#03060F'], [0.36, '#0B1430'], [0.49, '#26365C'], [0.5, '#1A2238'], [1, '#05070D']],
      }[kind];
      if (kind === 'night') {
        var cn = canvas(8, 512), gn = cn.getContext('2d'), ln = gn.createLinearGradient(0, 0, 0, 512);
        stops.forEach(function (s) { ln.addColorStop(s[0], s[1]); });
        gn.fillStyle = ln; gn.fillRect(0, 0, 8, 512);
        var tn = new THREE.CanvasTexture(cn); tn.encoding = THREE.sRGBEncoding; return tn;
      }
      var W = 2048, H = 1024, c = canvas(W, H), g = c.getContext('2d'), lg = g.createLinearGradient(0, 0, 0, H), R = rng(101);
      stops.forEach(function (s) { lg.addColorStop(s[0], s[1]); });
      g.fillStyle = lg; g.fillRect(0, 0, W, H);
      var tint = ['rgba(255,255,255,.6)', 'rgba(248,250,252,.25)', 'rgba(240,244,248,0)'];
      for (var k = 0; k < 75; k++) {
        var cx = R() * W, cy = H * (0.18 + R() * 0.29), sz = (0.4 + R()) * (cy / H) * 2.2, n = 8 + (R() * 10 | 0);
        for (var j = 0; j < n; j++) {
          var px = cx + (R() - 0.5) * 140 * sz, py = cy - R() * 26 * sz, r = (18 + R() * 40) * sz;
          [-W, 0, W].forEach(function (dx) {
            var rg = g.createRadialGradient(px + dx, py, 0, px + dx, py, r);
            rg.addColorStop(0, tint[0]); rg.addColorStop(0.6, tint[1]); rg.addColorStop(1, tint[2]);
            g.save(); g.translate(px + dx, py); g.scale(1, 0.6); g.translate(-(px + dx), -py);
            g.fillStyle = rg; g.beginPath(); g.arc(px + dx, py, r, 0, TAU); g.fill(); g.restore();
          });
        }
      }
      var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.wrapS = THREE.RepeatWrapping;
      return t;
    });
  }
  function txStars() {
    return once('stars', function () {
      var S = 1024, c = canvas(S, S / 2), g = c.getContext('2d'), R = rng(121);
      for (var i = 0; i < 700; i++) { var a = 0.25 + R() * 0.75; g.fillStyle = 'rgba(235,240,255,' + a.toFixed(2) + ')'; var r = R() < 0.92 ? 0.7 : 1.4; g.beginPath(); g.arc(R() * S, R() * S * 0.24, r, 0, TAU); g.fill(); }
      var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
    });
  }
  /* ================================================================== */
  /* Matériaux                                                          */
  /* ================================================================== */

  var MATS = {};
  function std(o) { return new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.92, metalness: 0 }, o)); }
  function M(k, f) { if (!MATS[k]) { MATS[k] = f(); MATS[k].name = MATS[k].name || k; } return MATS[k]; }
  function surf(t, o) { return std(Object.assign({ map: t.map, bumpMap: t.bump || null }, o)); }
  var MAT = {
    plaster: function () { return M('plaster', function () { return surf(txPlaster('pl', '#EFE7D6', 3, [2, 2]), { bumpScale: 0.0025 }); }); },
    houseB: function () { return M('houseB', function () { return surf(txPlaster('hb', '#E7D8BE', 7, [2.6, 2.6], 0.22), { bumpScale: 0.0025 }); }); },
    rough: function () { return M('rough', function () { var t = photoTile('assets/img/tex/rue-chaux.webp', 1.7, 1.0); return std({ map: t, bumpMap: t, bumpScale: 0.008, color: '#E4D8C4' }); }); },
    bejmat: function () { return M('bej', function () { return surf(txBejmat(), { bumpScale: 0.003, roughness: 0.55 }); }); },
    cedar: function () { return M('cedar', function () { return surf(txCedar('ce', '#5E3D22', 21), { bumpScale: 0.0015, roughness: 0.72 }); }); },
    cedarDark: function () { return M('cedarD', function () { return surf(txCedar('ced', '#3A2516', 22), { bumpScale: 0.0015, roughness: 0.75 }); }); },
    // frise de cèdre sculpté : photo de la médersa (assets/img/tex/cedre-frise.jpg), en relief
    carved: function () { return M('carved', function () { var t = photoTile('assets/img/tex/cedre-frise.jpg', 2.3, 0.36); return std({ map: t, bumpMap: t, bumpScale: 0.012, color: '#F2E6D8', roughness: 0.72 }); }); },
    ceilPhoto: function () { return M('ceilPhoto', function () { var t = photoTile('assets/img/tex/plafond.jpg', 2.6, 3.4); return std({ map: t, bumpMap: t, bumpScale: 0.012, roughness: 0.8 }); }); },
    tiles: function () { return M('tiles', function () { return surf(txTiles(), { bumpScale: 0.008, roughness: 0.38, color: '#B4AB9E' }); }); },
    marble: function () { return M('marble', function () { return surf(txMarble(), { roughness: 0.25 }); }); },
    carpet: function () { return M('carpet', function () { return surf(txCarpet(), { roughness: 1 }); }); },
    terracotta: function () { return M('terra', function () { return surf(txTerracotta(), { bumpScale: 0.003, roughness: 0.9 }); }); },
    door: function () { return M('door', function () { return surf(txDoor(), { bumpScale: 0.005, roughness: 0.6 }); }); },
    plaque: function () { return M('plaque', function () { return surf(txPlaque(), { bumpScale: 0.003, roughness: 0.3 }); }); },
    paper: function () { return M('paper', function () { return std({ map: txPaper(), roughness: 0.9, side: THREE.DoubleSide }); }); },
    dark: function () { return M('dark', function () { return std({ color: '#120C08', roughness: 1 }); }); },
    shade: function () { return M('shade', function () { return std({ color: '#2A1E16', roughness: 1 }); }); },
    iron: function () { return M('iron', function () { return std({ color: '#2B2724', roughness: 0.5, metalness: 0.6 }); }); },
    bronze: function () { return M('bronze', function () { return std({ color: '#A57E3C', roughness: 0.35, metalness: 0.85 }); }); },
    gold: function () { return M('gold', function () { return std({ color: '#D9B04A', roughness: 0.25, metalness: 1 }); }); },
    water: function () { return M('water', function () { return std({ color: '#2C6E6A', roughness: 0.05, metalness: 0.15, bumpMap: txRipple(), bumpScale: 0.004 }); }); },
    // chaux et enduit : grain relevé sur la vraie façade (assets/img/tex/rue-chaux.webp)
    limeWall: function () { return M('limeW', function () { var t = photoTile('assets/img/tex/rue-chaux.webp', 2.6, 1.5); return std({ map: t, bumpMap: t, bumpScale: 0.012, color: '#F3EDE4' }); }); },
    glass: function () { return M('glass', function () { return std({ color: '#FFD58A', emissive: '#FFB447', emissiveIntensity: 1.4, roughness: 0.4 }); }); },
  };

  /* ================================================================== */
  /* Géométrie : coordonnées de texture en mètres                        */
  /* ================================================================== */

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
  function normUV(g) {
    g.computeBoundingBox();
    var b = g.boundingBox, uv = g.attributes.uv, pos = g.attributes.position, w = b.max.x - b.min.x || 1, h = b.max.y - b.min.y || 1;
    for (var i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) - b.min.x) / w, (pos.getY(i) - b.min.y) / h);
    return g;
  }

  // Arc brisé outrepassé (fer à cheval brisé, typique des Mérinides), polylobé si « lobes ».
  function archPts(cx, w, s, lobes) {
    var hw = w / 2, e = w * 0.12, rise = w * 0.13, hc = s + rise;
    var R = Math.sqrt((hw + e) * (hw + e) + rise * rise), top = hc + Math.sqrt(R * R - e * e);
    var a0 = Math.atan2(s - hc, -(hw + e)) + TAU, a1 = Math.atan2(top - hc, -e);
    var b0 = Math.atan2(top - hc, e), b1 = Math.atan2(s - hc, hw + e);
    var N = lobes ? 28 : 14, pts = [], i, th, r, L = w * 0.05;
    function lobe(u) { return lobes ? L * Math.abs(Math.sin(Math.PI * lobes * u)) : 0; }
    for (i = 0; i <= N; i++) { th = a0 + (a1 - a0) * i / N; r = R + lobe(i / (2 * N)); pts.push([cx + e + r * Math.cos(th), hc + r * Math.sin(th)]); }
    for (i = 1; i <= N; i++) { th = b0 + (b1 - b0) * i / N; r = R + lobe(0.5 + i / (2 * N)); pts.push([cx - e + r * Math.cos(th), hc + r * Math.sin(th)]); }
    return pts;
  }
  // Mur percé d'arcs posés au sol (contour unique) ; « sill » : fenêtre (trou) ; « rect » : baie droite.
  function archWallGeo(len, h, th, arches) {
    var s = new THREE.Shape();
    s.moveTo(-len / 2, 0);
    arches.filter(function (a) { return !a.sill; }).sort(function (a, b) { return a.x - b.x; }).forEach(function (a) {
      s.lineTo(a.x - a.w / 2, 0);
      if (a.rect) { s.lineTo(a.x - a.w / 2, a.s); s.lineTo(a.x + a.w / 2, a.s); }
      else archPts(a.x, a.w, a.s, a.lobes).forEach(function (p) { s.lineTo(p[0], p[1]); });
      s.lineTo(a.x + a.w / 2, 0);
    });
    s.lineTo(len / 2, 0); s.lineTo(len / 2, h); s.lineTo(-len / 2, h); s.lineTo(-len / 2, 0);
    arches.filter(function (a) { return a.sill; }).forEach(function (a) {
      var hole = new THREE.Path();
      hole.moveTo(a.x - a.w / 2, a.sill);
      archPts(a.x, a.w, a.s, a.lobes).forEach(function (p) { hole.lineTo(p[0], p[1]); });
      hole.lineTo(a.x + a.w / 2, a.sill); hole.lineTo(a.x - a.w / 2, a.sill);
      s.holes.push(hole);
    });
    var g = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: false, curveSegments: 1 });
    g.translate(0, 0, -th / 2);
    return g;
  }
  function archShapeGeo(w, s, lobes) {
    var sh = new THREE.Shape(), pts = archPts(0, w, s, lobes);
    sh.moveTo(-w / 2, 0);
    pts.forEach(function (p) { sh.lineTo(p[0], p[1]); });
    sh.lineTo(w / 2, 0); sh.lineTo(-w / 2, 0);
    return new THREE.ShapeGeometry(sh, 2);
  }

  function cloth(color) { return std({ color: color, map: txFabric(), roughness: 0.95 }); }
  // Décor fixe : les éléments qui partagent la même matière sont réunis en un seul objet. L'image est la
  // même, avec beaucoup moins d'appels de dessin (petits ordinateurs, tablettes).
  function fusionner(root) {
    root.updateMatrixWorld(true);
    var inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), lots = {}, m4 = new THREE.Matrix4(), n3 = new THREE.Matrix3(), v = new THREE.Vector3();
    (function voir(o) {   // « only » : pièce animée ou qui apparaît plus tard, laissée à part avec ses enfants
      if (o.userData.only || !o.visible) return;
      o.children.forEach(voir);
      if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material)) return;
      var a = o.geometry.attributes, ombre = o.renderOrder === 1 && o.material.isMeshBasicMaterial;   // ombre de contact posée à plat
      if (!a.position || !a.normal || !a.uv || (!ombre && (o.renderOrder || o.material.transparent || Object.prototype.hasOwnProperty.call(o, 'raycast')))) return;
      var k = [o.material.uuid, o.userData.hunt || '', o.castShadow, o.receiveShadow, ombre].join('|');
      (lots[k] = lots[k] || []).push(o);
    })(root);
    Object.keys(lots).forEach(function (k) {
      var l = lots[k]; if (l.length < 2) return;
      var nv = 0, ni = 0; l.forEach(function (o) { var g = o.geometry, c = g.attributes.position.count; nv += c; ni += g.index ? g.index.count : c; });
      var P1 = new Float32Array(nv * 3), N1 = new Float32Array(nv * 3), U1 = new Float32Array(nv * 2), I1 = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), b = 0, q = 0;
      l.forEach(function (o) {
        var g = o.geometry, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, i, c = p.count;
        m4.multiplyMatrices(inv, o.matrixWorld); n3.getNormalMatrix(m4);
        for (i = 0; i < c; i++) {
          v.fromBufferAttribute(p, i).applyMatrix4(m4); P1[(b + i) * 3] = v.x; P1[(b + i) * 3 + 1] = v.y; P1[(b + i) * 3 + 2] = v.z;
          v.fromBufferAttribute(n, i).applyMatrix3(n3).normalize(); N1[(b + i) * 3] = v.x; N1[(b + i) * 3 + 1] = v.y; N1[(b + i) * 3 + 2] = v.z;
          U1[(b + i) * 2] = u.getX(i); U1[(b + i) * 2 + 1] = u.getY(i);
        }
        if (g.index) for (i = 0; i < g.index.count; i++) I1[q++] = b + g.index.getX(i); else for (i = 0; i < c; i++) I1[q++] = b + i;
        b += c;
      });
      var G = new THREE.BufferGeometry(), o0 = l[0], M1;
      G.setAttribute('position', new THREE.BufferAttribute(P1, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N1, 3)); G.setAttribute('uv', new THREE.BufferAttribute(U1, 2)); G.setIndex(new THREE.BufferAttribute(I1, 1));
      M1 = new THREE.Mesh(G, o0.material); M1.castShadow = o0.castShadow; M1.receiveShadow = o0.receiveShadow; M1.renderOrder = o0.renderOrder; M1.userData.hunt = o0.userData.hunt;
      if (o0.renderOrder === 1) M1.raycast = function () {};
      l.forEach(function (o) { o.parent.remove(o); o.geometry.dispose(); });
      root.add(M1);
    });
  }


  // Outils de construction autour d'un groupe racine : partagés par le jeu et la visite 3D (medersa3d.js)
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
    return { M: M, once: once, std: std, canvas: canvas, rng: rng, jitter: jitter, MAT: MAT, add: add, mesh: mesh, box: box, aoFloor: aoFloor, aoWall: aoWall, aoDisc: aoDisc, fusionner: fusionner };
  }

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
    // Décor fixe : les ombres sont recalculées au chargement puis quelques fois par seconde (personnages).
    renderer.shadowMap.autoUpdate = false;
    var frameN = 0, HAUT = new THREE.Vector3(0, 1, 0);
    renderer.domElement.className = 'w3-canvas';
    host.appendChild(renderer.domElement);
    var scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, 1, 0.05, 600);
    camera.rotation.order = 'YXZ';
    scene.add(camera);
    var world = new THREE.Group(), proxies = new THREE.Group();
    scene.add(world); scene.add(proxies);
    // rendu photographique (assets/js/rendu3d.js) : occlusion ambiante, vignettage, reflets du ciel
    var post = T.rendu3d ? T.rendu3d.create(renderer, scene, camera, { scale: touch ? 0.4 : 0.5, samples: touch ? 8 : 12, radius: 0.8, intensity: 1.5 }) : null, envKind = null;
    var raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2(), tmp = new THREE.Vector3();

    var lay = null, curId = null, objs = [], npcs = [], hunt = null, huntMarks = [], candle = null, flame = null;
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

    /* ---------- construction ---------- */

    var OU = outils(world), add = OU.add, mesh = OU.mesh, box = OU.box, aoFloor = OU.aoFloor, aoWall = OU.aoWall, aoDisc = OU.aoDisc;
    function floor(w, d, mat, x, y, z, parent) { var m = mesh(planeGeo(w, d), mat, x, y, z, 0, parent); m.rotation.x = -Math.PI / 2; m.castShadow = false; return m; }
    function ceil(w, d, mat, x, y, z, parent) { var m = mesh(planeGeo(w, d), mat, x, y, z, 0, parent); m.rotation.x = Math.PI / 2; return m; }
    function panel(w, h, mat, x, y, z, ry, parent) { var m = mesh(planeGeo(w, h), mat, x, y + h / 2, z, ry, parent); return m; }
    function archWall(len, h, th, arches, mat, x, y, z, ry, parent) { return mesh(archWallGeo(len, h, th, arches), mat, x, y, z, ry, parent); }
    function door(w, s, x, y, z, ry, parent, lobes) { var m = mesh(normUV(archShapeGeo(w, s, lobes)), MAT.door(), x, y, z, ry, parent); return m; }
    function glow(color, size, x, y, z, op) {
      var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: txGlow(color), transparent: true, opacity: op || 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
      s.scale.set(size, size, 1); s.position.set(x, y, z); s.raycast = function () {};
      return add(s);
    }
    function lamp(x, y, z, intensity, dist) {
      var b = mesh(new THREE.CylinderGeometry(0.11, 0.17, 0.32, 8), MAT.bronze(), x, y + 0.1, z); b.castShadow = false;
      var gl = mesh(new THREE.SphereGeometry(0.08, 10, 8), intensity ? MAT.glass() : MAT.bronze(), x, y - 0.06, z); gl.castShadow = false;
      if (!intensity) return null;
      var l = new THREE.PointLight('#FFC27A', intensity, dist || 8, 2); l.position.set(x, y, z); add(l);
      glow('rgba(255,200,120,1)', 1.3, x, y - 0.06, z, 0.7);
      return l;
    }
    // Toit de tuiles en pente : de (y0 au fond) à (y1 au bord), largeur w, profondeur d.
    function tileRoof(w, d, y0, y1, parent) {
      var g = new THREE.Group(), len = Math.hypot(d, y0 - y1), m = mesh(planeGeo(w, len), MAT.tiles(), 0, (y0 + y1) / 2, d / 2, 0, g);
      m.rotation.x = -Math.PI / 2 + Math.atan2(y0 - y1, d); m.castShadow = true;
      var u = mesh(planeGeo(w, len), MAT.cedarDark(), 0, (y0 + y1) / 2 - 0.04, d / 2, 0, g); u.rotation.x = Math.PI / 2 + Math.atan2(y0 - y1, d);
      return add(g, parent);
    }


    function sky(kind) {
      var s = new THREE.Mesh(new THREE.SphereGeometry(380, 32, 16), new THREE.MeshBasicMaterial({ map: txSky(kind), side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false }));
      s.raycast = function () {}; s.renderOrder = -10; add(s);
      if (kind === 'night') {
        var st = new THREE.Mesh(new THREE.SphereGeometry(370, 32, 16, 0, TAU, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ map: txStars(), side: THREE.BackSide, transparent: true, fog: false, depthWrite: false, toneMapped: false }));
        st.raycast = function () {}; add(st);
        var moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: txGlow('rgba(245,244,225,1)'), fog: false, depthWrite: false, toneMapped: false }));
        moon.scale.set(40, 40, 1); moon.position.set(60, 170, 260); moon.raycast = function () {}; add(moon);
      }
    }
    function preset(kind, o) {
      o = o || {};
      var P0 = {
        day: { hemi: ['#D6E4F2', '#A88C6A', 0.5], sun: ['#FFF1DA', 2.35], exp: 0.98, fog: ['#E2E2DA', 45, 260] },
        interior: { hemi: ['#EADCC3', '#4A3626', 0.42], sun: ['#FFE6C2', 1.4], exp: 1.15 },
        night: { hemi: ['#56627E', '#1E1611', 0.42], sun: ['#BDC9E6', 0.62], exp: 1.3 },
        dark: { hemi: ['#3A4566', '#0E0B09', 0.14], sun: null, exp: 1.2 },
      }[kind];
      envKind = kind;
      renderer.toneMappingExposure = P0.exp;
      scene.fog = P0.fog ? new THREE.Fog(P0.fog[0], P0.fog[1], P0.fog[2]) : null;
      scene.background = new THREE.Color(kind === 'night' || kind === 'dark' ? '#05070C' : '#D8D2C4');
      add(new THREE.HemisphereLight(P0.hemi[0], P0.hemi[1], o.hemiI || P0.hemi[2]));
      if (P0.sun) {
        var sun = new THREE.DirectionalLight(P0.sun[0], o.sunI || P0.sun[1]), c = o.center || [0, 0, 0], p = o.sun || [6, 14, 8], R = o.R || 12;
        sun.position.set(c[0] + p[0], c[1] + p[1], c[2] + p[2]);
        sun.target.position.set(c[0], c[1], c[2]);
        sun.castShadow = true;
        sun.shadow.mapSize.set(touch ? 1024 : 2048, touch ? 1024 : 2048);
        var sc = sun.shadow.camera; sc.left = -R; sc.right = R; sc.top = R; sc.bottom = -R; sc.near = 0.5; sc.far = Math.hypot(p[0], p[1], p[2]) + R * 2;
        sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
        add(sun); add(sun.target);
      }
    }

    /* ---------- lieux ---------- */

    // La médersa telle qu'elle est sur les photos (façades, colonnes, bassin, mihrab, cellules)
    var REEL = T.medersaReelle(OU);

    setTimeout(REEL.precharge, 2500);
    var B = {};

    // La rue et la terrasse : le décor de la visite 3D (assets/js/decor3d.js) ramené à 1341 par tools/visite/jeu.py.
    // Géométrie, lumière et horizon sont téléchargés à la première entrée ; les personnages et les objets du jeu reçoivent
    // le même soleil, le jour capté sur place, et leur ombre est dessinée sur le sol.
    var SOLEIL = [-0.281, 0.743, -0.609], OMBRE = 3;   // direction du soleil de tools/visite/cuire.py ; couche de rendu des ombres portées
    var DECOR = T.decor3d.create(renderer, { tactile: touch, calme: reduceMotion, ombre: true, rayonCiel: 560 }), ciel = DECOR.ciel(), pmrem = null; ciel.visible = false; scene.add(ciel);
    var LIEUX = {
      parvis: { dossier: 'assets/jeu/rue/', horizon: 'assets/jeu/', sondes: { rue: [-9.6, 2.2, 1.5] }, fond: [0.30, 0.30, 0.31] },   // fond : clarté du sol à l'ombre, relevée sur les cartes de lumière
      terrasse: { dossier: 'assets/jeu/terrasse/', horizon: 'assets/jeu/', sondes: { air: [-4.2, 11.2, -2] }, fond: [0.22, 0.30, 0.48] },
    };
    // Personnages (assets/js/gens3d.js) : qui se trouve dans chaque lieu, et où l'on va ensuite (chargé d'avance)
    var GENS = T.gens3d({ renderer: renderer, lire: DECOR.telecharger });
    var PRESENTS = { parvis: ['nour', 'gardien', 'marchand'], cour: ['nour', 'maalem', 'nadhir'], oratoire: ['maitre', 'eleve1', 'eleve2', 'eleve3'], etages: ['nour'], terrasse: ['nour', 'muwaqqit'] };
    var ENSUITE = { parvis: 'cour', cour: 'oratoire', etages: 'terrasse' };
    var YEUX = { nour: 1.65, gardien: 1.70, maalem: 1.61, nadhir: 1.64, muwaqqit: 1.64, marchand: 0.76, maitre: 0.72, eleve1: 0.69, eleve2: 0.74, eleve3: 0.71 };   // hauteur des yeux (m) ; moins de 1 m : assis
    // Télécharge le décor d'un lieu (une seule fois) ; sans effet pour ceux qui sont construits ici.
    function decor(id) {
      var L = LIEUX[id]; if (!L) return Promise.resolve();
      return L.attente || (L.attente = DECOR.lieu(L.dossier, L.horizon, function (k) { L.k = k; avancer(id); }).then(function (g) {
        g.userData.decor.children.forEach(function (m) { if (!m.material.transparent) { m.castShadow = true; m.material.shadowSide = THREE.DoubleSide; } });
        L.solide = DECOR.solide(g.userData.decor); g.visible = false; scene.add(g); L.groupe = g; L.k = 1;
      }, function (e) { L.attente = null; throw e; }));
    }
    // Tout ce qu'il faut pour montrer un lieu : son décor et ses personnages
    function amener(id) {
      return Promise.all([decor(id)].concat((PRESENTS[id] || []).map(function (n) { return GENS.charger(n).then(function () { avancer(id); }); }))).then(function () { if (curId === id && !lay.pret) { peupler(); montrer(); } });
    }
    function avance(id) { var L = LIEUX[id], P0 = PRESENTS[id] || [], g = GENS.avance(P0); return !L ? g : ((L.groupe ? 1 : (L.k || 0) * 0.99) + g) / 2; }
    function avancer(id) { if (curId === id && hooks.progres) hooks.progres(avance(id)); }
    // Lumière reçue en un point : le décor vu à 360° de cet endroit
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
      if (o3.userData.gens) { var F = FORCE[curId] || [1, 1]; GENS.eclairer(o3, t, F[0] * (plus || 1), F[1]); o3.traverse(function (o) { if (o.castShadow) o.layers.enable(OMBRE); }); return; }
      var C = {}; o3.traverse(function (o) { var m = o.material; if (!o.isMesh || !m.isMeshStandardMaterial) return; if (!C[m.uuid]) { C[m.uuid] = m.clone(); C[m.uuid].envMap = t; } o.material = C[m.uuid]; if (o.castShadow) o.layers.enable(OMBRE); });
    }
    // Les personnages du lieu, une fois leurs fichiers reçus, prennent la place qui leur est gardée (voir load)
    function peupler() {
      npcs.forEach(function (n) {
        var I = GENS.fini(n.key); if (!I || n.fig.userData.gens) return;
        var g = GENS.creer(I); g.position.copy(n.fig.position); g.rotation.y = n.fig.rotation.y; world.remove(n.fig); n.fig = g; world.add(g);
      });
      lay.pret = true; if (post) post.refresh();
    }
    // Le lieu courant devient visible : reflets et lumières captés à la première entrée, puis appliqués aux personnages
    var JOURS = {}, FORCE = { cour: [4, 0.8], oratoire: [1.3, 0.8], etages: [1.2, 0.5] };   // dans les lieux construits ici : force de la lumière captée, part gardée de la lumière hémisphérique
    function montrer() {
      var L = LIEUX[curId], J = JOURS[curId] || (JOURS[curId] = {}); Object.keys(LIEUX).forEach(function (k) { if (LIEUX[k].groupe) LIEUX[k].groupe.visible = k === curId; });
      ciel.visible = !!(L && L.groupe); if (post) post.enabled = !L; DECOR.ombre && (DECOR.ombre.uOmK.value = 0);
      if (L && !L.groupe) return;
      if (L) {
        world.visible = false; ciel.position.set(0, 0, 0);
        if (!L.capte) { L.capte = true; DECOR.capturer(scene, L.sondes, Object.keys(L.sondes)[0]); }
        L.groupe.userData.decor.children.forEach(function (m) { var u = m.material.userData; if (u.fond) u.fond.value.set(L.fond[0], L.fond[1], L.fond[2]).divideScalar(u.maxi); });
      } else { npcs.forEach(function (n) { n.fig.visible = false; }); objs.forEach(function (o) { o.marker.visible = false; }); renderer.shadowMap.needsUpdate = true; }
      npcs.forEach(function (n) { if (!J[n.key]) J[n.key] = jour([n.x, n.y + n.tete * 0.72, n.z]); if (n.fig.userData.gens) eclairer(n.fig, J[n.key], lay.force && lay.force[n.key]); });
      if (L) (lay.objets || []).forEach(function (o) { eclairer(o, J.objets || (J.objets = jour([o.position.x, o.position.y + 1.3, o.position.z]))); });
      world.visible = true; if (L) viserOmbres(); refresh();
    }
    // Ombres portées sur le décor : les personnages dessinés vus du soleil (profondeur seule), image que le décor relit (decor3d.js, ombre)
    var vuSoleil = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 24), omRT = new THREE.WebGLRenderTarget(1024, 1024, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), omMat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), omC = new THREE.Color();
    vuSoleil.layers.set(OMBRE); vuSoleil.matrixAutoUpdate = true;
    function auSoleil() { return npcs.filter(function (n) { return n.fig.visible && !n.abri; }).map(function (n) { return n.fig; }).concat(lay.objets || []); }
    function viserOmbres() {
      if (!DECOR.ombre) return;
      var b = new THREE.Box3(), l = auSoleil(), c = new THREE.Vector3(); DECOR.ombre.uOmK.value = l.length ? 1 : 0; if (!l.length) return;
      l.forEach(function (o) { b.expandByPoint(o.position); b.expandByPoint(c.copy(o.position).setY(o.position.y + 1.9)); }); b.getCenter(c);
      var R = b.getSize(tmp).length() / 2 + 0.5; vuSoleil.left = vuSoleil.bottom = -R; vuSoleil.right = vuSoleil.top = R; vuSoleil.updateProjectionMatrix();
      vuSoleil.position.set(c.x + SOLEIL[0] * 12, c.y + SOLEIL[1] * 12, c.z + SOLEIL[2] * 12); vuSoleil.lookAt(c); vuSoleil.updateMatrixWorld();
      DECOR.ombre.uOmM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(vuSoleil.projectionMatrix).multiply(vuSoleil.matrixWorldInverse); DECOR.ombre.uOm.value = omRT.texture;
    }
    function dessinerOmbres() {
      if (!DECOR.ombre || !DECOR.ombre.uOmK.value) return;
      var ca = renderer.getClearAlpha(), bg = scene.background; renderer.getClearColor(omC); renderer.setClearColor(0xffffff, 1); scene.background = null; scene.overrideMaterial = omMat;
      renderer.setRenderTarget(omRT); renderer.clear(); renderer.render(scene, vuSoleil); renderer.setRenderTarget(null);
      scene.overrideMaterial = null; scene.background = bg; renderer.setClearColor(omC, ca);
    }
    // c : centre de la zone où se tiennent les personnages, R : son rayon
    function dehors(c, R) {
      envKind = 'reel'; renderer.toneMappingExposure = expo = 0.62; scene.fog = null; scene.background = null;
      var sun = new THREE.DirectionalLight(new THREE.Color(1, 0.915, 0.77), 5.2 / Math.PI), sc = sun.shadow.camera;
      sun.position.set(c[0] + SOLEIL[0] * 30, c[1] + SOLEIL[1] * 30, c[2] + SOLEIL[2] * 30); sun.target.position.set(c[0], c[1], c[2]); sun.castShadow = true;
      sun.shadow.mapSize.set(touch ? 1024 : 2048, touch ? 1024 : 2048); sc.left = sc.bottom = -R; sc.right = sc.top = R; sc.near = 1; sc.far = 60; sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.02;
      add(sun); add(sun.target);
    }

    // L'œil s'habitue à ce qu'il regarde : lay.regards = ouvertures sombres [axe du plan, position, limites sur les deux autres axes, exposition, distance]
    var expo = 0.62, dirV = new THREE.Vector3();
    function habituer(dt) {
      var c = camera.position, e = 0.62; camera.getWorldDirection(dirV);
      (lay.regards || []).forEach(function (r) {
        var k = r[0], d = (r[1] - c[k]) / dirV[k]; if (!(d > 0) || d > r[7]) return;
        var u = k === 'x' ? 'z' : 'x', w = k === 'y' ? 'z' : 'y', a = c[u] + dirV[u] * d, b = c[w] + dirV[w] * d, q = Math.max(r[2] - a, a - r[3], r[4] - b, b - r[5], 0);   // écart au bord de l'ouverture
        e = Math.max(e, 0.62 + (r[6] - 0.62) * Math.max(0, 1 - q / 0.7) * Math.min(1, 2 * (1 - d / r[7])));
      });
      expo += (e - expo) * Math.min(1, dt * 2.4); renderer.toneMappingExposure = expo;
    }

    // La rue devant la médersa : elle monte vers la Grande Mosquée ; portail, fontaine, échoppe du marchand de dattes.
    B.parvis = function () {
      dehors([-11.2, 0, 2], 9);
      function sol(x, z) { return x > -5.45 ? 0 : x > -6.55 && z > 2.75 && z < 4.35 ? T.decor3d.plan.solRue(z) * Math.max(0, Math.min(1, (-5.45 - x) / 1.1)) : T.decor3d.plan.solPlace(x, z); }
      return {
        sol: sol, v: 2,
        walk: [[-15.42, -19.42, -5.4, 3.62], [-15.42, 3.08, -6.38, 8.37], [-16.82, 3.08, -14.88, 6.62], [-22.82, 1.98, -14.88, 5.52], [-6.97, 2.53, -5.08, 4.57]],   // zones de la visite 3D, élargies de la carrure du joueur
        pass: { portail: [-5.75, 3.05, -5.1, 4.25] },
        block: [{ x: -6.2, z: -0.82, r: 1.13 }, { x: -5.9, z: 1.05, r: 0.33 }, { x: -5.55, z: 6.35, r: 0.28 }],
        spawn: { start: [-10, -12, Math.PI, 0.02], fromCour: [-6.35, 3.65, Math.PI / 2] },
        npc: { nour: [-8.5, 2.7, -2.4, -1.233], gardien: [-5.88, 5.75, -Math.PI / 2, -0.787], marchand: [-16.39, 0.25, Math.PI / 2, -0.974] },
        pente: { nour: [0, 0.142], gardien: [0, 0.150] },   // la rue monte vers la mosquée
        abri: { marchand: 1 }, force: { marchand: 1.4 },   // au fond de l'échoppe : le visage reste lisible
        anchor: {
          mosquee: { p: [-11.5, 3.2, 8.6], r: 6.5, box: [3, 4, 0.8], pied: [-11.2, 5.6] },
          niche: { p: [-5.7, 0.4, -0.82], r: 3.4, box: [0.9, 2.6, 2.2], pied: [-8.1, -0.9] },
          portail: { p: [-5.3, 1.5, 3.65], r: 3.6, box: [0.6, 3.2, 2.2], pied: [-7.4, 3.65] },
          nour: { npc: 'nour' }, gardien: { npc: 'gardien' }, marchand: { npc: 'marchand', r: 3.2, pied: [-14.7, 0.25] },
        },
        regards: [['x', -15.69, -0.67, 1.17, -0.98, 0.95, 1.35, 6], ['x', -5.24, 2.95, 4.35, 0, 2.8, 1.15, 6]],   // échoppe, vestibule
        title: { de: [-12.4, 0.2, -5.6], a: [-10.9, 0.35, -2.6], cible: [-5.6, 1.9, 3.9] },
      };
    };

    // La cour : vraies façades relevées sur les photos, plan de 1921 (J. de La Nézière, fig. 32) ;
    // entrée et escalier à l'angle sud-ouest, salle de prière au nord. À ciel ouvert, comme en 1341.
    B.cour = function () {
      sky('day'); preset('day', { sun: [3.5, 16, 9], R: 12, center: [0, 3, 0], sunI: 1.35, hemiI: 0.62 });
      var CX = 2.6, H = REEL.PLAF, PL = MAT.limeWall();
      REEL.patio(world, { ouest: false });
      REEL.salle(world, -REEL.MURN - 0.6, 0.16);   // au fond, dans la pénombre, comme sur les photos
      var hl = new THREE.PointLight('#FFC27A', 1.1, 7, 2); hl.position.set(0, 3.2, -9.0); add(hl);
      // vestibule (angle sud-ouest) : mur vers la galerie ouest, porte sur la rue, escalier au sud
      box(2.25, H, 0.25, PL, -3.925, 0, 2.83); REEL.murGalerie(2.25, -3.925, 2.7, Math.PI, world); REEL.murGalerie(2.25, -3.925, 2.96, 0, world); REEL.murGalerie(0.25, -2.795, 2.83, Math.PI / 2, world);
      box(0.3, H, 4.2, PL, -5.2, 0, 4.85); door(1.3, 2.3, -5.04, 0, 3.65, Math.PI / 2);
      box(0.45, H, 0.25, PL, -4.825, 0, 4.55); box(0.6, H, 0.25, PL, -3.1, 0, 4.55); box(1.2, H - 2.4, 0.25, PL, -4.0, 2.4, 4.55);
      box(0.12, H, 2.2, PL, -4.66, 0, 5.7); box(0.12, H, 2.2, PL, -3.34, 0, 5.7); box(1.4, H, 0.12, PL, -4.0, 0, 6.8);
      for (var i = 0; i < 7; i++) box(1.2, 0.2, 0.3, MAT.terracotta(), -4.0, i * 0.2, 4.85 + i * 0.28);
      box(0.12, H, 2.25, PL, -2.86, 0, 5.69); REEL.murGalerie(2.25, -2.795, 5.69, Math.PI / 2, world);
      var sl = new THREE.PointLight('#FFC27A', 0.5, 4, 2); sl.position.set(-4.0, 2.6, 5.4); add(sl);
      // plaque de fondation, galerie nord-ouest
      var pq = panel(0.92, 0.66, MAT.plaque(), -CX - 2.405, 1.75, -3.4, Math.PI / 2); pq.castShadow = false;
      box(0.05, 0.78, 1.04, REEL.mat.stuc(), -CX - 2.44, 1.69, -3.4);
      // établi du maâlem, dans la galerie est
      box(0.55, 0.75, 1.0, MAT.cedar(), CX + 1.55, 0, 1.95);
      [[CX + 1.5, 0.77, 1.7], [CX + 1.62, 0.77, 2.0], [CX + 1.45, 0.77, 2.22]].forEach(function (p) { var t = box(0.16, 0.02, 0.16, REEL.lambris(), p[0], p[1], p[2]); t.rotation.y = p[2]; });
      var water = MAT.water(), piers = [];
      [-1, 1].forEach(function (s) {
        [-1.29, 1.29, -2.8, 2.8].forEach(function (z) { piers.push({ x: s * CX, z: z, r: 0.3 }); });
        [-1, 1].forEach(function (q) { piers.push({ x: s * 1.29, z: q * 4.37, r: 0.3 }, { x: s * 2.54, z: q * 4.3, r: 0.42 }); });
      });
      return {
        walk: [[-5.05, -4.6, 5.05, 4.6], [-5.05, -5.95, 5.05, -4.0], [-2.7, 4.0, 5.05, 6.85], [-0.85, -6.75, 0.85, -5.4], [-5.6, 3.15, -4.4, 4.15], [-4.6, 4.1, -3.4, 5.0]],
        pass: { oratoire: [-0.85, -6.75, 0.85, -6.25], sortie: [-5.55, 3.2, -5.15, 4.1], escalier: [-4.6, 4.6, -3.4, 5.0] },
        block: [{ x: 0, z: 0, r: 0.85 }, [-5.05, 2.68, -2.8, 2.98], [CX + 1.25, 1.4, CX + 1.85, 2.5]].concat(piers),
        spawn: { fromParvis: [-4.6, 3.65, -Math.PI / 2], fromOratoire: [0, -5.3, Math.PI], fromEtages: [-4.0, 4.0, 0] },
        npc: { nour: [-1.5, 2.4, 0.6], maalem: [CX + 1.55, 1.15, -Math.PI / 2], nadhir: [-CX - 1.3, -0.6, Math.PI / 2] },
        anchor: {
          sortie: { p: [-5.0, 1.2, 3.65], r: 2.6, box: [0.4, 2.4, 1.4] },
          plaque: { p: [-CX - 2.35, 2.05, -3.4], r: 2.8, box: [0.3, 0.9, 1.1] },
          oratoire: { p: [0, 1.8, -6.1], r: 3.2, box: [1.9, 3.4, 0.8] },
          escalier: { p: [-4.0, 1.3, 4.7], r: 2.6, box: [1.2, 2.4, 0.6] },
          nour: { npc: 'nour' }, maalem: { npc: 'maalem' }, nadhir: { npc: 'nadhir' },
        },
        // les quatre arts, tous visibles depuis le sud du patio, face au nord
        huntPos: { zellige: [1.29, 1.1, -4.15], stuc: [-1.9, 4.3, -4.1], cedre: [0.95, 5.85, -4.05], vasque: [0, 0.35, 0] },
        huntView: [0, 3.2, 0, 0.24],
        tick: function (t) { water.bumpMap.offset.set(t * 0.03, t * 0.02); },
        sound: 'fontaine',
      };
    };

    // La salle de prière : la vraie paroi du mihrab (photo), trois nefs séparées par des arcs, travée
    // centrale haute ; le maître et sa halqa. Par la porte, on voit la cour.
    B.oratoire = function () {
      sky('day'); preset('interior', { sun: [1.5, 9, 10], R: 9, center: [0, 0, -2.5], hemiI: 0.62 });
      var D = 4.8, HX = 2.2, HW = 4.25;
      REEL.salle(world, 0.1);
      REEL.patio(world, {}).group.position.z = REEL.MURN + 0.7;
      var ml = new THREE.PointLight('#FFC27A', 0.7, 4, 2); ml.position.set(0, 2.2, -D + 0.5); add(ml);
      var ll = new THREE.PointLight('#FFE3C2', 1.35, 12, 2); ll.position.set(0, 3.0, -2.35); add(ll);
      glow('rgba(255,205,130,1)', 1.7, 0, 3.55, -2.35, 0.5);
      // nattes de jonc de la halqa, tapis du maître
      var nt = floor(3.9, 3.1, MAT.carpet(), 0, 0.014, -2.45); nt.receiveShadow = true;
      box(1.4, 0.03, 1.0, M('tapisMaitre', function () { return std({ map: MAT.carpet().map, color: '#84493E', roughness: 1 }); }), 0, 0.02, -3.6);
      return {
        walk: [[-HW, -D + 0.3, HW, 0.1], [-0.85, -0.6, 0.85, 1.0]],
        pass: { sortie: [-0.85, 0.45, 0.85, 1.0] },
        block: [{ x: 0, z: -3.6, r: 0.75 }, { x: -1.2, z: -2.0, r: 0.5 }, { x: 0, z: -1.65, r: 0.5 }, { x: 1.2, z: -2.0, r: 0.5 }].concat([].concat.apply([], [-1, 1].map(function (s) {
          var a = s * (HX + 0.2); return [[a - 0.22, -D, a + 0.22, -D + 0.5], [a - 0.22, -2.72, a + 0.22, -1.98], [a - 0.22, -0.36, a + 0.22, 0.1]];   // piles des arcades
        }))),
        spawn: { fromCour: [0, -0.4, 0] },
        npc: { maitre: [0, -3.6, 0], eleve1: [-1.2, -2.0, Math.PI - 0.35], eleve2: [0, -1.65, Math.PI], eleve3: [1.2, -2.0, Math.PI + 0.35] },
        anchor: {
          sortie: { p: [0, 1.6, 0.4], r: 2.6, box: [1.9, 3.4, 0.6] },
          mihrab: { p: [0, 1.9, -D - 0.1], r: 4.4, box: [1.4, 3, 0.8] },
          maitre: { npc: 'maitre', r: 3.2 },
          eleves: { p: [0, 0.48, -1.85], r: 2.8, box: [3, 0.95, 1] },
        },
      };
    };

    // Les étages, la nuit : la galerie de bois des cellules, d'après les photos — murs d'enduit ocre, portes
    // lobées à cadre de stuc, garde-corps à balustres chantournés, puits de lumière étroit et mur aveugle en face.
    B.etages = function () {
      sky('night'); preset('night', { sun: [3, 12, 10], R: 9, center: [0, 0, 0] });
      var BOIS = M('boisGris', function () { return surf(txCedar('bg', '#7F6E5A', 24), { bumpScale: 0.004, roughness: 0.9 }); }), OC = M('enduitOcre', function () { return surf(txLimeWall('ocreNuit', '#CFAB74', 147), { bumpScale: 0.005 }); });
      floor(11.4, 2.4, BOIS, 0, 0, 0);
      ceil(11.4, 2.7, MAT.cedarDark(), 0, 3.0, 0.1);
      for (var b = 0; b < 26; b++) box(0.1, 0.14, 2.7, MAT.cedarDark(), -5.5 + b * 0.44, 2.86, 0.1);
      // mur des cellules, percé de cinq portes
      var DX = [-5, -2.5, 0, 2.5, 5], pts = [[-5.7, 0]];
      DX.forEach(function (x) { pts = pts.concat(REEL.sym(x, REEL.BAIE)); }); pts.push([5.7, 0], [5.7, 3], [-5.7, 3]);
      REEL.plaque(pts, -1.2, OC, [0, 0, 1, 1], world); DX.forEach(function (x) { REEL.tranche(REEL.sym(x, REEL.BAIE), -1.2, -1.55, REEL.mat.stuc(), world); REEL.porteCellule(world, x, -1.2, x === 2.5); });
      aoFloor(11.4, 0.7, 0, 0.002, -1.2, 0, null, 0.45);
      // cellule d’Idriss, porte ouverte et éclairée
      box(2.4, 0.02, 2.2, MAT.terracotta(), 2.5, 0, -2.7);
      box(2.4, 2.8, 0.2, MAT.rough(), 2.5, 0, -3.9); box(0.2, 2.8, 2.4, MAT.rough(), 1.3, 0, -2.75); box(0.2, 2.8, 2.4, MAT.rough(), 3.7, 0, -2.75);
      ceil(2.4, 2.4, MAT.cedarDark(), 2.5, 2.7, -2.75);
      var cl = new THREE.PointLight('#FFB25E', 1.3, 5, 2); cl.position.set(2.5, 0.9, -2.9); add(cl);
      glow('rgba(255,180,90,1)', 1.4, 2.5, 1.0, -2.2, 0.55);
      // garde-corps à balustres, poteaux à chapeaux, sablière, abouts de solives et égout de tuiles
      REEL.gardecorps(11.4, 0, 1.2, 0, world, BOIS);
      [-5.1, -2.55, 0, 2.55, 5.1].forEach(function (x) { box(0.15, 2.5, 0.15, BOIS, x, 0, 1.2); box(0.62, 0.12, 0.15, BOIS, x, 2.42, 1.2); box(0.38, 0.1, 0.15, BOIS, x, 2.33, 1.2); });
      box(11.4, 0.2, 0.17, BOIS, 0, 2.54, 1.2); box(11.4, 0.16, 0.12, BOIS, 0, -0.18, 1.22);
      for (var j = 0; j < 38; j++) { box(0.1, 0.13, 0.32, MAT.cedarDark(), -5.55 + j * 0.3, 2.74, 1.38); box(0.1, 0.13, 0.4, MAT.cedarDark(), -5.55 + j * 0.3, -0.32, 1.25); }
      var rf = new THREE.Group(); rf.position.set(0, 0, 0.6); add(rf); tileRoof(12, 1.25, 3.45, 2.95, rf);
      // puits de lumière : mur aveugle d’en face, petites fenêtres carrées (l’une est éclairée), sol en contrebas
      var MB = MAT.houseB(), zf = 4.1; box(12.4, 9.6, 0.4, MB, 0, -4.5, zf + 0.2); box(0.3, 9.6, 3.2, OC, -6.05, -4.5, 2.75); box(0.3, 9.6, 3.2, OC, 6.05, -4.5, 2.75);
      [[-3.3, 1.15, 0], [1.4, 0.95, 1], [4.4, -1.9, 0], [-1.0, -2.1, 1]].forEach(function (f) {
        var fe = panel(0.42, 0.56, f[2] ? std({ color: '#FFB25E', emissive: '#E8902E', emissiveIntensity: 0.85 }) : MAT.dark(), f[0], f[1], zf - 0.005, Math.PI); fe.castShadow = false; box(0.66, 0.06, 0.08, BOIS, f[0], f[1] + 0.58, zf - 0.02);
        if (f[2]) glow('rgba(255,180,90,1)', 1.1, f[0], f[1] + 0.3, zf - 0.15, 0.4);
      });
      var oc = new THREE.PointLight('#FFB466', 0.8, 5, 2); oc.position.set(1.4, 1.25, zf - 0.6); add(oc);
      floor(12.4, 3.2, REEL.damier(), 0, -4.5, 2.7); box(12, 4.2, 0.3, OC, 0, -4.5, 1.05);
      // bouts de galerie : escalier (ouest), échelle vers le toit (est)
      archWall(2.4, 3.0, 0.4, [{ x: 0, w: 1.1, s: 1.9 }], OC, -5.75, 0, 0, Math.PI / 2);
      for (var i = 0; i < 5; i++) box(1.0, 0.2, 0.3, MAT.terracotta(), -6.2 - i * 0.3, -0.2 - i * 0.2, 0);
      box(0.3, 3.0, 2.4, OC, 5.85, 0, 0);
      for (var r = 0; r < 7; r++) box(0.06, 0.06, 0.7, MAT.cedar(), 5.6, 0.3 + r * 0.4, 0.2);
      box(0.07, 3.0, 0.07, MAT.cedar(), 5.6, 0, -0.15); box(0.07, 3.0, 0.07, MAT.cedar(), 5.6, 0, 0.55);
      var hatch = mesh(planeGeo(1.0, 0.8), std({ color: '#7F96C8', emissive: '#41507A', emissiveIntensity: 0.6 }), 5.3, 2.84, 0.2); hatch.rotation.x = Math.PI / 2; hatch.castShadow = false;
      glow('rgba(170,190,255,1)', 1.8, 5.3, 2.7, 0.2, 0.35);
      lamp(1.4, 2.35, -0.95, 1.0, 5);
      lamp(-3.8, 2.35, -0.95, 0.9, 5);
      return {
        walk: [[-5.3, -0.95, 5.35, 0.95]],
        pass: { descendre: [-5.5, -0.7, -4.95, 0.7], echelle: [4.95, -0.7, 5.5, 0.7], cellule: [2.1, -1, 2.9, -0.68] },
        block: [],
        spawn: { fromCour: [-4.7, 0, -Math.PI / 2], fromTerrasse: [4.7, 0.1, Math.PI / 2], fromCellule: [2.5, -0.55, Math.PI] },
        npc: { nour: [1.75, 0.5, -2.6] },
        anchor: {
          descendre: { p: [-5.55, 1.2, 0], r: 2.0, box: [0.5, 2.2, 1.2] },
          porte: { p: [-2.5, 1.2, -1.15], r: 2.0, box: [1.0, 1.9, 0.3] },
          cellule: { p: [2.5, 1.1, -1.25], r: 2.1, box: [1.0, 1.9, 0.6] },
          echelle: { p: [5.5, 1.6, 0.2], r: 2.0, box: [0.5, 2.8, 1.0] },
          nour: { npc: 'nour' },
        },
        sound: 'nuit',
      };
    };

    // Une cellule de talib, la nuit : seule la bougie éclaire.
    B.cellule = function () {
      preset('dark');
      floor(2.6, 2.4, MAT.terracotta(), 0, 0, 0);
      ceil(2.6, 2.4, MAT.cedarDark(), 0, 2.7, 0);
      for (var b = 0; b < 3; b++) box(2.6, 0.14, 0.16, MAT.cedarDark(), 0, 2.56, -0.8 + b * 0.8);
      archWall(2.6, 2.7, 0.3, [{ x: 0.6, w: 0.9, s: 1.55, sill: 0.85 }], MAT.rough(), 0, 0, -1.35);
      box(0.9, 0.12, 0.3, MAT.cedarDark(), 0.6, 0.85, -1.36);
      box(1.0, 1.75, 0.06, MAT.rough(), 0.6, 0.8, -1.54);
      [['#7E2C22', 0.32], ['#1F5E47', 0.26], ['#C99A3B', 0.3], ['#3A2A1F', 0.24]].forEach(function (bk, i) { box(0.06, bk[1], 0.2, std({ color: bk[0], roughness: 0.85 }), 0.35 + i * 0.09, 0.97, -1.45); });
      box(0.3, 2.7, 2.4, MAT.rough(), -1.45, 0, 0); box(0.3, 2.7, 2.4, MAT.rough(), 1.45, 0, 0);
      archWall(2.6, 2.7, 0.3, [{ x: 0, w: 0.9, s: 1.55 }], MAT.rough(), 0, 0, 1.35);
      box(0.9, 2, 0.1, std({ color: '#0B0E18', roughness: 1 }), 0, 0, 1.75);
      var moon = new THREE.PointLight('#8FA2D2', 0.45, 3.2, 2); moon.position.set(0, 1.5, 1.55); add(moon);   // clair de lune par la porte
      aoFloor(2.6, 0.5, 0, 0.001, -1.2, 0, null, 0.5); aoFloor(2.4, 0.5, -1.3, 0.001, 0, Math.PI / 2, null, 0.5); aoFloor(2.4, 0.5, 1.3, 0.001, 0, -Math.PI / 2, null, 0.5);
      // natte, couverture, coussin
      var mat = mesh(planeGeo(0.8, 1.9), std({ map: retile(txBejmat().map, [0.3, 0.3]), color: '#D8C08A', roughness: 1 }), -0.85, 0.015, 0.05); mat.rotation.x = -Math.PI / 2; mat.castShadow = false;
      box(0.75, 0.1, 0.5, cloth('#7A5C3E'), -0.85, 0.02, -0.55);
      box(0.5, 0.12, 0.25, cloth('#E8DCC4'), -0.85, 0.02, -0.82);
      // écritoire : table basse, encrier, calame, feuille
      box(0.9, 0.05, 0.5, MAT.cedar(), 0.6, 0.34, -0.75);
      [[0.2, -0.55], [1.0, -0.55], [0.2, -0.95], [1.0, -0.95]].forEach(function (p) { box(0.05, 0.34, 0.05, MAT.cedarDark(), p[0], 0, p[1]); });
      var ink = mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.07, 12), MAT.iron(), 0.95, 0.425, -0.68); ink.castShadow = true;
      var pen = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.26, 6), MAT.cedar(), 0.7, 0.41, -0.6); pen.rotation.z = Math.PI / 2; pen.rotation.y = 0.4;
      var sheet = mesh(planeGeo(0.3, 0.38), MAT.paper(), 0.55, 0.392, -0.78); sheet.rotation.x = -Math.PI / 2;
      // coffre
      box(0.7, 0.42, 0.42, MAT.cedarDark(), 0.95, 0, 0.75);
      // le feuillet glissé sous la natte (apparaît quand la natte est examinée)
      var leaf = mesh(planeGeo(0.2, 0.26), MAT.paper(), -0.5, 0.022, 0.72); leaf.rotation.x = -Math.PI / 2; leaf.rotation.z = 0.5; leaf.userData.only = 'feuillet';
      return {
        walk: [[-1.05, -0.95, 1.05, 1.15]],
        pass: { sortie: [-0.45, 0.88, 0.45, 1.2] },
        block: [[0.1, -1.05, 1.1, -0.45], [0.55, 0.5, 1.35, 1.0]],
        spawn: { fromEtages: [0.15, 0.9, 0.45, -0.5] },
        anchor: {
          natte: { p: [-0.85, 0.15, 0.05], r: 1.9, box: [0.8, 0.3, 1.9] },
          ecritoire: { p: [0.6, 0.45, -0.75], r: 1.9, box: [0.95, 0.5, 0.55] },
          feuillet: { p: [-0.5, 0.06, 0.72], r: 1.9, box: [0.35, 0.15, 0.35], mesh: leaf },
          sortie: { p: [0, 1.0, 1.3], r: 1.5, box: [0.9, 1.6, 0.3] },
        },
        dark: true,
        sound: 'nuit',
      };
    };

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
      var G = new THREE.Group(), A = new THREE.Group(), R = 0.18, K = R * 0.8, E = K / 1.526, tx = txTympan(), laiton = std({ color: '#E6BE6C', metalness: 0.86, roughness: 0.3 }), tympan = std({ map: tx.map, bumpMap: tx.bump, bumpScale: 0.0016, metalness: 0.5, roughness: 0.46 }), bois = MAT.cedarDark(), i;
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
      box(0.026, 0.026, 0.17, bois, 0, 1.688, 0.055, 0, G); mesh(new THREE.TorusGeometry(0.012, 0.0028, 6, 18), MAT.iron(), 0, 1.68, 0.1, Math.PI / 2, G);
      return G;
    }

    // La terrasse, au-dessus de la cour ouverte : minaret voisin, toits de Salé, Bou Regreg, Rabat et la tour Hassan inachevée.
    B.terrasse = function () {
      var Y = 9.15; dehors([5.6, Y, -4.4], 6);
      var ag = astrolabe(); ag.position.set(6.55, Y, -5.78); ag.rotation.y = -0.45; add(ag); aoDisc(0.3, 6.55, Y + 0.002, -5.78, null, 0.35);
      return {
        sol: function () { return Y; }, v: 2, objets: [ag],
        walk: [[-3.9, 3.33, -2.7, 4.88], [-4.82, -6.32, -2.9, 3.94], [-4.82, -6.32, 7.12, -4.9], [4.63, -6.32, 7.12, 6.37], [-2.57, 5.63, 7.12, 6.37], [-2.57, 4.73, 2.97, 6.37]],
        pass: { trappe: [-3.68, 4.05, -2.92, 4.66] },
        // les trois repères du paysage : minaret voisin, le fleuve, la tour Hassan sur l'autre rive
        huntPos: { minaret: [-49.4, 19.2, 23.6], regreg: [386, 1.2, -110], rabat: [262, 17, -302] },
        huntSize: 30, huntSizes: { minaret: 4 },
        huntView: [6.3, -4.95, -0.98, 0.0],
        block: [{ x: 6.55, z: -5.78, r: 0.32 }, { x: 6.6, z: -2.95, r: 0.42 }, { x: 6.62, z: -0.75, r: 0.3 }, [5.95, 3.3, 6.9, 5.0], { x: 6.62, z: 1.55, r: 0.28 }, { x: 6.72, z: 2.13, r: 0.22 }, { x: -4.42, z: -5.92, r: 0.26 }],
        spawn: { fromEtages: [-3.9, 3.2, -0.9, -0.1] },
        npc: { nour: [6.5, -4.15, -2.1, Y + 0.012], muwaqqit: [5.28, -1.85, 0.9, Y] },
        anchor: {
          trappe: { p: [-3.28, Y + 1.1, 3.98], r: 2.2, box: [0.9, 2.0, 0.5] },
          astrolabe: { p: [6.55, Y + 1.35, -5.78], r: 2.4, box: [0.6, 1.7, 0.6] },
          nour: { npc: 'nour' }, muwaqqit: { npc: 'muwaqqit' },
        },
        regards: [['y', 8.2, -2.3, 2.3, -4.1, 4.1, 0.82, 12]],   // la cour, en contrebas
        sound: 'vent',
      };
    };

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
    function clear() {
      npcs.forEach(function (n) { if (n.fig.userData.gens) { world.remove(n.fig); GENS.liberer(n.fig); } }); interlocuteur = null;
      disposeTree(world); disposeTree(proxies);
      while (world.children.length) world.remove(world.children[0]);
      while (proxies.children.length) proxies.remove(proxies.children[0]);
      objs = []; npcs = []; huntMarks = []; hunt = null; focus = hover = null; walkTo = approachO = null;
      if (candle) { camera.remove(candle); camera.remove(flame); candle = flame = null; }
      ring = null; hintS = null;
    }

    function sparkSprite(size) {
      var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: txSpark(), transparent: true, depthTest: false, depthWrite: false }));
      s.scale.set(size, size, 1); s.renderOrder = 10; s.raycast = function () {};
      if (post) post.overlay(s);   // repère net, dessiné après l'occlusion
      return s;
    }

    function load(id, ctx) {
      clear();
      curId = id;
      lay = B[id]();
      lay.id = id;
      if (!LIEUX[id]) fusionner(world);
      // reflets du ciel dehors ; à l'intérieur et la nuit, pas de reflets
      if (T.rendu3d) T.rendu3d.environment(renderer, scene, envKind === 'day' ? txSky(envKind) : null, 0.55);
      if (post) post.refresh();
      var npcDefs = {};
      (ctx && ctx.npcs || []).forEach(function (n) { npcDefs[n.who] = n; });
      // personnages : leur place est réservée ; ils y apparaissent dès que leurs fichiers sont reçus (peupler)
      Object.keys(lay.npc || {}).forEach(function (k) {
        var who = k.replace(/\d+$/, ''), p = lay.npc[k], y = p[3] || 0, fig = new THREE.Group(), assis = YEUX[k] < 1, a = p[2] || 0;
        fig.position.set(p[0], y, p[1]); fig.rotation.y = a; world.add(fig);
        npcs.push({ key: k, who: who, fig: fig, tete: YEUX[k], pied: aoDisc(assis ? 0.92 : LIEUX[id] ? 0.27 : 0.62, p[0], y + (assis ? k === 'maitre' ? 0.034 : 0.014 : 0.002), p[1], null, LIEUX[id] ? 0.42 : 0.8), x: p[0], y: y, z: p[1], abri: !!(lay.abri && lay.abri[k]), pente: lay.pente && lay.pente[k] || null, yaw0: a, cap: a, vit: 0, def: npcDefs[who] || null, seated: assis });
        if (npcs[npcs.length - 1].pente) npcs[npcs.length - 1].pied.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(-lay.pente[k][0], 1, -lay.pente[k][1]).normalize());
      });
      // objets du jeu
      (ctx && ctx.objects || []).forEach(function (def) {
        var a = lay.anchor && lay.anchor[def.id];
        if (!a) return;
        var o = { def: def, r: a.r || 2.6, npc: null, mesh: a.mesh || null, pied: a.pied || null };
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
        o.marker = sparkSprite(0.42); o.marker.position.set(o.pos.x, o.top, o.pos.z); world.add(o.marker);
        objs.push(o);
      });
      if (lay.dark) {
        candle = new THREE.PointLight('#FFD3A2', 1.7, 4.5, 2); candle.position.set(0.22, -0.2, -0.35); camera.add(candle);
        flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: txGlow('rgba(255,190,100,1)'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false }));
        flame.scale.set(0.09, 0.14, 1); flame.position.set(0.26, -0.22, -0.55); flame.renderOrder = 20; camera.add(flame);
      }
      world.traverse(function (n) { if (n.isMesh && n.userData.only) n.visible = false; });
      renderer.shadowMap.needsUpdate = true;
      spawn('');
      refresh();
      montrer(); if (avance(id) === 1) { peupler(); montrer(); }
      amener(id).then(function () { if (curId === id && ENSUITE[id]) return amener(ENSUITE[id]); }).catch(function () { /* signalé par pret() ; le lieu suivant sera redemandé en y entrant */ });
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
    function checkPass() {
      var k = passAt(P.x, P.z);
      if (k && k !== passIn) {
        passIn = k;
        var o = objs.filter(function (x) { return x.def.id === k && x.on; })[0];
        if (o) { keys = {}; walkTo = approachO = null; hooks.interact(o.def); }
      } else if (!k) passIn = null;
    }
    function spawn(name) {
      var s = (lay.spawn && (lay.spawn[name] || lay.spawn[Object.keys(lay.spawn)[0]])) || [0, 0, 0];
      P.x = s[0]; P.z = s[1]; P.yaw = s[2]; P.pitch = s[3] != null ? s[3] : -0.04; P.y = sol(P.x, P.z);
      walkTo = approachO = null;
      passIn = passAt(P.x, P.z);
    }

    function refresh() {
      npcs.forEach(function (n) { n.fig.visible = n.def && n.def.show ? !!n.def.show() : true; if (n.pied) n.pied.visible = n.fig.visible; });
      objs.forEach(function (o) {
        var on = (!o.def.show || o.def.show()) && (!o.npc || o.npc.fig.visible);
        o.on = on;
        o.marker.visible = on && !!(o.def.quest && o.def.quest());
        if (o.mesh) o.mesh.visible = on;
      });
      renderer.shadowMap.needsUpdate = true;
      if (focus && !focus.on) focus = null;
    }

    /* ---------- déplacements ---------- */

    function insideWalk(x, z, m) {
      var r = lay.walk;
      for (var i = 0; i < r.length; i++) if (x >= r[i][0] + m && x <= r[i][2] - m && z >= r[i][1] + m && z <= r[i][3] - m) return true;
      return false;
    }
    function free(x, z) {
      var m = 0.22;
      if (!insideWalk(x, z, m) || (lay.sol && Math.abs(sol(x, z) - sol(P.x, P.z)) > 0.5)) return false;
      var b = lay.block || [];
      for (var i = 0; i < b.length; i++) {
        var o = b[i];
        if (o.r) { if (Math.hypot(x - o.x, z - o.z) < o.r + m) return false; }
        else if (x > o[0] - m && x < o[2] + m && z > o[1] - m && z < o[3] + m) return false;
      }
      for (i = 0; i < npcs.length; i++) { var n = npcs[i]; if (n.fig.visible && Math.hypot(x - n.x, z - n.z) < (n.seated ? 0.55 : 0.4) + m) return false; }
      return true;
    }
    function angDiff(a, b) { var d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }
    function distTo(o) { return Math.hypot(o.pos.x - P.x, o.pos.z - P.z); }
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
      } else if (walkTo) {
        var dx = walkTo.x - P.x, dz = walkTo.z - P.z, d = Math.hypot(dx, dz);
        if (d < 0.1 || (approachO && distTo(approachO) <= Math.min(approachO.r * 0.6, 1.5))) { if (approachO) arrive(); else walkTo = null; }
        else { vx = dx / d * sp; vz = dz / d * sp; P.yaw += angDiff(P.yaw, Math.atan2(-dx, -dz)) * Math.min(1, dt * 5); }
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
        if (!moved && walkTo) { stuck += dt; if (stuck > 0.5) { if (approachO && distTo(approachO) <= approachO.r + 0.6) arrive(); else { walkTo = approachO = null; } } }
        else stuck = 0;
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
      var L = LIEUX[curId], hits = raycaster.intersectObjects(objectsOnly ? [proxies] : L ? [proxies, L.solide].filter(Boolean) : [proxies, world], true);
      for (var i = 0; i < hits.length; i++) {
        var h = hits[i], o = h.object;
        if (o.userData.huntProxy) { if (objectsOnly) continue; return { hunt: o.userData.huntProxy, point: h.point }; }
        if (o.userData.obj) { if (o.userData.obj.on) return { obj: o.userData.obj, point: h.point }; continue; }
        if (objectsOnly) continue;
        if (o.isSprite || o.userData.skip) continue;
        var hn = null, n = o;
        while (n && !hn) { hn = n.userData && n.userData.hunt; n = n.parent; }
        return { mesh: o, hunt: hn, point: h.point, normal: h.face ? h.face.normal.clone().transformDirection(o.matrixWorld) : null };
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
      // sur la rue en pente, un clic sur le devant d'une marche vaut un clic sur le sol
      if (h.normal && (h.normal.y > 0.6 || LIEUX[curId]) && insideWalk(h.point.x, h.point.z, 0.22) && Math.abs(h.point.y - sol(h.point.x, h.point.z)) < 0.35) {
        walkTo = { x: h.point.x, z: h.point.z }; approachO = null; stuck = 0;
        showRing(h.point);
      }
    }
    function showRing(p) {
      if (!ring) {
        ring = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.22, 32), new THREE.MeshBasicMaterial({ color: '#F2C46A', transparent: true, opacity: 0.9, depthWrite: false }));
        ring.rotation.x = -Math.PI / 2; ring.raycast = function () {}; world.add(ring); if (post) post.overlay(ring);
      }
      ring.position.set(p.x, p.y + 0.02, p.z); ringT = 1; ring.visible = true;
    }

    function updateFocus() {
      var best = null, bs = 1e9, fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
      objs.forEach(function (o) {
        if (!o.on) return;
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
      if (promptEl._html !== html) { promptEl.innerHTML = html; promptEl._html = html; }
      promptEl.classList.toggle('far', !near);
      promptEl.hidden = false;
      promptEl.style.left = Math.max(110, Math.min(r.width - 110, (tmp.x + 1) / 2 * r.width)) + 'px';
      promptEl.style.top = Math.max(80, (1 - tmp.y) / 2 * r.height) + 'px';
    }

    /* ---------- chasse aux quatre arts ---------- */

    function setHunt(h) {
      huntMarks.forEach(function (m) { (m.parent || world).remove(m); if (m.material) m.material.dispose(); if (m.geometry) m.geometry.dispose(); });
      huntMarks = [];
      hunt = h && h.left ? h : null;
      if (!h || !lay || !lay.huntPos) return;
      // une étincelle dorée (cliquable) sur chaque art encore à trouver
      (h.left || []).forEach(function (id) {
        var p = lay.huntPos[id]; if (!p) return;
        var sz = (lay.huntSizes && lay.huntSizes[id]) || lay.huntSize || 0.55;
        var sp = sparkSprite(sz); sp.position.set(p[0], p[1], p[2]); sp.userData.huntSpark = sz; world.add(sp); huntMarks.push(sp);
        var px = new THREE.Mesh(new THREE.SphereGeometry(sz, 10, 8), new THREE.MeshBasicMaterial());
        px.visible = false; px.userData.huntProxy = id; px.position.copy(sp.position); proxies.add(px); huntMarks.push(px);
      });
      (h.found || []).forEach(function (id) {
        var p = lay.huntPos[id]; if (!p) return;
        var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: txCheck(), transparent: true, depthTest: false }));
        var cs = ((lay.huntSizes && lay.huntSizes[id]) || lay.huntSize || 0.55) * 0.6; s.scale.set(cs, cs, 1); s.position.set(p[0], p[1], p[2]); s.renderOrder = 11; s.raycast = function () {};
        if (post) post.overlay(s);
        world.add(s); huntMarks.push(s);
      });
    }
    var hintS = null, hintT = 0;
    function hint(id) {
      var p = lay && lay.huntPos && lay.huntPos[id]; if (!p) return;
      // on revient au centre de la cour, d'où les quatre arts sont visibles
      if (lay.huntView && Math.hypot(P.x - lay.huntView[0], P.z - lay.huntView[1]) > 1.2) { P.x = lay.huntView[0]; P.z = lay.huntView[1]; walkTo = approachO = null; }
      if (!hintS) { hintS = sparkSprite(0.9); world.add(hintS); }
      if (hintS.parent !== world) world.add(hintS);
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
      npcs.forEach(function (n) { if (n.fig.visible) animer(n, t, dt); });
      objs.forEach(function (o) { if (o.marker.visible) o.marker.position.y = o.top + Math.sin(t * 2.4) * 0.06; });
      huntMarks.forEach(function (m) { if (m.userData.huntSpark) { var k = m.userData.huntSpark * (0.9 + Math.sin(t * 4) * 0.15); m.scale.set(k, k, 1); } });
      if (hintS && hintS.visible) { hintT -= dt; var sc = 0.7 + Math.sin(t * 8) * 0.2; hintS.scale.set(sc, sc, 1); if (hintT <= 0) hintS.visible = false; }
      if (ring && ring.visible) { ringT -= dt * 1.5; ring.material.opacity = Math.max(0, ringT); if (ringT <= 0) ring.visible = false; }
      if (candle) { var fl = 0.9 + Math.random() * 0.18; candle.intensity = 1.6 * fl; flame.scale.set(0.085 * fl, 0.13 * fl, 1); }
      if (lay.tick) lay.tick(t, dt);
      var L = LIEUX[curId], maj = ++frameN % 6 === 0;
      if (L) { if (!L.groupe) return; ciel.position.copy(camera.position); DECOR.uCam.value.copy(camera.position); DECOR.uT.value = t; if (!show) habituer(dt); }
      if (maj) renderer.shadowMap.needsUpdate = true;
      renderer.render(scene, camera);
      if (L && maj) dessinerOmbres();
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
      setHunt: setHunt, hint: hint,
      huntView: function () { if (lay && lay.huntView) { var v = lay.huntView; P.x = v[0]; P.z = v[1]; P.yaw = v[2]; P.pitch = v[3]; P.y = sol(P.x, P.z); walkTo = approachO = null; } }, showcase: showcase, resize: resize,
      // personnage qui parle (clé « who »), « player » quand c'est le joueur, null sinon ; ses lèvres suivent le texte, à « vitesse » lettres par seconde
      talking: function (who, texte, vitesse) {
        speaker = who || null; if (who && who !== 'player') interlocuteur = who;
        npcs.forEach(function (n) { if (texte && n.who === who && n.fig.userData.gens) GENS.dire(n.fig, texte, vitesse, performance.now() / 1000); });
      },
      // la voix en est à la lettre i de la réplique
      mot: function (i) { npcs.forEach(function (n) { if (n.who === speaker && n.fig.userData.gens) GENS.mot(n.fig, i, performance.now() / 1000); }); },
      get id() { return curId; },
      pos: function () { return { x: +P.x.toFixed(2), z: +P.z.toFixed(2), yaw: +P.yaw.toFixed(3), v: lay ? lay.v : undefined }; },   // v : version du plan (la rue et la terrasse ont changé)
      setPos: function (p) { if (p && p.v === lay.v && isFinite(p.x) && isFinite(p.z) && insideWalk(p.x, p.z, 0.2)) { P.x = p.x; P.z = p.z; P.yaw = p.yaw || 0; P.y = sol(P.x, P.z); passIn = passAt(P.x, P.z); } },
      // décor et personnages du lieu courant prêts (promesse) ; avancement du téléchargement, de 0 à 1
      pret: function () { return amener(curId); }, avance: function () { return lay && lay.pret ? 1 : Math.min(0.99, avance(curId)); },
      interactById: function (id) { var o = objs.filter(function (x) { return x.def.id === id; })[0]; if (o && o.on) { agir(o); return true; } return false; },
      screenOf: function (id) { var p = lay && lay.huntPos && lay.huntPos[id]; if (!p) return null; tmp.set(p[0], p[1], p[2]).project(camera); var r = cvs.getBoundingClientRect(); return { x: r.left + (tmp.x + 1) / 2 * r.width, y: r.top + (1 - tmp.y) / 2 * r.height }; },
      huntClick: function (id) { if (hunt && hunt.left.indexOf(id) !== -1) { hooks.hunt(id); return true; } return false; },
      debug: function () { return { P: P, camera: camera, lay: lay, pick: pick, sol: sol, objets: objs, npcs: npcs, focus: focus && focus.def.id, objs: objs.map(function (o) { return o.def.id + (o.on ? '' : '(off)'); }) }; },
    };
  }

  T.monde3d = { supported: supported, create: create, outils: outils };
})();
