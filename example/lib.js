// maths, easing, seeded noise, camera keys, outlines
import * as THREE from 'three';
import { mergeVertices } from './three/addons/utils/BufferGeometryUtils.js';
export { THREE };

export const W = 1080, H = 1920;
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const lin = (a, b, t) => clamp((t - a) / (b - a));
export const ss = (a, b, t) => { const x = lin(a, b, t); return x * x * (3 - 2 * x); };
export const easeIn = (a, b, t) => { const x = lin(a, b, t); return x * x * x; };
export const easeOut = (a, b, t) => { const x = 1 - lin(a, b, t); return 1 - x * x * x; };
export const back = (a, b, t, s = 1.9) => { const x = lin(a, b, t) - 1; return t <= a ? 0 : x * x * ((s + 1) * x + s) + 1; };
export const spring = (t0, t, w = 26, k = 5) => t < t0 ? 0 : Math.exp(-(t - t0) * k) * Math.sin((t - t0) * w);
export const hump = (a, b, t) => { const x = lin(a, b, t); return Math.sin(x * Math.PI); };
export const vlerp = (a, b, k) => a.clone().lerp(b, k);
export const yawDir = y => V(Math.sin(y), 0, Math.cos(y));

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v);
}
export const fbm = (x, y) => noise(x, y) * .55 + noise(x * 2.1, y * 2.1) * .3 + noise(x * 4.3, y * 4.3) * .15;

// smooth curve through [t, a, b, c...] rows without overshoot
export function track(rows) {
  const n = rows.length, m = rows[0].length - 1, T = rows.map(r => r[0]), tan = rows.map(() => new Array(m).fill(0));
  for (let c = 0; c < m; c++) {
    const d = [];
    for (let i = 0; i < n - 1; i++) d.push((rows[i + 1][c + 1] - rows[i][c + 1]) / (T[i + 1] - T[i]));
    for (let i = 0; i < n; i++) {
      if (i === 0) tan[i][c] = d[0] || 0; else if (i === n - 1) tan[i][c] = d[n - 2];
      else if (d[i - 1] * d[i] <= 0) tan[i][c] = 0;
      else { const h0 = T[i] - T[i - 1], h1 = T[i + 1] - T[i], w1 = 2 * h1 + h0, w2 = h1 + 2 * h0; tan[i][c] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); }
    }
  }
  return t => {
    if (t <= T[0]) return rows[0].slice(1);
    if (t >= T[n - 1]) return rows[n - 1].slice(1);
    let i = 0; while (t > T[i + 1]) i++;
    const h = T[i + 1] - T[i], x = (t - T[i]) / h, x2 = x * x, x3 = x2 * x, out = [];
    for (let c = 0; c < m; c++) out.push((2 * x3 - 3 * x2 + 1) * rows[i][c + 1] + (x3 - 2 * x2 + x) * h * tan[i][c] + (-2 * x3 + 3 * x2) * rows[i + 1][c + 1] + (x3 - x2) * h * tan[i + 1][c]);
    return out;
  };
}

export function canvas(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return c; }
export function tex(w, h, fn, rep) {
  const t = new THREE.CanvasTexture(canvas(w, h, fn)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
  return t;
}

const inkMats = {};
function inkMat(w) {
  const k = w.toFixed(4); if (inkMats[k]) return inkMats[k];
  const m = new THREE.MeshBasicMaterial({ color: 0x15101c, side: THREE.BackSide, fog: true });
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normal * ${w.toFixed(5)};`); };
  m.customProgramCacheKey = () => 'ink' + k;
  return inkMats[k] = m;
}
const inkGeo = new WeakMap();
// black hull behind a solid mesh
export function ink(mesh, w = .02) {
  let g = inkGeo.get(mesh.geometry);
  if (!g) { g = mesh.geometry.clone(); for (const a of Object.keys(g.attributes)) if (a !== 'position') g.deleteAttribute(a); g = mergeVertices(g, 1e-4); g.computeVertexNormals(); inkGeo.set(mesh.geometry, g); }
  const o = new THREE.Mesh(g, inkMat(w)); mesh.add(o); return mesh;
}
export const lam = (color, o = {}) => new THREE.MeshLambertMaterial({ color, ...o });
export function solid(geo, mat, w = .02, parent) {
  const m = new THREE.Mesh(geo, typeof mat === 'object' ? mat : lam(mat)); m.castShadow = m.receiveShadow = true;
  if (w) ink(m, w); if (parent) parent.add(m); return m;
}
export const at = (o, x, y, z, ry = 0, rx = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };
// pole between two points
export function pole(a, b, r, mat, w, parent, r2 = r) {
  const d = b.clone().sub(a), m = solid(new THREE.CylinderGeometry(r2, r, d.length(), 9), mat, w, parent);
  m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return m;
}
