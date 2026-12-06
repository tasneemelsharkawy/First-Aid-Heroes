// Game engine: connects Hero Town (hub) to the four levels with a simple step-by-step state machine.
// Every step = show a few items on the wooden tray -> player clicks one -> right: action plays, wrong: gentle hint.
import * as THREE from 'three';
import LEVELS from '../levels/levels.json';
import { makeKid, makeGrownup, makeDoctor } from '../characters/characters.js';
import { buildHero, look, dreamJob } from '../characters/hero.js';
import { view } from './view.js';
import { makeItem, setHover, makeAmbulance } from '../items/items.js';
import { tween, wait, sparkles, addUpdater, easeInOut, easeOutBack } from '../animations/animations.js';
import { COLORS } from '../materials/palette.js';
import { lambert, phong, basic, mesh } from '../materials/materials.js';
import { STAGE_POS } from '../town/town.js';
import { sfx } from '../hud/sound.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const HUB_CAM = { pos: V(0, 44, 50), look: V(0, 0, 1) };
const CAST = [
  { kid: { skin: 0, hair: 2, shirt: 1, girl: true }, helper: 4, mood: 'ouch' },
  { kid: { skin: 2, hair: 1, shirt: 0 }, helper: 3, mood: 'sad' },
  { kid: { skin: 1, hair: 0, shirt: 4, girl: true }, helper: 0, mood: 'worried' },
  { kid: { skin: 3, hair: 1, shirt: 2 }, helper: 1, mood: 'ouch' },
];
const ABORT = new Error('aborted');
// The grown-up stands at the back-centre of the stage so the three characters form a
// triangle (patient left, hero right, helper centre-back) and never visually stack.
const GROWN_SPOT = (st) => new THREE.Vector3(0, st.anchors.grownup.y, -4);

export function createEngine({ scene, camera, controls, stages, hud }) {
  const state = {
    mode: 'title', unlocked: 0, stars: [0, 0, 0, 0], run: 0, picking: false, resolvePick: null,
    items: [], hovered: null, autoPlay: false,
  };
  try { // progress is saved only as a convenience; the game works without it
    const saved = JSON.parse(localStorage.getItem('fah-progress') || 'null');
    if (saved) { state.unlocked = saved.unlocked; state.stars = saved.stars; }
  } catch (e) { /* ignore */ }
  const save = () => { try { localStorage.setItem('fah-progress', JSON.stringify({ unlocked: state.unlocked, stars: state.stars })); } catch (e) { /* ignore */ } };

  // ----- characters live on each stage all the time (so the town feels alive) -----
  const people = [];
  stages.forEach((st, i) => {
    const patient = makeKid(CAST[i].kid);
    patient.position.copy(st.anchors.patient);
    patient.rotation.y = 0.35;
    const helper = makeGrownup(CAST[i].helper); // the grown-up
    helper.position.copy(i === 0 ? st.anchors.grownupStart : GROWN_SPOT(st));
    helper.rotation.y = -0.7;
    helper.visible = i !== 0;
    const hero = buildHero(); // the child's own hero does the first aid
    hero.position.copy(st.anchors.grownup);
    hero.rotation.y = -0.6;
    st.group.add(patient, helper, hero);
    st.patient = patient; st.helper = helper; st.hero = hero; st.base = st.group.children.length;
    people.push(patient, helper, hero);
  });
  addUpdater((t) => people.forEach((p) => p.userData.update(t)));
  function setHero() { // rebuild the child's hero on all stages after the look changed
    stages.forEach((st) => {
      const old = st.hero; const i = people.indexOf(old);
      const h = buildHero(); h.position.copy(old.position); h.rotation.copy(old.rotation);
      old.removeFromParent(); st.group.add(h); st.hero = h; people[i] = h;
      // keep the 'base children' count valid: the hero stays among the base children
    });
  }

  // ----- helpers -----
  const aborted = () => state.run !== runAtStart;
  let runAtStart = 0;
  const check = () => { if (state.run !== runAtStart) throw ABORT; };
  const toLocal = (st, obj) => st.group.worldToLocal(obj.getWorldPosition(V()));

  function flyCamera(pos, look, secs = 1.6) {
    const p0 = camera.position.clone(), t0 = controls.target.clone();
    controls.enabled = false;
    return tween(secs, (k) => { camera.position.lerpVectors(p0, pos, k); controls.target.lerpVectors(t0, look, k); }).then(() => { controls.enabled = true; });
  }
  function setControlLimits(level) {
    controls.minDistance = level ? 12 : 25;
    controls.maxDistance = level ? 42 : 95;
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
      const wave = tween(1.4, (k) => { patient.userData.armL.rotation.z = -(2.7 + Math.sin(k * 20) * 0.25); }, (t) => t);
      sfx.pop();
      helper.visible = true;
      helper.rotation.y = -1.2;
      const from = st.anchors.grownupStart.clone();
      await Promise.all([wave, tween(1.8, (k) => {
        helper.position.lerpVectors(from, GROWN_SPOT(st), k);
        helper.position.y = 0.75 + Math.abs(Math.sin(k * 14)) * 0.25;
      })]);
      helper.rotation.y = -0.55;
      patient.userData.busyArms = false;
      patient.userData.setMood('sad');
      helper.userData.setMood('worried');
      spawnBurst(st, st.anchors.grownup.clone().add(V(0, 2.5, 0)), [0xffd23f, 0xff7aa8]);
      await fadeOut(item);
    },
    async dial(c, item) {
      const { helper } = c;
      for (let i = 0; i < 3; i++) { sfx.pop(); await pulse(item, 1); }
      helper.userData.busyArms = true;
      const phone = mesh(new THREE.BoxGeometry(0.17, 0.5, 0.08), phong(0x444a66), 0, 0.05, 0.1);
      phone.add(new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.34), basic(0x7cf0c0)).translateZ(0.045));
      helper.userData.armR.userData.hand.add(phone);
      c.extras.push(phone); c.phone = phone;
      sfx.ring();
      const a = helper.userData.armR;
      await tween(0.7, (k) => { a.rotation.z = 0.12 + k * 2.55; a.rotation.x = -k * 0.2; });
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
      await tween(0.5, (k) => { a.rotation.z = 2.67 - k * 2.55; a.rotation.x = -0.2 * (1 - k); });
      if (c.phone) c.phone.visible = false;
      helper.userData.busyArms = false;
      await fadeOut(item);
      // the ambulance arrives!
      const amb = makeAmbulance();
      const light = amb.userData.light;
      amb.rotation.y = Math.PI; // faces left, drives in from the right... then parks
      amb.position.set(-18, 0.75, 2.3);
      amb.rotation.y = 0;
      st.group.add(amb); c.extras.push(amb);
      sfx.siren();
      const blink = (t) => light.material.color.setHex(Math.floor(t * 6) % 2 ? 0xff4b5c : 0x5aa9ff);
      c.spin2 = blink;
      await tween(2, (k) => { amb.position.x = -18 + k * 9.5; });
      patient.userData.setMood('happy'); helper.userData.setMood('happy');
      spawnBurst(st, V(-7, 3, 2), [0x3ed07a, 0xffffff]);
    },
    async washHands(c, item) {
      const { helper, st } = c;
      // Shrink before the arc so the soap is a small bar the whole way (not a huge box that shrinks on landing)
      item.scale.setScalar(0.5); item.userData.base = 0.5;
      // Land the soap between the helper's hands, in front of her at hand height (not chest)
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
      // Shrink the folded cloth before the arc so it is small the whole way (not a giant plank that pops small on landing)
      item.scale.setScalar(0.45); item.userData.base = 0.45; item.rotation.set(0, 0, 0);
      // Rest the folded cloth directly on top of the knee
      const knee = toLocal(st, patient.userData.knee).add(V(0, 0.05, 0.18));
      await arc(item, knee, 0.8, 1.2);
      sfx.pop();
      patient.userData.setMood('ouch');
      await tween(1.1, (k) => { item.scale.setScalar(0.45 * (1 - Math.sin(k * 24) * 0.04)); }, (t) => t);
      c.injury.scale.set(0.7, 0.8, 0.4);
      patient.userData.setMood('sad');
      await fadeOut(item);
    },
    async rinse(c, item) { await waterOn(c, item, toLocal(c.st, c.patient.userData.knee).add(V(0, 0, 0.15)), 1.7); c.injury.material.color.setHex(0xffb3c0); c.injury.scale.set(0.6, 0.7, 0.35); c.patient.userData.setMood('happy'); },
    async bandageKnee(c, item) {
      const { st, patient } = c;
      // Shrink the bandage before the arc so it stays small the whole way
      item.scale.setScalar(0.5); item.userData.base = 0.5; item.rotation.set(Math.PI / 2 - 0.1, 0, 0.35);
      const knee = toLocal(st, patient.userData.knee).add(V(0, 0.02, 0.18));
      await arc(item, knee, 0.8, 1.2);
      item.position.copy(knee);
      sfx.good();
      c.injury.visible = false;
      c.keepItem = item; // the bandage stays on the knee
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
      await tween(1.9, (k) => { doc.position.lerpVectors(st.anchors.grownupStart, to, k); doc.position.y = 0.75 + Math.abs(Math.sin(k * 14)) * 0.25; });
      doc.rotation.y = -0.6;
      await arc(item, to.clone().add(V(1.6, 0, 0.8)), 0.8, 1.5);
      patient.userData.setMood('happy');
      spawnBurst(st, st.anchors.patient.clone().add(V(0, 3, 0)), [0xff7aa8, 0xffd23f, 0x3ed07a]);
      c.keepItem = item;
    },
  };

  /** Water from a tap pouring on a target (used for rinsing the knee and cooling the burn). */
  async function waterOn(c, item, target, secs) {
    // Shrink the bottle/tap BEFORE the arc so it stays small the whole way (not a crate that pops small on landing)
    const s = 0.5;
    item.scale.setScalar(s); item.userData.base = s;
    const base = target.clone().add(V(0, 0.75, 0.05));   // sit just above the target, not up by the face
    const spout = V(0, 0.8 * s, 0.12 * s);
    await arc(item, base.clone().sub(spout), 0.8, 1.1);
    const len = 0.7;   // short, visible stream from the spout to the knee/hand
    const water = mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 10), phong(COLORS.water, { transparent: true, opacity: 0.75 }), 0, 0, 0);
    water.position.copy(item.position).add(spout).add(V(0, -len / 2, 0));
    c.st.group.add(water); c.extras.push(water);
    sfx.splash();
    await tween(secs, (k) => {
      water.scale.set(1, len * Math.min(1, k * 6), 1);
      water.position.y = item.position.y + spout.y - (len * Math.min(1, k * 6)) / 2;
      if (Math.random() < 0.3) sparkles(scene, c.st.group.localToWorld(target.clone()), 2, [0xbfe9ff, 0x6ec6ff]);
    }, (t) => t);
    water.visible = false;
    await fadeOut(item);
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
    // Tighter spacing so items sit together on the tray (not floating far apart) + small Y variation for visual interest
    const xs = n === 2 ? [-2.0, 2.0] : n === 3 ? [-3.4, 0, 3.4] : [-3.6, -1.2, 1.2, 3.6];
    const ys = [0, 0.1, 0, 0.08];
    return step.items.map((def, i) => {
      const it = makeItem(def.kind, 1.15);
      it.userData.base = 1.15;
      it.userData.def = def;
      it.userData.baseY = c.st.anchors.tray.y + ys[i];
      it.position.set(xs[i], c.st.anchors.tray.y + ys[i], c.st.anchors.tray.z);
      // Slightly rotate each item differently so the tray does not look mechanical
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

  // third person (wide, from the front) or first person (the child's eye level behind the tray)
  const levelCam = (st) => (view.fp ? [st.group.position.clone().add(V(0, 4.8, 11.5)), st.group.position.clone().add(V(0, 1.9, 0.5))] : [st.cam, st.look]);
  function applyView() { if (state.mode === 'level' && state.cur) flyCamera(...levelCam(state.cur.st), 0.9); }

  async function runLevel(index) {
    const L = LEVELS.levels[index], st = stages[index];
    const c = { index, L, st, patient: st.patient, helper: st.hero, grownup: st.helper, extras: [], injury: null, keepItem: null };
    state.cur = c;
    let wrongTotal = 0;
    addInjury(c);
    hud.showHomeBar(true);
    hud.viewBtn.classList.remove('hidden');
    hud.clearPins();
    hud.say(L.story, L.emoji, L.place);
    setControlLimits(true);
    await flyCamera(...levelCam(st), 1.8);
    check();
    stages.forEach((o, k) => (o.group.visible = k === index)); // hide other stages so the child can focus
    await wait(1.4); check();

    for (let si = 0; si < L.steps.length; si++) {
      const step = L.steps[si];
      hud.setDots(L.steps.length, si);
      hud.say(step.say, '🦸', `Step ${si + 1} of ${L.steps.length}`);
      state.items = layoutItems(c, step);
      const colors = ['#ff7aa8', '#5aa9ff', '#3ed07a', '#ff9d5c'];
      hud.setLabels(state.items.map((it, i) => ({ obj: it, text: it.userData.def.label, color: colors[i % 4] })));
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
        setTimeout(() => c.patient.userData.setMood(mood), 900);
        hud.toast('Oops! ' + step.hint);
        if (wrong >= 2) { const good = state.items.find((x) => x.userData.def.ok); state.glow = good; hud.glowLabel(good); }
      }
    }

    // level complete
    hud.setDots(L.steps.length, L.steps.length);
    hud.hideSay();
    const stars = wrongTotal <= 1 ? 3 : wrongTotal <= 3 ? 2 : 1;
    state.stars[index] = Math.max(state.stars[index], stars);
    state.unlocked = Math.max(state.unlocked, Math.min(3, index + 1));
    save();
    hud.setStars(state.stars.reduce((a, b) => a + b, 0));
    healed(c);
    c.helper.userData.setMood('happy');
    sfx.win();
    spawnBurst(st, st.anchors.patient.clone().add(V(0, 3, 0)), [0xffd23f, 0xff7aa8, 0x3ed07a, 0x5aa9ff]);
    await tween(1.4, (k) => { c.patient.position.y = st.anchors.patient.y + Math.abs(Math.sin(k * Math.PI * 3)) * 0.8; });
    check();
    const last = index === 3;
    hud.showWin({
      emoji: L.emoji, title: last ? 'All Done, Hero!' : L.title + ' Hero!', stars,
      nextLabel: last ? '🏅 Get certificate' : 'Next adventure ▶',
      onNext: () => (last ? finale() : startLevel(index + 1)),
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
      st.patient.position.copy(st.anchors.patient);
      st.patient.userData.setMood('happy');
      for (const who of [st.helper, st.hero]) { who.userData.busyArms = false; who.userData.armR.rotation.set(0, 0, 0.12); who.userData.armL.rotation.set(0, 0, -0.12); who.userData.upper.rotation.set(0, 0, 0); who.userData.setMood('happy'); }
      st.hero.position.copy(st.anchors.grownup); st.hero.position.x = st.anchors.grownup.x; st.hero.rotation.y = -0.6;
      st.helper.position.copy(i === 0 ? st.anchors.grownupStart : GROWN_SPOT(st));
      st.helper.rotation.y = -0.7;
      st.helper.visible = i !== 0;
    });
    // injury pieces were children of the characters: remove them
    if (state.cur) { state.cur.extras.forEach((e) => e.removeFromParent()); state.cur = null; }
  }

  async function startLevel(index) {
    state.run++; runAtStart = state.run;
    if (state.resolvePick) state.resolvePick(null);
    hud.hideIllustration && hud.hideIllustration();
    clearLevel();
    stages.forEach((o) => (o.group.visible = true));
    state.mode = 'level';
    try { await runLevel(index); } catch (e) { if (e !== ABORT) throw e; }
  }

  async function goHub() {
    state.run++; runAtStart = state.run;
    if (state.resolvePick) state.resolvePick(null);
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
    await flyCamera(HUB_CAM.pos, HUB_CAM.look, 1.6);
    if (state.mode !== 'hub') return;
    hud.setPins(LEVELS.levels.map((L, i) => ({
      emoji: L.emoji, title: L.title, place: L.place, stars: state.stars[i], color: ['#ffb400', '#ff6fa3', '#4aa3ff', '#2fbf71'][i],
      pos: STAGE_POS[i].clone().add(V(0, 5, 2)), locked: i > state.unlocked, next: i === state.unlocked && state.stars[i] === 0,
      onClick: () => (i > state.unlocked ? (sfx.bad(), hud.toast('Finish the earlier level first!')) : startLevel(i)),
    })));
  }

  async function finale() {
    state.run++; runAtStart = state.run;
    clearLevel();
    stages.forEach((o) => (o.group.visible = true));
    state.mode = 'finale';
    hud.setDots(0, 0);
    hud.showHomeBar(false);
    hud.viewBtn.classList.add('hidden');
    setControlLimits(false);
    await flyCamera(HUB_CAM.pos, HUB_CAM.look, 1.6);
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
    if (c) { if (c.spin) c.spin(t); if (c.spin2) c.spin2(t); if (c.spin3) c.spin3(t); }
  });

  function hover(it) {
    if (state.hovered) setHover(state.hovered, false);
    state.hovered = state.picking ? it : null;
    if (state.hovered) { setHover(state.hovered, true); sfx.pop(); }
  }

  function pick(it) { if (state.picking && state.resolvePick) state.resolvePick(it); }

  const api = {
    state, goHub, startLevel, hover, pick, setHero, applyView, flyCamera, onMenu: null,
    async menuView(fly = true) { state.run++; runAtStart = state.run; if (state.resolvePick) state.resolvePick(null); hud.closeOverlay(); hud.hideIllustration && hud.hideIllustration(); hud.clearLabels(); hud.clearPins(); hud.hideSay(); hud.hideToast(); hud.setDots(0, 0); clearLevel(); stages.forEach((o) => (o.group.visible = true)); state.mode = 'menu'; hud.showHomeBar(false); hud.viewBtn.classList.add('hidden'); setControlLimits(false); if (fly) await flyCamera(HUB_CAM.pos, HUB_CAM.look, 1.4); },
     getTargets: () => (state.picking ? state.items : []),
    start() { return goHub(); },
  };
  return api;
}
