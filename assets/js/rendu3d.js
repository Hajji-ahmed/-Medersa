/*
 * Talib 1341 — rendu plus proche de la photographie, commun à la visite 3D et au jeu :
 *  - occlusion ambiante en espace écran (SSAO) : l'ombre douce qui s'accumule dans les angles,
 *    sous les arcs, entre les colonnes et les sculptures, calculée à partir de la profondeur ;
 *  - léger vignettage, comme sur une photo ;
 *  - reflets du ciel (carte d'environnement) sur le zellige émaillé, l'eau et le bronze.
 * L'occlusion est calculée en basse définition puis lissée et multipliée sur l'image déjà rendue.
 */
(function () {
  'use strict';

  var T = window.TALIB = window.TALIB || {}, THREE = window.THREE;
  if (!THREE) return;

  var VERT = 'varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

  // Occlusion : pour chaque pixel, la position et la normale sont reconstruites depuis la profondeur ;
  // des échantillons en spirale autour du point comptent la géométrie qui le surplombe.
  function aoFrag(samples) {
    return [
      '#include <packing>',
      'varying vec2 vUv;',
      'uniform sampler2D tDepth;',
      'uniform vec2 texel;',
      'uniform mat4 proj;',
      'uniform mat4 projInv;',
      'uniform float radius;',
      'uniform float intensity;',
      'uniform float bias;',
      'float depthAt(vec2 uv) { return unpackRGBAToDepth(texture2D(tDepth, uv)); }',
      'vec3 viewPos(vec2 uv, float d) { vec4 v = projInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return v.xyz / v.w; }',
      'float rnd(vec2 co) { return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453); }',
      'void main() {',
      '  float d = depthAt(vUv);',
      '  if (d > 0.999) { gl_FragColor = vec4(1.0); return; }',
      '  vec3 p = viewPos(vUv, d);',
      '  vec2 ox = vec2(texel.x, 0.0), oy = vec2(0.0, texel.y);',
      '  vec3 r = viewPos(vUv + ox, depthAt(vUv + ox)), l = viewPos(vUv - ox, depthAt(vUv - ox));',
      '  vec3 u = viewPos(vUv + oy, depthAt(vUv + oy)), b = viewPos(vUv - oy, depthAt(vUv - oy));',
      '  vec3 dx = abs(r.z - p.z) < abs(p.z - l.z) ? r - p : p - l;',
      '  vec3 dy = abs(u.z - p.z) < abs(p.z - b.z) ? u - p : p - b;',
      '  vec3 n = normalize(cross(dx, dy));',
      '  float sx = min(0.12, radius * proj[0][0] / -p.z * 0.5), sy = min(0.12 * texel.x / texel.y, radius * proj[1][1] / -p.z * 0.5);',
      // motif de rotation 4 × 4 : le lissage 4 × 4 de la composition en fait la moyenne exacte (pas de grain)
      '  float ang = (mod(floor(gl_FragCoord.x), 4.0) * 4.0 + mod(floor(gl_FragCoord.y), 4.0) + rnd(vUv) * 0.3) / 16.0 * 6.2831853, occ = 0.0;',
      '  for (int i = 0; i < ' + samples + '; i++) {',
      '    float f = (float(i) + 0.5) / ' + samples + '.0, a = ang + float(i) * 2.3999632;',
      '    vec2 s = vUv + vec2(cos(a) * sx, sin(a) * sy) * f;',
      '    if (s.x < 0.0 || s.x > 1.0 || s.y < 0.0 || s.y > 1.0) continue;',
      '    vec3 q = viewPos(s, depthAt(s)) - p;',
      '    float len = length(q);',
      '    occ += max(0.0, dot(n, q / max(len, 1e-4)) - bias) * (1.0 - smoothstep(radius * 0.6, radius * 1.6, len));',
      '  }',
      '  gl_FragColor = vec4(vec3(clamp(1.0 - intensity * occ / ' + samples + '.0, 0.0, 1.0)), 1.0);',
      '}',
    ].join('\n');
  }
  // Composition : occlusion lissée (4 × 4) et vignettage, multipliés sur l'image affichée.
  var MIX_FRAG = [
    'varying vec2 vUv;',
    'uniform sampler2D tAO;',
    'uniform vec2 texel;',
    'uniform float vignette;',
    'uniform float strength;',
    'void main() {',
    '  float ao = 0.0;',
    '  for (int x = 0; x < 4; x++) for (int y = 0; y < 4; y++) ao += texture2D(tAO, vUv + (vec2(float(x), float(y)) - 1.5) * texel).r;',
    '  ao = mix(1.0, ao / 16.0, strength);',
    '  vec2 c = vUv - 0.5;',
    '  float vig = 1.0 - vignette * smoothstep(0.12, 0.62, dot(c, c) * 2.0);',
    '  gl_FragColor = vec4(vec3(ao * vig), 1.0);',
    '}',
  ].join('\n');

  // Objets exclus du calcul : sprites, transparents, découpés (treillis), ciel et décalcomanies.
  function skip(o) {
    if (o.isSprite || o.isPoints || o.isLine) return true;
    if (!o.isMesh) return false;
    if (o.userData && o.userData.noAO) return true;
    var ms = Array.isArray(o.material) ? o.material : [o.material];
    return ms.some(function (m) { return !m || m.transparent || m.alphaTest > 0 || m.isMeshBasicMaterial || m.isShaderMaterial; });
  }

  // opts : { scale : définition relative (0,5 = moitié), samples, radius (m), intensity, vignette }
  function create(renderer, scene, camera, opts) {
    opts = opts || {};
    var gl2 = renderer.capabilities.isWebGL2;
    var scale = opts.scale || 0.5, samples = opts.samples || 12;
    var depthRT = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true });
    var aoRT = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    var depthMat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
    var aoMat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: aoFrag(samples), depthTest: false, depthWrite: false,
      extensions: { derivatives: !gl2 },
      uniforms: {
        tDepth: { value: depthRT.texture }, texel: { value: new THREE.Vector2() },
        proj: { value: new THREE.Matrix4() }, projInv: { value: new THREE.Matrix4() },
        radius: { value: opts.radius || 1.0 }, intensity: { value: opts.intensity || 2.0 }, bias: { value: 0.05 },
      },
    });
    var mixMat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: MIX_FRAG, depthTest: false, depthWrite: false, transparent: true,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor,
      uniforms: { tAO: { value: aoRT.texture }, texel: { value: new THREE.Vector2() }, vignette: { value: opts.vignette === undefined ? 0.22 : opts.vignette }, strength: { value: 1 } },
    });
    var quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), aoMat); quad.frustumCulled = false;
    var post = new THREE.Scene(); post.add(quad);
    var oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    var hidden = null, cc = new THREE.Color(), on = opts.enabled !== false, lent = false, frames = 0, buf = new THREE.Vector2();
    // appareil trop lent (moins de 20 images par seconde en moyenne) : on renonce à l'occlusion, pour de bon
    var perf = { last: 0, sum: 0, n: 0 };
    function watch() {
      var now = performance.now(), dt = now - perf.last; perf.last = now;
      if (dt > 0 && dt < 250) { perf.sum += dt; perf.n++; }
      if (perf.n >= 150) { if (perf.sum / perf.n > 50) { on = false; lent = true; } perf.sum = perf.n = 0; }
    }

    function size() {
      var v = renderer.getDrawingBufferSize(buf), w = Math.max(4, Math.round(v.x * scale)), h = Math.max(4, Math.round(v.y * scale));
      if (depthRT.width !== w || depthRT.height !== h) { depthRT.setSize(w, h); aoRT.setSize(w, h); }
      aoMat.uniforms.texel.value.set(1 / w, 1 / h); mixMat.uniforms.texel.value.set(1 / w, 1 / h);
    }
    // liste des objets à masquer pendant la passe de profondeur (refaite régulièrement : la scène change)
    function refresh() { hidden = []; scene.traverse(function (o) { if (skip(o)) hidden.push(o); }); }

    // Repères d'interface (points d'information, étincelles, panneaux) : couche 1, dessinés après
    // l'occlusion et le vignettage pour rester nets et lisibles.
    var OVERLAY = 1;
    function drawOverlays() {
      var bg = scene.background, ac = renderer.autoClear, au = renderer.shadowMap.autoUpdate;
      scene.background = null; renderer.autoClear = false; renderer.shadowMap.autoUpdate = false;
      camera.layers.set(OVERLAY); renderer.render(scene, camera); camera.layers.set(0);
      scene.background = bg; renderer.autoClear = ac; renderer.shadowMap.autoUpdate = au;
    }

    function render() {
      if (on && opts.adaptive !== false) watch();
      if (!on) { drawOverlays(); return; }
      if (!hidden || ++frames % 30 === 0) refresh();
      size();
      // 1. profondeur, sans fond ni objets transparents (ni nouvelles ombres : elles sont déjà à jour)
      var bg = scene.background, ov = scene.overrideMaterial, ac = renderer.autoClear, ca = renderer.getClearAlpha(), au = renderer.shadowMap.autoUpdate;
      renderer.shadowMap.autoUpdate = false;
      renderer.getClearColor(cc);
      var vis = hidden.map(function (o) { var v = o.visible; o.visible = false; return v; });
      scene.background = null; scene.overrideMaterial = depthMat;
      renderer.setClearColor(0xffffff, 1);
      renderer.setRenderTarget(depthRT); renderer.clear(); renderer.render(scene, camera);
      scene.overrideMaterial = ov; scene.background = bg; renderer.shadowMap.autoUpdate = au;
      hidden.forEach(function (o, i) { o.visible = vis[i]; });
      // 2. occlusion
      aoMat.uniforms.proj.value.copy(camera.projectionMatrix); aoMat.uniforms.projInv.value.copy(camera.projectionMatrixInverse);
      quad.material = aoMat; renderer.setRenderTarget(aoRT); renderer.render(post, oc);
      // 3. multiplication sur l'image affichée
      renderer.setRenderTarget(null); renderer.autoClear = false;
      quad.material = mixMat; renderer.render(post, oc);
      renderer.autoClear = ac; renderer.setClearColor(cc, ca);
      drawOverlays();
    }

    var api = {
      render: render, refresh: refresh,
      overlay: function (o) { o.layers.set(OVERLAY); return o; },
      // essais : affiche l'occlusion seule à la place de l'image
      set debug(v) { mixMat.blending = v ? THREE.NoBlending : THREE.CustomBlending; mixMat.needsUpdate = true; },
      set intensity(v) { aoMat.uniforms.intensity.value = v; },
      set enabled(v) { on = !!v && !lent; }, get enabled() { return on; },
      set strength(v) { mixMat.uniforms.strength.value = v; },
      set radius(v) { aoMat.uniforms.radius.value = v; },
    };
    T.rendu3d.last = api;
    return api;
  }

  // Reflets : la carte d'environnement est tirée du ciel (texture équirectangulaire).
  var pmrem = null, envCache = {};
  function environment(renderer, scene, tex, intensity) {
    if (!tex) { scene.environment = null; return null; }
    if (!pmrem) pmrem = new THREE.PMREMGenerator(renderer);
    var rt = envCache[tex.uuid] || (envCache[tex.uuid] = pmrem.fromEquirectangular(tex));
    scene.environment = rt.texture;
    if (intensity !== undefined) scene.traverse(function (o) {
      (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) { if (m && m.isMeshStandardMaterial) m.envMapIntensity = intensity * (m.userData.reflet === undefined ? 1 : m.userData.reflet); });
    });
    return rt;
  }

  T.rendu3d = { create: create, environment: environment };
})();
