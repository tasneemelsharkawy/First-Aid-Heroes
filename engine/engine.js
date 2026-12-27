// Game engine: connects Hero Town (hub) to the levels with a simple step-by-step state machine.
// Every step = show a few items on the wooden tray -> player clicks one -> right: action plays, wrong: gentle hint.
import * as THREE from 'three';
import LEVELS from '../levels/levels.json';
import { makeKid, makeGrownup, makeDoctor, LIE_UP } from '../characters/characters.js';
import { buildHero, look, dreamJob, friendFor, tell } from '../characters/hero.js';
import { ikQuats, holdQuats, moveArm, armNow, earSpot, HOLDS } from '../characters/reach.js';
import { view } from './view.js';
import { tr } from '../i18n/lang.js';
import { makeItem, setHover, makeAmbulance, makePlaster, makeStandTap, makeSling, makeClothWrap } from '../items/items.js';
import { tween, wait, cancelTweens, sparkles, addUpdater, easeInOut, easeOutBack } from '../animations/animations.js';
import { COLORS } from '../materials/palette.js';
import { lambert, phong, basic, mesh } from '../materials/materials.js';
import { STAGE_POS } from '../town/town.js';
import { pushGame } from '../maze/patients.js';
import { sfx } from '../hud/sound.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const HUB_CAM = { pos: V(0, 72, 86), look: V(0, 0, 13) };
const CAST = [
  { helper: 4, mood: 'ouch' },
  { helper: 3, mood: 'sad' },
  { helper: 0, mood: 'worried' },
  { helper: 1, mood: 'ouch' },
  { helper: 4, mood: 'ouch' },
  { helper: 2, mood: 'ouch' },
  { helper: 0, mood: 'ouch' },
  { helper: 3, mood: 'ouch' },
];
const PIN_COLORS = ['#ffb400', '#ff6fa3', '#4aa3ff', '#2fbf71', '#ff4b6e', '#ff8a2b', '#8a6bff', '#e0a100'];
const LYING = new THREE.Euler(-Math.PI / 2, Math.PI / 2, 0, 'YXZ');
/** In these levels the grown-up is not there at first: the child has to call them. */
const comesLater = (i) => LEVELS.levels[i].steps.some((s) => s.action === 'callGrownup' || s.action === 'callHelp');
const ABORT = new Error('aborted');
const GROWN_SPOT = (st) => new THREE.Vector3(0, st.anchors.grownup.y, -4);

export function createEngine({ scene, camera, controls, stages, hud }) {
  const state = {
    mode: 'title', stars: LEVELS.levels.map(() => 0), run: 0, picking: false, resolvePick: null,
    items: [], hovered: null, autoPlay: false,
  };
  try { // progress is saved only as a convenience; the game works without it
    const saved = JSON.parse(localStorage.getItem('fah-progress') || 'null');
    if (saved) state.stars = state.stars.map((s, i) => saved.stars[i] || 0); // older saves have fewer levels
  } catch (e) { /* ignore */ }
  const save = () => { try { localStorage.setItem('fah-progress', JSON.stringify({ stars: state.stars })); } catch (e) { /* ignore */ } };

  /** A level opens when the one before it is done; some are open from the start. */
  const isOpen = (i) => i === 0 || !!LEVELS.levels[i].open || state.stars[i] > 0 || state.stars[i - 1] > 0;

  // ----- characters live on each stage all the time (so the town feels alive) -----
  const people = [];
  stages.forEach((st, i) => {
    const patient = makeKid({ character: friendFor(LEVELS.levels[i].who) });
    patient.position.copy(st.anchors.patient);
    patient.rotation.y = 0.35;
    const helper = makeGrownup(CAST[i].helper); // the grown-up
    helper.position.copy(comesLater(i) ? st.anchors.grownupStart : GROWN_SPOT(st));
    helper.rotation.y = -0.7;
    helper.visible = !comesLater(i);
    const hero = buildHero(); // the child's own hero does the first aid
    hero.position.copy(st.anchors.grownup);
    hero.rotation.y = -0.6;
    st.group.add(patient, helper, hero);
    st.patient = patient; st.helper = helper; st.hero = hero; st.base = st.group.children.length;
    people.push(patient, helper, hero);
  });
  addUpdater((t) => people.forEach((p) => p.userData.update(t)));
  function setHero() { // rebuild the child's hero on all stages after the look changed
    stages.forEach((st, n) => {
      const who = friendFor(LEVELS.levels[n].who);
      if (st.patient.userData.character !== who) { // nobody meets themselves
        const was = st.patient, p = makeKid({ character: who }); p.position.copy(was.position); p.rotation.copy(was.rotation);
        was.removeFromParent(); st.group.add(p); st.patient = p; people[people.indexOf(was)] = p;
      }
      const old = st.hero; const i = people.indexOf(old);
      const h = buildHero(); h.position.copy(old.position); h.rotation.copy(old.rotation);
      old.removeFromParent(); st.group.add(h); st.hero = h; people[i] = h;
    });
  }

  // ----- helpers -----
  /** Call before every screen change: stops the level that is playing, wherever it had got to. */
  function leaveLevel() {
    state.run++;
    cancelTweens();
    if (state.resolvePick) { state.resolvePick(null); state.resolvePick = null; }
  }
  const toLocal = (st, obj) => st.group.worldToLocal(obj.getWorldPosition(V()));

  /** The view over the whole town. */
  function flyToTown(secs) {
    const far = Math.min(1.75, Math.max(1, 0.86 / camera.aspect)), pos = HUB_CAM.look.clone().add(HUB_CAM.pos.clone().sub(HUB_CAM.look).multiplyScalar(far));
    if (scene.fog) { scene.fog.near = 110 * far; scene.fog.far = 220 * far; }
    return flyCamera(pos, HUB_CAM.look, secs);
  }
  let flight = 0; // only the newest camera move may steer, so two moves never fight
  function flyCamera(pos, look, secs = 1.6) {
    const p0 = camera.position.clone(), t0 = controls.target.clone();
    const id = ++flight;
    controls.enabled = false;
    return tween(secs, (k) => { if (id !== flight) return; camera.position.lerpVectors(p0, pos, k); controls.target.lerpVectors(t0, look, k); }).then(() => { if (id === flight) controls.enabled = true; });
  }
  function setControlLimits(level) {
    controls.minDistance = level ? 12 : 25;
    controls.maxDistance = level ? 42 : 200;
    controls.minPolarAngle = level ? 0.35 : 0.2;
    controls.maxPolarAngle = level ? 1.38 : 1.35;
    controls.minAzimuthAngle = level ? -0.9 : -Infinity;
    controls.maxAzimuthAngle = level ? 0.9 : Infinity;
  }

  /** Moves an object in an arc (a little hop) to a target in stage coordinates. */
  function arc(obj, target, secs = 0.8, height = 2) {
    const from = obj.position.clone();
    return tween(secs, (k) => { obj.position.lerpVectors(from, target, k); obj.position.y += Math.sin(k * Math.PI) * height; });
  }
  const fadeOut = (obj, secs = 0.35) => { const s0 = obj.scale.x; return tween(secs, (k) => obj.scale.setScalar(Math.max(0.001, s0 * (1 - k)))).then(() => obj.removeFromParent()); };
  const pulse = (obj, times = 2) => tween(0.5 * times, (k) => obj.scale.setScalar(obj.userData.base * (1 + Math.sin(k * Math.PI * 2 * times) * 0.18)), (t) => t);

  function spawnBurst(st, localPos, colors) {
    const w = st.group.localToWorld(localPos.clone());
    sparkles(scene, w, 16, colors);
  }

  // ----- moving people and their hands -----
  /** Keeps a hand on a moving spot (fn returns a world point) until letGo or the end of the level. */
  function hold(c, kid, side, fn, pose, secs = 0.6) {
    kid.userData.busyArms = true; kid.userData.setHand(side, pose);
    c.holds = c.holds.filter((h) => h.kid !== kid || h.side !== side);
    c.holds.push({ kid, side, fn, from: armNow(kid, side), t0: null, secs });
  }
  function restArms(kid) {
    for (const s of ['L', 'R']) { const a = kid.userData['arm' + s]; kid.userData.setHand(s, 'relaxed'); a.rotation.set(0, 0, s === 'L' ? -0.12 : 0.12); a.userData.forearm.rotation.set(a.userData.restBend, 0, 0); }
    kid.userData.busyArms = false;
  }
  const letGo = (c, kid) => { c.holds = c.holds.filter((h) => h.kid !== kid); restArms(kid); };
  /** Walks through the points, looking where it goes, then turns to face `ry`. */
  async function walkTo(kid, points, ry, speed = 4.5) {
    for (const to of points) {
      const from = kid.position.clone(), far = Math.hypot(to.x - from.x, to.z - from.z);
      if (far < 0.05) continue;
      kid.rotation.y = Math.atan2(to.x - from.x, to.z - from.z);
      await tween(Math.max(0.3, far / speed), (k) => kid.position.lerpVectors(from, to, k), (t) => t);
    }
    kid.rotation.y = ry;
  }
  const FLOOR = 0.75;
  const chestX = (c) => c.patient.position.x - 1.7;   // someone lying down has the head to the left

  // ----- injuries (small pieces added to the patient; removed when the level ends) -----
  function addInjury(c) {
    const { patient, L } = c;
    const u = patient.userData;
    patient.userData.setMood(CAST[c.index].mood);
    const add = (parent, obj) => { parent.add(obj); c.extras.push(obj); return obj; };
    if (L.injury === 'fall') { // dizzy stars circling the head
      const ring = add(u.upper, new THREE.Group());
      ring.position.set(0, 2.55, 0);
      for (let i = 0; i < 3; i++) {
        const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), basic(COLORS.sun));
        s.position.set(Math.cos(i * 2.1) * 0.7, 0, Math.sin(i * 2.1) * 0.7);
        ring.add(s);
      }
      c.spin = (t) => { ring.rotation.y = t * 2.5; };
      c.injury = ring;
    } else if (L.injury === 'knee') {
      c.injury = add(u.knee, mesh(new THREE.SphereGeometry(0.17, 14, 10), lambert(COLORS.injury), 0, 0, 0.05));
      c.injury.scale.set(1, 1.2, 0.45);
    } else if (L.injury === 'nose') {
      const drip = add(u.nose, mesh(new THREE.SphereGeometry(0.07, 10, 8), lambert(0xe03a4e), 0, -0.1, 0.05));
      c.injury = drip;
      c.spin = (t) => { drip.position.y = -0.1 - ((t * 0.8) % 1) * 0.35; drip.scale.setScalar(1 - ((t * 0.8) % 1) * 0.5); };
    } else if (L.injury === 'burn') {
      u.armRHeld = true;
      u.armR.rotation.set(-1.25, 0, 0.3);
      c.injury = add(u.armR.userData.hand, mesh(new THREE.SphereGeometry(0.13, 12, 10), lambert(COLORS.burn), 0, 0, 0.1));
      c.spin = (t) => { c.injury.scale.setScalar(1 + Math.sin(t * 6) * 0.1); };
    }
  }
  /** Injuries of the newer levels: how the hurt child stands, sits or lies. */
  function addPose(c) {
    const { patient: p, L } = c, u = p.userData;
    const put = (parent, obj) => { parent.add(obj); c.extras.push(obj); return obj; };
    if (L.injury === 'cpr') {
      c.lying = true; p.rotation.copy(LYING); p.position.set(-2.4, FLOOR + LIE_UP, 1.4); p.userData.setLying(1);
    } else if (L.injury === 'choke') {
      u.upper.rotation.x = 0.2;
      for (const s of ['L', 'R']) hold(c, p, s, () => u.anchors.throat.localToWorld(V(s === 'L' ? -0.1 : 0.1, -0.1, 0.12)), 'open', 0.01);
      c.spin = (t) => { u.upper.rotation.x = 0.2 + Math.max(0, Math.sin(t * 2.2)) * Math.sin(t * 26) * 0.05; };
    } else if (L.injury === 'arm') {
      hold(c, p, 'R', () => u.upper.localToWorld(V(-0.06, 0.52, 0.44)), 'relaxed', 0.01);
      hold(c, p, 'L', () => u.upper.localToWorld(V(0.02, 0.38, 0.46)), 'open', 0.01);
      c.injury = put(u.anchors.forearmMid, mesh(new THREE.SphereGeometry(0.1, 14, 10), lambert(0xff8f86), 0, 0, -0.01)); c.injury.scale.set(1.1, 1.3, 0.6);
    } else if (L.injury === 'sting') {
      u.armRHeld = true; u.armR.rotation.set(-1.25, 0, 0.3);
      c.injury = put(u.anchors.forearmMid, mesh(new THREE.SphereGeometry(0.085, 14, 10), lambert(0xff7f76), 0, 0, 0)); c.injury.scale.z = 0.55;
      c.stinger = put(u.anchors.forearmMid, mesh(new THREE.ConeGeometry(0.018, 0.12, 8), lambert(0x3a2a20), 0, 0, 0.08)); c.stinger.rotation.x = Math.PI / 2;
    }
  }
  function healed(c) {
    if (c.injury) c.injury.visible = false;
    c.spin = null;
    c.patient.userData.setMood('happy');
  }

  // ----- the actions that play after a correct pick -----
  const A = {
    async callGrownup(c, item) {
      const { patient, st } = c;
      const helper = c.grownup;
      patient.userData.busyArms = true;
      const hands = c.holds.some((h) => h.kid === patient); // busy holding the throat or the arm: no waving
      const wave = hands ? null : tween(1.4, (k) => { patient.userData.armL.rotation.z = -(2.7 + Math.sin(k * 20) * 0.25); }, (t) => t);
      sfx.pop();
      helper.visible = true;
      helper.rotation.y = -1.2;
      const from = st.anchors.grownupStart.clone();
      await Promise.all([wave, tween(1.8, (k) => {
        helper.position.lerpVectors(from, GROWN_SPOT(st), k);
        helper.position.y = 0.75;
      })]);
      helper.rotation.y = -0.55;
      if (!hands) { patient.userData.busyArms = false; patient.userData.setMood('sad'); }
      helper.userData.setMood('worried');
      spawnBurst(st, st.anchors.grownup.clone().add(V(0, 2.5, 0)), [0xffd23f, 0xff7aa8]);
      await fadeOut(item);
    },
    async dial(c, item, helper = c.helper) {
      for (let i = 0; i < 3; i++) { sfx.pop(); await pulse(item, 1); }
      helper.userData.busyArms = true;
      const phone = mesh(new THREE.BoxGeometry(0.17, 0.36, 0.045), phong(0x444a66), 0, -0.15, 0.078);
      phone.add(new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.3), basic(0x7cf0c0)).translateZ(0.024));
      helper.userData.armR.userData.hand.add(phone);
      c.extras.push(phone); c.phone = phone;
      sfx.ring();
      helper.userData.setHand('R', 'hold');
      const from = armNow(helper, 'R');
      await tween(0.7, (k) => moveArm(helper, 'R', from, holdQuats(helper, 'R', earSpot(helper), HOLDS.phone), k));
      await fadeOut(item);
    },
    async talk(c, item) {
      const { helper, st } = c;
      const up = toLocal(st, helper).add(V(1.1, 3.9, 0.4));
      await arc(item, up, 0.8, 1);
      for (let i = 0; i < 3; i++) { sfx.pop(); await tween(0.35, (k) => { helper.userData.upper.rotation.x = Math.sin(k * Math.PI) * 0.15; }); }
      helper.userData.setMood('happy');
      spawnBurst(st, up, [0x5aa9ff, 0xffffff]);
      await fadeOut(item);
    },
    async hangup(c, item) {
      const { helper, patient, st } = c;
      sfx.pop(); await pulse(item, 1);
      const a = helper.userData.armR;
      const from = a.quaternion.clone(), down = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.12));
      await tween(0.5, (k) => a.quaternion.slerpQuaternions(from, down, k));
      if (c.phone) c.phone.visible = false;
      helper.userData.setHand('R', 'relaxed');
      helper.userData.busyArms = false;
      await fadeOut(item);
      await ambulance(c);
    },
    async washHands(c, item) {
      const { helper, st } = c;
      item.scale.setScalar(0.5); item.userData.base = 0.5;
      const tgt = toLocal(st, helper).add(V(0, 0.95, 0.55));
      await arc(item, tgt, 0.7, 1.2);
      helper.userData.busyArms = true;
      sfx.splash();
      await tween(1.6, (k) => {
        const w = Math.sin(k * 30) * 0.18;
        helper.userData.armL.rotation.set(-1.0 + w, 0, -0.35);
        helper.userData.armR.rotation.set(-1.0 - w, 0, 0.35);
        item.position.y = tgt.y + Math.sin(k * 30) * 0.04;
        if (Math.random() < 0.25) sparkles(scene, st.group.localToWorld(tgt.clone()), 2, [0xffffff, 0xbfe9ff]);
      }, (t) => t);
      helper.userData.armL.rotation.set(0, 0, -0.12); helper.userData.armR.rotation.set(0, 0, 0.12);
      helper.userData.busyArms = false;
      await fadeOut(item);
    },
    async pressCloth(c, item) {
      const { st, patient } = c;
      item.scale.setScalar(0.45); item.userData.base = 0.45; item.rotation.set(0, 0, 0);
      // Rest the folded cloth directly on top of the knee
      const knee = toLocal(st, patient.userData.knee).add(V(0, 0.05, 0.18));
      await arc(item, knee, 0.8, 1.2);
      sfx.pop();
      patient.userData.setMood('ouch');
      item.visible = false; c.injury.visible = false; // the cloth folds around the knee
      const wrap = makeClothWrap(0.2, 0.34); wrap.position.set(0, -0.03, -0.14); patient.userData.knee.add(wrap); c.extras.push(wrap);
      await tween(1.8, (k) => { const s = 1 - Math.max(0, Math.sin(k * 24)) * 0.06; wrap.scale.set(s, 1, s); }, (t) => t);
      c.injury.scale.set(0.7, 0.8, 0.4); c.injury.visible = true;
      patient.userData.setMood('sad');
      await fadeOut(wrap); await fadeOut(item, 0.01);
    },
    async rinse(c, item) { await waterOn(c, item, toLocal(c.st, c.patient.userData.knee).add(V(0, 0, 0.15)), 1.7); c.injury.material.color.setHex(0xffb3c0); c.injury.scale.set(0.6, 0.7, 0.35); c.patient.userData.setMood('happy'); },
    async bandageKnee(c, item) {
      const { st, patient } = c;
      item.scale.setScalar(0.5); item.userData.base = 0.5; item.rotation.set(Math.PI / 2 - 0.1, 0, 0.35);
      const knee = toLocal(st, patient.userData.knee).add(V(0, 0.02, 0.18));
      await arc(item, knee, 0.8, 1.2);
      item.visible = false; // the plaster wraps around the knee and stays there
      const plaster = makePlaster(0.15, 0.15); plaster.position.set(0, 0.02, -0.14);
      patient.userData.knee.add(plaster); c.extras.push(plaster);
      sfx.good();
      c.injury.visible = false;
      healed(c);
      spawnBurst(st, knee, [0xff7aa8, 0xffd23f, 0x5aa9ff]);
    },
    async leanForward(c, item) {
      const { st, patient } = c;
      await arc(item, st.anchors.patient.clone().add(V(-3.2, 2.2, 1)), 0.8, 1.2);
      sfx.pop();
      patient.userData.setMood('worried');
      await tween(0.8, (k) => { patient.userData.upper.rotation.x = k * 0.5; });
      c.keepItem = item;
    },
    async pinchNose(c, item) {
      const { st, patient } = c;
      const nose = toLocal(st, patient.userData.nose).add(V(0, -0.15, 0.55));
      await arc(item, nose.clone().add(V(0, -0.9, 0)), 0.8, 1.2);
      item.userData.base = 0.6;
      await tween(0.3, (k) => item.scale.setScalar(1.1 - k * 0.5));
      sfx.pop();
      c.keepItem = item;
    },
    async timeLapse(c, item) {
      const { st, patient } = c;
      if (c.keepItem) await fadeOut(c.keepItem, 0.01);
      await arc(item, st.anchors.patient.clone().add(V(3.4, 2.4, 0.8)), 0.8, 1.2);
      item.userData.base = 1.5; item.scale.setScalar(1.5);
      const [h1, h2] = item.userData.pivots, beads = item.userData.beads;
      let lit = 0;
      await tween(3.4, (k) => {
        h1.rotation.z = -k * Math.PI * 24; h2.rotation.z = -k * Math.PI * 2;
        const n = Math.floor(k * 12);
        while (lit < n) { beads[lit].material.color.setHex(COLORS.green); sfx.pop(); lit++; }
      }, (t) => t);
      await tween(0.6, (k) => { patient.userData.upper.rotation.x = 0.5 * (1 - k); });
      healed(c);
      spawnBurst(st, st.anchors.patient.clone().add(V(0, 3, 0)), [0x3ed07a, 0xffd23f]);
      c.keepItem = item;
    },
    async coolBurn(c, item) {
      const { st, patient } = c;
      const hand = toLocal(st, patient.userData.armR.userData.hand);
      await waterOn(c, item, hand, 2.4);
      c.injury.material.color.setHex(0xffc4b0); c.spin = null; c.injury.scale.setScalar(0.8);
      patient.userData.setMood('happy');
    },
    async coverBurn(c, item) {
      const { st, patient } = c;
      const hand = toLocal(st, patient.userData.armR.userData.hand);
      await arc(item, hand.clone().add(V(0.5, 0.6, 0.5)), 0.8, 1.4);
      await tween(0.5, (k) => item.rotation.z = k * 1.2);
      const wrap = mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.38, 14), phong(0xdff4ff, { transparent: true, opacity: 0.55 }), 0, 0, 0.05);
      patient.userData.armR.userData.hand.add(wrap); c.extras.push(wrap);
      sfx.good();
      await fadeOut(item);
      c.injury.visible = false;
    },
    async doctor(c, item) {
      const { st, patient } = c;
      const doc = makeDoctor(false);
      doc.position.copy(st.anchors.grownupStart); doc.rotation.y = -1.2;
      st.group.add(doc); c.extras.push(doc);
      const tick = (t) => doc.userData.update(t);
      c.spin3 = tick;
      const to = GROWN_SPOT(st).add(V(3.2, 0, 0.6));
      sfx.siren();
      await tween(1.9, (k) => { doc.position.lerpVectors(st.anchors.grownupStart, to, k); doc.position.y = 0.75; });
      doc.rotation.y = -0.6;
      await arc(item, to.clone().add(V(1.6, 0, 0.8)), 0.8, 1.5);
      patient.userData.setMood('happy');
      spawnBurst(st, st.anchors.patient.clone().add(V(0, 3, 0)), [0xff7aa8, 0xffd23f, 0x3ed07a]);
      c.keepItem = item;
    },

    // ----- CPR -----
    async wakeUp(c, item) {
      const { helper: hero, patient, st } = c;
      fadeOut(item);
      await walkTo(hero, [V(chestX(c), FLOOR, 0.4)], 0);
      await tween(0.4, (k) => { hero.userData.setKneel(k); hero.userData.upper.rotation.x = 0.75 * k; });
      for (const s of [-1, 1]) hold(c, hero, s < 0 ? 'L' : 'R', (t) => patient.userData.anchors[s < 0 ? 'shoulderL' : 'shoulderR'].localToWorld(V(s * 0.06, 0.12, 0.08 + Math.sin(t * 20) * 0.02)), 'open');
      hud.burst(hero, 'Are you OK?', 2000, '#ff9d5c'); sfx.pop(); await wait(2.2);
      hud.burst(patient, '…', 1400, '#9aa0b8', 2); await wait(1.2);
    },
    async checkBreath(c, item) {
      const { helper: hero, patient } = c;
      letGo(c, hero);
      item.userData.base = 1; await arc(item, V(1.2, 2.2, 0.4), 0.7, 1);
      hold(c, hero, 'R', () => patient.userData.anchors.mouth.localToWorld(V(0.3, 0, 0.14)), 'open');
      tween(0.5, (k) => (hero.userData.upper.rotation.x = 0.75 + 0.15 * k));
      const [h1] = item.userData.pivots, beads = item.userData.beads; let lit = 0;
      ['👀 Look', '👂 Listen', '✋ Feel'].forEach((w, i) => setTimeout(() => { if (state.cur === c) hud.burst(patient, w, 1200, ['#4aa3ff', '#3ed07a', '#ff7aa8'][i], 2.4); }, i * 1200));
      await tween(3.8, (k) => { h1.rotation.z = -k * Math.PI * 2; while (lit < Math.floor(k * 10)) { beads[lit++].material.color.setHex(COLORS.green); sfx.pop(); } }, (t) => t);
      await fadeOut(item);
    },
    async callHelp(c, item) {
      const { grownup, helper: hero, st } = c;
      hud.burst(hero, 'HELP!', 1600, '#ff6b6b'); sfx.pop();
      grownup.visible = true; grownup.position.copy(st.anchors.grownupStart); grownup.userData.setMood('worried');
      arc(item, V(2.6, 3.6, 0), 0.8, 1);
      await walkTo(grownup, [V(1.6, FLOOR, 0.2)], -0.9, 7);
      await A.dial(c, item, grownup);
      hud.burst(grownup, 'Ambulance, please!', 2000, '#ff6b6b'); await wait(1.6);
    },
    async pushChest(c, item) {
      const { helper: hero, patient, st } = c, h = hero.userData;
      await arc(item, toLocal(st, patient.userData.anchors.chest).add(V(0, 0.6, 0)), 0.8, 1); fadeOut(item);
      let down = 0, press = 0;
      for (const s of [-1, 1]) hold(c, hero, s < 0 ? 'L' : 'R', () => patient.userData.anchors.chest.localToWorld(V(s * 0.035, 0, 0.08 - 0.14 * press)), 'flat');
      hud.hideSay(); hud.setDots(0, 0);
      if (!view.fp) await flyCamera(st.group.position.clone().add(V(chestX(c) + 1.2, 6.2, 9.5)), st.group.position.clone().add(V(chestX(c) + 0.3, 0.2, 1.4)), 0.9);
      let was = null;
      c.spin = (t) => { const dt = was === null ? 0 : t - was; was = t; down = Math.max(0, down - dt * 5); press += ((down > 0.35 ? 1 : 0) - press) * Math.min(1, dt * 24); h.upper.rotation.x = 0.75 + press * 0.08; patient.userData.upper.scale.z = 1 - press * 0.08; };
      const panel = document.createElement('div'); panel.id = 'maze-help'; panel.className = 'hit story-quiz'; document.getElementById('ui').append(panel);
      let key = null;
      const onKey = (e) => { if (key && !e.repeat && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); e.stopImmediatePropagation(); key(e.key.toLowerCase()); } };
      window.addEventListener('keydown', onKey, true);
      const stop = () => { key = null; panel.remove(); window.removeEventListener('keydown', onKey, true); };
      c.cleanup.push(stop);
      const game = pushGame(panel, (fn) => { key = fn; }, () => { down = 1; });
      if (state.autoPlay) (async () => { while (panel.isConnected) { const b = panel.querySelector('.heart'); if (b) b.click(); await wait(0.55); } })();
      await game; stop(); c.spin = null; sfx.good();
      if (!view.fp) await flyCamera(...levelCam(st), 0.8);
    },
    async useAed(c, item) {
      const { helper: hero, grownup, patient, st } = c;
      restArms(grownup); if (c.phone) c.phone.visible = false;
      item.userData.base = 0.7; tween(0.6, (k) => item.scale.setScalar(1.15 - 0.45 * k));
      await arc(item, V(-1.6, FLOOR, 2.5), 0.9, 1.4); c.keepItem = item; sfx.pop();
      for (const [x, y, z] of [[-0.17, 0.2, 0.06], [0.2, -0.12, 0.11]]) { const pad = mesh(new THREE.BoxGeometry(0.2, 0.24, 0.02), lambert(0xffffff), x, y, z); pad.add(mesh(new THREE.BoxGeometry(0.1, 0.1, 0.01), basic(0x4aa3ff), 0, 0, 0.012)); patient.userData.anchors.chest.add(pad); c.extras.push(pad); }
      hud.burst(item, '🔊 “Stand back!”', 2200, '#2f9e5a', 1.8);
      letGo(c, hero); const z = hero.position.z;
      await tween(0.7, (k) => { hero.position.z = z - 0.9 * k; hero.userData.setKneel(1 - k); hero.userData.upper.rotation.x = 0.75 * (1 - k); }); await wait(1.6);
      hud.burst(item, '🔊 “Well done, helpers!”', 2200, '#2f9e5a', 1.8); await wait(1);
      await ambulance(c);
    },

    // ----- choking -----
    async keepCoughing(c, item) {
      const { helper: hero, patient } = c;
      await fadeOut(item); hud.burst(hero, 'Keep coughing!', 2000, '#ff9d5c'); await wait(1.2);
      hud.burst(patient, 'Cough! Cough!', 1800, '#4aa3ff'); await wait(1.8);
    },
    async backBlows(c, item) {
      const { helper: hero, patient, st } = c, u = patient.userData, x = patient.position.x, z = patient.position.z;
      fadeOut(item); c.spin = null;
      await walkTo(hero, [V(x + 1.4, FLOOR, z - 1.5), V(x - 1.05, FLOOR, z - 1.3), V(x - 1.02, FLOOR, z + 0.05)], Math.PI / 2);
      await tween(0.5, (k) => { patient.rotation.y = 0.35 + (Math.PI / 2 - 0.35) * k; u.upper.rotation.x = 0.2 + 0.2 * k; });
      let back = 1;
      hold(c, hero, 'R', () => u.anchors.shoulderR.localToWorld(V(-0.02, -0.04, -0.12)), 'open', 0.4);
      hold(c, hero, 'L', () => u.anchors.back.localToWorld(V(0, 0.2 * back, -0.05 - 0.42 * back)), 'flat', 0.4);
      await wait(0.6);
      for (let i = 1; i <= 5; i++) { hud.burst(hero, `${i}`, 600, '#ffb400'); await tween(0.5, (k) => { back = 1 - Math.sin(k * Math.PI); u.upper.rotation.x = 0.4 + 0.06 * (1 - back); }); sfx.pop(); }
      const bit = makeItem('candy', 0.45); bit.position.copy(toLocal(st, u.anchors.mouth)); st.group.add(bit); c.extras.push(bit);
      await arc(bit, V(x + 2.6, FLOOR + 0.1, z + 0.9), 0.8, 1);
      letGo(c, patient); letGo(c, hero); u.setMood('happy'); sfx.good(); hud.burst(patient, 'I can breathe!', 2200, '#3ed07a');
      await tween(0.6, (k) => { u.upper.rotation.x = 0.4 * (1 - k); patient.rotation.y = Math.PI / 2 - (Math.PI / 2 - 0.35) * k; });
      await walkTo(hero, [V(x - 1.05, FLOOR, z - 1.3), V(x + 1.4, FLOOR, z - 1.5), st.anchors.grownup.clone()], -0.6, 6);
    },

    // ----- broken arm -----
    async supportArm(c, item) {
      const { patient, st } = c, up = patient.userData.upper;
      tween(0.7, (k) => item.scale.setScalar(1.15 - 0.73 * k));
      await arc(item, st.group.worldToLocal(up.localToWorld(V(0.06, 0.1, 0.4))), 0.9, 1); item.rotation.set(0, 0.35, 0); up.attach(item); c.extras.push(item);
      sfx.good(); patient.userData.setMood('sad'); hud.burst(patient, 'That feels better', 2000, '#3ed07a'); await wait(1.6); c.cushion = item;
    },
    async sling(c, item) {
      const { patient, grownup, st } = c, up = patient.userData.upper, p = patient.position;
      await walkTo(grownup, [V(p.x + 1.5, FLOOR, p.z - 0.6)], -1.1);
      tween(0.7, (k) => item.scale.setScalar(1.15 - 0.6 * k));
      await arc(item, st.group.worldToLocal(up.localToWorld(V(0.1, 0.5, 0.6))), 0.9, 1); item.visible = false;
      if (c.cushion) c.cushion.visible = false;
      const s = makeSling(patient); c.extras.push(s); sfx.good();
      hold(c, patient, 'L', () => up.localToWorld(V(-0.5, 0.16, 0.12)), 'relaxed', 0.5);
      patient.userData.setMood('happy'); hud.burst(patient, 'My arm is safe!', 2000, '#3ed07a'); await wait(1.8);
      await walkTo(grownup, [GROWN_SPOT(st)], -0.55);
    },

    // ----- bee sting -----
    async scrapeSting(c, item) {
      const { st, patient } = c, at = (x) => st.group.worldToLocal(patient.userData.anchors.forearmMid.localToWorld(V(x, 0, 0.03)));
      tween(0.7, (k) => item.scale.setScalar(1.15 - 0.87 * k)); item.userData.base = 0.28;
      await arc(item, at(0.4), 0.8, 1); item.rotation.set(-0.5, 0.3, 0);
      for (let i = 0; i < 2; i++) { await tween(0.4, (k) => item.position.lerpVectors(at(0.4), at(-0.25), k)); sfx.pop(); if (i) c.stinger.visible = false; await tween(0.3, (k) => item.position.lerpVectors(at(-0.25), at(0.4), k)); }
      patient.userData.setMood('sad'); hud.burst(patient, "It's out!", 1800, '#3ed07a'); await fadeOut(item); await wait(0.8);
    },
    async washArm(c, item) {
      const { st, patient } = c, p = toLocal(st, patient.userData.anchors.forearmMid);
      tween(0.7, (k) => item.scale.setScalar(1.15 - 0.75 * k)); await arc(item, p.clone().add(V(0, 0.1, 0)), 0.8, 1);
      await tween(1, (k) => { item.position.x = p.x + Math.sin(k * 24) * 0.12; if (Math.random() < 0.25) sparkles(scene, st.group.localToWorld(p.clone()), 2, [0xffffff, 0xbfe9ff]); }, (t) => t);
      await waterOn(c, item, p, 1.8); c.injury.material.color.setHex(0xffb3a8);
    },
    async coolSting(c, item) {
      const { st, patient } = c, p = st.group.worldToLocal(patient.userData.anchors.forearmMid.localToWorld(V(0, 0, 0.05)));
      const arm = patient.userData.anchors.forearmMid, lay = (o, z) => { arm.add(o); o.position.set(0, 0, z); o.rotation.set(Math.PI / 2, Math.PI / 2, 0); };
      const cloth = makeClothWrap(0.135, 0.26); arm.add(cloth); cloth.position.set(0, 0, -0.085); cloth.visible = false; c.extras.push(cloth);
      tween(0.7, (k) => item.scale.setScalar(1.15 - 0.92 * k)); item.userData.base = 0.23;
      await arc(item, p.clone().add(V(0, 0.05, 0)), 0.9, 1); cloth.visible = true; c.injury.visible = false; lay(item, 0.05); item.scale.setScalar(0.2); c.extras.push(item); sfx.good();
      patient.userData.setMood('happy'); hud.burst(patient, 'Cold for 10 minutes. Ahh!', 2600, '#4aa3ff'); await wait(2.4);
    },
    async know123(c, item) {
      for (let i = 0; i < 3; i++) { sfx.pop(); await pulse(item, 1); }
      hud.burst(c.helper, 'I call 123!', 2000, '#ff6b6b'); await wait(1.6); await fadeOut(item);
    },
  };

  /** Water from a tap pouring on a target (used for rinsing the knee and cooling the burn). */
  async function waterOn(c, item, target, secs) {
    await arc(item, target.clone().add(V(0.5, 0.2, 0.5)), 0.7, 1.1); fadeOut(item, 0.25);
    const over = target.y - FLOOR, tap = makeStandTap(over + 0.55, over > 1 ? over - 0.55 : 0.12);
    tap.position.set(target.x, FLOOR, target.z); c.st.group.add(tap); c.extras.push(tap);
    await tween(0.35, (k) => tap.scale.setScalar(Math.max(0.01, k)));
    const { water } = tap.userData; water.visible = true; sfx.splash();
    await tween(secs, (k) => {
      water.scale.set(1 + Math.sin(k * 60) * 0.1, Math.max(0.01, Math.min(1, k * 6)), 1);
      if (Math.random() < 0.3) sparkles(scene, c.st.group.localToWorld(target.clone()), 2, [0xbfe9ff, 0x6ec6ff]);
    }, (t) => t);
    water.visible = false;
    await fadeOut(tap);
  }

  async function ambulance(c) {
    const { helper, patient, st } = c;
    const amb = makeAmbulance(), light = amb.userData.light;
    amb.position.set(-18, 0.75, c.lying ? -1.8 : 2.3);
    st.group.add(amb); c.extras.push(amb);
    sfx.siren();
    c.spin2 = (t) => light.material.color.setHex(Math.floor(t * 6) % 2 ? 0xff4b5c : 0x5aa9ff);
    await tween(2, (k) => { amb.position.x = -18 + k * 9.5; });
    patient.userData.setMood('happy'); helper.userData.setMood('happy');
    spawnBurst(st, V(-7, 3, 2), [0x3ed07a, 0xffffff]);
  }

  // ----- steps and levels -----
  function waitPick() {
    return new Promise((res) => {
      state.picking = true;
      state.resolvePick = (item) => { state.picking = false; res(item); };
    });
  }

  function layoutItems(c, step) {
    const n = step.items.length;
    const xs = n === 2 ? [-2.0, 2.0] : n === 3 ? [-3.4, 0, 3.4] : [-3.6, -1.2, 1.2, 3.6];
    const ys = [0, 0.1, 0, 0.08];
    return step.items.map((def, i) => {
      const it = makeItem(def.kind, 1.15);
      it.userData.base = 1.15;
      it.userData.def = def;
      it.userData.labelAt = V(xs[i], c.st.anchors.tray.y, c.st.anchors.tray.z + 0.85); // the name sits on the tray, in front of the item, so it never hides a face
      const box = new THREE.Box3(), part = new THREE.Box3(); it.updateMatrixWorld(true);
      it.traverse((o) => { if (o.isMesh && !o.userData.isHit) { o.geometry.computeBoundingBox(); box.union(part.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld)); } });
      it.userData.baseY = c.st.anchors.tray.y + ys[i] + Math.max(0, 0.32 - box.min.y); // things made around their middle would sink into the tray
      it.position.set(xs[i], it.userData.baseY, c.st.anchors.tray.z);
      it.rotation.y = (i - (n - 1) / 2) * 0.22;
      it.scale.setScalar(0.001);
      c.st.group.add(it);
      tween(0.5 + i * 0.12, (k) => it.scale.setScalar(Math.max(0.001, 1.15 * k)), easeOutBack);
      return it;
    });
  }

  function shake(it) {
    return tween(0.45, (k) => { it.rotation.z = Math.sin(k * 28) * 0.28 * (1 - k); });
  }

  const back = (wide) => Math.max(1, wide / camera.aspect); // on a tall phone screen the camera steps back, so both sides fit
  const levelCam = (st) => (view.fp ? [st.group.position.clone().add(V(0, 4.8, 11.5)), st.group.position.clone().add(V(0, 1.9, 0.5))] : [st.look.clone().add(st.cam.clone().sub(st.look).multiplyScalar(back(0.82))), st.look]);
  function applyView() { if (state.mode === 'level' && state.cur) flyCamera(...levelCam(state.cur.st), 0.9); }

  async function runLevel(index) {
    const L = LEVELS.levels[index], st = stages[index];
    const myRun = state.run; // remembered here, so check() notices when another screen takes over
    const check = () => { if (state.run !== myRun) throw ABORT; };
    const c = { index, L, st, patient: st.patient, helper: st.hero, grownup: st.helper, extras: [], holds: [], cleanup: [], injury: null, keepItem: null };
    state.cur = c;
    let wrongTotal = 0;
    addInjury(c); addPose(c);
    hud.showHomeBar(true);
    hud.viewBtn.classList.remove('hidden');
    hud.clearPins();
    const T = (text) => tell(text, st.patient.userData.character);
    hud.say(T(L.story), L.emoji, L.place);
    setControlLimits(true);
    await flyCamera(...levelCam(st), 1.8);
    check();
    stages.forEach((o, k) => (o.group.visible = k === index)); // hide other stages so the child can focus
    await wait(1.4); check();

    for (let si = 0; si < L.steps.length; si++) {
      const step = L.steps[si];
      hud.setDots(L.steps.length, si);
      hud.say(T(step.say), '🦸', tr('Step {n} of {total}', { n: si + 1, total: L.steps.length }));
      state.items = layoutItems(c, step);
      const colors = ['#ff7aa8', '#5aa9ff', '#3ed07a', '#ff9d5c'];
      hud.setLabels(state.items.map((it, i) => ({ obj: it, text: T(it.userData.def.label), color: colors[i % 4] })));
      let wrong = 0;
      for (;;) {
        let picked;
        if (state.autoPlay) { await wait(0.4); picked = state.items.find((x) => x.userData.def.ok); state.picking = true; } else picked = await waitPick();
        state.picking = false;
        check();
        if (!picked) throw ABORT;
        const def = picked.userData.def;
        if (def.ok) {
          sfx.good();
          hud.hideToast();
          hud.clearLabels();
          const others = state.items.filter((x) => x !== picked);
          others.forEach((o) => fadeOut(o));
          state.items = [];
          picked.userData.hovering = false;
          await A[step.action](c, picked);
          check();
          break;
        }
        wrong++; wrongTotal++;
        sfx.bad();
        shake(picked);
        const mood = c.patient.userData.mood;
        c.patient.userData.setMood('ouch');
        setTimeout(() => { if (state.run === myRun) c.patient.userData.setMood(mood); }, 900);
        hud.toast(`${tr('Oops!')} ${T(step.hint)}`, 'bad');
        if (wrong >= 2) { const good = state.items.find((x) => x.userData.def.ok); state.glow = good; hud.glowLabel(good); }
      }
    }

    // level complete
    hud.setDots(L.steps.length, L.steps.length);
    hud.hideSay();
    const stars = wrongTotal <= 1 ? 3 : wrongTotal <= 3 ? 2 : 1;
    const firstTime = !state.stars[index];
    state.stars[index] = Math.max(state.stars[index], stars);
    // where next: the next place that has no stars yet, and the certificate when every place has some
    const n = LEVELS.levels.length, todo = [];
    for (let k = 1; k < n; k++) if (!state.stars[(index + k) % n]) todo.push((index + k) % n);
    const last = !todo.length && (firstTime || index === n - 1), next = todo.find(isOpen) ?? (index + 1) % n;
    save();
    hud.setStars(state.stars.reduce((a, b) => a + b, 0));
    healed(c);
    c.helper.userData.setMood('happy');
    sfx.win();
    spawnBurst(st, st.anchors.patient.clone().add(V(0, 3, 0)), [0xffd23f, 0xff7aa8, 0x3ed07a, 0x5aa9ff]);
    if (c.lying) await wait(1.4); // still resting, the ambulance team takes over
    else await tween(1.4, (k) => { c.patient.position.y = st.anchors.patient.y + Math.abs(Math.sin(k * Math.PI * 3)) * 0.8; });
    check();
    hud.showWin({
      emoji: L.emoji, title: last ? 'All Done, Hero!' : tr('{title} Hero!', { title: tr(L.title) }), stars,
      nextLabel: last ? '🏅 Get certificate' : 'Next adventure ▶',
      onNext: () => (last ? finale() : startLevel(next)),
      onTown: () => goHub(),
    });
  }

  function clearLevel() {
    for (const st of stages) {
      while (st.group.children.length > st.base) st.group.children[st.group.children.length - 1].removeFromParent();
    }
    state.items = []; state.glow = null; state.picking = false;
    stages.forEach((st, i) => {
      st.patient.userData.upper.rotation.set(0, 0, 0);
      st.patient.userData.busyArms = false; st.patient.userData.armRHeld = false;
      st.patient.userData.armR.rotation.set(0, 0, 0.12);
      st.patient.position.copy(st.anchors.patient); st.patient.rotation.set(0, 0.35, 0); st.patient.userData.upper.scale.set(1, 1, 1);
      for (const who of [st.patient, st.hero, st.helper]) restArms(who);
      st.patient.userData.setMood('happy');
      st.patient.userData.setLying(0);
      for (const who of [st.helper, st.hero]) { who.userData.setKneel(0); who.userData.busyArms = false; who.userData.armR.rotation.set(0, 0, 0.12); who.userData.armL.rotation.set(0, 0, -0.12); who.userData.upper.rotation.set(0, 0, 0); who.userData.setMood('happy'); }
      st.hero.position.copy(st.anchors.grownup); st.hero.position.x = st.anchors.grownup.x; st.hero.rotation.y = -0.6;
      st.helper.position.copy(comesLater(i) ? st.anchors.grownupStart : GROWN_SPOT(st));
      st.helper.rotation.y = -0.7;
      st.helper.visible = !comesLater(i);
    });
    // injury pieces were children of the characters: remove them
    if (state.cur) { state.cur.cleanup.forEach((f) => f()); state.cur.holds = []; state.cur.extras.forEach((e) => e.removeFromParent()); state.cur = null; }
  }

  async function startLevel(index) {
    leaveLevel();
    hud.hideIllustration && hud.hideIllustration();
    clearLevel();
    stages.forEach((o) => (o.group.visible = true));
    state.mode = 'level';
    try { await runLevel(index); } catch (e) { if (e !== ABORT) throw e; }
  }

  async function goHub() {
    leaveLevel();
    hud.closeOverlay(); hud.clearLabels(); hud.setDots(0, 0); hud.hideToast(); hud.hideSay(); hud.hideIllustration && hud.hideIllustration();
    clearLevel();
    stages.forEach((o) => (o.group.visible = true));
    state.mode = 'hub';
    hud.showHomeBar(true);
    hud.viewBtn.classList.add('hidden');
    hud.setStars(state.stars.reduce((a, b) => a + b, 0));
    hud.say('Pick a place and help a friend!', '🏘️', 'Welcome to Hero Town', true);
    setControlLimits(false);
    controls.enabled = true;
    await flyToTown(1.6);
    if (state.mode !== 'hub') return;
    hud.setPins(LEVELS.levels.map((L, i) => ({
      emoji: L.emoji, title: L.title, place: L.place, stars: state.stars[i], color: PIN_COLORS[i],
      pos: STAGE_POS[i].clone().add(V(0, 5, 2)), locked: !isOpen(i), next: isOpen(i) && state.stars[i] === 0,
      onClick: () => (!isOpen(i) ? (sfx.bad(), hud.toast('Finish the earlier level first!')) : startLevel(i)),
    })));
  }

  async function finale() {
    leaveLevel();
    clearLevel();
    stages.forEach((o) => (o.group.visible = true));
    state.mode = 'finale';
    hud.setDots(0, 0);
    hud.showHomeBar(false);
    hud.viewBtn.classList.add('hidden');
    setControlLimits(false);
    await flyToTown(1.6);
    sfx.win();
    hud.showCertificate({ name: look.name, dream: dreamJob(), onDone: () => api.onMenu && api.onMenu() });
  }

  // per-frame: hover glow, item bobbing, injury animations
  addUpdater((t) => {
    for (const it of state.items) {
      const hov = state.hovered === it;
      const target = it.userData.base * (hov ? 1.2 : 1);
      if (it.scale.x > 0.5) it.scale.setScalar(it.scale.x + (target - it.scale.x) * 0.2);
      it.position.y = it.userData.baseY + Math.sin(t * 2.5 + it.position.x) * 0.1 + (hov ? 0.25 : 0);
    }
    const c = state.cur;
    if (c) {
      for (const h of c.holds) { if (h.t0 === null) h.t0 = t; const k = Math.min(1, (t - h.t0) / h.secs); moveArm(h.kid, h.side, h.from, ikQuats(h.kid, h.side, h.fn(t)), k * k * (3 - 2 * k)); }
      if (c.spin) c.spin(t); if (c.spin2) c.spin2(t); if (c.spin3) c.spin3(t); }
  });

  function hover(it) {
    if (state.hovered) setHover(state.hovered, false);
    state.hovered = state.picking ? it : null;
    if (state.hovered) { setHover(state.hovered, true); sfx.pop(); }
  }

  function pick(it) { if (state.picking && state.resolvePick) state.resolvePick(it); }

  const api = {
    state, goHub, startLevel, hover, pick, setHero, applyView, flyCamera, onMenu: null,
    async menuView(fly = true) { leaveLevel(); hud.closeOverlay(); hud.hideIllustration && hud.hideIllustration(); hud.clearLabels(); hud.clearPins(); hud.hideSay(); hud.hideToast(); hud.setDots(0, 0); clearLevel(); stages.forEach((o) => (o.group.visible = true)); state.mode = 'menu'; hud.showHomeBar(false); hud.viewBtn.classList.add('hidden'); setControlLimits(false); if (fly) await flyToTown(1.4); },
     getTargets: () => (state.picking ? state.items : []),
    start() { return goHub(); },
  };
  return api;
}
