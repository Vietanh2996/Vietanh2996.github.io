/* Share button (top-right chrome, .sr-share): opens a small popup (#share-pop) with the site link and a Copy button.
   Closes on outside click or Escape. The link is the public URL from og:url, so it is right even on localhost. */
(function () {
  'use strict';
  var btn = document.querySelector('.sr-share'), pop = document.getElementById('share-pop');
  if (!btn || !pop) return;
  var url = pop.querySelector('.shp-url'), copy = pop.querySelector('.shp-copy'), resetT;
  var og = document.querySelector('meta[property="og:url"]');
  if (og) url.value = og.content;

  function t(k, f) { return window.I18N ? I18N.t(k, f) : f; }
  function say(text) {   // label swap, out of a blur
    if (copy.textContent === text) return;
    copy.textContent = text;
    if (copy.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) copy.animate([{ color: 'transparent', filter: 'blur(4px)' }, { filter: 'blur(0px)' }], { duration: 250, easing: 'ease-out' });
  }
  function open(on) {
    pop.hidden = !on; btn.setAttribute('aria-expanded', on);
    if (on) { url.focus(); url.select(); }
    else { clearTimeout(resetT); say(t('share.copy', 'Copy link')); }
  }
  btn.addEventListener('click', function () { open(pop.hidden); });
  document.addEventListener('pointerdown', function (e) { if (!pop.hidden && !pop.contains(e.target) && !btn.contains(e.target)) open(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !pop.hidden) { open(false); btn.focus(); } });

  copy.addEventListener('click', function () {
    function done() {
      say(t('share.copied', 'Copied'));
      clearTimeout(resetT); resetT = setTimeout(function () { say(t('share.copy', 'Copy link')); }, 2000);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url.value).then(done, fallback);
    else fallback();
    function fallback() { url.select(); try { document.execCommand('copy'); done(); } catch (e) {} }
  });
})();
