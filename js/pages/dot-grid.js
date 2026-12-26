/* Dotted page canvas of the home page: dots light up and get dragged along near the pointer, a click on empty canvas sends a ring
   wave outwards, and the grid pops in from the centre on load. Own Canvas 2D code; look and motion follow React Bits "Dot Grid"
   (https://reactbits.dev/backgrounds/dot-grid), no dependency.
   Runs only with a mouse, on >= 768px, without reduced motion: the <head> script sets html.dots-on for that. Everyone else keeps the
   tiled dot image (body::before in css/pages/thumb.css, body background in css/base/mobile.css).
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
  var RATIO = 1 - .85 * DOTS.bounce, OMEGA = 4 / (RATIO * DOTS.settle), STIFF = OMEGA * OMEGA, DAMP = 2 * RATIO * OMEGA, SHADES = 24;

  var dpr = 1, width = 0, height = 0, size = 2, cell = 18, cols = 0, rows = 0, count = 0;
  var ox, oy, vx, vy;                 // per dot: offset from its lattice point, velocity
  var restFill = null, shades = [];
  var pointer = { x: 0, y: 0, vx: 0, vy: 0, time: 0, on: false, presence: 0 };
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
    width = host.clientWidth; height = host.clientHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    size = Math.max(1.5, DOTS.size * scale);
    cell = Math.max(8, Math.round((parseFloat(css.getPropertyValue('--canvas-tile-size')) || 18) * scale * dpr) / dpr);   // whole device pixels, so the pattern never drifts
    canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
    cols = Math.ceil(width / cell); rows = Math.ceil(height / cell); count = cols * rows;
    ox = new Float32Array(count); oy = new Float32Array(count); vx = new Float32Array(count); vy = new Float32Array(count);
    readColors();
  }

  function step(dt) {
    var speed = Math.hypot(pointer.vx, pointer.vy), pull = pointer.on && speed > 1 ? DOTS.drag * Math.tanh(speed / 900) : 0;
    var parts = Math.max(1, Math.ceil(dt * 120)), h = dt / parts;
    for (var i = 0; i < count; i++) {
      var ax = 0, ay = 0;
      if (pull) {
        var dx = (i % cols + .5) * cell + ox[i] - pointer.x, dy = (Math.floor(i / cols) + .5) * cell + oy[i] - pointer.y;
        var d = Math.hypot(dx, dy) || 1;
        if (d < DOTS.reach) {   // along the pointer's motion, plus a little away from it
          var w = ease(1 - d / DOTS.reach) * pull;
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
    pointer.presence += (goal - pointer.presence) * (1 - Math.exp(-dt / .2));
    if (Math.abs(goal - pointer.presence) < .005) pointer.presence = goal;
  }

  function draw(now) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.lineCap = 'round';
    var far = Math.hypot(width, height) / 2, band = cell * DOTS.waveBand;
    var introFront = intro === 'done' ? Infinity : intro === 'waiting' ? 0 : (now - intro) / 1000 * far * 1.25;
    if (introFront > far + cell * 5) intro = 'done';
    waves = waves.filter(function (w) { return (now - w.start) / 1000 * DOTS.waveSpeed <= DOTS.waveReach + band * 3; });
    var fronts = waves.map(function (w) {
      var front = (now - w.start) / 1000 * DOTS.waveSpeed;
      return { x: w.x, y: w.y, front: front, push: ease(1 - front / DOTS.waveReach) * DOTS.wavePush * cell };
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
          if (pointer.presence) glow = Math.max(glow, ease(1 - Math.hypot(x - pointer.x, y - pointer.y) / DOTS.reach) * .4 * pointer.presence);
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
    if (!host.clientWidth) return;   // hidden (phone width): the resize observer wakes it again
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
  // host is fixed at 0,0: client coordinates = grid coordinates
  window.addEventListener('pointermove', function (e) {
    if (!onCanvas(e)) return leave();
    if (pointer.on) {
      var s = Math.max(4, e.timeStamp - pointer.time) / 1000;
      pointer.vx += ((e.clientX - pointer.x) / s - pointer.vx) * .6;
      pointer.vy += ((e.clientY - pointer.y) / s - pointer.vy) * .6;
    }
    pointer.x = e.clientX; pointer.y = e.clientY; pointer.time = e.timeStamp; pointer.on = true;
    wake();
  }, { passive: true });
  window.addEventListener('pointerdown', function (e) {
    if (!onCanvas(e)) return;
    waves.push({ x: e.clientX, y: e.clientY, start: performance.now() });
    if (waves.length > 6) waves.shift();
    wake();
  }, { passive: true });
  window.addEventListener('pointerout', function (e) { if (!e.relatedTarget) leave(); }, { passive: true });
  window.addEventListener('blur', leave);

  measure();
  new ResizeObserver(function () {
    if (!host.clientWidth || (host.clientWidth === width && host.clientHeight === height)) return;
    measure();
    draw(performance.now());   // resizing clears the canvas: repaint before this frame is shown
    wake();
  }).observe(host);
  new MutationObserver(function () { readColors(); wake(); }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  wake();
})();
