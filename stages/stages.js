// Four themed dioramas (one per level). Each returns anchors the game uses to place characters and items.
import * as THREE from 'three';
import { COLORS } from '../materials/palette.js';
import { lambert, phong, standard, basic, mesh } from '../materials/materials.js';
import { TEX } from '../textures/textures.js';
import { addUpdater } from '../animations/animations.js';
import { STAGE_POS } from '../town/town.js';

function platform(color) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(11, 11.6, 0.8, 40), lambert(color), 0, 0.2, 0));
  g.add(mesh(new THREE.CylinderGeometry(10.2, 10.2, 0.2, 40), lambert(0xffffff, { map: TEX.grass(4, 4) }), 0, 0.65, 0));
  // wooden tray where the clickable items sit
  g.add(mesh(new THREE.BoxGeometry(15, 0.5, 4.6), lambert(0xffffff, { map: TEX.wood(3, 1) }), 0, 0.95, 6.2));
  for (const s of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.4, 0.8, 4.6), lambert(COLORS.woodDark), s * 7.5, 1.1, 6.2));
  g.add(mesh(new THREE.BoxGeometry(15.4, 0.8, 0.4), lambert(COLORS.woodDark), 0, 1.1, 8.4));
  return g;
}

const bench = (x, z) => {
  const b = new THREE.Group();
  b.add(mesh(new THREE.BoxGeometry(3.4, 0.25, 1), lambert(0xffffff, { map: TEX.wood(1, 1) }), 0, 1, 0));
  b.add(mesh(new THREE.BoxGeometry(3.4, 0.9, 0.2), lambert(0xffffff, { map: TEX.wood(1, 1) }), 0, 1.6, -0.45));
  for (const s of [-1, 1]) b.add(mesh(new THREE.BoxGeometry(0.2, 0.9, 0.9), lambert(COLORS.woodDark), s * 1.5, 0.55, 0));
  b.position.set(x, 0, z);
  return b;
};

function parkStage(g, fx) {
  g.add(bench(-6.5, -4));
  // swing set with a swinging seat
  const frame = new THREE.Group();
  for (const s of [-1, 1]) {
    const leg = mesh(new THREE.CylinderGeometry(0.15, 0.15, 5.4, 8), lambert(COLORS.roofRed), s * 2.2, 3.2, 0);
    leg.rotation.z = -s * 0.15;
    frame.add(leg);
  }
  frame.add(mesh(new THREE.CylinderGeometry(0.15, 0.15, 5, 8), lambert(COLORS.roofRed), 0, 5.7, 0).rotateZ(Math.PI / 2));
  const seatPivot = new THREE.Group();
  seatPivot.position.set(0, 5.6, 0);
  seatPivot.add(mesh(new THREE.BoxGeometry(1.4, 0.15, 0.7), lambert(COLORS.roofBlue), 0, -4.3, 0));
  for (const s of [-1, 1]) seatPivot.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 4.3, 6), basic(0x777777), s * 0.6, -2.15, 0));
  frame.add(seatPivot);
  frame.position.set(6.5, 0.7, -4);
  g.add(frame);
  fx.push((t) => (seatPivot.rotation.x = Math.sin(t * 1.6) * 0.3));
  // tree + toy ball
  const t = new THREE.Group();
  t.add(mesh(new THREE.CylinderGeometry(0.4, 0.55, 2.6, 10), lambert(COLORS.trunk), 0, 1.3, 0));
  t.add(mesh(new THREE.SphereGeometry(2.2, 18, 14), lambert(COLORS.leaves[1]), 0, 4, 0));
  t.position.set(0, 0.7, -8);
  g.add(t);
}

function playgroundStage(g, fx) {
  // see-saw
  const pivot = new THREE.Group();
  pivot.add(mesh(new THREE.ConeGeometry(0.7, 1.3, 4), lambert(COLORS.roofBlue), 0, 0.65, 0));
  const plank = mesh(new THREE.BoxGeometry(6, 0.25, 0.9), lambert(COLORS.roofRed), 0, 1.4, 0);
  const plankPivot = new THREE.Group();
  plankPivot.position.y = 0;
  plankPivot.add(plank);
  pivot.add(plankPivot);
  pivot.position.set(-9, 0.7, -8);
  g.add(pivot);
  fx.push((t) => (plankPivot.rotation.z = Math.sin(t * 1.2) * 0.14));
  // slide
  const slide = new THREE.Group();
  slide.add(mesh(new THREE.BoxGeometry(1.8, 0.2, 5), lambert(0xffd23f), 0, 2, 0).rotateX(0.5));
  slide.add(mesh(new THREE.BoxGeometry(2, 3.6, 1.4), lambert(COLORS.roofRed), 0, 1.5, -2.3));
  slide.position.set(9, 0.7, -8);
  g.add(slide);
  // bouncy ball, scooter, flag
  const ball = mesh(new THREE.SphereGeometry(0.7, 20, 16), phong(0xff7aa8), -8, 1.4, -4);
  g.add(ball);
  fx.push((t) => (ball.position.y = 1.4 + Math.abs(Math.sin(t * 2.4)) * 0.8));
  const sc = new THREE.Group();
  sc.add(mesh(new THREE.BoxGeometry(2, 0.2, 0.6), lambert(0x59d18f), 0, 0.65, 0));
  for (const s of [-1, 1]) sc.add(mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.2, 14), lambert(0x333344), s * 0.85, 0.5, 0).rotateX(Math.PI / 2));
  sc.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.8, 8), lambert(0xcccccc), 0.9, 1.5, 0));
  sc.position.set(-5, 0.3, -11);
  g.add(sc);
}

function schoolStage(g, fx) {
  const b = new THREE.Group();
  b.add(mesh(new THREE.BoxGeometry(11, 5, 3), lambert(0xffffff, { map: TEX.brick(3, 1.4) }), 0, 2.5, 0));
  b.add(mesh(new THREE.ConeGeometry(4.2, 1.8, 4), lambert(COLORS.roofBlue), 0, 5.9, 0).rotateY(Math.PI / 4));
  b.children[1].scale.set(1.5, 1, 0.55);
  for (const x of [-3.4, 3.4]) b.add(mesh(new THREE.BoxGeometry(1.6, 1.6, 0.15), basic(0xcdefff), x, 3, 1.55));
  b.add(mesh(new THREE.BoxGeometry(1.8, 2.8, 0.2), lambert(COLORS.roofRed), 0, 1.4, 1.5));
  b.position.set(0, 0.7, -8);
  g.add(b);
  // flagpole with waving flag
  const pole = new THREE.Group();
  pole.add(mesh(new THREE.CylinderGeometry(0.08, 0.08, 6, 8), lambert(0xcccccc), 0, 3, 0));
  const flag = mesh(new THREE.PlaneGeometry(2, 1.2, 8, 1), basic(COLORS.green, { side: THREE.DoubleSide }), 1, 5.4, 0);
  pole.add(flag);
  pole.position.set(7, 0.7, -5);
  g.add(pole);
  const base = flag.geometry.attributes.position.array.slice();
  fx.push((t) => {
    const a = flag.geometry.attributes.position;
    for (let i = 0; i < a.count; i++) a.setZ(i, Math.sin(t * 4 + base[i * 3] * 2.2) * 0.25 * (base[i * 3] + 1));
    a.needsUpdate = true;
  });
  g.add(bench(-7, -3));
}

function kitchenStage(g, fx) {
  const wall = mesh(new THREE.BoxGeometry(20, 7, 0.4), lambert(0xfff4e0), 0, 4.2, -9);
  g.add(wall);
  const counter = mesh(new THREE.BoxGeometry(14, 2.6, 2.2), lambert(0xffffff, { map: TEX.wood(3, 1) }), 0, 2, -7.6);
  g.add(counter);
  g.add(mesh(new THREE.BoxGeometry(14.2, 0.25, 2.4), standard(0xffffff), 0, 3.4, -7.6));
  // stove top + kettle with steam
  g.add(mesh(new THREE.BoxGeometry(3, 0.15, 1.6), lambert(0x555566), 4, 3.6, -7.6));
  const kettle = new THREE.Group();
  kettle.add(mesh(new THREE.SphereGeometry(0.8, 20, 14), phong(0xff7aa8), 0, 0.8, 0));
  kettle.add(mesh(new THREE.CylinderGeometry(0.25, 0.4, 0.5, 12), phong(0xff7aa8), 0, 1.6, 0));
  kettle.add(mesh(new THREE.TorusGeometry(0.5, 0.08, 8, 14, Math.PI), lambert(0x333344), 0, 1.7, 0));
  kettle.position.set(4, 3.7, -7.6);
  g.add(kettle);
  const steam = [];
  for (let i = 0; i < 6; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), basic(0xffffff, { transparent: true }));
    kettle.add(s);
    steam.push(s);
  }
  fx.push((t) => steam.forEach((s, i) => {
    const k = (t * 0.5 + i / 6) % 1;
    s.position.set(Math.sin(k * 6 + i) * 0.3, 2 + k * 2.6, 0);
    s.material.opacity = 0.7 * (1 - k);
    s.scale.setScalar(0.6 + k);
  }));
  // wall shelf with colorful jars
  g.add(mesh(new THREE.BoxGeometry(5, 0.2, 0.8), lambert(COLORS.woodDark), -4.5, 6, -8.6));
  [0xff7aa8, 0x6fe0d2, 0xffd23f, 0xb48cff].forEach((c, i) => g.add(mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.9, 12), phong(c), -6.2 + i * 1.1, 6.6, -8.6)));
}

const BUILD = [parkStage, playgroundStage, schoolStage, kitchenStage];

/**
 * Creates all four stages and returns objects holding anchors for characters and items.
 */
export function createStages(scene) {
  const fx = [];
  const stages = BUILD.map((build, i) => {
    const g = new THREE.Group();
    g.position.copy(STAGE_POS[i]);
    g.add(platform(COLORS.stage[i]));
    build(g, fx);
    scene.add(g);
    // Platform top is at y = 0.75 (cylinder base to y=0.6 + grass layer 0.1 above its y=0.65 centre).
    // The character's shoe sole box sits right at the group origin, so planting feet on the grass
    // means the character's y should equal the platform top exactly.
    const wp = (x, z) => new THREE.Vector3(x, 0.75, z);
    // Characters are spread wide along x and kept on the same z so neither is hidden behind the other.
    const anchors = {
      patient: wp(-4.2, 1.2),
      grownup: wp(4.2, 1.2),
      grownupStart: wp(14, 1.2),
      tray: new THREE.Vector3(0, 1.0, 5.2),
    };
    // camera framing for the level
    const cam = STAGE_POS[i].clone().add(new THREE.Vector3(0, 10, 16));
    const look = STAGE_POS[i].clone().add(new THREE.Vector3(0, 1.5, 0));
    return { group: g, anchors, cam, look, index: i };
  });
  addUpdater((t) => fx.forEach((f) => f(t)));
  return stages;
}
