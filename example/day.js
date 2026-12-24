// the cattle post: stamping (start), envy and the queue (end)
import { V, clamp, lerp, lin, ss, back, spring, hump, track } from './lib.js';
import { cowPose, eyeSpot } from './rig.js';
import { placeA } from './sets.js';
import { talk, dirTo, between, blink, putCow, putUp, putSci, splash, motes, rail, gate, life } from './kit.js';

export const END = 50.28, A = placeA();
const HERO = V(.2, 0, 0), SCI = V(-.85, 0, 1.85), SX = -1.56, nL = V(-Math.sin(.42), 0, Math.cos(.42)), nR = V(Math.sin(.42), 0, Math.cos(.42)), eL = eyeSpot({ pos: HERO, yaw: Math.PI }, -1), eR = eyeSpot({ pos: HERO, yaw: Math.PI }, 1);
// T1: the first eye (right), just before the loop point. T2: the second eye (left), on "stamping"
const hL = eL.clone().addScaledVector(nL, .11), hR = eR.clone().addScaledVector(nR, .11), T1 = -.7, U1 = -.42, T2 = 1.47, U2 = 1.76, FL = Math.PI + .1;
// t, xyz, turn, tilt
const stampRail = track([[-1.7, -.5, .92, 2.4, .9, .2], [-1.4, -.3, 1.15, 2.5, .4, 0], [-1.0, .3, 1.5, 2.45, .3, -.3], [T1, hR.x, hR.y, hR.z, .42, 0], [U1, hR.x, hR.y, hR.z, .42, 0], [-.2, .1, 1.12, 1.55, .1, .1], [0, -.12, 1.08, 1.62, -.1, .05],
  [.32, -.03, 1.22, 1.64, -.15, -.05], [.72, -.24, 1.5, 2.1, -.25, -.2], [1.12, -.3, 1.62, 2.55, -.3, -.38], [T2, hL.x, hL.y, hL.z, -.42, 0], [U2, hL.x, hL.y, hL.z, -.42, 0], [2.02, -.55, .95, 2.0, -.2, .2], [2.6, -.62, .72, 2.25, .5, .3], [3.8, -.5, .72, 2.3, .6, .3],
  [8.5, -.5, .72, 2.3, .6, .3], [9.12, SX, 1.72, 2.36, FL, .1], [10.15, SX, 1.74, 2.36, FL, .1], [10.4, SX - .03, 1.84, 2.36, FL, .1], [11.5, SX - .03, 1.84, 2.36, FL, .1]]);

// the stamping crew. t may run below zero: that is the end of the film, which flows into its start
function crew(P, t) {
  const st = P.stamp, [sx, sy, sz, ry, rx] = stampRail(t); st.position.set(sx, sy, sz); st.rotation.set(rx, ry, 0, 'YXZ');
  const sq = Math.max(hump(T1 - .03, T1 + .2, t), hump(T2 - .03, T2 + .2, t)); st.scale.set(1 + sq * .1, 1 + sq * .1, 1 - sq * .35);
  const handle = V(0, 0, .28).applyQuaternion(st.quaternion).add(st.position), show = ss(8.8, 9.15, t), work = 1 - show;
  const h1 = spring(T1, t, 24, 6), h2 = spring(T2, t, 24, 6), l1 = spring(U1, t, 27, 3.6), l2 = spring(U2, t, 27, 2.8), late = spring(9.2, t, 25, 5) * .3;
  const say = talk(0, t), look = ss(5.95, 6.6, t), nof = hump(7.5, 8.05, t), nog = hump(8.35, 9.0, t), over = ss(7.3, 8, t);
  const cs = {
    pos: HERO, yaw: Math.PI, eyes: [t >= T2 ? 1 : 0, t >= T1 ? 1 : 0], j: [l2 * 1.1 + late + spring(10.42, t, 25, 4) * .8, l1 * 1.1 + h2 * .5 + l2 * .5 + late + spring(10.46, t, 25, 4) * .8], look: [Math.sin(t * 5) * .12 * ss(3.2, 3.5, t), 0], wet: t < 0 ? .1 : ss(-.4, 3.5, t) * .9 + .05,
    shove: h1 * .1 + h2 * .1, hip: h2 * .05, tail: Math.sin(t * 3.4) * .2 * ss(1.9, 2.3, t) + .35 * (h1 + h2), back: look, mood: -.35, earFlick: hump(5.05, 5.35, t) + hump(6.9, 7.1, t) - .4 * look,
    chew: Math.sin(t * 9) * (say || t > 6.2 ? 0 : 1), straw: t < 6.1, mouth: say || 'X', lid: Math.min(.95, .46 + .06 * Math.sin(t) + (blink(t, .4) && !say ? .5 : 0)), elook: [lerp(.1, .55 * Math.cos(t * 1.1), look * (t < 7 ? 0 : .5)) + nof * .7 - nog * .8, .1], brows: [[-.12, -.1], [.18 * look, .75 * look + .2 * nof + .25 * nog]], roll: look * (.12 + .1 * nof - .16 * nog),
  };
  if (look >= 1) cs.aim = dirTo(cowPose(cs).head, V(lerp(2.9, 1.5, over), 1.6, lerp(.15, 3.6, over))); else if (t > 4.4 && t < 7) { const a = lerp(Math.PI, .85, Math.max(look, .42 * ss(4.5, 5.2, t))); // her head is already half round when we get there
 cs.aim = V(Math.sin(a), -.08, Math.cos(a)); }
  if (t < 3.6 && t > -1.6) putCow(P, 'hero', cs, { depth: p => p.p(V(.2, 1.25, .92)).d }); else if (between(t, 7.7, 9.1)) { putCow(P, 'heroH', cs, { part: 'head', shadow: false, blob: false }); putCow(P, 'hero', cs, { part: 'body' }); } else putCow(P, 'hero', cs);
  splash(P, eR.clone().add(V(0, 0, .15)), T1, t, 22, 5); splash(P, eL.clone().add(V(0, 0, .15)), T2, t, 24, 6);
  for (const [T, e] of [[T1, eR], [T2, eL]]) { const u = lin(T - .01, T + .2, t); if (u > 0 && u < 1) P.stage.puff(e.clone().add(V(0, 0, .02)), 1.2 + u * .8, 1 - ss(.7, 1, u), '#fff27a', 'star', u * .3); }
  // scientist
  const nope = talk(1, t), just = talk(2, t), grin = t > 8.9, strain = t < 2.3, proud = t >= 2.3 && !grin, reach = clamp((sx + .3) * .32, 0, .35) * work, pt = ss(10.2, 10.42, t);
  const s = {
    pos: SCI, yaw: lerp(1.15, .3, show), lean: [reach * .35 + show * Math.sin(t * 6) * .02, reach * .9], squat: .03 + Math.max(h1, h2, 0) * .04, handR: handle, handL: show > .5 ? [-.5, lerp(.95, 1.02, pt) + .05 * Math.sin(t * 16) * pt, .28] : [-.36, .98 + (strain ? .06 * Math.sin(t * 7) : 0) + .35 * hump(2.3, 4.2, t), .12],
    aim: V(.62, -.12, .8).lerp(V(.22, .02, 1), show), roll: show * Math.sin(t * 7) * .05 + (strain ? .06 * Math.sin(t * 3 + .2) : 0), mouth: nope || just || (grin || proud ? 'grin' : 'X'), tongue: strain, mood: .5, mw: grin || proud ? .17 : .12, brow: strain ? -.35 : .15, browY: strain ? -.5 : .5 + .5 * pt + .6 * hump(9.2, 9.45, t),
    lid: strain ? .25 : 0, low: grin && !nope && !just ? .22 : 0, elook: strain ? [.65, .15] : grin ? [.15, .1] : [.6, .1], noseDot: 1, splat: 1, armsFront: true,
  };
  putSci(P, 'sci', s);
  if (t > 8.9) for (let i = 0; i < 7; i++) { const u = (t * 1.5 + i * .37) % 1, x = SX + ((i * .37) % 1 - .5) * .46; P.stage.puff(V(x, 1.42 - u * u * 1.42, 2.5), .055 + .03 * (i % 2), 1 - ss(.85, 1, u), i % 3 ? '#fffdf4' : '#2b2233', 'drop'); }
}

const kick = (t, c) => { const k = (spring(T1, t, 60, 9) + spring(T2, t, 60, 9)) * .05; c.p.y += k; c.q.y -= k; c.roll += k * .25; };
// the first picture: one finished eye, big. the film ends on exactly the same one
const EYE = [.4, 1.36, 2.88, .37, 1.27, 1, 45], WORK = [-.08, 1.6, 5.75, -.2, 1.32, 1.2, 45];
export const seqA1 = {
  place: A, cams: [rail([99, [
    [0, ...EYE], [.3, ...EYE], [1.12, ...WORK], [1.8, ...WORK], [2.4, .2, 1.4, 4.5, .2, 1.26, 1, 45], [4.15, .2, 1.4, 4.5, .2, 1.26, 1, 45], [4.75, 2.7, 1.6, 3.0, .45, 1.38, .15, 45], [5.4, 3.65, 1.74, -.15, 1.0, 1.55, -.66, 43], [5.95, 3.65, 1.74, -.15, 1.0, 1.55, -.66, 43], [6.6, 3.65, 1.74, -.15, 1.0, 1.55, -.4, 43], [7.26, 3.65, 1.74, -.15, 1.0, 1.55, -.4, 43], [7.94, 1.72, 1.73, 3.95, .79, 1.55, .1, 43], [8.74, 1.72, 1.73, 3.95, .79, 1.55, .1, 43],
    [9.26, .36, 1.63, 5.15, -1.1, 1.42, 1.9, 43], [9.98, .36, 1.63, 5.15, -1.1, 1.42, 1.9, 43], [10.42, .1, 1.63, 6.3, -.33, 1.34, 1.4, 44], [11.4, .1, 1.63, 6.3, -.33, 1.34, 1.4, 44]], (t, c) => kick(t, c)])],
  update(t, cam) {
    A.setLight('morning'); A.look(V(.2, 0, 0)); crew(A, t); life(A, t, cam); gate(A, cam, t, 10.72, 11.5); motes(A, V(0, 0, 1.5), t, 24, '#ffe2a0', .75);
    const d = v => cam.position.distanceTo(v), near = ss(8.9, 9.1, t); return { focus: lerp(lerp(d(V(-.1, 1.3, 1.1)), d(V(1.2, 1.72, -.4)), ss(4.6, 5.4, t)), d(V(-1, 1.5, 1.9)), near), ap: lerp(26, 62, ss(6.6, 8, t) * (1 - near)) };
  },
};

const QUEUE = ['grey', 'cream', 'brown', 'lion', 'black', 'cream', 'grey', 'brown'].map((coat, k) => ({ z: [-3.9, -6.3, -8.7, -13.2, -16, -18.7, -21.4, -24.1][k], coat })), LQ = V(.28, 0, QUEUE[3].z + .5);
const LION = [1.5, 1.6, -8.75, .3, 1.4, -13, 44];
export const seqA2 = {
  place: A, loop: true, cams: [
    rail([99, [[44.5, 15.05, 2.15, 5.0, 14.15, 1.55, -2.1, 45], [46.6, 15.05, 2.15, 5.0, 14.15, 1.55, -2.1, 45]]]),
    // the whole queue from above, then down along it until somebody in it looks odd
    rail([99, [[46.1, 4.3, 4.9, -1.2, .1, .8, -12.5, 50], [46.62, 4.3, 4.9, -1.2, .1, .8, -12.5, 50], [47.68, ...LION], [49.6, ...LION]]]),
    rail([99, [[49, ...WORK], [49.5, ...WORK], [49.98, ...EYE], [END + 1, ...EYE]], (t, c) => kick(t - END, c)])],
  update(t, cam, view) {
    const tl = t - END; A.setLight('morning'); A.look(view === 0 ? V(14, 0, 0) : V(.2, 0, view === 2 ? 0 : clamp(cam.position.z - 5, -18, 0))); A.wipe.visible = false; crew(A, tl); life(A, tl, cam);
    if (view === 0) { // three plain cows see what they are missing
      const n = 45.8, hx = lerp(14.75, 11.85, lin(44.6, 46.3, t));
      putCow(A, 'heroW', { pos: V(hx, 0, .55 - (14.6 - hx) * .1), yaw: Math.PI + .72, eyes: [1, 1], wet: .3, j: [Math.sin(t * 14) * .13, Math.sin(t * 14 + .6) * .13], ph: t * 7.5, amp: 1, tail: Math.sin(t * 6) * .5, lid: .5, look: [.25, -.1] });
      [[12.95, 'cream', 0], [14.15, 'grey', .05], [15.35, 'black', .1]].forEach(([x, coat, d], i) => {
        const k = back(n + d, n + d + .2, t, 3), q = clamp(k), side = clamp((hx + .5 - x) * .5, -.7, .7);
        putCow(A, 'env' + i, { pos: V(x, 0, -2.75 - (i % 2) * .2), yaw: 0, coat, graze: lerp(.12, -.06, k), chew: Math.sin(t * 9 + i * 2) * (1 - q), mouth: k > .3 ? 'gasp' : 'X', lid: lerp(.5, 0, q), brows: [[.25 * k, .9 * k], [.25 * k, .9 * k]], elook: [side, .25], aim: V(side * .45, -.22, 1), earFlick: k * 1.2, tail: Math.sin(t * 4 + i), dy: k * .1 * Math.abs(Math.sin((t - n) * 16)) * (1 - ss(n + .3, n + .6, t)) });
        if (t > n + d) A.stage.puff(V(x + .34, 2.72 + (i % 2) * .05, -1.5), .55 * back(n + d, n + d + .16, t), 1 - ss(46.35, 46.5, t), '#ffffff', 'bang');
      });
    } else if (t < 49.97) QUEUE.forEach((q, k) => {
      if (cam.position.z < q.z - 2.5) return; const e = t * 9 + k * 1.7;
      if (q.coat === 'lion') {
        // the mask slides off his face. everybody can see who he is. he pushes it back up
        const wave = between(t, 47.75, 48.3) ? 1 : 0, slip = back(48.36, 48.52, t, 1.4) * (1 - ss(48.9, 49.04, t)), oops = between(t, 48.4, 48.97), push = ss(48.72, 48.88, t), my = lerp(1.12, 1.68, ss(48.9, 49.04, t)), calm = oops ? 0 : 1;
        if (oops) for (let i = 0; i < 2; i++) { const u = ((t - 48.4) * 1.9 + i * .5) % 1; A.stage.puff(LQ.clone().add(V(i ? .55 : -.5, 2.42 - u * .35, .4)), .19, hump(0, 1, u), '#fff', 'drip'); }
        return putUp(A, 'liarQ', { pos: LQ, yaw: .22, aim: V(.3, 0, 1), mask: 1, slip, maskRot: .13 + .03 * Math.sin(t * 5), elook: [clamp(Math.sin((t - 47.9) * (oops ? 13 : 7)) * 2, -1, 1) * .8, .05], lid: blink(t, 1.05) && calm ? .95 : 0, pupil: oops ? .24 : .42, eyeR: oops ? 1.12 : 1, mouth: 'wave', brow: .45, browY: .7, tail: Math.sin(t * 5), roll: Math.sin(t * 4) * .05 * calm, fluff: 1.05, lean: [Math.sin(t * 4) * .04 * calm + (oops ? Math.sin(t * 60) * .006 : 0), 0], armsOver: push > .05, armsFront: true,
          handR: [lerp(.5, .33, push), lerp(1.0 + .06 * Math.sin(t * 9) * calm, my, push), lerp(.24, .62, push)], handL: wave ? [-.86 + Math.sin(t * 17) * .13, 1.66, .25] : [lerp(-.3, -.33, push), lerp(1.0, my, push), lerp(.3, .62, push)], liftL: Math.max(0, Math.sin(t * 9)) * .05 * calm });
      }
      const s = { pos: V(.2 + Math.sin(k * 2.1) * .07, 0, q.z), yaw: Math.PI, coat: q.coat, hip: Math.sin(e) * .09, dy: Math.abs(Math.sin(e)) * .06, tail: Math.sin(e) * .55, tailUp: .15, aim: V(0, 0, -1), mood: .5 };
      if ((k === 1 && view === 1) || k === 4 || k === 6) Object.assign(s, { back: .9, aim: V(.45, -.02, 1), lid: .12, mouth: 'grin', brows: [[.2, .6], [.2, .6]], elook: [Math.sin(t * 5) * .4, 0] });
      putCow(A, 'q' + k, s);
    });
    motes(A, view === 2 ? V(0, 0, 1.5) : V(cam.position.x - 1, 0, cam.position.z - 3.5), tl, 24, '#ffe2a0', .75);
    const d = v => cam.position.distanceTo(v); return { focus: view === 0 ? d(V(14, 1.6, -1.8)) : view === 2 ? d(V(-.1, 1.3, 1.1)) : lerp(9, d(V(LQ.x, 1.6, LQ.z)), ss(46.9, 47.5, t)), ap: 26 };
  },
};
