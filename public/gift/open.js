/* /gift/open : her unwrap. Bow unties, lid lifts, a lantern rises, then the note, then what's inside. */
(function () {
  'use strict';
  var q = new URLSearchParams(location.search);
  var DEMO = q.get('demo') === '1' || window.BELLY_GIFT_DEMO === true;
  var TOKEN = q.get('g') || '';
  var BY_GIVER = q.get('by') === '1';
  var $ = function (id) { return document.getElementById(id); };
  var stage = $('stage');
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // A quiet sky of gold dust.
  var sky = $('sky');
  for (var i = 0; i < 46; i++) {
    var s = document.createElement('i');
    s.style.left = (Math.random() * 100) + '%';
    s.style.top = (Math.random() * 100) + '%';
    s.style.setProperty('--z', (1 + Math.random() * 2.4).toFixed(1) + 'px');
    s.style.setProperty('--d', (4 + Math.random() * 6).toFixed(1) + 's');
    s.style.setProperty('--dl', (Math.random() * 6).toFixed(1) + 's');
    s.style.setProperty('--o', (.3 + Math.random() * .6).toFixed(2));
    sky.appendChild(s);
  }

  function fail(title, line) {
    $('loading').innerHTML = '';
    var o = document.createElement('div'); o.className = 'orb'; o.style.cssText = '--s:56px;margin:0 auto';
    var h = document.createElement('h1'); h.textContent = title;
    var p = document.createElement('p'); p.textContent = line;
    $('loading').append(o, h, p);
  }

  function show(g) {
    $('loading').hidden = true; $('gift').hidden = false;
    $('hFor').textContent = 'A gift for ' + g.to;
    $('hFrom').textContent = g.from;
    $('tagTo').textContent = g.to;
    $('nFrom').textContent = 'From ' + g.from;
    $('nMsg').textContent = g.note || ('Thinking of you, ' + g.to + ', and the little one. This is for you.');
    $('nSig').textContent = '— ' + g.from;
    $('lcap').textContent = 'A first light, from ' + g.from;
    $('cBook').hidden = !g.book;
    $('cYear').hidden = !g.year;
    if (g.claimed) yearDone('Your year has begun. Your sign-in link is in your email.');
    document.title = 'A gift from ' + g.from + ' · Belly';
    $('openBook').href = DEMO ? '#' : '/api/ebook?gift=' + encodeURIComponent(TOKEN);
  }

  function sparks() {
    var box = $('sparks'); box.innerHTML = '';
    for (var i = 0; i < 26; i++) {
      var p = document.createElement('span'); p.className = 'spark';
      var a = (-Math.PI / 2) + (Math.random() - .5) * 2.4, d = 90 + Math.random() * 170;
      p.style.setProperty('--x', (Math.cos(a) * d).toFixed(0) + 'px');
      p.style.setProperty('--y', (Math.sin(a) * d - 40).toFixed(0) + 'px');
      p.style.setProperty('--dl', (Math.random() * .35).toFixed(2) + 's');
      box.appendChild(p);
    }
  }

  var opened = false, timers = [];
  function at(ms, fn) { timers.push(setTimeout(fn, reduce ? Math.min(ms, 300) : ms)); }
  function unwrap() {
    if (opened) return; opened = true;
    if (navigator.vibrate) try { navigator.vibrate(12); } catch (e) {}
    $('tap').disabled = true;
    stage.classList.add('untie');
    at(750, function () { sparks(); stage.classList.add('lift'); });
    at(1500, function () { stage.classList.add('lit'); });
    at(2700, function () { stage.classList.add('lit2'); });
    at(3300, function () { stage.classList.add('reveal'); window.scrollTo({ top: 0, behavior: 'smooth' }); });
    at(4700, function () { stage.classList.add('gifts'); });
    if (!DEMO && !BY_GIVER) fetch('/api/gift', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ g: TOKEN, action: 'open' }) }).catch(function () {});
  }
  $('tap').addEventListener('click', unwrap);
  $('replay').addEventListener('click', function () {
    timers.forEach(clearTimeout); timers = [];
    stage.classList.remove('untie', 'lift', 'lit', 'lit2', 'reveal', 'gifts');
    opened = false; $('tap').disabled = false;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  function yearDone(t) { var c = $('claim'); c.hidden = true; var d = $('yearDone'); d.hidden = false; d.textContent = t; }
  $('claim').addEventListener('click', function () {
    var c = $('claim'); c.disabled = true; c.innerHTML = 'Opening… <i>→</i>';
    if (DEMO) { setTimeout(function () { yearDone('Your year has begun. I just sent your sign-in link to m•••@email.com. No password, no card.'); }, 900); return; }
    fetch('/api/gift', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ g: TOKEN, action: 'claim' }) })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j.ok) throw new Error(j.error || 'Something went wrong. Try again in a minute.');
        yearDone(j.already ? 'Your year is already yours. I sent a fresh sign-in link to ' + j.emailHint + '.' : 'Your year has begun. I just sent your sign-in link to ' + j.emailHint + '. No password, no card.');
      })
      .catch(function (e) { c.disabled = false; c.innerHTML = 'Begin your year <i>→</i>'; var d = $('yearDone'); d.hidden = false; d.textContent = e.message; });
  });
  $('openBook').addEventListener('click', function (e) {
    if (!DEMO) return;
    e.preventDefault(); var d = $('bookDone'); d.hidden = false; d.textContent = 'In her real gift, The First 30 opens right here, hers to keep.';
  });

  if (DEMO) {
    // The wrap page saves what the gifter typed, so "See her unwrap it" shows her own note.
    if (!q.get('to')) { try { var saved = sessionStorage.getItem('belly_gift_peek'); if (saved) q = new URLSearchParams(saved); } catch (e) {} }
    var gift = q.get('gift') || 'both';
    show({
      to: q.get('to') || 'Maya', from: q.get('from') || 'Aunt Rose',
      note: q.get('note') || 'You’re going to be the most wonderful mama. Let someone take care of you for once. I love you both already.',
      book: gift !== 'year', year: gift !== 'first30', claimed: false
    });
    var b = document.createElement('div'); b.className = 'demo-badge'; b.textContent = 'Preview'; document.body.appendChild(b);
    return;
  }
  if (!/^[A-Za-z0-9_-]{40,64}$/.test(TOKEN)) { fail('That link doesn’t look right.', 'Open the gift from the email again, or write to hello@meetbelly.com.'); return; }
  fetch('/api/gift?g=' + encodeURIComponent(TOKEN))
    .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
    .then(function (x) { if (!x.ok) throw new Error(x.j.error || 'We couldn’t find that gift.'); show(x.j); })
    .catch(function (e) { fail(e.message, 'Open the gift from the email again, or write to hello@meetbelly.com.'); });
})();
