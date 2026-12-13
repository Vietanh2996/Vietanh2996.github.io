/* Experience (draft). Tick bar drawn on a canvas in screen pixels. While the pointer is anywhere in the section one zone is active
   (picked by x, clamped to the bar): its ticks take the zone colour, its tint shows, and the indicator follows the pointer.
   Zone 4 (data-down, the side job) overlaps the end of zone 3: there BOTH indicators show, zone 3 above the bar and zone 4 below it,
   GAP px apart, and the overlap's ticks alternate between the two colours.
   Ticks near the pointer stretch taller; ticks the pointer has left shrink back over time (a fading trail).
   Markup in index.html, styles in experience.css. */
(function () {
  'use strict';
  var canvas = document.getElementById('exp-canvas');
  if (!canvas) return;
  var section = canvas.closest('.experience'), fit = canvas.parentElement, ticks = fit.querySelector('.exp-ticks'), ctx = ticks.getContext('2d');
  var zones = [].slice.call(canvas.querySelectorAll('.exp-zone'));
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var W = 2202, BAR_Y = 160, BAR_H = 38, PITCH = 8, TICK_W = 2;
  var GROW = { up: 12, down: 30 };          // stage px a tick can stretch above / below the bar at full lift
  var MARK_UP = 76, MARK_W = 3, OFF = 80, TOP = BAR_Y - OFF;   // year marks: 3px lines, top fixed MARK_UP above the bar, bottom rides the wave's bottom; OFF = canvas headroom above the bar
  var RADIUS = 56;                          // stage px: width (sigma) of the lift around the pointer
  var FADE = 760, MIN_H = 12;               // stage px from the indicator at which the resting bar has shrunk to MIN_H (smooth taper, centred on the bar)
  var DECAY = 0.0045;                       // per ms: how fast a left-behind tick sinks back (higher = shorter trail)
  var N = Math.floor((W - TICK_W) / PITCH) + 1, lift = new Float32Array(N);
  var years = [].slice.call(canvas.querySelectorAll('.exp-yr')).map(function (el) { return { el: el, z: el.dataset.z, x: Math.round((parseFloat(el.style.left) - 7) / PITCH) * PITCH }; });
  var GAP = 24;                             // stage px (3 ticks) between the two indicators in the overlap
  var main = zones.filter(function (z) { return !z.hasAttribute('data-down'); }), side = zones.filter(function (z) { return z.hasAttribute('data-down'); })[0];
  var lastX = null, cur = null, dual = false, ax = 0, px = -1, raf = 0, last = 0;
  var LOGO_DIR = 'assets/shared/company/';
  zones.forEach(function (z) {                // data-co="file|Name|years|title|dur;...": companies in order, sized by years (default 1); title / dur override the role and duration
    var co = z.dataset.co.split(';').map(function (p) { p = p.split('|'); return { file: p[0], name: p[1], w: +(p[2] || 1), title: p[3] || '', dur: p[4] || '' }; });
    var tot = co.reduce(function (a, c) { return a + c.w; }, 0), acc = 0;
    co.forEach(function (c) { c.from = acc / tot; acc += c.w; });
    z._co = co;
  });

  /* layout reads, cached. On iPhone every getBoundingClientRect / offsetLeft / getComputedStyle after the scrub's transform writes forced
     a style + layout pass of the whole page, several times a frame, so the JS only ran every 3-4 frames and the bar moved in jumps.
     Zones, colours and scale don't change while scrolling; the cache is dropped on resize / theme change / page height change. */
  var GC = null;
  function gc() {
    if (GC) return GC;
    var cr = canvas.getBoundingClientRect(), fr = fit.getBoundingClientRect();   // base = CSS left inside .exp-fit, exact (offsetLeft rounds: ticks sat .4px off)
    GC = { s: cr.width / W || 1, fw: fit.clientWidth, base: cr.left - fr.left - (parseFloat(canvas.style.translate) || 0),
      grey: getComputedStyle(canvas).getPropertyValue('--tick-grey').trim() };
    zones.forEach(function (z) { var cs = getComputedStyle(z); z._l = z.offsetLeft; z._w = z.offsetWidth; z._c = cs.getPropertyValue('--c').trim(); z._t = cs.getPropertyValue('--tint').trim(); });
    return GC;
  }
  function regeo() { GC = null; }
  function labelW(I) {                      // label width: re-read only for a moment after its text changed (the pill width eases)
    if (I.lw == null || performance.now() < I.lwT) I.lw = I.label.offsetWidth;
    return I.lw;
  }
  function geom() {
    var dpr = window.devicePixelRatio || 1, s, offX;
    if (mobile()) { var g0 = gc(); s = g0.s; offX = panned ? panLeft : g0.base; }
    else { var cr = canvas.getBoundingClientRect(), fr = fit.getBoundingClientRect(); s = cr.width / W; offX = cr.left - fr.left; }
    var cssW = W * s, cssH = (OFF + BAR_H + GROW.down) * s;
    // moved with a transform, not left/top: on phones it follows the pan every scroll frame, and left would re-layout each time (iOS jank)
    ticks.style.transform = 'translate3d(' + offX.toFixed(2) + 'px,' + (TOP * s).toFixed(2) + 'px,0)';
    var sw = cssW.toFixed(2) + 'px', sh = cssH.toFixed(2) + 'px';
    if (ticks.style.width !== sw) ticks.style.width = sw;
    if (ticks.style.height !== sh) ticks.style.height = sh;
    var pw = Math.round(cssW * dpr), ph = Math.round(cssH * dpr);
    if (ticks.width !== pw || ticks.height !== ph) { ticks.width = pw; ticks.height = ph; }
    return s * dpr;
  }
  function colours(z) { gc(); return { x0: z._l, x1: z._l + z._w, c: z._c, tint: z._t }; }
  function bar(x, y, w, h) {                 // vertical line with round ends (falls back to square on old browsers)
    ctx.beginPath();
    if (ctx.roundRect) { ctx.roundRect(x, y, w, h, w / 2); ctx.fill(); } else ctx.fillRect(x, y, w, h);
  }
  function draw() {
    var k = geom(), tw = Math.max(1, Math.round(TICK_W * k));
    var grey = gc().grey;
    var on = cur && colours(cur), alt = dual && colours(side);
    ctx.clearRect(0, 0, ticks.width, ticks.height);
    var marked = {}, bot = {}; years.forEach(function (m) { marked[m.x] = 1; });
    for (var i = 0; i < N; i++) {
      var x = i * PITCH, l = lift[i], hit = on && x >= on.x0 && x < on.x1, use = on;
      if (alt && x >= alt.x0 && x < alt.x1) { hit = true; if (i % 2) use = alt; }   // overlap: ticks alternate main / side colour
      var t = Math.min(1, Math.abs(x + TICK_W / 2 - ax) / FADE), h = MIN_H + (BAR_H - MIN_H) * (1 - t * t * (3 - 2 * t));   // taper: full at the indicator, MIN_H from FADE on
      var y0 = Math.round((OFF + (BAR_H - h) / 2 - GROW.up * l) * k), y1 = Math.round((OFF + (BAR_H + h) / 2 + GROW.down * l) * k);
      if (marked[x]) bot[x] = [y0, y1];       // the year mark follows this tick's wave
      if (y1 - y0 < 1) continue;
      if (hit) {                              // tint column for this tick's 8px slot, same height as the tick, so the background rides the wave
        var tx0 = Math.round(x * k), tx1 = Math.round(Math.min(W, x + PITCH) * k);
        ctx.fillStyle = use.tint; ctx.fillRect(tx0, y0, tx1 - tx0, y1 - y0);
      }
      if (marked[x]) continue;               // a year mark replaces this tick
      ctx.fillStyle = hit ? use.c : grey;
      bar(Math.round(x * k), y0, tw, y1 - y0);
    }
    years.forEach(function (m) {              // year marks: the active zone's own mark lights in its colour ("now" = the side zone, while both show)
      var c = cur && cur.dataset.z === m.z ? on.c : dual && side.dataset.z === m.z ? alt.c : '';
      ctx.fillStyle = c || grey;
      var mw = Math.max(2, Math.round(MARK_W * k));   // 3px, centred on the tick slot (kept inside the canvas at 2017)
      var my1 = bot[m.x][1], my0 = Math.round((OFF - MARK_UP) * k);   // fixed top, bottom follows the wave down
      bar(Math.max(0, Math.round((m.x + TICK_W / 2 - MARK_W / 2) * k)), my0, mw, my1 - my0);
      m.el.style.color = c;
    });
  }
  function frame(now) {                     // lift ticks around the pointer, let the rest sink back; stop once everything is flat
    if (needScrub) { needScrub = false; scrubCore(); }   // phones: the scroll scrub rides this frame (see scrubSoon)
    var dt = last ? Math.min(64, now - last) : 16; last = now;
    var lag = mobile() ? scrubStep(dt) : 0;
    var fall = Math.exp(-DECAY * dt), live = false, moved = 0, rigid = mobile();
    for (var i = 0; i < N; i++) {
      var target = px >= 0 ? Math.exp(-Math.pow(i * PITCH - px, 2) / (2 * RADIUS * RADIUS)) : 0;
      var l = lift[i] * fall;
      if (rigid) l = target;                  // phones: the bump sits exactly on the mark (screen centre) and the ticks slide through it. The hover
                                              // lag + fading trail made it trail behind and catch up as the scroll speed changed: the wave wobbled
      else if (target > l) l += (target - l) * Math.min(1, dt / 60);   // rise fast but not instantly
      l = l < 0.002 ? 0 : l;
      moved = Math.max(moved, Math.abs(l - lift[i]));
      lift[i] = l;
      if (l) live = true;
    }
    draw();
    // phones keep px set (no pointer leave), so the loop used to run forever: there it stops once the wave has settled; the next scroll restarts it
    if (mobile() ? moved > 0.001 || lag > 0 : live || px >= 0) raf = requestAnimationFrame(frame); else { raf = 0; last = 0; }
  }
  function kick() { if (!raf && !reduced) { last = 0; raf = requestAnimationFrame(frame); } else if (reduced) draw(); }

  /* photos: set n shows pool[(slot + (n-1)*3) % 11], so each zone change brings in 3 new pictures and shifts the rest */
  var PHOTOS = [].slice.call(canvas.querySelectorAll('.exp-ph')), POOL = [], photoSet = 0;
  for (var p = 1; p <= 11; p++) POOL.push('assets/home/experience/p' + (p < 10 ? '0' : '') + p + '.webp');
  /* focal point per picture (object-position), so the person / group sits in the middle of the crop, small circles included */
  var POS = ['64% 40%', '50% 28%', '50% 22%', '56% 42%', '50% 55%', '50% 50%', '50% 42%', '50% 50%', '50% 68%', '40% 40%', '62% 45%'];
  POOL.forEach(function (src) { new Image().src = src; });   // preload so swaps don't flash
  function setPhotos(n) {
    if (n === photoSet) return;
    var animate = photoSet !== 0 && !reduced; photoSet = n;
    PHOTOS.forEach(function (f, i) {
      var k = (i + (n - 1) * 3) % POOL.length, img = f.querySelector('img'), src = POOL[k];
      if (img.getAttribute('src') === src) { img.style.objectPosition = POS[k]; return; }
      if (!animate) { img.src = src; img.style.objectPosition = POS[k]; return; }
      clearTimeout(f._t1); clearTimeout(f._t2);
      f._t1 = setTimeout(function () {           // staggered: shrink + fade out, swap, spring back
        f.classList.remove('is-back'); f.classList.add('is-swap');
        f._t2 = setTimeout(function () { img.src = src; img.style.objectPosition = POS[k]; f.classList.add('is-back'); f.classList.remove('is-swap'); }, 220);
      }, i * 45);
    });
  }

  /* indicator: line + ring + label (title, duration, pill with one logo + company). Two of them: A for zones 1-3, B (a clone) for zone 4 */
  function dur(s) { return window.I18N ? I18N.dur(s) : s; }
  function Ind(el) {
    return { el: el, title: el.querySelector('.exp-title'), dur: el.querySelector('.exp-dur'), logos: el.querySelector('.exp-logos'),
      co: el.querySelector('.exp-co'), label: el.querySelector('.exp-label'), zone: null, ci: -1, swap: false };
  }
  var A = Ind(canvas.querySelector('.exp-ind'));
  var bEl = A.el.cloneNode(true); A.el.after(bEl); var B = Ind(bEl);
  function indZone(I, z) {
    if (I.zone === z) return;
    I.zone = z; I.lw = null; I.lwT = performance.now() + 450;
    if (!z) { I.el.classList.remove('is-on'); return; }
    I.el.dataset.z = z.dataset.z;
    I.title.textContent = z.dataset.title; I.dur.textContent = dur(z.dataset.dur);
    I.title.parentElement.classList.remove('is-swap');   // the zone's show animation plays on the heading instead
    I.el.classList.toggle('is-down', z.hasAttribute('data-down'));
    I.ci = -1; I.swap = false;                 // first company of a zone appears with the label (no slide)
    I.el.classList.add('is-on');
    I.el.classList.remove('is-anim'); void I.el.offsetWidth; I.el.classList.add('is-anim');   // replay the show animation
  }
  function indCo(I, c, animate) {           // swap company: old name slides up/out, new slides in, pill width eases to fit; its logo pops in
    var nt = c.title || I.zone.dataset.title, nd = dur(c.dur || I.zone.dataset.dur);
    if (animate && (I.title.textContent !== nt || I.dur.textContent !== nd)) {   // role / duration changed inside the zone: replay the rise on the heading
      var h = I.title.parentElement; h.classList.remove('is-swap'); void h.offsetWidth; h.classList.add('is-swap');
    }
    I.title.textContent = nt; I.dur.textContent = nd; I.lw = null; I.lwT = performance.now() + 450;
    var img = new Image(); img.src = LOGO_DIR + c.file + '.png'; img.alt = '';
    var oldImgs = [].slice.call(I.logos.children); I.logos.appendChild(img);
    if (animate) { img.classList.add('is-in'); oldImgs.forEach(function (o) { o.classList.add('is-out'); setTimeout(function () { o.remove(); }, 200); }); }
    else oldImgs.forEach(function (o) { o.remove(); });
    var t = document.createElement('span'); t.className = 'exp-co-t'; t.textContent = c.name;
    var olds = [].slice.call(I.co.children);
    I.co.classList.toggle('no-anim', !animate);
    I.co.appendChild(t);
    I.co.style.width = t.offsetWidth + 'px';
    if (!animate) { olds.forEach(function (o) { o.remove(); }); return; }
    t.classList.add('is-in');
    olds.forEach(function (o) { o.classList.remove('is-in'); o.classList.add('is-out'); setTimeout(function () { o.remove(); }, 260); });
  }
  function indPlace(I, z, x) {
    indZone(I, z);
    var f = (x - z._l) / z._w, ci = 0;
    z._co.forEach(function (c, i) { if (f >= c.from) ci = i; });           // company under the pointer
    if (ci !== I.ci) { I.ci = ci; indCo(I, z._co[ci], I.swap); I.swap = true; }
    I.el.style.translate = x.toFixed(1) + 'px 0';
    var flip = x + 35 + labelW(I) > W;
    if (mobile()) {                          // phones: the canvas is cropped, so flip when the label would run past the screen edge
      var s = gc().s;
      var cl = panLeft, lw = labelW(I), fw = gc().fw;
      var was = I.el.classList.contains('is-flip');        // hysteresis: once flipped, it needs 32px of spare room to flip back, so a label
      flip = cl + (x + 35 + lw) * s > fw - 8 - (was ? 32 : 0);   // right on the edge doesn't flick side to side every frame while scrolling
      var l0 = cl + (flip ? x - 35 - lw : x + 35) * s;                  // label's left edge on screen
      var dx = Math.max(8 - l0, Math.min(0, fw - 8 - (l0 + lw * s)));   // too wide for either side: slide it back inside the screen
      I.label.style.translate = dx ? (dx / s).toFixed(1) + 'px 0' : '';
    } else I.label.style.translate = '';
    I.el.classList.toggle('is-flip', flip);
  }

  function zoneAt(x) { for (var i = 0; i < main.length; i++) if (x < main[i]._l + main[i]._w) return main[i]; return main[main.length - 1]; }
  function move(e) {
    if (mobile()) return;
    var r = canvas.getBoundingClientRect(), s = r.width / W;
    px = place((e.clientX - r.left) / s);
    kick();
  }
  /* stage quote above the bar. data-quote holds lines split by "|", read in order along the zone. "~" splits them into one group per
     company (zone 2: Direction / MISA, zone 3: One Mount / VSF): each group stays inside its company's stretch.
     While both indicators show, the side zone's lines are used. New lines come in word by word. */
  var quote = canvas.querySelector('.exp-quote-t'), quoteKey = null;
  function parseQuotes() {                   // data-quote-vi holds the Vietnamese lines (same "|" / "~" layout), used when <html lang="vi">
    zones.forEach(function (z) {
      var src = (window.I18N && I18N.lang === 'vi' && z.dataset.quoteVi) || z.dataset.quote || '';
      var g = src.split('~');
      z._q = g.length === z._co.length ? g.map(function (t) { return t.split('|'); }) : [g.join('|').split('|')];
    });
  }
  parseQuotes();
  document.addEventListener('langchange', function () {
    parseQuotes(); quoteKey = null;
    [A, B].forEach(function (I) { if (I.zone) I.dur.textContent = dur(I.ci >= 0 && I.zone._co[I.ci] && I.zone._co[I.ci].dur || I.zone.dataset.dur); });
    if (cur && lastX != null) place(lastX);
  });
  function setQuote(z, x) {
    if (!quote) return;
    var f = Math.max(0, Math.min(.999, (x - z._l) / z._w)), gi = 0, a = 0, b = 1;
    if (z._q.length > 1) {
      z._co.forEach(function (c, k) { if (f >= c.from) gi = k; });
      a = z._co[gi].from; b = gi + 1 < z._co.length ? z._co[gi + 1].from : 1;
    }
    if (side && z !== side) {                 // past side.offsetLeft the side zone's lines take over, so squeeze this group's lines into the part still shown
      var end = (side._l - z._l) / z._w;
      if (end > a && end < b) b = end;
    }
    var q = z._q[gi], i = Math.min(q.length - 1, Math.floor((f - a) / (b - a) * q.length)), text = q[i];
    var key = z.dataset.z + ':' + gi + ':' + i;
    if (key === quoteKey) return;
    var first = quoteKey === null; quoteKey = key;
    if (first || reduced) { quote.textContent = text; return; }
    clearTimeout(quote._t); quote.classList.add('is-out');
    quote._t = setTimeout(function () { words(text); quote.classList.remove('is-out'); }, 200);
  }
  function words(text) {                       // new line comes in word by word (staggered rise + unblur, see .exp-qw)
    quote.textContent = '';
    text.split(' ').forEach(function (w, i) {
      var s = document.createElement('span'); s.className = 'exp-qw'; s.textContent = w; s.style.animationDelay = (i * 70) + 'ms';
      quote.appendChild(s); quote.appendChild(document.createTextNode(' '));
    });
  }
  function place(x, noDraw) {                         // stage x, clamped to the bar: left of it = zone 1, right of it = zone 3
    gc(); x = Math.max(2, Math.min(W - 2, x)); lastX = x;
    cur = zoneAt(x);
    dual = !!side && x >= side._l;
    var xa = dual ? Math.min(x, W - 2 - GAP) : x;
    indPlace(A, cur, xa);
    if (dual) indPlace(B, side, xa + GAP); else indZone(B, null);
    setPhotos(dual ? +side.dataset.z : +cur.dataset.z);
    if (dual) setQuote(side, xa + GAP); else setQuote(cur, x);
    ax = dual ? xa + GAP / 2 : x;
    if (!noDraw) draw();                      // scrub() passes noDraw: its kick() frame draws once this frame anyway
    return x;
  }
  /* phones (fit-stage mobile mode): no hover, so the page scroll scrubs along the bar (the section is tall, the bar block sticky) and the
     canvas pans so the active point stays centred; the quote follows the viewport centre. */
  var mq = window.__mobileFit && window.__mobileFit.mq, photos = canvas.querySelector('.exp-photos'), Q_LEFT = 1101;   // .exp-quote's CSS left (experience.css)
  function mobile() { return !!(mq && mq.matches); }
  /* the pan only uses transforms (canvas / quote / photos), never left: on iPhone a left change on this big scaled block re-laid out and
     repainted it on every scroll event, which made the scrub stutter. panLeft = the canvas' left edge on screen (px, inside .exp-fit),
     photoX = how far .exp-photos is shifted (stage px). */
  var panLeft = 0, photoX = 0, panned = false, scrubRaf = 0;
  var MOVERS = [].slice.call(canvas.querySelectorAll('.exp-bar, .exp-years, .exp-ind'));
  function pan(x) {
    var g0 = gc(), fw = g0.fw, s = g0.s, g = 16;
    var base = g0.base;              // CSS left (desktop centring), the translate is on top of it
    var dpr = window.devicePixelRatio || 1;
    var left = Math.max(fw - W * s - g, Math.min(g, fw / 2 - x * s));
    left = Math.round(left * dpr) / dpr;        // whole device pixels: a fractional offset blurred the 1px ticks and made them shimmer while sliding
    panLeft = left; panned = true;
    /* the canvas itself stays put: only the parts that slide (zones, years, indicator) move. Moving the canvas and shifting the quote and
       photos back by the same amount every frame left them a hair out of step on iOS, so the text and photos shook while the bar slid */
    var d = 'translate3d(' + ((left - base) / s).toFixed(3) + 'px,0,0)';
    MOVERS.forEach(function (m) { m.style.transform = d; });
    if (quote) quote.parentElement.style.transform = 'translateX(' + ((fw / 2 - base) / s - Q_LEFT).toFixed(1) + 'px)';
    photoX = (g - base) / s;
    if (photos) photos.style.transform = 'translateX(' + photoX.toFixed(1) + 'px)';   // photos stay put on screen (phone layout in mobile.css)
  }
  /* stable viewport height (100svh in px). iOS grows / shrinks innerHeight while the toolbar slides during a scroll, which made the
     scrub progress and the photo parallax jump back and forth (the screen "shook"); the CSS (section height, sticky top) is in svh too */
  var svhProbe = document.createElement('div');
  svhProbe.style.cssText = 'position:absolute;left:0;top:0;width:0;height:100vh;height:100svh;visibility:hidden;pointer-events:none';
  section.appendChild(svhProbe);
  var svhPx = 0;
  function svh() { return svhPx || (svhPx = svhProbe.offsetHeight || window.innerHeight); }
  window.addEventListener('resize', function () { svhPx = 0; GC = null; });
  function scrubCore() {                      // phones: scroll position -> pan + active point (no draw; the caller draws once)
    var r = section.getBoundingClientRect(), span = r.height - svh();   // read first thing in the frame, before any write: layout is still clean, no forced pass
    var p = span > 0 ? Math.max(0, Math.min(1, -r.top / span)) : 0;
    scrubTo = 2 + p * (W - 4);
    if (scrubX < 0 || reduced) scrubX = scrubTo;
  }
  /* iOS hands the page scroll positions in bursts during a flick (several frames with no change, then a jump), so driving the pan straight
     from scrollY made the ticks stall and leap. The pan eases toward the scroll target instead (time-based, ~70ms), which turns the bursts
     into steady motion; frame() runs it and keeps going until it lands. */
  var scrubTo = -1, scrubX = -1, SCRUB_TAU = 70;
  function scrubStep(dt) {
    if (scrubX < 0) return 0;
    var d = scrubTo - scrubX;
    scrubX = Math.abs(d) < .05 ? scrubTo : scrubX + d * (1 - Math.exp(-dt / SCRUB_TAU));
    pan(scrubX); px = place(scrubX, true);
    return Math.abs(scrubTo - scrubX);
  }
  function scrub() {                          // init / resize: sync
    if (!mobile()) {
      if (panned) { panned = false; panLeft = photoX = 0; MOVERS.forEach(function (m) { m.style.transform = ''; }); if (quote) quote.parentElement.style.transform = ''; if (photos) photos.style.transform = ''; draw(); }
      return;
    }
    scrubCore(); scrubX = scrubTo; pan(scrubX); px = place(scrubX, true); draw(); kick();
  }
  /* scroll: one rAF loop does it all. The wave frame() runs the scrub first, then draws once, so the tick canvas moves in the same frame as
     the pan (two separate rAFs drew twice a frame and could leave the ticks a frame behind) */
  var needScrub = false;
  function scrubSoon() {
    if (!mobile()) return;
    needScrub = true;
    if (reduced) { if (!scrubRaf) scrubRaf = requestAnimationFrame(function () { scrubRaf = 0; needScrub = false; scrubCore(); scrubX = scrubTo; pan(scrubX); px = place(scrubX, true); draw(); }); }
    else kick();
  }
  window.addEventListener('scroll', scrubSoon, { passive: true });
  window.addEventListener('resize', scrub);

  /* phones, iOS 26 Safari: it hit-tests ~4px in from the top / bottom screen edge and takes a fixed OR sticky box found there as a pinned
     header / footer: the bar under the clock / above the address bar turns solid and hides the page, and Safari keeps that pick after the
     box has gone (WebKit LocalFrameView::fixedContainerEdges; joe-bell/skills#6, domfly, 1ar.io). .exp-fit is sticky and slides across both
     edges as the block scrolls in and out, so it is sticky only while it sits 160px+ inside the screen (more than the status bar / toolbar strip; it is pinned mid-screen there);
     everywhere else it is a plain relative box at the same spot (before the pin: its flow spot; after: the bottom of the section), no jump */
  var PIN_M = 160, pinT = null, pinFt = 0, pinMode = '';
  function pinCheck() {
    if (!mobile()) { if (pinMode) { fit.style.position = fit.style.top = ''; pinMode = ''; pinT = null; } return; }
    if (pinT === null) {                       // sticky top (px) from the CSS, and the flow spot (offsetTop of a sticky box includes its stick)
      fit.style.position = fit.style.top = ''; pinT = parseFloat(getComputedStyle(fit).top) || 0;
      fit.style.position = 'static'; pinFt = fit.offsetTop; fit.style.position = ''; pinMode = 'sticky';
    }
    var r = section.getBoundingClientRect(), ft = pinFt, fh = fit.offsetHeight, H = window.innerHeight;
    var end = r.height - (parseFloat(getComputedStyle(section).paddingBottom) || 0) - fh;   // sticky stops at the content box bottom
    var yStatic = r.top + ft, y = Math.min(Math.max(yStatic, pinT), r.top + end);
    var m = Math.min(PIN_M, pinT - 8, H - pinT - fh - 8);   // never so big that the pinned spot itself falls outside it
    var mode = y >= m && y + fh <= H - m ? 'sticky' : yStatic >= pinT ? 'before' : 'after';
    if (mode === pinMode) return;
    pinMode = mode;
    if (mode === 'sticky') { fit.style.position = fit.style.top = ''; return; }
    fit.style.position = 'relative';
    fit.style.top = mode === 'before' ? '0px' : (end - ft) + 'px';
  }
  window.addEventListener('scroll', pinCheck, { passive: true });
  window.addEventListener('resize', function () { if (window.innerWidth !== pinW) { pinW = window.innerWidth; pinT = null; } pinCheck(); });
  var pinW = window.innerWidth;
  pinCheck();
  section.addEventListener('pointermove', move);
  section.addEventListener('pointerenter', move);
  section.addEventListener('pointerleave', function () { px = -1; kick(); });   // keep the last zone + indicators, only the wave settles

  /* scroll parallax on the photos (same feel as the hero images): each drifts against the scroll by a depth factor, bigger photo =
     nearer = faster. Offset is measured from the bar block's centre to the viewport centre, so they sit at their design spot when it is
     centred. Transform-only (the frames use translate / rotate / scale for layout and the swap), rAF lerp toward the scroll target. */
  var PAR = { near: .32, far: .08, smooth: .88 };
  var depth = PHOTOS.map(function (f) { return +f.style.getPropertyValue('--w') || 120; });
  var dMin = Math.min.apply(null, depth), dMax = Math.max.apply(null, depth);
  depth = depth.map(function (w) { return PAR.far + (PAR.near - PAR.far) * (w - dMin) / Math.max(1, dMax - dMin); });
  var parCur = null, parTo = 0, parRaf = 0, parLast = 0;
  function parTarget() { var r = fit.getBoundingClientRect(); return (r.top + r.height / 2 - svh() / 2) / gc().s; }
  /* entrance: the first time the block scrolls into view, the photos fly out from the centre of the visible bar block to their spots,
     fast then slowing down (ease-out), slightly staggered. fly[i] = 0..1 progress; until it starts they are hidden. */
  var FLY = { dur: 1100, stagger: 45, from: .35 };   // ms, ms between photos, start scale
  var fly = PHOTOS.map(function () { return reduced ? 1 : 0; }), flyT0 = 0, flyC = [0, 0];
  function easeOut(t) { return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t); }   // expo out: quick launch, long soft landing
  function parApply(o) {
    PHOTOS.forEach(function (f, i) {
      var e = easeOut(fly[i]), dx = 0, dy = depth[i] * o, sc = '';
      if (e < 1) { dx = (flyC[0] - f.offsetLeft) * (1 - e); dy += (flyC[1] - f.offsetTop) * (1 - e); sc = ' scale(' + (FLY.from + (1 - FLY.from) * e).toFixed(3) + ')'; }
      f.style.transform = 'translate3d(' + dx.toFixed(2) + 'px,' + dy.toFixed(2) + 'px,0)' + sc;
      f.style.opacity = e < 1 ? Math.min(1, fly[i] * 5).toFixed(3) : '';
    });
  }
  var flyGen = 0, flyArmed = true;   // gen cancels a running fly when the block leaves; armed = may launch on next entry
  function flyFrame(t, g) {
    if (g !== flyGen) return;
    var done = true;
    fly = fly.map(function (v, i) { var p = Math.max(0, (t - flyT0 - i * FLY.stagger) / FLY.dur); if (p < 1) done = false; return Math.min(1, p); });
    parApply(parCur === null ? parTarget() : parCur);
    if (!done) requestAnimationFrame(function (n) { flyFrame(n, g); });
  }
  function launch() {
    var cr = canvas.getBoundingClientRect(), fr = fit.getBoundingClientRect(), s = cr.width / W || 1;
    var pl = photoX;                            // phones: .exp-photos is shifted against the pan
    flyC = [(fr.left + fr.width / 2 - cr.left) / s - pl, (fr.top + fr.height / 2 - cr.top) / s];   // centre of the visible block, in .exp-photos px
    flyT0 = performance.now(); var g = ++flyGen; requestAnimationFrame(function (n) { flyFrame(n, g); });
  }
  if (!reduced && window.IntersectionObserver) {
    PHOTOS.forEach(function (f) { f.style.opacity = '0'; });
    /* replays every visit: launch once 35% is in view; once the block is fully off screen, reset (hidden at the centre) for the next entry */
    var io = new IntersectionObserver(function (en) {
      var e = en[0];
      if (e.isIntersecting && e.intersectionRatio >= .35 && flyArmed) { flyArmed = false; launch(); }
      else if (!e.isIntersecting && !flyArmed) { flyArmed = true; flyGen++; fly = fly.map(function () { return 0; }); PHOTOS.forEach(function (f) { f.style.opacity = '0'; }); }
    }, { threshold: [0, .35] });
    io.observe(fit);
  } else fly = fly.map(function () { return 1; });
  function parFrame(t) {
    parRaf = 0;
    var dt = Math.min((t - parLast) / 16.667, 4) || 1; parLast = t;
    parCur += (parTo - parCur) * (1 - Math.pow(PAR.smooth, dt));
    if (Math.abs(parTo - parCur) < .1) { parCur = parTo; parApply(parCur); return; }
    parApply(parCur); parRaf = requestAnimationFrame(parFrame);
  }
  function parallax() {
    parTo = parTarget();
    if (parCur === null || reduced) { parCur = parTo; parApply(parCur); return; }
    if (!parRaf) { parLast = performance.now(); parRaf = requestAnimationFrame(parFrame); }
  }
  if (!reduced) { window.addEventListener('scroll', parallax, { passive: true }); window.addEventListener('resize', parallax); parallax(); }

  place(main[0].offsetWidth / 2);            // always one zone active: start on zone 1
  scrub();
  window.addEventListener('resize', draw);
  if (window.ResizeObserver) { new ResizeObserver(function () { regeo(); draw(); }).observe(fit); new ResizeObserver(regeo).observe(section); }
  new MutationObserver(function () { regeo(); draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  if (document.fonts) document.fonts.ready.then(draw);

})();
