// shared stage tools: placing characters, dust, camera rails, the crew at the cattle post's timing
import { THREE, V, clamp, lerp, lin, ss, easeOut, hump, track, rng } from './lib.js';
import { cow, cowPose, lionQuad, lionUp, scientist, impala, frame, INK } from './rig.js';
import { chicken } from './props.js';

export const timing = await (await fetch('./timing.json')).json();
export const talk = (i, t) => { const l = timing.spoken_lines[i]; let m = null; if (t < l.start - .06 || t > l.mouth[l.mouth.length - 1][0]) return null; for (const [s, k] of l.mouth) if (t >= s) m = k; return m; };
export const dirTo = (a, b) => b.clone().sub(a).normalize(), between = (t, a, b) => t >= a && t < b;
export const blink = (t, s = 0) => (t + s) % 2.7 < .13 ? 1 : 0;

const put = (P, key, s, fn, y, R, blobR, o) => P.stage.actor(key, s.pos.clone().add(V(0, y, 0)), R, G => fn(G, s), { foot: s.pos, blobR, ...o });
export const putCow = (P, key, s, o = {}) => { const f = V(Math.sin(s.yaw), 0, Math.cos(s.yaw)); P.stage.actor(key, s.pos.clone().addScaledVector(f, .3).add(V(0, 1.15, 0)), 2.15, G => cow(G, s, o.part), { foot: s.pos.clone().addScaledVector(f, .05), blobR: 1.15, ...o }); };
export const putQuad = (P, key, s, o) => put(P, key, s, lionQuad, 1, 2.2, 1.05, o);
export const putUp = (P, key, s, o) => put(P, key, s, lionUp, 1.35, 2.1, .62, o);
export const putSci = (P, key, s, o) => put(P, key, s, scientist, 1.15, 2.1, .45, o);
export const putImp = (P, key, s, o) => put(P, key, s, impala, 1.3, 1.9, .6, o);
export const putHen = (P, key, s, o) => P.stage.actor(key, s.pos.clone().add(V(0, .3 * (s.k || 1), 0)), .62 * (s.k || 1), G => chicken(G, s), { foot: s.pos, blobR: .28 * (s.k || 1), ...o });

// the cattle post wakes up: smoke, washing in the wind, hens, dust hanging in the low sun
const mod = (a, b) => ((a % b) + b) % b, HENS =[[-1.95, -1.5, 1], [1.75, -1.9, 2], [2.5, -4.6, 3], [-2.6, -5.6, 4], [2.35, .5, 5], [-3.3, -3.4, 6]];
export function life(P, t, cam) {
  P.wash.flat().forEach(o => { const f = o.userData.f; o.rotation.x = .16 * Math.sin(t * 2.3 + f) + .1 * Math.sin(t * 3.7 + f * 2) + .12; o.rotation.z = .05 * Math.sin(t * 1.9 + f); });
  P.beams.forEach((b, i) => { b.material.opacity = .17 + .05 * Math.sin(t * .9 + i * 2); });
  P.huts.forEach(([x, z, s], h) => { for (let i = 0; i < 5; i++) { const u = mod(t * .22 + i / 5 + h * .13, 1); P.stage.puff(V(x + .3 + u * 1.5 + Math.sin(u * 5 + h) * .15, (3.85 + u * 3.2) * s, z), .5 + u * 1.5, .5 * hump(0, 1, Math.pow(u, .7)), '#fff1e2', 'puff', u + i); } });
  HENS.forEach(([x, z, n], i) => {
    const T = t * .8 + n * 1.7, w = mod(T, 3), walk = w > 1.8 ? 1 : 0, leg = Math.floor(T / 3), k = leg + ss(1.8, 3, w), yaw = n * 1.3 + k * 1.9, p = V(x + Math.sin(k * 1.9 + n) * .35, 0, z + Math.cos(k * 1.9 + n) * .3); if (cam.position.distanceTo(p) < 1.6) return;
    putHen(P, 'hen' + i, { pos: p, yaw, peck: walk ? 0 : Math.pow(Math.max(0, Math.sin(w * 7)), .6), ph: t * 16, amp: walk, col: ['#fff6e6', '#d98a55', '#fff6e6', '#8f5a48'][i % 4], wing: ['#f0cfa4', '#a85f38', '#e8dcc8', '#6a3f38'][i % 4] });
    if (i === 1 || i === 4) for (let c = 0; c < 3; c++) { const q = p.clone().add(V(Math.sin(yaw + 2.6 + c * .5) * .4, .03 * Math.abs(Math.sin(t * 9 + c)), Math.cos(yaw + 2.6 + c * .5) * .4)); q.y = 0; putHen(P, 'chick' + i + c, { pos: q, yaw: yaw + Math.sin(t * 2 + c) * .5, k: .46, chick: 1, peck: Math.max(0, Math.sin(t * 8 + c * 2)), ph: t * 18, amp: walk, col: '#ffdf6a', wing: '#f0bf3c' }); }
  });
  for (let i = 0; i < 5; i++) P.stage.puff(V(-2.6 + i * 1.4 + Math.sin(t * .3 + i) * .4, .55 + .15 * Math.sin(t * .5 + i * 2), -5 - i % 3), 3.2, .13, '#ffdca0', 'soft');
}

// where painted pupils must point to follow somebody
export const stare = (s, target, k = 1) => { const p = cowPose(s), d = target.clone().sub(p.rump), z = Math.max(.4, -d.dot(p.F)); return [clamp(d.dot(p.R) / z * 1.5, -1, 1) * k, clamp(-d.y / z * 1.2, -.6, .6) * k]; };
// a point on a ball-shaped head, and the way it faces
export const ball = (C, R, d, az, el) => { const f = frame(d), n = f.d.clone().multiplyScalar(Math.cos(az) * Math.cos(el)).addScaledVector(f.r, -Math.sin(az) * Math.cos(el)).addScaledVector(f.u, Math.sin(el)); return { p: C.clone().addScaledVector(n, R), n }; };

export const dust = (P, p, t0, t, n = 5, size = .5, col = '#e8c4a0', seed = 1) => { const u = t - t0; if (u < 0 || u > .75) return; const r = rng(seed); for (let i = 0; i < n; i++) { const a = r() * 6.28, d = easeOut(0, .6, u) * (.25 + r() * .5); P.stage.puff(p.clone().add(V(Math.cos(a) * d, .08 + u * .35 * r(), Math.sin(a) * d * .7)), size * (.45 + r() * .5) * (.6 + u), .85 * (1 - ss(.25, .75, u)), col, 'puff', r() * 6); } };
export const splash = (P, p, t0, t, n, seed, sp = 2.2, cols = ['#fffdf4', '#ffb400', '#2b2233']) => { const u = t - t0; if (u < 0 || u > .7) return; const r = rng(seed); for (let i = 0; i < n; i++) { const a = r() * 6.28, v = sp * (.5 + r()), q = p.clone().add(V(Math.cos(a) * v * u, Math.sin(a) * v * u + u - 4.6 * u * u, (.4 + r()) * u * 1.3)); if (q.y > .05) P.stage.puff(q, .05 + r() * .08, 1 - ss(.5, .7, u), cols[i % 3], 'drop', Math.PI + a); } };
export const motes = (P, c, t, n, col, a = .5, R = 3) => { const r = rng(42); for (let i = 0; i < n; i++) { const x = (r() * 2 - 1) * R + Math.sin(t * .5 + i) * .3, y = r() * 2.6 + Math.sin(t * .7 + i * 2) * .2, z = (r() * 2 - 1) * R + Math.cos(t * .4 + i) * .3; P.stage.puff(V(c.x + x, y, c.z + z), .035 + r() * .05, a * (.4 + .6 * Math.abs(Math.sin(t * 1.3 + i))), col, 'soft'); } };

// a camera made of pieces; each piece is [ends at, rows, extra]. rows: t, eye xyz, target xyz, fov
export const rail = (...segs) => { const S = segs.map(([end, rows, mod]) => [end, track(rows), mod]); return (t, ref = t) => { const s = S.find(q => ref < q[0]) || S[S.length - 1], r = s[1](t); const c = { p: V(r[0], r[1], r[2]), q: V(r[3], r[4], r[5]), fov: r[6], roll: 0 }; if (s[2]) s[2](t, c); return c; }; };
export const dive = (c, b, dist, k) => { c.p.lerp(b.p.clone().addScaledVector(b.n, dist), k); c.q.lerp(b.p, k); };
// a plank gate swinging right past the lens: eases in, covers the picture for a moment, eases out
export const gate = (P, cam, t, t0, t1) => { const g = P.wipe; g.visible = t > t0 && t < t1; if (!g.visible) return; const u = lin(t0, t1, t), m = cam.matrixWorld; g.position.set(t < 11.05 ? lerp(.5, -.75, ss(t0, 11.03, t)) : lerp(-2.95, -4.3, ss(11.05, t1, t)), -1.35, -1.15).applyMatrix4(m); g.quaternion.setFromRotationMatrix(m); g.rotateY(lerp(.5, -.35, u)); };

// the clipboard
export function pad(G, h, page, t, face) {
  const f = frame(face); G.decal(h.clone().addScaledVector(f.d, .05).add(V(0, .16, 0)), f.r.clone().negate(), f.u, null, c => {
    c.lineWidth = .025; c.strokeStyle = INK; c.fillStyle = '#b5793f'; c.beginPath(); c.roundRect(-.23, -.3, .46, .6, .03); c.fill(); c.stroke(); c.fillStyle = '#fffdf0'; c.fillRect(-.195, -.23, .39, .49); c.fillStyle = '#9fb4c8'; c.fillRect(-.08, -.33, .16, .08); c.strokeRect(-.08, -.33, .16, .08);
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.scale(.002, .002);
    if (page === 'tally') {
      const n = Math.floor(lin(40.55, 41.4, t) * 15.01); c.strokeStyle = '#2b3a67'; c.lineWidth = 11;
      for (let i = 0; i < n; i++) { const r = i / 5 | 0, q = i % 5, y = -62 + r * 66; c.beginPath(); if (q < 4) { c.moveTo(-62 + q * 32, y - 24); c.lineTo(-59 + q * 32, y + 24); } else { c.moveTo(-78, y + 16); c.lineTo(52, y - 16); } c.stroke(); }
      if (t < 40.55) { c.lineWidth = 7; c.strokeStyle = 'rgba(43,58,103,.45)'; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(-70, -80 + i * 34); c.lineTo(20 + ((i * 53) % 50), -80 + i * 34); c.stroke(); } }
    }
    if (page === '15') { c.fillStyle = '#d63d33'; c.font = '900 170px "Arial Black",Arial'; c.fillText('15', 0, 14); }
    if (page === '0') { c.fillStyle = '#1b9c5a'; c.font = '900 235px "Arial Black",Arial'; c.fillText('0', 0, 16); }
  });
}
