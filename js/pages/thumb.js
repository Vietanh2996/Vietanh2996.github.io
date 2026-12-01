/* Cursor layer: viewport-size vars for the wander keyframes. (The visitor's own cursor is the OS cursor with the green arrow, css only.) */
(function () {
  'use strict';
  var layer = document.getElementById('cursor-layer');
  if (!layer) return;
  function layerW() { return layer.clientWidth || document.documentElement.clientWidth; }   // phones: the layer is a 0x0 box (mobile.css, Safari 26 bar tint), so fall back to the viewport
  function layerH() { return layer.clientHeight || window.innerHeight; }

  function sizeVars() {
    layer.style.setProperty('--vw', layerW() + 'px');
    layer.style.setProperty('--vh', layerH() + 'px');
  }
  sizeVars();
  window.addEventListener('resize', sizeVars);
  if (window.ResizeObserver) new ResizeObserver(sizeVars).observe(layer);

})();
