/* Dropdown of the top-left pill (css/base/pill-menu.css): hover the page label and a dark Figma menu drops out. Shared by home (sections,
   js/pages/section-indicator.js) and the case pages (projects, js/base/case-nav.js).
   PillMenu.attach({ pill, trigger, menu }): menu = .pl-sec-menu with .pl-sec-item children. Returns { close }.
   Mouse: hover opens. Touch: tap toggles. Keyboard: Enter / Space / Down opens and focuses the first item, Escape closes. */
(function () {
  'use strict';
  window.PillMenu = { attach: function (o) {
    var pill = o.pill, trigger = o.trigger, menu = o.menu, timer = 0;
    function open() {
      clearTimeout(timer);
      menu.style.setProperty('--mx', trigger.offsetLeft + 'px');
      pill.classList.add('is-sec-open'); trigger.classList.add('is-open'); trigger.setAttribute('aria-expanded', 'true');
    }
    function close() {
      clearTimeout(timer);
      pill.classList.remove('is-sec-open'); trigger.classList.remove('is-open'); trigger.setAttribute('aria-expanded', 'false');
    }
    trigger.setAttribute('aria-expanded', 'false');
    [trigger, menu].forEach(function (el) {
      el.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'touch') open(); });
      el.addEventListener('pointerleave', function (e) { if (e.pointerType !== 'touch') { clearTimeout(timer); timer = setTimeout(close, 180); } });
    });
    trigger.addEventListener('click', function () { pill.classList.contains('is-sec-open') ? close() : open(); });
    trigger.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'ArrowDown') return;
      e.preventDefault(); open();
      var first = menu.querySelector('.pl-sec-item'); if (first) first.focus();
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    document.addEventListener('pointerdown', function (e) { if (!pill.contains(e.target)) close(); });
    window.addEventListener('scroll', function () { if (!menu.matches(':hover')) close(); }, { passive: true });
    return { close: close };
  } };
})();
