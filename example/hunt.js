// the grassland: noon hunt, and the idea at dusk
import { V, clamp, lerp, lin, ss, easeOut, back, spring, hump, rng } from './lib.js';
import { cowPose, eyeSpot, frame, eye, lionHead, LC } from './rig.js';
import { placeB, uRustle, BUSH } from './sets.js';
import { talk, dirTo, between, putCow, putQuad, putUp, stare, ball, dust, motes, rail, dive, gate } from './kit.js';

const B = placeB();
const CZ = -6.4, LX = -.95, DUST = '#f0dcb8', walkZ = t => lerp(.6, CZ, lin(10.9, 14.6, t));
const lionStart = (t, v) => v === 3 ? V(-1.5, .08, -3.1) : V(LX, 0, lerp(.35, -1.1, ss(14.1, 15.5, t)));
const lionStep = t => [22.3, 22.55, 22.8].reduce((k, a) => k + ss(a, a + .2, t) / 3, 0);
const headUp = t => V(lerp(LX, -2.1, lionStep(t)), 1.72, -1.3);
const lionEye = ball(V(LX, 1.78, -1.38), .375, V(0, 0, -1), .4, .22);
const pupil = { p: eyeSpot({ pos: V(.1, 0, CZ), yaw: Math.PI }, 1).add(V(0, -.02, .02)), n: V(.3, 0, 1).normalize() };
const moveBush = (x, y, z) => { B.bush.position.set(x, y, z); B.bush.userData.core.position.set(x, y, z); };
const BUSHCAM = [-1.5, 1.25, 6.2, -1.92, 1.3, 2.6, 45], WIG = [-.2, 1.62, 3.35, -.84, .97, -1.6, 47], MUNCH = [-.85, .8, -11.5, -.46, .84, -7.8, 46], STARE = [.1, 1.35, -1.95, .1, 1.2, -5.4, 45], CAUGHT = [-1.42, 1.6, -6.2, -1.5, 1.32, -1.3, 46], OHCOME = [-2.95, 1.66, 3.4, -1.68, 1.5, -1.8, 45];

export const seqB = {
  place: B, cams: [
    // she strolls, the camera strolls after her, then the bush catches its eye
    rail([99, [[10.8, .75, .9, 4.6, .14, 1.0, .6, 46], [11.1, .75, .9, 4.6, .14, 1.0, .6, 46], [12.05, .6, .68, 3.1, .12, 1.1, -1.8, 46], [12.25, .6, .68, 3.1, .12, 1.1, -1.8, 46], [12.98, ...BUSHCAM], [14.6, ...BUSHCAM]]]),
    // it backs away from him as he creeps
    rail([99, [[14.0, -.4, .92, -4.5, -.93, .72, -.7, 45], [15.4, -.55, .95, -5.4, -.95, .7, -1.9, 45], [15.8, -.55, .95, -5.4, -.95, .7, -1.9, 45]]]),
    rail([99, [[15.2, ...WIG], [17.8, ...WIG]]]),
    // her sleepy face, then along her whole body to the other face, and into its eye
    rail([99, [[17.1, ...MUNCH], [18.84, ...MUNCH], [19.24, -2.75, 1.05, -9.3, -.05, 1.0, -6.8, 46], [19.62, -2.75, 1.3, -4.6, .08, 1.15, -6, 46], [20.02, ...STARE], [21.3, ...STARE]], (t, c) => dive(c, pupil, lerp(1.7, .17, lin(20.55, 21.03, t)), Math.pow(ss(20.48, 20.99, t), 1.25))]),
    rail([99, [[21.0, ...CAUGHT], [23.6, ...CAUGHT]], (t, c) => dive(c, lionEye, lerp(.16, 1.6, lin(21.1, 21.5, t)), 1 - ss(21.14, 21.56, t))]),
    rail([99, [[22.9, ...OHCOME], [25.62, ...OHCOME], [26.1, -3.1, 2.7, 4.9, -2.55, 1.15, -2.3, 46], [26.75, -3.3, 4.6, 6.6, -3.9, .8, -3.2, 47]]])],
  update(t, cam, view) {
    B.setLight('noon', 'evening', ss(25.65, 26.6, t)); B.cone.visible = false; B.look(view < 2 ? V(-.8, 0, -.5) : view === 3 ? V(0, 0, -6) : V(-.6, 0, -3)); const d = v => cam.position.distanceTo(v);
    if (view === 5) moveBush(-4.9, .95, -7.5); else if (view > 1) moveBush(-3.5, .95, 2.2); else moveBush(...BUSH); uRustle.value = hump(12.95, 13.35, t) * .7 + hump(13.35, 14.4, t) * .8;
    // the cow
    const w = 1 - ss(14.4, 14.7, t), g = ss(14.3, 14.8, t), bur = back(26.0, 26.12, t) * (1 - ss(26.3, 26.5, t)), pos = V(.1, 0, view === 5 ? -5.0 : walkZ(t));
    const cs = { pos, yaw: Math.PI, eyes: [1, 1], wet: .35, ph: t * 7.2, amp: w, graze: g, tail: Math.sin(t * (w > .5 ? 7.2 : 3.6)) * (w > .5 ? .75 : .42), j: [Math.sin(t * 14.4) * .15 * w, Math.sin(t * 14.4 + .5) * .15 * w], lid: 1, mood: .55, chew: Math.sin(t * 11), straw: t > 17 && t < 20, jaw: .5 + .5 * Math.sin(t * 11), brows: [[.12, .35], [.12, .35]], earFlick: hump(18.3, 18.5, t) + hump(18.62, 18.8, t), rumpUp: bur * .05 };
    if (g > .9) cs.aim = V(-.32, -.32, -1);
    cs.look = t < 19.4 ? stare(cs, V(0, 1.6, 4), .4) : view < 4 ? stare(cs, cam.position, 1 - ss(20.45, 20.8, t)) : t < 25.6 ? stare(cs, headUp(t)) : stare(cs, V(lerp(-2, -5, ss(25.6, 26.6, t)), 1.2, -1.6));
    putCow(B, 'cow', cs); if (w > .3) for (let i = 0; i < 12; i++) { const T = 11 + i * .29; dust(B, V(.1 + (i % 2 ? .25 : -.25), 0, walkZ(T) + .7), T, t, 3, .32, DUST, i); }
    if (bur > 0) B.stage.puff(V(.1 + .35 * ss(26, 26.5, t), 1.2 + ss(26, 26.5, t) * .7, -6.8), .5 * bur + .3, .9 * bur, '#d9ff9e', 'puff');
    gate(B, cam, t, 10.72, 11.5);
    // eyes in the leaves, then far too much mane
    if (view === 0 && t > 13.08) {
      const pop = back(13.56, 13.8, t, 2.4), open = back(13.08, 13.2, t), hp = V(-1.92, lerp(1.0, 1.32, pop), lerp(2.05, 2.62, pop)), to = dirTo(hp, cam.position);
      if (t < 13.6) B.stage.actor('peek', hp, .8, G => { const f = frame(to); for (const q of [-1, 1]) G.onBall(hp, .36, f, q * .42, .15, x => eye(x, .13, { lid: 1 - open + (between(t, 13.36, 13.42) ? .9 : 0), white: '#ffe14d', pupil: .3, look: [Math.sin(t * 30) * .5, 0], lidCol: '#17351f' })); }, { shadow: false, blob: false, lit: 1.25, depth: p => p.p(V(-1.92, 1, 2.62)).d });
      else B.stage.actor('pop', hp, 1.4, G => {
        lionHead(G, hp, to, { mouth: 'grin', brow: -.3, browY: .3 + .4 * hump(13.85, 14.1, t), lid: .1, low: .15, elook: [.25, 0], fluff: .5 + pop * .62, mj: t, roll: Math.sin(t * 9) * .07 });
        for (const q of [-1, 1]) { const h = hp.clone().add(V(q * .42, -.42 + .04 * Math.sin(t * 16 + q), .3)); G.hull([[h, .14], [h.clone().add(V(0, .06, .03)), .13]], LC.paw); }
      }, { shadow: false, blob: false, depth: p => p.p(V(hp.x, 1.2, hp.z + .1)).d });
      const r = rng(7); for (let i = 0; i < 22; i++) { const u = t - 13.57 - r() * .1, a = r() * 6.28, v = 1.2 + r() * 1.6, z = r(); if (u > 0) B.stage.puff(V(hp.x + Math.cos(a) * v * u, 1.35 + Math.sin(a) * v * u + .5 * u - 1.6 * u * u, 2.7 + z * u), .13, 1 - ss(.45, .7, u), ['#7d9160', '#a9b27c', '#4f6b46'][i % 3], 'drop', a + u * 9); }
    }
    // creeping, wiggling, crouching
    if (view > 0 && view < 4 && t < 19.45) {
      const cr = 1 - ss(15.4, 15.6, t), wg = ss(15.62, 15.75, t) * (1 - ss(17.0, 17.2, t)) + .35 * ss(18.2, 18.4, t) * (1 - ss(18.9, 19.1, t)), wt = (t - 15.62) * 25, tight = ss(16.75, 17.05, t);
      putQuad(B, 'lionQ', { pos: lionStart(t, view), yaw: Math.PI, crouch: lerp(1, 1.12, tight), ph: t * 9, amp: cr, wig: Math.sin(wt) * wg, rumpUp: ss(15.5, 15.8, t) * .42 + tight * .06, tail: Math.sin(wt + 1) * (.35 + wg * .5), bib: 1, aim: view === 1 ? V(.28 + .12 * Math.sin(t * 4), .02, -1) : V(.05, .08, -1), mouth: 'grin', brow: -.42, browY: -.15 + .35 * hump(14.6, 14.95, t), lid: .22, low: .15, elook: [Math.sin(t * 5) * .3 - .1, .05], hy: Math.sin(t * 9) * .03 * cr - tight * .06, hz: tight * -.12 });
      for (let i = 0; i < 5; i++) dust(B, lionStart(14.4 + i * .26).add(V(i % 2 ? .4 : -.4, 0, -.4)), 14.4 + i * .26, t, 3, .28, DUST, i + 30);
      for (let i = 0; i < 7; i++) dust(B, lionStart(16).add(V(i % 2 ? .4 : -.4, 0, .75)), 15.75 + i * .18, t, 3, .34, DUST, i + 50);
    }
    // caught
    if (view > 3) {
      const st = lionStep(t), turn = ss(23.15, 23.45, t), say = talk(3, t), up = back(24.02, 24.2, t, 2.2) * (1 - ss(24.95, 25.15, t)), rip = ss(25.12, 25.32, t), go = ss(25.5, 25.72, t), wk = Math.max(0, t - 25.55), x = lerp(LX, -2.1, st) - wk * 1.9, z = -1.3 - wk * 1.1, tip = between(t, 22.25, 23.05) ? 1 : 0, ph = tip ? (t - 22.3) * 12.57 : t * 11, yaw = lerp(Math.PI * (1 + turn), 2 * Math.PI - 2.0, go);
      const s = { pos: V(x + (t < 22.2 ? .012 : 0) * Math.sin(t * 90), 0, z), yaw, amp: tip ? .55 : go * 1.15, ph, dy: tip * .07 + go * Math.abs(Math.sin(ph)) * .05, tip, bib: rip < .5, tail: Math.sin(t * 6), sad: go, claws: t < 22.25, fluff: 1 + .12 * (1 - ss(21.2, 23, t)) - go * .08, armsFront: true, aim: V(Math.sin(yaw), 0, Math.cos(yaw)), liftL: t > 22.2 ? 0 : .32, handL: [-.84, 1.9, .32], handR: [.84, 1.9, .32], lid: 0, pupil: lerp(.95, .2, easeOut(21.16, 21.5, t)), eyeR: 1.12, mouth: 'gasp', brow: .4, browY: .7, elook: [0, 0] };
      if (t > 22.2 && t < 23.12) Object.assign(s, { handL: [-.38, 1.32, .38], handR: [.38, 1.32, .38], mouth: 'wave', elook: [-.7, 0], pupil: .28, roll: Math.sin(ph) * .05 });
      if (t >= 23.12) {
        Object.assign(s, { pupil: .28, mouth: say || (t < 23.75 ? 'gasp' : 'frown'), mood: -.9, handL: [lerp(-.42, -.86, up), lerp(.95, 2.22, up) + up * Math.sin(t * 28) * .03, .25], handR: [lerp(.42, .86, up), lerp(.95, 2.22, up) + up * Math.sin(t * 28 + 1) * .03, .25], brow: lerp(.42, .5, up), browY: .4, lid: go * .4, elook: between(t, 23.45, 23.8) ? [.85, .1] : [0, up * -.4] });
        if (t > 23.45) s.aim = V(-.2 * (1 - clamp(up)), .02, 1).lerp(V(-.75, -.18, .55), go);
        if (rip > 0) Object.assign(s, { handR: go < .5 ? [lerp(.15, .8, rip), lerp(1.35, 1.1, rip), .42] : [.62, .75 + Math.sin(ph) * .12, .2 + Math.cos(ph) * .3], handL: go < .5 ? [-.42, .95, .25] : [-.62, .75 - Math.sin(ph) * .12, .2 - Math.cos(ph) * .3], bibHand: rip >= .5 ? 1 : 0, bibRot: Math.sin(t * 13) * .3 + .3, roll: -go * .1, brow: lerp(.5, -.35, rip), browY: -.1 });
      }
      putUp(B, 'lionU', s, { cull: t < 21.4 ? -1 : .5 }); if (tip) for (let i = 0; i < 3; i++) dust(B, V(lerp(LX, -2.1, i / 3), 0, -1.35), 22.42 + i * .25, t, 3, .22, DUST, i); if (go) for (let i = 0; i < 6; i++) dust(B, V(-2.1 - i * .52, 0, -1.3 - i * .3), 25.75 + i * .27, t, 5, .5, DUST, i + 9);
      if (view === 4 && t > 21.55) for (const q of [0, 1]) { const u = ((t - 21.4) * 1.5 + q * .5) % 1; B.stage.puff(V(x + (q ? .62 : -.6), 2.35 - u * .35, z - .45), .17, hump(0, 1, u), '#fff', 'drip'); }
    }
    for (let i = 0; i < 2; i++) { const a = t * .8 + i * 2; B.stage.puff(V(1.2 * Math.sin(a) - .5, 1.9 + Math.sin(t * 3 + i) * .3, cam.position.z - 5.5 + Math.cos(a)), .16, .95, i ? '#fff' : '#ffe9a0', 'bfly', Math.sin(t * 20 + i) * .25); }
    motes(B, V(cam.position.x, 0, cam.position.z - (cam.userData.back ? -3 : 3)), t, 14, '#ffffe0', .5);
    let f, ap = [34, 34, 30, 50, 30, 16][view];
    if (view === 0) f = t < 12.25 ? d(pos) - .8 : lerp(d(pos) - .8, d(V(-1.9, 1.2, 2.4)), ss(12.25, 12.9, t)); else if (view === 1) f = d(lionStart(t).add(V(0, .6, -1))); else if (view === 2) f = d(lionStart(t));
    else if (view === 3) { if (t < 19.1) f = lerp(d(V(.1, .5, -7.9)), d(V(-1.5, .6, -3)), ss(18.32, 18.5, t) * (1 - ss(18.85, 19.05, t))); else { f = Math.max(.2, d(V(.1, 1.2, -5.3))); ap = 22 * (1 - ss(20.7, 20.95, t)); } }
    else { f = Math.max(.2, d(headUp(t)) - .4); if (t < 21.5) ap = 0; }
    return { focus: f, ap, black: view === 3 ? ss(20.97, 21.07, t) : view === 4 ? 1 - ss(21.09, 21.36, t) : 0, mb: view === 4 ? .15 : .7 };
  },
};

// ---------- dusk: what surprise means, and the face that never looks away
const base = { pos: V(0, 0, -2), yaw: 0 }, pcHead = cowPose(base).head;
const FACE = [.9, 1.85, 1.9, .05, 1.6, -.9, 44], TOP = [.8, 7.1, 3.6, -.28, .45, -3.05, 50], BUSTED = [6.9, 2.6, -6.6, .2, 1.2, -2.88, 54], DOZE = [2.0, 1.0, 2.7, .12, .8, -.7, 45], GUARD = [.1, 1.35, -5.75, 0, 1.2, -2.7, 45];
// two versions of the same dusk: a plain cow, then ours. they melt into each other
const dusk = plain => ({
  place: B, cams: [plain
    // up, to show who is behind her. down, to see the two of them meet
    ? rail([99, [[32.2, ...FACE], [32.74, ...FACE], [33.6, ...TOP], [34.62, ...TOP], [35.06, 5.4, 5.2, -.6, .05, .95, -2.2, 54], [35.46, ...BUSTED], [36.6, ...BUSTED]]])
    // half way round her: from the face that sleeps to the face that does not
    : rail([99, [[35.9, ...DOZE], [36.86, ...DOZE], [37.22, 4.3, 1.35, -.3, .05, .95, -1.5, 45], [37.6, 3.7, 1.5, -4.7, 0, 1.15, -2.6, 45], [38.0, ...GUARD], [39, ...GUARD]]])],
  update(t, cam) {
    B.setLight('evening', 'night', ss(37.55, 38.5, t) * .85); B.look(V(0, 0, -3)); B.wipe.visible = false; uRustle.value = 0; moveBush(-3.3, .95, -6.6);
    const turn = plain ? ss(35.12, 35.46, t) : 1, cone = B.cone, cl = 5.4 * back(33.0, 33.4, t, 1.2), d = v => cam.position.distanceTo(v);
    cone.visible = t > 32.95 && t < 37.7; cone.position.set(plain ? .9 * Math.sin(turn * Math.PI / 2) : 0, plain ? lerp(1.6, 1.97, turn) : 1.25, lerp(-.8, plain ? -1.62 : -2.6, turn)); cone.rotation.set(0, lerp(.2, plain ? Math.PI + .38 : Math.PI, turn) - Math.PI / 2, -.24, 'YXZ'); cone.scale.set(cl, 1, cl); cone.material.uniforms.a.value = 1 - ss(37.35, 37.7, t);
    cone.renderOrder = plain && turn > .4 ? 3 : -1;
    const come = ss(32.9, 34.8, t), lp = V(lerp(-2.0, -.35, come), 0, lerp(-6.8, -4.3, come)), caught = t > 35.48, sag = ss(35.62, 35.85, t);
    if (plain) { const a = lerp(.25, 2.75, turn); putCow(B, 'plain', { ...base, coat: 'cream', chew: Math.sin(t * 10) * (1 - turn), tail: Math.sin(t * 4) * .4, lid: .45, elook: [.75 * turn, 0], mood: -.2, aim: V(Math.sin(a), lerp(-.1, .3, turn), Math.cos(a)), brows: [[-.1, 0], [.15 * turn, .7 * turn]], straw: turn < .1, back: -turn, earFlick: hump(34.9, 35.1, t) }, { cull: .5 }); }
    else {
      const s = { ...base, eyes: [1, 1], graze: 1, chew: Math.sin(t * 9), jaw: .5 + .5 * Math.sin(t * 9), straw: true, lid: lerp(.75, 1, ss(36.5, 36.8, t)), mood: .5, wet: .3, tail: Math.sin(t * 4) * .35, aim: V(.45, -.2, 1), brows: [[.12, .3], [.12, .3]], j: [spring(37.5, t, 25, 5) * .3, spring(37.55, t, 25, 5) * .3] };
      s.look = stare(s, t > 37.95 ? cam.position : V(Math.sin((t - 37.4) * 5.5) * 2.2, 1.3, -6)); putCow(B, 'heroE', s);
      if (t < 37.4) for (let i = 0; i < 3; i++) { const u = ((t - 36.0) * .9 + i * .33) % 1; if (u > 0) B.stage.puff(V(.35 + u * .3, .95 + u * .9, -.35), .12 + u * .16, hump(0, 1, u) * .9, '#fff', 'puff'); }
    }
    const tp = 1 - ss(34.75, 34.9, t), hy = lerp(1.35 + .4 * ss(34.4, 34.75, t), .6, sag);
    if (plain) putUp(B, 'lionE', { pos: lp, yaw: lerp(.12, .75, ss(34.8, 35.2, t)), aim: V(lerp(.2, 1.1, ss(34.8, 35.2, t)), lerp(lerp(.3, 0, ss(34.8, 35.2, t)), -.1, sag), lerp(1, .35, ss(34.8, 35.2, t))), ph: t * 12, amp: tp * .6, dy: tp * .06, tip: tp, claws: sag < .5, handL: [lerp(-.45, -.35, sag), hy, .35], handR: [lerp(.45, .35, sag), hy, .35], armsFront: true, mouth: !caught ? 'grin' : sag > .5 ? 'frown' : 'gasp', mood: -.9, brow: caught ? .45 : -.45, browY: caught ? .5 : 0, lid: sag * .5, low: caught ? 0 : .15, pupil: caught ? .24 : .42, elook: sag > .5 ? [0, .6] : [.15, .1], squat: sag * .14, hy: -sag * .1, sad: sag, tail: Math.sin(t * 5), bib: 1, roll: sag * .16 });
    motes(B, V(cam.position.x - .5, 0, cam.position.z + (t > 37.5 ? 3 : -3)), t, 18, t > 37.9 ? '#d8ff7a' : '#ffe08a', .9);
    return { focus: Math.max(.2, plain ? (t < 33 ? d(pcHead) - .3 : d(V(.3, 1.2, -2.9))) : d(V(0, 1, t < 37.1 ? -.6 : -3)) - .3), ap: plain ? 12 : 26 };
  },
});
export const seqE = dusk(true), seqF = dusk(false);
