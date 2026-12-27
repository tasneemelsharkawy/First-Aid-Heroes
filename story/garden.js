// The school garden where the story happens: school, fence, trees, bench, tap, swing and the green box.
import * as THREE from 'three';
import { COLORS } from '../materials/palette.js';
import { lambert, phong, basic, mesh } from '../materials/materials.js';
import { TEX } from '../textures/textures.js';
import { tr, lang, onLang } from '../i18n/lang.js';

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const tube = (r, h, r2 = r) => new THREE.CylinderGeometry(r, r2, h, 16);
const ball = (r) => new THREE.SphereGeometry(r, 16, 12);

function sign(text, w, h, bg, ink) {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w);
  const x = c.getContext('2d');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const draw = () => {
  x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = ink; x.font = `700 ${Math.round(c.height * 0.55)}px "Fredoka","Baloo Bhaijaan 2","Trebuchet MS",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(tr(text), c.width / 2, c.height * 0.54, c.width * 0.9);
  t.needsUpdate = true;
  };
  onLang(() => { draw(); if (lang.ar) document.fonts.load('700 84px "Baloo Bhaijaan 2"', 'ا').then(draw, () => {}); });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), basic(0xffffff, { map: t }));
}

/** A big green box with a white cross. userData.lid opens when it is turned around x. */
function makeGreenBox() {
  const g = new THREE.Group(), green = phong(0x2fbf71), dark = phong(0x1f9a58), white = basic(0xffffff);
  g.add(mesh(box(2.4, 1.3, 1.6), green, 0, 0.65, 0), mesh(box(2.5, 0.16, 1.7), dark, 0, 0.08, 0));
  g.add(mesh(box(0.22, 0.7, 0.04), white, 0, 0.66, 0.82), mesh(box(0.7, 0.22, 0.04), white, 0, 0.66, 0.82));
  const lid = new THREE.Group(); lid.position.set(0, 1.3, -0.8);
  lid.add(mesh(box(2.55, 0.28, 1.75), dark, 0, 0.14, 0.8), mesh(box(0.35, 0.3, 0.12), phong(0xffd23f), 0, 0.02, 1.7));
  g.add(lid); g.userData.lid = lid;
  return g;
}

/** A garden tap over a bucket. userData.water is the stream (hidden until the tap is on). */
function makeTap() {
  const g = new THREE.Group(), metal = phong(0xc7d0dc);
  g.add(mesh(box(0.5, 3.1, 0.4), lambert(0xffffff, { map: TEX.brick(1, 3) }), 0.8, 1.55, -0.1));
  const spout = mesh(tube(0.08, 0.9), metal, 0.3, 2.75, 0); spout.rotation.z = Math.PI / 2; g.add(spout);
  g.add(mesh(tube(0.09, 0.24), metal, -0.12, 2.66, 0), mesh(box(0.36, 0.1, 0.1), phong(0x4aa8ff), 0.3, 2.95, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.62, 0.48, 0.75, 24, 1, true), lambert(0x5aa9ff, { side: THREE.DoubleSide }), -0.12, 0.38, 0));
  g.add(mesh(tube(0.56, 0.06), phong(COLORS.water), -0.12, 0.55, 0));
  const water = mesh(tube(0.06, 2.0), phong(COLORS.water, { transparent: true, opacity: 0.8 }), -0.12, 1.55, 0);
  water.visible = false; g.add(water); g.userData.water = water;
  return g;
}

/** Benny the teddy bear. userData: head, armR, setMood-free. Sits with his bottom at y 0. */
export function makeBenny() {
  const g = new THREE.Group(), fur = lambert(0xc98a4b), light = lambert(0xf2d2a2), ink = basic(0x2b2340);
  const tummy = mesh(ball(0.5), fur, 0, 0.5, 0); tummy.scale.set(1, 1.1, 0.9);
  const patch = mesh(ball(0.34), light, 0, 0.48, 0.2); g.add(tummy, patch);
  const head = new THREE.Group(); head.position.set(0, 1.32, 0.02); g.add(head);
  head.add(mesh(ball(0.46), fur), mesh(ball(0.2), light, 0, -0.1, 0.36), mesh(ball(0.075), ink, 0, -0.02, 0.55));
  for (const s of [-1, 1]) {
    head.add(mesh(ball(0.17), fur, s * 0.34, 0.36, 0), mesh(ball(0.1), light, s * 0.35, 0.36, 0.1), mesh(ball(0.055), ink, s * 0.17, 0.1, 0.42));
    const leg = mesh(new THREE.CapsuleGeometry(0.17, 0.3, 4, 12), fur, s * 0.27, 0.16, 0.4); leg.rotation.x = Math.PI / 2; g.add(leg);
    g.add(mesh(ball(0.12), light, s * 0.27, 0.16, 0.66));
  }
  const arm = (s) => { const a = new THREE.Group(); a.position.set(s * 0.42, 0.82, 0.05); a.add(mesh(new THREE.CapsuleGeometry(0.14, 0.4, 4, 12), fur, 0, -0.26, 0)); a.rotation.z = s * 0.55; g.add(a); return a; };
  arm(-1); const armR = arm(1);
  g.scale.setScalar(1.15);
  g.userData = { head, armR };
  return g;
}

export function createGarden() {
  const g = new THREE.Group();
  const lawn = mesh(new THREE.PlaneGeometry(220, 120), lambert(0xffffff, { map: TEX.grass(34, 18) }), 0, -0.02, 0); lawn.rotation.x = -Math.PI / 2; g.add(lawn);
  const path = mesh(new THREE.PlaneGeometry(3.4, 13), lambert(0xf2dcae), 0, 0, -9.5); path.rotation.x = -Math.PI / 2; g.add(path);
  const play = mesh(new THREE.CircleGeometry(9.5, 48), lambert(0x9fe07c), 0, 0, 0.5); play.rotation.x = -Math.PI / 2; g.add(play);

  // the school
  const wall = lambert(0xffe3a8), roof = lambert(0xff8a5c), white = lambert(0xffffff), glass = phong(0x9fdcff);
  g.add(mesh(box(26, 7.5, 5), wall, 0, 3.75, -18.5), mesh(box(27.2, 0.8, 6), roof, 0, 7.8, -18.5));
  g.add(mesh(box(7, 10, 5.6), wall, 0, 5, -18.4), mesh(new THREE.ConeGeometry(5.6, 2.8, 4), roof, 0, 11.3, -18.4).rotateY(Math.PI / 4));
  g.add(mesh(box(2.6, 4.2, 0.2), lambert(0x4aa3ff), 0, 2.1, -15.55), mesh(ball(0.12), phong(0xffd23f), 0.9, 2, -15.4));
  const name = sign('SCHOOL', 5, 1.3, '#ffffff', '#ff5a7a'); name.position.set(0, 5.6, -15.55); g.add(name);
  for (const x of [-10.5, -6.5, 6.5, 10.5]) g.add(mesh(box(2.4, 2.4, 0.15), white, x, 4, -16), mesh(box(2, 2, 0.2), glass, x, 4, -15.97), mesh(box(0.12, 2, 0.24), white, x, 4, -15.95));

  // fence, trees and flowers
  for (let x = -30; x <= 30; x += 1.25) if (Math.abs(x) > 2) g.add(mesh(box(0.5, 1.5, 0.14), white, x, 0.75, -12));
  for (const y of [0.45, 1.05]) for (const s of [-1, 1]) g.add(mesh(box(28, 0.16, 0.1), white, s * 16, y, -12.1));
  [[-13, -8], [13.5, -8.5], [-19, -3], [19, -4], [-16, -16], [17, -16]].forEach(([x, z], i) => {
    g.add(mesh(tube(0.45, 3, 0.6), lambert(COLORS.woodDark), x, 1.5, z));
    for (const [a, b, c, r] of [[0, 4.4, 0, 2], [-1.1, 3.8, 0.4, 1.4], [1.1, 3.9, -0.2, 1.5]]) g.add(mesh(ball(r), lambert(COLORS.leaves[i % COLORS.leaves.length]), x + a, b, z + c));
  });
  const petals = [0xff7aa8, 0xffd23f, 0xb48cff, 0xffffff];
  for (let i = 0; i < 34; i++) {
    const a = i * 2.4, far = 10.5 + (i % 5) * 0.8, x = Math.cos(a) * far * 1.15, z = Math.sin(a) * far * 0.75;
    if (z > 5 || (Math.abs(x) < 2.4 && z < 0)) continue;
    g.add(mesh(tube(0.04, 0.5), lambert(0x3ea35a), x, 0.25, z), mesh(ball(0.17), lambert(petals[i % 4]), x, 0.55, z), mesh(ball(0.08), basic(0xffb400), x, 0.6, z + 0.12));
  }

  // swing in the playground corner
  const swing = new THREE.Group(), bar = lambert(0xff6b6b);
  for (const s of [-1, 1]) for (const k of [-1, 1]) { const p = mesh(tube(0.11, 4.4), bar, s * 2, 2.1, k * 0.7); p.rotation.x = -k * 0.32; swing.add(p); }
  const top = mesh(tube(0.11, 4.4), bar, 0, 4.15, 0); top.rotation.z = Math.PI / 2; swing.add(top);
  for (const s of [-1, 1]) swing.add(mesh(tube(0.03, 3), lambert(0x8f9aab), s * 0.55, 2.65, 0));
  swing.add(mesh(box(1.4, 0.12, 0.6), lambert(0x4aa3ff), 0, 1.15, 0));
  swing.position.set(9, 0, -6.5); swing.rotation.y = -0.35; g.add(swing);

  // things the story moves around
  const bench = new THREE.Group();
  bench.add(mesh(box(2.4, 0.18, 0.66), lambert(0xffffff, { map: TEX.wood(2, 1) }), 0, 0.24, 0.02));
  for (const sx of [-1, 1]) bench.add(mesh(box(0.2, 0.16, 0.5), lambert(COLORS.woodDark), sx * 0.9, 0.08, 0.02));
  const table = new THREE.Group();
  table.add(mesh(tube(0.95, 0.14), lambert(0xffffff, { map: TEX.wood(1, 1) }), 0, 1.45, 0), mesh(tube(0.12, 1.4), lambert(COLORS.woodDark), 0, 0.7, 0), mesh(tube(0.5, 0.1), lambert(COLORS.woodDark), 0, 0.05, 0));
  const crates = [[0, 0.55, 0], [1.15, 0.55, 0.1], [0.55, 1.65, 0]].map(([x, y, z], i) => { const c = mesh(box(1.1, 1.1, 1.1), lambert([0xffc46b, 0xff9d5c, 0xffd98a][i], { map: TEX.wood(1, 1) })); c.userData.home = [x, y, z]; return c; });
  const greenBox = makeGreenBox(), tap = makeTap(), benny = makeBenny();
  g.add(bench, table, ...crates, greenBox, tap, benny);
  return { group: g, bench, table, crates, greenBox, tap, benny };
}
