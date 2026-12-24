/* AutoTrack v2, Design B — front end. Plain JavaScript, no build step.
   Every value from the API is written with textContent, never as HTML. */
(function () {
  'use strict';
  var CFG = window.AUTOTRACK_CONFIG || {};
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var byId = function (id) { return document.getElementById(id); };
  var text = function (id, v) { var el = byId(id); if (el) el.textContent = v; return el; };
  var clone = function (id) { return byId(id).content.firstElementChild.cloneNode(true); };
  var has = function (v) { return v !== null && v !== undefined && v !== '' && !isNaN(v); };
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var ICON = {
    check: 'M5 12.5l4.5 4.5L19 7.5',
    bang: 'M12 6v8 M12 18v0.5',
    ask: 'M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.5V14 M12 18v0.5',
    clock: 'M12 7v5l3 2 M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18',
    up: 'M12 19V5 M6 11l6-6 6 6'
  };
  var DEPT_CODE = { Chemical: 'CHE', Civil: 'CE', Electrical: 'EE', Geodetic: 'GE', Mechanical: 'ME', Mining: 'EM' };
  var FOLDER_COLORS = ['f-lime', 'f-cobalt', 'f-cream', 'f-pink'];

  /* The entry year decides the shape: 2024 onward is 2026-01-12345 (11 digits), 2023 and earlier is
     2022-0001-12345 (13). Dashes go in once the number is complete; typed dashes are left alone. */
  function sidLen(d) { return Number(d.slice(0, 4)) >= 2024 ? 11 : 13; }
  function groupSid(d) { var mid = d.length === 13 ? 8 : 6; return d.slice(0, 4) + '-' + d.slice(4, mid) + '-' + d.slice(mid); }
  function dashSid(el) {
    var v = el.value.replace(/[‐-―]/g, '-'), was = el._sid || '', d = v.replace(/-/g, '');
    var ours = v.indexOf('-') < 0 || (el._auto && v.indexOf(was) === 0);
    var atEnd = el.selectionStart === null || el.selectionStart === el.value.length;
    if (ours && atEnd && v.length > was.length && /^\d+$/.test(d) && (d.length === sidLen(d) || d.length === 13)) {
      v = groupSid(d); el._auto = true;
    } else if (!ours || !v) el._auto = false;
    if (v !== el.value) el.value = v;
    el._sid = v;
  }

  function tidySid(v) { v = String(v).replace(/[‐-―]/g, '-').replace(/\s+/g, '').toUpperCase(); return /^(\d{11}|\d{13})$/.test(v) ? groupSid(v) : v; }

  function peso(n, whole) {
    if (!has(n)) return '—';
    var cents = Math.round(Number(n) * 100) % 100 !== 0;
    var w = whole === true || (whole === 'auto' && !cents);
    return '₱' + Number(n).toLocaleString('en-US', { minimumFractionDigits: w ? 0 : 2, maximumFractionDigits: w ? 0 : 2 });
  }
  function count(n) { return Number(n || 0).toLocaleString('en-US'); }
  function fmtDate(iso) {
    var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? MONTHS[Number(m[2]) - 1].slice(0, 3) + ' ' + Number(m[3]) + ', ' + m[1] : '';
  }
  function monthLabel(key) {
    var m = String(key).match(/^(\d{4})-(\d{2})/);
    if (!m) return { name: String(key), short: String(key), year: '' };
    var name = MONTHS[Number(m[2]) - 1];
    return { name: name, short: name.slice(0, 3).toUpperCase(), year: m[1] };
  }
  function statusInfo(s) {
    var k = String(s || '').toLowerCase();
    if (k === 'approved') return { key: 'approved', label: 'Approved', icon: ICON.check, level: 3 };
    if (k === 'pending' || k === 'under review') return { key: 'pending', label: 'Under review', icon: ICON.clock, level: 2 };
    if (k === 'submitted') return { key: 'submitted', label: 'Submitted', icon: ICON.up, level: 1 };
    return { key: k || 'filed', label: s || 'Filed', icon: ICON.up, level: 0 };
  }
  function blurWord(event) {
    var words = String(event || '').toUpperCase().replace(/[^A-Z0-9' -]/g, ' ').split(/\s+/).filter(function (w) { return w.length > 2 && w !== 'THE'; });
    return words.sort(function (a, b) { return b.length - a.length; })[0] || 'REPORT';
  }
  function shortName(event) {
    return String(event || '').split(/[:—–|]/)[0].replace(/^the\s+/i, '').trim() || String(event || '');
  }
  function mailto(subject) {
    return CFG.contactEmail ? 'mailto:' + CFG.contactEmail + '?subject=' + encodeURIComponent(subject) : '#/fee';
  }

  /* ------------------------------------------------------------ API */
  function api(action, body, timeoutMs) {
    if (!CFG.apiUrl || /PASTE_/.test(CFG.apiUrl)) return Promise.reject(new Error('not_configured'));
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, timeoutMs || 20000);
    var req = body
      ? fetch(CFG.apiUrl, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ action: action }, body)), signal: ctrl && ctrl.signal, credentials: 'omit', cache: 'no-store' })
      : fetch(CFG.apiUrl + (CFG.apiUrl.indexOf('?') < 0 ? '?' : '&') + 'action=' + encodeURIComponent(action), { method: 'GET', redirect: 'follow', signal: ctrl && ctrl.signal, credentials: 'omit' });
    return req.then(function (r) { clearTimeout(timer); if (!r.ok) throw new Error('http_' + r.status); return r.json(); })
      .catch(function (e) { clearTimeout(timer); throw e; });
  }

  var fundP = null, fundData = null;
  function getFund(force) {
    if (!fundP || force) {
      fundP = api('fund').then(function (d) { if (!d || !d.ok) throw new Error((d && d.error) || 'bad'); fundData = d; freshness(d); applyFeatures(); return d; });
      fundP.catch(function (e) { freshness(null, e); fundP = null; });
    }
    return fundP;
  }
  var updatesP = null;
  function getUpdates() {
    if (!updatesP) updatesP = api('updates').then(function (d) { return (d && d.ok && d.posts) || []; }).catch(function () { updatesP = null; return []; });
    return updatesP;
  }

  function freshness(d, err) {
    var el = byId('fresh');
    el.classList.remove('is-live', 'is-off');
    if (d) { var up = fmtDate(d.updated).split(', '); el.textContent = 'Updated ' + up[0]; if (up[1]) { var y = document.createElement('span'); y.className = 'fresh__y'; y.textContent = ', ' + up[1]; el.appendChild(y); } el.classList.add('is-live'); }
    else { el.textContent = err && err.message === 'not_configured' ? 'Not connected' : 'Offline'; el.classList.add('is-off'); }
  }

  /* ------------------------------------------------------------ shared bits */
  $$('[data-ay]').forEach(function (el) { el.textContent = String(CFG.ay || '').replace(/^(\d{4})(\D+)\d{2}(\d{2})$/, '$1$2$3'); });
  function wireContacts() {
    $$('.js-contact').forEach(function (a) { if (!a.hasAttribute('data-subject')) a.setAttribute('href', mailto('AutoTrack question')); });
  }
  wireContacts();

  function viewState(view, state) {
    var v = $('[data-view="' + view + '"]');
    $$('[data-loading]', v).forEach(function (e) { e.hidden = state !== 'loading'; });
    $$('[data-error]', v).forEach(function (e) { e.hidden = state !== 'error'; });
    $$('[data-body]', v).forEach(function (e) { e.hidden = state !== 'body'; });
  }
  function withFund(view, render) {
    if (fundData) { viewState(view, 'body'); render(fundData); return; }
    viewState(view, 'loading');
    getFund().then(function (d) { viewState(view, 'body'); render(d); }).catch(function () { viewState(view, 'error'); });
  }
  $$('[data-retry]').forEach(function (b) {
    b.addEventListener('click', function () { getFund(true).then(route, route); route(); });
  });

  function allReports(d) {
    var out = [];
    (d.months || []).forEach(function (m) { (m.reports || []).forEach(function (r) { out.push(Object.assign({ month: m.key }, r)); }); });
    return out;
  }

  /* ------------------------------------------------------------ router */
  var current = null;
  function parse() {
    var parts = location.hash.replace(/^#\/?/, '').split('/');
    var name = parts[0] || 'home';
    var alias = { status: 'fee', updates: 'home', help: 'home' };
    name = alias[name] || name;
    if (['home', 'fee', 'fund', 'who', 'receipts', 'report'].indexOf(name) < 0) name = 'home';
    return { name: name, arg: parts.slice(1).join('/') };
  }
  function show(name) {
    $$('.view').forEach(function (v) { v.hidden = v.getAttribute('data-view') !== name; });
    var nav = { report: 'receipts', who: 'fund' }[name] || name;
    $$('[data-route]').forEach(function (a) { if (a.getAttribute('data-route') === nav) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    document.body.classList.remove('is-step'); world(name);
    var b = { who: ['Council fund', '#/fund'], report: ['Receipts', '#/receipts'] }[name] || ['Home', '#/'];
    text('back-t', b[0]); byId('back').setAttribute('href', b[1]);
  }
  function route() {
    var r = parse();
    current = r;
    if (jumping) { jumping = false; document.title = 'My fee · AutoTrack v2 · BUCENG-CSC'; return; }
    show(r.name);
    var titles = { home: 'Home', fee: 'My fee', fund: 'Council fund', who: 'Who’s paid', receipts: 'Liquidation reports', report: 'Liquidation report' };
    document.title = titles[r.name] + ' · AutoTrack v2 · BUCENG-CSC';
    if (r.name === 'home') renderHome();
    if (r.name === 'fee') renderFeeLines();
    if (r.name === 'fund') withFund('fund', renderFund);
    if (r.name === 'who') withFund('who', renderWho);
    if (r.name === 'receipts') withFund('receipts', renderReceipts);
    if (r.name === 'report') withFund('report', function (d) { renderReport(d, decodeURIComponent(r.arg || '')); });
  }
  window.addEventListener('hashchange', function () {
    var stay = jumping; cancelEvalTimer();
    route(); if (stay) return; window.scrollTo(0, 0);
    if (parse().name !== 'fee') byId('main').focus({ preventScroll: true });
  });

  /* ------------------------------------------------------------ worlds, art, small helpers */
  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function world(w) {
    document.body.setAttribute('data-w', w);
    var m = $('meta[name="theme-color"]'); if (m) m.setAttribute('content', getComputedStyle(document.body).backgroundColor);
  }
  byId('theme').addEventListener('click', function () { setTimeout(function () { world(document.body.getAttribute('data-w')); }, 0); });
  function countUp(el, target, fmt) {
    if (calm || !(target > 0)) { el.textContent = fmt(target); return; }
    var t0 = performance.now(), run = (el._run = (el._run || 0) + 1);
    (function tick(now) {
      if (el._run !== run) return;
      var p = Math.min(1, Math.max(0, (now - t0) / 850));
      el.textContent = fmt(p === 1 ? target : Math.round(target * (1 - Math.pow(1 - p, 4))));
      if (p < 1) requestAnimationFrame(tick);
    })(t0);
  }
  function withCents(el, n) {
    el.textContent = '';
    if (!has(n)) { el.textContent = '—'; return; }
    var neg = Number(n) < 0, all = Math.round(Math.abs(Number(n)) * 100), whole = Math.floor(all / 100);
    var a = document.createElement('span'), s = document.createElement('small');
    s.textContent = '.' + ('0' + all % 100).slice(-2); el.appendChild(a); el.appendChild(s);
    countUp(a, whole, function (v) { return (neg ? '−' : '') + peso(v, true); });
  }
  function blocks(box, keys, parts) {            // colour blocks sized by share, with a legend that says it in words
    box.textContent = ''; keys.textContent = '';
    parts.forEach(function (p, i) {
      var b = document.createElement('span'); b.style.setProperty('--n', String(p.n)); b.style.setProperty('--i', String(i)); b.style.setProperty('--c', p.c); b.textContent = p.short; box.appendChild(b);
      var k = document.createElement('span'), d = document.createElement('i'); d.style.setProperty('--c', p.c); k.appendChild(d); k.appendChild(document.createTextNode(p.label)); keys.appendChild(k);
    });
  }
  function kilo(n) { return n >= 10000 ? '₱' + Math.round(n / 1000) + 'k' : peso(n, true); }
  function setPill(p, st) { $('path', p).setAttribute('d', st.icon); (($('.st', p)) || p.lastElementChild).textContent = st.label; }
  // the spinning coin is the heaviest picture: fetch it only after everything else is on screen
  window.addEventListener('load', function () {
    if (calm) return;
    setTimeout(function () { var i = new Image(); i.onload = function () { document.documentElement.classList.add('has-spin'); }; i.src = 'img/coin-spin.webp'; }, 300);
  });

  /* ------------------------------------------------------------ HOME */
  function renderHome() {
    getFund().then(function (d) {
      byId('home-err').hidden = true;
      var r = d.report || {}, c = d.collection || { paid: 0, total: 0, pct: 0 }, reps = allReports(d);
      var backed = reps.reduce(function (s, x) { return s + (Number(x.cashOut) || 0); }, 0);
      text('h-fund', peso(r.ending, true)); text('h-fund-sub', 'What’s left after this semester’s spending');
      text('h-paid', c.pct + '%'); text('h-paid-sub', count(c.paid) + ' of ' + count(c.total) + ' students');
      text('h-rep', peso(backed, true)); text('h-rep-sub', reps.length ? reps.length + (reps.length === 1 ? ' report' : ' reports') + '. Latest: ' + reps[reps.length - 1].event : 'No reports published yet');
    }).catch(function () { byId('home-err').hidden = false; });
    getUpdates().then(function (posts) {
      var banner = byId('banner'), list = byId('uplist');
      if (!posts.length) { banner.hidden = true; list.hidden = true; return; }
      text('banner-tag', posts[0].type || 'Update'); text('banner-title', posts[0].title); setLink(banner, posts[0].link); banner.hidden = false;
      list.textContent = '';
      posts.slice(1, 4).forEach(function (q) {
        var li = clone('tpl-update');
        $('time', li).textContent = fmtDate(q.date).replace(/, \d{4}$/, ''); $('time', li).setAttribute('datetime', q.date);
        var a = $('a', li); a.textContent = q.title; setLink(a, q.link); $('.b', li).textContent = q.body || ''; list.appendChild(li);
      });
      list.hidden = posts.length < 2;
    });
  }
  function setLink(a, link) {
    a.removeAttribute('target'); a.removeAttribute('rel');
    if (/^#\//.test(link || '')) a.setAttribute('href', link);
    else if (/^https:\/\//.test(link || '')) { a.setAttribute('href', link); a.target = '_blank'; a.rel = 'noopener noreferrer'; }
    else a.removeAttribute('href');
  }

  /* ------------------------------------------------------------ MY FEE: number, name, answer */
  var form = byId('lookup'), sidEl = byId('sid'), lnEl = byId('lname'), btn = byId('lookup-btn'), errBox = byId('lookup-err'), nextBtn = byId('next-btn');
  var ID_RE = /^\d{4}-(?:[A-Z]{2,5}-|\d{2,4}-)?\d{4,6}$/;
  var SID_HELP = 'Just the digits. Dashes aren’t needed.', LN_HELP = 'As written on your registration.';
  var ERRORS = {
    bad_input: 'Check your Student No. and try again.',
    too_many: 'Too many tries for this Student No. Wait 10 minutes, then try again.',
    busy: 'AutoTrack is busy right now. Try again in a minute.',
    not_configured: 'AutoTrack isn’t connected to the council records yet.',
    network: 'We couldn’t reach the council records. Check your connection and try again.'
  };
  function sidOk() { return ID_RE.test(tidySid(sidEl.value)); }
  function drawDigits() {
    var v = sidEl.value.toUpperCase(), d = v.replace(/-/g, ''), box = byId('digits'), long = false, rows;
    var plain = /^\d*$/.test(d) && (v.indexOf('-') < 0 || v === d.slice(0, 4) + '-' + d.slice(4, d.length === 13 ? 8 : 6) + '-' + d.slice(d.length === 13 ? 8 : 6));
    if (plain) {
      var mid = (d.length >= 4 && sidLen(d) === 13) || d.length > 11 ? 4 : 2, at = 0;
      rows = [4, mid, 5].map(function (n) { var r = d.slice(at, at + n); at += n; return [r, '00000'.slice(0, n - r.length)]; });
      byId('mini').hidden = mid === 4;
    } else { rows = v.split('-').map(function (p) { return [p, '']; }); long = rows.some(function (r) { return r[0].length > 5; }); byId('mini').hidden = true; }
    var was = box._d || ''; box.textContent = ''; box.className = 'digits__v' + (long ? ' is-long' : '');
    var n = 0;
    rows.forEach(function (r) {
      var line = document.createElement('span');
      r[0].split('').forEach(function (ch) { var s = document.createElement('span'); s.textContent = ch; if (n >= was.length) s.className = 'dig'; n++; line.appendChild(s); });
      if (r[1]) { var g = document.createElement('i'); g.textContent = r[1]; line.appendChild(g); }
      if (!line.textContent) line.textContent = '\u00a0';
      box.appendChild(line);
    });
    box._d = d;
    nextBtn.classList.toggle('is-off', !sidOk());
  }
  function press(k) {
    var v = sidEl.value, letters = /[A-Z]/i.test(v), raw = letters ? v : v.replace(/-/g, '');
    if (k === 'del') v = raw.slice(0, -1);
    else { if (!letters && raw.length >= 4 && raw.length >= sidLen(raw)) return; v = raw + k; }
    sidEl.value = v; sidEl.dispatchEvent(new Event('input', { bubbles: true }));
  }
  (function buildKeys() {
    var box = byId('keys');
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'abc', '0', 'del'].forEach(function (k) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'key' + (k.length > 1 ? ' key--alt' : '');
      if (k === 'del') { b.setAttribute('aria-label', 'Delete'); var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'i'); p.setAttribute('d', 'M9 5h11a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9l-6-7z M12 9.500l5 5M17 9.500l-5 5'); s.appendChild(p); b.appendChild(s); }
      else if (k === 'abc') { b.textContent = 'ABC'; b.setAttribute('aria-label', 'Use letters: open the keyboard'); }
      else b.textContent = k;
      b.addEventListener('click', function () {
        if (k === 'abc') { sidEl.setAttribute('inputmode', 'text'); sidEl.blur(); sidEl.focus(); sidHelp('Type it with its dashes, like 2023-CENG-123456.'); return; }
        press(k);
      });
      box.appendChild(b);
    });
  })();
  function sidHelp(msg, bad) { var h = byId('sid-help'); h.textContent = msg || SID_HELP; h.classList.toggle('is-err', !!bad); if (bad) sidEl.setAttribute('aria-invalid', 'true'); else sidEl.removeAttribute('aria-invalid'); }
  function lnHelp(msg) { var h = byId('lname-help'); h.textContent = msg || LN_HELP; h.classList.toggle('is-err', !!msg); if (msg) lnEl.setAttribute('aria-invalid', 'true'); else lnEl.removeAttribute('aria-invalid'); }
  sidEl.addEventListener('input', function () { dashSid(sidEl); drawDigits(); if (sidEl.hasAttribute('aria-invalid')) sidHelp(); });
  function fitName() { var top = window.innerWidth >= 900 ? 160 : 104; lnEl.style.fontSize = top + 'px'; for (var s = top; s > 34 && lnEl.scrollWidth > lnEl.clientWidth; s -= 6) lnEl.style.fontSize = s + 'px'; }
  lnEl.addEventListener('input', function () { fitName(); if (lnEl.hasAttribute('aria-invalid')) lnHelp(); formErr(''); });
  window.addEventListener('resize', fitName);
  function step(s, focus) {
    byId('fee-result-view').hidden = true; byId('fee-form-view').hidden = false;
    byId('step-id').hidden = s !== 'id'; byId('step-name').hidden = s !== 'name';
    world('fee'); document.body.classList.add('is-step');
    text('back-t', s === 'id' ? 'Your Student No.' : 'Your last name'); byId('back').setAttribute('href', s === 'id' ? '#/' : '#/fee');
    if (s === 'id') drawDigits(); else { text('sid-echo', tidySid(sidEl.value)); fitName(); }
    if (focus) (s === 'id' ? sidEl : lnEl).focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
  byId('back').addEventListener('click', function (e) { if (parse().name === 'fee' && !byId('fee-form-view').hidden && !byId('step-name').hidden) { e.preventDefault(); step('id', true); } else if (parse().name === 'fee' && !byId('fee-result-view').hidden) { e.preventDefault(); byId('again').click(); } });
  function renderFeeLines() { cancelEvalTimer(); step('id', false); if (window.innerWidth >= 900) sidEl.focus({ preventScroll: true }); }
  function formErr(msg, box) {
    box = box || errBox; box.textContent = msg || ''; box.hidden = !msg;
  }
  function setLoading(b, on, idle) { sending(b, on, idle, 'Checking the list…'); }
  function lookup(sid, ln, from, idle, box) {
    formErr('', box); setLoading(from, true, idle);
    return api('status', { sid: sid, lastName: ln }).then(function (r) {
      if (!r.ok) { formErr(ERRORS[r.error] || ERRORS.network, box); return; }
      lastLookup = { sid: sid, ay: r.ay || '', status: r.found ? r.status : 'nomatch' };
      reveal(from, r.found ? r : { status: 'nomatch' });
    }).catch(function (x) { formErr(x && x.message === 'not_configured' ? ERRORS.not_configured : ERRORS.network, box); })
      .then(function () { setLoading(from, false, idle); });
  }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!byId('step-id').hidden) {
      if (!sidOk()) {
        var d = sidEl.value.replace(/-/g, ''), left = /^\d+$/.test(d) && d.length >= 4 ? sidLen(d) - d.length : 0;
        sidHelp(!d ? 'Enter your Student No. first.' : left > 0 ? left + (left === 1 ? ' more digit to go.' : ' more digits to go.') : 'Check your Student No. It looks incomplete.', true); return;
      }
      return step('name', true);
    }
    var ln = lnEl.value.trim();
    if (!ln) { lnHelp('Enter your last name.'); lnEl.focus(); return; }
    lookup(tidySid(sidEl.value), ln, btn, 'Check');
  });
  var quick = byId('quick');
  byId('q-sid').addEventListener('input', function () { dashSid(this); });
  quick.addEventListener('submit', function (e) {
    e.preventDefault();
    var sid = tidySid(byId('q-sid').value), ln = byId('q-ln').value.trim(), box = byId('q-err');
    if (!ID_RE.test(sid)) { formErr(sid ? 'Check your Student No., like 2026-01-12345 or 2022-0001-12345.' : 'Enter your Student No.', box); byId('q-sid').focus(); return; }
    if (!ln) { formErr('Enter your last name.', box); byId('q-ln').focus(); return; }
    lookup(sid, ln, byId('q-btn'), 'Check my fee', box);
  });

  // The answer's colour bursts out of the button and fills the screen.
  function reveal(from, r) {
    var w = { paid: 'paid', unpaid: 'unpaid' }[r.status] || 'none', b = byId('burst');
    var land = function () { jumping = true; if (parse().name !== 'fee') location.hash = '#/fee'; else jumping = false; show('fee'); showResult(r, w); };
    if (calm) return land();
    var q = from.getBoundingClientRect(), x = q.left + q.width / 2, y = q.top + q.height / 2;
    var far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    var probe = document.createElement('i'); probe.setAttribute('data-w', w); probe.hidden = true; document.body.appendChild(probe);
    b.style.color = getComputedStyle(probe).getPropertyValue('--bg'); document.body.removeChild(probe);
    b.style.left = x + 'px'; b.style.top = y + 'px'; b.style.setProperty('--s', String(Math.ceil(far / 23))); b.hidden = false; b.classList.add('on');
    setTimeout(function () { land(); requestAnimationFrame(function () { b.classList.remove('on'); b.hidden = true; }); }, 400);
  }
  var jumping = false;
  function showResult(r, w) {
    var total = (r.fee || []).reduce(function (s, l) { return s + (Number(l.amount) || 0); }, 0), mode = r.mode ? r.mode.charAt(0).toUpperCase() + r.mode.slice(1) : '';
    var updated = fmtDate(r.updated), full = peso(total, 'auto');
    var V = {
      paid: { t: 'Paid', a: full, b: full, img: 'bolt', sub: 'Bayad ka na. Show this at CSC events.', help: 'Something wrong?', rows: [['Student No.', r.masked], ['Paid via', mode], ['Department', r.department], ['List updated', updated]] },
      unpaid: { t: 'Not paid', a: '₱0', b: full, img: 'nut', sub: 'Pay ' + full + ' at the CSC office or online. The list is updated every day.', help: 'I already paid', rows: [['Student No.', r.masked], ['Department', r.department], ['List updated', updated]] },
      norecord: { t: 'No record', a: 'Nothing recorded yet', b: r.ay, img: 'lens', sub: 'You’re on the list, but no payment is recorded for A.Y. ' + r.ay + ' yet.', help: 'Ask the council', rows: [['Student No.', r.masked], ['Department', r.department], ['List updated', updated]] },
      nomatch: { t: 'No match', a: 'Not on the list', b: '', img: 'lens', sub: 'Your Student No. and last name have to match.', help: 'Ask the council', rows: [['Check', 'Every number in the ID'], ['Check', 'Last name spelling']] }
    }[r.status];
    if (!V) { step('name'); return formErr(ERRORS.network); }
    byId('fee-form-view').hidden = true; byId('fee-result-view').hidden = false; document.body.classList.remove('is-step'); world(w);
    text('back-t', 'My fee'); byId('back').setAttribute('href', '#/fee');
    text('v-title', V.t); byId('v-img').setAttribute('src', 'img/' + V.img + '.webp');
    var amt = byId('v-amt'); amt.textContent = V.a; if (V.b) { var s = document.createElement('span'); s.textContent = ' / ' + V.b; amt.appendChild(s); }
    text('v-sub', V.sub); text('r-help-txt', V.help);
    byId('r-help').setAttribute('href', concernsOn() ? '#/fee' : mailto('AutoTrack: fee status' + (r.masked ? ' (' + r.masked + ')' : '')));
    byId('r-help').className = 'btn ' + (r.status === 'unpaid' ? 'btn--hot' : 'btn--line'); text('again', r.status === 'nomatch' ? 'Try again' : 'Check another');
    var rows = byId('r-rows'); rows.textContent = '';
    V.rows.forEach(function (kv) { if (!kv[1]) return; var li = clone('tpl-li'); $('.k', li).textContent = kv[0]; $('.v', li).textContent = kv[1]; rows.appendChild(li); });
    if (r.status !== 'nomatch') { sidEl.value = ''; byId('digits')._d = ''; }                     // nothing personal lingers in the form
    lnEl.value = ''; byId('q-sid').value = ''; byId('q-ln').value = '';
    window.scrollTo(0, 0); byId('v-title').focus({ preventScroll: true });
    if (r.status !== 'nomatch') afterResult(); else applyFeatures();
    if (r.status === 'nomatch') byId('eval-invite').hidden = true;
  }
  byId('again').addEventListener('click', function () { cancelEvalTimer(); formErr(''); step('id', window.innerWidth >= 900); });
  byId('r-help').addEventListener('click', function (ev) {
    if (!concernsOn()) return;
    ev.preventDefault(); openConcern({ sid: lastLookup.sid, issue: { unpaid: 'paid', nomatch: 'missing', norecord: 'missing' }[lastLookup.status] || '' }, this);
  });

  /* ------------------------------------------------------------ FUND */
  function renderFund(d) {
    var r = d.report || {}, c = d.collection || { pct: 0 }, reps = allReports(d);
    withCents(byId('f-ending'), r.ending);
    text('f-begin', has(r.beginning) ? 'What’s left. The semester started with ' + peso(r.beginning, true) + '.' : 'What’s left after this semester’s spending.');
    text('t-in', peso(r.inflow, true)); text('t-out', peso(r.outflow, true)); text('f-pct', c.pct + '%');
    var rem = (r.remitted || []).reduce(function (s, x) { return s + (Number(x.amount) || 0); }, 0), out = Number(r.outflow) || 0;
    var by = reps.slice().sort(function (a, b) { return b.cashOut - a.cashOut; }), rest = by.slice(1).reduce(function (s, x) { return s + (Number(x.cashOut) || 0); }, 0);
    var top = by[0] ? Number(by[0].cashOut) || 0 : 0, open = Math.round(out - rem - top - rest), parts = [];
    if (rem > 0) parts.push({ n: rem, short: kilo(rem), label: 'Fees passed on (' + (r.remitted || []).map(function (x) { return x.name.replace(/\s*Fee$/i, ''); }).join(', ') + ')', c: '#74D2FF' });
    if (top) parts.push({ n: top, short: kilo(top), label: by[0].event, c: '#A9EE1C' });
    if (rest) parts.push({ n: rest, short: kilo(rest), label: by.length === 2 ? by[1].event : (by.length - 1) + ' other events', c: '#FF9BE0' });
    if (open > 0) parts.push({ n: open, short: kilo(open), label: 'No published report yet', c: '#C9B3FF' });
    blocks(byId('w-blk'), byId('w-keys'), parts);
    var fee = (d.fee || []), tot = fee.reduce(function (s, l) { return s + (Number(l.amount) || 0); }, 0), pal = ['#A9EE1C', '#6BD5FF', '#FF9BE0', '#C9B3FF', '#FFC46B'];
    text('fee-total', peso(tot, 'auto'));
    blocks(byId('fee-blk'), byId('fee-keys'), fee.map(function (l, i) { return { n: Number(l.amount) || 0, short: peso(l.amount, 'auto'), label: l.label, c: pal[i % pal.length] }; }));
    text('fund-foot', 'From the BUCENG-CSC Financial Report and fee list. Updated ' + fmtDate(d.updated) + '. Small blocks are drawn wider so their amounts fit.');
  }

  /* ------------------------------------------------------------ WHO'S PAID */
  function renderWho(d) {
    var c = d.collection || { paid: 0, total: 0, pct: 0, departments: [] };
    countUp(byId('who-h'), c.pct, function (v) { return v + '%'; });
    text('who-sub', count(c.paid) + ' of ' + count(c.total) + ' students have paid');
    var box = byId('c-depts'); box.textContent = '';
    (c.departments || []).forEach(function (x, i) {
      var row = clone('tpl-dept'); $('.n', row).textContent = x.name;
      if (!x.total) { row.classList.add('is-none'); $('small', row).textContent = 'Not counted yet'; }
      else {
        row.style.setProperty('--w', (x.paid / x.total * 100).toFixed(1) + '%'); row.style.setProperty('--i', String(i));
        $('b', row).textContent = x.pct + '%'; $('small', row).textContent = count(x.paid) + ' of ' + count(x.total);
      }
      box.appendChild(row);
    });
    drawTrend(d.history || [], c);
  }
  function drawTrend(hist, c) {
    var pts = hist.map(function (h) { return { date: h.date, pct: h.total ? h.paid / h.total * 100 : 0 }; });
    var ok = pts.length >= 2;
    byId('trend-ghost').style.display = ok ? 'none' : ''; byId('trend-line').style.display = ok ? '' : 'none';
    byId('trend-axis').hidden = !ok;
    if (!ok) { byId('trend-line').setAttribute('d', ''); text('trend-note', 'This line starts filling after the first nightly count, one point a day.'); return; }
    var W = 320, H = 90, P = 4;
    var y = function (v) { return H - P - (Math.max(0, Math.min(100, v)) / 100) * (H - 2 * P); };
    var xy = pts.map(function (p, i) { return [P + i * (W - 2 * P) / (pts.length - 1), y(p.pct)]; });
    var d = 'M' + xy[0][0].toFixed(1) + ' ' + xy[0][1].toFixed(1);
    for (var i = 0; i < xy.length - 1; i++) {
      var p0 = xy[i - 1] || xy[i], p1 = xy[i], p2 = xy[i + 1], p3 = xy[i + 2] || p2;
      d += ' C' + [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]].map(function (n) { return n.toFixed(1); }).join(' ');
    }
    byId('trend-line').setAttribute('d', d);
    var short = function (s) { return fmtDate(s).replace(/, \d{4}$/, ''); };
    text('trend-x0', short(pts[0].date)); text('trend-x1', short(pts[pts.length - 1].date));
    text('trend-note', 'Share of students paid, one point per nightly count: ' + Math.round(pts[0].pct) + '% on ' + short(pts[0].date) + ' → ' + c.pct + '% now.');
    byId('trend-svg').setAttribute('aria-label', 'Share of students paid went from ' + Math.round(pts[0].pct) + '% on ' + short(pts[0].date) + ' to ' + Math.round(pts[pts.length - 1].pct) + '% on ' + short(pts[pts.length - 1].date) + '.');
  }

  /* ------------------------------------------------------------ RECEIPTS */
  var recState = { status: 'all' };
  // Each event stands on its month's shelf as a cover with a chrome object, picked from words in the event's name.
  var TINTS = ['lime', 'orange', 'sky', 'lav', 'pink'], shelfOpen = '', shelfAt = {};
  var OBJECTS = [['cup', /recogni|award|champion|intram|sport|cup\b|quiz|contest|compet/i], ['key', /turn ?over|oath|induct|elect|general assembly/i], ['compass', /fresh|embark|orient|welcome|camp|tour|trip|visit/i], ['zap', /kick ?off|riot|concert|party|night|fest|bunyag/i], ['hat', /engineer|week|booth|build|site|expo|seminar|train/i]];
  function objectFor(name) { var hit = OBJECTS.filter(function (o) { return o[1].test(name); })[0]; return hit ? hit[0] : 'star'; }
  function shelf(key, items, tint, mi) {
    var g = clone('tpl-month'), lab = monthLabel(key), n = items.length, rail = $('.rail', g), row = $('.rail__in', g), sum = items.reduce(function (s, x) { return s + (Number(x.cashOut) || 0); }, 0);
    var at = Math.min(shelfAt[key] || 0, n - 1), hold = 0, covs = [], toggle = $('.tray__b', g), paper = $('.drawer', g), prev = $('.turn__p', g), next = $('.turn__f', g), id = 'paper-' + key;
    $('h2', g).textContent = lab.name; $('.sum', g).textContent = n === 1 ? '1 event · ' + lab.year : n + ' events · ' + peso(sum, true);
    g.style.setProperty('--i', String(mi)); $('.turn', g).hidden = n < 2; g.classList.toggle('is-many', n > 1); paper.id = id; toggle.setAttribute('aria-controls', id);
    items.forEach(function (x, i) {
      var c = clone('tpl-cov'), st = statusInfo(x.status);
      c.setAttribute('data-t', tint[x.no]); c.setAttribute('aria-label', x.event + ', ' + peso(x.cashOut, 'auto') + ', ' + st.label + '. Show receipts');
      $('img', c).setAttribute('src', 'img/' + objectFor(x.event) + '.webp'); $('.cov__t', c).textContent = x.event; c.classList.toggle('is-long', x.event.length > 34); setPill($('.pill', c), st);
      c.addEventListener('click', function () { if (i === at) return setOpen(shelfOpen !== key); go(i); setOpen(true); });
      covs.push(c); row.appendChild(c);
    });
    function draw() {
      var x = items[at], lines = (x.lines || []).slice().sort(function (a, b) { return (Number(b.amount) || 0) - (Number(a.amount) || 0); }), box = $('.paper__l', g), note = $('.paper__n', g), add = 0; box.textContent = '';
      covs.forEach(function (c, i) { c.classList.toggle('is-on', i === at); });
      g.setAttribute('data-t', tint[x.no]); $('.tray__a', g).textContent = peso(x.cashOut, true); $('.turn__n', g).textContent = (at + 1) + ' of ' + n; prev.disabled = at === 0; next.disabled = at === n - 1;
      var put = function (k, v) { var l = clone('tpl-pl'); $('span', l).textContent = k; $('b', l).textContent = peso(v); box.appendChild(l); }, keep = lines.length > 4 ? 3 : lines.length, rest = 0;
      lines.forEach(function (l, i) { var v = Number(l.amount) || 0; add += v; if (i < keep) put(l.item || 'Receipt', v); else rest += v; });
      if (lines.length > keep) put((lines.length - keep) + ' more receipts', rest);
      $('h3', g).textContent = x.event; $('.paper__t b', g).textContent = peso(x.cashOut);
      note.textContent = !lines.length ? 'The items are in the full report.' : Math.abs(add - (Number(x.cashOut) || 0)) > 0.5 ? 'The items add up to ' + peso(add) + '. The full report explains the total.' : ''; note.hidden = !note.textContent;
      $('.paper .btn', g).setAttribute('href', '#/report/' + encodeURIComponent(x.no)); mark();
    }
    function mark() { var o = shelfOpen === key; g.classList.toggle('is-open', o); toggle.setAttribute('aria-expanded', String(o)); $('span', toggle).textContent = o ? 'Close' : 'See receipts'; covs.forEach(function (c, i) { c.setAttribute('aria-expanded', String(o && i === at)); }); }
    function setOpen(o) { shelfOpen = o ? key : ''; $$('#months .month').forEach(function (m) { m.dispatchEvent(new Event('at-shelf')); });
      if (o) setTimeout(function () {                                                        // keep the whole receipt clear of the bottom menu
        var low = paper.getBoundingClientRect().bottom - (innerHeight - (window.innerWidth >= 900 ? 24 : 96)), top = g.getBoundingClientRect().top - 8;
        if (low > 0 && top > 0) window.scrollBy({ top: Math.min(low, top), behavior: calm ? 'auto' : 'smooth' });
      }, calm ? 0 : 460);
    }
    function go(i) {
      at = shelfAt[key] = Math.max(0, Math.min(n - 1, i)); draw(); hold = Date.now() + 700;
      rail.scrollTo({ left: covs[at].offsetLeft - covs[0].offsetLeft, behavior: calm ? 'auto' : 'smooth' });
    }
    g.addEventListener('at-shelf', mark); toggle.addEventListener('click', function () { setOpen(shelfOpen !== key); });
    prev.addEventListener('click', function () { go(at - 1); }); next.addEventListener('click', function () { go(at + 1); });
    rail.addEventListener('scroll', function () {                                             // a swipe picks the event; the arrows pick it themselves
      if (Date.now() < hold) return;
      var max = rail.scrollWidth - rail.clientWidth, i = max > 40 ? Math.round(rail.scrollLeft / max * (n - 1)) : at;
      if (i !== at) { at = shelfAt[key] = i; draw(); }
    }, { passive: true });
    draw(); if (at) requestAnimationFrame(function () { rail.scrollLeft = covs[at].offsetLeft - covs[0].offsetLeft; });
    return g;
  }
  function renderReceipts(d, quiet) {
    var r = d.report || {}, reps = allReports(d), backed = reps.reduce(function (s, x) { return s + (Number(x.cashOut) || 0); }, 0), out = Number(r.outflow) || 0;
    if (quiet) text('rec-h', peso(backed, true)); else countUp(byId('rec-h'), Math.round(backed), function (v) { return peso(v, true); });
    var of = byId('r-of'); of.textContent = 'backed by receipts'; if (out) { var s = document.createElement('span'); s.textContent = ' / ' + peso(out, true) + ' spent'; of.appendChild(s); }
    var rem = (r.remitted || []).reduce(function (s, x) { return s + (Number(x.amount) || 0); }, 0);
    text('r-rest', out - backed > 0.5 ? (rem ? 'The rest is fees passed on to the university, and reports still being prepared.' : 'The rest is in reports still being prepared.') : 'Every peso of cash out has a published report.');
    var counts = {}; reps.forEach(function (x) { var k = statusInfo(x.status).key; counts[k] = (counts[k] || 0) + 1; });
    if (recState.status !== 'all' && !counts[recState.status]) recState.status = 'all';
    var chips = byId('filters'); chips.textContent = '';
    [['all', 'All']].concat([['approved', 'Approved'], ['pending', 'Under review'], ['submitted', 'Submitted']].filter(function (s) { return counts[s[0]]; })).forEach(function (s) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = s[1] + ' · ' + (s[0] === 'all' ? reps.length : counts[s[0]]);
      b.setAttribute('aria-pressed', String(recState.status === s[0]));
      b.addEventListener('click', function () { recState.status = s[0]; shelfOpen = ''; shelfAt = {}; renderReceipts(d, true); var f = $('.chip[aria-pressed="true"]', chips); if (f) f.focus({ preventScroll: true }); });
      chips.appendChild(b);
    });
    chips.hidden = !reps.length;
    var box = byId('months'); box.textContent = ''; box.classList.toggle('is-new', !quiet); var nth = 0, tint = {};
    (d.months || []).slice().reverse().forEach(function (m) { m.reports.forEach(function (x) { tint[x.no] = TINTS[nth++ % TINTS.length]; }); });
    (d.months || []).slice().reverse().forEach(function (m, mi) {
      var items = m.reports.filter(function (x) { return recState.status === 'all' || statusInfo(x.status).key === recState.status; });
      if (items.length) box.appendChild(shelf(m.key, items, tint, mi));
    });
    text('r-empty-txt', reps.length ? 'Only reports the treasurer has published appear here.' : 'No liquidation reports are published yet. They appear here once the treasurer publishes them.');
  }

  /* ------------------------------------------------------------ REPORT DETAIL */
  function renderReport(d, no) {
    var x = allReports(d).filter(function (r) { return r.no === no; })[0];
    byId('rep-missing').hidden = !!x;
    if (!x) { viewState('report', 'none'); return; }
    var lab = monthLabel(x.month), st = statusInfo(x.status);
    document.title = x.event + ' · Liquidation report · AutoTrack v2';
    text('rep-month', lab.name + ' ' + lab.year); text('rep-title', x.event); setPill(byId('rep-pill'), st);
    text('rep-desc', x.note || (x.held ? 'Held ' + x.held + '.' : '')); withCents(byId('rep-out'), x.cashOut);
    $$('#rep-steps li').forEach(function (li, i) { li.classList.toggle('done', i < st.level); if (i === st.level - 1) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); });
    text('rep-roles', 'Prepared by the ' + (x.preparedBy || 'CSC Treasurer') + '. Noted by the ' + (x.notedBy || 'CSC Adviser') + '.');
    var figs = byId('rep-figs'); figs.textContent = '';
    [['Held', x.held], ['Cash in', has(x.cashIn) ? peso(x.cashIn) : ''], ['Cash out', peso(x.cashOut)], ['Left', has(x.cashIn) ? peso(Math.round((x.cashIn - x.cashOut) * 100) / 100) : '']].forEach(function (kv) { if (!kv[1]) return; var li = clone('tpl-li'); $('.k', li).textContent = kv[0]; $('.v', li).textContent = kv[1]; figs.appendChild(li); });
    var box = byId('rep-lines'), lines = x.lines || [], note = byId('rep-lines-note'), sum = 0; box.textContent = '';
    var line = function (a, small, amt, total) { var l = document.createElement('div'), s = document.createElement('span'), b = document.createElement('b'); l.className = 'ln' + (total ? ' ln--t' : ''); s.textContent = a; if (small) { var m = document.createElement('small'); m.textContent = small; s.appendChild(m); } b.textContent = amt; l.appendChild(s); l.appendChild(b); box.appendChild(l); };
    lines.forEach(function (l) { sum += Number(l.amount) || 0; line(l.item, [l.receipt ? 'No. ' + l.receipt : 'No receipt no.', l.qty].filter(Boolean).join(' · '), peso(l.amount)); });
    if (lines.length) line('Total of receipts', '', peso(sum), true);
    var diff = lines.length && Math.abs(sum - (Number(x.cashOut) || 0)) > 0.5;
    note.textContent = !lines.length ? 'The receipt lines for this report are in the signed PDF.' : diff ? 'The receipt lines add up to ' + peso(sum) + '; the report lists ' + peso(x.cashOut) + ' cash out. The signed PDF has the full breakdown.' : '';
    note.hidden = !note.textContent;
    var pdf = byId('rep-pdf');
    if (/^https:\/\//.test(x.pdf || '')) { pdf.setAttribute('href', x.pdf); pdf.hidden = false; text('rep-pdf-note', 'Opens the scanned copy with signatures.'); }
    else { pdf.removeAttribute('href'); pdf.hidden = true; text('rep-pdf-note', 'The signed copy hasn’t been uploaded yet.'); }
    byId('rep-title').focus({ preventScroll: true });
  }

  /* ============================================================ pop-ups: shared */
  var lastLookup = { sid: '', ay: '', status: '' };
  function features() { return (fundData && fundData.features) || {}; }
  function concernsOn() { return !!features().concerns; }
  function evalOn() { return !!features().eval; }
  var opener = null;
  function openSheet(dlg, from) {
    opener = from || document.activeElement;
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
    document.documentElement.classList.add('modal-open');
    dlg.scrollTop = 0;
  }
  function closeSheet(dlg) { if (dlg.open) dlg.close(); }
  $$('dialog.sheet').forEach(function (dlg) {
    dlg.addEventListener('close', function () {
      document.documentElement.classList.remove('modal-open');
      if (dlg.id === 'evaldlg') evalClosed();
      if (opener && opener.focus && document.contains(opener)) opener.focus({ preventScroll: true });
    });
    $$('[data-close]', dlg).forEach(function (b) { b.addEventListener('click', function () { closeSheet(dlg); }); });
    dlg.addEventListener('click', function (ev) { if (ev.target === dlg) closeSheet(dlg); });   // tap on the dimmed backdrop
  });
  function sending(btn, on, idle, busy) {
    btn.disabled = on; btn.textContent = '';
    if (on) { var sp = document.createElement('span'); sp.className = 'spin'; sp.setAttribute('aria-hidden', 'true'); btn.appendChild(sp); }
    var t = document.createElement('span'); t.textContent = on ? busy : idle; btn.appendChild(t);
  }
  function setErr(scope, key, msg) {
    var el = $('[data-err="' + key + '"]', scope);
    if (!el) return;
    if (el.classList.contains('fhelp')) {
      if (!el.hasAttribute('data-help')) el.setAttribute('data-help', el.textContent);
      el.textContent = msg || el.getAttribute('data-help'); el.classList.toggle('is-err', !!msg);
    } else el.textContent = msg || '';
  }
  function markInvalid(el, bad) { if (!el) return; if (bad) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid'); }
  function applyFeatures() {
    var on = evalOn() && evalState().s !== 'done';
    $$('.js-rate-wrap').forEach(function (w) { w.hidden = !on; });
    $$('[data-concern]').forEach(function (a) { a.setAttribute('href', concernsOn() ? '#/fee' : mailto('AutoTrack: wrong fee record')); });
    var inv = byId('eval-invite'); if (inv) inv.hidden = !(on && evalState().s !== 'never');
  }

  /* ============================================================ REPORT A WRONG RECORD */
  var cdlg = byId('concern'), cform = byId('cform'), cOpened = 0, cFile = null;
  var ISSUE_LABEL = { paid: 'I paid, but it says not paid', missing: 'My record is missing', wrong: 'Wrong department or payment mode', other: 'Something else' };
  function currentStartYear() {
    var m = String(lastLookup.ay || (fundData && fundData.ay) || CFG.ay || '').match(/(\d{4})/);
    return m ? Number(m[1]) : new Date().getFullYear();
  }
  function renderYears(keepChecked) {
    var box = byId('c-years'), start = currentStartYear();
    var sid = byId('c-sid').value.trim(), entry = Number((sid.match(/^(\d{4})/) || [])[1]) || start;
    var from = Math.max(Math.min(entry, start), start - 3), was = {};
    $$('input', box).forEach(function (i) { was[i.value] = i.checked; });
    box.textContent = '';
    for (var y = start; y >= from; y--) {
      var val = y + '-' + (y + 1), lab = document.createElement('label'), inp = document.createElement('input'), sp = document.createElement('span');
      lab.className = 'yr'; inp.type = 'checkbox'; inp.name = 'years'; inp.value = val;
      inp.checked = keepChecked && Object.prototype.hasOwnProperty.call(was, val) ? was[val] : y === start;
      sp.textContent = 'A.Y. ' + y + '–' + String(y + 1).slice(2);
      lab.appendChild(inp); lab.appendChild(sp); box.appendChild(lab);
    }
    var help = byId('c-years-help');
    help.setAttribute('data-help', from === start ? 'Only this year: your Student No. shows you enrolled in ' + start + '.' : 'Years since you enrolled (' + Math.max(from, entry) + ').');
    if (!help.classList.contains('is-err')) help.textContent = help.getAttribute('data-help');
  }
  function payboxSync() { var v = (cform.issue && cform.issue.value) || ''; byId('c-pay').hidden = !(v === 'paid' || v === 'missing' || v === 'wrong'); }
  function openConcern(pre, from) {
    cancelEvalTimer();
    cform.reset(); cFile = null; fileUI();
    $$('[data-err]', cform).forEach(function (e) { setErr(cform, e.getAttribute('data-err'), ''); });
    $$('[aria-invalid]', cform).forEach(function (e) { markInvalid(e, false); });
    byId('c-err').hidden = true;
    byId('c-sid').value = (pre && pre.sid) || lastLookup.sid || '';
    if (pre && pre.issue) { var r = $('input[name=issue][value="' + pre.issue + '"]', cform); if (r) r.checked = true; }
    renderYears(false); payboxSync(); byId('c-count').textContent = '0/500';
    byId('c-date').max = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
    cform.hidden = false; byId('c-hero').hidden = false; byId('c-done').hidden = true;
    sending(byId('c-send'), false, 'Send to the treasurer');
    cOpened = Date.now();
    openSheet(cdlg, from);
    var first = $('input[name=issue]:checked', cform) || $('input[name=issue]', cform); if (first) first.focus();
  }
  $$('[data-concern]').forEach(function (a) { a.addEventListener('click', function (ev) { if (!concernsOn()) return; ev.preventDefault(); openConcern({}, a); }); });
  byId('c-sid').addEventListener('input', function () {
    dashSid(this);
    markInvalid(this, false); setErr(cform, 'sid', ''); renderYears(true);
  });
  $$('input[name=issue]', cform).forEach(function (r) { r.addEventListener('change', function () { payboxSync(); markInvalid(byId('c-issue'), false); setErr(cform, 'issue', ''); }); });
  byId('c-years').addEventListener('change', function () { setErr(cform, 'years', ''); });
  ['c-name', 'c-email', 'c-date'].forEach(function (id) { byId(id).addEventListener('input', function () { markInvalid(this, false); setErr(cform, { 'c-name': 'name', 'c-email': 'email', 'c-date': 'datePaid' }[id], ''); }); });
  byId('c-consent').addEventListener('change', function () { markInvalid(byId('c-consent-wrap'), false); setErr(cform, 'consent', ''); });
  byId('c-details').addEventListener('input', function () { byId('c-count').textContent = this.value.length + '/500'; });

  // Receipt photo: shrunk in the browser to a JPEG of at most 1600 px; PDFs pass through. Max 3 MB.
  var MAX_FILE = 3 * 1024 * 1024;
  function fileUI() {
    byId('c-file-info').hidden = !cFile;
    byId('c-file-label').textContent = cFile ? 'Change the attachment' : 'Attach receipt photo (optional)';
    if (cFile) byId('c-file-name').textContent = cFile.name + ' · ' + Math.max(1, Math.round(cFile.size / 1024)) + ' KB';
  }
  function readAsDataURL(file) {
    return new Promise(function (res, rej) { var fr = new FileReader(); fr.onload = function () { res(fr.result); }; fr.onerror = rej; fr.readAsDataURL(file); });
  }
  function shrinkImage(dataUrl) {
    return new Promise(function (res, rej) {
      var img = new Image();
      img.onload = function () {
        var scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.naturalWidth * scale)); c.height = Math.max(1, Math.round(img.naturalHeight * scale));
        var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
        var q = 0.82, out = c.toDataURL('image/jpeg', q);
        while (out.length * 0.75 > MAX_FILE && q > 0.4) { q -= 0.12; out = c.toDataURL('image/jpeg', q); }
        res(out);
      };
      img.onerror = function () { rej(new Error('decode')); };
      img.src = dataUrl;
    });
  }
  byId('c-file').addEventListener('change', function () {
    var f = this.files && this.files[0], input = this;
    setErr(cform, 'attachment', '');
    if (!f) return;
    var isPdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
    if (isPdf && f.size > MAX_FILE) { setErr(cform, 'attachment', 'That PDF is over 3 MB. Send a photo of the receipt instead.'); input.value = ''; return; }
    if (!isPdf && f.size > 25 * 1024 * 1024) { setErr(cform, 'attachment', 'That file is too large. Pick a photo under 25 MB.'); input.value = ''; return; }
    readAsDataURL(f).then(function (url) { return isPdf ? url : shrinkImage(url); }).then(function (url) {
      var data = String(url).split(',')[1] || '';
      if (data.length * 0.75 > MAX_FILE) throw new Error('big');
      cFile = { name: f.name.replace(/\.(heic|heif|png|webp)$/i, '.jpg'), type: isPdf ? 'application/pdf' : 'image/jpeg', data: data, size: Math.round(data.length * 0.75) };
      fileUI();
    }).catch(function () {
      cFile = null; fileUI(); input.value = '';
      setErr(cform, 'attachment', 'We couldn’t read that file. Use a JPG or PNG photo, or a PDF under 3 MB.');
    });
  });
  byId('c-file-x').addEventListener('click', function () { cFile = null; byId('c-file').value = ''; fileUI(); byId('c-file').focus(); });

  function concernValues() {
    return {
      issue: (cform.issue && cform.issue.value) || '',
      years: $$('#c-years input:checked').map(function (i) { return i.value; }),
      sid: tidySid(byId('c-sid').value),
      name: byId('c-name').value.trim(),
      email: byId('c-email').value.trim(),
      mode: (cform.mode && cform.mode.value) || '',
      datePaid: byId('c-pay').hidden ? '' : byId('c-date').value,
      refNo: byId('c-pay').hidden ? '' : byId('c-ref').value.trim(),
      details: byId('c-details').value.trim(),
      consent: byId('c-consent').checked
    };
  }
  var C_MSG = {
    issue: 'Pick what went wrong.', sid: 'Include the dashes, like 2026-01-12345 or 2022-0001-12345.', years: 'Pick at least one school year.',
    name: 'Enter your first and last name.', email: 'Enter an email the treasurer can reply to.', datePaid: 'Pick a date that isn’t in the future.',
    consent: 'Tick this so the treasurer may use your details.', attachment: 'That file couldn’t be sent. Try a smaller photo, or remove it.', mode: 'Pick Online or Onsite.'
  };
  var C_EL = { issue: 'c-issue', sid: 'c-sid', name: 'c-name', email: 'c-email', datePaid: 'c-date', consent: 'c-consent-wrap' };
  function showConcernErrors(fields) {
    fields.forEach(function (f) { setErr(cform, f, C_MSG[f] || 'Check this field.'); markInvalid(byId(C_EL[f]), true); });
    var first = fields.map(function (f) { return byId(C_EL[f]); }).filter(Boolean)[0];
    if (first) { var focusable = first.matches('input, textarea') ? first : $('input', first); (focusable || first).focus(); }
    else if (fields.indexOf('years') >= 0) { var y = $('#c-years input'); if (y) y.focus(); }
  }
  cform.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var v = concernValues(), bad = [];
    byId('c-err').hidden = true;
    if (!v.issue) bad.push('issue');
    if (!ID_RE.test(v.sid)) bad.push('sid');
    if (!v.years.length) bad.push('years');
    if (v.name.split(/\s+/).filter(function (w) { return /[A-Za-zÀ-ž]/.test(w); }).length < 2) bad.push('name');
    if (!/^[^\s@<>()",;]+@[^\s@<>()",;]+\.[a-z]{2,}$/i.test(v.email)) bad.push('email');
    if (v.datePaid && v.datePaid > byId('c-date').max) bad.push('datePaid');
    if (!v.consent) bad.push('consent');
    if (bad.length) return showConcernErrors(bad);
    var body = Object.assign({ website: byId('c-website').value, t: Date.now() - cOpened }, v);
    if (cFile) body.attachment = { name: cFile.name, type: cFile.type, data: cFile.data };
    var btn = byId('c-send');
    sending(btn, true, 'Send to the treasurer', cFile ? 'Sending (with photo)…' : 'Sending…');
    api('concern', body, cFile ? 60000 : 25000).then(function (r) {
      if (r && r.ok) {
        text('c-done-email', v.email); text('c-done-ref', r.ref); text('c-done-issue', ISSUE_LABEL[v.issue]);
        text('c-done-years', v.years.map(function (y) { return 'A.Y. ' + y.replace(/^(\d{4})-\d{2}(\d{2})$/, '$1–$2'); }).join(', '));
        cform.hidden = true; byId('c-hero').hidden = true; byId('c-done').hidden = false; cdlg.scrollTop = 0; byId('c-done-h').focus();
        return;
      }
      if (r && r.error === 'bad_input' && r.fields && r.fields.length) return showConcernErrors(r.fields);
      var msg = {
        too_many: 'You’ve sent 3 reports for this Student No. in the last hour. The treasurer has them; wait for their reply.',
        busy: 'Too many reports are coming in right now. Try again in a few minutes.',
        not_configured: 'Reports can’t be sent from the site right now.'
      }[r && r.error] || 'It didn’t go through. Nothing was sent, and what you typed is still here. Try again in a minute.';
      cErr(msg);
    }).catch(function () { cErr('It didn’t go through. Check your connection; what you typed is still here.'); })
      .then(function () { sending(btn, false, 'Send to the treasurer'); });
  });
  function cErr(msg) {
    var box = byId('c-err'); box.textContent = msg + ' ';
    if (CFG.contactEmail) { var a = document.createElement('a'); a.href = mailto('AutoTrack: wrong fee record'); a.textContent = 'Or email the council at ' + CFG.contactEmail + '.'; box.appendChild(a); }
    box.hidden = false; box.scrollIntoView({ block: 'nearest' });
  }

  /* ============================================================ EVALUATION */
  // Placeholder items: keep in step with AT.EVAL_QUESTIONS in Code.gs.
  var EVAL_QS = [
    'It was easy to check my fee status.',
    'The result clearly told me whether I’ve paid.',
    'The Fund page helped me understand where council money goes.',
    'The liquidation reports made the council’s spending more transparent.',
    'I trust the information on AutoTrack.',
    'Overall, I’m satisfied with AutoTrack.'
  ];
  var EVAL_NA = [2, 3], WORDS = ['Strongly disagree', 'Disagree', 'Neutral', 'Agree', 'Strongly agree'];
  var edlg = byId('evaldlg'), eform = byId('eform'), eOpened = 0, eTimer = null, eAuto = false;
  var EKEY = 'b-at-eval-v1';
  function evalState() { try { return JSON.parse(window.localStorage.getItem(EKEY) || '{}') || {}; } catch (e) { return memEval; } }
  var memEval = {};
  function saveEval(st) { memEval = st; try { window.localStorage.setItem(EKEY, JSON.stringify(st)); } catch (e) { /* private mode: remember for this visit only */ } }
  function deviceId() {
    var id = null;
    try { id = window.localStorage.getItem('b-at-dev'); } catch (e) { id = null; }
    if (!id || !/^[a-z0-9]{8,40}$/.test(id)) {
      var a = new Uint8Array(12); (window.crypto || window.msCrypto).getRandomValues(a);
      id = Array.prototype.map.call(a, function (b) { return (b % 36).toString(36); }).join('');
      try { window.localStorage.setItem('b-at-dev', id); } catch (e) { /* fine */ }
    }
    return id;
  }
  function sessionSeen() { try { return window.sessionStorage.getItem('b-at-eval-auto') === '1'; } catch (e) { return memSession; } }
  var memSession = false;
  function markSession() { memSession = true; try { window.sessionStorage.setItem('b-at-eval-auto', '1'); } catch (e) { /* fine */ } }

  (function buildEvalForm() {
    var dept = byId('e-dept'), level = byId('e-level');
    ['ChE', 'CE', 'EE', 'GE', 'ME', 'EM'].forEach(function (d) { dept.appendChild(optBtn('dept', d, d)); });
    ['1st', '2nd', '3rd', '4th', '5th'].forEach(function (l) { level.appendChild(optBtn('level', l, l)); });
    var box = byId('e-qs');
    EVAL_QS.forEach(function (q, i) {
      var f = clone('tpl-q'), lk = $('.likert', f);
      f.id = 'e-q' + i;
      $('.qn', f).textContent = (i + 1) + '.'; $('.qt', f).textContent = q;
      lk.setAttribute('aria-label', q);
      [1, 2, 3, 4, 5].forEach(function (n) { var b = optBtn('q' + i, String(n), String(n)); $('input', b).setAttribute('aria-label', n + ', ' + WORDS[n - 1]); lk.appendChild(b); });
      if (EVAL_NA.indexOf(i) >= 0) { lk.classList.add('has-na'); var na = optBtn('q' + i, 'NA', 'N/A'); na.classList.add('na'); $('input', na).setAttribute('aria-label', 'Not applicable: I didn’t open it'); lk.appendChild(na); }
      $('.ferr', f).setAttribute('data-err', 'q' + (i + 1));
      box.appendChild(f);
    });
  })();
  function optBtn(name, value, label) {
    var l = document.createElement('label'), i = document.createElement('input'), s = document.createElement('span');
    l.className = 'opt-btn'; i.type = 'radio'; i.name = name; i.value = value; s.textContent = label;
    l.appendChild(i); l.appendChild(s); return l;
  }
  function answered() { return EVAL_QS.filter(function (q, i) { return !!$('input[name="q' + i + '"]:checked', eform); }).length; }
  eform.addEventListener('change', function (ev) {
    text('e-progress', answered() + ' of ' + EVAL_QS.length + ' answered');
    var n = ev.target && ev.target.name;
    if (/^q\d$/.test(n || '')) { var f = byId('e-' + n); markInvalid(f, false); setErr(eform, 'q' + (Number(n.slice(1)) + 1), ''); }
    if (n === 'dept' || n === 'level') setErr(eform, 'profile', '');
  });

  function cancelEvalTimer() { if (eTimer) { clearTimeout(eTimer); eTimer = null; } }
  function canAutoAsk() {
    var st = evalState();
    if (!evalOn() || st.s === 'done' || st.s === 'never') return false;
    if ((st.n || 0) >= 2 || sessionSeen()) return false;     // at most twice per device, once per visit
    return true;
  }
  function afterResult() {
    applyFeatures();
    cancelEvalTimer();
    if (!canAutoAsk()) return;
    eTimer = setTimeout(function () {
      eTimer = null;
      var onResult = parse().name === 'fee' && !byId('fee-result-view').hidden;
      if (!onResult || cdlg.open || edlg.open || !canAutoAsk()) return;
      var st = evalState(); st.n = (st.n || 0) + 1; saveEval(st); markSession();
      openEval(true);
    }, Number(CFG.evalDelayMs) >= 0 && CFG.evalDelayMs !== undefined ? Number(CFG.evalDelayMs) : 6000);
  }
  function openEval(auto, from) {
    if (!evalOn()) return;
    cancelEvalTimer();
    eAuto = !!auto;
    eform.reset(); eform.hidden = false; byId('e-hero').hidden = false; byId('e-done').hidden = true; byId('e-err').hidden = true;
    $$('[data-err]', eform).forEach(function (e) { setErr(eform, e.getAttribute('data-err'), ''); });
    $$('[aria-invalid]', eform).forEach(function (e) { markInvalid(e, false); });
    text('e-lead', auto ? 'Before you go: 1 minute, anonymous (no name, no Student No.).' : 'Anonymous: no name, no Student No. Takes about a minute.');
    text('e-progress', '0 of ' + EVAL_QS.length + ' answered');
    sending(byId('e-send'), false, 'Send my rating');
    eOpened = Date.now(); evalOutcome = 'later';
    openSheet(edlg, from);
    var first = $('input[name=dept]', eform); if (first) first.focus();
  }
  var evalOutcome = 'later';
  function evalClosed() {
    var st = evalState();
    if (evalOutcome === 'done') st.s = 'done';
    else if (evalOutcome === 'never') st.s = 'never';
    else if (st.s !== 'done' && st.s !== 'never') st.s = 'later';
    saveEval(st); applyFeatures();
  }
  $$('[data-open-eval]').forEach(function (b) { b.addEventListener('click', function (ev) { ev.preventDefault(); openEval(false, b); }); });
  byId('invite-x').addEventListener('click', function () { var st = evalState(); if (st.s !== 'done') { st.s = 'later'; saveEval(st); } byId('eval-invite').hidden = true; });
  byId('e-later').addEventListener('click', function () { evalOutcome = 'later'; closeSheet(edlg); });
  byId('e-never').addEventListener('click', function () { evalOutcome = 'never'; closeSheet(edlg); });
  eform.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var dept = $('input[name=dept]:checked', eform), level = $('input[name=level]:checked', eform), bad = [];
    var answers = EVAL_QS.map(function (q, i) { var c = $('input[name="q' + i + '"]:checked', eform); return c ? (c.value === 'NA' ? 'NA' : Number(c.value)) : null; });
    if (!dept || !level) bad.push('profile');
    answers.forEach(function (a, i) { if (a === null) bad.push('q' + (i + 1)); });
    if (bad.length) {
      bad.forEach(function (k) { setErr(eform, k, k === 'profile' ? 'Pick your department and year level.' : 'Pick a number from 1 to 5.'); if (k !== 'profile') markInvalid(byId('e-q' + (Number(k.slice(1)) - 1)), true); });
      var firstBad = bad[0] === 'profile' ? $('input[name=dept]', eform) : $('input', byId('e-q' + (Number(bad[0].slice(1)) - 1)));
      if (firstBad) firstBad.focus();
      return;
    }
    var btn = byId('e-send');
    sending(btn, true, 'Send my rating', 'Sending…');
    api('evaluate', { device: deviceId(), dept: dept.value, level: level.value, answers: answers, improve: byId('e-improve').value.trim(), liked: byId('e-liked').value.trim(), website: byId('e-website').value, t: Date.now() - eOpened })
      .then(function (r) {
        if (r && r.ok) { evalOutcome = 'done'; saveEval(Object.assign(evalState(), { s: 'done' })); eform.hidden = true; byId('e-hero').hidden = true; byId('e-done').hidden = false; edlg.scrollTop = 0; byId('e-done-h').focus(); return; }
        var msg = { closed: 'The evaluation has closed. Thank you for wanting to help!', too_many: 'We already have your rating from this device. Salamat!', busy: 'Lots of ratings are coming in. Try again in a few minutes.' }[r && r.error] || 'It didn’t go through. Your answers are still here; try again in a minute.';
        var box = byId('e-err'); box.textContent = msg; box.hidden = false; box.scrollIntoView({ block: 'nearest' });
        if (r && (r.error === 'closed' || r.error === 'too_many')) { evalOutcome = r.error === 'too_many' ? 'done' : 'never'; if (fundData && fundData.features && r.error === 'closed') fundData.features.eval = false; }
      }).catch(function () { var box = byId('e-err'); box.textContent = 'It didn’t go through. Check your connection; your answers are still here.'; box.hidden = false; })
      .then(function () { sending(btn, false, 'Send my rating'); });
  });

  route();
  getFund().catch(function () { /* each view shows its own error */ });
})();
