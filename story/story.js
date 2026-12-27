// Story mode: "The Little Heroes Club". Every line of story.json is read aloud, shown as text and acted out in 3D.
//   story.json : the words, who says them, which little scene (act) goes with them, and the quiz
//   voice.json : the recorded voices (made by make-voice.py)
//   story-ar.json, voice-ar.json, arabic.js : the same story in Egyptian Arabic
//     (voice-ar.json holds computer voices for now, made with Supertonic 3 (Supertone). use-recordings.py puts real people in their place.)
import * as THREE from 'three';
import ENGLISH from './story.json';
import VOICE_EN from './voice.json';
import VOICE_AR from './voice-ar.json';
import { arabic, arabicStory } from './arabic.js';
import { createGarden } from './garden.js';
import { makeKid } from '../characters/characters.js';
import { buildHero, look } from '../characters/hero.js';
import { ikQuats, holdQuats, moveArm, armNow, earSpot, noseSpot, HOLDS } from '../characters/reach.js';
import { makeItem, makeAmbulance } from '../items/items.js';
import { addUpdater, cancelTweens, tween, wait, sparkles } from '../animations/animations.js';
import { COLORS } from '../materials/palette.js';
import { lambert, phong, basic, mesh } from '../materials/materials.js';
import { sfx, sound, playVoice } from '../hud/sound.js';
import { onLang, setLang } from '../i18n/lang.js';

const POS = new THREE.Vector3(0, 0, -200);     // far away from the town, the lessons and the maze
const SIT_Y = -0.62;                           // how far a kid goes down to sit on the bench
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const DOWN = { L: [0, 0, -0.12], R: [0, 0, 0.12] }, UP = { L: [0, 0, -2.7], R: [0, 0, 2.7] };
const FACES = { Narrator: '📖', 'Titi Sherry': '🎀', Bakkar: '🧢', Snohy: '👑', Fatota: '👨‍🏫', All: '🌟' };
const INKS = { Narrator: '#8a63ff', 'Titi Sherry': '#ff6f9f', Bakkar: '#3d8ff0', Snohy: '#e07b1f', Fatota: '#22a565', All: '#e0a000' };
// cameras: where to look, how far away, and from how high
const CAMS = {
  far: [V(0, 3, -2), 21, 0.3], wide: [V(0, 2.1, 0), 13.5, 0.24], mid: [V(-1, 2.0, 0), 8.6, 0.16], face: [V(-1.5, 2.2, 0.2), 4.6, 0.1],
  box: [V(0, 1.6, 2), 9, 0.3], box2: [V(0, 1.6, 2), 10, 0.35], benny: [V(0, 1.2, 0.6), 6, 0.25], tap: [V(-4.2, 1.9, 0.6), 7, 0.18], blows: [V(-0.6, 2.4, 0), 9.2, 0.16],
};

let STORY = ENGLISH, VOICE = VOICE_EN, ar = false;
const L$ = (text) => (ar ? arabic(text) : text);      // a button or a bubble in the language of the story
onLang((isArabic) => { // the language of the whole game
  ar = isArabic; STORY = ar ? arabicStory(ENGLISH) : ENGLISH; VOICE = ar ? VOICE_AR : VOICE_EN;
});

export function createStory({ scene, camera, controls, hud, flyCamera, onExit }) {
  const root = new THREE.Group();
  root.position.copy(POS); root.visible = false;
  scene.add(root);
  const { group, bench, table, crates, greenBox, tap, benny } = createGarden();
  root.add(group);

  // ---- cast ----
  const titi = makeKid({ character: 'girl' });
  const bakkar = makeKid({ character: 'bakkar' });
  const snohy = makeKid({ character: 'snohy' });
  const fatota = makeKid({ character: 'fatota', scale: 1.25 });
  const child = makeKid({ character: 'friend' });
  let you = buildHero(true);                       // the player, who joins for the medals
  root.add(titi, bakkar, snohy, fatota, child, you);
  const cast = () => [titi, bakkar, snohy, fatota, child, you];
  cast().forEach((k) => (k.rotation.order = 'YXZ'));

  // ---- small helpers. While `quick` is on, everything jumps straight to its end (used to go back or skip) ----
  let quick = false;
  const props = [], tickers = [];
  const T = (secs, fn, ease) => { if (quick) { fn(1); return Promise.resolve(); } return tween(secs, fn, ease); };
  const W = (secs) => (quick ? Promise.resolve() : wait(secs));
  const say = (obj, text, ms = 2200, color = '#4aa3ff', dy = 3.2) => { if (!quick) hud.burst(obj, L$(text), ms, color, dy + (obj.userData.upper ? 0.35 : 0)); };
  const snd = (name) => { if (!quick) sfx[name](); };
  const put = (k, x, z, ry = 0, y = 0) => { k.visible = true; k.position.set(x, y, z); k.rotation.set(0, ry, 0); };
  const mood = (m, ...kids) => kids.forEach((k) => k.userData.setMood(m));
  const local = (obj, off) => root.worldToLocal(off ? obj.localToWorld(off.clone()) : obj.getWorldPosition(V()));
  const spark = (v) => { if (!quick) sparkles(scene, root.localToWorld(v.clone()), 8, [0xffd23f, 0xff7aa8, 0x3ed07a]); };
  const armTo = (k, side, rot, secs = 0.4) => {
    const a = k.userData['arm' + side], from = a.rotation.toArray().slice(0, 3);
    k.userData.busyArms = true; a.userData.hand.userData.posed = false;
    return T(secs, (e) => a.rotation.set(...from.map((f, i) => f + (rot[i] - f) * e)));
  };
  const point = (k, side = 'R') => armTo(k, side, [-1.4, 0, 0]);
  const rest = (k) => Promise.all(['L', 'R'].map((s) => armTo(k, s, DOWN[s]))).then(() => { k.userData.busyArms = false; });
  /** Lets go of whatever the hands were holding and stands up straight again. */
  const relax = (...kids) => { tickers.length = 0; for (const k of kids) { const u = k.userData; u.upper.rotation.x = 0; for (const h of ['L', 'R']) { const a = u['arm' + h]; a.rotation.set(...DOWN[h]); a.userData.forearm.rotation.set(a.userData.restBend, 0, 0); u.setHand(h, 'relaxed'); } u.busyArms = false; } };
  const hooray = (...kids) => Promise.all(kids.map(async (k, i) => {
    armTo(k, 'L', UP.L, 0.3); armTo(k, 'R', UP.R, 0.3);
    await T(1.5, (e) => (k.position.y = Math.abs(Math.sin(e * Math.PI * (3 + i % 2))) * 0.6)); k.position.y = 0;
  }));
  const wave = (k, secs = 1.8) => { k.userData.busyArms = true; return T(secs, (e) => k.userData.armR.rotation.set(0, 0, 2.3 + Math.sin(e * 20) * 0.3), (e) => e); };
  /** Walks (or runs) to a spot, facing the way it goes, then turns to `ry`. */
  const go = async (k, x, z, secs = 1.4, ry = 0) => {
    const a = k.position.clone(), b = V(x, 0, z);
    k.visible = true; k.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
    await T(secs, (e) => { k.position.lerpVectors(a, b, e); }, (e) => e);
    k.rotation.y = ry; k.position.copy(b);
  };
  const prop = (kind, pos, scale = 0.8) => {
    const p = typeof kind === 'string' ? makeItem(kind, scale) : kind;
    p.traverse((o) => { if (o.userData.isHit) o.visible = false; });
    p.position.copy(pos); root.add(p); props.push(p);
    T(0.35, (e) => p.scale.setScalar(Math.max(0.001, scale * e)));
    if (p.userData.tick) tickers.push(p.userData.tick);
    return p;
  };
  const fly = (p, to, secs = 0.9, high = 0.8) => { const a = p.position.clone(); return T(secs, (e) => { p.position.lerpVectors(a, to, e); p.position.y += Math.sin(e * Math.PI) * high; }); };
  /** Keeps a hand on a (moving) spot. */
  const hold = (k, side, spot, pose, secs = 0.5) => {
    const ud = k.userData, grab = pose.palm ? pose : null; // a word, or one of HOLDS
    ud.busyArms = true; ud.setHand(side, grab ? grab.pose : pose);
    const from = armNow(k, side); let t0 = null; const now = quick;
    tickers.push((t) => {
      if (t0 === null) t0 = t;
      const e = now ? 1 : Math.min(1, (t - t0) / secs);
      moveArm(k, side, from, grab ? holdQuats(k, side, spot(t), grab) : ikQuats(k, side, spot(t)), e);
    });
  };
  const patch = (parent, pos, size, color) => { const m = mesh(new THREE.SphereGeometry(size, 14, 10), lambert(color), pos.x, pos.y, pos.z); parent.add(m); props.push(m); return m; };
  const phoneFor = (k) => {
    const p = new THREE.Group();
    p.add(mesh(new THREE.BoxGeometry(0.17, 0.36, 0.045), phong(0x3a4160)), mesh(new THREE.PlaneGeometry(0.14, 0.3), basic(0x7cf0c0), 0, 0, 0.024));
    p.position.set(0, -0.15, 0.078); // on the palm, with the fingers behind it
    k.userData.armR.userData.hand.add(p); props.push(p);
    hold(k, 'R', () => earSpot(k), HOLDS.phone);
  };
  const sit = async (k, x, z, ry = 0) => { bench.visible = true; bench.position.set(x, 0, z); put(k, x, z, ry); k.userData.setSit(true); k.position.y = SIT_Y; };
  const call123 = (x, y, z) => { const n = prop('key123', V(x, y, z), 0.95); tickers.push((t) => { n.rotation.y = Math.sin(t * 2) * 0.3; }); snd('ring'); return n; };
  const talk = (k) => { k.userData.busyArms = true; return T(2.4, (e) => { const s = Math.sin(e * Math.PI); k.userData.armR.rotation.set(-1.1 * s, 0, 0.12 + 0.4 * s); k.userData.armL.rotation.set(-0.8 * s, 0, -0.12 - 0.35 * s); }); };

  /** Everything back to its place before a mission is set up. */
  function reset() {
    cancelTweens(); hud.clearBursts();
    props.splice(0).forEach((p) => p.removeFromParent()); tickers.length = 0;
    for (const k of cast()) {
      const u = k.userData;
      u.busyArms = false; u.armRHeld = false; u.upper.rotation.set(0, 0, 0); u.setSit(false); u.setMood('happy');
      for (const s of ['L', 'R']) { const a = u['arm' + s]; a.rotation.set(...DOWN[s]); a.userData.forearm.rotation.set(a.userData.restBend, 0, 0); u.setHand(s, 'relaxed'); }
      k.visible = false;
    }
    for (const o of [bench, table, tap, benny, ...crates]) o.visible = false;
    benny.rotation.set(0, 0, 0); benny.userData.head.rotation.set(0, 0, 0);
    tap.userData.water.visible = false; tap.position.set(-5.35, 0, 0.1); tap.scale.x = -1; greenBox.scale.setScalar(1);
    greenBox.userData.lid.rotation.x = 0; greenBox.rotation.z = 0; greenBox.position.set(-7.6, 0, -2.2);
  }
  const line = (teacherToo = true) => { put(titi, -3.2, 0.3, 0.2); put(bakkar, -0.8, 0, 0.1); put(snohy, 1.6, 0.2, -0.1); if (teacherToo) put(fatota, 4.4, -0.5, -0.3); };

  // ---- how each mission starts ----
  const SETUP = {
    box: () => { line(); greenBox.position.set(0, 0, 2.4); greenBox.visible = true; },
    what: () => { put(bakkar, -5.5, 0.6, Math.PI / 2); put(titi, 4.4, 0.4, -0.6); put(snohy, 2.7, -1.6, -0.5); },
    help: () => { sit(child, -4, 0, 0.2); mood('sad', child); patch(child.userData.knee, V(0, 0, 0.02), 0.1, COLORS.injury); put(snohy, 3.4, 0.2, -0.5); put(titi, 1.2, -1.2, 0.3); put(bakkar, 6.7, -1.2, -0.4); },
    emergency: () => { put(titi, -4.8, 0.4, 0.3); put(bakkar, -2.6, 0, 0); put(snohy, -0.5, 0.5, -0.2); crates.forEach((c) => { c.visible = true; c.position.set(...c.userData.home).add(V(6.3, 0, -1.4)); c.rotation.set(0, 0, 0); }); },
    cut: () => { bench.visible = true; bench.position.set(0, 0, 0.4); benny.visible = true; benny.position.set(0, 0.46, 0.4); put(titi, -4.4, -0.2, 0.6); put(bakkar, -2.4, 0, 0.5); put(snohy, 6.5, -1, -0.6); patch(benny.userData.armR, V(0.02, -0.3, 0.13), 0.075, 0xd93a4e); },
    nose: () => { put(snohy, -1.2, 0, 0.2); put(titi, 1.6, 0.2, -0.6); put(bakkar, 4, -0.8, -0.5); put(fatota, 6.4, -1.6, -0.5); },
    choking: () => { line(); table.visible = true; table.position.set(0.4, 0, 2.3); prop('candy', V(0.1, 1.5, 2.3), 0.7); prop('butter', V(0.8, 1.5, 2.2), 0.45); },
    burn: () => { put(bakkar, -2.2, 0.2, 0.7); table.visible = true; table.position.set(-0.6, 0, 0.9); prop('kettle', V(-0.6, 1.52, 0.9), 0.48); put(titi, 1.9, 0, -0.5); put(snohy, 6.5, -0.8, -0.5); tap.visible = true; },
    bump: () => { bench.visible = true; bench.position.set(1.1, 0, 0.5); benny.visible = true; benny.position.set(-2.6, 0, 0.7); put(titi, -4.8, -0.4, 0.8); put(bakkar, 2.3, -1.3, -0.5); put(snohy, 6.6, -0.9, -0.6); },
    party: () => { greenBox.position.set(0, 0, 2.2); greenBox.scale.setScalar(0.72); put(titi, -4.4, 0, 0.3); put(bakkar, -2.2, -0.4, 0.15); put(snohy, 2.2, -0.4, -0.15); put(fatota, 0, -1.4); put(you, 4.4, 0, -0.3); },
  };

  // ---- the little scenes, one for each line of the story ----
  let nose = null, burnt = null, lump = null, slap = 1, iceTowel = null;
  const injury = () => props.find((p) => p.parent === benny.userData.armR);
  const ACT = {
    async hello() { await Promise.all([wave(titi), wave(bakkar), wave(snohy), wave(fatota)]); },
    async names() { for (const [k, n, c] of [[titi, 'Titi Sherry', INKS['Titi Sherry']], [bakkar, 'Bakkar', INKS.Bakkar], [snohy, 'Snohy', INKS.Snohy], [fatota, 'Fatota', INKS.Fatota]]) { say(k, n, 4200, c, k === fatota ? 3.7 : 3); await W(0.75); } },
    async discover() { for (const k of [titi, bakkar, snohy]) rest(k); await Promise.all([go(titi, -2.7, 2, 1.2, 1.2), go(bakkar, -1.5, 0.2, 1, 0.4), go(snohy, 1.5, 0.2, 1, -0.4)]); mood('ouch', bakkar); say(bakkar, 'Wow!', 1800, INKS.Bakkar); await point(snohy); },
    async boxGlow() { spark(V(0, 2, 2.4)); await T(1.2, (e) => (greenBox.rotation.z = Math.sin(e * 22) * 0.05 * (1 - e)), (e) => e); },

    async trip() { await go(bakkar, -1.4, 0.6, 1.1, Math.PI / 2); mood('ouch', bakkar); snd('bad'); await T(0.45, (e) => { bakkar.rotation.x = 1.25 * e; bakkar.position.y = -0.05 * e; bakkar.position.x = -1.4 + 0.5 * e; }); say(bakkar, 'Oops!', 1500, INKS.Bakkar, 1.6); mood('worried', titi, snohy); },
    async knee() { await sit(bakkar, -1.4, 0, 0.25); mood('ouch', bakkar); const k = patch(bakkar.userData.knee, V(0, 0, 0.02), 0.1, COLORS.injury); await T(1.5, (e) => k.scale.setScalar(1 + Math.sin(e * 18) * 0.2), (e) => e); k.scale.setScalar(1); },
    async lilyRuns() { await go(titi, 0.9, 0.4, 1.1, -1.1); },
    async comfort() { await point(titi); mood('happy', bakkar); snd('good'); spark(V(-1.2, 3, 0.4)); },
    async teacherComes() { const M = STORY.missions[mission].id, x = { emergency: 2.5, what: 5 }[M] || 4.4; put(fatota, M === 'emergency' ? -9 : 10, M === 'emergency' ? -2.4 : -1.2); await go(fatota, x, -0.5, 1.4, -0.4); mood('happy', fatota); },
    async teacherTalks() { await talk(fatota); },
    async everyone() { rest(titi); await go(snohy, 2.7, 0.9, 0.9, -0.3); say(titi, 'Family', 2600, INKS['Titi Sherry']); await W(0.7); say(snohy, 'Neighbours', 2300, INKS.Snohy); await W(0.6); say(bakkar, 'Friends', 2000, INKS.Bakkar, 2.6); },
    async helpYou() { await point(fatota); say(fatota, '💚', 2000, '#ffffff', 3.7); },
    async cheer() { snd('win'); const up = cast().filter((k) => k.visible && k !== fatota && !k.userData.sitting); mood('happy', ...cast()); await hooray(...up); },

    async notice() { await go(snohy, -1.6, 0.2, 1.4, -0.9); mood('worried', snohy); say(child, 'Sniff…', 1800, '#8aa0ff', 2.4); await point(snohy, 'L'); },
    async samiAsks() { rest(snohy); say(snohy, '?', 2000, INKS.Snohy); await T(1, (e) => (snohy.rotation.y = -0.9 + 1.1 * e)); },
    async shout() { mood('ouch', snohy); snohy.rotation.y = 0.2; armTo(snohy, 'L', UP.L, 0.3); await armTo(snohy, 'R', UP.R, 0.3); snd('pop'); say(snohy, 'HELP!', 2400, '#ff6b6b', 3.6); },
    async fetchTeacher() { mood('worried', snohy); rest(snohy); await go(snohy, 1.9, 0.6, 1.1, 1.1); await point(snohy, 'L'); say(fatota, "I'm coming!", 1900, INKS.Fatota, 3.7); await go(fatota, 3.4, -0.2, 0.7, -0.9); },
    async phone() { put(snohy, -1.6, 0.2, 0.15); rest(snohy); phoneFor(snohy); call123(0.6, 3.6, 0.2); await W(0.5); },
    async phoneTalk() { props.filter((p) => p.position.y > 2 && p.parent === root).forEach((p) => (p.visible = false)); for (const [w, c, y] of [['🧒 My name is Snohy', '#4aa3ff', 3], ['📍 The school garden', '#3ed07a', 3.75], ['🤕 A child is hurt', '#ff9d5c', 4.5]]) { say(snohy, w, 6000, c, y); await W(1.2); } },
    async friendGoes() { put(titi, -0.2, -0.4, -0.5); say(titi, 'I will fetch him!', 1900, INKS['Titi Sherry']); await go(titi, 3.2, 0.9, 1.3, 1); say(snohy, 'I will stay', 2200, INKS.Snohy); await Promise.all([go(titi, 0.4, 0.8, 1.4, -0.8), go(fatota, 2.2, -0.4, 1.4, -0.9)]); mood('happy', child); },

    async crash() { const home = crates.map((c) => c.position.clone()), to = [V(5.4, 0.55, -0.6), V(8, 0.55, -1.2), V(6.6, 0.55, 0.5)]; await W(0.5); snd('bad'); say(crates[2], '💥 CRASH!', 2400, '#ff6b6b', 1.4); await T(0.6, (e) => crates.forEach((c, i) => { c.position.lerpVectors(home[i], to[i], e); c.position.y += Math.sin(e * Math.PI) * 0.9; c.rotation.set(e * 1.57 * (i - 1), e * 0.5 * i, 0); })); },
    async freeze() { mood('worried', titi, bakkar, snohy); await T(0.4, (e) => [titi, bakkar, snohy].forEach((k) => (k.rotation.y = 1.1 * e))); [titi, bakkar, snohy].forEach((k) => say(k, '❗', 1600, '#ff9d5c')); },
    async pointTeacher() { const who = bakkar.visible && bakkar.position.x < 3 ? bakkar : snohy; await T(0.3, (e) => (who.rotation.y = 1.0 * e)); point(who, 'L'); await wave(fatota, 1.2); say(fatota, 'Tell me!', 2000, INKS.Fatota, 3.7); },
    async dialTeacher() { rest(bakkar); phoneFor(fatota); call123(0.6, 4.1, 0.6); await W(0.4); },
    async ambulance() { const a = makeAmbulance(); prop(a, V(-24, 0, -7), 1.2); snd('siren'); tickers.push((t) => a.userData.light.material.color.setHex(Math.floor(t * 6) % 2 ? 0xff4b5c : 0x5aa9ff)); say(fatota, '📍 School garden', 3600, '#3ed07a', 3.7); await T(2.6, (e) => (a.position.x = -24 + 15.5 * e)); mood('happy', titi, bakkar, snohy); },
    async danger() { crates.forEach((c) => say(c, '⚠️', 3500, '#ffd23f', 1.2)); props.filter((p) => p.userData.light === undefined && p.parent === root).forEach((p) => (p.visible = false)); relax(fatota); await go(snohy, 1, 0.7, 0.6, 1.2); fatota.rotation.y = -0.9; await point(fatota, 'R'); say(snohy, '✋ Stay back!', 2600, '#ff6b6b'); await go(snohy, -0.7, 0.5, 0.8, 0.4); },

    async bennyCut() { say(benny, 'Oh no!', 1900, '#ff6b6b', 2.3); await T(1.4, (e) => (benny.rotation.z = Math.sin(e * 16) * 0.05), (e) => e); benny.rotation.z = 0; },
    async adamAsks() { mood('worried', bakkar, titi, snohy); say(bakkar, '?', 1800, INKS.Bakkar); await T(0.6, (e) => (bakkar.rotation.y = 0.5 + 0.5 * e)); },
    async plaster() { const c = injury(), at = () => local(c, V(0.02, 0, 0.09)); const w = prop('cloth', V(1.8, 2, 1.4), 0.3); await W(0.4); await fly(w, at(), 0.8, 0.4); await T(1.1, (e) => (w.position.x = at().x + Math.sin(e * 18) * 0.08), (e) => e); w.visible = false; c.visible = false; const p = prop('bandage', V(1.8, 2, 1.4), 0.24); p.rotation.set(1.2, 0, 0.6); await fly(p, at(), 0.8, 0.4); snd('good'); spark(at()); },
    async press() { props.filter((p) => p !== injury()).forEach((p) => (p.visible = false)); const c = injury(); c.visible = true; c.scale.setScalar(1.7); rest(fatota); await go(fatota, 1.7, -0.3, 1, -0.7); fatota.userData.upper.rotation.x = 0.55; const w = prop('cloth', local(c, V(0.05, 0, 0.1)), 0.32); w.rotation.x = 0.8; hold(fatota, 'R', () => root.localToWorld(w.position.clone().add(V(0.05, 0.12, 0.1))), 'flat'); await W(0.8); snd('good'); },
    async call123() { cast().forEach((k) => k.visible && k !== snohy && k !== bakkar && !k.userData.sitting && (k.userData.upper.rotation.x = 0)); call123(fatota.visible ? fatota.position.x - 2 : 2, 4.2, 0.6); if (fatota.visible) say(fatota, '📞', 2200, '#ffffff', 3.7); },
    async noTouch() { props.filter((p) => p.position.y > 3 && p.parent === root).forEach((p) => (p.visible = false)); relax(fatota); for (const [k, c] of [[bakkar, INKS.Bakkar], [titi, INKS['Titi Sherry']]]) { await point(k, 'L'); say(k, '🚫✋', 2600, c); } },

    async nosebleed() { nose = patch(snohy.userData.nose, V(0, -0.1, 0.05), 0.07, 0xe03a4e); mood('worried', snohy, titi, bakkar); const drop = nose; tickers.push((t) => { drop.position.y = -0.1 - ((t * 0.8) % 1) * 0.35; }); say(snohy, 'Achoo!', 1800, INKS.Snohy); await T(0.5, (e) => (snohy.userData.upper.rotation.x = Math.sin(e * Math.PI) * 0.4)); },
    async lilyThinks() { say(titi, '💡', 2200, '#ffffff'); await armTo(titi, 'R', [-2.2, 0, 0.3]); },
    async sit() { rest(titi); await point(titi); await sit(snohy, -1.4, 0, 0.25); snd('pop'); },
    async lean() { await T(0.9, (e) => (snohy.userData.upper.rotation.x = 0.34 * e)); },
    async pinch() { hold(snohy, 'R', () => noseSpot(snohy), HOLDS.nose); await W(0.7); nose.visible = false; snd('good'); },
    async noBlow() { say(snohy, '🚫 No blowing', 3800, '#ff6b6b', 2.7); await W(1.3); say(snohy, '🚫 No picking', 2800, '#ff6b6b', 3.45); await point(titi, 'L'); },
    async better() { tickers.length = 0; rest(snohy); snohy.userData.setHand('R', 'relaxed'); snohy.userData.upper.rotation.x = 0; for (const s of ['L', 'R']) snohy.userData['arm' + s].userData.forearm.rotation.set(-0.28, 0, 0); mood('happy', snohy, titi, bakkar); snd('win'); spark(V(-1.4, 2.6, 0.4)); say(snohy, '😊', 2200, '#ffffff', 2.6); },

    async snack() { await Promise.all([talk(fatota), T(1.2, (e) => { bakkar.position.z = 0.4 * e; snohy.position.z = 0.2 + 0.4 * e; })]); },
    async listen() { await T(0.5, (e) => { titi.rotation.y = 0.2 + 0.7 * e; bakkar.rotation.y = 0.1 + 0.7 * e; snohy.rotation.y = -0.1 + 0.9 * e; }); },
    async cough() { table.visible = false; props.forEach((p) => (p.visible = false)); put(snohy, -1.8, 0.3, 0.35); put(titi, 0.5, 0.2, -0.7); put(bakkar, -4.6, -0.6, 0.7); mood('ouch', snohy); say(snohy, 'Cough! Cough!', 2400, INKS.Snohy); T(2.2, (e) => (snohy.userData.upper.rotation.x = 0.2 + Math.sin(e * 32) * 0.07), (e) => e); await W(1.2); say(titi, 'Keep coughing!', 2600, INKS['Titi Sherry'], 3.6); },
    async cannotBreathe() { snohy.userData.upper.rotation.x = 0.25; for (const s of ['L', 'R']) hold(snohy, s, () => snohy.userData.anchors.throat.localToWorld(V(s === 'L' ? -0.1 : 0.1, -0.1, 0.12)), 'open'); mood('ouch', snohy); mood('worried', bakkar, titi); await W(0.6); titi.rotation.y = 0.2; armTo(titi, 'L', UP.L, 0.3); armTo(titi, 'R', UP.R, 0.3); say(titi, 'HELP!', 2400, '#ff6b6b', 3.6); call123(2.6, 3, 0.8); },
    async backBlows() { props.forEach((p) => (p.visible = false)); rest(titi); put(titi, 3.4, 0, -0.8); put(bakkar, -5, -0.6, 0.8); put(snohy, 0, 0.1, Math.PI / 2); put(fatota, -1.35, 0, Math.PI / 2); fatota.userData.upper.rotation.x = 0.2; slap = 1; hold(fatota, 'R', () => snohy.userData.anchors.shoulderR.localToWorld(V(0, 0, -0.12)), 'open', 0.3); hold(fatota, 'L', () => snohy.userData.anchors.back.localToWorld(V(0, 0.15 * slap, -0.05 - 0.45 * slap)), 'flat', 0.3); await W(0.5); for (let i = 1; i <= 5; i++) { say(fatota, `${i}`, 650, '#ffb400', 3.7); await T(0.6, (e) => (slap = 1 - Math.sin(e * Math.PI))); snd('pop'); } mood('happy', snohy); say(snohy, 'I can breathe!', 2400, '#3ed07a'); snd('good'); await W(0.6); relax(snohy, fatota); },
    async important() { props.forEach((p) => (p.visible = false)); relax(snohy, fatota, titi); line(); mood('happy', snohy, titi, bakkar); await W(0.4); say(fatota, 'Grown-ups only', 4500, '#ff6b6b', 3.7); await point(fatota); },

    async touchHot() { say(props[0], '♨️', 3000, '#ff9d5c', 1.8); hold(bakkar, 'L', () => root.localToWorld(V(-0.95, 1.85, 1.05)), 'open', 0.8); await W(1.1); mood('ouch', bakkar); snd('bad'); },
    async ouchHot() { tickers.length = 0; bakkar.userData.armL.userData.forearm.rotation.set(-0.28, 0, 0); burnt = patch(bakkar.userData.armL.userData.hand, V(0, -0.02, 0.06), 0.1, COLORS.burn); mood('ouch', bakkar); mood('worried', titi, snohy); armTo(bakkar, 'L', [-1.3, 0, -0.45], 0.2); await T(1.3, (e) => { bakkar.position.x = -2.2 + Math.sin(e * 26) * 0.05; }, (e) => e); },
    async moveAway() { await go(bakkar, -4.1, 0.1, 1.1, -0.4); say(table, '🚫 Hot!', 2400, '#ff7a3d', 3); },
    async coolWater() { relax(bakkar); put(bakkar, -4.15, -0.1, -0.7); const w = tap.userData.water; w.visible = true; tickers.push((t) => w.scale.set(1 + Math.sin(t * 20) * 0.12, 1, 1)); hold(bakkar, 'L', () => root.localToWorld(V(-5.2, 1.75, 0.14)), 'open', 0.7); snd('splash'); const c = prop('clock', V(-2.3, 2.3, 0.5), 0.75); say(c, '20 minutes', 5000, '#ff9d5c', 1.9); const [h1, h2] = c.userData.pivots, beads = c.userData.beads; await T(4, (e) => { h1.rotation.z = -e * Math.PI * 12; h2.rotation.z = -e * Math.PI; beads.forEach((b, i) => b.material.color.setHex(i < e * beads.length ? COLORS.green : 0xffffff)); }, (e) => e); burnt.material.color.setHex(0xffc4b0); mood('happy', bakkar); },
    async noIce() { const c = props.find((p) => p.userData.beads); if (c) c.visible = false; for (const [kind, x, y] of [['ice', -2.9, 2.9], ['butter', -1.7, 2.0]]) { const p = prop(kind, V(x, y, 0.8), 0.55); say(p, '🚫', 4500, '#ff6b6b', 1.3); await W(0.8); } },

    async bennyBump() { const hop = async (x0, x1) => { snd('pop'); await T(0.5, (e) => { benny.position.x = x0 + (x1 - x0) * e; benny.position.y = Math.sin(e * Math.PI) * 0.9; }); }; await hop(-2.6, -1.4); await hop(-1.4, -0.4); snd('bad'); say(benny, 'Bonk!', 1800, '#ff6b6b', 2.3); await T(0.4, (e) => { benny.rotation.z = Math.sin(e * Math.PI) * -0.4; benny.position.x = -0.4 - 0.3 * e; }); benny.position.y = 0; benny.rotation.z = 0; lump = patch(benny.userData.head, V(0.22, 0.32, 0.26), 0.15, 0xffa07a); mood('worried', titi, bakkar, snohy); },
    async coolBump() { await go(titi, -2.3, 0.3, 0.8, 1.1); iceTowel = prop('cloth', V(-2, 2.6, 1.4), 0.42); const i = prop('ice', V(-0.6, 3, 1.4), 0.36); await W(0.6); await fly(i, V(-2, 2.7, 1.4), 0.6, 0.3); i.visible = false; say(iceTowel, 'Ice in a towel', 3000, '#6fe0d2', 1.2); await W(0.8); await fly(iceTowel, local(lump, V(0.02, 0.06, 0.08)), 0.9, 0.3); lump.visible = false; snd('good'); hold(titi, 'L', () => root.localToWorld(iceTowel.position.clone().add(V(-0.12, 0.1, 0.08))), 'flat'); },
    async noBareIce() { const p = prop('ice', V(1.1, 1.5, 0.9), 0.55); say(p, '🚫 Not on skin', 4000, '#ff6b6b', 1.4); await W(3); if (fatota.visible) say(fatota, '👩‍⚕️ Doctor', 3200, INKS.Fatota, 3.7); mood('happy', titi, bakkar, snohy); },

    async boxOpens() { await T(0.7, (e) => (greenBox.rotation.z = Math.sin(e * 24) * 0.05 * (1 - e)), (e) => e); snd('win'); spark(V(0, 2, 2.4)); await T(0.7, (e) => (greenBox.userData.lid.rotation.x = -2.35 * e)); mood('ouch', bakkar, snohy); },
    async medals() {
      mood('happy', ...cast());
      const kids = [titi, bakkar, snohy, you];
      for (const k of kids) {
        const m = new THREE.Group(), gold = phong(0xffc832), disc = mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 24), gold); disc.rotation.x = Math.PI / 2;
        m.add(disc, mesh(new THREE.BoxGeometry(0.05, 0.17, 0.03), basic(0x2fbf71), 0, 0, 0.03), mesh(new THREE.BoxGeometry(0.17, 0.05, 0.03), basic(0x2fbf71), 0, 0, 0.03));
        for (const s of [-1, 1]) { const r = mesh(new THREE.BoxGeometry(0.07, 0.42, 0.02), lambert(0xff5a7a), s * 0.1, 0.33, -0.01); r.rotation.z = -s * 0.35; m.add(r); }
        const at = k.userData.anchors.chest; prop(m, V(0, 1.4, 2.4), 1); m.rotation.y = k.rotation.y;
        await fly(m, local(at, V(0, -0.12, 0.12)), 0.7, 1.6);
        // hang it on the chest, so it moves with the hero
        at.attach(m); snd('good'); if (k === you) say(you, `${look.name || 'You'}!`, 2600, '#ffb400', 3);
      }
    },
    async bigCheer() { if (!quick) { sfx.win(); hud.confetti(90); } mood('happy', ...cast()); await hooray(titi, bakkar, snohy, you); },
  };

  // ---- voices ----
  let clips = [], voiceRun = 0;
  function hush() { voiceRun++; clips.forEach((c) => c.stop()); clips = []; }
  const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer;
  /** Reads recorded lines (several ids = together). onWord(i) follows the reading. Resolves true at the end, false if it was stopped. */
  async function read(ids, onWord) {
    hush();
    const mine = voiceRun, parts = [].concat(ids).map((id) => VOICE[id]).filter(Boolean);
    const playing = await Promise.all(parts.map((p) => playVoice(bytes(p.mp3), p.speed)));
    if (mine !== voiceRun) { playing.forEach((c) => c && c.stop()); return false; }
    clips = playing.filter(Boolean);
    if (!clips.length) return null;            // this computer cannot play sound
    if (onWord) {
      const { speed } = parts[0], times = [].concat(parts[0].words), c = clips[0];
      const follow = () => { if (mine !== voiceRun || c.ended) return; const now = c.time() * speed; let i = -1; while (i + 1 < times.length && times[i + 1] <= now) i++; onWord(i); if (!c.ended) setTimeout(follow, 60); };
      follow();
    }
    await Promise.all(clips.map((c) => c.done));
    return mine === voiceRun;
  }

  // ---- the reading card ----
  const $ = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
  const ui = document.getElementById('ui');
  const card = $('div', 'hit hidden'); card.id = 'story-card';
  const banner = $('div', 'hidden'); banner.id = 'story-banner';
  const screen = $('div'); ui.append(card, banner, screen);
  const showLanguage = () => [card, banner, screen].forEach((e) => { e.dir = ar ? 'rtl' : 'ltr'; e.lang = ar ? 'ar' : 'en'; });
  const btn = (cls, text, title, fn) => { const b = $('button', cls, text); b.title = title; b.setAttribute('aria-label', title); b.onclick = fn; return b; };

  let open = false, mission = -1, at = -1, run = 0, playing = true, hidden = null, saved = null;
  const done = new Set();
  try { JSON.parse(localStorage.getItem('fah-story') || '[]').forEach((x) => done.add(x)); } catch (e) { /* ignore */ }

  function drawCard(L, M) {
    card.classList.remove('hidden'); card.style.setProperty('--c', INKS[L.who]);
    card.innerHTML = '';
    card.append($('div', 'who', `<span>${FACES[L.who]}</span>${L$(L.who === 'All' ? 'Everyone' : L.who)}`));
    const p = $('p'); L.text.split(/\s+/).forEach((w) => p.append($('span', '', w), ' ')); card.append(p);
    const bar = $('div', 'line'); bar.append($('i')); bar.firstChild.style.width = `${((at + 1) / M.lines.length) * 100}%`;
    const row = $('div', 'row');
    row.append(btn('btn blue small', ar ? '▶' : '◀', 'Back', () => step(-1)), btn('btn blue small', playing ? '⏸' : '⏵', playing ? 'Pause' : 'Keep reading', toggle), btn('btn blue small', '↻', 'Read again', () => playLine()), bar, btn('btn small', ar ? `${L$('Next')} ◀` : 'Next ▶', 'Next', () => step(1)));
    card.append(row);
    return [...p.children];
  }
  function toggle() { playing = !playing; if (playing) playLine(); else { hush(); run++; const b = card.querySelectorAll('.btn')[1]; b.textContent = '⏵'; b.title = 'Keep reading'; } }

  function camFor(key) {
    const [spot, dist, high] = CAMS[key] || CAMS.wide;
    const look2 = POS.clone().add(spot), d = dist * Math.max(1, Math.min(2.1, 1.35 / camera.aspect));
    look2.y -= d * 0.11;                       // leaves room for the reading card
    return [look2.clone().add(V(0, high, 1).normalize().multiplyScalar(d)), look2];
  }

  /** Shows line `at` of the mission. The scene is always rebuilt from the start of the mission, so Back and Next never get mixed up. */
  async function playLine() {
    const r = ++run, M = STORY.missions[mission], L = M.lines[at];
    hush(); reset(); banner.classList.add('hidden');
    SETUP[M.id]();
    quick = true;
    for (let i = 0; i < at; i++) { root.updateMatrixWorld(true); await ACT[M.lines[i].act](); }
    if (r !== run) return;
    hud.clearBursts(); root.updateMatrixWorld(true);
    quick = false;
    const words = drawCard(L, M);
    flyCamera(...camFor(L.cam), at === 0 ? 0.05 : 0.9).then(() => { if (open) controls.enabled = false; });
    ACT[L.act]();
    const ids = L.who === 'All' ? ['Titi Sherry', 'Bakkar', 'Snohy'].map((n) => `${M.id}-${at}-${n}`) : `${M.id}-${at}`;
    const t0 = performance.now();
    const silent = ![].concat(ids).some((id) => VOICE[id]);
    if (silent) words.forEach((w) => (w.className = 'read'));      // nothing to follow, so show all the words clearly
    let ok = await read(ids, (n) => words.forEach((w, i) => { w.className = i === n ? 'now' : i < n ? 'read' : ''; }));
    if (ok === null) { await new Promise((f) => setTimeout(f, 2500 + L.text.length * 90)); ok = true; }
    if (r !== run) return;
    words.forEach((w) => (w.className = 'read'));
    // give the acting time to finish, then turn the page
    await new Promise((f) => setTimeout(f, Math.max(700, 2600 - (performance.now() - t0))));
    if (ok && r === run && playing) step(1);
  }

  /** The big title at the start of a mission. */
  async function startMission(i) {
    const r = ++run; mission = i; at = 0; playing = true;
    const M = STORY.missions[i];
    clearScreen(); hush(); reset(); card.classList.add('hidden');
    quick = true; SETUP[M.id](); quick = false;
    camera.position.copy(camFor('far')[0]); controls.target.copy(camFor('far')[1]);
    banner.innerHTML = `${M.number ? `<small>${ar ? `المهمة ${M.number} من 8` : `Mission ${M.number} of 8`}</small>` : ''}<span>${M.emoji}</span><b>${M.title}</b>`;
    banner.classList.remove('hidden'); sfx.good();
    const ok = await read(`${M.id}-title`);
    if (r !== run) return;
    await new Promise((f) => setTimeout(f, ok === null ? 2200 : 500));
    if (r === run) playLine();
  }
  function step(d) {
    if (at + d < 0) { startMission(mission); return; }
    if (at + d < STORY.missions[mission].lines.length) { at += d; playLine(); return; }
    done.add(STORY.missions[mission].id);
    try { localStorage.setItem('fah-story', JSON.stringify([...done])); } catch (e) { /* ignore */ }
    if (mission + 1 < STORY.missions.length) startMission(mission + 1); else quiz();
  }

  // ---- list of missions ----
  function clearScreen() { screen.className = ''; screen.innerHTML = ''; }
  function chapters() {
    run++; hush(); reset(); mission = -1; card.classList.add('hidden'); banner.classList.add('hidden');
    quick = true; SETUP.box(); quick = false;
    flyCamera(...camFor('far'), 0.8).then(() => { if (open) controls.enabled = false; });
    screen.className = 'overlay hit'; showLanguage();
    screen.innerHTML = `<div class="panel wide story-list"><div class="story-lang" dir="ltr"></div><h1 class="logo"><span class="pic">📚</span> ${L$('Story Time')}</h1><p>${L$('The Little Heroes Club')}</p><div class="cards"></div></div>`;
    for (const [name, isAr] of [['English', false], ['عربي مصري', true]]) {
      const b = $('button', ar === isAr ? 'on' : '', name); b.setAttribute('aria-pressed', ar === isAr);
      b.onclick = () => { if (ar === isAr) return; sfx.pop(); setLang(isAr); chapters(); };
      screen.querySelector('.story-lang').append(b);
    }
    const cards = screen.querySelector('.cards');
    const add = (emoji, title, tick, fn) => { const c = $('button', 'mcard small', `<span>${emoji}</span><b>${title}</b>${tick ? '<em>✓</em>' : ''}`); c.style.setProperty('--c', '#8a63ff'); c.onclick = () => { sfx.pop(); fn(); }; cards.append(c); };
    STORY.missions.forEach((M, i) => add(M.emoji, `${M.number ? M.number + '. ' : ''}${M.title}`, done.has(M.id), () => startMission(i)));
    add('🎮', L$('The Quiz'), done.has('quiz'), quiz);
    const row = $('div', 'story-row');
    row.append(btn('btn blue', L$('◀ Back'), 'Back to the menu', () => onExit()), btn('btn', L$('▶ Start the story'), 'Start the story', () => startMission(0)));
    screen.firstChild.append(row, $('small', 'story-note', STORY.note));
  }

  // ---- the quiz ----
  function quiz() {
    run++; hush(); mission = STORY.missions.length; card.classList.add('hidden'); banner.classList.add('hidden');
    reset(); quick = true; SETUP.party(); quick = false; greenBox.userData.lid.rotation.x = -2.35;
    flyCamera(...camFor('far'), 0.8).then(() => { if (open) controls.enabled = false; });
    let q = 0, score = 0;
    const ask = () => {
      const Q = STORY.quiz[q]; let first = true;
      screen.className = 'overlay hit';
      screen.innerHTML = `<div class="panel wide story-quiz"><div class="score">⭐ ${score} / ${STORY.quiz.length}</div><small>${ar ? `سؤال ${q + 1} من ${STORY.quiz.length}` : `Question ${q + 1} of ${STORY.quiz.length}`}</small><h2>${Q.ask}</h2><div class="opts"></div></div>`;
      const opts = screen.querySelector('.opts');
      Q.options.forEach((text, i) => {
        const b = $('button', 'opt', `<i>${(ar ? 'أبج' : 'ABC')[i]}</i>${text}`);
        b.onclick = async () => {
          if (opts.classList.contains('over')) return;
          if (i !== Q.answer) { first = false; b.disabled = true; b.classList.add('no'); sfx.bad(); read('reply-wrong'); return; }
          opts.classList.add('over'); b.classList.add('yes'); sfx.good();
          if (first) score++;
          screen.querySelector('.score').textContent = `⭐ ${score} / ${STORY.quiz.length}`;
          const r = run;
          await Promise.all([read('reply-right'), new Promise((f) => setTimeout(f, 1500))]);
          if (r !== run) return;
          q++; if (q < STORY.quiz.length) ask(); else medal();
        };
        opts.append(b);
      });
      if (VOICE[`quiz-${q}`]) opts.after(btn('btn blue small', `🔊 ${L$('Read it again')}`, 'Read the question again', () => read(`quiz-${q}`)));
      read(`quiz-${q}`);
    };
    const medal = () => {
      done.add('quiz');
      try { localStorage.setItem('fah-story', JSON.stringify([...done])); } catch (e) { /* ignore */ }
      screen.innerHTML = `<div class="panel story-medal"><div class="big">🏅</div><h1 class="logo">${L$('First Aid Hero')}</h1><p class="name"></p><p>${ar ? `جاوبت <b>${score}</b> من ${STORY.quiz.length} صح من أول مرة!` : `You got <b>${score}</b> out of ${STORY.quiz.length} the first time!`}</p><p class="shout">${L$('Stay calm! Get help! Be a hero!')}</p><small class="story-note">${STORY.note}</small></div>`;
      screen.querySelector('.name').textContent = L$(look.name || 'Hero');
      const row = $('div', 'story-row'); row.append(btn('btn blue', `📚 ${L$('Story list')}`, 'Story list', chapters), btn('btn', `🏠 ${L$('Menu')}`, 'Menu', () => onExit()));
      screen.querySelector('small').before(row);
      sfx.win(); hud.confetti(90); read('reply-medal');
    };
    ask();
  }

  function onKey(e) {
    if (card.classList.contains('hidden') || (document.activeElement && document.activeElement.tagName === 'INPUT')) return;
    if (e.key === (ar ? 'ArrowLeft' : 'ArrowRight')) step(1); else if (e.key === (ar ? 'ArrowRight' : 'ArrowLeft')) step(-1); else if (e.key === ' ') toggle(); else return;
    e.preventDefault();
  }

  // ---- opening and closing ----
  function start() {
    if (!open) {
      open = true;
      you.removeFromParent(); you = buildHero(true); you.rotation.order = 'YXZ'; root.add(you);
      hidden = scene.children.filter((c) => c !== root && !c.isLight && c.visible); hidden.forEach((c) => (c.visible = false));
      saved = { enabled: controls.enabled, limits: [controls.minDistance, controls.maxDistance, controls.minPolarAngle, controls.maxPolarAngle, controls.minAzimuthAngle, controls.maxAzimuthAngle] };
      [controls.minDistance, controls.maxDistance, controls.minPolarAngle, controls.maxPolarAngle, controls.minAzimuthAngle, controls.maxAzimuthAngle] = [1, 80, 0.05, 3, -Infinity, Infinity];
      controls.enabled = false; controls.autoRotate = false;
      root.visible = true;
      window.addEventListener('keydown', onKey);
    }
    hud.showHomeBar(true);
    chapters();
  }
  function stop() {
    if (!open) return;
    open = false; run++; hush(); reset(); clearScreen();
    card.classList.add('hidden'); banner.classList.add('hidden');
    root.visible = false; hidden.forEach((c) => (c.visible = true)); hidden = null;
    controls.enabled = saved.enabled;
    [controls.minDistance, controls.maxDistance, controls.minPolarAngle, controls.maxPolarAngle, controls.minAzimuthAngle, controls.maxAzimuthAngle] = saved.limits;
    window.removeEventListener('keydown', onKey);
  }
  addUpdater((t) => {
    if (!open) return;
    for (const k of cast()) if (k.visible) k.userData.update(t);
    root.updateMatrixWorld(true);
    for (const f of [...tickers]) f(t);
  });

  return { start, stop, chapters, isActive: () => open, isReading: () => open && mission >= 0, dbg: { get STORY() { return STORY; }, lang: setLang, go: (m, l) => { mission = m; at = l; playing = false; clearScreen(); return playLine(); }, state: () => [mission, at, playing, clips.length], quiz } };
}
