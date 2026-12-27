// People who need help inside the maze. Each one waits at the end of a path.
// The child picks what to do; for CPR they also push on the chest, in time with the beat.
import * as THREE from 'three';
import { COLORS } from '../materials/palette.js';
import { lambert, basic, mesh } from '../materials/materials.js';
import { makeKid, LIE_UP } from '../characters/characters.js';
import { ikQuats, holdQuats, moveArm, armNow, noseSpot, HOLDS } from '../characters/reach.js';
import { makeItem, makePlaster, makeStandTap } from '../items/items.js';
import { tween, wait } from '../animations/animations.js';
import { sfx } from '../hud/sound.js';
import { look, tell } from '../characters/hero.js';
import { CHARACTERS } from '../characters/egypt.js';
import { tr, fill } from '../i18n/lang.js';

const SIZE = 0.75;                 // the same scale as the hero, a bit smaller
const PUSHES = 30, BEAT = 60 / 110; // 30 pushes, 110 a minute
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export const PATIENTS = [
  { id: 'cpr', emoji: '❤️', label: 'CPR', who: 'friend', name: 'Omar', kid: { skin: 1, hair: 0, shirt: 4 },
    ask: '{name} does not wake up and {he} is not breathing. What first?',
    options: [['📣', 'Shout for an adult and call 123'], ['💦', 'Splash water on {his} face'], ['🚶', 'Leave {him} to sleep']], answer: 0 },
  { id: 'nose', emoji: '👃', label: 'Nosebleed', who: 'snohy', name: 'Nour', kid: { girl: true, skin: 2, hair: 3, shirt: 0 },
    ask: '{name} has a nosebleed. What should {he} do?',
    options: [['🙆', 'Lean back'], ['🤏', 'Lean forward and pinch the soft part'], ['🤧', 'Blow {his} nose']], answer: 1,
    done: 'Keep pinching for 10 minutes.' },
  { id: 'burn', emoji: '🔥', label: 'Burn', who: 'bakkar', name: 'Ali', kid: { skin: 0, hair: 1, shirt: 3 },
    ask: '{name} burned {his} hand. What helps?',
    options: [['🧈', 'Put butter on it'], ['🧊', 'Put ice on it'], ['🚰', 'Cool running water']], answer: 2,
    done: 'Cool the burn under running water, and tell an adult.' },
  { id: 'cut', emoji: '🩹', label: 'Small cut', who: 'girl', name: 'Mona', kid: { girl: true, skin: 1, hair: 0, shirt: 2 },
    ask: '{name} has a small cut on {his} knee. What do we do?',
    options: [['🩹', 'Clean it and cover it'], ['🖐️', 'Touch the blood'], ['🍃', 'Put a leaf on it']], answer: 0,
    done: 'Clean it, then cover it with a plaster.' },
  { id: 'cough', emoji: '😮', label: 'Coughing', name: 'Karim', kid: { skin: 3, hair: 2, shirt: 1 },
    ask: 'Food went down the wrong way. Karim is coughing hard. What do we say?',
    options: [['🥤', 'Drink fast!'], ['💨', 'Keep coughing!'], ['🤫', 'Stop coughing!']], answer: 1,
    done: 'If he cannot breathe, speak or cough: shout for help and call 123!' },
];

/** A round sign that floats over someone who needs help. */
function sign(emoji) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#ff4b5c'; x.beginPath(); x.arc(64, 64, 62, 0, 7); x.fill();
  x.fillStyle = '#fff'; x.beginPath(); x.arc(64, 64, 50, 0, 7); x.fill();
  x.font = '60px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(emoji, 64, 70);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false }));
  s.scale.setScalar(1.5); s.renderOrder = 5;
  return s;
}

/** The CPR game: push the heart PUSHES times, in time with the beat. keys(fn) hears the keyboard, onPush() moves the hands. */
export function pushGame(panel, keys, onPush) {
  let count = 0, last = 0;
  panel.innerHTML = `<h2>${tr('Push hard and fast in the middle of the chest!')}</h2><div class="cpr"><button class="heart" aria-label="${tr('Push')}">❤️<b>${tr('PUSH')}</b></button><div><div class="count">0 / ${PUSHES}</div><div class="bar"><i></i></div><div class="tip">${tr('Press the heart (or Space) every time it jumps.')}</div></div></div>`;
  const heart = panel.querySelector('.heart'), tip = panel.querySelector('.tip');
  heart.style.animationDuration = `${BEAT}s`;
  return new Promise((ok) => {
    const push = () => {
      if (count >= PUSHES) return;
      const now = performance.now(), gap = (now - last) / 1000;
      if (gap < 0.2) return;                     // two fingers at once count as one push
      last = now;
      count++; onPush(); sfx.pop();
      panel.querySelector('.count').textContent = `${count} / ${PUSHES}`;
      panel.querySelector('.bar i').style.width = `${(count / PUSHES) * 100}%`;
      if (count > 1) tip.textContent = tr(gap > 0.8 ? '⏩ A little faster!' : gap < 0.4 ? '🐢 A little slower!' : '⭐ Great rhythm!');
      if (count === PUSHES) setTimeout(ok, 500);
    };
    heart.addEventListener('pointerdown', (e) => { e.preventDefault(); push(); });
    heart.addEventListener('click', (e) => { if (e.detail === 0) push(); });
    keys((k) => { if (k === ' ' || k === 'enter') push(); });
  });
}

/** Puts a patient in the maze. at: {x, z} of the cell, out: [dx, dz] towards the only way in. */
export function makePatient(info, board, at, out) {
  if (info.who && info.who !== look.character) { // one of the friends; when the player is that friend, another child sits here
    const T = (text) => tell(text, info.who), C = CHARACTERS[info.who];
    info = { ...info, kid: { character: info.who }, name: tr(C.name), ask: T(info.ask), options: info.options.map(([e, t]) => [e, T(t)]) };
  } else {
    const T = (text) => fill(text, info.name, info.kid.girl);
    info = { ...info, name: tr(info.name), ask: T(info.ask), options: info.options.map(([e, t]) => [e, T(t)]) };
  }
  const g = new THREE.Group(); g.position.set(at.x, 0.05, at.z); board.add(g);
  const kid = makeKid({ ...info.kid, scale: SIZE }), u = kid.userData; kid.rotation.order = 'YXZ'; g.add(kid);
  const face = Math.atan2(out[0], out[1]);
  kid.rotation.y = face;
  const p = { info, g, kid, out, helped: false, act: null };
  const red = (parent, x, y, z, r = 0.09, color = 0xe03a4e) => { const m = mesh(new THREE.SphereGeometry(r, 12, 10), lambert(color), x, y, z); parent.add(m); return m; };
  if (info.id === 'cpr') {                 // lying on the back, across the path
    kid.rotation.set(-Math.PI / 2, face + Math.PI / 2, 0);
    const along = V(0, 0, 1).applyAxisAngle(V(0, 1, 0), face + Math.PI / 2);
    kid.position.copy(along.multiplyScalar(0.95)).setY(LIE_UP * SIZE); u.setLying(1);
    u.setMood('ouch');
  } else if (info.id === 'nose' || info.id === 'cut') {
    g.add(mesh(new THREE.CylinderGeometry(0.27, 0.3, 0.36, 18), lambert(0xb97a4a), 0, 0.18, -0.02));
    u.setSit(true); kid.position.y = -0.36; u.setMood('sad');
    p.mark = info.id === 'nose' ? red(u.nose, 0, -0.1, 0.05, 0.07) : red(u.knee, 0, 0, 0.02);
  } else if (info.id === 'burn') {
    u.setMood('ouch'); u.busyArms = true; u.armR.rotation.set(-1.2, 0, 0.1); u.setHand('R', 'open');
    p.mark = red(u.armR.userData.hand, 0, -0.08, 0.02, 0.09, COLORS.burn);
  } else u.setMood('ouch');
  p.sign = sign(info.emoji); p.sign.position.set(0, info.id === 'cpr' ? 1.5 : 2.6, 0); g.add(p.sign);
  p.top = p.sign.position.y;
  p.update = (t) => {
    // a lying body has no legs to walk with and no arms to swing, so only the face stays alive
    u.update(t);
    p.sign.position.y = p.top + Math.sin(t * 3) * 0.12;
    if (p.helped) return;
    if (info.id === 'cough') u.upper.rotation.x = 0.22 + Math.max(0, Math.sin(t * 2.2)) * Math.sin(t * 26) * 0.07;
    if (info.id === 'nose' && p.mark.visible) p.mark.position.y = -0.1 - ((t * 0.8) % 1) * 0.35;
  };
  return p;
}

/**
 * Runs one rescue. ctx: { hero(), heroScale, hud, onFrame(fn) → off(), alive() }.
 * Resolves true when the person is helped (never, if the child leaves).
 */
export function rescue(p, ctx) {
  const { info, kid, g } = p, u = kid.userData, hud = ctx.hud, hero = ctx.hero(), h = hero.userData;
  const offs = [];
  const every = (fn) => offs.push(ctx.onFrame(fn));
  const panel = document.createElement('div'); panel.id = 'maze-help'; panel.className = 'hit story-quiz';
  document.getElementById('ui').append(panel);
  p.sign.visible = false;
  const nuzzle = (kidX, side, spot, hold, secs = 0.6) => { // a hand goes to a spot and stays there
    kidX.userData.busyArms = true; kidX.userData.setHand(side, hold.pose || hold);
    const from = armNow(kidX, side); let t0 = null;
    every((t) => { if (t0 === null) t0 = t; moveArm(kidX, side, from, hold.palm ? holdQuats(kidX, side, spot(), hold) : ikQuats(kidX, side, spot()), Math.min(1, (t - t0) / secs)); });
  };
  const place = (o, x, y, z, turn = 0) => { o.position.set(x, y, z); o.rotation.y = turn; g.add(o); o.traverse((m) => { if (m.userData.isHit) m.visible = false; }); return o; };
  const face = Math.atan2(p.out[0], p.out[1]);
  const near = (side, y, out) => V(side, y, out).applyAxisAngle(V(0, 1, 0), face); // side/out as seen by the hero

  function note(text, sub = '') { panel.innerHTML = `<div class="done"><b>${tr(text)}</b>${sub ? `<span>${tr(sub)}</span>` : ''}</div>`; }

  function question() {
    return new Promise((ok) => {
      panel.innerHTML = `<h2><i>${info.emoji}</i>${info.ask}</h2><div class="opts"></div>`;
      const opts = panel.querySelector('.opts');
      info.options.forEach(([emoji, text], i) => {
        const b = document.createElement('button'); b.className = 'opt'; b.innerHTML = `<i>${emoji}</i>${text}`;
        b.onclick = () => {
          if (opts.classList.contains('over')) return;
          if (i !== info.answer) { b.disabled = true; b.classList.add('no'); sfx.bad(); return; }
          opts.classList.add('over'); b.classList.add('yes'); sfx.good(); setTimeout(ok, 700);
        };
        opts.append(b);
      });
      ctx.keys((k) => { const b = opts.children[Number(k) - 1]; if (b) b.click(); });
    });
  }

  const ACT = {
    async nose() {
      u.setHand('R', 'relaxed');
      await tween(0.6, (k) => (u.upper.rotation.x = 0.3 * k));
      nuzzle(kid, 'R', () => noseSpot(kid), HOLDS.nose); await wait(0.7); p.mark.visible = false;
    },
    async burn() {
      // a tap on the ground: the water runs down over the hand, into the bowl
      nuzzle(kid, 'R', () => g.localToWorld(near(0.34, 0.84, 0.52)), 'open'); await wait(0.7);
      const hand = g.worldToLocal(u.armR.userData.hand.localToWorld(V(0, -0.08, 0.02)));
      const tap = place(makeStandTap(1.25, 0.42), hand.x, 0, hand.z, face), { water } = tap.userData;
      await tween(0.35, (k) => tap.scale.setScalar(Math.max(0.01, k)));
      water.visible = true; sfx.splash(); await tween(0.3, (k) => water.scale.set(1, Math.max(0.01, k), 1));
      every((t) => water.scale.set(1 + Math.sin(t * 20) * 0.12, 1, 1)); await wait(1.6);
      p.mark.material.color.setHex(0xffc4b0); p.extras = [tap];
    },
    async cut() {
      const at = g.worldToLocal(u.knee.localToWorld(V(0, 0.02, 0.09))), from = at.clone().add(V(0, 1.6, 0));
      const cloth = place(makeItem('wipes', 0.35), from.x, from.y, from.z);
      await tween(0.6, (k) => cloth.position.lerpVectors(from, at, k)); await tween(0.8, (k) => (cloth.position.x = at.x + Math.sin(k * 16) * 0.07), (t) => t); cloth.visible = false; p.mark.visible = false;
      const b = makePlaster(0.16, 0.15); u.knee.add(b); // on the knee itself, wrapped around it
      await tween(0.6, (k) => b.position.set(0, 0.06, -0.14 + (1 - k) * 1.3)); sfx.pop(); p.extras = [cloth];
    },
    async cough() { hud.burst && hud.burst(hero, 'Keep coughing!', 2200, '#ff9d5c', 3); await wait(2.2); u.upper.rotation.x = 0; },
    cpr,
  };

  /** Kneel, put both hands on the chest and push in time with the heart. */
  async function cpr() {
    hud.burst && hud.burst(hero, '📣 HELP! 📞 123', 2200, '#ff6b6b', 3); sfx.ring();
    note('Help is coming!', 'Now push on the chest until the ambulance is here.');
    const start = hero.position.clone(), beside = g.position.clone().add(near(0, 0, 0.8)).setY(start.y);
    // stand at the chest (the kid lies across the path, with the head to one side)
    const chest0 = g.worldToLocal(u.anchors.chest.getWorldPosition(V())), side = V(1, 0, 0).applyAxisAngle(V(0, 1, 0), face);
    beside.addScaledVector(side, chest0.dot(side));
    await tween(0.7, (k) => hero.position.lerpVectors(start, beside, k));
    await tween(0.5, (k) => { h.setKneel(k); h.upper.rotation.x = 0.75 * k; });
    let press = 0, down = 0;
    for (const s of ['L', 'R']) nuzzle(hero, s, () => u.anchors.chest.localToWorld(V(s === 'L' ? -0.035 : 0.035, 0, 0.08 - 0.14 * press)), 'flat');
    await wait(0.6);
    every((t, dt) => { down = Math.max(0, down - dt * 5); press += ((down > 0.35 ? 1 : 0) - press) * Math.min(1, dt * 24); h.upper.rotation.x = 0.75 + press * 0.07; });
    await pushGame(panel, ctx.keys, () => { down = 1; });
    ctx.keys(null); offs.splice(0).forEach((f) => f());
    sfx.siren(); note('🚑 The ambulance team is here!', tr('You did great. They will take care of {name} now.', { name: info.name }));
    u.upper.rotation.set(0, 0, 0); u.setMood('happy'); u.setHand('L', 'relaxed');
    for (const s of ['L', 'R']) { const a = h['arm' + s]; h.setHand(s, 'relaxed'); a.rotation.set(0, 0, s === 'L' ? -0.12 : 0.12); a.userData.forearm.rotation.set(a.userData.restBend, 0, 0); }
    h.busyArms = false;
    await tween(0.5, (k) => { h.setKneel(1 - k); h.upper.rotation.x = 0.75 * (1 - k); });
    await wait(1.4);
    await tween(0.6, (k) => hero.position.lerpVectors(beside, start, k));
  }

  const close = () => { offs.splice(0).forEach((f) => f()); panel.remove(); ctx.keys(null); };
  const done = (async () => {
    await question(); if (!ctx.alive()) return false;
    ctx.keys(null);
    if (info.id !== 'cpr') note('Yes! Well done!', info.done);
    await ACT[info.id](); if (!ctx.alive()) return false;
    p.helped = true; p.sign.visible = false; u.setMood('happy'); sfx.win();
    if (info.id !== 'cpr') await wait(2.6);
    if (!ctx.alive()) return false;
    close();
    return true;
  })();
  return { done, close };
}
