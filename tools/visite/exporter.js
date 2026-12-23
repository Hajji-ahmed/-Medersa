/*
 * Étape 1 de la visite 3D : exporte vers l'atelier de rendu (Blender) les parties modélisées en JavaScript d'après
 * les photos (medersa-reelle.js, avec les outils de outils3d.js) : cour, salle de prière, portail, auvent, portes de cellules.
 *
 *   python3 -m http.server 8765        (à la racine du dépôt)
 *   node tools/visite/exporter.js <dossier de travail>
 *
 * Écrit <dossier>/reelle.json (matières, morceaux), reelle.bin (géométrie) et tex/*.png (textures dessinées).
 */
const fs = require('fs'), path = require('path'); const { chromium } = require('playwright');
const OUT = process.argv[2]; fs.mkdirSync(path.join(OUT, 'tex'), { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--ignore-gpu-blocklist'] }), pg = await b.newPage();
  pg.on('pageerror', e => console.log('PAGE', e.message));
  await pg.goto((process.env.BASE || 'http://localhost:8765') + '/index.html');
  for (const f of ['assets/vendor/three/three.min.js', 'tools/visite/outils3d.js', 'tools/visite/medersa-reelle.js']) await pg.addScriptTag({ url: '/' + f });
  const R = await pg.evaluate(async () => {
    const T = window.TALIB, THREE = window.THREE, W = new THREE.Group(), OU = T.outils3d(W), REEL = T.medersaReelle(OU);
    // plan de 1921 (mètres ; mur est en biais)
    const WX = -4.84, NZ = -5.92, HS = -6.55, HN = -11.35, SZ = 6.41, XE0 = 3.84, XE1 = 4.76, xE = z => XE0 + (z - NZ) * (XE1 - XE0) / (SZ - NZ), CX = 2.6, UP = 4.4, VZ0 = 2.83, VZ1 = 4.47, DOORZ = 3.65;
    const lots = {}, lot = (n, f) => { const g = new THREE.Group(); W.add(g); f(g); lots[n] = g; };
    lot('cour', g => {
      REEL.patio(g, { ouest: false, ouestX: -WX - 0.015, estX: z => xE(z) - 0.015, nordZ: -NZ, sudZ: SZ - 0.015, sudX: -2.766, finO: 2.73 });
      const VX = -CX - 0.2, VL = VX - WX, VM = (VX + WX) / 2;
      REEL.murGalerie(VL, VM, VZ0 + 0.105, 0, g); REEL.murGalerie(VL, VM, VZ0 - 0.105, Math.PI, g); REEL.murGalerie(0.2, VX + 0.004, VZ0, Math.PI / 2, g);
      REEL.murGalerie(DOORZ - 0.82 - VZ0, WX + 0.006, (DOORZ - 0.82 + VZ0) / 2, Math.PI / 2, g); REEL.murGalerie(VZ1 - DOORZ - 0.82, WX + 0.006, (VZ1 + DOORZ + 0.82) / 2, Math.PI / 2, g);
      REEL.murGalerie(SZ - VZ1 - 0.1, -CX - 0.065, (SZ + VZ1 + 0.1) / 2, Math.PI / 2, g);
    });
    lot('salle', g => REEL.salle(g, HS, 0, { D: HS - HN - 0.015, g: -WX - 0.015, d: [xE(HS) - 0.015, XE0 + (HN - NZ) * (XE1 - XE0) / (SZ - NZ) - 0.015] }));
    lot('portail', g => { const r = REEL.rue(g, 0, 0, -3, 3, { HT: 9, passage: true, seul: true }); r.position.y = -0.48; });
    lot('porteFermee', g => REEL.porteCellule(g, 0, 0, false)); lot('porteOuverte', g => REEL.porteCellule(g, 0, 0, true));
    lot('matieres', g => { [REEL.damier(), OU.MAT.bejmat && OU.MAT.bejmat(), REEL.mat.cedre(), REEL.mat.cedreGris(), OU.MAT.cedar(), OU.MAT.cedarDark(), OU.MAT.marble(), OU.MAT.bronze(), OU.MAT.iron(), REEL.mat.stuc(), REEL.mat.pierre(), REEL.mat.enduit(), REEL.mat.platre()].forEach(m => { if (m) g.add(new THREE.Mesh(new THREE.PlaneGeometry(0.01, 0.01), m)); }); });
    await new Promise(r => setTimeout(r, 4000));   // photos chargées
    W.updateMatrixWorld(true);
    const mats = {}, imgs = {}, morceaux = [], blobs = []; let off = 0;
    function push(a) { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); const o = off; blobs.push(u); off += u.length; return o; }
    function tex(t, n) { if (!t || !t.image) return null; const im = t.image; if (im.src) return new URL(im.src).pathname.slice(1); const k = 'js-' + n.replace(/[^\w-]/g, '_'); if (!imgs[k]) imgs[k] = im.toDataURL('image/png'); return 'tex/' + k + '.png'; }
    const nomDe = m => m.name || m.uuid.slice(0, 8);
    function mat(m) { const k = nomDe(m); if (!mats[k]) mats[k] = { couleur: m.color ? [m.color.r, m.color.g, m.color.b] : [1, 1, 1], rug: m.roughness, metal: m.metalness, carte: tex(m.map, k), cote: m.side, transp: m.transparent, opacite: m.opacity, alpha: m.alphaTest, emis: m.emissive ? [m.emissive.r, m.emissive.g, m.emissive.b].map(v => v * m.emissiveIntensity) : null, reflet: m.userData.reflet }; return k; }
    for (const n in lots) lots[n].traverse(o => {
      if (!o.isMesh || !o.visible || (o.material.isMeshBasicMaterial && o.renderOrder === 1) || o.material.visible === false) return;
      const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, nb = o.isInstancedMesh ? o.count : 1, V = P.count, I = g.index, ni = I ? I.count : V, m4 = new THREE.Matrix4(), n3 = new THREE.Matrix3(), v = new THREE.Vector3(), c = new THREE.Color(), mp = o.material.map, neg = [];
      const p = new Float32Array(V * nb * 3), nn = new Float32Array(V * nb * 3), uv = new Float32Array(V * nb * 2), ix = new Uint32Array(ni * nb), co = o.instanceColor ? new Float32Array(V * nb * 3) : null;
      if (mp) mp.updateMatrix(); const u2 = new THREE.Vector2();
      for (let k = 0; k < nb; k++) {
        if (o.isInstancedMesh) { o.getMatrixAt(k, m4); m4.premultiply(o.matrixWorld); } else m4.copy(o.matrixWorld);
        n3.getNormalMatrix(m4); const inv = m4.determinant() < 0; if (co) o.getColorAt(k, c);
        for (let i = 0; i < V; i++) { const j = (k * V + i) * 3; v.fromBufferAttribute(P, i).applyMatrix4(m4); p[j] = v.x; p[j + 1] = v.y; p[j + 2] = v.z; v.fromBufferAttribute(N, i).applyMatrix3(n3).normalize(); nn[j] = v.x; nn[j + 1] = v.y; nn[j + 2] = v.z; if (U) { u2.fromBufferAttribute(U, i); if (mp) u2.applyMatrix3(mp.matrix); uv[(k * V + i) * 2] = u2.x; uv[(k * V + i) * 2 + 1] = u2.y; } if (co) { co[j] = c.r; co[j + 1] = c.g; co[j + 2] = c.b; } }
        for (let i = 0; i < ni; i += 3) { const a = I ? I.getX(i) : i, b2 = I ? I.getX(i + 1) : i + 1, d = I ? I.getX(i + 2) : i + 2, q = k * ni + i; ix[q] = k * V + a; ix[q + 1] = k * V + (inv ? d : b2); ix[q + 2] = k * V + (inv ? b2 : d); }
      }
      morceaux.push({ lot: n, mat: mat(o.material), nv: V * nb, ni: ni * nb, inst: nb, p: push(p), n: push(nn), uv: push(uv), i: push(ix), c: co ? push(co) : -1 });
    });
    const all = new Uint8Array(off); let q = 0; blobs.forEach(u => { all.set(u, q); q += u.length; });
    window.__bin = all; return { mats, imgs, morceaux, taille: off };
  });
  const N = 6e6, parts = []; for (let i = 0; i < R.taille; i += N) parts.push(Buffer.from(await pg.evaluate(([a, n]) => { const u = window.__bin.subarray(a, a + n); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); }, [i, N]), 'base64'));
  fs.writeFileSync(path.join(OUT, 'reelle.bin'), Buffer.concat(parts));
  for (const k in R.imgs) fs.writeFileSync(path.join(OUT, 'tex', k + '.png'), Buffer.from(R.imgs[k].split(',')[1], 'base64'));
  fs.writeFileSync(path.join(OUT, 'reelle.json'), JSON.stringify({ mats: R.mats, morceaux: R.morceaux }));
  const par = {}; R.morceaux.forEach(m => { const o = par[m.lot] = par[m.lot] || [0, 0]; o[0]++; o[1] += m.ni / 3; }); console.log(par, 'matières', Object.keys(R.mats).length, 'textures dessinées', Object.keys(R.imgs).length, (R.taille / 1e6).toFixed(1) + ' Mo');
  await b.close();
})();
