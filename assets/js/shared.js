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
