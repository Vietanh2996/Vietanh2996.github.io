/* Dotted page canvas of the home page: dots light up and get dragged along near the pointer, a click on empty canvas sends a ring
   wave outwards, and the grid pops in from the centre on load. Own Canvas 2D code; look and motion follow React Bits "Dot Grid"
   (https://reactbits.dev/backgrounds/dot-grid), no dependency.
   Touch: a swipe lights up and drags the dots under the finger (also while the page scrolls), a tap on empty canvas sends the ring.
   Off with reduced motion: the <head> script sets html.dots-on otherwise. Without it the tiled dot image stays
   (body::before in css/pages/thumb.css; phones: .dot-pin::before in css/base/mobile.css).
   On phones the canvas overflows a 0x0 box (Safari's address bar, see mobile.css): always measure the canvas, never the host.
   Must stay true:
   - Nothing runs while the grid is at rest: the loop stops itself (isAtRest); only the pointer, a resize or a theme switch wakes it.
   - Resting dots are painted as runs of a one-cell pattern; only dots that move or glow are drawn one by one.
   - Only empty canvas reacts. Over a card, image, button or an open spotlight the pointer counts as gone.
   Colours: --canvas-dot / --canvas-dot-active (hex, css/pages/thumb.css + css/base/theme.css). Spacing: --canvas-tile-size x --stage-scale. */
(function () {
  'use strict';
  var root = document.documentElement, host = document.querySelector('.dot-grid');
  if (!host || !root.classList.contains('dots-on')) return;
  var canvas = host.querySelector('canvas'), ctx = canvas.getContext('2d');
  if (!ctx) { root.classList.remove('dots-on'); return; }

  var DOTS = {
    size: 2,          // dot diameter, px at stage scale 1 (same as the tile image)
    reach: 200,       // how far around the pointer dots react, px
    drag: 650,        // strongest pull of a fast pointer, px/s²
    bounce: .25,      // 0 = settles without overshoot, 1 = keeps swinging
    settle: .6,       // seconds to come back
    waveReach: 680,   // how far a click wave travels, px
    waveSpeed: 650,   // px/s
    wavePush: .45,    // how far the wave pushes a dot, in cells
    waveBand: 2.6,    // thickness of the ring, in cells (wider = softer)
    swell: .4,        // extra radius at full energy
    stretch: .012,    // half length of the motion streak per px/s
    glow: .2          // halo opacity at full energy
  };
  /* a finger covers what it touches and a swipe lasts a blink, so touch is a little stronger than the mouse, and the light stays a
     moment after the finger is gone (.95 / 2.2 was too much, user 2026-12-27). light = brightness around the pointer, pull = x drag, fade = seconds to go dark */
  var MOUSE = { light: .4, pull: 1, fade: .2 }, TOUCH = { light: .5, pull: 1.3, fade: .45 }, feel = MOUSE;
  var RATIO = 1 - .85 * DOTS.bounce, OMEGA = 4 / (RATIO * DOTS.settle), STIFF = OMEGA * OMEGA, DAMP = 2 * RATIO * OMEGA, SHADES = 24;

  var reach = DOTS.reach, waveReach = DOTS.waveReach;   // smaller on phones, see measure()
  var above = 0;   // px of the canvas above the top of the screen (phones, --over in mobile.css)
  var dpr = 1, width = 0, height = 0, size = 2, cell = 18, cols = 0, rows = 0, count = 0;
  var ox, oy, vx, vy;                 // per dot: offset from its lattice point, velocity
  var restFill = null, shades = [];
  var pointer = { x: 0, y: 0, vx: 0, vy: 0, time: 0, on: false, presence: 0, inner: 0 };
  var waves = [], intro = 'waiting';  // 'waiting' | start time | 'done'
  var raf = 0, last = 0;

  function clamp01(t) { return Math.min(1, Math.max(0, t)); }
  function ease(t) { t = clamp01(t); return t * t * t * (t * (t * 6 - 15) + 10); }
  function pop(t) { return 1 + (t - 1) * (t - 1) * (2.9 * (t - 1) + 1.9); }   // 0 -> 1 with a small overshoot
  function rgb(hex) { hex = hex.trim().slice(1); if (hex.length === 3) hex = hex.replace(/./g, '$&$&'); return [0, 2, 4].map(function (i) { return parseInt(hex.slice(i, i + 2), 16) || 0; }); }

  function readColors() {
    var css = getComputedStyle(root), base = rgb(css.getPropertyValue('--canvas-dot')), active = rgb(css.getPropertyValue('--canvas-dot-active'));
    shades = [];
    for (var s = 0; s <= SHADES; s++) shades.push('rgb(' + base.map(function (c, i) { return Math.round(c + (active[i] - c) * s / SHADES); }).join(',') + ')');
    var px = Math.round(cell * dpr), tile = document.createElement('canvas'), t = tile.getContext('2d');
    tile.width = tile.height = px;
    t.fillStyle = shades[0];
    t.beginPath(); t.arc(px / 2, px / 2, size * dpr / 2, 0, Math.PI * 2); t.fill();
    restFill = ctx.createPattern(tile, 'repeat');
    restFill.setTransform(new DOMMatrix().scale(1 / dpr));
  }

  function measure() {
    var css = getComputedStyle(root), scale = parseFloat(css.getPropertyValue('--stage-scale')) || 1;
    width = canvas.clientWidth; height = canvas.clientHeight; above = -canvas.offsetTop;
    reach = width < 768 ? 170 : DOTS.reach; waveReach = width < 768 ? 420 : DOTS.waveReach;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    size = Math.max(1.5, DOTS.size * scale);
    cell = Math.max(8, Math.round((parseFloat(css.getPropertyValue('--canvas-tile-size')) || 18) * scale * dpr) / dpr);   // whole device pixels, so the pattern never drifts
    host.style.setProperty('--cell', cell + 'px');   // the tile image behind Safari's bars lines up with these dots (mobile.css)
    canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
    cols = Math.ceil(width / cell); rows = Math.ceil(height / cell); count = cols * rows;
    ox = new Float32Array(count); oy = new Float32Array(count); vx = new Float32Array(count); vy = new Float32Array(count);
    readColors();
  }

  function step(dt) {
    var speed = Math.hypot(pointer.vx, pointer.vy), pull = pointer.on && speed > 1 ? DOTS.drag * feel.pull * Math.tanh(speed / 900) : 0;
    var parts = Math.max(1, Math.ceil(dt * 120)), h = dt / parts;
    for (var i = 0; i < count; i++) {
      var ax = 0, ay = 0;
      if (pull) {
        var dx = (i % cols + .5) * cell + ox[i] - pointer.x, dy = (Math.floor(i / cols) + .5) * cell + oy[i] - pointer.y;
        var d = Math.hypot(dx, dy) || 1;
        if (d < reach + pointer.inner) {   // along the pointer's motion, plus a little away from it
          var w = ease(1 - (d - pointer.inner) / reach) * pull;
          ax = w * (pointer.vx / speed + dx / d * .6);
          ay = w * (pointer.vy / speed + dy / d * .6);
        }
      }
      if (!ax && !ay && !ox[i] && !oy[i] && !vx[i] && !vy[i]) continue;
      for (var n = 0; n < parts; n++) {
        vx[i] += (ax - STIFF * ox[i] - DAMP * vx[i]) * h;
        vy[i] += (ay - STIFF * oy[i] - DAMP * vy[i]) * h;
        ox[i] += vx[i] * h;
        oy[i] += vy[i] * h;
      }
      // snap to rest: the dot goes back to the cheap pattern and the loop can stop
      if (Math.abs(ox[i]) + Math.abs(oy[i]) < .03 && Math.abs(vx[i]) + Math.abs(vy[i]) < .8) ox[i] = oy[i] = vx[i] = vy[i] = 0;
    }
    var fade = Math.exp(-dt / .08), goal = pointer.on ? 1 : 0;
    pointer.vx *= fade; pointer.vy *= fade;
    pointer.presence += (goal - pointer.presence) * (1 - Math.exp(-dt / (pointer.on && feel === TOUCH ? .08 : feel.fade)));
    if (Math.abs(goal - pointer.presence) < .005) pointer.presence = goal;
  }

  function draw(now) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.lineCap = 'round';
    var far = Math.hypot(width, height) / 2, band = cell * DOTS.waveBand;
    var introFront = intro === 'done' ? Infinity : intro === 'waiting' ? 0 : (now - intro) / 1000 * far * 1.25;
    if (introFront > far + cell * 5) intro = 'done';
    waves = waves.filter(function (w) { return (now - w.start) / 1000 * DOTS.waveSpeed <= waveReach + band * 3; });
    var fronts = waves.map(function (w) {
      var front = (now - w.start) / 1000 * DOTS.waveSpeed;
      return { x: w.x, y: w.y, front: front, push: ease(1 - front / waveReach) * DOTS.wavePush * cell };
    });
    for (var row = 0; row < rows; row++) {
      var restY = (row + .5) * cell, run = -1;
      for (var col = 0; col <= cols; col++) {
        var i = row * cols + col, restX = (col + .5) * cell, scale = 1, glow = 0, x, y, mx, my, moved, rest = false, skip = col === cols;
        if (!skip && intro !== 'done') {
          var appear = clamp01((introFront - Math.hypot(restX - width / 2, restY - height / 2)) / (cell * 4));
          if (appear === 0) skip = true;
          else if (appear < 1) { scale = pop(appear); glow = Math.sin(appear * Math.PI) * .6; }
        }
        if (!skip) {
          x = restX + ox[i]; y = restY + oy[i]; mx = vx[i]; my = vy[i];
          for (var f = 0; f < fronts.length; f++) {
            var F = fronts[f], dx = restX - F.x, dy = restY - F.y, d = Math.hypot(dx, dy) || 1, u = (d - F.front) / band;
            if (Math.abs(u) > 2.5) continue;
            var push = F.push * Math.exp(-u * u), rate = push * 2 * u * DOTS.waveSpeed / band;   // rate = time derivative of push
            x += dx / d * push; y += dy / d * push;
            mx += dx / d * rate; my += dy / d * rate;
          }
          var speed = Math.hypot(mx, my);
          moved = Math.hypot(x - restX, y - restY);
          glow = Math.max(glow, Math.min(1, speed / 380 * .85 + moved / (cell * 2.2) * .35));
          if (pointer.presence) glow = Math.max(glow, ease(1 - (Math.hypot(x - pointer.x, y - pointer.y) - pointer.inner) / reach) * feel.light * pointer.presence);
          rest = glow < .01 && scale === 1 && moved < .05;
        }
        if (rest) { if (run < 0) run = col; continue; }
        if (run >= 0) { ctx.fillStyle = restFill; ctx.fillRect(run * cell, row * cell, (col - run) * cell, cell); run = -1; }
        if (skip) continue;
        // one dot = a round-capped stroke: a point when slow, a streak along its motion when fast
        var half = Math.max(.01, Math.min(size * 2, speed * DOTS.stretch));
        var hx = speed > .001 ? mx / speed * half : half, hy = speed > .001 ? my / speed * half : 0;
        var thick = size * scale * (1 + DOTS.swell * glow);
        ctx.strokeStyle = shades[Math.round(Math.min(1, glow * 1.2) * SHADES)];
        ctx.lineWidth = thick;
        ctx.beginPath(); ctx.moveTo(x - hx, y - hy); ctx.lineTo(x + hx, y + hy); ctx.stroke();
        if (glow > .05) { ctx.globalAlpha = DOTS.glow * glow; ctx.lineWidth = thick * 2.4; ctx.stroke(); ctx.globalAlpha = 1; }
      }
    }
  }

  function isAtRest() {
    return intro === 'done' && !waves.length && pointer.presence === (pointer.on ? 1 : 0) &&
      Math.abs(pointer.vx) + Math.abs(pointer.vy) < 1 && !ox.some(Boolean) && !oy.some(Boolean);
  }
  function frame(now) {
    raf = 0;
    if (!canvas.clientWidth) return;   // hidden: the resize observer wakes it again
    if (Math.min(window.devicePixelRatio || 1, 2) !== dpr) measure();   // other monitor, browser zoom
    if (intro === 'waiting') intro = now;
    step(Math.min(.05, Math.max(0, now - last) / 1000));
    last = now;
    draw(now);
    if (!isAtRest()) raf = requestAnimationFrame(frame);
  }
  function wake() {
    if (raf) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  /* is something painted (or clickable) between the pointer and the dots? */
  function isCovered(el) {
    for (; el && el !== document.body && el !== root; el = el.parentElement) {
      if (el.matches('button, a, input, textarea, select, iframe, video, img, dialog')) return true;
      var css = getComputedStyle(el);
      if (css.backgroundImage !== 'none' || !/^(transparent|rgba\(.*, 0\))$/.test(css.backgroundColor)) return true;
    }
    return false;
  }
  var seen = null, seenCovered = true;
  function onCanvas(e) {
    if (document.body.classList.contains('is-spotlight') || !(e.target instanceof Element)) return false;
    if (e.target !== seen) { seen = e.target; seenCovered = isCovered(seen); }
    return !seenCovered;
  }
  function leave() {
    if (!pointer.on) return;
    pointer.on = false; pointer.vx = pointer.vy = 0;
    wake();
  }
  // the grid stands still on screen, starting `above` px over its top: client coordinates -> grid coordinates
  function moveTo(x, y, time) {
    y += above;
    if (pointer.on) {
      var s = Math.max(4, time - pointer.time) / 1000;
      pointer.vx += ((x - pointer.x) / s - pointer.vx) * .6;
      pointer.vy += ((y - pointer.y) / s - pointer.vy) * .6;
    }
    pointer.x = x; pointer.y = y; pointer.time = time; pointer.on = true;
    wake();
  }
  function ring(x, y) {
    waves.push({ x: x, y: y + above, start: performance.now() });
    if (waves.length > 6) waves.shift();
    wake();
  }
  window.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    pointer.inner = 0; feel = MOUSE;
    if (onCanvas(e)) moveTo(e.clientX, e.clientY, e.timeStamp); else leave();
  }, { passive: true });
  window.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'touch' && onCanvas(e)) ring(e.clientX, e.clientY); }, { passive: true });
  /* touch events, not pointer events: those stop (pointercancel) as soon as the browser starts scrolling. A swipe counts wherever it starts,
     a tap has to land on empty canvas. Passive: never holds the scroll back.
     The finger is on a card: the dots under it are hidden, so the lit area grows until it comes out at the card's nearest edge (pointer.inner) */
  var tap = null, card = null;
  function outerCard(el) {   // the outermost thing painted over the dots, up to the section
    var found = null;
    for (; el && el !== document.body && el !== root && !/^(MAIN|SECTION)$/.test(el.tagName); el = el.parentElement) {
      var css = getComputedStyle(el);
      if (el.matches('img, video, iframe') || css.backgroundImage !== 'none' || !/^(transparent|rgba\(.*, 0\))$/.test(css.backgroundColor)) found = el;
    }
    return found;
  }
  function pictureAt(el, x, y) {   // cards that let touches through (hero, Experience photos): found by position, the largest one under the finger
    var sec = el.closest('section'), best = null, area = 3600;
    if (sec) [].forEach.call(sec.querySelectorAll('img, video'), function (m) {
      var r = m.getBoundingClientRect();
      if (x < r.left || x > r.right || y < r.top || y > r.bottom || r.width * r.height <= area) return;
      if (m.checkVisibility && !m.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return;
      best = m; area = r.width * r.height;
    });
    return best;
  }
  function toEdge(x, y) {
    if (!card) return 0;
    var r = card.getBoundingClientRect(), w = window.innerWidth, h = window.innerHeight, room = 20, d = Infinity;   // only edges with some canvas on screen behind them
    if (x < r.left || x > r.right || y < r.top || y > r.bottom) return 0;
    if (r.left > room) d = Math.min(d, x - r.left);
    if (r.right < w - room) d = Math.min(d, r.right - x);
    if (r.top > room) d = Math.min(d, y - r.top);
    if (r.bottom < h - room) d = Math.min(d, r.bottom - y);
    return d === Infinity ? 0 : Math.min(d, 260);
  }
  /* The rest of a touch goes to the element it started on, even after that element is gone from the page, and then it no longer reaches window
     (the Experience quote is rewritten while you swipe over it): so listen on that element.
     While the page scrolls from a swipe the light stays at the finger's last spot and the scroll itself drags the dots. That covers the glide after
     the finger is gone, and swipes iOS turns into scrolling without telling the page where the finger is. */
  var held = null, lastTouch = 0, lastScroll = 0, lastY = window.scrollY, idle = 0;
  function blocked() { return !!document.querySelector('body.is-spotlight, dialog[open]'); }
  function touchAt(t, time) {
    feel = TOUCH;
    pointer.inner = toEdge(t.clientX, t.clientY);
    moveTo(t.clientX, t.clientY, time);
    lastTouch = performance.now();
  }
  function onMove(e) {
    var t = e.touches[0];
    if (tap && Math.hypot(t.clientX - tap.x, t.clientY - tap.y) > 10) tap = null;
    if (e.touches.length > 1 || blocked()) return leave();
    touchAt(t, e.timeStamp);
  }
  function onEnd(e) {
    if (e.touches.length) return;
    if (e.type === 'touchend' && tap && e.timeStamp - tap.time < 400) ring(tap.x, tap.y);
    tap = null; release();
    lastTouch = performance.now();
    if (lastTouch - lastScroll > 100) leave();   // still gliding: the scroll handler turns the light off
  }
  function release() {
    if (!held) return;
    held.removeEventListener('touchmove', onMove); held.removeEventListener('touchend', onEnd); held.removeEventListener('touchcancel', onEnd);
    held = null;
  }
  window.addEventListener('touchstart', function (e) {
    var t = e.touches[0];
    if (e.touches.length > 1 || !(e.target instanceof Element)) { tap = null; return; }
    release();
    held = e.target;
    held.addEventListener('touchmove', onMove, { passive: true }); held.addEventListener('touchend', onEnd, { passive: true }); held.addEventListener('touchcancel', onEnd, { passive: true });
    card = outerCard(held) || pictureAt(held, t.clientX, t.clientY);
    tap = onCanvas(e) ? { x: t.clientX, y: t.clientY, time: e.timeStamp } : null;
    pointer.on = false; pointer.vx = pointer.vy = 0;   // a new spot, not a jump from the last one
    if (!blocked()) touchAt(t, e.timeStamp);
  }, { passive: true, capture: true });
  window.addEventListener('scroll', function () {
    var now = performance.now(), y = window.scrollY, dy = lastY - y, s = Math.max(8, now - lastScroll) / 1000, fresh = now - lastScroll > 200;
    lastY = y; lastScroll = now;
    if (feel !== TOUCH || !lastTouch || (!held && now - lastTouch > 3000) || blocked()) return;   // only scrolling that came from a finger
    if (!held) lastTouch = now;
    if (!pointer.on) { pointer.on = true; pointer.time = now; }
    if (!fresh && now - pointer.time > 40) pointer.vy += (Math.max(-2500, Math.min(2500, dy / s)) - pointer.vy) * .5;   // no touchmove lately: the scroll speed stands in
    wake();
    clearTimeout(idle);
    idle = setTimeout(function () { if (!held) leave(); }, 120);
  }, { passive: true });
  window.addEventListener('pointerout', function (e) { if (!e.relatedTarget && e.pointerType !== 'touch') leave(); }, { passive: true });
  window.addEventListener('blur', leave);

  measure();
  new ResizeObserver(function () {
    if (!canvas.clientWidth || (canvas.clientWidth === width && canvas.clientHeight === height)) return;
    measure();
    draw(performance.now());   // resizing clears the canvas: repaint before this frame is shown
    wake();
  }).observe(canvas);
  new MutationObserver(function () { readColors(); wake(); }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  wake();
})();
