/* Light running around a rounded button: a hairline of colour, two soft streaks travelling along it, and a halo that fades out below.
   Rim, streaks and halo come from one distance field in one shader, so there is no seam between border and blur (dithered: no banding).
   After SpecularButton (React Bits): the walk along the rim, the streak window and the steering towards the pointer are its idea.
   PillLight.attach(el, { busy: fn, paused: fn }): busy() = faster and brighter, paused() = stop drawing. Adds a <canvas class="pill-light"> to el;
   Returns { wake, move(otherEl, spread) }. el.classList gets .has-light once it draws (without WebGL the CSS edge stays). Reduced motion: one still frame. */
(function () {
  'use strict';
  var PAD = 48, PROX = 220;
  var FRAG = 'precision highp float;uniform vec2 H;uniform float R,X,A,B,T,G;' +
    'float box(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}' +
    'float loop(vec2 p,vec2 b,float r){vec2 n=b-r;float c=1.5707963*r,k=n.x+n.y+c;vec2 a=abs(p),q=a-n;' +
    'float s=q.x>0.&&q.y>0.?n.y+atan(q.y,q.x)*r:(q.x>q.y?min(a.y,n.y):n.y+c+n.x-min(a.x,n.x));' +
    'if(p.x<0.)s=p.y>=0.?2.*k-s:2.*k+s;else if(p.y<0.)s=4.*k-s;return s/(4.*k);}' +
    'float lobe(float s,float c,float w){float g=abs(fract(s-c+.5)-.5);return exp(-g*g/(w*w));}' +
    'vec3 c(float i){return i<.5?vec3(.49,.55,1.):i<1.5?vec3(.74,.51,.95):i<2.5?vec3(1.,.47,.69):i<3.5?vec3(1.,.42,.47):i<4.5?vec3(1.,.70,.38):vec3(.42,.72,1.);}' +
    'vec3 pal(float u){u=fract(u)*6.;float i=floor(u);return mix(c(i),c(mod(i+1.,6.)),smoothstep(0.,1.,u-i));}' +
    'void main(){vec2 p=gl_FragCoord.xy/X-H-' + PAD + '.;float aa=.6/X,d=box(p,H,R),s=loop(p,H,R);' +
    'float l=lobe(s,A,.11)+.6*lobe(s,A+.5,.11);' +
    'float w=1.05,rim=smoothstep(-w-aa,-w+aa,d)*(1.-smoothstep(-aa,aa,d));' +
    'float out_=smoothstep(-aa,aa,d);' +
    'vec2 o=p+vec2(0.,5.);float e=max(0.,box(o,H,R));' +
    'float halo=out_*(.42*exp(-e*e/G)+.34*exp(-e*e/70.))*(.38+.62*min(l,1.));' +
    'float inner=(1.-out_)*.16*l*exp(d/5.);' +
    'float a=clamp(rim*(.5+.5*min(l,1.))+(halo+inner)*(1.+.45*B),0.,1.);' +
    'float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;a=clamp(a+n*step(.002,a)/170.,0.,1.);' +
    'vec3 k=mix(pal(s-T),vec3(1.),rim*.35*smoothstep(.7,1.,l));gl_FragColor=vec4(k*a,a);}';

  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function wrap(v) { return v - Math.floor(v); }
  function loopAt(x, y, hx, hy, r) {   // the same walk as loop() in the shader: 0..1 around the rim
    var nx = hx - r, ny = hy - r, c = Math.PI / 2 * r, k = nx + ny + c, ax = Math.abs(x), ay = Math.abs(y), qx = ax - nx, qy = ay - ny, s;
    s = qx > 0 && qy > 0 ? ny + Math.atan2(qy, qx) * r : qx > qy ? Math.min(ay, ny) : ny + c + nx - Math.min(ax, nx);
    if (x < 0) s = y >= 0 ? 2 * k - s : 2 * k + s; else if (y < 0) s = 4 * k - s;
    return wrap(s / (4 * k));
  }
  function attach(el, o) {
    var cv = document.createElement('canvas'), gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) return;
    var pr = gl.createProgram();
    [[gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}'], [gl.FRAGMENT_SHADER, FRAG]].forEach(function (s) {
      var sh = gl.createShader(s[0]); gl.shaderSource(sh, s[1]); gl.compileShader(sh); gl.attachShader(pr, sh);
    });
    gl.bindAttribLocation(pr, 0, 'a'); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
    gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    var U = {}, soft = 420; ['H', 'R', 'X', 'A', 'B', 'T', 'G'].forEach(function (k) { U[k] = gl.getUniformLocation(pr, k); });
    cv.className = 'pill-light'; cv.setAttribute('aria-hidden', 'true'); cv.style.inset = -PAD + 'px';
    el.appendChild(cv); el.classList.add('has-light');

    var calm = matchMedia('(prefers-reduced-motion: reduce)'), w = 1, h = 1, r = 1, x = 1, spot = .4, turn = 0, speed = .1, busy = 0, raf = 0, last = 0, mouse = null;
    function draw() {
      gl.viewport(0, 0, cv.width, cv.height);
      gl.uniform2f(U.H, w / 2, h / 2); gl.uniform1f(U.R, r); gl.uniform1f(U.X, x); gl.uniform1f(U.A, spot); gl.uniform1f(U.B, busy); gl.uniform1f(U.T, turn); gl.uniform1f(U.G, soft);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    function measure() {
      w = Math.max(1, el.offsetWidth); h = Math.max(1, el.offsetHeight); r = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, w / 2, h / 2);
      x = clamp(devicePixelRatio || 1, 1.5, 3);
      cv.style.width = w + PAD * 2 + 'px'; cv.style.height = h + PAD * 2 + 'px';
      cv.width = Math.round((w + PAD * 2) * x); cv.height = Math.round((h + PAD * 2) * x); draw();
    }
    function steer() {   // where the pointer pulls the streak, and how hard (0 = far away). Inside, the nearest edge would flip at the middle, so the deeper the pointer the more it aims along the line from the centre
      if (!mouse || busy > .5) return null;
      var b = el.getBoundingClientRect(), k = b.width / w || 1, mx = (mouse.x - b.left - b.width / 2) / k, my = (b.top + b.height / 2 - mouse.y) / k;
      var far = Math.hypot(Math.max(Math.abs(mx) - w / 2, 0), Math.max(Math.abs(my) - h / 2, 0)), t = clamp(1 - far / PROX, 0, 1);
      if (!t) return null;
      var at = loopAt(mx, my, w / 2, h / 2, r);
      if (!far) {
        var g = Math.min(w / 2 / Math.max(Math.abs(mx), .01), h / 2 / Math.max(Math.abs(my), .01)), ray = loopAt(mx * g, my * g, w / 2, h / 2, r);
        var q = clamp(Math.min(w / 2 - Math.abs(mx), h / 2 - Math.abs(my)) / (h * .3), 0, 1), df = ray - at; df -= Math.round(df);
        at = wrap(at + df * q * q * (3 - 2 * q));
      }
      return { spot: at, near: t * t * (3 - 2 * t) };
    }
    function frame(now) {
      raf = 0; if (o.paused()) { last = 0; return; }
      var dt = last ? Math.min(.05, (now - last) / 1000) : 1 / 60, to = o.busy() ? 1 : 0, a = steer(); last = now;
      busy += (to - busy) * (1 - Math.exp(-dt * 3));
      speed += ((a ? .1 * (1 - a.near) : .1 + .16 * to) - speed) * (1 - Math.exp(-dt * 4));
      spot = wrap(spot + speed * dt); turn = wrap(turn + dt * (.05 + .08 * busy));
      if (a) { var d = a.spot - spot; d -= Math.round(d); spot = wrap(spot + d * a.near * (1 - Math.exp(-dt * 5))); }
      draw(); raf = requestAnimationFrame(frame);
    }
    function wake() { if (!raf && !calm.matches) { last = 0; raf = requestAnimationFrame(frame); } }
    var ro = new ResizeObserver(measure); ro.observe(el); measure(); wake();
    addEventListener('pointermove', function (e) { mouse = e.pointerType === 'mouse' ? { x: e.clientX, y: e.clientY } : null; }, { passive: true });
    document.documentElement.addEventListener('pointerleave', function () { mouse = null; });
    function move(to, spread) {   // same light, other box; spread = how far the halo reaches (420 = ~40px, 200 = ~28px)
      soft = spread || 420;
      if (to === el) return draw();
      ro.unobserve(el); el.classList.remove('has-light');
      el = to; el.appendChild(cv); el.classList.add('has-light'); ro.observe(el); measure();
    }
    return { wake: wake, move: move };
  }
  window.PillLight = { attach: attach };
})();
