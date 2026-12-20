/* Page de présentation : icônes, assistante IA, pilotage de la maquette intégrée. */
(function () {
  'use strict';
  var T = window.TALIB;

  document.querySelectorAll('[data-icon]').forEach(function (n) {
    n.innerHTML = T.icon(n.getAttribute('data-icon'));
  });

  /* Assistante IA : Idriss répond à partir des fiches vérifiées de la maquette (T.nourAnswer, shared.js). */
  var chat = document.getElementById('ai-chat');
  if (chat && T.nour && T.nourAnswer) {
    var msgs = chat.querySelector('[data-msgs]'), input = chat.querySelector('[data-in]'), busy = false;
    var say = function (me, text, src) {
      var m = document.createElement('div');
      m.className = 'msg ' + (me ? 'me' : 'bot');
      m.setAttribute('dir', 'auto');
      m.textContent = text;
      if (src) {
        var tag = document.createElement('span');
        tag.className = 'src' + (src.out ? ' warn' : '');
        tag.textContent = src.out ? 'Hors corpus : pas de réponse inventée' : 'Fiche vérifiée · #' + src.ref;
        m.appendChild(tag);
      }
      msgs.appendChild(m);
      msgs.scrollTop = msgs.scrollHeight;
    };
    var ask = function (q) {
      q = String(q || '').trim();
      if (!q || busy) return;
      busy = true;
      say(true, q);
      input.value = '';
      var hit = T.nourAnswer(q);
      setTimeout(function () {
        if (hit) say(false, hit.a, { ref: T.nour.kb.map(function (e) { return e.id; }).indexOf(hit.id) + 1 });
        else say(false, T.nour.fallback, { out: true });
        busy = false;
      }, 500);
    };
    say(false, T.nour.intro);
    var sugg = chat.querySelector('[data-sugg]');
    T.nour.suggestions.forEach(function (q) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = q;
      b.onclick = function () { ask(q); };
      sugg.appendChild(b);
    });
    chat.querySelector('[data-form]').onsubmit = function (e) { e.preventDefault(); ask(input.value); };
  }

  var frame = document.getElementById('phone');
  function send(msg) { if (frame && frame.contentWindow) frame.contentWindow.postMessage(msg, '*'); }
  document.querySelectorAll('[data-go]').forEach(function (b) {
    b.onclick = function () { send({ type: 'talib:go', hash: b.getAttribute('data-go') }); };
  });
  document.querySelectorAll('[data-lang]').forEach(function (b) {
    b.onclick = function () { send({ type: 'talib:lang', lang: b.getAttribute('data-lang') }); };
  });
  var rs = document.querySelector('[data-reset]');
  if (rs) rs.onclick = function () { send({ type: 'talib:reset' }); feed.innerHTML = ''; };

  var feed = document.getElementById('feed');
  var first = true;
  window.addEventListener('message', function (ev) {
    if (!frame || ev.source !== frame.contentWindow) return;
    var d = ev.data;
    if (!d || d.type !== 'talib:event' || !d.event) return;
    if (first) { feed.innerHTML = ''; first = false; }
    var e = d.event;
    var line = document.createElement('div');
    line.className = 'e';
    line.textContent = String(e.ts).slice(11, 19) + '  ' + e.verb + ' → ' + e.object + (e.topic ? ' [' + e.topic + ']' : '') + (e.result ? ' ' + JSON.stringify(e.result) : '');
    feed.insertBefore(line, feed.firstChild);
    while (feed.children.length > 6) feed.removeChild(feed.lastChild);
  });
})();
