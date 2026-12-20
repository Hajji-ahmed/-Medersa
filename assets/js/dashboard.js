/*
 * Console du site — tableau de bord gestionnaire (maquette).
 * DONNÉES SIMULÉES : générées de façon déterministe pour illustrer les
 * indicateurs que produira le pilote (événements xAPI anonymisés).
 */
(function () {
  'use strict';

  /* ---------------- Données simulées (déterministes) ---------------- */

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  var rnd = mulberry32(1341);

  var PROFILES = {
    explorateur: { label: 'Explorateurs', wd: 30, we: 58, done: [0.97, 0.93, 0.89, 0.84, 0.79, 0.74, 0.68], dur: 42, sat: 4.6, nour: 2.3, adopt: 0.29, quiz: 0 },
    famille: { label: 'Familles', wd: 12, we: 40, done: [0.97, 0.93, 0.86, 0.74, 0.70, 0.65, 0.61], dur: 35, sat: 4.7, nour: 3.1, adopt: 0.41, quiz: -0.05 },
    classe: { label: 'Classes', wd: 17, we: 1, done: [0.99, 0.98, 0.96, 0.93, 0.91, 0.87, 0.82], dur: 54, sat: 4.4, nour: 1.6, adopt: 0.62, quiz: 0.04 },
  };
  var PKEYS = ['explorateur', 'famille', 'classe'];
  var STATIONS = ['Portail', 'Cour', 'Colonnes', 'Plaque', 'Oratoire', 'Chambres', 'Terrasse'];
  var QUIZ = [['Fondateur', 0.87], ['Rôle de la médersa', 0.92], ['Financement (habous)', 0.57], ['Bois de cèdre', 0.80]];
  var TOPICS = [
    ['Vie des étudiants', 0.21], ['Fondateur', 0.16], ['Zellige', 0.13], ['Dates', 0.10], ['Habous', 0.08],
    ['Terrasse', 0.07], ['Cèdre', 0.05], ['Inscriptions', 0.05], ['Autres thèmes', 0.08], ['Hors corpus', 0.07],
  ];
  var HOURS = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18];
  var HOUR_W = [0.05, 0.11, 0.14, 0.12, 0.07, 0.06, 0.10, 0.13, 0.12, 0.10];
  var DOW = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

  var END = new Date(2027, 5, 30);
  var NDAYS = 180;
  var days = [];
  for (var i = 0; i < NDAYS; i++) {
    var d = new Date(END);
    d.setDate(END.getDate() - (NDAYS - 1 - i));
    var dow = d.getDay();
    var we = dow === 0 || dow === 6;
    var growth = 0.72 + 0.28 * (i / NDAYS);
    var row = { date: d };
    PKEYS.forEach(function (k) {
      var p = PROFILES[k];
      var base = we ? p.we : p.wd;
      if (dow === 5 && k !== 'classe') base *= 0.8;
      row[k] = Math.max(0, Math.round(base * growth * (0.85 + rnd() * 0.3)));
    });
    days.push(row);
  }

  /* ---------------- Utilitaires ---------------- */

  var nf = new Intl.NumberFormat('fr-FR');
  function fmt(n) { return nf.format(Math.round(n)); }
  function pct(x) { return Math.round(x * 100) + ' %'; }
  function dateFR(d, opts) { return d.toLocaleDateString('fr-FR', opts || { day: 'numeric', month: 'short' }); }
  function sum(a) { return a.reduce(function (s, x) { return s + x; }, 0); }
  function el(tag, attrs, text) {
    var e = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    return e;
  }
  // Pas de graduation « rond » (1, 2, 5 × 10^n) et maximum qui en est un multiple.
  function niceScale(v, n) {
    var raw = v / n, p = Math.pow(10, Math.floor(Math.log10(raw))), steps = [1, 2, 5, 10], step = 10 * p;
    for (var i = 0; i < steps.length; i++) if (steps[i] * p >= raw) { step = steps[i] * p; break; }
    return { step: step, max: step * Math.ceil(v / step) };
  }

  var tip = document.createElement('div');
  tip.className = 'tip';
  tip.setAttribute('role', 'status');
  document.body.appendChild(tip);
  function showTip(x, y, value, label) {
    tip.textContent = '';
    var s = document.createElement('strong'); s.textContent = value;
    var l = document.createElement('span'); l.textContent = label;
    tip.appendChild(s); tip.appendChild(l);
    var w = tip.offsetWidth || 160;
    tip.style.left = Math.min(window.innerWidth - w - 8, x + 14) + 'px';
    tip.style.top = (y - 52) + 'px';
    tip.classList.add('on');
  }
  function hideTip() { tip.classList.remove('on'); }
  function bindTip(node, value, label, onHL) {
    function at(ev) {
      var r = node.getBoundingClientRect();
      var x = ev && ev.clientX != null ? ev.clientX : r.left + r.width / 2;
      var y = ev && ev.clientY != null ? ev.clientY : r.top;
      showTip(x, y, value, label);
      if (onHL) onHL(true);
    }
    node.addEventListener('pointermove', at);
    node.addEventListener('focus', function () { at(null); });
    node.addEventListener('pointerleave', function () { hideTip(); if (onHL) onHL(false); });
    node.addEventListener('blur', function () { hideTip(); if (onHL) onHL(false); });
  }

  /* ---------------- État des filtres ---------------- */

  var F = { period: 30, profile: 'all' };

  function keys() { return F.profile === 'all' ? PKEYS : [F.profile]; }
  function count(row) { return sum(keys().map(function (k) { return row[k]; })); }
  function slice(offset) {
    var endI = NDAYS - offset * F.period;
    return days.slice(endI - F.period, endI);
  }
  function weighted(rows, field) {
    var tot = 0, acc = 0;
    keys().forEach(function (k) {
      var c = sum(rows.map(function (r) { return r[k]; }));
      tot += c;
      acc += c * (typeof field === 'function' ? field(PROFILES[k], k) : PROFILES[k][field]);
    });
    return tot ? acc / tot : 0;
  }

  /* ---------------- KPI ---------------- */

  function delta(cur, prev, unit, digits) {
    if (!prev) return '<span class="delta">—</span>';
    var dv = unit === 'pts' ? (cur - prev) * 100 : ((cur - prev) / prev) * 100;
    var up = dv >= 0;
    var txt = (up ? '+' : '−') + Math.abs(dv).toFixed(digits || 0).replace('.', ',') + (unit === 'pts' ? ' pts' : ' %');
    return '<span class="delta ' + (up ? 'up' : 'down') + '">' + (up ? '▲ ' : '▼ ') + txt + ' <span style="color:var(--text-secondary);font-weight:600">vs période précédente</span></span>';
  }

  function sparkline(values) {
    var w = 220, h = 30, max = Math.max.apply(null, values), min = Math.min.apply(null, values);
    var pts = values.map(function (v, i) { return [i * (w / (values.length - 1)), h - 3 - ((v - min) / (max - min || 1)) * (h - 6)]; });
    var d = pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' ');
    var last = pts[pts.length - 1];
    return '<svg class="spark" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" aria-hidden="true"><path d="' + d + '" fill="none" stroke="#BDB2A2" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>' +
      '<circle cx="' + last[0] + '" cy="' + last[1] + '" r="4" fill="var(--series-1)" stroke="#fff" stroke-width="2"/></svg>';
  }

  function renderKPIs() {
    var cur = slice(0), prev = slice(1);
    var starts = sum(cur.map(count)), pStarts = sum(prev.map(count));
    var comp = weighted(cur, function (p) { return p.done[6]; });
    var pComp = weighted(prev, function (p) { return p.done[6] - 0.03; });
    var dur = weighted(cur, 'dur');
    var sat = weighted(cur, 'sat');
    var adopt = weighted(cur, 'adopt'), pAdopt = weighted(prev, function (p) { return p.adopt - 0.025; });
    var weeks = [];
    for (var w = 11; w >= 0; w--) weeks.push(sum(days.slice(NDAYS - (w + 1) * 7, NDAYS - w * 7).map(count)));
    document.getElementById('kpis').innerHTML =
      '<div class="tile hero"><div class="lbl">Quêtes démarrées</div><div class="val">' + fmt(starts) + '</div>' + delta(starts, pStarts, '%', 1) + sparkline(weeks) +
      '<div class="lbl" style="font-weight:600;margin-top:2px">12 dernières semaines</div></div>' +
      '<div class="tile"><div class="lbl">Taux d’Ijaza (quête terminée)</div><div class="val">' + pct(comp) + '</div>' + delta(comp, pComp, 'pts') + '</div>' +
      '<div class="tile"><div class="lbl">Durée médiane de visite</div><div class="val">' + Math.round(dur) + ' min</div><span class="delta">Cible : 35-50 min</span></div>' +
      '<div class="tile"><div class="lbl">Satisfaction</div><div class="val">' + sat.toFixed(1).replace('.', ',') + ' / 5</div><span class="delta">Note de fin de quête</span></div>' +
      '<div class="tile"><div class="lbl">Visiteurs du site équipés</div><div class="val">' + pct(adopt) + '</div>' + delta(adopt, pAdopt, 'pts') + '</div>';
  }

  /* ---------------- Colonnes : quêtes par jour ---------------- */

  function renderDaily() {
    var box = document.getElementById('daily');
    var rows = slice(0);
    var vals = rows.map(count);
    var W = Math.max(320, box.clientWidth), H = 230, ml = 40, mr = 58, mt = 14, mb = 26;
    var pw = W - ml - mr, ph = H - mt - mb;
    var sc = niceScale(Math.max.apply(null, vals), 4);
    var max = sc.max;
    var y = function (v) { return mt + ph - (v / max) * ph; };
    var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, width: '100%', role: 'img', 'aria-label': 'Quêtes démarrées par jour, ' + F.period + ' derniers jours' });
    for (var v = 0; v <= max + 1e-9; v += sc.step) {
      var yy = y(v);
      svg.appendChild(el('line', { x1: ml, x2: W - mr, y1: yy, y2: yy, stroke: v ? 'var(--grid)' : 'var(--axis)', 'stroke-width': 1 }));
      svg.appendChild(el('text', { x: ml - 8, y: yy + 4, 'text-anchor': 'end', 'font-size': 11, fill: 'var(--text-secondary)' }, fmt(v)));
    }
    var slot = pw / vals.length, bw = Math.min(24, slot * 0.64);
    var g = el('g', {});
    vals.forEach(function (v, i) {
      var x = ml + i * slot + (slot - bw) / 2, top = y(v), base = y(0), r = Math.min(4, (base - top), bw / 2);
      var d = 'M' + x + ' ' + base + ' V' + (top + r) + ' Q' + x + ' ' + top + ' ' + (x + r) + ' ' + top + ' H' + (x + bw - r) + ' Q' + (x + bw) + ' ' + top + ' ' + (x + bw) + ' ' + (top + r) + ' V' + base + ' Z';
      var bar = el('path', { d: d, fill: 'var(--series-1)', class: 'col' });
      g.appendChild(bar);
      var hit = el('rect', { x: ml + i * slot, y: mt, width: slot, height: ph, class: 'hit', tabindex: 0, 'aria-label': dateFR(rows[i].date, { weekday: 'long', day: 'numeric', month: 'long' }) + ' : ' + v + ' quêtes' });
      bindTip(hit, fmt(v) + ' quêtes', dateFR(rows[i].date, { weekday: 'long', day: 'numeric', month: 'long' }), function (on) { bar.classList.toggle('hl', on); });
      g.appendChild(hit);
    });
    svg.appendChild(g);
    var avg = sum(vals) / vals.length, ya = y(avg);
    svg.insertBefore(el('line', { x1: ml, x2: W - mr, y1: ya, y2: ya, stroke: 'var(--ref)', 'stroke-width': 1.5, 'stroke-dasharray': '6 4' }), g);
    svg.appendChild(el('text', { x: W - mr + 6, y: ya - 2, 'font-size': 11, 'font-weight': 700, fill: 'var(--text-secondary)' }, 'Moyenne'));
    svg.appendChild(el('text', { x: W - mr + 6, y: ya + 12, 'font-size': 11, fill: 'var(--text-secondary)' }, fmt(avg) + ' / jour'));
    var step = Math.ceil(vals.length / 7);
    rows.forEach(function (r, i) {
      if ((vals.length - 1 - i) % step) return;
      svg.appendChild(el('text', { x: ml + i * slot + slot / 2, y: H - 8, 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--text-secondary)' }, dateFR(r.date)));
    });
    box.innerHTML = '';
    box.appendChild(svg);
    document.getElementById('daily-table').innerHTML = '<tr><th>Date</th><th class="n">Quêtes</th></tr>' +
      rows.map(function (r, i) { return '<tr><td>' + dateFR(r.date, { weekday: 'short', day: 'numeric', month: 'short' }) + '</td><td class="n">' + vals[i] + '</td></tr>'; }).reverse().join('');
  }

  /* ---------------- Profils : barre segmentée ---------------- */

  function renderProfiles() {
    var rows = slice(0);
    var colors = { explorateur: 'var(--series-1)', famille: 'var(--series-2)', classe: 'var(--series-3)' };
    var parts = PKEYS.map(function (k) { return { k: k, v: sum(rows.map(function (r) { return r[k]; })) }; });
    var tot = sum(parts.map(function (p) { return p.v; }));
    var active = keys();
    var bar = document.getElementById('profiles');
    bar.innerHTML = '';
    parts.forEach(function (p) {
      if (!p.v) return;
      var on = active.indexOf(p.k) !== -1;
      var div = document.createElement('div');
      div.style.flex = p.v + ' 1 0';
      div.style.background = colors[p.k];
      div.style.opacity = on ? 1 : 0.25;
      div.tabIndex = 0;
      var share = p.v / tot;
      div.setAttribute('aria-label', PROFILES[p.k].label + ' : ' + fmt(p.v) + ' quêtes, ' + pct(share));
      if (on && share >= 0.12) div.textContent = pct(share);
      bindTip(div, pct(share) + ' · ' + fmt(p.v) + ' quêtes', PROFILES[p.k].label);
      bar.appendChild(div);
    });
    document.getElementById('profiles-legend').innerHTML = parts.map(function (p) {
      return '<span><i style="background:' + colors[p.k] + '"></i>' + PROFILES[p.k].label + '</span>';
    }).join('');
    document.getElementById('profiles-table').innerHTML = '<tr><th>Profil</th><th class="n">Quêtes</th><th class="n">Part</th></tr>' +
      parts.map(function (p) { return '<tr><td>' + PROFILES[p.k].label + '</td><td class="n">' + fmt(p.v) + '</td><td class="n">' + pct(p.v / tot) + '</td></tr>'; }).join('');
  }

  /* ---------------- Entonnoir par étape ---------------- */

  function renderFunnel() {
    var rows = slice(0);
    var rates = STATIONS.map(function (_, i) { return weighted(rows, function (p) { return p.done[i]; }); });
    var worst = 0, wi = 1;
    for (var i = 1; i < rates.length; i++) { var drop = rates[i - 1] - rates[i]; if (drop > worst) { worst = drop; wi = i; } }
    var box = document.getElementById('funnel');
    box.innerHTML = '';
    rates.forEach(function (r, i) {
      var row = document.createElement('div');
      row.className = 'hbar';
      var name = document.createElement('span');
      name.textContent = (i + 1) + ' · ' + STATIONS[i];
      var wrap = document.createElement('span');
      wrap.className = 'bar-wrap';
      var bar = document.createElement('span');
      bar.className = 'bar';
      bar.style.width = 'calc(' + (r * 100) + '% - 48px)';
      bar.tabIndex = 0;
      bar.setAttribute('aria-label', 'Étape ' + (i + 1) + ' ' + STATIONS[i] + ' : ' + pct(r) + ' des quêtes');
      bindTip(bar, pct(r) + ' des quêtes', 'Étape ' + (i + 1) + ' terminée · ' + STATIONS[i]);
      var v = document.createElement('span');
      v.className = 'v';
      v.textContent = pct(r);
      wrap.appendChild(bar); wrap.appendChild(v);
      row.appendChild(name); row.appendChild(wrap);
      box.appendChild(row);
    });
    document.getElementById('funnel-insight').textContent =
      'Plus forte perte à l’étape ' + (wi + 1) + ' (' + STATIONS[wi] + ') : −' + Math.round(worst * 100) + ' pts. Piste : alléger la mission ou ajouter un indice.';
    document.getElementById('funnel-table').innerHTML = '<tr><th>Étape</th><th class="n">Quêtes ayant terminé l’étape</th></tr>' +
      rates.map(function (r, i) { return '<tr><td>' + (i + 1) + ' · ' + STATIONS[i] + '</td><td class="n">' + pct(r) + '</td></tr>'; }).join('');
  }

  /* ---------------- Affluence : carte de chaleur ---------------- */

  function renderHeat() {
    var rows = slice(0);
    var grid = DOW.map(function () { return HOURS.map(function () { return 0; }); });
    rows.forEach(function (r) {
      var di = (r.date.getDay() + 6) % 7;
      keys().forEach(function (k) {
        var n = r[k];
        HOURS.forEach(function (h, hi) {
          var w = HOUR_W[hi];
          if (di === 4 && (h === 12 || h === 13) && k !== 'classe') w *= 0.4;
          if (k === 'classe') w = (h >= 9 && h <= 11) || (h >= 14 && h <= 15) ? 0.2 : 0;
          grid[di][hi] += n * w;
        });
      });
    });
    var max = 0;
    grid.forEach(function (row) { row.forEach(function (v) { if (v > max) max = v; }); });
    var box = document.getElementById('heat');
    var W = Math.max(300, box.clientWidth), ml = 34, mt = 4, mb = 20;
    var cw = (W - ml) / HOURS.length, ch = 24;
    var H = mt + DOW.length * ch + mb;
    var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, width: '100%', role: 'img', 'aria-label': 'Affluence par jour et par heure' });
    var steps = 8;
    grid.forEach(function (row, di) {
      svg.appendChild(el('text', { x: ml - 6, y: mt + di * ch + ch / 2 + 4, 'text-anchor': 'end', 'font-size': 11, fill: 'var(--text-secondary)' }, DOW[di]));
      row.forEach(function (v, hi) {
        var s = Math.min(steps, Math.max(1, Math.ceil((v / max) * steps)));
        var cell = el('rect', { x: ml + hi * cw + 1, y: mt + di * ch + 1, width: cw - 2, height: ch - 2, rx: 3, fill: 'var(--seq-' + s + ')', class: 'cell', tabindex: 0,
          'aria-label': DOW[di] + ' ' + HOURS[hi] + 'h : ' + fmt(v) + ' quêtes' });
        bindTip(cell, fmt(v) + ' quêtes démarrées', ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'][di] + ' · ' + HOURS[hi] + 'h–' + (HOURS[hi] + 1) + 'h',
          function (on) { cell.classList.toggle('hl', on); });
        svg.appendChild(cell);
      });
    });
    HOURS.forEach(function (h, hi) {
      if (hi % 2) return;
      svg.appendChild(el('text', { x: ml + hi * cw + cw / 2, y: H - 5, 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--text-secondary)' }, h + 'h'));
    });
    box.innerHTML = '';
    box.appendChild(svg);
    document.getElementById('heat-table').innerHTML = '<tr><th>Jour</th>' + HOURS.map(function (h) { return '<th class="n">' + h + 'h</th>'; }).join('') + '</tr>' +
      grid.map(function (row, di) { return '<tr><td>' + DOW[di] + '</td>' + row.map(function (v) { return '<td class="n">' + fmt(v) + '</td>'; }).join('') + '</tr>'; }).join('');
  }

  /* ---------------- Idriss : thèmes des questions ---------------- */

  function renderTopics() {
    var rows = slice(0);
    var total = sum(rows.map(count)) * weighted(rows, 'nour');
    document.getElementById('nour-total').textContent = fmt(total) + ' questions posées à Idriss';
    var max = TOPICS[0][1];
    var box = document.getElementById('topics');
    box.innerHTML = '';
    TOPICS.forEach(function (t) {
      var row = document.createElement('div');
      row.className = 'hbar';
      var name = document.createElement('span');
      name.textContent = t[0];
      var wrap = document.createElement('span');
      wrap.className = 'bar-wrap';
      var bar = document.createElement('span');
      bar.className = 'bar' + (t[0] === 'Hors corpus' ? ' out' : '');
      bar.style.width = 'calc(' + (t[1] / max) * 100 + '% - 90px)';
      bar.tabIndex = 0;
      bar.setAttribute('aria-label', t[0] + ' : ' + pct(t[1]));
      bindTip(bar, fmt(total * t[1]) + ' questions', t[0] + ' · ' + pct(t[1]));
      var v = document.createElement('span');
      v.className = 'v';
      v.textContent = pct(t[1]);
      wrap.appendChild(bar); wrap.appendChild(v);
      if (t[0] === 'Hors corpus') {
        var note = document.createElement('span');
        note.className = 'note';
        note.textContent = 'à enrichir';
        wrap.appendChild(note);
      }
      row.appendChild(name); row.appendChild(wrap);
      box.appendChild(row);
    });
    document.getElementById('topics-table').innerHTML = '<tr><th>Thème</th><th class="n">Part</th><th class="n">Questions</th></tr>' +
      TOPICS.map(function (t) { return '<tr><td>' + t[0] + '</td><td class="n">' + pct(t[1]) + '</td><td class="n">' + fmt(total * t[1]) + '</td></tr>'; }).join('');
  }

  /* ---------------- Défi du maître : réussite par question ---------------- */

  function renderQuiz() {
    var rows = slice(0);
    var adj = weighted(rows, 'quiz');
    var box = document.getElementById('quiz');
    box.innerHTML = '';
    QUIZ.forEach(function (q) {
      var r = Math.max(0, Math.min(1, q[1] + adj));
      var m = document.createElement('div');
      m.className = 'meter';
      var n = document.createElement('span'); n.textContent = q[0];
      var tr = document.createElement('span'); tr.className = 'track';
      var f = document.createElement('span'); f.className = 'fill'; f.style.display = 'block'; f.style.width = r * 100 + '%';
      tr.appendChild(f);
      tr.tabIndex = 0;
      tr.setAttribute('aria-label', q[0] + ' : ' + pct(r) + ' de bonnes réponses');
      bindTip(tr, pct(r) + ' de bonnes réponses', q[0]);
      var b = document.createElement('b'); b.textContent = pct(r);
      m.appendChild(n); m.appendChild(tr); m.appendChild(b);
      box.appendChild(m);
    });
  }

  /* ---------------- Version Web → visite ---------------- */

  function renderWeb() {
    var rows = slice(0), prev = slice(1);
    var factor = weighted(rows, function (p, k) { return { explorateur: 0.6, famille: 0.8, classe: 1.4 }[k]; });
    var games = Math.round(sum(rows.map(count)) * factor), pGames = Math.round(sum(prev.map(count)) * factor * 0.9);
    var finished = Math.round(games * 0.48), codes = Math.round(finished * 0.21);
    document.getElementById('web').innerHTML =
      '<div class="tile"><div class="lbl">Parties Web démarrées</div><div class="val">' + fmt(games) + '</div>' + delta(games, pGames, '%', 1) + '</div>' +
      '<div class="tile"><div class="lbl">Quêtes Web terminées</div><div class="val">' + fmt(finished) + '</div><span class="delta">' + pct(finished / games) + ' des parties</span></div>' +
      '<div class="tile"><div class="lbl">Codes utilisés sur site</div><div class="val">' + fmt(codes) + '</div><span class="delta">visites générées par le Web</span></div>' +
      '<div class="tile"><div class="lbl">Conversion Web → visite</div><div class="val">' + pct(codes / finished) + '</div><span class="delta">des joueurs ayant fini la quête</span></div>';
  }

  /* ---------------- Export CSV ---------------- */

  function exportCSV() {
    var rows = slice(0);
    var lines = ['date;explorateurs;familles;classes;total'];
    rows.forEach(function (r) {
      lines.push(r.date.toISOString().slice(0, 10) + ';' + r.explorateur + ';' + r.famille + ';' + r.classe + ';' + (r.explorateur + r.famille + r.classe));
    });
    var blob = new Blob(['﻿' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'talib1341-quetes-' + F.period + 'j-simulees.csv';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  /* ---------------- Rendu ---------------- */

  function renderAll() {
    var cur = slice(0);
    document.getElementById('range').textContent = 'Du ' + dateFR(cur[0].date, { day: 'numeric', month: 'long' }) + ' au ' + dateFR(cur[cur.length - 1].date, { day: 'numeric', month: 'long', year: 'numeric' });
    renderKPIs(); renderDaily(); renderProfiles(); renderFunnel(); renderHeat(); renderTopics(); renderQuiz(); renderWeb();
  }

  document.querySelectorAll('[data-period]').forEach(function (b) {
    b.onclick = function () {
      F.period = +b.getAttribute('data-period');
      document.querySelectorAll('[data-period]').forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
      renderAll();
    };
  });
  document.getElementById('profile').onchange = function (e) { F.profile = e.target.value; renderAll(); };
  document.getElementById('export').onclick = exportCSV;
  var rt;
  window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { renderDaily(); renderHeat(); }, 120); });
  renderAll();
})();
