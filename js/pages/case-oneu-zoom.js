/* case-oneu-zoom.js: on phone (≤767) tap a big image → full-screen viewer that shows the DESKTOP version, turned 90°
   so the phone is held sideways (iOS can't lock real orientation; if the browser is already landscape, no turn).
   How: the viewer is an <iframe> of this same page with ?zoom=<key>, 1440px wide (so desktop CSS + JS apply: s12 dropdown
   animates, s14 compare still drags), scaled down to the screen. Inside that iframe this script runs in "zoom mode":
   everything is hidden except the target figure, which is centred and fitted. CSS: "zoom viewer" block in case-oneu.css.
   Targets: key → selector (must match one element). Compare (s14) opens from a corner button only, its stage uses taps. */
(function () {
  var T = {
    s02: '.oneu-s02__fig', s04: '.oneu-s04__fig', s07: '.oneu-s07__fig', s10: '.oneu-s10__fig',
    s11: '.oneu-s11__fig', s12: '.oneu-s12__fig', s14: '.oneu-s14 .case-compare'
  };
  var key = new URLSearchParams(location.search).get('zoom');

  /* ---------- inside the iframe: show only the target, fitted ---------- */
  if (key && T[key]) {
    document.documentElement.classList.add('oneu-zoom-mode');
    var fit = function () {
      var el = document.querySelector(T[key]);
      if (!el) return;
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

  /* ---------- the page: triggers + viewer (phone only) ---------- */
  var mq = matchMedia('(max-width: 767px)');
  var vi = document.documentElement.lang === 'vi';
  var ov = null;

  function layout() {
    if (!ov) return;
    var vw = innerWidth, vh = innerHeight, turn = vw < vh;
    var bw = turn ? vh : vw, bh = turn ? vw : vh;          // landscape box, in its own (unturned) frame
    var W = 1440, s = bw / W;                               // iframe = 1440 wide desktop viewport
    var box = ov.querySelector('.oneu-zoom__box'), fr = ov.querySelector('iframe');
    box.style.width = bw + 'px'; box.style.height = bh + 'px';
    box.style.transform = 'translate(-50%, -50%)' + (turn ? ' rotate(90deg)' : '');
    fr.style.width = W + 'px'; fr.style.height = Math.round(bh / s) + 'px';
    fr.style.transform = 'scale(' + s + ')';
  }
  function close() {
    if (!ov) return;
    ov.remove(); ov = null;
    document.documentElement.classList.remove('oneu-zoom-open');
    removeEventListener('resize', layout);
  }
  function open(k) {
    close();
    ov = document.createElement('div');
    ov.className = 'oneu-zoom';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.innerHTML = '<div class="oneu-zoom__box"><iframe title="' + (vi ? 'Ảnh phóng to' : 'Enlarged image') + '"></iframe>' +
      '<button type="button" class="oneu-zoom__close" aria-label="' + (vi ? 'Đóng' : 'Close') + '"></button></div>';
    var fr = ov.querySelector('iframe');
    fr.addEventListener('load', function () {
      var d = fr.contentDocument && fr.contentDocument.documentElement;
      var show = function () { ov && ov.classList.add('is-loaded'); };
      if (!d || d.classList.contains('is-zoom-ready')) return show();
      var n = 0, t = setInterval(function () { if (d.classList.contains('is-zoom-ready') || ++n > 40) { clearInterval(t); show(); } }, 50);
    });
    fr.src = location.pathname + '?zoom=' + k;
    ov.querySelector('.oneu-zoom__close').addEventListener('click', close);
    document.body.appendChild(ov);
    document.documentElement.classList.add('oneu-zoom-open');
    addEventListener('resize', layout);
    layout();
    ov.querySelector('.oneu-zoom__close').focus({ preventScroll: true });
  }
  addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });

  Object.keys(T).forEach(function (k) {
    var el = document.querySelector(T[k]);
    if (!el) return;
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'oneu-zoom-btn';
    b.setAttribute('aria-label', vi ? 'Xem toàn màn hình' : 'View full screen');
    b.addEventListener('click', function (e) { e.stopPropagation(); open(k); });
    el.appendChild(b);
    el.classList.add('oneu-zoomable');
    if (k !== 's14') el.addEventListener('click', function () { if (mq.matches) open(k); });
  });
})();
