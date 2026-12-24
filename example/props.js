// the lion's home-made mask, and the chickens
import { V, lerp } from './lib.js';
import { eye, ell, frame, INK, LC } from './rig.js';

// a cow, by a lion with scissors and a felt pen. metres, y down. sl: 0 on his face .. 1 slipped down
export function maskDraw(c, s, sl) {
  const poly = (p, dx = 0, dy = 0) => { c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x + dx, y + dy) : c.moveTo(x + dx, y + dy)); c.closePath(); }, card = '#c9975c', edge = '#8f6236', L = .026; c.lineJoin = 'round'; c.strokeStyle = INK; c.lineWidth = L;
  const piece = (p, col = card) => { poly(p, .022, .042); c.fillStyle = edge; c.fill(); c.lineWidth = L; c.stroke(); c.fill(); poly(p); c.fillStyle = col; c.fill(); c.lineWidth = L * .45; c.stroke(); };
  for (const q of [-1, 1]) {
    piece([[q * .3, -.27], [q * .5, -.36], [q * .66, -.24], [q * .62, -.1], [q * .4, -.1]]); poly([[q * .4, -.24], [q * .52, -.29], [q * .59, -.2], [q * .44, -.16]]); c.fillStyle = '#ff9fae'; c.fill();
    piece([[q * .12, -.36], [q * .16, -.64], [q * .3, -.36]], '#fff3c4');
  }
  const face = [[-.37, -.34], [-.12, -.43], [.27, -.4], [.41, -.17], [.38, .2], [.23, .44], [-.17, .47], [-.36, .27], [-.42, -.08]]; piece(face); c.save(); poly(face); c.clip();
  c.strokeStyle = 'rgba(110,68,30,.4)'; c.lineWidth = .01; for (let i = -9; i < 10; i++) { c.beginPath(); c.moveTo(i * .05, -.5); c.lineTo(i * .05 + .015, .5); c.stroke(); }
  // white paint that did not reach the edge, and felt-pen patches
  poly([[-.29, -.27], [-.05, -.35], [.2, -.32], [.32, -.12], [.29, .16], [.14, .33], [-.14, .34], [-.29, .18], [-.33, -.05]]); c.fillStyle = '#fdf5e6'; c.fill();
  c.strokeStyle = '#2b2233'; c.lineWidth = .03; for (const [x, y, w, n] of [[.07, -.29, .23, 9], [-.36, .07, .15, 6]]) { c.beginPath(); for (let i = 0; i < n; i++) { c.moveTo(x + .02 * Math.sin(i * 4), y + i * .028); c.lineTo(x + w + .03 * Math.sin(i * 7), y + i * .028 - .03); } c.stroke(); }
  c.restore();
  // holes, with his own eyes behind them
  const hole = [[-.115, -.03], [-.05, -.12], [.06, -.11], [.12, 0], [.05, .11], [-.07, .1]];
  for (const q of [-1, 1]) { c.save(); c.translate(q * .155, -.06); poly(hole); c.fillStyle = sl > .3 ? '#5e1d2b' : LC.fur; c.fill(); c.save(); c.clip(); if (sl < .3) eye(c, .1, { white: '#fff', look: s.elook || [0, 0], pupil: .36, lid: s.lid || 0, lidCol: LC.fur }); c.restore(); poly(hole); c.strokeStyle = INK; c.lineWidth = L; c.stroke(); c.restore(); }
  // paper nose, taped on
  c.save(); c.translate(.01, .25); c.rotate(-.07); ell(c, 0, 0, .27, .17); c.fillStyle = '#ff9fae'; c.fill(); c.lineWidth = L; c.stroke(); c.fillStyle = INK; for (const q of [-1, 1]) { ell(c, q * .1, -.05, .028, .04); c.fill(); }
  c.lineWidth = .02; c.beginPath(); c.moveTo(-.14, .05); c.quadraticCurveTo(0, .13, .15, .04); c.stroke();
  for (const [x, y, a] of [[-.25, -.05, -.7], [.25, -.04, .7]]) { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = 'rgba(255,250,205,.88)'; c.strokeStyle = 'rgba(120,95,50,.7)'; c.lineWidth = .008; c.beginPath(); c.rect(-.09, -.035, .18, .07); c.fill(); c.stroke(); c.restore(); } c.restore();
  // staples for the band
  c.strokeStyle = '#e9eef6'; c.lineWidth = .02; for (const q of [-1, 1]) { c.beginPath(); c.moveTo(q * .345, 0); c.lineTo(q * .39, .06); c.stroke(); }
}

export function chicken(G, s) {
  const F = V(Math.sin(s.yaw), 0, Math.cos(s.yaw)), UP = V(0, 1, 0), R = F.clone().cross(UP), k = s.k || 1, g = s.peck || 0, L = (r, u, f) => s.pos.clone().addScaledVector(R, r * k).addScaledVector(UP, u * k).addScaledVector(F, f * k), C = s.col || '#fff6e6', D = s.wing || '#f0cfa4', hd = L(0, lerp(.52, .1, g), lerp(.2, .36, g)), hf = F.clone().addScaledVector(UP, -g).normalize();
  for (const q of [-1, 1]) { const o = Math.sin((s.ph || 0) + q * 1.57) * .07 * (s.amp || 0); G.limb([L(q * .06, .16, 0), L(q * .06, .02, o)], .022 * k, '#f39a2e'); G.limb([L(q * .06, .02, o), L(q * .06, .02, o + .07)], .022 * k, '#f39a2e'); }
  if (!s.chick) for (const q of [-.07, 0, .07]) G.limb([L(q, .3, -.16), L(q * 1.5, .5, -.3)], .07 * k, D);
  G.body([{ list: [[L(0, .28, -.1), .14 * k], [L(0, .27, .06), .16 * k]] }, { pts: [L(0, .32, .08), L(0, lerp(.42, .3, g), .2), hd], r: [.13 * k, .085 * k] }], C);
  for (const q of [-1, 1]) if (R.clone().multiplyScalar(q).dot(G.P.toCam(s.pos)) > -.2) G.hull([[L(q * .13, .3, .02), .07 * k], [L(q * .14, .28, -.13), .04 * k]], D, { shade: 0 });
  if (!s.chick) G.blob([[-.04, .1], [.02, .12], [.07, .09]].map(([f, u]) => [hd.clone().addScaledVector(F, f * k).addScaledVector(UP, u * k), .038 * k]), '#e8443c', { shade: 0 });
  G.hull([[hd, .095 * k]], C); G.hull([[hd.clone().addScaledVector(hf, .09 * k), .035 * k], [hd.clone().addScaledVector(hf, .16 * k), .01 * k]], '#f39a2e', { shade: 0 });
  const fr = frame(hf); for (const q of [-1, 1]) G.onBall(hd, .095 * k, fr, q * .9, .2, c => { ell(c, 0, 0, .022 * k, .026 * k); c.fillStyle = INK; c.fill(); }, .05);
}
