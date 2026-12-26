/* Clawd rides along with the Claude cursor on Home (.cursor--yellow .cursor-clawd), in place of a name chip. Art: assets/shared/clawd (see NOTICE.md there).
   A few times a second it reads where the cursor is: fast = one of RUN (turned the way it goes), dropping off a hero image (.he-fly) = carry,
   slow = one of CALM. Each list is dealt like shuffled cards, so no look comes back before the others had a turn. Only the look on show is loaded.
   Hidden under reduced motion (thumb.css), so nothing runs then. */
(function () {
  'use strict';
  var c = document.querySelector('.cursor--yellow'), box = c && c.querySelector('.cursor-clawd');
  if (!box || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var CALM = ['think', 'coffee', 'dance', 'search', 'paper', 'tune', 'typing', 'yoga', 'cube', 'wink', 'flashlight', 'doze',
    'boxing', 'hoops', 'crab', 'power', 'toilet', 'matrix', 'chop', 'butt', 'conduct', 'roid', 'katana', 'dizzy', 'rain', 'fart', 'tongue', 'flame'];
  var RUN = ['jog', 'kickflip', 'surf', 'wheelbarrow', 'dino', 'gatling'];
  var TICK = 200, FAST = 260, STAY = { calm: 4200, run: 2000, carry: 600 };   // ms, px/s, shortest time a look stays
  var decks = {}, mode = '', since = 0, look = '', last = null, lastT = 0;

  function deal(key, list) {
    var d = decks[key];
    if (!d || !d.length) {
      d = decks[key] = list.slice();
      for (var i = d.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = d[i]; d[i] = d[j]; d[j] = t; }
      if (d[d.length - 1] === look && d.length > 1) d.unshift(d.pop());   // a new deck never opens with the look on show
    }
    return d.pop();
  }
  function wear(name) {
    look = name;
    var im = new Image(); im.alt = ''; im.src = 'assets/shared/clawd/' + name + '.svg';
    function on() { if (look === name) { box.replaceChildren(im); box.dataset.look = name; } }
    im.decode ? im.decode().then(on, function () {}) : (im.onload = on);
  }
  function tick() {
    if (document.hidden) { last = null; return; }
    var cs = getComputedStyle(c); if (cs.visibility === 'hidden') { last = null; return; }
    var v = cs.translate.split(' '), p = { x: parseFloat(v[0]) || 0, y: parseFloat(v[1]) || 0 }, now = performance.now();
    if (!last) { last = p; lastT = now; if (!look) { mode = 'calm'; since = now; wear(deal('calm', CALM)); } return; }
    var dt = (now - lastT) / 1000, vx = (p.x - last.x) / dt, vy = (p.y - last.y) / dt, speed = Math.hypot(vx, vy);
    last = p; lastT = now;
    var next = c.classList.contains('he-fly') ? 'carry' : speed > FAST * (mode === 'run' ? .6 : 1) ? 'run' : 'calm';   // lower bar to keep running than to start: no flicker
    if (next !== mode ? now - since > STAY[mode] || next === 'carry' : mode === 'calm' && now - since > STAY.calm * 1.6) {
      mode = next; since = now;
      wear(next === 'carry' ? 'carry' : deal(next, next === 'run' ? RUN : CALM));
    }
    if (mode === 'calm') box.classList.remove('is-left');
    else if (Math.abs(vx) > 60) box.classList.toggle('is-left', vx < 0);
    var lag = Math.min(1, speed / 900) * 26 / (speed || 1);   // trails a little behind, like on a soft leash
    box.style.translate = (-vx * lag).toFixed(1) + 'px ' + (-vy * lag).toFixed(1) + 'px';
  }
  setInterval(tick, TICK); tick();
})();
