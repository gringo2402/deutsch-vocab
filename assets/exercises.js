/* Shared exercise renderer: course-book exercises typed out as on the page, solutions hidden until asked for.
   Used by Hausaufgaben (homework sets, assets/hausaufgaben.js) and Classroom (a Lektion's class exercises,
   assets/classroom.js). Styles: assets/hausaufgaben.css (ha-* classes). Loaded after assets/i18n.js and vocab.js.
   Exercise schema (pages[] -> exercises[] -> items[]): _build/README.md, section "Hausaufgaben sets".
   In item text, ___ is a gap (an input box). Text fields allow **bold** and *italic*.
   Typed answers are kept in this browser only (localStorage), under the storage id the page passes.

   Exercises.count(pages)                      number of items
   Exercises.tools()                           HTML of the "Show all / Clear / progress" bar
   Exercises.pages(doc, pages, storeId, level) HTML of the pages; doc.sources holds the item sources;
                                               level 2 (default) = page headings are h2, exercises h3; level 3 = h3/h4
   Exercises.wire(root, doc, pages, storeId)   makes the HTML inside root work (root holds the tools bar and the pages)
*/
(function () {
  'use strict';

  var Speech = window.VocabApp ? window.VocabApp.speech : null;
  var GAP = /___/g;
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
  function sayBtn(text) {
    if (!Speech || !Speech.ok) return '';
    return '<button type="button" class="say" data-say="' + esc(plain(text)) + '" aria-label="' + esc(T('say')) + '" title="' + esc(T('say')) + '">🔊</button>';
  }
  function norm(s) {
    return String(s || '').toLowerCase()
      .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(new RegExp(String.fromCharCode(223), 'g'), 'ss')
      .replace(/[.,!?;:"'«»„“”…]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function count(pages) {
    var n = 0;
    (pages || []).forEach(function (p) { p.exercises.forEach(function (e) { n += e.items.length; }); });
    return n;
  }

  /* ---------- saved answers (this browser only) ---------- */
  function load(id) {
    try { return JSON.parse(localStorage.getItem(id)) || {}; } catch (e) { return {}; }
  }
  function save(id, data) {
    try { localStorage.setItem(id, JSON.stringify(data)); } catch (e) { /* private mode: answers just aren't kept */ }
  }

  /* ---------- building blocks ---------- */
  function gapText(text, key, it, saved) {
    var n = 0;
    return md(text).replace(GAP, function () {
      var i = n++;
      var longest = Math.max.apply(null, it.gaps[i].map(function (a) { return a.length; }));
      var w = Math.min(Math.max(longest + 2, 6), 44);
      return '<input type="text" class="ha-gap" data-gap="' + i + '" style="width:' + w + 'ch" autocomplete="off" autocapitalize="off" spellcheck="false"' +
        ' aria-label="' + esc(T('ha.gap.aria', { i: i + 1, label: it.label })) + '" value="' + esc((saved[key] || [])[i] || '') + '">';
    });
  }
  function exampleBlock(ex) {
    if (!ex || !ex.length) return '';
    return '<div class="ha-example"><span class="ha-tag">' + esc(T('ha.example')) + '</span>' + ex.map(function (l) {
      return '<div class="ha-line">' + (l.label ? '<span class="ha-label">' + esc(l.label) + '</span>' : '') + '<div>' +
        (l.lead ? '<div class="ha-lead">' + md(l.lead) + '</div>' : '') + '<div>' + md(l.text) + '</div></div></div>';
    }).join('') + '</div>';
  }
  function boxBlock(e) {
    if (!e.box) return '';
    var used = e.box_used || [];
    return '<div class="ha-box" aria-label="' + esc(T('ha.box.aria')) + '">' + e.box.map(function (w, i) {
      return used.indexOf(i) >= 0 ? '<s class="ha-chip used" title="' + esc(T('ha.used.t')) + '">' + esc(w) + '</s>' : '<span class="ha-chip">' + esc(w) + '</span>';
    }).join('') + '</div>';
  }
  function readingBlock(e) {
    if (!e.reading) return '';
    return '<div class="ha-reading" lang="de">' + e.reading.map(function (r) {
      return '<div class="ha-rd">' + (r.label ? '<div class="ha-rd-label">' + md(r.label) + '</div>' : '') +
        String(r.text).split('\n').map(function (para) { return '<p>' + md(para) + '</p>'; }).join('') + '</div>';
    }).join('') + '</div>';
  }
  function phrasesBlock(e) {
    if (!e.phrases) return '';
    return '<div class="ha-phrases">' + e.phrases.map(function (p) { return '<div>' + md(p) + '</div>'; }).join('') + '</div>';
  }
  function itemBlock(it, key, saved) {
    var body;
    if (it.gaps) body = '<div class="ha-text">' + gapText(it.text, key, it, saved) + '</div>';
    else body = (it.text ? '<div class="ha-text">' + md(it.text) + '</div>' : '') +
      '<textarea class="ha-write" rows="' + (it.open ? 4 : 2) + '" data-gap="0" autocapitalize="sentences" spellcheck="false" aria-label="' + esc(T('ha.answer.aria', { label: it.label })) + '" placeholder="' +
      esc(it.open ? T('ha.ph.open') : T('ha.ph.write')) + '">' + esc((saved[key] || [])[0] || '') + '</textarea>';
    return '<li class="ha-item" data-key="' + key + '">' +
      '<span class="ha-label">' + esc(it.label) + '</span><div class="ha-body">' +
      (it.lead ? '<div class="ha-lead">' + md(it.lead) + '</div>' : '') + body +
      '<button type="button" class="btn ha-reveal no-print" aria-expanded="false">' + esc(T('ha.show')) + '</button>' +
      '<div class="ha-solution" hidden></div></div></li>';
  }
  function solutionHtml(doc, it, values) {
    var verdict = '';
    if (it.open) {
      verdict = '<div class="ha-verdict">' + esc(T('ha.model')) + '</div>';
    } else {
      var typed = values.some(function (v) { return v.trim(); });
      var ok;
      if (it.gaps) {
        ok = it.gaps.every(function (acc, i) {
          return acc.some(function (a) { return norm(a) === norm(values[i]); });
        });
      } else {
        ok = (it.accept || []).concat([plain(it.solution)]).some(function (a) { return norm(a) === norm(values[0]); });
      }
      if (ok) verdict = '<div class="ha-verdict ok">' + esc(T('ha.correct')) + '</div>';
      else if (typed) verdict = '<div class="ha-verdict compare">' + esc(T('ha.compare')) + '</div>';
    }
    var src = (doc.sources || []).filter(function (s) { return s.id === it.source; })[0];
    return verdict +
      '<div class="ha-sol-de">' + md(it.solution) + sayBtn(it.solution) + '</div>' +
      '<div class="ha-sol-en">' + md(it.en) + '</div>' +
      '<div class="ha-why">' + md(it.why) + '</div>' +
      (it.check ? '<div class="ha-check">⚠ ' + md(it.check) + '</div>' : '') +
      (src ? '<div class="ha-cite">' + esc(T('ha.rule')) + ' <a href="' + esc(src.url) + '" rel="noopener" target="_blank">' + esc(src.title) + '</a></div>' : '');
  }

  /* ---------- public ---------- */
  function tools() {
    return '<div class="ha-tools no-print"><button type="button" class="btn ha-all" aria-pressed="false">' + esc(T('ha.showAll')) + '</button>' +
      '<button type="button" class="btn ha-clear">' + esc(T('ha.clear')) + '</button><span class="ha-progress" aria-live="polite"></span></div>';
  }

  function pagesHtml(doc, pages, storeId, level) {
    var saved = load(storeId);
    var hp = level === 3 ? 'h3' : 'h2';
    var he = level === 3 ? 'h4' : 'h3';
    var h = '';
    pages.forEach(function (p, pi) {
      h += '<section class="ha-page"><' + hp + ' class="ha-page-h"><span class="ha-pageno">' + esc(p.page) + '</span> ' + md(p.heading) + '</' + hp + '>' +
        (p.heading_en ? '<p class="ha-en">' + md(p.heading_en) + '</p>' : '');
      p.exercises.forEach(function (e, ei) {
        h += '<article class="ha-ex">';
        if (e.instruction) {
          h += '<' + he + ' class="ha-ex-h">' + (e.marker ? '<span class="ha-marker">' + esc(e.marker) + '</span>' : '') +
            (e.tag ? '<span class="ha-ref" title="' + esc(T('ha.ref.t')) + '">' + esc(e.tag) + '</span>' : '') +
            '<span class="ha-no">' + esc(e.no) + '</span> <span>' + md(e.instruction) + '</span></' + he + '>' +
            '<p class="ha-en">' + md(e.instruction_en) + '</p>';
        }
        if (e.part) {
          h += '<p class="ha-part"><b>' + (e.instruction ? '' : esc(e.no) + ' ') + esc(e.part) + '</b> ' + md(e.part_instruction) + '</p>' +
            '<p class="ha-en">' + md(e.part_instruction_en) + '</p>';
        }
        h += readingBlock(e) + boxBlock(e) + phrasesBlock(e) + exampleBlock(e.example) +
          '<ol class="ha-items">' + e.items.map(function (it, ii) { return itemBlock(it, pi + '-' + ei + '-' + ii, saved); }).join('') + '</ol></article>';
      });
      h += '</section>';
    });
    return h;
  }

  function wire(root, doc, pages, storeId) {
    var saved = load(storeId);
    var total = count(pages);

    function find(key) {
      var k = key.split('-');
      return pages[+k[0]].exercises[+k[1]].items[+k[2]];
    }
    function values(li) {
      return Array.prototype.map.call(li.querySelectorAll('[data-gap]'), function (el) { return el.value; });
    }
    function progress() {
      var shown = root.querySelectorAll('.ha-reveal[aria-expanded="true"]').length;
      var pr = root.querySelector('.ha-progress');
      if (pr) pr.textContent = shown ? T('ha.progress', { n: shown, total: total }) : '';
      var all = root.querySelector('.ha-all');
      if (!all) return;
      var on = shown === total;
      all.textContent = on ? T('ha.hideAll') : T('ha.showAll');
      all.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    function reveal(li, show) {
      var it = find(li.getAttribute('data-key'));
      var btn = li.querySelector('.ha-reveal');
      var sol = li.querySelector('.ha-solution');
      var vals = values(li);
      li.querySelectorAll('.ha-gap').forEach(function (inp, i) {
        inp.classList.remove('ok', 'no');
        if (show && inp.value.trim()) {
          inp.classList.add(it.gaps[i].some(function (a) { return norm(a) === norm(inp.value); }) ? 'ok' : 'no');
        }
      });
      if (show) sol.innerHTML = solutionHtml(doc, it, vals);
      sol.hidden = !show;
      btn.textContent = show ? T('ha.hide') : T('ha.show');
      btn.setAttribute('aria-expanded', show ? 'true' : 'false');
    }

    root.querySelectorAll('.ha-item').forEach(function (li) {
      li.querySelector('.ha-reveal').addEventListener('click', function () {
        reveal(li, this.getAttribute('aria-expanded') !== 'true');
        progress();
      });
      li.addEventListener('input', function () {
        saved[li.getAttribute('data-key')] = values(li);
        save(storeId, saved);
      });
      li.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' && ev.target.classList.contains('ha-gap')) { reveal(li, true); progress(); }
      });
    });
    var allBtn = root.querySelector('.ha-all');
    if (allBtn) allBtn.addEventListener('click', function () {
      var show = this.getAttribute('aria-pressed') !== 'true';
      root.querySelectorAll('.ha-item').forEach(function (li) { reveal(li, show); });
      progress();
    });
    var clearBtn = root.querySelector('.ha-clear');
    if (clearBtn) clearBtn.addEventListener('click', function () {
      if (!window.confirm(T('ha.clear.confirm'))) return;
      saved = {};
      save(storeId, saved);
      root.querySelectorAll('[data-gap]').forEach(function (el) { el.value = ''; });
      root.querySelectorAll('.ha-item').forEach(function (li) { reveal(li, false); });
      progress();
    });
    progress();
  }

  window.Exercises = { count: count, tools: tools, pages: pagesHtml, wire: wire };
})();
