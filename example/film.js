// the reel: joins the views and draws the exact frame for any second
import { THREE, V, W, H, clamp, ss } from './lib.js';
import { uT, drift } from './sets.js';
import { Post } from './post.js';
import { seqA1, seqA2, END } from './day.js';
import { seqB, seqE, seqF } from './hunt.js';
import { seqC, seqD } from './memory.js';

const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); renderer.setSize(W, H); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NoToneMapping; document.body.appendChild(renderer.domElement);
const post = new Post(renderer);

// sequence, which of its cameras, middle of the join, length of the melt (0 = joined by passing through something)
const REEL = [[seqA1, 0, 0, 0], [seqB, 0, 11.04, 0], [seqB, 1, 14.18, .32], [seqB, 2, 15.52, .3], [seqB, 3, 17.42, .32], [seqB, 4, 21.09, 0], [seqB, 5, 23.17, .3],
  [seqC, 0, 26.52, .32], [seqC, 1, 28.17, .24], [seqC, 2, 31.42, .3], [seqE, 0, 32.52, .32], [seqF, 0, 36.14, .32], [seqD, 0, 38.42, .32], [seqD, 1, 42.2, .3], [seqD, 2, 44.1, .28], [seqA2, 0, 44.88, .32], [seqA2, 1, 46.36, .32], [seqA2, 2, 49.25, .32]];
const cam = new THREE.PerspectiveCamera(45, W / H, .1, 520), pcam = cam.clone();
function aim(c, k) { c.position.copy(k.p); c.up.set(Math.sin(k.roll || 0), Math.cos(k.roll || 0), 0); c.fov = k.fov; c.updateProjectionMatrix(); c.projectionMatrix.elements[9] -= .15; c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); c.lookAt(k.q); c.updateMatrixWorld(true); }
function shoot(slot, [seq, view], t) {
  // the last sequence runs on the clock of the first one, so wind, hens and smoke do not jump when the film loops
  uT.value = seq.loop ? t - END : t; aim(cam, seq.cams[view](t)); cam.userData.back = cam.getWorldDirection(V(0, 0, 0)).z > 0; aim(pcam, seq.cams[view](t - 1 / 60, t)); const vp = new THREE.Matrix4().multiplyMatrices(pcam.projectionMatrix, pcam.matrixWorldInverse);
  const P = seq.place; P.sky.position.copy(cam.position); drift(P, uT.value); P.stage.begin(cam); const o = seq.update(t, cam, view); post.shot(slot, P.scene, cam, vp, o); return o;
}
window.DURATION = END; window.REEL = REEL;
window.renderAt = async t => {
  t = clamp(t, 0, END); let i = 0; while (i < REEL.length - 1 && t >= REEL[i + 1][2]) i++;
  const j = REEL[i + 1] && REEL[i + 1][3] && t > REEL[i + 1][2] - REEL[i + 1][3] / 2 ? i + 1 : REEL[i][3] && t < REEL[i][2] + REEL[i][3] / 2 ? i : 0; // the melt we are in, if any
  if (j) { const [, , m, l] = REEL[j], p = shoot(0, REEL[j - 1], t), n = shoot(1, REEL[j], t); post.finish(ss(m - l / 2, m + l / 2, t), p, n); }
  else post.finish(0, shoot(0, REEL[i], t));
  renderer.getContext().finish();
};
