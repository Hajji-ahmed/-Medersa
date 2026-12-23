/*
 * Talib 1341 — personnages réalistes du jeu.
 *
 * Chaque personnage est fabriqué hors ligne (tools/personnages) : visage imaginaire composé à partir des données
 * libres de MakeHuman (CC0), peau tirée de photographies, barbe en mèches, vêtements coupés à plat puis tombés sur
 * le corps par simulation. Ici, on lit ces fichiers, on règle les matières (peau, œil, poil, laine) et on anime :
 * respiration, regard, clignement, bouche au rythme de la voix, gestes.
 *
 * Mètres ; le visage regarde vers +z.
 */
(function () {
  'use strict';

  var T = window.TALIB = window.TALIB || {}, THREE = window.THREE;
  if (!THREE) return;

  /* ---------- lecture des fichiers ---------- */

  // Décompression gzip pour les navigateurs qui ne savent pas la faire eux-mêmes
  function degonfler(e) {
    var p = 10, f = e[3], n = e.length, bb = 0, bn = 0, op = 0, s = new Uint8Array((e[n - 4] | e[n - 3] << 8 | e[n - 2] << 16 | e[n - 1] << 24) >>> 0), fin, type, i, k, l, d, L, H, D;
    if (f & 4) p += 2 + (e[p] | e[p + 1] << 8); if (f & 8) while (e[p++]); if (f & 16) while (e[p++]); if (f & 2) p += 2;
    function bits(k) { while (bn < k) { bb |= e[p++] << bn; bn += 8; } var v = bb & (1 << k) - 1; bb >>>= k; bn -= k; return v; }
    function codes(l) { var c = new Uint16Array(16), o = new Uint16Array(16), t = new Uint16Array(l.length), i; for (i = 0; i < l.length; i++) c[l[i]]++; c[0] = 0; for (i = 1; i < 16; i++) o[i] = o[i - 1] + c[i - 1]; for (i = 0; i < l.length; i++) if (l[i]) t[o[l[i]]++] = i; return [c, t]; }
    function lettre(t) { var code = 0, un = 0, j = 0, q, c; for (q = 1; q < 16; q++) { code |= bits(1); c = t[0][q]; if (code - c < un) return t[1][j + code - un]; j += c; un = un + c << 1; code <<= 1; } throw new Error('gzip'); }
    var LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LX = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
    do {
      fin = bits(1); type = bits(2);
      if (!type) { bb = bn = 0; l = e[p] | e[p + 1] << 8; p += 4; s.set(e.subarray(p, p + l), op); op += l; p += l; continue; }
      if (type === 1) { L = new Uint8Array(288); for (i = 0; i < 288; i++) L[i] = i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8; H = codes(L); D = codes(new Uint8Array(30).fill(5)); }
      else {
        var hl = bits(5) + 257, hd = bits(5) + 1, hc = bits(4) + 4, o = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]; L = new Uint8Array(19); for (i = 0; i < hc; i++) L[o[i]] = bits(3); H = codes(L); L = new Uint8Array(hl + hd);
        for (i = 0; i < hl + hd;) { k = lettre(H); if (k < 16) { L[i++] = k; continue; } d = k === 16 ? L[i - 1] : 0; l = k === 16 ? 3 + bits(2) : k === 17 ? 3 + bits(3) : 11 + bits(7); while (l--) L[i++] = d; }
        H = codes(L.subarray(0, hl)); D = codes(L.subarray(hl));
      }
      while ((k = lettre(H)) !== 256) {
        if (k < 256) { s[op++] = k; continue; }
        k -= 257; l = LB[k] + bits(LX[k]); k = lettre(D); i = k < 4 ? 0 : (k >> 1) - 1; d = k < 4 ? k + 1 : (2 + (k & 1) << i) + 1; d += i > 8 ? bits(8) | bits(i - 8) << 8 : bits(i); while (l--) { s[op] = s[op - d]; op++; }
      }
    } while (!fin);
    return s.buffer;
  }
  function telecharger(url) { return fetch(url).then(function (r) { if (!r.ok) throw new Error(r.status + ' ' + url); return r.arrayBuffer(); }); }
  function lire(b) {
    var u = new Uint8Array(b); if (u[0] !== 0x1f || u[1] !== 0x8b) return b;   // certains serveurs décompressent eux-mêmes
    return typeof DecompressionStream === 'undefined' ? degonfler(u) : new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }
  // Fichier « GEN2 » : tableaux rangés composante par composante, en différences, octets faibles puis forts.
  function decoder(buf) {
    var v = new DataView(buf), n = v.getUint32(4, true), I = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, n))), base = 8 + n;
    function tab(d, comp) {
      var w = d.t === 'u16' ? 2 : 1, m = d.n / comp, b = new Uint8Array(buf, base + d.o, d.n * w), r = new (d.t === 'i8' ? Int8Array : w === 2 ? Uint16Array : Uint8Array)(d.n), zig = d.d || d.t === 'i8', c, i, s, q, k;
      for (c = 0; c < comp; c++) for (s = 0, k = c * m * w, i = 0; i < m; i++) { q = w === 2 ? b[k + i] | b[k + m + i] << 8 : b[k + i]; if (zig) q = q >> 1 ^ -(q & 1); r[i * comp + c] = s = d.d ? s + q : q; }
      return r;
    }
    function reel(d, comp, b, e, max) { var a = tab(d, comp), r = new Float32Array(a.length), i; for (i = 0; i < a.length; i++) r[i] = b[i % comp] + a[i] / max * e[i % comp]; return r; }
    function octets(d, comp, max) { var a = tab(d, comp), i; if (max !== 255) for (i = 0; i < a.length; i++) a[i] = a[i] * 255 / max; return a; }
    I.mailles.forEach(function (m) {
      var g = new THREE.BufferGeometry(), N = tab(m.N, 2), nf = new Float32Array(m.s * 3), F = tab(m.F, 1), i, h, x, y, z, l;
      for (i = 0; i < m.s; i++) {   // normales pliées en deux nombres
        x = N[i * 2] / m.nm * 2 - 1; y = N[i * 2 + 1] / m.nm * 2 - 1; z = 1 - Math.abs(x) - Math.abs(y);
        if (z < 0) { l = x; x = (1 - Math.abs(y)) * (l < 0 ? -1 : 1); y = (1 - Math.abs(l)) * (y < 0 ? -1 : 1); }
        l = 1 / Math.sqrt(x * x + y * y + z * z); nf[i * 3] = x * l; nf[i * 3 + 1] = y * l; nf[i * 3 + 2] = z * l;
      }
      for (h = 0, i = 0; i < F.length; i++) { F[i] = h - F[i]; if (F[i] === h) h++; }
      g.setAttribute('position', new THREE.BufferAttribute(reel(m.P, 3, m.pb, m.pe, m.pm), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nf, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(reel(m.U, 2, m.ub, m.ue, m.um), 2));
      g.setAttribute('skinIndex', new THREE.BufferAttribute(tab(m.I, 4), 4));
      g.setAttribute('skinWeight', new THREE.BufferAttribute(tab(m.W, 4), 4, true));
      g.setAttribute('jourG', new THREE.BufferAttribute(m.A ? octets(m.A, 1, 63) : new Uint8Array(m.s).fill(255), 1, true));
      if (m.C) g.setAttribute('teinte', new THREE.BufferAttribute(octets(m.C, 3, m.cm), 3, true));
      g.setIndex(new THREE.BufferAttribute(F, 1));
      m.formes = [];
      if (m.D) {
        g.morphAttributes.position = []; g.morphTargetsRelative = true;
        Object.keys(m.D).forEach(function (k) { var d = m.D[k], a = tab(d, 3), r = new Float32Array(a.length); for (i = 0; i < r.length; i++) r[i] = a[i] * d.k; g.morphAttributes.position.push(new THREE.BufferAttribute(r, 3)); m.formes.push(k); });
      }
      m.geo = g; delete m.P; delete m.N; delete m.U; delete m.D; delete m.F; delete m.I; delete m.W; delete m.A; delete m.C;
    });
    return I;
  }

  /* ---------- matières ---------- */

  // Sol en pente (la rue) : les pieds, le bas de la robe et le bout du bâton suivent le sol ; rien ne change au-dessus du genou.
  var PENTE = 'transformed.y += dot( uPente, transformed.xz ) * ( 1.0 - smoothstep( 0.10, 0.50, transformed.y ) );';
  function matOmbre(pente) {
    var m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    m.onBeforeCompile = function (s) { s.uniforms.uPente = pente; s.vertexShader = coudre(s.vertexShader, [['#include <common>', '#include <common>\nuniform vec2 uPente;'], ['#include <begin_vertex>', '#include <begin_vertex>\n' + PENTE]]); };
    return m;
  }
  // Lumière du jour masquée par le corps lui-même (sous le turban, dans les plis) : calculée d'avance, par sommet.
  var JOUR_V = ['#include <common>', '#include <common>\nattribute float jourG; uniform vec2 uPente;\nvarying float vJour;'], JOUR_V2 = ['#include <begin_vertex>', '#include <begin_vertex>\nvJour = jourG; ' + PENTE];
  var JOUR_F = '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= mix(vec3(1.0), pow(vec3(vJour), uJour), 1.0);\nreflectedLight.indirectSpecular *= vJour * vJour;';
  // uCiel : part gardée de la lumière hémisphérique du lieu, quand la lumière captée sur place la contient déjà
  var CIEL = ['#include <lights_fragment_maps>', 'irradiance *= uCiel;\n#include <lights_fragment_maps>'];
  function coudre(s, L) { L.forEach(function (r) { if (s.indexOf(r[0]) < 0) throw new Error('matière : ' + r[0]); s = s.replace(r[0], r[1]); }); return s; }

  // Peau : la lumière diffuse un peu sous la surface (bord de l'ombre adouci et rougi), deux reflets, pores.
  var PEAU_LUM = [
    'void RE_Direct_Peau( const in IncidentLight directLight, const in GeometricContext geometry, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {',
    '  float d = dot( geometry.normal, directLight.direction );',
    '  vec3 w = vec3( 0.34, 0.14, 0.08 ), nl = clamp( ( vec3( d ) + w ) / ( 1.0 + w ), 0.0, 1.0 ); nl = nl * nl * ( 3.0 - 2.0 * nl ) * 0.5 + nl * 0.5;',
    '  vec3 irr = saturate( d ) * directLight.color;',
    '  reflectedLight.directSpecular += irr * ( 0.8 * BRDF_GGX( directLight.direction, geometry.viewDir, geometry.normal, material.specularColor, material.specularF90, material.roughness ) + 0.2 * BRDF_GGX( directLight.direction, geometry.viewDir, geometry.normal, material.specularColor, material.specularF90, material.roughness * 0.55 ) );',
    '  reflectedLight.directDiffuse += nl * directLight.color * BRDF_Lambert( material.diffuseColor );',
    '}',
    '#undef RE_Direct',
    '#define RE_Direct RE_Direct_Peau',
  ].join('\n');
  function matPeau(o) {
    var m = new THREE.MeshStandardMaterial({ map: o.peau, normalMap: o.relief, roughness: 0.6, metalness: 0 }); m.normalScale.set(1, 1);
    m.userData.ciel = { value: 1 }; m.onBeforeCompile = function (s) {
      s.uniforms.uCiel = m.userData.ciel; s.uniforms.uPente = m.userData.pente; s.uniforms.uJour = { value: new THREE.Vector3(0.75, 1, 1.1) };
      s.vertexShader = coudre(s.vertexShader, [JOUR_V, JOUR_V2, ['#include <shadowmap_vertex>', THREE.ShaderChunk.shadowmap_vertex.replace(/shadowNormalBias/g, 'shadowNormalBias * 0.0 + 0.012')]]);
      s.fragmentShader = coudre(s.fragmentShader, [['#include <common>', '#include <common>\nuniform vec3 uJour; uniform float uCiel;\nvarying float vJour;'], ['#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>\n' + PEAU_LUM], CIEL, ['#include <aomap_fragment>', JOUR_F]]);
    };
    return m;
  }
  // Œil : iris en retrait sous la cornée, bord sombre, reflet du ciel même dans la pénombre.
  function matOeil(o) {
    var m = new THREE.MeshStandardMaterial({ map: o.oeil, roughness: 0.12, metalness: 0 });
    m.userData.ciel = { value: 1 }; m.onBeforeCompile = function (s) {
      s.uniforms.uCiel = m.userData.ciel; s.uniforms.uPente = m.userData.pente; s.uniforms.uJour = { value: new THREE.Vector3(1.2, 1.25, 1.3) }; s.uniforms.uIris = o.iris;
      s.vertexShader = coudre(s.vertexShader, [JOUR_V, JOUR_V2]);
      s.fragmentShader = coudre(s.fragmentShader, [
        ['#include <common>', '#include <common>\nuniform vec3 uJour, uIris; uniform float uCiel;\nvarying float vJour;'],
        ['#include <map_fragment>', [
          'vec2 eC = vUv - 0.5; vec3 eV = normalize( vViewPosition ), eN = normalize( vNormal ); vec3 eP = eV - eN * dot( eV, eN );',
          'vec3 dx1 = dFdx( - vViewPosition ), dy1 = dFdy( - vViewPosition ); vec2 ux = dFdx( vUv ), uy = dFdy( vUv ); float dt = ux.x * uy.y - ux.y * uy.x; vec3 tU = ( dx1 * uy.y - dy1 * ux.y ) / dt, tV = ( dy1 * ux.x - dx1 * uy.x ) / dt;',
          'float eR = length( eC ), dansIris = smoothstep( 0.215, 0.19, eR ); vec2 dec = vec2( dot( eP, normalize( tU ) ), dot( eP, normalize( tV ) ) ) * 0.045 * dansIris;',
          'vec4 sampledDiffuseColor = texture2D( map, vUv - dec ); float iR = length( eC - dec );',
          'sampledDiffuseColor.rgb = mix( sampledDiffuseColor.rgb * vec3( 0.86, 0.83, 0.79 ), mix( vec3( dot( sampledDiffuseColor.rgb, vec3( 0.4, 0.45, 0.15 ) ) ), sampledDiffuseColor.rgb, 0.35 ) * uIris, smoothstep( 0.212, 0.198, iR ) );',
          'sampledDiffuseColor.rgb *= 1.0 - 0.55 * smoothstep( 0.03, 0.0, abs( iR - 0.206 ) );',
          'diffuseColor *= sampledDiffuseColor;'].join('\n')],
        CIEL, ['#include <aomap_fragment>', JOUR_F],
        ['#include <output_fragment>', [
          'vec3 eW = inverseTransformDirection( reflect( - eV, normalize( mix( eN, normal, 0.5 ) ) ), viewMatrix ); float fen = smoothstep( 0.955, 0.975, dot( eW, normalize( vec3( 0.35, 0.72, 0.6 ) ) ) ) + 0.35 * smoothstep( 0.93, 0.96, dot( eW, normalize( vec3( -0.5, 0.45, 0.74 ) ) ) );',
          'outgoingLight += fen * 0.55 * clamp( dot( reflectedLight.indirectDiffuse + reflectedLight.directDiffuse, vec3( 1.0 ) ) * 1.6, 0.05, 1.0 ) * smoothstep( 0.1, 0.5, vJour );',
          '#include <output_fragment>'].join('\n')]]);
    };
    return m;
  }
  // Poil : mèches découpées, éclat le long du brin.
  function matPoil(o, doux) {
    var m = new THREE.MeshStandardMaterial({ map: o.poils, roughness: 0.62, metalness: 0, side: THREE.DoubleSide, alphaTest: doux ? 0 : 0.5, transparent: doux, depthWrite: !doux });
    m.customProgramCacheKey = function () { return 'poil' + (doux ? 1 : 0); };
    m.userData.ciel = { value: 1 }; m.onBeforeCompile = function (s) {
      s.uniforms.uCiel = m.userData.ciel; s.uniforms.uPente = m.userData.pente; s.uniforms.uJour = { value: new THREE.Vector3(1, 1, 1) };
      s.vertexShader = coudre(s.vertexShader, [JOUR_V, JOUR_V2, ['#include <common>', 'attribute vec3 teinte;\nvarying vec3 vTeinte;\n#include <common>'], ['#include <begin_vertex>', 'vTeinte = teinte;\n#include <begin_vertex>']]);
      s.fragmentShader = coudre(s.fragmentShader, [
        ['#include <common>', '#include <common>\nuniform vec3 uJour; uniform float uCiel;\nvarying float vJour;\nvarying vec3 vTeinte;'],
        ['#include <map_fragment>', 'vec4 sampledDiffuseColor = texture2D( map, vUv ); diffuseColor.rgb = vTeinte * vTeinte * ( 0.45 + 0.9 * sampledDiffuseColor.r ); float pas = max( fwidth( vUv.x ) * 1024.0, 1.0 ); diffuseColor.a = clamp( sampledDiffuseColor.a * ( 1.0 + 0.10 * log2( pas ) ), 0.0, 1.0 );'],
        ['#include <alphatest_fragment>', doux ? 'if ( diffuseColor.a < 0.03 ) discard;' : 'if ( diffuseColor.a < 0.6 ) discard; diffuseColor.a = 1.0;'],
        ['#include <normal_fragment_begin>', 'vec3 normal = normalize( vNormal ); vec3 geometryNormal = normal; float faceDirection = 1.0;'],
        CIEL, ['#include <aomap_fragment>', JOUR_F]]);
    };
    return m;
  }
  // Étoffes : trame tissée, éclat du fil, fibres qui accrochent la lumière sur les bords ; raies de la djellaba dans le sens du tissage.
  // Couleur écrite « #rrggbb » → valeur linéaire, que three convertisse déjà de lui-même (monde3d.js) ou non
  function couleur(h) { var c = new THREE.Color(h), G = THREE.ColorManagement; return G && G.legacyMode === false ? c : c.convertSRGBToLinear(); }
  function matEtoffe(o, m0) {
    var laine = m0.mat === 'laine', m = new THREE.MeshStandardMaterial({ color: couleur(m0.couleur), normalMap: o.trame, roughness: 0.95, metalness: 0, side: THREE.DoubleSide }), R = m0.raies, M = m0.manche || [0, 0, 0, 9], K = m0.plis;
    m.normalScale.set(laine ? 0.9 : 0.6, laine ? 0.9 : 0.6);
    m.userData.ciel = { value: 1 }; m.onBeforeCompile = function (s) {
      s.uniforms.uCiel = m.userData.ciel; s.uniforms.uPente = m.userData.pente; s.uniforms.uJour = { value: new THREE.Vector3(1, 1, 1) }; s.uniforms.uEch = { value: laine ? 15.6 : 34 }; s.uniforms.uDuvet = { value: laine ? 0.6 : 0.25 }; s.uniforms.uManche = { value: new THREE.Vector4(M[0], M[1], M[2], M[3]) };
      if (R) { s.uniforms.uRaies = { value: raies(R) }; s.uniforms.uPas = { value: R.pas }; }
      if (K) { s.uniforms.uPlis = { value: o.plis }; s.uniforms.uPlisE = { value: new THREE.Vector2(K[0], K[1]) }; }
      s.vertexShader = coudre(s.vertexShader, [JOUR_V, JOUR_V2]);
      s.fragmentShader = coudre(s.fragmentShader, [
        ['#include <common>', '#include <common>\nuniform vec3 uJour; uniform float uCiel; uniform float uEch, uDuvet; uniform vec4 uManche;' + (K ? ' uniform sampler2D uPlis; uniform vec2 uPlisE;' : '') + (R ? ' uniform sampler2D uRaies; uniform float uPas;' : '') + '\nvarying float vJour;'],
        ['#include <map_fragment>', [
          'vec2 tU = vUv; if ( uv_manche( vUv ) ) { float co = cos( uManche.z ), si = sin( uManche.z ); vec2 q = vec2( abs( vUv.x ), vUv.y ) - uManche.xy; tU = vec2( q.x * si + q.y * co, q.x * co - q.y * si ); }',
          'vec3 trame = texture2D( normalMap, tU * uEch ).xyz; float fil = trame.z * 0.62 + 0.38 * texture2D( normalMap, tU * uEch * 0.083 + 0.37 ).z;',
          'diffuseColor.rgb *= 0.35 + 0.82 * fil;', R ? 'vec4 raie = texture2D( uRaies, vec2( tU.x / uPas + 0.5, 0.5 ) ); raie = mix( raie, texture2D( uRaies, vec2( 0.5 ), 12.0 ), smoothstep( 0.2, 0.5, fwidth( tU.x ) / uPas ) ); diffuseColor.rgb = mix( diffuseColor.rgb, raie.rgb * ( 0.35 + 0.82 * fil ), raie.a );' : '', K ? 'vec3 plis = texture2D( uPlis, vUv * uPlisE ).xyz; diffuseColor.rgb *= 0.55 + 0.45 * plis.z;' : ''].join('\n')],
        ['void main() {', 'bool uv_manche( vec2 u ) { return u.y < 2.0 && abs( u.x ) > uManche.w; }\nvoid main() {'],
        ['#include <normal_fragment_maps>', 'vec3 mapN = vec3( trame.xy * 2.0 - 1.0, 1.0 ); mapN.xy *= normalScale * ( 1.0 - smoothstep( 0.12, 0.6, fwidth( tU.x ) * uEch * 32.0 ) ); ' + (K ? 'mapN.xy += ( plis.xy * 2.0 - 1.0 ) * 1.15; ' : '') + 'normal = perturbNormal2Arb( - vViewPosition, normal, normalize( mapN ), faceDirection );'],
        CIEL, ['#include <aomap_fragment>', 'float creux = ( gl_FrontFacing ? 0.04 + 0.96 * vJour : 0.2 + 0.55 * vJour )' + (K ? ' * plis.z' : '') + ';\n' + JOUR_F.replace(/vJour/g, 'creux').replace('#include <aomap_fragment>', '#include <aomap_fragment>\nif ( !gl_FrontFacing ) reflectedLight.directDiffuse *= 0.6;')],
        ['#include <output_fragment>', 'float duv = pow( 1.0 - saturate( dot( geometryNormal, normalize( vViewPosition ) ) ), 3.0 ); outgoingLight += duv * uDuvet * ( reflectedLight.indirectDiffuse + reflectedLight.directDiffuse );\n#include <output_fragment>']]);
    };
    m.customProgramCacheKey = function () { return 'etoffe' + (R ? 1 : 0) + (K ? 1 : 0); };
    return m;
  }
  // Raies : [[début, fin, couleur, force], …] en fraction du motif
  function raies(R) {
    if (R.tex) return R.tex;
    var c = document.createElement('canvas'), g, t; c.width = 512; c.height = 1; g = c.getContext('2d');
    R.bandes.forEach(function (b) { g.globalAlpha = b[3] === undefined ? 1 : b[3]; g.fillStyle = b[2]; g.fillRect(b[0] * 512, 0, (b[1] - b[0]) * 512, 1); });
    t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return R.tex = t;
  }
  // Cuir, papier, bois, galon : couleur par sommet, et les écrits de la planchette et du livre ; laiton et fer à part.
  function matDivers(o, metal) {
    var m = new THREE.MeshStandardMaterial({ map: o.ecrits, roughness: metal ? 0.42 : 0.72, metalness: metal ? 0.75 : 0, side: THREE.DoubleSide });
    m.userData.ciel = { value: 1 }; m.onBeforeCompile = function (s) {
      s.uniforms.uCiel = m.userData.ciel; s.uniforms.uPente = m.userData.pente; s.uniforms.uJour = { value: new THREE.Vector3(1, 1, 1) };
      s.vertexShader = coudre(s.vertexShader, [JOUR_V, JOUR_V2, ['#include <common>', 'attribute vec3 teinte;\nvarying vec3 vTeinte;\n#include <common>'], ['#include <begin_vertex>', 'vTeinte = teinte;\n#include <begin_vertex>']]);
      s.fragmentShader = coudre(s.fragmentShader, [['#include <common>', '#include <common>\nuniform vec3 uJour; uniform float uCiel;\nvarying float vJour;\nvarying vec3 vTeinte;'], ['#include <map_fragment>', 'diffuseColor.rgb = vTeinte * vTeinte * texture2D( map, vUv ).rgb;'], CIEL, ['#include <aomap_fragment>', JOUR_F]]);
    };
    return m;
  }

  /* ---------- vie : respiration, regard, paupières, lèvres, gestes ---------- */

  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }
  function hasard(a, b) { return a + Math.random() * (b - a); }
  // Ressort amorti : un mouvement qui part et s'arrête en douceur
  function ressort(s, but, w, dt) { s.v += (w * w * (but - s.x) - 2 * w * s.v) * dt; s.x += s.v * dt; return s.x; }

  // Ce que chacun fait quand personne ne l'occupe. part : temps passé les yeux sur son ouvrage (livre, planche, outil) ;
  // main : main libre pour parler, et sa levée ; droit : le buste ne tourne pas (bâton planté au sol) ; sourire habituel.
  var MOEURS = {
    nour: { main: 'l', levee: 1.05, sourire: 0.28 }, gardien: { main: 'l', levee: 0.85, droit: true, sourire: 0.05 }, marchand: { main: 'r', levee: 0, sourire: 0.4 },
    maalem: { main: 'l', levee: 0, part: 0.55, ouvrage: 'l', sourire: 0.15 }, nadhir: { sourire: 0.08 }, muwaqqit: { main: 'r', levee: 0, part: 0.4, ouvrage: 'l', sourire: 0.12 },
    maitre: { part: 0.92, lit: 0.055, sourire: 0.2 }, eleve1: { part: 0.9, lit: 0.045, ecrit: true, sourire: 0.12 }, eleve2: { part: 0.85, lit: 0.045, sourire: 0.12 }, eleve3: { part: 0.8, lit: 0.045, sourire: 0.18 },
  };

  // Lèvres : chaque lettre donne une forme de bouche et une durée (en lettres). Une approximation, sans analyse du son,
  // qui suffit pour que la bouche suive le texte : [a, o, i, fermée, durée].
  var LEVRES = [
    [/[aàâæاأإآىعحهةء]/, [0.62, 0, 0, 0, 1.3]], [/[eéèêë]/, [0.32, 0, 0.22, 0, 1.1]], [/[iyîïيئ]/, [0.1, 0, 0.55, 0, 1.2]], [/[oôœ]/, [0.26, 0.6, 0, 0, 1.3]], [/[uùûüwوؤ]/, [0.06, 0.85, 0, 0, 1.2]],
    [/[mbpمب]/, [0, 0, 0, 1, 0.9]], [/[fvف]/, [0.05, 0, 0.12, 0.5, 0.9]], [/[rkgqhjrخغقك]/, [0.22, 0.08, 0, 0, 0.8]], [/[شجj]/, [0.12, 0.32, 0, 0, 0.9]], [/[\u0600-\u06ff]/, [0.3, 0, 0.12, 0, 1.1]],
    [/[a-z]/, [0.14, 0, 0.2, 0, 0.8]], [/[0-9]/, [0.42, 0.1, 0.1, 0, 4]], [/[,;:،؛—–]/, [0, 0, 0, 0.25, 3]], [/[.!?…؟]/, [0, 0, 0, 0.25, 6]], [/./, [0.05, 0, 0, 0, 0.4]],
  ];
  function articuler(texte) {
    var P = [], t = 0, i, c, q, k;
    for (i = 0; i < texte.length; i++) {
      c = texte[i].toLowerCase(); q = null; if (/[\u064b-\u0652\u0300-\u036f]/.test(c)) { P.push([t, P.length ? P[P.length - 1][1] : [0, 0, 0, 0]]); continue; }
      if (c === 'o' && /[uù]/.test(texte[i + 1] || '') || c === 'u' && /o/i.test(texte[i - 1] || '')) q = [0.06, 0.85, 0, 0, 0.8]; else if (c === 'a' && texte[i + 1] === 'u') q = [0.24, 0.6, 0, 0, 0.8];
      for (k = 0; !q; k++) if (LEVRES[k][0].test(c)) q = LEVRES[k][1];
      P.push([t, q]); t += q[4];
    }
    P.fin = t; return P;
  }

  var qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), qC = new THREE.Quaternion(), qD = new THREE.Quaternion(), qI = new THREE.Quaternion(), eA = new THREE.Euler(0, 0, 0, 'YXZ'), vA = new THREE.Vector3(), vB = new THREE.Vector3(), vC = new THREE.Vector3();
  function tourne(q, lacet, tangage, roulis) { return q.setFromEuler(eA.set(-tangage, lacet, roulis || 0, 'YXZ')); }

  function naitre(u) {
    var I = u.fiche, J = I.joints, n = I.os, j = function (k) { return new THREE.Vector3().fromArray(J[n.indexOf(k)]); }, m = MOEURS[I.nom] || {}, v = { m: m, ph: Math.random() * 100, cligne: 0, quand: 0, but: null, cy: { x: 0, v: 0 }, cp: { x: 0, v: 0 }, cr: { x: 0, v: 0 }, sac: [0, 0], quandSac: 0, f: {}, geste: { x: 0, v: 0 }, ouvre: { x: 0, v: 0 }, buts: [0, 0], quandG: 0, elan: 0 };
    v.repos = new THREE.Quaternion().fromArray(I.tete || [0, 0, 0, 1]); v.inv = v.repos.clone().invert(); eA.setFromQuaternion(v.repos, 'YXZ'); v.lacet0 = eA.y; v.tangage0 = -eA.x; v.cy.x = v.lacet0; v.cp.x = v.tangage0;
    v.tete = j('head'); v.yeux = [j('oeil_l'), j('oeil_r')]; v.oeil = v.yeux[0].clone().add(v.yeux[1]).multiplyScalar(0.5);
    ['l', 'r'].forEach(function (c) {   // charnière du coude et axes de la main, tirés de la pose
      var a = j('upperarm_' + c), b = j('lowerarm_' + c), d = j('hand_' + c), M = (I.mains || {})[c] || [0, -1, 0, c === 'l' ? -1 : 1, 0, 0], f = new THREE.Vector3(M[0], M[1], M[2]), p = new THREE.Vector3(M[3], M[4], M[5]);
      var bras = b.clone().sub(a).normalize(), avant = d.clone().sub(b).normalize(), x = bras.clone().cross(avant); if (x.length() < 0.25) x.set(-1, 0, 0).addScaledVector(avant, avant.x); v[c] = { coude: x.normalize(), avant: avant, doigts: f, paume: p, poignet: f.clone().cross(p).normalize(), main: d };
    });
    v.page = u.page || (m.ouvrage ? v[m.ouvrage].main.clone().add(new THREE.Vector3(0, 0.07, 0.07)) : null);
    return v;
  }

  // e : { t, dt, cible : visage du joueur (monde), d : sa distance, parle, ecoute : le joueur lui répond, engage : en conversation, autre : quelqu'un d'autre parle (monde), calme }
  function vivre(g, e) {
    var u = g.userData, v = u.vie || (u.vie = naitre(u)), m = v.m, t = e.t, dt = Math.min(0.05, e.dt), os = u.os, k, x, y, i, calme = e.calme ? 0.35 : 1, c = vA, vers = false, w = 4.2;

    // où il regarde : son interlocuteur, celui qui parle, son ouvrage, ou autour de lui
    g.updateWorldMatrix(true, false);
    if (e.cible) { c.copy(e.cible); g.worldToLocal(c); x = Math.atan2(c.x - v.oeil.x, c.z - v.oeil.z); vers = Math.abs(x) < 1.75; }
    var pres = vers && (e.engage || e.d < (m.lit ? 2.7 : 4.5)); if (!pres) v.vu = 0; else if (!v.vu) { v.vu = t; v.quand = t + hasard(2.2, 4.5); v.but = 'joueur'; }
    k = !!e.engage + 2 * !!e.parle; if (k !== v.avec) { if (k > (v.avec || 0) && vers) { v.but = 'joueur'; v.quand = t + hasard(2.2, 4.2); } v.avec = k; }   // on lui parle, il répond : il lève les yeux
    if (t > v.quand) {
      v.quand = t + hasard(1.6, 4.6); k = Math.random();
      if (e.engage && vers) { v.but = k < (e.parle ? 0.72 : 0.92) ? 'joueur' : 'autour'; if (v.but === 'autour') v.quand = t + hasard(0.5, 1.1); }
      else if (e.autre && k < 0.8) v.but = 'autre';
      else if (v.page && k < m.part) { v.but = 'page'; v.quand = t + hasard(5, 12); }
      else v.but = pres && k < 0.75 ? 'joueur' : 'autour';
      if (v.but === 'autour') { x = e.engage ? v.cy.x + hasard(-0.35, 0.35) : v.lacet0 + hasard(-0.75, 0.75); v.loin = v.loin || new THREE.Vector3(); v.loin.set(v.oeil.x + Math.sin(x) * 4, v.oeil.y + hasard(-0.55, 0.12) * (e.engage ? 1.6 : 1), v.oeil.z + Math.cos(x) * 4); }
    }
    if (v.but === 'autre' && e.autre) { c.copy(e.autre); g.worldToLocal(c); } else if (v.but === 'page' && v.page) { c.copy(v.page); if (m.lit) { k = (t + v.ph) / 2.6 % 5; x = Math.min(1, k % 1 * 1.12); c.x += (Math.floor(x * 6) / 6 * 2 - 1) * m.lit; c.y -= (Math.floor(k) - 2) * 0.012; } w = 2.6; } else if (v.but !== 'joueur' || !vers) { if (v.loin) c.copy(v.loin); else c.copy(v.oeil).add(vB.set(0, -0.2, 3).applyAxisAngle(vC.set(0, 1, 0), v.lacet0)); w = 2.8; }
    x = Math.atan2(c.x - v.oeil.x, c.z - v.oeil.z); y = Math.atan2(c.y - v.oeil.y, Math.hypot(c.x - v.oeil.x, c.z - v.oeil.z));

    // tête : elle fait l'essentiel du chemin, les yeux le reste ; hochements quand il parle ou acquiesce
    var parle = !!e.parle, el = v.elan += ((parle ? 1 : 0) - v.elan) * Math.min(1, dt * 5), b = t + v.ph, page = v.but === 'page';
    var ly = borne(x * 0.84, -1.05, 1.05), lt = borne(page ? y * 0.5 : y * 0.62, -0.40, 0.3), lr = -0.10 * ly;
    ly += calme * (Math.sin(b * 0.83) * 0.012 + Math.sin(b * 0.37 + 1) * 0.016 + el * (Math.sin(b * 1.9) * 0.035 + Math.sin(b * 3.3) * 0.018)); lt += calme * (Math.sin(b * 0.61 + 2) * 0.010 + el * (Math.sin(b * 2.7) * 0.030 + Math.sin(b * 4.9) * 0.018 - 0.01)); lr += calme * (Math.sin(b * 0.47) * 0.014 + el * Math.sin(b * 1.43) * 0.035);
    if (e.ecoute) { if (!v.hoche || t > v.hoche + 3.4) v.hoche = t + hasard(0.2, 0.9); k = t - v.hoche; if (k > 0 && k < 1.1) lt -= Math.sin(k / 1.1 * Math.PI * 4) * 0.045 * Math.sin(k / 1.1 * Math.PI) + 0.02; }
    ressort(v.cy, ly, w, dt); ressort(v.cp, lt, w, dt); ressort(v.cr, lr, 3, dt);

    // buste : respiration, léger balancement, un peu de la rotation de la tête (sauf si la main tient un bâton planté)
    var so = Math.sin(b * 1.55), r = m.droit ? 0 : (v.cy.x - v.lacet0) * (u.fiche.assis ? 0.16 : 0.2), pen = el * calme * (0.02 + Math.sin(b * 0.9) * 0.014) * (u.fiche.assis ? 1.4 : 1);
    tourne(qA, r * 0.45, -(pen * 0.6 + so * 0.0035), Math.sin(b * 0.29) * 0.006 * calme); os.spine_02.quaternion.copy(qA); tourne(qB, r * 0.55, -(pen * 0.4 - so * 0.0075), Math.sin(b * 0.29 + 1.2) * 0.006 * calme); os.spine_03.quaternion.copy(qB); qA.multiply(qB);
    os.clavicle_l.rotation.z = so * 0.010; os.clavicle_r.rotation.z = -so * 0.010;
    // cou et tête : l'orientation voulue, moins celle du buste, partagée entre les deux
    tourne(qD, v.cy.x, v.cp.x, v.cr.x); qB.copy(qD).multiply(v.inv); qA.invert().multiply(qB); qC.copy(qI).slerp(qA, 0.42); os.neck_01.quaternion.copy(qC); os.head.quaternion.copy(qC.invert().multiply(qA));

    // yeux : ils visent exactement, avec de petits sauts
    if (t > v.quandSac) { v.quandSac = t + hasard(0.35, 1.9); k = page ? 0.004 : 0.022; v.sac = [hasard(-k, k), hasard(-k, k) * 0.7]; }
    qD.invert(); var bas = 0;
    for (i = 0; i < 2; i++) {
      vB.copy(v.yeux[i]).sub(v.tete).applyQuaternion(qB).add(v.tete); vB.subVectors(c, vB).applyQuaternion(qD);
      x = borne(Math.atan2(vB.x, vB.z) + v.sac[0], -0.62, 0.62); y = borne(Math.atan2(vB.y, Math.hypot(vB.x, vB.z)) + v.sac[1], -0.52, 0.34); k = Math.min(1, dt * 26);
      v['ex' + i] = (v['ex' + i] || 0) + (x - (v['ex' + i] || 0)) * k; v['ey' + i] = (v['ey' + i] || 0) + (y - (v['ey' + i] || 0)) * k; bas = v['ey' + i];
      tourne(qC, v['ex' + i], v['ey' + i]); os[i ? 'oeil_r' : 'oeil_l'].quaternion.copy(v.repos).multiply(qC).multiply(v.inv);
    }

    // paupières : elles suivent le regard et clignent
    if (t > v.cligne + 0.24) { if (v.cligne || !v.ne) { v.ne = 1; v.cligne = t + (Math.random() < 0.12 ? 0.12 : hasard(1.8, page ? 7 : 5.2)); } }
    k = t - v.cligne; k = k < 0 ? 0 : k < 0.08 ? k / 0.08 : k < 0.11 ? 1 : Math.max(0, 1 - (k - 0.11) / 0.13); u.forme('cligne', Math.max(k, borne((-bas - 0.06) / 0.5, 0, 0.62) + 0.03));

    // lèvres
    var L = [0, 0, 0, 0.1], P = v.mots;
    if (parle) {
      if (P && P.length) {
        k = (t - v.debut) * v.vitesse + 0.7; while (v.i < P.length - 1 && P[v.i + 1][0] <= k) v.i++; while (v.i > 0 && P[v.i][0] > k) v.i--;
        if (k > P.fin + 5) { v.debut = t - P[P.length >> 1][0] / v.vitesse; v.i = 0; }   // la voix dure plus que prévu : la bouche continue
        L = P[v.i][1];
      } else { k = Math.abs(Math.sin(b * 11) * Math.sin(b * 4.3)); L = [k * 0.6, Math.max(0, Math.sin(b * 3.1)) * 0.4 * k, 0, 0]; }
    }
    ['a', 'o', 'i', 'm'].forEach(function (n, q) { var f = v.f[n] || 0, z = L[q] * (q < 3 ? 0.92 : 1); f += (z - f) * Math.min(1, dt * (z > f ? 24 : 17)); v.f[n] = f; u.forme(n, f); });
    // sourire et sourcils
    k = (m.sourire || 0.1) * (e.engage || pres ? 1 : 0.35) * (parle ? 0.7 : 1); v.f.rit = (v.f.rit || 0) + (k - (v.f.rit || 0)) * Math.min(1, dt * 2.2); u.forme('rit', v.f.rit);
    if (parle && t > (v.quandS || 0)) { v.quandS = t + hasard(1.4, 3.8); v.leve = t; } k = v.leve ? t - v.leve : 9; k = k < 0.7 ? Math.sin(k / 0.7 * Math.PI) * 0.65 : 0; u.forme('sourcils', k);

    // gestes de la main libre
    var G = m.main && v[m.main];
    if (G) {
      if (parle) { if (t > v.quandG) { v.quandG = t + hasard(0.7, 1.9); v.buts = [hasard(0.35, 1), hasard(-0.3, 1)]; } } else v.buts = [0, 0];
      var z = m.levee, a = ressort(v.geste, v.buts[0], z ? 4.4 : 5.5, dt) * calme, o = ressort(v.ouvre, v.buts[1], 5.5, dt) * calme, s = m.main === 'l' ? 1 : -1;
      if (z) {   // bras qui pendait : l'avant-bras se lève, la paume s'ouvre
        os['upperarm_' + m.main].quaternion.copy(tourne(qA, s * -0.05 * a, 0.16 * a, s * 0.06 * a)); os['lowerarm_' + m.main].quaternion.setFromAxisAngle(G.coude, z * a); os['hand_' + m.main].quaternion.setFromAxisAngle(G.avant, -s * (0.35 * a + 0.35 * o)).multiply(qB.setFromAxisAngle(G.poignet, 0.12 * o));
      } else {   // main déjà levée : elle accompagne la parole
        k = m.ouvrage === m.main ? 0.35 : 1; os['upperarm_' + m.main].quaternion.copy(tourne(qA, s * 0.10 * o * k, 0.05 * a * k, 0)); os['lowerarm_' + m.main].quaternion.setFromAxisAngle(G.coude, (0.24 * a - 0.10 * o) * k); os['hand_' + m.main].quaternion.setFromAxisAngle(G.poignet, 0.2 * (o - 0.4 * a) * k).multiply(qB.setFromAxisAngle(G.avant, s * 0.15 * o * k));
      }
    }
    if (m.ecrit && page) { k = Math.sin(b * 0.55) > -0.4 ? calme : 0; os.hand_r.quaternion.setFromAxisAngle(v.r.poignet, Math.sin(b * 7.1) * 0.012 * k).multiply(qB.setFromAxisAngle(vC.set(0, 1, 0), (Math.sin(b * 4.3) * 0.010 + Math.sin(b * 0.9) * 0.016) * k)); }
  }

  /* ---------- personnages ---------- */

  // o : { renderer, dossier, lire(url, suivi) : téléchargement avec avancement (facultatif) }
  T.gens3d = function (o) {
    var dossier = o.dossier || 'assets/gens/', tl = new THREE.TextureLoader(), cache = {}, etat = {}, com = {}, aniso = o.renderer ? Math.min(4, o.renderer.capabilities.getMaxAnisotropy()) : 1;
    function image(f, srgb) { return new Promise(function (ok, ko) { tl.load(dossier + f, function (t) { if (srgb) t.encoding = THREE.sRGBEncoding; t.anisotropy = aniso; ok(t); }, undefined, function () { ko(new Error(f)); }); }); }
    function commune(k, f, srgb) { return com[k] || (com[k] = image(f, srgb).then(function (t) { if (k === 'trame') t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }, function (e) { com[k] = null; throw e; })); }
    function charger(nom) {
      if (cache[nom]) return cache[nom];
      var q = etat[nom] = { bin: 0, img: 0 }; function vue(t) { q.img += 1 / 6; return t; }
      return cache[nom] = Promise.all([
        (o.lire || telecharger)(dossier + nom + '.bin.gz', function (k) { q.bin = k; }).then(lire).then(decoder).then(function (I) { q.bin = 1; return I.mailles.some(function (m) { return m.plis; }) ? image(nom + '-plis.webp').then(function (t) { t.wrapS = THREE.RepeatWrapping; I.plis = t; return I; }) : I; }),
        image(nom + '-peau.webp', true).then(vue), image(nom + '-relief.webp').then(vue), commune('oeil', 'oeil.webp', true).then(vue), commune('poils', 'poils.webp', true).then(vue), commune('trame', 'trame.webp').then(vue), commune('ecrits', 'ecrits.webp', true).then(vue),
      ]).then(function (r) {
        var I = r[0]; I.images = { peau: r[1], relief: r[2], oeil: r[3], poils: r[4], trame: r[5], ecrits: r[6], plis: I.plis, iris: { value: new THREE.Vector3().fromArray(I.iris || [1.9, 1.25, 0.72]) } }; q.fini = I; return I;
      }).catch(function (e) { delete cache[nom]; delete etat[nom]; throw e; });
    }
    // Avancement du chargement de plusieurs personnages, de 0 à 1
    function avance(noms) { if (!noms.length) return 1; return noms.reduce(function (s, n) { var q = etat[n]; return s + (!q ? 0 : q.fini ? 1 : Math.min(0.99, q.bin * 0.65 + q.img * 0.35)); }, 0) / noms.length; }

    function creer(I) {
      var g = new THREE.Group(), os = I.os.map(function (n) { var b = new THREE.Bone(); b.name = n; return b; }), J = I.joints, sq, page = null;
      os.forEach(function (b, i) { var p = I.parent[i], q = p < 0 ? [0, 0, 0] : J[p]; b.position.set(J[i][0] - q[0], J[i][1] - q[1], J[i][2] - q[2]); if (p < 0) g.add(b); else os[p].add(b); });
      sq = new THREE.Skeleton(os, J.map(function (j) { return new THREE.Matrix4().makeTranslation(-j[0], -j[1], -j[2]); }));
      var mailles = [], pente = { value: new THREE.Vector2() }, ombre = matOmbre(pente); I.mailles.forEach(function (m) { (m.nom === 'poils' ? [false, true] : [false]).forEach(function (doux) {
        var mat = m.nom === 'peau' ? matPeau(I.images) : m.nom === 'yeux' ? matOeil(I.images) : m.nom === 'poils' ? matPoil(I.images, doux) : m.mat === 'divers' || m.mat === 'metal' ? matDivers(I.images, m.mat === 'metal') : matEtoffe(I.images, m), x = new THREE.SkinnedMesh(m.geo, mat);
        if (!m.geo.boundingSphere) { m.geo.computeBoundingSphere(); m.geo.boundingSphere.radius = m.geo.boundingSphere.radius * 1.1 + 0.15; }   // marge pour les gestes
        mat.userData.pente = pente; x.customDepthMaterial = ombre; x.name = m.nom; x.bind(sq, new THREE.Matrix4()); x.castShadow = m.nom !== 'yeux' && m.nom !== 'poils'; x.receiveShadow = true; g.add(x);
        x.formes = {}; m.formes.forEach(function (k, i) { x.formes[k] = i; }); if (doux) x.renderOrder = 2; mailles.push(x);
        if (m.nom === 'divers' && !I.page) { var U = m.geo.attributes.uv, P = m.geo.attributes.position, n = 0, c = new THREE.Vector3(), q; for (q = 0; q < U.count; q++) if (U.getX(q) + U.getY(q) > 0.02) { c.x += P.getX(q); c.y += P.getY(q); c.z += P.getZ(q); n++; } I.page = n ? c.multiplyScalar(1 / n) : true; }   // milieu de la page écrite
      }); });
      if (I.page && I.page.isVector3) page = I.page.clone();
      var O = {}; os.forEach(function (b) { O[b.name] = b; });
      g.userData = {
        gens: true, fiche: I, os: O, mailles: mailles, squelette: sq, page: page, pente: pente.value, ombre: ombre, head: J[I.os.indexOf('oeil_l')][1], seated: !!I.assis,
        forme: function (k, v) { mailles.forEach(function (x) { var i = x.formes[k]; if (i !== undefined) x.morphTargetInfluences[i] = v; }); },
      };
      return g;
    }
    // Lumière captée à l'endroit du personnage (carte), sa force, et la part de la lumière hémisphérique du lieu qu'on garde en plus
    function eclairer(g, carte, force, ciel) { g.userData.mailles.forEach(function (x) { var m = x.material; m.envMap = carte; m.envMapIntensity = force || 1; m.userData.ciel.value = ciel === undefined ? 1 : ciel; m.needsUpdate = true; }); }
    // Pente du sol (montée par mètre vers x et vers z du lieu), ramenée au repère du personnage qui pivote
    function pencher(g, px, pz) { var a = g.rotation.y, c = Math.cos(a), s = Math.sin(a); g.userData.pente.set(px * c - pz * s, px * s + pz * c); }
    // Ce que dit le personnage : ses lèvres suivent ce texte, à « vitesse » lettres par seconde ; mot(i) recale sur la voix
    function dire(g, texte, vitesse, t) { var v = g.userData.vie || (g.userData.vie = naitre(g.userData)); v.mots = texte ? articuler(texte) : null; v.vitesse = vitesse || 14; v.debut = t; v.i = 0; v.quand = 0; }
    function mot(g, i, t) { var v = g.userData.vie, P = v && v.mots; if (P && P[i]) { v.debut = t - P[i][0] / v.vitesse; } }
    // Libère la mémoire de la carte graphique ; les données restent prêtes à resservir
    function liberer(g) { var I = g.userData.fiche; g.userData.mailles.forEach(function (x) { x.geometry.dispose(); x.material.dispose(); }); g.userData.squelette.dispose(); g.userData.ombre.dispose(); ['peau', 'relief', 'plis'].forEach(function (k) { if (I.images[k]) I.images[k].dispose(); }); }
    return { charger: charger, creer: creer, avance: avance, eclairer: eclairer, pencher: pencher, vivre: vivre, dire: dire, mot: mot, liberer: liberer, fini: function (nom) { return etat[nom] && etat[nom].fini || null; } };
  };
})();
