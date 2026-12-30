/* The Bellaverse on the landing page.
 * Opens the game full screen, and "Back to Belly" returns her to the same spot in the feed.
 * Privacy: game events go to PostHog only, never to the Meta Pixel, and never carry her season or anything she typed.
 * The invitation inside the game opens the page's own 7-days-free sheet, so checkout and price stay as they are.
 * Her lights ride along as a small count and the names of what she found, saved here until checkout reads them. */
(function () {
  'use strict';
  var play = document.querySelector('.bv-play');
  if (!play) return;
  var room = null, game = null, CARRY = 'bellaverse-carry';
  var SAFE = ['open', 'close', 'arrive', 'invite_seen', 'invite_later', 'trial_click', 'jar_open', 'keepsake_saved', 'keepsake_shared', 'keepsake_video', 'keepsake_open'];
  function track(name, props) {
    if (SAFE.indexOf(name) < 0) return;
    var p = {}; if (props && typeof props.lights === 'number') p.lights = props.lights; if (props && typeof props.seconds === 'number') p.seconds = props.seconds;
    try { var BF = window.BellyFunnel; if (BF && BF.track) BF.track('bellaverse_' + name, p); } catch (e) {}
  }
  function close() { if (room) room.close(); }
  play.addEventListener('click', function () {
    room = document.createElement('dialog'); room.className = 'bv-room'; room.setAttribute('aria-label', 'Bellaverse');
    game = document.createElement('iframe'); game.title = 'Bellaverse';
    game.allow = 'autoplay; fullscreen; screen-wake-lock; web-share; clipboard-write';
    game.src = '/bellaverse/index.html?mode=landing&start=outside';
    var back = document.createElement('button'); back.type = 'button'; back.className = 'bv-back'; back.textContent = '\u2039 Back to Belly'; back.onclick = close;
    room.append(back, game); document.body.append(room); room.showModal(); document.documentElement.style.overflow = 'hidden';
    room.addEventListener('cancel', function (e) { e.preventDefault(); });
    room.addEventListener('close', function () { room.remove(); room = game = null; document.documentElement.style.overflow = ''; track('close'); play.focus(); });
    track('open');
  });
  addEventListener('message', function (e) {
    if (!game || e.source !== game.contentWindow || e.origin !== location.origin || !e.data || !e.data.bellaverse) return;
    var m = e.data;
    if (m.type === 'event') track(m.name, m.props);
    if (m.type === 'trial') {
      var carry = String(m.carry || '').replace(/^bv=/, '');
      if (/^[\w.~]{0,300}$/.test(carry)) { try { localStorage.setItem(CARRY, carry); } catch (err) {} }
      close();
      // The page's own trial sheet: same checkout, same 7 days free, then $89 a year.
      var btn = document.querySelector('button[data-offer="trial"]');
      if (btn) btn.click(); else { var j = document.getElementById('join'); if (j) j.click(); }
    }
  });
})();
