/* Phones: scroll down -> html.nav-fold (css/base/nav-fold.css: back, page name, Share and the summary button stay), scroll up or reach the top -> everything is back.
   NavFold.morph(els, change): runs change() (a class toggle) and animates each element from its old width / padding / margin to the new one;
   also used by js/base/case-summary.js for the bottom bar. */
(function () {
  'use strict';
  var root = document.documentElement, phone = matchMedia('(max-width: 767px)'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  var PROPS = ['width', 'paddingLeft', 'paddingRight', 'marginLeft', 'marginRight', 'opacity', 'filter'], DOWN = 16, UP = 10, TOP = 40;

  function box(el) {
    var cs = getComputedStyle(el), o = { minWidth: '0px' };
    PROPS.forEach(function (p) { o[p] = cs[p]; });
    if (el.matches('.sr-av')) o.scale = cs.scale === 'none' ? '1' : cs.scale;
    return o;
  }
  function morph(els, change) {
    els = [].slice.call(els);
    if (calm.matches || !phone.matches) return change();
    var from = els.map(box);
    els.forEach(function (el) { if (el._fold) { el._fold.cancel(); el._fold = null; } el.classList.remove('is-folding'); });
    change();
    var to = els.map(box);
    els.forEach(function (el, i) {
      var a = el._fold = el.animate([from[i], to[i]], { duration: 300, easing: 'cubic-bezier(.22, 1, .36, 1)' });
      el.classList.add('is-folding');
      a.onfinish = a.oncancel = function () { if (el._fold !== a) return; el._fold = null; el.classList.remove('is-folding'); };
    });
  }

  var PIECES = '.pill-left :is(.pl-file, .pl-page), .sidebar-right :is(.sr-avatar > .sr-av + .sr-av, .sr-ai), .case-dock .pref-combo';   // .pl-page stays, but its room changes
  var folded = false, last = scrollY, turn = last, quiet = performance.now() + 600;   // the browser may restore the old position right after load
  function fold(on) {
    if (on === folded) return;
    folded = on;
    morph(document.querySelectorAll(PIECES), function () { root.classList.toggle('nav-fold', on); });
  }
  function busy() {   // the page moves by itself, or something hangs from the chrome
    var pop = document.getElementById('share-pop');
    return performance.now() < quiet || root.matches('.sum-run, .sum-open') || (pop && !pop.hidden);
  }
  addEventListener('scroll', function () {
    if (!phone.matches) return;
    var y = Math.max(0, Math.min(scrollY, root.scrollHeight - innerHeight));   // iOS rubber band is not a direction
    if (busy()) { last = turn = y; return; }
    if (folded ? y > last : y < last) turn = y;   // turn = where the current direction started
    last = y;
    var want = y <= TOP ? false : !folded && y - turn > DOWN ? true : folded && turn - y > UP ? false : folded;
    if (want !== folded) { fold(want); turn = y; }
  }, { passive: true });
  document.addEventListener('langchange', function () { quiet = performance.now() + 400; });   // new text length shifts the page
  phone.addEventListener('change', function () { if (!phone.matches) fold(false); });
  window.NavFold = { morph: morph };
})();
