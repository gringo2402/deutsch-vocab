/* Hausaufgaben module: homework sets typed from the course book, solutions hidden until asked for.
   Loaded after assets/vocab.js, data/hausaufgaben.js and assets/exercises.js (the shared exercise renderer).
   No dependencies; works from file:// and offline. Set data: _build/content_hausaufgaben/*.json, built into
   data/hausaufgaben.json + .js by _build/build_hausaufgaben.py (schema in _build/README.md).
   Routing: hausaufgaben.html lists all sets; hausaufgaben.html#<set-id> opens one set.
   Typed answers are kept in this browser only (localStorage key deutsch-ha-<set-id>).
*/
(function () {
  'use strict';

  var LEVELS = ['A2.2', 'B1.1', 'B1.2'];  // book levels in teaching order, as in _build/books.py
  // Newest first: latest book level on top, then the highest set number (numbers run per series).
  var SETS = (window.VOCAB_HAUSAUFGABEN || []).slice().sort(function (a, b) { return LEVELS.indexOf(b.level) - LEVELS.indexOf(a.level) || b.no - a.no; });
  var app = document.getElementById('app');
  var Speech = window.VocabApp ? window.VocabApp.speech : null;
  var X = window.Exercises;
  var I = window.I18n || { t: function (k, v, f) { return f != null ? f : k; } };
  function T(k, v, f) { return I.t(k, v, f); }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function md(s) {
    return esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<em>$1</em>');
  }
  function date(iso) {
    if (I.date) return I.date(iso);
    var d = new Date(iso + 'T12:00:00');
    return isNaN(d) ? iso : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  }
  function store(set) { return 'deutsch-ha-' + set.id; }

  // Book names for the level headings, as in _build/books.py. The list is sorted by level (newest first).
  var BOOKS = { 'A2.2': 'Schritte plus Neu 4', 'B1.1': 'Schritte plus Neu 5', 'B1.2': 'Schritte plus Neu 6' };
  function byBook(list, card) {
    var out = '', cur = null;
    list.forEach(function (x) {
      if (x.level !== cur) {
        if (cur !== null) out += '</div>';
        cur = x.level;
        out += '<h2 class="book-head">' + esc(cur) + (BOOKS[cur] ? ' <span>· ' + esc(BOOKS[cur]) + '</span>' : '') + '</h2><div class="hub ha-list">';
      }
      out += card(x);
    });
    return out + (cur !== null ? '</div>' : '');
  }

  /* ---------- views ---------- */
  function listView() {
    document.title = T('ha.doc');
    if (!SETS.length) { app.innerHTML = '<p>' + esc(T('ha.none')) + '</p>'; return; }
    app.innerHTML = byBook(SETS, function (s) {
      return '<a class="hub-card" href="#' + esc(s.id) + '">' +
        '<span class="status ready">' + esc(T('ha.set', { n: s.no }) + ' · ' + T('ha.items', { n: X.count(s.pages) })) + '</span>' +
        '<h2>' + md(s.title) + '</h2><p class="ha-en">' + md(s.title_en) + '</p>' +
        '<p>' + esc(s.book) + ' · ' + s.pages.map(function (p) { return esc(p.page); }).join(', ') + '</p>' +
        '<p class="ha-date">' + esc(T('ha.added', { d: date(s.added) })) + '</p></a>';
    });
  }

  function setView(set) {
    document.title = set.title + ' · ' + T('list.hausaufgaben.title');
    var h = '<p class="crumbs ha-back"><a href="#">' + esc(T('ha.back')) + '</a></p>' +
      '<div class="ha-head"><span class="status ready">' + esc(T('ha.set', { n: set.no }) + ' · ' + T('ha.addedLower', { d: date(set.added) })) + '</span>' +
      '<h2 class="ha-title">' + md(set.title) + '</h2><p class="ha-en">' + md(set.title_en) + '</p>' +
      '<p class="ha-en">' + esc(set.book) + '</p>' + X.tools() + '</div>';
    h += X.pages(set, set.pages, store(set), 2);
    h += '<section class="ha-page"><h2>' + esc(T('ha.sources')) + '</h2><ul>' + set.sources.map(function (s) {
      return '<li><a href="' + esc(s.url) + '" rel="noopener" target="_blank">' + esc(s.title) + '</a></li>';
    }).join('') + '</ul></section>';
    app.innerHTML = h;
    X.wire(app, set, set.pages, store(set));
  }

  function route() {
    var id = decodeURIComponent(location.hash.replace(/^#/, ''));
    var set = SETS.filter(function (x) { return x.id === id; })[0];
    if (set) setView(set); else listView();
    window.scrollTo(0, 0);
  }

  app.addEventListener('click', function (ev) {
    var say = ev.target.closest('.say');
    if (say && Speech) Speech.say(say.getAttribute('data-say'));
  });
  window.addEventListener('hashchange', route);
  var tb = document.getElementById('theme-toggle-slot');
  if (tb && window.VocabApp && window.VocabApp.themeButton) tb.appendChild(window.VocabApp.themeButton());
  route();
})();
