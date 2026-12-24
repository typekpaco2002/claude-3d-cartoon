// one outline round a whole body: trunk, neck, legs and arms become a single shape.
// mixed into the Pen in rig.js
import { lerp } from './lib.js';
const ink = a => `rgba(23,17,29,${a})`;
const trace = (path, h) => { h.forEach((p, i) => i ? path.lineTo(p[0], p[1]) : path.moveTo(p[0], p[1])); path.closePath(); };

export const skin = {
  poly(list, n = 44) {
    const pts = []; let s = 0; for (const [v, r] of list) { const q = this.P.p(v, r); s = Math.max(s, q.s); for (let i = 0; i < n; i++) { const a = i / n * 6.2832; pts.push([q.x + Math.cos(a) * r * q.s, q.y + Math.sin(a) * r * q.s]); } }
    return { h: this.convex(pts), s };
  },
  // a limb with a thick root and a thin end. keeps its two sides, for the soft line where it begins
  tube(pts, r0, r1, n = 8) {
    const at = u => pts.length === 2 ? pts[0].clone().lerp(pts[1], u) : pts[0].clone().multiplyScalar((1 - u) * (1 - u)).addScaledVector(pts[1], 2 * u * (1 - u)).addScaledVector(pts[2], u * u), L = [], ps = [];
    for (let i = 0; i <= n; i++) L.push([at(i / n), lerp(r0, r1, i / n)]); for (let i = 0; i < n; i++) ps.push(this.poly([L[i], L[i + 1]], 30));
    const q = L.map(([v, r]) => { const p = this.P.p(v); return [p.x, p.y, r * p.s]; }), sides = [-1, 1].map(k => q.map(([x, y, r], i) => { const a = q[Math.max(0, i - 1)], b = q[Math.min(n, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [x - dy / l * r * k, y + dx / l * r * k]; }));
    return { ps, sides, a: q[0], b: q[n] };
  },
  // parts: { list: [[v, r]..] } is trunk, { pts, r: [root, end], cover, line, fade: [from, to] } is a limb
  body(parts, fill, o = {}) {
    const c = this.c, all = new Path2D(), core = new Path2D(); let s = 0, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const q of parts) {
      q.path = new Path2D(); const T = q.T = q.list ? { ps: [this.poly(q.list)] } : this.tube(q.pts, q.r[0], q.r[1]);
      for (const g of T.ps) { trace(all, g.h); trace(q.path, g.h); if (q.list) trace(core, g.h); s = Math.max(s, g.s); for (const [x, y] of g.h) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } }
    }
    c.strokeStyle = ink(1); c.lineWidth = 2 * this.lw(s); c.stroke(all); c.fillStyle = fill; c.fill(all);
    if (o.patch) { const h = new Path2D(); this.tube(...o.patch).ps.forEach(g => trace(h, g.h)); c.fill(h); }
    if (this.P.shadow) return;
    if (o.inside) { c.save(); c.clip(all); o.inside(core); c.restore(); } if (o.over) o.over();
    for (const q of parts) if (q.cover) { c.globalAlpha = q.cover; c.fillStyle = fill; c.fill(q.path); c.globalAlpha = 1; }
    if (o.shade !== 0) this.shade(all, x0, y0, x1, y1, o.shade);
    for (const q of parts) {
      if (q.list || !(q.line > .01)) continue; const { a, b, sides } = q.T, [f, g] = q.fade || [.12, .5]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 6) continue;
      const w = c.createLinearGradient(a[0], a[1], b[0], b[1]); w.addColorStop(0, ink(0)); w.addColorStop(f, ink(0)); w.addColorStop(g, ink(q.line)); w.addColorStop(1, ink(q.line));
      c.save(); c.clip(core); c.strokeStyle = w; c.lineWidth = this.lw(s) * (q.wide || .8);
      for (const l of sides) { const h = new Path2D(); l.forEach((p, i) => i ? h.lineTo(p[0], p[1]) : h.moveTo(p[0], p[1])); c.stroke(h); } c.restore();
    }
  },
  // ink that fades in from the root of a tail
  rootInk(pts, k) { const p = this.P.p(pts[0]), q = this.P.p(pts[pts.length - 1]), g = this.c.createLinearGradient(p.x, p.y, q.x, q.y); g.addColorStop(0, ink(0)); g.addColorStop(k * .3, ink(0)); g.addColorStop(k, ink(1)); return g; },
  // a short crease that fades out at its end
  crease(pts, w, a = .5) {
    if (this.P.shadow) return; const c = this.c, [path] = this.curve(pts), p = this.P.p(pts[0]), q = this.P.p(pts[pts.length - 1]), g = c.createLinearGradient(p.x, p.y, q.x, q.y);
    g.addColorStop(0, ink(a)); g.addColorStop(1, ink(0)); c.strokeStyle = g; c.lineWidth = w * p.s; c.stroke(path);
  },
};
