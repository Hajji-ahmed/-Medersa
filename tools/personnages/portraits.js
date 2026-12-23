/*
 * Images fixes tirées des personnages :
 *   node tools/personnages/portraits.js <dossier de travail> [noms…]   portraits des dialogues (640 px, fond uni ; finis par portraits.py)
 *   node tools/personnages/portraits.js <dossier de travail> ecrits    planchette de l'élève et pages du livre du maître
 * Le dépôt doit être servi à sa racine (python3 -m http.server 8765), avec le dossier de travail dedans.
 */
const fs = require('fs'), path = require('path'); const { chromium } = require('playwright');
const [T, ...N] = process.argv.slice(2), RACINE = path.join(__dirname, '../..'), BASE = (process.env.BASE || 'http://localhost:8765') + '/tools/personnages/', REP = '/' + path.relative(RACINE, path.resolve(T)) + '/gens';
// [côté de la lumière, hauteur du visage (m), recul]
const VUES = { nour: [20, 1.600, 0.92], gardien: [14, 1.645, 0.92], marchand: [20, 0.725, 1.0], maalem: [20, 1.575, 0.92], maitre: [20, 0.712, 1.12], nadhir: [20, 1.625, 1.02], muwaqqit: [20, 1.610, 1.03], joueur: [-18, 1.570, 0.92] };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), pg = await b.newPage({ viewport: { width: 640, height: 640 } }); pg.on('pageerror', e => console.log('PAGE', e.message));
  if (N[0] === 'ecrits') { await pg.goto(BASE + 'ecrits.html'); fs.writeFileSync(path.join(T, 'ecrits.png'), Buffer.from((await pg.evaluate(() => window.pret)).split(',')[1], 'base64')); await b.close(); return; }
  for (const n of N.length ? N : Object.keys(VUES)) {
    const [a, y, d] = VUES[n]; await pg.goto(BASE + 'banc.html?sa=48&n=' + n + '&rep=' + REP); await pg.waitForFunction(() => window.pret || document.title.startsWith('ERREUR'), null, { timeout: 60000 }); if ((await pg.title()).startsWith('ERREUR')) throw new Error(n + ' : ' + await pg.title());
    await pg.evaluate(v => vue(v), { a: a, d: 1.75 * d, y: y, x: 0, z: 0.05, h: 0.03, f: 13.5, sol: 0, fond: '#8d7a62', soleil: 0.55, expo: 0.80, vie: { T: 4, neuf: 1, graine: 5, engage: true } }); await pg.screenshot({ path: path.join(T, 'portrait-' + n + '.png') }); console.log(n);
  }
  await b.close();
})().catch(e => { console.log('ÉCHEC', e.message.slice(0, 300)); process.exit(1); });
