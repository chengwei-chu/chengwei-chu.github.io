var ASSET_BASE = 'https://cdn.jsdelivr.net/gh/chengwei-chu/chengwei-chu.github.io@main/';


(function(){
  var section = document.getElementById('about');
  var canvas = document.getElementById('about-hands');
  if (!section || !canvas) return;
  var ctx = canvas.getContext('2d');
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* each crop frames one complete hand (bbox + margin), all 2.08:1 */
  var SRC = {
    LA: [0.000, 0.083, 0.455, 0.387],
    RA: [0.519, 0.039, 0.481, 0.409],
    LB: [0.000, 0.551, 0.462, 0.392],
    RB: [0.533, 0.527, 0.465, 0.396]
  };
  var tiles = {};
  var W = 0, H = 0, DPR = 1, step = 0, rowStep = 0, R = 0, cols = 0, rows = 0;
  var fieldA, fieldB, ctxA, ctxB, dataA, dataB;
  var LOOP = 20;
  var raf = 0, running = false, t0 = 0;

  function hash(a, b) {
    var s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return s - Math.floor(s);
  }
  function smooth(a, b, x) {
    var t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  }
  function mixAt(t, on, off, dur) {
    return smooth(on, on + dur, t) * (1 - smooth(off, off + dur, t));
  }

  var img = new Image();
  img.crossOrigin = 'anonymous';

  function sliceTiles() {
    var sw = img.naturalWidth, sh = img.naturalHeight;
    Object.keys(SRC).forEach(function (k) {
      var r = SRC[k];
      var tw = 420;
      var th = Math.max(1, Math.round(tw * (r[3] * sh) / (r[2] * sw)));
      var c = document.createElement('canvas');
      c.width = tw; c.height = th;
      var cc = c.getContext('2d');
      cc.imageSmoothingEnabled = true;
      cc.imageSmoothingQuality = 'high';
      cc.drawImage(img, r[0] * sw, r[1] * sh, r[2] * sw, r[3] * sh, 0, 0, tw, th);
      tiles[k] = c;
    });
    resize();
    if (reduced) render(7.2); else if (handsVisible) start();
  }

  function resize() {
    var r = section.getBoundingClientRect();
    W = Math.max(1, Math.round(r.width));
    H = Math.max(1, Math.round(r.height));
    DPR = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    step = Math.max(5, W / 205);
    rowStep = step * 1.25;
    cols = Math.ceil(W / step);
    rows = Math.ceil(H / rowStep);
    R = step * 0.46;
    fieldA = document.createElement('canvas'); fieldA.width = cols; fieldA.height = rows;
    fieldB = document.createElement('canvas'); fieldB.width = cols; fieldB.height = rows;
    ctxA = fieldA.getContext('2d', { willReadFrequently: true });
    ctxB = fieldB.getContext('2d', { willReadFrequently: true });
  }

  function handParams(t, left) {
    var ph = left ? 0 : Math.PI;
    var a = 2 * Math.PI * t / LOOP;
    var portrait = H > W;
    var hw = W * (portrait ? 0.58 : 0.42);
    var tile = tiles.LA || tiles.LB;
    var hh = tile ? hw * (tile.height / tile.width) : hw * 0.48;
    var cy = H * (portrait ? 0.90 : 0.83);
    var reach = (0.035 * Math.sin(a + ph) + 0.012 * Math.sin(2 * a + 1.3 + ph)) * W;
    var scale = 1 + 0.07 * Math.sin(a + 0.9 + ph);
    var rot = (left ? 1 : -1) * 0.045 * Math.sin(a + 2.1 + ph);
    var x = left ? reach - W * 0.045 : W - hw + W * 0.045 - reach;
    return { x: x, y: cy - hh * 0.5, w: hw, h: hh, cx: left ? x : x + hw, cy: cy, rot: rot, scale: scale };
  }

  function drawHandField(t, fieldCtx, pose) {
    fieldCtx.setTransform(1, 0, 0, 1, 0, 0);
    fieldCtx.fillStyle = '#fff';
    fieldCtx.fillRect(0, 0, cols, rows);
    fieldCtx.setTransform(cols / W, 0, 0, rows / H, 0, 0);
    [true, false].forEach(function (left) {
      var p = handParams(t, left);
      var tile = tiles[(left ? 'L' : 'R') + pose];
      if (!tile) return;
      fieldCtx.save();
      fieldCtx.translate(p.cx, p.cy);
      fieldCtx.rotate(p.rot);
      fieldCtx.scale(p.scale, p.scale);
      fieldCtx.translate(-p.cx, -p.cy);
      fieldCtx.drawImage(tile, p.x, p.y, p.w, p.h);
      fieldCtx.restore();
    });
  }

  function render(t) {
    t = ((t % LOOP) + LOOP) % LOOP;
    if (!fieldA || !tiles.LA) return;

    drawHandField(t, ctxA, 'A');
    drawHandField(t, ctxB, 'B');
    dataA = ctxA.getImageData(0, 0, cols, rows).data;
    dataB = ctxB.getImageData(0, 0, cols, rows).data;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

    var tick = Math.floor(t * 7);
    var mL = mixAt(t, 6.2, 14.6, 1.6);
    var mR = mixAt(t, 2.4, 10.4, 1.6);
    var groups = [[], [], [], [], []];
    var levels = [0, 0.26, 0.52, 0.78, 1];

    for (var j = 0; j < rows; j++) {
      var rowShift = hash(j, tick) > 0.965 ? Math.round((hash(tick, j) - 0.5) * 8) : 0;
      var y = (j + 0.5) * rowStep;
      for (var i = 0; i < cols; i++) {
        var i2 = Math.max(0, Math.min(cols - 1, i - rowShift));
        var idx = (j * cols + i2) * 4;
        var seed = 0.55 * hash(i, j) + 0.45 * hash(j * 3.1, 7.7);
        var m = i < cols * 0.5 ? mL : mR;
        var useB = seed < m;
        var lum = (useB ? dataB : dataA)[idx] / 255;
        var v = Math.max(0, Math.min(1, (1 - lum - 0.16) / 0.42));
        if (m > 0.001 && m < 0.999 && Math.abs(seed - m) < 0.12) {
          v *= Math.abs(seed - m) / 0.12;
          if (hash(i + tick, j) <= 0.4) v *= 0.3;
        }
        v *= 0.86 + 0.14 * Math.sin(t * 3.2 + seed * 40);
        if (v <= 0.01) continue;
        var lv = 0;
        for (var k = 1; k < levels.length; k++) if (v >= levels[k] - 0.13) lv = k;
        if (!lv) continue;
        groups[lv].push((i + 0.5) * step, y);
      }
    }

    ctx.fillStyle = '#0d0d0d';
    for (var l = 1; l < groups.length; l++) {
      var pts = groups[l];
      if (!pts.length) continue;
      var rad = l === 1 ? R * 0.38 : R * (l / 4);
      ctx.beginPath();
      for (var n = 0; n < pts.length; n += 2) {
        ctx.moveTo(pts[n] + rad, pts[n + 1]);
        ctx.arc(pts[n], pts[n + 1], rad, 0, Math.PI * 2);
      }
      ctx.fill();
    }
  }

  function frame(now) {
    if (!running) return;
    render((now - t0) / 1000);
    raf = requestAnimationFrame(frame);
  }
  function start() {
    if (reduced || running || !tiles.LA) return;
    running = true;
    t0 = performance.now();
    raf = requestAnimationFrame(frame);
  }
  function stop() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  img.onload = sliceTiles;
  img.onerror = function () { canvas.style.display = 'none'; };
  var handsLoaded = false, handsVisible = false;
  window.__loadHands = function () {
    if (handsLoaded) return;
    handsLoaded = true;
    img.src = ASSET_BASE + 'assets/about/hands.webp';
  };

  window.addEventListener('resize', function () {
    if (!tiles.LA) return;
    resize();
    if (reduced) render(7.2);
    else if (running) render(((performance.now() - t0) / 1000) % LOOP);
  });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        handsVisible = en.isIntersecting;
        if (en.isIntersecting) { window.__loadHands(); if (tiles.LA) start(); } else stop();
      });
    }, { threshold: 0.02 }).observe(section);
  }
  window.__aboutHands = { render: render, start: start, stop: stop };
})();

;

(function(){
'use strict';

/* ----------------------------------------------------------
   Constants / state
   ---------------------------------------------------------- */
var IMG_A = ASSET_BASE + 'assets/hero/hero-a.webp';
var IMG_B = ASSET_BASE + 'assets/hero/hero-b.webp';
var FRAG = {"f1":ASSET_BASE+"assets/fragments/f1-transformer.webp","f2":ASSET_BASE+"assets/fragments/f2-attention-matrix.webp","f3":ASSET_BASE+"assets/fragments/f3-scaling-laws.webp","f4":ASSET_BASE+"assets/fragments/f4-diffusion.webp","f5":ASSET_BASE+"assets/fragments/f5-rlhf.webp","f6":ASSET_BASE+"assets/fragments/f6-next-token.webp","f7":ASSET_BASE+"assets/fragments/f7-attention-map.webp","f8":ASSET_BASE+"assets/fragments/f8-embeddings.webp","f9":ASSET_BASE+"assets/fragments/f9-moe.webp"};
var PROJ = {"p1":ASSET_BASE+"assets/projects/p1-openclaw.webp","p2":ASSET_BASE+"assets/projects/p2-traffic.webp","p3":ASSET_BASE+"assets/projects/p3-learn2design.webp","p4":ASSET_BASE+"assets/projects/p4-gemma4.webp","p5":ASSET_BASE+"assets/projects/p5-vlm-serving.webp","p6":ASSET_BASE+"assets/projects/p6-enterprise-qa.webp","p7":ASSET_BASE+"assets/projects/p7-ar-agent.webp","p8":ASSET_BASE+"assets/projects/p8-patent.webp","p9":ASSET_BASE+"assets/projects/p9-image-attack.webp","p10":ASSET_BASE+"assets/projects/p10-aimo.webp"};
var root = document.documentElement;
var stage = document.getElementById('stage');
var frame = document.getElementById('frame');
var model = document.getElementById('model');
var modelImg = document.getElementById('modelImg');
var canvas = document.getElementById('gl');
var wm = document.getElementById('wm');
var card = document.getElementById('card');
var hint = document.getElementById('hint');
var ld = document.getElementById('ld');
var bar = ld ? ld.querySelector('.ld-bar') : null;

var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduce) root.classList.add('rm');

var L = { vw:0, vh:0, s:1, fx:0, fy:0, k:1, tier:'L', colw:0 };
var ready = false;
var glState = null;
var debugMode = 0;
var trailPaused = false;
var heroLocked = false;

var wordMetrics = null;

function measureWordmark(){
  if (wordMetrics) return wordMetrics;
  var band = wm ? wm.querySelector('.band') : null;
  var text = (band && band.textContent ? band.textContent : 'NAME').trim();
  var c = document.createElement('canvas').getContext('2d');
  c.font = '900 326px "Archivo X", Archivo, Impact, sans-serif';
  var m = c.measureText(text);
  var n = Math.max(1, text.length);
  var spacing = -0.012 * 326;
  function inkOf(str){
    var mm = c.measureText(str);
    return (mm.actualBoundingBoxRight + mm.actualBoundingBoxLeft) + Math.max(0, str.length - 1) * spacing;
  }
  var inkW326 = inkOf(text);
  var pre2 = text.slice(0, 2);
  wordMetrics = {
    ratio: inkW326 / 326,
    lsb: (-m.actualBoundingBoxLeft) / 326,
    pre: inkOf(pre2) / 326
  };
  return wordMetrics;
}

function buildLoaderWord(){
  if (!ld) return;
  var node = ld.querySelector('.ld-word');
  if (!node) return;
  var band = wm ? wm.querySelector('.band') : null;
  var word = (band && band.textContent ? band.textContent : 'NAME').trim();
  var ghost = node.querySelector('.ghost');
  node.innerHTML = '';
  if (!ghost){ ghost = document.createElement('span'); ghost.className = 'ghost'; }
  node.appendChild(ghost);
  ghost.textContent = word.charAt(0);
  for (var i = 0; i < word.length; i++){
    var sp = document.createElement('span');
    sp.textContent = word.charAt(i) === ' ' ? '\u00A0' : word.charAt(i);
    node.appendChild(sp);
  }
}

document.fonts.ready.then(function(){
  wordMetrics = null;
  if (typeof layout === 'function') layout();
});

function clamp(v,a,b){ return Math.max(a, Math.min(b, v)); }
function sleep(ms){ return new Promise(function(r){ setTimeout(r, ms); }); }
function tf(el, kf, opts){ return el.animate(kf, opts); }

/* ----------------------------------------------------------
   Layout
   ---------------------------------------------------------- */
function measureCardHint(){
  return { h: card.offsetHeight, hh: hint.offsetHeight };
}

function applyTier(tier){
  if (root.getAttribute('data-tier') !== tier) root.setAttribute('data-tier', tier);
}

function layout(){
  var vw = window.innerWidth || root.clientWidth;
  var vh = window.innerHeight || root.clientHeight;
  var tier = (vw / vh >= 1.05) ? (vh >= 560 ? 'L' : 'S') : 'P';
  applyTier(tier);
  var s, fx, fy, k, colw = 0;

  if (tier === 'L'){
    s = vw / 1440;
    fx = 0;
    fy = (vw / vh > 1.6) ? 0 : (vh - 900 * s);
    k = Math.min(vw / 1440, vh / 900);
  } else if (tier === 'S'){
    s = vh / 900;
    fx = 0.64 * vw - 700 * s;
    fy = 0;
    k = s;
    colw = clamp(fx + 300 * s - 32, 190, 330);
  } else {
    // portrait: k first (card/hint heights depend on it), then frame scale
    k = Math.min(1, vw / 900);
    setVars({ k: k });
    var m = measureCardHint();
    var stackBottom = 64 + m.h + 10 + m.hh + 12;
    s = Math.min(vw / 420, (vh - stackBottom) / 780, (vw / 900) * 1.9);
    fx = vw / 2 - 705 * s;
    fy = vh - 900 * s;
    k = Math.min(1, vw / 900);
  }

  L = { vw:vw, vh:vh, s:s, fx:fx, fy:fy, k:k, tier:tier, colw:colw };
  var siteEl = document.getElementById('site');
  if (siteEl) siteEl.style.marginTop = vh + 'px';

  setVars({
    s: s, fx: fx, fy: fy, k: k,
    texd: (8 * k / s),
    clx: -fx / s,
    crx: ((vw - fx) / s) - 1440,
    tagx: Math.max(0, ((tier === 'S' ? colw : 0) - fx) / s + 16 / s - 255)
  });

  // wordmark: auto-fit the measured ink to the brief's 1280px band, then keep
  // the same ink box in S / P by re-fitting to the visible window.
  var wmMeta = measureWordmark();
  if (tier === 'L'){
    var lf = Math.min(326, 1280 / wmMeta.ratio);
    var lInk = wmMeta.ratio * lf;
    wm.style.fontSize = lf.toFixed(2) + 'px';
    wm.style.left = (95 - wmMeta.lsb * lf).toFixed(2) + 'px';
    wm.style.top = (131 - 0.1074 * lf).toFixed(2) + 'px';
  } else {
    var pad = 20 / s;
    var start = (tier === 'S') ? (colw - fx) / s : -fx / s;
    var end = (vw - fx) / s;
    var avail = Math.max(120, end - start - 2 * pad);
    var f = Math.min(326, avail / wmMeta.ratio);
    var inkW = wmMeta.ratio * f;
    var left = start + pad + (avail - inkW) / 2 - wmMeta.lsb * f;
    wm.style.fontSize = f.toFixed(2) + 'px';
    wm.style.left = left.toFixed(2) + 'px';
    wm.style.top = (131 - 0.1074 * f).toFixed(2) + 'px';
  }

  // glass plates: keep the original proportions to the wordmark ink, not em
  var g1 = document.getElementById('g1');
  var g2 = document.getElementById('g2');
  if (g1 && g2){
    var ff = parseFloat(wm.style.fontSize) || 326;
    var inkW = wmMeta.ratio * ff;
    var inkLeftLocal = wmMeta.lsb * ff;
    var pre2 = wmMeta.pre * ff;
    var g1Left = inkLeftLocal + 0.01 * inkW;
    g1.style.left = g1Left.toFixed(2) + 'px';
    g1.style.width = Math.max(24, pre2 - 0.01 * inkW).toFixed(2) + 'px';
    g2.style.left = (inkLeftLocal + 0.738 * inkW).toFixed(2) + 'px';
    g2.style.width = (0.219 * inkW).toFixed(2) + 'px';
    g2.style.top = (0.5 * ff).toFixed(2) + 'px';
    g2.style.height = (0.125 * inkW).toFixed(2) + 'px';
  }

  // tags at screen size >= 11px
  root.style.setProperty('--tagfs', Math.max(11, 11 / s).toFixed(2) + 'px');
  root.style.setProperty('--tagh', Math.max(21, 22 / s).toFixed(2) + 'px');
  root.style.setProperty('--colw', colw + 'px');

  // portrait stack: hint directly under card
  if (tier === 'P'){
    var top = card.offsetTop + card.offsetHeight + 10;
    root.style.setProperty('--hinttop', top + 'px');
  }

  // show / hide small tags
  var tags = document.getElementById('tags');
  if (tags){
    var hideTags = (tier === 'P' && vw < 640) || (tier === 'S' && vw < 700);
    tags.style.display = hideTags ? 'none' : '';
  }

  // canvas backing store
  if (canvas && canvas.width){
    resizeCanvas(vw);
  }
  if (glState){ resizeGL(); }
}

function setVars(o){
  if ('s' in o) root.style.setProperty('--s', o.s);
  if ('fx' in o) root.style.setProperty('--fx', o.fx + 'px');
  if ('fy' in o) root.style.setProperty('--fy', o.fy + 'px');
  if ('k' in o) root.style.setProperty('--k', o.k);
  if ('texd' in o) root.style.setProperty('--texd', o.texd.toFixed(3) + 'px');
  if ('clx' in o) root.style.setProperty('--clx', o.clx.toFixed(2) + 'px');
  if ('crx' in o) root.style.setProperty('--crx', o.crx.toFixed(2) + 'px');
  if ('tagx' in o) root.style.setProperty('--tagx', o.tagx.toFixed(2) + 'px');
}

/* ----------------------------------------------------------
   WebGL — unmask trail
   ---------------------------------------------------------- */
function initGL(){
  if (reduce) return null;
  var gl = canvas.getContext('webgl', { alpha:true, premultipliedAlpha:true, antialias:true });
  if (!gl) return null;

  var VS = [
    'attribute vec2 aPos;',
    'varying vec2 vUv;',
    'void main(){ vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }'
  ].join('\n');

  var FS = [
    'precision mediump float;',
    'uniform sampler2D uA;',
    'uniform sampler2D uB;',
    'uniform sampler2D uT;',
    'uniform vec2 uTexel;',
    'uniform float uTime;',
    'uniform float uDebug;',
    'varying vec2 vUv;',
    'float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }',
    'float vnoise(vec2 p){',
    '  vec2 i = floor(p); vec2 f = fract(p);',
    '  f = f * f * (3.0 - 2.0 * f);',
    '  float a = hash(i);',
    '  float b = hash(i + vec2(1.0, 0.0));',
    '  float c = hash(i + vec2(0.0, 1.0));',
    '  float d = hash(i + vec2(1.0, 1.0));',
    '  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);',
    '}',
    'void main(){',
    '  vec4 A = texture2D(uA, vUv);',
    '  vec4 B = texture2D(uB, vUv);',
    '  float nz = vnoise(vUv * vec2(14.0, 9.3) + uTime * vec2(0.35, -0.2)) * 0.55',
    '           + vnoise(vUv * vec2(34.0, 22.0) - uTime * 0.5) * 0.45;',
    '  float tr = texture2D(uT, vUv).r + (nz - 0.5) * 0.16;',
    '  float m = smoothstep(0.40, 0.47, tr);',
    '  vec3 rgb = mix(A.rgb, B.rgb, m);',
    '  float a = mix(A.a, B.a, m);',
    '  float tL = texture2D(uT, vUv + vec2(-uTexel.x, 0.0)).r;',
    '  float tR = texture2D(uT, vUv + vec2( uTexel.x, 0.0)).r;',
    '  float tD = texture2D(uT, vUv + vec2(0.0, -uTexel.y)).r;',
    '  float tU = texture2D(uT, vUv + vec2(0.0,  uTexel.y)).r;',
    '  float grad = length(vec2(tR - tL, tU - tD));',
    '  float edge = smoothstep(0.012, 0.07, grad);',
    '  float glow = edge * (1.0 - smoothstep(0.0, 0.2, abs(tr - 0.43)));',
    '  float line = edge * smoothstep(0.405, 0.43, tr) * (1.0 - smoothstep(0.43, 0.455, tr));',
    '  if (uDebug > 2.5){ gl_FragColor = vec4(B.rgb * B.a, B.a); return; }',
    '  if (uDebug > 1.5){ gl_FragColor = vec4(A.rgb * A.a, A.a); return; }',
    '  if (uDebug > 0.5){ gl_FragColor = vec4(vec3(tr), 1.0); return; }',
    '  // gate the glow to the area that actually changes (the visor aperture)',
    '  float gate = smoothstep(0.015, 0.05, length(B.rgb - A.rgb));',
    '  glow *= gate;',
    '  line *= gate;',
    '  vec3 red = vec3(0.878, 0.192, 0.247);',
    '  rgb = mix(rgb, red, glow * 0.78);',
    '  rgb = mix(rgb, vec3(1.0, 0.86, 0.87), line * 0.9);',
    '  rgb += red * glow * glow * 0.25;',
    '  gl_FragColor = vec4(rgb * a, a);',
    '}'
  ].join('\n');

  function compile(type, src){
    var sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)){
      throw new Error('shader: ' + gl.getShaderInfoLog(sh));
    }
    return sh;
  }

  var prog, texA, texB, texT, trailCanvas, trailCtx, quad, uA, uB, uT, uTexel, uTime, uDebug;

  try {
    prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)){
      throw new Error('link: ' + gl.getProgramInfoLog(prog));
    }
    gl.useProgram(prog);

    quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
    var aPos = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    uA = gl.getUniformLocation(prog, 'uA');
    uB = gl.getUniformLocation(prog, 'uB');
    uT = gl.getUniformLocation(prog, 'uT');
    uTexel = gl.getUniformLocation(prog, 'uTexel');
    uTime = gl.getUniformLocation(prog, 'uTime');
    uDebug = gl.getUniformLocation(prog, 'uDebug');

    trailCanvas = document.createElement('canvas');
    trailCanvas.width = 360;
    trailCanvas.height = 239;
    trailCtx = trailCanvas.getContext('2d');
    trailCtx.fillStyle = '#000';
    trailCtx.fillRect(0, 0, 360, 239);

    function makeTex(){
      var t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      return t;
    }
    texA = makeTex();
    texB = makeTex();
    texT = makeTex();

    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.bindTexture(gl.TEXTURE_2D, texA);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, modelImg);
    gl.bindTexture(gl.TEXTURE_2D, texB);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, texBImage);
    gl.bindTexture(gl.TEXTURE_2D, texT);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, trailCanvas);

    gl.uniform1i(uA, 0);
    gl.uniform1i(uB, 1);
    gl.uniform1i(uT, 2);
    gl.uniform1f(uDebug, debugMode);
  } catch (e){
    if (window.console) console.warn('WebGL disabled:', e);
    return null;
  }

  var state = {
    gl: gl, prog: prog, trailCanvas: trailCanvas, trailCtx: trailCtx,
    texA: texA, texB: texB, texT: texT,
    uTexel: uTexel, uTime: uTime, uT: uT, uDebug: uDebug,
    energy: 0,
    lastX: null, lastY: null,
    stamp: function(tx, ty){
      var t = trailCtx;
      var d = 0;
      if (state.lastX !== null){
        var dx = tx - state.lastX, dy = ty - state.lastY;
        d = Math.sqrt(dx * dx + dy * dy);
      }
      var r = 24 + 10 * Math.min(1, d / 18);
      t.globalCompositeOperation = 'lighter';
      if (state.lastX !== null && d <= 70 && d > 0.001){
        var steps = Math.ceil(d / (r * 0.25));
        for (var i = 1; i <= steps; i++){
          var px = state.lastX + (tx - state.lastX) * i / steps;
          var py = state.lastY + (ty - state.lastY) * i / steps;
          stampBlob(t, px, py, r);
        }
      } else {
        stampBlob(t, tx, ty, r);
      }
      state.lastX = tx;
      state.lastY = ty;
      state.energy = 1;
      ensureLoop();
    },
    resetSegment: function(){ state.lastX = null; state.lastY = null; },
    draw: function(now){
      var gl2 = state.gl;
      gl2.bindTexture(gl2.TEXTURE_2D, state.texT);
      gl2.pixelStorei(gl2.UNPACK_FLIP_Y_WEBGL, true);
      gl2.texImage2D(gl2.TEXTURE_2D, 0, gl2.RGBA, gl2.RGBA, gl2.UNSIGNED_BYTE, state.trailCanvas);
      gl2.useProgram(state.prog);
      gl2.uniform1f(state.uDebug, debugMode);
      gl2.uniform1f(state.uTime, now / 1000);
      gl2.uniform2f(state.uTexel, 1.6 / 360, 1.6 / 239);
      gl2.activeTexture(gl2.TEXTURE0); gl2.bindTexture(gl2.TEXTURE_2D, state.texA);
      gl2.activeTexture(gl2.TEXTURE1); gl2.bindTexture(gl2.TEXTURE_2D, state.texB);
      gl2.activeTexture(gl2.TEXTURE2); gl2.bindTexture(gl2.TEXTURE_2D, state.texT);
      gl2.viewport(0, 0, gl2.drawingBufferWidth, gl2.drawingBufferHeight);
      gl2.clearColor(0, 0, 0, 0);
      gl2.clear(gl2.COLOR_BUFFER_BIT);
      gl2.enable(gl2.BLEND);
      gl2.blendFunc(gl2.ONE, gl2.ONE_MINUS_SRC_ALPHA);
      gl2.drawArrays(gl2.TRIANGLE_STRIP, 0, 4);
    },
    decay: function(dt){
      var a = 1 - Math.pow(0.05, dt / 850);
      var t = trailCtx;
      t.globalCompositeOperation = 'source-over';
      t.fillStyle = 'rgba(0,0,0,' + a.toFixed(4) + ')';
      t.fillRect(0, 0, 360, 239);
    },
    clearTrail: function(){
      trailCtx.globalCompositeOperation = 'source-over';
      trailCtx.fillStyle = '#000';
      trailCtx.fillRect(0, 0, 360, 239);
      state.lastX = null; state.lastY = null; state.energy = 0;
    }
  };

  function stampBlob(t, x, y, r){
    var g = t.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.9)');
    g.addColorStop(0.6, 'rgba(255,255,255,0.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    t.fillStyle = g;
    t.beginPath();
    t.arc(x, y, r, 0, Math.PI * 2);
    t.fill();
  }

  return state;
}

var texBImage = null;

function resizeCanvas(vw){
  if (!canvas) return;
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  var s = L.s || 1;
  var w = Math.min(2048, Math.round(1440 * s * dpr));
  var h = Math.round(w * 956 / 1440);
  if (canvas.width !== w || canvas.height !== h){
    canvas.width = w;
    canvas.height = h;
  }
}

function resizeGL(){
  if (!glState) return;
  resizeCanvas(L.vw);
  glState.gl.viewport(0, 0, glState.gl.drawingBufferWidth, glState.gl.drawingBufferHeight);
  glState.draw(performance.now());
}

/* ----------------------------------------------------------
   Trail + parallax loop
   ---------------------------------------------------------- */
var cx = 0, cy = 0, tx = 0, ty = 0;
var loopRunning = false;
var lastFrame = 0;

function ensureLoop(){
  if (loopRunning) return;
  loopRunning = true;
  lastFrame = 0;
  requestAnimationFrame(loop);
}

function loop(now){
  var dt = lastFrame ? Math.min(64, now - lastFrame) : 16;
  lastFrame = now;

  var movingP = Math.abs(tx - cx) > 0.0004 || Math.abs(ty - cy) > 0.0004;
  var activeT = glState && glState.energy > 0.004;

  if (movingP){
    var a = 1 - Math.exp(-dt / 220);
    cx += (tx - cx) * a;
    cy += (ty - cy) * a;
    root.style.setProperty('--px', cx.toFixed(4));
    root.style.setProperty('--py', cy.toFixed(4));
  }

  if (activeT && !trailPaused){
    if (glState && glState.energy > 0.004){
      glState.decay(dt);
      if (glState.draw) glState.draw(now);
      glState.energy *= Math.pow(0.05, dt / 900);
      if (glState.energy <= 0.004){
        glState.clearTrail();
        if (glState.draw) glState.draw(now);
      }
    }
  } else if (activeT && trailPaused){
    /* debug freeze: keep the reveal on screen without decaying it */
    if (glState.draw) glState.draw(now);
  }

  if (movingP || (glState && glState.energy > 0.004)){
    requestAnimationFrame(loop);
  } else {
    loopRunning = false;
    lastFrame = 0;
  }
}

function setParallaxTarget(clientX, clientY){
  tx = clamp((clientX / (window.innerWidth || 1)) * 2 - 1, -1, 1);
  ty = clamp((clientY / (window.innerHeight || 1)) * 2 - 1, -1, 1);
  ensureLoop();
}

/* ----------------------------------------------------------
   Frame point (screen -> 1440x956 design frame)
   ---------------------------------------------------------- */
function framePoint(clientX, clientY){
  var s = L.s || 1;
  return { x: (clientX - L.fx) / s, y: (clientY - L.fy) / s };
}

/* ----------------------------------------------------------
   Pointer handling
   ---------------------------------------------------------- */
var pointerDown = false;

function trailCoords(clientX, clientY){
  var p = framePoint(clientX, clientY);
  var txp = (p.x / 1440) * 360;
  var typ = ((p.y + 28) / 956) * 239;
  return { x: txp, y: typ };
}

function isUI(target){
  return !!(target && target.closest && (target.closest('#hdr') || target.closest('.card') || target.closest('.hint')));
}

stage.addEventListener('pointermove', function(e){
  if (heroLocked) return;
  if (isUI(e.target)){
    stage.style.cursor = 'crosshair';
    return;
  }
  var isMouse = e.pointerType === 'mouse' || e.pointerType === '';
  if (!isMouse && !pointerDown) return;

  if (!reduce){
    if (glState){
      var t = trailCoords(e.clientX, e.clientY);
      glState.stamp(t.x, t.y);
    }
    setParallaxTarget(e.clientX, e.clientY);
  }
}, { passive:true });

stage.addEventListener('pointerdown', function(e){
  if (heroLocked) return;
  pointerDown = true;
  if (e.pointerType !== 'mouse'){
    setParallaxTarget(e.clientX, e.clientY);
  }
}, { passive:true });

stage.addEventListener('pointerup', function(){
  pointerDown = false;
  if (glState) glState.resetSegment();
}, { passive:true });

stage.addEventListener('pointercancel', function(){
  pointerDown = false;
  if (glState) glState.resetSegment();
}, { passive:true });

stage.addEventListener('pointerleave', function(){
  tx = 0; ty = 0;
  ensureLoop();
  if (glState) glState.resetSegment();
}, { passive:true });

/* ----------------------------------------------------------
   Glitch / loader
   ---------------------------------------------------------- */
function flickerLetters(){
  if (!ld) return;
  var letters = ld.querySelectorAll('.ld-word > span:not(.ghost)');
  var ghost = ld.querySelector('.ld-word .ghost');
  if (reduce) return;
  letters.forEach(function(letter, i){
    var anim = letter.animate([
      { opacity: 0 },
      { opacity: 1, offset: 0.3 },
      { opacity: 0.2, offset: 0.5 },
      { opacity: 1 }
    ], {
      duration: 200,
      delay: 40 + i * 70,
      easing: 'steps(4, end)',
      fill: 'forwards'
    });
    if (i === 0){
      anim.onfinish = function(){
        if (!ghost) return;
        ghost.style.transition = 'none';
        ghost.animate([
          { opacity: 0.9, transform: 'translate(-.32em,-.18em)' },
          { opacity: 0.9, transform: 'translate(calc(-.32em - 6px), calc(-.18em - 4px))' },
          { opacity: 0, transform: 'translate(-.32em,-.18em)' }
        ], { duration: 120, delay: 60, fill: 'forwards' });
      };
    }
  });
  if (ghost){
    ghost.animate([
      { opacity: 0.35 },
      { opacity: 0.55 },
      { opacity: 0.3 }
    ], { duration: 260, easing: 'steps(2, end)', fill: 'forwards' });
  }
}

function runIntro(){
  if (!ld) return;
  var strips = ld.querySelectorAll('.ld-strip');
  var word = ld.querySelector('.ld-word');

  function wait(ms){ return new Promise(function(r){ setTimeout(r, ms); }); }

  return new Promise(function(resolve){
    (async function(){
      if (reduce){
        ld.remove();
        revealAll();
        resolve();
        return;
      }

      // bar 0 -> .8
      if (bar){
        bar.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(.8)' }], {
          duration: 420, easing: 'cubic-bezier(.3,.6,.3,1)', fill: 'forwards'
        });
      }

      // wait for the loading prerequisites (images / fonts)
      await Promise.race([Promise.all([whenReady(), wait(420)]), wait(5000)]);

      // WebGL build
      try {
        texBImage = new Image();
        texBImage.crossOrigin = 'anonymous';
        await preloadImage(texBImage, IMG_B);
      } catch (e){ texBImage = null; }
      if (texBImage && modelImg && modelImg.complete && !glState){
        try { glState = initGL(); } catch (e){ glState = null; }
      }
      if (glState){
        resizeGL();
        glState.draw(performance.now());
        model.classList.add('gl');
      }

      // the failsafe may already have revealed the page on very slow loads
      if (root.classList.contains('done')){ layout(); return; }

      if (bar){
        bar.animate([{ transform: 'scaleX(.8)' }, { transform: 'scaleX(1)' }], {
          duration: 90, easing: 'linear', fill: 'forwards'
        });
      }
      await wait(90);
      // hold the loader word on screen long enough to read it (+1s per feedback)
      await wait(1000);

      var T = performance.now();
      function at(ms, fn){ setTimeout(fn, ms); }

      // loader word + bar fade
      if (word) word.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 80, fill: 'forwards' });
      if (bar) bar.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 60, fill: 'forwards' });

      // slice glitch wipe
      strips.forEach(function(strip, i){
        strip.animate([
          { transform: 'translateX(0)' },
          { transform: 'translateX(' + (i % 2 ? 104 : -104) + '%)' }
        ], {
          duration: 260,
          delay: Math.random() * 170,
          easing: 'cubic-bezier(.7,0,.3,1)',
          fill: 'forwards'
        });
      });

      // wordmark slices enter
      at(60, function(){
        var slices = wm.querySelectorAll('.slice');
        slices.forEach(function(slice, i){
          var dir = (i % 2 ? 1 : -1);
          var amp = 40 + Math.random() * 90;
          slice.animate([
            { opacity: 0, transform: 'translateX(' + (dir * amp) + 'px)' },
            { opacity: 1, transform: 'translateX(' + (-0.25 * dir * amp) + 'px)', offset: 0.6 },
            { opacity: 1, transform: 'translateX(0)' }
          ], {
            duration: 360,
            easing: 'steps(5, end)',
            fill: 'forwards'
          });
        });
      });

      // solid wordmark appears, slices removed
      at(440, function(){
        var band = wm.querySelector('.band');
        if (band) band.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1, fill: 'forwards' });
      });
      at(520, function(){
        wm.querySelectorAll('.slice').forEach(function(s){ s.remove(); });
      });

      // model fade
      at(120, function(){
        model.animate([
          { opacity: 0, filter: 'brightness(1.9) contrast(.6)' },
          { opacity: 1, filter: 'brightness(1) contrast(1)' }
        ], { duration: 420, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'forwards' });
      });

      // chevrons
      at(180, function(){
        document.querySelector('#chevL .chev-inner').animate([
          { transform: 'translateX(-420px)' },
          { transform: 'translateX(0)' }
        ], { duration: 520, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' });
      });
      at(240, function(){
        document.querySelector('#chevTR .chev-inner').animate([
          { transform: 'translateX(420px)' },
          { transform: 'translateX(0)' }
        ], { duration: 520, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' });
      });

      // HUD stagger
      var hud = [
        document.querySelector('.logo'),
        document.querySelector('.nav'),
        document.getElementById('deco'),
        document.getElementById('g1'),
        document.getElementById('g2'),
        document.getElementById('b1'),
        document.getElementById('b2'),
        document.getElementById('b3'),
        document.getElementById('b4'),
        card,
        hint
      ].filter(Boolean);

      hud.forEach(function(el, i){
        at(360 + i * 55, function(){
          var dy = (el === card || el === hint) ? 14 : 8;
          el.animate([
            { opacity: 0, transform: 'translateY(' + dy + 'px)' },
            { opacity: 1, transform: 'translateY(0)' }
          ], {
            duration: 900,
            easing: 'cubic-bezier(.16,.84,.24,1)',
            fill: 'forwards'
          });
        });
      });

      // done + cleanup
      at(700, function(){
        if (ld && ld.parentNode) ld.remove();
        revealAll();
        resolve();
      });
    })();
  });
}

var imgReadyPromise = null;

function preloadImage(imageEl, src){
  return new Promise(function(resolve, reject){
    if (imageEl.complete && imageEl.naturalWidth) return resolve(imageEl);
    imageEl.onload = function(){ resolve(imageEl); };
    imageEl.onerror = function(){ reject(new Error('img fail')); };
    imageEl.src = src;
  });
}

function whenReady(){
  if (imgReadyPromise) return imgReadyPromise;
  var fonts = [];
  if (document.fonts && document.fonts.load){
    fonts.push(document.fonts.load('900 326px "Archivo X"'));
    fonts.push(document.fonts.load('600 33px "Sora"'));
    fonts.push(document.fonts.load('500 11px "JB Mono"'));
    fonts.push(document.fonts.load('400 48px "Silk"'));
  }
  var imgA = new Promise(function(resolve){
    if (modelImg.complete && modelImg.naturalWidth) resolve();
    else {
      modelImg.addEventListener('load', resolve, { once:true });
      modelImg.addEventListener('error', resolve, { once:true });
    }
  });
  imgReadyPromise = Promise.all(fonts.concat([imgA, document.fonts ? document.fonts.ready : Promise.resolve()]))
    .catch(function(){})
    .then(function(){ wordMetrics = null; layout(); return true; });
  return imgReadyPromise;
}

function revealAll(){
  root.classList.add('done');
  document.querySelectorAll('.rv').forEach(function(el){
    el.style.opacity = '1';
    el.style.removeProperty('transform');
  });
  var model = document.getElementById('model');
  model.style.opacity = '1';
  document.querySelectorAll('#chevTR,#chevL').forEach(function(el){ el.style.opacity = '1'; });
  var band = wm.querySelector('.band');
  if (band) band.style.opacity = '1';
  wm.querySelectorAll('.slice').forEach(function(s){ s.remove(); });
  ready = true;
}

/* ----------------------------------------------------------
   Boot
   ---------------------------------------------------------- */
function boot(){
  // loader strips
  if (ld && !reduce){
    var stripsWrap = ld.querySelector('.ld-strips');
    for (var i = 0; i < 10; i++){
      var st = document.createElement('div');
      st.className = 'ld-strip';
      st.style.top = (i * 10) + '%';
      stripsWrap.appendChild(st);
    }
  }

  layout();
  buildLoaderWord();
  flickerLetters();

  // reveal guard failsafe
  var failsafeMs = 5000;
  try {
    var q = new URLSearchParams(location.search).get('failsafe');
    if (q) failsafeMs = Math.max(1000, parseInt(q, 10) || 5000);
  } catch (e){}
  setTimeout(function(){
    if (!ready){
      if (ld && ld.parentNode) ld.remove();
      revealAll();
    }
  }, failsafeMs);

  if (reduce){
    if (ld && ld.parentNode) ld.remove();
    revealAll();
    layout();
    return;
  }

  runIntro().then(function(){
    layout();
  });
}


/* ----------------------------------------------------------
   Scroll story (parallax, marquee, char reveal, sticky stack)
   ---------------------------------------------------------- */
function initStory(){
  if (window.__storyReady) return;
  var stageEl = document.getElementById('stage');
  var site = document.getElementById('site');
  if (!site) return;
  window.__storyReady = true;

  // split the about paragraph into animatable characters (word-safe)
  var aboutText = document.querySelector('.about-text');
  var chars = [];
  window.__setAboutText = function(text){
    if (!aboutText) return;
    var raw = String(text).replace(/\s+/g, ' ').trim();
    aboutText.textContent = '';
    chars.length = 0;
    var words = raw.split(' ');
    words.forEach(function(w, wi){
      var word = document.createElement('span');
      word.className = 'word';
      for (var i = 0; i < w.length; i++){
        var c = document.createElement('span');
        c.className = 'ch';
        c.textContent = w[i];
        word.appendChild(c);
        chars.push(c);
      }
      aboutText.appendChild(word);
      if (wi < words.length - 1) aboutText.appendChild(document.createTextNode(' '));
    });
  };
  if (aboutText) window.__setAboutText(aboutText.textContent);

  // duotone imagery comes from the same two hero renders
  document.querySelectorAll('[data-img]').forEach(function(el){
    var key = el.getAttribute('data-img');
    var src = (PROJ && PROJ[key]) ? PROJ[key] : (key === 'b' ? IMG_B : (key === 'a' ? IMG_A : (FRAG[key] || IMG_A)));
    if (el.tagName === 'IMG') {
      el.loading = 'lazy'; el.decoding = 'async'; el.src = src;
    } else if (el.closest('#fragments')) {
      /* the marquee scrolls horizontally; load its plates up front */
      el.style.backgroundImage = 'url("' + src + '")';
    } else if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function(entries){
        entries.forEach(function(en){
          if (!en.isIntersecting) return;
          el.style.backgroundImage = 'url("' + src + '")';
          io.unobserve(el);
        });
      }, { rootMargin: '700px 0px' });
      io.observe(el);
    } else {
      el.style.backgroundImage = 'url("' + src + '")';
    }
  });

  var frag = document.getElementById('fragments');
  var about = document.getElementById('about');
  var projects = document.getElementById('projects');
  var cards = Array.prototype.slice.call(document.querySelectorAll('.proj'));
  var stickyDeck = window.innerHeight > 620;
  var progress = document.getElementById('progress');
  var rows = [document.getElementById('mqRow1'), document.getElementById('mqRow2')];
  var mqTiles = [].slice.call(document.querySelectorAll('.mq-row .mq-tile'));

  var y = 0, sy = 0, raf = 0, heroHidden = false, navDarkNow = false;
  var tops = {};

  function docTop(el){
    var t = 0;
    while (el){ t += el.offsetTop; el = el.offsetParent; }
    return t;
  }
  function measure(){
    tops.vh = window.innerHeight;
    tops.frag = docTop(frag);
    tops.about = docTop(about);
    tops.projects = docTop(projects);
    tops.projectsH = projects.offsetHeight;
    tops.cards = cards.map(function(el){ return docTop(el); });
    tops.docH = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight,
                         document.documentElement.offsetHeight);
  }
  function request(){
    y = window.pageYOffset || window.scrollY || 0;
    if (!raf) raf = requestAnimationFrame(tick);
  }
  function tick(){
    raf = 0;
    var vh = tops.vh || window.innerHeight;
    sy += (y - sy) * 0.16;
    if (Math.abs(y - sy) < 0.2) sy = y; else raf = requestAnimationFrame(tick);
    var s = sy;

    heroLocked = y > 4;

    // 1) hero camera recedes
    var p = clamp(s / vh, 0, 1);
    if (!reduce){
      stageEl.style.transform = 'translate3d(0,' + (-s * 0.045).toFixed(2) + 'px,0) scale(' + (1 + p * 0.06).toFixed(4) + ')';
      stageEl.style.opacity = String(1 - clamp((p - 0.62) / 0.38, 0, 1) * 0.9);
    }
    if (!heroHidden && s > vh * 1.08){
      heroHidden = true;
      stageEl.style.visibility = 'hidden';
    } else if (heroHidden && s < vh * 1.0){
      heroHidden = false;
      stageEl.style.visibility = 'visible';
    }

    // 2) marquee rows move with scroll in opposite directions
    if (rows[0] || rows[1]){
      var mq = (s - tops.frag + vh) * 0.3;
      var narrow = innerWidth < 700;
      var wide = !narrow;
      var drift = Math.max(-28, Math.min(28, (mq - 160) * 0.04));
      var mobProg = narrow ? Math.max(0, Math.min(2, (s - tops.frag + vh) / Math.max(1, vh))) : 0;
      var mobShift = narrow ? mobProg * 110 : 0;
      if (wide){
        if (rows[0]) rows[0].style.transform = 'translate3d(' + ((innerWidth - rows[0].offsetWidth) / 2 + drift).toFixed(1) + 'px,0,0)';
        if (rows[1]) rows[1].style.transform = 'translate3d(' + ((innerWidth - rows[1].offsetWidth) / 2 - drift * 0.8).toFixed(1) + 'px,-14px,0)';
      } else {
        if (rows[0]) rows[0].style.transform = 'translate3d(' + (narrow ? 16 - mobShift : Math.max(0, 24 + (mq - 160) * 0.2)).toFixed(1) + 'px,0,0)';
        if (rows[1]) rows[1].style.transform = 'translate3d(' + (narrow ? -80 - mobShift * 1.5 : Math.max(-2400, -220 - (mq - 160) * 0.4)).toFixed(1) + 'px,' + (narrow ? 0 : -14) + 'px,0)';
      }
      if (mqTiles.length){
        for (var mt = 0; mt < mqTiles.length; mt++){
          var tr = mqTiles[mt].getBoundingClientRect();
          mqTiles[mt].classList.toggle('is-clipped', tr.left < 2 || tr.right > innerWidth - 2);
        }
      }
    }

    // 3) about paragraph reveals character by character
    if (chars.length){
      if (!reduce){
        var ap = clamp((vh * 0.86 - (tops.about - s)) / (vh * 0.6), 0, 1);
        var n = chars.length;
        for (var i = 0; i < n; i++){
          var o = clamp((ap - (i / n) * 0.82) / 0.16, 0, 1);
          chars[i].style.opacity = (0.16 + 0.84 * o).toFixed(2);
        }
      } else {
        for (var j = 0; j < chars.length; j++) chars[j].style.opacity = '1';
      }
    }

    // 4) project deck: every card pins at a slightly lower top offset and the
    //    next one slides over it; earlier cards shrink a touch as they are covered
    if (stickyDeck && !reduce){
      for (var k = 0; k < cards.length; k++){
        var topPx = parseFloat(getComputedStyle(cards[k]).top) || 96;
        var cardH = cards[k].offsetHeight;
        var nxt = (k + 1 < cards.length) ? tops.cards[k + 1] : Infinity;
        var cover = (nxt === Infinity) ? 0 : clamp((topPx + cardH + 40 - (nxt - s)) / 260, 0, 1);
        var target = 1 - (cards.length - 1 - k) * 0.04;
        var sc = 1 - (1 - target) * cover;
        cards[k].style.transform = 'scale(' + sc.toFixed(4) + ')';
      }
    }

    // 5) header theme + page progress
    var navY = 42;
    var dark = (tops.projects - s) <= navY && (tops.projects + tops.projectsH - s) >= navY;
    if (dark !== navDarkNow){
      navDarkNow = dark;
      document.body.classList.toggle('nav-dark', dark);
    }
    document.body.classList.toggle('scrolled', s > 10);
    if (progress){
      var max = Math.max(1, tops.docH - vh);
      progress.style.transform = 'scaleX(' + clamp(s / max, 0, 1).toFixed(4) + ')';
    }
  }

  // reveal on enter
  if ('IntersectionObserver' in window){
    var io = new IntersectionObserver(function(entries){
      entries.forEach(function(en){
        if (en.isIntersecting){ en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    document.querySelectorAll('.reveal').forEach(function(el){ io.observe(el); });
  } else {
    document.querySelectorAll('.reveal').forEach(function(el){ el.classList.add('in'); });
  }

  // magnetic buttons (fine pointers only)
  if (!reduce && window.matchMedia('(pointer:fine)').matches){
    document.querySelectorAll('.magnet').forEach(function(el){
      el.addEventListener('pointermove', function(e){
        var r = el.getBoundingClientRect();
        var dx = e.clientX - (r.left + r.width / 2);
        var dy = e.clientY - (r.top + r.height / 2);
        el.style.transform = 'translate3d(' + (dx * 0.18).toFixed(1) + 'px,' + (dy * 0.22).toFixed(1) + 'px,0)';
      });
      el.addEventListener('pointerleave', function(){ el.style.transform = ''; });
    });
  }

  window.addEventListener('scroll', request, { passive: true });
  window.addEventListener('resize', function(){ measure(); request(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function(){ measure(); request(); });
  measure();
  request();
}

window.addEventListener('resize', function(){
  layout();
  if (glState) resizeGL();
});

// debug / test hook
window.__mons = {
  layout: layout,
  state: function(){
    return {
      tier: L.tier, s: L.s, fx: L.fx, fy: L.fy, k: L.k,
      vw: L.vw, vh: L.vh, ready: ready, gl: !!glState,
      energy: glState ? glState.energy : 0
    };
  },
  wordmarkRect: function(){ return wm.getBoundingClientRect(); },
  cardRect: function(){ return card.getBoundingClientRect(); },
  hintRect: function(){ return hint.getBoundingClientRect(); },
  images: function(){ return { a: modelImg, b: texBImage, trail: glState ? glState.trailCanvas : null }; },
  draw: function(){ if (glState){ glState.draw(performance.now()); return true; } return false; },
  debugMode: function(n){ if (glState){ debugMode = n | 0; glState.draw(performance.now()); return debugMode; } return null; },
  freezeTrail: function(on){
    trailPaused = !!on;
    if (trailPaused && glState) glState.draw(performance.now());
    return trailPaused;
  },
  testStamp: function(clientX, clientY){
    if (!glState) return false;
    var t = trailCoords(clientX, clientY);
    glState.stamp(t.x, t.y);
    glState.draw(performance.now());
    return true;
  },
  trailNow: function(){
    if (!glState || !glState.trailCanvas) return null;
    return glState.trailCanvas.toDataURL('image/png');
  },
  pieces: []
};

function initHeroGL(){
  /* the unmask shader is built inside runIntro(), which the planet handoff skips */
  if (glState || !modelImg || !canvas) return;
  try {
    if (!texBImage){
      texBImage = new Image();
      texBImage.crossOrigin = 'anonymous';
    }
    var readyA = (modelImg.complete && modelImg.naturalWidth)
      ? Promise.resolve()
      : new Promise(function(res){
          modelImg.addEventListener('load', res, { once: true });
          modelImg.addEventListener('error', res, { once: true });
        });
    Promise.all([readyA, preloadImage(texBImage, IMG_B)]).then(function(){
      if (glState) return;
      glState = initGL();
      if (glState){
        resizeGL();
        glState.draw(performance.now());
        model.classList.add('gl');
      }
    }).catch(function(){});
  } catch (e) {}
}

function initClassicPage(fromPlanet){
  if (window.__classicInited) return;
  window.__classicInited = true;
  if (modelImg && !modelImg.getAttribute('src') && modelImg.getAttribute('data-src')) modelImg.src = modelImg.getAttribute('data-src');
  if (fromPlanet){
    if (ld && ld.parentNode) ld.parentNode.removeChild(ld);
    initStory();
    layout();
    revealAll();
    setTimeout(layout, 260);
    setTimeout(initHeroGL, 0);
    return;
  }
  boot();
  initStory();
  setTimeout(initHeroGL, 0);
}
window.__initClassicPage = initClassicPage;

function start(){
  if (window.__fromPlanet){
    /* initialise classic behind the planet; leave the planet visible until
       enterClassic's load callback finishes the handoff. Never blank here. */
    initClassicPage(true);
    return;
  }
  if (document.body.classList.contains('planet-mode')){
    window.__classicDeferred = true;
    return;
  }
  initClassicPage(false);
}

if (document.readyState === 'loading'){
  document.addEventListener('DOMContentLoaded', start);
} else {
  start();
}

/* ============================================================
   BILINGUAL (EN / 中文)
   ============================================================ */
var EN2ZH = {
  "Places": "场景",
  "Orbit view": "俯瞰视角",
  "Classic site": "经典页面",
  "Walk around": "四处走走",
  "Open the classic site": "打开经典页面",
  "AI application engineer · Shanghai": "AI 应用工程师 · 上海",
  "I build AI systems that stay reliable outside the lab — agents, retrieval and multimodal products, and the measurement that keeps them honest.": "我构建能在实验室之外稳定运行的 AI 系统——智能体、检索与多模态产品，以及让它们保持诚实的评测。",
  "Chengwei Chu · AI Application Engineer": "Chengwei Chu · AI 应用工程师",
  "I build AI that works": "我把 AI 做到",
  "outside the demo.": "真实场景里。",
  "Hover to unmask": "悬停揭面",
  "Scroll to continue ↓": "向下滚动继续 ↓",
  "Fragments — the AI lineage, 2017 to now": "片段 — 2017 年至今的 AI 脉络",
  "01 — Fragments": "01 — 片段",
  "The lineage / 2017 — now": "脉络 / 2017 — 至今",
  "Transformer / 2017": "Transformer / 2017",
  "Self-attention / Q·K": "自注意力 / Q·K",
  "Scaling laws / 2020": "缩放定律 / 2020",
  "Diffusion / 2020": "扩散模型 / 2020",
  "RLHF / 2022": "RLHF / 2022",
  "Attention / ViT": "注意力 / ViT",
  "Principle 01": "原则 01",
  "Specimen 01": "标本 01",
  "02 — Who": "02 — 关于",
  "About": "关于",
  "I work on AI applications in Shanghai, mostly around agents, retrieval and multimodal systems. I studied math and statistics at the University of Toronto, then spent a year and a half shipping AI inside an XR product company: on-device vision, content moderation, a rebuilt RAG service, a 3D/AR editor agent with 24 tools, and security evaluation for agents. More than a polished demo, I care about the parts that are easy to overlook but decide whether a system actually works: finding the real bottleneck, writing down the negative results, and keeping things stable on real devices.": "我在上海做 AI 应用工程，平时主要和智能体、检索、多模态系统打交道。我在多伦多大学念的是数学与统计，后来在一家 XR 产品公司做了一年半的 AI 落地：端侧视觉、内容审核、重新搭了一套 RAG 服务、一个能调用 24 个工具的 3D/AR 编辑智能体，以及智能体安全评测。比起好看的 demo，我更在意那些不太显眼、却决定系统能不能用的部分：找到真正的瓶颈，把负面结果记下来，让系统在真实设备上稳定运行。",
  "Get in touch": "取得联系",
  "Read the paper": "阅读论文",
  "03 — Practice": "03 — 实践",
  "Five tracks": "五个方向",
  "Research": "研究",
  "Agent Security": "智能体安全",
  "Prompt-injection and multi-step tool attacks against multi-layer agent defenses. First place in the OpenClaw preliminary round (1/258; finals 10/258), plus a single-author paper accepted at IJCAI-ECAI 2026 Workshop WS06 (arXiv:2610.14116). An AIMO interpretability report scored 0.64 and came with two peer reviews.": "面向多层智能体防御的提示注入与多步工具攻击。OpenClaw 预赛第 1（1/258；决赛 10/258），另有一篇单作者论文被 IJCAI-ECAI 2026 Workshop WS06 接收（arXiv:2610.14116）。一份 AIMO 可解释性报告得分 0.64，并附两条同行评审意见。",
  "LLM Applications": "LLM 应用",
  "A Dify prototype rebuilt as a 4,160-line FastAPI service: hand-written async pipeline, hybrid retrieval (0.7 vector / 0.3 BM25), and a four-layer answer defense. First response cut from 6.02 s to 0.97 s over 55 commits.": "把一个 Dify 原型重写为 4,160 行 FastAPI 服务：手写异步流水线、混合检索（0.7 向量 / 0.3 BM25）、四层回答防御。首次响应从 6.02 秒降到 0.97 秒，历经 55 次提交。",
  "Agent Systems": "智能体系统",
  "A 24-tool editor agent that plans, builds and repairs 3D/AR scenes — a three-round review loop, deterministic fixes with zero extra LLM calls, and automatic rollback when the score drops.": "一个能规划、搭建并修复 3D/AR 场景的 24 工具编辑智能体——三轮评审循环、零额外 LLM 调用的确定性修复，以及分数下降时的自动回滚。",
  "Multimodal & Edge": "多模态与端侧",
  "MediaPipe at 468 / 33 / 21 landmarks, InsightFace fallback, pinhole 3D back-projection, self-compiled WASM, and five-modality content moderation. Patent CN122200771A covers the on-device face-keypoint pipeline.": "MediaPipe 468 / 33 / 21 关键点、InsightFace 兜底、针孔 3D 反投影、自编译 WASM，以及五模态内容审核。专利 CN122200771A 覆盖端侧人脸关键点流水线。",
  "Evaluation & Inference": "评测与推理",
  "Profiling before optimising: 66 experiments on VLM inference for AICAS (0.3305), a ~3k-line SWE evaluator that caught six conclusion-flipping bugs, and a SUMO traffic system that placed 1/179 in the preliminary round.": "先剖析再优化：为 AICAS 做了 66 组 VLM 推理实验（0.3305），一个约 3k 行 SWE 评测器抓出六个会改变结论的 bug，以及一个在 SUMO 预赛拿到 1/179 的交通系统。",
  "04 — Work": "04 — 工作",
  "Three selected pieces": "三个精选作品",
  "Projects": "项目",
  "Agent security · Competition · 2026": "智能体安全 · 竞赛 · 2026",
  "Multi-step prompt-injection and tool-abuse attacks against multi-layer agent defenses. 19 targets, 5 fully broken, score 0.2630 — 1st of 258 in the preliminary round, 10th of 258 in the final; the write-up is a single-author paper accepted at IJCAI-ECAI 2026 Workshop WS06.": "针对多层智能体防御的多步提示注入与工具滥用攻击。19 个目标，5 个被完全攻破，得分 0.2630——预赛 258 支队伍第 1，决赛第 10；相关 write-up 为单作者论文，被 IJCAI-ECAI 2026 Workshop WS06 接收。",
  "1 / 258 · prelim": "1 / 258 · 预赛",
  "RL · SUMO · Traffic · 2026": "强化学习 · SUMO · 交通 · 2026",
  "Traffic Signal Control": "交通信号控制",
  "Reinforcement-learning signal control on a SUMO digital twin. A default-SUMO signal bug had spiked hourly cost to 1,257; phase locking cut it to 170 (−86%), below the 257 baseline, and lifted departures/completions by +74% / +100% over baseline — 1st of 179 in the preliminary round, 6th of 179 in the qualifiers, finalist.": "SUMO 数字孪生上的强化学习信号控制。默认 SUMO 信号 bug 曾把每小时成本推到 1,257；相位锁定把它降到 170（−86%），低于 257 基线，并将通行/完成量相对基线提升 +74% / +100%——预赛 179 支队伍第 1，资格赛第 6，进入决赛。",
  "1 / 179 · prelim": "1 / 179 · 预赛",
  "Inference · VLM · IEEE · 2026": "推理 · VLM · IEEE · 2026",
  "Efficient VLM Serving": "高效 VLM 推理服务",
  "Black-box VLM inference optimization under IEEE AICAS 2026 rules. 66 controlled, profiler-driven experiments (aten::mm 65.8%); 73rd → 47th of 514 teams, final score 0.3305, TTFT 45.67 ms, 42.85 tok/s.": "在 IEEE AICAS 2026 规则下做黑盒 VLM 推理优化。66 组受控、剖析驱动的实验（aten::mm 占 65.8%）；在 514 支队伍中从第 73 升到第 47，最终得分 0.3305，TTFT 45.67 ms，42.85 tok/s。",
  "47 / 514 · final": "47 / 514 · 决赛",
  "05 — Contact": "05 — 联系",
  "Let’s talk": "聊一聊",
  "GitHub ↗": "GitHub ↗",
  "arXiv ↗": "arXiv ↗",
  "Email ↗": "邮件 ↗",
  "Send an email": "发送邮件",
  "Built from scratch — one file": "从零手写 — 单文件",
  "Back to top ↑": "回到顶部 ↑",
  "Contact": "联系",
  "Planet": "星球",

  "Agent products now hand models tools, files and permissions, so a single clever prompt is no longer the only risk. My work looks at how layered defenses — input filters, sandboxes, trace monitors — behave when an attacker plans across several steps. I design those attacks end to end, record where each layer fails, and turn the findings into an empirical study rather than a leaderboard score.": "智能体一旦能调工具、碰文件、拿权限，风险就不再是“一句话骗过模型”。我会把攻击按多步走完，观察输入过滤、沙箱和轨迹监控这些防线分别在哪一步失守，再把过程写成可复现的实证研究，而不是只记一个名次。",
  "An assistant that answers customer questions is easy to demo and hard to trust. The real problems are grounding, latency, and the long tail of questions nobody wrote a rule for. I rebuilt one such assistant as a pipeline I could control: retrieval over internal documents, a check before generation, verification after it, and a fallback when confidence is low.": "客服问答在 demo 里往往显得很聪明，真正难的是长期可信：答案有没有依据、延迟能不能接受、遇到没写进规则的问题会不会胡编。我把它做成一条能控制的链路——先检索内部资料，生成前判断该不该回答，生成后再核验，拿不准就走兜底。",
  "Generating a single 3D object is a model problem; building a whole scene is a planning problem. Objects must sit on real surfaces, look right from several angles and follow interaction rules. I build the planning and repair layer around the model: a fixed set of tools, rule-based fixes, and a review loop that undoes steps when the result gets worse.": "生成单个 3D 物体是模型问题，搭出一整个场景是规划问题：物体要落在真实表面上，从多个角度看都成立，还要遵守交互规则。我在模型外面加了一层规划和修复：固定一组工具、用规则修正位置，效果变差就回滚。",
  "On a phone or AR glasses, face and hand tracking has to keep working in bad light, at odd angles and on weak hardware. Off-the-shelf models do not. I work on model cascades, automatic cropping and calibration so the output stays usable, and on the unglamorous packaging work that gets the same pipeline running on the device.": "手机和 AR 眼镜上的脸手追踪，弱光、偏角度、性能差的设备都得能用，现成模型往往不够。我做模型级联、自动裁切和校准，也做让这套流程真正跑上设备的工程封装。",
  "Most optimisation work starts with a metric and ends with a nicer metric. I start by asking whether the measurement is right. That has meant building evaluators with known ground truth, running controlled experiments on the serving system, and reporting negative results — including the cases where the model was fine and the benchmark was not.": "多数优化从指标开始、到一个更好看的指标结束；我更先问这个度量本身对不对。做有真值参照的评测、在服务系统上做受控实验，也把“模型没问题、是 benchmark 有问题”的负结果写下来。",
  "Ten selected pieces": "十个作品",
  "Case study": "案例",
  "Challenge": "竞赛",
  "Evaluation": "评测",
  "Inference": "推理优化",
  "Product": "产品",
  "Agent system": "智能体系统",
  "Patent pending": "专利审查中",
  "Generative vision": "生成式视觉",
  "Research": "研究",
  "Search & optimization": "搜索与优化",
  "Evaluation harness": "评测框架",
  "Grounded retrieval": "基于依据的检索",
  "Enterprise Q&A": "企业问答",
  "Product 2025–2026": "产品 · 2025–2026",
  "Scene planning": "场景规划",
  "AR editor agent": "AR 编辑智能体",
  "3D / AR 2026": "3D / AR 2026",
  "On-device vision": "端侧视觉",
  "Image security": "图像安全",
  "Attack & defense": "攻防",
  "Interpretability": "可解释性",
  "Agent security · Competition · 2026": "智能体安全 · 竞赛 · 2026",
  "Reinforcement learning · SUMO · 2026": "强化学习 · 交通仿真 · 2026",
  "Optimization · NeurIPS challenge · 2026": "黑盒优化 · NeurIPS 挑战赛 · 2026",
  "LLM evaluation · Kaggle · 2026": "模型评测 · Kaggle · 2026",
  "Inference · IEEE AICAS · 2026": "推理服务 · IEEE AICAS · 2026",
  "LLM applications · XR product · 2025–2026": "LLM 应用 · XR 产品 · 2025–2026",
  "Agent systems · 3D/AR · 2026": "智能体系统 · 3D/AR · 2026",
  "On-device vision · Patent · 2026": "端侧视觉 · 专利 · 2026",
  "Generative vision · Competition · 2025": "生成式视觉 · 竞赛 · 2025",
  "Interpretability · NeurIPS challenge · 2026": "可解释性 · NeurIPS 挑战赛 · 2026",
  "OpenClaw": "OpenClaw",
  "Traffic signal control": "交通信号控制",
  "Learn2Design": "Learn2Design",
  "Gemma 4 developer agent": "Gemma 4 开发者智能体",
  "Efficient VLM serving": "VLM 高效推理",
  "Enterprise Q&A assistant": "企业知识问答助手",
  "AR scene editor agent": "AR 场景编辑智能体",
  "On-device face tracking": "端侧人脸追踪",
  "Image scene attack & defense": "图像场景攻防",
  "AIMO interpretability": "AIMO 可解释性",
  "AI agents can call tools and touch real systems, so one filtered prompt is not enough. I designed multi-step attacks against a layered defense stack to find where filtering, sandboxes and monitoring actually break, then wrote the findings up as an empirical study.": "智能体一旦能调工具、碰真实系统，光靠一层提示词过滤远远不够。我针对“输入过滤—沙箱—轨迹监控”叠起来的多层防线设计了一串分步攻击，记录每层最先失守的地方，再把整个过程写成一份实证研究。",
  "A simulated city is a useful stress test for a control policy: many intersections, only some signals controllable, and a score that punishes instability. I built a pressure-based signal policy and found the simulator quietly overriding it; the real work was making the controller take effect without sacrificing flow.": "在 SUMO 数字孪生里调信号：路口多、能控制的信号少，评分还专门惩罚不稳定。我先看拥堵压力从哪来，再用相位锁和局部策略减少无效放行；越往后越发现，最大的问题其实是仿真器默认程序在抢控制权。",
  "A black-box design problem: you submit candidates, get only a score back, and have very few tries. I treated it as search and verification: find promising areas, screen candidates cheaply, then refine locally with an optimizer I wrote myself, keeping every experiment reproducible.": "一道黑盒设计题：提交候选、拿回一个分数，尝试次数很少。我把它当成“搜索 + 验证”——先找可能有希望的参数盆地，低成本筛选，再在局部细调，同时保证每次实验都可复现。",
  "A developer-agent benchmark where a model has to turn a request into a working solution. My focus was the evaluation itself: build the harness, run submissions and audit the metric until I could trust it — which meant catching several evaluation bugs before they turned into false conclusions.": "一个开发者智能体评测：模型拿到 issue 后，要在代码库里定位问题、提出补丁并跑通测试。我主要做评测本身——搭一套能重复运行的 harness，看模型在哪些任务上只是“看起来做对了”，再回头补评测器里的漏洞。",
  "Speed up a vision-language model without touching its weights; only the serving wrapper is under your control. I profiled the workload first, then ran controlled A/B experiments on caching, compilation and attention backends, keeping only the wins that held across repeated runs.": "在不改模型权重的前提下加速视觉语言模型，能动的只有推理服务这一层。评测集跑完先 profile 每个请求的时间花在哪，再对批处理、缓存、编译器和注意力后端做受控 A/B，只保留能重复出现的收益。",
  "An assistant that answers from a company’s own product and support material, not from the model’s memory. I rebuilt the serving path as a system I could reason about: hybrid retrieval, question gating, answer verification and a fallback when the knowledge base does not cover the case.": "基于企业内部资料的问答助手。真正难的不是让模型开口，而是让答案有出处：先检索产品文档和 FAQ，判断问题该不该答，生成后再核对引用；资料覆盖不到就明确说不知道，而不是凭模型记忆硬答。",
  "An AR scene has to work in place: objects sit on real surfaces, look right from several angles and follow interaction rules. I built the agent layer that plans the scene, places assets with a fixed set of tools, and repairs its own mistakes through a visual review step.": "AR 场景编辑器里的 agent：先扫房间，再按约束摆放物体，从多个机位渲染检查；位置不对就修，修不好就回滚。关键是给它一组固定工具和可验证的反馈，而不是让它无限自由发挥。",
  "Face tracking on mobile broke under extreme light and long distance. I designed a small on-device pipeline that chains a lightweight detector with a keypoint model and adjusts the crop automatically, and filed the method as patent CN122200771A — published, still pending.": "手机端的人脸关键点追踪，在极端光照和远距离下很容易失效。我把流程拆成轻量检测、自动裁切、关键点回归和时序平滑，并按光照调整检测策略；这套方法已申请专利并公开，目前仍在 pending。",
  "A security-focused image challenge with four sub-tasks: generate, edit and defend scene elements under adversarial conditions. I built one shared pipeline across several image models, and learned that in a long chain one weak component quietly caps the whole result.": "图片全要素攻防赛，覆盖生成、编辑、防御等多个子任务。我把 SDXL、inpainting、分割、OCR 和人脸模型串成一条统一流水线，也花了很多时间处理“前面一个模块出错，后面全跟着错”的误差传播。",
  "The question: is a model’s answer supported by its own reasoning, or is it a shortcut? I audited the dataset first, found a data leak that made simple tests look better than they were, then tested several explanations and threw out the ones that did not hold up.": "判断模型的答案是靠自己的推理撑住，还是走了捷径。我先做数据审计，发现标签几乎由题目难度决定，任何“读难度”的探针都能虚高；随后试了几种解释方法去区分稳健推理和捷径，最后把站不住的探针逐个关掉，没有为了交差硬凑一个正结果。",
};
var ZH2EN = {};
for (var k in EN2ZH) if (!(EN2ZH[k] in ZH2EN)) ZH2EN[EN2ZH[k]] = k;
var ABOUT_ZH = "我在上海做 AI 应用工程，平时主要和智能体、检索、多模态系统打交道。我在多伦多大学念的是数学与统计，后来在一家 XR 产品公司做了一年半的 AI 落地：端侧视觉、内容审核、重新搭了一套 RAG 服务、一个能调用 24 个工具的 3D/AR 编辑智能体，以及智能体安全评测。比起好看的 demo，我更在意那些不太显眼、却决定系统能不能用的部分：找到真正的瓶颈，把负面结果记下来，让系统在真实设备上稳定运行。";
var ABOUT_EN = "";
var SKIP_I18N = "script,style,noscript,.about-text,.mq-big,#planet-labels,#pl-places,#pl-card,#pl-near,#langBtn,#pl-lang";
function i18nInit(){
  var about = document.querySelector('.about-text');
  if (about) ABOUT_EN = about.textContent.replace(/\s+/g, ' ').trim();
  try { applyLang(window.__LANG || 'en', true); } catch (err) { window.__i18nErr = String(err && err.stack || err); }
}
document.addEventListener('click', function(e){
  var b = e.target && e.target.closest && e.target.closest('#langBtn,#pl-lang');
  if (!b) return;
  e.preventDefault(); e.stopPropagation();
  try { applyLang(window.__LANG === 'zh' ? 'en' : 'zh'); } catch (err) { window.__i18nErr = String(err && err.stack || err); }
}, true);
function translateText(lang){
  var map = lang === 'zh' ? EN2ZH : ZH2EN;
  var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  var n;
  while ((n = walker.nextNode())){
    var p = n.parentElement; if (!p) continue;
    if (p.closest(SKIP_I18N)) continue;
    var raw = n.nodeValue, key = raw.trim();
    if (!key) continue;
    var to = map[key];
    if (to) n.nodeValue = raw.replace(key, to);
  }
}
function applyLang(lang, first){
  lang = lang === 'zh' ? 'zh' : 'en';
  window.__LANG = lang;
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  try { localStorage.setItem('cw-lang', lang); } catch (e) {}
  translateText(lang);
  var big = document.querySelector('.mq-big');
  if (big) big.innerHTML = lang === 'zh' ? '把模型<br>讲<br>清楚' : 'Make<br>it<br>legible';
  if (window.__setAboutText && ABOUT_EN) window.__setAboutText(lang === 'zh' ? ABOUT_ZH : ABOUT_EN);
  ["langBtn", "pl-lang"].forEach(function(id){
    var b = document.getElementById(id); if (!b) return;
    b.textContent = lang === 'zh' ? 'EN' : '中文';
    b.setAttribute('aria-label', lang === 'zh' ? 'Switch to English' : '切换到中文');
  });
  document.title = lang === 'zh' ? 'Chengwei Chu — AI 应用工程师' : 'Chengwei Chu — AI Engineer';
  var meta = document.querySelector('meta[name="description"]');
  if (meta) meta.setAttribute('content', lang === 'zh'
    ? 'Chengwei Chu — 常驻上海的 AI 应用工程师。智能体系统、RAG、多模态视觉与智能体安全。'
    : 'Chengwei Chu — AI application engineer in Shanghai. Agent systems, RAG, multimodal vision, and agent security.');
  if (window.__applyPlanetLang) window.__applyPlanetLang(lang);
}
(function(){
  var saved = null;
  try { saved = localStorage.getItem('cw-lang'); } catch (e) {}
  var q = (location.search.match(/[?&]lang=(en|zh)/) || [])[1];
  var lang = q || saved || (((navigator.language || '').toLowerCase().indexOf('zh') === 0) ? 'zh' : 'en');
  window.__LANG = lang === 'zh' ? 'zh' : 'en';
})();
if (document.readyState === 'loading'){
  document.addEventListener('DOMContentLoaded', function(){ setTimeout(i18nInit, 0); });
} else {
  setTimeout(i18nInit, 0);
}

})();

/* signal: the classic bundle executed */
window.__classicLoaded = true;
if (window.__loadAppReady) window.__loadAppReady();
