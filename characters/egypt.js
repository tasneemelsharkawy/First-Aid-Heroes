// The friends of the game: Bakkar, Snohy, Titi Sherry (braids), Hapy (hair over his eyes) and the teacher of the story, Fatota.
// makeKid() builds the body; this file gives it the hair, hat, face and clothes of the character.
import * as THREE from 'three';
import { lambert, basic, mesh } from '../materials/materials.js';

export const CHARACTERS = {
  bakkar: { name: 'Bakkar', emoji: '🧢', skin: 0xcf8260, top: 0xffffff, bottom: 0xffffff, hair: 0x1b1616, shoe: 0xe08a28, sole: 0xb86a18, iris: 0x3a2318, back: 0.1 },
  snohy: { name: 'Snohy', emoji: '👑', skin: 0xb0774a, bottom: 0xe6eda0, hair: 0x33200f, sandal: 0x6b4128, iris: 0x4a2f1c, bare: true },
  girl: { name: 'Titi Sherry', emoji: '🎀', skin: 0xbd8155, top: 0xd8232f, bottom: 0xd8232f, hair: 0x5a2f1c, sandal: 0xf2c84b, iris: 0x4a2f1c, girl: true },
  friend: { name: 'Hapy', emoji: '🏺', skin: 0xb98a5e, bottom: 0xdfe0da, hair: 0x5d3a22, sandal: 0xa9a498, noEyes: true, bare: true },
  fatota: { name: 'Fatota', emoji: '👨‍🏫', skin: 0xf6c9a0, top: 0xffffff, bottom: 0x5cbf38, hair: 0x100e10, shoe: 0xffcc14, sole: 0x17130f, iris: 0x15100e, back: 0.1 },
};

const two = (color) => lambert(color, { side: THREE.DoubleSide });
const YELLOW = 0xffd21f, GREEN = 0x15683a, RED = 0xd02229, WHITE = 0xffffff;

/** Big cartoon eye: white, brown ring, black middle, shine. */
export function bigEye(C, s) {
  const eye = new THREE.Group(); eye.position.set(s * 0.215, 1.73, 0.505);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.16, 24, 18), basic(WHITE)); ball.scale.set(0.95, 1.1, 0.62); eye.add(ball);
  const disc = (r, color, x, y, z) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), basic(color)); m.scale.z = 0.35; m.position.set(x, y, z); eye.add(m); };
  disc(0.088, C.iris, -s * 0.02, -0.01, 0.083); disc(0.054, 0x0d0808, -s * 0.02, -0.01, 0.1); disc(0.03, WHITE, -s * 0.02 - 0.035, 0.035, 0.114);
  return eye;
}

/** An open, laughing mouth (Snohy shows all his teeth). */
export function bigSmile(id) {
  if (!['snohy', 'girl', 'fatota'].includes(id)) return null;
  const g = new THREE.Group(), r = id === 'snohy' ? 0.17 : 0.13;
  const half = (rad, color, z) => { const m = new THREE.Mesh(new THREE.CircleGeometry(rad, 28, Math.PI, Math.PI), basic(color, { side: THREE.DoubleSide })); m.position.z = z; g.add(m); return m; };
  half(r + 0.014, 0x4a1c20, 0); half(r, id !== 'girl' ? WHITE : 0xb3202c, 0.004);
  if (id === 'snohy') { for (let i = -2; i <= 2; i++) { const l = new THREE.Mesh(new THREE.PlaneGeometry(0.006, Math.sqrt(r * r - (i * 0.055) ** 2)), basic(0xc9ccd6)); l.position.set(i * 0.055, -l.geometry.parameters.height / 2, 0.007); g.add(l); } } else if (id === 'girl') {
    const teeth = new THREE.Mesh(new THREE.PlaneGeometry(r * 1.7, 0.035), basic(WHITE)); teeth.position.set(0, -0.02, 0.007); g.add(teeth);
  }
  g.position.set(0, 1.51, 0.605); g.rotation.x = 0.16;
  return g;
}

/** The yellow and green hat of Bakkar. */
function kufi(add) {
  const cap = new THREE.Group(), R = 0.52; cap.position.set(0, 2.42, -0.1); cap.rotation.set(-0.12, 0, -0.06); cap.scale.y = 0.82;
  cap.add(mesh(new THREE.SphereGeometry(R, 36, 16, 0, Math.PI * 2, 0, Math.PI / 2), lambert(YELLOW)));
  cap.add(mesh(new THREE.SphereGeometry(R + 0.012, 36, 10, 0, Math.PI * 2, 0, Math.PI * 0.17), lambert(GREEN)));
  const pts = [], on = (a, p, r) => new THREE.Vector3(Math.sin(p) * Math.sin(a) * r, Math.cos(p) * r, Math.sin(p) * Math.cos(a) * r);
  for (let i = 0; i < 16; i++) for (let k = 0; k < 4; k++) { const t = k / 4, a = ((i + t) / 16) * Math.PI * 2, up = i % 2 ? 1 - t : t; pts.push(on(a, Math.PI * (0.27 + 0.16 * up), R + 0.004)); }
  cap.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0), 260, 0.036, 8, true), lambert(GREEN)));
  cap.add(mesh(new THREE.SphereGeometry(0.09, 16, 12), lambert(RED), 0, R + 0.03, 0));
  add(cap);
}

/** Hair, hats and ears. Everything is added with `add`, so it can be hidden together with the head. */
const HEADS = {
  bakkar(add, C, cap = true) {
    const hair = lambert(C.hair), g = new THREE.Group(); g.position.set(0, 1.8, -0.05); g.rotation.x = -0.42;
    g.add(mesh(new THREE.SphereGeometry(0.665, 36, 20, 0, Math.PI * 2, 0, Math.PI * 0.53), hair));
    const N = 74;                                  // curls, spread evenly over the head, wider at the sides
    for (let i = 0; i < N; i++) {
      const y = 1 - (i + 0.5) / N * 1.02, a = i * 2.39996, r = Math.sqrt(1 - y * y), x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (z > 0.35 && y < 0.34) continue;          // the face stays free
      const size = 0.19 + ((i * 7) % 5) * 0.012, out = 0.6 + 0.17 * Math.abs(x) * (z > 0.3 ? 0.5 : 1);
      g.add(mesh(new THREE.SphereGeometry(size, 12, 10), hair, x * out, y * 0.62, z * 0.6));
    }
    add(g);
    for (const [x, len, lean] of [[-0.3, 0.32, 0.25], [-0.04, 0.36, 0.2], [0.22, 0.3, 0.3]]) { // pointed locks on the forehead
      const c = mesh(new THREE.ConeGeometry(0.1, len, 14), hair, x, 2.0 - len * 0.12, 0.575 - Math.abs(x) * 0.36); c.scale.z = 0.45; c.rotation.set(Math.PI - 0.36, 0, lean); add(c);
    }
    if (cap) kufi(add);
    ears(add, C, 0.63, 0.12, 0.13);
  },
  fatota(add, C) {
    HEADS.bakkar((o) => { if (o.isGroup && o.position.z < 0) o.scale.set(1.07, 1.1, 1.05); add(o); }, C, false); // the biggest curls of all
    const black = lambert(C.hair);
    for (const s of [-1, 1]) {                     // moustache
      const m = mesh(new THREE.SphereGeometry(0.1, 18, 12), black, s * 0.075, 1.553, 0.612); m.scale.set(1, 0.34, 0.4); m.rotation.set(0, s * 0.16, -s * 0.3); add(m);
      const tip = mesh(new THREE.ConeGeometry(0.03, 0.1, 10), black, s * 0.185, 1.535, 0.585); tip.scale.z = 0.6; tip.rotation.z = -s * 1.25; add(tip);
    }
  },
  snohy(add, C) {
    const cloth = two(WHITE), g = new THREE.Group(); g.position.set(0, 1.79, -0.03); g.rotation.x = -0.4;
    g.add(mesh(new THREE.SphereGeometry(0.7, 40, 22, 0, Math.PI * 2, 0, Math.PI * 0.5), cloth));
    const band = mesh(new THREE.CylinderGeometry(0.69, 0.705, 0.13, 44, 1, true, -Math.PI * 0.55, Math.PI * 1.1), two(YELLOW), 0, 0.03, 0); band.scale.set(1.015, 1, 1.015); g.add(band);
    add(g);
    const drape = new THREE.CylinderGeometry(0.69, 0.8, 1.0, 40, 8, true, Math.PI * 0.47, Math.PI * 1.06), p = drape.attributes.position;
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), low = (0.5 - p.getY(i)); const f = 1 + Math.sin(a * 14) * 0.025 * low; p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * (f - 0.18 * low)); }
    drape.computeVertexNormals(); add(mesh(drape, cloth, 0, 1.5, -0.03));
    ears(add, C, 0.68, 0.2, 0.17);
  },
  girl(add, C) {
    const hair = lambert(C.hair), g = new THREE.Group(); g.position.set(0, 1.79, -0.04); g.rotation.x = -0.36;
    g.add(mesh(new THREE.SphereGeometry(0.665, 36, 20, 0, Math.PI * 2, 0, Math.PI * 0.54), hair)); add(g);
    for (const [x, lean] of [[-0.34, 0.5], [-0.17, 0.25], [0.02, 0], [0.2, -0.3], [0.36, -0.5]]) { const c = mesh(new THREE.ConeGeometry(0.11, 0.24, 12), hair, x, 1.99 - Math.abs(x) * 0.2, 0.565 - Math.abs(x) * 0.42); c.scale.z = 0.4; c.rotation.set(Math.PI - 0.36, 0, lean); add(c); }
    for (const s of [-1, 1]) {                     // braids that stand up, tied with red ribbons
      const b = new THREE.Group(); b.position.set(s * 0.44, 2.24, -0.04); b.rotation.z = -s * 0.72;
      const tie = (y, r) => b.add(mesh(new THREE.CylinderGeometry(r, r, 0.09, 16), lambert(RED), 0, y, 0));
      tie(0.0, 0.105); b.add(mesh(new THREE.SphereGeometry(0.105, 14, 12), hair, 0, 0.11, 0)); tie(0.2, 0.09); b.add(mesh(new THREE.SphereGeometry(0.1, 14, 12), hair, 0, 0.3, 0)); tie(0.39, 0.09);
      const tuft = new THREE.Group(); tuft.position.y = 0.43; tuft.rotation.z = -s * 0.75; b.add(tuft);
      for (const [x, l] of [[-0.055, 0.26], [0, 0.33], [0.055, 0.26]]) { const c = mesh(new THREE.ConeGeometry(0.075, l, 10), hair, x, l / 2, 0); c.rotation.z = -x * 4; tuft.add(c); }
      tuft.add(mesh(new THREE.SphereGeometry(0.1, 12, 10), hair)); add(b);
    }
    ears(add, C, 0.63, 0.1, 0.12);
  },
  friend(add, C) {
    const hair = two(C.hair);
    add(mesh(new THREE.SphereGeometry(0.69, 40, 22, 0, Math.PI * 2, 0, Math.PI * 0.5), hair, 0, 1.82, -0.02));
    const strands = (geo, y) => { const p = geo.attributes.position, h = geo.parameters.height; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), low = 0.5 - p.getY(i) / h, f = 1 + Math.sin(a * 30) * 0.014; p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); if (low > 0.99) p.setY(i, p.getY(i) + Math.sin(a * 15) * 0.03); } geo.computeVertexNormals(); add(mesh(geo, hair, 0, y, -0.02)); };
    strands(new THREE.CylinderGeometry(0.69, 0.685, 0.2, 60, 3, true, -Math.PI * 0.36, Math.PI * 0.72), 1.73);   // over the eyes
    strands(new THREE.CylinderGeometry(0.69, 0.74, 0.95, 90, 6, true, Math.PI * 0.36, Math.PI * 1.28), 1.355);   // long at the sides and back
    const band = mesh(new THREE.CylinderGeometry(0.655, 0.7, 0.13, 44, 1, true), two(0x77773a), 0, 2.0, -0.02); add(band);
    ears(add, C, 0.72, 0.12, 0.15);
  },
};
function ears(add, C, x, z, size) {
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(s * x, 1.64, z); e.rotation.y = -s * 0.5;
    const o = mesh(new THREE.SphereGeometry(size, 16, 12), lambert(C.skin)); o.scale.set(0.9, 1.05, 0.45); e.add(o);
    const i = mesh(new THREE.SphereGeometry(size * 0.55, 12, 10), lambert(new THREE.Color(C.skin).multiplyScalar(0.78)), s * size * 0.1, 0, size * 0.3); i.scale.z = 0.4; e.add(i); add(e);
  }
}

/** A skirt, kilt or long shirt: one piece while standing, a cloth around each thigh while sitting or kneeling. */
function skirt({ waist, legs }, color, { top = 0.33, hem, length, thigh, thighR = 0.21, z = 0.82 }) {
  const mat = two(color), one = mesh(new THREE.CylinderGeometry(top, hem, length, 36, 1, true), mat, 0, 1.23 - length / 2, 0); one.scale.z = z; waist.push(one);
  const tubes = legs.map(({ leg }) => { const t = mesh(new THREE.CylinderGeometry(thighR, thighR + 0.02, thigh, 24), mat, 0, -thigh / 2 + 0.02, 0); leg.add(t); return t; });
  return { sit: (on) => { one.visible = !on; tubes.forEach((t) => (t.visible = on)); }, tubes };
}
const belt = (upper, color, y = 0.03, h = 0.12) => { const b = mesh(new THREE.CylinderGeometry(0.345, 0.35, h, 32), lambert(color), 0, y, 0); b.scale.set(1.1, 1, 0.82); upper.add(b); return b; };

const CLOTHES = {
  bakkar(k) {
    const { upper, arms, legs, kneeAnchor, forearmMid } = k, white = lambert(WHITE);
    const robe = skirt(k, WHITE, { hem: 0.52, length: 0.74, thigh: 0.52, thighR: 0.235, top: 0.35 });
    const thighs = legs.map(({ leg }) => { const t = mesh(new THREE.CylinderGeometry(0.185, 0.18, 0.55, 20), white, 0, -0.33, 0); leg.add(t); return t; });
    const shins = legs.map(({ shin }) => { const t = mesh(new THREE.CylinderGeometry(0.178, 0.19, 0.38, 20), white, 0, -0.17, 0); shin.add(t); return t; });
    const sleeves = arms.map((a) => { const t = mesh(new THREE.CylinderGeometry(0.108, 0.16, 0.36, 18, 1, true), two(WHITE), 0, -0.17, 0); t.userData.y0 = t.position.y; a.userData.forearm.add(t); return t; });
    // open red vest
    const red = two(RED), gap = 0.2 * Math.PI, vest = new THREE.Group(); vest.scale.set(1.14, 1, 0.84); vest.position.y = 0.5; upper.add(vest);
    vest.add(mesh(new THREE.CylinderGeometry(0.322, 0.36, 0.6, 40, 1, true, gap, Math.PI * 2 - gap * 2), red, 0, -0.03, 0));
    vest.add(mesh(new THREE.SphereGeometry(0.322, 40, 14, Math.PI / 2 + gap, Math.PI * 2 - gap * 2, Math.PI * 0.16, Math.PI * 0.34), red, 0, 0.27, 0));
    upper.add(mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.1, 20), white, 0, 1.05, 0));
    // a hurt knee or arm: the trouser leg or the sleeve is rolled up
    const roll = (t, long, up) => { t.scale.y = up ? 0.68 : 1; t.position.y = up ? long * 0.72 : long; };
    const thighY = thighs[1].position.y, tubeY = robe.tubes[1].position.y;
    return { sit: robe.sit, tick() {
      const knee = kneeAnchor.children.length > 0, arm = forearmMid.children.length > 0;
      roll(thighs[1], thighY, knee); roll(robe.tubes[1], tubeY, knee); shins[1].scale.setScalar(knee ? 0.001 : 1);
      sleeves[1].scale.x = sleeves[1].scale.z = arm ? 0.001 : 1;
    } };
  },
  fatota(k) {
    const { upper, arms, legs } = k, G = CHARACTERS.fatota.bottom, green = two(G), black = lambert(0x17130f), white = lambert(WHITE);
    legs.forEach(({ leg, shin, foot }) => {        // wide trousers, and shoes that are much too big
      leg.add(mesh(new THREE.CylinderGeometry(0.19, 0.2, 0.56, 24), green, 0, -0.29, 0), mesh(new THREE.SphereGeometry(0.2, 20, 14), green, 0, -0.57, 0));
      shin.add(mesh(new THREE.CylinderGeometry(0.2, 0.225, 0.36, 24), green, 0, -0.18, 0));
      foot.scale.set(1.2, 1, 1.5);
      const y = foot.children[0].position.y, part = (x, yy, z, sx, sy, sz) => { const m = mesh(new THREE.SphereGeometry(0.16, 18, 14), black, x, yy, z); m.scale.set(sx, sy, sz); foot.add(m); };
      foot.children[0].scale.y = 0.85; part(0, y - 0.008, 0.235, 0.9, 0.72, 0.8); part(0, y - 0.005, -0.1, 0.92, 0.8, 0.72);
      for (const z of [0.06, 0.12]) { const lace = mesh(new THREE.TorusGeometry(0.115, 0.014, 8, 20, Math.PI), black, 0, y + 0.015, z); foot.add(lace); }
    });
    upper.children.filter((o) => o.geometry && o.geometry.parameters.radius === 0.115).forEach((o) => (o.material = green));
    arms.forEach((a) => {
      a.children[0].material = green; a.add(mesh(new THREE.SphereGeometry(0.118, 16, 12), green, 0, -0.43, 0));
      a.userData.forearm.add(mesh(new THREE.CylinderGeometry(0.112, 0.14, 0.27, 20, 1, true), green, 0, -0.13, 0), mesh(new THREE.CylinderGeometry(0.105, 0.112, 0.07, 20), white, 0, -0.285, 0));
    });
    const gap = 0.17 * Math.PI, jacket = new THREE.Group(); jacket.scale.set(1.16, 1, 0.87); jacket.position.y = 0.5; upper.add(jacket);
    jacket.add(mesh(new THREE.SphereGeometry(0.325, 40, 14, Math.PI / 2 + gap, Math.PI * 2 - gap * 2, Math.PI * 0.13, Math.PI * 0.37), green, 0, 0.27, 0));
    const tail = mesh(new THREE.CylinderGeometry(0.325, 0.46, 0.86, 40, 1, true, gap, Math.PI * 2 - gap * 2), green, 0, -0.16, 0); jacket.add(tail);
    for (const s of [-1, 1]) { const lapel = mesh(new THREE.BoxGeometry(0.09, 0.4, 0.02), lambert(0x4aa52b), s * 0.185, 0.66, 0.272); lapel.rotation.set(0, s * 0.45, s * 0.12); upper.add(lapel); }
    belt(upper, 0x17130f, 0.13, 0.1).scale.set(0.98, 1, 0.8); upper.add(mesh(new THREE.BoxGeometry(0.13, 0.1, 0.03), lambert(0xc9ccd2), 0, 0.13, 0.285));
    const bow = new THREE.Group(); bow.position.set(0, 0.97, 0.3); upper.add(bow); // the famous bow tie
    for (const s of [-1, 1]) {
      const wing = mesh(new THREE.ConeGeometry(0.19, 0.36, 20), black, s * 0.17, 0, 0); wing.scale.z = 0.5; wing.rotation.z = s * Math.PI / 2; bow.add(wing);
      const end = mesh(new THREE.ConeGeometry(0.055, 0.3, 4), black, s * 0.05, -0.17, 0.0); end.scale.z = 0.35; end.rotation.z = s * 0.22; bow.add(end);
    }
    bow.add(mesh(new THREE.SphereGeometry(0.075, 16, 12), black, 0, 0, 0.03));
    return { sit() {} };
  },
  snohy(k) {
    const s = skirt(k, 0xe6eda0, { hem: 0.5, length: 0.5, thigh: 0.4 }); belt(k.upper, 0xf2c62e);
    const buckle = mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.03, 20), lambert(0xffe27a), 0, 0.03, 0.3); buckle.rotation.x = Math.PI / 2; k.upper.add(buckle);
    k.arms.forEach((a) => band(a, 0.118, -0.24, 0xf2c62e));
    return { sit: s.sit };
  },
  girl(k) {
    const s = skirt(k, 0xd8232f, { hem: 0.52, length: 0.52, thigh: 0.4 }); belt(k.upper, 0xf2c62e, 0.1, 0.14);
    k.arms.forEach((a) => band(a.userData.forearm, 0.096, -0.3, 0x7d78c8));
    return { sit: s.sit };
  },
  friend(k) {
    const s = skirt(k, 0xdfe0da, { hem: 0.48, length: 0.5, thigh: 0.4 }); belt(k.upper, 0x77773a);
    const end = mesh(new THREE.BoxGeometry(0.13, 0.3, 0.03), lambert(0x77773a), 0.12, -0.1, 0.33); end.rotation.x = -0.25; k.upper.add(end);
    const scarf = mesh(new THREE.TorusGeometry(0.2, 0.055, 10, 28), lambert(0xf3f1e8), 0, 1.02, 0.01); scarf.rotation.x = Math.PI / 2 + 0.12; k.upper.add(scarf);
    return { sit: s.sit };
  },
};
function band(part, r, y, color) { const b = mesh(new THREE.CylinderGeometry(r, r, 0.08, 18), lambert(color), 0, y, 0); b.userData.y0 = y; part.add(b); }

/** Dresses a kid. k: { upper, arms, legs, waist, kneeAnchor, forearmMid, addHead }. Returns { sit(on), tick() }. */
export function dress(id, k) {
  HEADS[id](k.addHead, CHARACTERS[id]);
  return CLOTHES[id](k);
}
