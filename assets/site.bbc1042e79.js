/* 거르기, 찾기, 찜, 언어 기억. 이 코드가 없어도 장소와 글은 모두 읽을 수 있습니다.
   찜한 번호, 마지막에 고른 지역, 언어는 이 기기의 브라우저에만 둡니다. */
(function () {
  'use strict';
  var B = document.body, BASE = B.getAttribute('data-base'), LANG = B.getAttribute('data-lang'), VIEW = B.getAttribute('data-view'), T = JSON.parse(B.getAttribute('data-t'));
  var KEY = 'kkoma.saved', AREA = 'kkoma.area', LK = 'kkoma.lang', MAX = 50, STEP = 20, ORDER = ['area', 'cat', 'cost', 'age', 'in', 'book', 'q', 'sort'], mem = {}, data;
  function $(s, r) { return (r || document).querySelector(s); }
  function all(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function get(k) { try { var v = localStorage.getItem(k); return v === null ? mem[k] || '' : v; } catch (e) { return mem[k] || ''; } }
  function set(k, v) { mem[k] = v; try { localStorage.setItem(k, v); } catch (e) { /* 저장을 막은 브라우저: 이 화면에서만 기억 */ } }
  function clean(s) { var o = []; String(s).split(',').forEach(function (x) { if (/^[1-9]\d{0,8}$/.test(x) && o.indexOf(x) < 0) o.push(x); }); return o.slice(0, MAX); }
  function ids() { return clean(get(KEY)); }
  function load() { return data || (data = fetch(B.getAttribute('data-json')).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })); }
  function fail() { var m = $('#main'), p = document.createElement('p'); p.className = 'hint'; p.setAttribute('role', 'alert'); p.textContent = T.loadFail; m.insertBefore(p, m.firstChild); }

  /* ---------- 주소: build.py 의 list_url 과 같은 규칙 ---------- */
  function listUrl(s) {
    var k = ORDER.filter(function (x) { return s[x] && !(x === 'sort' && s[x] === 'free'); }), p = BASE + LANG + '/places/';
    if (!k.length) return p;
    if (k.length === 1) {
      if (k[0] === 'area') return p + 'area/' + s.area + '/';
      if (k[0] === 'cat') return p + 'type/' + s.cat + '/';
      if (k[0] === 'cost' && s.cost === 'free') return p + 'free/';
      if (k[0] === 'in' && s['in'] === 'in') return p + 'indoor/';
    }
    return p + '?' + k.map(function (x) { return x + '=' + encodeURIComponent(s[x]); }).join('&');
  }
  function query() { var o = {}; new URLSearchParams(location.search).forEach(function (v, k) { o[k] = v.trim(); }); return o; }
  function merge(s, k, v) { var o = {}; ORDER.forEach(function (x) { o[x] = s[x] || ''; }); o[k] = v; return o; }

  /* ---------- 거르기 ---------- */
  var AGE = { a0: [0, 2], a3: [3, 4], a5: [5, 7] }, COST = { free: 1, paid: 1, ask: 1 }, SORT = { free: 1, name: 1, checked: 1 }, BAND = { free: 0, paid: 1, ask: 2 };
  function valid(q, J) { /* 정해지지 않은 값은 고르지 않은 것으로 봄 */
    return { area: own(J.areas, q.area) ? q.area : '', cat: own(J.cats, q.cat) ? q.cat : '', cost: own(COST, q.cost) ? q.cost : '', age: own(AGE, q.age) ? q.age : '', 'in': q['in'] === 'in' || q['in'] === 'out' ? q['in'] : '', book: q.book === 'free' ? 'free' : '', q: (q.q || '').slice(0, 100), sort: own(SORT, q.sort) ? q.sort : 'free' };
  }
  function words(q) { return q.toLowerCase().split(/\s+/).filter(Boolean); }
  function hit(x, w) { return w.every(function (z) { return x.text.indexOf(z) >= 0; }); }
  function pass(x, s, J, skip) {
    var a = AGE[s.age], w = words(s.q);
    return (skip === 'area' || !s.area || x.area === s.area || J.areas[x.area].region === s.area) && (!s.cat || x.cat === s.cat) && (skip === 'cost' || !s.cost || x.band === s.cost) &&
      (!a || (x.lo === null && x.hi === null) || ((x.lo === null || x.lo <= a[1]) && (x.hi === null || x.hi >= a[0]))) && (!s['in'] || x['in'] === s['in'] || x['in'] === 'both') && (!s.book || x.book === 'none' || x.book === 'optional') && hit(x, w);
  }
  function sorted(L, s) { /* J.places 는 이름순. 같은 값이면 그 순서를 지킴 */
    var p = L.map(function (x, i) { return [x, i]; });
    p.sort(function (a, b) { return (s.sort === 'free' ? BAND[a[0].band] - BAND[b[0].band] : s.sort === 'checked' ? (a[0].checked < b[0].checked ? 1 : a[0].checked > b[0].checked ? -1 : 0) : 0) || a[1] - b[1]; });
    return p.map(function (x) { return x[0]; });
  }
  function more(ul) { /* 긴 목록은 나눠 보여 줌 */
    var b = $('[data-more]'), li = all('.tk', ul).filter(function (x) { return !x.hasAttribute('data-off'); }), n = STEP;
    function show(focus) { li.forEach(function (x, i) { x.hidden = i >= n; }); if (b) b.hidden = li.length <= n; if (focus && li[focus]) { var a = $('a', li[focus]); if (a) a.focus(); } }
    if (b) b.onclick = function () { var f = n; n += STEP; show(f); }; show(0);
  }
  function render(J) {
    var s = valid(query(), J), L = sorted(J.places.filter(function (x) { return pass(x, s, J); }), s), ul = $('[data-list]'), by = {}, f = $('form.filter'), a = J.areas[s.area], box = $('.active'), h;
    all('.tk', ul).forEach(function (li) { by[li.getAttribute('data-id')] = li; li.setAttribute('data-off', ''); li.hidden = true; });
    L.forEach(function (x) { var li = by[x.id]; if (li) { li.removeAttribute('data-off'); ul.appendChild(li); } }); more(ul);
    $('[data-total]').textContent = L.length; $('[data-empty]').hidden = L.length > 0;
    $('[data-unknown]').hidden = !(s.age && L.some(function (x) { return x.lo === null && x.hi === null; }));
    ORDER.forEach(function (k) { var e = f.elements[k]; if (!e) return; if (e.type === 'checkbox') e.checked = !!s[k]; else e.value = s[k]; });
    if (s.cost) { h = document.createElement('input'); h.type = 'hidden'; h.name = 'cost'; h.value = s.cost; f.appendChild(h); }
    h = a && s.cat ? (LANG === 'en' ? J.cats[s.cat] + ' in ' + a.name : a.name + ' ' + J.cats[s.cat]) : a ? T.placesIn.replace('{area}', a.name) : s.cat ? J.cats[s.cat] : T.placesAll;
    $('h1').textContent = h; document.title = h + ' | ' + document.title.split(' | ').pop();
    var chips = [['area', a && a.name], ['cat', J.cats[s.cat]], ['age', J.labels['age_' + s.age]], ['cost', J.labels['cost_' + s.cost]], ['in', J.labels['in_' + s['in']]], ['book', s.book && T.bookFree], ['q', s.q && '“' + s.q + '”']].filter(function (c) { return s[c[0]] && c[1]; });
    box.textContent = ''; box.hidden = !chips.length;
    chips.concat([null]).forEach(function (c) { var li = document.createElement('li'), l = document.createElement('a'), v; if (c) { l.href = listUrl(merge(s, c[0], '')); l.textContent = c[1] + ' '; v = document.createElement('span'); v.setAttribute('aria-hidden', 'true'); v.textContent = '×'; l.appendChild(v); v = document.createElement('span'); v.className = 'vh'; v.textContent = T.remove; l.appendChild(v); } else { li.className = 'clear'; l.href = listUrl({}); l.textContent = T.clear; } li.appendChild(l); box.appendChild(li); });
    var nc = J.places.filter(function (x) { return pass(x, s, J, 'cost'); });
    all('.costs a').forEach(function (l) { var c = l.getAttribute('data-cost'); l.href = listUrl(merge(s, 'cost', c)); $('span', l).textContent = c ? nc.filter(function (x) { return x.band === c; }).length : nc.length; if (c === s.cost) l.setAttribute('aria-current', 'true'); else l.removeAttribute('aria-current'); });
    var n = {}, top = a ? a.region : ''; J.places.forEach(function (x) { if (pass(x, s, J, 'area')) [x.area, J.areas[x.area].region].forEach(function (c) { n[c] = (n[c] || 0) + 1; }); });
    all('.map').forEach(function (m) { var c = m.getAttribute('data-map'); if (J.maps.indexOf(top) >= 0) m.hidden = c !== top; paintMap(m, s, J, n, top); });
    all('.langs a').forEach(function (l) { l.href = l.getAttribute('href').split('?')[0] + location.search; });
  }
  function paintMap(m, s, J, n, top) {
    all('[data-area]', m).forEach(function (l) {
      var c = l.getAttribute('data-area'), k = n[c] || 0, tab = !!l.closest('.map-tabs'), g = $('.gu', l), t = $('title', l);
      if (c === s.area || (tab && c === top)) l.setAttribute('aria-current', 'true'); else l.removeAttribute('aria-current');
      if (k || tab) l.setAttribute('href', listUrl(merge(s, 'area', c))); else l.removeAttribute('href');
      if (tab) { $('span', l).textContent = k; return; }
      g.setAttribute('class', 'gu lv' + (k > 5 ? 3 : k > 2 ? 2 : k ? 1 : 0)); t.textContent = t.textContent.replace(/\d+(?=\D*$)/, k); l.setAttribute('aria-label', t.textContent);
      all('[data-n="' + c + '"],[data-l="' + c + '"]', m).forEach(function (x) { x.style.display = k ? '' : 'none'; if (x.hasAttribute('data-n')) x.textContent = k; });
    });
  }

  /* ---------- 찾기와 찜 ---------- */
  function put(kind, L) { var o = $('[data-out=' + kind + ']'); o.innerHTML = L.map(function (x) { return x.html; }).join(''); return o; } /* html 은 사이트를 만들 때 함께 만든 것. 방문자가 쓴 글은 들어가지 않음 */
  function search(J) {
    var q = (query().q || '').slice(0, 100), w = words(q), h = $('h1'), P = w.length ? sorted(J.places.filter(function (x) { return hit(x, w); }), { sort: 'free' }) : [], N = w.length ? J.posts.filter(function (x) { return hit(x, w); }) : [];
    all('[name=q]').forEach(function (i) { i.value = q; }); if (!w.length) return;
    h.textContent = h.getAttribute('data-label') + ': ' + q; document.title = h.textContent + ' | ' + document.title.split(' | ').pop();
    [['places', P], ['posts', N]].forEach(function (z) { var e = $('[data-sec=' + z[0] + ']'); e.hidden = !z[1].length; $('h2 span', e).textContent = z[1].length; put(z[0], z[1]); });
    $('[data-count]').hidden = false; $('[data-count] b').textContent = P.length + N.length; $('[data-empty]').hidden = P.length + N.length > 0; paint();
    all('.langs a').forEach(function (l) { l.href = l.getAttribute('href').split('?')[0] + '?q=' + encodeURIComponent(q); });
  }
  function saved(J) { /* 받은 목록의 번호는 # 뒤에 있어 서버로 보내지 않음 */
    var m = /^#ids=([\d,]*)$/.exec(location.hash), v = m ? clean(m[1]) : ids(), by = {}, L, gone, b = $('[data-share] button');
    J.places.forEach(function (x) { by[x.id] = x; }); L = v.map(function (i) { return by[i]; }).filter(Boolean); gone = v.length - L.length;
    put('places', L.map(function (x) { return { html: x.html.replace(/<(\/?)h3/g, '<$1h2') }; }));
    $('[data-shared]').hidden = !m; $('[data-share]').hidden = !L.length; $('[data-empty]').hidden = L.length > 0; $('[data-gone]').hidden = !gone; $('[data-gone] b').textContent = gone || '';
    b.setAttribute('data-copy', location.origin + location.pathname + '#ids=' + L.map(function (x) { return x.id; }).join(',')); paint();
    all('.langs a').forEach(function (l) { l.href = l.getAttribute('href').split('#')[0] + (m ? location.hash : ''); });
  }
  function paint() {
    var v = ids();
    all('[data-save]').forEach(function (b) { b.hidden = false; b.setAttribute('aria-pressed', String(v.indexOf(b.getAttribute('data-save')) >= 0)); });
    all('[data-saved-count]').forEach(function (n) { n.hidden = !v.length; n.textContent = v.length; });
    if (VIEW === 'saved' && !/^#ids=/.test(location.hash)) {      /* 방금 뺀 카드는 다시 담을 수 있게 남기고, 나눌 주소에서만 뺌 */
      var on = all('.tk [data-save][aria-pressed="true"]').map(function (b) { return b.getAttribute('data-save'); });
      $('[data-share]').hidden = !on.length; $('[data-share] button').setAttribute('data-copy', location.origin + location.pathname + '#ids=' + on.join(','));
    }
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-save]'), c = e.target.closest('[data-copy]'), l = e.target.closest('[data-lang]'), v, i;
    if (l && l !== B) set(LK, l.getAttribute('data-lang'));
    if (e.target.closest('[data-own]')) { e.preventDefault(); history.pushState(null, '', location.pathname); load().then(saved, fail); }
    if (b) { v = ids(); i = v.indexOf(b.getAttribute('data-save')); if (i < 0) v.unshift(b.getAttribute('data-save')); else v.splice(i, 1); set(KEY, v.slice(0, MAX).join(',')); paint(); }
    if (c) {
      var t = c.getAttribute('data-copy'), old = c.getAttribute('data-label') || c.textContent, done = function () { c.setAttribute('data-label', old); c.textContent = c.getAttribute('data-done'); setTimeout(function () { c.textContent = old; }, 2000); }, hand = function () { var x = document.createElement('textarea'); x.value = t; B.appendChild(x); x.select(); try { if (document.execCommand('copy')) done(); } catch (err) { /* 복사 불가 */ } x.remove(); c.focus(); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, hand); else hand();
    }
  });
  document.addEventListener('submit', function (e) {
    var f = e.target, s = {}; if (!f.hasAttribute('data-list-form')) return;
    e.preventDefault(); new FormData(f).forEach(function (v, k) { s[k] = String(v).trim(); }); if (f.hasAttribute('data-remember-area')) set(AREA, s.area || ''); location.href = listUrl(s);
  });
  window.addEventListener('hashchange', function () { if (VIEW === 'saved') load().then(saved, fail); });
  window.addEventListener('popstate', function () { if (VIEW === 'saved') load().then(saved, fail); });
  window.addEventListener('storage', function (e) { if (e.key !== KEY) return; if (VIEW === 'saved') load().then(saved, fail); else paint(); });
  window.addEventListener('pageshow', function (e) { if (e.persisted) paint(); });

  if (VIEW === 'root') { var w = get(LK), p = (navigator.languages || [navigator.language || 'ko']).some(function (x) { return /^ko/i.test(x); }); location.replace(BASE + (w === 'ko' || w === 'en' ? w : p ? 'ko' : 'en') + '/'); return; }
  paint(); all('[data-js]').forEach(function (e) { e.hidden = false; });
  all('[data-remember-area]').forEach(function (f) { var s = f.elements.area, v = get(AREA); if (v && !s.value) { s.value = v; if (s.selectedIndex < 0) s.value = ''; } });
  all('[data-checked]').forEach(function (e) { var d = Date.parse(e.getAttribute('data-checked') + 'T00:00:00+09:00'); if (Date.now() - d > 91 * 864e5) e.hidden = false; });
  if (VIEW === 'places') {
    var ul = $('[data-list]'), box = $('.found'), q = query();
    if (ul.getAttribute('data-list') === 'all' && ORDER.some(function (k) { return q[k]; })) { box.setAttribute('aria-busy', 'true'); load().then(render).catch(function () { fail(); more(ul); }).then(function () { box.removeAttribute('aria-busy'); }); } else more(ul);
  }
  if (VIEW === 'search') load().then(search, fail);
  if (VIEW === 'saved') load().then(saved, fail);
})();
