// Animation helpers: a tiny tween system, per-frame updaters and sparkle particles.
import * as THREE from 'three';
import { basic } from '../materials/materials.js';

const updaters = []; // functions called every frame with (time, dt)
const tweens = [];
const particles = [];
export const settings = { calm: false }; // calm mode = slower, fewer effects

export const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
export const easeOutBack = (t) => {
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

export function addUpdater(fn) {
  updaters.push(fn);
  return fn;
}
export function removeUpdater(fn) {
  const i = updaters.indexOf(fn);
  if (i >= 0) updaters.splice(i, 1);
}

/** Runs onUpdate(eased 0..1) over `seconds`. Returns a promise that resolves when it ends. */
export function tween(seconds, onUpdate, ease = easeInOut) {
  const dur = Math.max(0.01, seconds * (settings.calm ? 1.4 : 1));
  return new Promise((resolve) => tweens.push({ t: 0, dur, onUpdate, ease, resolve }));
}

/** Drops every running tween. Code awaiting one simply never continues, so leaving a level stops it cleanly. */
export function cancelTweens() { tweens.length = 0; }

export const wait = (seconds) => tween(seconds, () => {}, (t) => t);

/** Moves a Vector3 to a target smoothly. */
export function moveTo(obj, target, seconds = 0.8) {
  const from = obj.position.clone();
  return tween(seconds, (k) => obj.position.lerpVectors(from, target, k));
}

/** Little burst of colorful sparkles at a world position. */
export function sparkles(scene, position, count = 14, colors = [0xffd23f, 0xff6fb5, 0x6fe0ff, 0x8dff9a]) {
  const n = settings.calm ? Math.ceil(count / 3) : count;
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(0.06 + Math.random() * 0.05, 8, 6),
      basic(colors[i % colors.length], { transparent: true })
    );
    m.position.copy(position);
    const a = Math.random() * Math.PI * 2;
    const sp = 2 + Math.random() * 3;
    scene.add(m);
    particles.push({ m, vx: Math.cos(a) * sp, vy: 3 + Math.random() * 3, vz: Math.sin(a) * sp, life: 0, max: 1 + Math.random() * 0.5 });
  }
}

/** Called once per frame from main.js */
export function updateAnimations(time, dt) {
  for (const u of [...updaters]) u(time, dt); // copy: an updater may remove itself
  for (let i = tweens.length - 1; i >= 0; i--) {
    const tw = tweens[i];
    tw.t += dt;
    const k = Math.min(1, tw.t / tw.dur);
    tw.onUpdate(tw.ease(k));
    if (k >= 1) {
      tweens.splice(i, 1);
      tw.resolve();
    }
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life += dt;
    p.vy -= 9 * dt;
    p.m.position.x += p.vx * dt;
    p.m.position.y += p.vy * dt;
    p.m.position.z += p.vz * dt;
    p.m.rotation.y += dt * 6;
    p.m.material.opacity = Math.max(0, 1 - p.life / p.max);
    if (p.life >= p.max) {
      p.m.parent && p.m.parent.remove(p.m);
      p.m.geometry.dispose();
      p.m.material.dispose();
      particles.splice(i, 1);
    }
  }
}
