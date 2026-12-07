/* Testimonial deck (css/pages/testimonial.css): the cards sit on one spot, --pos = place in the deck (0 = top).
   Swipe past a threshold: the top card is thrown off that side. Right to left = next card, left to right = previous card;
   both look the same, mirrored: the card that comes next rises from the peek spot under the top card while it is pulled away.
   Going back, the previous card is put in the peek spot (.is-prev) while the usual next card hides (.tm-slides.is-backward).
   Vertical swipes still scroll the page (touch-action: pan-y on the cards). Arrow keys on the focused panel: next / previous.
   While dragging, --prog on .tm-slides (0..1 = how far the top card is pulled away) brings the next card up (see the CSS).
   Each time the deck comes into view: the top card nudges twice (.is-hint) to show it can be swiped.
   Progress: one .tm-seg button per card under the deck (.tm-segs); click = go to that card. Autoplay: the current segment
   fills in 8s (CSS), its animationend = next card. .is-auto / .is-run on the panel (run = on screen). No autoplay with reduced motion.
   Name / company links: their data-chat text is typed in a chat on the visitor cursor (js/pages/visitor-chat.js). */
(function () {
  'use strict';
  var root = document.querySelector('.testimonial');
  if (!root) return;
  var fit = root.querySelector('.tm-fit');
  var deck = root.querySelector('.tm-slides');
  var slides = Array.prototype.slice.call(root.querySelectorAll('.tm-slide'));
  var n = slides.length, top = 0;

  function place() {
    slides.forEach(function (el, k) {
      var pos = (k - top + n) % n;
      el.style.setProperty('--pos', pos);
      el.classList.toggle('is-active', pos === 0);
      if (pos === 1 && !el.classList.contains('is-next') && !root.querySelector('.tm-slides.is-init')) {
        el.classList.add('is-arrive');
        clearTimeout(el._arriveT);
        el._arriveT = setTimeout(function () { el.classList.remove('is-arrive'); }, 1200);
      }
      el.classList.toggle('is-next', pos === 1);
      el.classList.toggle('is-back', pos > 1);
      el.setAttribute('aria-hidden', pos === 0 ? 'false' : 'true');
      el.inert = pos !== 0;
      if (pos !== 0) fold(el, false);   // a long quote folds back once its card leaves the top
    });
    fitH();
    if (typeof segs !== 'undefined') segs.forEach(function (b, k) {
      b.classList.toggle('is-done', k < top);
      b.classList.toggle('is-on', k === top);
      b.setAttribute('aria-current', k === top ? 'true' : 'false');
    });
  }
  /* long quote: "Read more" / "Show less" (.tm-more). Opening sets --tm-full to the quote's full height so max-height animates. */
  function fold(el, open) {
    var b = el.querySelector('.tm-more'); if (!b) return;
    var q = el.querySelector('.tm-quote');
    if (open) q.style.setProperty('--tm-full', q.scrollHeight + 'px'); else q.style.removeProperty('--tm-full');
    el.classList.toggle('is-open', open);
    b.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  root.addEventListener('click', function (e) {
    var b = e.target.closest('.tm-more'); if (!b) return;
    var el = b.closest('.tm-slide'); fold(el, !el.classList.contains('is-open'));
  });
  // language switch while open: the text length changes, re-measure
  document.addEventListener('langchange', function () { slides.forEach(function (el) { if (el.classList.contains('is-open')) fold(el, true); }); });
  /* mobile (css/base/mobile.css): the deck is as tall as the top card, not the longest one. Natural height = its two blocks
     (.tm-body, .tm-meta) + padding + border; the grid row eases to it (--tm-h on .tm-slides.has-h). */
  var mq = matchMedia('(max-width: 767px)');
  function fitH() {
    if (!mq.matches) { deck.classList.remove('has-h'); deck.style.removeProperty('--tm-h'); return; }
    var el = slides[top], cs = getComputedStyle(el), h = 0;
    Array.prototype.forEach.call(el.children, function (c) { h += c.offsetHeight; });
    h += parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth);
    deck.style.setProperty('--tm-h', Math.ceil(h) + 'px');
    deck.classList.add('has-h');
  }
  mq.addEventListener('change', fitH);
  addEventListener('resize', fitH);
  document.addEventListener('langchange', fitH);
  slides.forEach(function (el) { Array.prototype.forEach.call(el.querySelectorAll('img'), function (im) { im.addEventListener('load', fitH); }); });
  function go(d) { top = (top + d + n) % n; place(); }

  var panel = root.querySelector('.tm-panel');
  panel.addEventListener('keydown', function (e) {
    if (n < 2) return;
    if (e.key === 'ArrowRight') { go(1); e.preventDefault(); }
    else if (e.key === 'ArrowLeft') { go(-1); e.preventDefault(); }
  });

  /* drag / swipe. Pointer px are screen px, the card lives inside the zoomed panel, so divide by the stage scale. */
  var drag = null;
  function scale() { return parseFloat(getComputedStyle(fit).getPropertyValue('--stage-scale')) || 1; }
  function setDx(el, dx) {
    el.style.setProperty('--dx', dx + 'px');
    el.style.setProperty('--rot', (dx * .012) + 'deg');
  }
  root.addEventListener('pointerdown', function (e) {
    var el = e.target.closest('.tm-slide.is-active');
    if (!el || n < 2 || e.button > 0 || e.target.closest('a, button')) return;
    el.classList.remove('is-hint');
    drag = { el: el, x: e.clientX, y: e.clientY, id: e.pointerId, s: scale(), dx: 0, on: false };
  });
  root.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    var mx = e.clientX - drag.x, my = e.clientY - drag.y;
    if (!drag.on) {
      if (Math.abs(mx) < 6) return;
      if (Math.abs(my) > Math.abs(mx)) { drag = null; return; }   // vertical: leave it to the page scroll
      drag.on = true; drag.el.classList.add('is-drag'); deck.classList.add('is-dragging');
      try { drag.el.setPointerCapture(drag.id); } catch (err) {}
    }
    drag.dx = mx / drag.s;
    setDx(drag.el, drag.dx);
    backward(drag.dx > 0);
    deck.style.setProperty('--prog', Math.min(1, Math.abs(drag.dx) / (drag.el.offsetWidth * .5)).toFixed(3));
  });
  function end(e) {
    if (!drag || e.pointerId !== drag.id) return;
    var d = drag; drag = null;
    if (!d.on) return;
    d.el.classList.remove('is-drag');
    var w = d.el.offsetWidth;
    if (Math.abs(d.dx) > Math.min(160, w * .2)) {
      var dir = d.dx > 0 ? -1 : 1;
      // throw it off its side, then it slides into the back of the deck
      setDx(d.el, Math.sign(d.dx) * w * 1.1);
      d.el.classList.add('is-throw');
      setTimeout(function () {
        // going back, the thrown card becomes the peek card: park it there unseen, then .is-arrive fades it in
        d.el.style.transition = 'none';
        d.el.style.removeProperty('--dx'); d.el.style.removeProperty('--rot');
        void d.el.offsetWidth; d.el.style.removeProperty('transition');
        d.el.classList.remove('is-throw');
      }, 320);
      // the pulled-up card becomes the top one. --prog drops to 0 without easing (.is-snap), so the new next card does not
      // flash in at full: it slides down from behind the top card into its peek spot on its own (CSS .is-next transition)
      deck.classList.add('is-snap');
      deck.classList.remove('is-dragging');
      deck.style.setProperty('--prog', 0);
      backward(false, true);
      go(dir);
      requestAnimationFrame(function () { requestAnimationFrame(function () { deck.classList.remove('is-snap'); }); });
    } else {
      deck.classList.remove('is-dragging');
      deck.style.setProperty('--prog', 0);   // eases back with the card
      d.el.style.removeProperty('--dx'); d.el.style.removeProperty('--rot');
      clearTimeout(backT); backT = setTimeout(function () { if (!drag) backward(false, true); }, 450);   // after it sinks back
    }
  }
  /* backward drag: the previous card takes the peek spot. Turned off right away (now) after a throw or when the drag turns left
     past the start; after a cancelled drag only once the card has sunk back (timer above). */
  var backT = 0;
  function backward(on, now) {
    var prev = slides[(top - 1 + n) % n];
    if (on) { clearTimeout(backT); deck.classList.add('is-backward'); slides.forEach(function (el) { el.classList.toggle('is-prev', el === prev); }); return; }
    if (!now && !deck.classList.contains('is-backward')) return;
    deck.classList.remove('is-backward');
    slides.forEach(function (el) { el.classList.remove('is-prev'); });
  }
  root.addEventListener('pointerup', end);
  root.addEventListener('pointercancel', end);
  // a drag that moved is not a click (in case a link goes inside a card)
  root.addEventListener('click', function (e) { if (e.target.closest('.tm-slide.is-drag')) e.preventDefault(); }, true);

  /* swipe hint: each time the deck comes (back) into view, the top card does a soft double nudge.
     Leaving the section re-arms it, so coming back reminds again. */
  if (n > 1 && 'IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    var armed = true, hintT = 0;
    new IntersectionObserver(function (es) {
      var e = es[0];
      if (!e.isIntersecting) { armed = true; clearTimeout(hintT); return; }
      if (!armed || e.intersectionRatio < .6) return;
      armed = false;
      hintT = setTimeout(function () {
        if (drag) return;
        var el = slides[top];
        el.classList.remove('is-hint'); void el.offsetWidth;
        el.classList.add('is-hint');
        el.addEventListener('animationend', function () { el.classList.remove('is-hint'); }, { once: true });
      }, 500);
    }, { threshold: [0, .6] }).observe(deck);
  }

  /* cursor chat on the names / companies: data-chat, handled by js/pages/visitor-chat.js */

  /* progress segments + autoplay */
  var segs = [];
  if (n > 1) {
    var segWrap = document.createElement('div');
    segWrap.className = 'tm-segs';
    slides.forEach(function (el, k) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'tm-seg'; b.setAttribute('aria-label', 'Testimonial ' + (k + 1) + ' of ' + n);
      b.innerHTML = '<i></i>';
      b.addEventListener('click', function () { top = k; place(); });
      segWrap.appendChild(b); segs.push(b);
    });
    deck.after(segWrap);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      panel.classList.add('is-auto');
      segWrap.addEventListener('animationend', function (e) {
        if (e.animationName !== 'tm-seg' || drag || !e.target.closest('.tm-seg.is-on')) return;
        go(1);
      });
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (es) { panel.classList.toggle('is-run', es[0].intersectionRatio >= .5); }, { threshold: [0, .5] }).observe(deck);
      } else panel.classList.add('is-run');
    }
  }

  deck.classList.add('is-init');
  place();
  requestAnimationFrame(function () { requestAnimationFrame(function () { deck.classList.remove('is-init'); }); });
})();
