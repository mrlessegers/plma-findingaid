/*
 * Archival description viewer, modelled on Access to Memory (AtoM).
 * Everything is built in the browser from assets/data/records.json:
 *   - holdings treeview with quick search (record pages)      #isadg-tree
 *   - faceted "Browse archival descriptions"                  #isadg-browse
 *   - authority records (names) and term lists                #isadg-names, [data-terms]
 *   - full and printable finding aids                         #isadg-findingaid
 *   - clipboard (kept in this browser)                        #isadg-clipboard, [data-clip]
 *   - EAD 2002 and Dublin Core XML export                     [data-export]
 */
(function () {
  'use strict';

  var ROOT = window.ARCHIVE_BASE || '';
  var CLIP_KEY = 'plma-clipboard-v1';
  var PAGE_SIZE = 20;

  /* ---------- helpers ---------- */
  var $ = function (sel, el) { return (el || document).querySelector(sel); };
  var $$ = function (sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var text = function (s) { return esc(s).replace(/\r?\n/g, '<br>'); };
  var fold = function (s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); };
  var split = function (v) { return String(v || '').split(';').map(function (t) { return t.trim(); }).filter(Boolean); };
  var lvClass = function (lv) { return 'lv-' + (lv || 'x').toLowerCase().replace(/[^a-z]+/g, '-'); };
  var pill = function (r) { return '<span class="pill ' + lvClass(r.level_of_description) + '">' + esc(r.level_of_description) + '</span>'; };
  var itemUrl = function (r) { return ROOT + '/items/' + encodeURIComponent(r.objectid) + '.html'; };
  var absUrl = function (path) { return location.origin + path; };
  var browseUrl = function (params) { return ROOT + '/browse.html?' + new URLSearchParams(params).toString(); };
  var nameUrl = function (n) { return ROOT + '/names.html?name=' + encodeURIComponent(n); };
  var truncate = function (s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n).replace(/\s+\S*$/, '') + '…' : s; };
  var plural = function (n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); };
  var startYear = function (d) { var m = String(d || '').match(/\d{4}/); return m ? +m[0] : 99999; };
  var natural = function (a, b) { return String(a || '').localeCompare(String(b || ''), undefined, { numeric: true, sensitivity: 'base' }); };

  /* ---------- data ---------- */
  var dbPromise = null;
  function load() {
    if (dbPromise) return dbPromise;
    dbPromise = fetch(ROOT + '/assets/data/records.json').then(function (r) { return r.json(); }).then(function (data) {
      var rows = (data.records || []).filter(function (r) { return r && r.objectid; });
      var by = {}, kids = {};
      rows.forEach(function (r) {
        Object.keys(r).forEach(function (k) { if (r[k] == null) r[k] = ''; else r[k] = String(r[k]); });
        by[r.objectid] = r;
      });
      rows.forEach(function (r) {
        var p = by[r.parentid] ? r.parentid : '';
        (kids[p] = kids[p] || []).push(r);
      });
      var db = {
        rows: rows, by: by, repo: data.repository || {}, areas: data.areas || [],
        auth: (data.authorities || []).filter(function (a) { return a && a.term; }),
        authority: function (type, term) { return db.auth.filter(function (a) { return a.type === type && a.term === term; })[0] || null; },
        kids: function (id) { return kids[id || ''] || []; },
        path: function (id) { var a = [], n = by[id], seen = {}; while (n && !seen[n.objectid]) { seen[n.objectid] = 1; a.unshift(n); n = by[n.parentid]; } return a; },
        top: function (r) { return db.path(r.objectid)[0] || r; },
        descendants: function (id) { var out = []; db.kids(id).forEach(function (k) { out.push(k); out = out.concat(db.descendants(k.objectid)); }); return out; },
        /* creator of this record, or the nearest one above (AtoM shows inherited creators) */
        creators: function (r) { var p = db.path(r.objectid); for (var i = p.length - 1; i >= 0; i--) if (p[i].creator) return split(p[i].creator); return []; },
        hasObject: function (r) { return !!(r.object_location || r.image_small || r.image_thumb); }
      };
      rows.forEach(function (r) {
        r._blob = fold(Object.keys(r).filter(function (k) { return k.charAt(0) !== '_'; }).map(function (k) { return r[k]; }).join(' ') + ' ' + db.creators(r).join(' '));
      });
      return db;
    });
    return dbPromise;
  }

  /* ---------- clipboard ---------- */
  var clip = {
    get: function () { try { return JSON.parse(localStorage.getItem(CLIP_KEY) || '[]'); } catch (e) { return []; } },
    set: function (ids) { try { localStorage.setItem(CLIP_KEY, JSON.stringify(ids)); } catch (e) {} clip.paint(); },
    has: function (id) { return clip.get().indexOf(id) >= 0; },
    toggle: function (id) { var ids = clip.get(), i = ids.indexOf(id); if (i >= 0) ids.splice(i, 1); else ids.push(id); clip.set(ids); },
    paint: function () {
      var n = clip.get().length;
      $$('a[href$="/clipboard.html"]').forEach(function (a) {
        var b = $('.clip-count', a);
        if (!b) { b = document.createElement('span'); b.className = 'clip-count'; a.appendChild(b); }
        b.textContent = n; b.hidden = !n;
      });
      $$('[data-clip]').forEach(function (btn) {
        var on = clip.has(btn.getAttribute('data-clip'));
        btn.classList.toggle('on', on);
        btn.setAttribute('aria-pressed', on);
        if (btn.classList.contains('clip-star')) { btn.textContent = on ? '★' : '☆'; btn.title = on ? 'Remove from clipboard' : 'Add to clipboard'; }
        else btn.textContent = on ? 'Remove from clipboard' : 'Add to clipboard';
      });
    }
  };

  /* ---------- exports: EAD 2002 and Dublin Core ---------- */
  var xml = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var EAD_LEVELS = { 'fonds': 'fonds', 'sub-fonds': 'subfonds', 'series': 'series', 'sub-series': 'subseries', 'file': 'file', 'item': 'item', 'collection': 'collection' };
  var EAD_NOTES = [
    ['admin_bio_history', 'bioghist'], ['archival_history', 'custodhist'], ['immediate_source', 'acqinfo'],
    ['scope_content', 'scopecontent'], ['appraisal', 'appraisal'], ['accruals', 'accruals'], ['arrangement', 'arrangement'],
    ['access_conditions', 'accessrestrict'], ['reproduction_conditions', 'userestrict'], ['physical_characteristics', 'phystech'],
    ['finding_aids', 'otherfindaid'], ['location_of_originals', 'originalsloc'], ['location_of_copies', 'altformavail'],
    ['related_units', 'relatedmaterial'], ['publication_note', 'bibliography'], ['notes', 'odd'], ['archivists_note', 'processinfo']
  ];
  function paras(v) { return String(v).split(/\r?\n\s*\r?\n|\r?\n/).filter(function (p) { return p.trim(); }).map(function (p) { return '<p>' + xml(p.trim()) + '</p>'; }).join(''); }
  function levelAttr(lv) { var k = EAD_LEVELS[String(lv || '').toLowerCase()]; return k ? 'level="' + k + '"' : 'level="otherlevel" otherlevel="' + xml(lv || 'unknown') + '"'; }
  function normalDate(d) {
    var m = String(d || '').match(/^\s*(\d{4})(?:\s*[-–\/]\s*(\d{4}))?\s*$/);
    return m ? ' normal="' + m[1] + (m[2] ? '/' + m[2] : '') + '"' : '';
  }
  function eadUnit(db, r, tag, ind) {
    var repo = db.repo, pad = new Array(ind + 1).join('  '), o = [];
    o.push(pad + '<' + tag + ' ' + levelAttr(r.level_of_description) + (tag === 'c' ? ' id="' + xml(r.objectid) + '"' : '') + '>');
    o.push(pad + '  <did>');
    if (r.reference_code) o.push(pad + '    <unitid' + (repo.country_code ? ' countrycode="' + xml(repo.country_code) + '"' : '') + '>' + xml(r.reference_code) + '</unitid>');
    o.push(pad + '    <unittitle>' + xml(r.title) + '</unittitle>');
    if (r.date) o.push(pad + '    <unitdate' + normalDate(r.date) + '>' + xml(r.date) + '</unitdate>');
    if (r.extent) o.push(pad + '    <physdesc><extent>' + xml(r.extent) + '</extent></physdesc>');
    if (tag === 'archdesc' && repo.name) o.push(pad + '    <repository><corpname>' + xml(repo.name) + '</corpname></repository>');
    if (r.creator) o.push(pad + '    <origination>' + split(r.creator).map(function (n) { return '<name>' + xml(n) + '</name>'; }).join('') + '</origination>');
    if (r.language) o.push(pad + '    <langmaterial>' + xml(r.language) + '</langmaterial>');
    if (r.object_location) o.push(pad + '    <dao xlink:type="simple" xlink:href="' + xml(absUrl(ROOT + r.object_location)) + '"/>');
    o.push(pad + '  </did>');
    EAD_NOTES.forEach(function (n) { if (r[n[0]]) o.push(pad + '  <' + n[1] + '>' + paras(r[n[0]]) + '</' + n[1] + '>'); });
    var ca = split(r.subject).map(function (t) { return '<subject>' + xml(t) + '</subject>'; })
      .concat(split(r.location).map(function (t) { return '<geogname>' + xml(t) + '</geogname>'; }));
    if (ca.length) o.push(pad + '  <controlaccess>' + ca.join('') + '</controlaccess>');
    var ch = db.kids(r.objectid);
    if (ch.length) {
      if (tag === 'archdesc') o.push(pad + '  <dsc>');
      ch.forEach(function (c) { o.push(eadUnit(db, c, 'c', ind + (tag === 'archdesc' ? 2 : 1))); });
      if (tag === 'archdesc') o.push(pad + '  </dsc>');
    }
    o.push(pad + '</' + tag + '>');
    return o.join('\n');
  }
  function ead(db, r) {
    var repo = db.repo, today = new Date().toISOString().slice(0, 10);
    return '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<ead xmlns="urn:isbn:1-931666-22-9" xmlns:xlink="http://www.w3.org/1999/xlink" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="urn:isbn:1-931666-22-9 http://www.loc.gov/ead/ead.xsd">\n' +
      '  <eadheader langencoding="iso639-2b" countryencoding="iso3166-1" dateencoding="iso8601" repositoryencoding="iso15511">\n' +
      '    <eadid' + (repo.country_code ? ' countrycode="' + xml(repo.country_code) + '"' : '') + ' url="' + xml(absUrl(itemUrl(r))) + '">' + xml(r.reference_code || r.objectid) + '</eadid>\n' +
      '    <filedesc><titlestmt><titleproper>' + xml(r.title) + '</titleproper></titlestmt>' + (repo.name ? '<publicationstmt><publisher>' + xml(repo.name) + '</publisher></publicationstmt>' : '') + '</filedesc>\n' +
      '    <profiledesc><creation>Exported from the ' + xml(repo.name || 'archive') + ' website <date normal="' + today + '">' + today + '</date></creation>' + (r.description_rules ? '<descrules>' + xml(r.description_rules) + '</descrules>' : '') + '</profiledesc>\n' +
      '  </eadheader>\n' + eadUnit(db, r, 'archdesc', 1) + '\n</ead>\n';
  }
  function dc(db, r) {
    var parent = db.by[r.parentid], e = [];
    var add = function (tag, v) { if (v) e.push('  <dc:' + tag + '>' + xml(v) + '</dc:' + tag + '>'); };
    add('title', r.title);
    db.creators(r).forEach(function (n) { add('creator', n); });
    split(r.subject).forEach(function (t) { add('subject', t); });
    add('description', r.scope_content);
    add('publisher', db.repo.name);
    add('date', r.date);
    add('type', r.level_of_description);
    add('format', r.extent);
    add('identifier', r.reference_code);
    add('identifier', absUrl(itemUrl(r)));
    split(r.language).forEach(function (t) { add('language', t); });
    if (parent) add('relation', absUrl(itemUrl(parent)));
    add('relation', r.related_units);
    split(r.location).forEach(function (t) { add('coverage', t); });
    add('rights', r.reproduction_conditions || r.access_conditions);
    return '<?xml version="1.0" encoding="UTF-8"?>\n<oai_dc:dc xmlns:oai_dc="http://www.openarchives.org/OAI/2.0/oai_dc/" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.openarchives.org/OAI/2.0/oai_dc/ http://www.openarchives.org/OAI/2.0/oai_dc.xsd">\n' + e.join('\n') + '\n</oai_dc:dc>\n';
  }
  function save(name, body, type) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([body], { type: type || 'application/xml;charset=utf-8' }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }
  function exportRecord(kind, id) {
    load().then(function (db) {
      var r = db.by[id]; if (!r) return;
      if (kind === 'ead') save(r.objectid + '_ead.xml', ead(db, r));
      else save(r.objectid + '_dc.xml', dc(db, r));
    });
  }
  function csv(db, rows) {
    var cols = Object.keys(db.rows[0] || {}).filter(function (k) { return k.charAt(0) !== '_'; });
    var q = function (s) { s = String(s == null ? '' : s); return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    return '\uFEFF' + cols.join(',') + '\n' + rows.map(function (r) { return cols.map(function (k) { return q(r[k]); }).join(','); }).join('\n') + '\n';
  }

  /* ---------- treeview ---------- */
  function treeHtml(db, list, current, open) {
    if (!list.length) return '';
    return '<ul class="tree">' + list.map(function (r) {
      var ch = db.kids(r.objectid), isCur = r.objectid === current;
      var label = '<span class="dot ' + lvClass(r.level_of_description) + '" title="' + esc(r.level_of_description) + '"></span><a href="' + itemUrl(r) + '"' + (isCur ? ' aria-current="page" class="cur"' : '') + ' title="' + esc(r.level_of_description) + '">' + esc(r.title) + '</a>';
      if (!ch.length) return '<li>' + label + '</li>';
      return '<li><details' + (open[r.objectid] ? ' open' : '') + '><summary>' + label + '</summary>' + treeHtml(db, ch, current, open) + '</details></li>';
    }).join('') + '</ul>';
  }
  function openPath(db, id) { var o = {}; db.path(id).forEach(function (n) { o[n.objectid] = true; }); return o; }
  function filterTree(container, term) {
    term = fold(term);
    (function walk(ul) {
      var any = false;
      $$(':scope > li', ul).forEach(function (li) {
        var a = $('a', li), sub = $('ul', li), self = !term || fold(a.textContent).indexOf(term) >= 0;
        var below = sub ? walk(sub) : false;
        li.hidden = !(self || below);
        var d = $(':scope > details', li); if (d && term) d.open = below;
        any = any || self || below;
      });
      return any;
    })($('ul.tree', container) || document.createElement('ul'));
  }

  function initTree() {
    var el = document.getElementById('isadg-tree'); if (!el) return;
    load().then(function (db) {
      var cur = el.getAttribute('data-current'), root = db.by[el.getAttribute('data-root')] || db.by[cur];
      el.innerHTML = root ? treeHtml(db, [root], cur, openPath(db, cur)) : '';
      var c = $('.cur', el); if (c && c.scrollIntoView) c.scrollIntoView({ block: 'nearest' });
    });
  }

  /* ---------- browse archival descriptions (AtoM style) ---------- */
  var FACETS = [
    { key: 'partof', label: 'Part of', values: function (db, r) { return [db.top(r).objectid]; }, show: function (db, v) { return db.by[v] ? db.by[v].title : v; } },
    { key: 'level', label: 'Level of description', values: function (db, r) { return r.level_of_description ? [r.level_of_description] : []; } },
    { key: 'name', label: 'Creator', values: function (db, r) { return db.creators(r); } },
    { key: 'subject', label: 'Subject', values: function (db, r) { return split(r.subject); } },
    { key: 'place', label: 'Place', values: function (db, r) { return split(r.location); } },
    { key: 'language', label: 'Language', values: function (db, r) { return split(r.language); } },
    { key: 'digital', label: 'Digital object', values: function (db, r) { return [db.hasObject(r) ? 'With digital object' : 'Without digital object']; } }
  ];
  var SORTS = { ref: 'Reference code', title: 'Title', date: 'Start date', updated: 'Date of description (newest)' };

  function initBrowse() {
    var el = document.getElementById('isadg-browse'); if (!el) return;
    load().then(function (db) {
      var side = $('.browse-facets', el), main = $('.browse-results', el), form = $('form', el), q = $('[name=q]', el), sortSel = $('[name=sort]', el);
      sortSel.innerHTML = Object.keys(SORTS).map(function (k) { return '<option value="' + k + '">' + SORTS[k] + '</option>'; }).join('');

      var state = function () { return new URLSearchParams(location.search); };
      var go = function (p, push) {
        ['q', 'top', 'page'].concat(FACETS.map(function (f) { return f.key; })).forEach(function (k) { if (p.get(k) === '') p.delete(k); });
        history[push ? 'pushState' : 'replaceState'](null, '', location.pathname + (p.toString() ? '?' + p : ''));
        render();
      };

      function render() {
        var p = state(), term = fold(p.get('q') || ''), sort = SORTS[p.get('sort')] ? p.get('sort') : 'ref';
        var active = FACETS.filter(function (f) { return p.get(f.key); });
        /* AtoM default: only top-level descriptions, until you search or filter */
        var top = p.has('top') ? p.get('top') === '1' : !(term || active.length);
        q.value = p.get('q') || ''; sortSel.value = sort;

        var words = term.split(/\s+/).filter(Boolean);
        var res = db.rows.filter(function (r) {
          if (top && db.by[r.parentid]) return false;
          for (var i = 0; i < words.length; i++) if (r._blob.indexOf(words[i]) < 0) return false;
          return active.every(function (f) { return f.values(db, r).indexOf(p.get(f.key)) >= 0; });
        });
        res.sort(function (a, b) {
          if (sort === 'title') return natural(a.title, b.title);
          if (sort === 'date') return startYear(a.date) - startYear(b.date) || natural(a.reference_code, b.reference_code);
          if (sort === 'updated') return String(b.description_date).localeCompare(String(a.description_date));
          return natural(a.reference_code || a.objectid, b.reference_code || b.objectid);
        });

        /* facets, counted on the current result set */
        side.innerHTML = FACETS.map(function (f) {
          var counts = {};
          res.forEach(function (r) { f.values(db, r).forEach(function (v) { counts[v] = (counts[v] || 0) + 1; }); });
          var cur = p.get(f.key);
          if (cur && !counts[cur]) counts[cur] = 0;
          var keys = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a] || natural(a, b); });
          if (!keys.length) return '';
          var li = keys.map(function (v, i) {
            var np = state(); np.delete('page'); if (cur === v) np.delete(f.key); else np.set(f.key, v);
            return '<li' + (i >= 8 && cur !== v ? ' class="more" hidden' : '') + '><a href="?' + esc(np) + '"' + (cur === v ? ' class="on" aria-current="true"' : '') + '>' + esc(f.show ? f.show(db, v) : v) + '</a> <span class="n">' + counts[v] + '</span></li>';
          }).join('');
          return '<details class="facet" open><summary>' + f.label + '</summary><ul>' + li + '</ul>' + (keys.length > 8 ? '<button type="button" class="btn btn-link btn-sm p-0 facet-more">Show all ' + keys.length + '</button>' : '') + '</details>';
        }).join('');

        /* active filters as removable chips */
        var chips = active.map(function (f) {
          var np = state(); np.delete(f.key); np.delete('page');
          return '<a class="chip" href="?' + esc(np) + '" title="Remove filter">' + esc(f.label) + ': ' + esc(f.show ? f.show(db, p.get(f.key)) : p.get(f.key)) + ' ×</a>';
        });
        if (p.get('q')) { var np = state(); np.delete('q'); np.delete('page'); chips.unshift('<a class="chip" href="?' + esc(np) + '" title="Remove search">“' + esc(p.get('q')) + '” ×</a>'); }

        var pages = Math.max(1, Math.ceil(res.length / PAGE_SIZE)), page = Math.min(pages, Math.max(1, +p.get('page') || 1));
        var slice = res.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
        var tp = function (v) { var np = state(); np.set('top', v); np.delete('page'); return '?' + esc(np); };

        main.innerHTML =
          '<div class="results-head"><h2 class="h5 mb-0">' + plural(res.length, 'result') + '</h2>' +
          '<div class="btn-group btn-group-sm" role="group" aria-label="Description levels">' +
          '<a class="btn btn-outline-secondary' + (top ? ' active' : '') + '" href="' + tp('1') + '">Top-level descriptions</a>' +
          '<a class="btn btn-outline-secondary' + (!top ? ' active' : '') + '" href="' + tp('0') + '">All descriptions</a></div></div>' +
          (chips.length ? '<div class="chips">' + chips.join('') + '</div>' : '') +
          (slice.length ? slice.map(function (r) { return resultHtml(db, r, words); }).join('') : '<p class="muted mt-3">No descriptions match. Try removing a filter or choosing “All descriptions”.</p>') +
          pager(page, pages, state);
        clip.paint();
      }

      form.addEventListener('submit', function (e) { e.preventDefault(); var p = state(); p.set('q', q.value.trim()); p.delete('page'); if (q.value.trim()) p.delete('top'); go(p, true); });
      sortSel.addEventListener('change', function () { var p = state(); p.set('sort', sortSel.value); p.delete('page'); go(p, true); });
      el.addEventListener('click', function (e) {
        var more = e.target.closest('.facet-more');
        if (more) { $$('li.more', more.parentNode).forEach(function (li) { li.hidden = false; }); more.remove(); return; }
        var a = e.target.closest('a[href^="?"]');
        if (a && !e.metaKey && !e.ctrlKey) { e.preventDefault(); go(new URLSearchParams(a.getAttribute('href').slice(1)), true); window.scrollTo({ top: el.offsetTop - 10 }); }
      });
      window.addEventListener('popstate', render);
      render();
    });
  }
  function mark(s, words) {
    var h = esc(s);
    words.forEach(function (w) { if (w.length > 1) h = h.replace(new RegExp('(' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig'), '<mark>$1</mark>'); });
    return h;
  }
  function resultHtml(db, r, words) {
    var top = db.top(r), thumb = r.image_thumb || r.image_small;
    return '<article class="result">' +
      (thumb ? '<a class="result-thumb" href="' + itemUrl(r) + '" tabindex="-1"><img src="' + esc(ROOT + thumb) + '" alt="" loading="lazy"></a>' : '') +
      '<div class="result-body">' +
      '<p class="result-ref">' + pill(r) + ' ' + esc(r.reference_code) + (r.date ? ' · ' + esc(r.date) : '') + '</p>' +
      '<h3><a href="' + itemUrl(r) + '">' + mark(r.title, words) + '</a></h3>' +
      (top !== r ? '<p class="result-partof">Part of <a href="' + itemUrl(top) + '">' + esc(top.title) + '</a></p>' : '') +
      (r.scope_content ? '<p class="result-sc">' + mark(truncate(r.scope_content, 260), words) + '</p>' : '') +
      '</div><button type="button" class="clip-star" data-clip="' + esc(r.objectid) + '" aria-label="Clipboard">☆</button></article>';
  }
  function pager(page, pages, state) {
    if (pages < 2) return '';
    var link = function (n, label, dis) { var np = state(); np.set('page', n); return '<li class="page-item' + (dis ? ' disabled' : '') + (n === page && !label ? ' active' : '') + '"><a class="page-link" href="?' + esc(np) + '">' + (label || n) + '</a></li>'; };
    var o = [link(page - 1, '‹ Previous', page === 1)];
    for (var i = 1; i <= pages; i++) if (i === 1 || i === pages || Math.abs(i - page) < 3) o.push(link(i)); else if (Math.abs(i - page) === 3) o.push('<li class="page-item disabled"><span class="page-link">…</span></li>');
    o.push(link(page + 1, 'Next ›', page === pages));
    return '<nav aria-label="Result pages"><ul class="pagination pagination-sm mt-3">' + o.join('') + '</ul></nav>';
  }

  /* ---------- term lists: subjects, places (AtoM taxonomy browse) ---------- */
  function initTerms() {
    $$('[data-terms]').forEach(function (el) {
      load().then(function (db) {
        var field = el.getAttribute('data-terms'), param = el.getAttribute('data-param') || field, counts = {};
        db.rows.forEach(function (r) { split(r[field]).forEach(function (t) { counts[t] = (counts[t] || 0) + 1; }); });
        termList(el, counts, function (t) { var o = {}; o[param] = t; return browseUrl(o); }, 'term');
      });
    });
  }
  function termList(el, counts, urlFn, noun) {
    var keys = Object.keys(counts).sort(natural);
    el.innerHTML = '<input type="search" class="form-control mb-3 term-filter" placeholder="Filter ' + plural(keys.length, noun) + '" aria-label="Filter">' +
      (keys.length ? '<ul class="term-list">' + keys.map(function (t) { return '<li data-t="' + esc(fold(t)) + '"><a href="' + urlFn(t) + '">' + esc(t) + '</a> <span class="n">' + counts[t] + '</span></li>'; }).join('') + '</ul>' : '<p class="muted">None yet.</p>');
    $('.term-filter', el).addEventListener('input', function (e) {
      var v = fold(e.target.value);
      $$('li', el).forEach(function (li) { li.hidden = li.getAttribute('data-t').indexOf(v) < 0; });
    });
  }

  /* ---------- authority records (ISAAR(CPF)): names from the authority list and the creator field ---------- */
  function initNames() {
    var el = document.getElementById('isadg-names'); if (!el) return;
    load().then(function (db) {
      var name = new URLSearchParams(location.search).get('name');
      if (!name) {
        var counts = {};
        db.auth.forEach(function (a) { if (a.type === 'name') counts[a.term] = counts[a.term] || 0; });
        db.rows.forEach(function (r) { split(r.creator).forEach(function (n) { counts[n] = (counts[n] || 0) + 1; }); });
        termList(el, counts, nameUrl, 'name');
        return;
      }
      var a = db.authority('name', name) || {};
      var own = db.rows.filter(function (r) { return split(r.creator).indexOf(name) >= 0; });
      var hist = a.history ? null : own.filter(function (r) { return r.admin_bio_history; })[0];
      var all = db.rows.filter(function (r) { return db.creators(r).indexOf(name) >= 0; }).length;
      /* 5.3: "Name (relationship)"; names that have their own record become links */
      var rel = split(a.related_names).map(function (t) {
        var m = t.match(/^(.*?)\s*\(([^)]*)\)\s*$/), n = m ? m[1] : t, how = m ? m[2] : '';
        var known = db.authority('name', n) || db.rows.some(function (r) { return split(r.creator).indexOf(n) >= 0; });
        return '<li>' + (known ? '<a href="' + nameUrl(n) + '">' + esc(n) + '</a>' : esc(n)) + (how ? ' <small class="muted">' + esc(how) + '</small>' : '') + '</li>';
      });
      var row = function (label, v) { return v ? '<div class="field"><h3>' + label + '</h3><div class="field-v">' + v + '</div></div>' : ''; };
      document.title = name + ' | ' + document.title.split(' | ').pop();
      el.classList.add('card-flat', 'page-card');
      el.innerHTML = '<nav class="crumbs"><a href="' + ROOT + '/names.html">Authority records</a> › ' + esc(name) + '</nav>' +
        '<p class="desc-ref"><span class="pill lv-name">' + esc(a.entity_type || 'Name') + '</span>' + (a.dates_of_existence ? '<span>' + esc(a.dates_of_existence) + '</span>' : '') + '</p><h1 class="record-title">' + esc(name) + '</h1>' +
        '<details class="area" open><summary><h2>5.1 Identity area</h2></summary><div class="area-body">' +
          row('Type of entity', esc(a.entity_type)) + row('Authorized form(s) of name', esc(name)) + row('Other form(s) of name', esc(a.other_forms)) + '</div></details>' +
        ((a.dates_of_existence || a.history || hist || a.places || a.occupations) ? '<details class="area" open><summary><h2>5.2 Description area</h2></summary><div class="area-body">' +
          row('Dates of existence', esc(a.dates_of_existence)) +
          row('History', a.history ? text(a.history) : hist ? text(hist.admin_bio_history) + '<p class="muted small mt-2">From the description of <a href="' + itemUrl(hist) + '">' + esc(hist.title) + '</a>.</p>' : '') +
          row('Places', esc(split(a.places).join('; '))) +
          row('Functions, occupations and activities', esc(split(a.occupations).join('; '))) +
          '</div></details>' : '') +
        (rel.length ? '<details class="area" open><summary><h2>5.3 Relationships area</h2></summary><div class="area-body">' +
          row('Related corporate bodies, persons or families', '<ul class="ctx-list">' + rel.join('') + '</ul>') + '</div></details>' : '') +
        ((a.identifier || a.sources) ? '<details class="area" open><summary><h2>5.4 Control area</h2></summary><div class="area-body">' +
          row('Authority record identifier', esc(a.identifier)) +
          row('Institution identifier', esc(db.repo && db.repo.identifier)) +
          row('Rules and/or conventions', 'ISAAR(CPF) 2nd ed.') +
          row('Sources', a.sources ? text(a.sources) : '') + '</div></details>' : '') +
        '<details class="area" open><summary><h2>Related archival descriptions</h2></summary><div class="area-body"><div class="field"><h3>Creator of</h3><div class="field-v">' +
        (own.length ? '<ul class="ctx-list">' + own.map(function (r) { return '<li>' + pill(r) + ' <a href="' + itemUrl(r) + '">' + esc(r.title) + '</a> <small class="muted">' + esc(r.reference_code) + (r.date ? ' · ' + esc(r.date) : '') + '</small></li>'; }).join('') + '</ul>' : '<p class="muted mb-0">No descriptions yet.</p>') +
        (all ? '<p class="mt-2 mb-0"><a class="btn btn-sm btn-outline-primary" href="' + browseUrl({ name: name, top: '0' }) + '">Browse all ' + plural(all, 'description') + ' by this creator</a></p>' : '') + '</div></div></div></details>';
    });
  }

  /* ---------- finding aid ---------- */
  function fieldsHtml(db, r, skip) {
    return db.areas.filter(function (a) { return !a.entry_only; }).map(function (a) {
      var rows = a.fields.filter(function (f) { return r[f.key] && (!skip || skip.indexOf(f.key) < 0); })
        .map(function (f) { return '<dt>' + esc(f.label) + '</dt><dd>' + text(r[f.key]) + '</dd>'; }).join('');
      return rows ? '<h4 class="fa-area">' + esc(a.title) + '</h4><dl class="fa-fields">' + rows + '</dl>' : '';
    }).join('');
  }
  function initFindingAid() {
    var el = document.getElementById('isadg-findingaid'); if (!el) return;
    load().then(function (db) {
      var r = db.by[new URLSearchParams(location.search).get('id')];
      if (!r) {
        var roots = db.kids('');
        el.innerHTML = roots.map(function (f) {
          return '<section class="fa-coll card-flat"><div class="fa-coll-h">' + pill(f) + ' <a href="' + itemUrl(f) + '"><b>' + esc(f.title) + '</b></a> <small class="muted">' + esc(f.reference_code) + (f.date ? ' · ' + esc(f.date) : '') + '</small>' +
            '<a class="btn btn-sm btn-outline-primary ms-auto" href="?id=' + encodeURIComponent(f.objectid) + '">Printable finding aid</a></div>' +
            treeHtml(db, db.kids(f.objectid), null, db.rows.reduce(function (o, x) { o[x.objectid] = true; return o; }, {})) + '</section>';
        }).join('') || '<p class="muted">No descriptions yet.</p>';
        return;
      }
      var desc = db.descendants(r.objectid), depth0 = db.path(r.objectid).length;
      document.title = 'Finding aid: ' + r.title + ' | ' + document.title.split(' | ').pop();
      el.classList.add('fa-print');
      el.innerHTML =
        '<div class="fa-actions d-print-none"><a href="' + ROOT + '/finding-aid.html">‹ All finding aids</a>' +
        '<button type="button" class="btn btn-primary btn-sm ms-auto" onclick="window.print()">Print / save as PDF</button>' +
        '<button type="button" class="btn btn-outline-primary btn-sm" data-export="ead" data-id="' + esc(r.objectid) + '">Download EAD XML</button></div>' +
        '<header class="fa-cover"><p class="muted mb-1">' + esc(db.repo.name || '') + '</p><h1>' + esc(r.title) + '</h1>' +
        '<p>' + esc(r.reference_code) + (r.date ? ' · ' + esc(r.date) : '') + (r.extent ? ' · ' + esc(r.extent) : '') + '</p>' +
        '<p class="small muted">Finding aid generated ' + new Date().toISOString().slice(0, 10) + ' from <a href="' + itemUrl(r) + '">' + esc(absUrl(itemUrl(r))) + '</a></p></header>' +
        '<section class="fa-summary"><h2>Summary description</h2>' + fieldsHtml(db, r) + '</section>' +
        (desc.length ? '<section class="fa-inventory"><h2>Inventory</h2>' + desc.map(function (c) {
          var d = db.path(c.objectid).length - depth0;
          return '<div class="fa-unit" style="margin-left:' + Math.min(d - 1, 5) * 1.25 + 'rem">' +
            '<h3>' + pill(c) + ' <span class="fa-ref">' + esc(c.reference_code) + '</span> ' + esc(c.title) + (c.date ? ' <small class="muted">' + esc(c.date) + '</small>' : '') + '</h3>' +
            fieldsHtml(db, c, ['title', 'reference_code', 'level_of_description', 'date']) + '</div>';
        }).join('') + '</section>' : '');
    });
  }

  /* ---------- clipboard page ---------- */
  function initClipboard() {
    var el = document.getElementById('isadg-clipboard'); if (!el) return;
    load().then(function (db) {
      function render() {
        var rows = clip.get().map(function (id) { return db.by[id]; }).filter(Boolean);
        el.innerHTML = rows.length ?
          '<div class="d-flex flex-wrap gap-2 mb-3"><button type="button" class="btn btn-primary btn-sm" data-cb="csv">Download CSV</button>' +
          '<button type="button" class="btn btn-outline-primary btn-sm" data-cb="ead">Download EAD XML (one file per description)</button>' +
          '<button type="button" class="btn btn-outline-danger btn-sm ms-auto" data-cb="clear">Clear clipboard</button></div>' +
          rows.map(function (r) { return resultHtml(db, r, []); }).join('') :
          '<p class="muted">Your clipboard is empty. Use “Add to clipboard” on a description, or the ☆ in browse results, to collect descriptions here. The clipboard is kept in this browser only.</p>';
        clip.paint();
      }
      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-cb]'); if (!b) return;
        var rows = clip.get().map(function (id) { return db.by[id]; }).filter(Boolean), kind = b.getAttribute('data-cb');
        if (kind === 'csv') save('clipboard.csv', csv(db, rows), 'text/csv;charset=utf-8');
        else if (kind === 'ead') rows.forEach(function (r, i) { setTimeout(function () { save(r.objectid + '_ead.xml', ead(db, r)); }, i * 300); });
        else if (kind === 'clear') { clip.set([]); render(); }
      });
      document.addEventListener('archive-clip', render);
      render();
    });
  }

  /* ---------- global wiring ---------- */
  document.addEventListener('click', function (e) {
    var c = e.target.closest('[data-clip]');
    if (c) { e.preventDefault(); clip.toggle(c.getAttribute('data-clip')); document.dispatchEvent(new Event('archive-clip')); return; }
    var x = e.target.closest('[data-export]');
    if (x) { e.preventDefault(); exportRecord(x.getAttribute('data-export'), x.getAttribute('data-id')); return; }
    var a = e.target.closest('[data-areas]');
    if (a) { var open = a.getAttribute('data-areas') === 'open'; $$('details.area').forEach(function (d) { d.open = open; }); }
  });
  document.addEventListener('input', function (e) {
    var id = e.target.getAttribute && e.target.getAttribute('data-tree-filter');
    if (id) filterTree(document.getElementById(id), e.target.value);
  });
  window.addEventListener('storage', function (e) { if (e.key === CLIP_KEY) clip.paint(); });

  clip.paint();
  initTree(); initBrowse(); initTerms(); initNames(); initFindingAid(); initClipboard();

  /* exposed for the entry form and for tests */
  window.ARCHIVE = { load: load, ead: ead, dc: dc };
})();
