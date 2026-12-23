/*
 * Talib 1341 — la médersa telle qu'elle est sur les photos.
 *
 * Les façades de la cour, le porche, le mur du mihrab, le sol et le bassin sont des relevés tirés des
 * photos réelles (assets/img/tex/cour-*.webp, salle-*.webp ; auteurs et licences dans
 * docs/CREDITS_PHOTOS.md) : perspective redressée, mise à l'échelle en mètres, puis posée sur une
 * architecture en volume dont les contours (arcs festonnés, consoles, arc à lambrequins) ont été
 * relevés sur ces mêmes photos. Plan : J. de La Nézière, 1921, fig. 32. Colonnes, lambris et damier
 * reprennent les motifs, les couleurs et les dimensions des mosaïques photographiées.
 *
 * Repère : centre du bassin à l'origine, nord vers −z, est vers +x, mètres.
 */
(function () {
  'use strict';

  var T = window.TALIB = window.TALIB || {}, THREE = window.THREE;
  if (!THREE) return;
  var TAU = Math.PI * 2, DIR = 'assets/img/tex/', loader = new THREE.TextureLoader();

  /* ================================================================== */
  /* Contours relevés sur les photos (demi-profils : [écart à l'axe, hauteur]) */
  /* ================================================================== */

  var ARC_N = [[0.40, 2.5], [0.40, 2.835], [0.365, 2.85], [0.35, 2.9], [0.342, 2.96], [0.338, 3.1], [0.326, 3.2], [0.306, 3.3], [0.27, 3.38], [0.222, 3.44], [0.153, 3.487], [0.075, 3.513], [0, 3.522]];
  var ARC_S = ARC_N.map(function (p) { return [p[0], 2.5 + (p[1] - 2.5) * 0.905]; });
  var ARC_L = [[0.515, 2.5], [0.515, 2.86], [0.49, 2.88], [0.482, 2.96], [0.476, 3.05], [0.462, 3.15], [0.43, 3.25], [0.38, 3.33], [0.31, 3.4], [0.21, 3.465], [0.11, 3.505], [0, 3.52]];
  // console de stuc qui porte le grand arc de cèdre
  var CONSOLE = [[1.03, 4.38], [1.0, 4.5], [1.005, 4.6], [0.985, 4.72], [0.93, 4.79], [0.885, 4.805], [0.875, 4.87], [0.815, 4.915], [0.73, 4.905], [0.695, 4.97], [0.68, 5.2]];
  var CONSOLE_S = [[1.12, 4.42], [1.10, 4.5], [1.10, 4.66], [1.05, 4.78], [1.01, 4.85], [0.95, 4.9], [0.89, 4.93], [0.83, 4.95], [0.805, 5.02], [0.785, 5.13]];
  // arc à lambrequins (nord et sud), arc brisé à torsade (grands côtés)
  var LAMB_N = [[0.67, 5.2], [0.665, 5.3], [0.67, 5.34], [0.655, 5.42], [0.685, 5.5], [0.695, 5.6], [0.695, 5.68], [0.655, 5.7], [0.645, 5.78], [0.605, 5.8], [0.585, 5.88], [0.555, 5.9], [0.535, 5.98], [0.515, 6.0], [0.505, 6.09], [0.485, 6.13], [0.455, 6.1], [0.455, 6.03], [0.42, 6.03], [0.415, 6.12], [0.385, 6.15], [0.375, 6.2], [0.345, 6.24], [0.315, 6.2], [0.315, 6.15], [0.275, 6.13], [0.255, 6.04], [0.215, 6.04], [0.205, 6.12], [0.175, 6.16], [0.105, 6.16], [0.095, 6.22], [0.065, 6.27], [0.035, 6.28], [0.02, 6.38], [0, 6.41]];
  var LAMB_S = [[0.77, 5.13], [0.74, 5.25], [0.77, 5.35], [0.785, 5.45], [0.77, 5.6], [0.70, 5.65], [0.67, 5.73], [0.625, 5.77], [0.6, 5.85], [0.555, 5.91], [0.51, 5.86], [0.495, 5.84], [0.45, 5.9], [0.42, 5.99], [0.355, 6.02], [0.34, 6.11], [0.3, 6.16], [0.255, 6.11], [0.235, 6.07], [0.2, 6.11], [0.16, 6.15], [0.13, 6.24], [0.07, 6.28], [0.06, 6.38], [0, 6.43]];
  var ARC_CEDRE = [[0.66, 5.13], [0.645, 5.3], [0.635, 5.5], [0.61, 5.7], [0.56, 5.86], [0.48, 5.99], [0.36, 6.12], [0.21, 6.22], [0.09, 6.285], [0, 6.33]];
  // porte de la salle de prière et niche du mihrab
  var PORTE = [[0.92, 0], [0.92, 1.62], [0.945, 1.7], [0.95, 2.4], [0.90, 2.46], [0.885, 2.6], [0.87, 2.72], [0.86, 2.76], [0.875, 2.82], [0.872, 3.0], [0.86, 3.12], [0.838, 3.26], [0.80, 3.4], [0.74, 3.53], [0.65, 3.66], [0.53, 3.785], [0.4, 3.875], [0.25, 3.935], [0.1, 3.965], [0, 3.975]];
  var NICHE = [[0.46, 0], [0.46, 2.02], [0.42, 2.07], [0.405, 2.13], [0.45, 2.2], [0.49, 2.3], [0.512, 2.42], [0.512, 2.52], [0.49, 2.64], [0.43, 2.77], [0.33, 2.88], [0.2, 2.94], [0, 2.965]];
  // porte d'entrée sur la rue (arc brisé outrepassé, seuil à 0) et baie de la fontaine
  var ENTREE = [[-0.78, 0], [-0.78, 1.64], [-0.60, 1.70], [-0.58, 1.80], [-0.62, 1.88], [-0.68, 2.0], [-0.73, 2.13], [-0.755, 2.27], [-0.755, 2.4], [-0.73, 2.55], [-0.68, 2.7], [-0.58, 2.84], [-0.45, 2.95], [-0.25, 3.07], [-0.02, 3.17], [0.25, 3.06], [0.44, 2.93], [0.56, 2.82], [0.64, 2.7], [0.70, 2.56], [0.73, 2.42], [0.735, 2.27], [0.725, 2.13], [0.69, 2.0], [0.64, 1.88], [0.61, 1.8], [0.62, 1.72], [0.78, 1.64], [0.78, 0]];
  var SOURCE = [[-0.35, 0.394], [-0.35, 0.85], [-0.33, 0.9], [-0.325, 0.96], [-0.335, 1.03], [-0.325, 1.2], [-0.3, 1.32], [-0.245, 1.44], [-0.175, 1.53], [-0.095, 1.6], [0.005, 1.63], [0.1, 1.605], [0.19, 1.547], [0.27, 1.46], [0.325, 1.365], [0.353, 1.235], [0.353, 1.03], [0.335, 0.94], [0.353, 0.85], [0.353, 0.394]];
  // baie d'une porte de cellule (cadre de stuc de 1,15 × 1,30 m, posé à 0,85 m du sol)
  var BAIE = [[0.42, 0], [0.42, 1.45], [0.385, 1.51], [0.365, 1.57], [0.34, 1.65], [0.285, 1.69], [0.26, 1.76], [0.19, 1.79], [0.15, 1.83], [0.07, 1.85], [0, 1.885]];

  // cotes communes
  var FX = 2.4, FZ = 4.17;            // plans des façades (faces intérieures des murs d'arcades)
  var EP = 0.4;                       // épaisseur de ces murs
  var PLAF = 3.68;                    // plafond des galeries
  var MURX = 5.05, MURS = 6.82;       // murs du fond : est et ouest, sud
  var MURN = 6.0;                     // mur de la salle de prière, au fond du porche nord
  var TY0 = 2.445, TH = 5.455;        // hauteur couverte par les textures de façade

  /* ================================================================== */

  // K : outils de construction (outils3d.js)
  T.medersaReelle = function (K) {
    var M = K.M, once = K.once, std = K.std, mesh = K.mesh, canvas = K.canvas, rng = K.rng, jitter = K.jitter, MAT = K.MAT, add = K.add;

    function mat(m, r) { m.userData.reflet = r; return m; }   // part des reflets du ciel (voir rendu3d.js)

    /* ---------- textures ---------- */

    function photo(n, rep) {
      return once('reel:' + n, function () {
        var t = loader.load(DIR + n + '.webp');
        t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
        if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / rep[0], 1 / rep[1]); if (n === 'cour-galerie') t.offset.y = 0.045; }   // sans la rive de zellige, posée à part
        return t;
      });
    }
    function pm(key, n, o, rep) { return M('reel:' + key, function () { var t = photo(n, rep); return std(Object.assign({ map: t, bumpMap: t, bumpScale: 0.012, roughness: 0.94 }, o)); }); }
    function tile(k, w, h, m, draw) {
      return once('reel:' + k, function () {
        var c = canvas(w, h); draw(c.getContext('2d'), w, h);
        var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / m[0], 1 / m[1]); return t;
      });
    }
    function dot(g, x, y, r, c) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
    function lozenge(g, x, y, a, b, c) { g.fillStyle = c; g.beginPath(); g.moveTo(x, y - b); g.lineTo(x + a, y); g.lineTo(x, y + b); g.lineTo(x - a, y); g.closePath(); g.fill(); }

    // Fûts des colonnes : une image fait le tour (1,16 m) sur 0,58 m de haut ; quatre appareils relevés dans la cour.
    var MOSA = {
      // grands côtés, près de la large travée : files de pastilles, une sur deux noire
      pastilles: function (g, w, h) {
        var R = rng(5), n = 32, s = w / n, F = ['#15181A', '#2E6A70', '#15181A', '#8A5E2C', '#15181A', '#3E8478', '#15181A', '#5F7F97'];
        g.fillStyle = '#BDBEB2'; g.fillRect(0, 0, w, h);
        for (var i = 0; i < n; i++) for (var j = 0; j < h / s; j++) dot(g, (i + 0.5) * s, (j + 0.5) * s, s * 0.46, jitter(F[i % 8], R, 0.13));
      },
      // colonne suivante : losanges noirs et blancs, quelques files sarcelle et ocre
      losanges: function (g, w, h) {
        var R = rng(6), n = 24, s = w / n, b = h / 9;
        g.fillStyle = '#C6C5B8'; g.fillRect(0, 0, w, h);
        for (var j = 0; j <= 9; j++) for (var i = 0; i <= n; i += 2) {   // un losange noir sur deux, le blanc du fond entre eux
          var f = i % 24, u = f === 6 && j % 2 ? '#7A6038' : f === 18 && j % 2 ? '#35686A' : '#17191B', x = (i % n) * s + s * (0.5);
          lozenge(g, x, j * b, s * 0.98, b * 0.49, jitter(u, R, 0.1)); lozenge(g, x + w, j * b, s * 0.98, b * 0.49, jitter(u, R, 0.05));
        }
      },
      // milieu des petits côtés : semis bleu-gris, rangs et chaîne de pastilles noires
      semis: function (g, w, h) {
        var R = rng(7), n = 24, s = w / n, m = 22, r = h / m, T3 = ['#5B8582', '#66859A', '#6E9489', '#4C7683'];
        g.fillStyle = '#AEBDBD'; g.fillRect(0, 0, w, h);
        for (var j = 0; j <= m; j++) for (var i = -1; i <= n; i++) {
          var x = (i + (j % 2 ? 1 : 0.5)) * s, y = j * r, f = (((i % 12) + 12) % 12), z = j % 4, k = (z === 0 && f % 1 === 0) || (f === 5 && z !== 2) || (f === 6 && z === 2) || (f === 4 && z === 2);
          dot(g, x, y, s * 0.33, jitter(k ? '#141618' : T3[(i * 3 + j * 5 + 40) % 4], R, 0.14));
        }
      },
      // angles : petits carreaux noirs et blancs, plages vert d'eau
      carreaux: function (g, w, h) {
        var R = rng(8), n = 40, s = w / n;
        for (var i = 0; i < n; i++) for (var j = 0; j < h / s; j++) {
          var t = ((i >> 2) + (j >> 2) * 3) % 5 === 0; g.fillStyle = jitter((i + j) % 2 ? (t ? '#9BB0A6' : '#BABDB2') : '#16191A', R, 0.12); g.fillRect(i * s, j * s, s + 0.5, s + 0.5);
          g.strokeStyle = 'rgba(120,115,105,.35)'; g.lineWidth = 1; g.strokeRect(i * s, j * s, s, s);
        }
      },
    };
    // teintes accordées aux photos, mesurées zone par zone au même point de vue
    var TON = { pastilles: '#C6C6C6', losanges: '#D2D2D2', semis: '#AFAFAF', carreaux: '#C4C4C8' };
    function mosaique(k) { return M('reel:col-' + k, function () { return std({ map: tile('col-' + k, 768, 384, [1, 1], MOSA[k]), color: TON[k], roughness: 0.34 }); }); }

    // Haut du fût : dents de scie noires, bandeau gravé, filet bleu (0,17 m)
    function couronne() {
      return M('reel:couronne', function () {
        return std({ roughness: 0.4, color: '#B9B9B9', map: tile('couronne', 512, 96, [1, 1], function (g, w, h) {
          var R = rng(9), n = 16, s = w / n, H = h * 0.5; g.fillStyle = '#D9D5C6'; g.fillRect(0, 0, w, h);
          for (var i = 0; i < n; i++) { g.fillStyle = jitter('#17191B', R, 0.1); g.beginPath(); g.moveTo(i * s + 2, 4); g.lineTo((i + 1) * s - 2, 4); g.lineTo((i + 0.5) * s, H - 2); g.closePath(); g.fill(); }
          g.fillStyle = '#A89A84'; g.fillRect(0, H, w, h * 0.32); g.strokeStyle = '#3A332B'; g.lineWidth = 2.2;
          for (var k = 0; k < 40; k++) { var x = k * w / 40 + R() * 4, y = H + h * 0.16; g.beginPath(); g.arc(x, y + (R() - 0.5) * 6, 4 + R() * 5, R() * TAU, R() * TAU + 4); g.stroke(); }
          g.fillStyle = '#35302A'; g.fillRect(0, H, w, 2); g.fillStyle = '#56809A'; g.fillRect(0, h * 0.83, w, h * 0.17); for (var q = 0; q < 16; q++) dot(g, (q + 0.5) * s, h * 0.915, 2, '#D8DCD6');
        }) });
      });
    }

    // Lambris des galeries : carrés noirs sur la pointe, réglettes blanches, petits carrés aux croisements (maille de 8,45 cm)
    function lambris() {
      return M('reel:lambris', function () {
        return std({ roughness: 0.34, color: '#B2B2B2', map: tile('lambris', 512, 512, [0.338, 0.338], function (g, w, h) {
          var R = rng(11), n = 4, p = w / n, a = p * 0.5, r = 0.74;   // carré noir : 70 % de la maille
          g.fillStyle = '#D3D0C4'; g.fillRect(0, 0, w, h);
          for (var j = -1; j <= 2 * n; j++) for (var i = -1; i <= n; i++) {
            var x = i * p + (j % 2 ? p / 2 : 0), y = j * p / 2;
            lozenge(g, x, y, a * r, a * r, jitter('#0E1011', R, 0.1));
            var q = a * (1 - r) * 0.95; [[x + a, y], [x, y + a]].forEach(function (c, k) { if (k === 0) lozenge(g, c[0], c[1], q, q, jitter(R() < 0.25 ? '#2F6860' : '#15191B', R, 0.12)); });
          }
          g.strokeStyle = 'rgba(95,90,80,.35)'; g.lineWidth = 1.4;
          for (var k = -n; k <= 2 * n; k++) { g.beginPath(); g.moveTo(k * p + a, 0); g.lineTo(k * p + a + h, h); g.moveTo(k * p + a, 0); g.lineTo(k * p + a - h, h); g.stroke(); }
        }) });
      });
    }
    // Rive haute du lambris : filet vert, bande noire, merlons blancs (0,20 m)
    function rive() {
      return M('reel:rive', function () {
        return std({ roughness: 0.38, color: '#B0B0B0', map: tile('rive', 256, 128, [0.32, 0.2], function (g, w, h) {
          var R = rng(12); g.fillStyle = '#17191A'; g.fillRect(0, 0, w, h);
          for (var i = 0; i < 8; i++) { g.fillStyle = jitter('#CFCBBD', R, 0.08); g.beginPath(); g.moveTo(i * 32 + 2, h * 0.36); g.lineTo(i * 32 + 16, 6); g.lineTo(i * 32 + 30, h * 0.36); g.closePath(); g.fill(); }
          g.fillStyle = '#C9C5B7'; g.fillRect(0, h * 0.36, w, 4); g.strokeStyle = 'rgba(190,185,170,.5)'; g.lineWidth = 1; for (var k = 0; k < 4; k++) { g.beginPath(); g.moveTo(k * 64 + 20, h * 0.4); g.lineTo(k * 64 + 20, h * 0.82); g.stroke(); }
          for (var q = 0; q < 8; q++) { g.fillStyle = jitter('#477F6E', R, 0.14); g.fillRect(q * 32 + 1, h * 0.84, 30, h * 0.16); }
        }) });
      });
    }
    // Damier des galeries (diagonale de 10,1 cm, comme dans la cour), légèrement usé
    function damier() {
      return M('reel:damier', function () {
        return mat(std({ roughness: 0.5, color: '#B1AAA0', map: tile('damier', 512, 512, [1.01, 1.01], function (g, w, h) {
          var R = rng(13), n = 10, p = w / n, i, j; g.fillStyle = '#A9A296'; g.fillRect(0, 0, w, h);
          for (j = 0; j <= 2 * n; j++) for (i = 0; i <= n; i++) {
            var x = i * p + (j % 2 ? p / 2 : 0), y = j * p / 2, noir = j % 2 === 0, u = R(), c = noir ? (u < 0.12 ? '#6B5C4C' : '#26292B') : (u < 0.14 ? '#AE977E' : '#CCCDC4');
            lozenge(g, x, y, p / 2 - 1, p / 2 - 1, jitter(c, R, 0.12)); if (i === 0) lozenge(g, x + w, y, p / 2 - 1, p / 2 - 1, jitter(c, R, 0.05)); if (j === 0) lozenge(g, x, h, p / 2 - 1, p / 2 - 1, jitter(c, R, 0.05));
          }
        }) }), 0.3);
      });
    }
    // Intrados des petits arcs : assises de stuc en gradins
    function gradins() {
      return M('reel:gradins', function () {
        return std({ roughness: 0.95, side: THREE.DoubleSide, map: tile('gradins', 64, 256, [0.4, 0.42], function (g, w, h) {
          var R = rng(14), n = 4, s = h / n; for (var i = 0; i < n; i++) { var lg = g.createLinearGradient(0, i * s, 0, (i + 1) * s); lg.addColorStop(0, '#D2C5AD'); lg.addColorStop(0.7, '#C6B79D'); lg.addColorStop(0.86, '#A19077'); lg.addColorStop(1, '#CBBDA4'); g.fillStyle = lg; g.fillRect(0, i * s, w, s); }
          for (var k = 0; k < 160; k++) { g.fillStyle = 'rgba(90,75,55,' + (R() * 0.12).toFixed(3) + ')'; g.fillRect(R() * w, R() * h, 3 + R() * 8, 1.5); }
        }) });
      });
    }
    // Plafonds des galeries : caissons de cèdre presque noirs
    function caissons() {
      return M('reel:caissons', function () {
        return std({ roughness: 0.8, map: tile('caissons', 256, 256, [0.55, 0.55], function (g, w, h) {
          var R = rng(15), c = w / 2; g.fillStyle = '#2C1D12'; g.fillRect(0, 0, w, h);
          function oct(x, y, r, col) { g.fillStyle = col; g.beginPath(); for (var i = 0; i < 8; i++) { var a = (i + 0.5) / 8 * TAU; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); g.fill(); }
          [[c, c], [0, 0], [w, 0], [0, h], [w, h]].forEach(function (q) { oct(q[0], q[1], c * 0.66, '#3E2B1C'); oct(q[0], q[1], c * 0.57, '#150E09'); oct(q[0], q[1], c * 0.26, '#35241A'); });
          g.strokeStyle = 'rgba(95,68,44,.45)'; g.lineWidth = 2; [[0, 0, w, h], [w, 0, 0, h], [c, 0, c, h], [0, c, w, c]].forEach(function (l) { g.beginPath(); g.moveTo(l[0], l[1]); g.lineTo(l[2], l[3]); g.stroke(); });
          for (var k = 0; k < 200; k++) { g.fillStyle = 'rgba(' + (R() < 0.5 ? '0,0,0,' : '150,110,70,') + (R() * 0.12).toFixed(3) + ')'; g.fillRect(R() * w, R() * h, 10, 1); }
        }) });
      });
    }
    // Planche de rive de la corniche : cèdre clair ajouré et sculpté
    function rivecedre() {
      return M('reel:rivecedre', function () { var t = MAT.carved().map; return std({ map: t, bumpMap: t, bumpScale: 0.012, color: '#D9C8BA', roughness: 0.8, side: THREE.DoubleSide }); });
    }

    var MM = {
      nord: function () { return pm('nord', 'cour-nord', { color: '#FFF8EC' }); }, sud: function () { return pm('sud', 'cour-sud', { color: '#FFF8EC' }); }, long: function () { return pm('long', 'cour-long', { color: '#FFF8EC' }); },
      porche: function () { return pm('porche', 'cour-porche', { color: '#E9E2DA' }); },
      galerie: function () { return pm('galerie', 'cour-galerie', { color: '#9C9088', bumpScale: 0.02 }, [1.44, 2.2]); },
      galerieClair: function () { return pm('galerie2', 'cour-galerie', { color: '#E8DCC8', bumpScale: 0.02, side: THREE.DoubleSide }, [1.44, 2.2]); },
      chapiteau: function () { return pm('chapiteau', 'cour-chapiteau', { bumpScale: 0.02 }); },
      sol: function () { return M('reel:sol', function () { return mat(std({ map: photo('cour-sol'), color: '#BDB6AC', roughness: 0.55 }), 0.3); }); },
      tapis: function () { return M('reel:tapis', function () { return mat(std({ map: photo('cour-bassin'), color: '#BDB8B0', roughness: 0.45 }), 0.3); }); },
      mihrab: function () { return pm('mihrab', 'salle-mihrab', { side: THREE.DoubleSide }); },
      flanc: function () { return M('reel:flanc', function () { var t = MM.etoile().map; return std({ map: t, bumpMap: t, bumpScale: 0.012, color: '#F4EAD9', side: THREE.DoubleSide }); }); },
      etoile: function () { return pm('etoile', 'salle-etoile', { color: '#F6EFE6', bumpScale: 0.006 }, [0.51, 1.18]); },
      cadre: function () { return pm('cadre', 'porte-cellule', { bumpScale: 0.02 }); },
      cedre: function () { return M('reel:cedre', function () { return std({ color: '#4E4842', roughness: 0.82, side: THREE.DoubleSide }); }); },
      portail: function () { return pm('portail', 'rue-portail', { bumpScale: 0.016, color: '#DACBB9' }); },
      auvent: function () { return pm('auvent', 'rue-portail', { bumpScale: 0.016, color: '#B8B0AC' }); },
      rive: function () { return pm('riveAuvent', 'rue-rive', { side: THREE.DoubleSide }); },
      fontaine: function () { return pm('fontaine', 'rue-fontaine', { bumpScale: 0.02, color: '#DDD2C8' }); },
      ocre: function () { return pm('ocre', 'rue-enduit', { bumpScale: 0.009, color: '#CDB083', side: THREE.DoubleSide }, [2.6, 1.5]); },
      pierre: function () { return pm('pierre', 'rue-pierre', { bumpScale: 0.02, color: '#D6C4B6', side: THREE.DoubleSide }, [3.2, 2.6]); },
      enduit: function () { return pm('enduit', 'rue-enduit', { bumpScale: 0.015, color: '#F0E4DC', side: THREE.DoubleSide }, [2.6, 1.5]); },
      cedreGris: function () { return M('reel:cedreGris', function () { var t = MAT.carved().map; return std({ map: t, bumpMap: t, bumpScale: 0.012, color: '#D8CFC4', roughness: 0.88, side: THREE.DoubleSide }); }); },
      stuc: function () { return M('reel:stuc', function () { return std({ color: '#CDBFA8', roughness: 0.95, side: THREE.DoubleSide }); }); },
      platre: function () { return M('reel:platre', function () { return std({ color: '#EDE8DF', map: MAT.plaster().map, roughness: 0.92, side: THREE.DoubleSide }); }); },
    };

    // le cèdre des façades vient de la même photo que le stuc, mais il est plus sombre à l'œil
    function cedreDe(n) { return pm('cedre-' + n, 'cour-' + n, { color: { nord: '#B4B6BC', sud: '#FFF6F0', long: '#A8A8AA' }[n], roughness: 0.85 }); }
    // assombrit tout un ensemble (salle vue depuis la cour, voûte du porche)
    function ombrer(o, f) { o.traverse(function (m) { if (!m.isMesh || m.material.transparent) return; var s = m.material; m.material = M('ombre:' + f + ':' + s.uuid, function () { var c = s.clone(); c.color.multiplyScalar(f); if (c.emissive) c.emissiveIntensity *= 0.4; return c; }); }); return o; }

    /* ---------- géométrie ---------- */

    // contour symétrique autour de c : de la base gauche au sommet, puis à la base droite
    function sym(c, half) { var l = half.map(function (p) { return [c - p[0], p[1]]; }), r = half.slice().reverse().filter(function (p) { return p[0] > 1e-6; }).map(function (p) { return [c + p[0], p[1]]; }); return l.concat(r); }
    function side(c, sg, half) { return half.map(function (p) { return [c + sg * p[0], p[1]]; }); }
    // petits festons le long d'un arc (au-dessus de y0), comme sur les photos
    function feston(pts, y0, n, amp) {
      var L = [0], i, out = [], a = 0; for (i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      var i0 = pts.findIndex(function (p) { return p[1] >= y0; }), i1 = pts.length - 1; while (pts[i1][1] < y0) i1--;
      for (i = 0; i < i0; i++) out.push(pts[i]);
      var s0 = L[i0], s1 = L[i1], N = n * 4, c = [(pts[i0][0] + pts[i1][0]) / 2, pts[i0][1]];
      for (var k = 0; k <= N; k++) {
        var s = s0 + (s1 - s0) * k / N; a = i0; while (a < i1 - 1 && L[a + 1] < s) a++;
        var t = (s - L[a]) / (L[a + 1] - L[a] || 1), x = pts[a][0] + (pts[a + 1][0] - pts[a][0]) * t, y = pts[a][1] + (pts[a + 1][1] - pts[a][1]) * t, d = Math.hypot(x - c[0], y - c[1]) || 1, e = amp * Math.abs(Math.sin(Math.PI * n * k / N));
        out.push([x + (x - c[0]) / d * e, y + (y - c[1]) / d * e]);
      }
      return out.concat(pts.slice(i1 + 1));
    }
    function shape(pts) { var s = new THREE.Shape(); pts.forEach(function (p, i) { s[i ? 'lineTo' : 'moveTo'](p[0], p[1]); }); s.closePath(); return s; }
    // coordonnées de texture prises sur la position : la photo est projetée de face sur le relief
    function proj(g, x0, y0, w, h) { var p = g.attributes.position, uv = new Float32Array(p.count * 2); for (var i = 0; i < p.count; i++) { uv[i * 2] = (p.getX(i) - x0) / w; uv[i * 2 + 1] = (p.getY(i) - y0) / h; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g; }
    function plaque(pts, z, mat, uv, parent, hunt, trous) {
      var s = shape(pts); (trous || []).forEach(function (t) { var h = new THREE.Path(); t.forEach(function (p, i) { h[i ? 'lineTo' : 'moveTo'](p[0], p[1]); }); h.closePath(); s.holes.push(h); });
      var m = mesh(proj(new THREE.ShapeGeometry(s), uv[0], uv[1], uv[2], uv[3]), mat, 0, 0, z, 0, parent); if (hunt) m.userData.hunt = hunt; return m;
    }
    function rect(x0, x1, y0, y1) { return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; }
    // tranche d'un contour, de la profondeur za à zb (intrados, tableaux)
    function tranche(pts, za, zb, mat, parent, fermee) {
      var pos = [], uv = [], d = 0, q = fermee ? pts.concat([pts[0]]) : pts;
      for (var i = 1; i < q.length; i++) {
        var a = q[i - 1], b = q[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-5) continue;
        pos.push(a[0], a[1], za, a[0], a[1], zb, b[0], b[1], za, a[0], a[1], zb, b[0], b[1], zb, b[0], b[1], za);
        var w = Math.abs(zb - za); uv.push(0, d, w, d, 0, d + l, w, d, w, d + l, 0, d + l); d += l;
      }
      var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
      return mesh(g, mat, 0, 0, 0, 0, parent);
    }
    function uvM(g, w, h) { var uv = g.attributes.uv; for (var i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h); return g; }
    function plan(w, h, mat, x, y, z, rx, ry, parent) { var m = mesh(uvM(new THREE.PlaneGeometry(w, h), w, h), mat, x, y, z, 0, parent); m.rotation.order = 'YXZ'; m.rotation.set(rx || 0, ry || 0, 0); return m; }
    function pave(w, h, d, mat, x, y, z, parent, ry) { return K.box(w, h, d, mat, x, y, z, ry || 0, parent); }

    /* ---------- colonne : fût de mosaïque, couronne, chapiteau sculpté ---------- */

    function volute() {   // enroulement des chapiteaux
      return M('reel:volute', function () {
        return std({ roughness: 0.92, map: tile('volute', 64, 64, [1, 1], function (g, w) {
          g.fillStyle = '#C3B49B'; g.fillRect(0, 0, w, w); g.strokeStyle = '#6E604C'; g.lineWidth = 4; g.beginPath();
          for (var i = 0; i < 90; i++) { var a = i / 90 * TAU * 2.1, r = 28 - i * 0.24; g[i ? 'lineTo' : 'moveTo'](w / 2 + Math.cos(a) * r, w / 2 + Math.sin(a) * r); } g.stroke(); dot(g, w / 2, w / 2, 5, '#7C6D57');
        }) });
      });
    }
    var chapG = null;
    function chapiteau() {   // du rond (fût) au carré (sommier), quatre faces portant la photo du chapiteau
      if (chapG) return chapG;
      var pos = [], uv = [], idx = [], n = 32, H = [[0, 0.196, 0], [0.035, 0.205, 0], [0.05, 0.193, 0], [0.16, 0.198, 0.1], [0.235, 0.215, 0.45], [0.26, 0.236, 0.85], [0.32, 0.24, 1]];
      H.forEach(function (r, j) {
        for (var i = 0; i <= n; i++) {
          var a = (i / n + 0.125) * TAU, c = Math.cos(a), s = Math.sin(a), k = 1 / Math.max(Math.abs(c), Math.abs(s)), q = r[1] * (1 + (k - 1) * r[2]);
          pos.push(c * q, r[0], s * q); uv.push(i / n * 4, r[0] / 0.32); if (i < n && j < H.length - 1) { var b = j * (n + 1) + i; idx.push(b, b + n + 1, b + 1, b + 1, b + n + 1, b + n + 2); }
        }
      });
      chapG = new THREE.BufferGeometry(); chapG.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); chapG.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); chapG.setIndex(idx); chapG.computeVertexNormals();
      return chapG;
    }
    function colonne(kind, x, z, parent, ry) {
      var g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry || 0; add(g, parent);
      var h = 2.01, c = mesh(uvM(new THREE.CylinderGeometry(0.185, 0.19, h, 28, 1, true), 1, h / 0.58), mosaique(kind), 0, h / 2, 0, 0, g); c.userData.hunt = 'zellige';
      var k = mesh(new THREE.CylinderGeometry(0.189, 0.189, 0.17, 28, 1, true), couronne(), 0, h + 0.085, 0, 0, g); k.userData.hunt = 'zellige';
      var cm = MM.chapiteau(); cm.map.wrapS = THREE.RepeatWrapping;
      var ch = mesh(chapiteau().clone(), cm, 0, 2.18, 0, 0, g); ch.userData.hunt = 'stuc';
      [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (s) { var v = mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.046, 16), volute(), s[0] * 0.206, 2.412, s[1] * 0.206, 0, g); v.rotation.set(Math.PI / 2, 0, s[0] * s[1] * Math.PI / 4, 'YXZ'); });
      K.aoDisc(0.5, x, 0, z, parent, 0.55);
      return g;
    }

    /* ---------- corniche de cèdre : modillons, rive festonnée, tuiles vertes ---------- */

    var VERTS = ['#2C4436', '#37462F', '#434A33', '#274038', '#314A3C', '#3B4F42'];
    function tuile() { return M('reel:tuile', function () { return std({ color: '#FFFFFF', roughness: 0.34, side: THREE.DoubleSide }); }); }
    function nuancer(im, n, graine) { var R = rng(graine || 31), c = new THREE.Color(); for (var i = 0; i < n; i++) im.setColorAt(i, c.set(jitter(VERTS[(R() * VERTS.length) | 0], R, 0.12))); return im; }
    function toiture() { return M('reel:toiture', function () { var t = MAT.tiles(); return std({ map: t.map, bumpMap: t.bumpMap, bumpScale: 0.008, color: '#9C9184', roughness: 0.4 }); }); }
    var modG = null;
    function modillon() {   // profil relevé : colonnette, puis bras en doucine
      if (modG) return modG;
      var p = [[0, 7.12], [0.05, 7.12], [0.075, 7.165], [0.05, 7.21], [0.06, 7.5], [0.1, 7.55], [0.15, 7.6], [0.2, 7.61], [0.24, 7.6], [0.29, 7.67], [0.37, 7.72], [0.45, 7.73], [0.5, 7.8], [0.6, 7.83], [0.62, 7.9], [0.62, 8.1], [0, 8.1]];
      var s = shape(p), g = new THREE.ExtrudeGeometry(s, { depth: 0.09, bevelEnabled: false }); g.translate(0, 0, -0.045); g.rotateY(-Math.PI / 2);   // x du profil → +z
      modG = g; return g;
    }
    function corniche(parent, xs, demi) {
      var im = new THREE.InstancedMesh(modillon().clone(), MM.cedre(), xs.length), m4 = new THREE.Matrix4();
      xs.forEach(function (x, i) { m4.makeTranslation(x, 0, 0); im.setMatrixAt(i, m4); }); im.instanceMatrix.needsUpdate = true; im.castShadow = im.receiveShadow = true; im.userData.hunt = 'cedre'; im.frustumCulled = false; add(im, parent);
      plan(demi * 2 + 1.24, 0.64, caissons(), 0, 8.1, 0.31, Math.PI / 2, 0, parent);
      // rive : petits arcs découpés entre les modillons
      var pts = [[-demi, 8.2], [-demi, 7.9]], st = xs[1] - xs[0];
      for (var i = -1; i < xs.length; i++) {
        var c = i < 0 ? xs[0] - st / 2 : xs[i] + st / 2; if (c - 0.09 < -demi || c + 0.09 > demi) continue;
        pts.push([c - 0.08, 7.9]); for (var k = 0; k <= 8; k++) { var a = Math.PI - Math.PI * k / 8; pts.push([c + Math.cos(a) * 0.09, 7.985 + Math.sin(a) * 0.075]); } pts.push([c + 0.08, 7.9]);
      }
      pts.push([demi, 7.9], [demi, 8.2]);
      var r = plaque(pts, 0.625, rivecedre(), [0, 7.84, 1, 1], parent, 'cedre'); r.geometry.attributes.uv.needsUpdate = true;
      pave(demi * 2 + 0.06, 0.1, 0.1, M('reel:planche', function () { return std({ color: '#7A5240', map: MAT.cedar().map, roughness: 0.85 }); }), 0, 8.18, 0.63, parent);
      // tuiles : versant puis rangée de tuiles rondes au bord
      var v = plan(demi * 2 + 0.7, 1.2, toiture(), 0, 8.52, 0.12, -Math.PI / 2 + 0.42, 0, parent); v.castShadow = true;
      var n = Math.floor(demi * 2 / 0.135), tg = new THREE.CylinderGeometry(0.06, 0.066, 0.3, 10, 1, true, Math.PI / 2, Math.PI); tg.rotateX(Math.PI / 2 + 0.42);
      var ti = new THREE.InstancedMesh(tg, tuile(), n);
      for (var q = 0; q < n; q++) { m4.makeTranslation(-demi + (q + 0.5) * demi * 2 / n, 8.3, 0.66); ti.setMatrixAt(q, m4); } nuancer(ti, ti.count, 31); ti.instanceMatrix.needsUpdate = true; ti.castShadow = true; ti.frustumCulled = false; add(ti, parent);
    }
    function modX(n) { var a = []; for (var i = 0; i < n; i++) a.push((i - (n - 1) / 2) * 0.26); return a; }

    /* ---------- façades de la cour ---------- */

    // o : { mat, x0, w (texture), L (demi-longueur), arcs : [[axe, demi-profil]], g/d (bords de la travée centrale), … }
    function facade(o, parent) {
      var g = new THREE.Group(); add(g, parent);
      var uv = [o.x0, TY0, o.w, TH], mat = o.mat, mc = cedreDe(o.nom), st = gradins();
      function pan(sg) {   // panneau de stuc d'un côté de la travée centrale
        var arcs = o.arcs.filter(function (a) { return a[0] * sg > 0; }).sort(function (a, b) { return a[0] - b[0]; }).map(function (a) { return feston(sym(a[0], a[1]), 2.9, 26, 0.012); });
        var bord = sg < 0 ? o.g : o.d, c = side(o.cx, sg, o.console), ced = sg < 0 ? o.cg : o.cd, ext = sg < 0 ? o.x0 : o.x0 + o.w, yc = o.console[o.console.length - 1][1], pts;
        var interieur = [[bord, 2.5]].concat(o.potence ? [[bord, 3.2], [bord - sg * 0.05, 3.28], [bord - sg * 0.1, 3.37], [bord - sg * 0.105, 3.5], [bord, 3.51]] : []).concat([[bord, o.console[0][1]]], c.slice(1));
        var base = []; arcs.forEach(function (a) { base = base.concat(a); });
        if (sg < 0) pts = [[ext, 2.5]].concat(base, interieur, [[ced, yc], [ced, 6.55], [ext, 6.55]]);
        else pts = [[ext, 6.55], [ced, 6.55], [ced, yc]].concat(interieur.slice().reverse(), base, [[ext, 2.5]]);
        plaque(pts, 0, mat, uv, g, 'stuc');
        plaque(pts, -EP, MM.galerieClair(), [0, 0, 1, 1], g, 'stuc');                       // face côté galerie
        arcs.forEach(function (a) { tranche(a, 0, -EP, st, g); });
        tranche(interieur.concat([[ced, yc]]), 0, -EP, MM.flanc(), g); tranche([[ced, yc], [ced, 6.55]], 0, -0.06, MM.stuc(), g);
        // sommiers : dessous du mur, entre les baies
        var xs = [ext].concat([].concat.apply([], arcs.map(function (a) { return [a[0][0], a[a.length - 1][0]]; })), [bord]).sort(function (a, b) { return a - b; });
        for (var i = 0; i < xs.length; i += 2) if (xs[i + 1] - xs[i] > 0.02) plan(xs[i + 1] - xs[i], EP, MM.stuc(), (xs[i] + xs[i + 1]) / 2, 2.5, -EP / 2, Math.PI / 2, 0, g);
        // corniches en saillie : cadres des panneaux de sebka, tailloir de la console
        o.arcs.filter(function (a) { return a[0] * sg > 0; }).forEach(function (a) { pave(o.sebka, 0.05, 0.045, MM.stuc(), a[0] + (o.dx || 0), 5.03, 0.02, g); });
        var pil = (sg < 0 ? [ced, bord] : [bord, ced]).sort(function (a, b) { return a - b; }); pave(pil[1] - pil[0] + 0.06, 0.05, 0.04, MM.stuc(), (pil[0] + pil[1]) / 2, 4.35, 0.018, g);
      }
      pan(-1); pan(1);
      // panneau de cèdre et son arc, en léger retrait
      var yb = o.cedre[0][1], arc = sym(o.cx, o.cedre); plaque([[o.cg, yb]].concat(arc, [[o.cd, yb], [o.cd, 6.62], [o.cg, 6.62]]), -0.055, mc, uv, g, 'cedre');
      tranche(arc, -0.055, -0.3, MM.cedre(), g); tranche([[o.cg, yb], arc[0]], -0.055, -0.3, MM.cedre(), g); tranche([arc[arc.length - 1], [o.cd, yb]], -0.055, -0.3, MM.cedre(), g);
      if (o.torsade) {
        var cur = new THREE.CatmullRomCurve3(arc.map(function (p) { var dx = p[0] - o.cx, d = Math.hypot(dx, p[1] - 5.4) || 1; return new THREE.Vector3(p[0] + dx / d * 0.035, p[1] + (p[1] > 5.4 ? (p[1] - 5.4) / d * 0.035 : 0), -0.05); }));
        var to = mesh(new THREE.TubeGeometry(cur, 60, 0.04, 8), M('reel:torsade', function () { var t = tile('torsade', 32, 32, [1 / 46, 1], function (c, w, h) { c.fillStyle = '#4A4440'; c.fillRect(0, 0, w, h); c.strokeStyle = '#1D1A18'; c.lineWidth = 9; c.beginPath(); c.moveTo(0, 0); c.lineTo(w, h); c.stroke(); }); return std({ map: t, roughness: 0.75 }); }), 0, 0, 0, 0, g); to.userData.hunt = 'cedre';
      }
      // remplage de stuc (fenêtres jumelles) et linteaux de cèdre
      if (o.remplage) {
        pave(o.d - o.g + 0.02, 0.8, 0.04, MM.cedre(), (o.g + o.d) / 2, PLAF - 0.03, -EP + 0.01, g);
        plaque(rect(o.g, o.d, o.lint[1] - 0.02, 6.45), -0.12, mat, uv, g, 'stuc');
        var l = o.lint; plaque(rect(o.g, o.d, l[0], l[1]), 0.03, mat, uv, g, 'cedre');
        pave(o.d - o.g, l[1] - l[0], 0.42, MM.cedre(), (o.g + o.d) / 2, l[0], -0.185, g).userData.hunt = 'cedre'; pave(o.d - o.g + 0.02, 0.035, 0.03, MM.cedre(), (o.g + o.d) / 2, l[2], 0.035, g); pave(o.d - o.g + 0.04, 0.04, 0.05, MM.cedre(), (o.g + o.d) / 2, l[1] - 0.02, 0.03, g);
        o.corbeaux.forEach(function (q) { plaque(rect(q[0], q[1], l[0] - 0.17, l[0]), 0.02, mat, uv, g, 'cedre'); pave(q[1] - q[0], 0.17, 0.4, MM.cedre(), (q[0] + q[1]) / 2, l[0] - 0.17, -0.185, g); });
      }
      // frise épigraphique et fond de corniche
      plaque(rect(o.x0, o.x0 + o.w, 6.53, 7.1), 0.012, mc, uv, g, 'cedre');
      plaque(rect(o.x0, o.x0 + o.w, 7.1, 7.9), 0.012, pm('fond-' + o.nom, 'cour-' + o.nom, { color: '#FFFFFF', roughness: 0.85 }), uv, g, 'cedre');
      [[6.575, 0.05], [7.085, 0.045]].forEach(function (m) { pave(o.w, 0.035, m[1], MM.cedre(), o.x0 + o.w / 2, m[0], 0.03, g); });
      plan(o.w, 0.14, MM.cedre(), o.x0 + o.w / 2, 7.96, 0.012, 0, 0, g);
      corniche(g, modX(o.mod), o.demi);
      return g;
    }

    // Mur du fond d'une galerie : lambris, rive, arcatures de stuc (le long de x, face vers +z du repère local)
    function murGalerie(len, x, z, ry, parent, clair) {
      var g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry || 0; add(g, parent);
      var a = plan(len, 1.38, lambris(), 0, 0.69, 0, 0, 0, g); a.userData.hunt = 'zellige'; plan(len, 0.2, rive(), 0, 1.48, 0.004, 0, 0, g).userData.hunt = 'zellige';
      plan(len, PLAF - 1.58, clair ? MM.galerieClair() : MM.galerie(), 0, (1.58 + PLAF) / 2, 0, 0, 0, g).userData.hunt = 'stuc';
      pave(len, 0.035, 0.03, M('reel:filet', function () { return std({ color: clair ? '#CDBFA8' : '#8A7F70', roughness: 0.95 }); }), 0, 1.58, 0.01, g);
      K.aoWall(len, 0.8, 0, 0, 0.008, 0, g, 0.35); K.aoFloor(len, 0.8, 0, 0.002, 0.006, 0, g, 0.5);
      return g;
    }

    /* ---------- la cour entière ---------- */

    // o.ouest : false pour laisser ouvert l'angle sud-ouest (vestibule et escalier) ; o.ouestX, o.nordZ, o.sudZ,
    // o.estX(z) : murs du fond, si différents (la visite 3D suit le mur est en biais du plan de 1921) ; o.sudX, o.finO : bouts
    // des murs sud et ouest, arrêtés derrière la cage d'escalier et le mur du vestibule
    function dalle(pts, y, mat, dessous, parent) {   // sol ou plafond, contour en (x, z)
      var m = plaque(pts.map(function (q) { return dessous ? q : [q[0], -q[1]]; }), 0, mat, [0, 0, 1, 1], parent); m.rotation.x = dessous ? Math.PI / 2 : -Math.PI / 2; m.position.y = y; return m;
    }
    function patio(parent, o) {
      o = o || {};
      var G = new THREE.Group(); add(G, parent);
      var mO = o.ouestX || MURX, mN = o.nordZ || MURN, mS = o.sudZ || MURS, mE = o.estX || function () { return MURX; }, eN = mE(-mN), eS = mE(mS), IX = FX + EP, IZ = FZ + EP;
      // sols : damier des galeries, tapis usé de la cour, bassin
      var cr = []; for (var i = 0; i < 48; i++) cr.push([Math.cos(i / 48 * TAU) * 0.6, Math.sin(i / 48 * TAU) * 0.6]);
      var fd = plaque([[-mO - 0.2, -mS - 0.2], [eS + 0.2, -mS - 0.2], [mE(-mN - 0.7) + 0.2, mN + 0.7], [-mO - 0.2, mN + 0.7]], 0, damier(), [0, 0, 1, 1], G, 'zellige', [cr]); fd.rotation.x = -Math.PI / 2; fd.castShadow = false;
      var sol = plaque(rect(-2.6, 2.6, -4.37, 4.37), 0, MM.sol(), [-2.6, -4.37, 5.2, 8.74], G, 'zellige', [cr]); sol.rotation.x = -Math.PI / 2; sol.position.y = 0.006; sol.castShadow = false;
      var tap = plaque(rect(-0.925, 0.925, -0.925, 0.925), 0, MM.tapis(), [-0.925, -0.925, 1.85, 1.85], G, 'vasque', [cr]); tap.rotation.x = -Math.PI / 2; tap.position.y = 0.012; tap.castShadow = false;
      bassin(G);
      // les quatre façades
      var N = facade({ nom: 'nord', mat: MM.nord(), x0: -2.4, w: 4.8, cx: 0.03, arcs: [[-1.9, ARC_N], [1.9, ARC_N]], g: -1.0, d: 1.06, console: CONSOLE, cedre: LAMB_N, cg: -1.27, cd: 1.37, sebka: 0.84, mod: 13, demi: 1.79 }, G); N.position.z = -FZ;
      var S = facade({ nom: 'sud', mat: MM.sud(), x0: -2.43, w: 4.8, cx: -0.03, arcs: [[-1.93, ARC_S], [1.895, ARC_S]], g: -1.15, d: 1.09, console: CONSOLE_S, cedre: LAMB_S, cg: -1.41, cd: 1.385, sebka: 0.84, remplage: true, potence: true, lint: [3.69, 4.4, 4.05], corbeaux: [[-1.15, -0.73], [0.67, 1.09]], mod: 13, demi: 1.79 }, G); S.position.set(-0.03, 0, FZ); S.rotation.y = Math.PI;
      var lo = { x0: -4.17, w: 8.34, cx: 0.02, arcs: [[-3.53, ARC_L], [-2.06, ARC_L], [2.06, ARC_L], [3.53, ARC_L]], g: -1.02, d: 1.02, console: CONSOLE, cedre: ARC_CEDRE, cg: -1.21, cd: 1.355, sebka: 1.06, dx: 0.02, remplage: true, torsade: true, potence: true, lint: [3.7, 4.37, 4.0], corbeaux: [[-1.02, -0.77], [0.62, 1.02]], mod: 27, demi: 3.56 };
      var W = facade(Object.assign({ nom: 'long', mat: MM.long() }, lo), G); W.position.x = -FX; W.rotation.y = Math.PI / 2;
      var E = facade(Object.assign({ nom: 'long', mat: MM.long() }, lo), G); E.position.x = FX; E.rotation.y = -Math.PI / 2;
      // colonnes : paires dans les angles, une sous chaque pilastre
      [-1, 1].forEach(function (s) {
        [-1, 1].forEach(function (q) { colonne('carreaux', s * 2.47, q * 4.38, G, 0); colonne('carreaux', s * 2.61, q * 4.21, G, 0.4); });
        colonne('semis', s * 1.29, -4.37, G); colonne('semis', s * 1.29, 4.37, G);
        [-1, 1].forEach(function (q) { colonne('pastilles', s * 2.6, q * 1.29, G, s > 0 ? -Math.PI / 2 : Math.PI / 2); colonne('losanges', s * 2.6, q * 2.8, G, s > 0 ? -Math.PI / 2 : Math.PI / 2); });
      });
      if (o.leger) {
        [[-FX - EP - 0.35, 0, Math.PI / 2, 8.4], [FX + EP + 0.35, 0, -Math.PI / 2, 8.4], [0, FZ + EP + 0.35, Math.PI, 4.9], [0, -FZ - EP - 0.35, 0, 4.9]].forEach(function (f) { plan(f[3], 6.4, MAT.shade(), f[0], 3.2, f[1], 0, f[2], G); });
        return { group: G, nord: N, sud: S, ouest: W, est: E };
      }
      // galeries : plafonds de cèdre, murs du fond
      var zO = o.ouest === false ? 4.45 : mS;
      dalle([[-mO, -mN], [-IX, -mN], [-IX, zO], [-mO, zO]], PLAF, caissons(), true, G); dalle([[IX, -mN], [eN, -mN], [eS, mS], [IX, mS]], PLAF, caissons(), true, G); dalle(rect(o.sudX || -IX, IX, IZ, mS), PLAF, caissons(), true, G);
      dalle(rect(-IX, -1.25, -mN, -IZ), PLAF, caissons(), true, G); dalle(rect(1.25, IX, -mN, -IZ), PLAF, caissons(), true, G);
      murGalerie(Math.hypot(eS - eN, mS + mN), (eS + eN) / 2, (mS - mN) / 2, Math.atan2(-(mS + mN), eS - eN), G);
      if (o.ouest !== false) { murGalerie(mS + mN, -mO, (mS - mN) / 2, Math.PI / 2, G); murGalerie(mO + eS, (eS - mO) / 2, mS, Math.PI, G); }
      else { var xS = o.sudX || -2.8, zF = o.finO || 2.7; murGalerie(mN + zF, -mO, (zF - mN) / 2, Math.PI / 2, G); murGalerie(eS - xS, (eS + xS) / 2, mS, Math.PI, G); }
      // de part et d'autre du porche : le lambris recouvre celui, flou, du bord de la photo
      murGalerie(mO - 1.165, -(mO + 1.165) / 2, -mN + 0.006, 0, G); murGalerie(eN - 1.165, (eN + 1.165) / 2, -mN + 0.006, 0, G);
      porche(G, mN);
      return { group: G, nord: N, sud: S, ouest: W, est: E };
    }

    // Porche nord : la porte de la salle de prière et ses trois claustras, sous un haut plafond peint
    function porche(parent, mN) {
      var g = new THREE.Group(); g.position.z = -mN; add(g, parent);
      var arc = feston(sym(0, PORTE), 2.8, 46, 0.012), uv = [-1.3, 0, 2.6, 6.55];
      plaque([[-1.25, 0]].concat(arc, [[1.25, 0], [1.25, 6.5], [-1.25, 6.5]]), 0, MM.porche(), uv, g, 'stuc'); tranche(arc, 0, -0.63, MM.platre(), g);
      var h = 6.5 - PLAF, d = mN - FZ - EP;
      [-1, 1].forEach(function (s) { plan(d, h, MM.etoile(), s * 1.25, PLAF + h / 2, d / 2, 0, -s * Math.PI / 2, g); pave(0.09, 0.05, d, MM.cedre(), s * 1.22, PLAF - 0.03, d / 2, g); });
      ombrer(plan(2.5, d + 0.1, MAT.ceilPhoto(), 0, 6.5, d / 2, Math.PI / 2, 0, g), 0.3);
      [[1.25, 6.3], [1.25, 6.38]].forEach(function (m) { [-1, 1].forEach(function (s) { pave(0.07, 0.05, d, MM.cedre(), s * 1.215, m[1], d / 2, g); }); });
      pave(1.9, 0.05, 0.7, MM.platre(), 0, -0.02, -0.28, g);
      // lanterne ronde du porche
      var la = new THREE.Group(); la.position.set(0, 5.5, d / 2); add(la, g);
      mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.75, 5), MAT.iron(), 0, 0.6, 0, 0, la); mesh(new THREE.CylinderGeometry(0.03, 0.13, 0.16, 10), MAT.bronze(), 0, 0.2, 0, 0, la); mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.3, 10, 1, true), M('reel:verre', function () { return std({ color: '#3A3A36', emissive: '#6A5530', emissiveIntensity: 0.25, roughness: 0.35, side: THREE.DoubleSide }); }), 0, -0.03, 0, 0, la); mesh(new THREE.CylinderGeometry(0.115, 0.02, 0.07, 10), MAT.bronze(), 0, -0.215, 0, 0, la);
      return g;
    }

    // Bassin : margelle ronde encaissée, vasque de marbre godronnée, eau
    function bassin(parent) {
      var g = new THREE.Group(); add(g, parent);
      var pierre = M('reel:margelle', function () { return std({ color: '#A79A86', map: MAT.limeWall().map, roughness: 0.9, side: THREE.DoubleSide }); });
      var mur = mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.2, 48, 1, true), pierre, 0, -0.09, 0, 0, g); mur.userData.hunt = 'vasque';
      var fond = mesh(new THREE.CircleGeometry(0.6, 48), M('reel:anneaux', function () {
        return std({ roughness: 0.4, map: tile('anneaux', 512, 512, [1, 1], function (c, w) {
          var R = rng(21), o = w / 2, k, i; c.fillStyle = '#8FA99C'; c.fillRect(0, 0, w, w);
          [[250, '#7FA79A'], [226, '#D5D2C6'], [205, '#D5D2C6'], [150, '#7FA79A'], [132, '#C9C6BA']].forEach(function (q) { dot(c, o, o, q[0], q[1]); });
          for (k = 0; k < 3; k++) for (i = 0; i < 56; i++) { var a = (i + (k % 2) / 2) / 56 * TAU, r = 214 - k * 21; c.save(); c.translate(o + Math.cos(a) * r, o + Math.sin(a) * r); c.rotate(a); lozenge(c, 0, 0, 10, 9, jitter(k === 1 ? '#5A4436' : '#1C1F20', R, 0.12)); c.restore(); }
        }) });
      }), 0, -0.17, 0, 0, g); fond.rotation.x = -Math.PI / 2; fond.castShadow = false; fond.userData.hunt = 'vasque';
      var eau = mesh(new THREE.RingGeometry(0.2, 0.598, 48), M('reel:eau', function () { return std({ color: '#7C9C98', roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.42, bumpMap: MAT.water().bumpMap, bumpScale: 0.004 }); }), 0, -0.07, 0, 0, g); eau.rotation.x = -Math.PI / 2; eau.castShadow = false; eau.userData.hunt = 'vasque';
      var lg = new THREE.LatheGeometry([[0.001, -0.17], [0.13, -0.17], [0.11, -0.06], [0.2, 0.02], [0.29, 0.07], [0.32, 0.12], [0.315, 0.15], [0.275, 0.145], [0.24, 0.1], [0.12, 0.055], [0.001, 0.05]].map(function (p) { return new THREE.Vector2(p[0], p[1]); }), 72), p = lg.attributes.position;
      for (var i = 0; i < p.count; i++) { var x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z), k = y > -0.02 && r > 0.15 ? 1 + 0.045 * Math.cos(Math.atan2(z, x) * 14) * Math.min(1, (r - 0.15) / 0.12) : 1; p.setXYZ(i, x * k, y, z * k); }
      lg.computeVertexNormals(); mesh(lg, M('reel:vasque', function () { return mat(std({ map: MAT.marble().map, color: '#D5CFC3', roughness: 0.45 }), 0.35); }), 0, 0, 0, 0, g).userData.hunt = 'vasque';
      var ev = mesh(new THREE.CircleGeometry(0.275, 40), M('reel:eauv', function () { return std({ color: '#7F9896', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.72, bumpMap: MAT.water().bumpMap, bumpScale: 0.004 }); }), 0, 0.128, 0, 0, g); ev.rotation.x = -Math.PI / 2; ev.castShadow = false; ev.userData.hunt = 'vasque';
      var jet = mesh(new THREE.CylinderGeometry(0.02, 0.035, 0.12, 10), MAT.bronze(), 0, 0.16, 0, 0, g); jet.userData.hunt = 'vasque';
      var gerbe = mesh(new THREE.CylinderGeometry(0.008, 0.03, 0.3, 8), M('reel:gerbe', function () { return std({ color: '#DDF0EE', transparent: true, opacity: 0.5, roughness: 0.1 }); }), 0, 0.34, 0, 0, g); gerbe.castShadow = false;
      return g;
    }

    /* ---------- salle de prière ---------- */

    // Paroi de la qibla (4,4 × 6 m) : la photo du mihrab, projetée sur le mur et sur la niche en volume
    function qibla(parent, z) {
      var g = new THREE.Group(); g.position.z = z; add(g, parent);
      var uv = [-2.2, 0, 4.4, 6], arc = sym(0, NICHE);
      plaque([[-2.2, 0]].concat(arc, [[2.2, 0], [2.2, 6], [-2.2, 6]]), 0, MM.mihrab(), uv, g);
      // tableau de l'arc, puis niche demi-cylindrique et sa conque
      tranche(arc, 0, -0.12, MM.stuc(), g);
      var pos = [], idx = [], n = 20, H = [0, 0.5, 1.0, 1.55, 2.0, 2.3, 2.52, 2.7, 2.86, 2.96, 3.03], r0 = 0.56;   // un peu plus large que l'arc : aucun jour entre les deux
      H.forEach(function (y, j) { var r = y < 2.45 ? r0 : r0 * Math.sqrt(Math.max(0, 1 - Math.pow((y - 2.45) / 0.58, 2))); for (var i = 0; i <= n; i++) { var a = Math.PI * i / n; pos.push(-Math.cos(a) * r, y, -0.12 - Math.sin(a) * r * 0.95); if (i < n && j < H.length - 1) { var b = j * (n + 1) + i; idx.push(b, b + 1, b + n + 1, b + 1, b + n + 2, b + n + 1); } } });
      var ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ng.setIndex(idx); proj(ng, uv[0], uv[1], uv[2], uv[3]); ng.computeVertexNormals(); mesh(ng, MM.mihrab(), 0, 0, 0, 0, g);
      plan(1.16, 0.8, damier(), 0, 0.0045, -0.39, -Math.PI / 2, 0, g).castShadow = false;
      // colonnettes engagées de part et d'autre
      [-1, 1].forEach(function (s) { mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.98, 12), M('reel:colonnette', function () { return std({ color: '#C2B195', roughness: 0.7 }); }), s * 0.5, 0.99, 0.02, 0, g); });
      return g;
    }

    // La salle entière, mur de la porte en z, qibla 4,9 m plus au nord : trois nefs, travée centrale haute
    var ARC_SALLE = [[0.86, 1.55], [0.86, 1.9], [0.89, 1.95], [0.80, 2.05], [0.785, 2.2], [0.79, 2.5], [0.75, 2.75], [0.66, 2.95], [0.5, 3.12], [0.3, 3.24], [0.12, 3.3], [0, 3.32]];
    // o : D (profondeur), g (demi-largeur ouest), d ([est côté porte, est côté qibla])
    function salle(parent, z, ombre, o) {
      var g = new THREE.Group(); g.position.z = z; add(g, parent); o = o || {};
      var D = o.D || 4.9, HX = 2.2, WG = o.g || 4.25, W0 = o.d ? o.d[0] : 4.25, W1 = o.d ? o.d[1] : 4.25, HL = 4.2, HC = 6, PL = 1.55;
      dalle([[-WG, 0], [W0, 0], [W1, -D], [-WG, -D]], 0.004, damier(), false, g).castShadow = false;
      qibla(g, -D);
      function mur(len, h0, h1, x, zz, ry) { if (h0 < PL) plan(len, PL - h0, MM.platre(), x, (h0 + PL) / 2, zz, 0, ry, g); plan(len, h1 - Math.max(h0, PL), MM.etoile(), x, (Math.max(h0, PL) + h1) / 2, zz, 0, ry, g); }
      [-1, 1].forEach(function (s) {
        var wf = s < 0 ? WG : W1, wm = s < 0 ? WG : (W0 + W1) / 2, wl = s < 0 ? D : Math.hypot(W0 - W1, D), wr = s < 0 ? Math.PI / 2 : Math.atan2(-D, W0 - W1);
        mur(wf - HX, 0, HL, s * (HX + wf) / 2, -D + 0.005, 0); mur(wl, 0, HL, s * wm, -D / 2, wr);
        // arcade nord-sud : piles enduites, arcs festonnés, stuc à étoiles
        var c1 = -D * 0.27, c2 = -D * 0.73, gg = new THREE.Group(); gg.position.x = s * HX; gg.rotation.y = -s * Math.PI / 2; add(gg, g);   // x local = −s·z
        var A = feston(sym(s * c1, ARC_SALLE), 2.2, 30, 0.012), B2 = feston(sym(s * c2, ARC_SALLE), 2.2, 30, 0.012), arcs = s > 0 ? [B2, A] : [A, B2], x0 = s > 0 ? -D : 0, x1 = s > 0 ? 0 : D;
        [0, -0.4].forEach(function (zz) { plaque([[x0, PL]].concat(arcs[0], arcs[1], [[x1, PL], [x1, zz ? HL : HC], [x0, zz ? HL : HC]]), zz, zz ? M('reel:etoile2', function () { var t = MM.etoile().map; return std({ map: t, bumpMap: t, bumpScale: 0.006, color: '#DDD3C5', side: THREE.DoubleSide }); }) : MM.etoile(), [0, 0, 1, 1], gg); });
        arcs.forEach(function (a) { tranche(a, 0, -0.4, MM.stuc(), gg); });
        var xs = [x0, arcs[0][0][0], arcs[0][arcs[0].length - 1][0], arcs[1][0][0], arcs[1][arcs[1].length - 1][0], x1];
        for (var i = 0; i < 6; i += 2) pave(xs[i + 1] - xs[i], PL, 0.4, MM.platre(), (xs[i] + xs[i + 1]) / 2, 0, -0.2, gg);
        // claustras hautes de la travée centrale
        plaque(rect(-1.22, 1.22, 4.8, 5.93).map(function (q) { return [q[0] - s * D / 2, q[1]]; }), 0.012, MM.mihrab(), [-2.2 - s * D / 2, 0, 4.4, 6], gg);
        dalle(s < 0 ? [[-WG, 0], [-HX - 0.4, 0], [-HX - 0.4, -D], [-WG, -D]] : [[HX + 0.4, 0], [W0, 0], [W1, -D], [HX + 0.4, -D]], HL, caissons(), true, g);
        K.aoFloor(D, 0.6, s * (HX - 0.005), 0.006, -D / 2, -s * Math.PI / 2, g, 0.4); K.aoWall(wl, 0.7, s * (wm - 0.01), 0, -D / 2, wr, g, 0.3); K.aoFloor(wl, 0.6, s * (wm - 0.01), 0.006, -D / 2, wr, g, 0.4);
      });
      plan(HX * 2, D, MAT.ceilPhoto(), 0, HC, -D / 2, Math.PI / 2, 0, g);
      [[HC - 0.12, 0.1], [HC - 0.3, 0.05]].forEach(function (m) { [-1, 1].forEach(function (s) { pave(m[1], 0.1, D, MM.cedre(), s * (HX - m[1] / 2), m[0], -D / 2, g); }); pave(HX * 2, 0.1, m[1], MM.cedre(), 0, m[0], -D + m[1] / 2, g); pave(HX * 2, 0.1, m[1], MM.cedre(), 0, m[0], -m[1] / 2, g); });
      // mur de la porte, vu de l'intérieur
      var pg = new THREE.Group(); pg.rotation.y = Math.PI; add(pg, g); var arc = feston(sym(0, PORTE), 2.8, 46, 0.012);
      var ah = arc.filter(function (q) { return q[1] > PL; });
      plaque([[-W0, PL], [-0.92, PL]].concat(ah, [[0.92, PL], [WG, PL], [WG, HL], [HX, HL], [HX, HC], [-HX, HC], [-HX, HL], [-W0, HL]]), 0, MM.etoile(), [0, 0, 1, 1], pg);
      plaque(rect(-W0, -0.92, 0, PL), 0, MM.platre(), [0, 0, 1, 1], pg); plaque(rect(0.92, WG, 0, PL), 0, MM.platre(), [0, 0, 1, 1], pg); pave(W0 - 0.92, 0.03, 0.02, MM.stuc(), -(W0 + 0.92) / 2, PL - 0.01, 0.01, pg); pave(WG - 0.92, 0.03, 0.02, MM.stuc(), (WG + 0.92) / 2, PL - 0.01, 0.01, pg);
      lustre(g, 0, 3.55, -D / 2);
      return ombre ? ombrer(g, ombre) : g;
    }

    // Lustre de laiton ajouré à pans, d'après celui de la salle de prière
    function lustre(parent, x, y, z) {
      var g = new THREE.Group(); g.position.set(x, y, z); add(g, parent);
      var L = M('reel:laiton', function () {
        return std({ color: '#C89A45', roughness: 0.32, metalness: 0.75, emissive: '#FFB75A', emissiveIntensity: 0.55, side: THREE.DoubleSide, emissiveMap: tile('ajour', 128, 128, [0.25, 0.25], function (c, w) { c.fillStyle = '#000'; c.fillRect(0, 0, w, w); for (var i = 0; i < 4; i++) for (var j = 0; j < 4; j++) { dot(c, (i + 0.5) * 32, (j + 0.5) * 32, 8, '#FFF'); dot(c, i * 32, j * 32, 4, '#CCC'); } }) });
      });
      mesh(new THREE.CylinderGeometry(0.008, 0.008, 2.0, 5), MAT.iron(), 0, 1.45, 0, 0, g).castShadow = false;
      [[0.62, 0.05], [0.52, 0.075], [0.4, 0.1]].forEach(function (b) { mesh(new THREE.SphereGeometry(b[1], 16, 12), MAT.gold(), 0, b[0], 0, 0, g); });
      mesh(uvM(new THREE.CylinderGeometry(0.07, 0.36, 0.42, 8, 1, true), 1.6, 0.42), L, 0, 0.12, 0, 0.3, g); mesh(uvM(new THREE.CylinderGeometry(0.36, 0.36, 0.09, 8, 1, true), 1.6, 0.1), MAT.bronze(), 0, -0.13, 0, 0.3, g); mesh(uvM(new THREE.CylinderGeometry(0.36, 0.1, 0.2, 8, 1, true), 1.6, 0.2), L, 0, -0.27, 0, 0.3, g);
      mesh(new THREE.SphereGeometry(0.05, 12, 10), MAT.gold(), 0, -0.4, 0, 0, g);
      return g;
    }

    /* ---------- façade sur la rue : portail, auvent de cèdre, fontaine ---------- */

    function profil(pts, ep, mat, x, parent) {   // pièce découpée dans l'épaisseur (profil en profondeur, hauteur)
      var g = new THREE.ExtrudeGeometry(shape(pts), { depth: ep, bevelEnabled: false }); g.translate(0, 0, -ep / 2); g.rotateY(-Math.PI / 2);
      return mesh(g, mat, x, 0, 0, 0, parent);
    }
    // pan de mur percé de fenêtres [x, y bas, largeur, hauteur] aux tableaux profonds
    function mur(x0, x1, y0, y1, mat, fen, g) {
      fen = fen || [];
      plaque(rect(x0, x1, y0, y1), 0, mat, [0, 0, 1, 1], g, null, fen.map(function (f) { return rect(f[0] - f[2] / 2, f[0] + f[2] / 2, f[1], f[1] + f[3]); }));
      fen.forEach(function (f) { var r = rect(f[0] - f[2] / 2, f[0] + f[2] / 2, f[1], f[1] + f[3]); tranche(r, 0, -0.28, mat, g, true); plaque(r, -0.27, MAT.dark(), [0, 0, 1, 1], g); });
    }
    // Origine : axe de la porte, au sol, nu du mur ; la façade va de xg à xd.
    // o : HT (hauteur), fen (fenêtres en plus), passage (porte ouverte, franchissable), seul (portail et auvent, sans les murs)
    function rue(parent, x, z, xg, xd, o) {
      o = o || {};
      var G = new THREE.Group(); G.position.set(x, 0, z); add(G, parent);
      var HS = 0.48, HT = o.HT || 9.2, PG = -2.1, PD = 2.08, i, m4 = new THREE.Matrix4();
      function dans(l, a, b) { return l.filter(function (f) { return f[0] - f[2] / 2 > a + 0.12 && f[0] + f[2] / 2 < b - 0.12; }); }
      if (!o.seul) {
      mur(xg, PG, 0, HT, MM.enduit(), dans((o.fen || []).concat([[-2.75, 6.0, 0.36, 0.62], [-3.9, 5.1, 0.3, 0.5], [-5.4, 4.3, 0.3, 0.5], [-3.1, 8.2, 0.3, 0.36], [-4.7, 8.2, 0.3, 0.36], [-6.2, 8.2, 0.3, 0.36]]), xg, PG), G);
      mur(PD, xd, 0, 5.34, MM.pierre(), dans([[2.84, 4.55, 0.28, 0.63]], PD, xd), G);
      mur(PD, xd, 5.34, HT, MM.enduit(), dans([[2.6, 6.2, 0.45, 0.78], [4.6, 5.9, 0.36, 0.55], [3.4, 8.2, 0.3, 0.36], [5.0, 8.2, 0.3, 0.36], [6.4, 8.2, 0.3, 0.36]], PD, xd), G);
      mur(PG, PD, HS + 6.45, HT, MM.enduit(), [], G);
      [xg, xd].forEach(function (b) { pave(0.03, HT, 0.36, MM.enduit(), b, 0, -0.18, G); });   // retours d'angle
      // trous de boulin de l'échafaudage, comme sur la vraie façade
      [[-6.6, 3.1], [-5.7, 3.1], [-6.3, 5.6], [-4.6, 6.9], [-6.6, 6.9], [-3.4, 3.7], [-8.8, 3.4], [-10.6, 5.9], [-12.6, 3.3]].filter(function (t) { return t[0] > xg + 0.2; }).forEach(function (t) { plaque(rect(t[0], t[0] + 0.08, t[1], t[1] + 0.1), 0.004, MAT.dark(), [0, 0, 1, 1], G); });
      // couronnement : corbeaux, bandeau, tuiles
      var n = Math.floor((xd - xg) / 0.3), im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.11, 0.13, 0.2), MM.cedre(), n);
      for (i = 0; i < n; i++) { m4.makeTranslation(xg + (i + 0.5) * (xd - xg) / n, HT + 0.065, 0.1); im.setMatrixAt(i, m4); } im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; add(im, G);
      pave(xd - xg, 0.1, 0.24, MM.cedreGris(), (xg + xd) / 2, HT + 0.13, 0.1, G); plan(xd - xg, 0.62, toiture(), (xg + xd) / 2, HT + 0.4, 0.04, -Math.PI / 2 + 0.62, 0, G);
      }

      // portail de pierre sculptée et bas de l'auvent : photo projetée sur le relief, porte en retrait
      var P = new THREE.Group(); P.position.y = HS; add(P, G);
      var uv = [-2.1, -0.1, 4.305, 6.65];
      plaque([[PG, 0]].concat(ENTREE, [[PD, 0], [PD, 4.86], [PG, 4.86]]), 0.07, MM.portail(), uv, P); plaque(rect(PG, PD, 4.86, 6.5), 0.075, MM.auvent(), uv, P);
      [PG, PD].forEach(function (b) { tranche([[b, 0], [b, 6.5]], 0.07, 0, MM.pierre(), P); });
      tranche(ENTREE, 0.07, -0.3, MM.pierre(), P);
      var vm = M('reel:vantail', function () { return std({ map: photo('rue-portail'), color: '#D8D0C8', roughness: 0.7 }); });
      if (!o.passage) plaque(ENTREE, -0.3, vm, uv, P);   // vantail entrouvert et vestibule, tels que sur la photo
      else {   // porte ouverte : le vrai vantail clouté (photo), rabattu vers l'intérieur
        var vt = new THREE.Group(); vt.position.set(-0.8, 0, -0.42); vt.rotation.y = 1.78; add(vt, P);
        var vg = new THREE.PlaneGeometry(0.76, 3.12), vu = vg.attributes.uv; for (i = 0; i < vu.count; i++) vu.setXY(i, (-0.54 + vu.getX(i) * 0.57 - uv[0]) / uv[2], (0.03 + vu.getY(i) * 2.72 - uv[1]) / uv[3]);
        mesh(vg, vm, 0.38, 1.56, 0.032, 0, vt); pave(0.76, 3.12, 0.06, MAT.cedarDark(), 0.38, 0, 0, vt);
      }
      if (!o.seul) pave(PD - PG, HS, 0.16, MM.pierre(), (PG + PD) / 2, 0, -0.005, G);
      // marches de pierre usées
      if (!o.seul)
      [[3.6, 1.05, 0], [2.9, 0.72, 0.16], [2.3, 0.4, 0.32]].forEach(function (q, k) { pave(q[0], 0.16, q[1], M('reel:marche', function () { return std({ color: '#B7A68E', map: MAT.limeWall().map, bumpMap: MAT.limeWall().bumpMap, bumpScale: 0.01, roughness: 0.95 }); }), (k === 1 ? -0.06 : 0), q[2], 0.06 + q[1] / 2, G); });

      // auvent : modillons, plancher, rive festonnée, joues en doucine sur consoles de pierre, tuiles vertes.
      // Cotes relevées en croisant deux photos : la rive avance de 1,42 m et descend de 0,63 m par mètre d'avancée.
      var AU = new THREE.Group(); AU.name = 'auvent'; AU.matrixAutoUpdate = false; AU.matrix.set(1, 0, 0, 0, 0, 1, -0.63, -0.07, 0, 0, 1.38, 0, 0, 0, 0, 1); add(AU, P);
      var AX = -0.04, PAS = 0.338, XJ = 2.12, mo = [[0, 5.62], [0.06, 5.62], [0.09, 5.67], [0.06, 5.73], [0.06, 6.3], [0.1, 6.42], [0.2, 6.55], [0.3, 6.6], [0.34, 6.6], [0.34, 6.74], [0.44, 6.8], [0.56, 6.92], [0.78, 6.98], [0.92, 6.99], [0.97, 7.07], [0.97, 7.3], [0, 7.3]];
      for (i = -5; i <= 5; i++) profil(mo, 0.11, MM.cedreGris(), AX + i * PAS, AU);
      plan(4.3, 0.9, MM.cedre(), AX, 6.95, 0.03, 0, 0, AU); plan(4.3, 1.0, caissons(), AX, 7.3, 0.5, Math.PI / 2, 0, AU);
      var l2 = [[AX - 5.5 * PAS, 6.9]]; for (i = -5; i <= 6; i++) { var c0 = AX + (i - 0.5) * PAS; l2.push([c0 - 0.11, 6.64], [c0 - 0.1, 6.72], [c0 - 0.05, 6.75], [c0 - 0.02, 6.8], [c0, 6.85], [c0 + 0.02, 6.8], [c0 + 0.05, 6.75], [c0 + 0.1, 6.72], [c0 + 0.11, 6.64]); } l2.push([AX + 5.5 * PAS, 6.9]);
      plaque(l2.concat([[AX + 6.2 * PAS, 6.64], [AX + 6.2 * PAS, 6.92], [AX - 6.2 * PAS, 6.92], [AX - 6.2 * PAS, 6.64]]).filter(function (q, k, t) { return k > 0 && k !== t.length - 5; }), 0.31, MM.cedreGris(), [0, 0, 1, 1], AU);
      var top = 7.66, k0 = 4.5 / 4.3, xl = AX - 2.25, bd = [[xl, top], [xl, top - 0.55], [xl + 0.27, top - 0.55], [xl + 0.27, top - 0.2]];
      for (i = 0; i < 12; i++) { var c = xl + (0.407 + 0.319 * i) * k0; bd.push([c - 0.105, top - 0.2], [c - 0.105, top - 0.155], [c - 0.085, top - 0.115], [c - 0.045, top - 0.085], [c, top - 0.07], [c + 0.045, top - 0.085], [c + 0.085, top - 0.115], [c + 0.105, top - 0.155], [c + 0.105, top - 0.2]); }
      bd.push([xl + 4.22, top - 0.2], [xl + 4.22, top - 0.55], [xl + 4.5, top - 0.55], [xl + 4.5, top]);
      plaque(bd, 1.03, MM.rive(), [xl, top - 0.62, 4.5, 0.62], AU); tranche(bd.slice(1, -1), 1.03, 0.98, MM.cedre(), AU);
      pave(4.56, 0.13, 0.12, MM.cedreGris(), AX, top, 0.98, AU);
      var jo = [[0, 4.88], [0.34, 4.88], [0.34, 5.0], [0.26, 5.05], [0.26, 5.3], [0.28, 5.6], [0.34, 5.95], [0.44, 6.3], [0.59, 6.62], [0.79, 6.9], [0.98, 7.07], [1.0, 7.12], [1.0, 7.66], [0, 7.66]], co = [[0, 4.0], [0.1, 4.0], [0.13, 4.1], [0.11, 4.3], [0.16, 4.45], [0.26, 4.6], [0.3, 4.72], [0.38, 4.76], [0.38, 4.88], [0, 4.88]];
      [-1, 1].forEach(function (sg) { profil(jo, 0.25, MM.cedreGris(), AX + sg * XJ, AU); profil(co, 0.24, MM.pierre(), AX + sg * XJ, AU); });
      var toit = plan(4.75, 1.36, toiture(), AX, top + 0.4, 0.52, -Math.PI / 2 + 0.47, 0, AU); toit.castShadow = true;
      var nt = 34, tg = new THREE.CylinderGeometry(0.062, 0.068, 0.3, 10, 1, true, Math.PI / 2, Math.PI); tg.rotateX(Math.PI / 2 + 0.47);
      var ti = new THREE.InstancedMesh(tg, tuile(), nt); for (i = 0; i < nt; i++) { m4.makeTranslation(AX - 2.37 + (i + 0.5) * 4.74 / nt, top + 0.155, 1.08); ti.setMatrixAt(i, m4); } nuancer(ti, ti.count, 31); ti.instanceMatrix.needsUpdate = true; ti.castShadow = true; ti.frustumCulled = false; add(ti, AU);
      return G;
    }
    // Fontaine accolée au mur (« fontaine » sur le plan de 1921) : édicule de pierre sculptée, tuiles, zellige
    function fontaine(parent, x, z) {
      var g = new THREE.Group(); g.position.set(x, 0, z); add(g, parent); var ZF = 0.6, L = 0.75, H = 2.55, i;
      plaque(rect(-L, L, 0, H), ZF, MM.fontaine(), [-L, 0, 1.5, 2.62], g, null, [SOURCE]);
      tranche(SOURCE, ZF, ZF - 0.16, MM.pierre(), g);
      [-1, 1].forEach(function (s) { plan(ZF, H, MM.enduit(), s * L, H / 2, ZF / 2, 0, s * Math.PI / 2, g); var t = plaque([[-ZF / 2, H], [ZF / 2, H], [s < 0 ? -ZF / 2 : ZF / 2, H + 0.55]], 0, MM.enduit(), [0, 0, 1, 1], g); t.material = MM.enduit(); t.position.set(s * L, 0, ZF / 2); t.rotation.y = s * Math.PI / 2; });
      // niche de zellige, bac et bec
      plan(1.1, 1.6, lambris(), 0, 1.1, 0.12, 0, 0, g); [-1, 1].forEach(function (s) { plan(0.34, 1.6, lambris(), s * 0.42, 1.1, 0.29, 0, -s * Math.PI / 2, g); });
      pave(0.9, 0.06, 0.46, MAT.marble(), 0, 0.345, 0.34, g); mesh(new THREE.BoxGeometry(0.66, 0.02, 0.3), M('reel:eauv2', function () { return std({ color: '#5F7F7C', roughness: 0.05, transparent: true, opacity: 0.8 }); }), 0, 0.415, 0.3, 0, g).castShadow = false;
      var bec = mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.16, 8), MAT.bronze(), 0, 0.92, 0.2, 0, g); bec.rotation.x = Math.PI / 2; mesh(new THREE.CylinderGeometry(0.007, 0.012, 0.5, 6), M('reel:gerbe', function () { return std({ color: '#DDF0EE', transparent: true, opacity: 0.5, roughness: 0.1 }); }), 0, 0.67, 0.285, 0, g).castShadow = false;
      // toit : cinq rangs de tuiles rondes
      var sl = Math.atan2(0.62, ZF + 0.12), tg = new THREE.CylinderGeometry(0.058, 0.066, 0.24, 8, 1, true, Math.PI / 2, Math.PI), n = 13; tg.rotateX(Math.PI / 2 + sl);
      var im = new THREE.InstancedMesh(tg, tuile(), n * 5), m4 = new THREE.Matrix4();
      plan(1.64, 0.98, toiture(), 0, H + 0.27, ZF / 2 + 0.03, -Math.PI / 2 + sl, 0, g);
      for (i = 0; i < n * 5; i++) { var r = Math.floor(i / n), u = (r + 0.5) / 5; m4.makeTranslation(-0.8 + (i % n + 0.5) * 1.6 / n, H + 0.62 - u * 0.68 + 0.02, u * (ZF + 0.14)); im.setMatrixAt(i, m4); }
      nuancer(im, n * 5, 37); im.instanceMatrix.needsUpdate = true; im.castShadow = true; im.frustumCulled = false; add(im, g);
      K.aoFloor(1.5, 0.5, 0, 0.002, ZF, 0, g, 0.45);
      return g;
    }

    /* ---------- étages : galerie de bois des cellules ---------- */

    // Porte de cellule : baie lobée, cadre de stuc sculpté (photo), vantail
    function porteCellule(parent, x, z, ouverte) {
      var g = new THREE.Group(); g.position.set(x, 0, z); add(g, parent);
      plaque([[-0.575, 0.85], [-0.42, 0.85]].concat(sym(0, BAIE.slice(1)), [[0.42, 0.85], [0.575, 0.85], [0.575, 2.15], [-0.575, 2.15]]), 0.03, MM.cadre(), [-0.575, 0.85, 1.15, 1.3], g);
      tranche([[-0.575, 0.85], [-0.575, 2.15], [0.575, 2.15], [0.575, 0.85]], 0.03, 0, MM.stuc(), g);
      if (!ouverte) plaque(sym(0, BAIE), -0.12, MAT.door(), [-0.42, 0, 0.84, 1.9], g);
      return g;
    }
    // Balustre chantourné, découpé dans une planche, comme sur les photos des cellules
    var balG = null;
    function balustre() {
      if (balG) return balG;
      var p = [[0.02, 0], [0.034, 0.03], [0.034, 0.09], [0.018, 0.115], [0.03, 0.15], [0.05, 0.215], [0.045, 0.27], [0.024, 0.33], [0.018, 0.365], [0.034, 0.39], [0.034, 0.42], [0.02, 0.45]];
      balG = new THREE.ExtrudeGeometry(shape(p.concat(p.slice().reverse().map(function (q) { return [-q[0], q[1]]; }))), { depth: 0.028, bevelEnabled: false }); balG.translate(0, 0, -0.014); return balG;
    }
    // Garde-corps à deux rangs de balustres, le long de x
    function gardecorps(len, x, z, ry, parent, bois) {
      var g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry || 0; add(g, parent);
      var n = Math.max(2, Math.round(len / 0.165)), im = new THREE.InstancedMesh(balustre().clone(), bois, n * 2), m4 = new THREE.Matrix4();
      for (var i = 0; i < n; i++) for (var j = 0; j < 2; j++) { m4.makeTranslation(-len / 2 + (i + 0.5) * len / n, 0.1 + j * 0.51, 0); im.setMatrixAt(i * 2 + j, m4); }
      im.instanceMatrix.needsUpdate = true; im.castShadow = im.receiveShadow = true; im.frustumCulled = false; add(im, g);
      [0.04, 0.55, 1.06].forEach(function (y) { pave(len, 0.06, 0.075, bois, 0, y, 0, g); });
      return g;
    }

    // Charge les photos à l'avance, l'une après l'autre, pendant l'écran titre : la cour est prête quand on y entre.
    function precharge() {
      var l = ['cour-nord', 'cour-sud', 'cour-long', 'cour-porche', 'cour-galerie', 'cour-chapiteau', 'cour-sol', 'cour-bassin', 'salle-mihrab', 'salle-etoile', 'porte-cellule'];
      (function suite() { var n = l.shift(); if (!n) return; var im = new Image(); im.onload = im.onerror = suite; im.src = DIR + n + '.webp'; })();
    }

    return { dalle: dalle, toiture: toiture, patio: patio, salle: salle, rue: rue, fontaine: fontaine, lustre: lustre, qibla: qibla, porteCellule: porteCellule, gardecorps: gardecorps, plaque: plaque, tranche: tranche, plan: plan, sym: sym, feston: feston, rect: rect, mat: MM, lambris: lambris, rive: rive, damier: damier, caissons: caissons, murGalerie: murGalerie, colonne: colonne, PORTE: PORTE, BAIE: BAIE, MURN: MURN, PLAF: PLAF, precharge: precharge };
  };
})();
