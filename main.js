// Entry point: wires the scene, lights, town, stages, HUD, picker and game engine together.
import './hud/style.css';
import * as THREE from 'three';
import { createScene } from './scene/createScene.js';
import { createLights } from './lights/lights.js';
import { createTown, STAGE_POS } from './town/town.js';
import { createStages } from './stages/stages.js';
import { updateAnimations } from './animations/animations.js';
import { createHud } from './hud/hud.js';
import { sound, unlockAudio, sfx } from './hud/sound.js';
import { createPicker } from './picker/picker.js';
import { createEngine } from './engine/engine.js';
import { createStudio } from './scene/studio.js';
import { createTutorial } from './tutorial/tutorial.js';
import { createMaze } from './maze/maze.js';
import { look, OPTIONS, saveLook } from './characters/hero.js';
import TUT from './tutorial/tutorials.json';
const TUT_STEPS = (t) => TUT.topics[t].steps.length;

const { renderer, scene, camera, controls } = createScene(document.getElementById('gl'));
const lights = createLights(scene);
createTown(scene);
const stages = createStages(scene);
const hud = createHud(document.getElementById('ui'), camera, renderer);
const engine = createEngine({ scene, camera, controls, stages, hud });
const studio = createStudio(scene);
const tutorial = createTutorial({ scene, camera, controls, studio, hud, flyCamera: engine.flyCamera });
const maze = createMaze({ scene, camera, controls, hud, onDone: () => transition(showMenu) });

createPicker(renderer.domElement, camera, {
  getTargets: engine.getTargets,
  onHover: engine.hover,
  onPick: engine.pick,
  controls, // so a drag can temporarily pause camera orbit
});

// ----- screens: title -> hero creator (first time) -> menu (Learn / Play / My Hero) -----
let savedHero = false;
try { savedHero = !!localStorage.getItem('fah-hero'); } catch (e) { /* ignore */ }

// soft pastel curtain so moving between screens feels like turning a storybook page
const curtain = document.createElement('div');
curtain.id = 'curtain';
document.getElementById('ui').append(curtain);
let curtainBusy = false;
function transition(fn) {
  if (curtainBusy) { fn(); return; }
  curtainBusy = true;
  curtain.classList.add('on');
  setTimeout(() => {
    fn();
    setTimeout(() => { curtain.classList.remove('on'); curtainBusy = false; }, 250);
  }, 320);
}

function showMenu() {
  tutorial.stop();
  hud.hideCreator();
  engine.menuView();
  hud.showMenu({
    name: look.name,
    onLearn: () => transition(() => tutorial.open(showMenu)),
    onPlay: () => transition(() => engine.goHub()),
    onHero: () => transition(openCreator),
    onWheel: () => transition(() => hud.showWheel({
      onBack: showMenu,
      onLearn: (topicIdx) => transition(() => {
        tutorial.open(showMenu);
        // open the chosen topic after the topics menu renders
        setTimeout(() => tutorial.playAt(topicIdx, 0), 150);
      }),
    })),
    onMaze: () => transition(() => maze.start()),
    onRestart: () => {
      try {
        // Remove every fah-* key from storage so a reload starts from scratch
        localStorage.removeItem('fah-hero');
        localStorage.removeItem('fah-learned');
        localStorage.removeItem('fah-progress');
        // and anything else the app might have saved
        const toRemove = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith('fah-')) toRemove.push(k);
        }
        toRemove.forEach((k) => localStorage.removeItem(k));
      } catch (e) { /* ignore */ }
      // Cache-busted reload - works inside artifact iframes where plain reload sometimes serves the same JS module
      const base = location.pathname;
      location.replace(base + '?r=' + Date.now());
    },
  });
}
function openCreator() {
  engine.menuView(false);
  hud.closeOverlay();
  tutorial.preview();
  hud.showCreator({
    look, options: OPTIONS,
    onChange: () => { tutorial.setHero(); engine.setHero(); },
    onDone: () => { saveLook(); tutorial.stop(); transition(showMenu); },
  });
}
engine.onMenu = () => transition(showMenu);

// HUD buttons
hud.homeBtn.onclick = () => {
  if (tutorial.isActive()) { if (tutorial.hasTopic()) tutorial.backToTopics(); else { transition(showMenu); } }
  else if (engine.state.mode === 'level') transition(() => engine.goHub());
  else if (maze.isActive && maze.isActive()) transition(() => { maze.stop(); showMenu(); });
  else transition(showMenu);
};

hud.soundBtn.onclick = () => { sound.on = !sound.on; hud.soundBtn.textContent = sound.on ? '🔊' : '🔇'; };

// ------- global keyboard: the whole game responds to the keyboard -------
// Esc: go back/home. Enter/Space: trigger the primary button in the current
// overlay (the right-most .btn, or the only pulsing card). Arrow keys: next /
// previous in the tutorial. Number keys 1-4 for play items are handled inside
// the picker.
window.addEventListener('keydown', (ev) => {
  // ignore typing into inputs (name, chat, etc.)
  const el = document.activeElement;
  if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;

  if (ev.key === 'Escape') { hud.homeBtn.click(); ev.preventDefault(); return; }

  if (ev.key === 'Enter' || ev.key === ' ') {
    // Press the most-prominent button in the active overlay (last .btn is usually "Next"/"Go")
    const btns = document.querySelectorAll('#ui .overlay .btn, #ui .cap .btn, #ui .say .btn');
    if (btns.length) {
      const target = btns[btns.length - 1];
      target.click(); ev.preventDefault(); return;
    }
    // In Play / Hub Enter does nothing special (keep for future use).
  }

  if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
    if (tutorial.isActive && tutorial.isActive()) {
      // Buttons in the tutorial caption: first is back, last is next
      const row = document.querySelectorAll('#cap .btn');
      if (row.length >= 2) {
        const btn = ev.key === 'ArrowRight' ? row[row.length - 1] : row[0];
        if (!btn.disabled) { btn.click(); ev.preventDefault(); }
      }
    }
  }

  if (ev.key === 'm' || ev.key === 'M') { hud.soundBtn.click(); ev.preventDefault(); }
});

window.addEventListener('pointerdown', unlockAudio, { once: true });

// title screen: the town slowly spins behind the title card
controls.autoRotate = true;
controls.autoRotateSpeed = 0.8;
hud.showTitle(() => {
  unlockAudio();
  sfx.good();
  controls.autoRotate = false;
  if (savedHero) showMenu(); else openCreator();
});

// the stage spotlight follows the level being played
const spotTarget = new THREE.Vector3();
const DEBUG = new URLSearchParams(location.search).has('debug');
let last = performance.now(), t = 0;
function loop() {
  const now = performance.now();
  // debug mode advances game time faster so slow software renderers can be tested quickly
  const dt = DEBUG ? 0.12 : Math.min((now - last) / 1000, 0.05);
  last = now;
  t += dt;
  updateAnimations(t, dt);
  const cur = engine.state.cur;
  if (engine.state.mode === 'level' && cur) {
    const p = STAGE_POS[cur.index];
    spotTarget.set(p.x, 0, p.z + 2);
    lights.spot.position.set(p.x, 18, p.z + 14);
    lights.spot.target.position.lerp(spotTarget, 0.2);
    lights.spot.intensity += (110 - lights.spot.intensity) * 0.05;
  } else {
    lights.spot.intensity += (0 - lights.spot.intensity) * 0.1;
  }
  controls.update();
  // When the Kit Hunt maze is active, forcibly re-apply the first-person
  // camera AFTER OrbitControls' update() - otherwise it damps the camera back
  // to its own idea of position/target and ruins the POV.
  maze.applyCamera && maze.applyCamera();
  hud.update();
  renderer.render(scene, camera);
  tutorial.renderInset(renderer, scene);
  requestAnimationFrame(loop);
}
loop();

if (DEBUG) window.__fah = { tutorialSteps: (t) => TUT_STEPS(t), engine, camera, controls, scene, tutorial, hud, showMenu, openCreator }; // test hook only
