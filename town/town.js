// Hero Town: the cheerful island that connects all the levels.
import * as THREE from 'three';
import { COLORS } from '../materials/palette.js';
import { lambert, phong, standard, basic, mesh } from '../materials/materials.js';
import { TEX } from '../textures/textures.js';
import { addUpdater } from '../animations/animations.js';

/** Positions of the level stages on the island (also used by the camera). */
export const STAGE_POS = [
  new THREE.Vector3(-23, 0, -7),
  new THREE.Vector3(23, 0, -7),
  new THREE.Vector3(-21, 0, 17),
  new THREE.Vector3(21, 0, 17),
  new THREE.Vector3(-13, 0, 39),
  new THREE.Vector3(13, 0, 39),
  new THREE.Vector3(-30, 0, -31),
  new THREE.Vector3(30, 0, -31),
];
export const FOUNTAIN_POS = new THREE.Vector3(0, 0, 5);

function tree(x, z, s = 1, i = 0) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.35, 0.5, 2.2, 10), lambert(COLORS.trunk), 0, 1.1, 0));
  const c = COLORS.leaves[i % COLORS.leaves.length];
  g.add(mesh(new THREE.SphereGeometry(1.7, 18, 14), lambert(c), 0, 3.3, 0));
  g.add(mesh(new THREE.SphereGeometry(1.2, 18, 14), lambert(c), 0.9, 2.7, 0.3));
  g.add(mesh(new THREE.SphereGeometry(1.1, 18, 14), lambert(c), -0.9, 2.6, -0.2));
  g.position.set(x, 0, z);
  g.scale.setScalar(s);
  return g;
}

function flower(x, z, color) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 6), lambert(0x3caa55), 0, 0.25, 0));
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    g.add(mesh(new THREE.SphereGeometry(0.14, 8, 6), lambert(color), Math.cos(a) * 0.17, 0.55, Math.sin(a) * 0.17));
  }
  g.add(mesh(new THREE.SphereGeometry(0.12, 8, 6), lambert(0xffe45e), 0, 0.57, 0));
  g.position.set(x, 0, z);
  return g;
}

export function createTown(scene) {
  const town = new THREE.Group();
  scene.add(town);

  // sea
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), standard(COLORS.sea, { roughness: 0.4 }));
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -1.2;
  sea.receiveShadow = true;
  town.add(sea);

  // island: sand ring + grass top (textured)
  town.add(mesh(new THREE.CylinderGeometry(58, 62, 1.6, 64), lambert(COLORS.sand), 0, -0.9, 0));
  const grass = mesh(new THREE.CylinderGeometry(54, 56, 1.2, 64), lambert(0xffffff, { map: TEX.grass(14, 14) }), 0, -0.6, 0);
  grass.castShadow = false;
  town.add(grass);

  // paths from the fountain to each stage (path.png texture)
  for (const p of STAGE_POS) {
    const len = p.distanceTo(FOUNTAIN_POS);
    const path = new THREE.Mesh(new THREE.PlaneGeometry(3.2, len), lambert(0xffffff, { map: TEX.path(1, Math.round(len / 3)) }));
    path.rotation.x = -Math.PI / 2;
    const mid = p.clone().add(FOUNTAIN_POS).multiplyScalar(0.5);
    path.position.set(mid.x, 0.03, mid.z);
    path.rotation.z = Math.atan2(-(p.x - FOUNTAIN_POS.x), -(p.z - FOUNTAIN_POS.z));
    path.receiveShadow = true;
    town.add(path);
  }

  // fountain
  const f = new THREE.Group();
  f.add(mesh(new THREE.CylinderGeometry(3.6, 3.9, 0.9, 32), lambert(COLORS.stone), 0, 0.45, 0));
  const water = mesh(new THREE.CylinderGeometry(3.2, 3.2, 0.1, 32), phong(COLORS.water, { transparent: true, opacity: 0.9 }), 0, 0.9, 0);
  f.add(water);
  f.add(mesh(new THREE.CylinderGeometry(0.5, 0.7, 2.2, 16), lambert(COLORS.stone), 0, 1.6, 0));
  f.add(mesh(new THREE.TorusGeometry(1.1, 0.25, 10, 24), lambert(COLORS.stone), 0, 2.6, 0).rotateX(Math.PI / 2));
  // little water arcs
  const drops = [];
  for (let i = 0; i < 18; i++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), basic(0xcdefff));
    f.add(d);
    drops.push({ d, a: (i / 18) * Math.PI * 2, o: i * 0.37 });
  }
  f.position.copy(FOUNTAIN_POS);
  town.add(f);
  addUpdater((t) => {
    water.position.y = 0.9 + Math.sin(t * 2) * 0.03;
    for (const { d, a, o } of drops) {
      const k = (t * 0.9 + o) % 1;
      const r = 0.3 + k * 2.1;
      d.position.set(Math.cos(a) * r, 2.9 + Math.sin(k * Math.PI) * 1.3 - k * 1.9, Math.sin(a) * r);
    }
  });

  // trees and flowers around the edges
  const spots = [[-38, -22], [38, -22], [-40, 6], [40, 6], [-36, 30], [36, 30], [0, -26], [-12, -30], [14, -30], [-8, 36], [10, 38], [-46, -8], [46, -8], [-30, -34], [30, -34], [0, 27], [-45, 18], [45, 18]].filter(([x, z]) => STAGE_POS.every((p) => Math.hypot(p.x - x, p.z - z) > 13.5));
  spots.forEach(([x, z], i) => town.add(tree(x, z, 0.9 + (i % 3) * 0.25, i)));
  const fc = [0xff7aa8, 0xffd23f, 0xb48cff, 0xff9d5c, 0xffffff];
  for (let i = 0; i < 70; i++) {
    const a = Math.random() * Math.PI * 2, r = 8 + Math.random() * 42;
    const x = Math.cos(a) * r, z = Math.sin(a) * r * 0.8;
    if (STAGE_POS.some((p) => p.distanceTo(new THREE.Vector3(x, 0, z)) < 13)) continue;
    if (Math.hypot(x - FOUNTAIN_POS.x, z - FOUNTAIN_POS.z) < 6) continue;
    town.add(flower(x, z, fc[i % fc.length]));
  }

  // sun with a halo
  const sun = new THREE.Mesh(new THREE.SphereGeometry(5, 24, 18), basic(COLORS.sun));
  sun.position.set(-70, 62, -90);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(7.5, 24, 18), basic(COLORS.sun, { transparent: true, opacity: 0.25 }));
  sun.add(halo);
  sun.add(Object.assign(new THREE.Mesh(new THREE.SphereGeometry(0.1), basic(0xffffff)), { visible: false }));
  town.add(sun);

  // drifting clouds (spheres in a lump)
  const clouds = [];
  for (let i = 0; i < 6; i++) {
    const c = new THREE.Group();
    for (let k = 0; k < 5; k++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(2.2 + Math.random() * 1.6, 14, 10), basic(0xffffff, { transparent: true, opacity: 0.95 }));
      s.position.set(k * 2.6 - 5, Math.random() * 1, Math.random() * 1.5);
      c.add(s);
    }
    c.position.set(-90 + i * 36, 38 + (i % 3) * 7, -50 - (i % 2) * 24);
    town.add(c);
    clouds.push(c);
  }
  addUpdater((t, dt) => clouds.forEach((c, i) => {
    c.position.x += dt * (0.6 + i * 0.1);
    if (c.position.x > 110) c.position.x = -110;
  }));

  // birds flapping in circles (two cones as wings)
  const birds = [];
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Group();
    const wingMat = basic(0xffffff);
    const wl = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.2, 4), wingMat); wl.rotation.z = Math.PI / 2; wl.position.x = -0.6;
    const wr = wl.clone(); wr.position.x = 0.6; wr.rotation.z = -Math.PI / 2;
    b.add(wl, wr, new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 8), basic(0xffc94d)));
    scene.add(b);
    birds.push({ b, wl, wr, o: i * 1.6 });
  }
  addUpdater((t) => birds.forEach(({ b, wl, wr, o }, i) => {
    b.position.set(Math.cos(t * 0.25 + o) * (28 + i * 4), 20 + Math.sin(t + o) * 1.2, Math.sin(t * 0.25 + o) * (16 + i * 3) + 5);
    b.rotation.y = -(t * 0.25 + o);
    wl.rotation.y = wr.rotation.y = Math.sin(t * 9 + o) * 0.5;
  }));

  return town;
}
