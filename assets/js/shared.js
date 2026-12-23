/*
 * Briques partagées par la version mobile (app.html) et la version Web (web.html) :
 * sons générés (WebAudio, aucun fichier), agent Idriss, code de passage Web → site.
 */
window.TALIB = window.TALIB || {};
(function () {
  'use strict';
  var T = window.TALIB;

  /* ------------------------- Sons ------------------------- */
  // Gamme hijaz sur ré : couleur sonore familière au Maroc, sans échantillon audio.
  var N = { A3: 220, Bb3: 233.08, D4: 293.66, Eb4: 311.13, Fs4: 369.99, G4: 392, A4: 440, Bb4: 466.16, C5: 523.25, D5: 587.33, G5: 783.99 };
  var ctx = null, master = null, noiseBuf = null, amb = null, enabled = true;

  function ac() {
    if (!enabled) return null;
    var C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    if (!ctx) { ctx = new C(); master = ctx.createGain(); master.gain.value = 0.6; master.connect(ctx.destination); }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(f, t, dur, type, gain) {
    var c = ac(); if (!c) return;
    var o = c.createOscillator(), g = c.createGain();
    o.type = type || 'triangle';
    o.frequency.value = f;
    var t0 = c.currentTime + (t || 0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain || 0.14, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }

  function noise() {
    var c = ac(); if (!c) return null;
    if (!noiseBuf) {
      noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
      var d = noiseBuf.getChannelData(0), last = 0;
      for (var i = 0; i < d.length; i++) { var w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
    }
    var s = c.createBufferSource(); s.buffer = noiseBuf; s.loop = true; return s;
  }

  function stopAmbient() {
    if (amb) { try { amb.g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.3); var a = amb; setTimeout(function () { try { a.src.stop(); } catch (e) { /* ignore */ } }, 900); } catch (e) { /* ignore */ } }
    amb = null;
  }

  T.sfx = {
    get enabled() { return enabled; },
    set: function (on) { enabled = !!on; if (!enabled) stopAmbient(); },
    unlock: function () { ac(); },
    blip: function () { tone(N.G5, 0, 0.08, 'sine', 0.05); },
    // pas feutrés (bruit filtré) pour la version 3D
    step: function () {
      var c = ac(); if (!c) return;
      var src = noise(), f = c.createBiquadFilter(), g = c.createGain(), t0 = c.currentTime;
      f.type = 'lowpass'; f.frequency.value = 420 + Math.random() * 260;
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.06, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.13);
      src.connect(f); f.connect(g); g.connect(master); src.start(t0, Math.random()); src.stop(t0 + 0.16);
    },
    tap: function () { tone(N.D5, 0, 0.06, 'sine', 0.04); },
    found: function () { tone(N.A4, 0, 0.18); tone(N.D5, 0.09, 0.3); },
    error: function () { tone(N.Bb3, 0, 0.16, 'square', 0.035); tone(N.A3, 0.12, 0.22, 'square', 0.035); },
    success: function () { [N.D4, N.Fs4, N.A4, N.D5].forEach(function (f, i) { tone(f, i * 0.08, 0.5); }); },
    page: function () {
      [N.D4, N.Eb4, N.Fs4, N.G4, N.A4, N.Bb4, N.C5, N.D5].forEach(function (f, i) { tone(f, i * 0.055, 0.35, 'triangle', 0.09); });
      [N.D4, N.A4, N.D5].forEach(function (f) { tone(f, 0.5, 1.6, 'sine', 0.08); });
    },
    ambient: function (kind) {
      if (amb && amb.kind === kind) return;
      stopAmbient();
      if (!kind) return;
      var c = ac(); if (!c) return;
      var src = noise(), f = c.createBiquadFilter(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
      f.type = kind === 'fontaine' ? 'bandpass' : 'lowpass';
      f.frequency.value = kind === 'fontaine' ? 1100 : kind === 'vent' ? 380 : 220;
      f.Q.value = kind === 'fontaine' ? 0.6 : 0.4;
      var level = kind === 'fontaine' ? 0.05 : kind === 'vent' ? 0.06 : 0.02;
      g.gain.value = 0.0001;
      g.gain.setTargetAtTime(level, c.currentTime, 0.8);
      lfo.frequency.value = kind === 'vent' ? 0.08 : 0.3;
      lg.gain.value = level * 0.5;
      lfo.connect(lg); lg.connect(g.gain);
      src.connect(f); f.connect(g); g.connect(master);
      src.start(); lfo.start();
      amb = { kind: kind, src: src, g: g };
    },
  };

  /* ------------------------- Idriss ------------------------- */
  // Normalisation commune au français, à l'anglais et à l'arabe
  // (accents, voyelles brèves, formes de l'alif, tâ marbûta, alif maqsûra).
  function norm(t) {
    return ' ' + String(t).toLowerCase().normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[ً-ٰٟـ]/g, '')
      .replace(/[آأإٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/[^a-z0-9ء-ي]+/g, ' ') + ' ';
  }
  var AR = /[ء-ي]/;
  var KB = null, KBsrc = null;
  // Appariement sur un corpus de fiches vérifiées (maquette). Retourne la fiche, ou null hors corpus.
  T.nourAnswer = function (q) {
    if (!KB || KBsrc !== T.nour) {
      KBsrc = T.nour;
      KB = T.nour.kb.map(function (e) {
        var uniq = function (arr) { var o = {}; arr.forEach(function (k) { o[norm(k).trim()] = 1; }); return Object.keys(o); };
        var strong = uniq(e.strong);
        return { id: e.id, a: e.a, strong: strong, weak: uniq(e.weak).filter(function (k) { return strong.indexOf(k) === -1; }) };
      });
    }
    var n = norm(q), best = null, bs = 0;
    KB.forEach(function (e) {
      var sc = 0;
      // Mots arabes : recherche dans le mot (préfixes al-, wa-, bi-…) ; ailleurs : début de mot.
      var has = function (k) { return AR.test(k) ? n.indexOf(k) !== -1 : n.indexOf(' ' + k) !== -1; };
      e.strong.forEach(function (k) { if (has(k)) sc += 2; });
      e.weak.forEach(function (k) { if (has(k)) sc += 1; });
      if (sc > bs) { bs = sc; best = e; }
    });
    return bs >= 2 ? best : null; // un seul mot-clé faible ne suffit pas : mieux vaut avouer ne pas savoir
  };

  /* ------------------------- Voix ------------------------- */
  // Les personnages parlent (synthèse vocale du navigateur) et le joueur peut répondre à voix haute
  // (reconnaissance vocale du navigateur). En production : voix enregistrées par des comédiens.
  var synth = window.speechSynthesis || null;
  var Rec = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  var LOCALE = { fr: 'fr-FR', ar: 'ar-SA', en: 'en-GB' };
  // timbre de chaque personnage : hauteur, débit, et rang de voix parmi celles de la langue
  var CAST = {
    nour: { pitch: 1.05, rate: 1.02, v: 0 }, maitre: { pitch: 0.78, rate: 0.88, v: 1 }, gardien: { pitch: 0.7, rate: 0.92, v: 1 },
    marchand: { pitch: 1.12, rate: 1.08, v: 2 }, maalem: { pitch: 0.88, rate: 0.95, v: 1 }, nadhir: { pitch: 0.92, rate: 0.95, v: 2 },
    muwaqqit: { pitch: 0.82, rate: 0.9, v: 0 }, eleve: { pitch: 1.3, rate: 1.05, v: 0 }, player: { pitch: 1.1, rate: 1.05, v: 0 },
  };
  var voicesCache = null;
  function voicesFor(lang) {
    if (!synth) return [];
    var all = synth.getVoices(); if (!all.length) return [];
    var code = (LOCALE[lang] || lang).slice(0, 2).toLowerCase();
    var list = all.filter(function (v) { return v.lang && v.lang.toLowerCase().indexOf(code) === 0; });
    // voix masculines connues d'abord, quand le système en donne le nom
    var male = /male|homme|thomas|daniel|paul|henri|nicolas|maged|tarik|naayf|hamed|george|arthur|rayan/i;
    list.sort(function (a, b) { return (male.test(b.name) ? 1 : 0) - (male.test(a.name) ? 1 : 0); });
    return list;
  }
  if (synth && synth.onvoiceschanged !== undefined) synth.onvoiceschanged = function () { voicesCache = null; };
  var utt = null, rec = null;
  T.voice = {
    canSpeak: !!synth,
    canListen: !!Rec,
    // Débit d'un personnage, en lettres par seconde (l'arabe s'écrit sans voyelles brèves : moins de lettres pour la même durée)
    debit: function (who) { return (T.lang === 'ar' ? 10.5 : 14.5) * (CAST[who] || CAST.nour).rate; },
    // Dit une réplique ; cb est appelé à la fin (ou tout de suite si la voix est indisponible) ; suivi(i) : la voix en est à la lettre i.
    speak: function (text, who, cb, suivi) {
      if (!synth || !text) { if (cb) setTimeout(cb, 0); return; }
      synth.cancel();
      var c = CAST[who] || CAST.nour, u = new SpeechSynthesisUtterance(String(text).replace(/[«»“”]/g, ''));
      u.lang = LOCALE[T.lang] || 'fr-FR';
      var vs = voicesFor(T.lang); if (vs.length) u.voice = vs[c.v % vs.length];
      u.pitch = c.pitch; u.rate = c.rate;
      var done = false, fin = function () { if (done) return; done = true; if (utt === u) utt = null; if (cb) cb(); };
      u.onend = fin; u.onerror = fin;
      if (suivi) { u.onstart = function () { suivi(0); }; u.onboundary = function (e) { if (!done && e.charIndex >= 0) suivi(e.charIndex); }; }
      utt = u; synth.speak(u);
      // filet de sécurité : certains navigateurs n'envoient pas « onend »
      setTimeout(function () { if (!done && !synth.speaking) fin(); }, 1500 + String(text).length * 90);
    },
    stop: function () { if (synth) synth.cancel(); utt = null; T.voice.stopListening(); },
    // Écoute une réponse ; onText(texte) en cas de succès, onEnd() quand l'écoute s'arrête.
    listen: function (onText, onEnd) {
      if (!Rec) { if (onEnd) onEnd('unsupported'); return; }
      T.voice.stopListening();
      var r = new Rec(), got = false;
      r.lang = LOCALE[T.lang] || 'fr-FR'; r.interimResults = false; r.maxAlternatives = 3; r.continuous = false;
      r.onresult = function (e) {
        var alts = []; for (var i = 0; i < e.results[0].length; i++) alts.push(e.results[0][i].transcript);
        got = true; onText(alts);
      };
      r.onerror = function (e) { if (onEnd) onEnd(e.error || 'error'); onEnd = null; };
      r.onend = function () { if (rec === r) rec = null; if (onEnd) onEnd(got ? 'ok' : 'nothing'); onEnd = null; };
      rec = r;
      try { r.start(); } catch (err) { rec = null; if (onEnd) onEnd('error'); }
    },
    stopListening: function () { if (rec) { try { rec.abort(); } catch (e) { /* ignore */ } rec = null; } },
    // Retrouve, parmi les réponses proposées, celle que le joueur a dite (mots en commun, ou son numéro).
    match: function (alts, options) {
      var NUM = [['1', 'un', 'une', 'premier', 'premiere', 'one', 'first', 'واحد', 'الاول', 'الأول'], ['2', 'deux', 'deuxieme', 'second', 'two', 'اثنان', 'الثاني'], ['3', 'trois', 'troisieme', 'three', 'third', 'ثلاثة', 'الثالث'], ['4', 'quatre', 'four', 'اربعة', 'أربعة']];
      var best = -1, bs = 0;
      alts.forEach(function (said) {
        var n = norm(said), words = n.trim().split(' ');
        NUM.forEach(function (forms, i) { if (i < options.length && words.length <= 3 && forms.some(function (f) { return words.indexOf(norm(f).trim()) !== -1; })) { if (bs < 5) { bs = 5; best = i; } } });
        options.forEach(function (o, i) {
          var ow = norm(o).trim().split(' ').filter(function (w) { return w.length > 2; }), sc = 0;
          ow.forEach(function (w) { if (n.indexOf(' ' + w.slice(0, Math.max(4, w.length - 2))) !== -1) sc++; });
          var score = ow.length ? sc / Math.min(ow.length, 4) * 4 : 0;
          if (score > bs) { bs = score; best = i; }
        });
      });
      return bs >= 1 ? best : -1;
    },
  };

  /* ---------------- Code de passage (Web → visite sur site) ---------------- */
  var AL = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  function check(body) {
    var s = 0;
    for (var i = 0; i < body.length; i++) s += (AL.indexOf(body[i]) + 1) * (i + 3);
    return AL[s % AL.length];
  }
  T.visitCode = {
    make: function () {
      var b = '';
      for (var i = 0; i < 4; i++) b += AL[Math.floor(Math.random() * AL.length)];
      return 'T1341-' + b + check(b);
    },
    valid: function (code) {
      var m = String(code || '').toUpperCase().replace(/\s+/g, '').match(/^T1341-?([A-Z2-9]{4})([A-Z2-9])$/);
      return !!m && check(m[1]) === m[2];
    },
  };
})();
