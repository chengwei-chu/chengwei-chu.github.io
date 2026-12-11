
/* ============================================================
   PLANET MODE — three.js scene for the portfolio landing.
   Single-file build: this module is inlined after the vendored
   three.js module (MIT, three 0.160.1) via importmap.
   ============================================================ */
import * as THREE from 'three';

window.__planetUI = true;

const D2R = Math.PI / 180;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const dirOf = (lat, lon) => V(Math.cos(lat * D2R) * Math.sin(lon * D2R), Math.sin(lat * D2R), Math.cos(lat * D2R) * Math.cos(lon * D2R));
const ang = (a, b) => Math.acos(clamp(a.dot(b), -1, 1)) / D2R;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const R = 12;
const SUN = dirOf(14, -34).normalize();
const OCEAN = dirOf(-20, 55).normalize();
const PEAK = dirOf(52, 96).normalize();

/* ---------- deterministic noise ---------- */
let seed = 11;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const f = (t) => t * t * (3 - 2 * t);
  const u = f(x - xi), v = f(y - yi), w = f(z - zi), L = THREE.MathUtils.lerp;
  return L(L(L(hash(xi, yi, zi), hash(xi + 1, yi, zi), u), L(hash(xi, yi + 1, zi), hash(xi + 1, yi + 1, zi), u), v),
    L(L(hash(xi, yi, zi + 1), hash(xi + 1, yi, zi + 1), u), L(hash(xi, yi + 1, zi + 1), hash(xi + 1, yi + 1, zi + 1), u), v), w);
}
const fbm = (p, s) => vnoise(p.x * s, p.y * s, p.z * s) * 0.6 + vnoise(p.x * s * 2.1 + 9, p.y * s * 2.1, p.z * s * 2.1) * 0.3 + vnoise(p.x * s * 4.3, p.y * s * 4.3 + 5, p.z * s * 4.3) * 0.1;

/* ---------- places ---------- */
const south = (n) => { const t = n.clone().sub(V(0, 1, 0)); t.addScaledVector(n, -t.dot(n)); return t.normalize(); };
const PLACES = [
  { id: 'about',    name: 'About',     place: '02 — education', target: '#about',    n: dirOf(70, -35), flat: 10.4, stand: 2.4, labelH: 3.0 },
  { id: 'research', name: 'Research',  place: '03 — work',      target: '#research', n: dirOf(25, 75),  flat: 16.0, stand: 2.6, labelH: 4.3 },
  { id: 'projects', name: 'Projects',  place: '04 — home',      target: '#projects', n: dirOf(20, 150), flat: 10.6, stand: 2.4, labelH: 2.9 },
  { id: 'contact',  name: "Let's talk", place: '05 — signal',   target: '#contact',  n: dirOf(-15, 30), flat: 5.0, stand: 1.6, labelH: 1.7 },
];
for (const p of PLACES) p.front = south(p.n);

/* ---------- bilingual helpers ---------- */
const ZH_PLACES = {
  about:    { name: '关于',   place: '02 — 教育' },
  research: { name: '研究',   place: '03 — 工作' },
  projects: { name: '项目',   place: '04 — 家乡' },
  contact:  { name: '聊一聊', place: '05 — 联系' },
};
const isZh = () => window.__LANG === 'zh';
const pName = (p) => (isZh() && ZH_PLACES[p.id]) ? ZH_PLACES[p.id].name : p.name;
const pSub  = (p) => (isZh() && ZH_PLACES[p.id]) ? ZH_PLACES[p.id].place : p.place;
const labelHTML = (p) => `<i></i><b>${pName(p)}</b>`;
const placesHTML = () => PLACES.map((p) => `<button type="button" class="pl-place" data-place="${p.id}"><i></i><b>${pName(p)}</b><span>${pSub(p)}</span></button>`).join('');

export function heightAt(n) {
  let h = 0.62 + (fbm(n, 2.4) - 0.5) * 1.6;
  const ca = ang(n, OCEAN) + (fbm(n, 2.9) - 0.5) * 18 + (vnoise(n.x * 7.3, n.y * 7.3, n.z * 7.3) - 0.5) * 8;
  h = THREE.MathUtils.lerp(h, -1.05 + (fbm(n, 5) - 0.5) * 0.4, smooth(44, 26, ca));
  const pa = ang(n, PEAK);
  h += 2.2 * Math.exp(-(pa * pa) / 95) * (0.85 + 0.3 * vnoise(n.x * 9, n.y * 9, n.z * 9));
  for (const p of PLACES) {
    const a = ang(n, p.n);
    if (a < p.flat * 1.6) h = THREE.MathUtils.lerp(h, p.id === 'contact' ? 0.18 : 0.34, smooth(p.flat * 1.6, p.flat * 0.72, a));
  }
  return h;
}

/* ---------- primitives ---------- */
const mats = new Map();
const mat = (color, o = {}) => {
  const k = color + JSON.stringify(o);
  if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.92, metalness: 0, ...o }));
  return mats.get(k);
};
const glow = (color, i = 2.4) => mat(color, { emissive: color, emissiveIntensity: i });
const mesh = (geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };
const box = (w, h, d, m, ...p) => mesh(new THREE.BoxGeometry(w, h, d), m, ...p);
const cyl = (rt, rb, h, seg, m, ...p) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m, ...p);
const cone = (r, h, seg, m, ...p) => mesh(new THREE.ConeGeometry(r, h, seg), m, ...p);
const ball = (r, det, m, ...p) => mesh(new THREE.IcosahedronGeometry(r, det), m, ...p);
const G = (...kids) => { const g = new THREE.Group(); kids.forEach((k) => k && g.add(k)); return g; };
const pointLight = (color, intensity, dist, x, y, z) => { const l = new THREE.PointLight(color, intensity, dist, 1.7); l.position.set(x, y, z); return l; };
let cloudTex = null;
function cloudTexture() {
  if (cloudTex) return cloudTex;
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128;
  const c = cv.getContext('2d');
  for (let i = 0; i < 9; i++) {
    const x = 40 + Math.random() * 176, y = 46 + Math.random() * 38, r = 24 + Math.random() * 26;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  }
  cloudTex = new THREE.CanvasTexture(cv); cloudTex.colorSpace = THREE.SRGBColorSpace; return cloudTex;
}
let glowTex = null;
function glowTexture() {
  if (glowTex) return glowTex;
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const c = cv.getContext('2d'), g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, 'rgba(255,255,255,.75)');
  g.addColorStop(0.45, 'rgba(255,255,255,.22)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  glowTex = new THREE.CanvasTexture(cv); glowTex.colorSpace = THREE.SRGBColorSpace; return glowTex;
}
function addGlow(g, x, y, z, color, size, opacity = 0.85) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
  sp.position.set(x, y, z); sp.scale.set(size, size, 1); g.add(sp); return sp;
}
function basis(n, front, lift = 0) {
  const z = front.clone().addScaledVector(n, -front.dot(n)).normalize();
  const x = n.clone().cross(z);
  return new THREE.Matrix4().makeBasis(x, n, z).setPosition(n.clone().multiplyScalar(R + heightAt(n) + lift));
}
function placeOn(obj, n, front, lift = 0) { obj.matrixAutoUpdate = false; obj.matrix.copy(basis(n, front, lift)); obj.matrixWorldNeedsUpdate = true; return obj; }

const C = {
  wood: '#c08a5c', woodDark: '#6f4a36', cream: '#f0e6d2', white: '#f7f4ec', plum: '#8c3f54', teal: '#37837d',
  stone: '#b9b3c0', stoneDark: '#6b6579', lamp: '#ffcf86', orange: '#e07a45', rose: '#e9a0ae', navy: '#1d2540', skin: '#e7b28c',
};

/* ---------- landmark builders (local units: 1 unit ≈ 0.6° on a radius-12 planet) ---------- */
function plaza(r, tone = '#a9bd92') {
  return G(
    cyl(r, r * 1.05, 0.14, 24, mat(tone), 0, 0.07, 0),
    cyl(r * 1.06, r * 1.1, 0.07, 24, mat('#b3ab99'), 0, 0.035, 0),
    mesh(new THREE.TorusGeometry(r * 0.99, 0.022, 6, 56), mat('#efe7d2'), 0, 0.145, 0, Math.PI / 2, 0, 0),
  );
}

function buildCabin(anim) {
  /* Toronto: CN Tower + U of T style hall sharing one stone plaza */
  const maples = [];
  [[-2.5, 1.0], [-2.1, 1.55], [2.45, 1.0], [2.7, -0.3], [-2.55, -1.1], [0.15, 2.15]].forEach(([x, z], i) => {
    maples.push(cyl(0.05, 0.07, 0.6, 5, mat(C.woodDark), x, 0.44, z));
    maples.push(ball(0.26 + (i % 2) * 0.06, 1, mat(['#d1673f', '#e0893f', '#c9564a'][i % 3]), x, 0.95, z));
  });
  const hall = G(
    box(2.5, 1.0, 1.55, mat('#e8dfcb'), -0.95, 0.64, 0.15),
    box(2.6, 0.12, 1.65, mat(C.stoneDark), -0.95, 0.2, 0.15),
    mesh(new THREE.ConeGeometry(1.55, 0.6, 4), mat('#3f7d7a'), -0.95, 1.42, 0.15, 0, Math.PI / 4, 0),
    box(0.42, 0.5, 0.42, mat(C.stoneDark), -1.55, 1.85, -0.2),
    box(0.34, 0.44, 0.1, mat(C.woodDark), -0.95, 0.45, 0.93),
    box(0.5, 0.28, 0.06, glow('#ffd9a0', 2.2), -0.35, 0.55, 0.94),
    ...[-0.45, 0.05, 0.55].map((x) => cyl(0.085, 0.095, 0.66, 8, mat('#f6f1e3'), -0.95 + x, 0.48, 0.96)),
    ...[-0.45, 0.05, 0.55].map((x) => box(0.14, 0.1, 0.14, mat('#f6f1e3'), -0.95 + x, 0.85, 0.96)),
  );
  const tower = G(
    cyl(0.13, 0.22, 3.3, 10, mat('#f1ede4'), 0, 1.65, 0),
    cyl(0.5, 0.5, 0.1, 14, mat('#e4dfd4'), 0, 3.35, 0),
    cyl(0.44, 0.44, 0.55, 14, mat('#f7f4ec'), 0, 3.66, 0),
    cyl(0.5, 0.5, 0.12, 14, mat('#e4dfd4'), 0, 3.99, 0),
    cyl(0.04, 0.07, 1.55, 8, mat('#cfc8bd'), 0, 4.82, 0),
    ball(0.06, 1, glow('#ff9a7a', 3.4), 0, 5.65, 0),
  );
  tower.position.set(1.9, 0.14, -0.55);
  const path = box(1.55, 0.06, 0.55, mat('#c2b9a5'), 0.5, 0.17, -0.1);
  const city = G(plaza(2.9), hall, tower, path, ...maples, pointLight('#f0e2c8', 1.6, 6, 0.2, 1.1, 1.9));
  city.scale.setScalar(1.2);
  const g = G(city);
  addGlow(g, -0.35, 0.95, 1.25, 0xffc078, 2.0, 0.45);
  addGlow(g, 1.9, 3.75, -0.55, 0x9fd7ff, 1.8, 0.45);
  addGlow(g, 1.9, 5.7, -0.55, 0xff9a7a, 1.7, 0.5);
  return g;
}

function buildObservatory(anim) {
  /* Shanghai: towers stand directly on a paved terrain quarter (no platform/disc) */
  const cx = -1.05, cz = 0.65;
  const foot = (x, z) => cyl(0.5, 0.56, 0.05, 8, mat('#b3aa98'), x, 0.025, z);
  /* Oriental Pearl: three wide-spread diagonal legs (triangular base) -> lower big sphere -> 5 beads -> upper sphere -> antenna */
  const pearl = [];
  const legTop = 1.78, legR0 = 0.92, legR1 = 0.33;
  for (let k = 0; k < 3; k++) {
    const a = k * Math.PI * 2 / 3 + 0.35;
    const bx = cx + Math.cos(a) * legR0, bz = cz + Math.sin(a) * legR0;
    const tx = cx + Math.cos(a) * legR1, tz = cz + Math.sin(a) * legR1;
    const from = new THREE.Vector3(bx, 0.10, bz), to = new THREE.Vector3(tx, legTop, tz);
    const len = from.distanceTo(to);
    const m = cyl(0.115, 0.225, len, 8, mat('#ded4c5'));
    m.position.copy(from).add(to).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
    pearl.push(m);
    pearl.push(cyl(0.26, 0.31, 0.12, 8, mat('#cfc5b5'), bx, 0.06, bz));
  }
  const sLowerY = 2.36;
  pearl.push(
    cyl(0.30, 0.35, 0.22, 10, mat('#efe7db'), cx, 1.85, cz),
    ball(0.60, 1, mat('#efe6de'), cx, sLowerY, cz),
    cyl(0.615, 0.615, 0.20, 14, mat('#b5566e'), cx, sLowerY, cz),
    cyl(0.585, 0.585, 0.05, 14, mat('#c76b82'), cx, sLowerY - 0.17, cz),
    cyl(0.115, 0.155, 1.55, 8, mat('#eee5d9'), cx, 3.72, cz),
  );
  for (let i = 0; i < 5; i++) {
    pearl.push(ball(0.10, 0, mat('#b5566e'), cx, 3.02 + i * 0.30, cz + 0.125));
    pearl.push(ball(0.052, 0, mat('#f3c2cf'), cx, 3.02 + i * 0.30, cz + 0.235));
  }
  pearl.push(
    ball(0.34, 1, mat('#f0e7dc'), cx, 4.72, cz),
    cyl(0.345, 0.345, 0.12, 12, mat('#b5566e'), cx, 4.72, cz),
    ball(0.21, 1, mat('#efe6de'), cx, 5.28, cz),
    cyl(0.215, 0.215, 0.09, 12, mat('#c76b82'), cx, 5.28, cz),
    cyl(0.11, 0.15, 0.26, 8, mat('#ded5c7'), cx, 5.55, cz),
    cyl(0.022, 0.04, 1.15, 6, mat('#cfc7bb'), cx, 6.25, cz),
    ball(0.05, 0, glow('#ffe6c8', 2.2), cx, 6.85, cz),
  );
  pearl.push(cyl(0.52, 0.60, 0.42, 10, mat('#c9bfae'), cx, -0.06, cz));
  const pearlG = G(...pearl);
  /* Shanghai World Financial Center: one continuous tapered square shaft (no stepped panels from orbit)
     + short inverted-trapezoid aperture flush on top. */
  const sw = [
    box(1.42, 0.5, 1.3, mat('#7b8d8a'), 1.5, -0.06, -0.3),
    cyl(0.44, 0.74, 4.62, 4, mat('#8d9f9c'), 1.5, 2.32, -0.3, 0, Math.PI / 4, 0),
    cyl(0.30, 0.36, 0.10, 4, mat('#a3b5b0'), 1.5, 4.62, -0.3, 0, Math.PI / 4, 0),
  ];
  /* short legs diverging upward -> inverted trapezoid opening, bottom sits on the shaft top */
  sw.push(
    box(0.24, 1.0, 0.62, mat('#93a6a1'), 1.5 - 0.27, 5.10, -0.3, 0, 0, 0.17),
    box(0.24, 1.0, 0.62, mat('#93a6a1'), 1.5 + 0.27, 5.10, -0.3, 0, 0, -0.17),
    box(0.88, 0.08, 0.68, mat('#a3b5b0'), 1.5, 5.62, -0.3),
    box(0.92, 0.04, 0.70, mat('#b3c6c0'), 1.5, 5.68, -0.3),
  );
  /* generic low Bund-side buildings (deliberately simple; not a named landmark) */
  const jin = G(
    box(1.55, 0.5, 1.25, mat('#b3a894'), -2.35, -0.06, -0.6),
    box(0.66, 1.55, 0.60, mat('#cfc1a8'), -2.15, 0.80, -0.72),
    box(0.52, 1.05, 0.52, mat('#e0d3ba'), -2.62, 0.56, -0.38),
    box(0.46, 0.35, 0.46, mat('#d6c7ac'), -2.88, 1.18, -0.7),
    box(0.40, 0.02, 0.40, glow('#ffd79a', 1.2), -2.15, 1.10, -0.72 + 0.31),
    box(0.30, 0.26, 0.02, glow('#ffd79a', 1.2), -2.15, 1.42, -0.72 + 0.31),
    box(0.24, 0.20, 0.02, glow('#ffd79a', 1.2), -2.62, 0.80, -0.38 + 0.27),
  );
  const trees = G(
    cyl(0.04, 0.06, 0.3, 5, mat(C.woodDark), -1.55, 0.15, 1.35),
    ball(0.28, 1, mat('#d97a6a'), -1.55, 0.5, 1.35),
    cyl(0.04, 0.06, 0.3, 5, mat(C.woodDark), 1.5, 0.15, 1.2),
    ball(0.25, 1, mat('#e8a07f'), 1.5, 0.48, 1.2),
  );
  const city = G(pearlG, ...sw, jin, trees,
    pointLight('#ffcf9f', 1.9, 6, -0.4, 1.1, 1.2));
  city.scale.setScalar(1.25);
  const g = G(city);
  addGlow(g, cx, 4.2, cz, 0xffb0b8, 1.8, 0.30);
  addGlow(g, 1.5, 5.5, -0.3, 0xa7c8c2, 1.6, 0.14);
  return g;
}

function buildWorkshop(anim) {
  /* Huangshan: Guest-Greeting Pine leaning over a granite ledge, its long right arm
     reaching out horizontally like the classic photograph. */
  const pad = (x, y, z, sx, sz, ry = 0, tone = '#3f704e', sy = 0.16) => {
    const m = ball(1, 1, mat(tone));
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.rotation.y = ry;
    return m;
  };
  const rock = (x, y, z, sx, sy, sz, ry = 0, tone = '#7f8978') => {
    const m = ball(1, 0, mat(tone));
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.rotation.y = ry;
    return m;
  };
  const pine = G(
    /* leaning trunk: three segments, slightly offset so it reads as a real tree */
    cyl(0.10, 0.16, 1.05, 5, mat(C.woodDark), 0.02, 0.78, 0.15, 0, 0, -0.05),
    cyl(0.075, 0.10, 0.9, 5, mat(C.woodDark), 0.06, 1.73, 0.15, 0, 0, -0.16),
    cyl(0.05, 0.072, 0.75, 5, mat(C.woodDark), 0.02, 2.52, 0.15, 0, 0, 0.05),
    /* one dominant right arm, reaching far over the cliff */
    cyl(0.044, 0.064, 0.9, 5, mat(C.woodDark), 0.46, 1.9, 0.12, 0, 0, -1.36),
    cyl(0.034, 0.048, 0.9, 5, mat(C.woodDark), 1.28, 1.82, 0.12, 0, 0, -1.5),
    cyl(0.024, 0.036, 0.8, 5, mat(C.woodDark), 2.05, 1.71, 0.12, 0, 0, -1.62),
    cyl(0.018, 0.026, 0.4, 5, mat(C.woodDark), 2.48, 1.62, 0.12, 0, 0, -1.72),
    /* short low left arm */
    cyl(0.034, 0.046, 0.7, 5, mat(C.woodDark), -0.32, 1.56, 0.12, 0, 0, 1.42),
    cyl(0.022, 0.03, 0.35, 5, mat(C.woodDark), -0.78, 1.48, 0.12, 0, 0, 1.54),
    /* right arm needle pads: long, separate, progressively smaller */
    pad(0.5, 1.99, 0.12, 0.4, 0.27, 0.1, '#3b6b49', 0.12),
    pad(1.05, 1.95, 0.12, 0.45, 0.3, -0.15, '#467853', 0.12),
    pad(1.55, 1.88, 0.12, 0.42, 0.29, 0.25, '#3a6948', 0.12),
    pad(2.0, 1.79, 0.12, 0.36, 0.25, -0.3, '#477a54', 0.11),
    pad(2.32, 1.7, 0.12, 0.26, 0.18, 0.35, '#356444', 0.1),
    /* left arm pads: low and short */
    pad(-0.28, 1.66, 0.12, 0.34, 0.23, -0.2, '#3d6e4b', 0.12),
    pad(-0.66, 1.58, 0.12, 0.28, 0.2, 0.25, '#477a54', 0.1),
    /* extra needle tufts between the main pads */
    pad(0.78, 2.04, 0.12, 0.24, 0.17, 0.2, '#4a7c58', 0.08),
    pad(1.3, 1.98, 0.12, 0.26, 0.18, -0.1, '#356444', 0.08),
    pad(1.78, 1.9, 0.12, 0.24, 0.16, 0.3, '#4a7c58', 0.08),
    pad(2.16, 1.8, 0.12, 0.2, 0.14, -0.2, '#3a6948', 0.08),
    pad(-0.5, 1.7, 0.12, 0.2, 0.14, 0.2, '#356444', 0.08),
    /* crown is a cluster of small irregular pads, not one umbrella */
    pad(-0.38, 2.9, 0.12, 0.3, 0.2, -0.2, '#3f704e', 0.1),
    pad(-0.1, 2.94, 0.12, 0.26, 0.18, 0.1, '#477a54', 0.1),
    pad(0.2, 2.87, 0.12, 0.28, 0.2, 0.3, '#3a6948', 0.1),
    pad(0.42, 2.78, 0.12, 0.24, 0.17, -0.1, '#4a7c58', 0.09),
    pad(-0.18, 2.74, 0.12, 0.2, 0.15, 0.2, '#356444', 0.08),
    pad(0.08, 2.66, 0.12, 0.18, 0.13, 0, '#3f704e', 0.07),
    cone(0.17, 0.3, 6, mat('#4a7c58'), 0, 3.05, 0.12)
  );
  const pineBig = G(pine);
  pineBig.scale.setScalar(1.3);
  pineBig.position.set(-0.45, -0.18, -0.25);

  const rocks = G(
    /* the carved boulder on the left, from the photograph */
    rock(-1.4, 0.55, -0.35, 1.0, 0.7, 0.82, 0.35, '#818b7a'),
    rock(-0.88, 0.32, 0.48, 0.52, 0.32, 0.46, 0.1, '#909987'),
    /* low broken granite ridge, not a wall or a pyramid */
    rock(1.25, 0.42, -1.5, 1.15, 0.42, 0.65, 0.2, '#7c8676'),
    rock(-0.9, 0.36, -1.55, 0.95, 0.36, 0.6, -0.2, '#848e7c'),
    box(0.7, 0.5, 0.45, mat('#7b8575'), 2.0, 0.45, -1.35, 0, 0.5, 0),
    box(0.5, 0.35, 0.35, mat('#8b9482'), -2.15, 0.35, -1.7, 0, 0.55, 0.05)
  );
  const smallPine = (x, z, sc) => G(
    cyl(0.03 * sc, 0.045 * sc, 0.4 * sc, 5, mat(C.woodDark), x, 0.34 * sc, z),
    cone(0.22 * sc, 0.45 * sc, 6, mat('#3f7d52'), x, 0.7 * sc, z)
  );
  const pines = [smallPine(-1.55, 1.35, 0.85), smallPine(1.85, 1.4, 0.8)];
  const pavilion = G(
    box(0.52, 0.3, 0.42, mat(C.plum), 1.62, 0.28, 1.2),
    mesh(new THREE.ConeGeometry(0.38, 0.30, 4), mat('#3b3a44'), 1.62, 0.58, 1.2, 0, Math.PI / 4, 0),
    box(0.16, 0.16, 0.02, glow('#ffcf86', 2.2), 1.62, 0.32, 1.42)
  );
  const clouds = [];
  for (let i = 0; i < 6; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTexture(), color: '#eef2f8', transparent: true, opacity: 0.44, depthWrite: false }));
    sp.position.set(-3.0 + i * 1.2, 0.4 + (i % 2) * 0.2, 1.3 - (i % 3) * 0.9);
    sp.scale.set(3.0 + (i % 3) * 0.55, 0.9, 1);
    clouds.push(sp);
  }
  const city = G(plaza(2.1, '#9fb683'), rocks, pineBig, ...pines, pavilion, ...clouds, pointLight('#e8e2cc', 1.2, 6, 0.6, 1.2, 1.5));
  city.scale.setScalar(1.2);
  const g = G(city);
  addGlow(g, 1.62, 0.7, 1.35, 0xffcf86, 2.0, 0.4);
  anim.push((t) => {
    clouds.forEach((sp, i) => {
      sp.position.x += Math.sin(t * 0.12 + i) * 0.0025;
      sp.material.opacity = 0.34 + Math.sin(t * 0.3 + i) * 0.09;
    });
  });
  return g;
}

function buildDock(anim) {
  const pil = [0.6, 1.4, 2.2].flatMap((z) => [0.52, -0.52].map((x) => cyl(0.045, 0.045, 0.55, 5, mat(C.woodDark), x, -0.22, z)));
  const g = G(
    box(1.0, 0.09, 2.8, mat(C.wood), 0, 0.02, 1.5),
    ...pil,
    cyl(0.04, 0.05, 1.25, 5, mat(C.woodDark), 0.55, 0.62, 0.55),
    ball(0.1, 0, glow(C.lamp, 3), 0.55, 1.27, 0.55),
    cyl(0.035, 0.045, 1.25, 5, mat(C.woodDark), -0.55, 0.62, 2.1),
    ball(0.1, 0, glow(C.lamp, 3), -0.55, 1.27, 2.1),
    box(0.42, 0.24, 0.3, mat(C.plum), -0.9, 0.36, 0.25),
    pointLight('#ffc078', 4.5, 7, 0.2, 1.2, 1.6),
  );
  addGlow(g, 0, 1.15, 2.4, 0xffc078, 2.4, 0.7);
  return g;
}

function buildBoat(anim) {
  const sail = new THREE.Shape(); sail.moveTo(0, 0); sail.lineTo(0, 1.35); sail.lineTo(0.85, 0.08);
  const boat = G(
    box(0.85, 0.28, 1.8, mat(C.cream), 0, 0, 0),
    cone(0.37, 0.62, 4, mat(C.cream), 0, 0, 1.12, Math.PI / 2, Math.PI / 4, 0),
    box(0.88, 0.07, 1.65, mat(C.plum), 0, 0.17, 0),
    box(0.46, 0.3, 0.42, mat(C.wood), 0, 0.27, -0.72),
    box(0.5, 0.05, 0.46, mat('#6b4a38'), 0, 0.44, -0.72),
    cyl(0.035, 0.045, 1.55, 5, mat(C.woodDark), 0, 1.0, -0.95),
    mesh(new THREE.ShapeGeometry(sail), mat(C.white, { side: THREE.DoubleSide, emissive: '#fff', emissiveIntensity: 0.14 }), 0.02, 0.46, -0.9, 0, Math.PI / 2, 0),
    ball(0.05, 0, glow('#ffcf86', 3), 0, 1.8, -0.95),
  );
  const pivot = G(boat);
  anim.push((t) => {
    boat.position.y = Math.sin(t * 1.1) * 0.035;
    boat.rotation.z = Math.sin(t * 0.9) * 0.04;
    boat.rotation.y = 0.3 + Math.sin(t * 0.33) * 0.1;
  });
  return pivot;
}

/* tiny hero standing at the cabin */
function buildFigure() {
  const legs = [box(0.1, 0.3, 0.11, mat('#2a3350'), -0.075, 0.15, 0), box(0.1, 0.3, 0.11, mat('#2a3350'), 0.075, 0.15, 0)];
  const arms = [box(0.08, 0.3, 0.09, mat(C.skin), -0.22, 0.62, 0), box(0.08, 0.3, 0.09, mat(C.skin), 0.22, 0.62, 0)];
  const g = G(
    box(0.34, 0.4, 0.22, mat('#30506f'), 0, 0.5, 0),
    box(0.26, 0.28, 0.24, mat(C.skin), 0, 0.92, 0),
    box(0.28, 0.1, 0.26, mat('#1b1f2b'), 0, 1.07, 0),
    box(0.04, 0.04, 0.02, mat('#222'), -0.06, 0.93, 0.125),
    box(0.04, 0.04, 0.02, mat('#222'), 0.06, 0.93, 0.125),
    box(0.22, 0.1, 0.15, mat('#d94f3d'), 0, 0.73, 0.09),
    ...legs, ...arms,
  );
  g.userData = { legs, arms };
  return g;
}

/* ---------- world ---------- */
function buildWorld(anim) {
  const world = new THREE.Group();
  const pick = [];

  const ico = new THREE.IcosahedronGeometry(1, 30);
  const pos = ico.attributes.position, col = new Float32Array(pos.count * 3);
  const a = V(), b = V(), c = V(), m = V(), cc = new THREE.Color();
  const grass = ['#6fa85e', '#81bb6a', '#5c9a63', '#96cc74'].map((x) => new THREE.Color(x));
  const sand = new THREE.Color('#b9d29a'), rock = new THREE.Color('#77875f'), snow = new THREE.Color('#5f7d52'), seabed = new THREE.Color('#2f7f99');
  const shallow = new THREE.Color('#79c8c2'), wetSand = new THREE.Color('#9dc082');
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i).normalize(); b.fromBufferAttribute(pos, i + 1).normalize(); c.fromBufferAttribute(pos, i + 2).normalize();
    const ha = heightAt(a), hb = heightAt(b), hc = heightAt(c), h = (ha + hb + hc) / 3;
    m.copy(a).add(b).add(c).normalize();
    pos.setXYZ(i, ...a.multiplyScalar(R + ha).toArray());
    pos.setXYZ(i + 1, ...b.multiplyScalar(R + hb).toArray());
    pos.setXYZ(i + 2, ...c.multiplyScalar(R + hc).toArray());
    const n1 = vnoise(m.x * 7, m.y * 7, m.z * 7), n2 = hash(i, 3, 7);
    if (h < -0.7) cc.copy(seabed);
    else if (h < -0.16) cc.copy(seabed).lerp(shallow, smooth(-0.7, -0.16, h) * 0.9);
    else if (h < 0.02) cc.copy(shallow).lerp(sand, smooth(-0.16, 0.02, h));
    else if (h < 0.09) cc.copy(wetSand).lerp(sand, n2 * 0.5);
    else if (h > 2.0) cc.copy(snow).lerp(new THREE.Color('#7e9668'), n2);
    else if (h > 1.2) cc.copy(rock).lerp(new THREE.Color('#566a4c'), n2);
    else { cc.copy(grass[Math.floor(n1 * 3.99)]).lerp(grass[3], n2 * 0.45); }
    for (let k = 0; k < 3; k++) cc.toArray(col, (i + k) * 3);
  }
  ico.setAttribute('color', new THREE.BufferAttribute(col, 3));
  ico.computeVertexNormals();
  const terrain = new THREE.Mesh(ico, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.96 }));
  terrain.userData.ground = true; world.add(terrain); pick.push(terrain);

  const water = new THREE.Mesh(new THREE.IcosahedronGeometry(R - 0.03, 20), new THREE.MeshStandardMaterial({
    color: '#53cfe4', flatShading: true, roughness: 0.22, metalness: 0.04, transparent: true, opacity: 0.86, emissive: '#0d4d5c', emissiveIntensity: 0.38,
  }));
  water.userData.ground = true; world.add(water); pick.push(water);

  /* trees + rocks */
  const paint = (g, colour) => {
    const gc = new THREE.Color(colour), n = g.attributes.position.count, arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) gc.toArray(arr, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return g.toNonIndexed();
  };
  const geos = {
    pine: mergeGeo([
      paint(new THREE.CylinderGeometry(0.07, 0.11, 0.45, 5).translate(0, 0.22, 0), '#6f4a36'),
      paint(new THREE.ConeGeometry(0.5, 0.9, 6).translate(0, 0.82, 0), '#ffffff'),
      paint(new THREE.ConeGeometry(0.36, 0.75, 6).translate(0, 1.36, 0), '#f2fff2'),
    ]),
    round: mergeGeo([
      paint(new THREE.CylinderGeometry(0.07, 0.11, 0.55, 5).translate(0, 0.27, 0), '#6f4a36'),
      paint(new THREE.IcosahedronGeometry(0.5, 0).translate(0, 0.9, 0), '#ffffff'),
      paint(new THREE.IcosahedronGeometry(0.32, 0).translate(0.22, 1.2, 0.05), '#f4fff0'),
    ]),
    rock: paint(new THREE.DodecahedronGeometry(0.26, 0).translate(0, 0.1, 0), '#ffffff'),
  };
  const clear = (n, pad) => PLACES.every((p) => ang(n, p.n) > p.flat + pad);
  const spots = { pine: [], round: [], rock: [] };
  for (let i = 0; i < 12000 && spots.pine.length + spots.round.length < 620; i++) {
    const n = V(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1);
    if (n.lengthSq() > 1 || n.lengthSq() < 0.02) continue;
    n.normalize();
    const h = heightAt(n), f = fbm(n, 3.2);
    if (h > 0.2 && h < 2.05 && clear(n, 6.6)) {
      if (f > 0.44) spots[h > 0.9 || f > 0.55 ? 'pine' : 'round'].push(n);
      else if (rnd() < 0.08) spots.rock.push(n);
    } else if (h >= 1.6 && h < 2.6 && rnd() < 0.22) spots.rock.push(n);
  }
  const tints = { pine: ['#3f8a5a', '#4f9c63', '#357a55', '#62a86b'], round: ['#86c46a', '#9acb72', '#6eae6b', '#a8d18a'], rock: ['#7d8a76', '#6f7d6a', '#8c9983'] };
  const tmp = new THREE.Matrix4(), q = new THREE.Quaternion(), s = V();
  for (const k of Object.keys(spots)) {
    const im = new THREE.InstancedMesh(geos[k], new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.92 }), Math.max(1, spots[k].length));
    spots[k].forEach((n, i) => {
      const sc = (k === 'rock' ? 0.45 : 0.6) + rnd() * 0.7;
      q.setFromUnitVectors(V(0, 1, 0), n).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), rnd() * 6.28));
      tmp.compose(n.clone().multiplyScalar(R + heightAt(n) - 0.05), q, s.set(sc, sc * (0.85 + rnd() * 0.45), sc));
      im.setMatrixAt(i, tmp);
      im.setColorAt(i, cc.set(tints[k][Math.floor(rnd() * tints[k].length)]));
    });
    im.count = spots[k].length;
    world.add(im);
  }

  /* flowers (tiny-planet style dots of colour on the grass) */
  {
    const fg = paint(new THREE.IcosahedronGeometry(0.09, 0), '#ffffff');
    const fl = new THREE.InstancedMesh(fg, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 }), 260);
    const fc = ['#b7d49a', '#9fc584', '#c9e0ae'];
    let k = 0;
    for (let i = 0; i < 4000 && k < 260; i++) {
      const n = V(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1);
      if (n.lengthSq() > 1 || n.lengthSq() < 0.02) continue;
      n.normalize();
      const h = heightAt(n);
      if (h < 0.18 || h > 1.4) continue;
      q.setFromUnitVectors(V(0, 1, 0), n);
      const sc = 0.5 + rnd() * 0.9;
      tmp.compose(n.clone().multiplyScalar(R + h + 0.06), q, s.set(sc, sc * 1.6, sc));
      fl.setMatrixAt(k, tmp);
      fl.setColorAt(k, cc.set(fc[Math.floor(rnd() * fc.length)]));
      k++;
    }
    fl.count = k; world.add(fl);
  }

  /* grass tufts (tiny-planet texture on the meadow) */
  {
    const gg = paint(new THREE.ConeGeometry(0.06, 0.3, 3).translate(0, 0.15, 0), '#ffffff');
    const gm = new THREE.InstancedMesh(gg, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 }), 780);
    const gc = ['#8ac57a', '#79b86d', '#9ed083', '#6fae67'];
    let k = 0;
    for (let i = 0; i < 8000 && k < 780; i++) {
      const n = V(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1);
      if (n.lengthSq() > 1 || n.lengthSq() < 0.02) continue;
      n.normalize();
      const h = heightAt(n);
      if (h < 0.16 || h > 1.3) continue;
      if (!clear(n, 5.4)) continue;
      q.setFromUnitVectors(V(0, 1, 0), n);
      const sc = 0.55 + rnd() * 1.0;
      tmp.compose(n.clone().multiplyScalar(R + h - 0.02), q, s.set(sc, sc * (0.8 + rnd() * 0.6), sc));
      gm.setMatrixAt(k, tmp);
      gm.setColorAt(k, cc.set(gc[Math.floor(rnd() * gc.length)]));
      k++;
    }
    gm.count = k; world.add(gm);
  }

  /* landmarks */
  const builders = { about: buildCabin, research: buildObservatory, projects: buildWorkshop, contact: buildDock };
  for (const p of PLACES) {
    const g = builders[p.id](anim);
    const hit = ball(p.id === 'contact' ? 1.2 : 1.6, 1, new THREE.MeshBasicMaterial({ visible: false }), 0, 0.9, 0);
    hit.userData.place = p.id;
    g.add(hit); pick.push(hit);
    placeOn(g, p.n, p.front);
    world.add(g);
    p.group = g;
    /* a small clearing ring */
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.6, 1.72, 20), new THREE.MeshBasicMaterial({ color: '#b7c8a1', transparent: true, opacity: 0.16, side: THREE.DoubleSide }));
    placeOn(ring, p.n, p.front, 0.01);
    ring.matrix.multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2));
    world.add(ring);
  }

  /* soft sprite clouds */
  const clouds = [];
  const cloudMat = () => new THREE.SpriteMaterial({ map: cloudTexture(), color: '#ffffff', transparent: true, opacity: 0.62, depthWrite: false });
  for (let i = 0; i < 10; i++) {
    const pivot = new THREE.Group();
    pivot.rotation.set(rnd() * 6.28, rnd() * 6.28, rnd() * 6.28);
    const cl = new THREE.Sprite(cloudMat());
    cl.position.set(0, R + 2.2 + rnd() * 2.4, 0);
    cl.scale.set(4.5 + rnd() * 3, 1.8 + rnd() * 1.2, 1);
    cl.material.rotation = rnd() * 6.28;
    pivot.add(cl); world.add(pivot);
    const ax = V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), sp = 0.012 + rnd() * 0.018;
    anim.push((t, dt) => { pivot.rotateOnWorldAxis(ax, sp * dt); });
    clouds.push(cl);
  }

  /* atmosphere rim */
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(R + 0.55, 48, 32), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide,
    vertexShader: 'varying vec3 vn; varying vec3 vv; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vn = normalize(normalMatrix * normal); vv = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec3 vn; varying vec3 vv; void main(){ float f = pow(1.0 - max(dot(vn, vv), 0.0), 2.6); gl_FragColor = vec4(vec3(0.42,0.78,1.0) * f * 1.15, f * 0.95); }',
  }));
  world.add(atmo);

  /* sky */
  const sky = new THREE.Mesh(new THREE.SphereGeometry(420, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { sun: { value: SUN } },
    vertexShader: 'varying vec3 vd; void main(){ vd = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec3 vd; uniform vec3 sun;
      void main(){
        float t = dot(normalize(vd), sun);
        vec3 night = vec3(0.020,0.028,0.070), deep = vec3(0.080,0.090,0.200), violet = vec3(0.250,0.190,0.360), rose = vec3(0.470,0.260,0.330), peach = vec3(0.760,0.470,0.350);
        vec3 c = mix(night, deep, smoothstep(-1.0,-0.35,t));
        c = mix(c, violet, smoothstep(-0.35,0.15,t));
        c = mix(c, rose, smoothstep(0.1,0.6,t));
        c = mix(c, peach, smoothstep(0.7,0.98,t));
        c += vec3(1.0,0.72,0.45) * (pow(max(t,0.0), 300.0) * 0.28 + smoothstep(0.9992,0.9995,t) * 1.1);
        gl_FragColor = vec4(c,1.0);
      }`,
  }));
  world.add(sky);

  /* stars */
  const N = 2200, sp = new Float32Array(N * 3), ss = new Float32Array(N), ph = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const v = V(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).normalize().multiplyScalar(380);
    v.toArray(sp, i * 3); ss[i] = 1.0 + Math.pow(rnd(), 4) * 2.6; ph[i] = rnd() * 6.28;
  }
  const sgeo = new THREE.BufferGeometry();
  sgeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  sgeo.setAttribute('sz', new THREE.BufferAttribute(ss, 1));
  sgeo.setAttribute('phase', new THREE.BufferAttribute(ph, 1));
  const starMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { time: { value: 0 }, px: { value: 1 }, sun: { value: SUN } },
    vertexShader: 'attribute float sz; attribute float phase; uniform float time; uniform float px; varying float a; void main(){ a = 0.55 + 0.45*sin(time*1.3+phase); gl_PointSize = sz*px; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'varying float a; void main(){ float r = length(gl_PointCoord-0.5); gl_FragColor = vec4(0.88,0.91,1.0, a*smoothstep(0.5,0.08,r)); }',
  });
  const stars = new THREE.Points(sgeo, starMat);
  world.add(stars);
  anim.push((t) => { starMat.uniforms.time.value = t; });

  /* moon */
  const sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: '#ffe0b0', transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }));
  sunDisc.position.copy(SUN).multiplyScalar(360); sunDisc.scale.setScalar(80); world.add(sunDisc);
  const moon = new THREE.Mesh(new THREE.IcosahedronGeometry(11, 2), new THREE.MeshBasicMaterial({ color: '#e8ecfa' }));
  moon.position.copy(SUN).multiplyScalar(-1).add(V(0.25, 0.45, 0.1)).normalize().multiplyScalar(360);
  world.add(moon);
  const mg = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: '#cfd8ff', transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
  mg.position.copy(moon.position); mg.scale.setScalar(70); world.add(mg);

  return { world, pick, clouds };
}

function mergeGeo(list) {
  /* tiny local merge for non-indexed geometries with same attribute set */
  const attrs = ['position', 'color'];
  let total = 0;
  list.forEach((g) => { total += g.attributes.position.count; });
  const out = {};
  attrs.forEach((name) => {
    const size = list[0].attributes[name].itemSize;
    out[name] = { data: new Float32Array(total * size), size, off: 0 };
  });
  list.forEach((g) => {
    attrs.forEach((name) => {
      const arr = g.attributes[name].array, dst = out[name];
      dst.data.set(arr, dst.off * dst.size);
      dst.off += arr.length / dst.size;
    });
  });
  const geo = new THREE.BufferGeometry();
  attrs.forEach((name) => geo.setAttribute(name, new THREE.BufferAttribute(out[name].data, out[name].size)));
  return geo;
}

/* ---------- app (three.js) ---------- */
const el = (id) => document.getElementById(id);
let started = false, renderer, scene, camera, world, anim = [], pick = [], labels = [], canvas, labelBox;
let hero, heroParts = {}, boatFollow = null, boatY = 0;
let mode = 'intro'; // intro | play | travel
let pendingWalk = false; /* an early tap before the 3D is ready */
let clock, time = 0, rafId = 0, running = false, lastRender = 0;
let introStart = 0, lastInput = 0, walk = 0, near = null;
let introFly = 0, introPlayed = false, growT = 0;
const INTRO_FAR = V(-8, 7, 118);
let drag = null, inertia = new THREE.Vector2(), travel = null, suppressClick = false;
const isNarrow = () => innerWidth < 700;
const UP = V(0, 1, 0);
const camPos = V(), camLook = V();
let camFov = 42;
const CAM = {
  intro: { pos: V(-6.3, 3.8, 50.0), look: V(-5.0, 3.3, 0), fov: 42 },
  play:  { pos: V(0, R + 5.4, 13.2), look: V(0, R + 1.6, 0), fov: 42 },
};
const tmpV = V();

function targetQuat(s, front) {
  const q = new THREE.Quaternion().setFromUnitVectors(s.clone().normalize(), UP.clone());
  if (front) {
    const f = front.clone().applyQuaternion(q);
    q.premultiply(new THREE.Quaternion().setFromAxisAngle(UP, -Math.atan2(f.x, f.z)));
  }
  return q;
}
function standPoint(p) {
  if (p.id === 'contact') {
    for (let k = 0.3; k < 0.95; k += 0.03) {
      const s = p.n.clone().multiplyScalar(1 - k).addScaledVector(OCEAN, k).normalize();
      if (heightAt(s) < -0.5) return s;
    }
    return p.n.clone().multiplyScalar(0.45).addScaledVector(OCEAN, 0.55).normalize();
  }
  const o = 0.16 + 0.02 * (p.stand || 1.4);
  return p.n.clone().multiplyScalar(Math.cos(o)).addScaledVector(p.front, Math.sin(o)).normalize();
}

function init() {
  if (started) return;
  started = true;
  canvas = el('planet-canvas');
  labelBox = el('planet-labels');
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, isNarrow() ? 1.35 : 1.6));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.34;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(42, 1, 0.3, 1400);
  scene.add(new THREE.HemisphereLight('#c2dcff', '#46506a', 1.32));
  const sun = new THREE.DirectionalLight('#ffd9ad', 3.6); sun.position.copy(SUN).multiplyScalar(90); scene.add(sun);
  const moon = new THREE.DirectionalLight('#8fa8ff', 0.9); moon.position.copy(SUN).multiplyScalar(-90).add(V(0, 24, 0)); scene.add(moon);
  const fill = new THREE.DirectionalLight('#ffe9d0', 0.5); fill.position.set(0, R, 30); scene.add(fill);

  const built = buildWorld(anim);
  world = built.world; pick = built.pick;
  scene.add(world);

  boatFollow = buildBoat(anim);
  boatFollow.visible = false;
  boatFollow.scale.setScalar(1.25);
  scene.add(boatFollow);

  hero = buildFigure();
  heroParts = hero.userData;
  hero.scale.setScalar(1.0);
  hero.visible = true;
  addGlow(hero, 0, 1.1, 0.25, 0xffd9a4, 2.4, 0.5);
  const heroLight = new THREE.PointLight('#ffe2b8', 2.4, 5.5, 1.6);
  heroLight.position.set(0, 1.5, 1.1); hero.add(heroLight);
  scene.add(hero);

  /* start standing at the cabin */
  const start = PLACES[0];
  world.quaternion.copy(targetQuat(start.n, start.front));
  world.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(UP, 196 * D2R));
  heroLocal.copy(start.n);

  for (const p of PLACES) {
    const b = document.createElement('button');
    b.className = 'pl-label pl-label--off'; b.type = 'button'; b.dataset.place = p.id;
    b.innerHTML = labelHTML(p);
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      if (mode === 'intro') begin();
      if (near === p) return openCard(p);
      travelTo(standPoint(p), p.front, () => { near = p; updateNear(); openCard(p); });
    });
    labelBox.appendChild(b);
    labels.push({ el: b, p, anchor: p.n.clone().multiplyScalar(R + heightAt(p.n) + p.labelH), op: '' });
  }
  fillPlaces();
  wireInput();
  resize();
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) lastRender = 0; });
  camPos.copy(CAM.intro.pos); camLook.copy(CAM.intro.look); camFov = CAM.intro.fov;
  camera.position.copy(camPos); camera.lookAt(camLook);
  introStart = performance.now(); lastInput = performance.now();
  {
    const overlay = el('pl-intro');
    const reveal = () => {
      if (overlay && overlay.parentNode) {
        overlay.style.opacity = '0';
        setTimeout(() => { if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay); }, 800);
      }
      introPlayed = true; introFly = 1; growT = 1.2;
      document.body.classList.add('planet-entered');
    };
    /* let the red loader always play its full ~1.9s animation before revealing,
       so a cached (fast) reload no longer makes it flash by */
    const MIN_INTRO = 2000;
    const t0 = (window.__t0 != null) ? window.__t0 : performance.now();
    const elapsed = performance.now() - t0;
    if (elapsed >= MIN_INTRO) reveal();
    else setTimeout(reveal, MIN_INTRO - elapsed);
  }
  introStart = performance.now(); lastInput = performance.now();
  startLoop();
}

let heroLocal = V(0, 1, 0);
let heading = Math.PI;

function startLoop() { running = true; if (!rafId) rafId = requestAnimationFrame(frame); }
function stopLoop() { running = false; if (rafId) cancelAnimationFrame(rafId); rafId = 0; }
function setMode(m) {
  mode = m;
  if (canvas) canvas.style.cursor = m === 'intro' ? 'pointer' : 'grab';
  if (m === 'intro') { document.body.classList.add('planet-intro'); document.body.classList.remove('planet-play'); }
  else { document.body.classList.add('planet-play'); document.body.classList.remove('planet-intro'); }
}

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  CAM.play.pos.set(0, R + (isNarrow() ? 6.9 : 5.7), isNarrow() ? 15.9 : 12.5);
  CAM.play.look.set(0, R + (isNarrow() ? 2.7 : 2.0), 0);
  if (isNarrow()) CAM.intro.pos.set(0, 6.0, 62);
}


/* ---------- portfolio cards (planet mode is a standalone portfolio) ---------- */
const CARDS = {
  about: {
    idx: '02 — WHO', title: 'About',
    sub: 'AI application engineer in Shanghai · U of T mathematics & statistics',
    body: `
      <p>I build AI systems that stay reliable outside the lab — and study the moments when they do not. My work sits between human–AI interaction and machine-learning evaluation: interfaces that make model behaviour legible, and experiments that test whether those interfaces actually help.</p>
      <div class="plc-facts">
        <div><b>2019–2024</b><span>University of Toronto · Mathematics & Statistics</span></div>
        <div><b>15 months</b><span>AI application engineer, XR product company</span></div>
        <div><b>Shanghai</b><span>building agents, retrieval and multimodal systems</span></div>
      </div>`,
    links: [['Read the paper', 'https://arxiv.org/abs/2610.14116'], ['Email', 'mailto:chengwei_chu@qq.com']],
  },
  research: {
    idx: '03 — PRACTICE', title: 'Research',
    sub: 'Five threads on making AI systems legible, reliable and measurable',
    body: `
      <div class="plc-rows">
        <div><em>01</em><b>Agent Security</b><span>How layered defenses fail when attacks are planned across several steps — and how to evaluate that honestly.</span></div>
        <div><em>02</em><b>LLM Applications</b><span>Making a customer-facing assistant trustworthy: retrieval, checks before generation, verification and fallbacks.</span></div>
        <div><em>03</em><b>Agent Systems</b><span>Turning single-object generation into reliable scene construction with planning and repair loops.</span></div>
        <div><em>04</em><b>Multimodal &amp; Edge</b><span>Keeping face and hand tracking usable in bad light and on weak devices.</span></div>
        <div><em>05</em><b>Evaluation &amp; Inference</b><span>Checking whether the measurement is right before optimizing the serving system.</span></div>
      </div>`,
    links: [['arXiv', 'https://arxiv.org/abs/2610.14116'], ['Email', 'mailto:chengwei_chu@qq.com']],
  },
  projects: {
    idx: '04 — WORK', title: 'Projects',
    sub: 'Ten pieces — research, products and competitions',
    body: `
      <div class="plc-rows plc-rows--ten">
        <div><em>01</em><b>OpenClaw</b><span>Agent security · competition</span></div>
        <div><em>02</em><b>SUMO Traffic Control</b><span>RL · digital twin</span></div>
        <div><em>03</em><b>Learn2Design</b><span>NeurIPS challenge</span></div>
        <div><em>04</em><b>Gemma 4 developer agent</b><span>Kaggle evaluation</span></div>
        <div><em>05</em><b>Efficient VLM serving</b><span>Inference · IEEE AICAS</span></div>
        <div><em>06</em><b>Enterprise Q&amp;A assistant</b><span>Retrieval · product</span></div>
        <div><em>07</em><b>AR scene editor agent</b><span>3D/AR · agent system</span></div>
        <div><em>08</em><b>On-device face tracking</b><span>On-device vision · patent</span></div>
        <div><em>09</em><b>Image scene attack &amp; defense</b><span>Generative vision · competition</span></div>
        <div><em>10</em><b>AIMO interpretability</b><span>Interpretability · research</span></div>
      </div>`,
    links: [],
  },
  contact: {
    idx: '05 — SIGNAL', title: "Let's talk",
    sub: 'Open to AI engineer roles and research collaborations',
    body: `<p class="plc-mail"><a href="mailto:chengwei_chu@qq.com">chengwei_chu@qq.com</a></p>
           <p class="plc-note">Based in Shanghai · working across agents, retrieval and multimodal systems.</p>`,
    links: [['GitHub', 'https://github.com/chengwei-chu'], ['arXiv', 'https://arxiv.org/abs/2610.14116'], ['Email', 'mailto:chengwei_chu@qq.com']],
  },
};
const CARDS_ZH = {
  about: {
    idx: '02 — 关于', title: '关于',
    sub: '上海 AI 应用工程师 · 多伦多大学数学与统计',
    body: `
      <p>我构建能在实验室之外稳定运行的 AI 系统，也研究它们失效的瞬间。我的工作位于人机交互与机器学习评测之间：让模型行为可读的界面，以及验证这些界面是否真的有用的实验。</p>
      <div class="plc-facts">
        <div><b>2019–2024</b><span>多伦多大学 · 数学与统计</span></div>
        <div><b>15 个月</b><span>XR 产品公司 · AI 应用工程师</span></div>
        <div><b>上海</b><span>构建智能体、检索与多模态系统</span></div>
      </div>`,
    links: [['阅读论文', 'https://arxiv.org/abs/2610.14116'], ['邮件', 'mailto:chengwei_chu@qq.com']],
  },
  research: {
    idx: '03 — 实践', title: '研究',
    sub: '让 AI 系统可读、可靠、可度量的五个方向',
    body: `
      <div class="plc-rows">
        <div><em>01</em><b>智能体安全</b><span>当攻击者分多步推进时，多层防线会怎样一层层失守，以及如何诚实地评估这件事。</span></div>
        <div><em>02</em><b>LLM 应用</b><span>让客服助手真正可信：先检索、生成前判断、生成后校验，拿不准就兜底。</span></div>
        <div><em>03</em><b>智能体系统</b><span>把“生成单个物体”变成“搭出可靠场景”，靠规划与修复循环推进。</span></div>
        <div><em>04</em><b>多模态与端侧</b><span>在弱光和弱设备上，让脸与手的追踪仍然可用。</span></div>
        <div><em>05</em><b>评测与推理</b><span>在优化服务之前，先确认度量本身是否可信。</span></div>
      </div>`,
    links: [['arXiv', 'https://arxiv.org/abs/2610.14116'], ['邮件', 'mailto:chengwei_chu@qq.com']],
  },
  projects: {
    idx: '04 — 工作', title: '项目',
    sub: '十件作品——研究、产品与竞赛',
    body: `
      <div class="plc-rows plc-rows--ten">
        <div><em>01</em><b>OpenClaw</b><span>智能体安全 · 竞赛</span></div>
        <div><em>02</em><b>SUMO 交通控制</b><span>强化学习 · 交通仿真</span></div>
        <div><em>03</em><b>Learn2Design</b><span>黑盒优化 · NeurIPS</span></div>
        <div><em>04</em><b>Gemma 4 开发者智能体</b><span>模型评测 · Kaggle</span></div>
        <div><em>05</em><b>VLM 高效推理</b><span>推理服务 · IEEE AICAS</span></div>
        <div><em>06</em><b>企业知识问答助手</b><span>检索 · XR 产品</span></div>
        <div><em>07</em><b>AR 场景编辑智能体</b><span>3D/AR · 智能体系统</span></div>
        <div><em>08</em><b>端侧人脸追踪</b><span>端侧视觉 · 专利</span></div>
        <div><em>09</em><b>图像场景攻防</b><span>生成式视觉 · 竞赛</span></div>
        <div><em>10</em><b>AIMO 可解释性</b><span>可解释性 · NeurIPS</span></div>
      </div>`,
    links: [],
  },
  contact: {
    idx: '05 — 联系', title: '聊一聊',
    sub: '开放 AI 工程师岗位与研究合作',
    body: `<p class="plc-mail"><a href="mailto:chengwei_chu@qq.com">chengwei_chu@qq.com</a></p>
           <p class="plc-note">常驻上海 · 专注智能体、检索与多模态系统。</p>`,
    links: [['GitHub', 'https://github.com/chengwei-chu'], ['arXiv', 'https://arxiv.org/abs/2610.14116'], ['邮件', 'mailto:chengwei_chu@qq.com']],
  },
};
let cardOpen = false;
let lastCard = null;
function openCard(p) {
  const card = el('pl-card'), data = (isZh() && CARDS_ZH[p.id]) ? CARDS_ZH[p.id] : CARDS[p.id];
  lastCard = p;
  if (!card || !data) return;
  cardOpen = true;
  document.body.classList.add('planet-card');
  el('pl-card-title').textContent = data.title;
  el('pl-card-sub').textContent = data.sub;
  el('pl-card-body').innerHTML = data.body;
  el('pl-card-foot').innerHTML = (data.links || []).map(([label, href]) => `<a href="${href}" target="_blank" rel="noopener">${label} &#8599;</a>`).join('');
  card.hidden = false;
  requestAnimationFrame(() => card.classList.add('show'));
  if (mode === 'intro') begin();
}
function closeCard() {
  const card = el('pl-card');
  cardOpen = false;
  document.body.classList.remove('planet-card');
  if (card) { card.classList.remove('show'); setTimeout(() => { if (!cardOpen) card.hidden = true; }, 260); }
  if (mode === 'play') updateNear();
}

function fillPlaces() {
  const box = el('pl-places');
  if (!box || box.dataset.on) return;
  box.dataset.on = '1';
  box.innerHTML = placesHTML();
  box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-place]'); if (!b) return;
    const p = PLACES.find((x) => x.id === b.dataset.place); if (!p) return;
    box.hidden = true;
    if (mode === 'intro') begin();
    travelTo(standPoint(p), p.front, () => { near = p; updateNear(); openCard(p); });
  });
}

window.__applyPlanetLang = function(){
  for (const { el: node, p } of labels) node.innerHTML = labelHTML(p);
  const box = el('pl-places');
  if (box) box.innerHTML = placesHTML();
  updateNear();
  if (cardOpen && lastCard) openCard(lastCard);
};

function updateNear() {
  const btn = el('pl-near');
  if (!btn) return;
  const on = !!(near && mode === 'play');
  btn.classList.toggle('show', on);
  if (on) btn.innerHTML = `${isZh() ? '打开 ' : 'Open '}${pName(near)} <span>&#8599;</span>`;
}

function jumpTop() {
  const root = document.documentElement;
  const prev = root.style.scrollBehavior;
  root.style.scrollBehavior = 'auto';
  window.scrollTo(0, 0);
  root.style.scrollBehavior = prev || '';
}

let sceneSaved = null;
function saveScene() {
  if (mode === 'intro') return;
  let q = world.quaternion.clone(), hero = heroLocal.clone();
  if (travel) { q = travel.q1.clone(); hero = travel.s.clone(); }
  sceneSaved = { q, hero, heading, cam: camPos.clone(), look: camLook.clone() };
}

function begin() {
  if (mode !== 'intro') return;
  setMode('play');
  document.body.classList.add('planet-play');
  document.body.classList.remove('planet-intro');
  const tip = el('pl-tip'); if (tip) tip.hidden = false;
  hero.visible = true;
  introStart = 0;
}

function startWalk() {
  const p = PLACES[0], sp = standPoint(p);
  if (mode !== 'intro') return;
  begin();
  const q0 = world.quaternion.clone(), q1 = targetQuat(sp, p.front);
  near = null; updateNear();
  travel = { q0, q1, t: 0, dur: 0.85, done: null, s: sp };
  setMode('travel'); walk = 1;
}

function travelTo(s, front, done) {
  if (mode === 'intro') begin();
  const q0 = world.quaternion.clone(), q1 = targetQuat(s, front), angle = q0.angleTo(q1);
  near = null; updateNear();
  if (angle < 0.012) { done && done(); return; }
  travel = { q0, q1, t: 0, dur: clamp((angle * R) / 9, 0.7, 2.8), done, s };
  setMode('travel'); walk = 1;
}

function toOverview() {
  if (mode !== 'play' && mode !== 'travel') return;
  closeCard();
  saveScene();
  near = null; updateNear();
  const tip = el('pl-tip'); if (tip) tip.hidden = true;
  travel = null;
  document.body.classList.remove('planet-play', 'planet-card');
  document.body.classList.add('planet-intro');
  setMode('intro');
  lastInput = performance.now();
}

function stepBy(ax, az) {
  const len = Math.hypot(ax, az); if (len < 1e-6) return;
  world.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(V(-az / len, 0, ax / len), len)).normalize();
  heading = Math.atan2(ax, az); walk = 1;
}

function frame(now) {
  rafId = requestAnimationFrame(frame);
  if (!running || document.hidden) return;
  const idle = now - lastInput > 6000;
  const minFrame = idle ? 1000 / 30 : 1000 / 60;
  if (now - lastRender < minFrame) return;
  lastRender = now;
  const dt = Math.min(0.05, (clock && clock.getDelta()) || 0.016);
  time += dt;
  if (growT > 0) { growT = Math.max(0, growT - dt); world.scale.setScalar(0.93 + 0.07 * ease(1 - growT / 1.2)); }

  if (mode === 'intro') {
    world.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(UP, dt * 0.05));
  } else if (mode === 'travel' && travel) {
    travel.t = Math.min(1, travel.t + dt / travel.dur);
    world.quaternion.slerpQuaternions(travel.q0, travel.q1, ease(travel.t));
    walk = 1;
    if (travel.t >= 1) {
      const done = travel.done; travel = null; near = null;
      setMode('play');
      heroLocal.copy(UP.clone().applyQuaternion(world.quaternion.clone().invert()));
      if (done) done();
      updateNear();
    }
  } else if (mode === 'play') {
    let kx = 0, kz = 0;
    KEYS.forEach((k) => { kx += KEYMAP[k][0]; kz += KEYMAP[k][1]; });
    const kl = Math.hypot(kx, kz);
    if (kl) { kx /= kl; kz /= kl; stepBy(kx * dt * 5.2 / R, kz * dt * 5.2 / R); lastInput = now; }
    if (!drag && inertia.lengthSq() > 0.4) {
      stepBy(inertia.x * 0.0038, inertia.y * 0.0038);
      inertia.multiplyScalar(Math.pow(0.0025, dt));
    }
  }

  /* hero ground + orientation */
  heroLocal.copy(UP.clone().applyQuaternion(world.quaternion.clone().invert()));
  const gh = heightAt(heroLocal);
  world.position.y = -gh;
  walk = Math.max(0, walk - dt * 4);
  const waterY = R - 0.03 - gh;
  const inWater = mode !== 'intro' && gh < -0.06;
  let slab = 0;
  if (!inWater) {
    for (const p of PLACES) {
      const d = Math.acos(clamp(heroLocal.dot(p.n), -1, 1)) * R;
      if (d < 2.9) { slab = Math.max(slab, p.id === 'research' ? 0.0 : 0.15); }
    }
  }
  const heroTargetY = inWater ? waterY + 0.23 : R + slab;
  hero.position.x = 0; hero.position.z = 0;
  hero.position.y += (heroTargetY - hero.position.y) * Math.min(1, dt * 6);
  if (boatFollow) {
    boatFollow.visible = inWater;
    if (inWater) {
      boatY += (waterY - boatY) * Math.min(1, dt * 7);
      boatFollow.position.set(0, boatY + Math.sin(time * 1.3) * 0.025, 0);
      boatFollow.rotation.set(Math.sin(time * 0.9) * 0.015, heading, Math.sin(time * 1.1) * 0.02);
    }
  }
  const targetHeading = heading;
  let dh = targetHeading - hero.rotation.y;
  dh = Math.atan2(Math.sin(dh), Math.cos(dh));
  hero.rotation.y += dh * Math.min(1, dt * 10);
  const sw = Math.sin(time * 11) * 0.7 * walk;
  if (heroParts.legs) { heroParts.legs[0].rotation.x = sw; heroParts.legs[1].rotation.x = -sw; }
  if (heroParts.arms) { heroParts.arms[0].rotation.x = -sw; heroParts.arms[1].rotation.x = sw; }

  anim.forEach((f) => f(time, dt));
  world.updateMatrixWorld(true);
  hero.updateMatrixWorld(true);

  /* camera */
  const cam = mode === 'intro' ? CAM.intro : CAM.play;
  const k = Math.min(1, dt * (mode === 'intro' ? 2.2 : 2.6));
  if (mode === 'intro' && introFly < 1) {
    introFly = Math.min(1, introFly + dt / 2.4);
    camPos.copy(INTRO_FAR).lerp(CAM.intro.pos, ease(introFly));
    camLook.copy(CAM.intro.look); camFov = CAM.intro.fov;
  } else {
    camPos.lerp(cam.pos, k); camLook.lerp(cam.look, k);
    camFov += (cam.fov - camFov) * k;
  }
  camera.position.copy(camPos); camera.lookAt(camLook); camera.fov = camFov; camera.updateProjectionMatrix();

  /* labels: visible when the landmark faces the camera; cull overlaps */
  const camDir = camPos.clone().sub(world.position).normalize();
  const cand = [];
  for (const L of labels) {
    const nW = L.p.n.clone().applyQuaternion(world.quaternion);
    const facing = nW.dot(camDir);
    if ((mode === 'intro' || mode === 'play' || mode === 'travel') && facing > (mode === 'intro' ? 0.02 : 0.16)) {
      const wpos = L.anchor.clone().applyMatrix4(world.matrixWorld);
      const v = wpos.project(camera);
      cand.push({ L, facing, sx: (v.x * 0.5 + 0.5) * innerWidth, sy: (-v.y * 0.5 + 0.5) * innerHeight });
    }
  }
  cand.sort((a, b) => b.facing - a.facing);
  const boxes = []; const shown = new Set();
  for (const c of cand) {
    const leftPad = mode === 'intro' ? 120 : 150;
    const lyMax = mode === 'intro' ? Math.min(innerHeight - 64, innerHeight * 0.45) : innerHeight - 64;
    const lx = clamp(c.sx, leftPad, innerWidth - 150), ly = clamp(c.sy, 96, lyMax);
    let hit = false;
    for (const b of boxes) if (Math.abs(lx - b[0]) < 96 && Math.abs(ly - b[1]) < 30) { hit = true; break; }
    if (hit) continue;
    boxes.push([lx, ly]); shown.add(c.L);
    c.L.el.style.transform = `translate(-50%,-100%) translate(${lx.toFixed(1)}px, ${ly.toFixed(1)}px)`;
    const op = clamp((c.facing - (mode === 'intro' ? 0.02 : 0.16)) * 3.6, 0.35, 1).toFixed(2);
    if (op !== c.L.op) { c.L.op = op; c.L.el.style.opacity = op; c.L.el.classList.toggle('pl-label--off', +op < 0.06); }
  }
  for (const L of labels) {
    if (!shown.has(L) && L.op !== '0') { L.op = '0'; L.el.style.opacity = '0'; L.el.classList.add('pl-label--off'); }
  }

  /* near landmark */
  if (mode === 'play') {
    let best = 0.18, found = null;
    for (const p of PLACES) { const a = Math.acos(clamp(heroLocal.dot(standPoint(p)), -1, 1)); if (a < best) { best = a; found = p; } }
    if (found !== near) { near = found; updateNear(); }
  }

  renderer.setRenderTarget(null);
  renderer.render(scene, camera);
}

function enterClassic() {
  window.__fromPlanet = true;
  if (!window.__classicLoaded) { window.__loadApp ? window.__loadApp(function(){ enterClassic(); }) : null; return; }
  saveScene();
  closeCard();
  document.body.classList.remove('planet-mode', 'planet-play', 'planet-intro', 'planet-card');
  document.documentElement.classList.remove('planet-mode');
  if (window.__initClassicPage && !window.__classicInited) window.__initClassicPage(true);
  document.body.classList.add('planet-leaving');
  el('planet')?.classList.add('is-out');
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* file:// */ }
  jumpTop();
  setTimeout(() => {
    document.body.classList.remove('planet-leaving');
    el('planet')?.classList.remove('is-ready', 'is-out');
    if (el('planet')) el('planet').style.display = 'none';
    jumpTop();
  }, 720);
  stopLoop();
}

function enterPlanet() {
  var plEl = el('planet'); if (plEl) plEl.style.display = '';
  if (!started) { try { init(); } catch (err) { console.error('[planet]', err); document.body.classList.remove('planet-mode'); return; } }
  document.body.classList.remove('planet-leaving', 'planet-card', 'planet-fallback');
  document.body.classList.add('planet-mode', 'planet-ready');
  document.documentElement.classList.add('planet-mode');
  closeCard();
  el('planet')?.classList.add('is-ready');
  el('planet')?.classList.remove('is-out');
  jumpTop();

  if (sceneSaved) {
    document.body.classList.add('planet-play');
    document.body.classList.remove('planet-intro');
    const tip = el('pl-tip'); if (tip) tip.hidden = false;
    const nearBtn = el('pl-near'); if (nearBtn) nearBtn.classList.remove('show');
    world.quaternion.copy(sceneSaved.q);
    heroLocal.copy(sceneSaved.hero);
    heading = sceneSaved.heading;
    travel = null; near = null; setMode('play'); hero.visible = true;
    camPos.copy(sceneSaved.cam); camLook.copy(sceneSaved.look);
    near = PLACES.find((p) => Math.acos(clamp(heroLocal.dot(standPoint(p)), -1, 1)) < 0.18) || null;
    updateNear();
    startLoop();
    setTimeout(jumpTop, 80);
    return;
  }

  document.body.classList.add('planet-intro');
  document.body.classList.remove('planet-play');
  const tip = el('pl-tip'); if (tip) tip.hidden = true;
  const nearBtn = el('pl-near'); if (nearBtn) nearBtn.classList.remove('show');
  const start = PLACES[0];
  world.quaternion.copy(targetQuat(start.n, start.front));
  world.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(UP, 196 * D2R));
  heroLocal.copy(start.n);
  travel = null; near = null; setMode('intro'); hero.visible = true;
  introStart = performance.now(); lastInput = performance.now();
  camPos.copy(CAM.intro.pos); camLook.copy(CAM.intro.look);
  startLoop();
}

/* ---------- input ---------- */
const KEYMAP = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
const KEYS = new Set();
function wireInput() {
  document.addEventListener('selectstart', (e) => {
    if (document.body.classList.contains('planet-mode') && !(e.target.closest && e.target.closest('#pl-card'))) e.preventDefault();
  });
  canvas.addEventListener('pointerdown', (e) => {
    if (cardOpen) { closeCard(); return; }
    e.preventDefault();
    if (mode === 'travel') return;
    if (mode === 'intro') begin();
    canvas.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, moved: false };
    suppressClick = false;
    inertia.set(0, 0); lastInput = performance.now();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    e.preventDefault();
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 2) drag.moved = true;
    drag.x = e.clientX; drag.y = e.clientY;
    inertia.set(-dx, -dy);
    stepBy(-dx * 0.0042, -dy * 0.0042);
    near = null; updateNear();
    lastInput = performance.now();
  });
  const up = () => { if (drag && drag.moved) suppressClick = true; drag = null; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('click', (e) => {
    if (suppressClick) { suppressClick = false; return; }
    if (mode !== 'play') return;
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1), camera);
    const hit = ray.intersectObjects(pick, false)[0];
    if (!hit) return;
    if (hit.object.userData.place) {
      const p = PLACES.find((x) => x.id === hit.object.userData.place);
      if (p) { if (near === p) openCard(p); else travelTo(standPoint(p), p.front, () => { near = p; updateNear(); openCard(p); }); }
      return;
    }
    const local = hit.point.clone().sub(world.position).applyQuaternion(world.quaternion.clone().invert()).normalize();
    travelTo(local, null, null);
  });
  canvas.addEventListener('wheel', (e) => {
    if (mode !== 'play' || cardOpen) return;
    e.preventDefault();
    CAM.play.pos.z = clamp(CAM.play.pos.z + e.deltaY * 0.012, 10.5, 17.5);
    lastInput = performance.now();
  }, { passive: false });

  addEventListener('keydown', (e) => {
    if (mode === 'intro') { if (e.key === 'Enter' || e.key === ' ') begin(); return; }
    if (e.code === 'Escape') { if (cardOpen) { closeCard(); return; } const box = el('pl-places'); if (box) box.hidden = true; if (mode === 'play' || mode === 'travel') toOverview(); return; }
    if (KEYMAP[e.code] && !e.metaKey && !e.ctrlKey) {
      e.preventDefault();
      if (cardOpen) closeCard();
      KEYS.add(e.code); lastInput = performance.now(); travel = null; setMode('play');
    }
    if ((e.key === 'Enter' || e.key === 'e') && near) openCard(near);
  });
  addEventListener('keyup', (e) => KEYS.delete(e.code));
  addEventListener('blur', () => KEYS.clear());
}

document.addEventListener('click', (ev) => {
  const cc = ev.target.closest && ev.target.closest('#pl-card-close');
  if (cc) { ev.preventDefault(); closeCard(); return; }
  const card = el('pl-card');
  if (card && !card.hidden && ev.target === card) { closeCard(); return; }
  const p = ev.target.closest && ev.target.closest('[data-mode="planet"]');
  if (p) { ev.preventDefault(); sceneSaved = null; enterPlanet(); return; }
  const c = ev.target.closest && ev.target.closest('[data-classic]');
  if (c) { ev.preventDefault(); enterClassic(c.dataset.classic); }
  const b = ev.target.closest && ev.target.closest('#pl-begin');
  if (b) {
    ev.preventDefault();
    if (!document.body.classList.contains('planet-ready')) {
      pendingWalk = true;
      b.classList.add('is-loading');
      b.setAttribute('aria-busy', 'true');
      return;
    }
    startWalk();
  }
  const pb = ev.target.closest && ev.target.closest('#pl-places-btn');
  if (pb) { ev.preventDefault(); const box = el('pl-places'); if (box) box.hidden = !box.hidden; return; }
  const nb = ev.target.closest && ev.target.closest('#pl-near');
  if (nb) { ev.preventDefault(); if (near) openCard(near); return; }
  const ov = ev.target.closest && ev.target.closest('#pl-overview');
  if (ov) { ev.preventDefault(); toOverview(); return; }
  if (!ev.target.closest('#pl-places,#pl-places-btn')) { const box = el('pl-places'); if (box) box.hidden = true; }
});

/* boot */
function boot() {
  const body = document.body;
  if (!body.classList.contains('planet-mode')) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { body.classList.remove('planet-mode'); return; }
  const ready = () => {
    try {
      init();
      body.classList.add('planet-ready');
      el('planet').classList.add('is-ready');
      if (window.__pendingWalk) { pendingWalk = true; window.__pendingWalk = false; }
      if (pendingWalk) {
        pendingWalk = false;
        const btn = el('pl-begin');
        if (btn) { btn.classList.remove('is-loading'); btn.removeAttribute('aria-busy'); }
        startWalk();
      }
    }
    catch (err) {
      console.error('[planet] failed', err);
      body.classList.remove('planet-mode');
      document.documentElement.classList.remove('planet-mode');
      const pl = el('planet'); if (pl) pl.style.display = 'none';
      if (window.__initClassicPage && !window.__classicInited) window.__initClassicPage(true);
    }
  };
  /* DOM is already parsed (module scripts are deferred) and three.js is
     imported at the top of this module, so build the scene immediately
     instead of waiting for window.load (which blocks on slow images/CSS). */
  ready();
}
boot();

