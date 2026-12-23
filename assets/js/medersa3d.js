/*
 * Talib 1341 — « Marcher dans la médersa » : visite 3D libre, à la première personne.
 * Le décor est la médersa et sa place telles que les montrent les photos : façades, portails, escalier, fontaine et
 * minaret redressés et mis à l'échelle en croisant plusieurs prises de vue, rez-de-chaussée d'après le plan de 1921
 * (J. de La Nézière, fig. 32, domaine public). Sa lumière (soleil, ciel, rebonds, lampes) est calculée une fois pour
 * toutes par lancer de rayons, puis enregistrée : voir tools/visite/. Ce fichier ne fait que l'afficher et s'y déplacer.
 * Auteurs et licences des photos : docs/CREDITS_PHOTOS.md.
 */
(function () {
  'use strict';

  var T = window.TALIB, _ = T._, N_ = T.N_, THREE = window.THREE;
  T.initLang();
  function $(s) { return document.querySelector(s); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  var TAU = Math.PI * 2, EYE = 1.6;
  var coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var session = Math.random().toString(36).slice(2, 10);
  function track(verb, object) {
    var e = { ts: new Date().toISOString(), session: session, site: T.site.id, platform: 'visite3d', lang: T.lang, verb: verb, object: object };
    if (window.parent && window.parent !== window) { try { window.parent.postMessage({ type: 'talib:event', event: e }, '*'); } catch (err) { /* ignore */ } }
  }

  function webgl() {
    try { var c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; }
  }
  if (!THREE || !webgl()) { $('#fallback').hidden = false; $('#intro').hidden = true; return; }

  /* ------------------------------------------------------------------ */
  /* Rendu                                                               */
  /* ------------------------------------------------------------------ */

  var renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.75 : 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  $('#stage').appendChild(renderer.domElement);
  var MAXANI = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(70, 1, 0.06, 1200);
  camera.rotation.order = 'YXZ';
  var post = T.rendu3d ? T.rendu3d.create(renderer, scene, camera, { enabled: false }) : null;   // couche nette des repères

  /* ------------------------------------------------------------------ */
  /* Décor : géométrie et lumière enregistrées (tools/visite/)            */
  /* ------------------------------------------------------------------ */

  function canvasTex(w, h, draw) {
    var c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = MAXANI; return t;
  }
  var DOSSIER = 'assets/visite/', world = new THREE.Group(), reflets = [], uT = { value: 0 }, uCam = { value: new THREE.Vector3() }; world.visible = false; scene.add(world);   // montré une fois ses images et sa lumière chargées
  var manager = new THREE.LoadingManager(), loader = new THREE.TextureLoader(manager), cartes = {};
  function image(url, o) {
    if (cartes[url]) return cartes[url];
    var t = cartes[url] = loader.load(url); t.encoding = THREE.sRGBEncoding; t.anisotropy = MAXANI;
    if (!o) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  }
  function telecharger(url, suivi) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error(url + ' ' + r.status);
      var n = +r.headers.get('content-length') || 0, lu = 0; if (!r.body || !suivi || !n) return r.arrayBuffer();
      var f = r.body.getReader(), l = []; return (function suite() { return f.read().then(function (q) { if (q.done) { var a = new Uint8Array(lu), o = 0; l.forEach(function (c) { a.set(c, o); o += c.length; }); return a.buffer; } l.push(q.value); lu += q.value.length; suivi(Math.min(1, lu / n)); return suite(); }); })();
    });
  }
  // .gz décompressé par le navigateur ; à défaut, la version non compressée
  function decor(suivi) {
    if (typeof DecompressionStream === 'undefined') return telecharger(DOSSIER + 'decor.bin', suivi);
    return telecharger(DOSSIER + 'decor.bin.gz', suivi).then(function (b) {
      var u = new Uint8Array(b); if (u[0] !== 0x1f || u[1] !== 0x8b) return b;   // déjà décompressé par le serveur
      return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    });
  }
  var LUX = renderer.physicallyCorrectLights ? Math.PI : 1;   // Three.js multiplie déjà par π dans son mode de lumière d'origine
  var ECLAT = 1.6;   // échelle de luminance des images d'horizon
  // Grain fin des enduits et des pierres, plaqué en mètres : les murs restent nets de près
  var GRAIN = /^(fac-rue|enduit|enduit-pale|chaux|chaux-blanche|creme|pierre|pierre-ocre|pierre-mosq|mosq-porte|rue-fontaine|marche|marche-mosq|seuil|seuil-face|seuil-mosq|pavage|terrasse|acrotere|ocre-etage|marbre|crepi-rouge|brique|minaret|pierre-min|cadre-stuc|stuc-uni|mur-ville|toit-ville|ruelle)$|^reel:(platre|enduit|pierre|portail|porche|galerie2?|etoile2?|flanc|mihrab|nord|sud|long|stuc|filet|chapiteau)$/;
  var uGrain = { value: null }; if (renderer.capabilities.isWebGL2) { uGrain.value = loader.load(DOSSIER + 'grain.webp'); uGrain.value.wrapS = uGrain.value.wrapT = THREE.RepeatWrapping; uGrain.value.anisotropy = MAXANI; }
  // De près, une photo agrandie devient floue : lecture bicubique et contours raffermis (seulement là où l'image est agrandie)
  var NETTE = ['#define LU(q) textureLod(t, q, 0.0).rgb', 'vec4 nette(sampler2D t, vec2 uv) {',
    'vec2 s = vec2(textureSize(t, 0)), p = uv * s - 0.5, gx = dFdx(p), gy = dFdy(p); vec4 c = texture2D(t, uv); float k = clamp(-0.75 * log2(max(dot(gx, gx), dot(gy, gy))), 0.0, 1.0); if (k <= 0.0) return c;',
    'vec2 i = floor(p), f = p - i, f2 = f * f, f3 = f2 * f, w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0, w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0, w3 = f3 / 6.0, g0 = w0 + w1, g1 = 1.0 - g0, a = (i - 0.5 + w1 / g0) / s, b = (i + 1.5 + w3 / g1) / s;',
    'vec3 fl = g0.y * (g0.x * LU(a) + g1.x * LU(vec2(b.x, a.y))) + g1.y * (g0.x * LU(vec2(a.x, b.y)) + g1.x * LU(b)), n = c.rgb;',
    coarse ? '' : 'vec2 c0 = f * (-0.5 + f * (1.0 - 0.5 * f)), c2 = f * (0.5 + f * (2.0 - 1.5 * f)), c3 = f2 * (0.5 * f - 0.5), cm = 1.0 - c0 - c3, m = (i + 0.5 + c2 / cm) / s, d = (i - 0.5) / s, e = (i + 2.5) / s; float q0 = cm.x * c0.y, q1 = c0.x * cm.y, q2 = cm.x * cm.y, q3 = c3.x * cm.y, q4 = cm.x * c3.y;' +
      'n = (q0 * LU(vec2(m.x, d.y)) + q1 * LU(vec2(d.x, m.y)) + q2 * LU(m) + q3 * LU(vec2(e.x, m.y)) + q4 * LU(vec2(m.x, e.y))) / (q0 + q1 + q2 + q3 + q4);',
    'vec3 u = sqrt(max(n, 0.0)); u = max(u + 1.5 * (u - sqrt(fl)), 0.0); return vec4(mix(c.rgb, u * u, k), c.a); }'].join('\n');
  // Matière éclairée d'avance : couleur × lumière, plus un reflet sur le zellige, les tuiles, le bronze et l'eau.
  // Reflets recalés sur les murs du lieu [mini, maxi, point de prise de vue] : ils restent à leur place quand on marche.
  var BOITES = { cour: [[-2.62, 0, -4.45], [2.62, 9.4, 4.45], [0, 1.6, 0.9]], salle: [[-4.8, 0, -11.3], [3.6, 6.0, -6.6], [0, 1.7, -8.9]] };
  var v3 = function (a) { return new THREE.Vector3(a[0], a[1], a[2]); };
  // Carte de lumière en gris (tools/visite/paquet.py, planche) : la clarté en haut ; en bas, réduits, rouge/clarté puis bleu/clarté
  var LUMIERE = ['vec3 lumiere(vec2 u) {', ' float l = texture2D(lightMap, vec2(u.x, 1.0 - (1.0 - u.y) * 2048.0 / 3088.0)).r; l *= l; l *= l;', ' vec2 q = vec2((8.0 + u.x * 1008.0) / 2048.0, 1.0 - (2072.0 + (1.0 - u.y) * 1008.0) / 3088.0);',
    ' float r = exp2(texture2D(lightMap, q).r * 2.4 - 1.1), b = exp2(texture2D(lightMap, q + vec2(0.5, 0.0)).r * 4.4 - 3.2); return l * vec3(r, (1.0 - 0.2126 * r - 0.0722 * b) / 0.7152, b); }'].join('\n');
  function matiere(d, M, H) {
    var def = M[d.m], o = { color: new THREE.Color(def.k[0], def.k[1], def.k[2]) }, br = def.br || 0, spec = d.lit === 's', grain = uGrain.value && d.lit !== 's' && GRAIN.test(d.m), net = !!def.carte && renderer.capabilities.isWebGL2, eau = /^(eau|reel:eauv)$/.test(d.m), metal = /^(bronze|cuivre|laiton|laiton-uni|laiton-vieux|patine|dorure)$/.test(d.m), sale = d.m === 'verre' && !!uGrain.value, boite = BOITES[d.z];
    if (def.carte) o.map = image(def.carte);
    if (d.c4) o.vertexColors = true;
    var m = new THREE.MeshBasicMaterial(o); m.name = d.m;
    if (d.lit === 'l') { m.lightMap = image(DOSSIER + 'lum-' + d.c + (coarse ? '-m' : '') + '.webp', true); m.lightMap.encoding = THREE.LinearEncoding; if (renderer.capabilities.isWebGL2) m.lightMap.format = THREE.RedFormat; m.lightMapIntensity = LUX * H.maxi[d.c]; }
    if (d.lit === 'q') { m.lightMap = image(DOSSIER + 'lum-bois.webp', true); m.lightMap.minFilter = THREE.LinearFilter; m.lightMap.generateMipmaps = false; m.lightMap.anisotropy = 1; m.lightMapIntensity = LUX * H.maxi.bois; }
    if (d.m === 'verre') { m.transparent = true; m.side = THREE.DoubleSide; m.depthWrite = false; br = 1.5; }
    if (eau) { m.color.setRGB(0.020, 0.040, 0.037); m.transparent = true; m.opacity = d.m === 'eau' ? 0.42 : 0.15; m.depthWrite = false; br = 1.2; }
    if (d.m === 'flamme') m.color.setRGB(2.4, 1.25, 0.42);
    var pos = br || grain, u = { uC: { value: d.c4 ? d.c4[1] : 1 }, uEnv: { value: null }, uBr: { value: br * (metal ? 1.35 : 1.6) }, uFlou: { value: 1 + 6 * Math.min(1, def.rug || 0.3) }, uPoli: { value: def.rug >= 0.6 ? Math.max(0, 0.96 - def.rug) : 0.96 }, uOcc: { value: spec ? 1e3 : metal ? 10 : 5 }, uT: uT, uCam: uCam, uGrain: uGrain };
    if (br && boite) { u.uB0 = { value: v3(boite[0]) }; u.uB1 = { value: v3(boite[1]) }; u.uBc = { value: v3(boite[2]) }; }
    m.onBeforeCompile = function (sh) {
      for (var k in u) sh.uniforms[k] = u[k];
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uC;' + (pos ? '\nvarying vec3 vMP;' : '') + (br ? '\nvarying vec3 vMN;' : ''))
        .replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_COLOR\n vColor.xyz = vColor.xyz * vColor.xyz * uC;\n#endif' + (pos ? '\n vMP = position;' : '') + (br ? '\n vMN = normal;' : ''));
      if (d.vent) sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 vent; uniform float uT;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.xz += vent.xy * (0.6 + 0.4 * sin(uT * 0.41 + vent.z * 0.23)) * (0.05 + 0.07 * sin(uT * 1.7 + vent.z + vent.w) + 0.03 * sin(uT * 4.1 + vent.z * 2.1 + vent.w * 1.7));');
      if (d.lit === 'l') sh.fragmentShader = sh.fragmentShader.replace('#include <lightmap_pars_fragment>', '#include <lightmap_pars_fragment>\n' + LUMIERE).replace('texture2D( lightMap, vUv2 )', 'vec4(lumiere(vUv2), 1.0)');
      if (net) sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + NETTE).replace('#include <map_fragment>', 'diffuseColor *= nette(map, vUv);');
      if (grain) sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uGrain;' + (br ? '' : ' varying vec3 vMP;'))
        .replace('#include <color_fragment>', '#include <color_fragment>\n vec3 gN = abs(cross(dFdx(vMP), dFdy(vMP))); vec2 gU = gN.x > max(gN.y, gN.z) ? vMP.zy : gN.y > gN.z ? vMP.xz : vMP.xy;\n diffuseColor.rgb *= 2.0 * texture2D(uGrain, gU * 1.35).g * (0.35 + 1.3 * texture2D(uGrain, gU * 0.043 + 0.31).g) * (0.25 + 1.5 * texture2D(uGrain, gU.yx * 6.1).g);   // de loin, des nuances qui cassent la répétition ; de près, le sable');
      if (!br) return;
      if (metal) sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', 'vec3 rA = diffuseColor.rgb;\n#include <color_fragment>');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform samplerCube uEnv; uniform float uBr, uFlou, uPoli, uOcc, uT; uniform vec3 uCam; varying vec3 vMP; varying vec3 vMN;' + (sale ? ' uniform sampler2D uGrain;' : '') + (boite ? ' uniform vec3 uB0, uB1, uBc;' : ''))
        .replace('#include <output_fragment>', ['vec3 rV = normalize(uCam - vMP), rN = normalize(vMN); ' + (d.m === 'verre' ? 'float dessous = step(uCam.y, vMP.y); outgoingLight = mix(vec3(0.34, 0.41, 0.47), vec3(0.46, 0.50, 0.55), dessous); diffuseColor.a = mix(0.80, 0.88, dessous); ' + (sale ? 'vec2 sU = abs(vMN.z) > 0.6 ? vec2(vMP.x * 0.9, vMP.y * 0.12) : vec2(vMP.z * 0.9, vMP.x * 0.10); float sP = clamp(0.38 + 0.9 * (2.0 * texture2D(uGrain, sU).g - 1.0) + 1.5 * (2.0 * texture2D(uGrain, vMP.xz * 0.12).g - 1.0) + 0.25 * smoothstep(1.7, 2.6, abs(vMP.x)), 0.0, 1.0); outgoingLight = mix(outgoingLight * 0.92, outgoingLight * 0.62 + vec3(0.22, 0.205, 0.175), 0.45 * sP * (1.0 - 0.55 * dessous)); diffuseColor.a += (0.12 * sP - 0.06) * (1.0 - 0.5 * dessous); ' : '') : '') + 'if (dot(rN, rV) < 0.0) rN = -rN;',
          eau ? 'vec2 oP = vMP.xz' + (d.m === 'eau' ? ' * 0.05' : '') + '; float oR = length(oP), oV = sin(oR * 120.0 - uT * 11.0) * exp(-oR * 7.0) + 0.6 * sin(length(oP - vec2(0.13, 0.07)) * 150.0 - uT * 13.0) + 0.5 * sin(length(oP - vec2(-0.09, -0.14)) * 140.0 - uT * 12.0); rN = normalize(rN + 0.055 * vec3(sin(oP.x * 61.0 + uT * 3.1) + sin(oP.y * 47.0 - uT * 2.3 + oP.x * 22.0) + oV, 0.0, cos(oP.y * 58.0 + uT * 2.7) + sin(oP.x * 39.0 + uT * 1.9) + oV));' +
            (d.m === 'eau' ? '' : 'float oC = pow(clamp(1.0 - 0.75 * abs(sin(oP.x * 34.0 + uT * 1.3 + 1.4 * sin(oP.y * 27.0 - uT)) + sin(oP.y * 38.0 - uT * 1.1 + 1.5 * sin(oP.x * 25.0 + uT * 0.8))), 0.0, 1.0), 3.0); outgoingLight = mix(outgoingLight, vec3(0.20, 0.22, 0.22), oC); diffuseColor.a += 0.11 * oC;') : '',   // rides, lumière qui danse au fond de la vasque
          metal && def.carte ? 'vec3 dX = dFdx(vMP), dY = dFdy(vMP), q1 = cross(dY, rN), q2 = cross(rN, dX); float dt = dot(dX, q1); rN = normalize(abs(dt) * rN - 0.0016 / (1.0 + dot(dX, dX) / 3.6e-6) * sign(dt) * (dFdx(rA.g) * q1 + dFdy(rA.g) * q2));' : '',   // ciselure
          'vec3 rR = reflect(-rV, rN);' + (boite ? ' vec3 bM = max((uB0 - vMP) / rR, (uB1 - vMP) / rR), bO = max(max(uB0 - vMP, vMP - uB1), 0.0); rR = mix(normalize(vMP + rR * max(min(min(bM.x, bM.y), bM.z), 0.0) - uBc), rR, clamp(3.0 * (bO.x + bO.y + bO.z), 0.0, 1.0));' : ''),
          'float rF = ' + (metal ? '1.0' : '0.04 + uPoli * pow(1.0 - max(dot(rN, rV), 0.0), 5.0)') + '; vec3 rE = textureCube(uEnv, rR, uFlou).rgb; ' + (metal ? 'float rL = dot(rE, vec3(0.333)); rE *= pow(clamp(rL / 0.035, 0.02, 1.4), 0.55) / (1.0 + max(rL - 0.05, 0.0) * 14.0) * min(rA * 1.6, vec3(1.0)); ' : '') + 'rE *= ' + 'rF * uBr * clamp(' + (d.lit === 'v' ? 'dot(vColor.rgb, vec3(0.333))' : 'dot(outgoingLight / max(diffuseColor.rgb, vec3(0.02)), vec3(0.333))') + ' * uOcc, 0.0, 1.0);',
          (metal ? 'outgoingLight *= 0.14; ' : '') + 'outgoingLight += min(rE, vec3(2.5))' + (d.m === 'verre' ? ' * (1.0 - 0.9 * dessous)' : '') + ';' + (m.transparent ? ' diffuseColor.a = clamp(diffuseColor.a + rF * ' + (d.m === 'verre' ? '0.75' : '0.6') + ', 0.0, 1.0);' : ''), '#include <output_fragment>'].join('\n'));
    };
    m.customProgramCacheKey = function () { return 'v' + (net ? 1 : 0) + (grain ? 1 : 0) + (d.lit === 'v' ? 1 : d.lit === 'l' ? 2 : 0) + (br ? 1 : 0) + (eau ? 1 : 0) + (d.m === 'verre' ? 1 : 0) + (m.transparent ? 1 : 0) + (metal ? def.carte ? 2 : 1 : 0) + (br && boite ? 1 : 0) + (d.vent ? 1 : 0); };
    if (br) reflets.push({ u: u.uEnv, z: d.z });
    return m;
  }
  // Linge étendu sur les terrasses : chaque pièce, tenue par le haut, se balance un peu au vent
  function vent(g) {
    var p = g.attributes.position.array, t = g.index.array, n = p.length / 3, pere = new Int32Array(n), P = {}, v = new Float32Array(n * 4), i, k, q;
    for (i = 0; i < n; i++) pere[i] = i;
    function tete(a) { while (pere[a] !== a) a = pere[a] = pere[pere[a]]; return a; }
    for (i = 0; i < t.length; i += 3) { k = tete(t[i]); pere[tete(t[i + 1])] = k; pere[tete(t[i + 2])] = k; }
    for (i = 0; i < n; i++) { k = tete(i); q = P[k] || (P[k] = { y: -1e9, x: 0, z: 0, n: 0, nx: 0, nz: 0 }); q.y = Math.max(q.y, p[i * 3 + 1]); q.x += p[i * 3]; q.z += p[i * 3 + 2]; q.n++; }
    for (i = 0; i < t.length; i += 3) {
      var a = t[i] * 3, b = t[i + 1] * 3, c = t[i + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], wx = p[c] - p[a], wy = p[c + 1] - p[a + 1], wz = p[c + 2] - p[a + 2];
      q = P[tete(t[i])]; q.nx += uy * wz - uz * wy; q.nz += ux * wy - uy * wx;
    }
    for (i = 0; i < n; i++) {
      q = P[tete(i)]; var l = Math.hypot(q.nx, q.nz) || 1, sg = q.nx + 0.3 * q.nz < 0 ? -1 : 1, h = Math.min(1.3, q.y - p[i * 3 + 1]);   // les deux faces d'un linge bougent ensemble
      v[i * 4] = sg * q.nx / l * h; v[i * 4 + 1] = sg * q.nz / l * h; v[i * 4 + 2] = q.x / q.n * 1.3 + q.z / q.n * 1.9; v[i * 4 + 3] = h * 2 + (p[i * 3] - p[i * 3 + 2]) * 1.5;
    }
    g.setAttribute('vent', new THREE.BufferAttribute(v, 4));
  }
  function construire(buf) {
    var n = new Uint32Array(buf, 0, 1)[0], H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), B = 4 + n;
    function u16(o, nv, k, a, e) {   // écarts successifs, colonne par colonne
      var q = new Uint16Array(buf, B + o, nv * k), r = new Float32Array(nv * k);
      for (var c = 0; c < k; c++) { var s = 0, f = e ? e[c] / 65535 : 1 / 65535, b = a ? a[c] : 0; for (var i = 0; i < nv; i++) { s = (s + q[c * nv + i]) & 65535; r[i * k + c] = b + s * f; } }
      return r;
    }
    H.morceaux.forEach(function (d) {
      var g = new THREE.BufferGeometry(), nv = d.nv, i, c, q, r;
      g.setAttribute('position', new THREE.BufferAttribute(u16(d.p[0], nv, 3, d.p[1], d.p[2]), 3));
      if (d.uv) g.setAttribute('uv', new THREE.BufferAttribute(u16(d.uv[0], nv, 2, d.uv[1], d.uv[2]), 2));
      if (d.uv2 !== undefined) g.setAttribute('uv2', new THREE.BufferAttribute(u16(d.uv2, nv, 2), 2));
      if (d.c4) { q = new Uint8Array(buf, B + d.c4[0], nv * 3); r = new Uint8Array(nv * 4); for (i = 0; i < nv; i++) { for (c = 0; c < 3; c++) r[i * 4 + c] = q[c * nv + i]; r[i * 4 + 3] = 255; } g.setAttribute('color', new THREE.BufferAttribute(r, 4, true)); }
      if (d.n !== undefined) { q = new Int8Array(buf, B + d.n, nv * 3); r = new Int8Array(nv * 4); for (i = 0; i < nv; i++) for (c = 0; c < 3; c++) r[i * 4 + c] = q[c * nv + i]; g.setAttribute('normal', new THREE.BufferAttribute(r, 4, true)); }
      var ni = d.nt * 3, s = 0; if (d.i[1] === 2) { q = new Uint16Array(buf, B + d.i[0], ni); r = new Uint16Array(ni); for (i = 0; i < ni; i++) r[i] = s = (s + q[i]) & 65535; } else { q = new Uint32Array(buf, B + d.i[0], ni); r = new Uint32Array(ni); for (i = 0; i < ni; i++) r[i] = s = (s + q[i]) >>> 0; }
      g.setIndex(new THREE.BufferAttribute(r, 1));
      if (d.m === 'tissu' && d.lit === 'v' && !reduce) { vent(g); d.vent = true; }
      var m = new THREE.Mesh(g, matiere(d, H.mat, H)); m.matrixAutoUpdate = false; if (m.material.transparent) { m.renderOrder = 2; m.raycast = function () {}; } world.add(m);
    });
  }

  // Ciel : dégradé calculé, identique à celui de l'horizon peint (tools/visite/ciel.py)
  var ciel = new THREE.Mesh(new THREE.SphereGeometry(1000, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: ['varying vec3 vD; void main() { vec3 d = normalize(vD); vec3 S = normalize(vec3(-0.281, 0.743, -0.609)); float y = clamp(d.y, 0.0, 1.0);',
      'float a = exp(-y * 9.0) * 0.86, b = exp(-y * 2.4), g = acos(clamp(dot(d, S), -1.0, 1.0));',
      'vec3 c = mix(mix(vec3(0.050, 0.235, 0.92), vec3(0.150, 0.440, 1.14), b), vec3(0.70, 0.90, 1.08), a) + vec3(1.0, 0.93, 0.80) * (0.55 * exp(-g / 0.10) + 0.16 * exp(-g / 0.42)) + vec3(1.0, 0.95, 0.85) * (30.0 * smoothstep(0.011, 0.008, g) + 5.0 * exp(-g / 0.020) + 0.9 * exp(-g / 0.060));',
      'gl_FragColor = vec4(c, 1.0);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0; }'].join('\n') }));
  ciel.renderOrder = -3; ciel.raycast = function () {}; ciel.frustumCulled = false; scene.add(ciel);
  // Horizon : Salé, le Bou Regreg, Rabat et l'océan, rendus à 360° depuis la terrasse (de −26° à +13°)
  [0, 1].forEach(function (i) {
    var g = new THREE.SphereGeometry(420, 64, 12, 0, Math.PI, Math.PI * (90 - 13) / 180, Math.PI * 39 / 180), p = g.attributes.position, uv = g.attributes.uv, k;
    for (k = 0; k < p.count; k++) { var lo = Math.PI * (uv.getX(k) + i) - Math.PI, la = (13 - 39 * (1 - uv.getY(k))) * Math.PI / 180; p.setXYZ(k, 420 * Math.sin(lo) * Math.cos(la), 420 * Math.sin(la), -420 * Math.cos(lo) * Math.cos(la)); }
    var t = loader.load(DOSSIER + 'horizon-' + i + (coarse ? '-m' : '') + '.webp'); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; t.generateMipmaps = !coarse;
    var m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide, depthWrite: false })); m.material.color.setScalar(ECLAT); m.position.y = 10.75; m.renderOrder = -2; m.raycast = function () {}; m.frustumCulled = false; scene.add(m);
  });

  // Reflets : le lieu lui-même, photographié à 360° une fois le décor chargé (cour, salle, plein air)
  function capturer() {
    var S = { salle: [0, 1.7, -8.9], cour: [0, 1.6, 0.9], etages: [3.45, 8.3, -0.6], rue: [-9.6, 2.2, 1.5], air: [-4.2, 11.2, -2] }, C = {}, tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping;
    Object.keys(S).forEach(function (k) {
      var rt = new THREE.WebGLCubeRenderTarget(coarse ? 128 : 256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cc = new THREE.CubeCamera(0.1, 1100, rt);
      cc.position.set(S[k][0], S[k][1], S[k][2]); uCam.value.copy(cc.position); scene.add(cc); cc.update(renderer, scene); scene.remove(cc); C[k] = rt.texture;
    });
    renderer.toneMapping = tm; reflets.forEach(function (r) { r.u.value = C[r.z] || C.air; });
  }
  // Halo des flammes : lanternes (tools/visite/etages.py), lampe à huile de la cellule
  var LUEURS = [[-3.72, 3.95, 6.24, 1], [-3.72, 8.52, 6.24, 1], [-3.01, 6.02, -3.2, 1], [-3.01, 6.02, 1.9, 1], [0.4, 8.38, 4.78, 1], [4.59, 8.35, -2.47, 0.8], [4.59, 8.35, 2.85, 0.8], [-3.325, 5.33, -9.72, 0.55]], halos = [];
  (function () {
    var t = canvasTex(64, 64, function (g) { var r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,226,170,1)'); r.addColorStop(0.12, 'rgba(255,190,110,.55)'); r.addColorStop(0.4, 'rgba(255,150,70,.12)'); r.addColorStop(1, 'rgba(255,140,60,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
    LUEURS.forEach(function (l) {
      var m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); m.position.set(l[0], l[1], l[2]); m.scale.set(0.75 * l[3], 0.75 * l[3], 1); m.raycast = function () {}; m.renderOrder = 4; m.userData.k = l[3]; scene.add(m); halos.push(m);
    });
  })();
  // Jet du bassin : neuf filets d'eau lancés par la fleur de bronze, étirés par la vitesse puis brisés en gouttes (photo de la fontaine)
  var jet = (function () {
    var n = coarse ? 260 : 560, F = 9, a = new Float32Array(n * 4), b = new Float32Array(n * 2), i, g = new THREE.InstancedBufferGeometry();
    for (i = 0; i < n; i++) { var f = i % F, d = 1 - Math.pow(Math.random(), 2.2); a[i * 4] = Math.random(); a[i * 4 + 1] = (f + 0.35 * Math.sin(f * 7.1)) / F * TAU + (Math.random() - 0.5) * 0.16; a[i * 4 + 2] = (f ? 0.17 + 0.17 * Math.abs(Math.sin(f * 2.3)) : 0.02) + (Math.random() - 0.5) * 0.05; a[i * 4 + 3] = 0.90 + 0.09 * Math.sin(f * 3.7) + (Math.random() - 0.5) * 0.05; b[i * 2] = 0.35 + 0.65 * d; b[i * 2 + 1] = Math.random() * TAU; }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('a', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('b', new THREE.InstancedBufferAttribute(b, 2)); g.instanceCount = n;
    var m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: uT, h: { value: 400 } },
      vertexShader: 'attribute vec4 a; attribute vec2 b; uniform float t, h; varying vec2 vQ; varying float vA; vec3 ou(float T) { vec2 e = vec2(cos(a.y), sin(a.y)); float d = smoothstep(0.22, 0.70, T); return vec3(e.x * a.z * T + 0.030 * d * sin(b.y), 0.146 + 2.75 * a.w * T - 4.75 * T * T, e.y * a.z * T + 0.030 * d * cos(b.y * 1.7)); }' +
        'void main() { float T = fract(a.x + t * 1.42) * 0.70; vec3 p = ou(T), q = ou(max(T - mix(0.020, 0.009, smoothstep(0.08, 0.35, T)), 0.0)); float r = length(p.xz), bas = r < 0.285 ? 0.036 : -0.078; vA = b.x * step(bas, p.y) * (1.0 - 0.35 * smoothstep(0.30, 0.70, T)); vQ = position.xy;' +
        ' vec4 A = projectionMatrix * modelViewMatrix * vec4(p, 1.0), B = projectionMatrix * modelViewMatrix * vec4(q, 1.0), C = mix(B, A, position.y); float k = projectionMatrix[1][1] / projectionMatrix[0][0]; vec2 d = (A.xy / A.w - B.xy / B.w) * vec2(k, 1.0); float l = length(d); d = l > 1e-5 ? d / l : vec2(0.0, 1.0);' +
        ' float w = max((0.0010 + 0.0022 * b.x * smoothstep(0.10, 0.45, T)) * projectionMatrix[1][1], 0.8 / h * C.w); vA *= min(1.0, 0.0026 * projectionMatrix[1][1] / w + 0.25); C.xy += vec2(-d.y / k, d.x) * position.x * w + vec2(d.x / k, d.y) * (position.y - 0.5) * w * 2.0; gl_Position = C; }',
      fragmentShader: 'varying vec2 vQ; varying float vA; void main() { float c = 1.0 - vQ.x * vQ.x, e = smoothstep(0.0, 0.18, vQ.y) * smoothstep(1.0, 0.82, vQ.y); gl_FragColor = vec4(vec3(0.24, 0.27, 0.29) * (0.55 + 0.9 * vA), c * e * vA * 0.85);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}' }));
    m.frustumCulled = false; m.renderOrder = 3; m.raycast = function () {}; scene.add(m); return m;
  })();


  /* ------------------------------------------------------------------ */
  /* Plan : mètres, origine au centre du patio (plan de 1921, photos)     */
  /* ------------------------------------------------------------------ */

  var WX = -4.84, HS = -6.55, HN = -11.35, SZ = 6.41, CX = 2.6, CZ = 4.37, TH = 0.4, HX = 2.2, HMID = (HN + HS) / 2;
  var FX = WX - TH, DOORZ = 3.65, UP = 4.4, N2 = 6.8, ROOF = 9.15, YM1 = 2.2, SZa = 4.62, SZb = 5.85;
  function xE(z) { return 3.84 + (z + 5.92) * 0.92 / 12.33; }
  var XS = xE(SZ), VZ1 = 4.47;
  // la rue monte vers la mosquée ; X : distance à l'axe de la porte, Z : distance à la façade
  function solRue(z) { var X = z - DOORZ; return X < 0.2 ? -1.1 + 0.14 * X : -1.072 + 0.15 * (X - 0.2); }
  // escalier de la mosquée : nez de la première et de la onzième marche, mêmes tracés que tools/visite/rue.py
  var BAS = [[5.72, 0.55], [1.81, 2.87], [0.45, 5.12], [-0.2, 9.6], [0.3, 10.2], [0.68, 10.75], [0.88, 11.35], [1.02, 12.0], [1.2, 12.55], [1.6, 13.05], [2.2, 13.4], [3.3, 13.5], [5.72, 13.5]];
  var HAUT = [[5.72, 3.65], [4.02, 5.02], [3.41, 6.01], [2.95, 8.25], [3.2, 8.6], [3.42, 8.97], [3.66, 9.45], [3.85, 9.95], [3.98, 10.5], [4.08, 11.1], [4.15, 11.6], [4.2, 12.1], [5.72, 12.1]];
  function dans(X, Z, t) { var c = false, n = BAS.length; for (var i = 0, j = n - 1; i < n; j = i++) { var a = BAS[i][0] * (1 - t) + HAUT[i][0] * t, b = BAS[i][1] * (1 - t) + HAUT[i][1] * t, e = BAS[j][0] * (1 - t) + HAUT[j][0] * t, f = BAS[j][1] * (1 - t) + HAUT[j][1] * t; if ((b > Z) !== (f > Z) && X < (e - a) * (Z - b) / (f - b) + a) c = !c; } return c; }
  // marches usées de la porte de la médersa : bord gauche, profondeur, début et fin du pan coupé, hauteur
  var SEUIL = [[-1.53, 1.31, 0.64, 2.45, -0.74], [-1.16, 0.96, 0.6, 1.9, -0.41], [-0.8, 0.62, 0.62, 1.32, -0.09]];
  function solPlace(x, z) {
    var X = z - DOORZ, Z = FX - x, y = solRue(z);
    if (Z < 1.31) SEUIL.forEach(function (s) { if (X > s[0] && Z < s[1] * (1 - clamp((X - s[2]) / (s[3] - s[2]), 0, 1))) y = Math.max(y, s[4]); });
    if (X > -0.3 && Z > 0.5) for (var i = 10; i >= 0; i--) if (dans(X, Z, i / 10)) { y = Math.max(y, -1.09 + 0.159 * (i + 1) + (X > 4.42 && Z > 4.75 && Z < 7.82 ? 0.16 : 0)); break; }
    return y;
  }

  /* ------------------------------------------------------------------ */
  /* Déplacement : zones praticables, obstacles, escaliers                */
  /* ------------------------------------------------------------------ */

  // e : exposition de base du lieu, corrigée ensuite selon la direction du regard
  var AREAS = [
    { x: [-4.55, 3.5], z: [-5.65, 2.55], y: 0, zone: 'cour', e: 4 },
    { x: [-2.3, 4.1], z: [2.4, 6.1], y: 0, zone: 'cour', e: 4 },
    { x: [-4.7, -2.2], z: [3.08, 4.25], y: 0, zone: 'cour', e: 3.2 },
    { x: [-5.35, -4.5], z: [3.08, 4.22], y: 0, zone: 'parvis', e: 1.25 },
    { x: [-6.75, -5.3], z: [2.75, 4.35], y: function (x, z) { return solRue(z) * clamp((-5.45 - x) / 1.1, 0, 1); }, zone: 'parvis', e: 0.72 },   // marches du seuil
    { x: [-15.2, -5.62], z: [-19.2, 3.4], y: solPlace, zone: 'parvis', e: 0.62 },
    { x: [-15.2, -6.6], z: [3.3, 8.15], y: solPlace, zone: 'parvis', e: 0.62 }, { x: [-16.6, -15.1], z: [3.3, 6.4], y: solPlace, zone: 'parvis', e: 0.62 }, { x: [-22.6, -15.1], z: [2.2, 5.3], y: solPlace, zone: 'parvis', e: 0.75 },
    { x: [-0.75, 0.75], z: [-6.95, -5.4], y: 0, zone: 'oratoire', e: 4 },
    { x: [-4.5, 3.15], z: [-11.05, -6.85], y: 0, zone: 'oratoire', e: 5.6 },
    // escalier du rez-de-chaussée au premier niveau
    { x: [-4.6, -3.75], z: [4.2, 4.66], y: 0, zone: 'cour', stair: 0, e: 4 },
    { x: [-4.55, -3.85], z: [4.6, SZb], y: function (x, z) { return YM1 * clamp((z - SZa) / (SZb - SZa), 0, 1); }, zone: 'etages', stair: 0, e: 6 },
    { x: [-4.55, -2.95], z: [5.8, 6.2], y: YM1, zone: 'etages', stair: 0, e: 6 },
    { x: [-3.6, -2.95], z: [4.58, SZb], y: function (x, z) { return YM1 + (UP - YM1) * clamp((SZb - z) / (SZb - SZa), 0, 1); }, zone: 'etages', stair: 0, e: 6.5 },
    // premier niveau : couloir sur la rue, cellule
    { x: [-4.55, -2.95], z: [-5.65, 4.55], y: UP, zone: 'etages', e: 7.5 }, { x: [-3.1, -1.5], z: [-5.65, -4.8], y: UP, zone: 'etages', e: 9 },
    { x: [-4.55, -3.85], z: [4.6, SZb], y: function (x, z) { return UP + (N2 - UP) * clamp((z - SZa) / (SZb - SZa), 0, 1); }, zone: 'etages', stair: 1, e: 6.5 },
    { x: [-3.86, -3.14], z: [-6.6, -5.4], y: UP, zone: 'cellule', e: 15 },
    { x: [-4.5, -2.6], z: [-7.35, -6.35], y: UP, zone: 'cellule', e: 21 }, { x: [-3.72, -2.6], z: [-7.95, -7.2], y: UP, zone: 'cellule', e: 21 }, { x: [-3.72, -3.2], z: [-9.25, -7.8], y: UP, zone: 'cellule', e: 19 },
    // deuxième niveau : palier, couloir, galerie de bois au bord du puits de lumière
    { x: [-4.55, -2.95], z: [5.95, 6.22], y: N2, zone: 'etages', e: 6.5 }, { x: [-3.0, -2.25], z: [5.96, 6.24], y: N2, zone: 'etages', e: 6.5 },
    { x: [-2.4, 2.75], z: [4.92, 6.15], y: N2, zone: 'etages', e: 6.5 }, { x: [2.6, 4.48], z: [5.25, 6.15], y: N2, zone: 'etages', e: 6 }, { x: [4.12, 4.48], z: [-5.62, 5.4], y: N2, zone: 'etages', e: 5.6 },
    { x: [-3.6, -2.95], z: [4.58, SZb], y: function (x, z) { return N2 + (ROOF - N2) * clamp((SZb - z) / (SZb - SZa), 0, 1); }, zone: 'terrasse', stair: 2, e: 2 },
    // terrasse : le tour de la verrière et du puits de lumière
    { x: [-3.68, -2.92], z: [3.55, 4.66], y: ROOF, zone: 'terrasse', e: 1.1 },
    { x: [-4.6, -3.12], z: [-6.1, 3.72], y: ROOF, zone: 'terrasse', e: 0.62 }, { x: [-4.6, 6.9], z: [-6.1, -5.12], y: ROOF, zone: 'terrasse', e: 0.62 },
    { x: [4.85, 6.9], z: [-6.1, 6.15], y: ROOF, zone: 'terrasse', e: 0.62 }, { x: [-2.35, 6.9], z: [5.85, 6.15], y: ROOF, zone: 'terrasse', e: 0.62 }, { x: [-2.35, 2.75], z: [4.95, 6.15], y: ROOF, zone: 'terrasse', e: 0.62 },
  ];
  // obstacles : [x, z, rayon, y bas, y haut]
  var BLOCKS = [[0, 0, 0.78, 0, 1], [-6.2, -0.82, 1.35, -3, 0], [-5.9, 1.05, 0.55, -3, 0], [-5.55, 6.35, 0.5, -3, 0.2], [6.12, -2.97, 0.48, 9, 10]];
  [-1, 1].forEach(function (a) {
    [-1.29, 1.29, -2.8, 2.8].forEach(function (z) { BLOCKS.push([a * 2.6, z, 0.33, 0, 1]); });                                   // colonnes du patio
    [-1, 1].forEach(function (b) { BLOCKS.push([a * 1.29, b * 4.37, 0.33, 0, 1], [a * 2.54, b * 4.3, 0.42, 0, 1]); });
    [[HS - 0.15, 0.36], [HMID, 0.42], [HN + 0.15, 0.36]].forEach(function (q) { BLOCKS.push([a * (HX + 0.2), q[0], q[1], 0, 1]); });   // piles de la salle
  });

  // Escaliers guidés : dès qu'on pose le pied sur une volée, on la suit jusqu'au palier.
  var STAIRS = [
    [[-4.18, 4.05, 0], [-4.2, SZa, 0], [-4.2, SZb, YM1], [-4.2, 6.12, YM1], [-3.27, 6.12, YM1], [-3.27, SZb, YM1], [-3.27, SZa, UP], [-3.35, 4.2, UP]],
    [[-4.2, 4.3, UP], [-4.2, SZa, UP], [-4.2, SZb, N2], [-4.1, 6.1, N2], [-3.45, 6.1, N2]],
    [[-3.27, 6.08, N2], [-3.27, SZb, N2], [-3.27, SZa, ROOF], [-3.3, 3.6, ROOF]],
  ];
  function pathLen(pts) { var L = 0; for (var i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]); return L; }
  function pathAt(pts, d) {
    for (var i = 1; i < pts.length; i++) {
      var a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      if (d <= l || i === pts.length - 1) { var t = l ? clamp(d / l, 0, 1) : 1; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, b[0] - a[0], b[1] - a[1]]; }
      d -= l;
    }
    return pts[pts.length - 1];
  }
  function startStair(k, fromX, fromZ, fromY) {
    var pts = STAIRS[k].slice(), a = pts[0], b = pts[pts.length - 1];
    var da = Math.hypot(fromX - a[0], fromZ - a[1], fromY - a[2]), db = Math.hypot(fromX - b[0], fromZ - b[1], fromY - b[2]);
    if (db < da) pts.reverse();
    me.path = { pts: pts, d: 0, len: pathLen(pts) }; target = null;
  }

  function areaY(a, x, z) { return typeof a.y === 'function' ? a.y(x, z) : a.y; }
  function standAt(x, z, curY) {
    for (var i = 0; i < BLOCKS.length; i++) { var b = BLOCKS[i]; if (curY > b[3] - 0.5 && curY < b[4] + 0.4 && Math.hypot(x - b[0], z - b[1]) < b[2]) return null; }
    var best = null;
    AREAS.forEach(function (a, i) {
      if (x < a.x[0] || x > a.x[1] || z < a.z[0] || z > a.z[1]) return;
      var y = areaY(a, x, z);
      if (Math.abs(y - curY) > 0.75) return;
      if (!best || Math.abs(y - curY) < Math.abs(best.y - curY)) best = { y: y, zone: a.zone, stair: a.stair, e: a.e, i: i };
    });
    return best;
  }

  /* ------------------------------------------------------------------ */
  /* Points d'information                                                */
  /* ------------------------------------------------------------------ */

  function stHs(station, id) {
    return function () {
      var s = null, h = null;
      T.stations.forEach(function (x) { if (x.id === station) s = x; });
      s.hotspots.forEach(function (x) { if (x.id === id) h = x; });
      return [h.label, h.fact];
    };
  }
  function fx(title, text) { return function () { return [_(title), _(text)]; }; }
  var LOIN = /minaret|regreg|rabat/;
  // p : place du repère ; v : point de vue d'où l'objet se voit le mieux ; r : point regardé, s'il diffère du repère
  var INFO = [
    { id: 'auvent', v: [-13.6, 1], z: 'parvis', p: [FX - 1.5, 6.35, DOORZ], t: stHs('portail', 'auvent') },
    { id: 'arc', v: [-10.4, 3], z: 'parvis', p: [FX - 0.4, 2.7, DOORZ - 1.15], t: stHs('portail', 'arc') },
    { id: 'frise', v: [-10.6, 4.2], z: 'parvis', p: [FX - 0.4, 4.4, DOORZ + 1.2], t: stHs('portail', 'frise') },
    { id: 'panneau', v: [-7.7, 5.5], z: 'parvis', p: [FX - 0.34, 1.5, DOORZ + 2.68], t: fx(N_('Médersa Abou al-Hassan'), N_('Fondée par le sultan mérinide Abou al-Hassan (r. 1331-1348), la médersa logeait et formait les étudiants venus à Salé.')) },
    { id: 'niche', v: [-10.2, -0.6], z: 'parvis', p: [FX - 1.05, 0.9, -0.82], t: fx(N_('La fontaine de la rue'), N_("Coiffée de tuiles vertes et tapissée de zellige, cette fontaine est accolée à la façade, à côté du portail. Le plan de la médersa publié en 1921 la signale déjà.")) },
    { id: 'mosquee', v: [-10.2, 1.2], z: 'parvis', p: [FX - 6.3, 4.6, 8.6], t: fx(N_('La porte de la Grande Mosquée'), N_("La médersa et la Grande Mosquée de Salé ouvrent sur la même place. Un escalier mène à cette haute porte de pierre sculptée ; la mosquée, plus ancienne, remonte à l'époque almohade.")) },
    { id: 'vasque', v: [0.9, 3], z: 'cour', p: [0, 0.8, 0], t: stHs('cour', 'vasque') },
    { id: 'zellige', v: [0.2, 0.9], z: 'cour', p: [2.2, 1.3, -1.29], t: stHs('cour', 'zellige') },
    { id: 'stuc', v: [1.6, 0.6], z: 'cour', p: [-2.15, 4.5, -2.06], t: stHs('cour', 'stuc') },
    { id: 'cedre', v: [0, 2.9], z: 'cour', p: [0, 6.85, -3.95], t: stHs('cour', 'cedre') },
    { id: 'plaque', v: [-2.95, -3.1], z: 'cour', p: [WX + 0.12, 1.6, -3.3], r: [WX, 2.4, -3.3], t: fx(N_('La plaque de fondation'), N_("Une plaque de marbre, dans la galerie nord-ouest, date l'achèvement de la médersa en 1341-1342.")) },
    { id: 'mihrab', v: [0.35, -7.7], z: 'oratoire', p: [0, 2.3, HN + 0.6], t: fx(N_('Le mihrab'), N_('La niche du mihrab indique la direction de la prière (qibla). Stuc, zellige et calligraphie y sont concentrés.')) },
    { id: 'natte', v: [-3.1, -6.5], z: 'cellule', p: [-4.3, UP + 0.55, -8.3], t: fx(N_('Une cellule de talib'), N_('Les tolba dormaient dans ces petites cellules, logés gratuitement grâce aux biens habous.')) },
    { id: 'ecritoire', v: [-3.4, -7.1], z: 'cellule', p: [-2.8, UP + 0.75, -8.5], t: fx(N_("L'écritoire"), N_('Calame, encrier, papier : on étudiait le Coran, le droit (fiqh) et la grammaire arabe.')) },
    { id: 'galerie', v: [4.35, 2.9], z: 'etages', n: 2, p: [3.95, N2 + 1.25, -0.6], t: fx(N_('La galerie de bois'), N_("En haut de la médersa, un couloir étroit longe un puits de lumière, derrière une balustrade de bois. Il éclaire les étages, dont les chambres n'ont pas de fenêtres sur la cour.")) },
    { id: 'cellules', v: [-3.5, -2.2], z: 'etages', n: 1, p: [-3.5, UP + 1.5, -5.45], t: fx(N_('Des chambres sans vue'), N_("À Salé, les chambres des étudiants n'ont pas de fenêtres donnant sur la cour : une particularité parmi les médersas mérinides.")) },
    { id: 'minaret', v: [-3.9, -2], z: 'terrasse', p: [-49.4, 19.2, 23.6], t: stHs('terrasse', 'minaret') },
    { id: 'regreg', v: [6.1, -1], z: 'terrasse', p: [386, 1.2, -110], t: stHs('terrasse', 'regreg') },
    { id: 'rabat', v: [6.1, -4], z: 'terrasse', p: [262, 17, -302], t: stHs('terrasse', 'rabat') },
  ];
  var dotTex = canvasTex(128, 128, function (g, w, h) {
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(251,246,236,.95)'; g.beginPath(); g.arc(64, 64, 44, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(251,246,236,.7)'; g.lineWidth = 6; g.beginPath(); g.arc(64, 64, 56, 0, TAU); g.stroke();
    g.fillStyle = '#154D3B'; g.font = 'italic 700 58px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('i', 64, 68);
  });
  var seenTex = canvasTex(128, 128, function (g, w, h) {
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(242,224,170,.95)'; g.beginPath(); g.arc(64, 64, 44, 0, TAU); g.fill();
    g.fillStyle = '#8A6420'; g.font = 'italic 700 58px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('i', 64, 68);
  });
  var seen = {};
  // Panneaux d'escalier (texte traduit, redessiné au changement de langue) ; y : niveau d'où on les voit
  var SIGNS = [
    { z: 'cour', y: 0, t: N_('Monter à l’étage'), up: true, p: [-3.9, 2.15, 4.35], si: function () { return me.x < -2.6 && me.z > 2.9; } },
    { z: 'cour', y: 0, t: N_('Monter à l’étage'), up: true, p: [-2.75, 3.0, 3.65], si: function () { return !(me.x < -2.6 && me.z > 2.9); } },
    { z: 'etages', y: UP, t: N_('Monter à la galerie'), up: true, p: [-4.2, UP + 2.0, 4.4] },
    { z: 'etages', y: UP, t: N_('Descendre'), up: false, p: [-3.3, UP + 1.72, 4.4] },
    { z: 'etages', y: N2, t: N_('Monter sur la terrasse'), up: true, p: [-3.27, N2 + 2.0, 5.75] },
    { z: 'etages', y: N2, t: N_('Descendre'), up: false, p: [-4.2, N2 + 1.72, 5.75] },
    { z: 'terrasse', y: ROOF, t: N_('Descendre'), up: false, p: [-3.3, ROOF + 2.3, 3.8] },
  ];
  function drawSigns() {
    SIGNS.forEach(function (sg) {
      var label = (sg.up ? '↑ ' : '↓ ') + _(sg.t);
      var tx = canvasTex(512, 128, function (g, w, h) {
        g.clearRect(0, 0, w, h);
        g.fillStyle = sg.up ? 'rgba(31,110,84,.92)' : 'rgba(42,29,20,.9)';
        var r = 30; g.beginPath(); g.moveTo(r, 6); g.lineTo(w - r, 6); g.quadraticCurveTo(w - 6, 6, w - 6, r); g.lineTo(w - 6, h - r); g.quadraticCurveTo(w - 6, h - 6, w - r, h - 6); g.lineTo(r, h - 6); g.quadraticCurveTo(6, h - 6, 6, h - r); g.lineTo(6, r); g.quadraticCurveTo(6, 6, r, 6); g.fill();
        g.fillStyle = '#FFFFFF'; g.font = '700 52px ' + (T.lang === 'ar' ? '"IBM Plex Sans Arabic",' : '') + 'Manrope, system-ui, sans-serif';
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, w / 2, h / 2 + 2, w - 40);
      });
      if (!sg.sprite) { sg.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, toneMapped: false })); sg.sprite.scale.set(1.05, 0.2625, 1); sg.sprite.renderOrder = 11; sg.sprite.position.set(sg.p[0], sg.p[1], sg.p[2]); scene.add(sg.sprite); if (post) post.overlay(sg.sprite); }
      if (sg.sprite.material.map) sg.sprite.material.map.dispose();
      sg.sprite.material.map = tx; sg.sprite.material.needsUpdate = true;
    });
  }
  drawSigns();
  INFO.forEach(function (h) {
    var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, depthTest: false, transparent: true, toneMapped: false }));
    sp.position.set(h.p[0], h.p[1], h.p[2]); sp.scale.set(0.34, 0.34, 1); sp.renderOrder = 10;
    if (LOIN.test(h.id)) { sp.material.sizeAttenuation = false; sp.scale.set(0.05, 0.05, 1); }
    sp.userData.info = h; h.sprite = sp; sp.visible = false; scene.add(sp); if (post) post.overlay(sp);
  });

  /* ------------------------------------------------------------------ */
  /* Joueur, regard, déplacements                                        */
  /* ------------------------------------------------------------------ */

  // n : hauteur du sol au point d'arrivée
  var START = {
    parvis: { p: [-13, -2.2], n: -1.92, yaw: -2.2, pitch: 0.2 }, cour: { p: [-1.9, 3.7], yaw: -0.45 }, oratoire: { p: [0, -7.2], yaw: 0 },
    etages: { p: [4.3, -5.3], n: N2, yaw: Math.PI, pitch: -0.06 }, cellule: { p: [-3.5, -6.35], n: UP, yaw: 0.05, pitch: -0.16 }, terrasse: { p: [6.2, -5.5], n: ROOF, yaw: 1.9, pitch: -0.05 },
  };
  var NAMES = { parvis: N_('Le parvis'), cour: N_('La cour de lumière'), oratoire: N_('La salle de prière'), etages: N_('Les étages'), cellule: N_('Une cellule de talib'), terrasse: N_('La terrasse') };
  var ORDER = ['parvis', 'cour', 'oratoire', 'etages', 'cellule', 'terrasse'];
  var me = { x: -13, z: -2.2, y: -1.92, yaw: 0, pitch: -0.02, zone: 'parvis', expo: 0.62 }, ici = { e: 0.62, i: 5 }, EXPO = null;
  var ySol = 0, keys = {}, target = null, lastInput = performance.now(), walkHold = 0;
  // Exposition, comme un appareil photo : mesurée d'avance par endroit et par direction (tools/visite/exposer.js) ; me.expo la rejoint peu à peu.
  function expose() {
    var P = EXPO && EXPO[ici.i], s = 0, w = 0, k = ((me.yaw / TAU * 8) % 8 + 8) % 8, a = Math.floor(k), f = k - a, b = (a + 1) % 8; if (!P || !P.length || T.m3d.fixe) return ici.e;
    P.forEach(function (p) { var d = (p[0] - me.x) * (p[0] - me.x) + (p[1] - me.z) * (p[1] - me.z), q = 1 / (d * d + 0.02); s += q * (Math.log(p[2][a % 8]) * (1 - f) + Math.log(p[2][b]) * f); w += q; });
    return Math.exp(s / w);
  }
  if (!/sans-expo/.test(location.search)) fetch(DOSSIER + 'expo.json').then(function (r) { return r.json(); }).then(function (j) { EXPO = j; me.expo = expose(); }).catch(function () {});
  T.m3d = { areas: AREAS, areaY: areaY, oeil: function (p) { uCam.value.copy(p); }, me: me, standAt: function (x, z, y) { return standAt(x, z, y); }, scene: scene, camera: camera, renderer: renderer, poser: function (y, e, z) { me.path = target = null; me.y = ySol = y; ici = standAt(me.x, me.z, y) || ici; if (e) ici.e = e; me.expo = expose(); if (z) setZone(z); } }; // état lisible (tests, débogage)
  function place(id) {
    me.path = null;
    var s = START[id]; me.x = s.p[0]; me.z = s.p[1]; me.yaw = s.yaw; me.pitch = s.pitch || -0.02;
    var st = standAt(me.x, me.z, s.n || 0) || solAu(me.x, me.z, id); me.y = ySol = st ? st.y : s.n || 0; target = null; if (st) { ici = st; me.expo = expose(); }
    setZone(st ? st.zone : id, true);
  }
  function setZone(z, force) {
    if (z === me.zone && !force) return;
    me.zone = z; renderChips(); showTitle(); track('entered', 'zone:' + z);
  }
  function step(dt) {
    if (me.path) {
      var P = me.path; P.d += 1.6 * dt;
      var q = pathAt(P.pts, P.d);
      me.x = q[0]; me.z = q[1]; me.y = q[2]; var sp = standAt(me.x, me.z, me.y); if (sp) ici = sp;
      if (q[3] || q[4]) { var want = Math.atan2(-q[3], -q[4]), dy0 = ((want - me.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI; me.yaw += dy0 * Math.min(1, dt * 5); }
      me.pitch += ((P.pts[P.pts.length - 1][2] > P.pts[0][2] ? 0.25 : -0.3) - me.pitch) * Math.min(1, dt * 3);
      lastInput = performance.now();
      if (P.d >= P.len) { me.path = null; keys = {}; walkHold = 0; me.pitch = -0.02; ySol = me.y; var st0 = standAt(me.x, me.z, me.y); if (st0) { setZone(st0.zone); ici = st0; } }
      return;
    }
    me.y += (ySol - me.y) * Math.min(1, dt * 9);
    var f = 0, s = 0, turn = 0;
    if (keys.f) f += 1; if (keys.b) f -= 1; if (keys.l) s -= 1; if (keys.r) s += 1;
    if (keys.tl) turn += 1; if (keys.tr) turn -= 1;
    if (walkHold) f += walkHold;
    me.yaw += turn * 1.8 * dt;
    var speed = (keys.run ? 3.4 : 1.9) * dt, dx = 0, dz = 0;
    if (f || s) {
      target = null;
      dx = (-Math.sin(me.yaw) * f + Math.cos(me.yaw) * s) * speed;
      dz = (-Math.cos(me.yaw) * f - Math.sin(me.yaw) * s) * speed;
    } else if (target) {
      var tx = target.x - me.x, tz = target.z - me.z, d = Math.hypot(tx, tz);
      if (d < 0.08) target = null;
      else {
        var k = Math.min(1, speed / d); dx = tx * k; dz = tz * k;
        var want = Math.atan2(-tx, -tz), dy = ((want - me.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI;
        me.yaw += dy * Math.min(1, dt * 3);
      }
    }
    if (dx || dz) {
      lastInput = performance.now();
      var moved = false, st = standAt(me.x + dx, me.z + dz, ySol);
      if (st) { me.x += dx; me.z += dz; moved = true; }
      else {
        // glisser le long des murs et se laisser guider dans les portes
        var tries = [0.35, -0.35, 0.7, -0.7, 1.05, -1.05], len = Math.hypot(dx, dz);
        for (var i = 0; i < tries.length && !moved; i++) {
          var a = Math.atan2(dz, dx) + tries[i], ex = Math.cos(a) * len * Math.cos(tries[i]), ez = Math.sin(a) * len * Math.cos(tries[i]);
          var s2 = standAt(me.x + ex, me.z + ez, ySol);
          if (s2) { me.x += ex; me.z += ez; st = s2; moved = true; }
        }
      }
      if (!moved) target = null;
      if (st) {
        if (st.stair != null) { startStair(st.stair, me.x - dx, me.z - dz, me.y); return; }
        ySol = st.y; ici = st; setZone(st.zone);
      }
    }
  }

  // regard : glisser (souris, doigt)
  var stage = $('#stage'), drag = null;
  stage.addEventListener('pointerdown', function (e) {
    drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now() };
    try { stage.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    lastInput = performance.now();
  });
  stage.addEventListener('pointermove', function (e) {
    if (!drag) return;
    var k = 0.0042;
    me.yaw += (e.clientX - drag.x) * k; me.pitch = clamp(me.pitch + (e.clientY - drag.y) * k, -1.2, 1.2);
    drag.x = e.clientX; drag.y = e.clientY; lastInput = performance.now();
  });
  stage.addEventListener('pointerup', function (e) {
    if (!drag) return;
    var click = Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 6 && performance.now() - drag.t < 400;
    drag = null;
    if (click) pick(e.clientX, e.clientY);
  });
  stage.addEventListener('pointercancel', function () { drag = null; });

  var ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  ray.layers.enableAll();   // les points d'information sont sur la couche des repères (voir rendu3d.js)
  // Sols et murs en grands triangles : pour viser le sol et savoir si un repère est caché
  var solide = null;
  function preparerSolide() {
    var P = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
    world.children.forEach(function (m) {
      if (m.material.transparent) return; var p = m.geometry.attributes.position, ix = m.geometry.index.array;
      for (var i = 0; i < ix.length; i += 3) { a.fromBufferAttribute(p, ix[i]); b.fromBufferAttribute(p, ix[i + 1]); c.fromBufferAttribute(p, ix[i + 2]); if (n.crossVectors(b.clone().sub(a), c.clone().sub(a)).length() > 0.07) P.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z); }
    });
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); solide = new THREE.Mesh(g, new THREE.MeshBasicMaterial());
  }
  function pick(cx, cy) {
    ndc.set(cx / window.innerWidth * 2 - 1, -(cy / window.innerHeight) * 2 + 1); ray.far = Infinity;
    ray.setFromCamera(ndc, camera);
    var hit = ray.intersectObjects(INFO.map(function (h) { return h.sprite; }).filter(function (sp) { return sp.visible; }))[0];
    if (hit) { openCard(hit.object.userData.info); return; }
    if (!solide) return; solide.material.side = THREE.FrontSide;
    var all = ray.intersectObject(solide)[0]; if (!all || all.face.normal.y < 0.6) return;
    var p = all.point, st = standAt(p.x, p.z, p.y) || standAt(p.x, p.z, ySol);
    if (st) { target = { x: p.x, z: p.z }; showRing(p); }
  }
  var ring = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.22, 32), new THREE.MeshBasicMaterial({ color: '#F2D58A', transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }));
  ring.rotation.x = -Math.PI / 2; ring.visible = false; scene.add(ring); if (post) post.overlay(ring);
  function showRing(p) { ring.position.set(p.x, p.y + 0.02, p.z); ring.visible = true; ring.userData.t = performance.now(); }

  var KEYMAP = { KeyW: 'f', KeyZ: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', KeyQ: 'l', KeyD: 'r', ArrowLeft: 'tl', ArrowRight: 'tr', ShiftLeft: 'run', ShiftRight: 'run' };
  document.addEventListener('keydown', function (e) {
    if (/INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === 'Escape') { closeCard(); closeList(); return; }
    var k = KEYMAP[e.code]; if (!k || introOpen) return;
    keys[k] = true; e.preventDefault(); lastInput = performance.now();
  });
  document.addEventListener('keyup', function (e) { var k = KEYMAP[e.code]; if (k) keys[k] = false; });
  window.addEventListener('blur', function () { keys = {}; walkHold = 0; });
  // boutons tactiles : avancer / reculer en maintenant
  [['#btn-fwd', 1], ['#btn-back', -1]].forEach(function (b) {
    var el = $(b[0]);
    el.addEventListener('pointerdown', function (e) { e.preventDefault(); walkHold = b[1]; target = null; });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { el.addEventListener(ev, function () { walkHold = 0; }); });
  });

  /* ------------------------------------------------------------------ */
  /* Interface : titre, puces, fiche, liste, langue                       */
  /* ------------------------------------------------------------------ */

  function showTitle() {
    if (introOpen) return;
    var el = $('#place');
    el.innerHTML = '<small>' + esc(_('Marcher dans la médersa')) + '</small><b>' + esc(_(NAMES[me.zone])) + '</b>';
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  }
  function renderChips() {
    $('#chips').innerHTML = ORDER.map(function (id, i) {
      return '<button data-go="' + id + '"' + (id === me.zone ? ' aria-current="true"' : '') + '><b>' + (i + 1) + '</b><span>' + esc(_(NAMES[id])) + '</span></button>';
    }).join('');
    [].forEach.call($('#chips').querySelectorAll('[data-go]'), function (b) { b.onclick = function () { closeCard(); place(b.getAttribute('data-go')); }; });
  }

  var PHOTOS = T.visitePhotos || [];
  function photoFor(id) { for (var i = 0; i < PHOTOS.length; i++) if (PHOTOS[i].hs === id) return PHOTOS[i]; return null; }
  var cardInfo = null, speaking = false;
  function openCard(h) {
    var t = h.t();
    cardInfo = h; seen[h.id] = true; h.sprite.material.map = seenTex; h.sprite.material.needsUpdate = true;
    $('#card-place').textContent = _(NAMES[me.zone]);
    $('#card-title').textContent = t[0];
    $('#card-text').textContent = t[1];
    var ph = photoFor(h.id), fig = $('#card-photo');
    fig.hidden = !ph;
    if (ph) {
      fig.querySelector('img').src = ph.src; fig.querySelector('img').alt = _(ph.cap);
      fig.querySelector('figcaption').innerHTML = esc(_('Photo : {a}', { a: ph.author })) + ' · <a href="' + esc(ph.licUrl) + '" target="_blank" rel="noopener">' + esc(ph.lic) + '</a> · <a href="' + esc(ph.page) + '" target="_blank" rel="noopener">Wikimedia Commons</a>';
    }
    $('#card').hidden = false; setListen(false);
    // regarder le point, au centre de ce que la fiche laisse libre
    var o = h.r || h.p, dx = o[0] - me.x, dz = o[2] - me.z, dy = o[1] - (me.y + EYE), q = $('#card').getBoundingClientRect(), tv = Math.tan(camera.fov * Math.PI / 360), cote = q.width < innerWidth * 0.6;
    var y = Math.atan2(-dx, -dz) + (cote ? Math.atan((q.left + q.width / 2 > innerWidth / 2 ? -1 : 1) * q.width / innerWidth * tv * camera.aspect) : 0), i = Math.atan2(dy, Math.hypot(dx, dz)) - (cote ? 0 : Math.atan(q.height / innerHeight * tv));
    look = { y0: me.yaw, p0: me.pitch, y1: me.yaw + (((y - me.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI), p1: clamp(i, -1.1, 1.1), t0: performance.now() };
    track('viewed', 'info:' + h.id);
  }
  var look = null;
  function closeCard() { $('#card').hidden = true; cardInfo = null; stopSpeech(); }
  $('#card-close').onclick = closeCard;
  function setListen(on) { speaking = on; $('#card-listen').innerHTML = T.icon(on ? 'pause' : 'volume') + '<span>' + esc(on ? _('Arrêter') : _('Écouter')) + '</span>'; }
  function stopSpeech() { if (window.speechSynthesis) window.speechSynthesis.cancel(); setListen(false); }
  $('#card-listen').onclick = function () {
    if (speaking) return stopSpeech();
    if (!cardInfo || !window.speechSynthesis) return;
    var t = cardInfo.t(), u = new SpeechSynthesisUtterance(t[0] + '. ' + t[1]);
    u.lang = T.lang === 'ar' ? 'ar-MA' : T.lang === 'en' ? 'en-GB' : 'fr-FR';
    u.onend = u.onerror = function () { setListen(false); };
    window.speechSynthesis.cancel(); window.speechSynthesis.speak(u); setListen(true);
  };

  function closeList() { $('#list').hidden = true; }
  $('#btn-list').onclick = function () {
    var l = $('#list'); l.hidden = !l.hidden; if (l.hidden) return;
    var ul = $('#list-items'); ul.innerHTML = '';
    INFO.forEach(function (h) {
      var li = document.createElement('li'), b = document.createElement('button');
      b.innerHTML = '<span class="dot">i</span><span>' + esc(h.t()[0]) + '</span>' + (seen[h.id] ? T.icon('check') : '');
      b.onclick = function () { closeList(); goToInfo(h); };
      li.appendChild(b); ul.appendChild(li);
    });
  };
  $('#list-close').onclick = closeList;
  // aller au point de vue d'un point d'information, puis l'ouvrir
  function solAu(x, z, zone, n) {
    if (zone !== 'parvis') return standAt(x, z, zone === 'terrasse' ? ROOF : n === 2 ? N2 : n === 1 || zone === 'cellule' ? UP : 0);
    for (var y = 1, s; y > -6; y -= 0.6) if ((s = standAt(x, z, y)) && s.zone === zone) return s;   // la rue est en pente
    return null;
  }
  function goToInfo(h) {
    var st = solAu(h.v[0], h.v[1], h.z, h.n);
    if (st) { me.path = null; target = null; me.x = h.v[0]; me.z = h.v[1]; me.y = ySol = st.y; ici = st; setZone(st.zone); }
    openCard(h);
    if (st) { me.yaw = look.y1; me.expo = expose(); me.yaw = look.y0 = look.y1 + 0.3; me.pitch = look.p0 = look.p1 * 0.6; }
  }

  function closeLang() { var m = $('.lang-menu'); if (m) m.remove(); }
  $('#btn-lang').onclick = function (e) {
    e.stopPropagation();
    if ($('.lang-menu')) return closeLang();
    var m = document.createElement('div'); m.className = 'lang-menu'; m.innerHTML = T.langSwitch('vertical'); document.body.appendChild(m);
  };
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-setlang]');
    if (b) { e.preventDefault(); closeLang(); var l = b.getAttribute('data-setlang'); if (l !== T.lang) { T.setLang(l); track('changed', 'lang:' + l); } return; }
    if (!e.target.closest('.lang-menu')) closeLang();
  });
  function renderStatic() {
    T.translateDOM(document);
    document.title = _('Marcher dans la médersa') + ' · ' + _('Médersa Mérinide de Salé') + ' · ' + _('Talib 1341');
    $('#lang-code').textContent = T.langMeta().short;
    $('#intro-lang').innerHTML = T.langSwitch('on-dark');
  }
  T.onLang(function () { stopSpeech(); renderStatic(); renderChips(); showTitle(); drawSigns(); if (cardInfo) openCard(cardInfo); });
  $('#btn-full').onclick = function () {
    var d = document;
    if (d.fullscreenElement) d.exitFullscreen && d.exitFullscreen(); else d.documentElement.requestFullscreen && d.documentElement.requestFullscreen();
  };

  /* ------------------------------------------------------------------ */
  /* Accueil, chargement, boucle                                         */
  /* ------------------------------------------------------------------ */

  var introOpen = true;
  document.body.classList.add('intro-open');
  var pret = false, images = false;
  function avancer(k) { var e = $('#intro-pct'); if (e) e.textContent = Math.round(k * 100) + ' %'; }
  function ouvrir() {
    if (!pret || !images) return; avancer(1); world.visible = true; INFO.concat(SIGNS).forEach(function (h) { h.sprite.visible = false; }); capturer(); $('#intro-go').disabled = false; $('#intro-status').hidden = true; document.body.classList.add('decor-pret');   // les repères, absents des reflets, reviennent ensuite un à un
  }
  manager.onProgress = function (u, n, total) { if (pret) avancer(0.6 + 0.4 * n / total); };
  manager.onLoad = function () { if (pret && !images) { images = true; ouvrir(); } };
  setTimeout(function () { if (pret && !images) { images = true; ouvrir(); } }, 25000);   // filet de sécurité : une image peut manquer
  decor(function (k) { avancer(0.6 * k); }).then(function (b) { construire(b); preparerSolide(); pret = true; }).catch(function (e) {
    if (window.console) console.error(e); $('#intro').hidden = true; $('#fallback .lead').textContent = _('Le décor de la visite n’a pas pu être chargé. Vérifiez votre connexion, puis rechargez la page.'); $('#fallback').hidden = false;
  });
  $('#intro-go').onclick = function () {
    if (!reduce && !START[startId]) me.yaw = START.parvis.yaw;
    $('#intro').hidden = true; introOpen = false; document.body.classList.remove('intro-open');
    lastInput = performance.now(); showTitle(); track('launched', 'visite3d');
    var h = $('#hint'); h.hidden = false; setTimeout(function () { h.hidden = true; }, 8000);
  };

  function resize() {
    var w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h); camera.aspect = w / h; jet.material.uniforms.h.value = h * renderer.getPixelRatio() / 2;
    camera.fov = w / h < 0.8 ? 82 : 70; camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize); resize();

  var startId = (location.hash || '').replace('#', '');
  renderStatic();
  place(START[startId] ? startId : 'parvis');

  var last = performance.now(), mapCtx = $('#map3d').getContext('2d');
  function drawMap() {
    var c = mapCtx, W = 180, H = 150, s = 5, ox = 80, oz = 76;
    c.clearRect(0, 0, W, H);
    function R(x0, x1, z0, z1, col) { c.fillStyle = col; c.fillRect(ox + x0 * s, oz + z0 * s, (x1 - x0) * s, (z1 - z0) * s); }
    R(-15.5, WX - TH, -15, 8.3, 'rgba(251,246,236,.10)');
    c.fillStyle = 'rgba(251,246,236,.22)'; c.beginPath();
    [[WX, HN], [xE(HN), HN], [XS, SZ], [WX, SZ]].forEach(function (p, i) { c[i ? 'lineTo' : 'moveTo'](ox + p[0] * s, oz + p[1] * s); }); c.closePath(); c.fill();
    R(-CX, CX, -CZ, CZ, 'rgba(201,154,59,.32)'); R(WX, xE(HN), HN, HS, 'rgba(251,246,236,.16)');
    R(WX, -CX, VZ1, SZ, 'rgba(31,21,14,.35)');
    c.save(); c.translate(ox + me.x * s, oz + me.z * s); c.rotate(-me.yaw);
    c.fillStyle = 'rgba(201,154,59,.45)'; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 22, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5); c.closePath(); c.fill();
    c.fillStyle = '#F2D58A'; c.beginPath(); c.arc(0, 0, 4.5, 0, TAU); c.fill(); c.restore();
  }
  // Chaque repère n'apparaît que dans son lieu, et jamais à travers un mur : un rayon par image, à tour de rôle.
  var tour = 0, dir = new THREE.Vector3();
  function reperes() {
    if (T.m3d.nu) { INFO.forEach(function (h) { h.sprite.visible = false; }); SIGNS.forEach(function (g) { if (g.sprite) g.sprite.visible = false; }); return; }   // captures sans repères
    var ici = INFO.filter(function (h) { var ok = h.z === me.zone && (!h.n || Math.abs((h.n === 2 ? N2 : UP) - me.y) < 1.2); if (!ok) h.sprite.visible = false; return ok; })
      .concat(SIGNS.filter(function (g) { var ok = g.sprite && !me.path && g.z === me.zone && Math.abs(g.y - me.y) < 1.2 && (!g.si || g.si()); if (!ok && g.sprite) g.sprite.visible = false; return ok; }));
    if (ici.length && solide) {
      var h = ici[tour++ % ici.length], d = dir.copy(h.sprite.position).sub(camera.position).length(); dir.divideScalar(d);
      ray.set(camera.position, dir); ray.far = d - (LOIN.test(h.id) ? 8 : 0.45); solide.material.side = THREE.DoubleSide;
      h.sprite.visible = (!h.id && d < 4.5) || !ray.intersectObject(solide).length;   // au pied d'un escalier, son panneau reste toujours lisible
    }
  }
  var bob = 0;
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!introOpen) step(dt);
    if (look && !me.path) {
      var k = Math.min(1, (now - look.t0) / 700), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      me.yaw = look.y0 + (look.y1 - look.y0) * e; me.pitch = look.p0 + (look.p1 - look.p0) * e;
      if (k >= 1 || drag) look = null;
    }
    if (introOpen && !reduce && !START[startId]) me.yaw = START.parvis.yaw + Math.sin(now / 9000) * 0.16;   // face au portail pendant l'accueil
    var moving = keys.f || keys.b || keys.l || keys.r || walkHold || target || me.path;
    bob = moving && !reduce ? bob + dt * 9 : bob * 0.9;
    camera.position.set(me.x, me.y + EYE + (moving && !reduce ? Math.sin(bob) * 0.025 : 0), me.z);
    camera.rotation.set(me.pitch, me.yaw, 0);
    me.expo *= Math.pow(expose() / me.expo, Math.min(1, dt * 1.7)); renderer.toneMappingExposure = me.expo;   // l'œil s'habitue en une à deux secondes
    ciel.position.copy(camera.position); uCam.value.copy(camera.position); uT.value = now / 1000; jet.visible = me.y > -0.5 && Math.hypot(me.x, me.z) < 14;
    if (ring.visible && now - ring.userData.t > 1200) ring.visible = false;
    halos.forEach(function (h, i) { h.material.opacity = Math.min(1, me.expo / 7) * (0.80 + 0.07 * Math.sin(now * 0.011 + i * 2.1) + 0.05 * Math.sin(now * 0.027 + i)); });   // flamme qui vacille
    reperes();
    renderer.render(scene, camera);
    if (post) post.render();
    drawMap();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
