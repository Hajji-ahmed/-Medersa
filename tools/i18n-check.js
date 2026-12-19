#!/usr/bin/env node
/*
 * Vérifie que toutes les chaînes d'interface ont une traduction.
 *   node tools/i18n-check.js          → rapport (clés manquantes / inutilisées)
 *   node tools/i18n-check.js --keys   → liste des clés (texte français source)
 * Les clés sont extraites de _('…'), N_('…') dans le code et de data-i18n* dans les pages.
 */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');

function extract() {
  const keys = new Set();
  const js = ['assets/js/app.js', 'assets/js/web.js', 'assets/js/visite.js', 'assets/js/visite-photos.js', 'assets/js/medersa3d.js', 'assets/js/i18n.js'];
  const re = /\bN?_\(\s*(['"])((?:\\.|(?!\1)[^\\])*)\1/g;
  for (const f of js) {
    const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
    let m;
    while ((m = re.exec(src))) keys.add(m[2].replace(/\\(['"\\])/g, '$1'));
  }
  const reAttr = /data-i18n(?:-[a-z-]+)?="([^"]+)"/g;
  for (const f of ['app.html', 'web.html', 'visite.html', 'visite3d.html']) {
    const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
    let m;
    while ((m = reAttr.exec(src))) keys.add(m[1]);
  }
  return [...keys];
}

const keys = extract();
if (process.argv.includes('--keys')) { console.log(JSON.stringify(keys, null, 1)); process.exit(0); }

global.window = global;
global.document = { documentElement: {}, querySelectorAll: () => [] };
global.localStorage = { getItem: () => null, setItem: () => {} };
global.navigator = { language: 'fr' };
require(path.join(ROOT, 'assets/js/content.js'));
require(path.join(ROOT, 'assets/js/i18n.js'));
let fail = 0;
for (const l of ['ar', 'en']) {
  require(path.join(ROOT, 'assets/js/lang', l + '.js'));
  const d = TALIB.I18N[l] || {};
  const missing = keys.filter((k) => d[k] == null);
  const unused = Object.keys(d).filter((k) => !keys.includes(k));
  // variables {x} identiques dans la source et la traduction
  const badVars = keys.filter((k) => d[k] != null && JSON.stringify((k.match(/\{\w+\}/g) || []).sort()) !== JSON.stringify((String(d[k]).match(/\{\w+\}/g) || []).sort()));
  console.log(`[${l}] ${keys.length - missing.length}/${keys.length} chaînes traduites` + (unused.length ? `, ${unused.length} inutilisées` : '') + (badVars.length ? `, ${badVars.length} variables incohérentes` : ''));
  missing.forEach((k) => console.log('  manquante : ' + k));
  unused.forEach((k) => console.log('  inutilisée : ' + k));
  badVars.forEach((k) => console.log('  variables : ' + k));
  // contenus
  const tr = TALIB.TR[l] || {};
  const B = TALIB.BASE;
  const probs = [];
  B.stations.forEach((s) => {
    const t = tr.stations && tr.stations[s.id];
    if (!t) return probs.push('étape ' + s.id);
    ['title', 'place', 'typeLabel', 'mission', 'duration'].forEach((k) => { if (!t[k]) probs.push(s.id + '.' + k); });
    if (!t.story || t.story.length !== s.story.length) probs.push(s.id + '.story');
    if (!t.page || !t.page.title || !t.page.quote) probs.push(s.id + '.page');
    if (s.fact && !t.fact) probs.push(s.id + '.fact');
    (s.hotspots || []).forEach((h) => { const x = t.hotspots && t.hotspots[h.id]; if (!x || !x.label || !x.fact) probs.push(s.id + '.hotspots.' + h.id); });
    (s.events || []).forEach((e) => { if (!t.events || !t.events[e.order]) probs.push(s.id + '.events.' + e.order); });
    (s.quiz || []).forEach((q, i) => { const x = t.quiz && t.quiz[i]; if (!x || !x.q || !x.explain || !x.options || x.options.length !== q.options.length) probs.push(s.id + '.quiz.' + i); });
  });
  B.badges.forEach((b) => { if (!tr.badges || !tr.badges[b.id] || !tr.badges[b.id].name || !tr.badges[b.id].desc) probs.push('badge ' + b.id); });
  B.profiles.forEach((p) => { if (!tr.profiles || !tr.profiles[p.id]) probs.push('profil ' + p.id); });
  if (!tr.levels || tr.levels.length !== B.levels.length) probs.push('levels');
  if (!tr.facts || tr.facts.length !== B.facts.length) probs.push('facts');
  if (!tr.nour || !tr.nour.intro || !tr.nour.fallback || !tr.nour.suggestions) probs.push('nour');
  B.nour.kb.forEach((e) => { const x = tr.nour && tr.nour.kb && tr.nour.kb[e.id]; if (!x || !x.a || !x.strong || !x.strong.length) probs.push('nour.kb.' + e.id); });
  if (!tr.site || !tr.site.name) probs.push('site');
  console.log(`[${l}] contenus : ` + (probs.length ? probs.length + ' manquants' : 'complets'));
  probs.forEach((p) => console.log('  contenu manquant : ' + p));
  fail += missing.length + badVars.length + probs.length;
}
process.exit(fail ? 1 : 0);
