// Clickable first-aid items and silly "wrong" items, all made from Three.js primitives.
import * as THREE from 'three';
import { lambert, phong, standard, basic, mesh } from '../materials/materials.js';
import { COLORS } from '../materials/palette.js';
import { makeHand, poseHand } from '../characters/characters.js';

const G = THREE;

/** Draws a small canvas texture (used for number keys and pose cards). */
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function numberKey(text, color) {
  const g = new G.Group();
  const base = mesh(new G.CylinderGeometry(0.85, 0.95, 0.4, 32), phong(color));
  base.rotation.x = Math.PI / 2;
  g.add(base);
  const face = new G.Mesh(
    new G.CircleGeometry(0.7, 32),
    basic(0xffffff, {
      map: canvasTex(128, 128, (x, w, h) => {
        x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
        x.fillStyle = '#3a3358'; x.font = '900 58px "Fredoka", "Trebuchet MS", sans-serif';
        x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, w / 2, h / 2 + 4);
      }),
    })
  );
  face.position.z = 0.21;
  g.add(face);
  return g;
}

function poseCard(lean) {
  const g = new G.Group();
  g.add(mesh(new G.BoxGeometry(2, 2.5, 0.12), lambert(0xffffff), 0, 0, 0));
  const art = new G.Mesh(
    new G.PlaneGeometry(1.8, 2.3),
    basic(0xffffff, {
      map: canvasTex(180, 230, (x, w, h) => {
        x.fillStyle = lean > 0 ? '#d9f7e4' : '#ffe1e1'; x.fillRect(0, 0, w, h);
        x.save(); x.translate(w / 2, h * 0.85);
        x.rotate(lean * 0.55);
        x.lineCap = 'round'; x.strokeStyle = '#3a3358'; x.lineWidth = 12;
        x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -85); x.stroke();      // body
        x.fillStyle = '#ffd7b5'; x.beginPath(); x.arc(0, -112, 28, 0, 7); x.fill(); x.stroke(); // head
        x.restore();
        x.strokeStyle = lean > 0 ? '#2fbf71' : '#ff6b6b'; x.lineWidth = 10;
        x.beginPath(); x.moveTo(w * 0.2, 40); x.lineTo(w * 0.8, 40); x.stroke();
        x.fillStyle = x.strokeStyle; x.beginPath();
        x.moveTo(lean > 0 ? w * 0.86 : w * 0.14, 40);
        x.lineTo(lean > 0 ? w * 0.7 : w * 0.3, 20); x.lineTo(lean > 0 ? w * 0.7 : w * 0.3, 60); x.fill();
      }),
    })
  );
  art.position.z = 0.07;
  g.add(art);
  return g;
}

/** A real hand, the same as the kids have, only bigger. */
function handItem(pose) {
  const g = new THREE.Group(), turn = new THREE.Group(), hand = makeHand(lambert(COLORS.skin[1]), 1);
  poseHand(hand, 1, pose);
  hand.add(mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.12, 16), lambert(COLORS.skin[1]), 0, 0.03, 0));
  hand.add(mesh(new THREE.CylinderGeometry(0.078, 0.085, 0.1, 18), lambert(COLORS.shirts[0]), 0, 0.12, 0));
  hand.scale.setScalar(4.6); hand.rotation.set(0, 1.15, 0); turn.add(hand);
  turn.rotation.z = Math.PI - 0.35; turn.position.set(0, 0.75, 0); g.add(turn);
  return g;
}

function heartShape() { const s = new G.Shape(); s.moveTo(0, -0.7); s.bezierCurveTo(-1.3, 0.1, -0.75, 0.95, 0, 0.35); s.bezierCurveTo(0.75, 0.95, 1.3, 0.1, 0, -0.7); return s; }

const BUILDERS = {
  soap() {
    const g = new G.Group();
    g.add(mesh(new G.BoxGeometry(1.3, 0.55, 0.85), phong(0xc9a8ff), 0, 0.3, 0));
    for (let i = 0; i < 4; i++) {
      const b = new G.Mesh(new G.SphereGeometry(0.16 + i * 0.03, 12, 10), basic(0xffffff, { transparent: true, opacity: 0.75 }));
      b.position.set(-0.4 + i * 0.3, 0.85 + (i % 2) * 0.25, 0.1);
      g.add(b);
    }
    return g;
  },
  cloth() {
    const g = new G.Group();
    g.add(mesh(new G.BoxGeometry(1.5, 0.14, 1.25), lambert(0x6fe0d2), 0, 0.2, 0));
    for (const z of [-0.4, 0, 0.4]) g.add(mesh(new G.BoxGeometry(1.5, 0.16, 0.08), lambert(0xffffff), 0, 0.2, z));
    return g;
  },
  sock() {
    const g = new G.Group();
    g.add(mesh(new G.CylinderGeometry(0.28, 0.32, 1, 16), lambert(0xff9ad1), 0, 0.7, 0));
    g.add(mesh(new G.CylinderGeometry(0.31, 0.31, 0.2, 16), lambert(0xffffff), 0, 0.95, 0));
    const foot = mesh(new G.SphereGeometry(0.38, 16, 12), lambert(0xff9ad1), 0, 0.3, 0.2);
    foot.scale.set(1, 0.8, 1.4);
    g.add(foot);
    return g;
  },
  leaf() {
    const g = new G.Group();
    const l = mesh(new G.SphereGeometry(0.8, 20, 10), lambert(0x6bcf6b), 0, 0.25, 0);
    l.scale.set(1, 0.15, 0.6);
    l.rotation.y = 0.5;
    g.add(l);
    const vein = mesh(new G.BoxGeometry(1.3, 0.05, 0.06), lambert(0x3fa05a), 0, 0.34, 0);
    vein.rotation.y = 0.5;
    g.add(vein);
    return g;
  },
  ball() {
    const g = new G.Group();
    g.add(mesh(new G.SphereGeometry(0.62, 24, 18), phong(0xff7aa8), 0, 0.7, 0));
    g.add(mesh(new G.TorusGeometry(0.62, 0.07, 8, 28), phong(0xffffff), 0, 0.7, 0));
    g.add(mesh(new G.TorusGeometry(0.62, 0.07, 8, 28), phong(0x5aa9ff), 0, 0.7, 0).rotateY(Math.PI / 2));
    return g;
  },
  puddle() {
    const g = new G.Group();
    g.add(mesh(new G.CylinderGeometry(0.9, 0.9, 0.12, 24), phong(0x9b7653), 0, 0.15, 0));
    g.add(mesh(new G.SphereGeometry(0.22, 12, 10), phong(0x9b7653), 0.3, 0.3, 0.2));
    return g;
  },
  tap() {
    const g = new G.Group();
    g.add(mesh(new G.BoxGeometry(1.7, 0.6, 1.2), phong(0xffffff), 0, 0.3, 0));
    g.add(mesh(new G.BoxGeometry(1.35, 0.14, 0.85), phong(0x9fdcff), 0, 0.62, 0.05));
    g.add(mesh(new G.CylinderGeometry(0.12, 0.12, 1.1, 12), phong(0xc7d0dc), 0, 1.1, -0.35));
    const spout = mesh(new G.CylinderGeometry(0.1, 0.1, 0.7, 12), phong(0xc7d0dc), 0, 1.62, -0.05);
    spout.rotation.x = Math.PI / 2;
    g.add(spout);
    g.add(mesh(new G.SphereGeometry(0.18, 12, 10), phong(0x4aa8ff), 0.3, 1.5, -0.35));
    const out = new G.Object3D();
    out.position.set(0, 1.55, 0.25); // where the water leaves the tap
    g.add(out);
    g.userData.spout = out;
    return g;
  },
  bandage() {
    const g = new G.Group();
    g.add(mesh(new G.BoxGeometry(1.9, 0.22, 0.7), phong(0xffc79a), 0, 0.2, 0));
    g.add(mesh(new G.BoxGeometry(0.7, 0.25, 0.55), phong(0xfff1e0), 0, 0.22, 0));
    for (const x of [-0.75, -0.55, 0.55, 0.75]) g.add(mesh(new G.SphereGeometry(0.05, 8, 8), basic(0xe59a6a), x, 0.32, 0));
    return g;
  },
  ice() {
    const g = new G.Group();
    const m = phong(0xbfeaff, { transparent: true, opacity: 0.85 });
    g.add(mesh(new G.BoxGeometry(0.8, 0.8, 0.8), m, -0.3, 0.45, 0).rotateY(0.4));
    g.add(mesh(new G.BoxGeometry(0.6, 0.6, 0.6), m, 0.45, 0.35, 0.1).rotateY(-0.3));
    return g;
  },
  /* First-Aid Kit items for the Kit Hunt maze (matches the reference) */
  coldpack() { // Instant cold pack: a soft blue pouch
    const g = new G.Group();
    const m = phong(0x9ed6ff);
    const pack = mesh(new G.BoxGeometry(1.2, 0.35, 0.9), m, 0, 0.25, 0);
    g.add(pack);
    // snowflake on top
    g.add(mesh(new G.BoxGeometry(0.4, 0.04, 0.08), basic(0xffffff), 0, 0.44, 0));
    g.add(mesh(new G.BoxGeometry(0.08, 0.04, 0.4), basic(0xffffff), 0, 0.44, 0));
    g.add(mesh(new G.BoxGeometry(0.35, 0.04, 0.08), basic(0xffffff), 0, 0.44, 0).rotateY(Math.PI / 4));
    g.add(mesh(new G.BoxGeometry(0.35, 0.04, 0.08), basic(0xffffff), 0, 0.44, 0).rotateY(-Math.PI / 4));
    return g;
  },
  thermometer() { // Digital thermometer: slim white stick + colored tip + screen
    const g = new G.Group();
    const stick = mesh(new G.CylinderGeometry(0.1, 0.1, 1.5, 14), phong(0xffffff), 0, 0.8, 0);
    stick.rotation.z = Math.PI / 2;
    g.add(stick);
    g.add(mesh(new G.SphereGeometry(0.11, 12, 10), phong(0xff4b6e), -0.7, 0.8, 0)); // red tip
    g.add(mesh(new G.BoxGeometry(0.4, 0.22, 0.08), phong(0x333344), 0.35, 0.8, 0.11)); // digital screen
    g.add(mesh(new G.BoxGeometry(0.34, 0.14, 0.02), basic(0x66ffaa), 0.35, 0.8, 0.16));
    return g;
  },
  wipes() { // Antiseptic wipes packet: a small square foil pouch
    const g = new G.Group();
    const pouch = mesh(new G.BoxGeometry(1.0, 0.18, 0.8), phong(0xf2f0e8), 0, 0.3, 0);
    g.add(pouch);
    // green cross label
    g.add(mesh(new G.BoxGeometry(0.28, 0.02, 0.06), basic(0x3ed07a), 0, 0.4, 0));
    g.add(mesh(new G.BoxGeometry(0.06, 0.02, 0.28), basic(0x3ed07a), 0, 0.4, 0));
    // foil tear strip
    g.add(mesh(new G.BoxGeometry(1.0, 0.03, 0.08), basic(0xd8d3ea), 0, 0.4, -0.37));
    return g;
  },
  blanket() { // Emergency (foil) blanket: a folded silver square
    const g = new G.Group();
    g.add(mesh(new G.BoxGeometry(1.1, 0.25, 0.85), phong(0xd8d6e0), 0, 0.25, 0));
    for (let i = 0; i < 4; i++) {
      g.add(mesh(new G.BoxGeometry(1.1, 0.04, 0.02), basic(0xbcbdcc), 0, 0.38, -0.3 + i * 0.2));
    }
    g.add(mesh(new G.BoxGeometry(0.22, 0.02, 0.05), basic(0xff4b6e), -0.35, 0.39, 0.38));
    g.add(mesh(new G.BoxGeometry(0.05, 0.02, 0.22), basic(0xff4b6e), -0.35, 0.39, 0.38));
    return g;
  },
  gauze() { // Gauze roll: white cylinder on its side with a slight end-cap
    const g = new G.Group();
    const roll = mesh(new G.CylinderGeometry(0.42, 0.42, 0.9, 20), phong(0xfafafa), 0, 0.5, 0);
    roll.rotation.z = Math.PI / 2;
    g.add(roll);
    // visible paper core
    g.add(mesh(new G.CylinderGeometry(0.1, 0.1, 0.92, 12), lambert(0xf5ead0), 0, 0.5, 0).rotateZ(Math.PI / 2));
    // starting flap
    g.add(mesh(new G.BoxGeometry(0.8, 0.02, 0.3), phong(0xffffff), 0, 0.5, 0.45));
    return g;
  },
  tape() { // Adhesive tape: a smaller flesh/white roll
    const g = new G.Group();
    const roll = mesh(new G.CylinderGeometry(0.35, 0.35, 0.3, 20), phong(0xffe8d0), 0, 0.4, 0);
    roll.rotation.z = Math.PI / 2;
    g.add(roll);
    // cardboard rim colour
    g.add(mesh(new G.CylinderGeometry(0.36, 0.36, 0.06, 20), lambert(0xd9a066), 0, 0.4, 0).rotateZ(Math.PI / 2));
    g.add(mesh(new G.CylinderGeometry(0.15, 0.15, 0.32, 14), lambert(0xd9a066), 0, 0.4, 0).rotateZ(Math.PI / 2));
    return g;
  },
  manual() { // First aid manual: small white book with a green cross on the cover
    const g = new G.Group();
    g.add(mesh(new G.BoxGeometry(0.9, 0.18, 1.1), phong(0xffffff), 0, 0.3, 0));
    g.add(mesh(new G.BoxGeometry(0.9, 0.04, 1.1), phong(0xeeeeee), 0, 0.4, 0));
    g.add(mesh(new G.BoxGeometry(0.02, 0.2, 1.1), phong(0x2d9f52), -0.45, 0.3, 0));
    g.add(mesh(new G.BoxGeometry(0.4, 0.02, 0.08), basic(0x3ed07a), 0, 0.42, 0));
    g.add(mesh(new G.BoxGeometry(0.08, 0.02, 0.4), basic(0x3ed07a), 0, 0.42, 0));
    return g;
  },
  elastic() { // Elastic (compression) bandage: pink/salmon stretchy roll with a silver clip
    const g = new G.Group();
    const roll = mesh(new G.CylinderGeometry(0.4, 0.4, 0.85, 20), phong(0xf2a3a3), 0, 0.45, 0);
    roll.rotation.z = Math.PI / 2;
    g.add(roll);
    g.add(mesh(new G.CylinderGeometry(0.12, 0.12, 0.88, 12), lambert(0xd98585), 0, 0.45, 0).rotateZ(Math.PI / 2));
    // starting flap tucked in
    g.add(mesh(new G.BoxGeometry(0.7, 0.03, 0.26), phong(0xf2a3a3), 0, 0.45, 0.42));
    // silver metal clip on the outside
    g.add(mesh(new G.BoxGeometry(0.2, 0.03, 0.12), phong(0xc7d0dc), 0.1, 0.84, 0));
    return g;
  },
  triangle() { // Triangular bandage: a tan folded triangular cloth
    const g = new G.Group();
    // body (folded) - a thick triangular prism
    const shape = new G.Shape();
    shape.moveTo(-0.55, -0.25); shape.lineTo(0.55, -0.25); shape.lineTo(0, 0.55); shape.lineTo(-0.55, -0.25);
    const prism = new G.Mesh(new G.ExtrudeGeometry(shape, { depth: 0.18, bevelEnabled: false }), phong(0xe8c597));
    prism.rotation.x = -Math.PI / 2;
    prism.position.y = 0.09;
    g.add(prism);
    // seam stitching line
    g.add(mesh(new G.BoxGeometry(0.9, 0.02, 0.03), basic(0xb89262), 0, 0.3, 0));
    return g;
  },
  contactcard() { // Emergency contact info card: a white card with lines of "writing"
    const g = new G.Group();
    g.add(mesh(new G.BoxGeometry(1.1, 0.06, 0.7), phong(0xffffff), 0, 0.3, 0));
    g.add(mesh(new G.BoxGeometry(1.1, 0.02, 0.08), basic(0xff4b6e), 0, 0.34, 0.26)); // red header bar
    // lines of "text"
    for (let i = 0; i < 3; i++) {
      g.add(mesh(new G.BoxGeometry(0.8, 0.02, 0.04), basic(0x8aa0b8), -0.1, 0.34, 0.08 - i * 0.12));
    }
    // small phone icon (stylized as a square)
    g.add(mesh(new G.BoxGeometry(0.12, 0.02, 0.18), basic(0x3ed07a), 0.4, 0.34, 0.1));
    return g;
  },
  gloves() { // a pair of clean blue gloves
    const g = new G.Group(), blue = phong(0x6fb7ff);
    for (const s of [-1, 1]) {
      const one = new G.Group();
      const palm = mesh(new G.SphereGeometry(0.3, 14, 12), blue, 0, 0.55, 0); palm.scale.set(1, 1.1, 0.45); one.add(palm);
      for (let i = 0; i < 4; i++) one.add(mesh(new G.CapsuleGeometry(0.065, 0.28, 4, 8), blue, -0.2 + i * 0.133, 0.98 - Math.abs(i - 1.5) * 0.04, 0));
      const thumb = mesh(new G.CapsuleGeometry(0.07, 0.22, 4, 8), blue, s * 0.34, 0.66, 0); thumb.rotation.z = -s * 0.7; one.add(thumb);
      one.add(mesh(new G.CylinderGeometry(0.2, 0.25, 0.2, 16), phong(0x4a9be8), 0, 0.2, 0));
      one.position.set(s * 0.36, 0, s * 0.1); one.rotation.z = -s * 0.15; g.add(one);
    }
    return g;
  },
  scissors() { // round-tipped scissors, open
    const g = new G.Group();
    for (const s of [-1, 1]) {
      const half = new G.Group();
      half.add(mesh(new G.CapsuleGeometry(0.075, 0.6, 4, 8), phong(0xc7d0dc), 0, 0.42, s * 0.03));
      half.add(mesh(new G.TorusGeometry(0.2, 0.065, 10, 20), phong(0xff6b6b), 0, -0.42, s * 0.03));
      half.add(mesh(new G.CapsuleGeometry(0.06, 0.12, 4, 8), phong(0xff6b6b), 0, -0.13, s * 0.03));
      half.position.y = 0.72; half.rotation.z = s * 0.38; g.add(half);
    }
    g.add(mesh(new G.SphereGeometry(0.07, 10, 8), phong(0x8a94a8), 0, 0.72, 0.09));
    return g;
  },
  tweezers() { // two thin metal arms that meet at the top
    const g = new G.Group(), metal = phong(0xb9c4d2);
    for (const s of [-1, 1]) { const a = mesh(new G.BoxGeometry(0.09, 1.2, 0.16), metal, s * 0.12, 0.65, 0); a.rotation.z = s * 0.17; g.add(a); }
    g.add(mesh(new G.SphereGeometry(0.12, 12, 10), phong(0x3ed07a), 0, 1.25, 0));
    return g;
  },
  cprmask() { // CPR face mask: a clear cushion with a round valve on top
    const g = new G.Group();
    const cushion = mesh(new G.TorusGeometry(0.42, 0.12, 12, 28), phong(0x8fd8ff), 0, 0.2, 0); cushion.rotation.x = Math.PI / 2; cushion.scale.set(1, 1.2, 1); g.add(cushion);
    const dome = mesh(new G.SphereGeometry(0.42, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), phong(0xd8f3ff, { transparent: true, opacity: 0.7 }), 0, 0.22, 0); dome.scale.set(1, 0.9, 1.2); g.add(dome);
    g.add(mesh(new G.CylinderGeometry(0.13, 0.16, 0.3, 16), phong(0x3ed07a), 0, 0.72, 0));
    return g;
  },
  cup() { // a glass of water
    const g = new G.Group();
    g.add(mesh(new G.CylinderGeometry(0.42, 0.34, 1.1, 20), phong(0xdff4ff, { transparent: true, opacity: 0.45 }), 0, 0.6, 0));
    g.add(mesh(new G.CylinderGeometry(0.37, 0.31, 0.75, 20), phong(0x6ec6ff, { transparent: true, opacity: 0.85 }), 0, 0.46, 0));
    return g;
  },
  heart() {
    const s = heartShape();
    const g = new G.Group(), h = mesh(new G.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.1, bevelSegments: 4 }), phong(0xff4b6e), 0, 0.85, -0.15);
    g.add(h); return g;
  },
  bankcard() { // a stiff plastic card, standing up
    const g = new G.Group();
    g.add(mesh(new G.BoxGeometry(1.5, 0.95, 0.06), phong(0x5a7dff), 0, 0.6, 0));
    g.add(mesh(new G.BoxGeometry(1.5, 0.18, 0.07), basic(0x2b2f52), 0, 0.88, 0));
    g.add(mesh(new G.BoxGeometry(0.28, 0.2, 0.08), phong(0xffd23f), -0.45, 0.5, 0));
    return g;
  },
  cushion() {
    const g = new G.Group();
    const c = mesh(new G.SphereGeometry(0.8, 24, 16), lambert(0xb48cff), 0, 0.35, 0); c.scale.set(1.15, 0.42, 0.85); g.add(c);
    for (const x of [-0.75, 0.75]) for (const z of [-0.5, 0.5]) g.add(mesh(new G.SphereGeometry(0.1, 10, 8), lambert(0xffd23f), x, 0.35, z));
    return g;
  },
  aed() { // defibrillator: a box that talks
    const g = new G.Group();
    g.add(mesh(new G.BoxGeometry(1.5, 1.15, 0.5), phong(0xffd23f), 0, 0.6, 0));
    g.add(mesh(new G.BoxGeometry(1.2, 0.8, 0.06), phong(0x2f9e5a), 0, 0.6, 0.26));
    g.add(mesh(new G.ExtrudeGeometry(heartShape(), { depth: 0.05, bevelEnabled: false }), basic(0xffffff), 0, 0.6, 0.29)).children.at(-1).scale.set(0.42, 0.42, 1);
    const bolt = mesh(new G.BoxGeometry(0.09, 0.4, 0.04), basic(0xff4b5c), 0, 0.6, 0.36); bolt.rotation.z = -0.35; g.add(bolt);
    g.add(mesh(new G.TorusGeometry(0.28, 0.06, 8, 16, Math.PI), lambert(0x333344), 0, 1.17, 0));
    return g;
  },
  backslap() { // an open hand with speed lines
    const g = new G.Group(), skin = lambert(COLORS.skin[1]);
    const palm = mesh(new G.SphereGeometry(0.42, 18, 14), skin, 0, 0.5, 0); palm.scale.z = 0.4; g.add(palm);
    [-0.3, -0.1, 0.1, 0.3].forEach((x, i) => { const f = mesh(new G.CapsuleGeometry(0.09, 0.42, 4, 10), skin, x, 1.02 + (i === 1 || i === 2 ? 0.08 : 0), 0); f.rotation.z = -x * 0.5; g.add(f); });
    const t = mesh(new G.CapsuleGeometry(0.1, 0.32, 4, 10), skin, 0.5, 0.6, 0); t.rotation.z = -0.9; g.add(t);
    for (const y of [0.35, 0.65, 0.95]) g.add(mesh(new G.BoxGeometry(0.35, 0.06, 0.06), basic(0xff6b6b), -0.8, y, 0));
    return g;
  },
  umbrella() { // a big sunshade
    const g = new G.Group();
    g.add(mesh(new G.CylinderGeometry(0.05, 0.05, 4.2, 10), lambert(0xffffff), 0, 2.1, 0));
    for (let i = 0; i < 8; i++) g.add(mesh(new G.ConeGeometry(2.1, 0.8, 3, 1, false, i * Math.PI / 4, Math.PI / 4), lambert(i % 2 ? 0xffffff : 0xff6b8a, { side: G.DoubleSide }), 0, 4.2, 0));
    return g;
  },
  fan() { // a paper hand fan
    const g = new G.Group();
    const f = mesh(new G.CylinderGeometry(0.85, 0.85, 0.05, 24, 1, false, Math.PI * 0.62, Math.PI * 0.76), lambert(0x6fe0d2, { side: G.DoubleSide }), 0, 0.35, 0); f.rotation.x = Math.PI / 2; g.add(f);
    g.add(mesh(new G.CylinderGeometry(0.06, 0.06, 0.6, 10), lambert(0x8a6a4a), 0, 0.1, 0));
    return g;
  },
  bee() {
    const g = new G.Group();
    for (const [z, c] of [[-0.2, 0x3a3358], [0, 0xffc82e], [0.2, 0x3a3358]]) { const b = mesh(new G.SphereGeometry(0.26, 14, 10), lambert(c), 0, 0, z); b.scale.z = 0.55; g.add(b); }
    g.add(mesh(new G.SphereGeometry(0.2, 14, 10), lambert(0xffc82e), 0, 0, 0.38));
    g.userData.wings = [-1, 1].map((s) => { const w = mesh(new G.SphereGeometry(0.2, 12, 8), basic(0xffffff, { transparent: true, opacity: 0.7 }), s * 0.22, 0.24, 0); w.scale.set(1.2, 0.15, 0.7); g.add(w); return w; });
    return g;
  },
  butter() {
    const g = new G.Group();
    g.add(mesh(new G.BoxGeometry(1.2, 0.5, 0.75), lambert(0xffe45e), 0, 0.3, 0));
    g.add(mesh(new G.BoxGeometry(0.4, 0.1, 0.5), lambert(0xfff3a8), 0.2, 0.58, 0));
    return g;
  },
  tissue() {
    const g = new G.Group();
    g.add(mesh(new G.BoxGeometry(1.1, 0.55, 0.65), lambert(0xa5e3ff), 0, 0.3, 0));
    const puff = mesh(new G.SphereGeometry(0.35, 12, 10), lambert(0xffffff), 0, 0.85, 0);
    puff.scale.set(1, 0.8, 0.8);
    g.add(puff);
    return g;
  },
  fingers: () => handItem('pinch'),   // the tips of the thumb and the first finger meet
  onefinger: () => handItem('point'),
  bucket() {
    const g = new G.Group();
    g.add(mesh(new G.CylinderGeometry(0.85, 0.65, 1.2, 24), phong(0xff9d5c), 0, 0.65, 0));
    g.add(mesh(new G.CylinderGeometry(0.75, 0.75, 0.05, 24), phong(0x6ec6ff, { transparent: true, opacity: 0.9 }), 0, 1.15, 0));
    g.add(mesh(new G.TorusGeometry(0.8, 0.05, 8, 20, Math.PI), lambert(0x8a6a4a), 0, 1.25, 0));
    return g;
  },
  kettle() {
    const g = new G.Group();
    g.add(mesh(new G.SphereGeometry(0.8, 20, 14), phong(0xff7aa8), 0, 0.8, 0));
    g.add(mesh(new G.CylinderGeometry(0.25, 0.4, 0.5, 12), phong(0xff7aa8), 0, 1.6, 0));
    g.add(mesh(new G.TorusGeometry(0.5, 0.08, 8, 14, Math.PI), lambert(0x333344), 0, 1.7, 0));
    const steam = [];
    for (let i = 0; i < 5; i++) { const sm = new G.Mesh(new G.SphereGeometry(0.25, 10, 8), basic(0xffffff, { transparent: true })); g.add(sm); steam.push(sm); }
    g.userData.tick = (t) => steam.forEach((sm, i) => { const k = (t * 0.5 + i / 5) % 1; sm.position.set(Math.sin(k * 6 + i) * 0.3, 2 + k * 2.2, 0); sm.material.opacity = 0.7 * (1 - k); sm.scale.setScalar(0.6 + k); });
    return g;
  },
  roll() {
    const g = new G.Group();
    const r = mesh(new G.CylinderGeometry(0.4, 0.4, 0.8, 20), lambert(0xffffff), 0, 0.5, 0);
    r.rotation.z = Math.PI / 2; g.add(r);
    g.add(mesh(new G.CylinderGeometry(0.41, 0.41, 0.12, 20), lambert(0xff7aa8), 0, 0.5, 0).rotateZ(Math.PI / 2));
    return g;
  },
  candy() {
    const g = new G.Group();
    g.add(mesh(new G.SphereGeometry(0.3, 12, 10), lambert(0xff5a9e), 0, 0.35, 0));
    return g;
  },
  cardFwd: () => poseCard(1),
  cardBack: () => poseCard(-1),
  key123: () => numberKey('123', 0x4ecb8f),
  key122: () => numberKey('122', 0x5aa9ff),
  key999: () => numberKey('999', 0xff9d5c),
  speech() {
    const g = new G.Group();
    const b = mesh(new G.SphereGeometry(0.85, 24, 16), phong(0xffffff), 0, 0.85, 0);
    b.scale.set(1.3, 0.9, 0.5);
    g.add(b);
    const tail = mesh(new G.ConeGeometry(0.25, 0.5, 4), phong(0xffffff), -0.5, 0.1, 0);
    tail.rotation.z = Math.PI;
    g.add(tail);
    for (let i = -1; i <= 1; i++) g.add(mesh(new G.SphereGeometry(0.13, 10, 10), lambert(0x5aa9ff), i * 0.4, 0.85, 0.28));
    return g;
  },
  hangup() {
    const g = new G.Group();
    g.add(mesh(new G.BoxGeometry(1.6, 0.35, 0.6), phong(0xff6b6b), 0, 0.3, 0));
    for (const s of [-1, 1]) g.add(mesh(new G.SphereGeometry(0.3, 12, 10), phong(0xff6b6b), s * 0.75, 0.45, 0));
    return g;
  },
  cling() {
    const g = new G.Group();
    const roll = mesh(new G.CylinderGeometry(0.4, 0.4, 1.5, 24), phong(0xd8f1ff, { transparent: true, opacity: 0.85 }), 0, 0.55, 0);
    roll.rotation.z = Math.PI / 2;
    g.add(roll);
    const core = mesh(new G.CylinderGeometry(0.16, 0.16, 1.6, 12), lambert(0xd9a066), 0, 0.55, 0);
    core.rotation.z = Math.PI / 2;
    g.add(core);
    return g;
  },
  doctor() {
    const g = new G.Group();
    g.add(mesh(new G.BoxGeometry(1.5, 1, 0.8), lambert(0xffffff), 0, 0.55, 0));
    g.add(mesh(new G.BoxGeometry(0.7, 0.2, 0.1), basic(COLORS.green), 0, 0.6, 0.42));
    g.add(mesh(new G.BoxGeometry(0.2, 0.7, 0.1), basic(COLORS.green), 0, 0.6, 0.42));
    const h = mesh(new G.TorusGeometry(0.3, 0.06, 8, 16, Math.PI), lambert(0x8a6a4a), 0, 1.05, 0);
    g.add(h);
    return g;
  },
  clock() {
    const g = new G.Group();
    const rim = mesh(new G.TorusGeometry(0.85, 0.14, 12, 32), phong(0xff9d5c), 0, 0.95, 0);
    g.add(rim);
    const face = mesh(new G.CircleGeometry(0.85, 32), lambert(0xffffff), 0, 0.95, 0.02);
    g.add(face);
    const hand1 = mesh(new G.BoxGeometry(0.08, 0.55, 0.05), basic(0x3a3358), 0, 1.2, 0.08);
    const hand2 = mesh(new G.BoxGeometry(0.08, 0.38, 0.05), basic(0x3a3358), 0, 1.1, 0.1);
    const pivot1 = new G.Group(); pivot1.position.set(0, 0.95, 0); hand1.position.set(0, 0.25, 0.08); pivot1.add(hand1);
    const pivot2 = new G.Group(); pivot2.position.set(0, 0.95, 0); hand2.position.set(0, 0.17, 0.1); pivot2.add(hand2);
    g.add(pivot1, pivot2);
    // twelve beads that light up while "time passes"
    const beads = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const bead = new G.Mesh(new G.SphereGeometry(0.1, 10, 8), basic(0xd8d3ea));
      bead.position.set(Math.sin(a) * 1.15, 0.95 + Math.cos(a) * 1.15, 0.05);
      g.add(bead);
      beads.push(bead);
    }
    g.userData.pivots = [pivot1, pivot2];
    g.userData.beads = beads;
    g.userData.base = 0.0;
    return g;
  },
};

/** Builds an item and wraps it with a generous invisible hit-box for easy clicking. */
export function makeItem(kind, scale = 1) {
  const build = BUILDERS[kind];
  const g = build ? build() : BUILDERS.leaf();
  g.userData.kind = kind;
  const hit = new THREE.Mesh(
    new THREE.SphereGeometry(1.25, 12, 10),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );
  hit.position.y = 0.7;
  hit.userData.isHit = true;
  g.add(hit);
  g.scale.setScalar(scale);
  return g;
}

/** A plaster that wraps around an arm or a leg of radius r. Its middle faces +z, so add it to the limb itself. */
export function makePlaster(r = 0.15, wide = 0.12) {
  const g = new THREE.Group();
  const strip = (radius, high, angle, mat) => new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, high, 20, 1, true, -angle / 2, angle), mat);
  g.add(strip(r, wide, 2.7, lambert(0xffb98a, { side: THREE.DoubleSide })), strip(r + 0.006, wide * 0.8, 0.95, lambert(0xfff1e0, { side: THREE.DoubleSide })));
  for (const s of [-1, 1]) for (const a of [0.75, 1.0]) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 6), basic(0xd98a5a)); d.position.set(Math.sin(s * a) * r, 0, Math.cos(a) * r); g.add(d); }
  return g;
}

/** A soft striped cloth folded around an arm or a leg. The limb runs up and down through the middle; the front is +z. */
export function makeClothWrap(r = 0.15, wide = 0.3, angle = 3.9) {
  const g = new THREE.Group();
  const band = (radius, high, y, color) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, high, 28, 1, true, -angle / 2, angle), lambert(color, { side: THREE.DoubleSide })); m.position.y = y; m.castShadow = true; g.add(m); };
  band(r, wide, 0, 0x6fe0d2); band(r + 0.018, wide * 0.94, 0, 0x7ceadb);
  for (const y of [-0.3, 0, 0.3]) band(r + 0.021, wide * 0.07, y * wide, 0xffffff);
  return g;
}

/** Puts an arm sling on a kid whose right forearm is already held across the tummy. */
export function makeSling(kid) {
  const { upper, armR } = kid.userData, cloth = lambert(0xf3e6c8, { side: THREE.DoubleSide }), g = new THREE.Group();
  const at = (y) => upper.worldToLocal(armR.userData.forearm.localToWorld(new THREE.Vector3(0, y, 0)));
  upper.updateWorldMatrix(true, true);
  const elbow = at(0.02), wrist = at(-0.36), up = new THREE.Vector3(0, 1, 0);
  const rod = (a, b, r, mat, open) => { const m = mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 16, 1, !!open), mat, 0, 0, 0); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize()); g.add(m); return m; };
  rod(elbow, wrist, 0.135, cloth, true);                       // the cloth the arm rests in
  g.add(mesh(new THREE.SphereGeometry(0.135, 14, 10), cloth, elbow.x, elbow.y, elbow.z));
  rod(wrist, new THREE.Vector3(-0.2, 1.1, 0.2), 0.035, cloth); // up to the neck on both sides
  rod(elbow, new THREE.Vector3(0.24, 1.1, 0.16), 0.035, cloth);
  upper.add(g);
  return g;
}

/** A tap that stands on the ground. Its origin is on the ground under the water; the water falls from `top` into a bowl at `bowl`. */
export function makeStandTap(top, bowl = 0.3, side = 1) {
  const g = new THREE.Group(), metal = phong(0xc7d0dc), x = side * 0.62;
  g.add(mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.08, 18), metal, x, 0.04, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.065, 0.065, top + 0.12, 14), metal, x, (top + 0.12) / 2, 0));
  const across = mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.62, 14), metal, x / 2, top + 0.1, 0); across.rotation.z = Math.PI / 2; g.add(across);
  g.add(mesh(new THREE.SphereGeometry(0.075, 12, 10), metal, x, top + 0.12, 0), mesh(new THREE.CylinderGeometry(0.065, 0.05, 0.16, 14), metal, 0, top + 0.05, 0));
  g.add(mesh(new THREE.BoxGeometry(0.24, 0.06, 0.08), lambert(0x4aa8ff), x, top + 0.23, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.42, 0.3, 0.22, 24, 1, true), lambert(0xffffff, { side: THREE.DoubleSide }), 0, bowl, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.37, 0.32, 0.05, 24), phong(0x6ec6ff, { transparent: true, opacity: 0.9 }), 0, bowl, 0));
  if (bowl > 0.2) g.add(mesh(new THREE.CylinderGeometry(0.1, 0.18, bowl - 0.1, 16), lambert(0xffffff), 0, (bowl - 0.1) / 2, 0));
  const water = new THREE.Group(); water.position.y = top; water.visible = false; g.add(water);
  water.add(mesh(new THREE.CylinderGeometry(0.045, 0.055, top - bowl, 12), basic(0x6ec6ff, { transparent: true, opacity: 0.75 }), 0, -(top - bowl) / 2, 0));
  g.userData.water = water;                       // starts at the tap: scale.y from 0 to 1 lets it run
  return g;
}

/** Gentle glow when the mouse is over an item. */
export function setHover(group, on) {
  group.traverse((o) => {
    if (o.isMesh && o.material && o.material.emissive && !o.userData.isHit) {
      o.material.emissive.setHex(on ? 0x444444 : 0x000000);
    }
  });
}

/** A cheerful ambulance (used by the game and the lessons). */
export function makeAmbulance() {
  const amb = new THREE.Group();
  amb.add(mesh(new THREE.BoxGeometry(4, 1.8, 2), phong(0xffffff), 0, 1.5, 0));
  amb.add(mesh(new THREE.BoxGeometry(1.4, 1.2, 1.9), phong(0xffffff), 2.4, 1.2, 0));
  amb.add(mesh(new THREE.BoxGeometry(1.2, 0.2, 0.1), basic(COLORS.green), 0, 1.5, 1.02));
  amb.add(mesh(new THREE.BoxGeometry(0.2, 1.0, 0.1), basic(COLORS.green), 0, 1.5, 1.02));
  amb.add(mesh(new THREE.BoxGeometry(4.1, 0.25, 2.1), lambert(COLORS.green), 0, 0.7, 0));
  for (const x of [-1.3, 1.9]) for (const z of [-1, 1]) amb.add(mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.3, 14), lambert(0x333344), x, 0.45, z).rotateX(Math.PI / 2));
  const light = mesh(new THREE.SphereGeometry(0.3, 12, 10), basic(0xff4b5c), 0, 2.6, 0);
  amb.add(light);
  amb.userData.light = light;
  return amb;
}
