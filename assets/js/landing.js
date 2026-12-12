/* Page de présentation : icônes, étapes, pilotage de la maquette intégrée. */
(function () {
  'use strict';
  var T = window.TALIB;

  document.querySelectorAll('[data-icon]').forEach(function (n) {
    n.innerHTML = T.icon(n.getAttribute('data-icon'));
  });

  var st = document.getElementById('stations');
  if (st) {
    st.innerHTML = T.stations.map(function (s) {
      return '<div class="st"><span class="n">' + s.num + '</span><b>' + s.title + '</b><small>' + s.place + '</small><span class="type">' + s.typeLabel + '</span></div>';
    }).join('');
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
