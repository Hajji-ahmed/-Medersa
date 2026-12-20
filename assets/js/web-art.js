/*
 * Talib 1341 · Édition Web — décors et personnages (SVG générés).
 * Interprétations stylisées, non des relevés : à remplacer par des
 * visuels issus des relevés photo/3D réalisés sur site.
 * Toutes les scènes font 720 unités de haut ; le sol est à y = 640.
 */
window.TALIB = window.TALIB || {};
(function () {
  'use strict';

  var r1 = function (n) { return Math.round(n * 10) / 10; };

  function archGeom(cx, sy, halfW, d) { return { cx: cx, sy: sy, halfW: halfW, d: d, R: halfW + d }; }

  function archPath(g, off, bottom) {
    off = off || 0;
    var R = g.R + off, hw = g.halfW + off;
    var apexY = g.sy - Math.sqrt(R * R - g.d * g.d);
    var p = bottom != null ? 'M' + r1(g.cx - hw) + ' ' + r1(bottom) + ' L' + r1(g.cx - hw) + ' ' + r1(g.sy) + ' ' : 'M' + r1(g.cx - hw) + ' ' + r1(g.sy) + ' ';
    p += 'A' + r1(R) + ' ' + r1(R) + ' 0 0 1 ' + r1(g.cx) + ' ' + r1(apexY) + ' ';
    p += 'A' + r1(R) + ' ' + r1(R) + ' 0 0 1 ' + r1(g.cx + hw) + ' ' + r1(g.sy) + ' ';
    if (bottom != null) p += 'L' + r1(g.cx + hw) + ' ' + r1(bottom) + ' Z';
    return p;
  }

  function lobedPath(g, off, lobes, jambLobes, jambLen) {
    var R = g.R + off, hw = g.halfW + off;
    var thA = Math.acos(-g.d / R);
    var pts = [], i, th;
    for (i = jambLobes; i > 0; i--) pts.push([g.cx - hw, g.sy + (jambLen * i) / jambLobes]);
    for (i = 0; i <= lobes; i++) { th = Math.PI - ((Math.PI - thA) * i) / lobes; pts.push([g.cx + g.d + R * Math.cos(th), g.sy - R * Math.sin(th)]); }
    for (i = 1; i <= lobes; i++) { th = Math.PI - thA - ((Math.PI - thA) * i) / lobes; pts.push([g.cx - g.d + R * Math.cos(th), g.sy - R * Math.sin(th)]); }
    for (i = 1; i <= jambLobes; i++) pts.push([g.cx + hw, g.sy + (jambLen * i) / jambLobes]);
    var p = 'M' + r1(pts[0][0]) + ' ' + r1(pts[0][1]) + ' ';
    for (i = 1; i < pts.length; i++) {
      var rr = (Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) / 2) * 1.02;
      p += 'A' + r1(rr) + ' ' + r1(rr) + ' 0 0 1 ' + r1(pts[i][0]) + ' ' + r1(pts[i][1]) + ' ';
    }
    return p + 'Z';
  }

  function star8(cx, cy, r) {
    var pts = [];
    for (var i = 0; i < 16; i++) {
      var a = (Math.PI / 8) * i - Math.PI / 2, rr = i % 2 === 0 ? r : r * 0.7654;
      pts.push(r1(cx + rr * Math.cos(a)) + ',' + r1(cy + rr * Math.sin(a)));
    }
    return pts.join(' ');
  }

  function rng(seed) { return function () { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }; }

  var DAY = {
    wall: '#EDE6DA', wallShade: '#DDD3C3', stone: '#CB9A60', stoneDark: '#A47444', stoneLight: '#DAB17C',
    joint: 'rgba(110,70,35,.22)', sebkaBg: '#C59258', sebkaLine: '#93663A', kufic: '#86592F', kuficBg: '#C99A60',
    roof: '#3F7B5C', roofDark: '#2B5A42', roofLight: '#7FAE93', cedar: '#3A2A1F', cedarLight: '#5A4535', cedarDark: '#1F150E',
    door: '#2D1F17', doorLine: '#1B120C', stud: '#8A7A62', latticeBg: '#2F5A5C', latticeLine: '#8FB3AC',
  };

  function defs(p, c) {
    return '<defs>' +
      '<pattern id="' + p + '-stone" width="44" height="22" patternUnits="userSpaceOnUse"><path d="M0 .5H44M0 11.5H44M22 .5V11.5M0 11.5V22M44 11.5V22" stroke="' + c.joint + '" fill="none"/></pattern>' +
      '<pattern id="' + p + '-sebka" width="16" height="22" patternUnits="userSpaceOnUse"><rect width="16" height="22" fill="' + c.sebkaBg + '"/><path d="M8 1C11 6 15 8 15 11C15 14 11 16 8 21C5 16 1 14 1 11C1 8 5 6 8 1Z" fill="none" stroke="' + c.sebkaLine + '" stroke-width="1.6"/><circle cx="8" cy="11" r="1.6" fill="' + c.sebkaLine + '"/></pattern>' +
      '<pattern id="' + p + '-kufic" width="26" height="20" patternUnits="userSpaceOnUse"><path d="M1 16H25M3 16V5M8 16V9H12V16M16 16V3M19 16V8H23V5" fill="none" stroke="' + c.kufic + '" stroke-width="2.2" stroke-linecap="square"/></pattern>' +
      '<pattern id="' + p + '-tiles" width="8" height="12" patternUnits="userSpaceOnUse"><rect width="8" height="12" fill="' + c.roof + '"/><path d="M4 0V12" stroke="' + c.roofDark + '" stroke-width="2.6"/><path d="M0 .7H8" stroke="' + c.roofLight + '"/></pattern>' +
      '<pattern id="' + p + '-studs" width="12" height="14" patternUnits="userSpaceOnUse"><circle cx="6" cy="7" r="1.6" fill="' + c.stud + '"/></pattern>' +
      '<pattern id="' + p + '-lattice" width="9" height="9" patternUnits="userSpaceOnUse"><rect width="9" height="9" fill="' + c.latticeBg + '"/><path d="M0 4.5L4.5 0L9 4.5L4.5 9Z" fill="none" stroke="' + c.latticeLine + '" stroke-width="1.4"/></pattern>' +
      '<pattern id="' + p + '-zcol" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="#F1ECE0"/><path d="M6 0L12 6L6 12L0 6Z" fill="#1F6E54"/><path d="M6 3L9 6L6 9L3 6Z" fill="#1B1B1B"/></pattern>' +
      '<pattern id="' + p + '-zfloor" width="20" height="20" patternUnits="userSpaceOnUse"><rect width="20" height="20" fill="#EFE9DC"/><rect width="10" height="10" fill="#1F6E54"/><rect x="10" y="10" width="10" height="10" fill="#1F6E54"/><path d="M10 5L15 10L10 15L5 10Z" fill="#1D1D1D"/></pattern>' +
      '<pattern id="' + p + '-zdado" width="16" height="16" patternUnits="userSpaceOnUse"><rect width="16" height="16" fill="#233C36"/><polygon points="' + star8(8, 8, 6.5) + '" fill="#3E7D69"/><circle cx="8" cy="8" r="1.6" fill="#C99A3B"/></pattern>' +
      '<pattern id="' + p + '-pave" width="60" height="26" patternUnits="userSpaceOnUse"><rect width="60" height="26" fill="#C7B596"/><path d="M0 .5H60M0 13.5H60M30 .5V13.5M0 13.5V26M60 13.5V26" stroke="rgba(90,70,45,.22)"/></pattern>' +
      '<linearGradient id="' + p + '-deep" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1E1712"/><stop offset="1" stop-color="#3B2F25"/></linearGradient>' +
      '<linearGradient id="' + p + '-doorg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="' + c.doorLine + '"/><stop offset=".5" stop-color="' + c.door + '"/><stop offset="1" stop-color="' + c.doorLine + '"/></linearGradient>' +
      '<linearGradient id="' + p + '-colsh" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="rgba(0,0,0,.25)"/><stop offset=".45" stop-color="rgba(0,0,0,0)"/><stop offset="1" stop-color="rgba(0,0,0,.3)"/></linearGradient>' +
      '</defs>';
  }

  function svg(W, inner, extra) {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' 720" width="' + W + '" height="720" preserveAspectRatio="xMinYMin slice" aria-hidden="true"' + (extra || '') + '>' + inner + '</svg>';
  }

  // Portail mérinide générique (auvent de cèdre, frise, sebka, arc polylobé, porte, marches).
  function portal(p, c, cx, top, w, opts) {
    opts = opts || {};
    var half = w / 2, x0 = cx - half, x1 = cx + half;
    var g = archGeom(cx, top + 220, w * 0.2, w * 0.06);
    var s = '';
    // massif
    s += '<rect x="' + x0 + '" y="' + (top + 100) + '" width="' + w + '" height="' + (600 - top - 100) + '" fill="' + c.stone + '"/>';
    s += '<rect x="' + x0 + '" y="' + (top + 100) + '" width="' + w + '" height="' + (600 - top - 100) + '" fill="url(#' + p + '-stone)"/>';
    // auvent
    var cw = w * 1.22, cx0 = cx - cw / 2;
    s += '<rect x="' + (cx0 + 6) + '" y="' + top + '" width="' + (cw - 12) + '" height="9" fill="' + c.roofDark + '"/>';
    s += '<path d="M' + (cx0 + 12) + ' ' + (top + 9) + 'H' + (cx0 + cw - 12) + 'L' + (cx0 + cw) + ' ' + (top + 30) + 'H' + cx0 + 'Z" fill="url(#' + p + '-tiles)"/>';
    s += '<rect x="' + cx0 + '" y="' + (top + 30) + '" width="' + cw + '" height="16" fill="' + c.cedar + '"/>';
    for (var x = cx0 + 6; x < cx0 + cw - 6; x += 11) s += '<rect x="' + r1(x) + '" y="' + (top + 34) + '" width="6" height="8" fill="' + (opts.painted ? ((x / 11) % 2 < 1 ? '#A8382A' : '#D9A93D') : c.cedarLight) + '"/>';
    s += '<rect x="' + (cx0 + 14) + '" y="' + (top + 46) + '" width="' + (cw - 28) + '" height="58" fill="' + c.cedarDark + '"/>';
    var n = Math.round(cw / 22);
    for (var i = 0; i < n; i++) {
      var kx = cx0 + 26 + (i * (cw - 52)) / (n - 1);
      s += '<path d="M' + r1(kx - 7) + ' ' + (top + 48) + 'H' + r1(kx + 7) + 'V' + (top + 62) + 'L' + r1(kx + 5) + ' ' + (top + 68) + 'V' + (top + 84) + 'Q' + r1(kx) + ' ' + (top + 98) + ' ' + r1(kx - 5) + ' ' + (top + 84) + 'V' + (top + 68) + 'L' + r1(kx - 7) + ' ' + (top + 62) + 'Z" fill="' + c.cedarLight + '" stroke="' + c.cedarDark + '"/>';
    }
    s += '<path d="M' + (cx0 + 2) + ' ' + (top + 46) + 'h24v84q-12 18 -24 0Z" fill="' + c.cedar + '"/><path d="M' + (cx0 + cw - 26) + ' ' + (top + 46) + 'h24v84q-12 18 -24 0Z" fill="' + c.cedar + '"/>';
    // frise épigraphique
    s += '<rect x="' + (x0 + 18) + '" y="' + (top + 112) + '" width="' + (w - 36) + '" height="28" fill="' + c.kuficBg + '" stroke="' + c.stoneDark + '" stroke-width="1.5"/>';
    s += '<rect x="' + (x0 + 22) + '" y="' + (top + 116) + '" width="' + (w - 44) + '" height="20" fill="url(#' + p + '-kufic)"/>';
    // alfiz + sebka
    s += '<rect x="' + (x0 + 26) + '" y="' + (top + 150) + '" width="' + (w - 52) + '" height="' + (600 - top - 150) + '" fill="' + c.stoneDark + '"/>';
    s += '<rect x="' + (x0 + 31) + '" y="' + (top + 155) + '" width="' + (w - 62) + '" height="' + (600 - top - 155) + '" fill="url(#' + p + '-sebka)"/>';
    s += '<path d="' + archPath(g, w * 0.08, 600) + '" fill="' + c.stoneLight + '" stroke="' + c.stoneDark + '" stroke-width="2"/>';
    s += '<path d="' + lobedPath(g, w * 0.04, 7, 3, 34) + '" fill="' + c.stone + '" stroke="' + c.stoneDark + '" stroke-width="2"/>';
    s += '<path d="' + archPath(g, 0, 600) + '" fill="' + c.stoneDark + '"/>';
    s += '<path d="' + archPath(g, -5, 600) + '" fill="url(#' + p + '-doorg)"/><path d="' + archPath(g, -5, 600) + '" fill="url(#' + p + '-studs)"/>';
    s += '<path d="M' + cx + ' ' + (g.sy - g.R + 8) + 'V600" stroke="' + c.doorLine + '" stroke-width="3"/>';
    // marches
    s += '<rect x="' + (x0 - 14) + '" y="600" width="' + (w + 28) + '" height="14" fill="#CDBB9E"/><rect x="' + (x0 - 30) + '" y="614" width="' + (w + 60) + '" height="13" fill="#C4B193"/><rect x="' + (x0 - 46) + '" y="627" width="' + (w + 92) + '" height="13" fill="#BBA889"/>';
    return s;
  }

  /* ---------------- PARVIS ---------------- */

  function parvisBack(W) {
    var s = '<defs><linearGradient id="pb-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C9DFE8"/><stop offset="1" stop-color="#F5EDE0"/></linearGradient></defs>';
    s += '<rect width="' + W + '" height="720" fill="url(#pb-sky)"/>';
    s += '<g fill="#fff" opacity=".7"><ellipse cx="260" cy="90" rx="90" ry="16"/><ellipse cx="330" cy="80" rx="60" ry="14"/><ellipse cx="900" cy="60" rx="110" ry="15"/><ellipse cx="1500" cy="100" rx="80" ry="12"/></g>';
    var R = rng(3), roofs = '';
    for (var x = 0; x < W; ) { var w = 60 + R() * 90, h = 60 + R() * 120; roofs += '<rect x="' + r1(x) + '" y="' + r1(300 - h) + '" width="' + r1(w) + '" height="' + r1(h + 200) + '" fill="' + (R() > .5 ? '#E4DCCD' : '#DDD4C4') + '"/>'; x += w; }
    s += roofs;
    s += '<rect x="330" y="20" width="64" height="300" fill="#E8DECD" stroke="#CDBFA5"/><rect x="342" y="50" width="40" height="60" fill="none" stroke="#C2B193"/><path d="M326 20h72v-10h-8v-8h-10v8h-10v-8h-10v8h-10v-8h-10v8h-14Z" fill="#E8DECD"/><rect x="350" y="-30" width="24" height="30" fill="#E8DECD"/><path d="M346 -30h32l-16 -16Z" fill="#3F7B5C"/>';
    s += '<g fill="none" stroke="#6B5A48" stroke-width="2" stroke-linecap="round"><path d="M700 120q8 -8 16 0q8 -8 16 0"/><path d="M760 150q6 -6 12 0q6 -6 12 0"/><path d="M1300 90q7 -7 14 0q7 -7 14 0"/></g>';
    return svg(W, s);
  }

  function parvisMain(W) {
    var c = DAY, p = 'pv', s = defs(p, c);
    // façades blanchies
    var walls = [[0, 330, 170], [330, 760, 110], [760, 870, 210], [870, 1240, 150], [1240, 1700, 116], [1700, W, 196]];
    walls.forEach(function (wl) { s += '<rect x="' + wl[0] + '" y="' + wl[2] + '" width="' + (wl[1] - wl[0]) + '" height="' + (640 - wl[2]) + '" fill="' + c.wall + '"/><rect x="' + wl[0] + '" y="' + wl[2] + '" width="' + (wl[1] - wl[0]) + '" height="6" fill="' + c.wallShade + '"/>'; });
    // maison à la porte bleue
    s += '<path d="' + archPath(archGeom(160, 520, 40, 8), 0, 640) + '" fill="#2F5E86"/><path d="' + archPath(archGeom(160, 520, 40, 8), -6, 640) + '" fill="none" stroke="#244A6B" stroke-width="3"/><circle cx="185" cy="590" r="3" fill="#C99A3B"/>';
    s += '<rect x="60" y="290" width="26" height="26" fill="#5B5248"/><rect x="250" y="250" width="22" height="22" fill="#5B5248"/>';
    // Grande Mosquée
    s += '<rect x="330" y="98" width="430" height="14" fill="' + c.roofDark + '"/><path d="M330 112H760V124H330Z" fill="url(#' + p + '-tiles)"/>';
    s += '<g>' + portal(p, c, 560, 170, 250, {}) + '</g>';
    s += '<path d="' + archPath(archGeom(560, 390, 50, 15), -6, 600) + '" fill="#7B3328"/><path d="' + archPath(archGeom(560, 390, 50, 15), -6, 600) + '" fill="url(#' + p + '-studs)"/><path d="M560 340V600" stroke="#4E1F18" stroke-width="3"/>';
    // passage couvert
    s += '<path d="' + archPath(archGeom(815, 430, 34, 8), 0, 640) + '" fill="#3A2E26"/>';
    // maison au moucharabieh
    s += '<rect x="955" y="250" width="110" height="100" fill="url(#' + p + '-lattice)" stroke="' + c.cedar + '" stroke-width="5"/><path d="M948 246h124l-8 -12h-108Z" fill="' + c.cedar + '"/>';
    // niche au treillis
    s += '<rect x="1128" y="470" width="90" height="170" fill="' + c.stone + '"/><rect x="1128" y="470" width="90" height="170" fill="url(#' + p + '-stone)"/><path d="M1120 470h106l-8 -16h-90Z" fill="url(#' + p + '-tiles)"/><rect x="1120" y="468" width="106" height="4" fill="' + c.roofDark + '"/>';
    s += '<rect x="1138" y="482" width="70" height="150" fill="url(#' + p + '-sebka)" opacity=".9"/><path d="' + archPath(archGeom(1173, 545, 24, 8), 0, 630) + '" fill="url(#' + p + '-lattice)" stroke="' + c.stoneDark + '" stroke-width="2"/>';
    // portail de la médersa
    s += '<g id="pv-portail">' + portal(p, c, 1450, 140, 360, {}) + '</g>';
    // escalier courbe (à droite)
    for (var k = 0; k < 4; k++) s += '<path d="M' + (1760 + k * 40) + ' 640 Q' + (1980 + k * 20) + ' ' + (560 + k * 18) + ' ' + W + ' ' + (552 + k * 20) + 'V640Z" fill="' + ['#D7C6A8', '#CDBB9C', '#C3AF8F', '#B9A584'][k] + '" stroke="rgba(90,70,45,.25)"/>';
    // lanterne + panneau
    s += '<path d="M1760 300h30M1775 300v22" stroke="#2A1D14" stroke-width="3"/><path d="M1762 322h26l-4 34h-18Z" fill="#3A2A1F"/><rect x="1767" y="328" width="16" height="22" fill="#F2C76B" opacity=".85"/>';
    s += '<rect x="2010" y="520" width="6" height="120" fill="#5A4535"/><rect x="2060" y="520" width="6" height="120" fill="#5A4535"/><rect x="1990" y="470" width="96" height="66" rx="4" fill="#4A3628"/><rect x="1998" y="478" width="80" height="50" fill="#E9DDC4"/><path d="M2006 490h60M2006 500h50M2006 510h56M2006 520h40" stroke="#8A7A66" stroke-width="2"/>';
    // sol
    s += '<rect x="0" y="640" width="' + W + '" height="80" fill="url(#' + p + '-pave)"/><rect x="0" y="640" width="' + W + '" height="3" fill="rgba(90,70,45,.25)"/>';
    return svg(W, s);
  }

  /* ---------------- COUR ---------------- */

  var COUR_COLS = [130, 390, 650, 910, 1170, 1430, 1600, 2000, 2260, 2520];

  function courBack(W) {
    return svg(W, '<defs><linearGradient id="cb-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9FC6D8"/><stop offset=".2" stop-color="#D8E8EC"/><stop offset="1" stop-color="#F3EEE2"/></linearGradient></defs><rect width="' + W + '" height="720" fill="url(#cb-sky)"/><g fill="#fff" opacity=".8"><ellipse cx="300" cy="22" rx="80" ry="10"/><ellipse cx="1100" cy="16" rx="120" ry="11"/></g>');
  }

  var CREAM = { sebkaBg: '#EADCC3', sebkaLine: '#B79A72', kufic: '#8D6E4A', kuficBg: '#DCC9A8' };

  function courMain(W) {
    var c = Object.assign({}, DAY, CREAM), p = 'co', s = defs(p, c);
    s += '<rect x="0" y="40" width="' + W + '" height="10" fill="' + c.roofDark + '"/><rect x="0" y="50" width="' + W + '" height="24" fill="url(#' + p + '-tiles)"/>';
    // étage de cèdre
    s += '<rect x="0" y="74" width="' + W + '" height="166" fill="#3A2A1F"/><rect x="0" y="80" width="' + W + '" height="16" fill="#2A1D14"/>';
    var zz = 'M0 92'; for (var x = 0; x < W; x += 20) zz += ' l10 -7 10 7'; s += '<path d="' + zz + '" fill="none" stroke="#7A5A40" stroke-width="1.6"/>';
    s += '<rect x="0" y="104" width="' + W + '" height="86" fill="#1F150E"/>';
    for (x = 8; x < W; x += 11) s += '<rect x="' + x + '" y="108" width="5" height="78" rx="2.5" fill="#6A4E38"/><circle cx="' + (x + 2.5) + '" cy="147" r="3.6" fill="#7C5C42"/>';
    COUR_COLS.forEach(function (cx) { s += '<rect x="' + (cx - 9) + '" y="100" width="18" height="96" fill="#4A3628"/>'; });
    s += '<rect x="0" y="190" width="' + W + '" height="8" fill="#2A1D14"/>';
    for (x = 12; x < W; x += 24) s += '<path d="M' + (x - 6) + ' 198H' + (x + 6) + 'V210L' + (x + 4) + ' 216V230Q' + x + ' 240 ' + (x - 4) + ' 230V216L' + (x - 6) + ' 210Z" fill="#5A4433" stroke="#21160E"/>';
    // plâtre ciselé
    s += '<rect x="0" y="240" width="' + W + '" height="200" fill="#E9DCC4"/><rect x="0" y="244" width="' + W + '" height="20" fill="#DCC9A8"/><rect x="0" y="246" width="' + W + '" height="16" fill="url(#' + p + '-kufic)" opacity=".85"/>';
    s += '<rect x="0" y="270" width="' + W + '" height="170" fill="url(#' + p + '-sebka)"/>';
    s += '<rect x="0" y="440" width="' + W + '" height="200" fill="#E4D3B5"/>';
    // arcades
    for (var i = 0; i < COUR_COLS.length - 1; i++) {
      var a = COUR_COLS[i], b = COUR_COLS[i + 1], cx = (a + b) / 2, half = (b - a) / 2 - 16;
      var big = a === 1600;
      var g = archGeom(cx, 460, half, big ? 36 : Math.max(8, half * 0.2));
      s += '<path d="' + archPath(g, 14, 640) + '" fill="#E7D7BA" stroke="#B79A72" stroke-width="1.5"/>';
      if (big || i === 2 || i === 4 || i === 7) s += '<path d="' + lobedPath(g, 7, big ? 9 : 6, 2, 22) + '" fill="#EADDC6" stroke="#B79A72" stroke-width="1.5"/>';
      s += '<path d="' + archPath(g, 0, 640) + '" fill="url(#' + p + '-deep)"/>';
      s += '<rect x="' + (a + 16) + '" y="565" width="' + (b - a - 32) + '" height="75" fill="url(#' + p + '-zdado)" opacity=".9"/>';
      if (big) {
        s += '<defs><radialGradient id="co-glow" cx=".5" cy=".55" r=".6"><stop offset="0" stop-color="#C98B45"/><stop offset="1" stop-color="#2A1A10"/></radialGradient></defs>';
        s += '<path d="' + archPath(g, -10, 640) + '" fill="url(#co-glow)"/>';
        s += '<path d="M' + cx + ' ' + (g.sy - 150) + 'V' + (g.sy - 70) + '" stroke="#2A1D14" stroke-width="2"/><path d="M' + (cx - 16) + ' ' + (g.sy - 70) + 'h32l-6 26h-20Z" fill="#B88A3E"/><circle cx="' + cx + '" cy="' + (g.sy - 52) + '" r="22" fill="#F6C66A" opacity=".35"/>';
      }
    }
    // porte d'entrée (baie 1)
    var gd = archGeom(260, 530, 46, 10);
    s += '<path d="' + archPath(gd, 0, 640) + '" fill="url(#' + p + '-doorg)"/><path d="' + archPath(gd, 0, 640) + '" fill="url(#' + p + '-studs)"/><path d="M260 480V640" stroke="#1B120C" stroke-width="3"/>';
    // plaque de fondation (baie 2)
    s += '<rect x="474" y="478" width="92" height="62" rx="3" fill="#F2EEE6" stroke="#B7AE9E" stroke-width="2"/><path d="M484 492h72M484 502h66M484 512h72M484 522h58M484 532h68" stroke="#9D927F" stroke-width="2"/><rect x="474" y="478" width="92" height="62" rx="3" fill="url(#co-shine)" opacity=".6"/>';
    s += '<defs><linearGradient id="co-shine" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".7"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>';
    // escalier (baie 2260-2520)
    for (var st = 0; st < 7; st++) s += '<rect x="' + (2300 + st * 26) + '" y="' + (612 - st * 22) + '" width="' + (180 - st * 26) + '" height="22" fill="' + (st % 2 ? '#7A6650' : '#8A7660') + '"/>';
    // colonnes de zellige
    COUR_COLS.forEach(function (cx) {
      s += '<rect x="' + (cx - 17) + '" y="420" width="34" height="28" fill="#E6D5B8" stroke="#B79A72"/><rect x="' + (cx - 14) + '" y="426" width="28" height="8" fill="url(#' + p + '-sebka)"/>';
      s += '<rect x="' + (cx - 14) + '" y="448" width="28" height="184" fill="url(#' + p + '-zcol)"/><rect x="' + (cx - 14) + '" y="448" width="28" height="184" fill="url(#' + p + '-colsh)"/>';
      s += '<rect x="' + (cx - 17) + '" y="630" width="34" height="10" fill="#D8C7A8"/>';
    });
    // sol en zellige + vasque
    s += '<rect x="0" y="640" width="' + W + '" height="80" fill="url(#' + p + '-zfloor)"/><rect x="0" y="640" width="' + W + '" height="5" fill="#C9B697"/>';
    s += '<defs><radialGradient id="co-water" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#A8D7D2"/><stop offset="1" stop-color="#2F7F78"/></radialGradient></defs>';
    s += '<ellipse cx="1300" cy="688" rx="96" ry="24" fill="#E8DFCC" stroke="#1F6E54" stroke-width="4"/><ellipse cx="1300" cy="688" rx="72" ry="17" fill="#1F6E54"/><ellipse cx="1300" cy="688" rx="50" ry="11" fill="url(#co-water)"/><ellipse class="ripple" cx="1300" cy="688" rx="10" ry="3" fill="none" stroke="#E8F4F1" stroke-width="1.5"/>';
    return svg(W, s);
  }

  /* ---------------- ORATOIRE ---------------- */

  function oratoireMain(W) {
    var c = Object.assign({}, DAY, CREAM), p = 'or', s = defs(p, c);
    s += '<defs><pattern id="or-carpet" width="48" height="24" patternUnits="userSpaceOnUse"><rect width="48" height="24" fill="#8E2E24"/><path d="M0 12L12 0L24 12L12 24ZM24 12L36 0L48 12L36 24Z" fill="#6E2019"/><path d="M12 6L18 12L12 18L6 12ZM36 6L42 12L36 18L30 12Z" fill="#C99A3B"/></pattern>' +
      '<pattern id="or-ceil" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="40" height="40" fill="#3A2A1F"/><rect x="4" y="4" width="14" height="14" fill="#7E2C22"/><rect x="22" y="22" width="14" height="14" fill="#1F5E47"/><polygon points="' + star8(29, 11, 6) + '" fill="#C99A3B"/><polygon points="' + star8(11, 29, 6) + '" fill="#C99A3B"/></pattern>' +
      '<radialGradient id="or-niche" cx=".5" cy=".35" r=".7"><stop offset="0" stop-color="#E8C994"/><stop offset="1" stop-color="#8A6234"/></radialGradient>' +
      '<radialGradient id="or-lamp" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FFE2A0" stop-opacity=".55"/><stop offset="1" stop-color="#FFE2A0" stop-opacity="0"/></radialGradient></defs>';
    s += '<rect width="' + W + '" height="720" fill="#E9DCC4"/>';
    s += '<rect x="0" y="0" width="' + W + '" height="74" fill="url(#or-ceil)"/><rect x="0" y="70" width="' + W + '" height="10" fill="#2A1D14"/>';
    for (var x = 0; x < W; x += 160) s += '<rect x="' + x + '" y="0" width="16" height="80" fill="#2A1D14"/>';
    s += '<rect x="0" y="84" width="' + W + '" height="26" fill="#DCC9A8"/><rect x="0" y="88" width="' + W + '" height="18" fill="url(#' + p + '-kufic)"/>';
    // panneaux de sebka et fenêtres hautes
    [[60, 520], [1020, 1540]].forEach(function (z) { s += '<rect x="' + z[0] + '" y="250" width="' + (z[1] - z[0]) + '" height="300" fill="url(#' + p + '-sebka)" opacity=".55"/>'; });
    [300, 520, 1080, 1300].forEach(function (wx) { s += '<path d="' + archPath(archGeom(wx, 170, 28, 8), 0, 230) + '" fill="url(#' + p + '-lattice)" stroke="#B79A72" stroke-width="3"/>'; });
    // mihrab
    var g = archGeom(800, 440, 78, 22);
    s += '<rect x="640" y="200" width="320" height="440" fill="#D8C39E"/><rect x="650" y="210" width="300" height="430" fill="url(#' + p + '-zdado)"/>';
    s += '<rect x="672" y="232" width="256" height="408" fill="#E9DCC4"/><rect x="684" y="244" width="232" height="24" fill="url(#' + p + '-kufic)"/>';
    s += '<rect x="684" y="276" width="232" height="364" fill="url(#' + p + '-sebka)" opacity=".7"/>';
    s += '<path d="' + archPath(g, 22, 640) + '" fill="#E4D3B5" stroke="#B79A72" stroke-width="2"/><path d="' + lobedPath(g, 10, 8, 3, 40) + '" fill="#EADDC6" stroke="#B79A72" stroke-width="2"/>';
    s += '<path d="' + archPath(g, 0, 640) + '" fill="url(#or-niche)"/><path d="M760 640V560a40 40 0 0 1 80 0V640" fill="rgba(0,0,0,.12)"/>';
    // lampes
    [380, 1220].forEach(function (lx) {
      s += '<path d="M' + lx + ' 80V210" stroke="#5A4535" stroke-width="2"/><circle cx="' + lx + '" cy="250" r="90" fill="url(#or-lamp)"/>';
      s += '<path d="M' + (lx - 34) + ' 210h68l-10 30h-48Z" fill="#B88A3E" stroke="#7A5A2A"/><path d="M' + (lx - 20) + ' 240h40l-20 26Z" fill="#9C7432"/>';
      for (var k = -2; k <= 2; k++) s += '<circle cx="' + (lx + k * 14) + '" cy="216" r="4" fill="#FFE3A3"/>';
    });
    // porte vers la cour
    s += '<path d="' + archPath(archGeom(130, 470, 60, 14), 0, 640) + '" fill="#F6EEDC" stroke="#B79A72" stroke-width="3"/><path d="' + archPath(archGeom(130, 470, 60, 14), -10, 640) + '" fill="#FBF6EC"/>';
    s += '<rect x="0" y="560" width="' + W + '" height="80" fill="url(#' + p + '-zdado)"/><rect x="0" y="556" width="' + W + '" height="6" fill="#B79A72"/>';
    s += '<rect x="640" y="560" width="320" height="80" fill="url(#or-niche)" opacity="0"/>';
    s += '<rect x="0" y="640" width="' + W + '" height="80" fill="url(#or-carpet)"/><rect x="0" y="640" width="' + W + '" height="6" fill="#5E1A14"/>';
    return svg(W, s);
  }

  /* ---------------- ÉTAGES (nuit) ---------------- */

  function etagesMain(W) {
    var p = 'et', c = Object.assign({}, DAY, { stone: '#6E6478', stoneDark: '#4E4658', joint: 'rgba(0,0,0,.18)', door: '#3A2A22', doorLine: '#21160F', stud: '#8C8478' });
    var s = defs(p, c);
    s += '<defs><linearGradient id="et-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3E3A4C"/><stop offset="1" stop-color="#5A5468"/></linearGradient>' +
      '<radialGradient id="et-candle" cx=".5" cy=".7" r=".6"><stop offset="0" stop-color="#FFB458"/><stop offset=".5" stop-color="#9A5424"/><stop offset="1" stop-color="#2A160C"/></radialGradient>' +
      '<radialGradient id="et-halo" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FFC772" stop-opacity=".45"/><stop offset="1" stop-color="#FFC772" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="et-moon" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#CFE0F2" stop-opacity=".55"/><stop offset="1" stop-color="#CFE0F2" stop-opacity="0"/></linearGradient>' +
      '<pattern id="et-planks" width="120" height="16" patternUnits="userSpaceOnUse"><rect width="120" height="16" fill="#3B2C22"/><path d="M0 .5H120M60 0V16" stroke="#221810"/></pattern></defs>';
    s += '<rect width="' + W + '" height="720" fill="url(#et-wall)"/>';
    s += '<rect x="0" y="0" width="' + W + '" height="70" fill="#211A1E"/>';
    for (var x = 0; x < W; x += 90) s += '<rect x="' + x + '" y="0" width="22" height="78" fill="#2C2228"/>';
    for (x = 10; x < W; x += 26) s += '<path d="M' + (x - 6) + ' 78H' + (x + 6) + 'V88L' + (x + 4) + ' 92V104Q' + x + ' 112 ' + (x - 4) + ' 104V92L' + (x - 6) + ' 88Z" fill="#3A2E34"/>';
    s += '<rect x="0" y="110" width="' + W + '" height="530" fill="url(#' + p + '-stone)" opacity=".5"/>';
    // portes des cellules
    [300, 520, 740, 1270, 1490].forEach(function (dx) {
      var gd = archGeom(dx, 500, 46, 10);
      s += '<path d="' + archPath(gd, 8, 640) + '" fill="#4A4254"/><path d="' + archPath(gd, 0, 640) + '" fill="url(#' + p + '-doorg)"/><path d="' + archPath(gd, 0, 640) + '" fill="url(#' + p + '-studs)"/><path d="M' + dx + ' 445V640" stroke="#160E0A" stroke-width="3"/>';
    });
    // cellule ouverte (lueur)
    var go = archGeom(1050, 500, 50, 10);
    s += '<circle cx="1050" cy="560" r="170" fill="url(#et-halo)"/><path d="' + archPath(go, 8, 640) + '" fill="#5A4A50"/><path d="' + archPath(go, 0, 640) + '" fill="url(#et-candle)"/>';
    s += '<path d="M1000 640V470L1018 480V640Z" fill="#3A2A22"/>';
    // lanterne
    s += '<path d="M690 70V170" stroke="#2A1D14" stroke-width="2"/><circle cx="690" cy="196" r="70" fill="url(#et-halo)"/><path d="M676 170h28l-4 44h-20Z" fill="#3A2A1F"/><rect x="681" y="178" width="18" height="30" fill="#FFC772"/>';
    // escalier vers la cour (gauche) et échelle vers le toit (droite)
    s += '<rect x="40" y="420" width="150" height="220" fill="#1C1519"/>';
    for (var k = 0; k < 6; k++) s += '<rect x="' + (50 + k * 22) + '" y="' + (620 - k * 32) + '" width="' + (130 - k * 22) + '" height="10" fill="#3C3036"/>';
    s += '<rect x="1600" y="0" width="160" height="70" fill="url(#et-moon)"/><rect x="1620" y="0" width="120" height="640" fill="url(#et-moon)" opacity=".5"/>';
    s += '<rect x="1640" y="40" width="10" height="600" fill="#5A4535"/><rect x="1710" y="40" width="10" height="600" fill="#5A4535"/>';
    for (k = 70; k < 640; k += 48) s += '<rect x="1640" y="' + k + '" width="80" height="8" fill="#6E5642"/>';
    s += '<rect x="0" y="640" width="' + W + '" height="80" fill="url(#et-planks)"/>';
    return svg(W, s);
  }

  /* ---------------- TERRASSE ---------------- */

  function panorama(W, idp) {
    var R = rng(11), s = '';
    s += '<defs><linearGradient id="' + idp + '-dusk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E3A877"/><stop offset=".4" stop-color="#F3D6B0"/><stop offset=".62" stop-color="#FBEFDA"/></linearGradient>' +
      '<radialGradient id="' + idp + '-sun" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FFF4DC"/><stop offset="1" stop-color="#FFF4DC" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="' + idp + '-river" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9DBFC0"/><stop offset="1" stop-color="#6E9EA3"/></linearGradient></defs>';
    s += '<rect width="' + W + '" height="720" fill="url(#' + idp + '-dusk)"/><circle cx="' + (W * 0.62) + '" cy="250" r="140" fill="url(#' + idp + '-sun)"/><circle cx="' + (W * 0.62) + '" cy="250" r="30" fill="#FFF1D2"/>';
    s += '<path d="M0 330H' + (W * 0.22) + 'L' + (W * 0.26) + ' 372H0Z" fill="#A9C3C6"/>';
    // Rabat (rive opposée)
    s += '<path d="M' + (W * 0.2) + ' 372L' + (W * 0.23) + ' 344H' + W + 'V392H' + (W * 0.2) + 'Z" fill="#CDBBA6"/>';
    var kas = 'M' + (W * 0.24) + ' 352'; for (var x = W * 0.24; x < W * 0.4; x += 22) kas += 'h12v-10h10v10'; s += '<path d="' + kas + 'V372H' + (W * 0.24) + 'Z" fill="#BFA68A"/>';
    for (x = W * 0.42; x < W; x += 40 + R() * 40) s += '<rect x="' + r1(x) + '" y="' + r1(336 - R() * 18) + '" width="' + r1(30 + R() * 30) + '" height="40" fill="' + (R() > .5 ? '#D8C8B3' : '#D2C1AA') + '"/>';
    var hx = W * 0.72;
    s += '<g id="' + idp + '-hassan"><rect x="' + hx + '" y="214" width="46" height="150" fill="#C7A57B" stroke="#A88559"/><rect x="' + (hx + 10) + '" y="240" width="9" height="22" fill="#9C7A50"/><rect x="' + (hx + 26) + '" y="240" width="9" height="22" fill="#9C7A50"/><rect x="' + (hx + 14) + '" y="284" width="18" height="26" fill="#9C7A50"/></g>';
    // Bou Regreg
    s += '<rect x="0" y="388" width="' + W + '" height="62" fill="url(#' + idp + '-river)"/>';
    for (x = 40; x < W; x += 180) s += '<path d="M' + x + ' ' + (404 + (x % 3) * 12) + 'h' + (60 + (x % 5) * 10) + '" stroke="#D6E7E6" stroke-width="3" stroke-linecap="round" opacity=".8"/>';
    s += '<g id="' + idp + '-boat"><path d="M' + (W * 0.5) + ' 412h46l-7 10h-32Z" fill="#7A4B2E"/><path d="M' + (W * 0.5 + 22) + ' 412V386l14 22Z" fill="#F4EAD7"/></g>';
    // Salé
    for (var row = 0; row < 4; row++) {
      var y0 = 452 + row * 34;
      for (x = -20; x < W; ) {
        var w = 40 + Math.round(R() * 60), h = 24 + Math.round(R() * 34);
        s += '<rect x="' + x + '" y="' + (y0 - h + 22) + '" width="' + w + '" height="' + (h + 60) + '" fill="' + ['#F4EFE6', '#EDE5D6', '#E6DCCB', '#F8F4EC'][Math.floor(R() * 4)] + '" stroke="#D3C7B3"/>';
        if (R() > .5) s += '<rect x="' + (x + 8) + '" y="' + (y0 - h + 34) + '" width="7" height="9" fill="#6D6156"/>';
        x += w;
      }
    }
    var mx = W * 0.3;
    s += '<g id="' + idp + '-minaret"><rect x="' + mx + '" y="250" width="46" height="250" fill="#E9DFCF" stroke="#C7B79E"/><rect x="' + (mx + 7) + '" y="270" width="32" height="46" fill="none" stroke="#B9A27F" stroke-width="2"/><rect x="' + (mx + 16) + '" y="340" width="14" height="24" rx="7" fill="#8C7B66"/>' +
      '<path d="M' + (mx - 4) + ' 250h54v-10h-6v-6h-8v6h-8v-6h-8v6h-8v-6h-8v6h-8Z" fill="#E9DFCF"/><rect x="' + (mx + 12) + '" y="210" width="22" height="26" fill="#E9DFCF" stroke="#C7B79E"/><path d="M' + (mx + 9) + ' 210h28l-14 -16Z" fill="#2E7A57"/></g>';
    return s;
  }

  var PANO_W = 2400;
  function terrasseBack(W) { return svg(W, panorama(W, 'tb')); }

  function terrasseMain(W) {
    var s = '<defs><pattern id="te-floor" width="40" height="20" patternUnits="userSpaceOnUse"><rect width="40" height="20" fill="#D9B98C"/><path d="M0 .5H40M20 0V20" stroke="#C4A173"/></pattern></defs>';
    s += '<rect x="0" y="512" width="' + W + '" height="100" fill="#E2CBA4"/><rect x="0" y="512" width="' + W + '" height="6" fill="#CDB086"/>';
    for (var x = 0; x < W; x += 80) s += '<path d="M' + x + ' 512H' + (x + 52) + 'V496H' + (x + 44) + 'V482H' + (x + 8) + 'V496H' + x + 'Z" fill="#E7D2AE" stroke="#BFA176"/>';
    s += '<rect x="0" y="600" width="' + W + '" height="120" fill="url(#te-floor)"/><rect x="0" y="600" width="' + W + '" height="6" fill="#B99567"/>';
    // trappe
    s += '<rect x="90" y="650" width="120" height="44" fill="#2A1D14"/><rect x="100" y="652" width="8" height="40" fill="#6E5642"/><rect x="190" y="652" width="8" height="40" fill="#6E5642"/>';
    // jarres, coffre, pigeons
    [[520, 1], [2120, 1.2], [2190, .9]].forEach(function (j) { var jx = j[0], k = j[1]; s += '<ellipse cx="' + jx + '" cy="' + (640 - 34 * k) + '" rx="' + (24 * k) + '" ry="' + (36 * k) + '" fill="#B5673E"/><rect x="' + (jx - 10 * k) + '" y="' + (640 - 76 * k) + '" width="' + (20 * k) + '" height="' + (10 * k) + '" fill="#9C5432"/>'; });
    s += '<rect x="1880" y="592" width="110" height="48" fill="#6E4A30"/><rect x="1880" y="592" width="110" height="8" fill="#8A6040"/>';
    s += '<g fill="#7D8590"><ellipse cx="960" cy="474" rx="14" ry="9"/><circle cx="972" cy="466" r="6"/><ellipse cx="1700" cy="474" rx="14" ry="9"/><circle cx="1688" cy="466" r="6"/></g>';
    // astrolabe sur son support
    s += '<g id="te-astro"><path d="M1225 640l25 -110 25 110" fill="none" stroke="#5A4535" stroke-width="7"/><rect x="1236" y="520" width="28" height="12" fill="#5A4535"/>' +
      '<circle cx="1250" cy="470" r="50" fill="#C99A3B" stroke="#8F6A1E" stroke-width="4"/><circle cx="1250" cy="470" r="38" fill="none" stroke="#8F6A1E" stroke-width="2"/>' +
      '<polygon points="' + star8(1250, 470, 30) + '" fill="none" stroke="#6B4E16" stroke-width="2"/><circle cx="1250" cy="470" r="5" fill="#6B4E16"/><rect x="1200" y="466" width="100" height="8" rx="3" fill="#8F6A1E" transform="rotate(-20 1250 470)"/><circle cx="1250" cy="416" r="8" fill="none" stroke="#8F6A1E" stroke-width="4"/></g>';
    return svg(W, s);
  }

  /* ---------------- Cellule (mini-jeu de la bougie) ---------------- */

  function cellRoom() {
    var s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 560" aria-hidden="true">' +
      '<defs><pattern id="cr-mat" width="14" height="14" patternUnits="userSpaceOnUse"><rect width="14" height="14" fill="#B89A5E"/><path d="M0 7H14M7 0V14" stroke="#9A7E46" stroke-width="2"/></pattern></defs>' +
      '<rect width="900" height="560" fill="#B69472"/><rect width="900" height="90" fill="#4A3628"/>';
    for (var x = 0; x < 900; x += 60) s += '<rect x="' + x + '" y="0" width="16" height="96" fill="#3A2A1F"/>';
    s += '<rect x="0" y="420" width="900" height="140" fill="#8C6A4A"/>' +
      // niche à livres
      '<path d="M620 300V170a50 50 0 0 1 100 0V300Z" fill="#7E5E40"/><rect x="632" y="230" width="76" height="8" fill="#5A4030"/><rect x="636" y="196" width="12" height="34" fill="#7E2C22"/><rect x="650" y="202" width="10" height="28" fill="#1F5E47"/><rect x="662" y="198" width="14" height="32" fill="#C99A3B"/>' +
      '<rect x="640" y="262" width="60" height="30" fill="#E9DDC4"/>' +
      // natte (couchage)
      '<g data-obj="natte"><path d="M60 470l280 -20 40 70 -300 20Z" fill="url(#cr-mat)" stroke="#7A6036" stroke-width="2"/><ellipse cx="110" cy="478" rx="40" ry="14" fill="#D7C9A8"/></g>' +
      // feuillet caché sous la natte
      '<g data-obj="feuillet"><path d="M318 500l46 -8 10 34 -44 8Z" fill="#F3E6C4" stroke="#B59A5E" stroke-width="2"/><path d="M328 506l26 -4M331 514l26 -4" stroke="#B59A5E" stroke-width="1.6"/></g>' +
      // écritoire
      '<g data-obj="ecritoire"><rect x="470" y="430" width="130" height="16" fill="#6E4A30"/><rect x="480" y="446" width="10" height="40" fill="#5A3A24"/><rect x="580" y="446" width="10" height="40" fill="#5A3A24"/>' +
      '<rect x="492" y="408" width="62" height="22" fill="#E9DDC4" stroke="#B59A5E"/><circle cx="574" cy="420" r="10" fill="#2A1D14"/><path d="M560 404l30 -26" stroke="#C9A36A" stroke-width="4" stroke-linecap="round"/></g>' +
      // coffre
      '<rect x="740" y="440" width="120" height="70" fill="#6E4A30" stroke="#4A3020" stroke-width="3"/><rect x="740" y="440" width="120" height="14" fill="#8A6040"/><circle cx="800" cy="474" r="5" fill="#C99A3B"/>' +
      '</svg>';
    return s;
  }

  /* ---------------- Personnages ---------------- */

  var SKIN = '#C68B5E', SKIN_D = '#A9704A';

  function face(cx, cy, r, beard) {
    return '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + SKIN + '"/>' +
      '<circle cx="' + (cx - r * 0.35) + '" cy="' + (cy - r * 0.05) + '" r="' + (r * 0.1) + '" fill="#2A1D14"/><circle cx="' + (cx + r * 0.35) + '" cy="' + (cy - r * 0.05) + '" r="' + (r * 0.1) + '" fill="#2A1D14"/>' +
      '<path d="M' + (cx - r * 0.3) + ' ' + (cy + r * 0.38) + 'q' + (r * 0.3) + ' ' + (r * 0.22) + ' ' + (r * 0.6) + ' 0" fill="none" stroke="' + SKIN_D + '" stroke-width="' + (r * 0.12) + '" stroke-linecap="round"/>' +
      (beard ? '<path d="M' + (cx - r * 0.85) + ' ' + (cy + r * 0.1) + 'q' + (r * 0.85) + ' ' + (r * 1.9) + ' ' + (r * 1.7) + ' 0q-' + (r * 0.3) + ' ' + (r * 0.5) + '-' + (r * 0.85) + ' ' + (r * 0.5) + 'q-' + (r * 0.55) + ' 0-' + (r * 0.85) + '-' + (r * 0.5) + 'Z" fill="' + beard + '"/>' : '');
  }

  // Personnage debout (viewBox 0 0 80 160, pieds en bas).
  function standing(robe, robeD, head, extra) {
    return '<svg viewBox="0 0 80 160" class="chr" aria-hidden="true">' +
      '<ellipse cx="40" cy="156" rx="24" ry="4" fill="rgba(0,0,0,.18)"/>' +
      '<g class="bob">' +
      '<path d="M24 52Q40 44 56 52L66 146H14Z" fill="' + robe + '"/><path d="M40 50V146" stroke="' + robeD + '" stroke-width="2"/>' +
      '<path d="M24 54L14 104Q16 110 22 106L30 70Z" fill="' + robe + '"/><path d="M56 54L66 104Q64 110 58 106L50 70Z" fill="' + robe + '"/>' +
      '<circle cx="18" cy="106" r="4.5" fill="' + SKIN + '"/><circle cx="62" cy="106" r="4.5" fill="' + SKIN + '"/>' +
      head + (extra || '') + '</g>' +
      '<ellipse class="foot fl" cx="31" cy="151" rx="9" ry="4.5" fill="#E2B23F"/><ellipse class="foot fr" cx="50" cy="151" rx="9" ry="4.5" fill="#E2B23F"/>' +
      '</svg>';
  }

  var CHAR = {
    player: function () {
      var head = '<path d="M27 40Q24 14 40 8Q56 14 53 40Q40 50 27 40Z" fill="#6B4528"/>' + face(40, 32, 11) +
        '<path d="M27 30Q28 14 40 12Q52 14 53 30Q48 20 40 20Q32 20 27 30Z" fill="#7A5230"/>';
      var bag = '<path d="M28 52L56 96" stroke="#5A3A22" stroke-width="3"/><rect x="50" y="92" width="18" height="16" rx="3" fill="#7A4A26"/>';
      return standing('#8A5D35', '#6B4528', head, bag);
    },
    nour: function () {
      var head = face(40, 32, 11, '#2A1D14') + '<path d="M29 26Q40 14 51 26Z" fill="#F1EBDD"/>'; // Idriss : barbe courte
      var scroll = '<rect x="58" y="94" width="8" height="26" rx="3" fill="#F3E6C4" stroke="#B59A5E"/><path d="M14 100l-6 -20" stroke="#C9A36A" stroke-width="3" stroke-linecap="round"/>';
      return standing('#2F6B52', '#1F4E3B', head, scroll);
    },
    maalem: function () {
      var head = face(40, 32, 11, '#4A3A30') + '<path d="M28 27Q40 12 52 27Q40 22 28 27Z" fill="#ECE4D2"/><rect x="28" y="24" width="24" height="5" fill="#ECE4D2"/>';
      var apron = '<path d="M28 74H52L56 140H24Z" fill="#A07A52"/><path d="M64 108l10 -22" stroke="#5A4535" stroke-width="4"/><rect x="68" y="80" width="12" height="7" fill="#7E8890"/>';
      return standing('#4E6B78', '#3A525C', head, apron);
    },
    // Personnages qui racontent l'histoire du lieu (repli 2D ; en 3D ils sont modélisés).
    gardien: function () {
      var head = face(40, 32, 11, '#2A1D14') + '<path d="M26 36Q25 10 40 8Q55 10 54 36Q52 22 40 20Q28 22 26 36Z" fill="#5A3E26"/>';
      return standing('#6B4A2E', '#523822', head, '<path d="M68 54L72 152" stroke="#3A2A1F" stroke-width="4" stroke-linecap="round"/>');
    },
    marchand: function () {
      var head = face(40, 32, 11, '#3A2A20') + '<path d="M28 27Q40 12 52 27Q40 22 28 27Z" fill="#E8DDC6"/><rect x="28" y="24" width="24" height="5" fill="#E8DDC6"/>';
      return standing('#B5793A', '#8E5A25', head, '<path d="M24 80H56" stroke="#7A4A20" stroke-width="5"/>');
    },
    nadhir: function () {
      var head = face(40, 32, 11, '#4A3A30') + '<path d="M28 27Q40 12 52 27Q40 22 28 27Z" fill="#FFFFFF"/><rect x="28" y="24" width="24" height="5" fill="#FFFFFF"/>';
      return standing('#E2D8C2', '#C9BEA6', head, '<path d="M22 56Q40 62 58 56L62 142H18Z" fill="#4F4033" opacity=".9"/><rect x="52" y="88" width="16" height="20" rx="2" fill="#5A2A1E"/>');
    },
    muwaqqit: function () {
      var head = face(40, 32, 11, '#8C8478') + '<path d="M28 27Q40 12 52 27Q40 22 28 27Z" fill="#F4F0E6"/><rect x="28" y="24" width="24" height="5" fill="#F4F0E6"/>';
      return standing('#2E3F6B', '#22304F', head, '');
    },
    maitre: function () {
      return '<svg viewBox="0 0 120 120" class="chr" aria-hidden="true"><ellipse cx="60" cy="114" rx="52" ry="6" fill="rgba(0,0,0,.2)"/>' +
        '<rect x="14" y="94" width="92" height="20" rx="8" fill="#9C3D2E"/><rect x="14" y="94" width="92" height="6" rx="3" fill="#B85A47"/>' +
        '<g class="bob"><path d="M34 52Q60 42 86 52L96 100H24Z" fill="#F2EDE3"/><path d="M24 96Q60 84 96 96L100 104H20Z" fill="#E6DFD2"/>' +
        '<rect x="44" y="78" width="32" height="18" fill="#7E2C22"/><path d="M60 78V96" stroke="#C99A3B"/>' +
        face(60, 34, 13, '#D9D4CC') + '<path d="M44 30Q46 12 60 12Q74 12 76 30Q60 22 44 30Z" fill="#FFFFFF"/><path d="M45 28Q60 20 75 28" stroke="#E2DCCF" stroke-width="3" fill="none"/></g></svg>';
    },
    eleve: function (color) {
      return '<svg viewBox="0 0 90 100" class="chr" aria-hidden="true"><ellipse cx="45" cy="96" rx="36" ry="4" fill="rgba(0,0,0,.18)"/>' +
        '<g class="bob"><path d="M22 46Q45 36 68 46L74 92H16Z" fill="' + color + '"/><rect x="30" y="58" width="30" height="20" rx="3" fill="#E9DDC4" stroke="#8A6A4A" stroke-width="2"/><path d="M36 64h18M36 70h14" stroke="#5A4535" stroke-width="1.5"/>' +
        face(45, 30, 11) + '<path d="M33 26Q45 12 57 26Z" fill="#EFE8DA"/></g></svg>';
    },
  };

  function portrait(who) {
    var svgStr = (CHAR[who] || CHAR.nour)();
    return svgStr.replace(/viewBox="[^"]+"/, who === 'maitre' ? 'viewBox="40 8 40 40"' : 'viewBox="20 6 40 40"');
  }

  TALIB.webArt = {
    star8: star8, archGeom: archGeom, archPath: archPath, lobedPath: lobedPath, defs: defs, portal: portal, rng: rng,
    DAY: DAY, CREAM: CREAM, COUR_COLS: COUR_COLS, panorama: panorama,
    scenes: {
      parvis: { back: parvisBack, main: parvisMain },
      cour: { back: courBack, main: courMain },
      oratoire: { back: null, main: oratoireMain },
      etages: { back: null, main: etagesMain },
      terrasse: { back: terrasseBack, main: terrasseMain },
    },
    panoramaSVG: function () { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + PANO_W + ' 720" aria-hidden="true">' + panorama(PANO_W, 'tp') + '</svg>'; },
    PANO_W: PANO_W,
    cellRoom: cellRoom,
    char: function (who, color) { return CHAR[who](color); },
    portrait: portrait,
  };
})();
