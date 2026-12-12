#!/usr/bin/env node
/*
 * Génère les illustrations vectorielles originales de la maquette
 * (portail aujourd'hui / restitution 1341, cour, terrasse, icône).
 *
 *   node tools/generate-illustrations.js
 *
 * Les dessins sont des interprétations stylisées, pas des relevés :
 * ils seront remplacés par des photos et modèles 3D réalisés sur site.
 */
const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, '..', 'assets', 'img');
fs.mkdirSync(OUT, { recursive: true });

const r1 = (n) => Math.round(n * 10) / 10;

/* ---------- Géométrie : arc brisé + arc polylobé ---------- */

// Arc brisé (deux centres décalés de d vers l'intérieur).
function archGeom(cx, sy, halfW, d) {
  const R = halfW + d;
  const apexY = sy - Math.sqrt(R * R - d * d);
  return { cx, sy, halfW, d, R, apexY };
}

function archPath(g, off = 0, bottom = null) {
  const R = g.R + off;
  const hw = g.halfW + off;
  const apexY = g.sy - Math.sqrt(R * R - g.d * g.d);
  const left = g.cx - hw;
  const right = g.cx + hw;
  let p = '';
  if (bottom !== null) p += `M${r1(left)} ${r1(bottom)} L${r1(left)} ${r1(g.sy)} `;
  else p += `M${r1(left)} ${r1(g.sy)} `;
  p += `A${r1(R)} ${r1(R)} 0 0 1 ${r1(g.cx)} ${r1(apexY)} `;
  p += `A${r1(R)} ${r1(R)} 0 0 1 ${r1(right)} ${r1(g.sy)} `;
  if (bottom !== null) p += `L${r1(right)} ${r1(bottom)} Z`;
  return p;
}

// Contour polylobé : petits lobes qui mordent dans la maçonnerie.
function lobedPath(g, off, lobesPerSide, jambLobes, jambLen) {
  const R = g.R + off;
  const hw = g.halfW + off;
  const thA = Math.acos(-g.d / R); // angle de l'apex (arc gauche)
  const pts = [];
  // jambage gauche (de bas en haut)
  for (let i = jambLobes; i > 0; i--) pts.push([g.cx - hw, g.sy + (jambLen * i) / jambLobes]);
  // arc gauche : centre (cx+d, sy)
  for (let i = 0; i <= lobesPerSide; i++) {
    const th = Math.PI - ((Math.PI - thA) * i) / lobesPerSide;
    pts.push([g.cx + g.d + R * Math.cos(th), g.sy - R * Math.sin(th)]);
  }
  // arc droit : centre (cx-d, sy)
  for (let i = 1; i <= lobesPerSide; i++) {
    const th = Math.PI - thA - ((Math.PI - thA) * i) / lobesPerSide;
    pts.push([g.cx - g.d + R * Math.cos(th), g.sy - R * Math.sin(th)]);
  }
  for (let i = 1; i <= jambLobes; i++) pts.push([g.cx + hw, g.sy + (jambLen * i) / jambLobes]);

  let p = `M${r1(pts[0][0])} ${r1(pts[0][1])} `;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const chord = Math.hypot(x1 - x0, y1 - y0);
    const rr = (chord / 2) * 1.02;
    p += `A${r1(rr)} ${r1(rr)} 0 0 1 ${r1(x1)} ${r1(y1)} `;
  }
  p += 'Z';
  return p;
}

// Étoile à huit branches (deux carrés tournés de 45°).
function star8(cx, cy, r, inner = 0.414) {
  const pts = [];
  for (let i = 0; i < 16; i++) {
    const a = (Math.PI / 8) * i - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * (0.5 + inner / 2);
    pts.push(`${r1(cx + rr * Math.cos(a))},${r1(cy + rr * Math.sin(a))}`);
  }
  return pts.join(' ');
}

/* ---------- Motifs partagés ---------- */

function sharedDefs(c) {
  return `
  <pattern id="stone" width="44" height="22" patternUnits="userSpaceOnUse">
    <path d="M0 .5H44M0 11.5H44M22 .5V11.5M0 11.5V22M44 11.5V22" stroke="${c.joint}" stroke-width="1" fill="none"/>
  </pattern>
  <pattern id="sebka" width="16" height="22" patternUnits="userSpaceOnUse">
    <rect width="16" height="22" fill="${c.sebkaBg}"/>
    <path d="M8 1C11 6 15 8 15 11C15 14 11 16 8 21C5 16 1 14 1 11C1 8 5 6 8 1Z" fill="none" stroke="${c.sebkaLine}" stroke-width="1.6"/>
    <circle cx="8" cy="11" r="1.6" fill="${c.sebkaLine}"/>
  </pattern>
  <pattern id="kufic" width="26" height="20" patternUnits="userSpaceOnUse">
    <path d="M1 16H25M3 16V5M8 16V9H12V16M16 16V3M19 16V8H23V5" fill="none" stroke="${c.kufic}" stroke-width="2.2" stroke-linecap="square"/>
  </pattern>
  <pattern id="tiles" width="7" height="10" patternUnits="userSpaceOnUse">
    <rect width="7" height="10" fill="${c.roof}"/>
    <path d="M3.5 0V10" stroke="${c.roofDark}" stroke-width="2.4"/>
    <path d="M0 0.6H7" stroke="${c.roofLight}" stroke-width="1"/>
  </pattern>
  <pattern id="studs" width="11" height="13" patternUnits="userSpaceOnUse">
    <circle cx="5.5" cy="6.5" r="1.5" fill="${c.stud}"/>
  </pattern>
  <pattern id="lattice" width="8" height="8" patternUnits="userSpaceOnUse">
    <rect width="8" height="8" fill="${c.latticeBg}"/>
    <path d="M0 4L4 0L8 4L4 8Z" fill="none" stroke="${c.latticeLine}" stroke-width="1.4"/>
  </pattern>`;
}

/* ---------- PORTAIL (aujourd'hui / restitution 1341) ---------- */

function portal(mode) {
  const v1341 = mode === '1341';
  const c = v1341
    ? {
        skyTop: '#CFE3EC', skyBot: '#F8F1E3', wall: '#F6F1E7', wallShade: '#E9E0D0',
        stone: '#DDAE6B', stoneDark: '#B9853F', stoneLight: '#EBC489', joint: 'rgba(140,90,40,.22)',
        sebkaBg: '#D8A862', sebkaLine: '#9C6A2E', kufic: '#6B4216', kuficBg: '#E2B878',
        roof: '#1C7A52', roofDark: '#0F5236', roofLight: '#5DB48A',
        cedar: '#4A2C1A', cedarLight: '#7A4A2C', cedarDark: '#26150C',
        paintA: '#A8382A', paintB: '#1F6E54', gold: '#D9A93D',
        door: '#3A1F12', doorLine: '#24130A', stud: '#D9B04A',
        step: '#D6C3A2', stepShade: '#BCA683', pave: '#C3B091',
        latticeBg: '#0E4C4F', latticeLine: '#7FC2B5', grime: 0,
      }
    : {
        skyTop: '#D9E4E8', skyBot: '#F3ECE0', wall: '#EAE3D6', wallShade: '#DCD3C4',
        stone: '#CB9A60', stoneDark: '#A47444', stoneLight: '#D9B07B', joint: 'rgba(110,70,35,.25)',
        sebkaBg: '#C59258', sebkaLine: '#93663A', kufic: '#86592F', kuficBg: '#C99A60',
        roof: '#4C7D63', roofDark: '#335845', roofLight: '#86A994',
        cedar: '#3A2A1F', cedarLight: '#5A4535', cedarDark: '#1F150E',
        paintA: '#4A3528', paintB: '#433024', gold: '#6E5641',
        door: '#2D1F17', doorLine: '#1B120C', stud: '#7A6A55',
        step: '#C9B89C', stepShade: '#AE9C7F', pave: '#B4A386',
        latticeBg: '#2F5A5C', latticeLine: '#8FB3AC', grime: 1,
      };

  const g = archGeom(200, 330, 46, 14);
  const W = 400, H = 560;

  // corbeaux sous l'auvent
  let corbels = '';
  const n = 17;
  for (let i = 0; i < n; i++) {
    const x = 74 + (i * (326 - 74)) / (n - 1);
    corbels += `<path d="M${r1(x - 6)} 116H${r1(x + 6)}V128L${r1(x + 4)} 134V146Q${r1(x)} 158 ${r1(x - 4)} 146V134L${r1(x - 6)} 128Z" fill="${c.cedarLight}" stroke="${c.cedarDark}" stroke-width="1"/>`;
    if (v1341) corbels += `<rect x="${r1(x - 4)}" y="119" width="8" height="5" fill="${i % 2 ? c.paintA : c.paintB}"/><circle cx="${r1(x)}" cy="141" r="1.6" fill="${c.gold}"/>`;
  }
  // denticules de la poutre
  let dentils = '';
  for (let x = 58; x < 344; x += 9) {
    dentils += `<rect x="${x}" y="88" width="5" height="7" fill="${v1341 ? ((x / 9) % 2 < 1 ? c.paintA : c.gold) : c.cedarLight}"/>`;
  }

  // pierres de la petite fontaine latérale (niche)
  const niche = `
  <g id="niche">
    <rect x="10" y="352" width="66" height="128" fill="${c.stone}"/>
    <rect x="10" y="352" width="66" height="128" fill="url(#stone)"/>
    <path d="M4 352H82L76 338H10Z" fill="url(#tiles)"/>
    <rect x="4" y="350" width="78" height="4" fill="${c.roofDark}"/>
    <rect x="18" y="362" width="50" height="104" fill="url(#sebka)" opacity=".85"/>
    <path d="${archPath(archGeom(43, 410, 18, 6), 0, 464)}" fill="url(#lattice)" stroke="${c.stoneDark}" stroke-width="2"/>
  </g>`;

  const grime = c.grime
    ? `<rect x="88" y="380" width="224" height="90" fill="url(#grime)"/>
       <path d="M120 150 Q124 210 118 260" stroke="rgba(80,55,30,.12)" stroke-width="6" fill="none"/>
       <path d="M284 150 Q280 190 286 240" stroke="rgba(80,55,30,.10)" stroke-width="5" fill="none"/>`
    : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="t d">
<title id="t">Portail de la médersa mérinide de Salé — ${v1341 ? 'restitution hypothétique en 1341' : "vue d'aujourd'hui"}</title>
<desc id="d">Illustration stylisée : façade en pierre ocre, arc polylobé, auvent en cèdre sculpté coiffé de tuiles vertes, marches.</desc>
<defs>
  ${sharedDefs(c)}
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.skyTop}"/><stop offset="1" stop-color="${c.skyBot}"/></linearGradient>
  <linearGradient id="grime" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="rgba(70,45,25,0)"/><stop offset="1" stop-color="rgba(70,45,25,.22)"/></linearGradient>
  <linearGradient id="doorGrad" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${c.doorLine}"/><stop offset=".5" stop-color="${c.door}"/><stop offset="1" stop-color="${c.doorLine}"/></linearGradient>
  <linearGradient id="shadeTop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="rgba(30,18,10,.45)"/><stop offset="1" stop-color="rgba(30,18,10,0)"/></linearGradient>
</defs>
<rect width="${W}" height="${H}" fill="url(#sky)"/>
<!-- mur blanchi à la chaux -->
<rect x="0" y="34" width="${W}" height="470" fill="${c.wall}"/>
<rect x="0" y="34" width="${W}" height="470" fill="url(#shadeTop)" opacity=".12"/>
<rect x="16" y="44" width="12" height="12" fill="#5B5248"/><rect x="372" y="44" width="12" height="12" fill="#5B5248"/>
<rect x="30" y="214" width="12" height="12" fill="#5B5248"/><rect x="356" y="226" width="12" height="12" fill="#5B5248"/>
<!-- massif du portail -->
<rect x="88" y="150" width="224" height="320" fill="${c.stone}"/>
<rect x="88" y="150" width="224" height="320" fill="url(#stone)"/>
<rect x="88" y="150" width="6" height="320" fill="${c.stoneDark}" opacity=".5"/>
<rect x="306" y="150" width="6" height="320" fill="${c.stoneDark}" opacity=".35"/>
<!-- AUVENT EN CÈDRE -->
<g id="auvent">
  <rect x="48" y="58" width="304" height="8" fill="${c.roofDark}"/>
  <path d="M56 66H344L356 86H44Z" fill="url(#tiles)"/>
  <rect x="44" y="84" width="312" height="14" fill="${c.cedar}"/>
  ${dentils}
  <rect x="58" y="98" width="284" height="18" fill="${c.cedarDark}"/>
  <path d="M58 107 l8 -6 8 6 8 -6 8 6 8 -6 8 6 8 -6 8 6 8 -6 8 6 8 -6 8 6 8 -6 8 6 8 -6 8 6 8 -6 8 6 8 -6 8 6 8 -6 8 6 8 -6 8 6 8 -6 8 6 8 -6 8 6 8 -6 8 6 8 -6 8 6 8 -6 8 6 8 -6"
        fill="none" stroke="${v1341 ? c.gold : c.cedarLight}" stroke-width="1.6"/>
  <rect x="64" y="116" width="272" height="44" fill="${c.cedarDark}"/>
  ${corbels}
  <rect x="62" y="156" width="276" height="8" fill="${c.cedar}"/>
  <!-- grandes consoles latérales -->
  <path d="M52 98H72V170Q62 186 52 170Z" fill="${c.cedar}" stroke="${c.cedarDark}"/>
  <path d="M328 98H348V170Q338 186 328 170Z" fill="${c.cedar}" stroke="${c.cedarDark}"/>
  <path d="M56 110H68M56 124H68M56 138H68M56 152H68M332 110H344M332 124H344M332 138H344M332 152H344" stroke="${v1341 ? c.gold : c.cedarLight}" stroke-width="1.4"/>
</g>
<!-- FRISE ÉPIGRAPHIQUE -->
<g id="frise">
  <rect x="104" y="172" width="192" height="24" fill="${c.kuficBg}" stroke="${c.stoneDark}" stroke-width="1.5"/>
  <rect x="108" y="174" width="184" height="20" fill="url(#kufic)"/>
</g>
<!-- ALFIZ + SEBKA -->
<rect x="112" y="204" width="176" height="262" fill="${c.stoneDark}"/>
<rect x="116" y="208" width="168" height="258" fill="url(#sebka)"/>
<path d="${archPath(g, 28, 466)}" fill="${c.stoneLight}" stroke="${c.stoneDark}" stroke-width="2"/>
<!-- ARC POLYLOBÉ -->
<g id="arc">
  <path d="${lobedPath(g, 14, 7, 3, 24)}" fill="${c.stone}" stroke="${c.stoneDark}" stroke-width="2"/>
  <path d="${archPath(g, 0, 466)}" fill="${c.stoneDark}"/>
  <path d="${archPath(g, -4, 466)}" fill="url(#doorGrad)"/>
  <path d="${archPath(g, -4, 466)}" fill="url(#studs)"/>
  <path d="M200 290V466" stroke="${c.doorLine}" stroke-width="3"/>
  <path d="M168 300V466M184 286V466M216 286V466M232 300V466" stroke="${c.doorLine}" stroke-width="1" opacity=".7"/>
  <circle cx="192" cy="380" r="3.4" fill="none" stroke="${c.stud}" stroke-width="1.6"/>
  <circle cx="208" cy="380" r="3.4" fill="none" stroke="${c.stud}" stroke-width="1.6"/>
</g>
${grime}
${niche}
<!-- marches -->
<rect x="78" y="466" width="244" height="18" fill="${c.step}"/>
<rect x="78" y="482" width="244" height="3" fill="${c.stepShade}"/>
<rect x="62" y="485" width="276" height="18" fill="${c.step}"/>
<rect x="62" y="501" width="276" height="3" fill="${c.stepShade}"/>
<rect x="40" y="504" width="320" height="18" fill="${c.step}"/>
<rect x="40" y="520" width="320" height="3" fill="${c.stepShade}"/>
<rect x="0" y="523" width="${W}" height="37" fill="${c.pave}"/>
<path d="M0 536H400M0 549H400M30 523V560M90 523V560M150 523V560M210 523V560M270 523V560M330 523V560M390 523V560" stroke="rgba(90,70,45,.18)"/>
</svg>`;
}

/* ---------- COUR ---------- */

function courtyard() {
  const c = {
    joint: 'rgba(110,70,35,.2)', sebkaBg: '#EADCC3', sebkaLine: '#B79A72', kufic: '#8D6E4A',
    roof: '#3F7B5C', roofDark: '#2B5A42', roofLight: '#7FAE93', stud: '#7A6A55',
    latticeBg: '#2A1C13', latticeLine: '#7A5A40',
  };
  const W = 400, H = 560;
  const colX = [30, 130, 270, 370];
  let columns = '';
  for (const x of colX) {
    columns += `
    <rect x="${x - 12}" y="318" width="24" height="20" fill="#E6D5B8" stroke="#B79A72"/>
    <rect x="${x - 10}" y="322" width="20" height="5" fill="url(#sebka)"/>
    <rect x="${x - 10}" y="338" width="20" height="170" fill="url(#zcol)"/>
    <rect x="${x - 10}" y="338" width="20" height="170" fill="url(#colShade)"/>
    <rect x="${x - 12}" y="500" width="24" height="8" fill="#D8C7A8"/>`;
  }
  const gl = archGeom(80, 338, 38, 10);
  const gc = archGeom(200, 338, 58, 12);
  const gr = archGeom(320, 338, 38, 10);

  let corbels = '';
  for (let i = 0; i < 20; i++) {
    const x = 12 + i * 19.8;
    corbels += `<path d="M${r1(x - 5)} 150H${r1(x + 5)}V160L${r1(x + 3)} 165V172Q${r1(x)} 180 ${r1(x - 3)} 172V165L${r1(x - 5)} 160Z" fill="#5A4433" stroke="#21160E"/>`;
  }
  let spindles = '';
  for (let x = 22; x < 380; x += 9) spindles += `<rect x="${x}" y="78" width="4" height="56" rx="2" fill="#6A4E38"/><circle cx="${x + 2}" cy="106" r="3" fill="#7C5C42"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="t d">
<title id="t">Cour de la médersa mérinide de Salé</title>
<desc id="d">Illustration stylisée : colonnes revêtues de zellige, arcs, plâtre ciselé, galerie en bois de cèdre et point d'eau au centre du sol en zellige.</desc>
<defs>
  ${sharedDefs(c)}
  <pattern id="zcol" width="10" height="10" patternUnits="userSpaceOnUse">
    <rect width="10" height="10" fill="#F1ECE0"/>
    <path d="M5 0L10 5L5 10L0 5Z" fill="#1F6E54"/>
    <path d="M5 2.5L7.5 5L5 7.5L2.5 5Z" fill="#1B1B1B"/>
  </pattern>
  <pattern id="zfloor" width="16" height="16" patternUnits="userSpaceOnUse">
    <rect width="16" height="16" fill="#EFE9DC"/>
    <rect width="8" height="8" fill="#1F6E54"/><rect x="8" y="8" width="8" height="8" fill="#1F6E54"/>
    <path d="M8 4L12 8L8 12L4 8Z" fill="#1D1D1D"/>
  </pattern>
  <pattern id="zdado" width="12" height="12" patternUnits="userSpaceOnUse">
    <rect width="12" height="12" fill="#233C36"/>
    <polygon points="${star8(6, 6, 5)}" fill="#3E7D69"/>
  </pattern>
  <linearGradient id="colShade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="rgba(0,0,0,.25)"/><stop offset=".4" stop-color="rgba(0,0,0,0)"/><stop offset="1" stop-color="rgba(0,0,0,.3)"/></linearGradient>
  <linearGradient id="deep" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1E1712"/><stop offset="1" stop-color="#3B2F25"/></linearGradient>
  <linearGradient id="skyC" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#BFD7E0"/><stop offset="1" stop-color="#E9F0EE"/></linearGradient>
  <radialGradient id="water" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#9FD0CC"/><stop offset="1" stop-color="#2F7F78"/></radialGradient>
</defs>
<rect width="${W}" height="${H}" fill="url(#skyC)"/>
<!-- toiture -->
<rect x="0" y="22" width="${W}" height="6" fill="${c.roofDark}"/>
<path d="M0 28H400V46H0Z" fill="url(#tiles)"/>
<!-- étage en bois de cèdre -->
<g id="cedre">
  <rect x="0" y="46" width="${W}" height="130" fill="#3A2A1F"/>
  <rect x="0" y="50" width="${W}" height="14" fill="#2A1D14"/>
  <path d="M0 57 l10 -5 10 5 10 -5 10 5 10 -5 10 5 10 -5 10 5 10 -5 10 5 10 -5 10 5 10 -5 10 5 10 -5 10 5 10 -5 10 5 10 -5 10 5 10 -5 10 5 10 -5 10 5 10 -5 10 5 10 -5 10 5 10 -5 10 5 10 -5 10 5 10 -5 10 5 10 -5 10 5 10 -5 10 5 10 -5" fill="none" stroke="#7A5A40" stroke-width="1.5"/>
  <rect x="14" y="72" width="372" height="68" fill="#1F150E"/>
  ${spindles}
  <rect x="14" y="72" width="372" height="5" fill="#4A3628"/><rect x="14" y="135" width="372" height="5" fill="#4A3628"/>
  <rect x="0" y="144" width="${W}" height="6" fill="#2A1D14"/>
  ${corbels}
</g>
<!-- niveau en plâtre ciselé -->
<g id="stuc">
  <rect x="0" y="176" width="${W}" height="162" fill="#E9DCC4"/>
  <rect x="0" y="180" width="${W}" height="16" fill="#DCC9A8"/>
  <rect x="0" y="182" width="${W}" height="12" fill="url(#kufic)" opacity=".8"/>
  <rect x="8" y="202" width="384" height="136" fill="url(#sebka)"/>
</g>
<!-- arcs -->
<rect x="0" y="338" width="${W}" height="170" fill="#E4D3B5"/>
<path d="${archPath(gl, 8, 508)}" fill="#E4D3B5" stroke="#B79A72" stroke-width="1.5"/>
<path d="${archPath(gr, 8, 508)}" fill="#E4D3B5" stroke="#B79A72" stroke-width="1.5"/>
<path d="${archPath(gc, 12, 508)}" fill="#E4D3B5" stroke="#B79A72" stroke-width="1.5"/>
<path d="${lobedPath(gc, 6, 6, 2, 16)}" fill="#E9DCC4" stroke="#B79A72" stroke-width="1.5"/>
<path d="${archPath(gl, 0, 508)}" fill="url(#deep)"/>
<path d="${archPath(gr, 0, 508)}" fill="url(#deep)"/>
<path d="${archPath(gc, 0, 508)}" fill="url(#deep)"/>
<rect x="42" y="452" width="76" height="56" fill="url(#zdado)" opacity=".85"/>
<rect x="282" y="452" width="76" height="56" fill="url(#zdado)" opacity=".85"/>
<rect x="142" y="452" width="116" height="56" fill="url(#zdado)" opacity=".85"/>
<path d="${archPath(archGeom(200, 410, 20, 6), 0, 508)}" fill="#120D09" stroke="#6E5236" stroke-width="2"/>
<g id="colonnes">${columns}</g>
<!-- sol en zellige + point d'eau -->
<rect x="0" y="508" width="${W}" height="52" fill="url(#zfloor)"/>
<rect x="0" y="508" width="${W}" height="4" fill="#C9B697"/>
<g id="vasque">
  <ellipse cx="200" cy="536" rx="46" ry="16" fill="#E8DFCC" stroke="#1F6E54" stroke-width="3"/>
  <ellipse cx="200" cy="536" rx="34" ry="11" fill="#1F6E54"/>
  <ellipse cx="200" cy="536" rx="24" ry="7.5" fill="url(#water)"/>
  <ellipse cx="200" cy="535" rx="4" ry="2" fill="#E8F4F1"/>
</g>
</svg>`;
}

/* ---------- TERRASSE / PANORAMA ---------- */

function panorama() {
  const W = 400, H = 560;
  let houses = '';
  let seed = 7;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  for (let row = 0; row < 5; row++) {
    const y0 = 318 + row * 30;
    for (let x = -10; x < 410; ) {
      const w = 26 + Math.round(rnd() * 34);
      const h = 22 + Math.round(rnd() * 26);
      const tone = ['#F4EFE6', '#EDE5D6', '#E6DCCB', '#F8F4EC'][Math.floor(rnd() * 4)];
      houses += `<rect x="${x}" y="${y0 - h + 20}" width="${w}" height="${h + 30}" fill="${tone}" stroke="#D3C7B3" stroke-width=".8"/>`;
      if (rnd() > 0.45) houses += `<rect x="${x + 6}" y="${y0 - h + 30}" width="5" height="7" fill="#6D6156"/>`;
      if (rnd() > 0.7) houses += `<rect x="${x + w - 12}" y="${y0 - h + 14}" width="8" height="6" fill="#E0D5C2"/>`;
      x += w;
    }
  }
  let merlons = '';
  for (let x = 0; x < 400; x += 40) {
    merlons += `<path d="M${x} 486H${x + 26}V474H${x + 20}V466H${x + 6}V474H${x}Z" fill="#E7D2AE" stroke="#BFA176"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="t d">
<title id="t">Vue depuis la terrasse de la médersa</title>
<desc id="d">Illustration stylisée : toits blancs de Salé, minaret de la Grande Mosquée, fleuve Bou Regreg et rive de Rabat au coucher du soleil.</desc>
<defs>
  <linearGradient id="dusk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E9B887"/><stop offset=".45" stop-color="#F5DDBA"/><stop offset="1" stop-color="#FBEFDA"/></linearGradient>
  <linearGradient id="river" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9DBFC0"/><stop offset="1" stop-color="#6E9EA3"/></linearGradient>
  <radialGradient id="sun" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FFF4DC"/><stop offset="1" stop-color="rgba(255,244,220,0)"/></radialGradient>
</defs>
<rect width="${W}" height="${H}" fill="url(#dusk)"/>
<circle cx="250" cy="200" r="70" fill="url(#sun)"/>
<circle cx="250" cy="200" r="16" fill="#FFF1D2"/>
<!-- océan -->
<path d="M0 236H120L150 262H0Z" fill="#A9C3C6"/>
<!-- rive de Rabat -->
<g id="rabat">
  <path d="M110 262L120 244H400V272H110Z" fill="#CDBBA6"/>
  <path d="M130 250h10v-8h6v8h10v-8h6v8h10v-8h6v8h10v-8h6v8h10v-8h6v8h8V262H130Z" fill="#BFA68A"/>
  <rect x="200" y="236" width="40" height="12" fill="#D5C4AE"/><rect x="250" y="240" width="30" height="10" fill="#D8C8B3"/>
  <rect x="330" y="232" width="50" height="16" fill="#D2C1AA"/>
  <rect x="288" y="166" width="24" height="84" fill="#C7A57B"/>
  <rect x="288" y="166" width="24" height="84" fill="none" stroke="#A88559"/>
  <rect x="294" y="182" width="5" height="12" fill="#9C7A50"/><rect x="301" y="182" width="5" height="12" fill="#9C7A50"/>
  <rect x="296" y="206" width="8" height="14" fill="#9C7A50"/>
</g>
<!-- Bou Regreg -->
<g id="regreg">
  <path d="M0 262H400V304H0Z" fill="url(#river)"/>
  <path d="M30 276H90M140 286H230M260 274H330M60 296H120M300 294H380" stroke="#D6E7E6" stroke-width="2" stroke-linecap="round" opacity=".8"/>
  <path d="M176 280h26l-4 6h-18Z" fill="#7A4B2E"/><path d="M189 280V266l8 12Z" fill="#F4EAD7"/>
</g>
<!-- toits de Salé -->
<g>${houses}</g>
<!-- minaret de la Grande Mosquée -->
<g id="minaret">
  <rect x="68" y="222" width="30" height="130" fill="#E9DFCF" stroke="#C7B79E"/>
  <rect x="72" y="236" width="22" height="30" fill="url(#mSebka)"/>
  <path d="M72 236h22v30h-22z" fill="none" stroke="#B9A27F"/>
  <rect x="78" y="282" width="10" height="16" rx="5" fill="#8C7B66"/>
  <path d="M66 222h34v-6h-4v-4h-6v4h-6v-4h-6v4h-6v-4h-6v4h-4Z" fill="#E9DFCF" stroke="#C7B79E"/>
  <rect x="76" y="196" width="14" height="16" fill="#E9DFCF" stroke="#C7B79E"/>
  <path d="M74 196h18l-9 -10Z" fill="#2E7A57"/>
  <circle cx="83" cy="182" r="2" fill="#C99A3B"/>
</g>
<!-- parapet de la terrasse -->
<rect x="0" y="486" width="${W}" height="74" fill="#E2CBA4"/>
<rect x="0" y="486" width="${W}" height="6" fill="#CDB086"/>
${merlons}
<path d="M0 520H400M0 545H400" stroke="rgba(120,90,50,.18)"/>
<defs><pattern id="mSebka" width="8" height="10" patternUnits="userSpaceOnUse"><path d="M4 0.5C6 3 7.5 4 7.5 5C7.5 6 6 7 4 9.5C2 7 .5 6 .5 5C.5 4 2 3 4 .5Z" fill="none" stroke="#B9A27F"/></pattern></defs>
</svg>`;
}

/* ---------- ICÔNE ---------- */

function icon(maskable = false) {
  const pad = maskable ? 0 : 0;
  const g = archGeom(256, 300, 104, 34);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<rect x="${pad}" y="${pad}" width="${512 - 2 * pad}" height="${512 - 2 * pad}" rx="${maskable ? 0 : 112}" fill="#2A1D14"/>
<path d="${archPath(g, 26, 430)}" fill="#C99A3B"/>
<path d="${archPath(g, 0, 430)}" fill="#1F6E54"/>
<polygon points="${star8(256, 300, 64)}" fill="#F3E8D4"/>
<polygon points="${star8(256, 300, 30)}" fill="#C99A3B"/>
</svg>`;
}

const files = {
  'portail-aujourdhui.svg': portal('today'),
  'portail-1341.svg': portal('1341'),
  'cour.svg': courtyard(),
  'terrasse.svg': panorama(),
  'icon.svg': icon(false),
  'icon-maskable.svg': icon(true),
};
for (const [name, svg] of Object.entries(files)) {
  fs.writeFileSync(path.join(OUT, name), svg.replace(/\n\s*\n/g, '\n'));
  console.log('écrit', path.join('assets/img', name));
}
