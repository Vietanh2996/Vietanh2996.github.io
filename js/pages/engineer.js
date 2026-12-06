/* Engineering bridge scene (css/pages/engineer.css). When at least 45% of the bridge is in view it plays once:
     right brain, creative stickers spring out of the brain centre (staggered)  -> HOLD ms
     creative stickers pull back and vanish                                     -> FLIP_AT ms after that the brain flips
     brain flips to the left half (label swaps)                                 -> LOGIC_AT ms after the flip
     logic stickers spring out and stay.
   Afterwards, hovering the brain / lead line swaps back to the design half, leaving swaps to engineering again (swap()).
   Leaving the section completely resets it, so it plays again on the next visit. Reduced motion: final state straight away.
   Stickers = assets/home/sticker/*.svg, drawn in Figma (VA - Portfolio, frame "Brain stickers") in the About icon style;
   they carry their own die-cut outline, hard shadow and stop-motion animation.
   Sticker spots: dx / dy = stage px from the brain centre (phones scale the spread with --k in mobile.css), r = tilt, s = width. */
(function () {
  'use strict';
  var sec = document.querySelector('.stage-section.eng');
  var bridge = sec && sec.querySelector('.eng-bridge');
  if (!bridge) return;

  var HOLD = 1700, FLIP_AT = 320, LOGIC_AT = 650, STAGGER = 70;
  var DIR = 'assets/home/sticker/';
  var RIGHT = [   // creative
    { f: 'palette',    dx: -330, dy: -60,  r: '-12deg', s: 104 },
    { f: 'sparkles',   dx: 330, dy: -60,  r: '10deg',  s: 84 },
    { f: 'paintbrush', dx: -560, dy: 90,  r: '14deg',  s: 92 },
    { f: 'rainbow',    dx: 560, dy: 90,  r: '-8deg',  s: 104 },
    { f: 'bulb',       dx: -470, dy: 250,  r: '8deg',   s: 88 },
    { f: 'pencil',     dx: 470, dy: 250,  r: '-14deg', s: 92 }
  ];
  var LEFT = [    // logic
    { f: 'laptop',  dx: -330, dy: -60,  r: '-8deg',  s: 104 },
    { f: 'gear',    dx: 330, dy: -60,  r: '12deg',  s: 88 },
    { f: 'ruler',   dx: -560, dy: 90,  r: '10deg',  s: 92 },
    { f: 'robot',   dx: 560, dy: 90,  r: '-10deg', s: 100 },
    { f: 'puzzle',  dx: -470, dy: 250,  r: '-12deg', s: 88 },
    { f: 'abacus',  dx: 470, dy: 250,  r: '8deg',   s: 92 }
  ];

  /* phone spots (px from the brain centre, same slot order for both halves): two rings around a 120px brain so stickers never touch */
  var PHONE = [[-95, -72], [95, -72], [-152, 0], [152, 0], [-120, 74], [120, 74]];

  var layer = document.createElement('div');
  layer.className = 'eng-stk';
  layer.setAttribute('aria-hidden', 'true');
  function add(list, side) {
    list.forEach(function (d, i) {
      var im = document.createElement('img');
      im.className = 'eng-st eng-st--' + side;
      im.src = DIR + d.f + '.svg?v=3'; im.alt = ''; im.width = d.s; im.height = Math.round(d.s * 122 / 116);
      im.loading = 'lazy'; im.decoding = 'async'; im.draggable = false;
      im.style.cssText = '--dx:' + d.dx + ';--dy:' + d.dy + ';--r:' + d.r + ';--s:' + d.s + ';--mx:' + PHONE[i][0] + ';--my:' + PHONE[i][1] + ';--d:' + (i * STAGGER) + 'ms';
      layer.appendChild(im);
    });
  }
  add(RIGHT, 'r'); add(LEFT, 'l');
  bridge.insertBefore(layer, bridge.firstChild);

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var timers = [], played = false, side = '';
  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
  function clear() { timers.forEach(clearTimeout); timers = []; }
  function set(cls, on) { sec.classList.toggle(cls, on); }
  function reset() {
    clear(); played = false; side = '';
    set('is-r-out', false); set('is-left', false); set('is-l-out', false);
  }
  /* swap to one half: the other half's stickers pull back, the brain flips, this half's stickers fly out */
  function swap(to) {
    if (side === to) return;
    side = to; clear();
    var left = to === 'l';
    if (reduced) { set('is-left', left); set('is-l-out', left); set('is-r-out', !left); return; }
    set(left ? 'is-r-out' : 'is-l-out', false);
    later(function () { set('is-left', left); }, FLIP_AT);
    later(function () { set(left ? 'is-l-out' : 'is-r-out', true); }, FLIP_AT + LOGIC_AT);
  }
  /* the sticker SVGs animate themselves (stop-motion CSS inside, like the About skill icons), but an <img> SVG loaded before it was
     ever painted can sit on its first frame (see about.js freshIcon). So the first time the scene plays, every sticker is re-created. */
  var fresh = false;
  function freshen() {
    if (fresh) return;
    fresh = true;
    [].forEach.call(sec.querySelectorAll('.eng-st, .eng-brain img'), function (im) { im.parentNode.replaceChild(im.cloneNode(false), im); });
  }
  function play() {
    if (played) return;
    played = true; freshen();
    if (reduced) { side = 'l'; set('is-left', true); set('is-l-out', true); return; }
    side = 'r'; set('is-r-out', true);
    later(function () { swap('l'); }, HOLD + RIGHT.length * STAGGER);
  }

  /* hover (mouse only) on the brain / label / lead line: back to the design half; leaving goes back to the engineering half.
     Leave is debounced so moving between those pieces does not flip twice. */
  if (window.matchMedia('(hover: hover)').matches) {
    var leaveT = 0;
    [].forEach.call(bridge.querySelectorAll('.eng-brain, .eng-half, .eng-title, .eng-sub'), function (el) {
      el.addEventListener('pointerenter', function () { clearTimeout(leaveT); if (played) swap('r'); });
      el.addEventListener('pointerleave', function () { clearTimeout(leaveT); leaveT = setTimeout(function () { if (played) swap('l'); }, 120); });
    });
  }

  /* touch screens (no hover): tapping the brain flips between the two halves */
  if (!window.matchMedia('(hover: hover)').matches) {
    var brain = bridge.querySelector('.eng-brain');
    if (brain) {
      brain.setAttribute('role', 'button'); brain.setAttribute('aria-label', 'Flip brain half'); brain.tabIndex = 0;
      brain.addEventListener('click', function () { if (!played) play(); else swap(side === 'l' ? 'r' : 'l'); });
    }
  }

  /* Vapo overview dialog: the card button opens it; the close button, Esc (native) or a click on the backdrop closes it */
  var dlg = document.getElementById('vapo-dialog'), opener = sec.querySelector('.eng-open');
  if (dlg && opener && dlg.showModal) {
    opener.addEventListener('click', function () { dlg.showModal(); });
    dlg.querySelector('.eng-dialog-x').addEventListener('click', function () { dlg.close(); });
    dlg.addEventListener('click', function (e) {   // a click outside the box lands on the <dialog> itself (the backdrop)
      if (e.target !== dlg) return;
      var r = dlg.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dlg.close();
    });
  }

  if (!('IntersectionObserver' in window)) { play(); return; }
  new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (e.intersectionRatio >= .45) play();
      else if (!e.isIntersecting) reset();
    });
  }, { threshold: [0, .45] }).observe(bridge);
})();
