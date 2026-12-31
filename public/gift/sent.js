(function () {
  'use strict';
  var q = new URLSearchParams(location.search), $ = function (id) { return document.getElementById(id); };
  function fill(j) {
    $('line').textContent = j.today
      ? 'We just emailed it to ' + j.to + '. Your note is the first thing she’ll see when she opens it.'
      : 'We’ll email it to ' + j.to + ' on the morning of ' + j.day + '. Your note is the first thing she’ll see.';
    $('handoff').hidden = false;
    $('peek').href = j.link + (j.link.indexOf('?') < 0 ? '?' : '&') + 'by=1';
    $('copy').addEventListener('click', function () {
      var done = function () { $('copy').innerHTML = 'Copied <i>✓</i>'; };
      if (navigator.clipboard) navigator.clipboard.writeText(j.link).then(done, function () { prompt('Her gift link', j.link); });
      else prompt('Her gift link', j.link);
    });
  }
  if (q.get('demo') === '1' || window.BELLY_GIFT_DEMO === true) {
    var w = q.get('when') || 'now', to = q.get('to') || 'Maya';
    var day = w === 'now' ? '' : new Date(w + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    fill({ to: to, today: w === 'now', day: day, link: 'open.html?demo=1&to=' + encodeURIComponent(to) + '&from=' + encodeURIComponent(q.get('from') || 'Aunt Rose') });
    $('peek').href = 'open.html?demo=1&to=' + encodeURIComponent(to) + '&from=' + encodeURIComponent(q.get('from') || 'Aunt Rose');
    var b = document.createElement('div'); b.className = 'demo-badge'; b.textContent = 'Preview · no payment'; document.body.appendChild(b);
    return;
  }
  var sid = q.get('sid') || '', tries = 0;
  (function poll() {
    fetch('/api/gift?sid=' + encodeURIComponent(sid)).then(function (r) { return r.json(); }).then(function (j) {
      if (j.pending && tries++ < 15) return setTimeout(poll, 1500);
      if (j.link) return fill(j);
      $('line').textContent = 'Your gift is set. Your receipt and her gift link are on the way to your email.';
    }).catch(function () { $('line').textContent = 'Your gift is set. Your receipt and her gift link are on the way to your email.'; });
  })();
})();
