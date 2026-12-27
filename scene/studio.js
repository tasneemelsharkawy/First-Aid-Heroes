// The Learning Room: a cozy stage where the hero acts out each first-aid lesson up close.
import * as THREE from 'three';
import { COLORS } from '../materials/palette.js';
import { lambert, phong, basic, mesh } from '../materials/materials.js';
import { TEX } from '../textures/textures.js';
import { tr, lang, onLang } from '../i18n/lang.js';

export const STUDIO_POS = new THREE.Vector3(0, 0, -40);

function chalkboard() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 420;
  const x = c.getContext('2d');
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const draw = () => {
  x.fillStyle = '#2f6b5a'; x.fillRect(0, 0, c.width, c.height);
  x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = 8; x.setLineDash([22, 12]); x.strokeRect(24, 24, c.width - 48, c.height - 48);
  x.setLineDash([]);
  x.fillStyle = '#fff'; x.font = `700 ${lang.ar ? 84 : 104}px "Fredoka","Baloo Bhaijaan 2","Trebuchet MS",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(tr('Learn First Aid'), c.width / 2 + 90, c.height / 2 + 6, 760);
  x.fillStyle = '#7ef0a8'; // green cross
  x.fillRect(95, 165, 120, 40); x.fillRect(135, 125, 40, 120);
  t.needsUpdate = true;
  };
  onLang(() => { draw(); if (lang.ar) document.fonts.load('700 84px "Baloo Bhaijaan 2"', 'ا').then(draw, () => {}); }); // again when the Arabic letters are ready
  return t;
}

export function createStudio(scene) {
  const g = new THREE.Group();
  g.position.copy(STUDIO_POS);
  // round stage + soft carpet
  g.add(mesh(new THREE.CylinderGeometry(12, 12.6, 0.8, 48), lambert(0x6fe0d2), 0, 0.2, 0));
  g.add(mesh(new THREE.CylinderGeometry(11.2, 11.2, 0.2, 48), lambert(0xfff1c9), 0, 0.65, 0));
  g.add(mesh(new THREE.CylinderGeometry(7.5, 7.5, 0.06, 40), lambert(0xffb3c7), 0, 0.78, 0.5));
  // wall with chalkboard
  g.add(mesh(new THREE.BoxGeometry(24, 9, 0.5), lambert(0xfff4e0), 0, 5, -9.5));
  const board = new THREE.Mesh(new THREE.PlaneGeometry(12, 4.9), basic(0xffffff, { map: chalkboard() }));
  board.position.set(0, 6.2, -9.2);
  g.add(board);
  g.add(mesh(new THREE.BoxGeometry(12.5, 0.3, 0.3), lambert(COLORS.woodDark), 0, 3.6, -9.1));
  // shelf with toy jars, plants
  g.add(mesh(new THREE.BoxGeometry(5, 0.25, 0.9), lambert(0xffffff, { map: TEX.wood(1, 1) }), -8, 4.4, -8.8));
  [0xff7aa8, 0xffd23f, 0x7cc7ff].forEach((c, i) => g.add(mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.9, 12), phong(c), -9.3 + i * 1.3, 5, -8.8)));
  for (const x of [-10, 10]) {
    g.add(mesh(new THREE.CylinderGeometry(0.7, 0.55, 1.1, 14), lambert(0xff9d5c), x, 1.3, -7));
    g.add(mesh(new THREE.SphereGeometry(1.1, 14, 10), lambert(COLORS.leaves[0]), x, 2.5, -7));
  }
  // a little table + stool used by some lessons
  const stool = new THREE.Group();
  stool.add(mesh(new THREE.BoxGeometry(1.9, 0.2, 0.66), lambert(0xffffff, { map: TEX.wood(1, 1) }), 0, 0.27, -0.04));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) stool.add(mesh(new THREE.BoxGeometry(0.16, 0.26, 0.16), lambert(COLORS.woodDark), sx * 0.8, 0.13, sz * 0.2 - 0.04));
  stool.visible = false;
  g.add(stool);
  scene.add(g);
  const A = (x, z) => new THREE.Vector3(x, 0.78, z);
  return {
    group: g, pos: STUDIO_POS, stool,
    anchors: { patient: A(-2.4, 0), hero: A(2.2, 0.4), grown: A(8.5, -1), friend: A(-8.5, 1.5) },
  };
}
