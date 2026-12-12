/*
 * Visite virtuelle — textures SVG des décors 3D (générées, sans fichier image).
 * Reconstitutions stylisées à partir des illustrations du projet, pas des relevés.
 * Échelle : 1 unité de dessin = 1,6 cm (voir U dans visite.js).
 */
window.TALIB = window.TALIB || {};
(function () {
  'use strict';
  var A = TALIB.webArt;
  var star8 = A.star8, archGeom = A.archGeom, archPath = A.archPath, lobedPath = A.lobedPath, defs = A.defs, DAY = A.DAY, CREAM = A.CREAM;
  var r1 = function (n) { return Math.round(n * 10) / 10; };

  function svg(x, y, w, h, inner) {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + x + ' ' + y + ' ' + w + ' ' + h + '" width="' + w + '" height="' + h + '">' + inner + '</svg>';
  }

  /* ---------------- Parvis ---------------- */

  // Rue de la médersa (illustration de la version Web, sans la bande de sol).
  function parvisWall() {
    return A.scenes.parvis.main(2200).replace(/viewBox="0 0 (\d+) 720" width="(\d+)" height="720"[^>]*>/, 'viewBox="0 0 $1 600" width="$2" height="600">');
  }

  var C1341 = Object.assign({}, DAY, {
    stone: '#DDAE6B', stoneDark: '#B9853F', stoneLight: '#EBC489', joint: 'rgba(140,90,40,.22)',
    sebkaBg: '#D8A862', sebkaLine: '#9C6A2E', kufic: '#6B4216', kuficBg: '#E2B878',
    roof: '#1C7A52', roofDark: '#0F5236', roofLight: '#5DB48A',
    cedar: '#4A2C1A', cedarLight: '#7A4A2C', cedarDark: '#26150C', door: '#3A1F12', doorLine: '#24130A', stud: '#D9B04A',
  });
  var PORTAL_BOX = { x: 1228, y: 128, w: 444, h: 472 };
  // Le portail restitué en 1341 (hypothèse), exactement superposable au portail actuel.
  function portal1341() {
    return svg(PORTAL_BOX.x, PORTAL_BOX.y, PORTAL_BOX.w, PORTAL_BOX.h, defs('p13', C1341) + A.portal('p13', C1341, 1450, 140, 360, { painted: true }));
  }

  // Maisons en face, de l'autre côté de la ruelle.
  function streetBack() {
    var c = DAY, s = defs('sb', c), R = A.rng(21), x = 0, i = 0;
    var doors = ['#2F5E86', '#1F6E54', '#7B3328', '#5A4535', '#2F5E86'];
    while (x < 2200) {
      var w = Math.min(2200 - x, 200 + Math.round(R() * 220)), top = 120 + Math.round(R() * 150);
      s += '<rect x="' + x + '" y="' + top + '" width="' + w + '" height="' + (600 - top) + '" fill="' + (i % 2 ? '#EDE6DA' : '#E6DDCE') + '"/><rect x="' + x + '" y="' + top + '" width="' + w + '" height="6" fill="#D8CDBB"/>';
      var dw = 64 + R() * 22, dx = x + 30 + R() * Math.max(10, w - dw - 60);
      if (w > 140) {
        s += '<path d="' + archPath(archGeom(dx + dw / 2, 600 - 150, dw / 2, 8), 0, 600) + '" fill="' + doors[i % doors.length] + '"/>';
        s += '<path d="' + archPath(archGeom(dx + dw / 2, 600 - 150, dw / 2 + 10, 8), 0, 600) + '" fill="none" stroke="#CDBB9E" stroke-width="6"/>';
        s += '<circle cx="' + r1(dx + dw * 0.78) + '" cy="535" r="3" fill="#C99A3B"/>';
      }
      if (R() > 0.4) s += '<rect x="' + r1(x + w * 0.6) + '" y="' + (top + 50) + '" width="22" height="22" fill="#5B5248"/>';
      if (R() > 0.6 && w > 220) s += '<rect x="' + r1(x + w * 0.25) + '" y="' + (top + 40) + '" width="80" height="70" fill="url(#sb-lattice)" stroke="#3A2A1F" stroke-width="4"/>';
      x += w; i++;
    }
    // passage couvert (sabat)
    s += '<rect x="980" y="230" width="240" height="370" fill="#EDE6DA"/><path d="' + archPath(archGeom(1100, 440, 80, 14), 0, 600) + '" fill="#3A2E26"/><rect x="980" y="230" width="240" height="8" fill="#D8CDBB"/>';
    return svg(0, 0, 2200, 600, s);
  }

  function streetEnd() {
    var s = defs('se', DAY);
    s += '<rect x="0" y="160" width="700" height="440" fill="#E9E1D3"/><rect x="0" y="160" width="700" height="6" fill="#D8CDBB"/>';
    s += '<path d="' + archPath(archGeom(350, 420, 110, 18), 0, 600) + '" fill="#3A2E26"/><path d="' + archPath(archGeom(350, 420, 124, 18), 0, 600) + '" fill="none" stroke="#CDBB9E" stroke-width="10"/>';
    s += '<rect x="90" y="260" width="24" height="24" fill="#5B5248"/><rect x="560" y="300" width="22" height="22" fill="#5B5248"/>';
    return svg(0, 0, 700, 600, s);
  }

  // Une face du minaret de la Grande Mosquée (créneaux découpés en haut).
  function minaretFace() {
    var s = defs('mn', Object.assign({}, DAY, CREAM));
    s += '<rect x="0" y="40" width="220" height="1260" fill="#ECE2D2"/>';
    for (var x = 0; x < 220; x += 55) s += '<path d="M' + x + ' 40V18h10v-12h26v12h10v22Z" fill="#ECE2D2"/>';
    s += '<rect x="0" y="40" width="220" height="10" fill="#D6C8B1"/>';
    s += '<rect x="30" y="90" width="160" height="300" fill="#D9CBB2"/><rect x="38" y="98" width="144" height="284" fill="url(#mn-sebka)"/>';
    s += '<rect x="0" y="420" width="220" height="18" fill="#2E7A57"/>';
    s += '<path d="' + archPath(archGeom(110, 600, 22, 6), 0, 680) + '" fill="#5B5248"/><path d="' + archPath(archGeom(110, 900, 18, 5), 0, 960) + '" fill="#5B5248"/>';
    s += '<rect x="0" y="1280" width="220" height="20" fill="#D6C8B1"/>';
    return svg(0, 0, 220, 1300, s);
  }

  /* ---------------- Cour ---------------- */

  // Façade de la cour : toiture, étage en cèdre, plâtre ciselé, arcades à colonnes de zellige.
  // sp : { big: n° de baie du grand arc, door: baie avec porte, plaque: baie avec plaque, stairs: baie avec escalier }
  function courFacade(W, cols, sp) {
    sp = sp || {};
    var c = Object.assign({}, DAY, CREAM), p = 'cf', s = defs(p, c), x, i;
    s += '<rect x="0" y="40" width="' + W + '" height="10" fill="' + c.roofDark + '"/><rect x="0" y="50" width="' + W + '" height="24" fill="url(#' + p + '-tiles)"/>';
    s += '<rect x="0" y="74" width="' + W + '" height="166" fill="#3A2A1F"/><rect x="0" y="80" width="' + W + '" height="16" fill="#2A1D14"/>';
    var zz = 'M0 92'; for (x = 0; x < W; x += 20) zz += ' l10 -7 10 7';
    s += '<path d="' + zz + '" fill="none" stroke="#7A5A40" stroke-width="1.6"/><rect x="0" y="104" width="' + W + '" height="86" fill="#1F150E"/>';
    for (x = 8; x < W; x += 11) s += '<rect x="' + x + '" y="108" width="5" height="78" rx="2.5" fill="#6A4E38"/><circle cx="' + (x + 2.5) + '" cy="147" r="3.6" fill="#7C5C42"/>';
    cols.forEach(function (cx) { s += '<rect x="' + (cx - 9) + '" y="100" width="18" height="96" fill="#4A3628"/>'; });
    s += '<rect x="0" y="190" width="' + W + '" height="8" fill="#2A1D14"/>';
    for (x = 12; x < W; x += 24) s += '<path d="M' + (x - 6) + ' 198H' + (x + 6) + 'V210L' + (x + 4) + ' 216V230Q' + x + ' 240 ' + (x - 4) + ' 230V216L' + (x - 6) + ' 210Z" fill="#5A4433" stroke="#21160E"/>';
    s += '<rect x="0" y="240" width="' + W + '" height="200" fill="#E9DCC4"/><rect x="0" y="244" width="' + W + '" height="20" fill="#DCC9A8"/><rect x="0" y="246" width="' + W + '" height="16" fill="url(#' + p + '-kufic)" opacity=".85"/>';
    s += '<rect x="0" y="270" width="' + W + '" height="170" fill="url(#' + p + '-sebka)"/><rect x="0" y="440" width="' + W + '" height="200" fill="#E4D3B5"/>';
    s += '<defs><radialGradient id="cf-glow" cx=".5" cy=".55" r=".6"><stop offset="0" stop-color="#C98B45"/><stop offset="1" stop-color="#2A1A10"/></radialGradient>' +
      '<linearGradient id="cf-shine" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".7"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>';
    for (i = 0; i < cols.length - 1; i++) {
      var a = cols[i], b = cols[i + 1], cx = (a + b) / 2, half = (b - a) / 2 - 16, big = sp.big === i;
      var g = archGeom(cx, 460, half, big ? 36 : Math.max(8, half * 0.2));
      s += '<path d="' + archPath(g, 14, 640) + '" fill="#E7D7BA" stroke="#B79A72" stroke-width="1.5"/>';
      if (big || i % 2 === 1) s += '<path d="' + lobedPath(g, 7, big ? 9 : 6, 2, 22) + '" fill="#EADDC6" stroke="#B79A72" stroke-width="1.5"/>';
      s += '<path d="' + archPath(g, 0, 640) + '" fill="url(#' + p + '-deep)"/>';
      s += '<rect x="' + (a + 16) + '" y="565" width="' + (b - a - 32) + '" height="75" fill="url(#' + p + '-zdado)" opacity=".9"/>';
      if (big) {
        s += '<path d="' + archPath(g, -10, 640) + '" fill="url(#cf-glow)"/>';
        s += '<path d="M' + cx + ' ' + (g.sy - 150) + 'V' + (g.sy - 70) + '" stroke="#2A1D14" stroke-width="2"/><path d="M' + (cx - 16) + ' ' + (g.sy - 70) + 'h32l-6 26h-20Z" fill="#B88A3E"/><circle cx="' + cx + '" cy="' + (g.sy - 52) + '" r="22" fill="#F6C66A" opacity=".35"/>';
      }
      if (sp.door === i) {
        var gd = archGeom(cx, 530, Math.min(46, half - 18), 10);
        s += '<path d="' + archPath(gd, 0, 640) + '" fill="url(#' + p + '-doorg)"/><path d="' + archPath(gd, 0, 640) + '" fill="url(#' + p + '-studs)"/><path d="M' + cx + ' 480V640" stroke="#1B120C" stroke-width="3"/>';
      }
      if (sp.plaque === i) {
        s += '<rect x="' + (cx - 46) + '" y="478" width="92" height="62" rx="3" fill="#F2EEE6" stroke="#B7AE9E" stroke-width="2"/>';
        for (var l = 0; l < 5; l++) s += '<path d="M' + (cx - 36) + ' ' + (492 + l * 10) + 'h' + (72 - (l % 2) * 8) + '" stroke="#9D927F" stroke-width="2"/>';
        s += '<rect x="' + (cx - 46) + '" y="478" width="92" height="62" rx="3" fill="url(#cf-shine)" opacity=".6"/>';
      }
      if (sp.stairs === i) {
        for (var st = 0; st < 6; st++) s += '<rect x="' + r1(a + 30 + st * 14) + '" y="' + (612 - st * 22) + '" width="' + r1(b - a - 60 - st * 14) + '" height="22" fill="' + (st % 2 ? '#7A6650' : '#8A7660') + '"/>';
      }
    }
    cols.forEach(function (cx) {
      s += '<rect x="' + (cx - 17) + '" y="420" width="34" height="28" fill="#E6D5B8" stroke="#B79A72"/><rect x="' + (cx - 14) + '" y="426" width="28" height="8" fill="url(#' + p + '-sebka)"/>';
      s += '<rect x="' + (cx - 14) + '" y="448" width="28" height="184" fill="url(#' + p + '-zcol)"/><rect x="' + (cx - 14) + '" y="448" width="28" height="184" fill="url(#' + p + '-colsh)"/>';
      s += '<rect x="' + (cx - 17) + '" y="630" width="34" height="10" fill="#D8C7A8"/>';
    });
    return svg(0, 0, W, 640, s);
  }

  /* ---------------- Motifs répétés (sols, plafonds) ---------------- */

  function tile(w, h, inner) { return svg(0, 0, w, h, inner); }
  var TILES = {
    zellige: function () { return tile(160, 160, '<defs><pattern id="z" width="20" height="20" patternUnits="userSpaceOnUse"><rect width="20" height="20" fill="#EFE9DC"/><rect width="10" height="10" fill="#1F6E54"/><rect x="10" y="10" width="10" height="10" fill="#1F6E54"/><path d="M10 5L15 10L10 15L5 10Z" fill="#1D1D1D"/></pattern></defs><rect width="160" height="160" fill="url(#z)"/>'); },
    pave: function () { return tile(240, 104, '<defs><pattern id="p" width="60" height="26" patternUnits="userSpaceOnUse"><rect width="60" height="26" fill="#C7B596"/><path d="M0 .5H60M0 13.5H60M30 .5V13.5M0 13.5V26M60 13.5V26" stroke="rgba(90,70,45,.25)"/></pattern></defs><rect width="240" height="104" fill="url(#p)"/>'); },
    carpet: function () { return tile(192, 96, '<defs><pattern id="c" width="48" height="24" patternUnits="userSpaceOnUse"><rect width="48" height="24" fill="#8E2E24"/><path d="M0 12L12 0L24 12L12 24ZM24 12L36 0L48 12L36 24Z" fill="#6E2019"/><path d="M12 6L18 12L12 18L6 12ZM36 6L42 12L36 18L30 12Z" fill="#C99A3B"/></pattern></defs><rect width="192" height="96" fill="url(#c)"/>'); },
    planks: function () { return tile(240, 64, '<defs><pattern id="k" width="120" height="16" patternUnits="userSpaceOnUse"><rect width="120" height="16" fill="#4A372A"/><path d="M0 .5H120M60 0V16" stroke="#2A1E16"/></pattern></defs><rect width="240" height="64" fill="url(#k)"/>'); },
    clay: function () { return tile(160, 80, '<defs><pattern id="t" width="40" height="20" patternUnits="userSpaceOnUse"><rect width="40" height="20" fill="#D9B98C"/><path d="M0 .5H40M20 0V20" stroke="#C4A173"/></pattern></defs><rect width="160" height="80" fill="url(#t)"/>'); },
    ceiling: function () { return tile(160, 160, '<defs><pattern id="e" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="40" height="40" fill="#3A2A1F"/><rect x="4" y="4" width="14" height="14" fill="#7E2C22"/><rect x="22" y="22" width="14" height="14" fill="#1F5E47"/><polygon points="' + star8(29, 11, 6) + '" fill="#C99A3B"/><polygon points="' + star8(11, 29, 6) + '" fill="#C99A3B"/></pattern></defs><rect width="160" height="160" fill="url(#e)"/><path d="M0 2H160M0 82H160" stroke="#1E140D" stroke-width="5"/>'); },
    beams: function () { return tile(160, 160, '<rect width="160" height="160" fill="#241B20"/><rect x="0" y="0" width="160" height="30" fill="#33272D"/><rect x="0" y="80" width="160" height="30" fill="#33272D"/>'); },
    plaster: function () { var R = A.rng(5), d = ''; for (var i = 0; i < 40; i++) d += '<circle cx="' + r1(R() * 128) + '" cy="' + r1(R() * 128) + '" r="' + r1(0.6 + R()) + '" fill="rgba(120,90,60,.12)"/>'; return tile(128, 128, '<rect width="128" height="128" fill="#B69472"/>' + d); },
    mat: function () { return tile(200, 100, '<defs><pattern id="m" width="14" height="14" patternUnits="userSpaceOnUse"><rect width="14" height="14" fill="#B89A5E"/><path d="M0 7H14M7 0V14" stroke="#9A7E46" stroke-width="2"/></pattern></defs><rect width="200" height="100" fill="url(#m)"/><rect x="2" y="2" width="196" height="96" fill="none" stroke="#7A6036" stroke-width="4"/>'); },
  };

  /* ---------------- Salle de prière ---------------- */

  function hallCommon(W, H, p) {
    var c = Object.assign({}, DAY, CREAM), s = defs(p, c);
    s += '<rect width="' + W + '" height="' + H + '" fill="#E9DCC4"/>';
    s += '<rect x="0" y="0" width="' + W + '" height="34" fill="#DCC9A8"/><rect x="0" y="9" width="' + W + '" height="18" fill="url(#' + p + '-kufic)"/>';
    s += '<rect x="0" y="' + (H - 64) + '" width="' + W + '" height="64" fill="url(#' + p + '-zdado)"/><rect x="0" y="' + (H - 68) + '" width="' + W + '" height="5" fill="#B79A72"/>';
    return s;
  }
  function lattice(p, x, y) { return '<path d="' + archPath(archGeom(x, y, 26, 8), 0, y + 60) + '" fill="url(#' + p + '-lattice)" stroke="#B79A72" stroke-width="3"/>'; }

  function mihrabWall() {
    var W = 625, H = 375, p = 'mw', s = hallCommon(W, H, p);
    s += '<rect x="30" y="120" width="140" height="170" fill="url(#' + p + '-sebka)" opacity=".6"/><rect x="455" y="120" width="140" height="170" fill="url(#' + p + '-sebka)" opacity=".6"/>';
    s += lattice(p, 100, 60) + lattice(p, 525, 60);
    s += '<defs><radialGradient id="mw-niche" cx=".5" cy=".35" r=".7"><stop offset="0" stop-color="#E8C994"/><stop offset="1" stop-color="#8A6234"/></radialGradient></defs>';
    s += '<rect x="207" y="46" width="211" height="' + (H - 46) + '" fill="#D8C39E"/><rect x="214" y="53" width="197" height="' + (H - 53) + '" fill="url(#' + p + '-zdado)"/>';
    s += '<rect x="230" y="70" width="165" height="' + (H - 70) + '" fill="#E9DCC4"/><rect x="238" y="78" width="149" height="18" fill="url(#' + p + '-kufic)"/>';
    s += '<rect x="238" y="102" width="149" height="' + (H - 102) + '" fill="url(#' + p + '-sebka)" opacity=".7"/>';
    var g = archGeom(312, 250, 50, 14);
    s += '<path d="' + archPath(g, 16, H) + '" fill="#E4D3B5" stroke="#B79A72" stroke-width="2"/><path d="' + lobedPath(g, 8, 8, 3, 32) + '" fill="#EADDC6" stroke="#B79A72" stroke-width="2"/>';
    s += '<path d="' + archPath(g, 0, H) + '" fill="url(#mw-niche)"/>';
    return svg(0, 0, W, H, s);
  }
  function hallSide() {
    var W = 437, H = 375, p = 'hs', s = hallCommon(W, H, p);
    s += lattice(p, 110, 60) + lattice(p, 327, 60);
    s += '<rect x="40" y="140" width="357" height="160" fill="url(#' + p + '-sebka)" opacity=".55"/>';
    return svg(0, 0, W, H, s);
  }
  function hallBack() {
    var W = 625, H = 375, p = 'hb', s = hallCommon(W, H, p);
    s += '<rect x="40" y="120" width="150" height="180" fill="url(#' + p + '-sebka)" opacity=".55"/><rect x="435" y="120" width="150" height="180" fill="url(#' + p + '-sebka)" opacity=".55"/>';
    var g = archGeom(312, 200, 70, 16);
    s += '<path d="' + archPath(g, 14, H) + '" fill="#E4D3B5" stroke="#B79A72" stroke-width="3"/><path d="' + archPath(g, 0, H) + '" fill="#FBF6EC"/>';
    s += '<path d="' + archPath(g, -8, H) + '" fill="#F6EEDC"/><rect x="242" y="' + (H - 40) + '" width="140" height="40" fill="#E9F0EE"/>';
    return svg(0, 0, W, H, s);
  }

  /* ---------------- Étages (nuit) ---------------- */

  function nightPalette() { return Object.assign({}, DAY, { stone: '#6E6478', stoneDark: '#4E4658', joint: 'rgba(0,0,0,.18)', door: '#3A2A22', doorLine: '#21160F', stud: '#8C8478' }); }
  var CELL_DOORS = [110, 280, 450, 620, 790];
  function corridorWall() {
    var W = 875, H = 200, p = 'cw', s = defs(p, nightPalette());
    s += '<defs><linearGradient id="cw-w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3E3A4C"/><stop offset="1" stop-color="#5A5468"/></linearGradient>' +
      '<radialGradient id="cw-c" cx=".5" cy=".7" r=".6"><stop offset="0" stop-color="#FFB458"/><stop offset=".5" stop-color="#9A5424"/><stop offset="1" stop-color="#2A160C"/></radialGradient>' +
      '<radialGradient id="cw-h" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FFC772" stop-opacity=".45"/><stop offset="1" stop-color="#FFC772" stop-opacity="0"/></radialGradient></defs>';
    s += '<rect width="' + W + '" height="' + H + '" fill="url(#cw-w)"/><rect width="' + W + '" height="' + H + '" fill="url(#' + p + '-stone)" opacity=".45"/>';
    CELL_DOORS.forEach(function (dx, i) {
      var g = archGeom(dx, 90, 30, 7);
      if (i === 2) {
        s += '<circle cx="' + dx + '" cy="140" r="110" fill="url(#cw-h)"/><path d="' + archPath(g, 6, H) + '" fill="#5A4A50"/><path d="' + archPath(g, 0, H) + '" fill="url(#cw-c)"/><path d="M' + (dx - 30) + ' ' + H + 'V82L' + (dx - 18) + ' 88V' + H + 'Z" fill="#3A2A22"/>';
      } else {
        s += '<path d="' + archPath(g, 6, H) + '" fill="#4A4254"/><path d="' + archPath(g, 0, H) + '" fill="url(#' + p + '-doorg)"/><path d="' + archPath(g, 0, H) + '" fill="url(#' + p + '-studs)"/><path d="M' + dx + ' 64V' + H + '" stroke="#160E0A" stroke-width="3"/>';
      }
    });
    return svg(0, 0, W, H, s);
  }
  function corridorRail() {
    var W = 875, H = 200, s = '';
    s += '<defs><linearGradient id="nr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0E1530"/><stop offset="1" stop-color="#26304F"/></linearGradient></defs>';
    s += '<rect width="' + W + '" height="' + H + '" fill="url(#nr)"/>';
    var R = A.rng(9);
    for (var i = 0; i < 40; i++) s += '<circle cx="' + r1(R() * W) + '" cy="' + r1(R() * 60) + '" r="' + r1(0.6 + R()) + '" fill="#E8EEFF" opacity="' + r1(0.4 + R() * 0.6) + '"/>';
    s += '<circle cx="690" cy="34" r="16" fill="#F4F1DE"/><circle cx="697" cy="29" r="14" fill="#1A2342" opacity=".9"/>';
    s += '<rect x="0" y="70" width="' + W + '" height="60" fill="#1B1620"/>';
    for (var x = 6; x < W; x += 9) s += '<rect x="' + x + '" y="76" width="4" height="48" rx="2" fill="#2E2229"/>';
    [180, 520].forEach(function (lx) { s += '<rect x="' + lx + '" y="86" width="28" height="22" fill="#F2B65F" opacity=".85"/>'; });
    s += '<rect x="0" y="124" width="' + W + '" height="12" fill="#2A1F18"/>';
    for (x = 10; x < W; x += 30) s += '<rect x="' + x + '" y="136" width="8" height="64" fill="#5A4433"/>';
    s += '<rect x="0" y="130" width="' + W + '" height="10" fill="#6E5642"/><rect x="0" y="190" width="' + W + '" height="10" fill="#3B2C22"/>';
    return svg(0, 0, W, H, s);
  }

  /* ---------------- Cellule ---------------- */

  function cellWall(withNiche) {
    var W = 187, H = 175, s = '<rect width="' + W + '" height="' + H + '" fill="#B69472"/>';
    var R = A.rng(withNiche ? 3 : 8);
    for (var i = 0; i < 50; i++) s += '<circle cx="' + r1(R() * W) + '" cy="' + r1(R() * H) + '" r="' + r1(0.5 + R()) + '" fill="rgba(80,55,35,.16)"/>';
    s += '<rect x="0" y="0" width="' + W + '" height="14" fill="#4A3628"/>';
    if (withNiche) {
      s += '<path d="M66 110V58a27 27 0 0 1 54 0V110Z" fill="#7E5E40"/><rect x="72" y="86" width="42" height="5" fill="#5A4030"/>';
      s += '<rect x="75" y="66" width="7" height="20" fill="#7E2C22"/><rect x="84" y="70" width="6" height="16" fill="#1F5E47"/><rect x="92" y="67" width="8" height="19" fill="#C99A3B"/><rect x="76" y="94" width="34" height="14" fill="#E9DDC4"/>';
    }
    return svg(0, 0, W, H, s);
  }

  /* ---------------- Terrasse ---------------- */

  function panoramaFront() { return A.panoramaSVG().replace('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2400 720"', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2400 720" width="2400" height="720"'); }
  function panoramaBack() {
    var W = 2400, R = A.rng(33), s = '';
    s += '<defs><linearGradient id="pb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E3A877"/><stop offset=".4" stop-color="#F3D6B0"/><stop offset=".62" stop-color="#FBEFDA"/></linearGradient></defs>';
    s += '<rect width="' + W + '" height="720" fill="url(#pb)"/>';
    s += '<path d="M0 360 Q300 330 600 352 T1200 340 T1800 356 T2400 344 V420 H0Z" fill="#CDBBA6" opacity=".7"/>';
    for (var row = 0; row < 6; row++) {
      var y0 = 380 + row * 52;
      for (var x = -20; x < W;) {
        var w = 40 + Math.round(R() * 70), hh = 24 + Math.round(R() * 40);
        s += '<rect x="' + x + '" y="' + (y0 - hh + 22) + '" width="' + w + '" height="' + (hh + 80) + '" fill="' + ['#F4EFE6', '#EDE5D6', '#E6DCCB', '#F8F4EC'][Math.floor(R() * 4)] + '" stroke="#D3C7B3"/>';
        if (R() > 0.5) s += '<rect x="' + (x + 8) + '" y="' + (y0 - hh + 34) + '" width="7" height="9" fill="#6D6156"/>';
        x += w;
      }
    }
    [620, 1700].forEach(function (mx, k) {
      s += '<rect x="' + mx + '" y="' + (250 + k * 30) + '" width="30" height="' + (160 - k * 20) + '" fill="#E9DFCF" stroke="#C7B79E"/><path d="M' + (mx + 4) + ' ' + (250 + k * 30) + 'h22l-11 -14Z" fill="#2E7A57"/>';
    });
    for (var t = 0; t < 4; t++) { var px = 200 + t * 560; s += '<path d="M' + px + ' 400 q6 -50 2 -90" stroke="#6E5A3A" stroke-width="5" fill="none"/><path d="M' + (px + 2) + ' 310 q-30 -6 -44 12 M' + (px + 2) + ' 310 q30 -6 44 12 M' + (px + 2) + ' 310 q-14 -22 -36 -24 M' + (px + 2) + ' 310 q14 -22 36 -24" stroke="#3E6B4E" stroke-width="7" fill="none"/>'; }
    return svg(0, 0, W, 720, s);
  }

  function astrolabe() {
    var s = '<path d="M56 300l44 -150 44 150" fill="none" stroke="#5A4535" stroke-width="10"/><rect x="84" y="140" width="32" height="14" fill="#5A4535"/>' +
      '<circle cx="100" cy="86" r="64" fill="#C99A3B" stroke="#8F6A1E" stroke-width="5"/><circle cx="100" cy="86" r="48" fill="none" stroke="#8F6A1E" stroke-width="2"/>' +
      '<polygon points="' + star8(100, 86, 38) + '" fill="none" stroke="#6B4E16" stroke-width="2.5"/><circle cx="100" cy="86" r="6" fill="#6B4E16"/>' +
      '<rect x="36" y="81" width="128" height="10" rx="4" fill="#8F6A1E" transform="rotate(-20 100 86)"/><circle cx="100" cy="16" r="10" fill="none" stroke="#8F6A1E" stroke-width="5"/>';
    return svg(0, 0, 200, 300, s);
  }

  // Personnages (illustrations de la version Web) sous forme d'image autonome.
  function character(who, color) {
    var s = A.char(who, color);
    var vb = s.match(/viewBox="0 0 (\d+) (\d+)"/);
    return s.replace('<svg viewBox=', '<svg xmlns="http://www.w3.org/2000/svg" width="' + vb[1] + '" height="' + vb[2] + '" viewBox=');
  }

  TALIB.visiteArt = {
    U: 0.016,
    parvisWall: parvisWall, portal1341: portal1341, PORTAL_BOX: PORTAL_BOX, streetBack: streetBack, streetEnd: streetEnd, minaretFace: minaretFace,
    courFacade: courFacade, tiles: TILES,
    mihrabWall: mihrabWall, hallSide: hallSide, hallBack: hallBack,
    corridorWall: corridorWall, corridorRail: corridorRail, CELL_DOORS: CELL_DOORS,
    cellWall: cellWall, panoramaFront: panoramaFront, panoramaBack: panoramaBack, astrolabe: astrolabe, character: character,
  };
})();
