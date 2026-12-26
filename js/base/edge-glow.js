/* Screen-edge glow in the style of Apple Intelligence: a soft band of drifting colours around the viewport, thicker in the corners, that
   blooms outwards from a point. One WebGL shader on a half-size canvas (a glow has no fine detail), running only between show() and hide().
   EdgeGlow.show({x, y}) starts from that point · .pulse() swells once · .hide() fades out and stops the loop.
   The corner blur is CSS (.edge-blur in css/base/case-summary.css). No WebGL: the CSS class .edge-glow--flat draws a static inner glow. */
(function () {
  'use strict';
  var FRAG = 'precision mediump float;uniform vec2 R,O;uniform float T,V,L,P,K,C;' +
    'float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}' +
    'float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}' +
    'vec3 c(float i){return i<.5?vec3(.74,.51,.95):i<1.5?vec3(.96,.55,.82):i<2.5?vec3(1.,.40,.47):i<3.5?vec3(1.,.70,.38):i<4.5?vec3(.42,.72,1.):vec3(.45,.50,1.);}' +
    'vec3 pal(float u){u=fract(u)*6.;float i=floor(u);float j=mod(i+1.,6.);return mix(c(i),c(j),smoothstep(0.,1.,u-i));}' +
    'void main(){vec2 p=vec2(gl_FragCoord.x,K-gl_FragCoord.y)*2.;vec2 q=abs(p-R*.5)-R*.5+C;' +
    'float d=max(0.,C-length(max(q,0.))-min(max(q.x,q.y),0.));' +
    'vec2 e=min(p,R-p);float corner=exp(-length(e)/220.);' +
    'float a=n(p*.0042+vec2(T*.35,-T*.27)),b=n(p*.0075+vec2(-T*.5,T*.4)+7.);' +
    'float w=(7.+30.*a*a+16.*b)*(1.+.7*corner)*(1.+.7*P);' +
    'float g=.92*exp(-d/w)+.22*exp(-d*d/60.);' +
    'float m=length(R),s=length(p-O)/m,open=smoothstep(V,V-.22,s);' +
    'float r=(s-V+.06)/.055,ring=exp(-r*r)*max(0.,1.-V)*.34;' +
    'vec2 v=(p-R*.5)/R;float u=atan(v.y,v.x)/6.2832+T*.07+a*.3;' +
    'float A=clamp(g*open+ring,0.,1.)*L;gl_FragColor=vec4(pal(u)*A,A);}';
  var cv, gl, U = {}, raf = 0, t0 = 0, last = 0, on = false, level = 0, front = 0, pulse = 0, org = { x: 0, y: 0 };

  function init() {
    cv = document.createElement('canvas'); cv.className = 'edge-glow'; cv.setAttribute('aria-hidden', 'true');
    document.body.appendChild(cv);
    gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) { cv.classList.add('edge-glow--flat'); return; }
    var pr = gl.createProgram();
    [[gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}'], [gl.FRAGMENT_SHADER, FRAG]].forEach(function (s) {
      var sh = gl.createShader(s[0]); gl.shaderSource(sh, s[1]); gl.compileShader(sh); gl.attachShader(pr, sh);
    });
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { gl = null; cv.classList.add('edge-glow--flat'); return; }
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'a');
    gl.vertexAttribPointer(gl.getAttribLocation(pr, 'a'), 2, gl.FLOAT, false, 0, 0);
    ['R', 'O', 'T', 'V', 'L', 'P', 'K', 'C'].forEach(function (k) { U[k] = gl.getUniformLocation(pr, k); });
  }
  function frame(now) {
    var dt = Math.min(.05, (now - last) / 1000), W = cv.clientWidth, H = cv.clientHeight, cw = Math.ceil(W / 2), ch = Math.ceil(H / 2);
    last = now;
    level += ((on ? 1 : 0) - level) * (1 - Math.exp(-dt * (on ? 9 : 5)));
    front = Math.min(1.4, front + dt * 1.25);
    pulse *= Math.exp(-dt * 3.2);
    if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; gl.viewport(0, 0, cw, ch); }
    gl.uniform2f(U.R, W, H); gl.uniform2f(U.O, org.x, org.y); gl.uniform1f(U.T, (now - t0) / 1000);
    gl.uniform1f(U.V, front); gl.uniform1f(U.L, level); gl.uniform1f(U.P, pulse); gl.uniform1f(U.K, ch);
    gl.uniform1f(U.C, Math.max(56, Math.min(104, Math.min(W, H) * .14)));   // corner radius of the frame
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!on && level < .01) { raf = 0; cv.style.visibility = 'hidden'; return; }
    raf = requestAnimationFrame(frame);
  }
  window.EdgeGlow = {
    show: function (p) {
      if (!cv) init();
      on = true; org = p || { x: innerWidth / 2, y: innerHeight }; front = 0; cv.style.visibility = 'visible';
      if (!gl) { cv.style.opacity = 1; return; }
      t0 = t0 || performance.now(); last = performance.now(); if (!raf) raf = requestAnimationFrame(frame);
    },
    pulse: function () { pulse = 1; },
    hide: function () { on = false; if (cv && !gl) cv.style.opacity = 0; }
  };
})();
