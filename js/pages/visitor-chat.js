/* Visitor chat (reusable pattern): a note typed into a chat chip on the visitor's own green cursor, the same chip, size and typing
   as the Việt Anh cursor's hints (js/pages/cursor-guide.js). Style: .cursor--you in css/pages/thumb.css.
   Use it two ways:
     - markup: data-chat="English text" on any element, plus data-chat-key="<lang.js key>" when it needs a Vietnamese version.
       Hovering it (mouse only) types the text; leaving, pressing or opening a dialog hides it.
       Used by: the testimonial names / companies, the "coming soon" Design folders and Engineering cards.
     - script: VisitorChat.show(text, { x, y, hold, type }) / VisitorChat.hide(). hold = ms to keep it after typing, then it is erased.
       Used here for the language toggle: switching to Vietnamese says the VI copy is still being rewritten.
   The chip follows the mouse; on touch it sits where the tap was. Opens left / above when there is no room right / below. */
(function () {
  'use strict';
  var layer = document.getElementById('cursor-layer');
  if (!layer) return;
  var mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
  var chat = document.createElement('div');
  chat.className = 'cursor cursor--you'; chat.setAttribute('aria-hidden', 'true');
  chat.innerHTML = '<span class="cursor-chip is-chat"></span>';
  layer.appendChild(chat);
  var chip = chat.firstChild, x = -999, y = -999, hideT = 0, owner = '';

  var msg = document.createElement('span'); msg.className = 'cg-msg'; chip.appendChild(msg);   // caret: .cg-msg::after (css/base/theme.css)
  var stepT = 0, reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function fit() {   // flip to the left / above when the chip would leave the window
    chip.classList.remove('is-flip', 'is-up');
    var r = chip.getBoundingClientRect(), w = document.documentElement.clientWidth, h = document.documentElement.clientHeight;
    if (r.right > w - 8) chip.classList.add('is-flip');
    if (r.bottom > h - 8) chip.classList.add('is-up');
  }
  function move() { chat.style.translate = (x - 5.7) + 'px ' + (y - 5.8) + 'px'; }
  /* typed like the Việt Anh cursor's hint (js/pages/cursor-guide.js): the chip grows with the text (wraps at max-width);
     which side it opens on is decided once on the full text, and is not re-checked while typing.
     The same text again (next card with the same note, or back within AGAIN ms of it going away) shows at once, no re-typing;
     a different text, or the same one after the mouse stayed away a while, is typed from the start.
     holdMs: stays that long after typing, then erases and goes away. */
  var AGAIN = 4000, last = '', goneAt = 0;
  function show(text, who, holdMs, typeMs) {
    clearTimeout(hideT);
    var same = text === last && (owner || Date.now() - goneAt < AGAIN);
    owner = who; last = text;
    chat.classList.add('is-on');
    function done() { if (holdMs) hideT = setTimeout(function () { erase(who); }, holdMs); }
    if (same && msg.textContent === text) return done();     // already fully there
    clearTimeout(stepT);
    msg.textContent = text; move(); fit();   // flip / up decided on the full text, then the chip grows with the letters
    if (reduced || same) return done();
    var i = 0; msg.textContent = '';
    (function step() {
      msg.textContent = text.slice(0, ++i);
      if (i < text.length) stepT = setTimeout(step, typeMs || 40); else done();
    })();
  }
  function erase(who) {
    if (who !== owner) return;
    if (reduced) return hide(who);
    (function step() {
      var t = msg.textContent; msg.textContent = t.slice(0, -1);
      if (t.length > 1) stepT = setTimeout(step, 18); else { last = ''; hide(who); }   // erased on purpose: next time types again
    })();
  }
  function hide(who) {
    if (who && who !== owner) return;
    clearTimeout(hideT); clearTimeout(stepT);
    if (msg.textContent !== last) last = '';   // left mid-typing: type it again next time
    owner = ''; goneAt = Date.now(); chat.classList.remove('is-on');
  }

  document.addEventListener('pointermove', function (e) {
    x = e.clientX; y = e.clientY;
    if (owner && mouse) move();
  }, { passive: true });

  /* 1. data-chat hover (mouse only) */
  var tr = function (k, en) { return k && window.I18N ? I18N.t(k, en) : en; };
  var on = null;
  if (mouse) {
    document.addEventListener('pointerover', function (e) {
      var el = e.target.closest && e.target.closest('[data-chat]');
      if (!el || el === on || document.querySelector('dialog[open]')) return;
      on = el; x = e.clientX; y = e.clientY;
      show(tr(el.dataset.chatKey, el.dataset.chat), 'hover', 0, 28);
    });
    document.addEventListener('pointerout', function (e) {
      if (!on || on.contains(e.relatedTarget)) return;
      on = null; hide('hover');
    });
    document.addEventListener('pointerdown', function () { if (owner === 'hover') hide('hover'); }, true);   // click / drag (testimonial deck)
  }

  /* 2. switched to Vietnamese with the toggle: say the VI copy is a draft. The click gives the spot (tap point on phones). */
  var btn = document.querySelector('.lang-toggle');
  if (btn) btn.addEventListener('click', function (e) {
    if (e.clientX || e.clientY) { x = e.clientX; y = e.clientY; }
    else { var r = btn.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + r.height / 2; }   // keyboard
    setTimeout(function () {   // lang.js has switched by now (its listener runs first)
      if (window.I18N && I18N.lang === 'vi') show('Bản tiếng Việt đang được viết lại nên câu chữ có thể hơi lủng củng, mình sẽ sớm cập nhật bản hoàn chỉnh nhé.', 'vi', 4000, 40);
      else hide('vi');
    }, 0);
  });

  window.VisitorChat = {
    show: function (text, o) { o = o || {}; if (o.x != null) { x = o.x; y = o.y; } show(text, 'api', o.hold || 0, o.type); },
    hide: function () { hide(); }
  };
})();
