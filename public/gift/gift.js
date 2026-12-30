/* /gift : wrap it. The server sets every price (api/gift-checkout.ts); these are only for display. */
(function () {
  'use strict';
  var GIFTS = {
    first30: { name: 'The First 30', price: 24 },
    year: { name: 'A year with Bella', price: 89 },
    both: { name: 'The First 30 + a year with Bella', price: 99 }
  };
  var q = new URLSearchParams(location.search);
  var DEMO = q.get('demo') === '1' || window.BELLY_GIFT_DEMO === true;
  // /gift is served from /gift/index.html, so links here are absolute (the stand-alone preview keeps them relative).
  var P = window.BELLY_GIFT_DEMO === true ? '' : '/gift/';
  var $ = function (id) { return document.getElementById(id); };
  var state = { gift: GIFTS[q.get('g')] ? q.get('g') : 'both', when: 'now' };

  function ymd(d) { return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
  var today = new Date(), max = new Date(); max.setDate(max.getDate() + 120);
  $('day').min = ymd(today); $('day').max = ymd(max);
  var tmr = new Date(); tmr.setDate(tmr.getDate() + 1); $('day').value = ymd(tmr);

  function radio(sel, attr, onPick) {
    var els = [].slice.call(document.querySelectorAll(sel));
    els.forEach(function (el) {
      el.addEventListener('click', function () {
        els.forEach(function (x) { x.setAttribute('aria-checked', x === el ? 'true' : 'false'); });
        onPick(el.getAttribute(attr));
      });
    });
    return els;
  }
  var picks = radio('.pick', 'data-gift', function (g) { state.gift = g; render(); });
  picks.forEach(function (p) { p.setAttribute('aria-checked', p.getAttribute('data-gift') === state.gift ? 'true' : 'false'); });
  radio('.chip', 'data-when', function (w) { state.when = w; $('dayField').hidden = w !== 'day'; render(); });

  function pretty(v) {
    var d = new Date(v + 'T12:00:00');
    return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  }
  function render() {
    var g = GIFTS[state.gift];
    var to = $('toName').value.trim(), from = $('fromName').value.trim(), note = $('note').value;
    $('cnt').textContent = note.length + ' / 280';
    $('pvTo').textContent = to ? 'For ' + to : 'For you';
    $('pvMsg').textContent = note.trim() || 'Your note appears here, just as she’ll see it.';
    $('pvMsg').className = 'msg' + (note.trim() ? '' : ' ph');
    $('pvSig').textContent = '— ' + (from || 'with love');
    $('sGift').textContent = g.name;
    $('sTo').textContent = to || '—';
    $('sWhen').textContent = state.when === 'now' ? 'Today' : ($('day').value ? pretty($('day').value) : 'Pick a day');
    $('sPrice').textContent = '$' + g.price;
    var peek = new URLSearchParams({ demo: '1', to: to || 'Maya', from: from || 'Aunt Rose', gift: state.gift });
    if (note.trim()) peek.set('note', note.trim());
    $('peek').href = P + 'open.html?' + peek.toString();
    try { sessionStorage.setItem('belly_gift_peek', peek.toString()); } catch (e) {}
  }
  ['toName', 'fromName', 'note', 'day'].forEach(function (id) { $(id).addEventListener('input', render); });
  render();

  var go = $('go'), err = $('err');
  var FIELDS = { toName: 'toName', toEmail: 'toEmail', fromName: 'fromName', fromEmail: 'fromEmail', deliverOn: 'day' };
  go.addEventListener('click', function () {
    err.textContent = '';
    var body = {
      gift: state.gift,
      toName: $('toName').value, fromName: $('fromName').value, note: $('note').value,
      toEmail: $('toEmail').value, fromEmail: $('fromEmail').value,
      deliverOn: state.when === 'now' ? 'now' : $('day').value,
      attr: window.BellyAttr ? window.BellyAttr.get() : null
    };
    var need = [['toName', 'Who is it for?'], ['fromName', 'Add your name so she knows it’s from you.'], ['toEmail', 'Add her email so it reaches her.'], ['fromEmail', 'Add your email for the receipt.']];
    for (var i = 0; i < need.length; i++) {
      if (!String(body[need[i][0]]).trim()) { err.textContent = need[i][1]; $(need[i][0]).focus(); return; }
    }
    go.disabled = true; go.innerHTML = 'Wrapping… <i>→</i>';
    if (DEMO) { setTimeout(function () { location.href = P + 'sent.html?demo=1&to=' + encodeURIComponent(body.toName) + '&from=' + encodeURIComponent(body.fromName) + '&when=' + encodeURIComponent(body.deliverOn); }, 700); return; }
    fetch('/api/gift-checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j.url) { location.href = j.url; return; }
        var e = new Error(j.error || 'Checkout is unavailable right now.'); e.code = j.code; throw e;
      })
      .catch(function (e) {
        go.disabled = false; go.innerHTML = 'Wrap it up <i>→</i>';
        err.textContent = e.message;
        if (e.code && FIELDS[e.code] && $(FIELDS[e.code])) $(FIELDS[e.code]).focus();
      });
  });
  if (q.get('checkout') === 'cancelled') err.textContent = 'No charge was made. Your gift is still here when you’re ready.';
  if (DEMO) { var b = document.createElement('div'); b.className = 'demo-badge'; b.textContent = 'Preview · no payment'; document.body.appendChild(b); }
})();
