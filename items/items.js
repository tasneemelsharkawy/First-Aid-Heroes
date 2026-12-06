// Clickable first-aid items and silly "wrong" items, all made from Three.js primitives.
import * as THREE from 'three';
import { lambert, phong, standard, basic, mesh } from '../materials/materials.js';
import { COLORS } from '../materials/palette.js';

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
  fingers() {
    // a friendly "pinch" hand
    const g = new G.Group();
    const skin = lambert(COLORS.skin[1]);
    g.add(mesh(new G.SphereGeometry(0.5, 16, 12), skin, 0, 0.55, 0));
    const a = mesh(new G.CapsuleGeometry(0.14, 0.55, 4, 10), skin, -0.18, 1.1, 0.1);
    a.rotation.z = -0.35;
    const b = mesh(new G.CapsuleGeometry(0.14, 0.55, 4, 10), skin, 0.18, 1.1, 0.1);
    b.rotation.z = 0.35;
    g.add(a, b);
    return g;
  },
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
