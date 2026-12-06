// Kit Hunt: a friendly grid maze where the child walks their hero around to collect first-aid-kit items.
// Items picked up tick a "🎒 N / T" counter in the HUD. Collect them all to finish.
import * as THREE from 'three';
import { COLORS } from '../materials/palette.js';
import { lambert, phong, basic, mesh } from '../materials/materials.js';
import { TEX } from '../textures/textures.js';
import { addUpdater } from '../animations/animations.js';
import { buildHero } from '../characters/hero.js';
import { makeItem } from '../items/items.js';
import { sfx } from '../hud/sound.js';

// Hand-crafted 11x11 maze. '#' wall, '.' corridor, 'S' start, 'I' item spawn.
// (The outer border is a wall; items are placed only on floor cells.)
// Items ('I') are only placed on INTERIOR cells (rows 2–8, cols 2–8) so they
// never sit right against the outer border of the maze - the player has to
// walk into the middle corridors to reach them.
const LAYOUT = [
  '###########',
  '#S....#...#',
  '#.##I#I##.#',
  '#.#..I.I#.#',
  '#.#I###.#.#',
  '#...#I#.I.#',
  '#.#.#.#I###',
  '#.#I..#I..#',
  '#.###I###.#',
  '#.........#',
  '###########',
];
const CELL = 2.6;                  // size of one maze cell in world units
const WALL_H = 3.0;                // tall hedges so the player feels walled-in at eye level
const MAZE_POS = new THREE.Vector3(0, 0, -80);  // tucked away from the hub island

// Real first-aid kit items (NO sharp objects - scissors, tweezers and safety pins are excluded by design).
// Each item is {kind, label, emoji, color} - the label and emoji are shown in the end-of-hunt "Your kit" showcase.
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
];
const ITEM_KINDS = KIT.map((k) => k.kind);

/**
 * Builds the Kit Hunt mini-game. Returns { start, stop } lifecycle hooks.
 * The returned 'start' positions the camera above the maze, spawns the hero at 'S',
 * reads WASD/arrow keys for grid-free movement with wall collision, and completes
 * when every item is collected.
 */
export function createMaze({ scene, camera, controls, hud, onDone }) {
  const root = new THREE.Group();
  root.visible = false;
  root.position.copy(MAZE_POS);
  scene.add(root);

  // ---- floor + outer trim ----
  const W = LAYOUT[0].length * CELL;
  const H = LAYOUT.length * CELL;
  const floor = mesh(new THREE.PlaneGeometry(W, H), lambert(0xffffff, { map: TEX.grass(5, 5) }), 0, 0.02, 0);
  floor.rotation.x = -Math.PI / 2; root.add(floor);
  // soft trim ring
  root.add(mesh(new THREE.BoxGeometry(W + 0.8, 0.1, 0.4), lambert(0xffd23f), 0, 0.06, -H / 2 - 0.2));
  root.add(mesh(new THREE.BoxGeometry(W + 0.8, 0.1, 0.4), lambert(0xffd23f), 0, 0.06,  H / 2 + 0.2));
  root.add(mesh(new THREE.BoxGeometry(0.4, 0.1, H + 0.8), lambert(0xffd23f), -W / 2 - 0.2, 0.06, 0));
  root.add(mesh(new THREE.BoxGeometry(0.4, 0.1, H + 0.8),  lambert(0xffd23f),  W / 2 + 0.2, 0.06, 0));

  // ---- build walls from the layout ----
  // Maze local axes: +x right, +z down (so row 0 is at -H/2, last row at +H/2 - CELL).
  // Green hedge walls so the maze reads like a park hedge-maze.
  const wallMat = lambert(0x3ea35a);
  const trimMat = lambert(0x2f7f44);
  const walls = [];  // {minX, maxX, minZ, maxZ} AABBs in local coords
  const cellCenter = (c, r) => ({
    x: -W / 2 + CELL * (c + 0.5),
    z: -H / 2 + CELL * (r + 0.5),
  });
  const floorCells = [];
  let startCell = null;
  const itemCells = [];
  for (let r = 0; r < LAYOUT.length; r++) {
    for (let c = 0; c < LAYOUT[r].length; c++) {
      const ch = LAYOUT[r][c];
      const { x, z } = cellCenter(c, r);
      if (ch === '#') {
        const block = new THREE.Group();
        // main hedge box + darker trim band at the base
        block.add(mesh(new THREE.BoxGeometry(CELL, WALL_H, CELL), wallMat, 0, WALL_H / 2, 0));
        block.add(mesh(new THREE.BoxGeometry(CELL + 0.1, 0.22, CELL + 0.1), trimMat, 0, 0.11, 0));
        // five leafy bumps on top so the hedge crowns read as foliage from first-person view
        for (let b = 0; b < 5; b++) {
          const bx = (Math.random() - 0.5) * 1.0;
          const bz = (Math.random() - 0.5) * 1.0;
          block.add(mesh(new THREE.SphereGeometry(0.5 + Math.random() * 0.2, 10, 8), wallMat, bx, WALL_H + 0.1, bz));
        }
        block.position.set(x, 0, z);
        root.add(block);
        walls.push({ minX: x - CELL / 2, maxX: x + CELL / 2, minZ: z - CELL / 2, maxZ: z + CELL / 2 });
      } else {
        floorCells.push({ c, r, x, z });
        if (ch === 'S') startCell = { x, z };
        if (ch === 'I') itemCells.push({ x, z });
      }
    }
  }
  if (!startCell) startCell = floorCells[0];

  // Fill up to 8 items (if the layout has fewer 'I' markers, pick extras from
  // free INTERIOR floor cells only - never from cells that sit against the outer border).
  const ROWS = LAYOUT.length, COLS = LAYOUT[0].length;
  const isInterior = (c, r) => c >= 2 && c <= COLS - 3 && r >= 2 && r <= ROWS - 3;
  const totalItems = ITEM_KINDS.length;
  while (itemCells.length < totalItems) {
    const free = floorCells.filter((cell) =>
      isInterior(cell.c, cell.r) &&
      !itemCells.some((it) => Math.abs(it.x - cell.x) < 0.1 && Math.abs(it.z - cell.z) < 0.1) &&
      !(Math.abs(startCell.x - cell.x) < 0.1 && Math.abs(startCell.z - cell.z) < 0.1));
    if (!free.length) break;
    itemCells.push(free[Math.floor(Math.random() * free.length)]);
  }

  // ---- place collectable items + a hint beam over each one ----
  // Each item gets a vertical tapered column in its kind's colour, rising well above the hedge
  // so the player can see where to head from first-person POV. The beam fades out when the item is taken.
  const items = [];  // { group, beam, bob, kit, taken, cell }
  itemCells.slice(0, totalItems).forEach((cell, i) => {
    const kit = KIT[i % KIT.length];
    const it = makeItem(kit.kind, 0.55);
    it.position.set(cell.x, 0.4, cell.z);
    it.userData.baseY = 0.4;
    it.userData.spin = Math.random() * Math.PI * 2;
    root.add(it);
    // thin tapered hint beam that pierces up through the hedge
    const beam = mesh(
      new THREE.CylinderGeometry(0.06, 0.22, 5.5, 10, 1, true),
      basic(kit.color, { transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
      cell.x, 3.0, cell.z
    );
    // little floating sphere on top as a "balloon" so the hint reads clearly
    const bob = mesh(new THREE.SphereGeometry(0.22, 12, 10), basic(kit.color, { transparent: true, opacity: 0.9 }), cell.x, 5.6, cell.z);
    root.add(beam, bob);
    items.push({ group: it, beam, bob, kit, taken: false, cell });
  });

  // ---- hero (invisible: we're in first-person POV, seeing the maze through his eyes) ----
  let hero = buildHero();
  hero.position.set(startCell.x, 0.75, startCell.z);
  hero.rotation.y = Math.PI;  // start facing +z (into the maze, away from the camera)
  hero.visible = false;
  root.add(hero);

  // ---- movement state: grid-stepped, animated transitions ----
  // Instead of raw key-polling (which looks jittery), each press queues one
  // discrete action - a 90° turn or a one-cell step - which plays as a smooth
  // ~0.25s animation. The player can press the next key while an animation
  // runs; it queues up and plays as soon as the current one finishes.
  const actionQueue = [];      // 'fwd' | 'back' | 'left' | 'right'
  let anim = null;             // { kind, startPos, startRot, endPos, endRot, t, dur }
  const STEP = CELL;           // one grid cell per forward/back step
  const TURN_DUR = 0.22;       // seconds per 90° turn
  const STEP_DUR = 0.28;       // seconds per cell step

  function queue(action) {
    if (actionQueue.length < 2) actionQueue.push(action);  // small buffer
  }
  function onKeyDown(e) {
    const k = e.key.toLowerCase();
    if (k === 'w' || e.key === 'ArrowUp') { queue('fwd'); e.preventDefault(); }
    else if (k === 's' || e.key === 'ArrowDown') { queue('back'); e.preventDefault(); }
    else if (k === 'a' || e.key === 'ArrowLeft') { queue('left'); e.preventDefault(); }
    else if (k === 'd' || e.key === 'ArrowRight') { queue('right'); e.preventDefault(); }
  }
  function onKeyUp() { /* nothing - actions fire on keydown */ }

  // ---- AABB wall collision: moves the hero along x and z separately, revert on any overlap ----
  const HERO_R = 0.35;
  function canStand(x, z) {
    for (const w of walls) {
      if (x + HERO_R > w.minX && x - HERO_R < w.maxX && z + HERO_R > w.minZ && z - HERO_R < w.maxZ) return false;
    }
    return true;
  }

  // ---- per-frame update ----
  let active = false;
  let collected = 0;
  let prevCamPos = null, prevCamTarget = null, prevCtrlEnabled = true;

  // First-person POV: camera at hero's eyes, looking along the hero's facing
  // direction. When A/D turn the hero, the camera turns with them (you look
  // around the corner naturally). OrbitControls is fully disabled below so
  // the mouse cannot drag/pan/zoom the view.
  const _lookTmp = new THREE.Vector3();
  function updateFollowCam(/* snap unused: always snap */) {
    const EYE = 1.55;
    const fwdX = -Math.sin(hero.rotation.y);
    const fwdZ = -Math.cos(hero.rotation.y);
    camera.up.set(0, 1, 0);
    camera.position.set(
      MAZE_POS.x + hero.position.x,
      MAZE_POS.y + hero.position.y + EYE,
      MAZE_POS.z + hero.position.z
    );
    _lookTmp.set(
      MAZE_POS.x + hero.position.x + fwdX * 10,
      MAZE_POS.y + hero.position.y + EYE,
      MAZE_POS.z + hero.position.z + fwdZ * 10
    );
    camera.lookAt(_lookTmp);
    controls.target.copy(_lookTmp);   // keep controls happy
  }

  // Small ease so the animation isn't linear (feels like a real head/camera turn).
  const easeInOut = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);

  function tick(_, dt) {
    if (!active) return;

    // 1) If no animation is running, pull the next queued action and plan it.
    if (!anim && actionQueue.length) {
      const act = actionQueue.shift();
      if (act === 'left' || act === 'right') {
        anim = {
          kind: 'turn',
          startRot: hero.rotation.y,
          endRot: hero.rotation.y + (act === 'left' ? Math.PI / 2 : -Math.PI / 2),
          startPos: hero.position.clone(),
          endPos: hero.position.clone(),
          t: 0, dur: TURN_DUR,
        };
      } else {
        const dir = act === 'fwd' ? 1 : -1;
        const fwdX = -Math.sin(hero.rotation.y);
        const fwdZ = -Math.cos(hero.rotation.y);
        const nx = hero.position.x + fwdX * STEP * dir;
        const nz = hero.position.z + fwdZ * STEP * dir;
        if (canStand(nx, nz)) {
          anim = {
            kind: 'step',
            startRot: hero.rotation.y, endRot: hero.rotation.y,
            startPos: hero.position.clone(),
            endPos: new THREE.Vector3(nx, hero.position.y, nz),
            t: 0, dur: STEP_DUR,
          };
        }
      }
    }

    // 2) Advance the current animation.
    if (anim) {
      anim.t += dt;
      const k = easeInOut(Math.min(1, anim.t / anim.dur));
      hero.rotation.y = anim.startRot + (anim.endRot - anim.startRot) * k;
      hero.position.x = anim.startPos.x + (anim.endPos.x - anim.startPos.x) * k;
      hero.position.z = anim.startPos.z + (anim.endPos.z - anim.startPos.z) * k;
      if (anim.t >= anim.dur) anim = null;
    }

    updateFollowCam(false);

    // bob + spin collectables; pulse the hint beams; pick up on proximity
    const t = performance.now() / 1000;
    for (const it of items) {
      if (it.taken) continue;
      it.group.rotation.y += dt * 1.6;
      it.group.position.y = 0.45 + Math.sin(t * 2 + it.cell.x) * 0.1;
      // beam & balloon pulse gently to catch the eye
      const pulse = 0.5 + Math.sin(t * 3 + it.cell.x) * 0.15;
      if (it.beam && it.beam.material) it.beam.material.opacity = pulse;
      if (it.bob) {
        it.bob.position.y = 5.6 + Math.sin(t * 2.4 + it.cell.z) * 0.25;
        it.bob.scale.setScalar(1 + Math.sin(t * 2.4) * 0.1);
      }
      const dx2 = it.group.position.x - hero.position.x;
      const dz2 = it.group.position.z - hero.position.z;
      if (dx2 * dx2 + dz2 * dz2 < 0.8 * 0.8) {
        it.taken = true;
        collected++;
        hud.showKit(collected, items.length);
        sfx.good && sfx.good();
        // little pop-and-fade for item + its hint beam
        const fade = { y: it.group.position.y };
        const start = performance.now();
        const anim = () => {
          const k = Math.min(1, (performance.now() - start) / 500);
          it.group.scale.setScalar(0.55 * (1 - k));
          it.group.position.y = fade.y + k * 0.8;
          if (it.beam) it.beam.material.opacity = 0.55 * (1 - k);
          if (it.bob) it.bob.material.opacity = 0.9 * (1 - k);
          if (k >= 1) {
            it.group.removeFromParent();
            it.beam && it.beam.removeFromParent();
            it.bob && it.bob.removeFromParent();
          }
        };
        addUpdater(anim); fadeAnims.push(anim);
        if (collected === items.length) finish();
      }
    }
  }

  // very small updater remover (addUpdater returns nothing in this codebase)
  const fadeAnims = [];
  function removeUpdater() { /* noop; animations run until they remove their own object */ }

  function finish() {
    hud.showHomeBar(true);
    hud.hideSay && hud.hideSay();
    hud.confetti && hud.confetti(80);
    sfx.good && sfx.good();
    // Pause the maze interaction, then present the "Your kit includes…" showcase.
    active = false;
    setTimeout(() => {
      if (hud.showKitSummary) {
        hud.showKitSummary(KIT, () => { stop(); onDone && onDone(collected); });
      } else {
        stop(); onDone && onDone(collected);
      }
    }, 900);
  }

  function start() {
    active = true;
    root.visible = true;
    collected = 0;
    // reset items in case the player ran it before
    for (const it of items) {
      if (it.taken) {
        it.taken = false;
        const fresh = makeItem(it.kit.kind, 0.55);
        fresh.position.set(it.cell.x, 0.45, it.cell.z);
        fresh.userData.spin = Math.random() * Math.PI * 2;
        root.add(fresh);
        it.group = fresh;
        // restore the hint beam and balloon
        if (it.beam && it.beam.material) it.beam.material.opacity = 0.55;
        if (it.bob && it.bob.material) it.bob.material.opacity = 0.9;
      }
    }
    hero.position.set(startCell.x, 0.75, startCell.z);
    hero.rotation.y = Math.PI;  // face +z so the first corridor opens in front of the player

    // Hide every other root child of the scene so the maze stands alone,
    // but NEVER hide lights - doing so turns the maze pitch black.
    hiddenSiblings = [];
    scene.children.forEach((ch) => {
      if (ch === root) return;
      if (ch.isLight || ch.isCamera) return;
      if (ch.visible) { hiddenSiblings.push(ch); ch.visible = false; }
    });

    // save camera + orbit controls state so we can restore on stop
    prevCamPos = camera.position.clone();
    prevCamTarget = controls.target.clone();
    prevCtrlEnabled = controls.enabled;
    // Fully lock every OrbitControls interaction while the maze is active.
    controls.enabled = false;
    controls.enableRotate = false;
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.autoRotate = false;
    // Snap the camera to the follow spot immediately so the first frame is already inside the maze.
    updateFollowCam(true);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    hud.showKit(0, items.length);
    hud.showHomeBar(true);
    hud.say && hud.say('Tap ↑/W to step forward · ←/A turns left · →/D turns right · ↓/S backs up. Collect every kit item!', '🎒', 'Kit Hunt');
  }

  function stop() {
    active = false;
    root.visible = false;
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    hud.hideKit && hud.hideKit();
    hud.hideSay && hud.hideSay();
    // restore other scene objects
    if (hiddenSiblings) { hiddenSiblings.forEach((ch) => (ch.visible = true)); hiddenSiblings = null; }
    // restore camera + the rest of OrbitControls' default flags
    if (prevCamPos) {
      camera.position.copy(prevCamPos);
      controls.target.copy(prevCamTarget);
      controls.enabled = prevCtrlEnabled;
    }
    controls.enableRotate = true;
    controls.enableZoom = true;
    controls.enablePan = true;
  }

  // called when the player's hero look changes while the maze is open
  function setHero() {
    const pos = hero.position.clone();
    const rot = hero.rotation.y;
    hero.removeFromParent();
    hero = buildHero();
    hero.position.copy(pos);
    hero.rotation.y = rot;
    hero.visible = false;  // first-person: never show the hero model
    root.add(hero);
  }

  let hiddenSiblings = null;
  addUpdater((t, dt) => tick(t, dt || 1 / 60));

  // Call this AFTER controls.update() every frame so OrbitControls never gets
  // a chance to clobber our hard-locked first-person camera.
  function applyCamera() { if (active) updateFollowCam(true); }

  return { start, stop, setHero, isActive: () => active, applyCamera };
}
