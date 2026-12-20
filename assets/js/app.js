/*
 * Talib 1341 — version mobile (maquette interactive, JavaScript sans dépendance).
 * Routage par ancre (#/...), état local (localStorage), événements anonymisés
 * de type xAPI prêts à être transmis à la plateforme Touraty Morocco.
 * Trilingue : français, arabe (droite à gauche), anglais — voir i18n.js.
 */
(function () {
  'use strict';

  var T = window.TALIB;
  var _ = T._;
  var icon = T.icon;
  var sfx = T.sfx;
  var KEY = 'talib1341.v1';
  var view = document.getElementById('view');
  var tabbar = document.getElementById('tabbar');
  var ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
  var cleanups = [];

  T.initLang();

  /* ------------------------------------------------------------------ */
  /* État                                                                */
  /* ------------------------------------------------------------------ */

  function defaults() {
    return {
      v: 1,
      onboarded: false,
      profile: 'explorateur',
      name: '',
      xp: 0,
      pages: [],
      badges: [],
      done: {},
      chatAsked: 0,
      located: true,
      unlockAll: false,
      startedAt: null,
      settings: { largeText: false, reduceMotion: false, audio: false, sound: true, analytics: true, location: true, camera: true },
    };
  }

  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY));
      if (s && s.v === 1) {
        var d = defaults();
        for (var k in s) d[k] = s[k];
        d.settings = Object.assign(defaults().settings, s.settings || {});
        return d;
      }
    } catch (e) { /* stockage indisponible : on continue en mémoire */ }
    return defaults();
  }

  var S = load();

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* mode privé */ }
  }

  function applySettings() {
    document.documentElement.classList.toggle('large-text', !!S.settings.largeText);
    document.documentElement.classList.toggle('reduce-motion', !!S.settings.reduceMotion);
    sfx.set(S.settings.sound !== false);
  }

  /* ------------------------------------------------------------------ */
  /* Événements d'usage (anonymes, format proche xAPI)                   */
  /* ------------------------------------------------------------------ */

  var session = Math.random().toString(36).slice(2, 10);
  var events = [];

  function track(verb, object, extra) {
    if (!S.settings.analytics) return;
    var e = { ts: new Date().toISOString(), session: session, site: T.site.id, lang: T.lang, verb: verb, object: object };
    if (extra) for (var k in extra) e[k] = extra[k];
    events.push(e);
    if (events.length > 60) events.shift();
    if (window.parent && window.parent !== window) {
      try { window.parent.postMessage({ type: 'talib:event', event: e }, '*'); } catch (err) { /* ignore */ }
    }
  }

  /* ------------------------------------------------------------------ */
  /* Utilitaires                                                         */
  /* ------------------------------------------------------------------ */

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function byId(id) {
    for (var i = 0; i < T.stations.length; i++) if (T.stations[i].id === id) return T.stations[i];
    return null;
  }

  function levelOf(xp) {
    var L = T.levels, cur = L[0], next = null;
    for (var i = 0; i < L.length; i++) {
      if (xp >= L[i].min) { cur = L[i]; next = L[i + 1] || null; }
    }
    var pct = next ? Math.round(((xp - cur.min) / (next.min - cur.min)) * 100) : 100;
    return { cur: cur, next: next, pct: Math.max(0, Math.min(100, pct)) };
  }

  function stateOf(st) {
    var idx = T.stations.indexOf(st);
    var done = !!S.done[st.id];
    var unlocked = S.unlockAll || idx === 0 || !!S.done[T.stations[idx - 1].id] || done;
    return { done: done, unlocked: unlocked, current: unlocked && !done };
  }

  function nextStation() {
    for (var i = 0; i < T.stations.length; i++) if (!S.done[T.stations[i].id]) return T.stations[i];
    return null;
  }

  function award(id) {
    if (S.badges.indexOf(id) !== -1) return false;
    S.badges.push(id);
    track('earned', 'badge:' + id);
    return true;
  }

  function badgeById(id) {
    for (var i = 0; i < T.badges.length; i++) if (T.badges[i].id === id) return T.badges[i];
    return null;
  }

  function toast(msg, ic) {
    var old = document.querySelector('.toast');
    if (old) old.remove();
    var t = document.createElement('div');
    t.className = 'toast';
    t.setAttribute('role', 'status');
    t.innerHTML = icon(ic || 'sparkle') + '<span>' + esc(msg) + '</span>';
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 3300);
  }

  function vibrate(p) { if (navigator.vibrate) try { navigator.vibrate(p); } catch (e) { /* ignore */ } }

  function typeIcon(type) {
    return { ar: 'lens', hunt: 'search', zellige: 'puzzle', chrono: 'timeline', quiz: 'question', chat: 'chat', panorama: 'panorama' }[type] || 'sparkle';
  }

  function onCleanup(fn) { cleanups.push(fn); }

  /* ------------------------------------------------------------------ */
  /* Langue                                                              */
  /* ------------------------------------------------------------------ */

  function closeLangMenu() { var m = document.querySelector('.lang-menu'); if (m) m.remove(); }

  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-setlang]');
    if (b) {
      ev.preventDefault();
      var l = b.getAttribute('data-setlang');
      closeLangMenu();
      if (l !== T.lang) { T.setLang(l); track('changed', 'lang:' + l); }
      return;
    }
    var lb = ev.target.closest('[data-act="langmenu"]');
    if (lb) {
      ev.preventDefault();
      if (document.querySelector('.lang-menu')) return closeLangMenu();
      var m = document.createElement('div');
      m.className = 'lang-menu';
      m.innerHTML = T.langSwitch('vertical');
      document.querySelector('.app').appendChild(m);
      return;
    }
    if (!ev.target.closest('.lang-menu')) closeLangMenu();
  });

  T.onLang(function () {
    if (chatLog.length === 1 && !chatLog[0].me) chatLog = [];
    render();
  });

  function langButton() {
    return '<button class="lang-btn" data-act="langmenu" aria-label="' + esc(_('Changer de langue')) + '">' + icon('globe') + '<span>' + T.langMeta().short + '</span></button>';
  }

  /* ------------------------------------------------------------------ */
  /* Routage                                                             */
  /* ------------------------------------------------------------------ */

  var routes = [
    [/^#\/?$/, function () { return S.onboarded ? home() : splash(); }],
    [/^#\/bienvenue$/, splash],
    [/^#\/profil$/, onbProfile],
    [/^#\/confidentialite$/, onbPrivacy],
    [/^#\/accueil$/, home],
    [/^#\/parcours$/, parcours],
    [/^#\/etape\/([\w-]+)$/, station],
    [/^#\/mission\/([\w-]+)$/, mission],
    [/^#\/lentille$/, lensFree],
    [/^#\/nour$/, function () { return nour(null); }],
    [/^#\/passeport$/, passport],
    [/^#\/ijaza$/, ijaza],
    [/^#\/apropos$/, about],
  ];

  function render() {
    while (cleanups.length) { try { cleanups.pop()(); } catch (e) { /* ignore */ } }
    var modal = document.querySelector('.modal');
    if (modal) modal.remove();
    closeLangMenu();
    var h = location.hash || '#/';
    var out = null;
    for (var i = 0; i < routes.length; i++) {
      var m = h.match(routes[i][0]);
      if (m) { out = routes[i][1].apply(null, m.slice(1)); break; }
    }
    if (!out) out = S.onboarded ? home() : splash();
    view.innerHTML = out.html;
    view.className = 'view' + (out.full ? ' full' : '');
    tabbar.hidden = !out.tab;
    var tabs = tabbar.querySelectorAll('.tab');
    for (var j = 0; j < tabs.length; j++) {
      if (tabs[j].getAttribute('data-tab') === out.tab) tabs[j].setAttribute('aria-current', 'page');
      else tabs[j].removeAttribute('aria-current');
    }
    if (view.firstElementChild) view.firstElementChild.classList.add('screen-enter');
    window.scrollTo(0, 0);
    if (out.title) document.title = out.title + ' · ' + _('Talib 1341');
    if (out.mount) out.mount(view);
  }

  window.addEventListener('hashchange', render);

  /* ------------------------------------------------------------------ */
  /* Onboarding                                                          */
  /* ------------------------------------------------------------------ */

  function splash() {
    return {
      title: _('Bienvenue'),
      full: true,
      html:
        '<div class="splash"><div class="splash-lang">' + T.langSwitch('on-dark') + '</div><div class="splash-body">' +
        '<p class="ar-title" lang="ar">' + T.BASE.site.nameAr + '</p>' +
        '<h1>' + _('Talib') + ' <span>1341</span></h1>' +
        '<p class="tagline">' + _('Les sept feuillets de la médersa') + '</p>' +
        '<p>' + _('Une quête immersive au cœur de la Médersa Mérinide de Salé : réalité augmentée, énigmes, récit interactif et compagnon IA.') + '</p>' +
        '<a class="btn btn-gold btn-block" href="#/profil">' + _('Commencer l’aventure') + ' ' + icon('chev') + '</a>' +
        '<button class="btn btn-light btn-block" data-act="touraty">' + icon('cloud') + _('Se connecter avec Touraty') + '</button>' +
        '<div class="partner-line">' + _('Module conçu pour {p} · Gamification Lab', { p: '<b>Touraty Morocco</b>' }) + '</div>' +
        '<div class="partner-line"><a href="web.html" style="color:var(--gold-soft);font-weight:700">' + _('Pas sur place ? Joue à la version Web →') + '</a></div>' +
        '</div></div>',
      mount: function (el) {
        el.querySelector('[data-act="touraty"]').onclick = function () {
          toast(_('Connexion unique (SSO) Touraty : prévue à l’intégration. Le compte reste facultatif.'), 'cloud');
        };
        track('launched', 'app');
      },
    };
  }

  function onbProfile() {
    var profiles = T.profiles.map(function (p) {
      return '<button class="choice" data-profile="' + p.id + '" aria-pressed="' + (S.profile === p.id) + '">' +
        '<span class="ic">' + icon(p.icon) + '</span><span><b>' + p.label + '</b><small>' + p.hint + '</small></span></button>';
    }).join('');
    return {
      title: _('Profil'),
      full: true,
      html:
        '<div class="onb"><div class="steps" aria-hidden="true"><i class="on"></i><i></i></div>' +
        '<p class="eyebrow">' + _('Étape 1 sur 2') + '</p><h1 class="h-display h1">' + _('Qui part en quête ?') + '</h1>' +
        '<p class="muted small">' + _('Le récit, la durée et la difficulté des énigmes s’adaptent au profil.') + '</p>' +
        '<div class="choice-list" role="group" aria-label="' + esc(_('Profil de visite')) + '">' + profiles + '</div>' +
        '<h2 class="h-display h3" style="margin-top:14px">' + _('Langue de visite') + '</h2>' +
        T.langSwitch('block') +
        '<p class="muted small" style="margin-top:8px">' + _('Bientôt : darija, tamazight, espagnol.') + '</p>' +
        '<div class="onb-actions"><a class="btn btn-primary btn-block" href="#/confidentialite">' + _('Continuer') + '</a>' +
        '<a class="btn btn-ghost btn-block" href="#/bienvenue">' + _('Retour') + '</a></div></div>',
      mount: function (el) {
        el.querySelectorAll('[data-profile]').forEach(function (b) {
          b.onclick = function () {
            S.profile = b.getAttribute('data-profile'); save();
            el.querySelectorAll('[data-profile]').forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
          };
        });
      },
    };
  }

  function switchRow(key, ic, label, hint) {
    return '<div class="toggle-row"><span class="ic">' + icon(ic) + '</span><span class="txt"><b id="lbl-' + key + '">' + label + '</b><small>' + hint + '</small></span>' +
      '<label class="switch"><input type="checkbox" data-setting="' + key + '" aria-labelledby="lbl-' + key + '"' + (S.settings[key] ? ' checked' : '') + '><span></span></label></div>';
  }

  function bindSwitches(el) {
    el.querySelectorAll('[data-setting]').forEach(function (inp) {
      inp.onchange = function () {
        S.settings[inp.getAttribute('data-setting')] = inp.checked;
        save(); applySettings();
      };
    });
  }

  function onbPrivacy() {
    return {
      title: _('Confidentialité'),
      full: true,
      html:
        '<div class="onb"><div class="steps" aria-hidden="true"><i class="on"></i><i class="on"></i></div>' +
        '<p class="eyebrow">' + _('Étape 2 sur 2') + '</p><h1 class="h-display h1">' + _('Ta visite, tes choix') + '</h1>' +
        '<p class="muted small">' + _('Chaque autorisation est facultative : la quête reste jouable sans caméra ni localisation.') + '</p>' +
        '<div class="card" style="padding:2px 16px;margin-top:12px">' +
        switchRow('location', 'pin', _('Localisation'), _('Déclenche les étapes quand tu t’en approches. Jamais enregistrée.')) +
        switchRow('camera', 'camera', _('Caméra'), _('Pour la Lentille du temps (RA). Sinon : mode illustré.')) +
        switchRow('analytics', 'shield', _('Statistiques anonymes'), _('Aide le site à améliorer la visite. Aucune donnée personnelle.')) +
        switchRow('largeText', 'text', _('Texte agrandi'), _('Confort de lecture.')) +
        '</div>' +
        '<div class="privacy-note">' + icon('shield') + '<span>' + _('Aucun compte requis : ta progression reste sur ton téléphone. Traitement conforme à la loi 09-08 (CNDP).') + '</span></div>' +
        '<div class="onb-actions"><button class="btn btn-primary btn-block" data-act="go">' + _('Entrer dans la médersa') + ' ' + icon('door') + '</button>' +
        '<a class="btn btn-ghost btn-block" href="#/profil">' + _('Retour') + '</a></div></div>',
      mount: function (el) {
        bindSwitches(el);
        el.querySelector('[data-act="go"]').onclick = function () {
          S.onboarded = true;
          S.startedAt = S.startedAt || Date.now();
          var fresh = award('premier-pas');
          save();
          track('initialized', 'quest', { profile: S.profile });
          location.hash = '#/accueil';
          if (fresh) setTimeout(function () { toast(_('Badge « {b} » obtenu !', { b: badgeById('premier-pas').name }), 'door'); }, 400);
        };
      },
    };
  }

  /* ------------------------------------------------------------------ */
  /* Accueil                                                             */
  /* ------------------------------------------------------------------ */

  function topbar() {
    return '<header class="topbar"><a class="brand" href="#/accueil"><img src="assets/img/icon.svg" alt=""><b>' + _('Talib 1341') + '</b></a>' +
      '<div class="topbar-r">' + langButton() +
      '<a class="xp-pill" href="#/passeport" aria-label="' + esc(_('{n} points, voir mon passeport', { n: S.xp })) + '">' + icon('star') + '<bdi>' + S.xp + ' XP</bdi></a></div></header>';
  }

  function home() {
    var nx = nextStation();
    var lv = levelOf(S.xp);
    var n = S.pages.length;
    var fact = T.facts[new Date().getDate() % T.facts.length];
    var hero = nx
      ? '<section class="hero" aria-label="' + esc(_('Prochaine étape')) + '"><span class="chip dark">' + icon('pin') + _('Étape {n} / 7', { n: nx.num }) + '</span>' +
        '<p class="eyebrow">' + (n ? _('Prochain feuillet') : _('Ta quête commence ici')) + '</p>' +
        '<h2>' + nx.title + '</h2><p>' + nx.place + ' · ' + nx.typeLabel + ' · ' + nx.duration + '</p>' +
        '<a class="btn btn-gold" href="#/etape/' + nx.id + '">' + (n ? _('Reprendre la quête') : _('Commencer la quête')) + ' ' + icon('chev') + '</a></section>'
      : '<section class="hero" aria-label="' + esc(_('Quête accomplie')) + '"><span class="chip dark">' + icon('seal') + _('Quête accomplie') + '</span>' +
        '<p class="eyebrow">' + _('La Risala du maître est complète') + '</p><h2>' + _('Ton Ijaza t’attend') + '</h2><p>' + _('Tu as retrouvé les sept feuillets.') + '</p>' +
        '<a class="btn btn-gold" href="#/ijaza">' + _('Voir mon Ijaza') + ' ' + icon('chev') + '</a></section>';
    var greet = S.name ? _('Salam, {name} !', { name: esc(S.name) }) : _('Salam, jeune talib !');
    var rank = _('Rang : {r}', { r: lv.cur.name }) + (lv.next ? ' · ' + _('encore {n} XP pour « {r} »', { n: lv.next.min - S.xp, r: lv.next.name }) : '');
    return {
      title: _('Accueil'),
      tab: 'home',
      html:
        '<div>' + topbar() +
        '<div class="page-head"><p class="eyebrow">' + _('Médersa Mérinide · Salé') + '</p><h1 class="h-display h1">' + greet + '</h1></div>' +
        hero +
        '<div class="progress-strip"><div class="ring" style="--p:' + Math.round((n / 7) * 100) + '"><span>' + n + '/7</span></div>' +
        '<div><b>' + _('Feuillets retrouvés') + '</b><small>' + rank + '</small></div></div>' +
        '<div class="section"><div class="section-title"><h2>' + _('Explorer') + '</h2></div><div class="quick-grid">' +
        '<a class="quick" href="#/parcours"><span class="ic green">' + icon('map') + '</span><b>' + _('Le parcours') + '</b><small>' + _('7 étapes géolocalisées · 45 min') + '</small></a>' +
        '<a class="quick" href="#/lentille"><span class="ic gold">' + icon('lens') + '</span><b>' + _('Lentille du temps') + '</b><small>' + _('Voir le portail tel qu’en 1341') + '</small></a>' +
        '<a class="quick" href="#/nour"><span class="ic terra">' + icon('chat') + '</span><b>' + _('Demander à Idriss') + '</b><small>' + _('Ton compagnon IA, sources vérifiées') + '</small></a>' +
        '<a class="quick" href="#/passeport"><span class="ic teal">' + icon('seal') + '</span><b>' + _('Mon passeport') + '</b><small>' + _('Badges, feuillets et Ijaza') + '</small></a>' +
        '</div></div>' +
        '<div class="section"><div class="fact-card"><span class="ic">' + icon('sparkle') + '</span><p class="eyebrow">' + _('Le saviez-vous ?') + '</p><p>' + fact + '</p></div></div>' +
        '<div class="section"><a class="touraty-card" href="web.html" style="text-decoration:none;color:inherit"><span class="ic">' + icon('panorama') + '</span><div class="txt"><b>' + _('Version Web') + '</b>' + _('Explore la médersa depuis un ordinateur : idéal pour préparer la visite ou jouer en classe.') + '</div>' + icon('chev', 'style="width:20px;height:20px;color:var(--muted);flex:none"') + '</a></div>' +
        '<div class="section"><a class="touraty-card" href="visite.html" style="text-decoration:none;color:inherit"><span class="ic">' + icon('cube') + '</span><div class="txt"><b>' + _('Visite virtuelle 3D') + '</b>' + _('Parcours la médersa à 360°, salle par salle, avec un audioguide : pour préparer la visite, ou découvrir les étages et la terrasse si l’escalier ne t’est pas accessible.') + '</div>' + icon('chev', 'style="width:20px;height:20px;color:var(--muted);flex:none"') + '</a></div>' +
        '<div class="section" style="text-align:center"><a class="link-btn" href="#/apropos">' + _('Réglages, langue, accessibilité & confidentialité') + '</a></div>' +
        '</div>',
    };
  }

  /* ------------------------------------------------------------------ */
  /* Parcours (plan + liste)                                             */
  /* ------------------------------------------------------------------ */

  var PIN_POS = {
    portail: [217, 272], cour: [217, 150], colonnes: [160, 205], plaque: [150, 98],
    oratoire: [217, 56], cellules: [310, 236], terrasse: [310, 188],
  };

  function svgText(x, y, txt, opts) {
    opts = opts || {};
    return '<text x="' + x + '" y="' + y + '" text-anchor="' + (opts.anchor || 'middle') + '" font-size="' + (opts.size || 8.5) + '" font-weight="700" fill="' + (opts.fill || '#76644F') + '" style="font-family:var(--f-ui)"' + (opts.transform ? ' transform="' + opts.transform + '"' : '') + '>' + esc(txt) + '</text>';
  }

  function planSVG() {
    var path = T.stations.map(function (s) { return PIN_POS[s.id].join(','); }).join(' ');
    var cols = '';
    for (var x = 150; x <= 285; x += 22.5) cols += '<rect x="' + (x - 3) + '" y="97" width="6" height="6" fill="#1F6E54"/><rect x="' + (x - 3) + '" y="202" width="6" height="6" fill="#1F6E54"/>';
    for (var y = 120; y <= 185; y += 21.6) cols += '<rect x="147" y="' + (y - 3) + '" width="6" height="6" fill="#1F6E54"/><rect x="282" y="' + (y - 3) + '" width="6" height="6" fill="#1F6E54"/>';
    var pins = T.stations.map(function (s) {
      var st = stateOf(s), p = PIN_POS[s.id];
      var fill = st.done ? '#C99A3B' : st.current ? '#1F6E54' : '#CDBFA5';
      var txt = st.done ? '#2A1D14' : '#fff';
      var pulse = st.current ? '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="13" fill="none" stroke="#1F6E54" stroke-width="2"><animate attributeName="r" values="13;24" dur="1.6s" repeatCount="indefinite"/><animate attributeName="opacity" values=".8;0" dur="1.6s" repeatCount="indefinite"/></circle>' : '';
      var state = st.done ? _('terminée') : st.unlocked ? _('disponible') : _('verrouillée');
      return '<a class="pin" href="#/etape/' + s.id + '" aria-label="' + esc(_('Étape {n} : {t}', { n: s.num, t: s.title }) + ' (' + state + ')') + '">' + pulse +
        '<circle class="bg" cx="' + p[0] + '" cy="' + p[1] + '" r="13" fill="' + fill + '" stroke="#fff" stroke-width="2.5"/>' +
        '<text x="' + p[0] + '" y="' + (p[1] + 4.5) + '" text-anchor="middle" font-family="Manrope, sans-serif" font-weight="800" font-size="12.5" fill="' + txt + '">' + s.num + '</text></a>';
    }).join('');
    return '<svg viewBox="0 0 340 300" role="img" aria-labelledby="plan-t" dir="ltr"><title id="plan-t">' + esc(_('Plan schématique de la médersa et des 7 étapes')) + '</title>' +
      '<defs><pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V7" stroke="#CDB98F" stroke-width="2"/></pattern></defs>' +
      '<rect x="8" y="14" width="88" height="238" rx="4" fill="url(#hatch)" stroke="#CDB98F"/>' +
      svgText(52, 136, _('GRANDE MOSQUÉE'), { size: 10, transform: 'rotate(-90 52 136)' }) +
      '<rect x="104" y="14" width="228" height="238" rx="4" fill="#F8F1E2" stroke="#3B2A1E" stroke-width="3"/>' +
      '<rect x="124" y="28" width="188" height="52" fill="#EADCC2" stroke="#B79A72"/>' +
      svgText(218, 43, _('SALLE DE PRIÈRE')) +
      '<rect x="140" y="90" width="155" height="125" fill="none" stroke="#B79A72" stroke-dasharray="4 3"/>' +
      '<rect x="160" y="108" width="115" height="88" fill="#DDEBE2" stroke="#1F6E54"/>' +
      svgText(250, 190, _('COUR'), { fill: '#154D3B' }) + cols +
      '<rect x="296" y="206" width="30" height="42" fill="url(#hatch)" stroke="#B79A72"/>' +
      svgText(311, 262, _('ESCALIER'), { size: 7.5 }) +
      '<rect x="196" y="218" width="44" height="34" fill="#EFE4CF" stroke="#B79A72"/>' +
      '<rect x="205" y="249" width="26" height="6" fill="#F8F1E2"/>' +
      svgText(120, 286, _('PARVIS'), { anchor: 'start' }) +
      '<polyline points="' + path + '" fill="none" stroke="#C99A3B" stroke-width="2.5" stroke-dasharray="1 6" stroke-linecap="round"/>' +
      pins + '</svg>';
  }

  function stationRow(s) {
    var st = stateOf(s);
    var cls = st.done ? 'done' : st.current ? 'current' : st.unlocked ? '' : 'locked';
    var stateIc = st.done ? 'check' : st.unlocked ? 'chev' : 'lock';
    return '<li><a class="station-item ' + cls + '" href="#/etape/' + s.id + '"><span class="num">' + s.num + '</span>' +
      '<span class="txt"><b>' + s.title + '</b><small>' + s.place + ' · ' + s.typeLabel + ' · ' + s.duration + '</small></span>' +
      '<span class="state" aria-label="' + esc(st.done ? _('Terminée') : st.unlocked ? _('Disponible') : _('Verrouillée')) + '">' + icon(stateIc) + '</span></a></li>';
  }

  function parcours() {
    var aria = esc(_('Simuler la présence sur site'));
    var geo = S.located
      ? '<div class="geo-banner">' + icon('locate') + '<div class="txt"><b>' + _('Tu es à la médersa') + '</b>' + _('Position simulée pour la démonstration') + '</div>' +
        '<label class="switch"><input type="checkbox" data-geo checked aria-label="' + aria + '"><span></span></label></div>'
      : '<div class="geo-banner off">' + icon('locate') + '<div class="txt"><b>' + _('Hors du site') + '</b>' + _('Mode à distance : missions en version illustrée') + '</div>' +
        '<label class="switch"><input type="checkbox" data-geo aria-label="' + aria + '"><span></span></label></div>';
    return {
      title: _('Parcours'),
      tab: 'map',
      html:
        '<div>' + topbar() +
        '<div class="page-head"><p class="eyebrow">' + _('Parcours gamifié') + '</p><h1 class="h-display h1">' + _('Les sept feuillets') + '</h1>' +
        '<p class="muted small" style="margin:6px 0 12px">' + _('Chaque étape cache un feuillet de la Risala du maître. Réunis-les pour obtenir ton Ijaza.') + '</p></div>' +
        geo +
        '<div class="plan-card">' + planSVG() + '<div class="plan-legend"><span>' + _('Plan schématique, non contractuel') + '</span><span>' + _('{n}/7 feuillets', { n: S.pages.length }) + '</span></div></div>' +
        '<div class="section-title" style="padding:0 20px"><h2>' + _('Étapes') + '</h2></div>' +
        '<ul class="station-list">' + T.stations.map(stationRow).join('') + '</ul>' +
        '</div>',
      mount: function (el) {
        var g = el.querySelector('[data-geo]');
        g.onchange = function () { S.located = g.checked; save(); track(g.checked ? 'arrived' : 'left', 'site'); render(); };
      },
    };
  }

  /* ------------------------------------------------------------------ */
  /* Étape (récit + mission)                                             */
  /* ------------------------------------------------------------------ */

  function speak(text, btn) {
    var synth = window.speechSynthesis;
    if (btn.classList.contains('playing')) {
      if (synth) synth.cancel();
      btn.classList.remove('playing');
      btn.querySelector('.play').innerHTML = icon('play');
      return;
    }
    btn.classList.add('playing');
    btn.querySelector('.play').innerHTML = icon('pause');
    var stop = function () { btn.classList.remove('playing'); btn.querySelector('.play').innerHTML = icon('play'); };
    if (synth && window.SpeechSynthesisUtterance) {
      var u = new SpeechSynthesisUtterance(text);
      u.lang = T.langMeta().speech;
      u.rate = 0.95;
      u.onend = stop;
      synth.cancel();
      synth.speak(u);
    } else {
      setTimeout(stop, 22000);
    }
    track('played', 'audio');
  }

  /* ------------------------------------------------------------------ */
  /* La médersa en vrai : photos réelles de l'étape (licences libres)    */
  /* ------------------------------------------------------------------ */

  var STATION_PHOTOS = {
    portail: ['sale-madrasa-dscf6823', 'sale-madrasa-dscf6826', 'sale-madrasa-dscf6825'],
    cour: ['sale-madrasa-dscf6640', 'sale-madrasa-dscf6650', 'sale-madrasa-dscf6645', 'sale-madrasa-dscf6663', 'details-arabesques-sale', 'deco-plafond-medersa-de-sale'],
    colonnes: ['zelliges-medersa-sale', 'architecture-hispano-mauresque-de-la-medersa-de-sale'],
    plaque: ['stele-medersa-sale'],
    oratoire: ['mihrab-medersa-sale', 'inside-meridine-medrassa-of-sale'],
    cellules: ['cellules-des-etudiants-a-la-medersa-de-sale', 'cellules-medersa-sale'],
  };
  function stationPhotos(id) {
    var all = T.visitePhotos || [];
    return (STATION_PHOTOS[id] || []).map(function (pid) {
      for (var i = 0; i < all.length; i++) if (all[i].id === pid) return all[i];
      return null;
    }).filter(Boolean);
  }
  function photoCredit(p) {
    return esc(_('Photo : {a}', { a: p.author })) + ' · <a href="' + esc(p.licUrl) + '" target="_blank" rel="noopener">' + esc(p.lic) + '</a> · <a href="' + esc(p.page) + '" target="_blank" rel="noopener">Wikimedia Commons</a>';
  }
  function photoStrip(list) {
    if (!list.length) return '';
    return '<section class="real"><div class="real-h"><b>' + icon('eye') + _('La médersa en vrai') + '</b><small>' + _('Photos réelles du lieu, sous licences libres. Touche une photo pour l’agrandir.') + '</small></div>' +
      '<div class="real-strip">' + list.map(function (p, i) {
        return '<button class="real-ph" data-ph="' + i + '"><img loading="lazy" alt="' + esc(_(p.cap)) + '" src="' + esc(p.src) + '"><span>' + esc(_(p.cap)) + '</span></button>';
      }).join('') + '</div></section>';
  }
  function photoViewer(list, start) {
    var i = start, back = document.activeElement;
    var v = document.createElement('div');
    v.className = 'real-view';
    v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); v.setAttribute('aria-label', _('La médersa en vrai'));
    v.innerHTML = '<button class="icon-btn real-close" aria-label="' + esc(_('Fermer')) + '">' + icon('close') + '</button>' +
      '<div class="real-img"><img alt=""></div>' +
      '<div class="real-foot"><b></b><small></small>' + (list.length > 1 ? '<div class="real-nav"><button class="icon-btn" data-d="-1" aria-label="' + esc(_('Photo précédente')) + '">' + icon('back') + '</button><span dir="ltr"></span><button class="icon-btn" data-d="1" aria-label="' + esc(_('Photo suivante')) + '">' + icon('chev') + '</button></div>' : '') + '</div>';
    document.body.appendChild(v);
    function show(k) {
      i = (k + list.length) % list.length;
      var p = list[i], img = v.querySelector('.real-img img');
      img.src = p.src; img.alt = _(p.cap);
      v.querySelector('.real-foot b').textContent = _(p.cap);
      v.querySelector('.real-foot small').innerHTML = photoCredit(p);
      var n = v.querySelector('.real-nav span'); if (n) n.textContent = (i + 1) + ' / ' + list.length;
    }
    function close() { document.removeEventListener('keydown', key); v.remove(); if (back && back.focus) back.focus(); }
    function key(e) {
      var rtl = document.documentElement.dir === 'rtl';
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowRight') show(i + (rtl ? -1 : 1));
      else if (e.key === 'ArrowLeft') show(i + (rtl ? 1 : -1));
    }
    document.addEventListener('keydown', key);
    v.querySelector('.real-close').onclick = close;
    [].forEach.call(v.querySelectorAll('[data-d]'), function (b) { b.onclick = function () { show(i + Number(b.getAttribute('data-d'))); }; });
    var x0 = null, im = v.querySelector('.real-img');
    im.addEventListener('pointerdown', function (e) { x0 = e.clientX; });
    im.addEventListener('pointerup', function (e) {
      if (x0 == null) return; var dx = e.clientX - x0; x0 = null;
      if (Math.abs(dx) > 40) show(i + ((dx < 0) !== (document.documentElement.dir === 'rtl') ? 1 : -1));
    });
    onCleanup(function () { if (v.parentNode) close(); });
    show(start);
    v.querySelector('.real-close').focus();
    track('viewed', 'photos:' + start);
  }

  function station(id) {
    var s = byId(id);
    if (!s) return home();
    var st = stateOf(s);
    track('viewed', 'station:' + s.id);
    var story = s.story.map(function (p) { return '<p>' + p + '</p>'; }).join('');
    var photos = stationPhotos(s.id);
    var cta;
    if (!st.unlocked) {
      cta = '<button class="btn btn-primary btn-block" disabled>' + icon('lock') + _('Étape verrouillée') + '</button>' +
        '<p class="lock-note">' + icon('info') + _('Termine d’abord l’étape {n}.', { n: s.num - 1 }) + '</p>';
    } else if (st.done) {
      cta = '<a class="btn btn-ghost btn-block" href="#/mission/' + s.id + '">' + icon('refresh') + _('Rejouer la mission') + '</a>';
    } else {
      cta = '<a class="btn btn-primary btn-block" href="#/mission/' + s.id + '">' + icon(typeIcon(s.type)) + _('Commencer la mission') + '</a>' +
        (S.located ? '' : '<p class="lock-note">' + icon('info') + _('Mode à distance : version illustrée de la mission.') + '</p>');
    }
    return {
      title: s.title,
      tab: 'map',
      html:
        '<div><div class="st-hero" style="background-image:url(assets/img/' + s.art + ');background-position:' + s.focus + '">' +
        '<a class="icon-btn" href="#/parcours" aria-label="' + esc(_('Retour au parcours')) + '">' + icon('back') + '</a>' +
        '<span class="chip ' + (st.done ? 'gold' : 'green') + '">' + (st.done ? icon('check') + _('Feuillet {r} trouvé', { r: ROMAN[s.num - 1] }) : _('Étape {n} / 7', { n: s.num })) + '</span></div>' +
        '<div class="st-body"><p class="eyebrow">' + s.place + '</p><h1 class="h-display h1">' + s.title + '</h1>' +
        '<div class="st-meta"><span class="chip green">' + icon(typeIcon(s.type)) + s.typeLabel + '</span><span class="chip">' + s.duration + '</span><span class="chip gold"><bdi>+' + s.xp + ' XP</bdi></span></div>' +
        '<button class="audio" data-act="audio" aria-label="' + esc(_('Écouter le récit')) + '"><span class="play">' + icon('play') + '</span><span class="bar"><i></i></span><small>' + _('Écouter le récit') + '</small></button>' +
        '<div class="story">' + story + '</div>' +
        photoStrip(photos) +
        '<div class="mission-card"><span class="ic">' + icon(typeIcon(s.type)) + '</span><div><b>' + _('Ta mission') + '</b><p>' + s.mission + '</p></div></div>' +
        (st.done ? '<div class="page-quote"><p class="eyebrow">' + s.page.title + '</p><q>' + s.page.quote + '</q></div>' : '') +
        '<div class="st-cta">' + cta + '</div></div></div>',
      mount: function (el) {
        var b = el.querySelector('[data-act="audio"]');
        b.onclick = function () { speak(s.story.join(' '), b); };
        [].forEach.call(el.querySelectorAll('[data-ph]'), function (ph) { ph.onclick = function () { photoViewer(photos, Number(ph.getAttribute('data-ph'))); }; });
        onCleanup(function () { if (window.speechSynthesis) window.speechSynthesis.cancel(); });
      },
    };
  }

  function mission(id) {
    var s = byId(id);
    if (!s) return home();
    if (!stateOf(s).unlocked) { setTimeout(function () { location.hash = '#/etape/' + s.id; }, 0); return station(id); }
    track('attempted', 'mission:' + s.id);
    if (s.type === 'ar' || s.type === 'hunt' || s.type === 'panorama') return hotspotMission(s, false);
    if (s.type === 'zellige') return zelligeMission(s);
    if (s.type === 'chrono') return chronoMission(s);
    if (s.type === 'quiz') return quizMission(s);
    if (s.type === 'chat') return nour(s);
    return home();
  }

  /* ------------------------------------------------------------------ */
  /* Récompense                                                          */
  /* ------------------------------------------------------------------ */

  function complete(s, opts) {
    opts = opts || {};
    var first = !S.done[s.id];
    var before = levelOf(S.xp).cur.name;
    var gained = 0;
    var newBadges = [];
    if (first) {
      S.done[s.id] = Date.now();
      if (S.pages.indexOf(s.id) === -1) S.pages.push(s.id);
      gained = s.xp + (opts.bonus || 0);
      S.xp += gained;
    }
    (opts.badges || []).forEach(function (b) { if (award(b)) newBadges.push(b); });
    if (S.pages.length === T.stations.length && award('ijaza')) newBadges.push('ijaza');
    save();
    track('completed', 'mission:' + s.id, { result: { xp: gained, bonus: opts.bonus || 0 } });
    var after = levelOf(S.xp).cur.name;
    showReward(s, gained, newBadges, before !== after ? after : null, first);
  }

  function showReward(s, gained, newBadges, newLevel, first) {
    var all = S.pages.length === T.stations.length;
    var nx = nextStation();
    var gains = '';
    if (gained) gains += '<span class="gain">' + icon('star') + '<bdi>+' + gained + ' XP</bdi></span>';
    if (newLevel) gains += '<span class="gain">' + icon('sparkle') + _('Rang : {r}', { r: newLevel }) + '</span>';
    newBadges.forEach(function (b) { var bd = badgeById(b); if (bd) gains += '<span class="gain badge-gain">' + icon(bd.icon) + bd.name + '</span>'; });
    if (!first) gains += '<span class="gain">' + icon('refresh') + _('Mission rejouée') + '</span>';
    var actions = all
      ? '<a class="btn btn-gold btn-block" href="#/ijaza">' + icon('seal') + _('Recevoir mon Ijaza') + '</a>'
      : nx
        ? '<a class="btn btn-primary btn-block" href="#/etape/' + nx.id + '">' + _('Étape suivante') + ' ' + icon('chev') + '</a><a class="btn btn-ghost btn-block" href="#/parcours" style="margin-top:8px">' + _('Voir le parcours') + '</a>'
        : '<a class="btn btn-primary btn-block" href="#/parcours">' + _('Voir le parcours') + '</a>';
    var m = document.createElement('div');
    m.className = 'modal';
    m.setAttribute('role', 'dialog');
    m.setAttribute('aria-modal', 'true');
    m.setAttribute('aria-labelledby', 'reward-title');
    m.innerHTML =
      '<div class="modal-card"><div class="reward-top"><div class="rays"></div>' +
      '<p class="eyebrow" style="position:relative;color:var(--gold)">' + _('Feuillet retrouvé · {n}/7', { n: S.pages.length }) + '</p>' +
      '<div class="leaf-big"><small>' + _('Feuillet') + '</small><span class="n">' + ROMAN[s.num - 1] + '</span>' + icon('star') + '</div></div>' +
      '<div class="reward-body"><h2 id="reward-title">' + s.page.title + '</h2><q>' + s.page.quote + '</q>' +
      '<p class="fiction">' + _('Note du maître en marge de sa Risala — récit fictif de la quête') + '</p>' +
      '<div class="gains">' + gains + '</div>' + actions + '</div></div>';
    document.body.appendChild(m);
    vibrate([30, 60, 30]);
    sfx.page();
    var firstBtn = m.querySelector('.btn');
    if (firstBtn) firstBtn.focus();
  }

  /* ------------------------------------------------------------------ */
  /* Missions à repérage : Lentille du temps, Cherche & trouve, Panorama */
  /* ------------------------------------------------------------------ */

  function sheetCard(ic, title, text, actions) {
    return '<div class="sheet-card"><span class="ic">' + icon(ic) + '</span><div style="flex:1"><b>' + title + '</b><p>' + text + '</p>' +
      (actions ? '<div class="sheet-actions">' + actions + '</div>' : '') + '</div></div>';
  }

  function hotspotMission(s, free) {
    var isAR = s.type === 'ar';
    var total = s.hotspots.length;
    var sceneName = { ar: _('Portail reconnu'), hunt: _('Cour reconnue'), panorama: _('Panorama calé') }[s.type];
    var spots = s.hotspots.map(function (h, i) {
      return '<button class="hotspot" data-spot="' + i + '" style="left:' + h.x + '%;top:' + h.y + '%" aria-label="' + esc(_('Zone à explorer {n}', { n: i + 1 })) + '"></button>';
    }).join('');
    var slider = isAR
      ? '<div class="time-slider" dir="ltr"><div class="labels"><span>' + _('Aujourd’hui') + '</span><b>' + icon('sparkle', 'style="width:14px;height:14px;display:inline;vertical-align:-2px"') + ' 1341</b></div>' +
        '<input type="range" min="0" max="100" value="0" data-time aria-label="' + esc(_('Remonter le temps : aujourd’hui vers 1341')) + '"></div>'
      : '';
    var hintBtn = '<button class="btn btn-light" data-act="hint">' + icon('bulb') + _('Indice') + '</button>';
    var intro = free
      ? sheetCard('lens', _('Lentille du temps'), _('Fais glisser le curseur pour voir le portail tel qu’en 1341, et touche ses détails pour les découvrir.'), s.id === 'portail' && !S.done.portail ? '<a class="btn btn-gold" href="#/mission/portail">' + _('Lancer la mission') + '</a>' : '')
      : sheetCard(typeIcon(s.type), _('Mission'), s.mission + (isAR ? ' ' + _('Astuce : fais glisser le curseur pour remonter le temps.') : ''), hintBtn);
    return {
      title: s.typeLabel,
      full: true,
      html:
        '<div class="lens"><div class="lens-top">' +
        '<a class="icon-btn dark" href="' + (free ? '#/accueil' : '#/etape/' + s.id) + '" aria-label="' + esc(_('Quitter')) + '">' + icon('close') + '</a>' +
        '<div class="ttl"><b>' + (free ? _('Lentille du temps') : s.typeLabel) + '</b><small>' + (free ? _('Mode libre · Portail') : s.title) + '</small></div>' +
        (free ? '<span class="counter">' + _('RA') + '</span>' : '<span class="counter" data-count>0/' + total + '</span>') + '</div>' +
        '<div class="lens-stage-wrap" dir="ltr"><div class="lens-stage" data-stage>' +
        '<img src="assets/img/' + s.art + '" alt="' + esc(_('{t} (illustration)', { t: s.title })) + '">' +
        (isAR ? '<img class="layer-1341" src="assets/img/' + s.artAlt + '" alt=""><div class="split-line" data-split style="left:0;display:none"></div><span class="restit-tag" data-tag style="display:none">' + _('RESTITUTION HYPOTHÉTIQUE · 1341') + '</span>' : '') +
        spots + '<div class="vignette"></div><div class="grain"></div>' +
        '<div class="reticle" data-ret><div class="frame"><i></i></div><div class="scanline"></div><div class="scan-label">' + icon('locate', 'style="width:16px;height:16px"') + '<span data-scan>' + _('Analyse de la scène…') + '</span></div></div>' +
        '</div></div>' + slider +
        '<div class="lens-sheet" data-sheet>' + intro + '</div></div>',
      mount: function (el) {
        var stage = el.querySelector('[data-stage]');
        var sheet = el.querySelector('[data-sheet]');
        var found = {};
        var nFound = 0;
        var hints = 0;

        function size() {
          var top = el.querySelector('.lens-top').offsetHeight;
          var sl = isAR ? 74 : 0;
          var availH = window.innerHeight - top - sl - 178;
          var availW = Math.min(view.clientWidth, 430) - 24;
          var k = Math.max(0.35, Math.min(availW / 400, availH / 560));
          stage.style.width = Math.round(400 * k) + 'px';
          stage.style.height = Math.round(560 * k) + 'px';
        }
        size();
        window.addEventListener('resize', size);
        onCleanup(function () { window.removeEventListener('resize', size); });

        var ret = el.querySelector('[data-ret]');
        var t1 = setTimeout(function () { el.querySelector('[data-scan]').textContent = sceneName + ' ✓'; }, 1300);
        var t2 = setTimeout(function () { ret.classList.add('done'); }, 2100);
        onCleanup(function () { clearTimeout(t1); clearTimeout(t2); });

        if (isAR) {
          var layer = el.querySelector('.layer-1341');
          var split = el.querySelector('[data-split]');
          var tag = el.querySelector('[data-tag]');
          var range = el.querySelector('[data-time]');
          var moved = false;
          range.oninput = function () {
            var v = +range.value;
            layer.style.clipPath = 'inset(0 ' + (100 - v) + '% 0 0)';
            split.style.left = v + '%';
            split.style.display = v > 0 && v < 100 ? 'block' : 'none';
            tag.style.display = v > 0 ? 'block' : 'none';
            if (!moved && v > 10) { moved = true; track('used', 'time-lens'); }
          };
        }

        var counter = el.querySelector('[data-count]');

        function finish() {
          if (free) return;
          var perfect = hints === 0;
          sheet.innerHTML = sheetCard('leaf', _('Feuillet {r} trouvé !', { r: ROMAN[s.num - 1] }),
            _('Tu as repéré les {n} éléments.', { n: total }) + (perfect ? ' ' + _('Sans aucun indice : bonus +20 XP.') : ''),
            '<button class="btn btn-gold" data-act="collect">' + icon('star') + _('Récupérer le feuillet') + '</button>');
          sheet.querySelector('[data-act="collect"]').onclick = function () {
            complete(s, { bonus: perfect ? 20 : 0, badges: perfect ? ['oeil'] : [] });
          };
        }

        function bindHint() {
          var hb = sheet.querySelector('[data-act="hint"]');
          if (!hb) return;
          hb.onclick = function () {
            for (var i = 0; i < total; i++) {
              if (!found[i]) {
                var spot = stage.querySelector('[data-spot="' + i + '"]');
                spot.classList.remove('hint');
                void spot.offsetWidth;
                spot.classList.add('hint');
                hints++;
                track('requested', 'hint:' + s.id);
                break;
              }
            }
          };
        }
        bindHint();

        stage.addEventListener('click', function (ev) {
          var spot = ev.target.closest('[data-spot]');
          if (!spot) {
            var r = stage.getBoundingClientRect();
            var miss = document.createElement('span');
            miss.className = 'miss';
            miss.style.left = (ev.clientX - r.left) + 'px';
            miss.style.top = (ev.clientY - r.top) + 'px';
            stage.appendChild(miss);
            setTimeout(function () { miss.remove(); }, 520);
            return;
          }
          var i = +spot.getAttribute('data-spot');
          var h = s.hotspots[i];
          if (!found[i]) {
            found[i] = true;
            nFound++;
            vibrate(25);
            var mk = document.createElement('span');
            mk.className = 'marker';
            mk.style.left = h.x + '%';
            mk.style.top = h.y + '%';
            mk.innerHTML = icon('check');
            stage.appendChild(mk);
            spot.setAttribute('aria-label', h.label + ' (' + _('trouvé') + ')');
            if (counter) counter.textContent = nFound + '/' + total;
            track('found', 'hotspot:' + s.id + ':' + h.id);
            sfx.found();
          }
          var last = !free && nFound === total;
          sheet.innerHTML = sheetCard('sparkle', h.label, h.fact,
            last ? '<button class="btn btn-gold" data-act="next">' + _('Continuer') + '</button>' : (free ? '' : hintBtn));
          bindHint();
          var nb = sheet.querySelector('[data-act="next"]');
          if (nb) nb.onclick = finish;
        });
      },
    };
  }

  function lensFree() {
    return hotspotMission(byId('portail'), true);
  }

  /* ------------------------------------------------------------------ */
  /* Puzzle du maâlem (zellige)                                          */
  /* ------------------------------------------------------------------ */

  function star8(cx, cy, r) {
    var pts = [];
    for (var i = 0; i < 16; i++) {
      var a = (Math.PI / 8) * i - Math.PI / 2;
      var rr = i % 2 === 0 ? r : r * 0.7654;
      pts.push((cx + rr * Math.cos(a)).toFixed(1) + ',' + (cy + rr * Math.sin(a)).toFixed(1));
    }
    return pts.join(' ');
  }

  function zelligeSymbol() {
    var ink = '#2A1D14';
    var out = '<rect width="300" height="300" fill="#F3EEE2"/>';
    [[0, 0], [300, 0], [0, 300], [300, 300]].forEach(function (p) {
      out += '<polygon points="' + star8(p[0], p[1], 72) + '" fill="#C99A3B" stroke="' + ink + '" stroke-width="3"/>' +
        '<polygon points="' + star8(p[0], p[1], 36) + '" fill="#F3EEE2" stroke="' + ink + '" stroke-width="2"/>';
    });
    [[150, 0], [0, 150], [300, 150], [150, 300]].forEach(function (p) {
      out += '<polygon points="' + star8(p[0], p[1], 30) + '" fill="' + ink + '"/>' +
        '<polygon points="' + star8(p[0], p[1], 13) + '" fill="#F3EEE2"/>';
    });
    for (var k = 0; k < 8; k++) {
      var a = (Math.PI / 4) * k + Math.PI / 8;
      var pt = function (r, d) { return (150 + r * Math.cos(a + d)).toFixed(1) + ',' + (150 + r * Math.sin(a + d)).toFixed(1); };
      out += '<polygon points="' + pt(64, 0) + ' ' + pt(96, 0.2) + ' ' + pt(122, 0) + ' ' + pt(96, -0.2) + '" fill="' + (k % 2 ? '#1D5866' : '#9C3D2E') + '" stroke="' + ink + '" stroke-width="2.5"/>';
    }
    out += '<polygon points="' + star8(150, 150, 76) + '" fill="#1F6E54" stroke="' + ink + '" stroke-width="3"/>' +
      '<polygon points="' + star8(150, 150, 42) + '" fill="#F3EEE2" stroke="' + ink + '" stroke-width="2.5"/>' +
      '<polygon points="' + star8(150, 150, 19) + '" fill="#C99A3B" stroke="' + ink + '" stroke-width="1.5"/>';
    return '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><symbol id="zpat" viewBox="0 0 300 300">' + out + '</symbol></svg>';
  }

  function zelligeMission(s) {
    var turns = [];
    for (var i = 0; i < 9; i++) turns.push(i === 4 ? 0 : 1 + Math.floor(Math.random() * 3));
    var optimal = turns.reduce(function (a, t) { return a + ((4 - t) % 4); }, 0);
    var tiles = turns.map(function (t, i) {
      var x = (i % 3) * 100, y = Math.floor(i / 3) * 100;
      return '<button class="tile' + (i === 4 ? ' fixed' : '') + '" data-tile="' + i + '" aria-label="' + esc(i === 4 ? _('Pièce centrale, fixe') : _('Carreau {n}, toucher pour pivoter', { n: i + 1 })) + '"' + (i === 4 ? ' disabled' : '') + '>' +
        '<svg viewBox="' + x + ' ' + y + ' 100 100" style="transform:rotate(' + t * 90 + 'deg)"><use href="#zpat" width="300" height="300"/></svg></button>';
    }).join('');
    return {
      title: s.typeLabel,
      full: true,
      html:
        '<div class="game">' + zelligeSymbol() + '<div class="lens-top">' +
        '<a class="icon-btn dark" href="#/etape/' + s.id + '" aria-label="' + esc(_('Quitter')) + '">' + icon('close') + '</a>' +
        '<div class="ttl"><b>' + s.typeLabel + '</b><small>' + s.title + '</small></div><span class="counter" data-moves>' + _('Coups : {n}', { n: 0 }) + '</span></div>' +
        '<p class="game-help">' + _('Touche un carreau pour le faire pivoter d’un quart de tour. La pièce centrale est fixe.') + '</p>' +
        '<div class="board-wrap"><div><div class="board" data-board dir="ltr">' + tiles + '</div>' +
        '<div style="text-align:center;margin-top:12px"><button class="btn btn-light" data-act="preview" style="min-height:42px">' + icon('eye') + _('Voir le modèle') + '</button></div>' +
        '<div class="target-preview" data-preview hidden><svg viewBox="0 0 300 300"><use href="#zpat" width="300" height="300"/></svg></div></div></div>' +
        '<div class="lens-sheet" data-sheet></div></div>',
      mount: function (el) {
        var moves = 0, solved = false;
        var board = el.querySelector('[data-board]');
        var mv = el.querySelector('[data-moves]');
        el.querySelector('[data-act="preview"]').onclick = function () {
          var p = el.querySelector('[data-preview]');
          p.hidden = !p.hidden;
        };
        board.addEventListener('click', function (ev) {
          var b = ev.target.closest('[data-tile]');
          if (!b || solved) return;
          var i = +b.getAttribute('data-tile');
          if (i === 4) return;
          turns[i]++;
          moves++;
          b.querySelector('svg').style.transform = 'rotate(' + turns[i] * 90 + 'deg)';
          sfx.tap();
          mv.textContent = _('Coups : {n}', { n: moves });
          vibrate(10);
          if (turns.every(function (t) { return t % 4 === 0; })) {
            solved = true;
            setTimeout(function () {
              board.classList.add('solved');
              sfx.success();
              vibrate([30, 50, 30]);
              var perfect = moves === optimal;
              track('solved', 'puzzle:' + s.id, { result: { moves: moves, optimal: optimal } });
              var sheet = el.querySelector('[data-sheet]');
              sheet.innerHTML = sheetCard('star', _('L’étoile est reformée !'), s.fact + (perfect ? ' ' + _('Aucun tour de trop : bonus +20 XP.') : ''),
                '<button class="btn btn-gold" data-act="collect">' + icon('star') + _('Récupérer le feuillet') + '</button>');
              sheet.querySelector('[data-act="collect"]').onclick = function () {
                complete(s, { bonus: perfect ? 20 : 0, badges: perfect ? ['zelliji'] : [] });
              };
            }, 320);
          }
        });
      },
    };
  }

  /* ------------------------------------------------------------------ */
  /* Frise chronologique                                                 */
  /* ------------------------------------------------------------------ */

  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  function chronoMission(s) {
    var pool = shuffle(s.events);
    if (pool[0].order === 1) pool.push(pool.shift());
    var slots = s.events.map(function (e, i) { return '<div class="slot" data-slot="' + i + '">' + (i === 0 ? _('Le plus ancien ?') : '…') + '</div>'; }).join('');
    var cards = pool.map(function (e) { return '<button class="ev-card" data-order="' + e.order + '">' + e.label + '</button>'; }).join('');
    return {
      title: s.typeLabel,
      full: true,
      html:
        '<div class="chrono"><div class="lens-top">' +
        '<a class="icon-btn" href="#/etape/' + s.id + '" aria-label="' + esc(_('Quitter')) + '">' + icon('close') + '</a>' +
        '<div class="ttl"><b>' + s.typeLabel + '</b><small>' + s.title + '</small></div><span class="counter" data-c>0/' + s.events.length + '</span></div>' +
        '<p class="muted small" style="padding:0 20px;margin:0 0 10px">' + _('Touche les événements du plus ancien au plus récent. Les dates se révèlent quand l’ordre est juste.') + '</p>' +
        '<div class="timeline" data-tl>' + slots + '</div><div class="pool" data-pool>' + cards + '</div>' +
        '<div class="lens-sheet" data-sheet style="padding-top:0"></div></div>',
      mount: function (el) {
        var next = 1, errors = 0;
        var c = el.querySelector('[data-c]');
        el.querySelector('[data-pool]').addEventListener('click', function (ev) {
          var b = ev.target.closest('[data-order]');
          if (!b) return;
          var o = +b.getAttribute('data-order');
          if (o === next) {
            var e = s.events[o - 1];
            var slot = el.querySelector('[data-slot="' + (o - 1) + '"]');
            slot.className = 'slot filled';
            slot.innerHTML = '<span class="yr">' + e.year + '</span><span>' + e.label + '</span>';
            b.remove();
            vibrate(20);
            sfx.found();
            c.textContent = o + '/' + s.events.length;
            next++;
            if (next > s.events.length) {
              var perfect = errors === 0;
              track('solved', 'timeline:' + s.id, { result: { errors: errors } });
              var sheet = el.querySelector('[data-sheet]');
              sheet.innerHTML = sheetCard('timeline', _('L’histoire est en ordre !'),
                _('La plaque de fondation, en marbre, date l’achèvement de la médersa en 1341-1342.') + (perfect ? ' ' + _('Sans erreur : bonus +20 XP.') : ''),
                '<button class="btn btn-gold" data-act="collect">' + icon('star') + _('Récupérer le feuillet') + '</button>');
              sheet.querySelector('[data-act="collect"]').onclick = function () {
                complete(s, { bonus: perfect ? 20 : 0, badges: perfect ? ['chroniqueur'] : [] });
              };
              sheet.scrollIntoView({ behavior: 'smooth', block: 'end' });
            }
          } else {
            errors++;
            b.classList.remove('wrong');
            void b.offsetWidth;
            b.classList.add('wrong');
            vibrate([15, 40, 15]);
            sfx.error();
            setTimeout(function () { b.classList.remove('wrong'); }, 450);
          }
        });
      },
    };
  }

  /* ------------------------------------------------------------------ */
  /* Défi du maître (quiz)                                               */
  /* ------------------------------------------------------------------ */

  function quizMission(s) {
    return {
      title: s.typeLabel,
      full: true,
      html: '<div class="quiz" data-quiz></div>',
      mount: function (el) {
        var root = el.querySelector('[data-quiz]');
        var qi = 0, score = 0, results = [];
        var LETTERS = T.lang === 'ar' ? ['أ', 'ب', 'ج', 'د'] : ['A', 'B', 'C', 'D'];
        function head(counter) {
          return '<div class="lens-top"><a class="icon-btn" href="#/etape/' + s.id + '" aria-label="' + esc(_('Quitter')) + '">' + icon('close') + '</a>' +
            '<div class="ttl"><b>' + s.typeLabel + '</b><small>' + s.title + '</small></div>' + (counter ? '<span class="counter">' + counter + '</span>' : '') + '</div>';
        }
        function draw() {
          var q = s.quiz[qi];
          var dots = s.quiz.map(function (_q, i) { return '<i class="' + (results[i] === true ? 'ok' : results[i] === false ? 'ko' : i === qi ? 'cur' : '') + '"></i>'; }).join('');
          root.innerHTML = head((qi + 1) + '/' + s.quiz.length) +
            '<div class="dots" aria-hidden="true">' + dots + '</div>' +
            '<div class="q-body"><p class="eyebrow">' + _('Question {n}', { n: qi + 1 }) + '</p><h2>' + q.q + '</h2><div class="options" role="group">' +
            q.options.map(function (o, i) { return '<button class="option" data-opt="' + i + '"><span class="l">' + LETTERS[i] + '</span><span>' + o + '</span></button>'; }).join('') +
            '</div><div data-explain></div><div class="q-actions" data-next></div></div>';
          root.querySelector('.options').addEventListener('click', function (ev) {
            var b = ev.target.closest('[data-opt]');
            if (!b || results[qi] !== undefined) return;
            var i = +b.getAttribute('data-opt');
            var ok = i === q.answer;
            results[qi] = ok;
            if (ok) score++;
            track('answered', 'quiz:' + s.id + ':' + (qi + 1), { result: { success: ok } });
            vibrate(ok ? 25 : [15, 40, 15]);
            if (ok) sfx.success(); else sfx.error();
            root.querySelectorAll('[data-opt]').forEach(function (x) {
              var j = +x.getAttribute('data-opt');
              x.disabled = true;
              if (j === q.answer) x.classList.add('ok');
              else if (j === i) x.classList.add('ko');
            });
            root.querySelector('[data-explain]').innerHTML = '<div class="explain"><b>' + (ok ? _('Bravo !') : _('Pas tout à fait.')) + '</b> ' + q.explain + '</div>';
            var last = qi === s.quiz.length - 1;
            root.querySelector('[data-next]').innerHTML = '<button class="btn btn-primary btn-block">' + (last ? _('Voir mon résultat') : _('Question suivante')) + '</button>';
            root.querySelector('[data-next] .btn').onclick = function () { if (last) end(); else { qi++; draw(); } };
          });
        }
        function end() {
          var perfect = score === s.quiz.length;
          root.innerHTML = head('') +
            '<div class="q-body" style="text-align:center"><p class="eyebrow">' + _('Résultat') + '</p><h2 style="font-size:3.2rem;margin:10px 0 0" dir="ltr">' + score + ' / ' + s.quiz.length + '</h2>' +
            '<p class="muted">' + (perfect ? _('Le maître est impressionné ! Bonus +25 XP.') : score >= 2 ? _('Le maître hoche la tête : tu progresses.') : _('Le maître sourit : on apprend aussi de ses erreurs.')) + '</p>' +
            '<div class="q-actions"><button class="btn btn-gold btn-block" data-act="collect">' + icon('star') + _('Recevoir le feuillet') + '</button></div></div>';
          root.querySelector('[data-act="collect"]').onclick = function () {
            complete(s, { bonus: perfect ? 25 : 0, badges: perfect ? ['savant'] : [] });
          };
        }
        draw();
      },
    };
  }

  /* ------------------------------------------------------------------ */
  /* Idriss — agent conversationnel                                        */
  /* ------------------------------------------------------------------ */

  var chatLog = [];

  // Même agent que la version Web (assets/js/shared.js).
  function answer(q) { return T.nourAnswer(q); }

  function msgHTML(m) {
    if (m.me) return '<div class="msg me" dir="auto">' + esc(m.text) + '</div>';
    var src = m.src === 'kb' ? '<span class="src">' + icon('shield') + _('Fiche vérifiée · {id}', { id: m.ref }) + '</span>'
      : m.src === 'out' ? '<span class="src warn">' + icon('info') + _('Hors corpus : pas de réponse inventée') + '</span>' : '';
    return '<div class="msg bot">' + m.text + src + (m.extra || '') + '</div>';
  }

  function nour(missionSt) {
    var goal = missionSt ? missionSt.chatGoal : 0;
    var asked = 0;
    if (!chatLog.length) chatLog.push({ me: false, text: T.nour.intro });
    var banner = missionSt
      ? '<div class="mission-banner">' + icon('leaf') + '<span>' + _('Mission : {a}/{b} questions', { a: '<span data-mc>0</span>', b: goal }) + '</span><span class="bar"><i data-mb style="width:0"></i></span></div>'
      : '';
    return {
      title: _('Idriss'),
      tab: missionSt ? null : 'nour',
      full: !!missionSt,
      html:
        '<div class="chat"><div class="chat-head">' +
        (missionSt ? '<a class="icon-btn dark" href="#/etape/' + missionSt.id + '" aria-label="' + esc(_('Quitter')) + '">' + icon('back') + '</a>' : '') +
        '<span class="avatar" aria-hidden="true">' + _('I') + '</span><div class="who"><b>' + _('Idriss') + '</b><small><i></i>' + _('Compagnon IA · réponses sourcées') + '</small></div>' + (missionSt ? '' : langButton()) + '</div>' +
        banner + '<div class="msgs" data-msgs aria-live="polite">' + chatLog.map(msgHTML).join('') + '</div>' +
        '<div class="suggest" data-sugg>' + T.nour.suggestions.map(function (q) { return '<button>' + q + '</button>'; }).join('') + '</div>' +
        '<p class="ai-note">' + _('Personnage fictif animé par une IA · ne collecte pas tes messages') + '</p>' +
        '<form class="composer" data-form><button type="button" class="icon-btn" data-act="mic" aria-label="' + esc(_('Poser la question à voix haute')) + '">' + icon('mic') + '</button>' +
        '<input type="text" data-input dir="auto" placeholder="' + esc(_('Pose ta question à Idriss…')) + '" aria-label="' + esc(_('Ta question')) + '" autocomplete="off" maxlength="200">' +
        '<button type="submit" class="icon-btn send" aria-label="' + esc(_('Envoyer')) + '">' + icon('send') + '</button></form></div>',
      mount: function (el) {
        var msgs = el.querySelector('[data-msgs]');
        var input = el.querySelector('[data-input]');
        var busy = false;
        var timers = [];
        onCleanup(function () { timers.forEach(clearTimeout); });
        function scroll() { window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }); }
        setTimeout(scroll, 50);

        function push(m) {
          chatLog.push({ me: m.me, text: m.text, src: m.src, ref: m.ref });
          msgs.insertAdjacentHTML('beforeend', msgHTML(m));
          scroll();
        }

        function ask(text) {
          text = text.trim();
          if (!text || busy) return;
          busy = true;
          push({ me: true, text: text });
          input.value = '';
          var typing = document.createElement('div');
          typing.className = 'msg bot typing';
          typing.innerHTML = '<i></i><i></i><i></i>';
          msgs.appendChild(typing);
          scroll();
          var hit = answer(text);
          track('asked', 'nour', { topic: hit ? hit.id : 'hors-corpus' });
          timers.push(setTimeout(function () {
            typing.remove();
            push(hit ? { me: false, text: hit.a, src: 'kb', ref: '#' + (T.nour.kb.map(function (e) { return e.id; }).indexOf(hit.id) + 1) } : { me: false, text: T.nour.fallback, src: 'out' });
            sfx.blip();
            busy = false;
            S.chatAsked++;
            if (S.chatAsked >= 5 && award('curieux')) toast(_('Badge « {b} » obtenu !', { b: badgeById('curieux').name }), 'chat');
            save();
            if (missionSt) {
              asked++;
              var c = Math.min(asked, goal);
              el.querySelector('[data-mc]').textContent = c;
              el.querySelector('[data-mb]').style.width = (c / goal) * 100 + '%';
              if (asked === goal) {
                timers.push(setTimeout(function () {
                  push({ me: false, text: _('Merci pour tes questions ! En t’écoutant, je me suis souvenu : le sixième feuillet était glissé sous ma natte.'),
                    extra: '<div style="margin-top:10px"><button class="btn btn-gold" data-act="collect" style="min-height:44px">' + icon('star') + _('Récupérer le feuillet') + '</button></div>' });
                  var all = msgs.querySelectorAll('[data-act="collect"]');
                  all[all.length - 1].onclick = function () { complete(missionSt, {}); };
                }, 700));
              }
            }
          }, 650 + Math.min(900, text.length * 12)));
        }

        el.querySelector('[data-form]').onsubmit = function (ev) { ev.preventDefault(); ask(input.value); };
        el.querySelector('[data-sugg]').addEventListener('click', function (ev) {
          var b = ev.target.closest('button');
          if (b) ask(b.textContent);
        });
        el.querySelector('[data-act="mic"]').onclick = function () {
          toast(_('Questions à voix haute (français, arabe, darija) : prévues en phase 2.'), 'mic');
        };
      },
    };
  }

  /* ------------------------------------------------------------------ */
  /* Passeport                                                           */
  /* ------------------------------------------------------------------ */

  function passport() {
    var lv = levelOf(S.xp);
    var leaves = T.stations.map(function (s) {
      var got = S.pages.indexOf(s.id) !== -1;
      return '<a class="leaf' + (got ? ' got' : '') + '" href="#/etape/' + s.id + '" aria-label="' + esc(got ? _('Feuillet {r} trouvé', { r: ROMAN[s.num - 1] }) : _('Feuillet {r} manquant', { r: ROMAN[s.num - 1] })) + '"><span class="n">' + ROMAN[s.num - 1] + '</span>' + (got ? s.title : '?') + '</a>';
    }).join('') + '<a class="leaf' + (S.pages.length === 7 ? ' got' : '') + '" href="#/ijaza" aria-label="' + esc(_('Ijaza')) + '">' + icon('seal', 'style="width:24px;height:24px"') + _('Ijaza') + '</a>';
    var badges = T.badges.map(function (b) {
      var got = S.badges.indexOf(b.id) !== -1;
      return '<div class="badge' + (got ? ' got' : '') + '" title="' + esc(b.desc) + '"><span class="medal">' + icon(got ? b.icon : 'lock') + '</span>' + b.name + '</div>';
    }).join('');
    var mins = S.startedAt ? Math.max(1, Math.round((Date.now() - S.startedAt) / 60000)) : 0;
    var initial = (S.name || _('Talib')).trim().charAt(0).toUpperCase() || 'T';
    var hasWeb = S.badges.indexOf('voyageur') !== -1;
    return {
      title: _('Passeport'),
      tab: 'pass',
      html:
        '<div>' + topbar() +
        '<div class="pass-head"><div class="pass-id"><span class="seal" data-seal>' + esc(initial) + '</span><div style="flex:1">' +
        '<span class="level-name">' + lv.cur.name + '</span>' +
        '<label class="sr-only" for="pname">' + _('Ton prénom (facultatif)') + '</label><input id="pname" data-name dir="auto" value="' + esc(S.name) + '" placeholder="' + esc(_('Ton prénom')) + '" maxlength="24" autocomplete="off"></div></div>' +
        '<div class="xpbar"><div class="row"><span><bdi>' + S.xp + ' XP</bdi></span><span>' + (lv.next ? lv.next.name + ' · <bdi>' + lv.next.min + ' XP</bdi>' : _('Rang maximal')) + '</span></div>' +
        '<div class="track"><i style="width:' + lv.pct + '%"></i></div></div></div>' +
        '<div class="section"><div class="section-title"><h2>' + _('La Risala d’Ibn Abi Zayd') + '</h2><span class="muted small">' + S.pages.length + '/7</span></div><div class="pages-grid">' + leaves + '</div></div>' +
        '<div class="section"><div class="section-title"><h2>' + _('Badges') + '</h2><span class="muted small">' + S.badges.length + '/' + T.badges.length + '</span></div><div class="badges-grid">' + badges + '</div></div>' +
        '<div class="section"><div class="stats"><div class="stat"><b>' + Object.keys(S.done).length + '</b><small>' + _('missions') + '</small></div>' +
        '<div class="stat"><b>' + S.chatAsked + '</b><small>' + _('questions à Idriss') + '</small></div><div class="stat"><b>' + mins + '</b><small>' + _('minutes') + '</small></div></div></div>' +
        '<div class="section"><div class="touraty-card" style="flex-wrap:wrap"><span class="ic">' + icon('panorama') + '</span><div class="txt"><b>' + _('Joué à la version Web ?') + '</b>' +
        (hasWeb ? _('Badge « {b} » obtenu : bienvenue à la médersa !', { b: badgeById('voyageur').name }) + '</div>' :
          _('Entre ton code de passage pour débloquer le badge « {b} ».', { b: badgeById('voyageur').name }) + '</div>' +
          '<form data-code style="display:flex;gap:8px;width:100%"><label class="sr-only" for="wcode">' + _('Code de passage') + '</label><input id="wcode" data-wcode dir="ltr" placeholder="T1341-XXXXX" maxlength="12" autocomplete="off" style="flex:1;min-width:0;height:44px;border-radius:12px;border:1.5px solid var(--line);padding:0 12px;font:inherit;text-transform:uppercase"><button class="btn btn-primary" style="min-height:44px;padding:0 16px">' + _('Valider') + '</button></form>') +
        '</div></div>' +
        '<div class="section"><div class="touraty-card"><span class="ic">' + icon('cloud') + '</span><div class="txt"><b>' + _('Garder mes souvenirs') + '</b>' + _('Synchronise ton passeport avec Touraty pour le retrouver sur les autres sites du Royaume.') + '</div>' +
        '<button class="btn btn-ghost" data-act="sync" style="min-height:40px;padding:0 14px">' + _('Relier') + '</button></div></div>' +
        '<div class="section" style="text-align:center"><a class="link-btn" href="#/apropos">' + _('Réglages & confidentialité') + '</a></div></div>',
      mount: function (el) {
        var inp = el.querySelector('[data-name]');
        inp.oninput = function () {
          S.name = inp.value.trim();
          save();
          el.querySelector('[data-seal]').textContent = (S.name || _('Talib')).charAt(0).toUpperCase();
        };
        var cf = el.querySelector('[data-code]');
        if (cf) cf.onsubmit = function (ev) {
          ev.preventDefault();
          var v = el.querySelector('[data-wcode]').value;
          if (!T.visitCode.valid(v)) { sfx.error(); toast(_('Code inconnu : vérifie-le sur l’écran de fin de la version Web.'), 'info'); return; }
          if (award('voyageur')) { S.xp += 50; save(); sfx.page(); track('redeemed', 'web-code'); toast(_('Badge « {b} » obtenu : +50 XP !', { b: badgeById('voyageur').name }), 'sparkle'); render(); }
        };
        el.querySelector('[data-act="sync"]').onclick = function () {
          toast(_('Synchronisation via l’API Touraty (compte facultatif) : prévue à l’intégration.'), 'cloud');
        };
      },
    };
  }

  /* ------------------------------------------------------------------ */
  /* Ijaza                                                               */
  /* ------------------------------------------------------------------ */

  function cornerSVG(cls) {
    return '<svg class="corner ' + cls + '" viewBox="0 0 40 40" aria-hidden="true"><polygon points="' + star8(20, 20, 16) + '" fill="#C99A3B"/><polygon points="' + star8(20, 20, 7) + '" fill="#FCF4E2"/></svg>';
  }

  function ijaza() {
    if (S.pages.length < T.stations.length) {
      var left = T.stations.length - S.pages.length;
      return {
        title: _('Ijaza'),
        tab: 'pass',
        html: '<div class="ijaza-wrap"><a class="icon-btn dark" href="#/passeport" aria-label="' + esc(_('Retour')) + '">' + icon('back') + '</a>' +
          '<div class="ijaza-locked">' + icon('lock', 'style="width:48px;height:48px;margin:0 auto;color:var(--gold)"') + '<h2>' + _('Ijaza scellée') + '</h2>' +
          '<p>' + _('Feuillets restants : {n}.', { n: left }) + ' ' + _('L’Ijaza était l’autorisation qu’un maître remettait à son élève pour transmettre un savoir.') + '</p>' +
          '<a class="btn btn-gold" href="#/parcours">' + _('Continuer la quête') + '</a></div></div>',
      };
    }
    var lv = levelOf(S.xp);
    var date = T.fmtDate(new Date(), { day: 'numeric', month: 'long', year: 'numeric' });
    track('earned', 'ijaza');
    return {
      title: _('Ijaza'),
      full: true,
      html:
        '<div class="ijaza-wrap"><a class="icon-btn dark" href="#/passeport" aria-label="' + esc(_('Retour')) + '">' + icon('back') + '</a>' +
        (S.name ? '' : '<label class="sr-only" for="iname">' + _('Ton prénom') + '</label><input id="iname" data-iname dir="auto" placeholder="' + esc(_('Écris ton prénom pour le certificat')) + '" maxlength="24" style="margin-bottom:12px;height:46px;border-radius:12px;border:0;padding:0 14px;font:inherit">') +
        '<article class="ijaza" aria-label="' + esc(_('Certificat Ijaza')) + '">' + cornerSVG('tl') + cornerSVG('tr') + cornerSVG('bl') + cornerSVG('br') +
        '<p class="ar" lang="ar">إجازة</p><h1>' + _('Ijaza') + '</h1><p class="sub">' + _('Certificat de talib · Médersa Mérinide de Salé') + '</p>' +
        '<p>' + _('Nous attestons que') + '</p><div class="name" data-cname dir="auto">' + esc(S.name || _('Talib')) + '</div>' +
        '<p>' + _('a retrouvé les sept feuillets de la Risala du maître et parcouru la médersa fondée par le sultan Abou al-Hassan.') + '</p>' +
        '<div class="wax"><svg viewBox="0 0 40 40" aria-hidden="true"><polygon points="' + star8(20, 20, 17) + '" fill="#E9A493"/><polygon points="' + star8(20, 20, 8) + '" fill="#9E3526"/></svg></div>' +
        '<p class="meta">' + _('Salé, le {d}', { d: date }) + ' · ' + _('Rang : {r}', { r: lv.cur.name }) + ' · <bdi>' + S.xp + ' XP</bdi></p></article>' +
        '<div class="ijaza-actions"><button class="btn btn-gold btn-block" data-act="share">' + icon('share') + _('Partager mon Ijaza') + '</button>' +
        '<a class="btn btn-light btn-block" href="#/accueil">' + _('Retour à l’accueil') + '</a></div></div>',
      mount: function (el) {
        var ii = el.querySelector('[data-iname]');
        if (ii) ii.oninput = function () { S.name = ii.value.trim(); save(); el.querySelector('[data-cname]').textContent = S.name || _('Talib'); };
        el.querySelector('[data-act="share"]').onclick = function () {
          var text = _('{name} a obtenu son Ijaza à la Médersa Mérinide de Salé avec Talib 1341 !', { name: S.name || _('Un talib') });
          track('shared', 'ijaza');
          if (navigator.share) navigator.share({ title: _('Mon Ijaza · Talib 1341'), text: text }).catch(function () {});
          else if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { toast(_('Texte copié : colle-le où tu veux !'), 'share'); });
          else toast(text, 'share');
        };
      },
    };
  }

  /* ------------------------------------------------------------------ */
  /* Réglages, confidentialité, démo                                     */
  /* ------------------------------------------------------------------ */

  function eventLine(e) {
    return '<div><span class="k">' + e.ts.slice(11, 19) + '</span> ' + esc(e.verb) + ' → ' + esc(e.object) +
      (e.topic ? ' [' + esc(e.topic) + ']' : '') + (e.result ? ' ' + esc(JSON.stringify(e.result)) : '') + '</div>';
  }

  function about() {
    return {
      title: _('Réglages'),
      tab: 'home',
      html:
        '<div>' + topbar() +
        '<div class="page-head"><p class="eyebrow">' + _('Réglages') + '</p><h1 class="h-display h1">' + _('Langue, accessibilité & confidentialité') + '</h1></div>' +
        '<div class="section-title" style="padding:0 20px"><h2>' + _('Langue') + '</h2></div>' +
        '<div style="padding:0 20px">' + T.langSwitch('block') + '</div>' +
        '<div class="section-title" style="padding:0 20px"><h2>' + _('Accessibilité') + '</h2></div>' +
        '<div class="settings-card">' +
        switchRow('largeText', 'text', _('Texte agrandi'), _('Augmente la taille de tous les textes.')) +
        switchRow('reduceMotion', 'eye', _('Réduire les animations'), _('Pour les personnes sensibles au mouvement.')) +
        switchRow('sound', 'volume', _('Sons'), _('Effets sonores discrets, générés sur l’appareil.')) +
        switchRow('audio', 'volume', _('Audio-description'), _('Récits lus à voix haute, descriptions des visuels.')) + '</div>' +
        '<div class="section-title" style="padding:0 20px"><h2>' + _('Confidentialité') + '</h2></div>' +
        '<div class="settings-card">' +
        switchRow('analytics', 'shield', _('Statistiques anonymes'), _('Événements d’usage sans identité, pour piloter le site.')) +
        switchRow('location', 'pin', _('Localisation'), _('Utilisée sur l’appareil uniquement.')) +
        switchRow('camera', 'camera', _('Caméra'), _('Lentille du temps ; aucune image n’est envoyée.')) + '</div>' +
        '<div class="section-title" style="padding:0 20px"><h2>' + _('Ce qui est transmis') + '</h2><span class="muted small">' + _('démo') + '</span></div>' +
        '<div class="event-log" data-log dir="ltr">' + (events.length ? events.slice(-14).reverse().map(eventLine).join('') : '<div>' + _('Aucun événement pour l’instant.') + '</div>') + '</div>' +
        '<p class="about-text small muted" style="margin-top:8px">' + _('Événements anonymes au format xAPI, destinés au tableau de bord du site via Touraty Morocco. Jamais de nom, de position précise ni de texte libre.') + '</p>' +
        '<div class="section-title" style="padding:0 20px"><h2>' + _('Mode démonstration') + '</h2></div>' +
        '<div class="settings-card">' +
        '<div class="toggle-row"><span class="ic">' + icon('lock') + '</span><span class="txt"><b id="lbl-unlock">' + _('Débloquer toutes les étapes') + '</b><small>' + _('Pour explorer librement la maquette.') + '</small></span>' +
        '<label class="switch"><input type="checkbox" data-unlock aria-labelledby="lbl-unlock"' + (S.unlockAll ? ' checked' : '') + '><span></span></label></div>' +
        '<div class="toggle-row"><span class="ic">' + icon('refresh') + '</span><span class="txt"><b>' + _('Réinitialiser la quête') + '</b><small>' + _('Efface la progression stockée sur cet appareil.') + '</small></span>' +
        '<button class="btn btn-ghost danger" data-act="reset" style="min-height:40px;padding:0 14px">' + _('Effacer') + '</button></div></div>' +
        '<div class="section-title" style="padding:0 20px"><h2>' + _('À propos') + '</h2></div>' +
        '<div class="about-text"><p>' + _('Talib 1341 est une maquette interactive préparée pour l’AMI « Gamification Lab » (Domaine B) — Médersa Mérinide de Salé.') + '</p>' +
        '<p>' + _('Les illustrations sont des créations stylisées ; la « restitution 1341 » est hypothétique. Les contenus historiques sont issus de sources publiques et seront validés par un comité scientifique avant diffusion. Idriss, la copie perdue du maître et ses notes en marge sont des fictions pédagogiques ; la Risala d’Ibn Abi Zayd est un livre réel.') + '</p></div>' +
        '<div class="section" style="text-align:center"><a class="link-btn" href="#/bienvenue">' + _('Revoir l’écran d’accueil') + '</a></div></div>',
      mount: function (el) {
        bindSwitches(el);
        var u = el.querySelector('[data-unlock]');
        u.onchange = function () { S.unlockAll = u.checked; save(); toast(u.checked ? _('Toutes les étapes sont accessibles.') : _('Progression normale rétablie.'), 'lock'); };
        el.querySelector('[data-act="reset"]').onclick = function () {
          if (!window.confirm(_('Effacer toute la progression de cet appareil ?'))) return;
          try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
          S = defaults();
          chatLog = [];
          applySettings();
          location.hash = '#/bienvenue';
        };
      },
    };
  }

  /* ------------------------------------------------------------------ */
  /* Démarrage                                                           */
  /* ------------------------------------------------------------------ */

  if (window.parent !== window) document.documentElement.classList.add('framed');
  applySettings();
  document.addEventListener('pointerdown', function () { sfx.unlock(); }, { once: true });
  render();

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('sw.js').catch(function () { /* hors ligne non critique */ });
  }

  // Pilotage depuis la page de présentation (iframe) : navigation, langue et remise à zéro.
  window.addEventListener('message', function (ev) {
    if (window.parent === window || ev.source !== window.parent) return;
    var d = ev.data;
    if (!d || typeof d.type !== 'string') return;
    if (d.type === 'talib:go' && typeof d.hash === 'string' && /^#\/[\w\/-]*$/.test(d.hash)) {
      if (!S.onboarded) { S.onboarded = true; S.startedAt = S.startedAt || Date.now(); award('premier-pas'); }
      S.unlockAll = true; // raccourcis de démonstration : toutes les étapes accessibles
      save();
      location.hash = d.hash;
    } else if (d.type === 'talib:lang' && typeof d.lang === 'string') {
      T.setLang(d.lang);
    } else if (d.type === 'talib:reset') {
      try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
      S = defaults();
      chatLog = [];
      applySettings();
      if (location.hash === '#/bienvenue') render(); else location.hash = '#/bienvenue';
    }
  });
})();
