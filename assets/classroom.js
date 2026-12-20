/* Classroom module: grammar topics from class, numbered in teaching order. Loaded after assets/vocab.js and data/classroom.js.
   No dependencies; works from file:// and offline. Topic data: _build/content_classroom/*.json,
   built into data/classroom.json + .js by _build/build_classroom.py (schema in _build/README.md).
   Routing: classroom.html lists all topics; classroom.html#<topic-id> opens one topic.
   Text fields allow two marks: **bold** (the form being taught) and *italic* (German words in English text).
   A whole-lesson topic can carry the lesson's class exercises (topic.exercises), drawn by assets/exercises.js
   like the homework sets; typed answers stay in this browser (localStorage key deutsch-cr-ex-<topic-id>).
*/
(function () {
  'use strict';

  var LEVELS = ['A2.2', 'B1.1', 'B1.2'];  // book levels in teaching order, as in _build/books.py
  // Newest first: latest book level on top, then the highest topic number (numbers run per series).
  var TOPICS = (window.VOCAB_CLASSROOM || []).slice().sort(function (a, b) { return LEVELS.indexOf(b.level) - LEVELS.indexOf(a.level) || b.number - a.number; });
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
  function plain(s) { return String(s || '').replace(/\*+/g, ''); }
  function paras(text) {
    return (Array.isArray(text) ? text : [text]).filter(Boolean).map(function (p) { return '<p>' + md(p) + '</p>'; }).join('');
  }
  function date(iso) {
    if (I.date) return I.date(iso);
    var d = new Date(iso + 'T12:00:00');
    return isNaN(d) ? iso : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  }
  function sayBtn(text) {
    if (!Speech || !Speech.ok) return '';
    return '<button type="button" class="say" data-say="' + esc(plain(text)) + '" aria-label="' + esc(T('say')) + '" title="' + esc(T('say')) + '">🔊</button>';
  }

  /* ---------- building blocks ---------- */
  function examples(list) {
    if (!list || !list.length) return '';
    return '<ul class="cr-ex">' + list.map(function (e) {
      return '<li><div class="de">' + md(e.de) + sayBtn(e.de) + '</div><div class="ex-en">' + md(e.en) + '</div>' +
        (e.note ? '<div class="cr-ex-note">' + md(e.note) + '</div>' : '') + '</li>';
    }).join('') + '</ul>';
  }
  function table(t) {
    if (!t) return '';
    return '<div class="cr-table-wrap"><table class="cr-table">' + (t.caption ? '<caption>' + md(t.caption) + '</caption>' : '') +
      '<thead><tr>' + t.head.map(function (h) { return '<th scope="col">' + md(h) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      t.rows.map(function (r) {
        return '<tr>' + r.map(function (c, i) { return i === 0 ? '<th scope="row">' + md(c) + '</th>' : '<td>' + md(c) + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>';
  }
  function cite(topic, id) {
    var s = (topic.sources || []).filter(function (x) { return x.id === id; })[0];
    if (!s) return '';
    return '<p class="cr-cite">' + esc(T('cr.source')) + ' <a href="' + esc(s.url) + '" rel="noopener" target="_blank">' + esc(s.title) + '</a></p>';
  }
  function block(topic, r, n) {
    return '<article class="cr-block">' +
      '<h3>' + (n ? '<span class="cr-n">' + n + '</span>' : '') + md(r.title) + '</h3>' +
      paras(r.text) + table(r.table) + examples(r.examples) + cite(topic, r.source) + '</article>';
  }
  function section(id, title, inner) {
    return '<section class="cr-sec" id="' + id + '"><h2>' + esc(title) + '</h2>' + inner + '</section>';
  }

  /* ---------- self-check ---------- */
  function norm(s) {
    return String(s || '').toLowerCase()
      .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(new RegExp(String.fromCharCode(223), 'g'), 'ss')
      .replace(/[.,!?;:"'«»„“”()]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function selfcheck(topic) {
    var sc = topic.selfcheck;
    var types = Object.keys(sc.types).map(function (k) {
      var t = sc.types[k];
      return '<div class="cr-how"><b>' + md(t.label) + '</b>' + paras(t.instruction) +
        '<div class="cr-worked"><span class="cr-tag">' + esc(T('cr.worked')) + '</span>' +
        '<div>' + md(t.example.q) + '</div><div>→ <b>' + md(t.example.a) + '</b></div>' +
        (t.example.why ? '<div class="cr-why">' + md(t.example.why) + '</div>' : '') + '</div></div>';
    }).join('');
    var items = sc.items.map(function (it, i) {
      return '<li class="cr-item" data-i="' + i + '">' +
        '<div class="cr-q"><span class="cr-type">' + md(sc.types[it.type].label) + '</span>' + md(it.q) + '</div>' +
        '<div class="cr-answer-row"><input type="text" class="search cr-input" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="' + esc(T('cr.answer.aria', { n: i + 1 })) + '">' +
        '<button type="button" class="btn cr-check">' + esc(T('cr.check')) + '</button></div>' +
        '<div class="cr-result" hidden></div></li>';
    }).join('');
    return '<p>' + T('cr.sc.intro') + '</p>' +
      types + '<ol class="cr-items">' + items + '</ol>' +
      '<p class="cr-score" aria-live="polite"></p>';
  }
  function wireSelfcheck(topic) {
    var sc = topic.selfcheck;
    var done = {};
    function score() {
      var keys = Object.keys(done);
      var right = keys.filter(function (k) { return done[k]; }).length;
      var el = app.querySelector('.cr-score');
      if (el) el.textContent = keys.length ? T('cr.score', { n: keys.length, total: sc.items.length, right: right }) : '';
    }
    function check(li) {
      var i = +li.getAttribute('data-i');
      var it = sc.items[i];
      var val = li.querySelector('.cr-input').value;
      var res = li.querySelector('.cr-result');
      var ok = it.a.some(function (a) { return norm(a) === norm(val); });
      res.hidden = false;
      res.className = 'cr-result ' + (ok ? 'ok' : 'compare');
      res.innerHTML = (ok ? '<b>' + esc(T('cr.correct')) + '</b> ' : (val.trim() ? '<b>' + esc(T('cr.compare')) + '</b> ' + esc(T('cr.yours')) + ' <i>' + esc(val) + '</i><br>' : '')) +
        (ok && it.a.length === 1 ? '' : esc(T('cr.key')) + ' <b>' + it.a.map(md).join('</b> ' + esc(T('cr.or')) + ' <b>') + '</b>') +
        '<div class="cr-why">' + md(it.why) + '</div>';
      done[i] = ok;
      score();
    }
    app.querySelectorAll('.cr-item').forEach(function (li) {
      li.querySelector('.cr-check').addEventListener('click', function () { check(li); });
      li.querySelector('.cr-input').addEventListener('keydown', function (ev) { if (ev.key === 'Enter') check(li); });
    });
  }

  function exStore(t) { return 'deutsch-cr-ex-' + t.id; }

  /* ---------- visual layout: adjective endings (topic.visual.kind = "adjective-endings") ----------
     Colour per adjective ending, matching the gender colours: -er blue (der), -es green (das), -e red (die),
     -en grey (plural), -em amber. The full tables come from the topic's rule tables (the bold ending in each cell);
     the grids and the drill use the paradigm below, which must match those tables. */
  var AE = {
    CASES: ['Nominativ', 'Akkusativ', 'Dativ', 'Genitiv'], CS: ['N', 'A', 'D', 'G'],
    G: ['m', 'n', 'f', 'p'], GL: { m: 'maskulin', n: 'neutral', f: 'feminin', p: 'Plural' },
    DEF: { m: ['der', 'den', 'dem', 'des'], n: ['das', 'das', 'dem', 'des'], f: ['die', 'die', 'der', 'der'], p: ['die', 'die', 'den', 'der'] },
    IND: { m: ['', 'en', 'em', 'es'], n: ['', '', 'em', 'es'], f: ['e', 'e', 'er', 'er'], p: ['e', 'e', 'en', 'er'] },
    DW: { m: ['er', 'en', 'em', 'es'], n: ['es', 'es', 'em', 'es'], f: ['e', 'e', 'er', 'er'], p: ['e', 'e', 'en', 'er'] },
    END: {
      A: { m: ['e', 'en', 'en', 'en'], n: ['e', 'e', 'en', 'en'], f: ['e', 'e', 'en', 'en'], p: ['en', 'en', 'en', 'en'] },
      B: { m: ['er', 'en', 'en', 'en'], n: ['es', 'es', 'en', 'en'], f: ['e', 'e', 'en', 'en'], p: ['en', 'en', 'en', 'en'] },
      C: { m: ['er', 'en', 'em', 'en'], n: ['es', 'es', 'em', 'en'], f: ['e', 'e', 'er', 'er'], p: ['e', 'e', 'en', 'er'] }
    },
    STEMS: { A: ['d', 'd', 'd', 'dies', 'jed'], B: ['ein', 'mein', 'dein', 'sein', 'ihr', 'unser', 'kein'] },
    PREP: [[''], ['für', 'ohne'], ['mit', 'mit', 'aus'], ['wegen', 'trotz']],
    ADJ: ['neu', 'alt', 'klein', 'gross', 'schön', 'billig', 'modern', 'bequem', 'gut', 'schlecht', 'jung', 'hell', 'warm', 'kalt',
      'lang', 'kurz', 'ruhig', 'hässlich', 'praktisch', 'gemütlich', 'sauber', 'laut', 'leer', 'rot', 'schwarz', 'weiss', 'blau',
      'grün', 'eng', 'breit', 'schmal', 'leicht', 'schwer', 'bunt'],
    // [singular, genitive singular, plural, dative plural]
    NOUNS: {
      m: [['Computer', 'Computers', 'Computer', 'Computern'], ['Garten', 'Gartens', 'Gärten', 'Gärten'], ['Schrank', 'Schranks', 'Schränke', 'Schränken'],
        ['Tisch', 'Tisches', 'Tische', 'Tischen'], ['Stuhl', 'Stuhls', 'Stühle', 'Stühlen'], ['Mantel', 'Mantels', 'Mäntel', 'Mänteln'],
        ['Laden', 'Ladens', 'Läden', 'Läden'], ['Pullover', 'Pullovers', 'Pullover', 'Pullovern'], ['Bahnhof', 'Bahnhofs', 'Bahnhöfe', 'Bahnhöfen'],
        ['Kühlschrank', 'Kühlschranks', 'Kühlschränke', 'Kühlschränken'], ['Teppich', 'Teppichs', 'Teppiche', 'Teppichen'], ['Koffer', 'Koffers', 'Koffer', 'Koffern']],
      n: [['Velo', 'Velos', 'Velos', 'Velos'], ['Zimmer', 'Zimmers', 'Zimmer', 'Zimmern'], ['Auto', 'Autos', 'Autos', 'Autos'],
        ['Haus', 'Hauses', 'Häuser', 'Häusern'], ['Buch', 'Buches', 'Bücher', 'Büchern'], ['Handy', 'Handys', 'Handys', 'Handys'],
        ['Fenster', 'Fensters', 'Fenster', 'Fenstern'], ['Restaurant', 'Restaurants', 'Restaurants', 'Restaurants'], ['Sofa', 'Sofas', 'Sofas', 'Sofas'],
        ['Hemd', 'Hemdes', 'Hemden', 'Hemden'], ['Bett', 'Bettes', 'Betten', 'Betten'], ['Kleid', 'Kleides', 'Kleider', 'Kleidern']],
      f: [['Lampe', 'Lampe', 'Lampen', 'Lampen'], ['Tasche', 'Tasche', 'Taschen', 'Taschen'], ['Wohnung', 'Wohnung', 'Wohnungen', 'Wohnungen'],
        ['Jacke', 'Jacke', 'Jacken', 'Jacken'], ['Küche', 'Küche', 'Küchen', 'Küchen'], ['Stadt', 'Stadt', 'Städte', 'Städten'],
        ['Strasse', 'Strasse', 'Strassen', 'Strassen'], ['Firma', 'Firma', 'Firmen', 'Firmen'], ['Uhr', 'Uhr', 'Uhren', 'Uhren'],
        ['Bluse', 'Bluse', 'Blusen', 'Blusen'], ['Brücke', 'Brücke', 'Brücken', 'Brücken'], ['Wand', 'Wand', 'Wände', 'Wänden']]
    }
  };
  function aeCellEnd(cell) { var m = /\*\*(e[mnrs]?)\*\*/.exec(cell || ''); return m ? m[1] : ''; }
  function aeTable(tb) {
    return '<div class="cr-table-wrap"><table class="ae-table">' + (tb.caption ? '<caption>' + md(tb.caption) + '</caption>' : '') +
      '<thead><tr>' + tb.head.map(function (h) { return '<th scope="col">' + md(h) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      tb.rows.map(function (r) {
        return '<tr>' + r.map(function (c, i) {
          var e = aeCellEnd(c);
          return i === 0 ? '<th scope="row">' + md(c) + '</th>' : '<td class="ae-' + (e || 'none') + '">' + md(c) + '</td>';
        }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>';
  }
  function aeGrid(fn, diff) {
    var h = '<div class="ae-mini" aria-hidden="true"><div class="h"></div>' + AE.G.map(function (g) { return '<div class="h">' + (g === 'p' ? 'pl' : g) + '</div>'; }).join('');
    AE.CS.forEach(function (cl, c) {
      h += '<div class="h">' + cl + '</div>' + AE.G.map(function (g) {
        var e = fn(g, c);
        return e ? '<div class="ae-' + e + (diff && diff(g, c) ? ' diff' : '') + '">-' + e + '</div>' : '<div class="h">·</div>';
      }).join('');
    });
    return h + '</div>';
  }
  function aeDerEnd(g, c) { var d = AE.DEF[g][c].slice(2); return { r: 'er', s: 'es', m: 'em', n: 'en', e: 'e' }[d] || 'e'; }
  function aeRuleGrid(kind) {
    if (kind === 'weak') return aeGrid(function (g, c) { return AE.END.A[g][c]; });
    if (kind === 'strong') return aeGrid(aeDerEnd, function (g, c) { return c === 3 && (g === 'm' || g === 'n'); });
    if (kind === 'exception') return aeGrid(function (g, c) { return c === 3 ? AE.END.C[g][c] : ''; }, function (g, c) { return c === 3 && (g === 'm' || g === 'n'); });
    return '';
  }
  function aeTableGrid(k) {
    return aeGrid(function (g, c) { return AE.END[k][g][c]; }, k === 'A' ? null : function (g, c) { return AE.END[k][g][c] !== AE.END.A[g][c]; });
  }
  function aeHero(v) {
    return '<div class="ae-hero"><p class="ae-lead">' + md(v.hero.lead) + '</p><div class="ae-sig">' + v.hero.rows.map(function (r) {
      return '<div class="ae-sigrow"><div class="ae-lab">' + md(r.label) + '</div><div class="ae-ph">' + md(r.de) + sayBtn(r.de) + '</div>' +
        '<div class="ae-note">' + md(r.note) + '</div></div>';
    }).join('') + '</div></div>';
  }
  function aeSections(t, v) {
    var tables = t.rules.filter(function (r) { return r.table; });
    var legend = '<div class="ae-legend">' + ['e', 'en', 'er', 'es', 'em'].map(function (e) { return '<span class="ae-' + e + '">-' + e + '</span>'; }).join('') + '</div>';
    var out = {};
    out.tables = section('v-tables', v.tables_title, '<p>' + md(v.tables_intro) + '</p>' + legend +
      tables.map(function (r) { return aeTable(r.table); }).join(''));
    out.rules = section('v-rules', v.rules_title, '<p>' + md(v.rules_intro) + '</p>' +
      '<div class="ae-cards">' + v.rules.map(function (r) {
        return '<article class="ae-card"><h3>' + md(r.title) + '</h3><p>' + md(r.text) + '</p>' + aeRuleGrid(r.grid) + '</article>';
      }).join('') + '</div>' +
      '<h3 class="ae-sub">' + md(v.grids_title) + '</h3><p>' + md(v.grids_intro) + '</p>' +
      '<div class="ae-cards">' + v.grids.map(function (g, i) {
        return '<article class="ae-card"><h3>' + md(g.title) + '</h3>' + aeTableGrid('ABC'[i]) + '<p>' + md(g.text) + '</p></article>';
      }).join('') + '</div>' +
      '<h3 class="ae-sub">' + md(v.flow_title) + '</h3><ol class="ae-flow">' + v.flow.map(function (s) {
        return '<li><b>' + md(s.title) + '</b><span>' + md(s.text) + '</span></li>';
      }).join('') + '</ol>');
    out.drill = section('v-drill', v.drill_title, '<p>' + md(v.drill_intro) + '</p>' +
      '<div class="ae-types">' + [['A', 'A · der / dieser / jeder'], ['B', 'B · ein / mein / kein'], ['C', 'C · ' + T('cr.drill.noArt')]].map(function (x) {
        return '<label><input type="checkbox" id="ae-ty-' + x[0] + '" checked> ' + esc(x[1]) + '</label>';
      }).join('') + '</div>' +
      '<div class="ae-drill"><div class="ae-meta" id="ae-meta"></div><div class="ae-phrase" id="ae-phrase"></div>' +
      '<div class="ae-btns" id="ae-btns" role="group" aria-label="' + esc(T('cr.drill.aria')) + '"></div>' +
      '<div class="ae-fb" id="ae-fb" aria-live="polite"></div>' +
      '<div class="ae-bar"><span id="ae-score"></span><button type="button" class="ae-next" id="ae-next">' + esc(T('cr.drill.next')) + '</button></div></div>');
    out.phrases = section('phrases', T('cr.phrases'), '<div class="ae-cols">' + (t.phrases || []).map(function (g) {
      return '<article class="ae-col"><h3>' + md(g.title) + '</h3><ul>' + g.items.map(function (e) {
        return '<li><div class="de">' + md(e.de) + sayBtn(e.de) + '</div><div class="ex-en">' + md(e.en) +
          (e.case ? ' · <span class="ae-case">' + esc(e.case) + '</span>' : '') + '</div></li>';
      }).join('') + '</ul></article>';
    }).join('') + '</div>');
    return out;
  }
  function aeWire() {
    var $ = function (id) { return document.getElementById(id); };
    if (!$('ae-btns')) return;
    var pick = function (a) { return a[Math.floor(Math.random() * a.length)]; };
    var cur = null, right = 0, total = 0, count = 0, missed = [];
    function art(t, g, c, stem) {
      if (t === 'C') return ['', ''];
      if (t === 'A') { if (stem !== 'd') return [stem, AE.DW[g][c]]; var a = AE.DEF[g][c]; return [a.slice(0, 2), a.slice(2)]; }
      return [stem, AE.IND[g][c]];
    }
    function fresh() {
      var ty = ['A', 'B', 'C'].filter(function (k) { return $('ae-ty-' + k).checked; });
      var t = pick(ty.length ? ty : ['A', 'B', 'C']), g = pick(AE.G), c = Math.floor(Math.random() * 4);
      var n = pick(AE.NOUNS[g === 'p' ? pick(['m', 'n', 'f']) : g]);
      var stem = '';
      if (t === 'A') { stem = pick(AE.STEMS.A); if (g === 'p' && stem === 'jed') stem = 'all'; }
      if (t === 'B') { stem = pick(AE.STEMS.B); if (g === 'p' && stem === 'ein') stem = 'kein'; }
      var a = art(t, g, c, stem);
      var noun = g === 'p' ? (c === 2 ? n[3] : n[2]) : (c === 3 && g !== 'f' ? n[1] : n[0]);
      return { t: t, g: g, c: c, a1: a[0], a2: a[1], e: AE.END[t][g][c], adj: pick(AE.ADJ), noun: noun, prep: pick(AE.PREP[c]) };
    }
    function why(q) {
      var d = AE.DEF[q.g][q.c];
      if (q.t === 'C') {
        if (q.c === 3 && (q.g === 'm' || q.g === 'n')) return T('cr.drill.exc');
        return T('cr.drill.r2none', { der: d, e: q.e });
      }
      if (q.t === 'B' && q.a2 === '') return T('cr.drill.r2art', { art: esc(q.a1), der: d, e: q.e });
      return T(q.e === 'e' ? 'cr.drill.r1e' : 'cr.drill.r1en', { art: esc(q.a1 + q.a2) });
    }
    function draw() {
      count++;
      cur = (count % 3 === 0 && missed.length) ? missed.shift() : fresh();
      $('ae-meta').textContent = AE.CASES[cur.c] + ' · ' + AE.GL[cur.g] + ' · ' + T('cr.drill.table', { t: cur.t }) + (cur.again ? ' · ' + T('cr.drill.again') : '');
      var w = cur.a1 + cur.a2;
      $('ae-phrase').innerHTML = (cur.prep ? '<span class="ae-prep">' + esc(cur.prep) + '</span> ' : '') + (w ? esc(w) + ' ' : '') +
        esc(cur.adj) + '<span class="ae-gap">?</span> ' + esc(cur.noun);
      $('ae-btns').innerHTML = ['e', 'en', 'er', 'es', 'em'].map(function (o) { return '<button type="button" class="ae-' + o + '" data-o="' + o + '">-' + o + '</button>'; }).join('');
      $('ae-fb').innerHTML = '';
    }
    $('ae-btns').addEventListener('click', function (ev) {
      var b = ev.target.closest('button');
      if (!b || !cur || b.disabled) return;
      var ok = b.getAttribute('data-o') === cur.e;
      total++;
      if (ok) right++; else { var m = {}; for (var k in cur) m[k] = cur[k]; m.again = true; missed.push(m); }
      Array.prototype.forEach.call($('ae-btns').children, function (x) { x.disabled = true; if (x.getAttribute('data-o') === cur.e) x.classList.add('right'); });
      $('ae-phrase').querySelector('.ae-gap').textContent = cur.e;
      $('ae-fb').innerHTML = '<b>' + esc(ok ? T('cr.correct') : T('cr.drill.wrong', { e: cur.e })) + '</b> ' + why(cur);
      $('ae-score').textContent = T('cr.drill.score', { right: right, total: total });
      $('ae-next').focus();
    });
    $('ae-next').addEventListener('click', draw);
    draw();
  }

  // Book names for the level headings, as in _build/books.py. The list is sorted by level (newest first).
  var BOOKS = { 'A2.2': 'Schritte plus Neu 4', 'B1.1': 'Schritte plus Neu 5', 'B1.2': 'Schritte plus Neu 6' };
  function byBook(list, card) {
    var out = '', cur = null;
    list.forEach(function (x) {
      if (x.level !== cur) {
        if (cur !== null) out += '</div>';
        cur = x.level;
        out += '<h2 class="book-head">' + esc(cur) + (BOOKS[cur] ? ' <span>· ' + esc(BOOKS[cur]) + '</span>' : '') + '</h2><div class="hub cr-list">';
      }
      out += card(x);
    });
    return out + (cur !== null ? '</div>' : '');
  }

  /* ---------- views ---------- */
  function listView() {
    document.title = T('cr.doc');
    if (!TOPICS.length) { app.innerHTML = '<p>' + esc(T('cr.none')) + '</p>'; return; }
    app.innerHTML = byBook(TOPICS, function (t) {
      return '<a class="hub-card" href="#' + esc(t.id) + '">' +
        '<span class="status ready">' + esc(T('cr.topic', { n: t.number })) + ' · ' + esc(t.level) + '</span>' +
        '<h2>' + md(t.title) + '</h2><p class="cr-en">' + md(t.title_en) + '</p>' +
        '<p>' + md(t.summary) + '</p><p class="cr-date">' + esc(T('cr.added', { d: date(t.added) })) + '</p></a>';
    });
  }

  function topicView(t) {
    document.title = t.title + ' · ' + T('list.classroom.title');
    var vis = t.visual && t.visual.kind === 'adjective-endings' ? t.visual : null;
    var V = vis ? aeSections(t, vis) : null;
    var keys = vis ? ['v-tables', 'v-rules', 'v-drill', 'phrases', 'rules', 'exceptions'] : ['purpose', 'logic', 'rules', 'exceptions'];
    if (vis && !(t.phrases && t.phrases.length)) keys.splice(3, 1);
    if (!vis && t.phrases && t.phrases.length) keys.push('phrases');
    if (t.texts && t.texts.length) keys.push('texts');
    var hasEx = !!(X && t.exercises && t.exercises.pages && t.exercises.pages.length);
    if (hasEx) keys.push('exercises');
    keys = keys.concat(['mistakes', 'examples', 'selfcheck']);
    if (t.links && t.links.length) keys.push('links');
    keys.push('sources');
    var tocKey = { 'v-tables': 'cr.tables', 'v-rules': 'cr.twoRules', 'v-drill': 'cr.drill' };
    var toc = keys.map(function (k) { return [k, T(tocKey[k] || 'cr.' + k)]; });
    var h = '<p class="crumbs cr-back"><a href="#">' + esc(T('cr.back')) + '</a></p>' +
      '<div class="cr-head"><span class="status ready">' + esc(T('cr.topic', { n: t.number })) + ' · ' + esc(t.level) + '</span>' +
      '<h2 class="cr-title">' + md(t.title) + '</h2><p class="cr-en">' + md(t.title_en) + ' · ' + esc(T('cr.addedLower', { d: date(t.added) })) + '</p>' +
      '<nav class="cr-toc no-print" aria-label="' + esc(T('cr.sec.aria')) + '">' + toc.map(function (s) {
        return '<a class="btn" href="#' + esc(t.id) + '/' + s[0] + '">' + s[1] + '</a>';
      }).join('') + '</nav></div>';
    if (vis) {
      // Visual layout: the summary first (signal band, colour tables, two rules, drill, phrases), then the detail.
      // The rule tables are shown in colour above, so the rule blocks below leave them out.
      h += aeHero(vis) + V.tables + V.rules + V.drill + (t.phrases && t.phrases.length ? V.phrases : '');
      h += section('rules', T('cr.rules'), t.rules.map(function (r, i) {
        var copy = {};
        for (var k in r) copy[k] = r[k];
        delete copy.table;
        return block(t, copy, i + 1);
      }).join(''));
    } else {
      h += section('purpose', T('cr.purpose'), paras(t.purpose));
      h += section('logic', T('cr.logic'), '<ul class="cr-logic">' + t.logic.map(function (p) { return '<li>' + md(p) + '</li>'; }).join('') + '</ul>');
      h += section('rules', T('cr.rules'), t.rules.map(function (r, i) { return block(t, r, i + 1); }).join(''));
    }
    h += section('exceptions', T('cr.exceptions'), t.exceptions.map(function (r) { return block(t, r); }).join(''));
    if (!vis && t.phrases && t.phrases.length) {
      h += section('phrases', T('cr.phrases'), t.phrases.map(function (g) {
        return '<article class="cr-block"><h3>' + md(g.title) + '</h3>' + examples(g.items) + '</article>';
      }).join(''));
    }
    if (t.texts && t.texts.length) {
      h += section('texts', T('cr.texts'), t.texts.map(function (x) {
        return '<article class="cr-block"><h3>' + md(x.title) + '</h3><p class="cr-text-note">' + md(x.note) + '</p>' + examples(x.lines) + '</article>';
      }).join(''));
    }
    if (hasEx) {
      h += section('exercises', T('cr.exercises'), '<p>' + T('cr.ex.intro') + '</p>' +
        '<p class="cr-en">' + esc(t.exercises.book) + ' · ' + t.exercises.pages.map(function (p) { return esc(p.page); }).join(', ') + '</p>' +
        X.tools() + X.pages(t, t.exercises.pages, exStore(t), 3));
    }
    h += section('mistakes', T('cr.mistakes'), '<ul class="cr-mistakes">' + t.mistakes.map(function (m) {
      return '<li><div class="wrong">✗ ' + md(m.wrong) + '</div><div class="right">✓ ' + md(m.right) + sayBtn(m.right) + '</div>' +
        '<div class="cr-why">' + md(m.why) + '</div></li>';
    }).join('') + '</ul>');
    h += section('examples', T('cr.examples'), examples(t.examples));
    if (t.later) h += '<aside class="cr-later"><b>' + esc(T('cr.later')) + '</b> ' + md(t.later) + '</aside>';
    h += section('selfcheck', T('cr.selfcheck'), selfcheck(t));
    if (t.links && t.links.length) {
      h += section('links', T('cr.links'), '<ul class="cr-links">' + t.links.map(function (l) {
        return '<li><a href="' + esc(l.href) + '">' + md(l.text) + '</a></li>';
      }).join('') + '</ul>');
    }
    h += section('sources', T('cr.sources'), '<ul>' + t.sources.map(function (s) {
      return '<li><a href="' + esc(s.url) + '" rel="noopener" target="_blank">' + esc(s.title) + '</a>' + (s.note ? ' · ' + md(s.note) : '') + '</li>';
    }).join('') + '</ul>');
    app.innerHTML = h;
    wireSelfcheck(t);
    if (vis) aeWire();
    if (hasEx) X.wire(document.getElementById('exercises'), t, t.exercises.pages, exStore(t));
  }

  function route() {
    var hash = decodeURIComponent(location.hash.replace(/^#/, ''));
    var parts = hash.split('/');
    var t = TOPICS.filter(function (x) { return x.id === parts[0]; })[0];
    if (t) {
      var same = current === t.id;
      if (!same) topicView(t); // jumping between sections keeps typed self-check answers
      current = t.id;
      var target = parts[1] && document.getElementById(parts[1]);
      if (target) target.scrollIntoView(); else if (!same) window.scrollTo(0, 0);
    } else {
      current = null;
      listView();
      window.scrollTo(0, 0);
    }
  }
  var current = null;

  app.addEventListener('click', function (ev) {
    var say = ev.target.closest('.say');
    if (say && Speech) Speech.say(say.getAttribute('data-say'));
  });
  window.addEventListener('hashchange', route);
  var tb = document.getElementById('theme-toggle-slot');
  if (tb && window.VocabApp && window.VocabApp.themeButton) tb.appendChild(window.VocabApp.themeButton());
  route();
})();
