/*
 * Talib 1341 — personnages du jeu 3D.
 *
 * Têtes modelées (arcades, orbites, nez, lèvres, menton, oreilles), yeux en volume sous des paupières qui
 * clignent, barbe et cheveux en couches de poils, turbans enroulés, djellabas de laine rayée à plis tombants
 * (comme celle de l'homme photographié devant la médersa), mains à cinq doigts. Tout est calculé ici :
 * aucun visage de personne réelle n'est reproduit.
 *
 * Mètres ; le visage regarde vers +z. Chaque personnage expose userData = { head, seated, headG, mouth, arms, lids }
 * pour l'animation (voir animateTalk dans monde3d.js).
 */
(function () {
  'use strict';

  var T = window.TALIB = window.TALIB || {}, THREE = window.THREE;
  if (!THREE) return;
  var PI = Math.PI, TAU = PI * 2;

  T.personnages = function (K) {
    var M = K.M, once = K.once, std = K.std, canvas = K.canvas, rng = K.rng, MAT = K.MAT, FIG = K.FIG;

    /* ---------- outils ---------- */

    function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
    function lisse(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
    function mix(a, b, t) { return a + (b - a) * t; }
    function table(t, x) { for (var i = 1; i < t.length; i++) if (x <= t[i][0]) { var k = (x - t[i - 1][0]) / (t[i][0] - t[i - 1][0]); k = clamp(k, 0, 1); return t[i - 1].map(function (v, j) { return mix(v, t[i][j], k); }); } return t[t.length - 1]; }
    function hex(c) { return '#' + c.getHexString(); }
    function teinte(c, h, s, l) { return hex(new THREE.Color(c).offsetHSL(h, s, l)); }
    function melange(a, b, t) { return hex(new THREE.Color(a).lerp(new THREE.Color(b), t)); }
    // Surface paramétrée : f(u, v) → [x, y, z, U, V] ; u × v pointe vers l'extérieur
    function nappe(nu, nv, f, ferme, garde) {
      var pos = [], uv = [], idx = [], i, j, w = nu + 1;
      for (j = 0; j <= nv; j++) for (i = 0; i <= nu; i++) { var p = f(i / nu, j / nv); pos.push(p[0], p[1], p[2]); uv.push(p[3] === undefined ? i / nu : p[3], p[4] === undefined ? j / nv : p[4]); }
      for (j = 0; j < nv; j++) for (i = 0; i < nu; i++) { if (garde && !garde((i + 0.5) / nu, (j + 0.5) / nv)) continue; var a = j * w + i, b = a + 1, d = a + w, c = d + 1; idx.push(a, b, d, b, c, d); }
      var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      if (ferme) { var n = g.attributes.normal, v = new THREE.Vector3(), v2 = new THREE.Vector3(); for (j = 0; j <= nv; j++) { v.fromBufferAttribute(n, j * w); v2.fromBufferAttribute(n, j * w + nu); v.add(v2).normalize(); n.setXYZ(j * w, v.x, v.y, v.z); n.setXYZ(j * w + nu, v.x, v.y, v.z); } }
      return g;
    }
    function m(geo, mat, x, y, z, parent) { var o = new THREE.Mesh(geo, mat); o.position.set(x || 0, y || 0, z || 0); if (parent) parent.add(o); return o; }
    // Tube souple le long d'une courbe : rayon r(t), pli p(t, φ)
    function manche(pts, r, pli, nu, nv) {
      var cu = new THREE.CatmullRomCurve3(pts), up = new THREE.Vector3(0, 0, 1);
      return nappe(nu, nv, function (u, v) {
        var C = cu.getPoint(v), t = cu.getTangent(v), n = new THREE.Vector3().crossVectors(up, t).normalize(), b = new THREE.Vector3().crossVectors(t, n), a = u * TAU, R = r(v) * (1 + pli(v, a)), q = C.addScaledVector(n, Math.cos(a) * R).addScaledVector(b, Math.sin(a) * R);
        return [q.x, q.y, q.z, u * 0.5, v * cu.getLength()];
      }, true);
    }

    /* ---------- étoffes ---------- */

    // Laine tissée : fines rayures verticales, trame, relief. Une image couvre 0,24 m.
    function laine(couleur, raie, force) {
      return M('laine:' + couleur + raie + force, function () {
        var S = 256, c = canvas(S), g = c.getContext('2d'), b = canvas(S), h = b.getContext('2d'), R = rng(91), i;
        g.fillStyle = couleur; g.fillRect(0, 0, S, S); h.fillStyle = '#808080'; h.fillRect(0, 0, S, S);
        if (raie) for (i = 0; i < 16; i++) { var x = i * 16, w = i % 4 === 0 ? 5 : i % 2 ? 1.5 : 3; g.globalAlpha = force; g.fillStyle = raie; g.fillRect(x, 0, w, S); g.globalAlpha = 1; h.fillStyle = '#A8A8A8'; h.fillRect(x, 0, w, S); }
        for (i = 0; i < 9000; i++) { var px = R() * S, py = R() * S, l = R() < 0.5; g.fillStyle = (l ? 'rgba(255,248,235,' : 'rgba(25,15,8,') + (R() * 0.09).toFixed(3) + ')'; g.fillRect(px, py, R() < 0.5 ? 2.4 : 1, 1); h.fillStyle = l ? 'rgba(255,255,255,.22)' : 'rgba(0,0,0,.22)'; h.fillRect(px, py, 2, 1); }
        for (i = 0; i < S; i += 2) { h.fillStyle = 'rgba(0,0,0,.10)'; h.fillRect(0, i, S, 1); }
        function t(k, srgb) { var q = new THREE.CanvasTexture(k); q.wrapS = q.wrapT = THREE.RepeatWrapping; q.repeat.set(1 / 0.24, 1 / 0.24); q.anisotropy = 4; if (srgb) q.encoding = THREE.sRGBEncoding; return q; }
        return std({ map: t(c, true), bumpMap: t(b), bumpScale: 0.0016, roughness: 0.97, side: THREE.DoubleSide });
      });
    }
    // Mousseline des turbans, coton au crochet des calottes
    function coton(couleur, crochet) {
      return M('coton:' + couleur + crochet, function () {
        var S = 128, b = canvas(S), h = b.getContext('2d'), R = rng(95), i, j; h.fillStyle = '#909090'; h.fillRect(0, 0, S, S);
        if (crochet) for (i = 0; i < 8; i++) for (j = 0; j < 8; j++) { h.fillStyle = (i + j) % 2 ? '#D8D8D8' : '#3C3C3C'; h.beginPath(); h.arc(i * 16 + 8, j * 16 + 8, (i + j) % 2 ? 6 : 4, 0, TAU); h.fill(); }
        else for (i = 0; i < 46; i++) { h.strokeStyle = R() < 0.5 ? 'rgba(255,255,255,.35)' : 'rgba(0,0,0,.35)'; h.lineWidth = 1 + R() * 3; var y = R() * S; h.beginPath(); h.moveTo(0, y); h.bezierCurveTo(S / 3, y + R() * 10 - 5, S * 2 / 3, y + R() * 10 - 5, S, y); h.stroke(); }
        var t = new THREE.CanvasTexture(b); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(crochet ? 14 : 9, crochet ? 5 : 2);
        return std({ color: couleur, bumpMap: t, bumpScale: crochet ? 0.0016 : 0.0022, roughness: 0.95, side: THREE.DoubleSide });
      });
    }

    /* ---------- tête ---------- */

    var RX = 0.0705, RY = 0.112, EY = 0.004, EX = 0.0315, PW = 1.35;   // demi-largeur, demi-hauteur ; ligne et écart des yeux
    function gs(d, s) { return Math.exp(-(d * d) / (2 * s * s)); }
    // Relief du visage (m) au point (px, py) ; j : jeune
    function relief(px, py, j) {
      var ax = Math.abs(px), z = 0, k = j ? 0.62 : 1;
      z += 0.0040 * k * gs(ax - 0.030, 0.019) * gs(py - 0.0235, 0.0068) + 0.0026 * k * gs(px, 0.011) * gs(py - 0.022, 0.008);     // arcades
      z -= 0.0118 * gs(ax - EX, 0.0135) * gs(py - EY, 0.0092);                                                                      // orbites
      var t = (0.017 - py) / 0.059, h = t <= 0 ? 0.0028 * gs(py - 0.017, 0.006) : t < 0.9 ? 0.0028 + 0.0205 * Math.pow(t / 0.9, 1.18) : 0.0233 * (1 - lisse(0.9, 1.1, t)), w = 0.0056 + 0.0062 * clamp(t, 0, 1) * clamp(t, 0, 1);
      z += h * (j ? 0.8 : 1) * Math.exp(-Math.pow(ax / w, 2.2));                                                                    // nez
      z += 0.0088 * (j ? 0.85 : 1) * gs(ax - 0.0125, 0.0048) * gs(py + 0.0362, 0.0052);                                            // ailes du nez
      z += (j ? 0.0036 : 0.0052) * gs(ax - 0.045, 0.015) * gs(py + 0.017, 0.013);                                                   // pommettes
      z -= (j ? 0.0006 : 0.0022) * gs(ax - 0.0245, 0.0055) * gs(py + 0.052, 0.011);                                                 // sillons
      z += 0.0052 * gs(px, 0.021) * gs(py + 0.066, 0.014);                                                                          // relief de la bouche
      z += 0.0034 * gs(px, 0.0155) * gs(py + 0.0605, 0.0029) + 0.0043 * gs(px, 0.0138) * gs(py + 0.0708, 0.0037) - 0.0036 * gs(px, 0.0185) * gs(py + 0.0656, 0.0015);
      z -= 0.003 * gs(px, 0.014) * gs(py + 0.0812, 0.0046); z += 0.0078 * k * gs(px, 0.017) * gs(py + 0.0975, 0.0105);              // creux, menton
      return z;
    }
    // Point de la tête : a = azimut (0 devant), e = élévation
    function tete(a, e, j) {
      var x = Math.sin(a) * Math.cos(e), y = Math.sin(e), z = Math.cos(a) * Math.cos(e), X = RX * x, Y = RY * y, Z = (z > 0 ? 0.0925 : 0.1) * z, k = lisse(-0.012, -0.112, Y);
      X *= 1 - (j ? 0.24 : 0.27) * k; X *= 1 + 0.03 * gs(Y + 0.045, 0.03) * lisse(0.3, 0.9, Math.abs(x));    // mâchoire
      if (z < 0) Z *= 1 - 0.34 * k; else Z += 0.005 * k;
      X *= 1 - 0.035 * gs(Y - 0.03, 0.03) * lisse(0.6, 1, Math.abs(x));                                       // tempes
      if (z > 0) Z += relief(X, Y, j) * lisse(0.12, 0.45, z);
      return [X, Y, Z];
    }
    function normale(a, e, j) {
      var d = 0.012, p = tete(a, e, j), q = tete(a + d, e, j), r = tete(a, Math.min(e + d, 1.56), j), u = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]), v = new THREE.Vector3(r[0] - p[0], r[1] - p[1], r[2] - p[2]);
      return u.cross(v).normalize();
    }
    // u serré sur le visage : l'image du visage est plus fine que celle de la nuque
    function aDeU(u) { var t = u * 2 - 1; return Math.sign(t) * Math.pow(Math.abs(t), PW) * PI; }
    function uDeA(a) { return (Math.sign(a) * Math.pow(Math.abs(a) / PI, 1 / PW) + 1) / 2; }
    function eDeV(v) { return (v - 0.5) * PI; }
    // position dans l'image (1024 × 1024) d'un point du visage donné en mètres
    function px2(px, py) { var e = Math.asin(clamp(py / RY, -0.999, 0.999)), a = Math.asin(clamp(px / (RX * Math.cos(e) * (1 - 0.27 * lisse(-0.012, -0.112, py))), -0.999, 0.999)); return [uDeA(a) * 1024, (1 - (e / PI + 0.5)) * 1024]; }

    // Où poussent les poils (0 à 1) et leur longueur (m)
    function pilosite(px, py, z, f) {
      var ax = Math.abs(px), v = 0;
      if (z > 0.02 && f.beard) {
        var haut = -0.030 - 0.020 * (1 - Math.pow(clamp(ax / 0.062, 0, 1), 1.6)) + 0.030 * lisse(0.052, 0.068, ax);
        v = lisse(haut + 0.004, haut - 0.006, py);
        var bouche = Math.pow(px / 0.0225, 2) + Math.pow((py + 0.0665) / 0.0098, 2); v *= lisse(0.75, 1.25, bouche);
        v = Math.max(v, lisse(0.030, 0.024, ax) * lisse(-0.0625, -0.0585, py) * lisse(-0.0450, -0.0485, py));     // moustache
        v *= 1 - 0.75 * lisse(0.0095, 0.004, ax) * lisse(-0.084, -0.079, py) * 0.4;
      } else if (z <= 0.02 && f.beard) v = lisse(-0.02, -0.035, py) * lisse(-0.055, 0.02, z);
      var front = 0.066 - 0.012 * lisse(0.03, 0.05, ax) - 0.075 * lisse(0.053, 0.066, ax);                          // cheveux : ligne du front, tempes
      var ch = z > 0.012 ? lisse(front, front + 0.007, py) : lisse(-0.078, -0.066, py);
      return Math.max(v, ch);
    }
    function longueur(px, py, z, f) {
      var L = f.barbe || 0.016, ch = py > 0.0 || z < 0.0; if (ch) return 0.0055;
      return mix(0.006, L, lisse(-0.052, -0.098, py) * lisse(0.07, 0.02, Math.abs(px) * 0.9)) * (py > -0.06 && Math.abs(px) < 0.03 ? 0.8 : 1);
    }

    // Peau du visage : carnation, rougeurs, sourcils, lèvres, rides, ombre de barbe
    function peau(f, j) {
      return M('peau:' + f.skin + f.beard + j + (f.age || 0), function () {
        var S = 1024, c = canvas(S), g = c.getContext('2d'), R = rng(7 + (f.age || 0)), i;
        g.fillStyle = f.skin; g.fillRect(0, 0, S, S);
        function halo(px, py, r, col, a) { var p = px2(px, py), q = g.createRadialGradient(p[0], p[1], 0, p[0], p[1], r); q.addColorStop(0, col.replace('A)', a + ')')); q.addColorStop(1, col.replace('A)', '0)')); g.fillStyle = q; g.fillRect(p[0] - r, p[1] - r, r * 2, r * 2); }
        for (i = 0; i < 260; i++) { var x = R() * S, y = R() * S, r = 20 + R() * 70, q = g.createRadialGradient(x, y, 0, x, y, r), d = R() < 0.5 ? '120,55,30' : '255,215,175'; q.addColorStop(0, 'rgba(' + d + ',.05)'); q.addColorStop(1, 'rgba(' + d + ',0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
        [-1, 1].forEach(function (s) { halo(s * 0.042, -0.026, 95, 'rgba(185,72,48,A)', 0.13); halo(s * EX, EY - 0.004, 62, 'rgba(82,38,24,A)', 0.34); halo(s * EX, EY + 0.012, 46, 'rgba(82,38,24,A)', 0.16); halo(s * 0.0125, -0.037, 30, 'rgba(160,60,40,A)', 0.2); });
        halo(0, -0.034, 46, 'rgba(190,80,55,A)', 0.13); halo(0, 0.045, 120, 'rgba(255,222,185,A)', 0.14);
        for (i = 0; i < 5200; i++) { g.fillStyle = 'rgba(' + (R() < 0.55 ? '70,30,14,' : '255,226,196,') + (R() * 0.055).toFixed(3) + ')'; g.fillRect(R() * S, R() * S, 1.6, 1.6); }           // grain de la peau
        // sourcils, poil par poil
        var pc = f.beard || '#20140C'; g.lineCap = 'round';
        [-1, 1].forEach(function (s) { for (i = 0; i < (j ? 150 : 240); i++) { var t = R(), bx = 0.0105 + t * 0.0375, by = 0.0236 + 0.0026 * Math.sin(t * 2.6) - 0.0052 * lisse(0.55, 1, t) + (R() - 0.5) * 0.0052 * (1 - 0.55 * t), a = px2(s * bx, by), b = px2(s * (bx + 0.0032), by + 0.0016 * (1 - 1.6 * t)); g.strokeStyle = teinte(pc, 0, 0, (R() - 0.5) * 0.09); g.globalAlpha = 0.45 + R() * 0.45; g.lineWidth = 1.3; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); } }); g.globalAlpha = 1;
        // narines
        [-1, 1].forEach(function (s) { var p = px2(s * 0.0072, -0.0432); g.fillStyle = 'rgba(38,14,8,.72)'; g.beginPath(); g.ellipse(p[0], p[1], 10, 5, s * 0.3, 0, TAU); g.fill(); });
        // lèvres
        function trait(pts, col, fill) { g.beginPath(); pts.forEach(function (p, k) { var a = px2(p[0], p[1]); g[k ? 'lineTo' : 'moveTo'](a[0], a[1]); }); if (fill) { g.closePath(); g.fillStyle = col; g.fill(); } }
        var ls = [], li = []; for (i = 0; i <= 20; i++) { var u = i / 10 - 1, au = Math.abs(u); ls.push([u * 0.0235, -0.0656 + 0.0066 * Math.pow(1 - au, 0.75) - 0.0016 * gs(u, 0.13)]); li.push([u * 0.0225, -0.0656 - 0.0088 * Math.pow(1 - u * u, 0.8)]); }
        g.filter = 'blur(1.2px)'; trait(ls.concat([[0.0235, -0.0656], [-0.0235, -0.0656]]), melange(f.skin, '#7A3A2E', 0.5), true); trait(li.concat([[0.0225, -0.0654], [-0.0225, -0.0654]]), melange(f.skin, '#9A5042', 0.42), true); g.filter = 'none';
        trait([[-0.024, -0.0662], [-0.012, -0.0652], [0, -0.0657], [0.012, -0.0652], [0.024, -0.0662]]); g.strokeStyle = 'rgba(52,16,10,.75)'; g.lineWidth = 2; g.stroke();
        // rides : front, pattes d'oie, sillons
        if (f.age) { g.strokeStyle = 'rgba(70,32,18,' + (0.10 + f.age * 0.07) + ')'; g.lineWidth = 2; g.filter = 'blur(1px)'; [0.043, 0.051, 0.059].forEach(function (y, k) { trait([[-0.03 + k * 0.003, y - 0.002], [-0.012, y + 0.0012], [0.004, y], [0.02, y + 0.001], [0.031 - k * 0.003, y - 0.002]]); g.stroke(); }); [-1, 1].forEach(function (s) { [[0.004, 0.008], [0.001, 0.001], [-0.002, -0.006]].forEach(function (q) { trait([[s * 0.049, EY + q[0]], [s * 0.058, EY + q[1]]]); g.stroke(); }); trait([[s * 0.016, -0.036], [s * 0.0235, -0.05], [s * 0.026, -0.062]]); g.stroke(); trait([[s * 0.02, EY - 0.0135], [s * 0.032, EY - 0.017], [s * 0.043, EY - 0.013]]); g.stroke(); }); g.filter = 'none'; }
        // racine des poils (la barbe et les cheveux ont une base sombre, visible même de loin)
        var Q = 192, mc = canvas(Q), mg = mc.getContext('2d'), im = mg.createImageData(Q, Q), D = im.data, pr = new THREE.Color(pc).multiplyScalar(0.55).convertLinearToSRGB(), yy, xx;
        for (yy = 0; yy < Q; yy++) { var e = eDeV(1 - (yy + 0.5) / Q), ce = Math.cos(e), Y = RY * Math.sin(e), re = RX * ce * (1 - 0.27 * lisse(-0.012, -0.112, Y)); for (xx = 0; xx < Q; xx++) { var a2 = aDeU((xx + 0.5) / Q), k = (yy * Q + xx) * 4; D[k] = pr.r * 255; D[k + 1] = pr.g * 255; D[k + 2] = pr.b * 255; D[k + 3] = 225 * pilosite(Math.sin(a2) * re, Y, 0.0925 * Math.cos(a2) * ce, f); } }
        mg.putImageData(im, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(mc, 0, 0, S, S);
        var tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding; tx.anisotropy = 8;
        return std({ map: tx, roughness: 0.58 });
      });
    }
    // Couches de poils : la même surface, de plus en plus écartée de la peau et de plus en plus clairsemée
    function poils(f, j, parent) {
      var cle = f.beard + (f.barbe || 0) + j, col = f.beard || '#1C120B', N = f.beard ? Math.round(5 + (f.barbe || 0.016) / 0.0055) : 4;
      var tx = once('poils:' + cle, function () {
        var S = 512, c = canvas(S), g = c.getContext('2d'), im = g.createImageData(S, S), D = im.data, R = rng(17), n = 30000, base = new THREE.Color(col), t = new THREE.Color();
        for (var i = 0; i < n; i++) {
          var x = R() * S, y = R() * S, e = eDeV(1 - y / S), a = aDeU(x / S), X = RX * Math.sin(a) * Math.cos(e) * (1 - 0.27 * lisse(-0.012, -0.112, RY * Math.sin(e))), w = pilosite(X, RY * Math.sin(e), 0.0925 * Math.cos(a) * Math.cos(e), f);
          if (R() > w) continue;
          var h = (0.45 + 0.55 * R()) * Math.min(1, w * 1.2); t.copy(base).offsetHSL(0, 0, (R() - 0.5) * 0.16); t.convertLinearToSRGB();
          for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) { var X2 = (x | 0) + dx, Y2 = (y | 0) + dy; if (X2 < 0 || Y2 < 0 || X2 >= S || Y2 >= S) continue; var k = (Y2 * S + X2) * 4, v = 255 * h * (dx || dy ? 0.72 : 1); if (v > D[k + 3]) { D[k] = t.r * 255; D[k + 1] = t.g * 255; D[k + 2] = t.b * 255; D[k + 3] = v; } }
        }
        g.putImageData(im, 0, 0); var q = new THREE.CanvasTexture(c); q.encoding = THREE.sRGBEncoding; q.generateMipmaps = false; q.minFilter = THREE.LinearFilter; return q;
      });
      var NU = 32, NV = 24, gr = once('grille:' + cle, function () {
        var P = [], ok = [], i, j2; for (j2 = 0; j2 <= NV; j2++) for (i = 0; i <= NU; i++) { var v = 0.03 + j2 / NV * 0.8, u = i / NU, a = aDeU(u), e = eDeV(v), p = tete(a, e, j), n = normale(a, e, j); P.push([p, n, longueur(p[0], p[1], p[2], f), pilosite(p[0], p[1], p[2], f), u, v]); }
        for (j2 = 0; j2 < NV; j2++) for (i = 0; i < NU; i++) { var q = j2 * (NU + 1) + i; ok.push(P[q][3] + P[q + 1][3] + P[q + NU + 1][3] + P[q + NU + 2][3] > 0.02); }
        return { P: P, ok: ok };
      });
      for (var i = 1; i <= N; i++) (function (k) {
        var mat = M('poil:' + cle + ':' + i, function () { return std({ map: tx, alphaTest: clamp(k * 0.9, 0.06, 0.92), roughness: 0.9, side: THREE.DoubleSide, color: new THREE.Color(mix(0.62, 1.05, k), mix(0.62, 1.05, k), mix(0.62, 1.05, k)) }); });
        m(nappe(NU, NV, function (u, v) { var c = gr.P[Math.round(v * NV) * (NU + 1) + Math.round(u * NU)], p = c[0], n = c[1], L = c[2] * k; return [p[0] + n.x * L * 0.8, p[1] + n.y * L * 0.45 - L * 0.62 * (p[1] < -0.04 ? 1 : 0.2), p[2] + n.z * L * 0.85, c[4], c[5]]; }, false, function (u, v) { return gr.ok[Math.floor(v * NV) * NU + Math.floor(u * NU)]; }), mat, 0, 0, 0, parent);
      })(i / N);
    }

    function oeil(s, j, zS, peauM, parent, lids, f) {
      var g = new THREE.Group(), r = 0.0122 * (j ? 1.05 : 1), q; g.position.set(s * EX, EY, zS + 0.0032 - r); g.rotation.y = s * 0.05; parent.add(g);
      m(new THREE.SphereGeometry(r, 16, 10), M('oeil', function () { return std({ color: '#D9D0C4', roughness: 0.28 }); }), 0, 0, 0, g);
      q = m(new THREE.SphereGeometry(r * 1.012, 18, 4, 0, TAU, 0, 0.5), M('iris', function () {
        var c = canvas(128, 64), x = c.getContext('2d'), R = rng(3), l = x.createLinearGradient(0, 0, 0, 64); l.addColorStop(0, '#050302'); l.addColorStop(0.36, '#050302'); l.addColorStop(0.42, '#4A2C16'); l.addColorStop(0.75, '#5E3A1E'); l.addColorStop(0.93, '#1E1009'); l.addColorStop(1, '#6E6258'); x.fillStyle = l; x.fillRect(0, 0, 128, 64);
        for (var i = 0; i < 60; i++) { x.strokeStyle = R() < 0.5 ? 'rgba(150,100,55,.35)' : 'rgba(25,12,5,.35)'; var a = R() * 128; x.beginPath(); x.moveTo(a, 27); x.lineTo(a + R() * 4 - 2, 58); x.stroke(); }
        var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.flipY = false; return std({ map: t, roughness: 0.08 });
      }), 0, 0, 0, g); q.rotation.x = PI / 2;
      // paupières (la supérieure pivote pour cligner), cils
      var R2 = r * 1.075, h = j ? 0.0064 : 0.0061 - (f.age || 0) * 0.0003, a1 = Math.acos(h / R2), a2 = Math.acos((j ? 0.0060 : 0.0054) / R2), up = new THREE.Group(); up.userData.only = 'paupiere'; g.add(up);
      m(new THREE.SphereGeometry(R2, 18, 6, 0, TAU, 0, a1), peauM, 0, 0, 0, up); q = m(new THREE.TorusGeometry(R2 * Math.sin(a1), 0.0006, 4, 20), M('cils', function () { return std({ color: '#1C100A', roughness: 1 }); }), 0, h, 0, up); q.rotation.x = PI / 2;
      q = m(new THREE.SphereGeometry(R2, 18, 6, 0, TAU, 0, a2), peauM, 0, 0, 0, g); q.rotation.x = PI;
      up.rotation.x = 0.04; up.rotation.z = -s * 0.13; lids.push(up);
    }
    function oreille(s, peauM, parent) {
      var g = new THREE.Group(); g.position.set(s * 0.0715, -0.004, -0.008); g.rotation.set(0.1, s * 0.42, s * -0.08); parent.add(g);
      var o = m(new THREE.TorusGeometry(0.0175, 0.0046, 6, 18, TAU * 0.86), peauM, s * 0.006, 0.004, 0, g); o.rotation.set(0, PI / 2, 0); o.rotateZ(-PI * 0.36); o.scale.set(0.86, 1.32, 1);
      o = m(new THREE.SphereGeometry(0.0168, 10, 8), peauM, s * 0.0008, 0.001, 0.001, g); o.scale.set(0.32, 1.38, 0.86); o = m(new THREE.SphereGeometry(0.0068, 8, 6), peauM, s * 0.0045, -0.0245, 0.0035, g); o.scale.set(0.6, 1.05, 0.9);
    }

    // Coiffes
    function calotte(f, parent) {
      var g = nappe(40, 14, function (u, v) { var a = u * TAU, p = table([[0, 1.045, 0], [0.1, 1.07, 0.007], [0.38, 1.03, 0.030], [0.6, 0.9, 0.0465], [0.8, 0.62, 0.0600], [0.92, 0.32, 0.0660], [1, 0.0, 0.0680]], v); return [Math.sin(a) * 0.0725 * p[1], p[2], Math.cos(a) * 0.094 * p[1]]; }, true), c = m(g, coton(f.cap || '#EFE8DA', true), 0, 0.05, -0.004, parent); c.rotation.x = -0.13;
    }
    function turban(f, parent) {
      var mat = coton(f.cap || '#F4F0E6', false), R = rng(23), i, k;
      for (i = 0; i < 7; i++) {
        var pts = [], h = 0.052 + i * 0.0092, sc = 1.02 + 0.13 * Math.sin((i + 0.6) / 7 * PI), inc = (i % 2 ? 1 : -1) * (0.012 + 0.006 * R()), ph = R() * TAU;
        for (k = 0; k < 16; k++) { var a = k / 16 * TAU, r = sc * (1 + 0.012 * Math.sin(a * 3 + ph)); pts.push(new THREE.Vector3(Math.sin(a) * 0.0755 * r, h + inc * Math.sin(a + (i % 3) * 0.5) - 0.006 * Math.cos(a), Math.cos(a) * 0.0965 * r - 0.004)); }
        var t = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 34, 0.0145 + R() * 0.003, 7, true); m(t, mat, 0, 0, 0, parent);
      }
      var d = m(new THREE.SphereGeometry(0.078, 28, 12, 0, TAU, 0, PI / 2), mat, 0, 0.088, -0.004, parent); d.scale.set(0.98, 0.58, 1.22);
      m(nappe(8, 12, function (u, v) { return [0.018 + (u - 0.5) * 0.05 * (1 + v * 0.3) + Math.sin(v * 5) * 0.003, 0.075 - v * 0.24, -0.112 - 0.012 * Math.sin(v * 2.2) - 0.006 * Math.cos(u * 9)]; }), mat, 0, 0, 0, parent);                      // pan qui retombe dans le dos
    }
    function capuche(mat, parent) {   // capuche relevée de la djellaba, en pointe vers l'arrière
      m(nappe(30, 18, function (u, v) {
        var a = (u - 0.5) * PI * 1.56, k = lisse(0.42, 1, v), w = mix(0.0905, 0.008, k) * (1 + 0.05 * Math.sin(v * PI)), h = mix(0.129, 0.02, k), z = mix(0.074, -0.205, v), y0 = mix(0, 0.092, k), x = Math.sin(a) * w, y = Math.cos(a) * h, b = Math.abs(a) - PI / 2;
        if (b > 0) { var q = b / (PI * 0.28); y = -0.19 * q * (1 - 0.72 * k); x = Math.sign(a) * w * (1 + 0.32 * q); z -= 0.028 * q * (1 - v); }
        z -= 0.02 * (1 - Math.cos(a)) * (1 - v) * (b > 0 ? 0.6 : 1);
        return [x, y + y0 + 0.003 * Math.sin(u * 19 + v * 5) * (1 - k), z, u * 0.5, v * 0.3];
      }), mat, 0, 0, 0, parent);
    }

    function teteDe(f, jeune, robeM, lids) {
      var H = new THREE.Group(), j = jeune ? 1 : 0, sk = peau(f, j);
      m(nappe(58, 46, function (u, v) { var a = aDeU(u), e = eDeV(0.002 + v * 0.996), p = tete(a, e, j); return [p[0], p[1], p[2], u, 0.002 + v * 0.996]; }, true), sk, 0, 0, 0, H);
      var uni = M('uni:' + f.skin, function () { return std({ color: teinte(f.skin, 0, 0.02, -0.02), roughness: 0.6 }); }), pau = M('paup:' + f.skin, function () { return std({ color: teinte(f.skin, 0, 0.02, -0.075), roughness: 0.62 }); }), zS = tete(Math.asin(EX / RX), Math.asin(EY / RY), j)[2];
      [-1, 1].forEach(function (s) { oeil(s, j, zS, pau, H, lids, f); oreille(s, uni, H); });
      poils(f, j, H);
      if (f.head === 'cap') calotte(f, H); if (f.head === 'turban') turban(f, H); if (f.head === 'hood') capuche(robeM, H);
      // bouche : s'ouvre quand le personnage parle ; dents en retrait
      var zb = tete(0, Math.asin(-0.0656 / RY), j)[2], bo = new THREE.Group(); bo.position.set(0, -0.0664, zb + 0.0012); bo.rotation.x = 0.1; bo.userData.only = 'bouche'; H.add(bo);
      m(new THREE.CircleGeometry(0.0125, 20), M('bouche', function () { return new THREE.MeshBasicMaterial({ color: '#2A0E09' }); }), 0, 0, 0, bo).scale.set(1.25, 0.62, 1); m(new THREE.PlaneGeometry(0.017, 0.003), M('dents', function () { return std({ color: '#CFC4B2', roughness: 0.5 }); }), 0, 0.0045, 0.0003, bo);
      bo.scale.y = 0.05; H.userData.bouche = bo;
      return H;
    }

    /* ---------- mains ---------- */

    // La main pend vers −y, paume vers +z ; plie : 0 (détendue) à 1 (serrée sur un objet)
    function main(s, plie, mat) {
      var g = new THREE.Group(), pl = new THREE.Group(), i;
      var pa = m(new THREE.SphereGeometry(0.041, 16, 12), mat, 0, -0.038, 0, g); pa.scale.set(0.92, 1.12, 0.4);
      for (i = 0; i < 4; i++) {
        var L = [0.034, 0.038, 0.036, 0.029][i], x = (i - 1.5) * 0.0172 * s, f1 = new THREE.Group(), f2 = new THREE.Group(); f1.position.set(x, -0.073 + Math.abs(i - 1.3) * 0.0035, 0.001); f1.rotation.x = -(0.22 + plie * 1.05 + i * 0.04); f1.rotation.z = (i - 1.5) * 0.045 * s; g.add(f1);
        m(new THREE.CapsuleGeometry(0.0079, L, 2, 7), mat, 0, -L / 2, 0, f1); f2.position.y = -L; f2.rotation.x = -(0.3 + plie * 1.15); f1.add(f2); m(new THREE.CapsuleGeometry(0.0069, L * 0.82, 2, 7), mat, 0, -L * 0.41, 0, f2);
      }
      pl.position.set(-0.03 * s * -1, -0.024, 0.006); pl.rotation.set(-0.35 - plie * 0.4, 0, 0.62 * s); g.add(pl); m(new THREE.CapsuleGeometry(0.0092, 0.032, 2, 7), mat, 0, -0.018, 0, pl); var p2 = new THREE.Group(); p2.position.y = -0.036; p2.rotation.set(-0.35 - plie * 0.5, 0, -0.25 * s); pl.add(p2); m(new THREE.CapsuleGeometry(0.0079, 0.022, 2, 7), mat, 0, -0.012, 0, p2);
      return g;
    }

    /* ---------- corps ---------- */

    // demi-largeur, demi-profondeur, ampleur des plis selon la hauteur (stature de 1,70 m)
    var COUPE = [[0.025, 0.272, 0.226, 0.13], [0.25, 0.250, 0.203, 0.115], [0.55, 0.226, 0.182, 0.09], [0.85, 0.205, 0.165, 0.06], [1.02, 0.197, 0.156, 0.04], [1.15, 0.200, 0.153, 0.026], [1.27, 0.205, 0.147, 0.014], [1.34, 0.203, 0.134, 0.008], [1.38, 0.182, 0.119, 0.004], [1.408, 0.144, 0.103, 0.002], [1.432, 0.102, 0.084, 0], [1.455, 0.064, 0.063, 0]];
    var ASSIS = [[0.06, 0.222, 0.19, 0.06], [0.3, 0.207, 0.172, 0.05], [0.5, 0.197, 0.158, 0.034], [0.64, 0.203, 0.15, 0.018], [0.75, 0.203, 0.134, 0.008], [0.79, 0.182, 0.119, 0.004], [0.818, 0.144, 0.103, 0.002], [0.842, 0.102, 0.084, 0], [0.865, 0.064, 0.063, 0]];
    function robe(coupe, mat, graine, ampleur, k, ouvert) {
      var R = rng(graine), p1 = R() * TAU, p2 = R() * TAU, p3 = R() * TAU, y0 = coupe[0][0], y1 = coupe[coupe.length - 1][0];
      return m(nappe(64, 26, function (u, v) {
        var a = ouvert ? PI + (u - 0.5) * (TAU - ouvert) : (u * 2 - 1) * PI, y = mix(y0, y1, v < 0.6 ? v * 1.32 : 0.792 + (v - 0.6) * 0.52), c = table(coupe, y), f = 0.52 * Math.cos(a * 9 + p1 + Math.sin(y * 3.1)) + 0.33 * Math.cos(a * 14 + p2 - y * 1.7) + 0.2 * Math.cos(a * 23 + p3 + y * 2.3), q = (f > 0 ? f * 0.55 : -Math.pow(-f, 0.72)) * c[3] * ampleur, n = 2.35, sx = Math.sin(a), cz = Math.cos(a), e = Math.pow(Math.pow(Math.abs(sx), n) + Math.pow(Math.abs(cz), n), -1 / n), r = e * (1 + q) * k;
        return [sx * c[1] * r, y, cz * c[2] * r, a / TAU * 1.35, y];
      }, !ouvert), mat);
    }

    function figure(who, override) {
      var f = Object.assign({}, FIG[who] || FIG.nour, override || {}), g = new THREE.Group(), assis = f.pose === 'seated', s = f.h / 1.7, jeune = who === 'eleve' || who === 'player';
      var gr = 0; String(who + f.robe).split('').forEach(function (c) { gr = (gr * 31 + c.charCodeAt(0)) >>> 0; });
      var robeM = laine(f.robe, f.raie === undefined ? melange(f.robe, '#E9DCC4', 0.55) : f.raie, f.force === undefined ? 0.4 : f.force), peauM = M('main:' + f.skin, function () { return std({ color: teinte(f.skin, 0, 0.02, -0.03), roughness: 0.62 }); });
      var C = new THREE.Group(); C.scale.setScalar(s); g.add(C); var bras = [null, null], hy = assis ? 0.985 : 1.575, lids = [];
      function V(x, y, z) { return new THREE.Vector3(x, y, z); }
      var rb = robe(assis ? ASSIS : COUPE, robeM, gr, f.apron ? 0.8 : 1, 1); C.add(rb);
      // col de la tunique, tresse et boutons de passementerie sur le devant
      var cy = assis ? 0.845 : 1.435, col = m(new THREE.TorusGeometry(0.0565, 0.0085, 8, 26), coton('#E4DCCA', false), 0, cy + 0.019, 0.001, C); col.rotation.x = PI / 2 - 0.14;
      if (!f.apron) { var fil = M('tresse:' + f.robe, function () { return std({ color: melange(f.robe, f.robe === '#E9E2D3' ? '#A78F62' : '#D9C49A', 0.38), roughness: 0.7 }); }), cp = assis ? ASSIS : COUPE, tp = [], i; for (i = 0; i <= 8; i++) { var ty = cy - 0.012 - i * 0.034; tp.push(V(0, ty, table(cp, ty)[2] + 0.002)); } m(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tp), 20, 0.003, 5), fil, 0, 0, 0, C); for (i = 0; i < 9; i++) { var by = cy - 0.02 - i * 0.028; m(new THREE.SphereGeometry(0.0046, 8, 6), fil, 0.008, by, table(cp, by)[2] + 0.0035, C); } }
      if (f.cloak) { var bu = robe(assis ? ASSIS : COUPE.map(function (c) { return [c[0], c[1] * 1.05, c[2] * 1.1, c[3] * 1.5]; }), laine(f.cloak, melange(f.cloak, '#000000', 0.25), 0.35), gr + 5, 1, 1.07, 1.15); C.add(bu); }
      if (f.apron) { var ta = m(nappe(14, 12, function (u, v) { var y = mix(0.36, 1.1, v), c = table(COUPE, y), a = (u - 0.5) * 1.5; return [Math.sin(a) * c[1] * 1.07, y, Math.cos(a) * c[2] * 1.12 + 0.004 * Math.cos(u * 26 + v * 3) * (1 - v), u * 0.4, y]; }), laine(f.apron, null, 0), 0, 0, 0, C); ta.name = 'tablier'; }
      if (f.apron || f.ceinture) { var ce = m(nappe(48, 4, function (u, v) { var a = (u * 2 - 1) * PI, y = 1.005 + (v - 0.5) * 0.045, c = table(COUPE, y), e = 1.10 + 0.02 * Math.sin(v * PI); return [Math.sin(a) * c[1] * e, y, Math.cos(a) * c[2] * e, u, v * 0.05]; }, true), laine(melange(f.robe, '#2A1A10', 0.5), null, 0), 0, 0, 0, C); ce.name = 'ceinture'; }
      if (f.head !== 'hood') m(nappe(16, 14, function (u, v) { var a = (u - 0.5) * PI, w = mix(0.105, 0.006, Math.pow(v, 0.9)), y = (assis ? 0.8 : 1.385) - v * 0.33; return [Math.sin(a) * w, y + 0.012 * Math.cos(a), -(assis ? 0.115 : 0.118) - 0.038 * Math.cos(a) * (1 - v) - 0.045 * Math.sin(v * PI), u * 0.25, y]; }), robeM, 0, 0, 0, C);   // capuchon rabattu
      if (assis) {   // jambes croisées sous l'étoffe
        m(nappe(60, 20, function (u, v) {
          var a = (u * 2 - 1) * PI, r = 1 - v, b = Math.abs(a), ra = 0.24 + 0.165 * Math.exp(-Math.pow((b - 1.12) / 0.5, 2)) + 0.03 * Math.cos(b) + 0.012 * Math.cos(a * 11 + gr % 5), x = Math.sin(a) * ra * r, z = Math.cos(a) * ra * r * 0.98 + 0.07;
          var ge = Math.exp(-(Math.pow((Math.abs(x) - 0.262) / 0.085, 2) + Math.pow((z - 0.2) / 0.1, 2))), cu = Math.exp(-(Math.pow((Math.abs(x) - 0.17) / 0.1, 2) + Math.pow((z - 0.13) / 0.12, 2))), ti = Math.exp(-(Math.pow(x / 0.15, 2) + Math.pow((z - 0.25) / 0.07, 2)));
          var y = 0.004 + (0.07 + 0.085 * ge + 0.095 * cu + 0.055 * ti) * Math.pow(1 - Math.pow(r, 5), 0.6) + (0.006 * Math.cos(a * 15 + r * 12) + 0.004 * Math.cos(a * 27 - r * 9)) * lisse(0.25, 0.6, r) * lisse(1, 0.86, r);
          return [x, y, z, a / TAU * 1.8, r * 0.4];
        }, true), robeM, 0, 0, 0, C);
      } else [-1, 1].forEach(function (d) {   // babouches de cuir
        var b = m(nappe(20, 14, function (u, v) { var a = u * TAU, t = v, w = 0.043 * Math.pow(Math.sin(PI * clamp(t * 0.93 + 0.05, 0, 1)), 0.55), h = mix(0.05, 0.02, lisse(0.25, 0.95, t)), z = -0.075 + t * 0.262; return [Math.sin(a) * w, Math.max(0.002, 0.014 + Math.cos(a) * h * 0.75), z]; }, true), M('cuir:' + (jeune ? 1 : 0), function () { return std({ color: jeune ? '#B98E3C' : '#C7A657', roughness: 0.55, side: THREE.DoubleSide }); }), d * 0.088, 0, 0.055, C); b.rotation.y = d * 0.12;
      });
      // bras : épaule → coude → poignet, manches larges qui pendent
      [-1, 1].forEach(function (d) {
        var k = d > 0 ? 1 : 0, tient = !!f.item && (assis || d > 0 || f.item === 'hammer'), A = assis ? V(d * 0.15, 0.758, -0.004) : V(d * 0.152, 1.348, -0.004), B = assis ? V(d * 0.248, 0.5, 0.08) : V(d * 0.243, 1.06, 0.005), W = assis ? V(d * 0.12, 0.445, 0.295) : f.item && d > 0 ? V(d * 0.25, 0.86, 0.15) : V(d * 0.2, 0.845, 0.13), G = new THREE.Group(); G.position.copy(A); C.add(G);
        function L(p) { return p.clone().sub(A); }
        var fin = B.clone().lerp(W, 0.86), ph = gr % 7 + d;
        var ge = manche([L(A), L(A.clone().lerp(B, 0.42)).add(V(d * 0.018, 0.01, 0)), L(B), L(B.clone().lerp(fin, 0.5)), L(fin)], function (v) { return table([[0, 0.025], [0.1, 0.055], [0.22, 0.063], [0.45, 0.058], [0.6, 0.063], [0.85, 0.08], [1, 0.094]], v)[1]; }, function (v, a) { return (0.05 * Math.cos(a * 4 + ph + v * 9) + 0.035 * Math.cos(a * 7 - v * 14)) * lisse(0.05, 0.4, v) + 0.1 * Math.exp(-Math.pow((v - 0.52) / 0.07, 2)) * Math.cos(a * 3 + 1); }, 22, 22);
        // l'ouverture de la manche tombe vers le bas
        var pos = ge.attributes.position, uv = ge.attributes.uv; for (var i = 0; i < pos.count; i++) { var t = Math.floor(i / 23) / 22, y = pos.getY(i); if (t > 0.6 && y < L(fin).y + 0.03) pos.setY(i, y - 0.05 * lisse(0.6, 1, t) * (assis ? 0.5 : 1)); } ge.computeVertexNormals();
        m(ge, robeM, 0, 0, 0, G);
        var av = L(W).sub(L(B)).normalize(); var po = m(new THREE.CylinderGeometry(0.024, 0.032, 0.13, 12), peauM, 0, 0, 0, G); po.position.copy(L(W)).addScaledVector(av, -0.055); po.quaternion.setFromUnitVectors(V(0, -1, 0), av);
        var ma = main(d, tient ? 1 : 0.15, peauM); ma.position.copy(L(W)); ma.quaternion.setFromUnitVectors(V(0, -1, 0), av); ma.rotateY(assis ? d * -0.9 : tient ? d * -1.2 : d * -1.35); G.add(ma);
        bras[k] = G;
      });
      // cou et tête
      m(nappe(24, 8, function (u, v) { var a = (u * 2 - 1) * PI, r = table([[0, 0.064], [0.3, 0.051], [0.7, 0.047], [1, 0.05]], v)[1]; return [Math.sin(a) * r, hy - 0.165 + v * 0.105, Math.cos(a) * r * 0.98 - 0.012 + v * 0.004]; }, true), peauM, 0, 0, 0, C);
      var HG = new THREE.Group(), t0 = teteDe(f, jeune, robeM, lids), tk = jeune ? 0.97 : 1; HG.position.set(0, hy - 0.095, -0.004); t0.position.y = 0.095; t0.scale.setScalar(tk); HG.add(t0); C.add(HG);
      // objets tenus
      var it = null, mo = assis ? null : bras[1], P0 = mo ? mo.position : V(0, 0, 0);
      if (f.item === 'scroll') { it = new THREE.Group(); m(new THREE.CylinderGeometry(0.019, 0.019, 0.27, 16), MAT.paper(), 0, 0, 0, it); m(new THREE.TorusGeometry(0.0195, 0.0025, 6, 18), M('ruban', function () { return std({ color: '#7E2C22', roughness: 0.8 }); }), 0, 0, 0, it).rotation.x = PI / 2; it.position.copy(V(0.25, 0.79, 0.185).sub(P0)); it.rotation.set(0.5, 0, 0.25); }
      if (f.item === 'staff') { it = m(new THREE.CylinderGeometry(0.014, 0.018, 1.66, 10), MAT.cedar(), 0, 0, 0); it.position.set(0.262, 0.83, 0.19); C.add(it); it = null; }
      if (f.item === 'hammer') { it = new THREE.Group(); m(new THREE.CylinderGeometry(0.011, 0.013, 0.27, 8), MAT.cedar(), 0, 0, 0, it); m(new THREE.BoxGeometry(0.13, 0.024, 0.026), MAT.iron(), 0, 0.13, 0, it); it.position.copy(V(0.25, 0.8, 0.19).sub(P0)); it.rotation.set(0.9, 0.3, 0); }
      if (f.item === 'book' || f.item === 'tablet' || f.item === 'register') {
        it = new THREE.Group(); var cu = M('reliure:' + f.item, function () { return std({ color: f.item === 'register' ? '#4E2418' : '#6E2A1E', roughness: 0.6 }); });
        if (f.item === 'tablet') { m(new THREE.BoxGeometry(0.2, 0.3, 0.014), MAT.cedar(), 0, 0, 0, it); m(new THREE.PlaneGeometry(0.18, 0.27), MAT.paper(), 0, -0.005, 0.0078, it); }
        else if (assis) { [-1, 1].forEach(function (d) { var pg = m(new THREE.BoxGeometry(0.15, 0.012, 0.21), cu, d * 0.074, 0, 0, it); pg.rotation.z = d * 0.12; var pa = m(new THREE.BoxGeometry(0.14, 0.02, 0.195), MAT.paper(), d * 0.072, 0.013, 0, it); pa.rotation.z = d * 0.12; }); }
        else { m(new THREE.BoxGeometry(0.17, 0.235, 0.034), cu, 0, 0, 0, it); m(new THREE.BoxGeometry(0.158, 0.222, 0.027), M('tranche', function () { return std({ color: '#D8CBAE', roughness: 0.95 }); }), 0.008, 0, 0, it); }
        if (assis) { it.position.set(0, f.item === 'tablet' ? 0.46 : 0.425, 0.355); it.rotation.x = f.item === 'tablet' ? -0.95 : 0.35; }
        else { it.position.copy(V(0.212, 0.87, 0.2).sub(P0)); it.rotation.set(-0.35, -0.5, 0.12); }
      }
      if (it) (mo || C).add(it);
      g.traverse(function (o) { if (o.isMesh) { o.castShadow = !(o.material.alphaTest > 0); o.receiveShadow = true; } });
      t0.userData.bouche.traverse(function (o) { o.castShadow = false; });
      if (K.fusionner) { [HG].concat(bras).forEach(function (x) { K.fusionner(x); }); }
      g.userData = { head: hy * s, seated: assis, headG: HG, mouth: t0.userData.bouche, arms: bras, lids: lids };
      return g;
    }
    return { figure: figure };
  };
})();
