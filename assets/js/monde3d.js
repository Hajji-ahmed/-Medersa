/*
 * Talib 1341 · Édition Web — le monde en 3D, à la première personne.
 * Restitution réaliste mais hypothétique de la médersa telle qu'en 1341 : soleil et ombres
 * portées, matières générées par le code (plâtre, stuc sculpté, zellige, cèdre, tuiles
 * vertes, pavés, marbre), personnages en volume. Aucune image : tout est calculé.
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

  // Sebka : réseau de losanges festonnés, sculpté dans le plâtre (ou la pierre).
  function sebka(g, S, color, width) {
    var n = 3, w = S / n, k = w * 0.17;
    g.strokeStyle = color; g.lineWidth = width; g.lineJoin = 'round'; g.lineCap = 'round';
    for (var i = -1; i <= n; i++) for (var j = -1; j <= 2 * n; j++) {
      var cx = i * w + (Math.abs(j) % 2 ? w / 2 : 0), cy = j * w / 2;
      g.beginPath();
      g.moveTo(cx, cy - w / 2);
      g.quadraticCurveTo(cx + k, cy - k, cx + w / 2, cy);
      g.quadraticCurveTo(cx + k, cy + k, cx, cy + w / 2);
      g.quadraticCurveTo(cx - k, cy + k, cx - w / 2, cy);
      g.quadraticCurveTo(cx - k, cy - k, cx, cy - w / 2);
      g.stroke();
      g.beginPath(); g.arc(cx, cy, w * 0.08, 0, TAU); g.stroke();
    }
  }
  function txStucco(k, base, ridge, seed, tile) {
    return once(k, function () {
      var S = 512, c = canvas(S), g = c.getContext('2d'), b = canvas(S), h = b.getContext('2d');
      g.fillStyle = base; g.fillRect(0, 0, S, S);
      h.fillStyle = '#383838'; h.fillRect(0, 0, S, S);
      sebka(g, S, 'rgba(60,40,20,.22)', 24);
      sebka(g, S, ridge, 12);
      sebka(h, S, '#FFFFFF', 12);
      mottle(g, S, S, rng(seed), 0.08, 0.06);
      return { map: tex(c, true, tile), bump: tex(soften(b, 2), false, tile) };
    });
  }

  // Lambris de zellige des galeries (photos de la médersa) : réseau de petits losanges noirs et vert
  // sombre sur fond blanc, couronné d'un bandeau de petites pièces. Un motif couvre 0,5 m × 1,5 m.
  function txZellige() {
    return once('zel', function () {
      var W = 256, H = 768, c = canvas(W, H), g = c.getContext('2d'), b = canvas(W, H), h = b.getContext('2d'), R = rng(7);
      var band = 70, dw = 32, dh = 40, gap = 4;
      g.fillStyle = '#ECE6D8'; g.fillRect(0, 0, W, H);
      h.fillStyle = '#FFFFFF'; h.fillRect(0, 0, W, H);
      for (var j = 0; (band + 6 + j * dh / 2) < H + dh; j++) for (var i = -1; i <= W / dw; i++) {
        var cx = i * dw + (j % 2 ? dw / 2 : 0), cy = band + 6 + j * dh / 2;
        var pts = [[cx, cy - dh / 2 + gap], [cx + dw / 2 - gap, cy], [cx, cy + dh / 2 - gap], [cx - dw / 2 + gap, cy]];
        var col = j % 6 === 2 ? '#25463C' : j % 6 === 5 ? '#33302A' : '#1B201F';
        poly(g, pts); g.fillStyle = jitter(col, R, 0.12); g.fill();
        poly(h, pts); h.fillStyle = '#2A2A2A'; h.fill();
      }
      // bandeau : filets noirs et chevrons vert, blanc, noir
      g.fillStyle = '#ECE6D8'; g.fillRect(0, 0, W, band + 4);
      g.fillStyle = '#1B201F'; g.fillRect(0, 4, W, 7); g.fillRect(0, band - 8, W, 7);
      for (var k = 0; k < W / 16; k++) {
        var x = k * 16;
        poly(g, [[x, 18], [x + 8, 30], [x + 16, 18], [x + 16, 26], [x + 8, 38], [x, 26]]); g.fillStyle = jitter(k % 2 ? '#2A6150' : '#1B201F', R, 0.1); g.fill();
        poly(g, [[x + 8, 44], [x + 14, 52], [x + 8, 60], [x + 2, 52]]); g.fillStyle = jitter(k % 3 ? '#1B201F' : '#2F6E8A', R, 0.1); g.fill();
      }
      h.fillStyle = '#B0B0B0'; h.fillRect(0, band - 2, W, 4);
      mottle(g, W, H, rng(17), 0.05, 0.05);
      return { map: tex(c, true, [0.5, 1.5]), bump: tex(soften(b, 1), false, [0.5, 1.5]) };
    });
  }
  // Sol des galeries et du patio : damier de zellige noir et blanc posé en losanges (photos de la médersa).
  function txDiamondFloor() {
    return once('dfloor', function () {
      var S = 256, P = 128, c = canvas(S), g = c.getContext('2d'), b = canvas(S), h = b.getContext('2d'), R = rng(29);
      var img = g.createImageData(S, S), bi = h.createImageData(S, S), d = img.data, e = bi.data, jit = {};
      for (var y = 0; y < S; y++) for (var x = 0; x < S; x++) {
        var u = x + y, v = x - y + S * 2, iu = Math.floor(u / P), iv = Math.floor(v / P), dark = (iu + iv) % 2 === 0;
        var key = ((iu % 4) + 4) % 4 + ',' + ((iv % 4) + 4) % 4, jj = jit[key] || (jit[key] = (R() - 0.5) * 18);
        var grout = (u % P) < 3 || (v % P) < 3, p = (y * S + x) * 4;
        var col = grout ? [176, 168, 154] : dark ? [30 + jj, 33 + jj, 34 + jj] : [232 + jj / 2, 229 + jj / 2, 220 + jj / 2];
        d[p] = col[0]; d[p + 1] = col[1]; d[p + 2] = col[2]; d[p + 3] = 255;
        var hv = grout ? 40 : 220; e[p] = e[p + 1] = e[p + 2] = hv; e[p + 3] = 255;
      }
      g.putImageData(img, 0, 0); h.putImageData(bi, 0, 0);
      mottle(g, S, S, rng(31), 0.06, 0.05);
      return { map: tex(c, true, [0.3, 0.3]), bump: tex(soften(b, 1), false, [0.3, 0.3]) };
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
  // Moucharabieh : treillis de fuseaux tournés (fond transparent).
  function txLattice() {
    return once('lat', function () {
      var S = 256, c = canvas(S), g = c.getContext('2d'), n = 8, w = S / n;
      g.clearRect(0, 0, S, S);
      var grd = g.createLinearGradient(0, 0, 0, 10);
      g.fillStyle = '#3F2715';
      for (var i = 0; i < n; i++) { g.fillRect(i * w + w / 2 - 4, 0, 8, S); g.fillRect(0, i * w + w / 2 - 4, S, 8); }
      for (i = 0; i < n; i++) for (var j = 0; j < n; j++) {
        grd = g.createRadialGradient(i * w + w / 2 - 2, j * w + w / 2 - 2, 1, i * w + w / 2, j * w + w / 2, 9);
        grd.addColorStop(0, '#7A5232'); grd.addColorStop(1, '#3A2414');
        g.fillStyle = grd; g.beginPath(); g.arc(i * w + w / 2, j * w + w / 2, 8.5, 0, TAU); g.fill();
      }
      return { map: tex(c, true, [0.42, 0.42]) };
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
  // Pavés de la rue (cellules de Voronoï raccordables).
  function txPaving() {
    return once('pav', function () {
      var S = 256, c = canvas(S), g = c.getContext('2d'), b = canvas(S), h = b.getContext('2d'), R = rng(41), N = 30, pts = [], col = [];
      for (var i = 0; i < N; i++) { pts.push([R() * S, R() * S]); var v = 0.82 + R() * 0.22; col.push([186 * v, 168 * v, 140 * v * (0.96 + R() * 0.08)]); }
      var img = g.createImageData(S, S), bi = h.createImageData(S, S), d = img.data, e = bi.data, n = noise(S, 32, 3, R);
      for (var y = 0; y < S; y++) for (var x = 0; x < S; x++) {
        var d1 = 1e9, d2 = 1e9, id = 0;
        for (var k = 0; k < N; k++) {
          var dx = Math.abs(x - pts[k][0]), dy = Math.abs(y - pts[k][1]);
          if (dx > S / 2) dx = S - dx; if (dy > S / 2) dy = S - dy;
          var dd = dx * dx + dy * dy;
          if (dd < d1) { d2 = d1; d1 = dd; id = k; } else if (dd < d2) d2 = dd;
        }
        var edge = Math.sqrt(d2) - Math.sqrt(d1), p = (y * S + x) * 4, f = 0.9 + n[y * S + x] * 0.2;
        if (edge < 2.2) { d[p] = 134 * f; d[p + 1] = 118 * f; d[p + 2] = 96 * f; }
        else { d[p] = col[id][0] * f; d[p + 1] = col[id][1] * f; d[p + 2] = col[id][2] * f; }
        d[p + 3] = 255;
        var hh = Math.min(1, edge / 9) * 255; e[p] = e[p + 1] = e[p + 2] = hh; e[p + 3] = 255;
      }
      g.putImageData(img, 0, 0); h.putImageData(bi, 0, 0);
      return { map: tex(c, true, [1.4, 1.4]), bump: tex(b, false, [1.4, 1.4]) };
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
  // Pierre ocre appareillée, comme la façade réelle de la médersa
  function txStoneBlocks() {
    return once('stoneBlocks', function () {
      var S = 512, c = canvas(S), g = c.getContext('2d'), R = rng(11), rows = 8;
      g.fillStyle = '#C9A06C'; g.fillRect(0, 0, S, S);
      for (var i = 0; i < 900; i++) { g.fillStyle = (R() < 0.5 ? 'rgba(255,255,255,' : 'rgba(80,55,30,') + R() * 0.05 + ')'; g.beginPath(); g.arc(R() * S, R() * S, 3 + R() * 16, 0, TAU); g.fill(); }
      g.strokeStyle = 'rgba(115,82,50,.5)'; g.lineWidth = 2;
      for (var r = 0; r < rows; r++) {
        var y = r * S / rows; g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke();
        var x = R() * 80; while (x < S) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + S / rows); g.stroke(); x += 90 + R() * 90; }
      }
      return { map: tex(c, true, [3, 3]) };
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
  // Toits de la médina vus d'en haut : enduit, acrotère clair, ombre portée, trémie d'escalier.
  function txRoofTop() {
    return once('rooftop', function () {
      var S = 256, c = canvas(S), g = c.getContext('2d'), R = rng(91);
      g.fillStyle = '#E0D7C6'; g.fillRect(0, 0, S, S); mottle(g, S, S, R, 0.12, 0.06);
      g.fillStyle = 'rgba(70,58,46,.25)'; g.fillRect(8, 8, S - 16, 8); g.fillRect(8, 8, 8, S - 16);
      g.strokeStyle = '#F4EFE6'; g.lineWidth = 10; g.strokeRect(4, 4, S - 8, S - 8);
      g.fillStyle = '#CFC4B0'; g.fillRect(S * 0.64, S * 0.6, 46, 40); g.fillStyle = 'rgba(70,58,46,.3)'; g.fillRect(S * 0.64 - 6, S * 0.6, 6, 46);
      var t = tex(c, true, [1, 1]); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.repeat.set(1, 1); return t;
    });
  }
  // Façades de la médina : chaux, petites fenêtres grillagées, porte, pied sali (une image par face).
  function txFacade() {
    return once('facade', function () {
      var S = 256, c = canvas(S), g = c.getContext('2d'), R = rng(81);
      g.fillStyle = '#F1ECE2'; g.fillRect(0, 0, S, S); mottle(g, S, S, R, 0.1, 0.05);
      var lg = g.createLinearGradient(0, S * 0.8, 0, S); lg.addColorStop(0, 'rgba(120,100,80,0)'); lg.addColorStop(1, 'rgba(120,100,80,.4)'); g.fillStyle = lg; g.fillRect(0, S * 0.8, S, S * 0.2);
      [[0.2, 0.22], [0.66, 0.2], [0.44, 0.48]].forEach(function (p) {
        var x = p[0] * S, y = p[1] * S; g.fillStyle = '#3A322B'; g.fillRect(x, y, 20, 24);
        g.strokeStyle = '#6E5A44'; g.lineWidth = 2; for (var k = 4; k < 20; k += 5) { g.beginPath(); g.moveTo(x + k, y); g.lineTo(x + k, y + 24); g.stroke(); }
      });
      g.fillStyle = '#5A3E28'; g.fillRect(S * 0.14, S * 0.7, 26, S * 0.3);
      var t = tex(c, true, [1, 1]); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.repeat.set(1, 1); return t;
    });
  }
  // Pierre ocre en assises de la tour Hassan, panneaux losangés en partie haute.
  function txHassan() {
    return once('hassan', function () {
      var W = 256, H = 704, c = canvas(W, H), g = c.getContext('2d'), R = rng(131);
      g.fillStyle = '#C49A68'; g.fillRect(0, 0, W, H); mottle(g, W, H, R, 0.12, 0.06);
      g.strokeStyle = 'rgba(110,80,50,.35)'; g.lineWidth = 1.5;
      for (var y = 0; y < H; y += 12) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
      g.save(); g.beginPath(); g.rect(W * 0.16, H * 0.06, W * 0.68, H * 0.32); g.clip(); g.strokeStyle = 'rgba(95,65,38,.75)'; g.lineWidth = 5;
      for (var k = -6; k < 12; k++) { var x0 = W * 0.16 + k * 24; g.beginPath(); g.moveTo(x0, H * 0.38); g.lineTo(x0 + 12, H * 0.06 + 18); g.lineTo(x0 + 24, H * 0.38); g.stroke(); }
      g.restore();
      g.fillStyle = '#3B2A1C'; [[0.5, 0.5, 14, 34], [0.5, 0.7, 12, 26], [0.5, 0.88, 12, 24]].forEach(function (a) {
        var cx = a[0] * W, cy = a[1] * H; g.beginPath(); g.moveTo(cx - a[2] / 2, cy + a[3] / 2); g.lineTo(cx - a[2] / 2, cy - a[3] / 4); g.quadraticCurveTo(cx, cy - a[3] / 2 - 6, cx + a[2] / 2, cy - a[3] / 4); g.lineTo(cx + a[2] / 2, cy + a[3] / 2); g.fill();
      });
      var t = tex(c, true, [1, 1]); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.repeat.set(1, 1); return t;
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
  // Ciel équirectangulaire (sphère du ciel) : dégradé, brume à l'horizon, cumulus ; au couchant,
  // nuages teintés et halo du soleil bas. La nuit garde un simple dégradé (les étoiles sont à part).
  var SUNSET_DIR = [-26, 13, 20];
  function txSky(kind) {
    return once('sky' + kind, function () {
      var stops = {
        day: [[0, '#3D72AE'], [0.28, '#6C9CCB'], [0.42, '#AFCBE0'], [0.49, '#E2E6E1'], [0.5, '#E9E4D8'], [1, '#C9BBA2']],
        sunset: [[0, '#5E6F96'], [0.22, '#9A8EA6'], [0.36, '#D9A27E'], [0.46, '#F2C08A'], [0.5, '#F8DDB4'], [1, '#A88866']],
        night: [[0, '#03060F'], [0.36, '#0B1430'], [0.49, '#26365C'], [0.5, '#1A2238'], [1, '#05070D']],
      }[kind];
      if (kind === 'night') {
        var cn = canvas(8, 512), gn = cn.getContext('2d'), ln = gn.createLinearGradient(0, 0, 0, 512);
        stops.forEach(function (s) { ln.addColorStop(s[0], s[1]); });
        gn.fillStyle = ln; gn.fillRect(0, 0, 8, 512);
        var tn = new THREE.CanvasTexture(cn); tn.encoding = THREE.sRGBEncoding; return tn;
      }
      var W = 2048, H = 1024, c = canvas(W, H), g = c.getContext('2d'), lg = g.createLinearGradient(0, 0, 0, H), R = rng(kind === 'day' ? 101 : 103);
      stops.forEach(function (s) { lg.addColorStop(s[0], s[1]); });
      g.fillStyle = lg; g.fillRect(0, 0, W, H);
      var sx = 0, sy = 0;
      if (kind === 'sunset') {
        // position du soleil sur la sphère (u = angle autour de l'axe vertical, v = hauteur)
        var d = SUNSET_DIR, L = Math.hypot(d[0], d[1], d[2]), el = Math.asin(d[1] / L) * 0.55;
        sx = (((Math.atan2(d[2], -d[0]) / TAU) % 1 + 1) % 1) * W; sy = (0.5 - el / Math.PI) * H;
        [-W, 0, W].forEach(function (dx) {
          var hg = g.createRadialGradient(sx + dx, sy, 0, sx + dx, sy, H * 0.45);
          hg.addColorStop(0, 'rgba(255,236,200,.95)'); hg.addColorStop(0.08, 'rgba(255,214,150,.7)'); hg.addColorStop(0.35, 'rgba(250,170,110,.25)'); hg.addColorStop(1, 'rgba(250,170,110,0)');
          g.fillStyle = hg; g.fillRect(sx + dx - H * 0.45, sy - H * 0.45, H * 0.9, H * 0.9);
        });
      }
      var tint = kind === 'day' ? ['rgba(255,255,255,.6)', 'rgba(248,250,252,.25)', 'rgba(240,244,248,0)'] : ['rgba(255,214,176,.55)', 'rgba(236,160,128,.25)', 'rgba(200,140,130,0)'];
      for (var k = 0; k < (kind === 'day' ? 75 : 55); k++) {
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
      if (kind === 'sunset') [-W, 0, W].forEach(function (dx) {
        var sd = g.createRadialGradient(sx + dx, sy, 0, sx + dx, sy, 26); sd.addColorStop(0, 'rgba(255,250,235,1)'); sd.addColorStop(0.6, 'rgba(255,236,190,.9)'); sd.addColorStop(1, 'rgba(255,220,160,0)');
        g.fillStyle = sd; g.fillRect(sx + dx - 26, sy - 26, 52, 52);
      });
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
  // Visage simple peint sur la sphère de la tête (face vers +z).
  // Visage peint (sphère : le devant est à u = 0,25) : yeux, sourcils, nez, lèvres, barbe.
  function txFace(skin, beard, young) {
    return once('face2' + skin + beard + (young ? 'y' : ''), function () {
      var W = 512, H = 256, c = canvas(W, H), g = c.getContext('2d'), cx = W * 0.25, cy = H * 0.5, R = rng(7);
      var base = new THREE.Color(skin), dark = base.clone().multiplyScalar(0.72), light = base.clone().lerp(new THREE.Color('#FFE3C8'), 0.25);
      g.fillStyle = skin; g.fillRect(0, 0, W, H);
      // modelé : joues plus claires, tempes et dessous du visage plus sombres
      var sh = g.createRadialGradient(cx, cy + 6, 8, cx, cy + 6, 90);
      sh.addColorStop(0, '#' + light.getHexString()); sh.addColorStop(0.55, skin); sh.addColorStop(1, '#' + dark.getHexString());
      g.fillStyle = sh; g.fillRect(cx - 128, 0, 256, H);
      [-1, 1].forEach(function (sd) { var b = g.createRadialGradient(cx + sd * 30, cy + 22, 2, cx + sd * 30, cy + 22, 22); b.addColorStop(0, 'rgba(190,80,60,.16)'); b.addColorStop(1, 'rgba(190,80,60,0)'); g.fillStyle = b; g.fillRect(cx + sd * 30 - 22, cy, 44, 44); });
      // orbites
      [-1, 1].forEach(function (sd) { var o = g.createRadialGradient(cx + sd * 19, cy - 3, 2, cx + sd * 19, cy - 3, 17); o.addColorStop(0, 'rgba(60,30,15,.28)'); o.addColorStop(1, 'rgba(60,30,15,0)'); g.fillStyle = o; g.fillRect(cx + sd * 19 - 17, cy - 20, 34, 34); });
      // yeux : blanc, iris, pupille, reflet, paupière
      [-1, 1].forEach(function (sd) {
        var ex = cx + sd * 19, ey = cy - 2;
        g.fillStyle = '#F3EDE4'; g.beginPath(); g.ellipse(ex, ey, 8.5, 4.4, 0, 0, TAU); g.fill();
        g.fillStyle = '#4A2E1A'; g.beginPath(); g.arc(ex, ey + 0.4, 4.2, 0, TAU); g.fill();
        g.fillStyle = '#120A05'; g.beginPath(); g.arc(ex, ey + 0.4, 2, 0, TAU); g.fill();
        g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(ex + 1.4, ey - 1, 1, 0, TAU); g.fill();
        g.strokeStyle = '#2A170C'; g.lineWidth = 2.2; g.beginPath(); g.ellipse(ex, ey + 1.2, 9, 5.6, 0, Math.PI * 1.08, Math.PI * 1.92); g.stroke();
        g.strokeStyle = 'rgba(70,35,20,.35)'; g.lineWidth = 1; g.beginPath(); g.ellipse(ex, ey - 1, 9, 6, 0, Math.PI * 0.12, Math.PI * 0.88); g.stroke();
        // sourcil
        g.strokeStyle = beard || '#24160D'; g.lineCap = 'round';
        for (var k = 0; k < 7; k++) { g.lineWidth = 1.6; g.beginPath(); var bx = ex - sd * 9 + sd * k * 2.6; g.moveTo(bx, ey - 10 - Math.sin(k / 6 * Math.PI) * 2.5); g.lineTo(bx + sd * 3, ey - 12 - Math.sin(k / 6 * Math.PI) * 3); g.stroke(); }
      });
      // nez : arête et narines
      g.fillStyle = 'rgba(70,35,18,.22)'; g.beginPath(); g.moveTo(cx - 3, cy + 2); g.lineTo(cx - 6, cy + 18); g.lineTo(cx + 6, cy + 18); g.lineTo(cx + 3, cy + 2); g.fill();
      g.fillStyle = 'rgba(50,22,10,.55)'; [-1, 1].forEach(function (sd) { g.beginPath(); g.ellipse(cx + sd * 4, cy + 19, 2.4, 1.3, 0, 0, TAU); g.fill(); });
      // lèvres
      g.fillStyle = '#' + base.clone().lerp(new THREE.Color('#8A3B2E'), 0.55).getHexString();
      g.beginPath(); g.moveTo(cx - 11, cy + 30); g.quadraticCurveTo(cx - 4, cy + 26, cx, cy + 28); g.quadraticCurveTo(cx + 4, cy + 26, cx + 11, cy + 30); g.quadraticCurveTo(cx, cy + 32, cx - 11, cy + 30); g.fill();
      g.fillStyle = '#' + base.clone().lerp(new THREE.Color('#A54E3E'), 0.45).getHexString();
      g.beginPath(); g.moveTo(cx - 10, cy + 30.5); g.quadraticCurveTo(cx, cy + 38, cx + 10, cy + 30.5); g.quadraticCurveTo(cx, cy + 32.5, cx - 10, cy + 30.5); g.fill();
      g.strokeStyle = 'rgba(60,20,12,.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(cx - 10, cy + 30.5); g.quadraticCurveTo(cx, cy + 32, cx + 10, cy + 30.5); g.stroke();
      // cheveux courts au-dessus du front, sur les côtés et derrière
      var hair = beard || '#1E140C';
      g.fillStyle = hair; g.fillRect(0, 0, W, cy - 36);                       // haut du crâne
      [-1, 1].forEach(function (sd) {                                          // tempes et nuque, bords adoucis
        var x0 = cx + sd * 74, gr = g.createLinearGradient(x0, 0, x0 + sd * 26, 0);
        gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, hair);
        g.fillStyle = gr; g.fillRect(Math.min(x0, x0 + sd * 26), 0, 26, cy + 6);
      });
      g.fillStyle = hair; g.fillRect(cx + 100, 0, W - cx - 228, cy + 16);
      // barbe et moustache : traits de poils
      if (beard && !young) {
        g.strokeStyle = beard; g.lineCap = 'round';
        for (var i = 0; i < 2600; i++) {
          // barbe qui suit la mâchoire : des tempes au menton, sous la bouche
          var x = cx + (R() - 0.5) * 132, y = cy + 10 + R() * 64, dx = (x - cx) / 66, top = cy + 14 + 22 * (1 - Math.abs(dx));
          if (dx * dx + Math.pow((y - (cy + 40)) / 36, 2) > 1 || y < top) continue;
          if (Math.abs(x - cx) < 13 && y < cy + 36) continue; // bouche dégagée
          g.lineWidth = 1 + R(); g.globalAlpha = 0.55 + R() * 0.45;
          g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 2, y + 3 + R() * 4); g.stroke();
        }
        for (var m = 0; m < 160; m++) { var mx = cx + (R() - 0.5) * 26, my = cy + 23 + R() * 4; g.lineWidth = 1.2; g.globalAlpha = 0.8; g.beginPath(); g.moveTo(mx, my); g.lineTo(mx + (mx < cx ? -3 : 3), my + 3); g.stroke(); }
        g.globalAlpha = 1;
      }
      var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t;
    });
  }


  /* ================================================================== */
  /* Matériaux                                                          */
  /* ================================================================== */

  var MATS = {};
  function std(o) { return new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.92, metalness: 0 }, o)); }
  function M(k, f) { return MATS[k] || (MATS[k] = f()); }
  function surf(t, o) { return std(Object.assign({ map: t.map, bumpMap: t.bump || null }, o)); }
  var MAT = {
    plaster: function () { return M('plaster', function () { return surf(txPlaster('pl', '#EFE7D6', 3, [2, 2]), { bumpScale: 0.0025 }); }); },
    whitewash: function () { return M('whitewash', function () { return surf(txPlaster('ww', '#F3F0E8', 4, [2.4, 2.4], 0.1), { bumpScale: 0.002 }); }); },
    ochre: function () { return M('ochre', function () { return surf(txPlaster('oc', '#D6A96E', 5, [2, 2], 0.18), { bumpScale: 0.003 }); }); },
    stone: function () { return M('stone', function () { return surf(txPlaster('sn', '#E2CDA8', 10, [2.4, 2.4], 0.16), { bumpScale: 0.003 }); }); },
    houseA: function () { return M('houseA', function () { return surf(txPlaster('ha', '#EDE4D3', 6, [2.6, 2.6], 0.2), { bumpScale: 0.0025 }); }); },
    houseB: function () { return M('houseB', function () { return surf(txPlaster('hb', '#E7D8BE', 7, [2.6, 2.6], 0.22), { bumpScale: 0.0025 }); }); },
    night: function () { return M('nightw', function () { return surf(txPlaster('nw', '#D8CDB8', 8, [2, 2], 0.16), { bumpScale: 0.0025 }); }); },
    rough: function () { return M('rough', function () { var t = photoTile('assets/img/tex/rue-chaux.webp', 1.7, 1.0); return std({ map: t, bumpMap: t, bumpScale: 0.008, color: '#E4D8C4' }); }); },
    stucco: function () { return M('stucco', function () { return surf(txStucco('st', '#D8C6A3', '#F3E7D0', 4, [0.7, 0.7]), { bumpScale: 0.012 }); }); },
    stuccoOchre: function () { return M('stuccoO', function () { return surf(txStucco('sto', '#C2914F', '#E4BD82', 6, [0.7, 0.7]), { bumpScale: 0.012 }); }); },
    zellige: function () { return M('zel', function () { return surf(txZellige(), { bumpScale: 0.002, roughness: 0.32 }); }); },
    checker: function () { return M('checker', function () { var t = txDiamondFloor(); return std({ map: t.map, bumpMap: t.bump, bumpScale: 0.002, roughness: 0.38 }); }); },
    bejmat: function () { return M('bej', function () { return surf(txBejmat(), { bumpScale: 0.003, roughness: 0.55 }); }); },
    cedar: function () { return M('cedar', function () { return surf(txCedar('ce', '#5E3D22', 21), { bumpScale: 0.0015, roughness: 0.72 }); }); },
    cedarDark: function () { return M('cedarD', function () { return surf(txCedar('ced', '#3A2516', 22), { bumpScale: 0.0015, roughness: 0.75 }); }); },
    // frise de cèdre sculpté : photo de la médersa (assets/img/tex/cedre-frise.jpg), en relief
    carved: function () { return M('carved', function () { var t = photoTile('assets/img/tex/cedre-frise.jpg', 2.3, 0.36); return std({ map: t, bumpMap: t, bumpScale: 0.012, color: '#F2E6D8', roughness: 0.72 }); }); },
    ceilPhoto: function () { return M('ceilPhoto', function () { var t = photoTile('assets/img/tex/plafond.jpg', 2.6, 3.4); return std({ map: t, bumpMap: t, bumpScale: 0.012, roughness: 0.8 }); }); },
    lattice: function () { return M('lat', function () { return std({ map: txLattice().map, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.7 }); }); },
    tiles: function () { return M('tiles', function () { return surf(txTiles(), { bumpScale: 0.008, roughness: 0.38, color: '#B4AB9E' }); }); },
    paving: function () { return M('pav', function () { return surf(txPaving(), { bumpScale: 0.01, roughness: 0.95, color: '#FFF0DC' }); }); },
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
    awning: function () { return M('awning', function () { return std({ color: '#9A4A36', roughness: 0.95, side: THREE.DoubleSide }); }); },
    // chaux et enduit : grain relevé sur la vraie façade (assets/img/tex/rue-chaux.webp)
    limeWall: function () { return M('limeW', function () { var t = photoTile('assets/img/tex/rue-chaux.webp', 2.6, 1.5); return std({ map: t, bumpMap: t, bumpScale: 0.012, color: '#F3EDE4' }); }); },
    limeWarm: function () { return M('limeWarm', function () { var t = photoTile('assets/img/tex/rue-chaux.webp', 2.9, 1.7); return std({ map: t, bumpMap: t, bumpScale: 0.012, color: '#EBD9C0' }); }); },
    roofLime: function () { return M('roofLime', function () { return surf(txPlaster('rl', '#E2DACB', 145, [2.6, 2.6], 0.22), { bumpScale: 0.004, roughness: 0.96 }); }); },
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
  function archTop(w, s) { var hw = w / 2, e = w * 0.12, rise = w * 0.13, R = Math.sqrt((hw + e) * (hw + e) + rise * rise); return s + rise + Math.sqrt(R * R - e * e); }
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

  /* ================================================================== */
  /* Personnages                                                         */
  /* ================================================================== */

  var FIG = {
    player: { robe: '#8A5D35', skin: '#B98760', head: 'cap', cap: '#EFE8DA', h: 1.7 },
    nour: { robe: '#2F6B52', skin: '#C08A5E', head: 'cap', cap: '#F1EBDD', beard: '#2A1D14', h: 1.72, item: 'scroll' }, // Idriss, talib plus âgé
    maalem: { robe: '#4E6B78', skin: '#A8744B', head: 'turban', cap: '#ECE4D2', beard: '#3A2A20', apron: '#8A6440', h: 1.72, item: 'hammer' },
    maitre: { robe: '#F0EBE0', skin: '#B98760', head: 'turban', cap: '#FFFFFF', beard: '#E2DDD3', pose: 'seated', h: 1.72, item: 'book' },
    eleve: { robe: '#8A6A4A', skin: '#C08A5E', head: 'cap', cap: '#EFE8DA', pose: 'seated', h: 1.55, item: 'tablet' },
    gardien: { robe: '#6B4A2E', skin: '#A8744B', head: 'hood', beard: '#2A1D14', h: 1.76, item: 'staff' },
    marchand: { robe: '#B5793A', skin: '#B07D55', head: 'turban', cap: '#E8DDC6', beard: '#3A2A20', h: 1.7 },
    nadhir: { robe: '#E2D8C2', cloak: '#4F4033', skin: '#B98760', head: 'turban', cap: '#FFFFFF', beard: '#4A3A30', h: 1.7, item: 'register' },
    muwaqqit: { robe: '#2E3F6B', skin: '#B07D55', head: 'turban', cap: '#F4F0E6', beard: '#8C8478', h: 1.73 },
  };
  function cloth(color) { return std({ color: color, map: txFabric(), roughness: 0.95 }); }
  // Personnage : djellaba (capuchon dans le dos, larges manches), bras pliés, mains, babouches,
  // tête modelée (menton, nez, oreilles), visage peint, barbe en volume.
  function figure(who, override) {
    var f = Object.assign({}, FIG[who] || FIG.nour, override || {}), g = new THREE.Group(), seated = f.pose === 'seated';
    var s = f.h / 1.7, robeM = cloth(f.robe), skinM = std({ color: f.skin, roughness: 0.62 });
    var young = who === 'eleve' || who === 'player';
    function V(x, y, z) { return new THREE.Vector3(x * s, y * s, z * s); }
    function limb(a, b, r0, r1, mat) {
      var dir = b.clone().sub(a), len = dir.length();
      var m = new THREE.Mesh(new THREE.CylinderGeometry(r1 * s, r0 * s, len, 14), mat);
      m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()); g.add(m); return m;
    }
    function joint(p, r, mat) { var m = new THREE.Mesh(new THREE.SphereGeometry(r * s, 12, 10), mat); m.position.copy(p); g.add(m); return m; }
    function hand(p, dir) { // paume aplatie et pouce
      var h = new THREE.Group(), palm = new THREE.Mesh(new THREE.SphereGeometry(0.045 * s, 12, 10), skinM); palm.scale.set(0.8, 1.35, 0.42); h.add(palm);
      var th = new THREE.Mesh(new THREE.CapsuleGeometry ? new THREE.CapsuleGeometry(0.012 * s, 0.035 * s, 4, 8) : new THREE.CylinderGeometry(0.012 * s, 0.012 * s, 0.05 * s, 8), skinM);
      th.position.set(0.03 * s, 0.01 * s, 0.015 * s); th.rotation.z = 0.6; h.add(th);
      h.position.copy(p); h.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.clone().normalize()); g.add(h); return h;
    }
    var hy, hr = 0.104 * s, arms = [null, null];
    // Regroupe les pièces ajoutées depuis l'indice k0 dans un groupe qui pivote en « pivot » (épaule, cou).
    function regroup(k0, pivot) {
      var grp = new THREE.Group(); grp.position.copy(pivot);
      g.children.slice(k0).forEach(function (o) { g.remove(o); o.position.sub(pivot); grp.add(o); });
      g.add(grp); return grp;
    }
    if (!seated) {
      // djellaba : épaules, poitrine, taille, ourlet ; section ovale (plus large que profonde)
      var prof = [[0.001, 0.02], [0.3, 0.02], [0.295, 0.08], [0.265, 0.42], [0.225, 0.86], [0.205, 1.06], [0.215, 1.24], [0.225, 1.32], [0.19, 1.39], [0.11, 1.43], [0.065, 1.445], [0.001, 1.445]];
      var robe = new THREE.Mesh(new THREE.LatheGeometry(prof.map(function (p) { return new THREE.Vector2(p[0] * s, p[1] * s); }), 36), robeM);
      robe.scale.z = 0.74; g.add(robe);
      if (f.cloak) { var ck = new THREE.Mesh(new THREE.LatheGeometry(prof.slice(2, 9).map(function (p) { return new THREE.Vector2(p[0] * s * 1.07, p[1] * s); }), 30, -Math.PI * 0.55, Math.PI * 1.1), cloth(f.cloak)); ck.rotation.y = Math.PI; ck.scale.z = 0.78; g.add(ck); }
      if (f.apron) { var ap = new THREE.Mesh(planeGeo(0.36, 0.7), std({ color: f.apron, roughness: 0.9, side: THREE.DoubleSide })); ap.position.set(0, 0.6 * s, 0.215 * s); ap.rotation.x = -0.05; g.add(ap); }
      // ceinture de tissu
      var belt = new THREE.Mesh(new THREE.TorusGeometry(0.205 * s, 0.022 * s, 8, 28), std({ color: new THREE.Color(f.robe).multiplyScalar(0.6), roughness: 0.9 })); belt.rotation.x = Math.PI / 2; belt.scale.y = 0.74; belt.position.y = 1.02 * s; g.add(belt);
      // capuchon de la djellaba, rabattu dans le dos
      if (f.head !== 'hood') { var qob = new THREE.Mesh(new THREE.ConeGeometry(0.11 * s, 0.32 * s, 14, 1, true), std({ color: f.robe, map: txFabric(), roughness: 0.95, side: THREE.DoubleSide })); qob.position.set(0, 1.27 * s, -0.17 * s); qob.rotation.x = Math.PI - 0.25; qob.scale.z = 0.5; g.add(qob); }
      // babouches
      [-1, 1].forEach(function (sd) { var b = new THREE.Mesh(new THREE.SphereGeometry(0.06 * s, 12, 8), std({ color: young ? '#D9B44A' : '#E2C46A', roughness: 0.6 })); b.scale.set(0.75, 0.42, 1.6); b.position.set(sd * 0.085 * s, 0.025 * s, 0.13 * s); g.add(b); });
      // bras : épaule → coude → poignet, manches larges
      [-1, 1].forEach(function (sd) {
        var sh2 = V(sd * 0.205, 1.31, 0), el = V(sd * 0.265, 1.06, 0.03), wr = f.item && sd > 0 ? V(sd * 0.25, 0.86, 0.15) : V(sd * 0.2, 0.86, 0.16);
        var k0 = g.children.length;
        limb(sh2, el, 0.072, 0.066, robeM); joint(el, 0.067, robeM);
        var cuff = el.clone().lerp(wr, 0.82);
        limb(el, cuff, 0.068, 0.088, robeM);
        hand(wr, wr.clone().sub(el));
        arms[sd > 0 ? 1 : 0] = regroup(k0, sh2);
      });
      hy = 1.575 * s;
    } else {
      // assis en tailleur : buste, genoux croisés, bras vers le livre
      var tp = [[0.001, 0.12], [0.24, 0.12], [0.235, 0.32], [0.215, 0.6], [0.23, 0.76], [0.2, 0.82], [0.11, 0.86], [0.001, 0.87]];
      var torso = new THREE.Mesh(new THREE.LatheGeometry(tp.map(function (p) { return new THREE.Vector2(p[0] * s, p[1] * s); }), 30), robeM); torso.scale.z = 0.76; g.add(torso);
      var lap = new THREE.Mesh(new THREE.SphereGeometry(0.42 * s, 24, 12), robeM); lap.scale.set(1, 0.32, 0.72); lap.position.set(0, 0.11 * s, 0.1 * s); g.add(lap);
      [-1, 1].forEach(function (sd) { var k = new THREE.Mesh(new THREE.SphereGeometry(0.1 * s, 14, 10), robeM); k.scale.set(1.3, 0.75, 1); k.position.set(sd * 0.27 * s, 0.13 * s, 0.24 * s); g.add(k); });
      if (f.head !== 'hood') { var qob2 = new THREE.Mesh(new THREE.ConeGeometry(0.1 * s, 0.28 * s, 14, 1, true), std({ color: f.robe, map: txFabric(), roughness: 0.95, side: THREE.DoubleSide })); qob2.position.set(0, 0.66 * s, -0.16 * s); qob2.rotation.x = Math.PI - 0.25; qob2.scale.z = 0.5; g.add(qob2); }
      [-1, 1].forEach(function (sd) {
        var sh3 = V(sd * 0.2, 0.75, 0), el2 = V(sd * 0.25, 0.5, 0.1), wr2 = V(sd * 0.11, 0.44, 0.3);
        limb(sh3, el2, 0.068, 0.064, robeM); joint(el2, 0.064, robeM);
        limb(el2, el2.clone().lerp(wr2, 0.8), 0.066, 0.082, robeM);
        hand(wr2, wr2.clone().sub(el2));
      });
      hy = 0.99 * s;
    }
    // cou et tête (crâne + mâchoire), oreilles, nez
    var neck = new THREE.Mesh(new THREE.CylinderGeometry(0.043 * s, 0.05 * s, 0.11 * s, 12), skinM); neck.position.y = hy - hr - 0.03 * s; g.add(neck);
    var h0 = g.children.length;
    var faceM = std({ map: txFace(f.skin, f.beard, young), roughness: 0.62 });
    // tête d'une seule pièce : le bas est allongé et affiné pour former mâchoire et menton
    var hg = new THREE.SphereGeometry(hr, 36, 28), hp = hg.attributes.position;
    for (var vi = 0; vi < hp.count; vi++) {
      var vy = hp.getY(vi) / hr;
      if (vy < 0) { var k = -vy; hp.setY(vi, hp.getY(vi) * (1 + 0.28 * k)); hp.setX(vi, hp.getX(vi) * (1 - 0.22 * k * k)); hp.setZ(vi, hp.getZ(vi) * (1 - 0.12 * k * k) + (hp.getZ(vi) > 0 ? 0.06 * hr * k : 0)); }
    }
    hg.computeVertexNormals();
    var head = new THREE.Mesh(hg, faceM); head.position.y = hy; head.scale.set(0.9, 1.05, 1.0); g.add(head);
    var nose = new THREE.Mesh(new THREE.SphereGeometry(hr, 12, 10), skinM); nose.scale.set(0.11, 0.2, 0.17); nose.position.set(0, hy - hr * 0.16, hr * 0.9); g.add(nose);
    [-1, 1].forEach(function (sd) { var e = new THREE.Mesh(new THREE.SphereGeometry(hr * 0.24, 10, 8), skinM); e.scale.set(0.45, 1, 0.7); e.position.set(sd * hr * 0.9, hy - hr * 0.02, -hr * 0.02); g.add(e); });
    if (f.beard && !young) {
      var bm = std({ color: f.beard, map: txFabric(), roughness: 1 }), bd = new THREE.Mesh(new THREE.SphereGeometry(hr * 0.66, 20, 14, 0, TAU, Math.PI * 0.5, Math.PI * 0.5), bm);
      bd.position.set(0, hy - hr * 0.72, hr * 0.3); bd.scale.set(0.95, 1.05, 0.85); g.add(bd);
    }
    // coiffes
    var capM = std({ color: f.cap || '#EEE', map: txFabric(), roughness: 0.95 });
    if (f.head === 'cap') { var cap = new THREE.Mesh(new THREE.SphereGeometry(hr * 1.02, 24, 12, 0, TAU, 0, Math.PI * 0.36), capM); cap.position.y = hy + hr * 0.3; cap.scale.set(0.92, 1, 1.0); g.add(cap); }
    if (f.head === 'turban') {
      [0.58, 0.86].forEach(function (k, i) { var tb = new THREE.Mesh(new THREE.TorusGeometry(hr * (0.96 - i * 0.1), hr * 0.27, 12, 28), capM); tb.rotation.x = Math.PI / 2 + (i ? 0.14 : -0.12); tb.scale.set(0.92, 1, 1); tb.position.y = hy + hr * k; g.add(tb); });
      var tc = new THREE.Mesh(new THREE.SphereGeometry(hr * 0.94, 20, 10, 0, TAU, 0, Math.PI * 0.5), capM); tc.position.y = hy + hr * 0.82; tc.scale.set(0.9, 0.6, 0.98); g.add(tc);
    }
    if (f.head === 'hood') { var hd = new THREE.Mesh(new THREE.SphereGeometry(hr * 1.38, 24, 16, Math.PI * 0.78, Math.PI * 1.44, 0, Math.PI * 0.62), robeM); hd.position.set(0, hy - 0.01, -0.02); g.add(hd); var hd2 = hd.clone(); hd2.material = std({ color: f.robe, roughness: 0.95, side: THREE.BackSide }); g.add(hd2); var tip = new THREE.Mesh(new THREE.ConeGeometry(hr * 0.5, hr * 1.2, 12), robeM); tip.position.set(0, hy + hr * 1.25, -hr * 0.35); tip.rotation.x = -0.5; g.add(tip); }
    // bouche (s'ouvre quand le personnage parle), posée sur le visage
    var mouth = new THREE.Mesh(new THREE.CircleGeometry(hr * 0.13, 16), new THREE.MeshBasicMaterial({ color: '#3A140C' }));
    mouth.position.set(0, hy - hr * 0.43, hr * 0.97); mouth.rotation.x = 0.28; mouth.scale.set(1.1, 0.08, 1); g.add(mouth);
    var headG = regroup(h0, new THREE.Vector3(0, hy - hr * 0.95, 0));
    // objets tenus
    var it = null, rh = seated ? V(0.11, 0.44, 0.3) : (f.item ? V(0.25, 0.86, 0.15) : V(0.2, 0.86, 0.16));
    if (f.item === 'scroll') { it = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.3, 12), MAT.paper()); it.position.copy(rh).add(V(0, -0.02, 0.04)); it.rotation.x = 0.4; }
    if (f.item === 'staff') { it = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 1.75 * s, 8), MAT.cedarDark()); it.position.copy(rh); it.position.y = 0.87 * s; }
    if (f.item === 'hammer') { it = new THREE.Group(); var hh = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 6), MAT.cedarDark()); var hm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.035, 0.035), MAT.iron()); hm.position.y = 0.15; it.add(hh); it.add(hm); it.position.copy(V(-0.2, 0.86, 0.16)); }
    if (f.item === 'book' || f.item === 'tablet' || f.item === 'register') {
      it = new THREE.Mesh(new THREE.BoxGeometry(f.item === 'tablet' ? 0.26 : 0.24, f.item === 'tablet' ? 0.012 : 0.04, 0.18), f.item === 'tablet' ? MAT.cedar() : std({ color: f.item === 'register' ? '#5A2A1E' : '#7E2C22', roughness: 0.8 }));
      if (seated) { it.position.set(0, 0.47 * s, 0.34 * s); it.rotation.x = -0.35; }
      else { it.position.copy(V(0.18, 0.92, 0.2)); it.rotation.set(-0.5, 0, 0.2); }
    }
    if (it) { var hold = arms[it.position.x < 0 ? 0 : 1]; if (f.item === 'staff' || !hold || seated) g.add(it); else { it.position.sub(hold.position); hold.add(it); } } // l'objet suit la main de son côté
    g.traverse(function (o) { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    mouth.castShadow = false;
    g.userData = { head: hy, seated: seated, headG: headG, mouth: mouth, arms: arms };
    return g;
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
    var frameN = 0;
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

    function add(o, parent) { (parent || world).add(o); return o; }
    function mesh(geo, mat, x, y, z, ry, parent) {
      var m = new THREE.Mesh(geo, mat);
      m.position.set(x || 0, y || 0, z || 0);
      if (ry) m.rotation.y = ry;
      m.castShadow = m.receiveShadow = true;
      return add(m, parent);
    }
    function box(w, h, d, mat, x, y, z, ry, parent) { return mesh(boxGeo(w, h, d), mat, x, y + h / 2, z, ry, parent); }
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
    // Merlons à gradins le long de x (repère du parent).
    function merlons(x0, x1, y, z, w, parent, mat) {
      var n = Math.max(1, Math.round((x1 - x0) / (w * 1.9))), m = mat || MAT.whitewash();
      for (var i = 0; i < n; i++) {
        var cx = x0 + (i + 0.5) * (x1 - x0) / n;
        box(w, 0.32, 0.36, m, cx, y, z, 0, parent);
        box(w * 0.62, 0.22, 0.3, m, cx, y + 0.32, z, 0, parent);
        mesh(new THREE.ConeGeometry(w * 0.26, 0.16, 4), m, cx, y + 0.62, z, Math.PI / 4, parent);
      }
    }
    // Toit de tuiles en pente : de (y0 au fond) à (y1 au bord), largeur w, profondeur d.
    function tileRoof(w, d, y0, y1, parent) {
      var g = new THREE.Group(), len = Math.hypot(d, y0 - y1), m = mesh(planeGeo(w, len), MAT.tiles(), 0, (y0 + y1) / 2, d / 2, 0, g);
      m.rotation.x = -Math.PI / 2 + Math.atan2(y0 - y1, d); m.castShadow = true;
      var u = mesh(planeGeo(w, len), MAT.cedarDark(), 0, (y0 + y1) / 2 - 0.04, d / 2, 0, g); u.rotation.x = Math.PI / 2 + Math.atan2(y0 - y1, d);
      return add(g, parent);
    }
    function corbels(len, y, depth, parent, step) {
      step = step || 0.32;
      for (var x = -len / 2 + step / 2; x < len / 2; x += step) {
        var c = box(0.12, 0.2, depth, MAT.carved(), x, y, depth / 2, 0, parent);
        box(0.12, 0.12, depth * 0.7, MAT.carved(), x, y - 0.12, depth * 0.35, 0, parent);
        c.castShadow = true;
      }
    }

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
    // ruelle qui file au-delà d'un arc, éclairée par le ciel, avec une porte au fond
    function alley(x0, dir, zc, len) {
      len = len || 7; var xm = x0 + dir * len / 2, xe = x0 + dir * len;
      floor(len, 2.6, MAT.paving(), xm, 0.001, zc);
      box(len, 6.6, 0.3, MAT.limeWarm(), xm, 0, zc - 1.45); box(len, 5.8, 0.3, MAT.limeWall(), xm, 0, zc + 1.45);
      box(0.3, 6.2, 3.2, MAT.limeWall(), xe, 0, zc);
      door(1.1, 1.85, xe - dir * 0.16, 0, zc + 0.3, dir > 0 ? -Math.PI / 2 : Math.PI / 2);
      aoFloor(len, 0.6, xm, 0.001, zc - 1.3, 0, null, 0.4); aoFloor(len, 0.6, xm, 0.001, zc + 1.3, Math.PI, null, 0.4);
      box(0.14, 0.14, 2.6, MAT.cedarDark(), x0 + dir * len * 0.4, 3.5, zc); box(0.14, 0.14, 2.6, MAT.cedarDark(), x0 + dir * len * 0.75, 3.3, zc);   // poutres d'étaiement entre les murs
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
        sunset: { hemi: ['#E9C9AE', '#6E5038', 0.42], sun: ['#FFBF86', 2.4], exp: 1.02, fog: ['#E8C29C', 90, 430] },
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
    var REEL = T.medersaReelle({ M: M, once: once, std: std, mesh: mesh, canvas: canvas, rng: rng, jitter: jitter, MAT: MAT, add: add, box: box, aoDisc: aoDisc, aoWall: aoWall, aoFloor: aoFloor });

    setTimeout(REEL.precharge, 2500);
    var B = {};

    // La rue devant la médersa : Grande Mosquée et son minaret, portail, boutique.
    B.parvis = function () {
      sky('day'); preset('day', { sun: [5, 16, 12], R: 20, center: [0, 0, -1] });
      var WW = MAT.limeWall(), OC = MAT.stuccoOchre();
      floor(32, 7, MAT.paving(), 0, 0, 0);
      // Grande Mosquée (x -15 → -4.6) et minaret
      archWall(10.4, 7.2, 0.7, [{ x: -0.2, w: 2.3, s: 2.9 }], WW, -9.8, 0, -2.95);
      panel(2.6, 4.6, MAT.dark(), -10, 0, -3.22);
      var mc = new THREE.Group(); mc.position.set(-10, 0, -2.6); add(mc);
      tileRoof(3.4, 0.9, 5.1, 4.75, mc); corbels(3.2, 4.55, 0.85, mc, 0.3);
      box(10.4, 0.25, 0.8, MAT.cedarDark(), -9.8, 7.2, -2.95);
      var mn = new THREE.Group(); mn.position.set(-9.2, 0, -10.5); add(mn);
      box(4.6, 24, 4.6, MAT.stone(), 0, 0, 0, 0, mn);
      [[0, 2.31, 0], [2.31, 0, Math.PI / 2], [-2.31, 0, -Math.PI / 2]].forEach(function (f) {
        var p = panel(3.2, 8, MAT.stuccoOchre(), f[0], 9, f[1], f[2], mn); p.castShadow = false;
        var w2 = panel(0.7, 1.4, MAT.dark(), f[0] * 1.004, 4.4, f[1] * 1.004, f[2], mn); w2.castShadow = false;
        var w3 = panel(0.7, 1.4, MAT.dark(), f[0] * 1.004, 19, f[1] * 1.004, f[2], mn); w3.castShadow = false;
      });
      box(4.8, 0.6, 4.8, MAT.tiles(), 0, 21, 0, 0, mn);
      box(4.7, 0.3, 4.7, MAT.ochre(), 0, 24, 0, 0, mn);
      box(2.2, 4, 2.2, MAT.ochre(), 0, 24.3, 0, 0, mn);
      var dome = mesh(new THREE.SphereGeometry(1.25, 20, 10, 0, TAU, 0, Math.PI / 2), MAT.tiles(), 0, 28.3, 0, 0, mn); dome.scale.y = 0.8;
      mesh(new THREE.CylinderGeometry(0.03, 0.03, 2, 6), MAT.gold(), 0, 30.2, 0, 0, mn);
      [0.26, 0.2, 0.14].forEach(function (r, i) { mesh(new THREE.SphereGeometry(r, 16, 12), MAT.gold(), 0, 29.6 + i * 0.55, 0, 0, mn); });
      // merlons du minaret, posés sur son couronnement
      [0, Math.PI / 2, Math.PI, -Math.PI / 2].forEach(function (a) {
        for (var i = 0; i < 4; i++) {
          var g = new THREE.Group(), x = -1.65 + i * 1.1;
          box(0.6, 0.4, 0.3, MAT.ochre(), 0, 0, 0, 0, g); box(0.36, 0.26, 0.26, MAT.ochre(), 0, 0.4, 0, 0, g);
          var v = new THREE.Vector3(x, 0, 2.15).applyAxisAngle(new THREE.Vector3(0, 1, 0), a);
          g.position.set(v.x, 24.3, v.z); g.rotation.y = a; mn.add(g);
        }
      });
      // Façade réelle de la médersa (x -4.6 → 9.4) : portail de pierre sculptée et auvent de cèdre (axe x = 2,4),
      // enduit rosé, assises de pierre, fontaine de zellige ; photos redressées, voir medersa-reelle.js
      REEL.rue(world, 2.4, -2.6, -7.0, 7.0); REEL.fontaine(world, -2.3, -2.6);
      box(14, 9.4, 0.5, MAT.limeWarm(), 2.4, 0, -3.35);
      // maisons nord-est
      box(5.6, 7.6, 0.6, MAT.limeWall(), 12.2, 0, -2.9);
      door(1.3, 1.9, 12.6, 0, -2.595);
      panel(0.7, 0.9, MAT.lattice(), 10.6, 3.6, -2.59); panel(0.7, 0.9, MAT.lattice(), 13.9, 4.8, -2.59);
      // côté sud : maisons, passage couvert (sabat), boutique
      box(9, 8.2, 0.6, MAT.limeWarm(), -10.5, 0, 2.9);
      door(1.2, 1.9, -11.2, 0, 2.595, Math.PI);
      panel(0.7, 0.9, MAT.lattice(), -8.2, 4.2, 2.59, Math.PI);
      archWall(2.4, 8, 0.6, [{ x: 0, w: 1.8, s: 2.2 }], MAT.limeWall(), -4.8, 0, 2.9);
      // passage couvert (sabat) : plafond de poutres, et au bout une placette au soleil
      floor(1.9, 6.2, MAT.paving(), -4.8, 0.001, 6.3);
      box(0.3, 3.0, 4.2, MAT.limeWarm(), -5.85, 0, 5.3); box(0.3, 3.0, 4.2, MAT.limeWarm(), -3.75, 0, 5.3);
      box(2.4, 5.2, 4.2, MAT.limeWall(), -4.8, 3.0, 5.3);
      ceil(1.8, 4.2, MAT.cedarDark(), -4.8, 2.98, 5.3);
      for (var sb = 0; sb < 6; sb++) box(1.8, 0.12, 0.14, MAT.cedar(), -4.8, 2.84, 3.5 + sb * 0.72);
      aoFloor(4.2, 0.5, -5.7, 0.001, 5.3, Math.PI / 2, null, 0.45); aoFloor(4.2, 0.5, -3.9, 0.001, 5.3, -Math.PI / 2, null, 0.45);
      box(6, 6.4, 0.3, MAT.limeWall(), -4.8, 0, 9.55); box(0.3, 6.4, 2.2, MAT.limeWarm(), -7.6, 0, 8.4); box(0.3, 6.4, 2.2, MAT.limeWarm(), -2.0, 0, 8.4);
      door(1.15, 1.9, -5.6, 0, 9.39, Math.PI);
      aoFloor(5.4, 0.6, -4.8, 0.001, 9.4, Math.PI, null, 0.4);
      box(8.6, 6.8, 0.6, MAT.limeWall(), 0.7, 0, 2.9);
      door(1.3, 1.95, -0.8, 0, 2.595, Math.PI);
      panel(0.7, 0.9, MAT.lattice(), 2.4, 3.8, 2.59, Math.PI);
      archWall(6, 7.2, 0.6, [{ x: -0.2, w: 2.5, s: 2.7, rect: true }], MAT.limeWarm(), 8, 0, 2.9);
      box(2.5, 2.7, 0.05, MAT.shade(), 7.8, 0, 4.9);
      box(0.05, 2.7, 2, MAT.shade(), 6.55, 0, 3.9); box(0.05, 2.7, 2, MAT.shade(), 9.05, 0, 3.9);
      ceil(2.5, 2, MAT.cedarDark(), 7.8, 2.7, 3.9);
      floor(2.5, 2, MAT.bejmat(), 7.8, 0.01, 3.9);
      box(2.3, 0.85, 0.5, MAT.cedar(), 7.8, 0, 2.55);
      [[7.2, 0.92], [7.7, 0.92], [8.3, 0.92]].forEach(function (p, i) { var bk = mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.16, 14), std({ color: ['#B4893F', '#7E4B26', '#C9A15A'][i], roughness: 0.9 }), p[0], p[1], 2.55); bk.castShadow = true; });
      box(0.5, 0.05, 0.35, MAT.paper(), 8.75, 0.85, 2.55);
      var aw = mesh(planeGeo(3, 1.2), MAT.awning(), 7.8, 3.05, 2.15); aw.rotation.x = -Math.PI / 2 + 0.45;
      [6.36, 9.24].forEach(function (x) { mesh(new THREE.CylinderGeometry(0.03, 0.035, 2.78, 8), MAT.cedar(), x, 1.39, 1.62); });   // perches de l'auvent de toile
      lamp(7.8, 2.35, 3.6, 0.6, 4);
      box(5.4, 8.6, 0.6, MAT.limeWall(), 13.3, 0, 2.9);
      door(1.2, 1.9, 13.6, 0, 2.595, Math.PI);
      // bouts de rue
      archWall(6.4, 8, 0.6, [{ x: 0, w: 2.2, s: 2.4 }], MAT.limeWall(), -15.3, 0, 0, Math.PI / 2);
      alley(-15.6, -1, 0);
      archWall(6.4, 8, 0.6, [{ x: 0.5, w: 2.0, s: 2.3 }], MAT.limeWarm(), 15.6, 0, 0, Math.PI / 2);
      alley(15.9, 1, -0.5);
      // ombres de contact au pied des façades (portes et portail laissés libres)
      [[-15, -11.3], [-8.7, 0.5], [4.3, 15]].forEach(function (r) { aoFloor(r[1] - r[0], 0.8, (r[0] + r[1]) / 2, 0, -2.6, 0, null, 0.38); aoWall(r[1] - r[0], 0.8, (r[0] + r[1]) / 2, 0, -2.6, 0, null, 0.28); });
      [[-15, -5.8], [-3.8, 6.5], [9.1, 15]].forEach(function (r) { aoFloor(r[1] - r[0], 0.8, (r[0] + r[1]) / 2, 0, 2.6, Math.PI, null, 0.38); aoWall(r[1] - r[0], 0.8, (r[0] + r[1]) / 2, 0, 2.6, Math.PI, null, 0.28); });
      return {
        walk: [[-14.6, -2.15, 15, 2.2]],
        block: [[0.6, -2.3, 4.2, -1.4], [-3.15, -2.3, -1.45, -1.85], [6.6, 2.25, 9, 2.9]],
        spawn: { start: [-11.5, 0.9, -1.35], fromCour: [2.4, -0.55, Math.PI / 2 + 0.25] },
        npc: { nour: [0.3, -1.25, 0.2], gardien: [4.85, -1.55, -0.4], marchand: [7.8, 3.3, Math.PI] },
        anchor: {
          mosquee: { p: [-10, 2.2, -2.6], r: 3.6, box: [2.6, 4, 0.6] },
          niche: { p: [-2.3, 1.7, -2.0], r: 2.6, box: [1.5, 2.6, 0.5] },
          portail: { p: [2.4, 2.4, -2.2], r: 3.4, box: [2.6, 4.2, 0.8] },
          nour: { npc: 'nour' }, gardien: { npc: 'gardien' }, marchand: { npc: 'marchand', r: 3.2 },
        },
        title: { target: [2.4, 3.2, -2.6], x0: -7, x1: 6, z: 1.7, y: 1.75 },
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
      box(1.4, 0.03, 1.0, std({ color: '#7E2C22', roughness: 1 }), 0, 0.02, -3.6);
      return {
        walk: [[-HW, -D + 0.3, HW, 0.1], [-0.85, -0.6, 0.85, 1.0]],
        pass: { sortie: [-0.85, 0.45, 0.85, 1.0] },
        block: [{ x: 0, z: -3.6, r: 0.75 }, { x: -1.2, z: -2.0, r: 0.5 }, { x: 0, z: -1.65, r: 0.5 }, { x: 1.2, z: -2.0, r: 0.5 }].concat([].concat.apply([], [-1, 1].map(function (s) {
          var a = s * (HX + 0.2); return [[a - 0.22, -D, a + 0.22, -D + 0.5], [a - 0.22, -2.72, a + 0.22, -1.98], [a - 0.22, -0.36, a + 0.22, 0.1]];   // piles des arcades
        }))),
        spawn: { fromCour: [0, -0.4, 0] },
        npc: { maitre: [0, -3.6, 0], eleve1: [-1.2, -2.0, Math.PI - 0.35], eleve2: [0, -1.65, Math.PI], eleve3: [1.2, -2.0, Math.PI + 0.35] },
        npcColor: { eleve1: '#8A6A4A', eleve2: '#6E7A5A', eleve3: '#5A6E86' },
        anchor: {
          sortie: { p: [0, 1.6, 0.4], r: 2.6, box: [1.9, 3.4, 0.6] },
          mihrab: { p: [0, 1.9, -D - 0.1], r: 4.4, box: [1.4, 3, 0.8] },
          maitre: { npc: 'maitre', r: 3.2 },
          eleves: { p: [0, 0.9, -1.85], r: 2.8, box: [3, 1.2, 1] },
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
        npc: { nour: [1.3, -0.45, 0.4] },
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

    // La terrasse au couchant : vide de la cour, minaret voisin, Salé, le fleuve, Rabat (paysage de 1341 :
    // remparts de Salé, Bou Regreg, kasbah des Oudayas, tour Hassan inachevée, océan ; rien de moderne).
    B.terrasse = function () {
      sky('sunset'); preset('sunset', { sun: SUNSET_DIR, R: 14, center: [0, 0, 0] });
      [[0, -4.7, 14, 2.6], [0, 4.7, 14, 2.6], [-5.6, 0, 2.8, 6.8], [5.6, 0, 2.8, 6.8]].forEach(function (s) { floor(s[2], s[3], MAT.roofLime(), s[0], 0, s[1]); });
      // le vide de la cour, bordé d'un muret
      [[0, -3.5, 8.4, 0], [0, 3.5, 8.4, Math.PI], [-4.2, 0, 7, Math.PI / 2], [4.2, 0, 7, -Math.PI / 2]].forEach(function (e) {
        var g = new THREE.Group(); g.position.set(e[0], 0, e[1]); g.rotation.y = e[3]; add(g);
        box(e[2], 0.5, 0.3, MAT.limeWall(), 0, 0, 0, 0, g);
        aoFloor(e[2], 0.5, 0, 0, -0.15, Math.PI, g, 0.35);
      });
      // la vraie cour, vue d'en haut, et les longs pans de tuiles vertes qui descendent vers elle
      var PC = REEL.patio(world, { leger: true }).group; PC.scale.setScalar(0.84); PC.position.y = -7.36;
      [-1, 1].forEach(function (sd) { var pr = new THREE.Group(); pr.position.set(sd * 4.15, 0, 0); pr.rotation.y = -sd * Math.PI / 2; add(pr); tileRoof(7.0, 2.55, 0.12, -0.42, pr); });
      // acrotère chaulé, chaperon arrondi
      [[0, -6.15, 14.6, 0], [0, 6.15, 14.6, Math.PI], [-7.15, 0, 12.6, Math.PI / 2], [7.15, 0, 12.6, -Math.PI / 2]].forEach(function (p) {
        var g = new THREE.Group(); g.position.set(p[0], 0, p[1]); g.rotation.y = p[3]; add(g);
        box(p[2], 1.0, 0.4, MAT.limeWall(), 0, 0, 0, 0, g);
        var cop = mesh(new THREE.CylinderGeometry(0.24, 0.24, p[2], 12, 1, false, 0, Math.PI), MAT.limeWall(), 0, 1.0, 0, 0, g); cop.rotation.z = Math.PI / 2;
        aoFloor(p[2] - 0.4, 0.55, 0, 0, 0.2, 0, g, 0.38);
      });
      // gargouilles, jarres et natte : la vie du toit
      [[-7.45, -2.0, Math.PI / 2], [7.45, 1.5, -Math.PI / 2], [3.0, 6.45, 0]].forEach(function (q) { var gq = box(0.14, 0.12, 0.6, MAT.terracotta(), q[0], 0.05, q[1], q[2]); gq.castShadow = true; });
      var jar = new THREE.LatheGeometry([[0, 0], [0.13, 0.02], [0.21, 0.18], [0.23, 0.32], [0.17, 0.5], [0.09, 0.56], [0.1, 0.62]].map(function (p) { return new THREE.Vector2(p[0], p[1]); }), 18);
      var jm = std({ color: '#9A5634', roughness: 0.85 });
      [[-6.55, -5.4, 1], [-6.1, -5.55, 0.85], [6.5, 5.3, 1.05]].forEach(function (j) { var m = mesh(jar, jm, j[0], 0, j[1]); m.scale.setScalar(j[2]); aoDisc(0.32 * j[2], j[0], 0, j[1], null, 0.5); });
      var mt = mesh(planeGeo(0.9, 1.8), MAT.carpet(), -2.4, 0.012, -4.75); mt.rotation.x = -Math.PI / 2; mt.rotation.z = Math.PI / 2 + 0.06; mt.castShadow = false;
      // trappe et échelle
      box(1.1, 0.12, 1.1, MAT.cedarDark(), 5.7, 0, -4.9);
      box(0.8, 0.02, 0.8, MAT.dark(), 5.7, 0.12, -4.9);
      box(0.05, 0.7, 0.05, MAT.cedar(), 5.45, 0.1, -4.6); box(0.05, 0.7, 0.05, MAT.cedar(), 5.95, 0.1, -4.6);
      // astrolabe sur son trépied
      var ag = new THREE.Group(); ag.position.set(2.0, 0, 4.9); ag.rotation.y = Math.PI; add(ag);
      [0, TAU / 3, 2 * TAU / 3].forEach(function (a) { var l = mesh(new THREE.CylinderGeometry(0.02, 0.025, 1.25, 6), MAT.cedarDark(), Math.sin(a) * 0.22, 0.58, Math.cos(a) * 0.22, 0, ag); l.rotation.x = Math.cos(a) * 0.18; l.rotation.z = -Math.sin(a) * 0.18; });
      var disc = mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.02, 40), MAT.bronze(), 0, 1.45, 0, 0, ag); disc.rotation.x = Math.PI / 2;
      var rim = mesh(new THREE.TorusGeometry(0.27, 0.02, 8, 40), MAT.gold(), 0, 1.45, 0, 0, ag); rim.castShadow = true;
      var ali = mesh(new THREE.BoxGeometry(0.5, 0.03, 0.01), MAT.gold(), 0, 1.45, 0.02, 0, ag); ali.rotation.z = -0.4;
      mesh(new THREE.TorusGeometry(0.04, 0.01, 6, 16), MAT.gold(), 0, 1.75, 0, 0, ag);
      aoDisc(0.45, 2.0, 0, 4.9, null, 0.45);
      // minaret de la Grande Mosquée, tout proche ; ses nefs couvertes de tuiles vertes
      var mn = new THREE.Group(); mn.position.set(-19, -8, -4); add(mn);
      box(4.6, 32, 4.6, MAT.stone(), 0, 0, 0, 0, mn);
      [[0, 2.31, 0], [2.31, 0, Math.PI / 2], [-2.31, 0, -Math.PI / 2], [0, -2.31, Math.PI]].forEach(function (f) {
        var p = panel(3.2, 8, MAT.stuccoOchre(), f[0], 17, f[1], f[2], mn); p.castShadow = false;
        var w2 = panel(0.6, 1.3, MAT.dark(), f[0] * 1.004, 10, f[1] * 1.004, f[2], mn); w2.castShadow = false;
      });
      box(4.8, 0.6, 4.8, MAT.tiles(), 0, 29, 0, 0, mn);
      merlons(-2.0, 2.0, 29.6, 2.2, 0.5, mn, MAT.stone());
      box(2.2, 4, 2.2, MAT.ochre(), 0, 32, 0, 0, mn);
      var dm = mesh(new THREE.SphereGeometry(1.25, 20, 10, 0, TAU, 0, Math.PI / 2), MAT.tiles(), 0, 36, 0, 0, mn); dm.scale.y = 0.8;
      [0.26, 0.2, 0.14].forEach(function (r, i) { mesh(new THREE.SphereGeometry(r, 16, 12), MAT.gold(), 0, 37.3 + i * 0.55, 0, 0, mn); });
      var mosq = new THREE.Group(); mosq.position.set(-27, -9, -24); add(mosq);
      box(26, 7.2, 22, MAT.limeWarm(), 0, 0, 0, 0, mosq);
      for (var nv = 0; nv < 4; nv++) { var rg = new THREE.Group(); rg.position.set(0, 7.2, -10 + nv * 4.6); mosq.add(rg); [1, -1].forEach(function (sd) { var hh = new THREE.Group(); hh.rotation.y = sd > 0 ? 0 : Math.PI; rg.add(hh); tileRoof(26, 2.3, 1.5, 0, hh); }); }

      // la médina alentour : maisons chaulées (façades et toits-terrasses), plus bas que la médersa
      var GY = -9, RZ0 = 48, RZ1 = 120, Rr = rng(77);
      var ground = mesh(new THREE.PlaneGeometry(1400, 1400), std({ color: '#CDBC9C', roughness: 1 }), 0, GY - 0.05, 0); ground.rotation.x = -Math.PI / 2; ground.castShadow = false;
      var face = std({ map: txFacade(), roughness: 0.95 }), roof = std({ map: txRoofTop(), roughness: 0.95 }), unit = new THREE.BoxGeometry(1, 1, 1);
      var town = new THREE.InstancedMesh(unit, [face, face, roof, face, face, face], 1700), M4 = new THREE.Matrix4(), col = new THREE.Color(), nT = 0;
      var tones = ['#FFFFFF', '#FAF6EE', '#F3ECDF', '#EDE2CE', '#E6D8BE'];
      for (var i = 0; i < 6000 && nT < 1700; i++) {
        var x = -230 + Rr() * 480, z = -220 + Rr() * 520;
        if (Math.abs(x) < 9 && Math.abs(z) < 8) continue;                                   // la médersa
        if (x > -42 && x < -12 && z > -37 && z < 2) continue;                               // la Grande Mosquée
        if (z > RZ0 - 9 && z < RZ1 + 4) continue;                                           // fleuve, berges, remparts
        if (Math.hypot(x + 58, z - 172) < 26) continue;                                     // esplanade de la tour Hassan
        var far2 = Math.hypot(x, z), rab = z > RZ1, w = 4 + Rr() * 6, d = 4 + Rr() * 6;
        var top = rab ? 2 + Rr() * 7 : far2 < 30 ? 6 + Rr() * 2.4 : z > 25 ? 2.5 + Rr() * 2 : 4 + Rr() * 4.5;   // plus bas vers le fleuve : la vue passe
        M4.makeRotationY((Rr() - 0.5) * 0.14); M4.scale(new THREE.Vector3(w, top, d)); M4.setPosition(x, GY + top / 2, z);
        town.setMatrixAt(nT, M4); town.setColorAt(nT, col.set(tones[(Rr() * tones.length) | 0])); nT++;
      }
      town.count = nT; town.instanceMatrix.needsUpdate = true; town.receiveShadow = true; town.raycast = function () {}; add(town);
      // jardins et palmiers
      var trees = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), std({ color: '#5A7444', roughness: 1 }), 140), nTr = 0;
      for (var t2 = 0; t2 < 800 && nTr < 140; t2++) {
        var tx = -200 + Rr() * 420, tz = -200 + Rr() * 480;
        if (Math.hypot(tx, tz) < 30 || (tz > RZ0 - 10 && tz < RZ1 + 3)) continue;
        var s3 = 1.8 + Rr() * 2.2; M4.makeScale(s3, s3 * 0.85, s3); M4.setPosition(tx, GY + 2 + s3 * 0.6, tz); trees.setMatrixAt(nTr++, M4);
      }
      trees.count = nTr; trees.instanceMatrix.needsUpdate = true; trees.raycast = function () {}; add(trees);
      // le Bou Regreg, l'océan, les remparts de Salé, la rive de Rabat
      var river = mesh(new THREE.PlaneGeometry(900, RZ1 - RZ0), std({ color: '#4E7478', roughness: 0.12, metalness: 0.2 }), 200, GY - 0.02, (RZ0 + RZ1) / 2); river.rotation.x = -Math.PI / 2; river.castShadow = false;
      var sea = mesh(new THREE.PlaneGeometry(900, 1400), std({ color: '#466C80', roughness: 0.16, metalness: 0.2 }), -700, GY - 0.03, 0); sea.rotation.x = -Math.PI / 2; sea.castShadow = false;
      var sand = mesh(new THREE.PlaneGeometry(26, 1400), std({ color: '#D8C49E', roughness: 1 }), -238, GY - 0.04, 0); sand.rotation.x = -Math.PI / 2; sand.castShadow = false;
      var wallM = std({ map: retile(txStoneBlocks().map, [3, 3]), color: '#E9CFA9', roughness: 0.95 });
      box(440, 3.2, 2.4, wallM, -10, GY, RZ0 - 5);
      var merl = new THREE.InstancedMesh(unit, wallM, 290), nM = 0;
      for (var mx = -228; mx < 210 && nM < 290; mx += 1.5) { M4.makeScale(0.75, 0.8, 0.6); M4.setPosition(mx, GY + 3.6, RZ0 - 4.2); merl.setMatrixAt(nM++, M4); }
      merl.count = nM; merl.instanceMatrix.needsUpdate = true; merl.raycast = function () {}; add(merl);
      for (var tw = -210; tw < 200; tw += 42) box(5.5, 4.6, 5.5, wallM, tw, GY, RZ0 - 5);
      // d'autres minarets et toits de tuiles vertes dans la médina (mosquées de quartier, zaouïas)
      [[38, -46, 1], [-70, -88, 0.8], [96, -20, 0.9], [-120, -30, 0.75], [60, -140, 0.7], [-30, -150, 0.8]].forEach(function (q) {
        var gq = new THREE.Group(); gq.position.set(q[0], GY, q[1]); gq.scale.setScalar(q[2]); add(gq);
        box(10, 6, 9, MAT.limeWarm(), 0, 0, 0, 0, gq);
        var pr = mesh(new THREE.ConeGeometry(6.6, 3.2, 4), MAT.tiles(), 0, 7.6, 0, Math.PI / 4, gq); pr.scale.z = 0.9;
        box(2.6, 16, 2.6, MAT.limeWall(), 4.6, 0, -3.4, 0, gq); box(2.8, 0.4, 2.8, MAT.tiles(), 4.6, 15, -3.4, 0, gq);
        box(1.3, 2.2, 1.3, MAT.limeWall(), 4.6, 16, -3.4, 0, gq);
        mesh(new THREE.SphereGeometry(0.7, 12, 8, 0, TAU, 0, Math.PI / 2), MAT.tiles(), 4.6, 18.2, -3.4, 0, gq);
      });
      box(80, 10, 4, wallM, -180, GY, RZ1 + 6); box(4, 10, 46, wallM, -218, GY, RZ1 + 28); box(12, 14, 8, wallM, -160, GY, RZ1 + 6);   // kasbah des Oudayas
      var hassan = mesh(new THREE.BoxGeometry(16, 44, 16), std({ map: txHassan(), roughness: 0.9 }), -58, GY + 22, 172);                 // tour Hassan, inachevée
      var hTop = mesh(new THREE.BoxGeometry(16.4, 0.8, 16.4), std({ color: '#B88C5C', roughness: 1 }), -58, GY + 44.4, 172); hTop.castShadow = false;
      hassan.castShadow = false;
      return {
        walk: [[-6.7, -5.75, 6.7, -3.85], [-6.7, 3.85, 6.7, 5.75], [-6.7, -5.75, -4.55, 5.75], [4.55, -5.75, 6.7, 5.75]],
        pass: { trappe: [4.8, -5.7, 6.6, -4.0] },
        // les trois repères du paysage : minaret voisin, le fleuve, la tour Hassan sur l'autre rive
        huntPos: { minaret: [-16.5, 18, -4], regreg: [-14, GY + 0.5, 96], rabat: [-58, GY + 30, 163.5] },
        huntSize: 13, huntSizes: { minaret: 2.6, regreg: 10 },
        huntView: [0, 4.6, Math.PI, 0.08],
        block: [[5.1, -5.5, 6.3, -4.3], { x: 2.0, z: 4.9, r: 0.45 }, { x: -6.35, z: -5.45, r: 0.45 }, { x: 6.5, z: 5.3, r: 0.3 }],
        spawn: { fromEtages: [5.0, -3.9, 2.45] },
        npc: { nour: [-1.6, 4.6, Math.PI], muwaqqit: [3.0, 4.55, Math.PI] },
        anchor: {
          trappe: { p: [5.7, 0.3, -4.9], r: 2.2, box: [1.1, 0.6, 1.1] },
          astrolabe: { p: [2.0, 1.4, 4.9], r: 2.4, box: [0.7, 1.6, 0.7] },
          nour: { npc: 'nour' }, muwaqqit: { npc: 'muwaqqit' },
        },
        sound: 'vent',
      };
    };

    /* ---------- personnages qui parlent ---------- */
    // Celui qui parle ouvre la bouche au rythme des syllabes, hoche la tête et fait des gestes ;
    // les autres respirent, regardent autour d'eux, et acquiescent quand le joueur répond.
    var speaker = null;
    function lerp(a, b, k) { return a + (b - a) * k; }
    function animateTalk(n, t, dt) {
      var u = n.fig.userData, talking = speaker && n.who === speaker, k = Math.min(1, dt * 8), ph = n.phase;
      if (u.mouth) {
        var open = talking ? 0.15 + 0.85 * Math.abs(Math.sin(t * 11 + ph) * Math.sin(t * 4.3 + ph * 2)) : 0.08;
        u.mouth.scale.y = lerp(u.mouth.scale.y, open, Math.min(1, dt * 18));
      }
      if (u.headG) {
        var nod = talking ? Math.sin(t * 3.1 + ph) * 0.07 + 0.03 : (speaker === 'player' ? Math.max(0, Math.sin(t * 2.2)) * 0.09 : Math.sin(t * 0.7 + ph) * 0.02);
        var turn = talking ? Math.sin(t * 1.3 + ph) * 0.12 : Math.sin(t * 0.35 + ph) * 0.18;
        u.headG.rotation.x = lerp(u.headG.rotation.x, nod, k);
        u.headG.rotation.y = lerp(u.headG.rotation.y, turn, k * 0.5);
        u.headG.rotation.z = lerp(u.headG.rotation.z, talking ? Math.sin(t * 1.7 + ph) * 0.04 : 0, k);
      }
      if (u.arms) u.arms.forEach(function (a, i) {
        if (!a) return;
        var side = i ? 1 : -1, lift = 0, out = 0;
        if (talking && !u.seated) {
          var w = Math.sin(t * (i ? 2.3 : 1.7) + ph + i);
          lift = (i ? -0.55 : -0.2) + w * (i ? 0.28 : 0.12);
          out = side * (0.08 + Math.max(0, w) * (i ? 0.12 : 0.05));
        }
        a.rotation.x = lerp(a.rotation.x, lift, k * 0.6);
        a.rotation.z = lerp(a.rotation.z, out, k * 0.6);
      });
    }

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

    // Décor fixe : les éléments qui partagent la même matière sont réunis en un seul objet. L'image est la
    // même, avec beaucoup moins d'appels de dessin (petits ordinateurs, tablettes).
    function fusionner(root) {
      root.updateMatrixWorld(true);
      var inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), lots = {}, m4 = new THREE.Matrix4(), n3 = new THREE.Matrix3(), v = new THREE.Vector3();
      root.traverse(function (o) {
        if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material) || o.userData.only || !o.visible) return;
        var a = o.geometry.attributes, ombre = o.renderOrder === 1 && o.material.isMeshBasicMaterial;   // ombre de contact posée à plat
        if (!a.position || !a.normal || !a.uv || (!ombre && (o.renderOrder || o.material.transparent || Object.prototype.hasOwnProperty.call(o, 'raycast')))) return;
        var k = [o.material.uuid, o.userData.hunt || '', o.castShadow, o.receiveShadow, ombre].join('|');
        (lots[k] = lots[k] || []).push(o);
      });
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

    function load(id, ctx) {
      clear();
      curId = id;
      lay = B[id]();
      lay.id = id;
      fusionner(world);
      // reflets du ciel dehors (jour, couchant) ; à l'intérieur et la nuit, pas de reflets
      if (T.rendu3d) T.rendu3d.environment(renderer, scene, envKind === 'day' || envKind === 'sunset' ? txSky(envKind) : null, 0.55);
      if (post) post.refresh();
      var npcDefs = {};
      (ctx && ctx.npcs || []).forEach(function (n) { npcDefs[n.who] = n; });
      // personnages
      Object.keys(lay.npc || {}).forEach(function (k) {
        var who = k.replace(/\d+$/, ''), p = lay.npc[k], fig = figure(who, lay.npcColor && lay.npcColor[k] ? { robe: lay.npcColor[k] } : null);
        fig.position.set(p[0], 0, p[1]); fig.rotation.y = p[2] || 0; world.add(fig);
        npcs.push({ key: k, who: who, fig: fig, x: p[0], z: p[1], yaw0: p[2] || 0, def: npcDefs[who] || null, seated: fig.userData.seated, phase: Math.random() * 6 });
      });
      // objets du jeu
      (ctx && ctx.objects || []).forEach(function (def) {
        var a = lay.anchor && lay.anchor[def.id];
        if (!a) return;
        var o = { def: def, r: a.r || 2.6, npc: null, mesh: a.mesh || null };
        if (a.npc) {
          var n = npcs.filter(function (x) { return x.key === a.npc; })[0];
          if (!n) return;
          o.npc = n; o.pos = new THREE.Vector3(n.x, n.fig.userData.head - 0.25, n.z); o.r = a.r || 2.8;
          o.size = n.seated ? [1.1, 1.3, 1.1] : [0.8, 1.9, 0.8];
          o.top = n.fig.userData.head + 0.45;
        } else {
          o.pos = new THREE.Vector3(a.p[0], a.p[1], a.p[2]); o.size = a.box || [1, 1.6, 1]; o.top = a.p[1] + o.size[1] / 2 + 0.35;
        }
        var px = new THREE.Mesh(new THREE.BoxGeometry(o.size[0], o.size[1], o.size[2]), new THREE.MeshBasicMaterial());
        px.visible = false; px.userData.obj = o;
        px.position.set(o.pos.x, o.npc ? o.size[1] / 2 : o.pos.y, o.pos.z);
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
      return lay;
    }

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
      P.x = s[0]; P.z = s[1]; P.yaw = s[2]; P.pitch = s[3] != null ? s[3] : -0.04;
      walkTo = approachO = null;
      passIn = passAt(P.x, P.z);
    }

    function refresh() {
      npcs.forEach(function (n) { n.fig.visible = n.def && n.def.show ? !!n.def.show() : true; });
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
      if (!insideWalk(x, z, m)) return false;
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
    function faceTo(o) { var dx = o.pos.x - P.x, dz = o.pos.z - P.z; P.yaw = Math.atan2(-dx, -dz); }
    function approach(o) {
      var dx = o.pos.x - P.x, dz = o.pos.z - P.z, d = Math.hypot(dx, dz) || 1;
      walkTo = { x: o.pos.x - dx / d * Math.min(o.r * 0.55, 1.3), z: o.pos.z - dz / d * Math.min(o.r * 0.55, 1.3) };
      approachO = o; stuck = 0;
    }
    function arrive() {
      var o = approachO; walkTo = null; approachO = null;
      if (o && o.on && distTo(o) <= o.r + 0.6) { faceTo(o); hooks.interact(o.def); }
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
      raycaster.far = 400;
      if (!objectsOnly && hunt) {
        // les étincelles de la chasse restent cliquables même derrière un muret
        var hh = raycaster.intersectObjects([proxies], true).filter(function (h) { return h.object.userData.huntProxy; })[0];
        if (hh) return { hunt: hh.object.userData.huntProxy, point: hh.point };
      }
      raycaster.far = 60;
      var hits = raycaster.intersectObjects(objectsOnly ? [proxies] : [proxies, world], true);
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
      if (h.obj) { if (distTo(h.obj) <= h.obj.r) { faceTo(h.obj); hooks.interact(h.obj.def); } else approach(h.obj); return; }
      if (h.normal && h.normal.y > 0.6 && insideWalk(h.point.x, h.point.z, 0.22)) {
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
      P.pitch = Math.max(-0.8, Math.min(0.9, Math.atan2(p[1] - EYE, Math.hypot(dx, dz))));
    }

    /* ---------- portraits des personnages (pour les dialogues) ---------- */

    var PORTRAIT = {};
    function portrait(who) {
      if (PORTRAIT[who]) return PORTRAIT[who];
      try {
        var size = 160, rt = new THREE.WebGLRenderTarget(size, size, { encoding: THREE.sRGBEncoding });
        var ps = new THREE.Scene(); ps.background = new THREE.Color('#E8DAC0');
        var fig = figure(who, { pose: 'stand' }); ps.add(fig);
        ps.add(new THREE.HemisphereLight('#FFFFFF', '#8A6A4A', 0.9));
        var dl = new THREE.DirectionalLight('#FFF1DC', 1.4); dl.position.set(1.2, 2.4, 2.2); ps.add(dl);
        var hy = fig.userData.head, pc = new THREE.PerspectiveCamera(24, 1, 0.1, 10);
        pc.position.set(0.22, hy + 0.04, 1.15); pc.lookAt(0, hy - 0.08, 0);
        var tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping;
        renderer.setRenderTarget(rt); renderer.render(ps, pc); renderer.setRenderTarget(null);
        renderer.toneMapping = tm;
        var buf = new Uint8Array(size * size * 4); renderer.readRenderTargetPixels(rt, 0, 0, size, size, buf);
        var c = canvas(size), g = c.getContext('2d'), img = g.createImageData(size, size);
        for (var y = 0; y < size; y++) img.data.set(buf.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4);
        g.putImageData(img, 0, 0);
        disposeTree(fig); rt.dispose();
        PORTRAIT[who] = c.toDataURL();
      } catch (e) { PORTRAIT[who] = ''; }
      return PORTRAIT[who];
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
        var k = (now - show.t0) / 1000, ti = lay.title, u = reduceMotion ? 0.35 : 0.5 - 0.5 * Math.cos(k * 0.07);
        camera.position.set(ti.x0 + (ti.x1 - ti.x0) * u, ti.y + Math.sin(k * 0.2) * 0.04, ti.z);
        camera.lookAt(ti.target[0], ti.target[1], ti.target[2]);
      } else {
        if (active) move(dt); else { walkTo = approachO = null; walking = false; }
        updateFocus();
        camera.position.set(P.x, EYE + bob, P.z);
        camera.rotation.set(P.pitch, P.yaw, 0);
      }
      npcs.forEach(function (n) {
        if (!n.fig.visible) return;
        if (!n.seated) {
          var dx = P.x - n.x, dz = P.z - n.z, d = Math.hypot(dx, dz), target = d < 4.5 && !show ? Math.atan2(dx, dz) : n.yaw0;
          n.fig.rotation.y += angDiff(n.fig.rotation.y, target) * Math.min(1, dt * 3);
        }
        n.fig.scale.y = 1 + Math.sin(t * 1.9 + n.phase) * 0.006;
        animateTalk(n, t, dt);
      });
      objs.forEach(function (o) { if (o.marker.visible) o.marker.position.y = o.top + Math.sin(t * 2.4) * 0.06; });
      huntMarks.forEach(function (m) { if (m.userData.huntSpark) { var k = m.userData.huntSpark * (0.9 + Math.sin(t * 4) * 0.15); m.scale.set(k, k, 1); } });
      if (hintS && hintS.visible) { hintT -= dt; var sc = 0.7 + Math.sin(t * 8) * 0.2; hintS.scale.set(sc, sc, 1); if (hintT <= 0) hintS.visible = false; }
      if (ring && ring.visible) { ringT -= dt * 1.5; ring.material.opacity = Math.max(0, ringT); if (ringT <= 0) ring.visible = false; }
      if (candle) { var fl = 0.9 + Math.random() * 0.18; candle.intensity = 1.6 * fl; flame.scale.set(0.085 * fl, 0.13 * fl, 1); }
      if (lay.tick) lay.tick(t, dt);
      if (++frameN % 6 === 0) renderer.shadowMap.needsUpdate = true;
      renderer.render(scene, camera);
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
      if (distTo(focus) <= focus.r) { faceTo(focus); hooks.interact(focus.def); } else approach(focus);
      return true;
    }

    return {
      load: load, spawn: spawn, refresh: refresh, frame: frame, key: key, stop: stop, act: act,
      setHunt: setHunt, hint: hint,
      huntView: function () { if (lay && lay.huntView) { var v = lay.huntView; P.x = v[0]; P.z = v[1]; P.yaw = v[2]; P.pitch = v[3]; walkTo = approachO = null; } }, portrait: portrait, showcase: showcase, resize: resize,
      // personnage qui parle (clé « who »), « player » quand c'est le joueur, null sinon
      talking: function (who) { speaker = who || null; },
      get id() { return curId; },
      pos: function () { return { x: +P.x.toFixed(2), z: +P.z.toFixed(2), yaw: +P.yaw.toFixed(3) }; },
      setPos: function (p) { if (p && isFinite(p.x) && isFinite(p.z) && insideWalk(p.x, p.z, 0.2)) { P.x = p.x; P.z = p.z; P.yaw = p.yaw || 0; passIn = passAt(P.x, P.z); } },
      interactById: function (id) { var o = objs.filter(function (x) { return x.def.id === id; })[0]; if (o && o.on) { faceTo(o); hooks.interact(o.def); return true; } return false; },
      screenOf: function (id) { var p = lay && lay.huntPos && lay.huntPos[id]; if (!p) return null; tmp.set(p[0], p[1], p[2]).project(camera); var r = cvs.getBoundingClientRect(); return { x: r.left + (tmp.x + 1) / 2 * r.width, y: r.top + (1 - tmp.y) / 2 * r.height }; },
      huntClick: function (id) { if (hunt && hunt.left.indexOf(id) !== -1) { hooks.hunt(id); return true; } return false; },
      debug: function () { return { P: P, camera: camera, focus: focus && focus.def.id, objs: objs.map(function (o) { return o.def.id + (o.on ? '' : '(off)'); }) }; },
    };
  }

  T.monde3d = { supported: supported, create: create, figure: figure }; // figure : aussi utile pour les essais
})();
