/* Case pages: texts and figures come in when they scroll into view: blurred and slightly low, drifting up into focus. Once each.
   Units are found automatically: plain layout wrappers are opened up, everything else (a paragraph, a list, an image, a figure, a card, a
   table) moves as one piece. Force one with data-reveal on the element (whole = one unit) or data-reveal="off" (never animated).
   Units arriving together play one after another (STAGGER), top to bottom, left to right. A unit waits for its images, so nothing pops in.
   Off with reduced motion and inside the zoom viewer iframe (?zoom=, js/base/case-zoom.js): the <head> script then doesn't set reveal-wait. */
(function () {
  'use strict';
  var root = document.documentElement;
  if (!root.classList.contains('reveal-wait')) return;
  var RISE = 28, BLUR = 12, MS = 1000, EASE = 'cubic-bezier(.22, 1, .36, 1)', STAGGER = 80, STAGGER_MAX = 480, IMG_WAIT = 1500;

  var LAYOUT = /^(DIV|SECTION|ARTICLE|HEADER|FOOTER)$/;
  function isWrapper(el) {
    if (!LAYOUT.test(el.tagName) || !el.children.length || el.matches('[data-reveal], [data-zoom], .case-zoom-wrap, .case-meta__item, .case-marquee, .case-sprite')) return false;
    for (var n = el.firstChild; n; n = n.nextSibling) if (n.nodeType === 3 && n.data.trim()) return false;
    var cs = getComputedStyle(el);
    if (cs.position !== 'static' && !el.matches('.case-s')) return false;
    if (cs.backgroundImage !== 'none' || !/^(transparent|rgba\(.*, 0\))$/.test(cs.backgroundColor) || cs.boxShadow !== 'none' || cs.filter !== 'none' || parseFloat(cs.borderTopWidth) || cs.overflowX !== 'visible') return false;
    return [].every.call(el.children, function (c) { return !/^(absolute|fixed)$/.test(getComputedStyle(c).position); });
  }
  var units = [];
  function collect(el) {
    if (el.getAttribute('data-reveal') === 'off' || !el.getClientRects().length && getComputedStyle(el).display !== 'contents') return;
    if (isWrapper(el)) [].forEach.call(el.children, collect); else units.push(el);
  }
  [].forEach.call(document.querySelectorAll('.case-main > *'), collect);
  units.forEach(function (el) { el.classList.add('is-unseen'); });
  root.classList.remove('reveal-wait');

  function ready(el) {
    var imgs = el.tagName === 'IMG' ? [el] : [].slice.call(el.querySelectorAll('img'));
    var waits = imgs.filter(function (i) { return !i.complete && i.loading !== 'lazy'; }).map(function (i) {
      return new Promise(function (r) { i.addEventListener('load', r); i.addEventListener('error', r); });
    });
    if (!waits.length) return Promise.resolve();
    return Promise.race([Promise.all(waits), new Promise(function (r) { setTimeout(r, IMG_WAIT); })]);
  }
  function play(el, delay) {
    var cs = getComputedStyle(el), own = cs.filter === 'none' ? '' : ' ' + cs.filter;   // keep the unit's own drop-shadow while the blur clears
    var from = { opacity: 0, filter: 'blur(' + BLUR + 'px)' + own }, to = { filter: 'blur(0px)' + own };
    if (cs.translate === 'none') { from.translate = '0 ' + RISE + 'px'; to.translate = '0 0'; }
    el.classList.remove('is-unseen');
    el.animate([from, to], { duration: MS, delay: delay, easing: EASE, fill: 'backwards' });
  }
  var io = new IntersectionObserver(function (entries) {
    var now = [];
    entries.forEach(function (e) {
      if (e.isIntersecting && (e.intersectionRatio >= .15 || e.intersectionRect.height >= 120)) now.push(e);   // tall figures: wait until a good part shows
      else if (!e.isIntersecting && e.boundingClientRect.bottom < 0) e.target.classList.remove('is-unseen');   // page opened scrolled down: already passed
      else return;
      io.unobserve(e.target);
    });
    now.sort(function (a, b) { return a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left; });
    now.forEach(function (e, i) { ready(e.target).then(function () { play(e.target, Math.min(i * STAGGER, STAGGER_MAX)); }); });
  }, { rootMargin: '0px 0px -6% 0px', threshold: [0, .05, .1, .15] });
  units.forEach(function (el) { io.observe(el); });
  /* show everything still waiting, at once (js/base/case-summary.js jumps around the page) */
  window.CaseReveal = { flush: function () { io.disconnect(); units.forEach(function (el) { el.classList.remove('is-unseen'); }); } };
})();
