/* Shared stage scaler. A fixed-size design stage lives inside an element with
   data-stage-w / data-stage-h; this sets --stage-scale on that element.
   data-fit="contain": whole stage fits inside the element (the element fills the viewport).
   default: scale to the parent's width, never above 1. */
/* Touch screens: the browser toolbar sliding in / out while scrolling (iOS Safari / Brave) fires a resize every few frames with only the
   height changed. Every page script relayouts on resize (stage scales, work grid, marquee, experience, playground...), and doing that
   mid-scroll made the page stutter. This listener runs first (fit-stage.js loads before the other page scripts) and swallows those
   height-only resizes; the layout uses svh, which doesn't change with the toolbar anyway. Width changes (rotation) still go through. */
(function () {
  if (!window.matchMedia('(pointer: coarse)').matches) return;
  var w = window.innerWidth;
  window.addEventListener('resize', function (e) {
    var nw = window.innerWidth;
    if (nw === w) e.stopImmediatePropagation(); else w = nw;
  });
})();
(function () {
  'use strict';
  var fits = document.querySelectorAll('[data-stage-w]');
  var FIT = window.__fit = { ui: 1.2, max: 1.1 };   // hero stage content: ui = size multiplier; max = cap on the fit before ui (1 = never bigger than the 1920 design × ui)
  var CHROME = window.__chromeFit = { ui: 1, max: .9 };   // fixed chrome + cursors (and the non-hero stages): keep the old on-screen size, independent of FIT
  /* phones (<= 767px, see css/base/tokens.css; tablet keeps the desktop stage): a stage with data-mobile-w scales so that many stage px fill the width minus a 16px gutter each side (the rest of the
     1920 stage is cropped), instead of shrinking the whole stage. Chrome gets a fixed readable size. */
  var MOBILE = window.__mobileFit = { mq: window.matchMedia('(max-width: 767px)'), gutter: 16, chrome: .668, heroW: 390 - 32, heroH: 844 };
  var TABLET = window.__tabletFit = { mq: window.matchMedia('(min-width: 768px) and (max-width: 1279px)'), gutter: 24, cap: 1280 / 1920 };
  function fitAll() {
    for (var i = 0; i < fits.length; i++) {
      var el = fits[i], w = +el.dataset.stageW, h = +el.dataset.stageH, s;
      var contain = el.dataset.fit === 'contain', raw, c;
      if (contain) raw = Math.min(el.clientWidth / w, el.clientHeight / h);
      else raw = Math.min(1, el.parentElement.clientWidth / w);
      c = Math.min(raw, CHROME.max) * CHROME.ui;                     // chrome / cursor scale (old numbers)
      s = contain ? Math.min(raw, FIT.max) * FIT.ui : c;             // cap first, then multiply: big screens end up exactly like the capped 1920 view
      /* tablets (768-1279): a stage with data-tablet-w gets a floor, so that many stage px (its real content, the rest is empty margin)
         fill the width minus a gutter; capped at the 1280 scale so it never gets bigger than on a wider window. Without it the whole
         1920 stage shrinks to ~.43 at 820px and the text drops under 10px (scripts/check-responsive.js "tiny"). */
      if (!contain && el.dataset.tabletW && TABLET.mq.matches) s = Math.max(s, Math.min(TABLET.cap, (el.parentElement.clientWidth - 2 * TABLET.gutter) / +el.dataset.tabletW));
      if (MOBILE.mq.matches && el.dataset.mobileW) {
        s = (document.documentElement.clientWidth - 2 * MOBILE.gutter) / +el.dataset.mobileW;
        // full-screen hero: also fit the height, as if the screen were the 390x844 Figma frame (tablets / short screens would crop the photos)
        if (contain) s = Math.min(s, el.clientHeight * MOBILE.heroW / MOBILE.heroH / +el.dataset.mobileW);
        c = MOBILE.chrome;
      }
      el.style.setProperty('--stage-scale', s);
      el.style.setProperty('--chrome-scale', c);
      if (contain) { document.documentElement.style.setProperty('--stage-scale', s); /* for the fixed page canvas */ document.documentElement.style.setProperty('--chrome-scale', c); }
    }
  }
  /* phones: css/base/mobile.css sizes a few sections with tan(atan2(100vw - g, w)) (= a plain ratio). Some iOS Safari versions drop that
     value, the scale var goes invalid and the section renders at full 1920 stage size, off to the right (About looked empty). So the same
     numbers are also written here as inline vars, which win over the stylesheet. Keep in step with mobile.css. */
  var PHONE_VARS = [
    ['.stage-section.about', '--about-scale', function (vw) { return (vw - 32) / 900; }],
    ['.stage-section.experience', '--k', function (vw) { return (vw - 32) / 860; }],
    ['.stage-section.marquee', '--stage-scale', function (vw) { return vw / 820; }],
    ['.stage-section.work', '--stage-scale', function (vw) { return Math.min(.8, (vw - 64) / 315); }]
  ];
  /* tablets: Work has no fit of its own (it uses the page --stage-scale = hero scale); same floor as data-tablet-w above:
     the 2 x 2 card grid (750 stage px) + margin fills the width, never above .8 (the 1280 x 900 hero scale) */
  function tabletVars() {
    var el = document.querySelector('.stage-section.work');
    if (!el) return;
    if (!TABLET.mq.matches) { if (!MOBILE.mq.matches) el.style.removeProperty('--stage-scale'); return; }   // phones keep phoneVars' value (iOS WebKit drops the CSS one)
    var base = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--stage-scale')) || 1;
    el.style.setProperty('--stage-scale', Math.max(base, Math.min(.8, (document.documentElement.clientWidth - 64) / 800)).toFixed(5));
  }
  function phoneVars() {
    var on = MOBILE.mq.matches, vw = window.innerWidth;
    PHONE_VARS.forEach(function (d) {
      var el = document.querySelector(d[0]);
      if (!el) return;
      if (on) el.style.setProperty(d[1], d[2](vw).toFixed(5)); else el.style.removeProperty(d[1]);
    });
  }
  var fitBase = fitAll;
  fitAll = function () { fitBase(); phoneVars(); tabletVars(); };   // tablet after phone: phoneVars clears Work's var off-phone
  FIT.refit = fitAll;
  fitAll();
  window.addEventListener('resize', fitAll);
  /* phones: the theme / language combo leaves .sidebar-right for body, so it can be fixed to the real screen bottom (mobile.css) */
  var combo = document.querySelector('.sidebar-right > .pref-combo'), comboHome = combo && combo.parentNode;
  function placeCombo() {
    if (!combo) return;
    var want = MOBILE.mq.matches ? document.body : comboHome;
    if (combo.parentNode !== want) want.appendChild(combo);
  }
  placeCombo();
  if (MOBILE.mq.addEventListener) MOBILE.mq.addEventListener('change', placeCombo);
  if (MOBILE.mq.addEventListener) MOBILE.mq.addEventListener('change', fitAll);
  if (TABLET.mq.addEventListener) TABLET.mq.addEventListener('change', fitAll);
  if (window.ResizeObserver) {
    var ro = new ResizeObserver(fitAll);
    for (var i = 0; i < fits.length; i++) ro.observe(fits[i].dataset.fit === 'contain' ? fits[i] : fits[i].parentElement);
  }
})();
