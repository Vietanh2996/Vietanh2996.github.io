/* Quick summary on a case page. The summary itself is written by hand in the page (.sum-card); this file only stages how it arrives:
   press the pill -> the screen edge glows (js/base/edge-glow.js) and the corners blur -> Claude's cursor runs down the page with Clawd at its heels, marks the key
   phrases, each one lifts off and flies to a stack above the pill -> the stack melts into the card.
   Markup: .sum-pill (in .case-nav) and .sum-scrim > .sum-card. Picks are read from the card and played in page order:
     <li data-pick="<data-i18n key>" data-en="phrase" data-vi="phrase">   the phrase must be word for word in that element
     data-go="css selector" on it: where its button leads, when the proof is somewhere else than the phrase
     data-quiet: its button works, but the cursor doesn't pick it
     <… data-pick-el="css selector">                                      a whole element (the result numbers)
   Inside the card, a <button class="sum-jump"> goes to the pick of the closest [data-pick] / [data-pick-el].
   The show plays once per tab session (sessionStorage), then the pill opens the card at once; .sum-replay plays it again.
   Click the pill or press Esc to skip. Reduced motion: straight to the card. */
(function () {
  'use strict';
  var pill = document.querySelector('.sum-pill'), scrim = document.querySelector('.sum-scrim');
  if (!pill || !scrim || /[?&]zoom=/.test(location.search)) return;
  var root = document.documentElement, nav = document.querySelector('.case-nav'), main = document.querySelector('.case-main');
  var card = scrim.querySelector('.sum-card'), label = pill.querySelector('.sum-pill__label'), KEY = 'sum:' + location.pathname;
  var calm = matchMedia('(prefers-reduced-motion: reduce)');
  var OUT = 'cubic-bezier(.22, 1, .36, 1)', INOUT = 'cubic-bezier(.65, 0, .35, 1)', SOFT = 'cubic-bezier(.3, 0, .2, 1)';
  var SWEEP = 440, HOLD = 160, FLY = 860;
  var state = 'idle', run = null, y0 = 0, stage, cursor, clawd, cur = { x: 0, y: 0 };

  function t(k, en) { return window.I18N ? I18N.t(k, en) : en; }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function el(cls, parent) { var d = document.createElement('div'); d.className = cls; if (parent) parent.appendChild(d); return d; }
  function byKey(k) { return main.querySelector('[data-i18n="' + k + '"]'); }

  /* ---------- the pill: idle label <-> status ---------- */
  function say(text) {
    var w0 = pill.offsetWidth;
    label.textContent = text;
    var w1 = pill.offsetWidth;
    if (w0 && w0 !== w1 && !calm.matches) pill.animate([{ width: w0 + 'px' }, { width: w1 + 'px' }], { duration: 320, easing: OUT });
    if (!calm.matches) label.animate([{ opacity: 0, translate: '0 6px', filter: 'blur(4px)' }, { opacity: 1, translate: '0 0', filter: 'blur(0px)' }], { duration: 260, easing: OUT });
  }
  function rest() { label.textContent = t('sum.open', 'Quick summary'); labels(); }
  function labels() { [].forEach.call(card.querySelectorAll('[data-i18n-label]'), function (b) { b.dataset.en = b.dataset.en || b.getAttribute('aria-label'); b.setAttribute('aria-label', t(b.dataset.i18nLabel, b.dataset.en)); }); }
  pill.hidden = false; rest();
  var light = window.PillLight && PillLight.attach(pill, { busy: function () { return state === 'run'; }, paused: function () { return state === 'open'; } });

  /* phones: summary + theme + language share one bar at the bottom (.case-dock); wider screens keep them apart */
  var phone = matchMedia('(max-width: 767px)'), combo = nav.querySelector('.pref-combo'), comboHome = combo.parentNode, dock = document.createElement('div');
  dock.className = 'case-dock';
  function place() {
    if (phone.matches) { dock.appendChild(pill); dock.appendChild(combo); nav.appendChild(dock); }
    else if (dock.isConnected) { nav.appendChild(pill); comboHome.insertBefore(combo, comboHome.firstChild); dock.remove(); }
    if (light) light.move(phone.matches ? dock : pill, phone.matches ? 200 : 420);   // phone: a tighter halo, the browser cuts whatever passes the bottom of the page area
  }
  place();
  phone.addEventListener('change', place);
  function running(on) { NavFold.morph([combo], function () { root.classList.toggle('sum-run', on); }); }   // the bar is all status while it runs
  document.addEventListener('langchange', function () { if (state !== 'run') rest(); });
  if (document.fonts) document.fonts.ready.then(function () { if (state !== 'run') rest(); });

  /* ---------- picks ---------- */
  function lines(node, phrase) {   // the phrase as one box per printed line: {text, x, y, w, h}
    var walk = document.createTreeWalker(node, NodeFilter.SHOW_TEXT), parts = [], all = '', n;
    while ((n = walk.nextNode())) { parts.push({ n: n, at: all.length }); all += n.data; }
    var from = all.indexOf(phrase); if (from < 0) return [];
    var out = [], re = /\S+\s*/g, m, r = document.createRange();
    while ((m = re.exec(phrase))) {
      var i = from + m.index, word = m[0].replace(/\s+$/, ''), p = parts.filter(function (q) { return q.at <= i; }).pop();
      r.setStart(p.n, i - p.at); r.setEnd(p.n, Math.min(p.n.data.length, i - p.at + word.length));
      var b = r.getClientRects()[0], l = out[out.length - 1]; if (!b) continue;
      if (l && Math.abs(l.y - b.top) < b.height * .5) { l.text += ' ' + word; l.w = b.right - l.x; }
      else out.push({ text: word, x: b.left, y: b.top, w: b.width, h: b.height });
    }
    return out;
  }
  function read(src) {   // -> { target, phrase }
    if (src.dataset.pickEl) return { target: main.querySelector(src.dataset.pickEl) };
    return { target: byKey(src.dataset.pick), phrase: root.lang === 'vi' ? src.dataset.vi : src.dataset.en };
  }
  function lift(pick) {   // copy of the picked phrase (or element) laid exactly over the original, viewport coordinates
    var box = el('sum-slip', stage), ls, x, y, r, b;
    if (pick.phrase) {
      ls = lines(pick.target, pick.phrase); if (!ls.length) { box.remove(); return null; }
      x = Math.min.apply(0, ls.map(function (l) { return l.x; })); y = ls[0].y;
      r = Math.max.apply(0, ls.map(function (l) { return l.x + l.w; })); b = ls[ls.length - 1].y + ls[ls.length - 1].h;
      var cs = getComputedStyle(pick.target);
      ls.forEach(function (l) {
        var s = el('sum-line', box); s.textContent = l.text;
        s.style.cssText = 'left:' + (l.x - x) + 'px;top:' + (l.y - y) + 'px;width:' + l.w + 'px;height:' + l.h + 'px;font:' + cs.font + ';line-height:' + l.h + 'px;letter-spacing:' + cs.letterSpacing;
        l.el = s;
      });
    } else {
      var q = pick.target.getBoundingClientRect(), c = pick.target.cloneNode(true);
      x = q.left; y = q.top; r = q.right; b = q.bottom;
      [].forEach.call(c.querySelectorAll('[data-i18n]'), function (e) { e.removeAttribute('data-i18n'); });
      c.style.margin = 0; c.style.width = q.width + 'px';
      var w = el('sum-line sum-line--block', box); w.style.cssText = 'left:0;top:0;width:' + q.width + 'px;height:' + q.height + 'px'; w.appendChild(c);
      ls = [{ x: x, y: y, w: q.width, h: q.height, el: w }];
    }
    box.style.cssText = 'left:' + x + 'px;top:' + y + 'px;width:' + (r - x) + 'px;height:' + (b - y) + 'px';
    return { box: box, lines: ls, x: x, y: y, w: r - x, h: b - y };
  }

  /* ---------- motion helpers (each stops by itself when the run is skipped) ---------- */
  function scrollFor(pick) {   // where the page must be so the pick sits a little above the middle
    var r = pick.target.getBoundingClientRect(), max = root.scrollHeight - innerHeight;
    return Math.max(0, Math.min(max, scrollY + r.top + Math.min(r.height, innerHeight * .5) / 2 - innerHeight * .42));
  }
  function glide(to, ms, me) {
    var from = scrollY, s = performance.now();
    return new Promise(function (done) {
      (function f(now) {
        if (me && me.off) return done();
        var k = Math.min(1, Math.max(0, (now - s) / ms)), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        scrollTo({ top: from + (to - from) * e, behavior: 'instant' });
        if (k < 1) requestAnimationFrame(f); else done();
      })(s);
    });
  }
  function moveCursor(x, y, ms, ease) {
    var a = cursor.animate([{ translate: cur.x + 'px ' + cur.y + 'px' }, { translate: x + 'px ' + y + 'px' }], { duration: ms, easing: ease || INOUT, fill: 'forwards' });
    cur = { x: x, y: y };
    return a.finished.catch(function () {});
  }
  function sweep(slip, me) {   // the cursor drags over the lines, the mark follows it
    var total = slip.lines.reduce(function (s, l) { return s + l.w; }, 0), block = slip.lines[0].el.classList.contains('sum-line--block');
    return slip.lines.reduce(function (p, l) {
      return p.then(function () {
        if (me && me.off) return;
        var ms = Math.max(180, SWEEP * l.w / total);
        l.el.classList.add('is-on');
        l.el.animate([{ '--sweep': '0%' }, { '--sweep': '100%' }], { duration: ms, easing: SOFT, fill: 'both' });
        if (!me) return wait(ms);
        cur.x = l.x; cur.y = block ? l.y : l.y + l.h * .5;
        return moveCursor(l.x + l.w, block ? l.y + l.h : l.y + l.h * .5, ms, SOFT);
      });
    }, Promise.resolve());
  }
  function slot() { var r = pill.getBoundingClientRect(); return { x: innerWidth / 2, y: r.top - 58 }; }
  function fly(slip, i) {   // off the page, along an arc, onto the stack
    var w = Math.max.apply(0, slip.lines.map(function (l) { return l.w; }));   // printed lines start at different x: line them up on the paper
    slip.lines.forEach(function (l) { l.el.style.translate = slip.x - l.x + 'px 0'; });
    slip.w = w; slip.box.style.width = w + 'px';
    var to = slot(), k = Math.min(.62, 168 / slip.w, 76 / slip.h), dx = to.x - (slip.x + slip.w / 2), dy = to.y - i * 3 - (slip.y + slip.h / 2);
    var tilt = [-5, 4, -2.5, 6, -4, 2][i % 6];
    slip.box.classList.add('is-paper');
    slip.box.style.setProperty('--k', 1 / k);
    slip.end = { translate: dx + 'px ' + dy + 'px', scale: String(k), rotate: tilt + 'deg' };
    return slip.box.animate([
      { translate: '0 0', scale: '1', rotate: '0deg', easing: 'cubic-bezier(.3, 0, .6, 1)' },
      { translate: dx * .22 + (dx < 0 ? 40 : -40) + 'px ' + (dy * .22 - 30) + 'px', scale: String(k + (1 - k) * .72), rotate: tilt * -.6 + 'deg', offset: .38, easing: 'cubic-bezier(.2, .7, .2, 1)' },
      slip.end
    ], { duration: FLY, fill: 'forwards' }).finished.catch(function () {});
  }

  /* ---------- Clawd (assets/shared/clawd): trails the cursor on a soft leash, one look per phase ---------- */
  function follow() {
    var c = clawd = el('sum-clawd', stage), x = cur.x, y = cur.y, last = performance.now();
    c.innerHTML = ['think', 'jog', 'search', 'wizard'].map(function (n) { return '<img data-look="' + n + '" src="../assets/shared/clawd/' + n + '.svg" alt="">'; }).join('');
    look('think');
    c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, easing: OUT });
    (function f(now) {
      if (!c.isConnected) return;
      var r = cursor.getBoundingClientRect(), w = c.offsetWidth, h = c.offsetHeight, k = 1 - Math.exp(-Math.min(.05, Math.max(0, now - last) / 1000) * 5.5); last = now;
      var tx = Math.max(4, Math.min(innerWidth - w - 4, r.left + 8)), ty = Math.max(4, Math.min(innerHeight - h - 4, r.top + 24));
      if (Math.abs(tx - x) > 24) c.classList.toggle('is-left', tx < x && c.dataset.look === 'jog');
      x += (tx - x) * k; y += (ty - y) * k;
      c.style.translate = x + 'px ' + y + 'px';
      requestAnimationFrame(f);
    })(last);
  }
  function look(n) {
    if (!clawd) return;
    clawd.dataset.look = n; if (n !== 'jog') clawd.classList.remove('is-left');
    [].forEach.call(clawd.children, function (i) { i.classList.toggle('is-on', i.dataset.look === n); });
  }

  /* ---------- the show ---------- */
  function block(e) { e.preventDefault(); }
  function begin() {
    state = 'run'; y0 = scrollY; running(true);
    if (window.CaseReveal) CaseReveal.flush();   // nothing may still be waiting for its entrance when the cursor gets there
    stage = el('sum-stage', document.body);
    ['tl', 'tr', 'bl', 'br'].forEach(function (c) { el('edge-blur edge-blur--' + c, stage); });
    stage.addEventListener('wheel', block, { passive: false }); stage.addEventListener('touchmove', block, { passive: false });
    main.inert = true;
    cursor = el('sum-cursor', stage);
    cursor.innerHTML = '<img src="../assets/home/thumb/cursor-claude.svg" alt=""><svg viewBox="0 0 12 28" fill="none" stroke-linecap="round" aria-hidden="true"><path d="M2 2c2.5 0 4 1 4 3v18c0 2-1.5 3-4 3M10 2C7.5 2 6 3 6 5v18c0 2 1.5 3 4 3M4 14h4" stroke="#fff" stroke-width="4"/><path d="M2 2c2.5 0 4 1 4 3v18c0 2-1.5 3-4 3M10 2C7.5 2 6 3 6 5v18c0 2 1.5 3 4 3M4 14h4" stroke="#000" stroke-width="1.6"/></svg>';
    var av = document.querySelectorAll('.sr-av')[1], r = (av || pill).getBoundingClientRect();
    cur = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    cursor.style.translate = cur.x + 'px ' + cur.y + 'px';
    follow();
    cursor.animate([{ opacity: 0, scale: '.4', filter: 'blur(4px)' }, { opacity: 1, scale: '1', filter: 'blur(0px)' }], { duration: 360, easing: OUT });
    requestAnimationFrame(function () { if (stage) stage.classList.add('is-in'); });
  }
  async function play() {
    var me = run = { off: false }, slips = [], flights = [];
    begin();
    var p = pill.getBoundingClientRect();
    EdgeGlow.show({ x: p.left + p.width / 2, y: p.top + p.height / 2 });
    say(t('sum.reading', 'Reading the case…'));
    await wait(560); if (me.off) return;
    var picks = [].map.call(card.querySelectorAll('[data-pick]:not([data-quiet]), [data-pick-el]'), read).filter(function (q) { return q.target; })
      .sort(function (a, b) { return a.target.getBoundingClientRect().top - b.target.getBoundingClientRect().top; });
    for (var i = 0; i < picks.length; i++) {
      var to = scrollFor(picks[i]), ms = Math.max(540, Math.min(820, 460 + Math.abs(to - scrollY) * .13));
      var b = picks[i].target.getBoundingClientRect(), head = picks[i].phrase ? lines(picks[i].target, picks[i].phrase)[0] : { x: b.left, y: b.top, h: 0 };
      if (!head) continue;
      look('jog'); cursor.classList.remove('is-text');
      moveCursor(head.x, head.y + head.h / 2 - (to - scrollY), ms);
      await glide(to, ms, me); if (me.off) return;
      var slip = lift(picks[i]); if (!slip) continue;
      say(t('sum.pick', 'Picking key points') + ' ' + (i + 1) + '/' + picks.length);
      look('search'); cursor.classList.add('is-text');   // a text cursor while it selects, like a real one
      await sweep(slip, me); if (me.off) return;
      await wait(HOLD); if (me.off) return;
      EdgeGlow.pulse();
      flights.push(fly(slip, slips.length)); slips.push(slip);
    }
    look('wizard'); cursor.classList.remove('is-text');
    moveCursor(innerWidth / 2 + 76, slot().y - 24, 700);
    say(t('sum.gather', 'Putting it together…'));
    await Promise.all(flights); if (me.off) return;
    await wait(160); if (me.off) return;
    [cursor, clawd].forEach(function (e) { e.animate([{ opacity: 1, filter: 'blur(0px)' }, { opacity: 0, filter: 'blur(4px)' }], { duration: 260, fill: 'forwards' }); });
    /* the stack squares up, swells and melts while the card grows out of it */
    slips.forEach(function (s, j) {
      var up = s.end.translate.split(' ');
      s.box.animate([s.end,
        { translate: s.end.translate, scale: s.end.scale, rotate: '0deg', offset: .3, easing: 'cubic-bezier(.5, 0, .75, 0)' },
        { translate: up[0] + ' ' + (parseFloat(up[1]) - innerHeight * .16) + 'px', scale: String(s.end.scale * 1.5), rotate: '0deg', filter: 'blur(18px)', opacity: 0 }],
        { duration: 620, delay: (slips.length - j) * 12, fill: 'forwards' });
    });
    await wait(380); if (me.off) return;
    EdgeGlow.pulse();
    open(true);
  }
  function end() {   // leave the page as it was before the show
    if (run) run.off = true; run = null;
    EdgeGlow.hide(); running(false); main.inert = false;
    if (stage) { var s = stage; stage = null; s.classList.remove('is-in'); setTimeout(function () { s.remove(); }, 450); }
    scrollTo({ top: y0, behavior: 'instant' });
    rest();
  }

  /* ---------- the card ---------- */
  function open(grand) {
    if (state === 'run') { setTimeout(end, grand ? 260 : 0); }
    state = 'open';
    try { sessionStorage.setItem(KEY, '1'); } catch (e) {}
    scrim.hidden = false; card.scrollTop = 0; root.classList.add('sum-open');
    setTimeout(function () { if (state === 'open') { nav.inert = true; main.inert = true; } }, 300);
    card.focus({ preventScroll: true });
    if (calm.matches) return;
    scrim.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: 'ease-out' });
    var r = card.getBoundingClientRect(), p = pill.getBoundingClientRect(), dy = p.top - (grand ? 90 : 0) - (r.top + r.height / 2);
    card.animate([
      { translate: '0 ' + dy * (grand ? .6 : .2) + 'px', scale: grand ? '.32 .2' : '.94', opacity: 0, filter: 'blur(' + (grand ? 24 : 10) + 'px)' },
      { opacity: 1, offset: .35 },
      { translate: '0 0', scale: '1', opacity: 1, filter: 'blur(0px)' }], { duration: grand ? 820 : 460, easing: OUT });
    [].forEach.call(card.querySelectorAll('[data-in]'), function (e, i) {
      e.animate([{ opacity: 0, translate: '0 14px', filter: 'blur(8px)' }, { opacity: 1, translate: '0 0', filter: 'blur(0px)' }],
        { duration: 620, delay: (grand ? 260 : 60) + i * (grand ? 70 : 25), easing: OUT, fill: 'backwards' });
    });
  }
  function close(then) {
    if (state !== 'open') return;
    state = 'idle'; if (light) light.wake(); nav.inert = main.inert = false; root.classList.remove('sum-open');
    var fin = function () { scrim.hidden = true; if (then) then(); else pill.focus({ preventScroll: true }); };
    if (calm.matches) return fin();
    card.animate([{ translate: '0 0', scale: '1', filter: 'blur(0px)' }, { translate: '0 24px', scale: '.96', filter: 'blur(10px)' }], { duration: 200, easing: 'ease-in' });
    scrim.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'ease-in', fill: 'forwards' }).finished.then(function (a) { fin(); a.cancel(); });
  }
  function jump(src) {   // from a point in the card to the place it came from
    var go = src.dataset.go && main.querySelector(src.dataset.go), pick = go ? { target: go } : read(src); if (!pick.target) return;
    close(function () {
      if (window.CaseReveal) CaseReveal.flush();
      var to = scrollFor(pick);
      (calm.matches ? (scrollTo({ top: to, behavior: 'instant' }), Promise.resolve()) : glide(to, 700)).then(function () {
        if (go || stage || state !== 'idle') return;
        var layer = el('sum-stage sum-stage--mark', document.body), keep = stage; stage = layer;
        var slip = lift(pick); stage = keep; if (!slip) return layer.remove();
        slip.box.style.top = slip.y + scrollY + 'px'; layer.classList.add('is-page');
        sweep(slip).then(function () { return wait(1500); }).then(function () {
          layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'forwards' }).finished.then(function () { layer.remove(); });
        });
      });
    });
  }

  /* ---------- input ---------- */
  function seen() { try { return sessionStorage.getItem(KEY); } catch (e) { return null; } }
  function press() {
    if (state === 'run') return open(false);
    if (state === 'open') return;
    if (calm.matches || seen() || !Element.prototype.animate) { return open(false); }
    play();
  }
  pill.addEventListener('click', press);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { if (state === 'run') open(false); else close(); }
    if (e.key === 'Tab' && state === 'open') {   // keep focus in the card
      var f = card.querySelectorAll('button'), a = f[0], z = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === a || document.activeElement === card)) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    }
  });
  scrim.addEventListener('click', function (e) {
    if (e.target === scrim || e.target.closest('.sum-close')) return close();
    if (e.target.closest('.sum-replay')) return close(play);
    var j = e.target.closest('.sum-jump'); if (j) jump(j.closest('[data-pick], [data-pick-el]'));
  });
  function hold(e) { if (!card.contains(e.target) || card.scrollHeight <= card.clientHeight) e.preventDefault(); }   // the page behind stays put
  scrim.addEventListener('wheel', hold, { passive: false }); scrim.addEventListener('touchmove', hold, { passive: false });
})();
