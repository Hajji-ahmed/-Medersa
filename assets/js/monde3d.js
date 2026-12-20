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

  // Bandeau épigraphique : formules courantes du décor mérinide, en relief.
  function txEpigraph() {
    return once('epi', function () {
      var W = 1024, H = 128, c = canvas(W, H), b = canvas(W, H);
      var out = { map: tex(c, true, [2.4, 0.32]), bump: tex(b, false, [2.4, 0.32]) };
      function draw() {
        [c.getContext('2d'), b.getContext('2d')].forEach(function (x, i) {
          x.fillStyle = i ? '#303030' : '#D5C19C'; x.fillRect(0, 0, W, H);
          x.fillStyle = i ? '#FFFFFF' : '#F2E6CD';
          x.fillRect(0, 8, W, 9); x.fillRect(0, H - 17, W, 9);
          x.font = '700 62px Amiri, "Noto Naskh Arabic", "Times New Roman", serif';
          x.textAlign = 'center'; x.textBaseline = 'middle'; x.direction = 'rtl';
          ['الملك لله', 'اليمن والإقبال'].forEach(function (t, j) {
            var px = W * (0.25 + j * 0.5);
            if (!i) { x.fillStyle = 'rgba(80,50,20,.4)'; x.fillText(t, px + 2, H / 2 + 5); x.fillStyle = '#F4E9D2'; }
            x.fillText(t, px, H / 2 + 2);
          });
        });
        out.map.needsUpdate = out.bump.needsUpdate = true;
      }
      draw();
      if (document.fonts && document.fonts.load) document.fonts.load('700 62px Amiri', 'الملك لله').then(draw, function () {});
      return out;
    });
  }

  // Zellige : grandes étoiles à huit branches, étoiles noires, losanges bleus.
  function txZellige() {
    return once('zel', function () {
      var S = 512, c = canvas(S), g = c.getContext('2d'), b = canvas(S), h = b.getContext('2d'), R = rng(7), q = S / 2, shapes = [];
      g.fillStyle = '#F0EBDF'; g.fillRect(0, 0, S, S);
      h.fillStyle = '#FFFFFF'; h.fillRect(0, 0, S, S);
      function piece(pts, col) { poly(g, pts); g.fillStyle = jitter(col, R, 0.1); g.fill(); shapes.push(pts); }
      for (var i = -1; i <= 2; i++) for (var j = -1; j <= 2; j++) {
        var x = i * q, y = j * q;
        piece(starPts(x, y, q * 0.44, q * 0.34, 0), '#1E6B52');
        piece(starPts(x, y, q * 0.2, q * 0.155, Math.PI / 8), '#D9A441');
        piece(starPts(x + q / 2, y + q / 2, q * 0.23, q * 0.17, Math.PI / 8), '#161616');
        var r = q * 0.09;
        piece([[x + q / 2 - r * 1.7, y], [x + q / 2, y - r], [x + q / 2 + r * 1.7, y], [x + q / 2, y + r]], '#1D5866');
        piece([[x, y + q / 2 - r * 1.7], [x + r, y + q / 2], [x, y + q / 2 + r * 1.7], [x - r, y + q / 2]], '#1D5866');
      }
      // joints entre petits carreaux blancs
      g.strokeStyle = 'rgba(70,60,50,.28)'; g.lineWidth = 1.5;
      for (var t = 0; t <= S; t += q / 4) { g.beginPath(); g.moveTo(t, 0); g.lineTo(t, S); g.moveTo(0, t); g.lineTo(S, t); g.stroke(); }
      shapes.forEach(function (p) { poly(g, p); g.fill(); });
      // redessiner les pièces par-dessus la grille
      R = rng(7); shapes.length = 0;
      for (i = -1; i <= 2; i++) for (j = -1; j <= 2; j++) {
        x = i * q; y = j * q;
        piece(starPts(x, y, q * 0.44, q * 0.34, 0), '#1E6B52');
        piece(starPts(x, y, q * 0.2, q * 0.155, Math.PI / 8), '#D9A441');
        piece(starPts(x + q / 2, y + q / 2, q * 0.23, q * 0.17, Math.PI / 8), '#161616');
        r = q * 0.09;
        piece([[x + q / 2 - r * 1.7, y], [x + q / 2, y - r], [x + q / 2 + r * 1.7, y], [x + q / 2, y + r]], '#1D5866');
        piece([[x, y + q / 2 - r * 1.7], [x + r, y + q / 2], [x, y + q / 2 + r * 1.7], [x - r, y + q / 2]], '#1D5866');
      }
      g.lineWidth = 3.5; g.strokeStyle = 'rgba(50,40,30,.6)';
      h.lineWidth = 4; h.strokeStyle = '#000000';
      shapes.forEach(function (p) { poly(g, p); g.stroke(); poly(h, p); h.stroke(); });
      h.lineWidth = 1.5;
      for (t = 0; t <= S; t += q / 4) { h.beginPath(); h.moveTo(t, 0); h.lineTo(t, S); h.moveTo(0, t); h.lineTo(S, t); h.stroke(); }
      mottle(g, S, S, rng(17), 0.05, 0.05);
      return { map: tex(c, true, [0.5, 0.5]), bump: tex(soften(b, 1), false, [0.5, 0.5]) };
    });
  }
  // Losanges vert, noir et blanc des piliers de la cour.
  function txZelCol() {
    return once('zcol', function () {
      var S = 256, c = canvas(S), g = c.getContext('2d'), b = canvas(S), h = b.getContext('2d'), R = rng(9), n = 3, w = S / n;
      g.fillStyle = '#F2EEE4'; g.fillRect(0, 0, S, S);
      h.fillStyle = '#FFFFFF'; h.fillRect(0, 0, S, S);
      for (var i = -1; i <= n; i++) for (var j = -1; j <= 2 * n; j++) {
        var cx = i * w + (Math.abs(j) % 2 ? w / 2 : 0), cy = j * w / 2;
        var pts = [[cx, cy - w / 2], [cx + w / 2, cy], [cx, cy + w / 2], [cx - w / 2, cy]];
        var m = ((i % 3) + 3 + (Math.abs(j) % 2 ? 1 : 0)) % 3;
        var col = Math.abs(j) % 2 ? ['#1F6E54', '#151515', '#F2EEE4'][m] : ['#F2EEE4', '#1F6E54', '#151515'][m];
        poly(g, pts); g.fillStyle = jitter(col, R, 0.08); g.fill();
        g.lineWidth = 3; g.strokeStyle = 'rgba(40,30,20,.55)'; g.stroke();
        poly(h, pts); h.lineWidth = 3; h.strokeStyle = '#000000'; h.stroke();
      }
      mottle(g, S, S, rng(19), 0.04, 0.05);
      return { map: tex(c, true, [0.27, 0.27]), bump: tex(soften(b, 1), false, [0.27, 0.27]) };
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
      g.fillStyle = '#6A4224';
      for (var i = 0; i < n; i++) { g.fillRect(i * w + w / 2 - 4, 0, 8, S); g.fillRect(0, i * w + w / 2 - 4, S, 8); }
      for (i = 0; i < n; i++) for (var j = 0; j < n; j++) {
        grd = g.createRadialGradient(i * w + w / 2 - 2, j * w + w / 2 - 2, 1, i * w + w / 2, j * w + w / 2, 9);
        grd.addColorStop(0, '#A46B3E'); grd.addColorStop(1, '#5A361C');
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
        if (edge < 2.6) { d[p] = 96 * f; d[p + 1] = 84 * f; d[p + 2] = 70 * f; }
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
  function txCarpet() {
    return once('car', function () {
      var S = 512, c = canvas(S), g = c.getContext('2d'), R = rng(61), w = S / 4;
      g.fillStyle = '#8A2A20'; g.fillRect(0, 0, S, S);
      for (var i = 0; i <= 4; i++) for (var j = 0; j <= 4; j++) {
        var cx = i * w, cy = j * w;
        poly(g, [[cx, cy - w * 0.42], [cx + w * 0.42, cy], [cx, cy + w * 0.42], [cx - w * 0.42, cy]]); g.fillStyle = '#5E1A14'; g.fill();
        poly(g, [[cx, cy - w * 0.3], [cx + w * 0.3, cy], [cx, cy + w * 0.3], [cx - w * 0.3, cy]]); g.fillStyle = '#C99A3B'; g.fill();
        poly(g, [[cx, cy - w * 0.17], [cx + w * 0.17, cy], [cx, cy + w * 0.17], [cx - w * 0.17, cy]]); g.fillStyle = '#1D3557'; g.fill();
        g.fillStyle = '#EFE3C8'; g.fillRect(cx + w / 2 - 6, cy + w / 2 - 6, 12, 12);
      }
      g.strokeStyle = 'rgba(30,8,5,.35)'; g.lineWidth = 3;
      for (i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * w + w / 2, 0); g.lineTo(i * w + w / 2, S); g.stroke(); }
      mottle(g, S, S, R, 0.12, 0.22);
      return { map: tex(c, true, [1.3, 1.3]) };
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
  var photoLoader = new THREE.TextureLoader();
  // Les plans et boîtes du jeu ont des coordonnées de texture en mètres : on cale la photo sur la taille de la surface.
  function photoTex(url, w, h) { return once('photo:' + url, function () { var t = photoLoader.load(url); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; t.repeat.set(1 / w, 1 / h); return t; }); }
  // Sol de zellige en damier noir et blanc, comme dans la cour (photos de la médersa)
  function txChecker() {
    return once('checker', function () {
      var S = 256, c = canvas(S), g = c.getContext('2d'), n = 4, q = S / n, R = rng(17);
      for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) {
        var v = R() * 12;
        g.fillStyle = (i + j) % 2 ? 'rgb(' + (230 + v / 2) + ',' + (228 + v / 2) + ',' + (220 + v / 2) + ')' : 'rgb(' + (26 + v) + ',' + (30 + v) + ',' + (32 + v) + ')';
        g.fillRect(i * q, j * q, q, q);
      }
      g.strokeStyle = 'rgba(150,140,125,.8)'; g.lineWidth = 2;
      for (var k = 0; k <= n; k++) { g.beginPath(); g.moveTo(k * q, 0); g.lineTo(k * q, S); g.stroke(); g.beginPath(); g.moveTo(0, k * q); g.lineTo(S, k * q); g.stroke(); }
      return { map: tex(c, true, [0.5, 0.5]) };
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
  function txSky(kind) {
    return once('sky' + kind, function () {
      var c = canvas(8, 512), g = c.getContext('2d'), lg = g.createLinearGradient(0, 0, 0, 512);
      var stops = {
        day: [[0, '#4F86C0'], [0.32, '#8DB8DB'], [0.47, '#D9E6EC'], [0.5, '#EFEBE1'], [1, '#C9BBA2']],
        sunset: [[0, '#B9805E'], [0.3, '#DDA172'], [0.44, '#F1CB9A'], [0.5, '#F8E2C0'], [1, '#A88866']],
        night: [[0, '#03060F'], [0.36, '#0B1430'], [0.49, '#26365C'], [0.5, '#1A2238'], [1, '#05070D']],
      }[kind];
      stops.forEach(function (s) { lg.addColorStop(s[0], s[1]); });
      g.fillStyle = lg; g.fillRect(0, 0, 8, 512);
      var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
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
    rough: function () { return M('rough', function () { return surf(txPlaster('rw', '#CDB394', 9, [1.2, 1.2], 0.28), { bumpScale: 0.005 }); }); },
    stucco: function () { return M('stucco', function () { return surf(txStucco('st', '#D8C6A3', '#F3E7D0', 4, [0.7, 0.7]), { bumpScale: 0.012 }); }); },
    stuccoOchre: function () { return M('stuccoO', function () { return surf(txStucco('sto', '#C2914F', '#E4BD82', 6, [0.7, 0.7]), { bumpScale: 0.012 }); }); },
    epigraph: function () { return M('epi', function () { return surf(txEpigraph(), { bumpScale: 0.008 }); }); },
    zellige: function () { return M('zel', function () { return surf(txZellige(), { bumpScale: 0.002, roughness: 0.32 }); }); },
    stoneBlocks: function () { return M('stoneBlocks', function () { return std({ map: txStoneBlocks().map, roughness: 0.92 }); }); },
    portal: function () { return M('portalPhoto', function () { return std({ map: photoTex('assets/img/tex/portail-1341.jpg', 4.0, 5.0 * 896 / 903), color: '#FFF6EA', roughness: 0.85 }); }); },
    canopy: function () { return M('canopyPhoto', function () { return std({ map: photoTex('assets/img/tex/auvent.jpg', 4.5, 1.2), color: '#FFF2E2', roughness: 0.8 }); }); },
    checker: function () { return M('checker', function () { return std({ map: txChecker().map, roughness: 0.4 }); }); },
    zelFloor: function () { return M('zelF', function () { var t = txZellige(); return std({ map: retile(t.map, [0.9, 0.9]), bumpMap: retile(t.bump, [0.9, 0.9]), bumpScale: 0.0015, roughness: 0.4 }); }); },
    zelCol: function () { return M('zcol', function () { return surf(txZelCol(), { bumpScale: 0.002, roughness: 0.3 }); }); },
    bejmat: function () { return M('bej', function () { return surf(txBejmat(), { bumpScale: 0.003, roughness: 0.55 }); }); },
    cedar: function () { return M('cedar', function () { return surf(txCedar('ce', '#8C5A31', 21), { bumpScale: 0.0015, roughness: 0.72 }); }); },
    cedarDark: function () { return M('cedarD', function () { return surf(txCedar('ced', '#5C3820', 22), { bumpScale: 0.0015, roughness: 0.75 }); }); },
    carved: function () { return M('carved', function () { return surf(txCedar('cc', '#8A562D', 23, true), { bumpScale: 0.008, roughness: 0.7 }); }); },
    lattice: function () { return M('lat', function () { return std({ map: txLattice().map, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.7 }); }); },
    tiles: function () { return M('tiles', function () { return surf(txTiles(), { bumpScale: 0.008, roughness: 0.3, metalness: 0.05 }); }); },
    paving: function () { return M('pav', function () { return surf(txPaving(), { bumpScale: 0.012, roughness: 0.95 }); }); },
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
    awning: function () { return M('awning', function () { return std({ color: '#C2462E', roughness: 0.95, side: THREE.DoubleSide }); }); },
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
        day: { hemi: ['#DCEAF6', '#B89B77', 0.7], sun: ['#FFF0D6', 2.6], exp: 1.0, fog: ['#E4E1D6', 45, 260] },
        sunset: { hemi: ['#F6D7B6', '#7A5A40', 0.62], sun: ['#FFC48A', 2.4], exp: 1.05, fog: ['#EDC9A0', 70, 320] },
        interior: { hemi: ['#EADCC3', '#4A3626', 0.42], sun: ['#FFE6C2', 1.4], exp: 1.15 },
        night: { hemi: ['#3A4A72', '#140E0A', 0.4], sun: ['#A9BCFF', 0.7], exp: 1.35 },
        dark: { hemi: ['#28304A', '#0A0705', 0.08], sun: null, exp: 1.25 },
      }[kind];
      renderer.toneMappingExposure = P0.exp;
      scene.fog = P0.fog ? new THREE.Fog(P0.fog[0], P0.fog[1], P0.fog[2]) : null;
      scene.background = new THREE.Color(kind === 'night' || kind === 'dark' ? '#05070C' : '#D8D2C4');
      add(new THREE.HemisphereLight(P0.hemi[0], P0.hemi[1], P0.hemi[2]));
      if (P0.sun) {
        var sun = new THREE.DirectionalLight(P0.sun[0], P0.sun[1]), c = o.center || [0, 0, 0], p = o.sun || [6, 14, 8], R = o.R || 12;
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

    var B = {};

    // La rue devant la médersa : Grande Mosquée et son minaret, portail, boutique.
    B.parvis = function () {
      sky('day'); preset('day', { sun: [5, 16, 12], R: 20, center: [0, 0, -1] });
      var WW = MAT.whitewash(), OC = MAT.stuccoOchre();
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
      // Façade de la médersa en pierre ocre (x -4.6 → 9.4), comme la façade réelle, et portail (x ≈ 2.4)
      var ST = MAT.stoneBlocks();
      box(4.6, 9.4, 0.6, ST, -2.3, 0, -2.9);
      box(4.6, 9.4, 0.6, ST, 7.1, 0, -2.9);
      box(4.8, 9.4, 0.6, ST, 2.4, 0, -2.9);
      // le portail réel : cadre de pierre sculpté et porte (photo de la médersa, restituée « neuve » en 1341)
      // photo recadrée sans le panneau d'information moderne (anachronique en 1341)
      var PW = 4.0, PH = 5.0 * 896 / 903, PU = 0.509, pp = panel(PW, PH, MAT.portal(), 2.4 + (0.5 - PU) * PW, 0.48 - 0.078 * PH, -2.58);
      pp.castShadow = false;
      box(2.3, 0.48, 0.78, MAT.ochre(), 2.4, 0, -2.48);
      // auvent de cèdre sculpté (photo réelle) et toit de tuiles vertes
      var cy = 0.48 - 0.078 * PH + PH + 0.02, can = mesh(new THREE.BoxGeometry(4.5, 1.2, 0.95), [MAT.cedarDark(), MAT.cedarDark(), MAT.cedarDark(), MAT.cedarDark(), MAT.canopy(), MAT.cedarDark()], 2.4, cy + 0.6, -2.12);
      can.castShadow = true;
      var pc = new THREE.Group(); pc.position.set(2.4, 0, -2.1); add(pc);
      tileRoof(5.0, 1.2, cy + 1.75, cy + 1.2, pc); pc.children[pc.children.length - 1].position.z = -0.35;
      // marches du seuil
      box(3.6, 0.16, 1.05, MAT.ochre(), 2.4, 0, -1.575);
      box(3.0, 0.16, 0.7, MAT.ochre(), 2.4, 0.16, -1.75);
      box(2.6, 0.16, 0.35, MAT.ochre(), 2.4, 0.32, -1.925);
      // niche au treillis
      box(1.2, 1.8, 0.3, OC, -2.3, 0.9, -2.45);
      var lt = panel(0.86, 1.3, MAT.lattice(), -2.3, 1.12, -2.29); lt.castShadow = true;
      var nc = new THREE.Group(); nc.position.set(-2.3, 0, -2.3); add(nc); tileRoof(1.5, 0.45, 2.95, 2.7, nc);
      // lanterne
      lamp(6.4, 3.7, -2.25, 0.0, 1);
      box(0.06, 0.06, 0.4, MAT.iron(), 6.4, 4.05, -2.45);
      // maisons nord-est
      box(5.6, 7.6, 0.6, MAT.houseA(), 12.2, 0, -2.9);
      door(1.3, 1.9, 12.6, 0, -2.595);
      panel(0.7, 0.9, MAT.lattice(), 10.6, 3.6, -2.59); panel(0.7, 0.9, MAT.lattice(), 13.9, 4.8, -2.59);
      // côté sud : maisons, passage couvert (sabat), boutique
      box(9, 8.2, 0.6, MAT.houseB(), -10.5, 0, 2.9);
      door(1.2, 1.9, -11.2, 0, 2.595, Math.PI);
      panel(0.7, 0.9, MAT.lattice(), -8.2, 4.2, 2.59, Math.PI);
      archWall(2.4, 8, 0.6, [{ x: 0, w: 1.8, s: 2.2 }], MAT.houseA(), -4.8, 0, 2.9);
      box(1.8, 3, 3, MAT.dark(), -4.8, 0, 4.7);
      box(8.6, 6.8, 0.6, MAT.houseA(), 0.7, 0, 2.9);
      door(1.3, 1.95, -0.8, 0, 2.595, Math.PI);
      panel(0.7, 0.9, MAT.lattice(), 2.4, 3.8, 2.59, Math.PI);
      archWall(6, 7.2, 0.6, [{ x: -0.2, w: 2.5, s: 2.7, rect: true }], MAT.houseB(), 8, 0, 2.9);
      box(2.5, 2.7, 0.05, MAT.shade(), 7.8, 0, 4.9);
      box(0.05, 2.7, 2, MAT.shade(), 6.55, 0, 3.9); box(0.05, 2.7, 2, MAT.shade(), 9.05, 0, 3.9);
      ceil(2.5, 2, MAT.cedarDark(), 7.8, 2.7, 3.9);
      floor(2.5, 2, MAT.bejmat(), 7.8, 0.01, 3.9);
      box(2.3, 0.85, 0.5, MAT.cedar(), 7.8, 0, 2.55);
      [[7.2, 0.92], [7.7, 0.92], [8.3, 0.92]].forEach(function (p, i) { var bk = mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.16, 14), std({ color: ['#B4893F', '#7E4B26', '#C9A15A'][i], roughness: 0.9 }), p[0], p[1], 2.55); bk.castShadow = true; });
      box(0.5, 0.05, 0.35, MAT.paper(), 8.75, 0.85, 2.55);
      var aw = mesh(planeGeo(3, 1.2), MAT.awning(), 7.8, 3.05, 2.15); aw.rotation.x = -Math.PI / 2 + 0.45;
      lamp(7.8, 2.35, 3.6, 0.6, 4);
      box(5.4, 8.6, 0.6, MAT.whitewash(), 13.3, 0, 2.9);
      door(1.2, 1.9, 13.6, 0, 2.595, Math.PI);
      // bouts de rue
      archWall(6.4, 8, 0.6, [{ x: 0, w: 2.2, s: 2.4 }], MAT.houseA(), -15.3, 0, 0, Math.PI / 2);
      box(3, 3.2, 2.2, MAT.dark(), -17, 0, 0);
      archWall(6.4, 8, 0.6, [{ x: 0.5, w: 2.0, s: 2.3 }], MAT.houseB(), 15.6, 0, 0, Math.PI / 2);
      box(3, 3.2, 2, MAT.dark(), 17.2, 0, -0.5);
      return {
        walk: [[-14.6, -2.15, 15, 2.2]],
        block: [[0.6, -2.3, 4.2, -1.05], [6.6, 2.25, 9, 2.9]],
        spawn: { start: [-11.5, 0.9, -1.35], fromCour: [2.4, -0.55, Math.PI / 2 + 0.25] },
        npc: { nour: [0.3, -1.25, 0.2], gardien: [4.85, -1.55, -0.4], marchand: [7.8, 3.3, Math.PI] },
        anchor: {
          mosquee: { p: [-10, 2.2, -2.6], r: 3.6, box: [2.6, 4, 0.6] },
          niche: { p: [-2.3, 1.8, -2.3], r: 2.6, box: [1.2, 1.8, 0.4] },
          portail: { p: [2.4, 2.4, -2.2], r: 3.4, box: [2.6, 4.2, 0.8] },
          nour: { npc: 'nour' }, gardien: { npc: 'gardien' }, marchand: { npc: 'marchand', r: 3.2 },
        },
        title: { target: [2.4, 3.2, -2.6], x0: -7, x1: 6, z: 1.7, y: 1.75 },
      };
    };

    // Une face de la cour, en coordonnées locales (x le long de la façade, +z vers la cour).
    function courSide(len, arches, piers, opts) {
      opts = opts || {};
      var g = new THREE.Group(), H1 = 4.2;
      var aw = archWall(len, H1, opts.round ? 0.34 : 0.5, arches, MAT.stucco(), 0, 0, 0, 0, g);
      aw.userData.hunt = 'stuc';
      piers.forEach(function (x) {
        // colonnes : rondes et revêtues de zellige (photos de la cour), ou piliers carrés
        var c = opts.round ? mesh(new THREE.CylinderGeometry(0.23, 0.25, 2.3, 18), MAT.zelCol(), x, 1.15, 0, 0, g) : box(0.64, 2.3, 0.64, MAT.zelCol(), x, 0, 0, 0, g);
        c.userData.hunt = 'zellige';
        box(0.7, 0.24, 0.7, MAT.stucco(), x, 2.3, 0, 0, g);
        box(0.7, 0.08, 0.7, MAT.marble(), x, 0, 0, 0, g);
      });
      var ep = panel(len, 0.32, MAT.epigraph(), 0, 3.82, 0.255, 0, g); ep.userData.hunt = 'stuc';
      // étage : poutre sculptée, garde-corps en moucharabieh, poteaux, couloir sombre
      var beam = box(len, 0.36, 0.6, MAT.carved(), 0, H1, 0, 0, g); beam.userData.hunt = 'cedre';
      var lat = panel(len, 1.0, MAT.lattice(), 0, H1 + 0.36, 0.18, 0, g); lat.userData.hunt = 'cedre';
      box(len, 0.08, 0.12, MAT.cedar(), 0, H1 + 1.36, 0.18, 0, g);
      piers.forEach(function (x) { var p = box(0.18, 2.9, 0.18, MAT.cedar(), x, H1 + 0.36, 0.18, 0, g); p.userData.hunt = 'cedre'; });
      ceil(len, 2.2, MAT.cedar(), 0, H1 - 0.01, -1.1, g);
      box(len, 0.3, 2.2, MAT.cedarDark(), 0, H1, -1.1, 0, g);
      box(len, 3.2, 0.3, MAT.night(), 0, H1 + 0.3, -1.9, 0, g);
      if (opts.cells) opts.cells.forEach(function (x) { door(0.9, 1.5, x, H1 + 0.3, -1.74, 0, g); });
      ceil(len, 2.2, MAT.cedarDark(), 0, 7.3, -1.0, g);
      // linteau, consoles, auvent de tuiles
      var lin = box(len, 0.34, 0.4, MAT.carved(), 0, 7.26, 0.12, 0, g); lin.userData.hunt = 'cedre';
      var cg = new THREE.Group(); cg.position.set(0, 0, 0.25); g.add(cg); corbels(len, 7.45, 0.75, cg, 0.36);
      cg.children.forEach(function (c) { c.userData.hunt = 'cedre'; });
      var rf = new THREE.Group(); rf.position.set(0, 0, -0.3); g.add(rf); tileRoof(len + 1.6, 1.4, 8.3, 7.62, rf);
      box(len + 2.4, 0.7, 0.4, MAT.whitewash(), 0, 8.2, -0.9, 0, g);
      // galerie du rez-de-chaussée : mur du fond (éventuellement percé), lambris de zellige
      if (opts.backOpen) {
        archWall(len, H1, 0.4, opts.backOpen, MAT.plaster(), 0, 0, -2.4, 0, g);
        var x0 = -len / 2;
        opts.backOpen.concat([{ x: len / 2 + 1, w: 2 }]).forEach(function (o) {
          var x1 = o.x - o.w / 2;
          if (x1 - x0 > 0.05) { panel(x1 - x0, 1.5, MAT.zellige(), (x0 + x1) / 2, 0, -2.195, 0, g).userData.hunt = 'zellige'; box(x1 - x0, 0.08, 0.05, MAT.carved(), (x0 + x1) / 2, 1.5, -2.17, 0, g); }
          x0 = o.x + o.w / 2;
        });
      } else {
        box(len, H1, 0.4, MAT.plaster(), 0, 0, -2.4, 0, g);
        panel(len, 1.5, MAT.zellige(), 0, 0, -2.195, 0, g).userData.hunt = 'zellige';
        box(len, 0.08, 0.05, MAT.carved(), 0, 1.5, -2.17, 0, g);
      }
      return g;
    }

    // La cour, d'après le plan de 1921 (J. de La Nézière, fig. 32) : patio de 5,2 × 8,7 m, plus long que large,
    // portiques sur les quatre côtés, bassin carré, salle de prière au nord, entrée et escalier à l'angle sud-ouest.
    B.cour = function () {
      sky('day'); preset('day', { sun: [3.5, 16, 9], R: 12, center: [0, 3, 0] });
      var CX = 2.6, CZ = 4.37, LONG = [-CZ, -2.8, -1.3, 1.3, 2.8, CZ], SHORT = [-CX, -1.3, 1.3, CX];
      floor(CX * 2, CZ * 2, MAT.checker(), 0, 0.005, 0).userData.hunt = 'zellige';
      floor(10.6, 12.8, MAT.checker(), 0, 0, 0.25);
      function arches(list, loc) { // arcs entre colonnes successives (coordonnées locales de la façade)
        var a = [];
        for (var i = 0; i < list.length - 1; i++) { var x0 = loc(list[i]), x1 = loc(list[i + 1]), w = Math.abs(x1 - x0) - 0.32; a.push({ x: (x0 + x1) / 2, w: w, s: 2.35, lobes: w > 1.8 ? 5 : 0 }); }
        return a;
      }
      // façades ouest et est (le long du patio), sud et nord (petits côtés)
      var W = courSide(CZ * 2 + 0.6, arches(LONG, function (z) { return -z; }), LONG.map(function (z) { return -z; }), { cells: [-2, 0, 2], round: true });
      W.position.set(-CX - 0.25, 0, 0); W.rotation.y = Math.PI / 2; add(W);
      var E = courSide(CZ * 2 + 0.6, arches(LONG, function (z) { return z; }), LONG, { cells: [-2, 0, 2], round: true });
      E.position.set(CX + 0.25, 0, 0); E.rotation.y = -Math.PI / 2; add(E);
      var Sd = courSide(CX * 2 + 0.6, arches(SHORT, function (x) { return -x; }), SHORT.map(function (x) { return -x; }), { cells: [-1.3, 1.3], round: true });
      Sd.position.set(0, 0, CZ + 0.25); Sd.rotation.y = Math.PI; add(Sd);
      var Nd = courSide(CX * 2 + 0.6, arches(SHORT, function (x) { return x; }), SHORT, { round: true, backOpen: [{ x: 0, w: 1.6, s: 2.4, lobes: 5 }] });
      Nd.position.set(0, 0, -CZ - 0.25); add(Nd);
      // angles des portiques
      [[-1, -1], [1, -1], [1, 1]].forEach(function (c) {
        var x = c[0] * (CX + 1.45), z = c[1] * (CZ + 1.45);
        ceil(2.4, 2.4, MAT.cedar(), x, 4.19, z); box(2.4, 4, 2.4, MAT.whitewash(), x, 4.2, z);
      });
      ceil(2.4, 2.4, MAT.cedar(), -CX - 1.45, 4.19, CZ + 1.45); box(2.4, 4, 2.4, MAT.whitewash(), -CX - 1.45, 4.2, CZ + 1.45);
      box(0.4, 4.2, 2.6, MAT.plaster(), -CX - 2.85, 0, -CZ - 1.3); box(0.4, 4.2, 2.6, MAT.plaster(), CX + 2.85, 0, -CZ - 1.3);
      box(2.6, 4.2, 0.4, MAT.plaster(), CX + 1.45, 0, CZ + 2.85);
      box(2.8, 8, 13, MAT.whitewash(), -CX - 4.1, 0, 0); box(2.8, 8, 13, MAT.whitewash(), CX + 4.1, 0, 0);
      box(11, 4, 2.4, MAT.whitewash(), 0, 4.2, CZ + 2.9);
      // vestibule (angle sud-ouest) : mur vers le portique ouest, porte sur la rue à l'ouest, escalier au sud
      box(2.4, 4.2, 0.25, MAT.plaster(), -CX - 1.45, 0, 2.83);
      panel(2.2, 1.5, MAT.zellige(), -CX - 1.45, 0, 2.96).userData.hunt = 'zellige';
      door(1.3, 2.3, -CX - 2.62, 0, 3.65, Math.PI / 2);
      box(0.65, 4.2, 0.25, MAT.plaster(), -CX - 2.33, 0, 4.55); box(0.55, 4.2, 0.25, MAT.plaster(), -CX - 0.53, 0, 4.55); box(1.2, 1.8, 0.25, MAT.plaster(), -CX - 1.4, 2.4, 4.55);
      for (var i = 0; i < 7; i++) box(1.0, 0.2, 0.3, MAT.terracotta(), -CX - 1.4, i * 0.2, 4.85 + i * 0.28);
      var sl = new THREE.PointLight('#FFC27A', 0.5, 4, 2); sl.position.set(-CX - 1.9, 2.4, 5.2); add(sl);
      // plaque de fondation, galerie nord-ouest
      var pq = panel(0.92, 0.66, MAT.plaque(), -CX - 2.63, 1.35, -3.4, Math.PI / 2); pq.castShadow = false;
      box(0.08, 0.76, 1.02, MAT.carved(), -CX - 2.68, 1.3, -3.4);
      // la salle de prière, vue par la porte centrale
      box(9, 0.02, 4.8, MAT.carpet(), 0, 0.01, -9.6);
      box(9, 6, 0.3, MAT.stucco(), 0, 0, -12.1);
      ceil(9, 4.8, MAT.cedarDark(), 0, 4.4, -9.6);
      lamp(0, 3.2, -9.0, 1.2, 8);
      // bassin carré et vasque ronde (plan de 1921)
      var bf = box(1.7, 0.1, 1.7, MAT.marble(), 0, 0, 0); bf.userData.hunt = 'vasque';
      [[0, -0.85, 1.74, 0.08], [0, 0.85, 1.74, 0.08], [-0.85, 0, 0.08, 1.74], [0.85, 0, 0.08, 1.74]].forEach(function (b) { box(b[2], 0.18, b[3], MAT.zellige(), b[0], 0, b[1]).userData.hunt = 'vasque'; });
      var bas = mesh(new THREE.LatheGeometry([[0.001, 0], [0.5, 0], [0.54, 0.05], [0.54, 0.32], [0.48, 0.36], [0.44, 0.3], [0.42, 0.1], [0.001, 0.1]].map(function (p) { return new THREE.Vector2(p[0], p[1]); }), 40), MAT.marble(), 0, 0.1, 0);
      bas.userData.hunt = 'vasque';
      var wat = mesh(new THREE.CircleGeometry(0.43, 32), MAT.water(), 0, 0.37, 0); wat.rotation.x = -Math.PI / 2; wat.userData.hunt = 'vasque'; wat.castShadow = false;
      var jet = mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.3, 10), MAT.marble(), 0, 0.46, 0); jet.userData.hunt = 'vasque';
      var spray = mesh(new THREE.CylinderGeometry(0.012, 0.03, 0.5, 8), std({ color: '#CFEDEB', transparent: true, opacity: 0.55, roughness: 0.1 }), 0, 0.85, 0); spray.castShadow = false;
      // établi du maâlem, dans le portique est
      box(0.55, 0.75, 1.0, MAT.cedar(), CX + 1.55, 0, 1.95);
      [[CX + 1.5, 0.77, 1.7], [CX + 1.62, 0.77, 2.0], [CX + 1.45, 0.77, 2.22]].forEach(function (p) { var t = box(0.16, 0.02, 0.16, MAT.zellige(), p[0], p[1], p[2]); t.rotation.y = p[2]; });
      var water = MAT.water();
      var piers = [];
      LONG.forEach(function (z) { piers.push({ x: -CX, z: z, r: 0.3 }, { x: CX, z: z, r: 0.3 }); });
      [-1.3, 1.3].forEach(function (x) { piers.push({ x: x, z: -CZ, r: 0.3 }, { x: x, z: CZ, r: 0.3 }); });
      return {
        walk: [[-5.05, -4.6, 5.05, 4.6], [-5.05, -6.85, 5.05, -4.0], [-2.9, 4.0, 5.05, 6.85], [-0.8, -7.45, 0.8, -6.0], [-5.6, 3.15, -4.4, 4.15], [-4.45, 4.1, -3.35, 5.0]],
        pass: { oratoire: [-0.8, -7.45, 0.8, -7.0], sortie: [-5.55, 3.2, -5.15, 4.1], escalier: [-4.45, 4.6, -3.35, 5.0] },
        block: [{ x: 0, z: 0, r: 1.15 }, [-5.05, 2.68, -2.9, 2.98], [CX + 1.25, 1.4, CX + 1.85, 2.5]].concat(piers),
        spawn: { fromParvis: [-4.6, 3.65, -Math.PI / 2], fromOratoire: [0, -6.3, Math.PI], fromEtages: [-3.9, 4.0, 0] },
        npc: { nour: [-1.5, 2.4, 0.6], maalem: [CX + 1.55, 1.15, -Math.PI / 2], nadhir: [-CX - 1.3, -0.6, Math.PI / 2] },
        anchor: {
          sortie: { p: [-5.2, 1.2, 3.65], r: 2.6, box: [0.4, 2.4, 1.4] },
          plaque: { p: [-CX - 2.55, 1.65, -3.4], r: 2.8, box: [0.3, 0.9, 1.1] },
          oratoire: { p: [0, 1.8, -7.05], r: 3.2, box: [1.8, 3.2, 0.8] },
          escalier: { p: [-3.9, 1.3, 4.7], r: 2.6, box: [1.2, 2.4, 0.6] },
          nour: { npc: 'nour' }, maalem: { npc: 'maalem' }, nadhir: { npc: 'nadhir' },
        },
        // les quatre arts, tous visibles depuis le sud du patio, face au nord
        huntPos: { zellige: [CX, 0.9, -1.3], stuc: [-1.6, 3.0, -CZ], cedre: [1.3, 4.3, -CZ], vasque: [0, 0.45, 0] },
        huntView: [0, 3.2, 0, 0.1],
        tick: function (t) { water.bumpMap.offset.set(t * 0.03, t * 0.02); },
        sound: 'fontaine',
      };
    };

    // La salle de prière, d'après le plan de 1921 : trois nefs séparées par des arcs, travée centrale
    // surélevée, mihrab au milieu du mur de la qibla ; le maître et sa halqa.
    B.oratoire = function () {
      sky('day'); preset('interior', { sun: [1.5, 9, 10], R: 9, center: [0, 0, -2.5] });
      var D = 4.8, HX = 2.2, HW = 4.25;
      floor(HW * 2, D, MAT.carpet(), 0, 0.01, -D / 2 + 0.1);
      floor(14, 10, MAT.checker(), 0, 0, 4.5);
      var S = archWall(HW * 2 + 0.6, 6.6, 0.6, [{ x: 0, w: 1.6, s: 2.4, lobes: 5 }], MAT.plaster(), 0, 0, 0.1); S.castShadow = true;
      [-1, 1].forEach(function (sd) { panel(3.2, 2.2, MAT.stucco(), sd * 2.5, 1.55, -0.205, Math.PI); panel(3.2, 1.5, MAT.zellige(), sd * 2.5, 0, -0.205, Math.PI); });
      // mur de la qibla et mihrab, au centre
      archWall(HW * 2 + 0.6, 6.6, 0.6, [{ x: 0, w: 1.3, s: 2.6, sill: 0.3 }], MAT.plaster(), 0, 0, -D);
      [[-2.45, 3.6], [2.45, 3.6]].forEach(function (b) { panel(b[1], 2.2, MAT.stucco(), b[0], 1.55, -D + 0.31); panel(b[1], 1.5, MAT.zellige(), b[0], 0, -D + 0.31); });
      panel(2.6, 0.9, MAT.stucco(), 0, 3.65, -D + 0.31);
      var nich = new THREE.Group(); nich.position.set(0, 0, -D - 0.55); add(nich);
      box(1.3, 4.0, 0.12, MAT.stucco(), 0, 0, -0.5, 0, nich);
      box(0.12, 4.0, 1.0, MAT.zellige(), -0.65, 0, 0, 0, nich); box(0.12, 4.0, 1.0, MAT.zellige(), 0.65, 0, 0, 0, nich);
      ceil(1.3, 1.0, MAT.carved(), 0, 3.9, 0, nich); floor(1.3, 1.0, MAT.marble(), 0, 0.3, 0, nich);
      var ml = new THREE.PointLight('#FFC27A', 0.9, 4, 2); ml.position.set(0, 2.4, -D - 0.4); add(ml);
      glow('rgba(255,200,120,1)', 1.5, 0, 2.2, -D - 0.3, 0.35);
      panel(2.2, 0.32, MAT.epigraph(), 0, 3.35, -D + 0.32);
      [-1, 1].forEach(function (sd) { var c = mesh(new THREE.CylinderGeometry(0.07, 0.08, 2.6, 14), MAT.marble(), sd * 0.8, 1.6, -D + 0.34); c.castShadow = true; });
      // murs latéraux
      [[-HW - 0.25, Math.PI / 2], [HW + 0.25, -Math.PI / 2]].forEach(function (w) {
        box(0.5, 6.6, D + 0.6, MAT.plaster(), w[0], 0, -D / 2);
        panel(D, 1.5, MAT.zellige(), w[0] + (w[0] < 0 ? 0.26 : -0.26), 0, -D / 2, w[1]);
        panel(D, 2.2, MAT.stucco(), w[0] + (w[0] < 0 ? 0.26 : -0.26), 1.55, -D / 2, w[1]);
      });
      // deux arcades nord-sud qui séparent les trois nefs
      [-HX, HX].forEach(function (x) {
        archWall(D, 4.2, 0.4, [{ x: -D / 4, w: 1.8, s: 2.4 }, { x: D / 4, w: 1.8, s: 2.4 }], MAT.stucco(), x, 0, -D / 2, Math.PI / 2);
        box(0.42, 0.2, 0.42, MAT.marble(), x, 0, -D / 2);
      });
      // plafonds : nefs latérales basses, travée centrale surélevée (cèdre peint)
      ceil(HW - HX, D, MAT.cedar(), -(HW + HX) / 2, 4.2, -D / 2); ceil(HW - HX, D, MAT.cedar(), (HW + HX) / 2, 4.2, -D / 2);
      [-HX, HX].forEach(function (x) { box(0.4, 2.0, D, MAT.stucco(), x, 4.2, -D / 2); });
      box(HX * 2, 2.0, 0.3, MAT.stucco(), 0, 4.2, -D + 0.15); box(HX * 2, 2.0, 0.3, MAT.stucco(), 0, 4.2, -0.15);
      ceil(HX * 2, D, MAT.carved(), 0, 6.2, -D / 2);
      for (var b = 0; b < 5; b++) box(HX * 2, 0.18, 0.2, MAT.cedarDark(), 0, 6.0, -D + 0.5 + b * 0.95);
      [-1, 1].forEach(function (sd) { var l = panel(0.7, 0.9, MAT.lattice(), sd * (HX - 0.21), 4.8, -D / 2, sd < 0 ? Math.PI / 2 : -Math.PI / 2); l.castShadow = true; });
      // lustre de bronze, dans la travée centrale
      box(0.03, 2.2, 0.03, MAT.iron(), 0, 3.95, -D / 2);
      var ch = mesh(new THREE.CylinderGeometry(0.45, 0.2, 0.5, 12, 1, true), std({ color: '#A57E3C', roughness: 0.35, metalness: 0.85, side: THREE.DoubleSide }), 0, 3.7, -D / 2); ch.castShadow = false;
      lamp(0, 3.5, -D / 2, 1.6, 11);
      // nattes des étudiants, autour du maître
      [[-1.2, -2.0], [0, -1.7], [1.2, -2.0]].forEach(function (p) { box(0.9, 0.02, 0.6, std({ color: '#B89A5E', roughness: 1 }), p[0], 0.02, p[1]); });
      box(1.4, 0.03, 1.0, std({ color: '#7E2C22', roughness: 1 }), 0, 0.02, -3.6);
      // le patio, de l'autre côté de la porte
      archWall(5.8, 4.2, 0.5, [{ x: -1.95, w: 0.8, s: 2.35 }, { x: 0, w: 2.1, s: 2.35, lobes: 5 }, { x: 1.95, w: 0.8, s: 2.35 }], MAT.stucco(), 0, 0, 1.6, Math.PI);
      [-2.6, -1.3, 1.3, 2.6].forEach(function (x) { mesh(new THREE.CylinderGeometry(0.2, 0.22, 2.3, 18), MAT.zelCol(), x, 1.15, 1.6); });
      box(9, 4, 0.4, MAT.whitewash(), 0, 4.2, 1.9);
      floor(1.7, 1.7, MAT.marble(), 0, 0.02, 5.9);
      return {
        walk: [[-HW, -D + 0.2, HW, 0.7]],
        pass: { sortie: [-0.8, 0.25, 0.8, 1] },
        block: [{ x: 0, z: -3.6, r: 0.75 }, { x: -1.2, z: -2.0, r: 0.5 }, { x: 0, z: -1.65, r: 0.5 }, { x: 1.2, z: -2.0, r: 0.5 }, { x: -HX, z: -D / 2, r: 0.35 }, { x: HX, z: -D / 2, r: 0.35 },
          [-HX - 0.2, -D, -HX + 0.2, -D + 0.3], [HX - 0.2, -D, HX + 0.2, -D + 0.3], [-HX - 0.2, -0.3, -HX + 0.2, 0.1], [HX - 0.2, -0.3, HX + 0.2, 0.1]],
        spawn: { fromCour: [0, -0.3, 0] },
        npc: { maitre: [0, -3.6, 0], eleve1: [-1.2, -2.0, Math.PI - 0.35], eleve2: [0, -1.65, Math.PI], eleve3: [1.2, -2.0, Math.PI + 0.35] },
        npcColor: { eleve1: '#8A6A4A', eleve2: '#6E7A5A', eleve3: '#5A6E86' },
        anchor: {
          sortie: { p: [0, 1.6, 0.25], r: 2.6, box: [1.8, 3.2, 0.6] },
          mihrab: { p: [0, 1.9, -D - 0.3], r: 4.4, box: [1.4, 3, 0.8] },
          maitre: { npc: 'maitre', r: 3.2 },
          eleves: { p: [0, 0.9, -1.85], r: 2.8, box: [3, 1.2, 1] },
        },
      };
    };

    // Les étages, la nuit : galerie des cellules au-dessus de la cour.
    B.etages = function () {
      sky('night'); preset('night', { sun: [3, 12, 10], R: 9, center: [0, 0, 0] });
      floor(11.4, 2.4, MAT.cedar(), 0, 0, 0);
      ceil(11.4, 2.4, MAT.cedarDark(), 0, 3.0, 0);
      for (var b = 0; b < 9; b++) box(0.2, 0.18, 2.4, MAT.cedarDark(), -5.2 + b * 1.3, 2.82, 0);
      var wall = archWall(11.4, 3.0, 0.4, [{ x: 2.5, w: 0.95, s: 1.6 }], MAT.night(), 0, 0, -1.4);
      wall.castShadow = true;
      [-5, -2.5, 0, 5].forEach(function (x) { door(0.95, 1.6, x, 0, -1.19); });
      // cellule d’Idriss, porte ouverte et éclairée
      box(2.4, 0.02, 2.2, MAT.terracotta(), 2.5, 0, -2.7);
      box(2.4, 2.8, 0.2, MAT.rough(), 2.5, 0, -3.9); box(0.2, 2.8, 2.4, MAT.rough(), 1.3, 0, -2.7); box(0.2, 2.8, 2.4, MAT.rough(), 3.7, 0, -2.7);
      ceil(2.4, 2.4, MAT.cedarDark(), 2.5, 2.7, -2.7);
      var cl = new THREE.PointLight('#FFB25E', 1.3, 5, 2); cl.position.set(2.5, 0.9, -2.9); add(cl);
      glow('rgba(255,180,90,1)', 1.4, 2.5, 1.0, -2.2, 0.55);
      // garde-corps sur la cour, poteaux
      var lat = panel(11.4, 1.0, MAT.lattice(), 0, 0, 1.2, Math.PI); lat.castShadow = true;
      box(11.4, 0.1, 0.14, MAT.cedar(), 0, 1.0, 1.2);
      [-5.1, -2.55, 0, 2.55, 5.1].forEach(function (x) { box(0.18, 3.0, 0.18, MAT.cedar(), x, 0, 1.2); });
      // de l'autre côté du vide : la galerie d'en face, la cour en contrebas
      var O = new THREE.Group(); O.position.set(0, 0, 7.4); O.rotation.y = Math.PI; add(O);
      box(11.4, 0.36, 0.5, MAT.carved(), 0, -0.36, 0, 0, O);
      panel(11.4, 1.0, MAT.lattice(), 0, 0, 0.2, 0, O);
      box(11.4, 3.0, 0.3, MAT.night(), 0, 0, -1.4, 0, O);
      [-3, -1, 1, 3].forEach(function (x, i) { if (i === 1) { panel(0.8, 1.5, std({ color: '#FFB25E', emissive: '#E8902E', emissiveIntensity: 0.8 }), x, 0, -1.24, 0, O); } else door(0.9, 1.5, x, 0, -1.24, 0, O); });
      [-4, -2, 0, 2, 4].forEach(function (x) { box(0.18, 3.0, 0.18, MAT.cedar(), x, 0, 0.2, 0, O); });
      var rr = new THREE.Group(); rr.position.set(0, 0, 0.3); O.add(rr); tileRoof(12, 1.2, 3.8, 3.25, rr);
      floor(8, 6, MAT.zelFloor(), 0, -4.5, 4.3);
      var wat = mesh(new THREE.CircleGeometry(0.9, 32), MAT.water(), 0, -4.24, 4.3); wat.rotation.x = -Math.PI / 2;
      var rf = new THREE.Group(); rf.position.set(0, 0, 1.3); add(rf); tileRoof(12, 1.0, 3.7, 3.25, rf);
      // bouts de galerie : escalier (ouest), échelle vers le toit (est)
      archWall(2.4, 3.0, 0.4, [{ x: 0, w: 1.1, s: 1.9 }], MAT.night(), -5.75, 0, 0, Math.PI / 2);
      for (var i = 0; i < 5; i++) box(1.0, 0.2, 0.3, MAT.terracotta(), -6.2 - i * 0.3, -0.2 - i * 0.2, 0);
      box(0.3, 3.0, 2.4, MAT.night(), 5.85, 0, 0);
      for (var r = 0; r < 7; r++) box(0.06, 0.06, 0.7, MAT.cedar(), 5.6, 0.3 + r * 0.4, 0.2);
      box(0.07, 3.0, 0.07, MAT.cedar(), 5.6, 0, -0.15); box(0.07, 3.0, 0.07, MAT.cedar(), 5.6, 0, 0.55);
      var hatch = mesh(planeGeo(1.0, 0.8), std({ color: '#7F96C8', emissive: '#41507A', emissiveIntensity: 0.6 }), 5.3, 2.99, 0.2); hatch.rotation.x = Math.PI / 2; hatch.castShadow = false;
      glow('rgba(170,190,255,1)', 1.8, 5.3, 2.8, 0.2, 0.35);
      lamp(1.4, 2.35, -1.0, 1.0, 5);
      lamp(-3.8, 2.35, -1.0, 0.8, 5);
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

    // La terrasse au couchant : vide de la cour, minaret voisin, Salé, le fleuve, Rabat.
    B.terrasse = function () {
      sky('sunset'); preset('sunset', { sun: [-26, 13, 20], R: 14, center: [0, 0, 0] });
      [[0, -4.7, 14, 2.6], [0, 4.7, 14, 2.6], [-5.6, 0, 2.8, 6.8], [5.6, 0, 2.8, 6.8]].forEach(function (s) { floor(s[2], s[3], MAT.terracotta(), s[0], 0, s[1]); });
      // le vide de la cour, bordé d'un muret et des auvents de tuiles
      [[0, -3.5, 8.4, 0], [0, 3.5, 8.4, Math.PI], [-4.2, 0, 7, Math.PI / 2], [4.2, 0, 7, -Math.PI / 2]].forEach(function (e) {
        var g = new THREE.Group(); g.position.set(e[0], 0, e[1]); g.rotation.y = e[3]; add(g);
        box(e[2], 0.5, 0.3, MAT.whitewash(), 0, 0, 0, 0, g);
        var r = new THREE.Group(); r.position.set(0, 0, 0.15); g.add(r); tileRoof(e[2] - 0.3, 1.0, -0.1, -0.7, r);
      });
      floor(8, 6, MAT.zelFloor(), 0, -8, 0);
      var bs = mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.3, 32), MAT.marble(), 0, -7.85, 0); bs.castShadow = false;
      box(8.4, 8, 0.3, MAT.stucco(), 0, -8, -3.3); box(8.4, 8, 0.3, MAT.stucco(), 0, -8, 3.3); box(0.3, 8, 6.6, MAT.stucco(), -4.3, -8, 0); box(0.3, 8, 6.6, MAT.stucco(), 4.3, -8, 0);
      // parapet extérieur à merlons
      [[0, -6.15, 14.6, 0], [0, 6.15, 14.6, Math.PI], [-7.15, 0, 12.6, Math.PI / 2], [7.15, 0, 12.6, -Math.PI / 2]].forEach(function (p) {
        var g = new THREE.Group(); g.position.set(p[0], 0, p[1]); g.rotation.y = p[3]; add(g);
        box(p[2], 1.0, 0.4, MAT.whitewash(), 0, 0, 0, 0, g);
        merlons(-p[2] / 2 + 0.3, p[2] / 2 - 0.3, 1.0, 0, 0.5, g);
      });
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
      var top = mesh(new THREE.TorusGeometry(0.04, 0.01, 6, 16), MAT.gold(), 0, 1.75, 0, 0, ag);
      // minaret de la Grande Mosquée, tout proche
      var mn = new THREE.Group(); mn.position.set(-19, -8, -4); add(mn);
      box(4.6, 32, 4.6, MAT.stone(), 0, 0, 0, 0, mn);
      [[0, 2.31, 0], [2.31, 0, Math.PI / 2]].forEach(function (f) { var p = panel(3.2, 8, MAT.stuccoOchre(), f[0], 17, f[1], f[2], mn); p.castShadow = false; });
      box(4.8, 0.6, 4.8, MAT.tiles(), 0, 29, 0, 0, mn);
      box(2.2, 4, 2.2, MAT.ochre(), 0, 32, 0, 0, mn);
      var dm = mesh(new THREE.SphereGeometry(1.25, 20, 10, 0, TAU, 0, Math.PI / 2), MAT.tiles(), 0, 36, 0, 0, mn); dm.scale.y = 0.8;
      [0.26, 0.2, 0.14].forEach(function (r, i) { mesh(new THREE.SphereGeometry(r, 16, 12), MAT.gold(), 0, 37.3 + i * 0.55, 0, 0, mn); });
      // toits de la médina alentour
      var R = rng(77), mats = [MAT.whitewash(), MAT.houseA(), MAT.houseB()];
      for (var i = 0; i < 70; i++) {
        var a = R() * TAU, d = 12 + R() * 40, x = Math.cos(a) * d, z = Math.sin(a) * d;
        if (Math.abs(x) < 9 && Math.abs(z) < 8) continue;
        if (z > 8 && Math.abs(x) < 30) continue;
        var w = 3 + R() * 6, h = -9 + R() * 9.5, dd = 3 + R() * 6;
        var bx = box(w, 9 + h, dd, mats[i % 3], x, -9, z, R() * 0.5); bx.castShadow = d < 25;
      }
      var panos = [];
      return {
        walk: [[-6.7, -5.75, 6.7, -3.85], [-6.7, 3.85, 6.7, 5.75], [-6.7, -5.75, -4.55, 5.75], [4.55, -5.75, 6.7, 5.75]],
        pass: { trappe: [4.8, -5.7, 6.6, -4.0] },
        // les trois repères du paysage (sur le panorama peint, au loin)
        huntPos: { minaret: [76, 15, 111.5], regreg: [-8.8, 3, 134.7], rabat: [-89, 25, 101.4] },
        huntSize: 8,
        huntView: [0, 4.6, Math.PI, 0.08],
        block: [[5.1, -5.5, 6.3, -4.3], { x: 2.0, z: 4.9, r: 0.45 }],
        spawn: { fromEtages: [5.0, -3.9, 2.45] },
        npc: { nour: [-1.6, 4.6, Math.PI], muwaqqit: [3.0, 4.55, Math.PI] },
        anchor: {
          trappe: { p: [5.7, 0.3, -4.9], r: 2.2, box: [1.1, 0.6, 1.1] },
          astrolabe: { p: [2.0, 1.4, 4.9], r: 2.4, box: [0.7, 1.6, 0.7] },
          nour: { npc: 'nour' }, muwaqqit: { npc: 'muwaqqit' },
        },
        panorama: panos,
        sound: 'vent',
      };
    };

    // Panorama peint (Salé, le Bou Regreg, Rabat) autour de la terrasse, chargé à part.
    function panorama() {
      var VA = T.visiteArt, A = T.webArt;
      var front = VA && VA.panoramaFront ? VA.panoramaFront() : A && A.panoramaSVG ? A.panoramaSVG().replace('viewBox="0 0 2400 720"', 'viewBox="0 0 2400 720" width="2400" height="720"') : null;
      if (!front) return;
      var Rr = 150, H = 720 * (Math.PI * Rr) / 2400, CY = EYE + (390 / 720) * H - H / 2, id = curId;
      [[front, -Math.PI / 2], [VA && VA.panoramaBack ? VA.panoramaBack() : null, Math.PI / 2]].forEach(function (p) {
        if (!p[0]) return;
        var img = new Image();
        img.onload = function () {
          if (curId !== id) return;
          var c = canvas(3072, 922), cg = c.getContext('2d');
          cg.drawImage(img, 0, 0, 3072, 922);
          var fade = cg.createLinearGradient(0, 0, 0, 922 * 0.4);
          fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
          cg.globalCompositeOperation = 'destination-out'; cg.fillStyle = fade; cg.fillRect(0, 0, 3072, 922 * 0.4);
          cg.globalCompositeOperation = 'source-over';
          var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.wrapS = THREE.RepeatWrapping; t.repeat.x = -1; t.offset.x = 1;
          var m = new THREE.Mesh(new THREE.CylinderGeometry(Rr, Rr, H, 96, 1, true, p[1], Math.PI), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, toneMapped: false, transparent: true, depthWrite: false }));
          m.position.y = CY; m.raycast = function () {}; m.userData.ownTex = true; world.add(m);
        };
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(p[0]);
      });
    }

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
      return s;
    }

    function load(id, ctx) {
      clear();
      curId = id;
      lay = B[id]();
      lay.id = id;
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
        candle = new THREE.PointLight('#FFB26A', 1.7, 4.5, 2); candle.position.set(0.22, -0.2, -0.35); camera.add(candle);
        flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: txGlow('rgba(255,190,100,1)'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false }));
        flame.scale.set(0.09, 0.14, 1); flame.position.set(0.26, -0.22, -0.55); flame.renderOrder = 20; camera.add(flame);
      }
      if (id === 'terrasse') panorama();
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
        ring.rotation.x = -Math.PI / 2; ring.raycast = function () {}; world.add(ring);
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
        var sz = lay.huntSize || 0.55;
        var sp = sparkSprite(sz); sp.position.set(p[0], p[1], p[2]); sp.userData.huntSpark = sz; world.add(sp); huntMarks.push(sp);
        var px = new THREE.Mesh(new THREE.SphereGeometry(sz, 10, 8), new THREE.MeshBasicMaterial());
        px.visible = false; px.userData.huntProxy = id; px.position.copy(sp.position); proxies.add(px); huntMarks.push(px);
      });
      (h.found || []).forEach(function (id) {
        var p = lay.huntPos[id]; if (!p) return;
        var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: txCheck(), transparent: true, depthTest: false }));
        var cs = (lay.huntSize || 0.55) * 0.6; s.scale.set(cs, cs, 1); s.position.set(p[0], p[1], p[2]); s.renderOrder = 11; s.raycast = function () {};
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
      debug: function () { return { P: P, focus: focus && focus.def.id, objs: objs.map(function (o) { return o.def.id + (o.on ? '' : '(off)'); }) }; },
    };
  }

  T.monde3d = { supported: supported, create: create, figure: figure }; // figure : aussi utile pour les essais
})();
