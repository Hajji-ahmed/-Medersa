/*
 * Talib 1341 — décor éclairé d'avance, commun à la visite 3D (medersa3d.js) et au jeu (monde3d.js).
 * Géométrie, cartes de lumière et horizon sont fabriqués une fois pour toutes par tools/visite/ ; ce fichier les
 * télécharge, reconstruit les objets et les affiche : couleur × lumière, reflets, grain des enduits, ciel, linge au vent.
 */
(function () {
  'use strict';

  var T = window.TALIB = window.TALIB || {}, THREE = window.THREE;
  if (!THREE) return;
  var TAU = Math.PI * 2;

  // Grain fin des enduits et des pierres, plaqué en mètres : les murs restent nets de près
  var GRAIN = /^(fac-rue|enduit|enduit-pale|chaux|chaux-blanche|creme|pierre|pierre-ocre|pierre-mosq|mosq-porte|rue-fontaine|marche|marche-mosq|seuil|seuil-face|seuil-mosq|pavage|terre|terrasse|acrotere|ocre-etage|marbre|crepi-rouge|brique|minaret|pierre-min|bejmat|cadre-stuc|stuc-uni|mur-ville|toit-ville|ruelle)$|^reel:(platre|enduit|pierre|portail|porche|galerie2?|etoile2?|flanc|mihrab|nord|sud|long|stuc|filet|chapiteau)$/;
  // Carte de lumière en gris (tools/visite/paquet.py, planche) : la clarté en haut ; en bas, réduits, rouge/clarté puis bleu/clarté
  var LUMIERE = ['vec3 lumiere(vec2 u) {', ' float l = texture2D(lightMap, vec2(u.x, 1.0 - (1.0 - u.y) * 2048.0 / 3088.0)).r; l *= l; l *= l;', ' vec2 q = vec2((8.0 + u.x * 1008.0) / 2048.0, 1.0 - (2072.0 + (1.0 - u.y) * 1008.0) / 3088.0);',
    ' float r = exp2(texture2D(lightMap, q).r * 2.4 - 1.1), b = exp2(texture2D(lightMap, q + vec2(0.5, 0.0)).r * 4.4 - 3.2); return l * vec3(r, (1.0 - 0.2126 * r - 0.0722 * b) / 0.7152, b); }'].join('\n');
  // Ombre d'un personnage sur le décor : là où il cache le soleil, il ne reste que le jour du ciel (jamais plus clair que la lumière enregistrée)
  var OMBRE = ['uniform sampler2D uOm; uniform vec3 uOmF; uniform float uOmK; varying vec3 vOm;', 'float omb(vec2 u, float z) { return step(z, unpackRGBAToDepth(texture2D(uOm, u))); }',
    'vec3 ombre(vec3 l) { vec3 p = vOm; vec2 b = min(p.xy, 1.0 - p.xy); if (uOmK <= 0.0 || min(b.x, b.y) <= 0.0 || p.z >= 1.0) return l; float z = p.z - 0.0009, n = float(textureSize(uOm, 0).x), s = 0.0; vec2 q = p.xy * n - 0.5, f = fract(q); q = (floor(q) + 0.5) / n;',
    ' for (int y = -1; y <= 2; y++) for (int x = -1; x <= 2; x++) { vec2 w = vec2(x == -1 ? 1.0 - f.x : x == 2 ? f.x : 1.0, y == -1 ? 1.0 - f.y : y == 2 ? f.y : 1.0); s += w.x * w.y * (1.0 - omb(q + vec2(float(x), float(y)) / n, z)); }',
    ' return mix(l, min(l, uOmF), s / 9.0 * uOmK * smoothstep(0.0, 0.06, min(b.x, b.y))); }'].join('\n');

  // Lueur d'une bougie tenue à la main (jeu, la nuit) : elle s'ajoute à la lumière enregistrée ; uBoP : la flamme, uBoC : sa couleur et sa force
  var LUEUR = 'vec3 bN = normalize(cross(dFdx(vMP), dFdy(vMP))), bL = uBoP - vMP; if (dot(bN, uCam - vMP) < 0.0) bN = -bN; outgoingLight += bA * uBoC * max(dot(bN, normalize(bL)), 0.0) / (dot(bL, bL) + 0.04);\n';

  // o : { tactile, calme, boites : volumes des reflets recalés sur les murs, ombre : ombres des personnages (jeu), bougie : lueur que porte le joueur (jeu) }
  function create(renderer, o) {
    o = o || {};
    var coarse = !!o.tactile, reduce = !!o.calme, BOITES = o.boites || {}, MAXANI = Math.min(8, renderer.capabilities.getMaxAnisotropy()), gl2 = renderer.capabilities.isWebGL2;
    var manager = o.manager || new THREE.LoadingManager(), loader = new THREE.TextureLoader(manager), cartes = {}, reflets = [], uT = { value: 0 }, uCam = { value: new THREE.Vector3() };
    var ombre = o.ombre && gl2 ? { uOm: { value: null }, uOmM: { value: new THREE.Matrix4() }, uOmF: { value: new THREE.Vector3(1, 1, 1) }, uOmK: { value: 0 } } : null;
    var bougie = o.bougie && gl2 ? { uBoP: { value: new THREE.Vector3() }, uBoC: { value: new THREE.Vector3() } } : null;
    var LUX = renderer.physicallyCorrectLights ? Math.PI : 1;   // Three.js multiplie déjà par π dans son mode de lumière d'origine
    var ECLAT = 1.6;   // échelle de luminance des images d'horizon

    function canvasTex(w, h, draw) {
      var c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
      var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = MAXANI; return t;
    }
    function image(url, bord, ld) {
      if (cartes[url]) return cartes[url];
      var t = cartes[url] = (ld || loader).load(url); t.encoding = THREE.sRGBEncoding; t.anisotropy = MAXANI;
      if (!bord) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
    }
    function telecharger(url, suivi) {
      return fetch(url).then(function (r) {
        if (!r.ok) throw new Error(url + ' ' + r.status);
        var n = +r.headers.get('content-length') || 0, lu = 0; if (!r.body || !suivi || !n) return r.arrayBuffer();
        var f = r.body.getReader(), l = []; return (function suite() { return f.read().then(function (q) { if (q.done) { var a = new Uint8Array(lu), i = 0; l.forEach(function (c) { a.set(c, i); i += c.length; }); return a.buffer; } l.push(q.value); lu += q.value.length; suivi(Math.min(1, lu / n)); return suite(); }); })();
      });
    }
    // .gz décompressé par le navigateur ; à défaut, la version non compressée
    function fichier(dossier, suivi) {
      if (typeof DecompressionStream === 'undefined') return telecharger(dossier + 'decor.bin', suivi);
      return telecharger(dossier + 'decor.bin.gz', suivi).then(function (b) {
        var u = new Uint8Array(b); if (u[0] !== 0x1f || u[1] !== 0x8b) return b;   // déjà décompressé par le serveur
        return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      });
    }
    var uGrain = { value: null }; if (gl2) { uGrain.value = loader.load('assets/visite/grain.webp'); uGrain.value.wrapS = uGrain.value.wrapT = THREE.RepeatWrapping; uGrain.value.anisotropy = MAXANI; }
    // De près, une photo agrandie devient floue : lecture bicubique et contours raffermis (seulement là où l'image est agrandie)
    var NETTE = ['#define LU(q) textureLod(t, q, 0.0).rgb', 'vec4 nette(sampler2D t, vec2 uv) {',
      'vec2 s = vec2(textureSize(t, 0)), p = uv * s - 0.5, gx = dFdx(p), gy = dFdy(p); vec4 c = texture2D(t, uv); float k = clamp(-0.75 * log2(max(dot(gx, gx), dot(gy, gy))), 0.0, 1.0); if (k <= 0.0) return c;',
      'vec2 i = floor(p), f = p - i, f2 = f * f, f3 = f2 * f, w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0, w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0, w3 = f3 / 6.0, g0 = w0 + w1, g1 = 1.0 - g0, a = (i - 0.5 + w1 / g0) / s, b = (i + 1.5 + w3 / g1) / s;',
      'vec3 fl = g0.y * (g0.x * LU(a) + g1.x * LU(vec2(b.x, a.y))) + g1.y * (g0.x * LU(vec2(a.x, b.y)) + g1.x * LU(b)), n = c.rgb;',
      coarse ? '' : 'vec2 c0 = f * (-0.5 + f * (1.0 - 0.5 * f)), c2 = f * (0.5 + f * (2.0 - 1.5 * f)), c3 = f2 * (0.5 * f - 0.5), cm = 1.0 - c0 - c3, m = (i + 0.5 + c2 / cm) / s, d = (i - 0.5) / s, e = (i + 2.5) / s; float q0 = cm.x * c0.y, q1 = c0.x * cm.y, q2 = cm.x * cm.y, q3 = c3.x * cm.y, q4 = cm.x * c3.y;' +
        'n = (q0 * LU(vec2(m.x, d.y)) + q1 * LU(vec2(d.x, m.y)) + q2 * LU(m) + q3 * LU(vec2(e.x, m.y)) + q4 * LU(vec2(m.x, e.y))) / (q0 + q1 + q2 + q3 + q4);',
      'vec3 u = sqrt(max(n, 0.0)); u = max(u + 1.5 * (u - sqrt(fl)), 0.0); return vec4(mix(c.rgb, u * u, k), c.a); }'].join('\n');
    var v3 = function (a) { return new THREE.Vector3(a[0], a[1], a[2]); };

    // Matière éclairée d'avance : couleur × lumière, plus un reflet sur le zellige, les tuiles, le bronze et l'eau.
    function matiere(d, M, H, dossier, ld, nuit) {
      var def = M[d.m], p = { color: new THREE.Color(def.k[0], def.k[1], def.k[2]) }, br = def.br || 0, spec = d.lit === 's', grain = uGrain.value && d.lit !== 's' && GRAIN.test(d.m), net = !!def.carte && gl2, eau = /^(eau|reel:eauv)$/.test(d.m), metal = /^(bronze|cuivre|laiton|laiton-uni|laiton-vieux|patine|dorure)$/.test(d.m), sale = d.m === 'verre' && !!uGrain.value, boite = BOITES[d.z], om = ombre && !nuit && (d.lit === 'l' || d.lit === 'q'), bo = nuit && bougie && d.m !== 'flamme';
      if (def.carte) p.map = image(def.carte, false, ld);
      if (d.c4) p.vertexColors = true;
      var m = new THREE.MeshBasicMaterial(p); m.name = d.m; m.fog = false;
      if (d.lit === 'l') { m.lightMap = image(dossier + 'lum-' + d.c + (coarse ? '-m' : '') + '.webp', true, ld); m.lightMap.encoding = THREE.LinearEncoding; if (gl2) m.lightMap.format = THREE.RedFormat; m.lightMapIntensity = LUX * H.maxi[d.c]; }
      if (d.lit === 'q') { m.lightMap = image(dossier + 'lum-bois.webp', true, ld); m.lightMap.minFilter = THREE.LinearFilter; m.lightMap.generateMipmaps = false; m.lightMap.anisotropy = 1; m.lightMapIntensity = LUX * H.maxi.bois; }
      if (d.m === 'verre') { m.transparent = true; m.side = THREE.DoubleSide; m.depthWrite = false; br = 1.5; }
      if (eau) { m.color.setRGB(0.020, 0.040, 0.037); m.transparent = true; m.opacity = d.m === 'eau' ? 0.42 : 0.15; m.depthWrite = false; br = 1.2; }
      if (d.m === 'flamme') m.color.setRGB(2.4, 1.25, 0.42);
      if (!gl2) m.extensions = { derivatives: true };   // dFdx et dFdy sur les vieux navigateurs
      var pos = br || grain || bo, u = { uC: { value: d.c4 ? d.c4[1] : 1 }, uEnv: { value: null }, uBr: { value: br * (metal ? 1.35 : 1.6) }, uFlou: { value: 1 + 6 * Math.min(1, def.rug || 0.3) }, uPoli: { value: def.rug >= 0.6 ? Math.max(0, 0.96 - def.rug) : 0.96 }, uOcc: { value: spec ? 1e3 : metal ? 10 : 5 }, uT: uT, uCam: uCam, uGrain: uGrain };
      if (br && boite) { u.uB0 = { value: v3(boite[0]) }; u.uB1 = { value: v3(boite[1]) }; u.uBc = { value: v3(boite[2]) }; }
      if (bo) { u.uBoP = bougie.uBoP; u.uBoC = bougie.uBoC; }
      if (om) { u.uOm = ombre.uOm; u.uOmM = ombre.uOmM; u.uOmK = ombre.uOmK; u.uOmF = { value: ombre.uOmF.value.clone().divideScalar(d.lit === 'l' ? H.maxi[d.c] : H.maxi.bois) }; m.userData.fond = u.uOmF; m.userData.maxi = d.lit === 'l' ? H.maxi[d.c] : H.maxi.bois; }
      m.onBeforeCompile = function (sh) {
        for (var k in u) sh.uniforms[k] = u[k];
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uC;' + (pos ? '\nvarying vec3 vMP;' : '') + (br ? '\nvarying vec3 vMN;' : '') + (om ? '\nuniform mat4 uOmM; varying vec3 vOm;' : ''))
          .replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_COLOR\n vColor.xyz = vColor.xyz * vColor.xyz * uC;\n#endif' + (pos ? '\n vMP = position;' : '') + (br ? '\n vMN = normal;' : '') + (om ? '\n vOm = (uOmM * vec4(position, 1.0)).xyz;' : ''));
        if (d.vent) sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 vent; uniform float uT;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.xz += vent.xy * (0.6 + 0.4 * sin(uT * 0.41 + vent.z * 0.23)) * (0.05 + 0.07 * sin(uT * 1.7 + vent.z + vent.w) + 0.03 * sin(uT * 4.1 + vent.z * 2.1 + vent.w * 1.7));');
        if (d.lit === 'l') sh.fragmentShader = sh.fragmentShader.replace('#include <lightmap_pars_fragment>', '#include <lightmap_pars_fragment>\n' + LUMIERE + (om ? '\n#include <packing>\n' + OMBRE : '')).replace('texture2D( lightMap, vUv2 )', om ? 'vec4(ombre(lumiere(vUv2)), 1.0)' : 'vec4(lumiere(vUv2), 1.0)');
        else if (om) sh.fragmentShader = sh.fragmentShader.replace('#include <lightmap_pars_fragment>', '#include <lightmap_pars_fragment>\n#include <packing>\n' + OMBRE).replace('texture2D( lightMap, vUv2 )', 'vec4(ombre(texture2D(lightMap, vUv2).rgb), 1.0)');
        if (net) sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + NETTE).replace('#include <map_fragment>', 'diffuseColor *= nette(map, vUv);');
        if (grain) sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uGrain;' + (br ? '' : ' varying vec3 vMP;'))
          .replace('#include <color_fragment>', '#include <color_fragment>\n vec3 gN = abs(cross(dFdx(vMP), dFdy(vMP))); vec2 gU = gN.x > max(gN.y, gN.z) ? vMP.zy : gN.y > gN.z ? vMP.xz : vMP.xy;\n diffuseColor.rgb *= 2.0 * texture2D(uGrain, gU * 1.35).g * (0.35 + 1.3 * texture2D(uGrain, gU * 0.043 + 0.31).g) * (0.25 + 1.5 * texture2D(uGrain, gU.yx * 6.1).g);   // de loin, des nuances qui cassent la répétition ; de près, le sable');
        if (bo) sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uBoP, uBoC;' + (br ? '' : ' uniform vec3 uCam;') + (br || grain ? '' : ' varying vec3 vMP;'))
          .replace('#include <color_fragment>', d.lit === 'v' ? 'vec3 bA = diffuseColor.rgb;\n#include <color_fragment>' : '#include <color_fragment>\nvec3 bA = diffuseColor.rgb;')   // aux sommets, la couleur contient déjà la lumière enregistrée
          .replace('#include <output_fragment>', LUEUR + '#include <output_fragment>');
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
      m.customProgramCacheKey = function () { return 'v' + (net ? 1 : 0) + (grain ? 1 : 0) + (d.lit === 'v' ? 1 : d.lit === 'l' ? 2 : 0) + (br ? 1 : 0) + (eau ? 1 : 0) + (d.m === 'verre' ? 1 : 0) + (m.transparent ? 1 : 0) + (metal ? def.carte ? 2 : 1 : 0) + (br && boite ? 1 : 0) + (d.vent ? 1 : 0) + (om ? 'o' : '') + (bo ? 'b' : ''); };
      if (br) reflets.push({ u: u.uEnv, z: d.z, d: dossier });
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
    function construire(buf, dossier, world, ld, nuit) {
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
        var m = new THREE.Mesh(g, matiere(d, H.mat, H, dossier, ld, nuit)); m.matrixAutoUpdate = false; if (m.material.transparent) { m.renderOrder = 2; m.raycast = function () {}; } world.add(m);
      });
      return world;
    }

    // Nuit claire : lune presque pleine et étoiles semées sur une grille (une par case, clartés très inégales), à peine scintillantes
    var NUIT = ['varying vec3 vD; uniform vec3 S; uniform float uT; vec3 h3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }',
      'vec3 astres(vec3 d, float n, float k) { vec3 a = abs(d), p = a.x > max(a.y, a.z) ? vec3(d.yz / d.x, 1.0 + sign(d.x)) : a.y > a.z ? vec3(d.xz / d.y, 4.0 + sign(d.y)) : vec3(d.xy / d.z, 7.0 + sign(d.z)); vec2 q = p.xy * n, c = floor(q); vec3 h = h3(vec3(c, p.z * 17.0 + n)); float f = pow(h.z, k), r = length(q - c - 0.15 - 0.7 * h.xy) / n, e = 0.0011 + 0.5 * fwidth(r);',
      ' return mix(vec3(0.72, 0.84, 1.0), vec3(1.0, 0.86, 0.70), h.x * h.y * 1.6) * f * smoothstep(e, 0.0, r) * (1.0 + 0.18 * sin(uT * (2.0 + 5.0 * h.y) + 40.0 * h.x)); }',
      'float tache(vec2 p) { return exp(-8.0 * dot(p - vec2(-0.30, 0.34), p - vec2(-0.30, 0.34))) + 0.9 * exp(-9.0 * dot(p - vec2(0.24, 0.42), p - vec2(0.24, 0.42))) + 0.8 * exp(-10.0 * dot(p - vec2(0.40, 0.08), p - vec2(0.40, 0.08))) + 0.7 * exp(-6.0 * dot(p - vec2(-0.42, -0.12), p - vec2(-0.42, -0.12))); }',
      'void main() { vec3 d = normalize(vD); float y = clamp(d.y, 0.0, 1.0); vec3 c = mix(vec3(0.0021, 0.0036, 0.0078), vec3(0.0068, 0.0092, 0.0140), exp(-y * 3.2)); vec3 M = normalize(S), U = normalize(cross(vec3(0.0, 1.0, 0.0), M)), W = cross(M, U); float g = acos(clamp(dot(d, M), -1.0, 1.0)); vec2 m = vec2(dot(d, U), dot(d, W)) / 0.0105; float r = length(m), w = fwidth(r) + 0.02;',
      ' c += (astres(d, 30.0, 26.0) * 0.55 + astres(d, 64.0, 9.0) * 0.05) * smoothstep(0.02, 0.22, d.y) * (1.0 - smoothstep(1.0 + w, 1.0 - w, r)); c += vec3(0.62, 0.74, 1.0) * (0.030 * exp(-g / 0.035) + 0.008 * exp(-g / 0.22));',
      ' c = mix(c, vec3(1.0, 0.95, 0.86) * (0.26 - 0.10 * tache(m)) * smoothstep(1.15, 0.35, length(m - vec2(0.22, 0.05)) - 0.30), smoothstep(1.0 + w, 1.0 - w, r));',
      ' gl_FragColor = vec4(c, 1.0);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0; }'].join('\n');
    // Ciel : dégradé calculé, identique à celui de l'horizon peint (tools/visite/ciel.py) ; uniforms.S : direction du soleil. Avec « nuit » : la lune et les étoiles
    function ciel(nuit) {
      var c = new THREE.Mesh(new THREE.SphereGeometry(o.rayonCiel || 1000, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, extensions: { derivatives: !gl2 && !!nuit },
        vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        uniforms: { S: { value: new THREE.Vector3(-0.281, 0.743, -0.609).normalize() }, uT: uT },
        fragmentShader: nuit ? NUIT : ['varying vec3 vD; uniform vec3 S; void main() { vec3 d = normalize(vD); float y = clamp(d.y, 0.0, 1.0);',
          'float a = exp(-y * 9.0) * 0.86, b = exp(-y * 2.4), g = acos(clamp(dot(d, S), -1.0, 1.0));',
          'vec3 c = mix(mix(vec3(0.050, 0.235, 0.92), vec3(0.150, 0.440, 1.14), b), vec3(0.70, 0.90, 1.08), a) + vec3(1.0, 0.93, 0.80) * (0.55 * exp(-g / 0.10) + 0.16 * exp(-g / 0.42)) + vec3(1.0, 0.95, 0.85) * (30.0 * smoothstep(0.011, 0.008, g) + 5.0 * exp(-g / 0.020) + 0.9 * exp(-g / 0.060));',
          'gl_FragColor = vec4(c, 1.0);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0; }'].join('\n') }));
      c.renderOrder = -3; c.raycast = function () {}; c.frustumCulled = false; return c;
    }
    // Horizon : Salé, le Bou Regreg, Rabat et l'océan, rendus à 360° depuis la terrasse (de −26° à +13°)
    function horizon(dossier, ld) {
      return [0, 1].map(function (i) {
        var g = new THREE.SphereGeometry(420, 64, 12, 0, Math.PI, Math.PI * (90 - 13) / 180, Math.PI * 39 / 180), p = g.attributes.position, uv = g.attributes.uv, k;
        for (k = 0; k < p.count; k++) { var lo = Math.PI * (uv.getX(k) + i) - Math.PI, la = (13 - 39 * (1 - uv.getY(k))) * Math.PI / 180; p.setXYZ(k, 420 * Math.sin(lo) * Math.cos(la), 420 * Math.sin(la), -420 * Math.cos(lo) * Math.cos(la)); }
        var t = image(dossier + 'horizon-' + i + (coarse ? '-m' : '') + '.webp', true, ld); t.anisotropy = 4; t.generateMipmaps = !coarse; if (coarse) t.minFilter = THREE.LinearFilter;
        var m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide, depthWrite: false, fog: false })); m.material.color.setScalar(ECLAT); m.position.y = 10.75; m.renderOrder = -2; m.raycast = function () {}; m.frustumCulled = false; return m;
      });
    }
    // Une image à 360° du décor (luminance réelle), prise d'un point : reflets, lumière reçue par les personnages
    function capture(scene, p, n) {
      var tm = renderer.toneMapping, rt = new THREE.WebGLCubeRenderTarget(n, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cc = new THREE.CubeCamera(0.1, 1100, rt);
      renderer.toneMapping = THREE.NoToneMapping; cc.position.set(p[0], p[1], p[2]); uCam.value.copy(cc.position); scene.add(cc); cc.update(renderer, scene); scene.remove(cc); renderer.toneMapping = tm; return rt;
    }
    // Reflets : le lieu lui-même, photographié à 360° une fois le décor chargé ; S : points de prise de vue par lieu ; dossier : ce décor-là seulement
    function capturer(scene, S, defaut, dossier) {
      var C = {}; Object.keys(S).forEach(function (k) { C[k] = capture(scene, S[k], coarse ? 128 : 256).texture; });
      reflets.forEach(function (r) { if (!dossier || r.d === dossier) r.u.value = C[r.z] || C[defaut] || r.u.value; }); return C;
    }
    // Sols et murs en grands triangles : pour viser le sol et savoir si un repère est caché ; garder : matières gardées jusqu'au plus petit triangle
    function solide(world, mini, garder) {
      var P = [], Q = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
      world.children.forEach(function (m) {
        if (m.material.transparent) return; var p = m.geometry.attributes.position, ix = m.geometry.index.array, seuil = garder && garder.test(m.material.name) ? 0 : mini || 0.07;
        for (var i = 0; i < ix.length; i += 3) { a.fromBufferAttribute(p, ix[i]); b.fromBufferAttribute(p, ix[i + 1]); c.fromBufferAttribute(p, ix[i + 2]); if (n.crossVectors(b.clone().sub(a), c.clone().sub(a)).length() > seuil) { P.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z); Q.push(m.material.name); } }
      });
      var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g = new THREE.Mesh(g, new THREE.MeshBasicMaterial()); g.userData.matieres = Q; return g;   // Q : la matière de chaque triangle
    }
    // Halo des flammes ; l : [x, y, z, force]
    function halos(l) {
      var t = canvasTex(64, 64, function (g) { var r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,226,170,1)'); r.addColorStop(0.12, 'rgba(255,190,110,.55)'); r.addColorStop(0.4, 'rgba(255,150,70,.12)'); r.addColorStop(1, 'rgba(255,140,60,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
      return l.map(function (q) {
        var m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); m.position.set(q[0], q[1], q[2]); m.scale.set(0.75 * q[3], 0.75 * q[3], 1); m.raycast = function () {}; m.renderOrder = 4; m.userData.k = q[3]; return m;
      });
    }
    // Jet du bassin : neuf filets d'eau lancés par la fleur de bronze, étirés par la vitesse puis brisés en gouttes (photo de la fontaine)
    function jet() {
      var n = coarse ? 260 : 560, F = 9, a = new Float32Array(n * 4), b = new Float32Array(n * 2), i, g = new THREE.InstancedBufferGeometry();
      for (i = 0; i < n; i++) { var f = i % F, d = 1 - Math.pow(Math.random(), 2.2); a[i * 4] = Math.random(); a[i * 4 + 1] = (f + 0.35 * Math.sin(f * 7.1)) / F * TAU + (Math.random() - 0.5) * 0.16; a[i * 4 + 2] = (f ? 0.17 + 0.17 * Math.abs(Math.sin(f * 2.3)) : 0.02) + (Math.random() - 0.5) * 0.05; a[i * 4 + 3] = 0.90 + 0.09 * Math.sin(f * 3.7) + (Math.random() - 0.5) * 0.05; b[i * 2] = 0.35 + 0.65 * d; b[i * 2 + 1] = Math.random() * TAU; }
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('a', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('b', new THREE.InstancedBufferAttribute(b, 2)); g.instanceCount = n;
      var m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: uT, h: { value: 400 } },
        vertexShader: 'attribute vec4 a; attribute vec2 b; uniform float t, h; varying vec2 vQ; varying float vA; vec3 ou(float T) { vec2 e = vec2(cos(a.y), sin(a.y)); float d = smoothstep(0.22, 0.70, T); return vec3(e.x * a.z * T + 0.030 * d * sin(b.y), 0.146 + 2.75 * a.w * T - 4.75 * T * T, e.y * a.z * T + 0.030 * d * cos(b.y * 1.7)); }' +
          'void main() { float T = fract(a.x + t * 1.42) * 0.70; vec3 p = ou(T), q = ou(max(T - mix(0.020, 0.009, smoothstep(0.08, 0.35, T)), 0.0)); float r = length(p.xz), bas = r < 0.285 ? 0.036 : -0.078; vA = b.x * step(bas, p.y) * (1.0 - 0.35 * smoothstep(0.30, 0.70, T)); vQ = position.xy;' +
          ' vec4 A = projectionMatrix * modelViewMatrix * vec4(p, 1.0), B = projectionMatrix * modelViewMatrix * vec4(q, 1.0), C = mix(B, A, position.y); float k = projectionMatrix[1][1] / projectionMatrix[0][0]; vec2 d = (A.xy / A.w - B.xy / B.w) * vec2(k, 1.0); float l = length(d); d = l > 1e-5 ? d / l : vec2(0.0, 1.0);' +
          ' float w = max((0.0010 + 0.0022 * b.x * smoothstep(0.10, 0.45, T)) * projectionMatrix[1][1], 0.8 / h * C.w); vA *= min(1.0, 0.0026 * projectionMatrix[1][1] / w + 0.25); C.xy += vec2(-d.y / k, d.x) * position.x * w + vec2(d.x / k, d.y) * (position.y - 0.5) * w * 2.0; gl_Position = C; }',
        fragmentShader: 'varying vec2 vQ; varying float vA; void main() { float c = 1.0 - vQ.x * vQ.x, e = smoothstep(0.0, 0.18, vQ.y) * smoothstep(1.0, 0.82, vQ.y); gl_FragColor = vec4(vec3(0.24, 0.27, 0.29) * (0.55 + 0.9 * vA), c * e * vA * 0.85);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}' }));
      m.frustumCulled = false; m.renderOrder = 3; m.raycast = function () {}; return m;
    }
    // Tout un lieu en une fois (jeu) : renvoie, quand la géométrie et toutes ses images sont prêtes, un groupe à montrer ; nuit : ses murs reçoivent la lueur de la bougie
    function lieu(dossier, horizons, suivi, nuit) {
      var images = new THREE.LoadingManager(), ld = new THREE.TextureLoader(images), g = new THREE.Group(), k1 = 0, k2 = 0; g.name = dossier;
      function dire() { if (suivi) suivi(0.55 * k1 + 0.45 * k2); }
      images.onProgress = function (u, n, total) { k2 = n / total; dire(); };
      var ims = new Promise(function (ok) { images.onLoad = ok; setTimeout(ok, 30000); });   // filet de sécurité : une image peut manquer
      images.itemStart(dossier);   // tient l'attente ouverte jusqu'à la fin de la construction
      if (horizons) horizon(horizons, ld).forEach(function (m) { g.add(m); });
      return fichier(dossier, function (k) { k1 = k; dire(); }).then(function (b) { var w = new THREE.Group(); construire(b, dossier, w, ld, nuit); images.itemEnd(dossier); g.add(w); g.userData.decor = w; return ims; }).then(function () { return g; });
    }

    return { manager: manager, loader: loader, uT: uT, uCam: uCam, ombre: ombre, bougie: bougie, reflets: reflets, canvasTex: canvasTex, image: image, telecharger: telecharger, fichier: fichier, construire: construire, ciel: ciel, horizon: horizon, capture: capture, capturer: capturer, solide: solide, halos: halos, jet: jet, lieu: lieu };
  }

  // Relief de la rue, mètres, repère de la médersa (x vers l'est, z vers le sud ; origine au centre du patio)
  var DOORZ = 3.65, FX = -5.24;   // axe de la porte, nu de la façade
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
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

  T.decor3d = { create: create, plan: { solRue: solRue, solPlace: solPlace } };
})();
