// the waterhole at sunset, and the count at night
import { V, lerp, lin, ss, easeIn, back, spring, hump, rng } from './lib.js';
import { binocs, scientist } from './rig.js';
import { placeC, placeD, EMPTY } from './sets.js';
import { dirTo, between, blink, putQuad, putUp, putSci, putImp, splash, motes, rail, dive, pad } from './kit.js';

const C = placeC(), D = placeD(); C.jeep.rotation.y = 3.7; C.jeep.updateMatrixWorld(true);
const DOOR = C.jeep.localToWorld(V(.42, 1.385, .84)), JS = C.jeep.localToWorld(V(.42, 0, .3)), jn = V(Math.sin(3.7), 0, Math.cos(3.7)), side = V(jn.z, 0, -jn.x).negate(), JH = JS.clone().add(V(0, 1.58, 0));
// he comes closer while she drinks, and stops when she lifts her head
const IMP = V(.8, 0, .35), stalk = t => { const k = .3 * lin(27.9, 29.0, t) + .7 * lin(29.56, 30.7, t); return V(lerp(-1.05, -.55, k), 0, lerp(-7.6, -3.4, k)); };
const lens = { p: JH.clone().addScaledVector(jn, .72).add(V(0, .02, 0)).addScaledVector(side, .135), n: jn.clone() };
const iHead = IMP.clone().add(V(0, 1.8, .66)), iAim = dirTo(iHead, V(-.75, 1.62, -2.6));
const JEEP = [4.95, 1.66, 6.2, JH.x, 1.48, JH.z, 37], LIAR = [-.1, 1.7, .6, -.38, 1.36, -3.6, 45];

export const seqC = {
  place: C, cams: [
    rail([99, [[26.2, 1.0, 2.5, 1.0, 6.6, 1.2, 8.7, 42], [27.2, ...JEEP], [28.5, ...JEEP]], (t, c) => dive(c, lens, lerp(1.6, .24, lin(27.85, 28.22, t)), easeIn(27.7, 28.2, t))]),
    // the camera only creeps when the lion does
    rail([99, [[27.9, .5, 1.12, 8.3, .24, .92, -1, 35], [29.55, .5, 1.12, 8.3, .24, .92, -1, 35], [30.6, .48, 1.12, 7.3, .3, 1.02, -1, 36], [31.8, .48, 1.12, 7.3, .3, 1.02, -1, 36]]]),
    rail([99, [[31, ...LIAR], [33, ...LIAR]]])],
  update(t, cam, view) {
    C.setLight('evening'); C.look(view === 0 ? V(6.6, 0, 8.4) : V(0, 0, -1.5)); const d = v => cam.position.distanceTo(v);
    if (view === 0) {
      const pk = back(26.75, 27.15, t, 1.6), bn = back(27.5, 27.75, t, 1.2), low = -.75 * (1 - pk), h = JH.clone().add(V(0, low - .06 + .015 * Math.sin(t * 14), 0)), tb = h.clone().addScaledVector(jn, lerp(.5, .43, bn)).add(V(0, lerp(-.5, .05, bn), 0));
      const s = { pos: JS.clone().add(V(0, low, 0)), yaw: 3.7, lean: [0, .08], aim: jn.clone().add(V(-.2 * (1 - bn), -.02, .1 * (1 - bn))), handR: tb.clone().addScaledVector(side, -.2).add(V(0, -.06, 0)), handL: tb.clone().addScaledVector(side, .2).add(V(0, -.06, 0)), mouth: t > 27.2 ? 'F' : 'X', mood: .3, brow: .2, browY: .7 + .4 * hump(27.3, 27.6, t), elook: [Math.sin(t * 6) * .4, .05], armsOver: true, armsFront: true, propHand: 1, prop: G => binocs(G, tb, jn) };
      // the car door hides everything below its edge
      C.stage.actor('sci', JS.clone().add(V(0, 1.15, 0)), 2.1, G => { const c = G.c; c.save(); if (!G.P.shadow) { c.beginPath(); c.rect(-3000, -3000, 9000, 3000 + G.P.p(DOOR).y); c.clip(); } scientist(G, s); c.restore(); },
        { blob: false, depth: p => { const face = p.p(JH.clone().addScaledVector(jn, .1)).d; return t > 27.5 ? Math.max(.14, Math.min(face, p.p(tb.clone().addScaledVector(jn, .32)).d - .02)) : face; } });
      for (let i = 0; i < 3; i++) C.stage.puff(JH.clone().add(V(-.5 + i * .5 + Math.sin(t * 7 + i * 2) * .14, .55 + Math.sin(t * 9 + i) * .1, -.4)), .06, .9, '#4b2433', 'soft');
    }
    // she drinks, swallows, listens, drinks again. exactly on "spotted" her head is up
    const up = back(30.78, 30.93, t, 1.6), al = Math.min(1, up), w = ss(31.02, 31.2, t), gulp = ss(29.02, 29.18, t) * (1 - ss(29.4, 29.56, t)), sip = .05 * Math.max(0, Math.sin((t - 28) * 14)) * (1 - gulp) * (1 - al), hear = .45 * ss(30.46, 30.54, t), tw = (a, k) => k * (hump(a, a + .12, t) + hump(a + .15, a + .27, t));
    if (view > 0) putImp(C, 'imp', { pos: IMP, yaw: 0, drink: (1 - up) * (1.08 - .34 * gulp) + sip, twitch: [tw(28.72, .9) + tw(29.9, .8), tw(29.24, .9) + tw(30.2, .7)], aim: V(.05, lerp(-.75 + .5 * gulp, -.02, al), 1).normalize().lerp(iAim, w), ears: Math.max(al, hear), eyeR: 1 + al * .22, pupil: lerp(.62, .36, al), brow: .3, browY: .3 + .5 * al, lid: al > .2 || hear > .2 ? 0 : blink(t, .55) ? .95 : lerp(.42, .6, gulp), mouth: al > .4 ? 'O' : 'X', dy: spring(30.78, t, 22, 7) * .1 });
    if (al > 0 && view === 1) { C.stage.puff(IMP.clone().add(V(-.72, 2.0, .7)), .6 * al, 1 - ss(31.2, 31.35, t), '#fff', 'bang'); splash(C, IMP.clone().add(V(0, .3, 1.1)), 30.8, t, 20, 9, 1.6, ['#ffd9a0', '#ffb45a', '#fff']); }
    // drops from her chin
    if (gulp > .5) for (let i = 0; i < 3; i++) { const u = ((t - 29.1) * 2.6 + i * .33) % 1; C.stage.puff(IMP.clone().add(V((i - 1) * .06, .62 - u * u * .6, 1.2)), .06, 1 - ss(.85, 1, u), '#ffe2ae', 'drop'); }
    if (view === 1) { const st = t > 30.9; putQuad(C, 'lion', { pos: stalk(t), yaw: .12, crouch: lerp(.6, 1, gulp), ph: t * 9, amp: st ? 0 : 1 - gulp, tail: Math.sin(t * 4) * .6, aim: V(.12, .02, 1), mouth: st ? 'gasp' : gulp > .5 ? 'wave' : 'grin', brow: st ? .4 : -.45, browY: st ? .7 : 0, lid: st || gulp > .5 ? 0 : .25, pupil: st || gulp > .5 ? .22 : .42, elook: gulp > .5 ? [Math.sin(t * 22) * .8, 0] : [.2, .05], hy: .04 * Math.sin(t * 9) * (1 - gulp) - .12 * gulp }); }
    else if (view === 2) {
      const fly = ss(31.56, 31.7, t), sad = ss(32.0, 32.14, t), go = ss(32.16, 32.4, t), whis = fly > .5 && sad < .4;
      putUp(C, 'lionU', { pos: V(-.55 - go * .3, 0, -3.5 - go * .2), yaw: lerp(.1, -1.5, go), aim: V(.15, 0, 1).lerp(V(.35, .32, 1), fly * (1 - sad)).lerp(V(-.9, -.3, .5), sad), handL: [-.22, .95, -.2], handR: whis ? [.5, 1.55 + Math.sin(t * 12) * .05, .3] : [.25, .95, -.2], mouth: whis ? 'F' : sad > .4 ? 'frown' : 'wave', mood: -.6, brow: .35, browY: lerp(.7, 0, sad), lid: sad * .45, pupil: lerp(.22, .4, fly), elook: fly < .5 ? [0, 0] : sad > .4 ? [-.3, .5] : [.55, -.7], sad: 1, tail: Math.sin(t * 5), amp: go, ph: t * 10, roll: -sad * .1 });
      C.stage.puff(V(.12 + Math.sin(t * 5) * .12, 2.12 + Math.sin(t * 8) * .1, -2.95), .36, fly, '#fff', 'bfly', Math.sin(t * 26) * .3); if (whis) for (let i = 0; i < 2; i++) { const u = ((t - 31.4) * 1.8 + i * .5) % 1; C.stage.puff(V(-.15 + u * .4, 1.75 + u * .35, -2.9), .1 + u * .06, hump(0, 1, u), '#fff', 'puff'); }
    }
    motes(C, V(cam.position.x - .5, 0, cam.position.z - 3), t, 20, '#ffe08a', .8);
    const f = view === 0 ? Math.max(.25, d(JH) - .3) : view === 1 ? lerp(d(stalk(t)) - 1.5, d(IMP.clone().add(V(0, 1.2, .5))), ss(30.62, 30.8, t)) : d(V(-.55, 1.7, -3.2));
    return { focus: f, ap: view === 0 ? 26 * (1 - ss(27.9, 28.1, t)) : view === 1 ? 14 : 24, bino: view !== 1 || t > 28.8 ? 9 : lerp(.35, .39, ss(28.05, 28.4, t)) + easeIn(28.28, 28.8, t) * 1.2 };
  },
};

const SD = V(1.25, 0, .15), COUNT = [.2, 3.6, 5.6, .28, .75, -3.2, 51], FIFTEEN = [.88, 1.9, 4.35, 1.3, 1.41, .1, 44], ZERO = [.85, 1.92, 4.6, 1.18, 1.46, .1, 45];
export const seqD = {
  place: D, cams: [
    rail([99, [[38.2, 3.7, 1.6, 4.4, 1.85, 1.4, .1, 44], [39.72, 1.75, 1.74, 4.65, 1.05, 1.37, -.15, 45], [40.5, ...COUNT], [41.36, ...COUNT], [41.82, ...FIFTEEN], [42.6, ...FIFTEEN]]]),
    // low between the cows, row after row, and only then up
    rail([99, [[41.9, 0, 1.05, -5.4, 0, 1.25, -26, 52], [43.3, 0, 1.1, -18.6, 0, 1.25, -40, 52], [43.9, 0, 14, -12, 0, 0, -32, 56], [44.4, 0, 14, -12, 0, 0, -32, 56]]]),
    rail([99, [[43.8, ...ZERO], [45.4, ...ZERO]]])],
  update(t, cam, view) {
    const dw = ss(44.42, 44.92, t); D.setLight('night', 'dawn', dw); D.look(V(.4, 0, -1.5)); D.sky.material.uniforms.stars.value = 1 - dw; D.moon.material.opacity = 1 - dw * .8;
    const LP = V(-.95, 0, -.55), sw = .1 * Math.sin(t * 2.4) + spring(41.95, t, 8, 1.6) * .75; D.lpost.position.copy(LP); D.lantern.position.set(LP.x + .62, 2.68, LP.z); D.lantern.rotation.set(sw * .5, 0, sw); D.lantern.updateMatrixWorld(true); D.lamp.intensity = 16 * (1 - dw * .8); D.L.point = D.lamp.getWorldPosition(V(0, 0, 0)); D.L.pointC = V(1.5, .95, .42).multiplyScalar(1 - dw * .85);
    const u = D.crowd.material.uniforms; u.amb.value.copy(D.L.amb).add(D.L.key).multiplyScalar(lerp(.62, 1, dw)); u.fog.value.copy(D.L.fog); u.fd.value = D.L.fogD * .62; u.day.value = dw; u.on.value = view === 0 ? -1 : view === 2 ? 60 : lerp(2.7, 8, lin(42.15, 43.3, t)) + 28 * ss(43.3, 43.95, t); u.jump.value = ss(44.2, 44.3, t);
    D.ghosts.forEach((g, i) => { const T = 40.6 + i * .054, on = view === 0 ? ss(38.6, 39.6, t) * (1 - ss(42.2, 42.5, t)) : 0, out = ss(T, T + .16, t); g.m.material.opacity = on * (1 - out) * (.8 + .15 * Math.sin(t * 5 + i)); g.m.visible = g.m.material.opacity > .01; g.m.scale.set(1 - out * .5, 1 + out * .35, 1); g.m.position.y = .84 + out * .5; g.f.material.opacity = on * lerp(.35, 1, out); g.f.visible = on > .01; g.f.material.color.setScalar(1 + 1.3 * hump(T, T + .4, t)); if (out > 0 && out < 1) D.stage.puff(V(EMPTY[i][0], .9 + out * .5, EMPTY[i][1] + .1), .5 + out * .6, .5 * (1 - out), '#bfe4ff', 'puff'); });
    // the scientist counts, sinks, gapes, laughs
    const count = between(t, 40.5, 41.45), sad = ss(41.4, 41.7, t) * (1 - ss(42.3, 42.5, t)), zero = t >= 44.24, gape = t > 43.5 && !zero, walk = 1 - ss(39.5, 39.9, t), nod = count ? Math.sin((t - 40.6) / .108 * 3.14) * .03 : 0, wr = count ? Math.sin(t * 60) * .05 : 0;
    const page = t < 41.42 ? 'tally' : view < 2 ? '15' : '0', lift = Math.max(back(41.42, 41.6, t) * (1 - ss(42.4, 42.6, t)), back(44.1, 44.26, t)), pos = SD.clone().add(V(1 - lin(38.2, 39.9, t), 0, 0));
    const s = {
      pos, yaw: lerp(-.7, -.25, ss(39.5, 40, t)), ph: t * 8, amp: walk * .8, dy: zero ? Math.abs(Math.sin((t - 44.24) * 12)) * .13 : 0, lean: [0, .03 + .03 * sad], mouth: zero ? 'laugh' : gape ? 'gasp' : sad > .4 ? 'frown' : count ? (Math.floor(t * 18) % 2 ? 'F' : 'B') : 'X', mood: sad > .4 ? -.9 : .4, mw: zero || gape ? .17 : .12,
      brow: zero ? .1 : sad > .4 ? .5 : gape ? .25 : -.05, browY: zero ? .5 : gape ? 1 : .2, lid: zero ? 1 : sad * .35 + (blink(t, .3) ? .5 : 0), eyeR: gape ? 1.18 : 1, pupil: gape ? .28 : .45, aim: count ? V(-.55, -.1 + nod, .85) : V(-.35, -.12, 1), elook: t < 40 ? [-.2, .5] : count ? [-.6, .1] : sad > .4 ? [-.3, .55] : [0, 0], roll: zero ? Math.sin(t * 13) * .08 : -sad * .1, armsFront: true, propHand: -1,
      handL: [lerp(-.22, -.5, lift), lerp(.98, 1.02, lift), .4], handR: t < 41.45 ? [-.02 + wr, 1.02 + wr * .6, .42] : zero ? [.6, 1.85 + Math.sin(t * 30) * .05, .1] : [.25, .8, .15],
      prop: (G, h, b) => { pad(G, h, page, t, dirTo(h, cam.position).add(V(0, .15, 0))); if (t < 41.45) { const q = b.arms[1].h; G.limb([q.clone().add(V(.03, .16, .02)), q.clone().add(V(-.02, -.04, .05))], .03, '#ffd21f'); } },
    };
    if (view !== 1) putSci(D, 'sci', s);
    if (zero) { const r = rng(5); for (let i = 0; i < 14; i++) { const a = r() * 6.28, k = (t * 1.2 + r()) % 1; D.stage.puff(pos.clone().add(V(Math.cos(a) * (.5 + k), 1.5 + Math.sin(a) * (.4 + k * .8), -.3)), .07, (1 - k) * .9, '#ffe9a0', 'soft'); } }
    motes(D, V(cam.position.x, view === 1 ? cam.position.y - 1.3 : 0, cam.position.z - 4), t, 26, '#d8ff7a', 1 - dw, 3.4);
    return { focus: view === 1 ? lerp(5, 25, ss(43.3, 43.9, t)) : between(t, 40.2, 41.45) ? 7.5 : cam.position.distanceTo(V(SD.x, 1.5, SD.z)), ap: view === 1 ? 12 : 20, mb: view === 1 ? .4 : .7, bloom: view === 1 ? lerp(.2, .6, ss(43.3, 43.9, t)) : .75, th: .8 };
  },
};
