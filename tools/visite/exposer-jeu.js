/*
 * Dernière étape des intérieurs du jeu : règle l'exposition comme le ferait l'œil. Partout où l'on marche dans la cour, la
 * salle de prière, les étages et la chambre, mesure la clarté de la vue dans huit directions. La vue médiane de chaque lieu
 * garde l'exposition réglée à la main (e, dans assets/js/monde3d.js) ; une vue plus sombre l'ouvre, une vue plus claire la
 * ferme, en partie seulement. Écrit assets/jeu/cour/expo.json et assets/jeu/etages/expo.json, lus par monde3d.js.
 *
 *   python3 -m http.server 8765        (à la racine du dépôt)
 *   node tools/visite/exposer-jeu.js [cour|etages]
 */
const fs = require('fs'), path = require('path'); const { chromium } = require('playwright');
const DECORS = { cour: ['cour', 'oratoire'], etages: ['etages', 'cellule'] }, PART = { cour: 0.45, oratoire: 0.45, etages: 0.38, cellule: 0.38 };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  await Promise.all(Object.keys(DECORS).filter(d => !process.argv[2] || d === process.argv[2]).map(async d => {
    const pg = await b.newPage({ viewport: { width: 360, height: 240 } }), R = {}; pg.on('pageerror', e => console.log('PAGE', e.message));
    await pg.goto((process.env.BASE || 'http://127.0.0.1:8765') + '/web.html?test'); await pg.waitForFunction(() => window.__talib && window.__talib.W3);
    for (const s of DECORS[d]) {
      await pg.evaluate(async s => { const W = window.__talib.W3; W.showcase(false); W.load(s, null); await W.pret(); }, s);
      R[s] = await pg.evaluate(([s, part]) => {
        const D = window.__talib.W3.debug(), T = THREE, r = D.renderer, plan = D.plans[s], L = 48, H = 32, rt = new T.WebGLRenderTarget(L, H, { type: T.FloatType, magFilter: T.NearestFilter, minFilter: T.NearestFilter }), px = new Float32Array(L * H * 4), cam = new T.PerspectiveCamera(70, 1.5, 0.05, 600), P = [], M = [];
        cam.rotation.order = 'YXZ'; const caches = D.scene.children.filter(o => o.isGroup && o.visible && !D.decors.includes(o)); caches.forEach(o => { o.visible = false; });   // le décor seul
        const libre = (x, z) => plan.walk.some(w => x >= w[0] + 0.22 && x <= w[2] - 0.22 && z >= w[1] + 0.22 && z <= w[3] - 0.22) && !(plan.block || []).some(o => o.r ? Math.hypot(x - o.x, z - o.z) < o.r + 0.22 : x > o[0] - 0.22 && x < o[2] + 0.22 && z > o[1] - 0.22 && z < o[3] + 0.22);
        plan.walk.forEach(w => {
          const x0 = w[0] + 0.24, x1 = w[2] - 0.24, z0 = w[1] + 0.24, z1 = w[3] - 0.24, nx = Math.max(1, Math.round((x1 - x0) / 1.6)), nz = Math.max(1, Math.round((z1 - z0) / 1.6));
          for (let u = 0; u < nx; u++) for (let v = 0; v < nz; v++) {
            const x = x0 + (u + 0.5) / nx * (x1 - x0), z = z0 + (v + 0.5) / nz * (z1 - z0), E = []; if (!libre(x, z) || P.some(p => Math.hypot(p[0] - x, p[1] - z) < 0.5)) continue;
            for (let k = 0; k < 8; k++) {
              cam.position.set(x, (plan.sol ? plan.sol(x, z) : 0) + 1.62, z); cam.rotation.set(-0.04, k * Math.PI / 4, 0); cam.updateMatrixWorld(); D.decor.uCam.value.copy(cam.position); r.setRenderTarget(rt); r.render(D.scene, cam); r.readRenderTargetPixels(rt, 0, 0, L, H, px); r.setRenderTarget(null);
              let t = 0, n = 0; for (let j = 0; j < H; j++) for (let q = 0; q < L; q++) { const o = (j * L + q) * 4, l = 0.2126 * px[o] + 0.7152 * px[o + 1] + 0.0722 * px[o + 2], dx = (q + 0.5) / L - 0.5, dy = (j + 0.5) / H - 0.5, p = 0.35 + Math.exp(-(dx * dx + dy * dy) * 7); t += p * Math.min(1.2, l); n += p; }
              E.push(Math.max(1e-5, t / n)); M.push(E[k]);
            }
            P.push([+x.toFixed(2), +z.toFixed(2), E]);
          }
        });
        caches.forEach(o => { o.visible = true; }); const m0 = M.sort((a, c) => a - c)[M.length >> 1];
        return { m0, n: P.length, l: P.map(p => [p[0], p[1], p[2].map(m => +(plan.e * Math.min(1.8, Math.max(0.4, Math.pow(m / m0, -part)))).toPrecision(3))]) };
      }, [s, PART[s]]);
      console.log(s, R[s].n, 'points, clarté médiane', R[s].m0.toPrecision(3), 'exposition', Math.min(...R[s].l.flatMap(p => p[2])), 'à', Math.max(...R[s].l.flatMap(p => p[2]))); R[s] = R[s].l;
    }
    fs.writeFileSync(path.join(__dirname, '../../assets/jeu', d, 'expo.json'), JSON.stringify(R));
  }));
  await b.close();
})();
