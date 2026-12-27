// Learn section: the hero acts out every Flat Stan lesson up close, with a caption for each step.
// Lessons are data (content/tutorials.json); this file only holds the little animations ("acts").
import * as THREE from 'three';
import TUT from './tutorials.json';
import { makeKid, makeGrownup, LIE_UP } from '../characters/characters.js';
import { buildHero, friendFor } from '../characters/hero.js';
import { ikQuats, holdQuats, moveArm, armNow, earSpot, noseSpot, HOLDS } from '../characters/reach.js';
import { makeItem, makeAmbulance, makePlaster, makeStandTap, makeSling, makeClothWrap } from '../items/items.js';
import { cancelTweens, tween, wait, sparkles, addUpdater } from '../animations/animations.js';
import { COLORS } from '../materials/palette.js';
import { lambert, phong, basic, mesh } from '../materials/materials.js';
import { sfx } from '../hud/sound.js';
import { view } from '../engine/view.js';
import { tr } from '../i18n/lang.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ABORT = new Error('aborted');
const DOWN_L = [0, 0, -0.12], DOWN_R = [0, 0, 0.12], UP_L = [0, 0, -2.7], UP_R = [0, 0, 2.7];

export function createTutorial({ scene, camera, controls, studio, hud, flyCamera }) {
  const S = studio, G = S.group, A = S.anchors;
  const done = new Set();
  let run = 0, topic = null, stepIdx = 0, active = false, camKey = 'wide';
  const props = [];
  const tickers = [];

  // ---- cast ----
  let patient = makeKid({ character: friendFor('snohy') });
  const grown = makeGrownup(4);
  let friend = makeKid({ character: friendFor('girl') });
  patient.rotation.order = 'YXZ';
  let hero = buildHero();
  hero.rotation.order = 'YXZ';
  G.add(patient, grown, friend, hero);
  const cast = () => [patient, grown, friend, hero];
  addUpdater((t) => { cast().forEach((c) => c.userData.update(t)); tickers.forEach((f) => f(t)); });

  function setHero() {
    const old = hero;
    hero.removeFromParent();
    hero = buildHero();
    hero.rotation.order = 'YXZ';
    hero.position.copy(old.position); hero.rotation.y = old.rotation.y;
    G.add(hero);
    // the hurt friend and the helper are never the same character as the hero
    const swap = (kid, who) => { if (kid.userData.character === who) return kid; const k = makeKid({ character: who }); k.rotation.order = 'YXZ'; k.position.copy(kid.position); k.rotation.copy(kid.rotation); k.visible = kid.visible; kid.removeFromParent(); G.add(k); return k; };
    patient = swap(patient, friendFor('snohy')); friend = swap(friend, friendFor('girl'));
    hero.userData.setHeadVisible(true);
  }
  /** Shows only the hero, slowly turning, while the child designs their look. */
  async function preview() {
    run++; active = false; topic = null;
    reset(); hud.hideCaption(); hud.hideSay();
    patient.visible = false;
    hero.position.set(0, A.hero.y, 1.2); hero.rotation.y = 0;
    tickers.push((t) => { hero.rotation.y = Math.sin(t * 0.8) * 0.7; });
    hero.userData.setHeadVisible(true);
    limits();
    await flyCamera(S.pos.clone().add(V(-1.4, 4.2, 8)), S.pos.clone().add(V(-1.4, 2.9, 1.2)), 1.2);
  }
  const getHero = () => hero;

  // ---- helpers ----
  const chk = (r) => { if (r !== run) throw ABORT; };
  const arm = (kid, side, rot, secs = 0.5) => {
    const a = side === 'L' ? kid.userData.armL : kid.userData.armR;
    kid.userData.busyArms = true; a.userData.hand.userData.posed = false;
    const r0 = a.rotation.toArray().slice(0, 3);
    return tween(secs, (k) => a.rotation.set(r0[0] + (rot[0] - r0[0]) * k, r0[1] + (rot[1] - r0[1]) * k, r0[2] + (rot[2] - r0[2]) * k));
  };
  const arms = (kid, l, r, secs) => Promise.all([arm(kid, 'L', l, secs), arm(kid, 'R', r, secs)]);
  const walk = (obj, to, secs = 1.6, ry) => {
    const from = obj.position.clone();
    obj.visible = true;
    // face the way we walk, and turn to `ry` for the last bit
    const end = ry !== undefined ? ry : obj.rotation.y, far = Math.hypot(to.x - from.x, to.z - from.z);
    const way = far > 0.4 ? Math.atan2(to.x - from.x, to.z - from.z) : end, turn = Math.atan2(Math.sin(end - way), Math.cos(end - way));
    return tween(secs, (k) => { obj.position.lerpVectors(from, to, k); obj.rotation.y = k < 1 ? way + turn * Math.max(0, (k - 0.75) / 0.25) : end; });
  };
  const addProp = (kind, pos, scale = 1.1) => {
    const p = makeItem(kind, scale);
    p.traverse((o) => { if (o.userData.isHit) o.visible = false; });
    p.position.copy(pos);
    G.add(p); props.push(p);
    p.scale.setScalar(0.001);
    tween(0.4, (k) => p.scale.setScalar(Math.max(0.001, scale * k)));
    if (p.userData.tick) tickers.push(p.userData.tick);
    return p;
  };
  const toLocal = (obj, off) => { const v = (off ? obj.localToWorld(off.clone()) : obj.getWorldPosition(V())); return G.worldToLocal(v); };

  /** A soft pulsing ring that circles the exact spot the lesson is about (always faces the camera). */
  const pointAt = (target, size = 0.32, color = 0xffb400) => {
    const base = target.isObject3D ? toLocal(target) : target.clone();
    const ring = new THREE.Group();
    ring.add(mesh(new THREE.TorusGeometry(1, 0.07, 10, 40), basic(color, { transparent: true, opacity: 0.95 })));
    ring.add(mesh(new THREE.TorusGeometry(1, 0.13, 10, 40), basic(0xffffff, { transparent: true, opacity: 0.45 })));
    ring.position.copy(base); G.add(ring); props.push(ring); rings.push(ring);
    tickers.push((t) => { ring.quaternion.copy(camera.quaternion); ring.scale.setScalar(size * (1 + Math.sin(t * 4) * 0.12)); });
    return ring;
  };
  const arc = (obj, to, secs = 0.8, h = 1.6) => { const f = obj.position.clone(); return tween(secs, (k) => { obj.position.lerpVectors(f, to, k); obj.position.y += Math.sin(k * Math.PI) * h; }); };
  const fade = (obj, secs = 0.3) => { const s0 = obj.scale.x; return tween(secs, (k) => obj.scale.setScalar(Math.max(0.001, s0 * (1 - k)))).then(() => obj.removeFromParent()); };
  const say = (obj, text, ms = 1700, color, dy) => hud.burst(obj, text, ms, color, dy);
  const spark = (v, cols) => sparkles(G.parent, G.localToWorld(v.clone()), 6, cols || [0xffd23f, 0xff7aa8, 0x3ed07a]);
  const headOf = (k) => k.userData.head;

  // ---- close-up inset (picture-in-picture) that zooms on the hands for the tricky steps ----
  let insetKey = null;
  const rings = [];
  const insetCam = new THREE.PerspectiveCamera(30, 1, 0.05, 100);
  const insetFrame = document.createElement('div');
  insetFrame.id = 'inset'; insetFrame.className = 'hidden'; insetFrame.innerHTML = '<span></span>';
  document.getElementById('ui').append(insetFrame);
  const wW = (o, off) => (off ? o.localToWorld(off.clone()) : o.getWorldPosition(V()));
  const INSET_VIEWS = {
    cpr: () => { const c = wW(patient.userData.anchors.chest); return { look: c, pos: c.clone().add(V(-0.1, 1.3, 1.4)) }; },
    slap: () => { const c = wW(patient.userData.upper).add(V(-0.25, 0.65, 0)); return { look: c, pos: c.clone().add(V(0, 0.4, 3.8)) }; },
    squeeze: () => { const c = wW(patient.userData.upper).add(V(-0.25, 0.65, 0)); return { look: c, pos: c.clone().add(V(0, 0.4, 3.8)) }; },
    patientFace: () => { const c = wW(patient.userData.head); return { look: c, pos: c.clone().add(V(3.4, 0.3, 2.4)) }; },
    pinch: () => { const c = wW(patient.userData.nose); return { look: c, pos: c.clone().add(V(0.8, 0.1, 1.0)) }; },
    wrap: () => { const c = injury ? wW(injury) : wW(patient.userData.armR.userData.hand); return { look: c, pos: c.clone().add(V(0.4, 0.5, 1.0)) }; },
    water: () => { const c = wW(patient.userData.armR.userData.hand, V(0, -0.1, 0.05)); return { look: c, pos: c.clone().add(V(0.6, 0.2, 1.2)) }; },
  };
  function renderInset(renderer, sc) {
    const view = active && insetKey && INSET_VIEWS[insetKey];
    if (!view) { insetFrame.classList.add('hidden'); return; }
    const W = renderer.domElement.clientWidth, H = renderer.domElement.clientHeight;
    const { look, pos } = view();
    insetCam.position.copy(pos); insetCam.lookAt(look);
    insetCam.aspect = 1; insetCam.updateProjectionMatrix();
    // Bigger "maximised window": take up to 55% of the viewport
    const sz = Math.round(Math.max(200, Math.min(H * 0.55, W * 0.55, 480)));
    const top = 76, left = W - sz - 22;
    insetFrame.classList.remove('hidden');
    Object.assign(insetFrame.style, { width: sz + 'px', height: sz + 'px', left: left + 'px', top: top + 'px' });
    rings.forEach((r) => (r.visible = false));
    renderer.setScissorTest(true);
    renderer.setViewport(left, H - top - sz, sz, sz); renderer.setScissor(left, H - top - sz, sz, sz);
    renderer.render(sc, insetCam);
    renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H);
    rings.forEach((r) => (r.visible = true));
  }

  // ---- arm reaching: hands really land on the spot a lesson is about (see characters/reach.js) ----
  /** Keeps a kid's hand on a moving target (fn returns a world point). pose: relaxed|open|flat|fist|point|grip, or one of HOLDS */
  function ikHold(kid, side, fn, ramp = 0.5, pose) {
    const ud = kid.userData, hold = pose && pose.palm ? pose : null;
    ud.busyArms = true; if (side === 'R') ud.armRHeld = true;
    if (pose) ud.setHand(side, hold ? hold.pose : pose);
    const from = armNow(kid, side); let t0 = null;
    tickers.push((t) => {
      if (t0 === null) t0 = t;
      const k = Math.min(1, (t - t0) / ramp), e = k * k * (3 - 2 * k);
      moveArm(kid, side, from, hold ? holdQuats(kid, side, fn(t), hold) : ikQuats(kid, side, fn(t)), e);
    });
  }

  // ---- injuries on the patient ----
  function patch(parent, pos, size, color = COLORS.injury) {
    const m = mesh(new THREE.SphereGeometry(size, 14, 10), lambert(color), pos.x, pos.y, pos.z);
    m.scale.set(1, 1.2, 0.45); parent.add(m); props.push(m); return m;
  }
  let injury = null;

  // ---- resetting the stage to a starting pose ----
  function reset() {
    props.splice(0).forEach((p) => p.removeFromParent());
    tickers.length = 0;
    hud.clearBursts(); hud.hidePhone();
    S.stool.visible = false; S.stool.position.set(-2.4, 0.78, 0); S.stool.rotation.y = 0;
    patient.visible = true;
    injury = null;
    insetKey = null; rings.length = 0; hud.hideIllustration && hud.hideIllustration();
    cast().forEach((c) => { c.visible = true; c.traverse((o) => { if (o.isMesh) o.visible = true; }); });
    for (const c of cast()) { c.userData.busyArms = false; c.userData.armRHeld = false; c.userData.upper.rotation.set(0, 0, 0); c.userData.upper.scale.set(1, 1, 1); c.userData.armL.rotation.set(...DOWN_L); c.userData.armR.rotation.set(...DOWN_R); for (const sd of ['armL', 'armR']) c.userData[sd].userData.forearm.rotation.set(c.userData[sd].userData.restBend, 0, 0); c.userData.setSit(false); c.userData.setLying(0); c.userData.setHand('L', 'relaxed'); c.userData.setHand('R', 'relaxed'); c.userData.setMood('happy'); c.rotation.set(0, 0, 0); c.scale.setScalar(c.userData.baseScale || 1); }
    patient.position.copy(A.patient); patient.rotation.y = 1.1;
    hero.position.copy(A.hero); hero.rotation.y = -1.1;
    grown.position.copy(A.grown); grown.visible = false; grown.rotation.y = -1.2;
    friend.position.copy(A.friend); friend.visible = false; friend.rotation.y = 1.0;
    hero.userData.setHeadVisible(true);
  }

  const lie = () => { patient.rotation.set(-Math.PI / 2, Math.PI / 2, 0); patient.position.set(1.3, 0.78 + LIE_UP, 0.4); patient.userData.setLying(1); };
  const LEAN = 0.75; // how far a kneeling helper bends forward
  const kneelDown = (kid, secs = 0.6) => tween(secs, (k) => kid.userData.setKneel(k));
  const kneelPose = () => { hero.position.set(-0.4, A.hero.y, -0.6); hero.rotation.set(0, 0, 0); hero.userData.setKneel(1); hero.userData.upper.rotation.x = LEAN; };

  /** Shows only a kid's arms and hands (the "helper's arms" that demonstrate a step on the one person on screen). */
  const armsOnly = (kid) => { kid.visible = true; kid.traverse((o) => { if (o.isMesh) o.visible = false; }); for (const a of [kid.userData.armL, kid.userData.armR]) a.traverse((o) => { if (o.isMesh) o.visible = true; }); };

  // ---- poses for the CPR, recovery, broken bone, bee sting and heat lessons ----
  let stinger = null;
  const LYING = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, Math.PI / 2, 0, 'YXZ'));
  /** Rolls the lying patient from the back (k = 0) onto the side, facing us (k = 1). */
  function toSide(k) {
    const u = patient.userData, [lower, top] = u.legs;
    patient.quaternion.copy(LYING).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -k * Math.PI / 2));
    patient.position.set(1.3, 0.78 + LIE_UP + 0.31 * k, 0.4 - 0.15 * k); u.setLying(1 - k);
    u.busyArms = true;
    u.armL.rotation.set(-1.5 * k, 0, -0.12); // the arm on the ground lies out in front
    u.armR.rotation.set(-1.9 * k, 0, 0.12 - 0.75 * k); u.armR.userData.forearm.rotation.set(u.armR.userData.restBend - 1.3 * k, 0, 0); // the other hand goes under the cheek
    top.leg.rotation.x = -1.25 * k; top.shin.rotation.x = 1.35 * k; lower.leg.rotation.x = -0.1 * k;
  }
  /** The hurt right arm rests across the tummy, and the other hand holds it. */
  function holdArm() {
    const up = patient.userData.upper;
    ikHold(patient, 'R', () => up.localToWorld(V(-0.06, 0.52, 0.44)), 0.01, 'relaxed');
    ikHold(patient, 'L', () => up.localToWorld(V(0.02, 0.38, 0.46)), 0.01, 'open');
  }
  function redFace() { // hot cheeks and sweat
    for (const s of [-1, 1]) { const c = mesh(new THREE.SphereGeometry(0.13, 14, 10), basic(0xff6a5a, { transparent: true, opacity: 0.75 }), s * 0.33, -0.14, 0.5); c.scale.z = 0.35; patient.userData.head.add(c); props.push(c); }
    for (let i = 0; i < 3; i++) { const d = mesh(new THREE.SphereGeometry(0.045, 10, 8), basic(0x7fd0ff), 0, 0, 0.56); patient.userData.head.add(d); props.push(d); tickers.push((t) => { const k = (t * 0.45 + i / 3) % 1; d.position.set(-0.3 + i * 0.3, 0.32 - k * 0.5, 0.55); d.scale.set(1, 1.4, 1).multiplyScalar(1 - k * 0.5); }); }
  }

  let slapBack = 1; // 1 = hand drawn back, 0 = hand touching between the shoulders
  const SETUP = {
    standSad: () => patient.userData.setMood('sad'),
    group: () => { grown.visible = true; grown.position.set(6, A.grown.y, 0); friend.visible = true; friend.position.set(-6, A.friend.y, 0.6); patient.position.set(-2.4, A.patient.y, 0); patient.userData.setMood('sad'); },
    cutSmall: () => { patient.rotation.y = 0.15; patient.userData.setMood('sad'); patient.userData.armRHeld = true; patient.userData.armR.rotation.set(-1.15, 0, 0.35); injury = patch(patient.userData.armR, V(0, -0.62, 0.075), 0.07, 0xd93a4e); },
    cutBig: () => { patient.rotation.y = 0.15; patient.userData.setMood('ouch'); patient.userData.armRHeld = true; patient.userData.armR.rotation.set(-1.15, 0, 0.35); injury = patch(patient.userData.armR, V(0, -0.62, 0.075), 0.14, 0xd93a4e); },
    nose: () => { patient.rotation.y = 0.3; patient.userData.setMood('worried'); injury = mesh(new THREE.SphereGeometry(0.07, 10, 8), lambert(0xe03a4e), 0, -0.1, 0.05); patient.userData.nose.add(injury); props.push(injury); tickers.push((t) => { if (injury.visible) { injury.position.y = -0.1 - ((t * 0.8) % 1) * 0.35; } }); },
    noseSit: () => { SETUP.nose(); S.stool.visible = true; S.stool.position.set(-2.4, 0.78, 0); patient.userData.setSit(true); patient.position.set(-2.4, 0.22, -0.1); patient.userData.upper.rotation.x = 0.05; },
    noseSitPinch: () => { SETUP.noseSit(); patient.userData.upper.rotation.x = 0.35; injury.visible = false; ikHold(patient, 'R', () => noseSpot(patient), 0.01, HOLDS.nose); },
    lying: () => { lie(); hero.userData.setMood('worried'); patient.userData.setMood('ouch'); patient.userData.upper.rotation.x = 0; hero.position.set(2.6, A.hero.y, 1.4); hero.rotation.y = -0.9; },
    lyingKneel: () => { lie(); hero.userData.setMood('worried'); patient.userData.setMood('ouch'); kneelPose(); },
    choke: () => { hero.visible = false; patient.position.set(1.0, A.patient.y, 0); patient.rotation.y = Math.PI / 2; hero.position.set(-1.8, A.hero.y, -0.3); hero.rotation.y = Math.PI / 2; patient.userData.setMood('ouch'); patient.userData.upper.rotation.x = 0.3; for (const sd of ['L', 'R']) ikHold(patient, sd, () => patient.userData.anchors.throat.localToWorld(V(sd === 'L' ? -0.1 : 0.1, -0.1, 0.12)), 0.01, 'open'); },
    chokeBehind: () => { SETUP.choke(); hero.visible = true; hero.position.set(0, A.hero.y, 0.05); hero.rotation.y = Math.PI / 2; hero.userData.upper.rotation.x = 0.08; },
    // ready to help from the first moment: one hand steadies the shoulder, the other is raised to slap
    chokeSlap: () => { SETUP.chokeBehind(); slapBack = 1; ikHold(hero, 'R', () => patient.userData.anchors.shoulderR.localToWorld(V(-0.02, -0.04, -0.12)), 0.01, 'open'); ikHold(hero, 'L', () => patient.userData.anchors.back.localToWorld(V(0, 0.2 * slapBack, -0.05 - 0.42 * slapBack)), 0.01, 'flat'); },
    burn: () => { SETUP.burnArm(); S.stool.visible = true; S.stool.position.set(6, 0.78, -1); addProp('kettle', V(6, 1.19, -1), 0.8); },
    burnArm: () => { patient.rotation.y = 0.3; patient.userData.setMood('ouch'); patient.userData.armRHeld = true; patient.userData.armR.rotation.set(-1.3, 0, 0.45); injury = mesh(new THREE.SphereGeometry(0.1, 12, 10), lambert(COLORS.burn), 0, -0.02, 0.06); injury.scale.set(1.2, 1, 0.6); patient.userData.armR.userData.hand.add(injury); props.push(injury); },
    onSide: () => { SETUP.lyingKneel(); toSide(1); hero.userData.upper.rotation.x = 0.35; },
    armHurt: () => { patient.rotation.y = 0.25; patient.userData.setMood('ouch'); holdArm(); injury = mesh(new THREE.SphereGeometry(0.09, 14, 10), lambert(0xff8f86), 0, 0, -0.01); injury.scale.set(1.1, 1.3, 0.6); patient.userData.anchors.forearmMid.add(injury); props.push(injury); },
    stung0: () => { patient.rotation.y = 0.3; patient.userData.armRHeld = true; patient.userData.armR.rotation.set(-1.15, 0, 0.35); },
    stung: () => { SETUP.stung0(); patient.userData.setMood('ouch'); injury = mesh(new THREE.SphereGeometry(0.075, 14, 10), lambert(0xff8f86), 0, 0, 0); injury.scale.z = 0.5; stinger = mesh(new THREE.ConeGeometry(0.014, 0.1, 8), lambert(0x3a2a20), 0, 0, 0.07); stinger.rotation.x = Math.PI / 2; const at = patient.userData.anchors.forearmMid; at.add(injury, stinger); props.push(injury, stinger); },
    stungOut: () => { SETUP.stung(); stinger.visible = false; patient.userData.setMood('sad'); },
    hot: () => { patient.rotation.y = 0.3; patient.userData.setMood('sad'); redFace(); const sun = mesh(new THREE.SphereGeometry(0.7, 20, 14), basic(COLORS.sun), -5.2, 6.2, -1.5); G.add(sun); props.push(sun); tickers.push((t) => sun.scale.setScalar(1 + Math.sin(t * 3) * 0.06)); },
    shade: () => { patient.userData.setMood('sad'); redFace(); addProp('umbrella', V(-0.4, 0.78, -1.7), 1); patient.position.set(-1, A.patient.y, 0.4); hero.position.set(2.6, A.hero.y, 1); },
    shadeSit: () => { SETUP.shade(); S.stool.visible = true; S.stool.position.set(-1.4, 0.78, 0); patient.userData.setSit(true); patient.position.set(-1.4, 0.22, -0.1); patient.rotation.y = 0.5; S.stool.rotation.y = 0.5; hero.position.set(1.2, A.hero.y, 0.5); },
    bump: () => { patient.rotation.y = 0.3; patient.userData.setMood('ouch'); injury = mesh(new THREE.SphereGeometry(0.2, 12, 10), lambert(0xffa07a), 0.3, 0.0, 0.6); injury.scale.set(1, 1, 0.5); patient.userData.head.add(injury); injury.position.set(0.3, 0.45, 0.55); props.push(injury); },
  };

  /** Builds a clean bandage on the right forearm: one thick, slightly rounded white wrap with a coloured end-tab. */
  function makeBandage(color) {
    const g = new THREE.Group();
    const wrap = mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.42, 24), lambert(0xffffff), 0, 0, 0);
    g.add(wrap);
    // soft rounded end caps
    const top = mesh(new THREE.SphereGeometry(0.115, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), lambert(0xffffff), 0, 0.21, 0); g.add(top);
    const bot = mesh(new THREE.SphereGeometry(0.115, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), lambert(0xffffff), 0, -0.21, 0); g.add(bot);
    const stripe = mesh(new THREE.CylinderGeometry(0.118, 0.118, 0.08, 24), lambert(color || 0xff7aa8), 0, 0.02, 0);
    g.add(stripe);
    // little clasp pin at the front
    const clasp = mesh(new THREE.BoxGeometry(0.05, 0.04, 0.05), basic(color || 0xff7aa8), 0, 0.02, 0.12);
    g.add(clasp);
    // start fully hidden, then an animation scales it on
    g.scale.y = 0.001;
    g.userData = {
      reveal: async () => { await tween(0.55, (k) => (g.scale.y = Math.max(0.001, k)), (t) => t); },
    };
    return g;
  }

  // ---- the acts (one per lesson step) ----
  const grownArrives = async (r) => {
    grown.visible = true;
    await walk(grown, V(A.grown.x + 3.5, A.grown.y, 0), 0.01);
    await walk(grown, V(6, A.grown.y, 0.5), 1.6, -1.2);
    grown.userData.setMood('worried'); say(grown, "I'm here!", 1500, '#3ed07a'); sfx.good(); chk(r);
  };
  const phoneOnHero = async () => {
    const ph = new THREE.Group();
    ph.position.set(0, -0.15, 0.078); // on the palm, with the fingers behind it
    const body = mesh(new THREE.BoxGeometry(0.17, 0.36, 0.045), phong(0x3a4160), 0, 0, 0);
    ph.add(body);
    ph.add(mesh(new THREE.PlaneGeometry(0.14, 0.3), basic(0x7cf0c0), 0, 0, 0.024));
    // small speaker slot at the top
    ph.add(mesh(new THREE.BoxGeometry(0.05, 0.01, 0.01), basic(0x111), 0, -0.165, 0.024));
    hero.userData.armR.userData.hand.add(ph); props.push(ph);
    ikHold(hero, 'R', () => earSpot(hero), 0.6, HOLDS.phone);
    await wait(0.8);
  };
  let press = 0;
  const stackHands = () => { const tg = (sd) => () => patient.userData.anchors.chest.localToWorld(V(sd * 0.035, 0.0, 0.08 - 0.14 * press)); ikHold(hero, 'L', tg(-1), 0.6, 'flat'); ikHold(hero, 'R', tg(1), 0.6, 'flat'); };
  const pulseChest = (secs, amp = 0.07) => tween(secs, (k) => patient.userData.upper.scale.set(1, 1 + Math.sin(k * secs * 5) * amp, 1), (t) => t);
  const comp = async (n) => { for (let i = 0; i < n; i++) { sfx.pop(); await tween(0.52, (k) => { hero.userData.upper.rotation.x = LEAN + Math.sin(k * Math.PI) * 0.2; patient.userData.upper.scale.y = 1 - Math.sin(k * Math.PI) * 0.1; press = Math.sin(k * Math.PI); }); } };

  function kid(opts) {
    const o = Object.assign({ x: 350, y: 240, s: 1, mood: 'happy', shirt: '#4aa3ff', shorts: '#4a89d6', skin: '#f6c28b' }, opts);
    const M = o.mood;
    const mouth = M === 'ouch' ? `<ellipse cx="0" cy="-45" rx="10" ry="7" fill="#7a2f45"/>` :
                  M === 'sad' ? `<path d="M-12 -40 Q0 -48 12 -40" stroke="#2a2244" stroke-width="3" fill="none" stroke-linecap="round"/>` :
                  M === 'shout' ? `<ellipse cx="0" cy="-42" rx="16" ry="14" fill="#7a2f45" stroke="#2a2244" stroke-width="2"/>` :
                  M === 'worried' ? `<ellipse cx="0" cy="-45" rx="9" ry="4" fill="#7a2f45"/>` :
                  `<path d="M-12 -48 Q0 -38 12 -48" stroke="#2a2244" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    const mouth2 = M === 'ouch' ? `<ellipse cx="0" cy="-38" rx="9" ry="6" fill="#7a2f45"/>` :
                   M === 'sad' ? `<path d="M-10 -34 Q0 -40 10 -34" stroke="#2a2244" stroke-width="3" fill="none" stroke-linecap="round"/>` :
                   M === 'shout' ? `<ellipse cx="0" cy="-36" rx="13" ry="11" fill="#7a2f45" stroke="#2a2244" stroke-width="2"/>` :
                   M === 'worried' ? `<ellipse cx="0" cy="-38" rx="8" ry="3" fill="#7a2f45"/>` :
                   `<path d="M-10 -40 Q0 -32 10 -40" stroke="#2a2244" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    return `<g transform="translate(${o.x},${o.y}) scale(${o.s})">
      ${o.extraBack || ''}
      <!-- legs -->
      <rect x="-18" y="85" width="14" height="55" fill="${o.skin}" stroke="#2a2244" stroke-width="3" rx="3"/>
      <rect x="4" y="85" width="14" height="55" fill="${o.skin}" stroke="#2a2244" stroke-width="3" rx="3"/>
      <!-- shoes -->
      <ellipse cx="-11" cy="146" rx="14" ry="7" fill="#6a4030" stroke="#2a2244" stroke-width="2"/>
      <ellipse cx="11" cy="146" rx="14" ry="7" fill="#6a4030" stroke="#2a2244" stroke-width="2"/>
      <!-- shorts -->
      <rect x="-28" y="55" width="56" height="35" fill="${o.shorts}" stroke="#2a2244" stroke-width="3" rx="4"/>
      <!-- body -->
      <rect x="-32" y="-5" width="64" height="70" fill="${o.shirt}" stroke="#2a2244" stroke-width="3" rx="10"/>
      <!-- (no heart badge on the chest) -->
      <!-- arms -->
      ${o.armsL || `<rect x="-46" y="0" width="14" height="55" fill="${o.skin}" stroke="#2a2244" stroke-width="3" rx="6"/>`}
      ${o.armsR || `<rect x="32" y="0" width="14" height="55" fill="${o.skin}" stroke="#2a2244" stroke-width="3" rx="6"/>`}
      <!-- neck connecting head to torso -->
      <rect x="-10" y="-18" width="20" height="16" fill="${o.skin}" stroke="#2a2244" stroke-width="3"/>
      <!-- head (smaller, properly proportioned) -->
      <circle cx="0" cy="-52" r="38" fill="${o.skin}" stroke="#2a2244" stroke-width="4"/>
      <!-- hair cap (covers crown and a bit down the sides) -->
      ${o.hair || `<path d="M-36 -58 Q-38 -85 0 -90 Q38 -85 36 -58 Q30 -78 0 -82 Q-30 -78 -36 -58 Z" fill="#8b4513"/>`}
      <!-- eyes -->
      <circle cx="-13" cy="-55" r="3.6" fill="#1a1420"/>
      <circle cx="13" cy="-55" r="3.6" fill="#1a1420"/>
      <!-- small natural nose -->
      <circle cx="0" cy="-45" r="3.4" fill="#e0a072" stroke="#2a2244" stroke-width="2"/>
      ${mouth2}
      ${o.extraFront || ''}
    </g>`;
  }
  const BG = '#f6ecd8';
  const BG_ACCENT = '#e3cf9d';
  function scene(_bg, inside, caption) {
    return `<svg viewBox="0 0 700 700" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet"><rect width="700" height="700" fill="${BG}"/>${inside}<rect x="40" y="610" width="620" height="60" rx="18" fill="#fff" stroke="${BG_ACCENT}" stroke-width="4"/><text x="350" y="648" text-anchor="middle" font-family="Fredoka,sans-serif" font-size="22" font-weight="700" fill="#2a2244">${caption}</text></svg>`;
  }
  const bubble = (x, y, w, h, text, color) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff" stroke="#2a2244" stroke-width="3" rx="16"/><text x="${x + w/2}" y="${y + h/2 + 8}" text-anchor="middle" font-family="Fredoka,sans-serif" font-size="22" font-weight="700" fill="${color || '#e94435'}">${text}</text>`;

  function lyingKid(x, y) {
    return `<g transform="translate(${x},${y})">
      <!-- round head -->
      <circle cx="0" cy="0" r="40" fill="#f6c28b" stroke="#2a2244" stroke-width="4"/>
      <!-- Hair on the LEFT SIDE of the head only (the back of a face-up head
           points AWAY from the body). Lies flat against the ground side; NEVER
           crosses onto the face at the top. -->
      <path d="M-40 -8 Q-44 -28 -28 -34 L-14 -20 L-14 20 Q-28 24 -40 -8 Z" fill="#8b4513"/>
      <!-- NOSE bump sticking cleanly UP out of the top of the head -->
      <path d="M-4 -38 Q-10 -58 6 -58 Q 12 -46 10 -38 Z" fill="#f6c28b" stroke="#2a2244" stroke-width="3" stroke-linejoin="round"/>
      <!-- Closed eye on the face side -->
      <path d="M 0 -16 Q 10 -10 20 -16" stroke="#2a2244" stroke-width="3.5" fill="none" stroke-linecap="round"/>
      <!-- Small gentle smile -->
      <path d="M 8 6 Q 18 12 26 6" stroke="#2a2244" stroke-width="3" fill="none" stroke-linecap="round"/>
      <!-- neck connecting to the torso -->
      <rect x="30" y="-10" width="20" height="24" fill="#f6c28b" stroke="#2a2244" stroke-width="3"/>
      <!-- body shirt -->
      <rect x="44" y="-32" width="120" height="64" fill="#4aa3ff" stroke="#2a2244" stroke-width="3" rx="14"/>
      <!-- near arm resting across the tummy -->
      <rect x="70" y="8" width="70" height="16" fill="#f6c28b" stroke="#2a2244" stroke-width="3" rx="6"/>
      <circle cx="140" cy="16" r="10" fill="#ffc4b0" stroke="#2a2244" stroke-width="3"/>
      <!-- shorts -->
      <rect x="164" y="-28" width="50" height="56" fill="#4a89d6" stroke="#2a2244" stroke-width="3" rx="6"/>
      <!-- single visible leg + shoe (far leg hidden behind near leg) -->
      <rect x="214" y="-6" width="60" height="22" fill="#f6c28b" stroke="#2a2244" stroke-width="3" rx="6"/>
      <ellipse cx="282" cy="4" rx="18" ry="10" fill="#6a4030" stroke="#2a2244" stroke-width="3"/>
    </g>`;
  }

  /** Kneeling helper: proper proportions. Head + torso + bent legs + arms. */
  function kneelKid(x, y, opts = {}) {
    const o = Object.assign({ s: 1, shirt: '#3ed07a', skin: '#f6c28b', shorts: '#4a89d6' }, opts);
    return `<g transform="translate(${x},${y}) scale(${o.s})">
      <!-- folded lower legs resting under the body -->
      <ellipse cx="0" cy="70" rx="55" ry="22" fill="${o.shorts}" stroke="#2a2244" stroke-width="3"/>
      <ellipse cx="-18" cy="78" rx="18" ry="10" fill="#6a4030" stroke="#2a2244" stroke-width="2.5"/>
      <ellipse cx="18" cy="78" rx="18" ry="10" fill="#6a4030" stroke="#2a2244" stroke-width="2.5"/>
      <!-- torso (leaning slightly forward) -->
      <rect x="-34" y="-30" width="68" height="85" fill="${o.shirt}" stroke="#2a2244" stroke-width="3" rx="12"/>
      <!-- arms resting on thighs / forward -->
      <rect x="-50" y="-18" width="16" height="60" fill="${o.skin}" stroke="#2a2244" stroke-width="3" rx="6" transform="rotate(-15 -50 -18)"/>
      <rect x="34" y="-18" width="16" height="60" fill="${o.skin}" stroke="#2a2244" stroke-width="3" rx="6" transform="rotate(15 50 -18)"/>
      <!-- neck connecting head to torso -->
      <rect x="-10" y="-42" width="20" height="16" fill="${o.skin}" stroke="#2a2244" stroke-width="3"/>
      <!-- head -->
      <circle cx="0" cy="-75" r="38" fill="${o.skin}" stroke="#2a2244" stroke-width="4"/>
      <path d="M-36 -80 Q-38 -108 0 -112 Q38 -108 36 -80 Q30 -100 0 -104 Q-30 -100 -36 -80 Z" fill="#8b4513"/>
      <circle cx="-13" cy="-78" r="3.6" fill="#1a1420"/>
      <circle cx="13" cy="-78" r="3.6" fill="#1a1420"/>
      <circle cx="0" cy="-68" r="3.4" fill="#e0a072" stroke="#2a2244" stroke-width="2"/>
      <path d="M-10 -60 Q0 -52 10 -60" stroke="#2a2244" stroke-width="3" fill="none" stroke-linecap="round"/>
    </g>`;
  }

  const STEP_ILLS = {
    // WHAT IS FIRST AID
    'what:0': () => scene('#e94435', kid({x: 350, y: 420, mood: 'happy'}), 'First aid is help for someone hurt or upset'),
    'what:1': () => scene('#e94435',
      kid({x: 180, y: 420, s: 0.7}) + kid({x: 300, y: 400, s: 0.85, shirt: '#ff7aa8', shorts: '#8a6a4a'}) + kid({x: 430, y: 400, s: 0.85, shirt: '#3ed07a', shorts: '#2a2244'}) + kid({x: 560, y: 420, s: 0.7, shirt: '#ffd23f', shorts: '#4a89d6'}),
      'We can all help family, friends and neighbours'),
    'what:2': () => scene('#e94435',
      kid({x: 350, y: 420, mood: 'happy'}) +
      `<g font-family="Fredoka,sans-serif" font-weight="700" fill="#ffd23f" font-size="40"><text x="150" y="110">⭐</text><text x="540" y="110">⭐</text><text x="100" y="250">⭐</text><text x="590" y="250">⭐</text></g>`,
      'Well done! That is good first aid 🌟'),

    // WAYS TO GET HELP
    'help:0': () => scene('#e94435', kid({x: 350, y: 430, mood: 'shout',
      armsL: `<path d="M-50 -30 Q-80 -50 -65 -75 L-35 -55 Z" fill="#f6c28b" stroke="#2a2244" stroke-width="3"/>`,
      armsR: `<path d="M50 -30 Q80 -50 65 -75 L35 -55 Z" fill="#f6c28b" stroke="#2a2244" stroke-width="3"/>`}) +
      `<text x="350" y="90" text-anchor="middle" font-family="Fredoka,sans-serif" font-size="70" font-weight="700" fill="#ffd23f" stroke="#2a2244" stroke-width="3">HELP!</text>`,
      'Shout HELP as loud as you can'),
    'help:1': () => scene('#e94435',
      kid({x: 220, y: 430, s: 0.85, mood: 'worried',
        armsR: `<path d="M35 10 L85 -20 Q90 -30 80 -32 L45 -15 Z" fill="#f6c28b" stroke="#2a2244" stroke-width="3"/>`}) +
      kid({x: 470, y: 430, s: 0.85, shirt: '#8a6a4a', shorts: '#2a2244', hair: `<path d="M-36 -58 Q-38 -85 0 -90 Q38 -85 36 -58 Q30 -78 0 -82 Q-30 -78 -36 -58 Z" fill="#2a2244"/>`}),
      'Run and get an adult'),
    'help:2': () => scene('#3ed07a',
      kid({x: 250, y: 430, armsR: `<rect x="37" y="-45" width="18" height="40" fill="#f6c28b" stroke="#2a2244" stroke-width="3" rx="6"/><rect x="35" y="-85" width="22" height="48" fill="#2a2244" rx="4"/><rect x="38" y="-80" width="16" height="30" fill="#7cf0c0"/>`}) +
      bubble(430, 70, 230, 70, '123 help', '#e94435'),
      'Call 123 - ask for an ambulance'),
    'help:3': () => scene('#3ed07a',
      kid({x: 200, y: 430, armsR: `<rect x="37" y="-45" width="18" height="40" fill="#f6c28b" stroke="#2a2244" stroke-width="3" rx="6"/><rect x="35" y="-85" width="22" height="48" fill="#2a2244" rx="4"/><rect x="38" y="-80" width="16" height="30" fill="#7cf0c0"/>`}) +
      bubble(400, 60, 260, 50, '🧒 My name is…', '#4aa3ff') +
      bubble(400, 130, 260, 50, '📍 I am at the park', '#3ed07a') +
      bubble(400, 200, 260, 50, '🤕 My friend fell', '#ff9d5c'),
      'Say your NAME, WHERE you are, WHAT happened'),
    'help:4': () => scene('#e94435',
      kid({x: 200, y: 410, s: 0.85, mood: 'worried'}) +
      kid({x: 400, y: 430, s: 0.6, hair: `<path d="M-36 -58 Q-38 -85 0 -90 Q38 -85 36 -58 Q30 -78 0 -82 Q-30 -78 -36 -58 Z" fill="#2a2244"/>`,
        armsR: `<path d="M35 10 L55 60 Q60 70 50 72 L30 20 Z" fill="#f6c28b" stroke="#2a2244" stroke-width="3"/>`}) +
      `<path d="M490 320 L580 260" stroke="#ffd23f" stroke-width="6" stroke-dasharray="8,8"/>` +
      kid({x: 580, y: 390, s: 0.6, shirt: '#8a6a4a', shorts: '#2a2244', hair: `<path d="M-36 -58 Q-38 -85 0 -90 Q38 -85 36 -58 Q30 -78 0 -82 Q-30 -78 -36 -58 Z" fill="#2a2244"/>`}),
      'A friend can fetch an adult while you stay'),

    // EMERGENCY
    'emergency:0': () => scene('#3ed07a',
      kid({x: 220, y: 430, s: 0.85, mood: 'worried'}) +
      kid({x: 470, y: 430, s: 0.85, shirt: '#8a6a4a', shorts: '#2a2244', hair: `<path d="M-36 -58 Q-38 -85 0 -90 Q38 -85 36 -58 Q30 -78 0 -82 Q-30 -78 -36 -58 Z" fill="#2a2244"/>`}),
      'Tell an adult what has happened'),
    'emergency:1': () => scene('#3ed07a',
      kid({x: 250, y: 430, armsR: `<rect x="37" y="-45" width="18" height="40" fill="#f6c28b" stroke="#2a2244" stroke-width="3" rx="6"/><rect x="35" y="-95" width="26" height="55" fill="#2a2244" rx="6"/><rect x="38" y="-90" width="20" height="38" fill="#7cf0c0"/>`}) +
      bubble(430, 100, 220, 70, '1 2 3', '#e94435'),
      'Dial 123 on the phone'),
    'emergency:2': () => scene('#3ed07a',
      kid({x: 200, y: 420, s: 0.9,
        armsR: `<rect x="37" y="-45" width="18" height="40" fill="#f6c28b" stroke="#2a2244" stroke-width="3" rx="6"/><rect x="35" y="-85" width="22" height="48" fill="#2a2244" rx="4"/><rect x="38" y="-80" width="16" height="30" fill="#7cf0c0"/>`}) +
      `<rect x="370" y="250" width="280" height="110" rx="18" fill="#fff" stroke="#2a2244" stroke-width="4"/>
       <rect x="360" y="280" width="30" height="50" rx="6" fill="#ff4b6e"/>
       <rect x="380" y="300" width="250" height="30" rx="15" fill="#4aa3ff"/>
       <circle cx="440" cy="370" r="14" fill="#2a2244"/><circle cx="580" cy="370" r="14" fill="#2a2244"/>
       <circle cx="630" cy="265" r="22" fill="#ff4b6e"/><text x="630" y="272" text-anchor="middle" font-family="Fredoka,sans-serif" font-size="22" fill="#fff" font-weight="700">🚨</text>`,
      'Help is on the way! 🚑'),

    // BLEEDING
    'bleeding:0': () => scene('#3ed07a',
      kid({x: 350, y: 420, mood: 'sad',
        armsR: `<rect x="37" y="-5" width="18" height="60" fill="#f6c28b" stroke="#2a2244" stroke-width="3" rx="8"/><rect x="25" y="55" width="40" height="14" fill="#fff" stroke="#2a2244" stroke-width="2"/><rect x="42" y="56" width="10" height="12" fill="#ff7aa8"/>`}) +
      `<circle cx="300" cy="340" r="8" fill="#c2213e"/>`,
      'Small cut: cover with a plaster'),
    'bleeding:1': () => scene('#3ed07a',
      kid({x: 350, y: 420, mood: 'ouch',
        armsR: `<rect x="37" y="-5" width="18" height="60" fill="#f6c28b" stroke="#2a2244" stroke-width="3" rx="8"/><rect x="20" y="52" width="50" height="22" fill="#fff" stroke="#2a2244" stroke-width="2" rx="4"/><rect x="42" y="54" width="12" height="18" fill="#ff7aa8"/>`}) +
      `<circle cx="300" cy="350" r="10" fill="#c2213e"/><circle cx="315" cy="365" r="6" fill="#c2213e"/>`,
      'Big cut: wrap a bandage, press tight'),
    'bleeding:2': () => scene('#3ed07a',
      kid({x: 240, y: 420, s: 0.9, armsR: `<rect x="37" y="-5" width="18" height="60" fill="#f6c28b" stroke="#2a2244" stroke-width="3" rx="8"/><rect x="10" y="55" width="60" height="20" fill="#6fe0d2" stroke="#2a2244" stroke-width="2" rx="3"/>`}) +
      `<rect x="400" y="200" width="200" height="140" fill="#6fe0d2" stroke="#2a2244" stroke-width="3" rx="6"/><text x="500" y="280" text-anchor="middle" font-family="Fredoka,sans-serif" font-size="22" font-weight="700" fill="#2a2244">A towel</text>` +
      `<text x="500" y="310" text-anchor="middle" font-family="Fredoka,sans-serif" font-size="20" font-weight="600" fill="#2a2244">or scarf</text>`,
      'No bandage? Use a clean towel or scarf'),
    'bleeding:3': () => scene('#3ed07a',
      kid({x: 220, y: 430, s: 0.85, mood: 'worried'}) +
      kid({x: 470, y: 430, s: 0.85, shirt: '#8a6a4a', shorts: '#2a2244', hair: `<path d="M-36 -58 Q-38 -85 0 -90 Q38 -85 36 -58 Q30 -78 0 -82 Q-30 -78 -36 -58 Z" fill="#2a2244"/>`}),
      'Get help from an adult or call 123'),

    // NOSE BLEED
    'nose:0': () => scene('#fff5fa',
      `<rect x="280" y="320" width="140" height="20" fill="#8a6a4a"/><rect x="285" y="335" width="10" height="100" fill="#8a6a4a"/><rect x="405" y="335" width="10" height="100" fill="#8a6a4a"/>` +
      kid({x: 350, y: 370, s: 0.9, mood: 'sad'}),
      'Sit down and stay calm'),
    'nose:1': () => scene('#fff5fa',
      kid({x: 350, y: 420, mood: 'sad',
        armsR: `<path d="M37 -5 Q10 -40 -5 -50 Q-15 -55 -18 -48 Q0 -35 20 -20 L50 10 Z" fill="#f6c28b" stroke="#2a2244" stroke-width="3"/>`,
        extraFront: `<circle cx="0" cy="-45" r="4" fill="#c2213e"/><path d="M0 -40 Q-2 -25 0 -10 Q2 -25 0 -40Z" fill="#c2213e"/>`}),
      'Lean forward, pinch the soft part 10 minutes'),
    'nose:2': () => scene('#fff5fa',
      kid({x: 220, y: 430, s: 0.85, mood: 'worried'}) +
      kid({x: 470, y: 430, s: 0.85, shirt: '#8a6a4a', shorts: '#2a2244', hair: `<path d="M-36 -58 Q-38 -85 0 -90 Q38 -85 36 -58 Q30 -78 0 -82 Q-30 -78 -36 -58 Z" fill="#2a2244"/>`}),
      'If bleeding does not stop, get help'),
    'nose:3': () => scene('#fff5fa',
      kid({x: 250, y: 420, mood: 'sad'}) +
      `<text x="520" y="150" font-family="Fredoka,sans-serif" font-size="48" font-weight="700" fill="#e94435">🚫</text><text x="520" y="200" font-family="Fredoka,sans-serif" font-size="20" font-weight="700" fill="#2a2244">Do NOT blow</text><text x="520" y="230" font-family="Fredoka,sans-serif" font-size="20" font-weight="700" fill="#2a2244">or pick</text>`,
      'Do not blow or pick - it may start again'),

    // BURN
    'burn:0': () => scene('#e94435',
      kid({x: 350, y: 420, mood: 'ouch',
        armsR: `<rect x="37" y="-5" width="18" height="50" fill="#f6c28b" stroke="#2a2244" stroke-width="3" rx="8"/><circle cx="46" cy="50" r="14" fill="#ff5c3c" stroke="#2a2244" stroke-width="3"/>`}),
      'Ouch! Something hot - a burn'),
    'burn:1': () => scene('#e94435',
      // Sink basin + faucet + water column
      `<rect x="200" y="420" width="190" height="110" fill="#dfe6ee" stroke="#2a2244" stroke-width="3" rx="12"/>
       <rect x="280" y="360" width="20" height="60" fill="#8f9aab" stroke="#2a2244" stroke-width="3"/>
       <rect x="255" y="350" width="70" height="20" fill="#8f9aab" stroke="#2a2244" stroke-width="3"/>
       <rect x="283" y="375" width="14" height="105" fill="#6fe0d2"/>` +
      // Hero stands right beside the sink
      kid({x: 500, y: 430, s: 0.85, mood: 'worried',
        armsL: `<g></g>`}) +
      `<!-- the arm itself: outline + skin stroke -->
       <path d="M465 426 Q400 450 320 468" stroke="#2a2244" stroke-width="22" fill="none" stroke-linecap="round"/>
       <path d="M465 426 Q400 450 320 468" stroke="#f6c28b" stroke-width="17" fill="none" stroke-linecap="round"/>
       <!-- hand: palm (rounded square) centred at the end of the arm -->
       <rect x="282" y="456" width="42" height="34" rx="12" fill="#f6c28b" stroke="#2a2244" stroke-width="3"/>
       <!-- four fingers pointing LEFT from the palm toward the water stream -->
       <rect x="260" y="458" width="26" height="7" rx="3" fill="#f6c28b" stroke="#2a2244" stroke-width="2"/>
       <rect x="256" y="466" width="30" height="7" rx="3" fill="#f6c28b" stroke="#2a2244" stroke-width="2"/>
       <rect x="260" y="474" width="26" height="7" rx="3" fill="#f6c28b" stroke="#2a2244" stroke-width="2"/>
       <rect x="266" y="482" width="20" height="7" rx="3" fill="#f6c28b" stroke="#2a2244" stroke-width="2"/>
       <!-- thumb on top of the palm -->
       <path d="M298 456 Q294 442 304 440 Q314 446 312 456 Z" fill="#f6c28b" stroke="#2a2244" stroke-width="2.5" stroke-linejoin="round"/>` +
      // 10-minute badge
      `<circle cx="600" cy="140" r="42" fill="#fff" stroke="#2a2244" stroke-width="3"/>
       <text x="600" y="150" text-anchor="middle" font-family="Fredoka,sans-serif" font-size="20" font-weight="700" fill="#e94435">10 min</text>`,
      'Cold running water on the burn, 10 minutes'),
    'burn:2': () => scene('#e94435',
      `<path d="M240 300 L300 460 L540 460 L600 300 Z" fill="#4aa3ff" stroke="#2a2244" stroke-width="4"/>
       <ellipse cx="420" cy="300" rx="180" ry="26" fill="#6fe0d2" stroke="#2a2244" stroke-width="3"/>
       <ellipse cx="420" cy="310" rx="150" ry="18" fill="#8aeadd"/>` +
      // Forearm coming from off-screen top, plunging straight down
      `<rect x="400" y="60" width="42" height="240" fill="#f6c28b" stroke="#2a2244" stroke-width="4" rx="20"/>
       <!-- water ripple where the arm enters -->
       <ellipse cx="420" cy="302" rx="42" ry="8" fill="#ffffff" opacity="0.7"/>
       <ellipse cx="420" cy="302" rx="62" ry="10" fill="none" stroke="#ffffff" stroke-width="3" opacity="0.6"/>` +
      `<!-- palm (rounded square) -->
       <rect x="388" y="310" width="64" height="55" rx="18" fill="#ffc4b0" stroke="#2a2244" stroke-width="3"/>
       <!-- four fingers pointing DOWN below the palm -->
       <rect x="392" y="360" width="13" height="40" rx="6" fill="#ffc4b0" stroke="#2a2244" stroke-width="3"/>
       <rect x="408" y="360" width="13" height="46" rx="6" fill="#ffc4b0" stroke="#2a2244" stroke-width="3"/>
       <rect x="424" y="360" width="13" height="44" rx="6" fill="#ffc4b0" stroke="#2a2244" stroke-width="3"/>
       <rect x="440" y="360" width="13" height="38" rx="6" fill="#ffc4b0" stroke="#2a2244" stroke-width="3"/>
       <!-- thumb on the LEFT side of the palm -->
       <path d="M388 326 Q372 328 370 346 Q374 360 390 358 Z" fill="#ffc4b0" stroke="#2a2244" stroke-width="3" stroke-linejoin="round"/>
       <!-- small red burn mark on the back of the palm -->
       <circle cx="420" cy="336" r="7" fill="#ff5c3c" stroke="#c2213e" stroke-width="2"/>` +
      // bubbles rising from the submerged hand
      `<circle cx="365" cy="360" r="4" fill="#ffffff" opacity="0.8"/>
       <circle cx="478" cy="370" r="5" fill="#ffffff" opacity="0.8"/>
       <circle cx="350" cy="390" r="3" fill="#ffffff" opacity="0.8"/>
       <circle cx="490" cy="400" r="4" fill="#ffffff" opacity="0.8"/>` +
      // small "10 min" badge in the corner
      `<circle cx="600" cy="140" r="42" fill="#fff" stroke="#2a2244" stroke-width="3"/>
       <text x="600" y="150" text-anchor="middle" font-family="Fredoka,sans-serif" font-size="20" font-weight="700" fill="#e94435">10 min</text>`,
      'No tap? Use a bucket or bowl of cold water'),
    'burn:3': () => scene('#e94435',
      kid({x: 350, y: 420, mood: 'worried',
        armsR: `<rect x="37" y="-5" width="18" height="50" fill="#f6c28b" stroke="#2a2244" stroke-width="3" rx="8"/><rect x="25" y="40" width="42" height="16" fill="#8a6a4a"/>`}) +
      `<text x="120" y="110" font-family="Fredoka,sans-serif" font-size="56" font-weight="700" fill="#ffd23f">🚫</text><text x="100" y="170" font-family="Fredoka,sans-serif" font-size="20" font-weight="700" fill="#fff">Don't pull off</text><text x="100" y="200" font-family="Fredoka,sans-serif" font-size="20" font-weight="700" fill="#fff">stuck things</text>`,
      'Do NOT remove anything stuck to the burn'),

    // BUMP
    'bump:0': () => scene('#3ed07a',
      kid({x: 350, y: 420, mood: 'ouch',
        extraBack: `<ellipse cx="-20" cy="-120" rx="22" ry="16" fill="#ffa07a" stroke="#c2213e" stroke-width="3"/>`,
        armsL: `<path d="M-45 10 Q-80 -50 -60 -115" stroke="#f6c28b" stroke-width="20" fill="none" stroke-linecap="round"/><path d="M-80 -115 Q-110 -140 -70 -155 Q-55 -140 -55 -115 Z" fill="#6fe0d2" stroke="#2a2244" stroke-width="3"/>`}),
      'Hold something cool on the sore spot'),
    'bump:1': () => scene('#3ed07a',
      kid({x: 350, y: 410, mood: 'sad',
        extraBack: `<ellipse cx="-22" cy="-125" rx="22" ry="16" fill="#ffa07a" stroke="#c2213e" stroke-width="3"/>`,
        armsL: `<path d="M-45 5 Q-85 -55 -65 -120" stroke="#f6c28b" stroke-width="20" fill="none" stroke-linecap="round"/>
                <rect x="-95" y="-155" width="70" height="55" fill="#6fe0d2" stroke="#2a2244" stroke-width="3" rx="10"/>
                <rect x="-80" y="-145" width="40" height="30" fill="#eaf4ff" stroke="#2a2244" stroke-width="2" rx="4"/>
                <text x="-60" y="-125" text-anchor="middle" font-family="Fredoka,sans-serif" font-size="14" font-weight="700" fill="#4aa3ff">ICE</text>`}) +
      `<text x="500" y="100" font-family="Fredoka,sans-serif" font-size="22" font-weight="700" fill="#fff">towel</text>
       <path d="M490 108 Q440 130 400 150" stroke="#fff" stroke-width="3" fill="none"/>
       <text x="80" y="100" font-family="Fredoka,sans-serif" font-size="22" font-weight="700" fill="#fff">ice</text>
       <path d="M95 110 Q140 125 175 135" stroke="#fff" stroke-width="3" fill="none"/>`,
      'Wrap ice in a towel - hold it on the bump'),
    'bump:2': () => scene('#3ed07a',
      // LEFT: wrong - bare ice straight on skin (prohibition sign)
      kid({x: 175, y: 450, s: 0.7, mood: 'ouch',
        armsL: `<path d="M-45 5 Q-70 -40 -55 -90" stroke="#f6c28b" stroke-width="18" fill="none" stroke-linecap="round"/>
                <rect x="-75" y="-115" width="40" height="30" fill="#eaf4ff" stroke="#2a2244" stroke-width="2" rx="4"/>
                <text x="-55" y="-95" text-anchor="middle" font-family="Fredoka,sans-serif" font-size="13" font-weight="700" fill="#4aa3ff">ICE</text>`}) +
      // small red X badge off to the side (not over the character)
      `<circle cx="80" cy="240" r="38" fill="#fff" stroke="#ff4b6e" stroke-width="8"/>
       <path d="M58 218 L102 262 M102 218 L58 262" stroke="#ff4b6e" stroke-width="8" stroke-linecap="round"/>
       <!-- clear label BELOW the character, in dark text -->
       <text x="175" y="590" text-anchor="middle" font-family="Fredoka,sans-serif" font-size="22" font-weight="700" fill="#b03">bare ice on skin</text>` +
      // RIGHT: correct - ice wrapped in a towel (green check)
      kid({x: 525, y: 450, s: 0.7, mood: 'happy',
        armsL: `<path d="M-45 5 Q-70 -40 -55 -90" stroke="#f6c28b" stroke-width="18" fill="none" stroke-linecap="round"/>
                <rect x="-80" y="-120" width="50" height="40" fill="#6fe0d2" stroke="#2a2244" stroke-width="3" rx="6"/>
                <rect x="-70" y="-110" width="30" height="22" fill="#eaf4ff" stroke="#2a2244" stroke-width="2" rx="3"/>
                <text x="-55" y="-93" text-anchor="middle" font-family="Fredoka,sans-serif" font-size="11" font-weight="700" fill="#4aa3ff">ICE</text>`}) +
      `<circle cx="620" cy="240" r="38" fill="#3ed07a" stroke="#fff" stroke-width="6"/>
       <text x="620" y="254" text-anchor="middle" font-family="Fredoka,sans-serif" font-size="40" font-weight="700" fill="#fff">✓</text>
       <text x="525" y="590" text-anchor="middle" font-family="Fredoka,sans-serif" font-size="22" font-weight="700" fill="#2a7a3a">wrap it first</text>`,
      'Never put ice straight on skin, wrap it first'),
  };

  const CHOKE_ILLS = {
    cough: scene('#f6ecd8',
      kid({ x: 350, y: 430, s: 0.75, mood: 'ouch', shirt: '#3ed07a',
        armsL: `<rect x="-42" y="-30" width="14" height="40" fill="#f6c28b" stroke="#2a2244" stroke-width="3" rx="6" transform="rotate(-50 -42 -30)"/>`,
        armsR: `<rect x="28" y="-30" width="14" height="40" fill="#f6c28b" stroke="#2a2244" stroke-width="3" rx="6" transform="rotate(50 42 -30)"/>` }) +
      // Cough speech bubble sits just above the character's head
      `<text x="350" y="310" text-anchor="middle" font-family="Fredoka,sans-serif" font-size="30" font-weight="700" fill="#b03">Cough! Cough!</text>` +
      // short motion-lines flaring out from the mouth area
      `<path d="M280 360 L255 340 M290 345 L270 320 M420 360 L445 340 M410 345 L430 320" stroke="#ff4b6e" stroke-width="4" stroke-linecap="round" fill="none"/>`,
      'If they are coughing, let them try to cough it out'),

    slaps: scene('#f6ecd8',
      // victim seen from behind: head + torso only, centered
      `<g transform="translate(350,340)">
        <!-- back of head (hair wraps most of it) -->
        <circle cx="0" cy="0" r="60" fill="#f6c28b" stroke="#2a2244" stroke-width="4"/>
        <path d="M-58 2 Q-54 -58 0 -62 Q54 -58 58 2 Q44 -22 0 -26 Q-44 -22 -58 2 Z" fill="#8b4513"/>
        <!-- a hint of ears -->
        <ellipse cx="-58" cy="6" rx="6" ry="10" fill="#e0a072" stroke="#2a2244" stroke-width="2"/>
        <ellipse cx="58" cy="6" rx="6" ry="10" fill="#e0a072" stroke="#2a2244" stroke-width="2"/>
        <!-- neck + big back/torso -->
        <rect x="-18" y="56" width="36" height="24" fill="#f6c28b" stroke="#2a2244" stroke-width="3"/>
        <rect x="-90" y="78" width="180" height="180" fill="#3ed07a" stroke="#2a2244" stroke-width="4" rx="22"/>
      </g>` +
      `<path d="M560 230 Q520 350 440 430" stroke="#2a2244" stroke-width="22" fill="none" stroke-linecap="round"/>
       <path d="M560 230 Q520 350 440 430" stroke="#f6c28b" stroke-width="17" fill="none" stroke-linecap="round"/>
       <!-- Smooth open hand, drawn as ONE continuous path (palm + four finger
            bumps + thumb) - no more blocky separate rectangles. Hand lands on
            the UPPER BACK between the shoulders, below the hairline. -->
       <path d="M378 410
                Q372 418 378 432
                L378 466
                Q380 480 392 486
                Q404 490 418 486
                Q434 482 440 468
                L442 432
                Q446 418 436 410
                L420 410
                Q414 402 404 402
                Q390 402 384 410 Z"
             fill="#f6c28b" stroke="#2a2244" stroke-width="3" stroke-linejoin="round"/>
       <!-- subtle finger-separation grooves on the knuckle side -->
       <path d="M390 460 L390 484 M402 462 L402 488 M416 462 L416 486"
             stroke="#2a2244" stroke-width="1.5" fill="none" stroke-linecap="round"/>
       <!-- thumb bump on the LEFT side of the palm -->
       <path d="M378 420 Q362 420 362 434 Q362 446 378 442 Z"
             fill="#f6c28b" stroke="#2a2244" stroke-width="2.5" stroke-linejoin="round"/>` +
      // impact burst around where the hand strikes the upper back
      `<g stroke="#ff4b6e" stroke-width="4" stroke-linecap="round" fill="none">
         <path d="M378 408 L362 394"/>
         <path d="M372 430 L352 430"/>
         <path d="M448 428 L468 428"/>
         <path d="M442 412 L458 396"/>
       </g>`,
      'Stand behind them and slap 5 times between the shoulders'),

    squeeze: scene('#f6ecd8',
      `<rect x="260" y="200" width="180" height="200" fill="#3ed07a" stroke="#2a2244" stroke-width="4" rx="22"/>
       <rect x="252" y="400" width="196" height="50" fill="#4a89d6" stroke="#2a2244" stroke-width="4" rx="10"/>` +
      `<path d="M140 340 Q220 310 310 340" stroke="#2a2244" stroke-width="26" fill="none" stroke-linecap="round"/>
       <path d="M140 340 Q220 310 310 340" stroke="#f6c28b" stroke-width="20" fill="none" stroke-linecap="round"/>
       <path d="M560 340 Q480 310 390 340" stroke="#2a2244" stroke-width="26" fill="none" stroke-linecap="round"/>
       <path d="M560 340 Q480 310 390 340" stroke="#f6c28b" stroke-width="20" fill="none" stroke-linecap="round"/>
       <!-- two fists meeting in the center -->
       <circle cx="330" cy="340" r="22" fill="#ffc4b0" stroke="#2a2244" stroke-width="3"/>
       <circle cx="370" cy="340" r="22" fill="#ffc4b0" stroke="#2a2244" stroke-width="3"/>` +
      // squeeze arrows pointing inward toward the fists
      `<path d="M110 380 l40 -20" stroke="#ff4b6e" stroke-width="6" stroke-linecap="round" fill="none" marker-end="url(#ah2)"/>
       <path d="M590 380 l-40 -20" stroke="#ff4b6e" stroke-width="6" stroke-linecap="round" fill="none" marker-end="url(#ah2)"/>
       <defs><marker id="ah2" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#ff4b6e"/></marker></defs>` +
      `<text x="350" y="500" text-anchor="middle" font-family="Fredoka,sans-serif" font-size="22" font-weight="700" fill="#ff4b6e">SQUEEZE</text>`,
      'Put your arms around their tummy and squeeze 5 times'),

    collapse: scene('#f6ecd8',
      kid({ x: 520, y: 460, s: 0.9, mood: 'shout', shirt: '#4aa3ff',
        armsL: `<path d="M-45 -5 Q-80 -60 -55 -115" stroke="#2a2244" stroke-width="22" fill="none" stroke-linecap="round"/>
                <path d="M-45 -5 Q-80 -60 -55 -115" stroke="#f6c28b" stroke-width="17" fill="none" stroke-linecap="round"/>` }) +
      // Cartoon cloud bubble with the message
      `<g>
         <!-- cloud shape: a series of overlapping circles forming the fluffy edge -->
         <path d="M110 300
                  C 90 300 80 280 100 270
                  C 90 240 130 220 160 240
                  C 170 210 230 210 240 240
                  C 280 230 300 260 280 280
                  C 300 300 280 330 260 320
                  C 260 340 220 350 200 330
                  C 170 350 130 340 130 320
                  C 110 325 95 315 110 300 Z"
               fill="#ffffff" stroke="#2a2244" stroke-width="4" stroke-linejoin="round"/>
         <!-- tail circles on the LEFT, coming from off-frame (not from the helper) -->
         <circle cx="90"  cy="340" r="10" fill="#ffffff" stroke="#2a2244" stroke-width="3"/>
         <circle cx="60"  cy="360" r="6"  fill="#ffffff" stroke="#2a2244" stroke-width="3"/>
         <!-- text inside the cloud -->
         <text x="200" y="265" text-anchor="middle" font-family="Fredoka,sans-serif" font-size="20" font-weight="700" fill="#2a2244">If they</text>
         <text x="200" y="290" text-anchor="middle" font-family="Fredoka,sans-serif" font-size="20" font-weight="700" fill="#2a2244">go quiet,</text>
         <text x="200" y="315" text-anchor="middle" font-family="Fredoka,sans-serif" font-size="22" font-weight="800" fill="#ff4b6e">CALL for help!</text>
       </g>` +
      // HELP! text above the hero's raised hand
      `<text x="470" y="320" text-anchor="middle" font-family="Fredoka,sans-serif" font-size="42" font-weight="700" fill="#ff4b6e" stroke="#2a2244" stroke-width="2">HELP!</text>` +
      // phone icon in the top-right corner
      `<circle cx="620" cy="140" r="42" fill="#ffd23f" stroke="#2a2244" stroke-width="3"/>
       <text x="620" y="156" text-anchor="middle" font-family="Fredoka,sans-serif" font-size="36" fill="#2a2244">📞</text>`,
      'If they go quiet, shout HELP and call an adult'),
  };

  const ACT = {
    async comfort(r) { await arm(hero, 'R', [-1.3, 0, 0.5], 0.5); say(patient, 'Sniff…', 1000, '#8aa0ff'); await wait(0.6); patient.userData.setMood('happy'); sfx.good(); spark(patient.position.clone().add(V(0, 3, 0)), [0xff7aa8, 0xffffff]); await arm(hero, 'R', DOWN_R, 0.5); },
    async wave(r) { hero.rotation.y = 0.15; grown.rotation.y = -0.25; friend.rotation.y = 0.25; patient.rotation.y = -0.1; say(hero, 'Hi!', 1500, '#4aa3ff'); const w = (k, s) => { k.userData.busyArms = true; return tween(1.6, (t) => k.userData.armR.rotation.set(0, 0, 2.2 + Math.sin(t * 22 + s) * 0.25), (t) => t); }; await Promise.all([w(hero, 0), w(grown, 1), w(friend, 2), w(patient, 3)]); },
    async cheer(r) { sfx.win(); hud.confetti(40); const y0 = hero.position.y; arms(hero, UP_L, UP_R, 0.3); await tween(1.4, (k) => (hero.position.y = y0 + Math.abs(Math.sin(k * Math.PI * 3)) * 0.9)); },
    async shout(r) { await arms(hero, UP_L, UP_R, 0.4); hero.userData.setMood('ouch'); sfx.pop(); say(hero, 'HELP!', 2000, '#ff6b6b'); await tween(1.8, (k) => (hero.userData.upper.rotation.x = Math.sin(k * 12) * 0.05), (t) => t); },
    async getAdult(r) { const x0 = hero.position.x; await walk(hero, V(x0 + 3.5, A.hero.y, 0.4), 1.0, 1.2); say(hero, 'Come quick!', 1500, '#ff9d5c'); grown.visible = true; grown.position.set(10.5, A.grown.y, 0); grown.rotation.y = -1.4; await wait(0.4); await Promise.all([walk(grown, V(5.2, A.grown.y, 0.5), 1.4, -1.4), walk(hero, V(x0 + 1.0, A.hero.y, 0.4), 1.4, -1.1)]); chk(r); grown.userData.setMood('worried'); sfx.good(); say(grown, "I'll help!", 1500, '#3ed07a'); },
    async dial(r) { await phoneOnHero(); chk(r); await hud.phoneType('123'); chk(r); say(hero, 'Ambulance, please!', 2200, '#ff6b6b'); await wait(2.2); hud.hidePhone(); },
    async chips(r) { await phoneOnHero(); say(hero, '🧒 My name is…', 3800, '#4aa3ff', 3.6); await wait(1.1); hud.burst(hero, '📍 I am at the park', 3000, '#3ed07a', 5.0); await wait(1.1); hud.burst(hero, '🤕 My friend fell', 2200, '#ff9d5c', 6.4); await wait(2.2); },
    async chipsAmbulance(r) { await ACT.chips(r); chk(r); const amb = makeAmbulance(); amb.position.set(-18, A.hero.y, -3); G.add(amb); props.push(amb); sfx.siren(); tickers.push((t) => amb.userData.light.material.color.setHex(Math.floor(t * 6) % 2 ? 0xff4b5c : 0x5aa9ff)); await tween(2.2, (k) => (amb.position.x = -18 + k * 8)); patient.userData.setMood('happy'); },
    async friendGoes(r) { friend.visible = true; friend.position.set(-5, A.friend.y, 1.2); say(friend, "I'll get a grown-up!", 2000, '#b48cff'); await walk(friend, V(-11, A.friend.y, 1.2), 1.2, -1.5); grown.visible = true; grown.position.set(-12.5, A.grown.y, 0); await Promise.all([walk(friend, V(-6.4, A.friend.y, 1.2), 1.6, 1.4), walk(grown, V(-7.6, A.grown.y, 0.2), 1.6, 1.4)]); chk(r); say(hero, 'I stay with you', 1800, '#3ed07a'); },
    async plaster(r) { pointAt(injury, 0.3); const tgt = toLocal(injury); const p = addProp('bandage', tgt.clone().add(V(1.4, 0.9, 0.8)), 0.22); await wait(0.5); await arc(p, tgt.clone().add(V(0, 0.08, 0.1)), 0.9, 0.8); p.visible = false; const on = makePlaster(0.105, 0.1); const lower = patient.userData.armR.userData.forearm; on.position.set(0, lower.worldToLocal(injury.getWorldPosition(V())).y, 0); lower.add(on); props.push(on); sfx.good(); injury.visible = false; patient.userData.setMood('happy'); spark(tgt, [0xffc79a, 0xffffff]); },
    async bandage(r) {
      pointAt(injury, 0.3);
      const tgt = toLocal(injury);
      const p = addProp('roll', tgt.clone().add(V(1.4, 0.9, 0.8)), 0.5);
      await wait(0.4);
      await arc(p, tgt.clone().add(V(0, 0.2, 0.1)), 0.7, 0.6);
      p.visible = false; injury.visible = false;
      const band = makeBandage(0xff7aa8);
      band.position.set(0, -0.3, 0);
      patient.userData.armR.add(band); props.push(band);
      say(hero, 'Wrap it around the cut', 1800, '#ff7aa8');
      await band.userData.reveal();
      sfx.good();
      patient.userData.setMood('happy');
      await wait(0.6);
    },
    async towelScarf(r) {
      pointAt(injury, 0.3);
      say(hero, 'No bandage? Use a clean cloth', 2600, '#6fe0d2');
      await wait(1.6);
      injury.visible = false;
      const band = makeBandage(0x6fe0d2);
      band.position.set(0, -0.3, 0);
      patient.userData.armR.add(band); props.push(band);
      await band.userData.reveal();
      sfx.good();
      await wait(0.6);
    },
    async sitDown(r) { S.stool.visible = true; say(hero, 'Sit down. Stay calm.', 2200, '#4aa3ff'); await arm(hero, 'R', [-1.3, 0, 0.4], 0.5); patient.userData.setSit(true); await tween(0.8, (k) => { patient.position.y = A.patient.y + (0.22 - A.patient.y) * k; patient.position.z = -0.1 * k; }); patient.userData.upper.rotation.x = 0.05; sfx.good(); spark(patient.position.clone().add(V(0, 3, 0)), [0xbfe9ff, 0xffffff]); },
    async pinch(r) { pointAt(patient.userData.nose, 0.3); await tween(0.8, (k) => (patient.userData.upper.rotation.x = 0.05 + 0.3 * k)); ikHold(patient, 'R', () => noseSpot(patient), 0.7, HOLDS.nose); await wait(0.8); injury.visible = false; say(patient, 'Soft part!', 2200, '#4aa3ff'); sfx.good(); await wait(1.4); },
    async dontBlow(r) { const t = addProp('tissue', toLocal(patient.userData.nose, V(0.9, -0.3, 0.6)), 0.7); say(patient, '🚫 Don’t blow!', 2400, '#ff6b6b'); await wait(1.4); hud.burst(patient, '🚫 Don’t pick!', 2200, '#ff6b6b', 5.2); await wait(2.2); },
    async askLoud(r) { await walk(hero, V(-0.4, A.hero.y, -0.6), 0.9, 0); await kneelDown(hero, 0.5); say(hero, 'Are you alright?!', 2200, '#ff9d5c'); sfx.pop(); await wait(1.4); say(patient, 'Zzz…', 1800, '#9aa0b8', 2.4); await wait(1.6); },
    async shake(r) { pointAt(patient.userData.anchors.shoulderR, 0.38); say(hero, 'Hello?! Wake up!', 2000, '#ff9d5c'); for (const sd of [-1, 1]) ikHold(hero, sd < 0 ? 'L' : 'R', (t) => patient.userData.anchors[sd < 0 ? 'shoulderL' : 'shoulderR'].localToWorld(V(sd * 0.06, 0.12, 0.08 + Math.sin(t * 28) * 0.03)), 0.6, 'open'); await tween(2.2, (k) => { patient.rotation.z = Math.sin(k * 36) * 0.04; }, (t) => t); patient.rotation.z = 0; },
    async see(r) { pointAt(patient.userData.anchors.chest, 0.55); say(patient, '👀 SEE', 3000, '#4aa3ff', 2.6); await pulseChest(3.2); },
    async feel(r) { pointAt(patient.userData.anchors.chest, 0.55); ikHold(hero, 'R', () => patient.userData.anchors.mouth.localToWorld(V(0.3, 0.0, 0.14)), 0.7, 'open'); say(patient, '✋ FEEL', 3000, '#ff7aa8', 2.6); await pulseChest(3.2); },
    async hear(r) { pointAt(patient.userData.anchors.mouth, 0.3); await tween(0.7, (k) => (hero.userData.upper.rotation.x = LEAN + 0.2 * k)); say(patient, '👂 HEAR', 3000, '#3ed07a', 2.4); await pulseChest(3, 0.04); sfx.pop(); },
    async shoutPhone(r) { await arms(hero, UP_L, UP_R, 0.3); say(hero, 'HELP!', 1600, '#ff6b6b', 4.4); sfx.pop(); await wait(1.2); await arm(hero, 'L', DOWN_L, 0.3); await phoneOnHero(); await hud.phoneType('123'); chk(r); hud.hidePhone(); },
    async kneel(r) { await walk(hero, V(-0.4, A.hero.y, -0.6), 1.0, 0); await kneelDown(hero); hero.userData.upper.rotation.x = LEAN; say(hero, 'Kneel down', 1800, '#ff9d5c'); await wait(1.2); },
    async handsOnChest(r) { pointAt(patient.userData.anchors.chest, 0.45); stackHands(); say(hero, 'Hands on top of each other', 3200, '#ff4b6e'); await wait(3.2); },
    async compress(r) { pointAt(patient.userData.anchors.chest, 0.55); stackHands(); await wait(0.8); say(hero, 'Push down hard!', 2400, '#ff4b6e'); const more = comp(18); await wait(6); chk(r); await grownArrives(r); await more; patient.userData.upper.scale.set(1, 1, 1); say(grown, 'Great job! My turn now.', 2400, '#3ed07a'); sfx.good(); await wait(1.6); },
    async lookListenFeel(r) {
      pointAt(patient.userData.anchors.chest, 0.55); say(patient, '👀 LOOK at the chest', 2000, '#4aa3ff', 2.6); await wait(2); chk(r);
      await tween(0.6, (k) => (hero.userData.upper.rotation.x = LEAN + 0.2 * k)); say(patient, '👂 LISTEN', 2000, '#3ed07a', 2.6); await wait(2); chk(r);
      ikHold(hero, 'R', () => patient.userData.anchors.mouth.localToWorld(V(0.3, 0.0, 0.14)), 0.7, 'open'); say(patient, '✋ FEEL for breath', 2200, '#ff7aa8', 2.6); await wait(2.4);
    },
    async aed(r) {
      stackHands(); await wait(0.6); const more = comp(6);
      grown.visible = true; grown.position.set(8, A.grown.y, 0.8); const box = addProp('aed', V(7.3, 1.9, 1.3), 0.7);
      tickers.push(() => { if (box.userData.down) return; box.position.copy(grown.position).add(V(-0.7, 1.0, 0.5)); });
      await Promise.all([walk(grown, V(3.1, A.grown.y, -0.3), 2, -0.9), more]); chk(r);
      box.userData.down = true; await arc(box, V(0.6, 0.78, 2.1), 0.6, 0.5); sfx.pop();
      for (const [x, y] of [[-0.17, 0.2], [0.2, -0.12]]) { const pad = mesh(new THREE.BoxGeometry(0.2, 0.24, 0.02), lambert(0xffffff), x, y, x < 0 ? 0.06 : 0.11); pad.add(mesh(new THREE.BoxGeometry(0.1, 0.1, 0.01), basic(0x4aa3ff), 0, 0, 0.012)); patient.userData.anchors.chest.add(pad); props.push(pad); }
      await wait(0.5); say(box, '🔊 “Stand back!”', 2600, '#2f9e5a', 2.2);
      tickers.length = Math.max(0, tickers.length); hero.userData.setHand('L', 'relaxed'); hero.userData.setHand('R', 'relaxed'); ikHold(hero, 'L', () => hero.userData.upper.localToWorld(V(-0.35, 0.5, 0.4)), 0.4, 'open'); ikHold(hero, 'R', () => hero.userData.upper.localToWorld(V(0.35, 0.5, 0.4)), 0.4, 'open');
      const z0 = hero.position.z; await tween(0.8, (k) => { hero.position.z = z0 - 0.8 * k; hero.userData.setKneel(1 - k); hero.userData.upper.rotation.x = LEAN * (1 - k); }); await wait(1.8); chk(r);
      say(box, '🔊 “Keep pushing until help comes”', 2800, '#2f9e5a', 2.2); await wait(2.4);
    },
    async stillBreathing(r) { pointAt(patient.userData.anchors.chest, 0.55); say(patient, 'Zzz… 💨', 3400, '#4aa3ff', 2.6); await pulseChest(3.6, 0.05); sfx.good(); say(hero, 'Breathing!', 1800, '#3ed07a'); await wait(1.6); },
    async rollSide(r) {
      ikHold(hero, 'L', () => patient.userData.anchors.shoulderR.getWorldPosition(V()), 0.6, 'open'); ikHold(hero, 'R', () => patient.localToWorld(V(0.3, 1.0, 0.1)), 0.6, 'open');
      await wait(0.8); chk(r); say(hero, 'Gently, onto the side', 2400, '#8a7dff', 4.2); await tween(1.8, (k) => toSide(k)); sfx.good(); await wait(1.4);
    },
    async sideCheck(r) { pointAt(patient.userData.head, 0.85); say(patient, 'Head back a little', 2400, '#4aa3ff', 2.2); await wait(2.4); chk(r); pointAt(patient.userData.legs[1].shin, 0.4); say(patient, 'Knee bent', 2200, '#8a7dff', 2.2); await wait(2); },
    async sideCall(r) { await phoneOnHero(); chk(r); await hud.phoneType('123'); chk(r); hud.hidePhone(); say(hero, 'I am staying with you', 2400, '#3ed07a', 4.2); await pulseChest(2.6, 0.03); },
    async keepStill(r) { pointAt(injury, 0.35); say(patient, 'Ow! My arm!', 2000, '#ff6b6b', 3.2); await wait(2); say(hero, "Don't move it", 2200, '#4aa3ff'); await wait(1.8); },
    async cushionArm(r) {
      const up = patient.userData.upper, c = addProp('cushion', toLocal(up, V(1.6, 1.2, 1.2)), 0.42); await wait(0.6);
      await arc(c, toLocal(up, V(0.06, 0.1, 0.4)), 0.9, 0.5); up.attach(c); sfx.good(); patient.userData.setMood('sad'); say(patient, 'That feels better', 2200, '#3ed07a', 3.2); await wait(2.2);
    },
    async slingArm(r) {
      const up = patient.userData.upper, c = addProp('triangle', toLocal(up, V(1.6, 1.2, 1.2)), 0.8); await wait(0.6);
      await arc(c, toLocal(up, V(0.1, 0.4, 0.6)), 0.9, 0.5); c.visible = false; const s = makeSling(patient); props.push(s);
      patient.userData.setHand('L', 'relaxed'); ikHold(patient, 'L', () => up.localToWorld(V(-0.5, 0.16, 0.12)), 0.5, 'relaxed'); sfx.good(); patient.userData.setMood('happy'); say(patient, 'A sling!', 2200, '#8a7dff', 3.2); await wait(2.2);
    },
    async beeSting(r) {
      const b = addProp('bee', V(3, 5, 2), 0.8), at = () => toLocal(patient.userData.anchors.forearmMid, V(0, 0, 0.12)); tickers.push((t) => b.userData.wings.forEach((w, k) => (w.rotation.z = (k ? 1 : -1) * Math.sin(t * 45) * 0.6)));
      say(b, 'Bzzz!', 1600, '#ffb400', 0.9); const p0 = V(3, 5, 2), p1 = at(); await tween(1.8, (k) => { b.position.lerpVectors(p0, p1, k); b.position.y += Math.sin(k * 14) * 0.25 * (1 - k); b.rotation.y = -2.2; });
      SETUP.stung(); say(patient, 'Ouch!', 1800, '#ff6b6b', 3.2); sfx.bad(); pointAt(injury, 0.3); const p2 = V(-6, 6, 1); await tween(1.4, (k) => b.position.lerpVectors(p1, p2, k)); b.visible = false; await wait(0.8);
    },
    async scrape(r) {
      const at = (x, y = 0) => toLocal(patient.userData.anchors.forearmMid, V(x, y, 0.03)); pointAt(injury, 0.24);
      const c = addProp('bankcard', at(0.9), 0.22); await wait(0.6); c.rotation.set(-0.5, 0.2, 0); await tween(0.6, (k) => c.position.lerpVectors(at(0.9), at(0.22), k));
      for (let i = 0; i < 2; i++) { await tween(0.5, (k) => c.position.lerpVectors(at(0.22), at(-0.22), k)); sfx.pop(); if (i) { stinger.visible = false; } await tween(0.35, (k) => c.position.lerpVectors(at(-0.22), at(0.22), k)); }
      patient.userData.setMood('sad'); sfx.good(); say(patient, "It's out!", 2000, '#3ed07a', 3.2); await wait(1.8);
    },
    async washSting(r) {
      const p = toLocal(patient.userData.anchors.forearmMid), floor = 0.78, s = addProp('soap', p.clone().add(V(0.9, 0.7, 0.5)), 0.35); await wait(0.5); await arc(s, p.clone().add(V(0, 0.12, 0)), 0.6, 0.4);
      await tween(1, (k) => { s.position.x = p.x + Math.sin(k * 24) * 0.1; if (Math.random() < 0.2) spark(p, [0xffffff, 0xbfe9ff]); }, (t) => t); s.visible = false; chk(r);
      const tap = makeStandTap(p.y - floor + 0.6, p.y - floor - 0.6); tap.position.set(p.x, floor, p.z); G.add(tap); props.push(tap); await tween(0.4, (k) => tap.scale.setScalar(Math.max(0.01, k)));
      const w = tap.userData.water; w.visible = true; sfx.splash(); await tween(0.3, (k) => w.scale.set(1, Math.max(0.01, k), 1)); tickers.push((t) => w.scale.set(1 + Math.sin(t * 20) * 0.12, 1, 1)); say(patient, 'Soap and water', 2200, '#4aa3ff', 3.2); await wait(2.4); patient.userData.setMood('happy');
    },
    async coolSting(r) {
      const at = patient.userData.anchors.forearmMid, p = toLocal(at, V(0, 0, 0.05)), c = addProp('cloth', p.clone().add(V(1.1, 0.8, 0.6)), 0.24); await wait(0.5); await arc(c, p, 0.8, 0.4); c.visible = false; const wrap = makeClothWrap(0.135, 0.26); wrap.position.set(0, 0, -0.085); at.add(wrap); props.push(wrap); if (injury) injury.visible = false; sfx.good(); say(wrap, 'Cold cloth: 10 minutes', 3200, '#4aa3ff', 0.9); await wait(1.2); patient.userData.setMood('happy'); await wait(2);
    },
    async stingDanger(r) { redFace(); patient.userData.setMood('ouch'); say(patient, "I can't breathe well!", 2400, '#ff6b6b'); await wait(1.8); chk(r); await phoneOnHero(); await hud.phoneType('123'); chk(r); say(hero, 'Ambulance, please!', 2200, '#ff6b6b'); await wait(1.6); hud.hidePhone(); },
    async hotSigns(r) { say(patient, 'I feel dizzy…', 2400, '#ff9a3d', 3.2); await tween(3, (k) => { patient.rotation.z = Math.sin(k * 12) * 0.05; }, (t) => t); patient.rotation.z = 0; },
    async toShade(r) { addProp('umbrella', V(1.4, 0.78, -1.7), 1); say(hero, 'Come into the shade', 2400, '#4aa3ff'); hero.position.set(3.4, A.hero.y, 0.6); await wait(0.5); await walk(patient, V(0.9, A.patient.y, -0.2), 1.9, 0.4); chk(r); sfx.good(); await wait(1.4); },
    async feetUp(r) {
      const q0 = patient.quaternion.clone(), p0 = patient.position.clone(), p1 = V(0.9, 0.78 + LIE_UP, 0.4);
      await tween(1.2, (k) => { patient.quaternion.slerpQuaternions(q0, LYING, k); patient.position.lerpVectors(p0, p1, k); patient.userData.setLying(k); }); chk(r);
      const c = addProp('cushion', V(0.6, 0.78, 0.4), 0.6); c.rotation.y = Math.PI / 2; await tween(0.7, (k) => patient.userData.legs.forEach(({ leg }) => (leg.rotation.x = -0.3 * k))); c.position.y = 0.78; sfx.good(); say(c, 'Feet up', 2400, '#8a7dff', 1.8); await wait(2.2);
    },
    async drinkFan(r) {
      const cup = addProp('cup', V(0, 2.4, 1), 0.34); await wait(0.4); const mouth = () => patient.userData.anchors.mouth.localToWorld(V(0.02, -0.16, 0.16));
      ikHold(patient, 'R', () => patient.userData.anchors.mouth.localToWorld(V(0.14, -0.14, 0.12)), 0.7, 'grip'); await tween(0.7, (k) => cup.position.lerpVectors(V(0, 2.4, 1), G.worldToLocal(mouth()), k)); cup.rotation.x = -0.5; say(patient, 'Glug glug', 1800, '#4aa3ff', 3.2); await wait(1.8); chk(r);
      const fan = addProp('fan', V(0, 0, 0), 0.6); let wave = 0; ikHold(hero, 'R', () => hero.userData.upper.localToWorld(V(0.3 + wave * 0.12, 0.9, 0.62)), 0.5, 'grip');
      tickers.push((t) => { wave = Math.sin(t * 9); fan.position.copy(toLocal(hero.userData.armR.userData.hand, V(0, -0.1, 0.06))); fan.rotation.set(0, -0.8, wave * 0.3); });
      say(hero, 'Fan, fan, fan!', 2600, '#6fe0d2'); await wait(2.8); patient.userData.setMood('happy');
    },
    async heat123(r) { const k = addProp('clock', V(3.4, 3.4, 0), 0.9); say(k, '30 minutes', 2400, '#ff9a3d', 1.9); const [h1, h2] = k.userData.pivots; await tween(2.2, (e) => { h1.rotation.z = -e * Math.PI; h2.rotation.z = -e * 0.26; }, (t) => t); chk(r); await phoneOnHero(); await hud.phoneType('123'); chk(r); say(hero, 'Ambulance, please!', 2200, '#ff6b6b'); await wait(1.6); hud.hidePhone(); },
    async cough(r) { say(patient, 'Cough! Cough!', 2200, '#ff9d5c'); await tween(2.2, (k) => { patient.userData.upper.rotation.x = 0.3 + Math.sin(k * 30) * 0.06; }, (t) => t); },
    async slaps(r) {
      pointAt(patient.userData.anchors.back, 0.5);
      for (let i = 1; i <= 5; i++) {
        say(hero, tr('Slap {n}', { n: i }), 800, '#ffb400', 4.6);
        await tween(0.5, (k) => {
          slapBack = 1 - Math.sin(k * Math.PI);
        });
        sfx.pop();
        chk(r);
      }
    },
    async squeeze(r) {
      hero.position.set(0.2, A.hero.y, 0); // right behind, so the arms reach round the tummy
      pointAt(patient.userData.anchors.tummy, 0.5);
      let sq = 0;
      const tg = (sd) => () => patient.userData.anchors.tummy.localToWorld(V(sd * 0.09, 0, 0.06 - 0.12 * sq));
      ikHold(hero, 'L', tg(-1), 0.8, 'fist');
      ikHold(hero, 'R', tg(1), 0.8, 'fist');
      await wait(1.2);
      for (let i = 1; i <= 5; i++) {
        say(hero, tr('Squeeze {n}', { n: i }), 800, '#ffb400', 4.6);
        sfx.pop();
        await tween(0.55, (k) => {
          sq = Math.sin(k * Math.PI);
          hero.userData.upper.rotation.x = 0.2 + 0.12 * sq;
          patient.userData.upper.rotation.x = 0.3 + 0.08 * sq;
        });
        chk(r);
      }
      insetKey = 'patientFace';
      const c = addProp('candy', toLocal(patient.userData.anchors.mouth), 0.7);
      await arc(c, V(3.4, 0.9, 1.3), 0.8, 1.2);
      patient.userData.setMood('happy');
      patient.userData.upper.rotation.x = 0;
      // the patient can now lower their hands from the throat
      patient.userData.busyArms = false;
      say(patient, 'I can breathe!', 2200, '#3ed07a');
      sfx.good();
      await wait(2);
    },
    async collapseHelp(r) { hero.visible = true; hero.position.set(-3, A.hero.y, 0.2); hero.rotation.y = 0.4; await tween(1.0, (k) => { patient.rotation.x = -k * Math.PI / 2; patient.position.y = A.patient.y + 0.45 * k; }); say(hero, 'HELP!', 1600, '#ff6b6b', 4.4); await arms(hero, UP_L, UP_R, 0.3); await wait(1.2); await grownArrives(r); },
    async ouchBurn(r) { pointAt(patient.userData.armR.userData.hand, 0.3); say(patient, 'Ouch! Hot!', 2200, '#ff7a3d'); await tween(2, (k) => { injury.scale.setScalar(1 + Math.sin(k * 30) * 0.15); }, (t) => t); },
    async coolTap(r) {
      const hp = toLocal(patient.userData.armR.userData.hand, V(0, -0.1, 0.05));
      pointAt(patient.userData.armR.userData.hand, 0.3);
      const sinkG = new THREE.Group(); G.add(sinkG); props.push(sinkG);
      const metal = phong(0xdfe6ee, { shininess: 80 });
      const top = hp.y + 1.0;
      sinkG.add(mesh(new THREE.CylinderGeometry(0.09, 0.09, top - 0.78, 14), metal, hp.x + 0.75, 0.78 + (top - 0.78) / 2, hp.z));
      sinkG.add(mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.75, 14), metal, hp.x + 0.375, top, hp.z).rotateZ(Math.PI / 2));
      sinkG.add(mesh(new THREE.SphereGeometry(0.1, 12, 10), metal, hp.x + 0.75, top, hp.z));
      sinkG.add(mesh(new THREE.CylinderGeometry(0.1, 0.07, 0.14, 14), metal, hp.x, top - 0.07, hp.z));
      sinkG.add(mesh(new THREE.BoxGeometry(0.34, 0.1, 0.34), lambert(0xff6b6b), hp.x + 0.75, top + 0.2, hp.z)); // red/blue handle
      const bowlY = hp.y - 0.85;
      const bowl = mesh(new THREE.CylinderGeometry(0.75, 0.5, 0.35, 28, 1, true), lambert(0xffffff, { side: THREE.DoubleSide }), hp.x, bowlY, hp.z);
      sinkG.add(bowl, mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.04, 28), lambert(0xffffff), hp.x, bowlY - 0.17, hp.z));
      const pool = mesh(new THREE.CylinderGeometry(0.68, 0.48, 0.05, 28), phong(COLORS.water, { transparent: true, opacity: 0.85 }), hp.x, bowlY - 0.05, hp.z);
      sinkG.add(pool);
      const len = (top - 0.14) - (bowlY - 0.05);
      const stream = mesh(new THREE.CylinderGeometry(0.05, 0.05, len, 12), phong(COLORS.water, { transparent: true, opacity: 0.8 }), hp.x, bowlY - 0.05 + len / 2, hp.z);
      sinkG.add(stream);
      for (let n = 0; n < 6; n++) { // little drops falling in the stream
        const d = mesh(new THREE.SphereGeometry(0.035, 8, 6), basic(0xffffff), hp.x, 0, hp.z); sinkG.add(d);
        tickers.push((t) => { const k = ((t * 1.4 + n / 6) % 1); d.position.y = top - 0.14 - k * len; d.position.x = hp.x + (n % 2 ? 0.07 : -0.07); });
      }
      stream.scale.set(0.01, 1, 0.01); sinkG.scale.setScalar(0.001);
      await tween(0.5, (k) => sinkG.scale.setScalar(Math.max(0.001, k)));
      sfx.splash();
      await tween(0.4, (k) => stream.scale.set(k, 1, k));
      tickers.push((t) => stream.scale.set(1 + Math.sin(t * 20) * 0.08, 1, 1 + Math.sin(t * 20) * 0.08));
      say(patient, 'Cold running water', 3800, '#4aa3ff', 3.4);
      const clock = addProp('clock', V(hp.x + 2.0, hp.y + 1.0, hp.z), 0.8); say(clock, '10 minutes', 3800, '#ff9d5c', 2.4);
      const [h1, h2] = clock.userData.pivots, beads = clock.userData.beads; let lit = 0;
      await tween(3.8, (k) => { h1.rotation.z = -k * Math.PI * 12; h2.rotation.z = -k * Math.PI; while (lit < Math.floor(k * 12)) { beads[lit++].material.color.setHex(COLORS.green); } }, (t) => t);
      injury.material.color.setHex(0xffc4b0); patient.userData.setMood('happy'); sfx.good(); await wait(0.8);
    },
    async bucket(r) {
      const hp = toLocal(patient.userData.armR.userData.hand, V(0, -0.1, 0.05));
      pointAt(patient.userData.armR.userData.hand, 0.3);
      const b = addProp('bucket', V(hp.x, hp.y - 0.95, hp.z), 0.55);
      say(b, 'A bucket of cold water', 3600, '#4aa3ff', 2.2);
      await wait(0.7); await arm(patient, 'R', [-1.0, 0, 0.45], 0.8);
      const hpn = toLocal(patient.userData.armR.userData.hand, V(0, -0.1, 0.05)); b.position.set(hpn.x, hpn.y - 0.7, hpn.z);
      sfx.splash(); await wait(1.6); injury.material.color.setHex(0xffc4b0); patient.userData.setMood('happy'); sfx.good(); await wait(1.2);
    },
    async dontRemove(r) { say(patient, '🚫 Leave it on!', 2600, '#ff6b6b', 3.2); await wait(1.4); await grownArrives(r); },
    async coolBump(r) { pointAt(injury, 0.4); const t = addProp('cloth', V(-0.6, 2.4, 1.2), 0.4); await wait(0.3); await arc(t, toLocal(patient.userData.head, V(0.3, 0.42, 0.72)), 0.9, 0.5); injury.visible = false; patient.userData.setMood('happy'); sfx.good(); say(t, 'Ahh, cool!', 2000, '#6fe0d2', 1.6); await wait(1.6); },
    async wrapIce(r) { const t = addProp('cloth', V(-0.9, 2.3, 0.9), 0.6); const i = addProp('ice', V(0.4, 2.9, 0.9), 0.5); await wait(0.6); await arc(i, V(-0.9, 2.55, 0.9), 0.7, 0.6); i.scale.setScalar(0.3); t.scale.set(0.7, 0.9, 0.7); say(t, 'Ice wrapped in a towel', 3000, '#6fe0d2', 2.6); sfx.good(); await wait(2.4); },
    async noIce(r) { const i = addProp('ice', V(-0.9, 2.6, 0.9), 0.5); say(i, '🚫 Never straight on skin!', 3600, '#ff6b6b', 2.2); await wait(2.4); await grownArrives(r); },
  };

  // ---- cameras (third person up close, or the hero's eyes) ----
  function focus(key) {
    const w = (o, off) => (off ? o.localToWorld(off.clone()) : o.getWorldPosition(V()));
    const P = patient.userData, Hh = hero.userData;
    switch (key) {
      case 'hero': return { look: w(Hh.head), dist: 6.5, dir: V(0.2, 0.15, 1) };
      case 'phone': return { look: w(Hh.head, V(0.6, -0.4, 0)), dist: 5.5, dir: V(-0.5, 0.15, 1) };
      case 'face': return { look: w(P.head, V(0, -0.5, 0)), dist: 6.2, dir: V(0.2, 0.15, 1) };
      case 'arm': return { look: w(P.armR.userData.forearm, V(0, -0.2, 0)), dist: 2.7, dir: V(0.1, 0.45, 1) };
      case 'hands': return { look: w(P.armR.userData.hand, V(0, 0.6, 0)), dist: 4.8, dir: V(0.1, 0.2, 1) };
      case 'chest': return { look: w(P.upper, V(0, 0.55, 0.4)), dist: 5.2, dir: V(0.1, 0.5, 1) };
      case 'shoulder': return { look: w(P.upper, V(0, 0.9, 0.3)), dist: 5.2, dir: V(0.1, 0.5, 1) };
      case 'chokeFront': return { look: w(P.upper, V(0, 0.7, 0)), dist: 7.5, dir: V(0.3, 0.15, 1.1) };
      case 'chokeBack': return { look: w(P.upper, V(0, 0.9, -0.1)), dist: 7.5, dir: V(-0.15, 0.15, 1.1) };
      case 'side': return { look: w(P.upper, V(0, 0.6, 0)).add(V(-1, 0, 0)), dist: 7, dir: V(0.05, 0.25, 1) };
      case 'floor': return { look: S.pos.clone().add(V(0.2, 3.0, 0)), dist: 9.2, dir: V(0.08, 0.35, 1) }; // someone lying down, and the whole helper
      default: return { look: S.pos.clone().add(V(0, 2.4, 0)), dist: 14.5, dir: V(0.05, 0.3, 1) };
    }
  }
  function camTarget(key) {
    const f = focus(key);
    if (view.fp) {
      const hq = hero.userData.head.getWorldQuaternion(new THREE.Quaternion());
      const gaze = V(0, -0.18, 1).normalize().applyQuaternion(hq);
      const eye = hero.userData.head.getWorldPosition(V()).add(V(0, 0.04, 0.6).applyQuaternion(hq));
      let dir = gaze;
      if (key !== 'hero' && key !== 'phone' && key !== 'wide') { // glance toward what the lesson is showing, never back at the kid's own body
        const toT = f.look.clone().sub(eye).normalize();
        dir = gaze.clone().lerp(toT, 0.6).normalize();
      }
      return { pos: eye, look: eye.clone().add(dir.multiplyScalar(4)) };
    }
    if (key === 'floor' || key === 'wide' || key === 'chest' || key === 'shoulder') f.dist *= Math.min(1.7, Math.max(1, 0.82 / camera.aspect)); // step back on a tall phone screen
    f.look.y -= f.dist * 0.17; // keeps the subject above the caption card
    return { pos: f.look.clone().add(f.dir.normalize().multiplyScalar(f.dist)), look: f.look };
  }
  function limits() { controls.minDistance = 1.5; controls.maxDistance = 40; controls.minPolarAngle = 0.05; controls.maxPolarAngle = Math.PI - 0.1; controls.minAzimuthAngle = -Infinity; controls.maxAzimuthAngle = Infinity; }
  async function goCam(key, secs = 1.0) {
    camKey = key; limits();
    camera.fov = view.fp ? 80 : 45; camera.updateProjectionMatrix(); // wider lens in first person
    const t = camTarget(key);
    if (view.fp) { controls.enabled = false; await flyCamera(t.pos, t.look, secs); controls.enabled = false; } else { await flyCamera(t.pos, t.look, secs); controls.enabled = true; }
  }
  addUpdater(() => { // first-person: stay glued to the hero's eyes
    if (!active || !view.fp || !topic) return;
    const t = camTarget(camKey);
    camera.position.lerp(t.pos, 0.25); controls.target.lerp(t.look, 0.25);
  });
  function applyView() {
    hero.userData.setHeadVisible(true);
    if (active && topic) goCam(camKey, 0.8);
  }

  // ---- playing a lesson ----
  // The lessons play as 3D scenes. Set this to true to show the flat drawings (STEP_ILLS) instead.
  const FLAT_DRAWINGS = false;
  async function playStep() {
    const r = ++run;
    cancelTweens(); // the step we are leaving must not keep moving people around
    const T = TUT.topics[topic], st = T.steps[stepIdx];
    reset();
    let illSvg = null;
    const stepKey = `${T.id}:${stepIdx}`;
    if (!FLAT_DRAWINGS) {
      // 3D scene: nothing to draw
    } else if (STEP_ILLS[stepKey]) {
      illSvg = STEP_ILLS[stepKey]();
    } else if (T.id === 'choking') {
      const k = st.act === 'cough' ? 'cough' : st.act === 'slaps' ? 'slaps' : st.act === 'squeeze' ? 'squeeze' : 'collapse';
      illSvg = CHOKE_ILLS[k];
    }
    if (illSvg) {
      hud.showIllustration(illSvg);
      hud.setCaption({
        chip: `${T.emoji} ${tr(T.title)}`, text: st.cap, note: st.note, step: stepIdx, total: T.steps.length,
        nextLabel: stepIdx === T.steps.length - 1 ? 'Done ✔' : 'Next ▶',
        onBack: () => { if (stepIdx > 0) { stepIdx--; playStep(); } },
        onReplay: () => playStep(),
        onNext: () => { if (stepIdx < T.steps.length - 1) { stepIdx++; playStep(); } else { done.add(T.id); try { localStorage.setItem('fah-learned', JSON.stringify([...done])); } catch (e) { /* ignore */ } sfx.win(); openTopics(); } },
      });
      insetKey = null;
      return;
    }
    hud.hideIllustration();
    (SETUP[st.setup] || (() => {}))();
    if (st.cam === 'hero') hero.rotation.y = 0.2; // face the camera, so raised arms do not hide the face
    hud.setCaption({
      chip: `${T.emoji} ${tr(T.title)}`, text: st.cap, note: st.note, step: stepIdx, total: T.steps.length,
      nextLabel: stepIdx === T.steps.length - 1 ? 'Done ✔' : 'Next ▶',
      onBack: () => { if (stepIdx > 0) { stepIdx--; playStep(); } },
      onReplay: () => playStep(),
      onNext: () => { if (stepIdx < T.steps.length - 1) { stepIdx++; playStep(); } else { done.add(T.id); try { localStorage.setItem('fah-learned', JSON.stringify([...done])); } catch (e) { /* ignore */ } sfx.win(); openTopics(); } },
    });
    insetKey = st.zoom || null; insetFrame.firstChild.textContent = st.zoomLabel ? '🔍 ' + tr(st.zoomLabel) : tr('🔍 Close-up');
    try {
      await goCam(st.cam);
      chk(r);
      await wait(0.3); chk(r);
      await ACT[st.act](r);
    } catch (e) { if (e !== ABORT) throw e; }
  }

  function openTopics() {
    run++; cancelTweens(); reset(); topic = null; active = true;
    hud.hideCaption(); hud.clearBursts(); hud.hideSay();
    hud.hideIllustration();
    hud.viewBtn.classList.remove('hidden');
    S.group.visible = true;
    camKey = 'wide'; limits();
    flyCamera(S.pos.clone().add(V(0, 9, 22)), S.pos.clone().add(V(0, 2.5, 0)), 1.5);
    hud.showTopics({ topics: TUT.topics, done, onPick: (i) => { topic = i; stepIdx = 0; playStep(); }, onBack: () => { stop(); onMenu && onMenu(); } });
  }
  let onMenu = null;
  function stop() { hud.hideIllustration && hud.hideIllustration(); hero.userData.setHeadVisible(true); camera.fov = 45; camera.updateProjectionMatrix(); run++; if (active) cancelTweens(); active = false; topic = null; hud.hideCaption(); hud.clearBursts(); hud.hidePhone(); hud.viewBtn.classList.add('hidden'); controls.enabled = true; }
  try { JSON.parse(localStorage.getItem('fah-learned') || '[]').forEach((x) => done.add(x)); } catch (e) { /* ignore */ }

  return { renderInset, dbg: () => { const f = focus(camKey); return JSON.stringify({ key: camKey, look: f.look, t: camTarget(camKey) }); }, playAt(t, i) { topic = t; stepIdx = i; active = true; hud.viewBtn.classList.remove('hidden'); return playStep(); }, preview, openAt(t, menuCb) { onMenu = menuCb; hud.showHomeBar(true); S.group.visible = true; return this.playAt(t, 0); }, open(menuCb) { onMenu = menuCb; hud.showHomeBar(true); openTopics(); }, stop, applyView, setHero, getHero, reset, isActive: () => active, hasTopic: () => topic !== null, openTopics, backToTopics: openTopics };
}
