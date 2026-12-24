// Drawn characters. Every joint is a real 3D point, projected through the film camera
// (or through the sun, for the shadow) and inked in 2D, so a drawing stays right from every side.
import { THREE, V, W, H, clamp, lerp } from './lib.js';
import { skin } from './skin.js';
import { maskDraw } from './props.js';

const INK = '#17111d', UP = V(0, 1, 0);

class View {
  constructor(cam) { this.cam = cam; this.e = cam.projectionMatrix.elements; const m = cam.matrixWorld.elements; this.R = V(m[0], m[1], m[2]); this.U = V(m[4], m[5], m[6]); this.pos = V(m[12], m[13], m[14]); this.dmin = 1e9; }
  p(v, r = 0) {
    const c = v.clone().applyMatrix4(this.cam.matrixWorldInverse), d = Math.max(-c.z, .12), e = this.e;
    this.dmin = Math.min(this.dmin, d - r * .7);
    return { x: (e[0] * c.x / d * .5 + .5) * W, y: (.5 - (e[5] * c.y / d - e[9]) * .5) * H, s: e[5] / d * H / 2, d };
  }
  toCam(v) { return this.pos.clone().sub(v).normalize(); }
}
class SunView {
  constructor(dir, c, r, px) { this.D = dir; this.R = V(0, 1, 0).cross(dir).normalize(); this.U = dir.clone().cross(this.R); this.c = c; this.s = px / (2 * r); this.h = px / 2; this.dmin = 0; this.shadow = true; }
  p(v) { const q = v.clone().sub(this.c); return { x: this.h + q.dot(this.R) * this.s, y: this.h - q.dot(this.U) * this.s, s: this.s, d: 50 - q.dot(this.D) }; }
  toCam() { return this.D; }
}

function convex(pts) {
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
  for (const p of pts) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}

export class Pen {
  constructor(c, P, sun2, k = 1) { this.c = c; this.P = P; this.sun2 = sun2; this.k = k; c.lineJoin = c.lineCap = 'round'; }
  lw(s) { return clamp(.03 * s * this.k, 2, 24); }
  shade(path, x0, y0, x1, y1, a = .3) {
    if (this.P.shadow) return; const c = this.c, [lx, ly] = this.sun2, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, r = Math.max(x1 - x0, y1 - y0) / 2;
    const g = c.createLinearGradient(cx + lx * r, cy - ly * r, cx - lx * r, cy + ly * r);
    g.addColorStop(0, 'rgba(255,240,200,.16)'); g.addColorStop(.3, 'rgba(255,240,200,0)'); g.addColorStop(.52, 'rgba(50,15,70,0)'); g.addColorStop(1, `rgba(50,15,70,${a})`);
    c.fillStyle = g; c.fill(path);
  }
  // spheres [[v, r], ...] wrapped in one skin
  hull(list, fill, o = {}) {
    const c = this.c, pts = []; let s = 0;
    for (const [v, r] of list) { const q = this.P.p(v, r); s = Math.max(s, q.s); for (let i = 0; i < 44; i++) { const a = i / 44 * 6.2832; pts.push([q.x + Math.cos(a) * r * q.s, q.y + Math.sin(a) * r * q.s]); } }
    const h = convex(pts), path = new Path2D(); let a = 1e9, b = 1e9, d = -1e9, e = -1e9;
    h.forEach((p, i) => { i ? path.lineTo(p[0], p[1]) : path.moveTo(p[0], p[1]); a = Math.min(a, p[0]); b = Math.min(b, p[1]); d = Math.max(d, p[0]); e = Math.max(e, p[1]); }); path.closePath();
    if (o.line !== 0) { c.strokeStyle = INK; c.lineWidth = 2 * this.lw(s) * (o.line || 1); c.stroke(path); }
    c.fillStyle = fill; c.fill(path);
    if (o.inside) { c.save(); c.clip(path); o.inside(); c.restore(); }
    if (o.shade !== 0) this.shade(path, a, b, d, e, o.shade);
    return path;
  }
  // union of balls with one outline
  blob(list, fill, o = {}) {
    const c = this.c, q = list.map(([v, r]) => { const p = this.P.p(v, 0); return [p.x, p.y, r * p.s, p.s]; }), path = new Path2D(); let a = 1e9, b = 1e9, d = -1e9, e = -1e9;
    for (const [x, y, r] of q) { path.moveTo(x + r, y); path.arc(x, y, r, 0, 6.2832); a = Math.min(a, x - r); b = Math.min(b, y - r); d = Math.max(d, x + r); e = Math.max(e, y + r); }
    c.strokeStyle = INK; c.lineWidth = 2 * this.lw(q[0][3]); c.stroke(path); c.fillStyle = fill; c.fill(path); if (o.shade !== 0) this.shade(path, a, b, d, e, o.shade);
  }
  curve(pts) {
    const q = pts.map(v => this.P.p(v)), path = new Path2D(); path.moveTo(q[0].x, q[0].y);
    if (q.length === 2) path.lineTo(q[1].x, q[1].y);
    else { for (let i = 1; i < q.length - 1; i++) { const l = i === q.length - 2, ex = l ? q[i + 1].x : (q[i].x + q[i + 1].x) / 2, ey = l ? q[i + 1].y : (q[i].y + q[i + 1].y) / 2; path.quadraticCurveTo(q[i].x, q[i].y, ex, ey); } }
    return [path, q[q.length >> 1].s];
  }
  limb(pts, w, col, o = {}) {
    const c = this.c, [path, s] = this.curve(pts), l = this.lw(s);
    c.lineCap = o.cap || 'round'; c.strokeStyle = o.root && !this.P.shadow ? this.rootInk(pts, o.root) : INK; c.lineWidth = w * s + 2 * l; c.stroke(path); c.strokeStyle = col; c.lineWidth = Math.max(w * s, 1); c.stroke(path); c.lineCap = 'round';
  }
  // draw in metres on a plane spanned by X, Y (Y up) at p; hidden when turned away
  decal(p, X, Y, n, fn, min = .06) {
    if (this.P.shadow) return; if (n && n.dot(this.P.toCam(p)) < min) return;
    const c = this.c, h = .05, o = this.P.p(p, 0), a = this.P.p(p.clone().addScaledVector(X, h)), b = this.P.p(p.clone().addScaledVector(Y, h));
    c.save(); c.transform((a.x - o.x) / h, (a.y - o.y) / h, -(b.x - o.x) / h, -(b.y - o.y) / h, o.x, o.y); c.lineJoin = c.lineCap = 'round'; fn(c); c.restore();
  }
  // on a sphere: az / el measured from facing d. local x = the viewer's right when looked at from the front
  onBall(C, R, fr, az, el, fn, min) {
    const ca = Math.cos(az), sa = Math.sin(az), ce = Math.cos(el), se = Math.sin(el);
    const n = fr.d.clone().multiplyScalar(ca * ce).addScaledVector(fr.r, -sa * ce).addScaledVector(fr.u, se);
    const X = fr.r.clone().multiplyScalar(-ca).addScaledVector(fr.d, -sa), Y = n.clone().cross(X).normalize();
    this.decal(C.clone().addScaledVector(n, R), X, Y, n, fn, min);
  }
}
Object.assign(Pen.prototype, skin, { convex });
export function frame(d, roll = 0) {
  d = d.clone().normalize(); let r = d.clone().cross(UP).normalize(); let u = r.clone().cross(d);
  if (roll) { const c = Math.cos(roll), s = Math.sin(roll), r2 = r.clone().multiplyScalar(c).addScaledVector(u, s); u = u.multiplyScalar(c).addScaledVector(r, -s); r = r2; }
  return { d, r, u };
}
const ell = (c, x, y, a, b, r = 0) => { c.beginPath(); c.ellipse(x, y, Math.max(a, 0), Math.max(b, 0), r, 0, 6.2832); };

// ---------- the star: a painted eye. side -1 = viewer's left. metres, y down
export function paintEye(c, r, o = {}) {
  const { side = 1, look = [0, 0], j = 0, wet = 1, a = 1, sq = 0 } = o; if (a <= 0) return;
  c.save(); c.scale(a * (1 + j * .3 + sq), a * (1 - j * .3 - sq)); c.transform(1, 0, j * .25, 1, 0, 0);
  c.fillStyle = '#120c17'; c.beginPath();
  for (let i = 0; i <= 40; i++) { const t = i / 40 * 6.2832, k = 1.12 + .035 * Math.sin(t * 5 + side) + .02 * Math.sin(t * 9); const x = Math.cos(t) * r * k, y = Math.sin(t) * r * k * 1.02; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.fill();
  // lashes
  c.strokeStyle = '#120c17'; c.lineWidth = r * .15; for (const q of [-.35, .02, .4]) { const t = -Math.PI / 2 + side * (.62 + q); c.beginPath(); c.moveTo(Math.cos(t) * r, Math.sin(t) * r); c.lineTo(Math.cos(t + side * .1) * r * 1.42, Math.sin(t + side * .1) * r * 1.38); c.stroke(); }
  // drips
  for (const [x, l] of [[-.45, .5], [.12, .78], [.5, .36]]) { const L = r * (.85 + l * wet); c.lineWidth = r * .13; c.beginPath(); c.moveTo(x * r, r * .7); c.lineTo(x * r, L); c.stroke(); ell(c, x * r, L, r * .1, r * .12); c.fill(); }
  c.save(); ell(c, 0, .02 * r, r * .93, r * .92); c.fillStyle = '#fffdf4'; c.fill(); c.clip();
  c.strokeStyle = 'rgba(226,48,48,.75)'; c.lineWidth = r * .035;
  for (const t of [.35, 2.6, 3.4, 5.9, 1.2]) { c.beginPath(); c.moveTo(Math.cos(t) * r, Math.sin(t) * r); c.quadraticCurveTo(Math.cos(t + .2) * r * .8, Math.sin(t + .2) * r * .8, Math.cos(t - .05) * r * .62, Math.sin(t - .05) * r * .62); c.stroke(); }
  const px = look[0] * r * .32 + j * r * .5, py = look[1] * r * .32 + r * .06 - Math.abs(j) * r * .2;
  ell(c, px, py, r * .6, r * .6); c.fillStyle = '#120c17'; c.fill(); ell(c, px, py, r * .54, r * .54); c.fillStyle = '#ffb400'; c.fill();
  c.strokeStyle = '#e8590c'; c.lineWidth = r * .05; for (let i = 0; i < 14; i++) { const t = i / 14 * 6.2832; c.beginPath(); c.moveTo(px + Math.cos(t) * r * .33, py + Math.sin(t) * r * .33); c.lineTo(px + Math.cos(t) * r * .5, py + Math.sin(t) * r * .5); c.stroke(); }
  ell(c, px, py, r * .27, r * .3); c.fillStyle = '#0b0710'; c.fill();
  ell(c, px - r * .17, py - r * .2, r * .11, r * .13); c.fillStyle = '#fff'; c.fill();
  // furious lid
  c.fillStyle = '#120c17'; c.beginPath(); c.moveTo(-side * r * 1.2, -r * .12); c.lineTo(side * r * 1.2, -r * .92); c.lineTo(side * r * 1.2, -r * 1.4); c.lineTo(-side * r * 1.2, -r * 1.4); c.fill();
  c.restore(); ell(c, 0, .02 * r, r * .93, r * .92); c.strokeStyle = '#120c17'; c.lineWidth = r * .04; c.stroke();
  if (wet > 0) { c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = r * .06; c.beginPath(); c.arc(0, 0, r * 1.02, side > 0 ? -.5 : 2.6, side > 0 ? .25 : 3.6); c.stroke(); }
  c.restore();
}

// ---------- faces
function eye(c, r, o) {
  const { lid = 0, low = 0, look = [0, 0], white = '#fff', iris, pupil = .42, lidCol = '#ccc', tall = 1.18 } = o;
  if (lid > .93) { c.strokeStyle = INK; c.lineWidth = r * .3; c.beginPath(); c.arc(0, -r * .35, r * .95, .5, Math.PI - .5); c.stroke(); return; }
  ell(c, 0, 0, r, r * tall); c.fillStyle = white; c.fill(); c.save(); c.clip();
  const x = look[0] * r * .5, y = look[1] * r * .6; if (iris) { ell(c, x, y, r * pupil * 1.7, r * pupil * 1.8); c.fillStyle = iris; c.fill(); }
  ell(c, x, y, r * pupil, r * pupil * 1.12); c.fillStyle = '#120c17'; c.fill(); ell(c, x - r * pupil * .35, y - r * pupil * .45, r * pupil * .33, r * pupil * .33); c.fillStyle = '#fff'; c.fill();
  c.lineWidth = r * .2; c.strokeStyle = INK;
  if (lid > 0) { const Y = -r * tall + 2 * r * tall * lid; c.fillStyle = lidCol; c.fillRect(-r * 1.3, -r * 1.6, r * 2.6, Y + r * 1.6); c.beginPath(); c.moveTo(-r * 1.3, Y); c.lineTo(r * 1.3, Y); c.stroke(); }
  if (low > 0) { const Y = r * tall - 2 * r * tall * low; c.fillStyle = lidCol; c.fillRect(-r * 1.3, Y, r * 2.6, r * 2); c.beginPath(); c.moveTo(-r * 1.3, Y); c.quadraticCurveTo(0, Y - r * .3, r * 1.3, Y); c.stroke(); }
  c.restore(); ell(c, 0, 0, r, r * tall); c.strokeStyle = INK; c.lineWidth = r * .2; c.stroke();
}
function brow(c, r, side, ang, y, w = .3, col = INK) { c.save(); c.translate(0, -r * 1.55 - y * r); c.rotate(side * ang); c.strokeStyle = col; c.lineWidth = r * w; c.beginPath(); c.moveTo(-r * .95, r * .1); c.quadraticCurveTo(0, -r * .25, r * .95, r * .1); c.stroke(); c.restore(); }

const SH = { B: [.8, .3], C: [.72, .6], D: [.9, 1.05], E: [.5, .62], F: [.28, .3], G: [.7, .26], H: [.75, .62], gasp: [.62, 1.25], laugh: [1.12, 1.15], grin: [1.25, .72], O: [.4, .5] };
export function mouth(c, shape, w, o = {}) {
  const { mood = .3, lw = .022, tongue } = o; c.strokeStyle = INK; c.lineWidth = lw;
  const s = SH[shape];
  if (!s) {
    if (shape === 'wave') { c.beginPath(); for (let i = 0; i <= 20; i++) { const x = -w + 2 * w * i / 20; c[i ? 'lineTo' : 'moveTo'](x, Math.sin(i / 20 * 15) * w * .14); } c.stroke(); return; }
    if (tongue) { c.beginPath(); c.moveTo(w * .05, w * .2); c.bezierCurveTo(w * .1, w * 1.1, w * .95, w * 1.0, w * .72, w * .12); c.fillStyle = '#ff6f7f'; c.fill(); c.stroke(); c.lineWidth = lw * .6; c.beginPath(); c.moveTo(w * .4, w * .3); c.lineTo(w * .47, w * .6); c.stroke(); c.lineWidth = lw; }
    c.beginPath(); c.moveTo(-w, -mood * w * .3); c.quadraticCurveTo(0, mood * w * .9, w, -mood * w * .3); c.stroke(); return;
  }
  const a = w * s[0], h = w * s[1], m = new Path2D();
  if (shape === 'grin' || shape === 'laugh') { m.moveTo(-a, -h * .35); m.quadraticCurveTo(0, -h * .05, a, -h * .35); m.bezierCurveTo(a * .9, h * .95, -a * .9, h * .95, -a, -h * .35); }
  else if (shape === 'E' || shape === 'F' || shape === 'O' || shape === 'gasp') m.ellipse(0, h * .1, a, h * .62, 0, 0, 6.2832);
  else { m.moveTo(-a, -h * .3); m.quadraticCurveTo(0, -h * .5, a, -h * .3); m.bezierCurveTo(a * .95, h * .85, -a * .95, h * .85, -a, -h * .3); }
  m.closePath(); c.fillStyle = '#4b1024'; c.fill(m); c.save(); c.clip(m);
  if (shape === 'grin') { c.fillStyle = '#fff'; c.fillRect(-a, -h, 2 * a, 2 * h); c.lineWidth = lw * .55; c.beginPath(); c.moveTo(-a, h * .12); c.lineTo(a, h * .12); for (let i = -3; i <= 3; i++) { c.moveTo(i * a * .27, -h); c.lineTo(i * a * .25, h); } c.stroke(); }
  else {
    if (!['E', 'F', 'O'].includes(shape)) { c.fillStyle = '#fff'; c.fillRect(-a, -h, 2 * a, h * (shape === 'B' ? .95 : shape === 'G' ? 1.1 : .78)); }
    if (['C', 'D', 'H', 'gasp', 'laugh'].includes(shape)) { ell(c, 0, h * (shape === 'H' ? .2 : .62), a * .62, h * .35); c.fillStyle = '#ff6f7f'; c.fill(); }
  }
  if (o.fangs) { c.fillStyle = '#fff'; for (const x of [-.55, .55]) { c.beginPath(); c.moveTo(a * (x - .16), -h * .5); c.lineTo(a * x, h * .3); c.lineTo(a * (x + .16), -h * .5); c.fill(); } }
  c.restore(); c.lineWidth = lw; c.stroke(m);
}

// ---------- the cow
export const COATS = {
  hero: { base: '#d9793a', spot: '#fff0d8', muz: '#ffc3ab', face: '#fff0d8', horn: '#fff3d2', spots: [[1, 1.35, .25, .34], [1, -1.35, .3, .3], [2, 1.5, -.2, .27], [2, -1.5, -.1, .3], [1, 1.6, -.5, .2]] },
  cream: { base: '#fbeed6', spot: '#5a4152', muz: '#ffb9ad', face: '#fbeed6', horn: '#cdb79c', spots: [[1, 1.2, .3, .36], [1, -1.2, .2, .38], [0, .75, .4, .26], [0, -.8, -.1, .22], [2, 1.5, 0, .27], [2, -1.4, .3, .24]] },
  grey: { base: '#a9b0c4', spot: '#e6eaf4', muz: '#f0c4c8', face: '#e6eaf4', horn: '#f6edd8', spots: [[1, 1.4, -.1, .4], [1, -1.4, -.1, .4], [0, 0, .55, .22]] },
  brown: { base: '#8f5440', spot: '#c98a62', muz: '#f0b59c', face: '#c98a62', horn: '#f6e6c4', spots: [[1, 1.3, .2, .3], [1, -1.3, .1, .3]] },
  black: { base: '#54495f', spot: '#fdf6ea', muz: '#ffb9ad', face: '#fdf6ea', horn: '#eadfc8', spots: [[1, 1.3, .1, .36], [1, -1.3, .2, .36], [0, .5, -.2, .24], [2, 1.4, .2, .26], [2, -1.4, .2, .26]] },
};
// s: pos, yaw(heading), graze, back(look back -1..1), aim(dir), eyes[l, r], j[l, r], look, tail, ph, amp, chew, mouth, lid, brow...
export function cowPose(s) {
  const F = V(Math.sin(s.yaw || 0), 0, Math.cos(s.yaw || 0)), R = F.clone().cross(UP), k = s.k || 1, bob = Math.abs(Math.sin(s.ph || 0)) * .07 * (s.amp || 0) + (s.breath || 0) * .012 + (s.dy || 0);
  const L = (r, u, f) => s.pos.clone().addScaledVector(R, r * k).addScaledVector(UP, u * k).addScaledVector(F, f * k);
  const sway = Math.sin(s.ph || 0) * .06 * (s.amp || 0), sh = s.shove || 0;
  const rump = L(sway + (s.hip || 0), 1.15 + bob + (s.rumpUp || 0), -.5 + sh), mid = L(sway * .4, 1.1 + bob, .05 + sh), chest = L(0, 1.13 + bob, .5 + sh);
  const g = s.graze || 0, b = s.back || 0, a = Math.abs(b), hb = Math.sin((s.ph || 0) * 1 + .6) * .05 * (s.amp || 0);
  let head = L(0, 1.72 + bob + hb, 1.12 + sh).lerp(L(0, .5, 1.42 + sh), g); if (a) { const m = L(.75 * Math.sign(b), 1.72 + bob, 1.05); const e = L(1.0 * Math.sign(b), 1.72 + bob, .42); head = a < .5 ? head.lerp(m, a * 2) : m.lerp(e, a * 2 - 1); }
  if (s.headOff) head.add(s.headOff);
  let d = s.aim ? s.aim.clone() : F.clone().addScaledVector(UP, -.15 - .5 * g).applyAxisAngle(UP, -b * 2.3); d.normalize();
  return { F, R, L, rump, mid, chest, head, d, k };
}
// centre of a painted eye in the world
export function eyeSpot(s, side) { const p = cowPose(s), a = side * .53; return p.rump.clone().addScaledVector(p.F, -Math.cos(a) * .62).addScaledVector(p.R, Math.sin(a) * .62).add(V(0, .1, 0)); }

const dark = h => '#' + new THREE.Color(h).multiplyScalar(.72).getHexString();
export function cow(G, s, part = 'all') {
  const p = cowPose(s), { F, R, L, rump, mid, chest, head, d, k } = p, C = COATS[s.coat || 'hero'], P = G.P, c = G.c;
  const dep = v => P.p(v).d, rumpNear = dep(rump) < dep(mid), along = -F.dot(P.toCam(chest)), headFar = along > .62 && (dep(head) > dep(chest) + .12 || (dep(rump) < dep(chest) - .6 && dep(head) > dep(rump) + .3));
  const nb = chest.clone().addScaledVector(F, .1 * k).addScaledVector(UP, .1 * k), nm = nb.clone().lerp(head, .5).addScaledVector(F, Math.abs(s.back || 0) * .3 * k).addScaledVector(UP, .04), ne = head.clone().addScaledVector(d, -.08);
  // how far the neck is in front of the shoulder: its soft line fades in instead of popping
  const over = clamp((dep(chest) - dep(nm)) / (.22 * k) + .25), neck = { pts: [nb, nm, ne], r: [.34 * k, .24 * k], line: .75 * over, fade: [.3, .85] };
  const doHead = () => cowHead(G, head, d, s, C, k), bare = () => { G.body([{ ...neck, line: 0 }], C.base, { shade: 0 }); doHead(); };
  if (part === 'head') { bare(); return p; }
  if (part === 'all' && headFar) bare();
  const legs = [[-.3, -.55, 0], [.3, -.55, Math.PI], [-.27, .5, Math.PI], [.27, .5, 0]].map(([r, f, o]) => {
    const ph = (s.ph || 0) + o, A = s.amp || 0, foot = L(r, .07 + Math.max(0, Math.cos(ph)) * .17 * A, f + Math.sin(ph) * .27 * A), hip = L(r * .95, .8, f * .92), knee = foot.clone().lerp(hip, .5).addScaledVector(F, f > 0 ? .05 : -.05);
    return { foot, hip, knee, d: dep(foot) };
  }).sort((a, b) => b.d - a.d);
  const hoof = q => G.hull([[q.foot.clone().add(V(0, .05 * k, 0)), .105 * k], [q.foot.clone().add(V(0, -.015, 0)), .122 * k]], '#4a3540', { shade: .15 }), leg = q => ({ pts: [q.hip, q.knee, q.foot], r: [.17 * k, .1 * k], line: .55, fade: [.12, .42] });
  for (const q of legs.slice(0, 2)) { G.body([leg(q)], dark(C.base), { shade: 0 }); hoof(q); }
  if (rumpNear) G.hull([[L(0, .62, -.36), .17 * k]], '#ff9fa4', { shade: .2 });
  const tailRoot = rump.clone().addScaledVector(F, -.42 * k).addScaledVector(UP, .5 * k), sw = s.tail || 0, tl = s.tailUp || 0;
  const tail = () => { const m = tailRoot.clone().addScaledVector(F, -.26 * k).addScaledVector(UP, lerp(-.2, .25, tl) * k).addScaledVector(R, sw * .12), e = tailRoot.clone().addScaledVector(F, -.24 * k).addScaledVector(UP, lerp(-.74, .15, tl) * k).addScaledVector(R, sw * .5 * k), q = e.clone().addScaledVector(UP, -.13 * k).addScaledVector(R, sw * .16); G.limb([tailRoot, m, e], .06 * k, C.base, { root: rumpNear ? .3 : 0 }); G.hull([[e, .06 * k], [q, .095 * k]], '#4a3540'); };
  if (!rumpNear) tail();
  const B = [[rump, .62 * k], [mid, .62 * k], [chest, .54 * k]], fr = frame(F);
  const parts = [{ list: B }, ...legs.slice(2).map(leg)]; if (!headFar && part === 'all') parts.push(neck);
  G.body(parts, C.base, { patch: headFar && !s.back && part === 'all' ? [[nb, nb.clone().lerp(nm, .5), nb.clone().lerp(nm, .92)], .33 * k, .285 * k] : null, inside: () => { for (const [i, az, el, r] of C.spots) G.onBall(B[i][0], B[i][1] * .98, i ? fr : frame(F.clone().negate()), az, el, c => { c.fillStyle = C.spot; c.beginPath(); for (let n = 0; n <= 26; n++) { const t = n / 26 * 6.2832, q = r * k * (1 + .16 * Math.sin(t * 3 + az * 5) + .1 * Math.sin(t * 5)); c[n ? 'lineTo' : 'moveTo'](Math.cos(t) * q, Math.sin(t) * q * .9); } c.fill(); }, .02); } });
  legs.slice(2).forEach(hoof);
  if (s.eyes) { const bf = frame(F.clone().negate()); for (const i of [0, 1]) { const side = i ? 1 : -1; G.onBall(rump.clone().add(V(0, .02, 0)), .6 * k, bf, side * .53, .14, c => paintEye(c, .272 * k, { side, a: s.eyes[i], j: (s.j || [0, 0])[i], look: s.look || [0, 0], wet: s.wet ?? .6 }), .04); } }
  if (rumpNear) tail();
  if (part === 'all' && !headFar) doHead();
  return p;
}
function cowHead(G, h, d, s, C, k) {
  const fr = frame(d, s.roll || 0), { r, u } = fr, P = G.P, front = d.dot(P.toCam(h)), at = (a, b, e) => h.clone().addScaledVector(r, a * k).addScaledVector(u, b * k).addScaledVector(d, e * k);
  const f = (s.earFlick || 0);
  const ears = () => { for (const q of [-1, 1]) { const e = q > 0 ? f : -f * .4; G.hull([[at(q * .3, .12, -.05), .07 * k], [at(q * .5, .08 + e * .1, -.05), .12 * k], [at(q * .68, -.02 + e * .3, -.03), .05 * k]], C.base); G.hull([[at(q * .42, .09 + e * .08, -.01), .035 * k], [at(q * .58, .03 + e * .2, 0), .05 * k]], '#ffb1a6', { line: 0, shade: 0 }); }
    if (s.tag !== 0 && !s.coat) { const t = at(.62, -.06 + f * .25, .02); G.hull([[t, .055 * k], [t.clone().addScaledVector(u, -.08), .055 * k]], '#ffd21f', { shade: 0 }); } };
  const horns = () => { for (const q of [-1, 1]) G.limb([at(q * .17, .28, -.02), at(q * .36, .42, -.02), at(q * .3, .62, 0)], .085 * k, C.horn); };
  const face = () => {
    G.hull([[at(0, .07, 0), .35 * k], [at(0, -.08, .06), .33 * k]], C.base, { inside: () => G.onBall(h, .35 * k, fr, 0, .1, c => { c.fillStyle = C.face; c.beginPath(); c.moveTo(-.09, .4); c.quadraticCurveTo(-.02, 0, -.13, -.45); c.lineTo(.1, -.45); c.quadraticCurveTo(.05, 0, .1, .4); c.fill(); }) });
    if (front < -.25) return;
    const ch = s.chew || 0, m = at(ch * .035, -.23, .2), m2 = at(ch * .1, -.29 - (s.jaw || 0) * .05, .2);
    G.hull([[m, .235 * k], [m2, .245 * k]], C.muz);
    for (const q of [-1, 1]) G.onBall(m, .235 * k, fr, q * .42, .36, c => { ell(c, 0, 0, .033 * k, .045 * k, q * .3); c.fillStyle = '#7d2f3c'; c.fill(); }, .1);
    G.onBall(m2, .24 * k, fr, 0, -.12, c => mouth(c, s.mouth || 'X', .13 * k, { mood: s.mood ?? -.2, lw: .024 * k }), .1);
    if (s.straw) G.limb([at(.12 + ch * .1, -.3, .42), at(.28 + ch * .1, -.36 + ch * .06, .5), at(.42 + ch * .16, -.28 - ch * .12, .52)], .02, '#a7c83c');
    const lid = s.lid ?? .42, lk = s.elook || [0, 0];
    for (const q of [-1, 1]) G.onBall(at(0, .07, 0), .345 * k, fr, q * .47, .16, c => { eye(c, .125 * k, { lid: s.lids ? s.lids[q > 0 ? 1 : 0] : lid, low: s.low || 0, look: lk, lidCol: C.base }); brow(c, .115 * k, q, (s.brows ? s.brows[q > 0 ? 1 : 0] : [0, 0])[0], (s.brows ? s.brows[q > 0 ? 1 : 0] : [0, 0])[1], .34); }, .08);
  };
  if (front > 0) { horns(); ears(); face(); } else { face(); horns(); ears(); }
}

// ---------- the lion
const LC = { fur: '#ffc53d', belly: '#ffe9ae', mane: '#c4441c', mane2: '#e8702a', paw: '#ffe0a0' };
function lionHead(G, h, d, s, k = 1) {
  const fr = frame(d, s.roll || 0), { r, u } = fr, front = d.dot(G.P.toCam(h)), at = (a, b, e) => h.clone().addScaledVector(r, a * k).addScaledVector(u, b * k).addScaledVector(d, e * k), P = G.P, c = G.c;
  const fl = s.fluff || 1, n = 13, jig = s.mj || 0, ring = (R, rr, z, off) => { const o = [[at(0, .06, z), R * k]]; for (let i = 0; i < n; i++) { const a = (i + off) / n * 6.2832, q = R * (1 + .06 * Math.sin(i * 2.4)) + Math.sin(i * 1.7 + jig * 9) * .02 * (jig ? 1 : 0); o.push([at(Math.sin(a) * q, .06 + Math.cos(a) * q, z), rr * k]); } return o; };
  const mane = () => { G.blob(ring(.52 * fl, .165 * fl, -.12, 0), LC.mane); G.blob(ring(.4 * fl, .12 * fl, -.02, .5), LC.mane2, { shade: .15 }); G.blob([[at(-.05, .7 * fl, -.02), .1 * k], [at(.05, .76 * fl, -.02), .085 * k], [at(.14, .76 * fl, -.02), .06 * k]], LC.mane2, { shade: 0 }); };
  const face = () => {
    for (const q of [-1, 1]) { G.hull([[at(q * .32, .33, .05), .12 * k]], LC.fur); G.hull([[at(q * .32, .325, .1), .06 * k]], '#f08a6c', { line: 0, shade: 0 }); }
    G.hull([[at(0, .06, .08), .38 * k], [at(0, -.06, .1), .36 * k]], LC.fur);
    if (front < .05) return;
    const m = at(0, -.17, .27), jaw = at(0, -.27, .24);
    G.hull([[jaw, .17 * k]], LC.belly);
    G.hull([[at(-.1, -.15, .29), .135 * k], [at(.1, -.15, .29), .135 * k]], LC.belly, { shade: .12 });
    G.onBall(m, .2 * k, fr, 0, .42, c => { c.fillStyle = '#5b2130'; c.beginPath(); c.moveTo(-.085 * k, -.04 * k); c.quadraticCurveTo(0, -.075 * k, .085 * k, -.04 * k); c.quadraticCurveTo(.03 * k, .05 * k, 0, .055 * k); c.quadraticCurveTo(-.03 * k, .05 * k, -.085 * k, -.04 * k); c.fill(); });
    G.onBall(m, .21 * k, fr, 0, -.18, c => { mouth(c, s.mouth || 'X', .165 * k, { mood: s.mood ?? .4, lw: .024 * k, fangs: s.fangs }); c.fillStyle = INK; for (const q of [-1, 1]) for (const y of [-.05, -.01]) { ell(c, q * .2 * k, (y - .05) * k, .01 * k, .01 * k); c.fill(); } });
    for (const q of [-1, 1]) G.onBall(at(0, .06, .08), .375 * k, fr, q * .4, .22, c => { eye(c, .112 * k * (s.eyeR || 1), { lid: s.lid ?? .15, low: s.low || 0, look: s.elook || [0, 0], white: s.white || '#fff', iris: s.iris, pupil: s.pupil || .42, lidCol: LC.fur }); brow(c, .115 * k, q, s.brow || 0, s.browY || 0, .5, '#7a2412'); });
    if (s.mask) {
      const sl = s.slip || 0, my = -.02 - .9 * sl, mz = .5 - .06 * sl, cr = (s.maskRot ?? .13) + sl * .16, X = r.clone().multiplyScalar(-Math.cos(cr)).addScaledVector(u, -Math.sin(cr)), Y = u.clone().multiplyScalar(Math.cos(cr)).addScaledVector(r, -Math.sin(cr));
      // the rubber band squeezes the mane on both sides
      for (const q of [-1, 1]) { const y = my - .06 + q * Math.sin(cr) * .4; G.limb([at(q * .37, y, mz - .02), at(q * .6, y - .02 + .16 * sl, .3), at(q * .74, y + .03 + .34 * sl, 0)], .034, '#4fc3f0'); }
      G.decal(at(0, my, mz), X, Y, d, c => { c.scale(k * 1.06, k * 1.06); maskDraw(c, s, sl); }, -.2);
    }
  };
  if (front > -.1) { if (s.mask) { mane(); face(); } else { mane(); face(); } } else { G.hull([[at(0, .06, .08), .38 * k]], LC.fur); mane(); }
}
function bibDraw(c, k = 1) {
  c.save(); c.scale(k, k); c.beginPath(); c.moveTo(-.2, -.12); c.quadraticCurveTo(0, .0, .2, -.12); c.bezierCurveTo(.4, .3, .25, .46, 0, .47); c.bezierCurveTo(-.25, .46, -.4, .3, -.2, -.12); c.closePath(); c.fillStyle = '#fff'; c.fill(); c.save(); c.clip(); c.strokeStyle = '#ff4e4e'; c.lineWidth = .035; for (let i = -5; i < 6; i++) { c.beginPath(); c.moveTo(i * .1, .36); c.lineTo(i * .1, .6); c.stroke(); } c.beginPath(); c.moveTo(-.5, .38); c.lineTo(.5, .38); c.stroke(); c.restore();
  c.strokeStyle = INK; c.lineWidth = .028; c.beginPath(); c.moveTo(-.2, -.12); c.quadraticCurveTo(0, .0, .2, -.12); c.bezierCurveTo(.4, .3, .25, .46, 0, .47); c.bezierCurveTo(-.25, .46, -.4, .3, -.2, -.12); c.stroke();
  // a steak
  c.beginPath(); c.ellipse(0, .19, .135, .1, -.3, 0, 6.2832); c.fillStyle = '#e4444f'; c.fill(); c.lineWidth = .02; c.stroke(); c.beginPath(); c.ellipse(-.03, .18, .04, .032, -.3, 0, 6.2832); c.fillStyle = '#fff'; c.fill(); c.stroke(); c.restore();
}
export function lionQuad(G, s) {
  const F = V(Math.sin(s.yaw), 0, Math.cos(s.yaw)), R = F.clone().cross(UP), P = G.P, L = (r, u, f) => s.pos.clone().addScaledVector(R, r).addScaledVector(UP, u).addScaledVector(F, f), h = lerp(.88, .42, s.crouch || 0), w = s.wig || 0, ph = s.ph || 0, A = s.amp || 0;
  const bob = Math.sin(ph * 2) * .03 * A, rump = L(w * .3, h + (s.rumpUp || 0) + bob, -.62), mid = L(w * .1, h + bob + (s.rumpUp || 0) * .3, 0), chest = L(Math.sin(ph) * .06 * A, h - bob, .5), dep = v => P.p(v).d;
  const head = L((s.hx || 0) + Math.sin(ph) * .05 * A, h + lerp(.55, .28, s.crouch || 0) + (s.hy || 0), .95 + (s.hz || 0)), d = (s.aim ? s.aim.clone() : F.clone()).normalize(), headFar = dep(head) > dep(chest);
  const legs = [[-.3, -.6, 0], [.3, -.6, Math.PI], [-.32, .5, Math.PI], [.32, .5, 0]].map(([r, f, o]) => { const back = f < 0, out = 1 + (s.crouch || 0) * .35, foot = L(r * out, .08 + Math.max(0, Math.cos(ph + o)) * .16 * A, f + (back ? .12 : .22) + Math.sin(ph + o) * .24 * A), hip = L(r * .9 + (back ? w * .3 : 0), h + (back ? s.rumpUp || 0 : 0), f), knee = foot.clone().lerp(hip, .55).addScaledVector(R, Math.sign(r) * .16 * (s.crouch || 0)).addScaledVector(F, back ? -.14 : .05); return { foot, hip, knee, back, d: dep(foot) }; }).sort((a, b) => b.d - a.d);
  const tr = rump.clone().addScaledVector(F, -.3), sw = s.tail || 0, tail = () => { const m = tr.clone().addScaledVector(F, -.35).addScaledVector(UP, .15).addScaledVector(R, -sw * .25), e = tr.clone().addScaledVector(F, -.42).addScaledVector(UP, .75).addScaledVector(R, sw * .45); G.limb([tr, m, e], .075, LC.fur, { root: dep(rump) < dep(mid) ? .4 : 0 }); G.hull([[e, .1], [e.clone().addScaledVector(UP, .16).addScaledVector(R, sw * .12), .06]], LC.mane); };
  const doHead = () => { lionHead(G, head, d, s); };
  if (headFar) doHead(); if (dep(rump) > dep(mid)) tail();
  const rear = dep(rump) < dep(mid), leg = q => ({ pts: [q.hip, q.knee, q.foot], r: [q.back ? .21 : .15, .095], line: .55, fade: [.2, .55] }), paw = q => G.hull([[q.foot, .125], [q.foot.clone().addScaledVector(F, .1), .115]], LC.paw);
  for (const q of legs.slice(0, 2)) { G.body([leg(q)], '#dba23a', { shade: 0 }); paw(q); }
  const parts = [{ list: [[rump, .4], [mid, .37], [chest, .43]] }, ...legs.slice(2).map(leg)]; if (rear) for (const q of [-1, 1]) parts.push({ list: [[rump.clone().addScaledVector(R, q * .19).addScaledVector(F, -.17).addScaledVector(UP, -.05), .24]] });
  G.body(parts, LC.fur); if (rear) { const m = rump.clone().addScaledVector(F, -.42); G.crease([m.clone().addScaledVector(UP, .02), m.clone().addScaledVector(UP, -.14).addScaledVector(R, .015), m.clone().addScaledVector(UP, -.3)], .026, .6); }
  legs.slice(2).forEach(paw);
  if (dep(rump) < dep(mid)) tail();
  if (!headFar) { if (s.bib) { const f = frame(d); G.decal(head.clone().addScaledVector(d, .3).addScaledVector(UP, -.38), f.r.negate(), UP, d, c => bibDraw(c, .66), .1); } doHead(); }
}
// two-legged body shared by the lion standing up and the scientist
function biped(G, s, B) {
  const F = V(Math.sin(s.yaw || 0), 0, Math.cos(s.yaw || 0)), R = F.clone().cross(UP), sq = s.squat || 0, le = s.lean || [0, 0], ph = s.ph || 0, A = s.amp || 0;
  const L = (r, u, f) => s.pos.clone().addScaledVector(R, r).addScaledVector(UP, u + (s.dy || 0)).addScaledVector(F, f), bob = Math.abs(Math.sin(ph)) * .06 * A;
  const pel = L(0, B.hip - sq + bob, 0), che = L(le[0] * .6, B.chest - sq + bob, le[1] * .6), head = L(le[0], B.head - sq + bob + (s.hy || 0), le[1]), P = G.P, dep = v => P.p(v).d;
  const feet = [-1, 1].map(q => { const o = q > 0 ? Math.PI : 0, lift = q > 0 ? s.liftR || 0 : s.liftL || 0; return L(q * B.foot + (s.footX ? s.footX[q > 0 ? 1 : 0] : 0), .06 + Math.max(0, Math.cos(ph + o)) * .2 * A + lift, .04 + Math.sin(ph + o) * .26 * A); });
  const sho = q => che.clone().addScaledVector(R, q * B.sh).addScaledVector(UP, .08);
  const hand = q => { const h = q > 0 ? s.handR : s.handL; if (h && h.isVector3) return h; const l = h || [q * (B.sh + .22), B.chest - .42 - sq, .1 + Math.sin(ph + (q > 0 ? 0 : Math.PI)) * .25 * A]; return L(l[0] + le[0] * .5, l[1], l[2] + le[1] * .5); };
  const arm = q => { const a = sho(q), h = hand(q), len = a.distanceTo(h), b = Math.max(0, B.arm - len) * .7 + .05, el = a.clone().lerp(h, .5).addScaledVector(UP, -b * .8).addScaledVector(R, q * b * .7); if (q > 0 && s.elbowR) el.add(s.elbowR); return { a, el, h, d: dep(h), q }; };
  return { F, R, L, pel, che, head, feet, arms: [arm(-1), arm(1)], dep };
}
const LB = { hip: .72, chest: 1.12, head: 1.72, foot: .2, sh: .3, arm: .75 };
export function lionUp(G, s) {
  const b = biped(G, s, LB), { F, R, pel, che, head } = b, front = F.dot(G.P.toCam(che)) > 0, d = (s.aim ? s.aim.clone() : F.clone()).normalize();
  const tr = pel.clone().addScaledVector(F, -.25), sw = s.tail || 0, e = tr.clone().addScaledVector(R, .55 + sw * .2).addScaledVector(UP, lerp(.45, -.4, s.sad || 0)).addScaledVector(F, -.2), tail = () => { G.limb([tr, tr.clone().addScaledVector(R, .5).addScaledVector(UP, -.3), e], .075, LC.fur); G.hull([[e, .1], [e.clone().addScaledVector(UP, .14), .06]], LC.mane); };
  if (front) tail();
  const legs = [0, 1].map(i => { const q = i ? 1 : -1, f = b.feet[i]; return { pts: [pel.clone().addScaledVector(R, q * .17), f.clone().lerp(pel, .5).addScaledVector(R, q * .14).addScaledVector(F, .08), f], r: [.17, .1], line: .5, fade: [.25, .6] }; });
  const feet = () => { for (let i = 0; i < 2; i++) { const f = b.feet[i], tip = s.tip || 0; G.hull([[f, .11], [f.clone().addScaledVector(F, .16).addScaledVector(UP, -tip * .05), .12]], LC.paw); } };
  const armP = a => ({ pts: [a.a, a.el, a.h], r: [.115, .082], cover: 1, line: 1, fade: [.12, .42], wide: 1 });
  const arm = a => { G.hull([[a.h, .135]], LC.paw); if (s.claws) { const v = a.h.clone(); for (const q of [-1, 0, 1]) G.limb([v.clone().addScaledVector(R, q * .075).addScaledVector(UP, .07), v.clone().addScaledVector(R, q * .1).addScaledVector(UP, .18)], .02, '#fff'); } if (a.q === (s.bibHand || 0)) { const f = frame(G.P.toCam(a.h)); G.decal(a.h.clone().addScaledVector(UP, -.05), f.r.negate(), UP, null, c => { c.rotate(s.bibRot || 0); bibDraw(c, .95); }); } };
  const near = a => a.d < b.dep(che) - .02 || s.armsFront;
  const loose = a => { G.body([{ ...armP(a), line: 0 }], LC.fur, { shade: 0 }); arm(a); }, front2 = b.arms.filter(near); b.arms.filter(a => !near(a)).forEach(loose);
  const bib = () => s.bib && front && G.decal(che.clone().addScaledVector(F, .32).addScaledVector(UP, .2), R.clone().negate(), UP, F, c => bibDraw(c, 1), .1);
  G.body([{ list: [[pel, .36], [che, .3]] }, ...legs, ...(s.armsOver ? [] : front2.map(armP))], LC.fur, { over: bib, inside: core => { if (!front) return; G.c.clip(core); G.hull([[pel.clone().addScaledVector(F, .2).addScaledVector(UP, -.02), .24], [che.clone().addScaledVector(F, .2), .16]], LC.belly, { line: 0, shade: 0 }); } });
  feet(); if (!front) tail();
  if (s.armsOver) { lionHead(G, head, d, s); front2.forEach(loose); } else { front2.forEach(arm); lionHead(G, head, d, s); }
  return b;
}

// ---------- the scientist
const SB = { hip: .74, chest: 1.05, head: 1.56, foot: .13, sh: .2, arm: .72 }, SK = '#f0b183';
export function scientist(G, s) {
  const b = biped(G, s, SB), { F, R, pel, che, head } = b, front = F.dot(G.P.toCam(che)) > -.1, d = (s.aim ? s.aim.clone() : F.clone()).normalize(), fr = frame(d, s.roll || 0), hf = d.dot(G.P.toCam(head)) > -.15;
  for (let i = 0; i < 2; i++) { const q = i ? 1 : -1, f = b.feet[i], hp = pel.clone().addScaledVector(R, q * .1), kn = f.clone().lerp(hp, .5).addScaledVector(F, .05 + (s.squat || 0) * .5); G.limb([hp, kn, f], .055, SK); G.limb([hp, hp.clone().lerp(kn, .55)], .17, '#c9a25e'); G.limb([f.clone().addScaledVector(UP, .13), f], .1, '#8a4a2c'); G.hull([[f, .075], [f.clone().addScaledVector(F, .13), .075]], '#8a4a2c'); }
  const arm = a => { G.limb([a.a, a.el, a.h], .055, SK); G.limb([a.a, a.a.clone().lerp(a.el, .7)], .13, '#1fa39a', { root: near(a) ? .6 : 0 }); G.hull([[a.h, .078]], SK, { shade: .12 }); if (s.prop && a.q === (s.propHand ?? 1)) s.prop(G, a.h, b); };
  const near = a => s.armsFront || a.d < b.dep(che);
  b.arms.filter(a => !near(a)).forEach(arm);
  G.hull([[pel, .2], [pel.clone().addScaledVector(UP, .1), .21]], '#c9a25e');
  G.body([{ list: [[pel.clone().addScaledVector(UP, .1), .215], [che, .2]] }, ...b.arms.filter(near).map(a => ({ pts: [a.a, a.a.clone().lerp(a.el, .7)], r: [.075, .065] }))], '#1fa39a', { inside: () => front && G.decal(che.clone().addScaledVector(F, .2).addScaledVector(UP, -.06), R.clone().negate(), UP, F, c => { c.strokeStyle = 'rgba(10,60,60,.7)'; c.lineWidth = .016; c.strokeRect(.03, -.06, .11, .1); c.fillStyle = '#fff'; c.fillRect(-.05, .04, .03, .06); ell(c, -.08, .13, .05, .035); c.fill(); }) });
  const nk = che.clone().addScaledVector(UP, .17); G.hull([[nk, .13], [nk.clone().addScaledVector(F, .1).addScaledVector(UP, -.1), .05]], '#ff5a4d');
  const at = (a, u, f) => head.clone().addScaledVector(fr.r, a).addScaledVector(fr.u, u).addScaledVector(fr.d, f);
  const hair = f => { const o = []; for (let i = 0; i < 9; i++) { const a = lerp(-1.95, 1.95, i / 8); o.push([at(Math.sin(a) * .33, .07 + Math.cos(a) * .33, f), .15]); } o.push([at(0, .1, f), .3], [at(.02, .56, f - .02), .17], [at(-.1, .64, f - .02), .1], [at(.13, .66, f - .02), .1]); G.blob(o, '#5b2a3c'); };
  const brush = () => { G.limb([at(-.34, .72, -.05), at(.36, .5, -.02)], .03, '#ffd21f'); G.limb([at(-.34, .72, -.05), at(-.43, .75, -.05)], .055, '#fffdf4'); };
  const face = () => {
    for (const q of [-1, 1]) G.hull([[at(q * .355, -.03, .02), .075]], SK);
    G.hull([[head, .36], [at(0, -.05, .02), .345]], SK, { shade: .22 });
    if (!hf) return;
    G.blob([[at(-.2, .29, .17), .085], [at(-.07, .33, .19), .09], [at(.07, .32, .19), .085], [at(.2, .28, .17), .08]], '#5b2a3c', { shade: 0 });
    for (const q of [-1, 1]) G.onBall(head, .355, fr, q * .62, -.24, c => { ell(c, 0, 0, .06, .04); c.fillStyle = 'rgba(240,90,80,.35)'; c.fill(); });
    for (const q of [-1, 1]) G.onBall(head, .355, fr, q * .38, .06, c => { ell(c, 0, 0, .125, .125); c.fillStyle = 'rgba(225,245,255,.55)'; c.fill(); eye(c, .082 * (s.eyeR || 1), { lid: s.lid || 0, low: s.low || 0, look: s.elook || [0, 0], lidCol: SK, pupil: s.pupil || .45 }); ell(c, 0, 0, .125, .125); c.strokeStyle = '#2b3a67'; c.lineWidth = .024; c.stroke(); brow(c, .09, q, s.brow || 0, (s.browY || 0) + .1, .4, '#3b1826'); });
    G.onBall(head, .362, fr, 0, .09, c => { c.strokeStyle = '#2b3a67'; c.lineWidth = .024; c.beginPath(); c.moveTo(-.03, 0); c.quadraticCurveTo(0, -.02, .03, 0); c.stroke(); });
    G.onBall(head, .355, fr, 0, -.42, c => mouth(c, s.mouth || 'X', s.mw || .12, { mood: s.mood ?? .5, tongue: s.tongue, lw: .021 }));
    if (s.noseDot) G.onBall(head, .36, fr, .02, -.13, c => { c.fillStyle = '#fffdf4'; c.strokeStyle = INK; c.lineWidth = .012; c.beginPath(); for (let i = 0; i <= 20; i++) { const t = i / 20 * 6.2832, q = .045 * (1 + .25 * Math.sin(t * 4)); c[i ? 'lineTo' : 'moveTo'](Math.cos(t) * q, Math.sin(t) * q); } c.fill(); c.stroke(); });
    if (s.splat) for (const [a, e, z] of [[-.75, -.05, .035], [.8, .3, .03], [.55, -.5, .025]]) G.onBall(head, .36, fr, a, e, c => { ell(c, 0, 0, z, z * 1.2); c.fillStyle = '#fffdf4'; c.fill(); });
  };
  const hd = () => { if (hf) { hair(-.1); brush(); face(); } else { face(); hair(-.05); brush(); } };
  const after = b.arms.filter(near);
  if (s.armsOver) { hd(); after.forEach(arm); } else { after.forEach(arm); hd(); }
  return b;
}
export function binocs(G, h, dir, o = {}) {
  const f = frame(dir), at = (a, u, e) => h.clone().addScaledVector(f.r, a).addScaledVector(f.u, u).addScaledVector(f.d, e);
  for (const q of [-1, 1]) { G.hull([[at(q * .135, 0, -.1), .095], [at(q * .135, 0, .16), .135]], '#3b4a5e'); G.decal(at(q * .135, 0, .29), f.r.clone().negate(), f.u, f.d, c => { ell(c, 0, 0, .118, .118); const g = c.createLinearGradient(0, -.12, 0, .12); g.addColorStop(0, '#ff9a3d'); g.addColorStop(.55, '#ffd98a'); g.addColorStop(.6, '#8a4a2c'); g.addColorStop(1, '#4b2433'); c.fillStyle = g; c.fill(); c.strokeStyle = INK; c.lineWidth = .02; c.stroke(); ell(c, -.04, -.045, .035, .022, -.6); c.fillStyle = 'rgba(255,255,255,.85)'; c.fill(); }, .05); }
  G.hull([[at(-.05, 0, 0), .05], [at(.05, 0, 0), .05]], '#3b4a5e');
}

// ---------- the impala
export function impala(G, s) {
  const F = yaw(s.yaw), R = F.clone().cross(UP), P = G.P, L = (r, u, f) => s.pos.clone().addScaledVector(R, r).addScaledVector(UP, u + (s.dy || 0)).addScaledVector(F, f), dep = v => P.p(v).d, C = '#d98a4b', W2 = '#fff1dc';
  const g = s.drink || 0, rump = L(0, 1.06, -.42), mid = L(0, 1.02, 0), chest = L(0, 1.02 - g * .1, .38), head = L(0, 1.8, .66).lerp(L(0, .42, 1.02), g), d = (s.aim ? s.aim.clone() : F.clone().addScaledVector(UP, -.1 - .7 * g)).normalize(), headFar = dep(head) > dep(chest) + .1;
  const legs = [[-.17, -.44], [.17, -.44], [-.16, .4], [.16, .4]].map(([r, f]) => { const sp = f > 0 ? g * .18 * Math.sign(r) : 0, foot = L(r + sp, .04, f + (f > 0 ? g * .12 : 0)), hip = L(r, .85, f); return { foot, hip, kn: foot.clone().lerp(hip, .5).addScaledVector(F, f > 0 ? .03 : -.07), d: dep(foot) }; }).sort((a, b) => b.d - a.d);
  const nb = chest.clone().addScaledVector(UP, .1).addScaledVector(F, .08);
  const nm = nb.clone().lerp(head, .5).addScaledVector(F, .06), neck = { pts: [nb, nm, head], r: [.2, .12], cover: 1, line: .6, fade: [.3, .8] };
  const hd = () => {
    const fr = frame(d, s.roll || 0), at = (a, u, e) => head.clone().addScaledVector(fr.r, a).addScaledVector(fr.u, u).addScaledVector(fr.d, e), e = s.ears || 0;
    for (const q of [-1, 1]) { const pts = [at(q * .1, .22, -.04), at(q * .3, .5, -.12), at(q * .16, .72, -.12), at(q * .24, .98, -.06)]; G.limb(pts, .06, '#4d3440'); }
    for (const q of [-1, 1]) { const e = (s.ears || 0) + (s.twitch ? s.twitch[q > 0 ? 1 : 0] : 0); G.hull([[at(q * .2, .12, -.03), .05], [at(q * lerp(.4, .36, e), lerp(.14, .34, e), -.03), .09], [at(q * lerp(.56, .46, e), lerp(.12, .52, e), -.02), .025]], C); G.hull([[at(q * .28, .16 + e * .06, 0), .025], [at(q * lerp(.42, .37, e), lerp(.14, .36, e), 0), .045]], W2, { line: 0, shade: 0 }); }
    G.hull([[head, .265], [at(0, -.05, .03), .25]], C);
    if (d.dot(P.toCam(head)) < -.1) return;
    const m = at(0, -.13, .2); G.hull([[at(0, -.1, .1), .16], [m, .135]], W2, { shade: .15 });
    G.onBall(m, .135, fr, 0, .4, c => { ell(c, 0, 0, .05, .032); c.fillStyle = INK; c.fill(); });
    G.onBall(m, .135, fr, 0, -.3, c => mouth(c, s.mouth || 'X', .05, { mood: s.mood ?? .1, lw: .017 }));
    for (const q of [-1, 1]) G.onBall(at(0, 0, .02), .26, fr, q * .7, .18, c => { eye(c, .1 * (s.eyeR || 1), { lid: s.lid || 0, look: s.elook || [0, 0], pupil: s.pupil || .6, lidCol: C }); brow(c, .09, q, s.brow || 0, s.browY || 0, .28); });
  };
  if (headFar) { G.body([{ ...neck, cover: 0, line: 0 }], C, { shade: 0 }); hd(); }
  const leg = q => ({ pts: [q.hip, q.kn, q.foot], r: [.1, .042], line: .5, fade: [.1, .4] }), hoof = q => G.hull([[q.foot.clone().addScaledVector(UP, .05), .045], [q.foot, .055]], '#3a2630', { shade: 0 });
  for (const q of legs.slice(0, 2)) { G.body([leg(q)], dark(C), { shade: 0 }); hoof(q); }
  G.body([{ list: [[rump, .32], [mid, .29], [chest, .29]] }, ...legs.slice(2).map(leg), ...(headFar ? [] : [neck])], C, { patch: headFar ? [[nb, nb.clone().lerp(nm, .9)], .2, .17] : null, inside: core => { G.c.clip(core); for (const [v, r] of [[rump, .32], [mid, .29], [chest, .29]]) { const q = P.p(v); G.c.fillStyle = W2; G.c.beginPath(); G.c.ellipse(q.x, q.y + r * q.s * .95, r * q.s * 1.2, r * q.s * .55, 0, 0, 6.2832); G.c.fill(); } } });
  legs.slice(2).forEach(hoof);
  if (dep(rump) < dep(mid)) { const t = rump.clone().addScaledVector(F, -.3).addScaledVector(UP, .12); for (const q of [-1, 0, 1]) G.limb([t.clone().addScaledVector(R, q * .13).addScaledVector(UP, .05), t.clone().addScaledVector(R, q * .15).addScaledVector(UP, -.25)], .025, INK); }
  if (!headFar) hd();
}
const yaw = y => V(Math.sin(y), 0, Math.cos(y));

export { lionHead, View, SunView, INK, eye, ell, mouth as drawMouth, bibDraw, LC };

// ---------- puts drawings into a scene
const vs = `varying vec2 vUv; varying vec3 vW; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
const fs = `uniform sampler2D map; uniform vec3 uL,uSun,uFog,uP,uPC,uBounce; uniform vec2 uDir; uniform float uFd,uRim,uFade; varying vec2 vUv; varying vec3 vW;
void main(){ vec4 c=texture2D(map,vUv); if(c.a<.01) discard; vec3 l=uL+uBounce*smoothstep(1.6,0.,vW.y);
 float r=0.; for(int i=1;i<=6;i++) r+=1.-texture2D(map,vUv+uDir*float(i)/6.).a; l+=uSun*r/6.*uRim;
 float s=0.; for(int i=1;i<=6;i++) s+=1.-texture2D(map,vUv-uDir*1.7*float(i)/6.).a; l*=1.-.32*s/6.;
 float d=distance(vW,uP); l+=uPC/(1.+d*d*.35);
 vec3 o=c.rgb*l; float f=1.-exp(-pow(distance(vW,cameraPosition)*uFd,1.5)); gl_FragColor=vec4(mix(o,uFog,f),c.a*uFade); }`;
export class Stage {
  constructor(scene, light) { this.scene = scene; this.light = light; this.sprites = {}; this.used = new Set(); this.blobs = []; this.nb = 0; this.puffs = []; this.np = 0; }
  begin(cam) { this.cam = cam; cam.updateMatrixWorld(true); this.used.clear(); this.nb = this.np = 0; for (const k in this.sprites) this.sprites[k].show(false); this.blobs.forEach(b => b.visible = false); this.puffs.forEach(b => b.visible = false); }
  // draw(G) with centre / radius of everything it draws
  actor(key, center, radius, draw, o = {}) {
    let S = this.sprites[key]; if (!S) S = this.sprites[key] = new Sprite(this.scene);
    const cam = this.cam, P = new View(cam), L = this.light, m = L.dir;
    const sun2 = [m.dot(P.R), m.dot(P.U)], n = Math.hypot(...sun2) || 1; sun2[0] /= n; sun2[1] /= n;
    const c0 = center.clone().applyMatrix4(cam.matrixWorldInverse), depth0 = -c0.z;
    if (depth0 > (o.cull ?? .5) && depth0 - radius < 200) S.view(P, center, radius, draw, sun2, L, o, cam);
    if (o.shadow !== false && L.cast !== false) S.shadow(center, radius, draw, m, sun2);
    if (o.blob !== false) this.blob(o.foot || center, o.blobR || radius * .62, (o.blobA ?? .42) * (o.fade ?? 1));
  }
  blob(p, r, a) { let b = this.blobs[this.nb]; if (!b) { b = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blobTex(), transparent: true, depthWrite: false, color: 0x1c0f2a, polygonOffset: true, polygonOffsetFactor: -4 })); b.renderOrder = -2; this.scene.add(b); this.blobs.push(b); } this.nb++; b.visible = true; b.position.set(p.x, .03, p.z); b.scale.set(r, 1, r); b.material.opacity = a; }
  puff(p, size, a, col = 0xffffff, kind = 'puff', rot = 0) {
    if (a <= .01) return; let b = this.puffs[this.np]; if (!b) { b = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false })); this.scene.add(b); this.puffs.push(b); }
    this.np++; b.visible = true; b.position.copy(p); b.scale.setScalar(size); b.material.map = puffTex(kind); b.material.opacity = a; b.material.color.set(col); b.material.rotation = rot; b.material.fog = false;
  }
}
let _bt; function blobTex() { if (_bt) return _bt; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.55, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return _bt = new THREE.CanvasTexture(c); }
const _pt = {}; function puffTex(k) {
  if (_pt[k]) return _pt[k]; const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.translate(128, 128); x.lineJoin = x.lineCap = 'round';
  if (k === 'puff') { const b = [[0, 10, 62], [-52, 22, 42], [52, 20, 44], [-26, -34, 46], [30, -36, 44]]; for (const [f, e] of [[INK, 9], ['#fff', 0]]) { x.fillStyle = f; for (const [a, d, r] of b) { x.beginPath(); x.arc(a, d, r + e, 0, 7); x.fill(); } } x.fillStyle = 'rgba(80,50,90,.18)'; x.beginPath(); x.arc(18, 40, 50, 0, 7); x.fill(); }
  if (k === 'soft') { const g = x.createRadialGradient(0, 0, 2, 0, 0, 124); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(.4, 'rgba(255,255,255,.4)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(-128, -128, 256, 256); }
  if (k === 'drop') { x.beginPath(); x.moveTo(0, -100); x.bezierCurveTo(30, -30, 76, 0, 70, 44); x.bezierCurveTo(64, 104, -64, 104, -70, 44); x.bezierCurveTo(-76, 0, -30, -30, 0, -100); x.fillStyle = '#fff'; x.fill(); x.strokeStyle = INK; x.lineWidth = 16; x.stroke(); }
  if (k === 'star') { x.beginPath(); for (let i = 0; i < 24; i++) { const r = i % 2 ? 60 : 118 - (i % 4) * 9, a = i / 24 * 6.2832; x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); x.fillStyle = '#fff'; x.fill(); x.strokeStyle = INK; x.lineWidth = 9; x.stroke(); }
  if (k === 'drip') { x.fillStyle = '#7fd4ff'; x.beginPath(); x.moveTo(0, -90); x.bezierCurveTo(20, -30, 58, 0, 52, 40); x.bezierCurveTo(48, 90, -48, 90, -52, 40); x.bezierCurveTo(-58, 0, -20, -30, 0, -90); x.fill(); x.strokeStyle = INK; x.lineWidth = 14; x.stroke(); x.fillStyle = '#fff'; x.beginPath(); x.ellipse(-18, 34, 10, 20, .3, 0, 7); x.fill(); }
  if (k === 'bang') { x.fillStyle = '#ffe14d'; x.strokeStyle = INK; x.lineWidth = 16; for (const a of [-.75, 0, .75]) { x.save(); x.rotate(a); x.beginPath(); x.moveTo(-9, -38); x.lineTo(-19, -112); x.lineTo(19, -112); x.lineTo(9, -38); x.closePath(); x.stroke(); x.fill(); x.restore(); } }
  if (k === 'bfly') { x.strokeStyle = INK; x.lineWidth = 12; for (const q of [-1, 1]) { x.fillStyle = '#ff7ac0'; x.beginPath(); x.ellipse(q * 50, -28, 48, 38, q * -.5, 0, 7); x.fill(); x.stroke(); x.fillStyle = '#ffd21f'; x.beginPath(); x.ellipse(q * 38, 36, 34, 28, q * .5, 0, 7); x.fill(); x.stroke(); } x.fillStyle = INK; x.beginPath(); x.ellipse(0, 0, 10, 52, 0, 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return _pt[k] = t;
}
const SHPX = 384;
class Sprite {
  constructor(scene) {
    this.cs = {}; const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 1, 1, 1, 0, 0, 1, 0]), 2)); g.setIndex([0, 2, 1, 1, 2, 3]);
    this.mat = new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, transparent: true, side: THREE.DoubleSide, uniforms: { map: { value: null }, uL: { value: V(1, 1, 1) }, uSun: { value: V(1, 1, 1) }, uBounce: { value: V(0, 0, 0) }, uFog: { value: V(0, 0, 0) }, uP: { value: V(0, 0, 0) }, uPC: { value: V(0, 0, 0) }, uDir: { value: new THREE.Vector2() }, uFd: { value: 0 }, uRim: { value: 1 }, uFade: { value: 1 } } });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; scene.add(this.mesh);
    const c = document.createElement('canvas'); c.width = c.height = SHPX; this.sc = c; this.sx = c.getContext('2d', { willReadFrequently: true }); this.st = new THREE.CanvasTexture(c); this.st.generateMipmaps = false; this.st.minFilter = THREE.LinearFilter;
    this.cast = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.st, alphaTest: .5, colorWrite: false, depthWrite: false, side: THREE.DoubleSide })); this.cast.castShadow = true; this.cast.frustumCulled = false; scene.add(this.cast);
  }
  show(v) { this.mesh.visible = this.cast.visible = v; }
  buf(w, h) { const k = w <= 512 && h <= 512 ? 's' : w <= 1024 && h <= 1024 ? 'm' : 'l', d = { s: [512, 512], m: [1024, 1024], l: [W + 32, H + 32] }[k]; let b = this.cs[k]; if (!b) { const c = document.createElement('canvas'); c.width = d[0]; c.height = d[1]; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; b = this.cs[k] = { c, x: c.getContext('2d', { willReadFrequently: true }), t, w: d[0], h: d[1] }; } return b; }
  view(P, center, R, draw, sun2, L, o, cam) {
    const c = P.p(center), near = c.d - R; let x0 = -16, y0 = -16, x1 = W + 16, y1 = H + 16;
    if (near > .3) { const r = R * c.s * c.d / near; x0 = Math.max(x0, Math.floor(c.x - r)); y0 = Math.max(y0, Math.floor(c.y - r)); x1 = Math.min(x1, Math.ceil(c.x + r)); y1 = Math.min(y1, Math.ceil(c.y + r)); }
    if (x1 <= x0 + 2 || y1 <= y0 + 2) return;
    const b = this.buf(x1 - x0, y1 - y0), x = b.x; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, b.w, b.h); x.setTransform(1, 0, 0, 1, -x0, -y0);
    P.dmin = 1e9; draw(new Pen(x, P, sun2, o.k || 1)); b.t.needsUpdate = true;
    const d = Math.max(.14, o.depth ? o.depth(P) : P.dmin - .05), e = P.e, pa = this.geo.attributes.position, fw = V(0, 0, -1).transformDirection(cam.matrixWorld);
    x1 = x0 + b.w; y1 = y0 + b.h;
    // three sorts see-through things by object position: hold the quad at the middle of the view, at the drawing's depth
    this.mesh.position.copy(P.pos).addScaledVector(fw, d);
    [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].forEach(([sx, sy], i) => { const nx = sx / W * 2 - 1, ny = 1 - sy / H * 2, q = V(0, 0, 0).addScaledVector(P.R, nx * d / e[0]).addScaledVector(P.U, (ny + e[9]) * d / e[5]); pa.setXYZ(i, q.x, q.y, q.z); });
    pa.needsUpdate = true; this.mesh.renderOrder = o.order || 0;
    const u = this.mat.uniforms, rw = clamp(c.s * .1, 4, 46); u.map.value = b.t; u.uL.value.copy(L.amb).add(L.key).multiplyScalar(o.lit ?? 1); u.uSun.value.copy(L.rim); u.uBounce.value.copy(L.bounce); u.uFog.value.copy(L.fog); u.uFd.value = L.fogD; u.uDir.value.set(sun2[0] * rw / b.w, sun2[1] * rw / b.h); u.uFade.value = o.fade ?? 1;
    u.uP.value.copy(L.point || center); u.uPC.value.copy(L.point ? L.pointC : V(0, 0, 0)); this.mesh.visible = true;
  }
  shadow(center, R, draw, dir, sun2) {
    const x = this.sx; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, SHPX, SHPX); const P = new SunView(dir, center, R, SHPX); draw(new Pen(x, P, sun2, 1)); this.st.needsUpdate = true;
    this.cast.position.copy(center).addScaledVector(dir, 4); this.cast.scale.set(2 * R, 2 * R, 1); const m = new THREE.Matrix4().makeBasis(P.R, P.U, dir); this.cast.quaternion.setFromRotationMatrix(m); this.cast.visible = true;
  }
}
