/* One size for the fake Figma chrome (top bars, toolbar, zoom) on every page: home reads it in js/pages/fit-stage.js (--chrome-scale),
   case pages in js/base/case-nav.js (--s). Width only, so a low window doesn't shrink it: viewport / 1920, never under .75 (13px
   labels stay readable), never above .9. Phones (<= 767px): .8, less on narrow ones (viewport / 469) so home's two top bars
   never touch, floor .668. CSS fallback: css/base/case-nav.css. */
window.chromeScale = function () {
  'use strict';
  if (window.matchMedia('(max-width: 767px)').matches) return Math.min(.8, Math.max(.668, window.innerWidth / 469));
  return Math.min(.9, Math.max(.75, window.innerWidth / 1920));
};
