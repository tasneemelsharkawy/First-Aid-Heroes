// Kit Hunt: a friendly hedge maze where the child walks their hero around to collect first-aid-kit items and help people.
// It can be played from above (like a map) or from behind the hero; the button or the V key switches.
// The HUD counts both: "🎒 items  ❤️ people helped". Do them all to finish.
import * as THREE from 'three';
import { COLORS } from '../materials/palette.js';
import { lambert, phong, basic, mesh } from '../materials/materials.js';
import { TEX } from '../textures/textures.js';
import { addUpdater, removeUpdater } from '../animations/animations.js';
import { buildHero } from '../characters/hero.js';
import { makeItem } from '../items/items.js';
import { sfx } from '../hud/sound.js';
import { PATIENTS, makePatient, rescue } from './patients.js';
import { tr, onLang } from '../i18n/lang.js';

const COLS = 15, ROWS = 13;         // maze size in cells (odd numbers, because hedges sit between the paths)
const CELL = 2.6;                  // size of one maze cell in world units
const WALL_H = 0.75;               // low hedges, so nothing is hidden when we look from above
const MAZE_POS = new THREE.Vector3(0, 0, -80);  // tucked away from the hub island

const KIT = [
  { kind: 'bandage',     label: 'Adhesive bandage',    emoji: '🩹', color: 0xffc79a },
  { kind: 'gauze',       label: 'Gauze roll & pads',   emoji: '🧻', color: 0xfafafa },
  { kind: 'tape',        label: 'Adhesive tape',       emoji: '📎', color: 0xffe8d0 },
  { kind: 'elastic',     label: 'Elastic bandage',     emoji: '🧦', color: 0xf2a3a3 },
  { kind: 'triangle',    label: 'Triangular bandage',  emoji: '🔺', color: 0xe8c597 },
  { kind: 'coldpack',    label: 'Instant cold pack',   emoji: '🧊', color: 0x9ed6ff },
  { kind: 'thermometer', label: 'Thermometer',         emoji: '🌡️', color: 0xff4b6e },
  { kind: 'wipes',       label: 'Antiseptic wipes',    emoji: '🧼', color: 0xf2f0e8 },
  { kind: 'blanket',     label: 'Emergency blanket',   emoji: '🛌', color: 0xd8d6e0 },
  { kind: 'manual',      label: 'First aid manual',    emoji: '📖', color: 0x3ed07a },
  { kind: 'contactcard', label: 'Emergency contacts',  emoji: '📇', color: 0xff4b6e },
  { kind: 'gloves',      label: 'Clean gloves',        emoji: '🧤', color: 0x6fb7ff },
  { kind: 'scissors',    label: 'Scissors',            emoji: '✂️', color: 0xff6b6b },
  { kind: 'tweezers',    label: 'Tweezers',            emoji: '🥢', color: 0xc7d0dc },
  { kind: 'cprmask',     label: 'CPR face mask',       emoji: '😷', color: 0x3ed07a },
];
// Things that do NOT belong in a first aid kit. They wait in dead ends to test what the child knows.
const TRAPS = [
  { kind: 'candy',  label: 'Candy',  emoji: '🍬' },
  { kind: 'ball',   label: 'A ball', emoji: '⚽' },
  { kind: 'leaf',   label: 'A leaf', emoji: '🍃' },
  { kind: 'butter', label: 'Butter', emoji: '🧈' },
];
const ITEM_SIZE = 1.15;
const HERO_SIZE = 0.8;

const shuffle = (list) => {
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  return list;
};

/** Grows a new random maze. Returns rows of true (path) / false (hedge); every path cell can be reached. */
function growMaze() {
  const path = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
  const growing = [[1, 1]];
  path[1][1] = true;
  while (growing.length) {
    // mostly carry on from the newest cell (long twisty paths), sometimes from an old one (more dead ends)
    const i = Math.random() < 0.65 ? growing.length - 1 : Math.floor(Math.random() * growing.length);
    const [c, r] = growing[i];
    const next = shuffle([[2, 0], [-2, 0], [0, 2], [0, -2]]).find(([dc, dr]) => path[r + dr] && path[r + dr][c + dc] === false && c + dc > 0 && r + dr > 0);
    if (!next) { growing.splice(i, 1); continue; }
    path[r + next[1] / 2][c + next[0] / 2] = true;
    path[r + next[1]][c + next[0]] = true;
    growing.push([c + next[0], r + next[1]]);
  }
  return path;
}

/**
 * Builds the Kit Hunt mini-game. Returns { start, stop } lifecycle hooks.
 * The returned 'start' positions the camera above the maze, spawns the hero at 'S',
 * moves with arrow keys / WASD, on-screen arrows or a click on the path, and completes
 * when every item is collected.
 */
export function createMaze({ scene, camera, controls, hud, onDone }) {
  const root = new THREE.Group();
  root.visible = false;
  root.position.copy(MAZE_POS);
  scene.add(root);

  // ---- floor + outer trim ----
  const W = COLS * CELL;
  const H = ROWS * CELL;
  const floor = mesh(new THREE.PlaneGeometry(W, H), lambert(0xf2dcae), 0, 0.02, 0);
  floor.rotation.x = -Math.PI / 2; root.add(floor);
  // lawn all around, so the maze sits in a park
  const lawn = mesh(new THREE.PlaneGeometry(160, 120), lambert(0xffffff, { map: TEX.grass(24, 18) }), 0, -0.05, 0);
  lawn.rotation.x = -Math.PI / 2; root.add(lawn);
  // soft trim ring
  root.add(mesh(new THREE.BoxGeometry(W + 0.8, 0.1, 0.4), lambert(0xffd23f), 0, 0.06, -H / 2 - 0.2));
  root.add(mesh(new THREE.BoxGeometry(W + 0.8, 0.1, 0.4), lambert(0xffd23f), 0, 0.06,  H / 2 + 0.2));
  root.add(mesh(new THREE.BoxGeometry(0.4, 0.1, H + 0.8), lambert(0xffd23f), -W / 2 - 0.2, 0.06, 0));
  root.add(mesh(new THREE.BoxGeometry(0.4, 0.1, H + 0.8),  lambert(0xffd23f),  W / 2 + 0.2, 0.06, 0));

  // ---- the maze itself: a new one is grown for every game ----
  // Maze local axes: +x right, +z down (so row 0 is at -H/2, last row at +H/2 - CELL).
  const wallMat = lambert(0x3ea35a);
  const trimMat = lambert(0x2f7f44);
  const hedgeGeo = new THREE.BoxGeometry(CELL, WALL_H, CELL);
  const trimGeo = new THREE.BoxGeometry(CELL + 0.1, 0.22, CELL + 0.1);
  const leafGeo = new THREE.SphereGeometry(0.55, 10, 8);
  const spotGeo = new THREE.CircleGeometry(1.1, 32);
  const cellCenter = (c, r) => ({
    x: -W / 2 + CELL * (c + 0.5),
    z: -H / 2 + CELL * (r + 0.5),
  });
  const startCell = { c: 1, r: 1, ...cellCenter(1, 1) };
  let path = [];
  let board = null;            // hedges and items of the maze being played
  const items = [];            // { group, beam, kit, trap, taken, cell }
  const picked = [];           // kit items collected so far, newest last
  const patients = [];         // people who need help (see patients.js), each with the cell they are in
  const isPath = (c, r) => !!(path[r] && path[r][c]);
  const exits = (c, r) => isPath(c + 1, r) + isPath(c - 1, r) + isPath(c, r + 1) + isPath(c, r - 1);

  function showItem(it) {
    it.taken = false;
    it.group = makeItem(it.kit.kind, ITEM_SIZE);
    it.group.position.set(it.cell.x, 0.45, it.cell.z);
    it.group.rotation.y = Math.random() * Math.PI * 2;
    board.add(it.group);
    it.beam.visible = true;
  }

  function buildMaze() {
    if (board) {
      board.removeFromParent();
      items.forEach((it) => it.group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }));
    }
    board = new THREE.Group();
    root.add(board);
    items.length = 0; picked.length = 0; patients.length = 0;

    // dead ends are where the traps go, so a trap never blocks the only way through
    let ends;
    const isStart = (c, r) => c === 1 && r === 1;
    do {
      path = growMaze();
      ends = [];
      path.forEach((row, r) => row.forEach((open, c) => { if (open && !isStart(c, r) && exits(c, r) === 1) ends.push({ c, r }); }));
    } while (ends.length < TRAPS.length + PATIENTS.length + 1);

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (isPath(c, r)) continue;
        const { x, z } = cellCenter(c, r);
        board.add(mesh(hedgeGeo, wallMat, x, WALL_H / 2, z), mesh(trimGeo, trimMat, x, 0.11, z));
        for (let b = 0; b < 4; b++) {
          const puff = mesh(leafGeo, wallMat, x + (Math.random() - 0.5) * 1.3, WALL_H - 0.12, z + (Math.random() - 0.5) * 1.3);
          puff.scale.setScalar(0.8 + Math.random() * 0.4);
          board.add(puff);
        }
      }
    }

    // kit items fill the other dead ends first, then corners and corridors away from the start
    // people first: at the end of a path, never too close to the start
    ends.sort((a, b) => (a.c + a.r < 5) - (b.c + b.r < 5) || Math.random() - 0.5);
    shuffle([...PATIENTS]).forEach((info) => {
      const { c, r } = ends.shift();
      const out = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([dc, dr]) => isPath(c + dc, r + dr));
      const p = makePatient(info, board, cellCenter(c, r), out);
      p.c = c; p.r = r; patients.push(p);
      const spot = mesh(spotGeo, basic(0xc79bff, { transparent: true, opacity: 0.55, depthWrite: false }), 0, 0, 0);
      spot.rotation.x = -Math.PI / 2; p.g.add(spot);
    });
    const taken = (c, r) => patients.some((p) => Math.abs(p.c - c) + Math.abs(p.r - r) <= 1);
    shuffle(ends);
    const spots = ends.map((e) => ({ ...e }));
    const far = (a) => spots.every((b) => Math.abs(a.c - b.c) + Math.abs(a.r - b.r) >= 3);
    const rest = [];
    path.forEach((row, r) => row.forEach((open, c) => { if (open && c + r > 4 && exits(c, r) > 1 && !taken(c, r)) rest.push({ c, r }); }));
    for (const spot of shuffle(rest)) if (spots.length < TRAPS.length + KIT.length && far(spot)) spots.push(spot);
    for (const spot of rest) if (spots.length < TRAPS.length + KIT.length && !spots.includes(spot)) spots.push(spot);
    [...TRAPS.map((kit) => ({ kit, trap: true })), ...shuffle([...KIT]).map((kit) => ({ kit, trap: false }))].forEach((it, i) => {
      const { c, r } = spots[i];
      it.cell = cellCenter(c, r);
      it.beam = mesh(spotGeo, basic(it.trap ? 0xff8f98 : 0x4ab8ff, { transparent: true, opacity: 0.75, depthWrite: false }), it.cell.x, 0.05, it.cell.z);
      it.beam.rotation.x = -Math.PI / 2;
      board.add(it.beam);
      showItem(it);
      items.push(it);
    });
  }
  buildMaze();

  // ---- hero, with a bright ring underneath so the child never loses them ----
  const GROUND = 0.06;
  function newHero() {
    const h = buildHero();
    h.scale.setScalar(HERO_SIZE);
    root.add(h);
    return h;
  }
  let hero = newHero();
  hero.position.set(startCell.x, GROUND, startCell.z);
  const ring = mesh(new THREE.RingGeometry(0.72, 0.98, 36), basic(0xffd23f, { transparent: true, opacity: 0.95 }), startCell.x, 0.07, startCell.z);
  ring.rotation.x = -Math.PI / 2; root.add(ring);

  // ---- movement: one cell at a time, and "up" on the keyboard is always "up" on the screen ----
  const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };  // [column, row]
  const KEYS = { arrowup: 'up', w: 'up', arrowdown: 'down', s: 'down', arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right' };
  const STEP_DUR = 0.6;        // seconds per cell
  let cell = { c: startCell.c, r: startCell.r };
  let anim = null;             // the step being played
  let faceY = 0;               // the direction the hero is turning to
  let tapped = null;           // a short press still walks one cell
  let route = [];              // steps left to the spot that was clicked
  const held = [];             // what is held down now, newest last: { key, dir }

  // ---- two ways to look at it: from above, or from behind the hero ----
  const AROUND = ['up', 'right', 'down', 'left'];
  let view = 'map', facing = 'down', camYaw = 0;
  try { if (localStorage.getItem('fah-maze-view') === 'behind') view = 'behind'; } catch (e) { /* ignore */ }
  const yawOf = (dir) => Math.atan2(DIRS[dir][0], DIRS[dir][1]);
  /** From behind, "up" means straight on and "left" means the hero's own left. */
  const toMap = (key) => (view === 'map' ? key : AROUND[(AROUND.indexOf(facing) + AROUND.indexOf(key)) % 4]);
  const viewBtn = document.createElement('button');
  viewBtn.id = 'maze-view'; viewBtn.className = 'hit btn blue small hidden'; viewBtn.tabIndex = -1;
  viewBtn.onclick = () => setView(view === 'map' ? 'behind' : 'map');
  document.getElementById('ui').append(viewBtn);
  const nameView = () => { viewBtn.textContent = tr(view === 'map' ? '🏃 Walk view' : '🗺️ Map view'); };
  onLang(nameView);
  function setView(v) {
    view = v; letGo();
    nameView();
    camYaw = yawOf(facing);
    try { localStorage.setItem('fah-maze-view', v); } catch (e) { /* ignore */ }
  }

  function press(dir) {
    if (!active || helping) return;
    const to = toMap(dir);
    route = []; tapped = to;
    if (!held.some((k) => k.key === dir)) held.push({ key: dir, dir: to });
    hud.hideSay && hud.hideSay();
  }
  function release(dir) { const i = held.findIndex((k) => k.key === dir); if (i >= 0) held.splice(i, 1); }
  function letGo() { held.length = 0; tapped = null; route = []; }
  function onKeyDown(e) {
    if (helping) {                                   // the keys belong to the rescue now
      if (keyFn && !e.repeat && /^([1-3 ]|enter)$/i.test(e.key)) { e.preventDefault(); e.stopImmediatePropagation(); keyFn(e.key.toLowerCase()); }
      return;
    }
    if (e.key === 'v' || e.key === 'V') { viewBtn.click(); return; }
    const dir = KEYS[e.key.toLowerCase()];
    if (!dir) return;
    e.preventDefault();
    if (!e.repeat) press(dir);
  }
  function onKeyUp(e) { const dir = KEYS[e.key.toLowerCase()]; if (dir) release(dir); }

  // click or tap: the hero walks straight that way, up to the spot or the next hedge (finding the way is the child's job)
  const ray = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  function onPointer(e) {
    if (!active || helping) return;
    const b = controls.domElement.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), camera);
    const hit = ray.ray.intersectPlane(ground, new THREE.Vector3());
    if (!hit) return;
    const to = { c: Math.floor((hit.x - MAZE_POS.x + W / 2) / CELL), r: Math.floor((hit.z - MAZE_POS.z + H / 2) / CELL) };
    held.length = 0; tapped = null;
    const at = anim ? anim.to : cell;
    const dx = to.c - at.c, dy = to.r - at.r;
    const across = [dx > 0 ? 'right' : 'left', Math.abs(dx)], along = [dy > 0 ? 'down' : 'up', Math.abs(dy)];
    route = [];
    for (const [dir, far] of across[1] >= along[1] ? [across, along] : [along, across]) {
      for (let n = 1; n <= far && isPath(at.c + DIRS[dir][0] * n, at.r + DIRS[dir][1] * n); n++) route.push(dir);
      if (route.length) break;
    }
    hud.hideSay && hud.hideSay();
  }

  // ---- big on-screen arrows for a mouse or a touch screen ----
  const pad = document.createElement('div');
  pad.id = 'maze-pad'; pad.className = 'hidden';
  for (const [dir, sign, name] of [['up', '▲', 'Up'], ['left', '◀', 'Left'], ['right', '▶', 'Right'], ['down', '▼', 'Down']]) {
    const b = document.createElement('button');
    b.className = 'hit ' + dir; b.textContent = sign; b.setAttribute('aria-label', name); b.tabIndex = -1;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); press(dir); });
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => release(dir));
    pad.append(b);
  }
  document.getElementById('ui').append(pad);

  // ---- per-frame update ----
  let active = false;
  let collected = 0;
  let prevFov = 45, prevCamPos = null, prevCamTarget = null, prevCtrlEnabled = true;

  // ---- helping someone ----
  let helping = null;          // the rescue being played
  let keyFn = null;
  const frames = new Set();    // small per-frame jobs of the rescue
  async function help(p) {
    const mySession = session;
    letGo(); pad.classList.add('hidden'); viewBtn.classList.add('hidden'); hud.hideSay && hud.hideSay(); hud.hideToast && hud.hideToast();
    closeUp = { p, k: 0, pos: camera.position.clone(), look: controls.target.clone(), fov: camera.fov };
    helping = rescue(p, {
      hero: () => hero, heroScale: HERO_SIZE, hud,
      onFrame: (fn) => { frames.add(fn); return () => frames.delete(fn); },
      keys: (fn) => { keyFn = fn; },
      alive: () => session === mySession && active,
    });
    const ok = await helping.done;
    if (!ok || session !== mySession) return;
    helping = null; closeUp = null; camYaw = yawOf(facing);
    if (p.info.id === 'cpr') p.g.visible = false;    // gone with the ambulance team
    pad.classList.remove('hidden'); viewBtn.classList.remove('hidden');
    showScore(); checkDone();
  }
  const helped = () => patients.filter((p) => p.helped).length;
  function showScore() { hud.showKit(collected, KIT.length, helped(), PATIENTS.length); }
  function checkDone() {
    if (collected === KIT.length && helped() === PATIENTS.length) finish();
    else if (collected === KIT.length) hud.toast && hud.toast('🎒 Your kit is full! Now find everyone with a red sign.', true, 3500);
  }

  let closeUp = null;
  /** Close to the person being helped, seen from the side, above the question. */
  function updateCloseUp() {
    const { p } = closeUp, cpr = p.info.id === 'cpr', k = (closeUp.k = Math.min(1, closeUp.k + 0.03)), e = k * k * (3 - 2 * k);
    const a = Math.atan2(p.out[0], p.out[1]) + (cpr ? 2.35 : 1.0) * (p.out[0] > 0 ? -1 : 1), low = cpr ? 0.45 : 1.0;
    const mid = _look.set(MAZE_POS.x + p.g.position.x + p.out[0] * (cpr ? 0.45 : 0.7), low, MAZE_POS.z + p.g.position.z + p.out[1] * (cpr ? 0.45 : 0.7));
    const far = (cpr ? 5.8 : 7.4) * Math.max(1, 1.15 / camera.aspect);
    const pos = new THREE.Vector3(mid.x + Math.sin(a) * far * 0.8, low + far * (cpr ? 0.62 : 0.55), mid.z + Math.cos(a) * far * 0.8);
    mid.y -= far * (cpr ? 0.11 : 0.17);                              // leaves room for the question
    camera.fov = closeUp.fov + (40 - closeUp.fov) * e; camera.updateProjectionMatrix();
    camera.position.lerpVectors(closeUp.pos, pos, e);
    controls.target.lerpVectors(closeUp.look, mid, e); camera.lookAt(controls.target);
  }

  /** Behind the hero, a little above the head. */
  function updateBehindCam() {
    const fx = Math.sin(camYaw), fz = Math.cos(camYaw), x = MAZE_POS.x + hero.position.x, z = MAZE_POS.z + hero.position.z;
    const back = 5.4 * Math.max(1, 1 / camera.aspect);
    if (camera.fov !== 50) { camera.fov = 50; camera.updateProjectionMatrix(); }
    camera.up.set(0, 1, 0);
    camera.position.set(x - fx * back, 5.3, z - fz * back);
    _look.set(x + fx * 2.8, 0.2, z + fz * 2.8);
    camera.lookAt(_look); controls.target.copy(_look);
  }

  // Looks down on the whole maze from above, tilted a little so the hero's face and the items still show.
  const TILT = THREE.MathUtils.degToRad(66);
  const _look = new THREE.Vector3();
  // On a narrow phone the map camera is far away: start the haze behind the maze, not in front of it.
  function haze(dist = 0) { if (scene.fog) { scene.fog.near = Math.max(90, dist * 1.4); scene.fog.far = scene.fog.near + 110; } }
  function updateTopCam() {
    if (camera.fov !== 30) { camera.fov = 30; camera.updateProjectionMatrix(); } // a longer lens looks flatter, more like a map
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const tall = (H / 2 + 0.6) * Math.sin(TILT) / (half * 0.86);            // 0.86 leaves room for the top buttons
    const wide = (W / 2 + 0.6) / (half * camera.aspect * 0.96);
    const dist = Math.max(tall, wide) + (H / 2) * Math.cos(TILT);           // the near edge looks bigger, so step back
    _look.set(MAZE_POS.x, 0, MAZE_POS.z - (tall >= wide ? dist * half * 0.09 : 0));
    camera.up.set(0, 1, 0);
    camera.position.set(_look.x, dist * Math.sin(TILT), _look.z + dist * Math.cos(TILT));
    camera.lookAt(_look);
    controls.target.copy(_look);   // keep controls happy
    haze(dist);
  }

  function tick(time, dt) {
    if (!root.visible) return;
    hero.userData.update(time);
    patients.forEach((p) => p.update(time));
    [...frames].forEach((f) => f(time, dt));
    if (!active) return;

    // 1) Standing still? Take the next step: a key that is held, a short press, or the clicked route.
    if (!anim && !helping) {
      const dir = (held.length && held[held.length - 1].dir) || tapped || route.shift();
      tapped = null;
      if (dir) {
        const [dc, dr] = DIRS[dir];
        faceY = yawOf(dir); facing = dir;
        const to = { c: cell.c + dc, r: cell.r + dr };
        const who = patients.find((p) => p.c === to.c && p.r === to.r && p.g.visible);
        if (who) { letGo(); if (!who.helped) help(who); }
        else if (isPath(to.c, to.r)) anim = { from: cellCenter(cell.c, cell.r), end: cellCenter(to.c, to.r), to, t: 0 };
      }
    }

    // 2) Play the step at a steady speed. The legs keep time by themselves (see walkLegs in characters.js).
    if (anim) {
      anim.t += dt;
      const k = Math.min(1, anim.t / STEP_DUR);
      hero.position.x = anim.from.x + (anim.end.x - anim.from.x) * k;
      hero.position.z = anim.from.z + (anim.end.z - anim.from.z) * k;
      if (k >= 1) { cell = anim.to; anim = null; }
    }
    const turn = Math.atan2(Math.sin(faceY - hero.rotation.y), Math.cos(faceY - hero.rotation.y));
    hero.rotation.y += turn * Math.min(1, dt * 14);
    const swing = Math.atan2(Math.sin(faceY - camYaw), Math.cos(faceY - camYaw));
    camYaw += swing * Math.min(1, dt * 4.5);
    ring.position.x = hero.position.x; ring.position.z = hero.position.z;
    ring.scale.setScalar(1 + Math.sin(time * 4) * 0.06);

    const t = performance.now() / 1000;
    for (const it of items) {
      if (it.taken) continue;
      it.group.rotation.y += dt * 1.6;
      it.group.position.y = 0.45 + Math.sin(t * 2 + it.cell.x) * 0.1;
      // the spot under it pulses gently to catch the eye
      const pulse = 0.7 + Math.sin(t * 3 + it.cell.x) * 0.2;
      if (it.beam && it.beam.material) it.beam.material.opacity = pulse;
      const dx2 = it.group.position.x - hero.position.x;
      const dz2 = it.group.position.z - hero.position.z;
      if (dx2 * dx2 + dz2 * dz2 < 0.8 * 0.8) {
        it.taken = true;
        if (it.trap) {
          // not a kit item: the last thing collected goes back to its place
          sfx.bad && sfx.bad();
          letGo();
          const lost = picked.pop();
          if (lost) { [...fades].forEach((end) => end()); showItem(lost); collected--; }
          hud.toast && hud.toast(tr('❌ {item} does not belong in a first aid kit!', { item: tr(it.kit.label) }) + (lost ? ' ' + tr('{item} went back.', { item: lost.kit.emoji }) : ''), 'bad', 3200);
          it.beam.material.color.setHex(0xff2f3f); // the spot turns red
        } else {
          collected++; picked.push(it);
          sfx.good && sfx.good();
          hud.toast && hud.toast(`${it.kit.emoji} ${tr(it.kit.label)}!`, true, 1500);
        }
        showScore();
        // little pop-and-fade for the item and its spot
        const fade = { y: it.group.position.y };
        const start = performance.now();
        const group = it.group;
        const anim = () => {
          const k = Math.min(1, (performance.now() - start) / (it.trap ? 1400 : 500)); // a wrong thing stays a little longer, so the red is seen
          group.scale.setScalar(Math.max(0.001, ITEM_SIZE * (1 - k)));
          group.position.y = fade.y + k * 0.8;
          if (it.beam) it.beam.material.opacity = 0.75 * (1 - k);
          if (k >= 1) endFade();
        };
        const endFade = () => {
          removeUpdater(anim); fades.delete(endFade);
          group.removeFromParent();
          if (it.beam) it.beam.visible = false;
        };
        addUpdater(anim); fades.add(endFade);
        if (!it.trap && collected === KIT.length) checkDone();
      }
    }
  }

  const fades = new Set(); // pick-up animations still playing (call one to finish it at once)
  let session = 0;         // goes up on every start/stop, so a late timer can tell it is out of date

  function finish() {
    hud.showHomeBar(true);
    hud.hideSay && hud.hideSay();
    hud.confetti && hud.confetti(80);
    sfx.good && sfx.good();
    active = false;
    letGo(); pad.classList.add('hidden'); viewBtn.classList.add('hidden');
    const mySession = session;
    setTimeout(() => {
      if (session !== mySession) return; // the player already left
      if (hud.showKitSummary) {
        hud.showKitSummary([...KIT, ...PATIENTS], () => { stop(); onDone && onDone(collected); });
      } else {
        stop(); onDone && onDone(collected);
      }
    }, 900);
  }

  function start() {
    session++;
    active = true;
    root.visible = true;
    collected = 0;
    anim = null; letGo();
    cell = { c: startCell.c, r: startCell.r };
    [...fades].forEach((end) => end());
    buildMaze();
    hero.position.set(startCell.x, GROUND, startCell.z); hero.userData.setKneel(0); hero.userData.upper.rotation.set(0, 0, 0);
    facing = isPath(1, 2) ? 'down' : 'right';
    hero.rotation.y = faceY = yawOf(facing);
    ring.position.set(startCell.x, 0.07, startCell.z);

    hiddenSiblings = [];
    scene.children.forEach((ch) => {
      if (ch === root) return;
      if (ch.isLight || ch.isCamera) return;
      if (ch.visible) { hiddenSiblings.push(ch); ch.visible = false; }
    });

    // save camera + orbit controls state so we can restore on stop
    prevFov = camera.fov;
    prevCamPos = camera.position.clone();
    prevCamTarget = controls.target.clone();
    prevCtrlEnabled = controls.enabled;
    controls.enabled = false;
    controls.enableRotate = false;
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.autoRotate = false;
    setView(view);
    applyCamera();

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', letGo);
    controls.domElement.addEventListener('pointerdown', onPointer);
    pad.classList.remove('hidden'); viewBtn.classList.remove('hidden');

    showScore();
    hud.showHomeBar(true);
    hud.say && hud.say(tr('Find {n} first aid items and help {people} people!', { n: KIT.length, people: PATIENTS.length }), '🎒', 'Use the arrows. Walk to a red sign to help. Some things do not belong in the kit!');
    const sayBox = document.getElementById('say');
    sayBox && sayBox.classList.add('side');   // beside the maze, so it never covers the hero
  }

  function stop() {
    session++;
    active = false;
    root.visible = false;
    haze();
    if (helping) { helping.close(); newOne(); }
    helping = null; closeUp = null; keyFn = null; frames.clear();
    window.removeEventListener('keydown', onKeyDown, true);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', letGo);
    controls.domElement.removeEventListener('pointerdown', onPointer);
    letGo(); pad.classList.add('hidden'); viewBtn.classList.add('hidden');
    hud.hideToast && hud.hideToast();
    document.getElementById('say')?.classList.remove('side');
    hud.hideKit && hud.hideKit();
    hud.hideSay && hud.hideSay();
    // restore other scene objects
    if (hiddenSiblings) { hiddenSiblings.forEach((ch) => (ch.visible = true)); hiddenSiblings = null; }
    // restore camera + the rest of OrbitControls' default flags
    if (prevCamPos) {
      camera.fov = prevFov; camera.updateProjectionMatrix();
      camera.position.copy(prevCamPos);
      controls.target.copy(prevCamTarget);
      controls.enabled = prevCtrlEnabled;
    }
    controls.enableRotate = true;
    controls.enableZoom = true;
    controls.enablePan = true;
  }

  const newOne = () => setHero();   // a hero who left in the middle of a rescue stands up straight again
  function setHero() {
    const pos = hero.position.clone();
    const rot = hero.rotation.y;
    hero.removeFromParent();
    hero = newHero();
    hero.position.copy(pos);
    hero.rotation.y = rot;
  }

  let hiddenSiblings = null;
  addUpdater((t, dt) => tick(t, dt || 1 / 60));

  function applyCamera() { if (!root.visible) return; haze(); if (closeUp) updateCloseUp(); else if (view === 'behind') updateBehindCam(); else updateTopCam(); }

  return { start, stop, setHero, isActive: () => root.visible, // still open on the win screen
     applyCamera, dbg: { patients, items, isPath, state: () => ({ cell, facing, view, collected, helping: !!helping, moving: !!anim, hero }), help } };
}
