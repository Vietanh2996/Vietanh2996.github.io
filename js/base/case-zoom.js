/* case-zoom.js: case pages, phone (≤767): tap a big figure → full-screen viewer, turned 90° so the phone is held sideways
   (iOS can't lock real orientation; if the browser is already landscape, no turn). Shared by work/oneu.html and work/dec.html.
   CSS: "zoom viewer" block in css/base/case.css.

   Markup (put on the figure / box / img to zoom):
     data-zoom="key"          key = unique name on the page (s02, s07...). Empty data-zoom gets z0, z1... (DOM order).
     data-zoom-src="url"      optional: show this image instead (contain-fit, turned). Without it the viewer is DESKTOP mode:
                              an <iframe> of this same page with ?zoom=<key>, 1440px wide (desktop CSS + JS apply, so
                              animations and drag widgets keep working), scaled down to the screen. Inside that iframe this
                              script runs in "zoom mode": everything is hidden except the target, centred and fitted.
                              With a "#id" (or "page.html#id") it stays DESKTOP mode but the iframe shows that element of the
                              page instead of the tapped one: e.g. a whole section (heading + table) while the button sits on the table.
     data-zoom-btn-only       optional: only the corner button opens it (for figures that use taps/drags themselves, e.g. compare,
                              or a table that scrolls sideways).
   The corner button (.case-zoom-btn) is added by the script; the target gets .case-zoomable (position: relative on phone).
   If the target scrolls sideways itself (overflow-x auto/scroll), it is wrapped in <div class="case-zoom-wrap"> and the button
   goes on the wrapper, so it stays put while the content scrolls. data-zoom-wrap forces the wrapper (the check runs once, at load).

   LEGACY: OneU's figures before data-zoom (old js/pages/case-oneu-zoom.js). Tagged here if they have no data-zoom;
   delete this map once work/oneu.html carries the attributes. */
(function () {
  'use strict';
  if (window.__caseZoom) return;
  window.__caseZoom = true;

  var LEGACY = {
    s02: '.oneu-s02__fig', s04: '.oneu-s04__fig', s07: '.oneu-s07__fig', s10: '.oneu-s10__fig',
    s11: '.oneu-s11__fig', s12: '.oneu-s12__fig', s14: '.oneu-s14 .case-compare'
  };
  Object.keys(LEGACY).forEach(function (k) {
    var el = document.querySelector(LEGACY[k]);
    if (!el || el.hasAttribute('data-zoom') || document.querySelector('[data-zoom="' + k + '"]')) return;
    el.setAttribute('data-zoom', k);
    if (k === 's14') el.setAttribute('data-zoom-btn-only', '');
  });

  var auto = 0;
  var targets = Array.prototype.slice.call(document.querySelectorAll('[data-zoom]'));
  targets.forEach(function (el) { if (!el.getAttribute('data-zoom')) el.setAttribute('data-zoom', 'z' + auto++); });
  function find(k) {
    for (var i = 0; i < targets.length; i++) if (targets[i].getAttribute('data-zoom') === k) return targets[i];
    return null;
  }

  var qs = new URLSearchParams(location.search), key = qs.get('zoom'), zt = qs.get('zt');

  /* ---------- inside the iframe: show only the target (?zt=<id> if given, else [data-zoom=<key>]), fitted ---------- */
  if (key) {
    var el = zt ? document.getElementById(zt) : find(key);
    if (!el) return;
    document.documentElement.classList.add('case-zoom-mode');
    var fit = function () {
      el.classList.add('is-zoom-target');
      el.style.setProperty('--zs', 1);
      var pad = 24, h = el.offsetHeight, w = el.offsetWidth;
      el.style.setProperty('--zs', Math.min(1, (innerHeight - 2 * pad) / h, innerWidth / w));
      document.documentElement.classList.add('is-zoom-ready');
    };
    if (document.readyState === 'complete') fit(); else addEventListener('load', fit);
    addEventListener('resize', fit);
    return;
  }

  if (!targets.length) return;
  function isPage(src) { return !!src && src.indexOf('#') !== -1; }   // "#id" / "page.html#id" → desktop iframe of that element

  /* ---------- the page: triggers + viewer (phone only) ---------- */
  var mq = matchMedia('(max-width: 767px)');
  var vi = function () { return document.documentElement.lang === 'vi'; };
  var ov = null;

  function layout() {
    if (!ov) return;
    var vw = innerWidth, vh = innerHeight, turn = vw < vh;
    var bw = turn ? vh : vw, bh = turn ? vw : vh;          // landscape box, in its own (unturned) frame
    var box = ov.querySelector('.case-zoom__box'), fr = ov.querySelector('iframe');
    box.style.width = bw + 'px'; box.style.height = bh + 'px';
    box.style.transform = 'translate(-50%, -50%)' + (turn ? ' rotate(90deg)' : '');
    if (fr) {
      var W = 1440, s = bw / W;                             // iframe = 1440 wide desktop viewport
      fr.style.width = W + 'px'; fr.style.height = Math.round(bh / s) + 'px';
      fr.style.transform = 'scale(' + s + ')';
    }
  }
  function close() {
    if (!ov) return;
    ov.remove(); ov = null;
    document.documentElement.classList.remove('case-zoom-open');
    removeEventListener('resize', layout);
  }
  function open(t) {
    close();
    var k = t.getAttribute('data-zoom'), src = t.getAttribute('data-zoom-src');
    var label = vi() ? 'Ảnh phóng to' : 'Enlarged image';
    ov = document.createElement('div');
    ov.className = 'case-zoom';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    var page = isPage(src);
    ov.innerHTML = '<div class="case-zoom__box">' + (src && !page ? '<img alt="">' : '<iframe></iframe>') +
      '<button type="button" class="case-zoom__close"></button></div>';
    var show = function () { ov && ov.classList.add('is-loaded'); };
    if (src && !page) {
      var img = ov.querySelector('img');
      img.alt = label;
      img.addEventListener('load', show); img.addEventListener('error', show);
      img.src = src;
    } else {
      var fr = ov.querySelector('iframe');
      fr.title = label;
      fr.addEventListener('load', function () {
        var d = fr.contentDocument && fr.contentDocument.documentElement;
        if (!d || d.classList.contains('is-zoom-ready')) return show();
        var n = 0, iv = setInterval(function () { if (d.classList.contains('is-zoom-ready') || ++n > 40) { clearInterval(iv); show(); } }, 50);
      });
      var path = location.pathname, id = '';
      if (page) { var h = src.indexOf('#'); if (h > 0) path = src.slice(0, h); id = src.slice(h + 1); }
      fr.src = path + '?zoom=' + encodeURIComponent(k) + (id ? '&zt=' + encodeURIComponent(id) : '');
    }
    var x = ov.querySelector('.case-zoom__close');
    x.setAttribute('aria-label', vi() ? 'Đóng' : 'Close');
    x.addEventListener('click', close);
    document.body.appendChild(ov);
    document.documentElement.classList.add('case-zoom-open');
    addEventListener('resize', layout);
    layout();
    x.focus({ preventScroll: true });
  }
  addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });

  targets.forEach(function (t) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'case-zoom-btn';
    var lbl = function () { b.setAttribute('aria-label', vi() ? 'Xem toàn màn hình' : 'View full screen'); };
    lbl(); document.addEventListener('langchange', lbl);
    b.addEventListener('click', function (e) { e.stopPropagation(); open(t); });
    var host = t, ox = getComputedStyle(t).overflowX;
    if (t.hasAttribute('data-zoom-wrap') || ox === 'auto' || ox === 'scroll') {   // checked once at load; data-zoom-wrap forces it (page opened wide, then narrowed)
      host = document.createElement('div');
      host.className = 'case-zoom-wrap';
      t.parentNode.insertBefore(host, t); host.appendChild(t);
    }
    host.appendChild(b);
    host.classList.add('case-zoomable');
    if (host !== t && t.hasAttribute('data-zoom-btn-only')) host.setAttribute('data-zoom-btn-only', '');
    if (!t.hasAttribute('data-zoom-btn-only')) t.addEventListener('click', function () { if (mq.matches) open(t); });
  });
})();
