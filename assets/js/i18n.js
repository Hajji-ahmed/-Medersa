/*
 * Langues de Talib 1341 : français (langue source), arabe (droite à gauche), anglais.
 * Le choix est mémorisé sur l'appareil et partagé par la version mobile et la version Web.
 *
 *   _(texte, { n: 3 })  traduit une chaîne d'interface (la clé est le texte français)
 *   N_(texte)           marque une chaîne traduite plus tard, à l'affichage
 *   TALIB.setLang('ar')            applique une langue : contenus, sens d'écriture, polices
 *
 * Les contenus (étapes, quiz, fiches d’Idriss…) sont traduits par identifiant
 * (TALIB.TR.ar, TALIB.TR.en) à partir de la base française de content.js.
 */
window.TALIB = window.TALIB || {};
(function () {
  'use strict';
  var T = window.TALIB;
  var KEY = 'talib1341.lang';

  T.I18N = T.I18N || {};
  T.TR = T.TR || {};
  T.LANGS = [
    { id: 'fr', label: 'Français', short: 'FR', dir: 'ltr', locale: 'fr-FR', speech: 'fr-FR' },
    { id: 'ar', label: 'العربية', short: 'ع', dir: 'rtl', locale: 'ar-MA', speech: 'ar-SA' },
    { id: 'en', label: 'English', short: 'EN', dir: 'ltr', locale: 'en-GB', speech: 'en-GB' },
  ];
  T.lang = 'fr';

  function meta(l) { for (var i = 0; i < T.LANGS.length; i++) if (T.LANGS[i].id === l) return T.LANGS[i]; return null; }
  T.langMeta = function (l) { return meta(l || T.lang) || T.LANGS[0]; };

  T._ = function (s, vars) {
    var d = T.I18N[T.lang];
    var out = (d && d[s] != null) ? d[s] : s;
    if (vars) out = String(out).replace(/\{(\w+)\}/g, function (m, k) { return vars[k] != null ? vars[k] : m; });
    return out;
  };
  T.N_ = function (s) { return s; };

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function applyTR(b, tr) {
    if (!tr) return;
    if (tr.site) Object.assign(b.site, tr.site);
    if (tr.levels) b.levels.forEach(function (l, i) { if (tr.levels[i]) l.name = tr.levels[i]; });
    if (tr.profiles) b.profiles.forEach(function (p) { Object.assign(p, tr.profiles[p.id] || {}); });
    if (tr.badges) b.badges.forEach(function (x) { Object.assign(x, tr.badges[x.id] || {}); });
    if (tr.facts) b.facts = tr.facts.slice();
    if (tr.stations) b.stations.forEach(function (s) {
      var t = tr.stations[s.id];
      if (!t) return;
      ['title', 'place', 'typeLabel', 'mission', 'duration', 'fact'].forEach(function (k) { if (t[k] != null) s[k] = t[k]; });
      if (t.story) s.story = t.story.slice();
      if (t.page) Object.assign(s.page, t.page);
      if (t.hotspots && s.hotspots) s.hotspots.forEach(function (h) { Object.assign(h, t.hotspots[h.id] || {}); });
      if (t.events && s.events) s.events.forEach(function (e) { if (t.events[e.order]) e.label = t.events[e.order]; });
      if (t.quiz && s.quiz) s.quiz.forEach(function (q, i) {
        var tq = t.quiz[i];
        if (tq) { q.q = tq.q; q.options = tq.options.slice(); q.explain = tq.explain; }
      });
    });
    if (tr.nour) {
      ['intro', 'fallback'].forEach(function (k) { if (tr.nour[k]) b.nour[k] = tr.nour[k]; });
      if (tr.nour.suggestions) b.nour.suggestions = tr.nour.suggestions.slice();
      if (tr.nour.kb) b.nour.kb.forEach(function (e) { var t = tr.nour.kb[e.id]; if (t && t.a) e.a = t.a; });
    }
  }

  // Idriss comprend les trois langues, quelle que soit la langue d'affichage.
  function mergeKeywords(nour) {
    nour.kb.forEach(function (e) {
      var strong = [], weak = [];
      T.BASE.nour.kb.forEach(function (b) { if (b.id === e.id) { strong = b.strong.slice(); weak = b.weak.slice(); } });
      Object.keys(T.TR).forEach(function (l) {
        var t = T.TR[l].nour && T.TR[l].nour.kb && T.TR[l].nour.kb[e.id];
        if (t) { strong = strong.concat(t.strong || []); weak = weak.concat(t.weak || []); }
      });
      e.strong = strong;
      e.weak = weak;
    });
  }

  var listeners = [];
  T.onLang = function (fn) { listeners.push(fn); };

  T.translateDOM = function (root) {
    root = root || document;
    root.querySelectorAll('[data-i18n]').forEach(function (el) { el.textContent = T._(el.getAttribute('data-i18n')); });
    ['aria-label', 'title', 'placeholder'].forEach(function (a) {
      root.querySelectorAll('[data-i18n-' + a + ']').forEach(function (el) { el.setAttribute(a, T._(el.getAttribute('data-i18n-' + a))); });
    });
  };

  T.setLang = function (l, silent) {
    if (!meta(l)) l = 'fr';
    T.lang = l;
    try { localStorage.setItem(KEY, l); } catch (e) { /* stockage indisponible */ }
    if (T.BASE) {
      var b = clone(T.BASE);
      applyTR(b, T.TR[l]);
      ['site', 'levels', 'profiles', 'languages', 'badges', 'stations', 'facts', 'nour'].forEach(function (k) { T[k] = b[k]; });
      mergeKeywords(T.nour);
    }
    var m = meta(l);
    document.documentElement.lang = l;
    document.documentElement.dir = m.dir;
    T.translateDOM(document);
    if (!silent) listeners.forEach(function (fn) { try { fn(l); } catch (e) { /* ignore */ } });
    return l;
  };

  T.initLang = function () {
    var l = null;
    try { l = localStorage.getItem(KEY); } catch (e) { /* ignore */ }
    if (!meta(l)) {
      var nav = ((navigator.languages && navigator.languages[0]) || navigator.language || 'fr').toLowerCase();
      l = nav.indexOf('ar') === 0 ? 'ar' : nav.indexOf('en') === 0 ? 'en' : 'fr';
    }
    return T.setLang(l, true);
  };

  T.fmtDate = function (d, opts) {
    try { return d.toLocaleDateString(T.langMeta().locale, opts); } catch (e) { return d.toLocaleDateString('fr-FR', opts); }
  };

  // Sélecteur de langue réutilisable : chaque langue est écrite dans sa propre langue.
  T.langSwitch = function (cls) {
    return '<div class="lang-switch ' + (cls || '') + '" role="group" aria-label="' + T._('Langue') + '">' + T.LANGS.map(function (m) {
      return '<button type="button" data-setlang="' + m.id + '" lang="' + m.id + '" aria-pressed="' + (m.id === T.lang) + '">' + m.label + '</button>';
    }).join('') + '</div>';
  };
})();
