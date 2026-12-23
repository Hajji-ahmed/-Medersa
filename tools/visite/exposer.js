/*
 * Étape 5 de la visite 3D : règle l'exposition comme le ferait un appareil photo. Dans chaque zone où l'on marche,
 * mesure la clarté de la vue dans huit directions et en tire l'exposition : à mi-chemin entre celle réglée à l'œil pour
 * le lieu et celle qu'un posemètre donnerait. Écrit assets/visite/expo.json, lu par assets/js/medersa3d.js.
 *
 *   python3 -m http.server 8765        (à la racine du dépôt)
 *   node tools/visite/exposer.js
 */
const fs = require('fs'), path = require('path'); const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), pg = await b.newPage({ viewport: { width: 360, height: 240 } });
  pg.on('pageerror', e => console.log('PAGE', e.message));
  await pg.goto((process.env.BASE || 'http://127.0.0.1:8765') + '/visite3d.html?sans-expo'); await pg.waitForSelector('#intro-go:not([disabled])', { timeout: 90000 }); await pg.waitForTimeout(500);
  const R = await pg.evaluate(async () => {
    const m = TALIB.m3d, T = THREE, r = m.renderer, L = 48, H = 32, rt = new T.WebGLRenderTarget(L, H, { type: T.FloatType, magFilter: T.NearestFilter, minFilter: T.NearestFilter }), px = new Float32Array(L * H * 4), cam = new T.PerspectiveCamera(66, 1.5, 0.05, 1500); cam.rotation.order = 'YXZ'; m.nu = true; await new Promise(f => setTimeout(f, 300));
    const O = [];
    for (let i = 0; i < m.areas.length; i++) {
      const a = m.areas[i], nx = Math.max(1, Math.round((a.x[1] - a.x[0]) / 1.7)), nz = Math.max(1, Math.round((a.z[1] - a.z[0]) / 1.7)), P = [];
      for (let u = 0; u < nx; u++) for (let v = 0; v < nz; v++) {
        const x = a.x[0] + (u + 0.5) / nx * (a.x[1] - a.x[0]), z = a.z[0] + (v + 0.5) / nz * (a.z[1] - a.z[0]), y = m.areaY(a, x, z), E = [];
        if (!m.standAt(x, z, y)) continue;
        for (let k = 0; k < 8; k++) {
          cam.position.set(x, y + 1.6, z); cam.rotation.set(-0.04, k * Math.PI / 4, 0); cam.updateMatrixWorld(); m.oeil(cam.position); r.setRenderTarget(rt); r.render(m.scene, cam); r.readRenderTargetPixels(rt, 0, 0, L, H, px); r.setRenderTarget(null);
          let s = 0, w = 0; for (let j = 0; j < H; j++) for (let q = 0; q < L; q++) { const o = (j * L + q) * 4, l = 0.2126 * px[o] + 0.7152 * px[o + 1] + 0.0722 * px[o + 2], dx = (q + 0.5) / L - 0.5, dy = (j + 0.5) / H - 0.5, p = 0.35 + Math.exp(-(dx * dx + dy * dy) * 7); s += p * Math.min(1.2, l); w += p; }
          E.push(+Math.min(2.5 * a.e, Math.max(0.35 * a.e, Math.sqrt(a.e * 0.62 * Math.pow(Math.max(s / w, 1e-4) / 0.22, -0.622)))).toPrecision(3));
        }
        P.push([+x.toFixed(2), +z.toFixed(2), E]);
      }
      O.push(P);
    }
    return O;
  });
  await b.close(); fs.writeFileSync(process.argv[2] || path.join(__dirname, '../../assets/visite/expo.json'), JSON.stringify(R)); console.log(R.length, 'zones', R.reduce((n, a) => n + a.length, 0), 'points');
})();
