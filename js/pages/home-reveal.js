/* Home, from the Design section down: blocks come in when they scroll into view, blurred and slightly low, drifting up into focus. Once each.
   Same motion as the case pages (js/base/case-reveal.js), but with a fixed list: Home blocks are positioned / scaled stages, so they can't be found
   automatically. The hero, About and Experience keep their own entrances. A block waits for its images, so nothing pops in.
   Hidden state: .is-unseen (css/pages/thumb.css). Off with reduced motion. */
(function () {
  'use strict';
  if (!('animate' in Element.prototype) || !('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var RISE = 28, BLUR = 12, MS = 1000, EASE = 'cubic-bezier(.22, 1, .36, 1)', STAGGER = 80, STAGGER_MAX = 480, IMG_WAIT = 1500;
  /* the Work folders are drawn in #work-sp, the .work-card links on top are only hit areas (and what the spotlight measures: never moved) */
  var units = [].slice.call(document.querySelectorAll(
    '.marquee .m-viewport, #work-sp > .work-comp, #work-stage .wf-in, .eng-bridge > :not(.eng-stk), .eng-card, .pg-head, .pg-card, .tm-panel, .tm-logos'));
  units.forEach(function (el) { el.classList.add('is-unseen'); });

  function ready(el) {
    var waits = [].map.call(el.querySelectorAll('img'), function (i) { return i.decode ? i.decode().catch(function () {}) : null; });
    if (!waits.length) return Promise.resolve();
    return Promise.race([Promise.all(waits), new Promise(function (r) { setTimeout(r, IMG_WAIT); })]);
  }
  function play(el, delay) {
    var from = { opacity: 0, filter: 'blur(' + BLUR + 'px)' }, to = { filter: 'blur(0px)' };
    if (getComputedStyle(el).translate === 'none') { from.translate = '0 ' + RISE + 'px'; to.translate = '0 0'; }
    else { from.transform = 'translateY(' + RISE + 'px)'; to.transform = 'none'; }   // Playground cards already use translate for their scattered spots
    el.classList.remove('is-unseen');
    el.animate([from, to], { duration: MS, delay: delay, easing: EASE, fill: 'backwards' });
  }
  var io = new IntersectionObserver(function (entries) {
    var now = [];
    entries.forEach(function (e) {
      if (e.isIntersecting && (e.intersectionRatio >= .15 || e.intersectionRect.height >= 120)) now.push(e);
      else if (!e.isIntersecting && e.boundingClientRect.bottom < 0) e.target.classList.remove('is-unseen');   // page opened scrolled down: already passed
      else return;
      io.unobserve(e.target);
    });
    now.sort(function (a, b) { return a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left; });
    now.forEach(function (e, i) { ready(e.target).then(function () { play(e.target, Math.min(i * STAGGER, STAGGER_MAX)); }); });
  }, { rootMargin: '0px 0px -6% 0px', threshold: [0, .05, .1, .15] });
  units.forEach(function (el) { io.observe(el); });
})();
