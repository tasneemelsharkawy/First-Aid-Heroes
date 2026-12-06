// Characters built only from Three.js primitives, with child-like but realistic proportions:
// neck, jointed arms (shoulder + elbow), hands with fingers, jointed legs, ears, eyebrows and a real face.
import * as THREE from 'three';
import { COLORS } from '../materials/palette.js';
import { lambert, basic, mesh } from '../materials/materials.js';

export const HIP = 1.17; // hip height above the feet

const anchor = (parent, x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); parent.add(o); return o; };

/** Builds one hand (palm, four fingers, thumb). side: -1 left, +1 right. */
function makeHand(skinMat, side) {
  const hand = new THREE.Group();
  const palm = mesh(new THREE.SphereGeometry(0.085, 14, 12), skinMat, 0, -0.06, 0.0);
  palm.scale.set(1, 1.1, 0.55);
  hand.add(palm);
  const fingers = [];
  const xs = [-0.055, -0.018, 0.018, 0.055];
  const lens = [0.075, 0.09, 0.095, 0.08];
  xs.forEach((x, i) => {
    const f = new THREE.Group();
    f.position.set(x, -0.125, 0.0);
    f.add(mesh(new THREE.CapsuleGeometry(0.02, lens[i], 4, 8), skinMat, 0, -lens[i] / 2 - 0.012, 0));
    const tip = new THREE.Group();
    tip.position.set(0, -lens[i] - 0.015, 0);
    tip.add(mesh(new THREE.CapsuleGeometry(0.018, lens[i] * 0.45, 4, 8), skinMat, 0, -lens[i] * 0.25, 0));
    f.add(tip);
    f.userData.tip = tip;
    hand.add(f);
    fingers.push(f);
  });
  const thumb = new THREE.Group();
  thumb.position.set(-side * 0.075, -0.07, 0.01);
  thumb.rotation.z = side * 0.6;
  thumb.add(mesh(new THREE.CapsuleGeometry(0.024, 0.07, 4, 8), skinMat, 0, -0.05, 0));
  const thumbTip = new THREE.Group();
  thumbTip.position.set(0, -0.1, 0);
  thumbTip.add(mesh(new THREE.CapsuleGeometry(0.02, 0.04, 4, 8), skinMat, 0, -0.025, 0));
  thumb.add(thumbTip);
  thumb.userData.tip = thumbTip;
  hand.add(thumb);
  hand.userData = { fingers, thumb };
  return hand;
}

const HAND_POSES = {
  relaxed: { f: [-0.25, -0.3, -0.35, -0.4], t: [0.0, 0.0] },
  open: { f: [-0.05, -0.05, -0.05, -0.05], t: [0.35, 0.0] },
  flat: { f: [0, 0, 0, 0], t: [0.2, 0.0] },
  fist: { f: [-1.45, -1.5, -1.5, -1.5], t: [-0.5, -0.6] },
  pinch: { f: [-0.95, -1.35, -1.45, -1.5], t: [-0.55, -0.45] },
  point: { f: [-0.05, -1.5, -1.5, -1.5], t: [-0.4, -0.5] },
  grip: { f: [-0.8, -0.85, -0.85, -0.9], t: [-0.3, -0.3] },
};

/**
 * makeKid({ skin, hair, hairStyle, shirt, bottom, scale, grownup, girl, outfit, hat })
 * Returns a Group facing +z (feet at y=0). group.userData holds handles used by the game:
 *  upper, armL, armR (shoulder pivots; arm.userData.forearm / .hand), nose, knee, head,
 *  anchors {chest, back, tummy, forehead, mouth, ear, shoulderL, shoulderR, throat, forearmMid},
 *  setMood(), setHand(side,pose), update(time)
 */
export function makeKid({ skin = 0, hair = 0, hairStyle, shirt = 0, bottom, scale = 1, grownup = false, girl = false, outfit = null, hat = null, cape = false, scrubColor = 0x3aa8a0 } = {}) {
  hairStyle = girl ? 1 : 0;
  const g = new THREE.Group();
  const headParts = [];
  const skinMat = lambert(COLORS.skin[skin]);
  // slightly rounder, warmer face material (the rest of the kid stays flat)
  const shirtMat = lambert(COLORS.shirts[shirt]);
  const bottomColor = grownup ? 0x4d5b8c : (bottom ?? COLORS.shorts);
  const pantsMat = lambert(bottomColor);
  const white = lambert(0xffffff);
  const hairMat = lambert(COLORS.hair[hair]);

  // ---------- legs (hip -> thigh -> knee -> shin -> foot) so a kid can really sit ----------
  let kneeAnchor = null;
  const legs = [];
  for (const s of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(s * 0.19, HIP, 0);
    g.add(leg);
    leg.add(mesh(new THREE.CapsuleGeometry(0.155, 0.34, 4, 12), skinMat, 0, -0.3, 0));
    leg.add(mesh(new THREE.SphereGeometry(0.135, 12, 10), skinMat, 0, -0.57, 0));
    if (!(girl && !grownup) && outfit !== 'coat') leg.add(mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.46, 16), pantsMat, 0, -0.27, 0));
    const shin = new THREE.Group();
    shin.position.set(0, -0.57, 0);
    leg.add(shin);
    shin.add(mesh(new THREE.CapsuleGeometry(0.13, 0.34, 4, 12), skinMat, 0, -0.21, 0));
    if (girl && !grownup) shin.add(mesh(new THREE.CylinderGeometry(0.125, 0.13, 0.2, 14), white, 0, -0.36, 0));
    const shoe = mesh(new THREE.SphereGeometry(0.16, 14, 12), lambert(shirt % 2 ? 0xffd23f : 0xf4f1ff), 0, -0.51, 0.07);
    shoe.scale.set(0.95, 0.62, 1.7);
    shin.add(shoe);
    shin.add(mesh(new THREE.BoxGeometry(0.3, 0.05, 0.5), lambert(0x6a5acd), 0, -0.58, 0.07));
    legs.push({ leg, shin });
    if (s === 1) kneeAnchor = anchor(leg, 0, -0.57, 0.14);
  }
  if (outfit !== 'coat') g.add(mesh(new THREE.CylinderGeometry(0.31, 0.33, 0.28, 20), pantsMat, 0, HIP - 0.02, 0));
  if (girl && !grownup && outfit !== 'coat') g.add(mesh(new THREE.CylinderGeometry(0.3, 0.55, 0.6, 30, 1, true), lambert(bottomColor, { side: THREE.DoubleSide }), 0, HIP - 0.2, 0));

  // ---------- upper body ----------
  const upper = new THREE.Group();
  upper.position.set(0, HIP, 0);
  g.add(upper);
  if (outfit !== 'coat') {
    const torso = mesh(new THREE.CapsuleGeometry(0.3, 0.5, 6, 18), shirtMat, 0, 0.52, 0);
    torso.scale.set(1.12, 1, 0.78);
    upper.add(torso);
    for (const s of [-1, 1]) upper.add(mesh(new THREE.SphereGeometry(0.115, 14, 12), shirtMat, s * 0.38, 0.9, 0));
  }
  upper.add(mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.14, 14), skinMat, 0, 1.12, 0));

  const collar = mesh(new THREE.TorusGeometry(0.13, 0.04, 8, 20), lambert(0xffffff), 0, 1.0, 0);
  collar.rotation.x = Math.PI / 2; upper.add(collar);

  // ---------- head ----------
  const head = mesh(new THREE.SphereGeometry(0.62, 40, 32), skinMat, 0, 1.72, 0);
  head.scale.set(1.0, 1.02, 1.0);
  upper.add(head);
  headParts.push(head);
  for (const s of [-1, 1]) {
    const ear = mesh(new THREE.SphereGeometry(0.085, 10, 8), skinMat, s * 0.42, 1.56, 0);
    ear.scale.set(0.5, 1, 0.8);
    ear.visible = false; upper.add(ear); headParts.push(ear);
  }

  const hairCap = mesh(new THREE.SphereGeometry(0.66, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat, 0, 1.78, -0.04);
  hairCap.rotation.x = 0.0; // tilted back so the forehead and eyes stay clear
  upper.add(hairCap); headParts.push(hairCap);
  const hairShine = mesh(new THREE.TorusGeometry(0.45, 0.03, 8, 36, Math.PI * 0.8), basic(0xffffff, { transparent: true, opacity: 0.35 }), 0, 2.1, 0.02);
  hairShine.rotation.set(1.1, 0, -0.1); upper.add(hairShine); headParts.push(hairShine);
  // a soft bangs piece in front (styling varies by gender)
  const bangs = mesh(new THREE.SphereGeometry(0.42, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.35), hairMat, 0, 1.92, 0.08);
  bangs.rotation.x = -0.1;
  if (girl) { bangs.scale.set(1.0, 0.85, 0.75); bangs.position.y = 1.95; } // softer longer bangs for girls
  else bangs.scale.set(1.2, 0.5, 0.8);                                      // flatter swept bangs for boys
  upper.add(bangs); headParts.push(bangs);
  // Girls style 0 = short BOB (jaw-length hair on both sides). Boys style 0 = shorter bowl.
  if (hairStyle === 0 && girl) {
    for (const s of [-1, 1]) {
      const sideBob = mesh(new THREE.CapsuleGeometry(0.14, 0.4, 6, 10), hairMat, s * 0.52, 1.6, 0);
      sideBob.scale.set(1, 1, 0.95);
      upper.add(sideBob); headParts.push(sideBob);
    }
  }
  if (hairStyle === 1) {
    // Pigtails: long hair strands hanging from each side of the head with a pink tie
    for (const s of [-1, 1]) {
      const tail = mesh(new THREE.CapsuleGeometry(0.14, 0.6, 8, 12), hairMat, s * 0.65, 1.5, -0.03);
      tail.rotation.z = s * 0.2;
      const tie = mesh(new THREE.SphereGeometry(0.1, 10, 8), lambert(0xff5a9e), s * 0.6, 1.85, -0.02);
      upper.add(tail, tie); headParts.push(tail, tie);
    }
  } else if (hairStyle === 2) {
    // Long hair: a tall rounded sheet behind the head from the crown down to the chest,
    // plus two long strands falling from behind the ears down the front of the chest.
    // A tall hair surface with some bump so it looks like hair, not a tube. Open at the front so face shows.
    const backGeo = new THREE.CylinderGeometry(0.72, 0.6, 1.5, 32, 20, false, Math.PI * 0.45, Math.PI * 1.1);
    const bp = backGeo.attributes.position;
    for (let i = 0; i < bp.count; i++) {
      const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i);
      // vertical strand grooves: small radial dips along the length (so the surface shows vertical lines)
      const theta = Math.atan2(z, x);
      const grooves = Math.sin(theta * 24) * 0.015;
      // slight bulge toward the middle (more hair volume behind the head), narrower at the top and bottom
      const ty = (y + 0.75) / 1.5;                  // 0 bottom, 1 top
      const taper = 1 + Math.sin(ty * Math.PI) * 0.1 + grooves;
      bp.setX(i, x * taper);
      bp.setZ(i, z * taper);
      // a wavy bottom hem
      if (ty < 0.08) bp.setY(i, y - Math.sin(theta * 8) * 0.04);
    }
    backGeo.computeVertexNormals();
    const back = new THREE.Mesh(backGeo, hairMat);
    back.position.set(0, 1.25, -0.1);
    back.scale.set(1, 1, 1.05);
    upper.add(back); headParts.push(back);
  } else if (hairStyle === 3) {
    // Curly / afro: many small overlapping puffs covering the entire head like an afro.
    // Girls get a BIGGER afro with more volume.
    hairCap.visible = false; bangs.visible = false;
    const center = [0, girl ? 1.85 : 1.72, 0];      // girls: lift the afro above the forehead
    const radius = girl ? 0.95 : 0.72;
    const puffSize = girl ? 0.2 : 0.14;
    const rings = girl ? 5 : 4;
    for (let iy = 0; iy < rings; iy++) {
      const ph = (iy + 0.5) * (Math.PI * 0.6) / rings;
      const ringR = Math.sin(ph) * radius;
      const ringY = Math.cos(ph) * radius;
      const count = Math.max(6, Math.round(ringR * 14));
      for (let j = 0; j < count; j++) {
        const th = (j / count) * Math.PI * 2 + iy * 0.3;
        const x = center[0] + Math.cos(th) * ringR;
        const y = center[1] + ringY;
        const z = center[2] + Math.sin(th) * ringR;
        // skip puffs that would fall over the face (positive z + low y)
        if (girl && z > 0.2 && y < 1.75) continue;
        const r = puffSize + Math.random() * 0.03;
        const puff = mesh(new THREE.SphereGeometry(r, 10, 8), hairMat, x, y, z);
        upper.add(puff); headParts.push(puff);
      }
    }
  }

  const eyes = [], brows = [];
  for (const s of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.set(s * 0.21, 1.72, 0.55);
    // big dark eye
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.095, 20, 16), basic(0x1a1420));
    ball.scale.set(1, 1.15, 0.6); eye.add(ball);
    // bright highlight
    const shine = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 10), basic(0xffffff));
    shine.position.set(s * 0.025, 0.035, 0.065); eye.add(shine);
    // small secondary highlight
    const shine2 = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), basic(0xffffff));
    shine2.position.set(-s * 0.02, -0.03, 0.065); eye.add(shine2);
    upper.add(eye); headParts.push(eye); eyes.push(eye);
    // thin curved eyebrow
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.022, 0.015), basic(COLORS.hair[hair]));
    brow.position.set(s * 0.21, 1.86, 0.58);
    brow.userData.side = s;
    upper.add(brow); headParts.push(brow); brows.push(brow);
    // bigger pink cheek, placed under the eye
    const cheek = new THREE.Mesh(new THREE.CircleGeometry(0.1, 20), basic(0xff9ab8, { transparent: true, opacity: 0.6 }));
    cheek.position.set(s * 0.32, 1.56, 0.5);
    cheek.rotation.y = s * 0.6;
    upper.add(cheek); headParts.push(cheek);
    if (grownup) {
      const glass = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.014, 8, 22), basic(0x3b3560));
      glass.position.set(s * 0.21, 1.72, 0.61); glass.scale.z = 0.4;
      upper.add(glass); headParts.push(glass);
    }
  }
  const nose = mesh(new THREE.SphereGeometry(0.03, 10, 8), lambert(COLORS.skin[skin] - 0x0a1418), 0, 1.6, 0.62);
  nose.scale.set(1, 0.9, 0.9);
  nose.name = 'nose';
  upper.add(nose); headParts.push(nose);
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.017, 8, 20, Math.PI), basic(0x6b2d3c));
  smile.rotation.z = Math.PI; smile.position.set(0, 1.5, 0.6);
  const frown = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.017, 8, 20, Math.PI), basic(0x6b2d3c));
  frown.position.set(0, 1.44, 0.6);
  const oh = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), basic(0x7a2f45));
  oh.scale.set(1, 1.25, 0.5); oh.position.set(0, 1.46, 0.6);
  upper.add(smile, frown, oh); headParts.push(smile, frown, oh);

  // ---------- arms ----------
  const arms = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(s * 0.42, 0.9, 0);
    arm.add(mesh(new THREE.CapsuleGeometry(0.1, 0.27, 4, 12), shirtMat, 0, -0.22, 0));
    arm.add(mesh(new THREE.SphereGeometry(0.085, 10, 8), skinMat, 0, -0.43, 0));
    const forearm = new THREE.Group();
    forearm.position.set(0, -0.43, 0);
    forearm.add(mesh(new THREE.CapsuleGeometry(0.08, 0.24, 4, 10), skinMat, 0, -0.2, 0));
    const hand = makeHand(skinMat, s);
    hand.position.set(0, -0.4, 0);
    forearm.add(hand);
    arm.add(forearm);
    arm.userData = { forearm, hand, L1: 0.43, L2: 0.5, side: s, restBend: -0.28 };
    forearm.rotation.x = arm.userData.restBend;
    arm.rotation.z = s * 0.1;
    upper.add(arm);
    arms.push(arm);
  }
  const [armL, armR] = arms;
  const forearmMid = anchor(armR.userData.forearm, 0, -0.2, 0.085);

  const anchors = {
    chest: anchor(upper, 0, 0.62, 0.25), back: anchor(upper, 0, 0.68, -0.24), tummy: anchor(upper, 0, 0.22, 0.26),
    shoulderL: anchor(upper, -0.42, 0.98, 0), shoulderR: anchor(upper, 0.42, 0.98, 0),
    forehead: anchor(upper, 0.12, 2.0, 0.55), mouth: anchor(upper, 0, 1.5, 0.6), ear: anchor(upper, 0.58, 1.72, 0.0),
    throat: anchor(upper, 0, 1.12, 0.14), forearmMid,
  };

  // ---------- outfits and hats ----------
  if (outfit === 'coat') {
    // Medical SCRUBS: a V-neck short-sleeved teal top + matching teal pants.
    // Replaces the pink shirt and shorts/skirt look with a hospital uniform.
    const scrubMat = lambert(scrubColor);
    // top (covers the shirt)
    const top = mesh(new THREE.CapsuleGeometry(0.36, 0.6, 8, 20), scrubMat, 0, 0.5, 0);
    top.scale.set(1.15, 1, 0.88); upper.add(top);
    // teal shoulder balls to hide the gap between arms and torso
    for (const s of [-1, 1]) upper.add(mesh(new THREE.SphereGeometry(0.15, 14, 12), scrubMat, s * 0.42, 0.92, 0));
    // short sleeves (cover upper arms only) and cover the full upper arm beneath the sleeve
    for (const a of arms) {
      const fullSleeve = mesh(new THREE.CapsuleGeometry(0.12, 0.3, 4, 12), scrubMat, 0, -0.22, 0);
      a.add(fullSleeve);
      const sleeve = mesh(new THREE.CapsuleGeometry(0.15, 0.15, 4, 12), scrubMat, 0, -0.1, 0);
      sleeve.scale.set(1, 1, 1); a.add(sleeve);
      // thin darker cuff

    }
    // scrub pants: waistband + one trouser leg per leg (fully wraps each leg)
    g.add(mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.18, 24), scrubMat, 0, HIP - 0.02, 0));
    for (const sx of [-1, 1]) {
      // thigh (wraps the upper leg)
      const thigh = mesh(new THREE.CylinderGeometry(0.19, 0.18, 0.55, 18), scrubMat, sx * 0.19, HIP - 0.4, 0);
      g.add(thigh);
      // shin (wraps the lower leg, slightly narrower)
      const shin = mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.5, 18), scrubMat, sx * 0.19, HIP - 0.93, 0);
      g.add(shin);
    }
    // chest pocket (lighter teal patch)
    upper.add(mesh(new THREE.BoxGeometry(0.15, 0.13, 0.008), basic(0x58c0b6), -0.2, 0.68, 0.34));
    // stethoscope around the neck
    const stNeck = mesh(new THREE.TorusGeometry(0.2, 0.022, 8, 24, Math.PI * 1.35), basic(0x3b3560), 0, 1.06, 0.08);
    stNeck.rotation.x = Math.PI / 2 - 0.1; stNeck.rotation.z = Math.PI * 0.075; upper.add(stNeck);
    for (const s of [-1, 1]) {
      const tube = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.4, 8), basic(0x3b3560), s * 0.14, 0.82, 0.22);
      tube.rotation.x = -0.15; upper.add(tube);
    }
    const disc = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.025, 16), basic(0xc7d0dc), 0, 0.6, 0.28);
    disc.rotation.x = Math.PI / 2; upper.add(disc);
    // name badge on the chest (small white rectangle with a green cross)
    upper.add(mesh(new THREE.BoxGeometry(0.09, 0.14, 0.008), basic(0xffffff), 0.22, 0.66, 0.34));
    upper.add(mesh(new THREE.BoxGeometry(0.05, 0.015, 0.005), basic(COLORS.green), 0.22, 0.68, 0.345));
    upper.add(mesh(new THREE.BoxGeometry(0.015, 0.05, 0.005), basic(COLORS.green), 0.22, 0.68, 0.345));
  }
    if (cape) {
    // A proper super-hero cape: the BACK HALF of a cone-cylinder, so it naturally wraps behind the body.
    // The side edges always face outward (never poke to the front), and the shape widens toward the bottom.
    const capeMat = lambert(0xd12b4a, { side: THREE.DoubleSide });
    const R_TOP = 0.3, R_BOT = 0.55, H = 1.6;
    const capeGeo = new THREE.CylinderGeometry(R_TOP, R_BOT, H, 28, 24, true, Math.PI * 0.55, Math.PI * 0.9);
    const pos = capeGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const t = (H / 2 - y) / H;
      // soft folds along the back
      const ripple = Math.sin((x + z) * 3 + t * 2) * 0.03 * t;
      // bottom swings backwards slightly, away from the legs
      pos.setZ(i, z - 0.2 * t * t + ripple);
      // wavy bottom hem
      if (t > 0.9) pos.setY(i, y - Math.cos(Math.atan2(z, x) * 4) * 0.04);
    }
    capeGeo.computeVertexNormals();
    const capeMesh = new THREE.Mesh(capeGeo, capeMat);
    // sit the cape so the top of the cylinder is at the neck (world y = 1.02)
    capeMesh.position.set(0, 1.02 - H / 2, -0.1);
    upper.add(capeMesh);
    // Red collar ring across the shoulders at the neck (hidden when the coat is also on)
    if (outfit !== 'coat') {
      const capeCollar = mesh(new THREE.TorusGeometry(0.22, 0.045, 10, 26, Math.PI), lambert(0xd12b4a), 0, 1.02, 0);
      capeCollar.rotation.x = Math.PI / 2; upper.add(capeCollar);
      for (const s of [-1, 1]) upper.add(mesh(new THREE.SphereGeometry(0.055, 10, 8), basic(0xffd23f), s * 0.22, 1.02, 0.1));
    }
  }

  if (hat === 'cap') {
    const cap = mesh(new THREE.CylinderGeometry(0.55, 0.62, 0.24, 28), white, 0, 2.3, 0);
    upper.add(cap); headParts.push(cap);
    const c1 = mesh(new THREE.BoxGeometry(0.22, 0.055, 0.02), basic(COLORS.green), 0, 2.3, 0.62); upper.add(c1); headParts.push(c1);
    const c2 = mesh(new THREE.BoxGeometry(0.055, 0.22, 0.02), basic(COLORS.green), 0, 2.3, 0.62); upper.add(c2); headParts.push(c2);
  } else if (hat === 'bow') {
    const bow = new THREE.Group();
    for (const s of [-1, 1]) { const w = mesh(new THREE.ConeGeometry(0.15, 0.3, 3), lambert(0xff5a9e), s * 0.16, 0, 0); w.rotation.z = -s * Math.PI / 2; bow.add(w); }
    bow.add(mesh(new THREE.SphereGeometry(0.07, 10, 8), lambert(0xff3b82), 0, 0, 0));
    bow.position.set(0.34, 2.2, 0.15); upper.add(bow); headParts.push(bow);
  } else if (hat === 'band') {
    const band = mesh(new THREE.TorusGeometry(0.6, 0.05, 8, 28), lambert(0x4aa3ff), 0, 1.98, -0.02);
    band.rotation.x = Math.PI / 2 - 0.3; upper.add(band); headParts.push(band);
  }

  g.scale.setScalar(scale);

  // ---------- behaviour ----------
  const BROW = { happy: [0.08, 0.0], sad: [-0.35, 0.02], worried: [-0.45, 0.04], ouch: [0.35, 0.06] };
  function setMood(mood) {
    smile.visible = mood === 'happy';
    frown.visible = mood === 'sad' || mood === 'worried';
    oh.visible = mood === 'ouch';
    eyes.forEach((e) => e.scale.set(1, mood === 'ouch' ? 0.35 : 1, 1));
    const [tilt, lift] = BROW[mood] || BROW.happy;
    brows.forEach((b) => { b.rotation.z = -b.userData.side * tilt; b.position.y = 1.86 + lift; });
    g.userData.mood = mood;
  }
  setMood('happy');

  /** Sits the kid down on a seat (thighs forward, knees bent). Move the whole kid down by about 0.56 when sitting. */
  function setSit(on) {
    legs.forEach(({ leg, shin }) => { leg.rotation.x = on ? -Math.PI / 2 : 0; shin.rotation.x = on ? Math.PI / 2 : 0; });
    g.userData.sitting = on;
  }

  function setHand(side, pose) {
    const arm = side === 'L' ? armL : armR;
    const p = HAND_POSES[pose] || HAND_POSES.relaxed;
    const { fingers, thumb } = arm.userData.hand.userData;
    fingers.forEach((f, i) => { f.rotation.x = p.f[i]; f.userData.tip.rotation.x = p.f[i] * 0.8; });
    thumb.rotation.x = p.t[0]; thumb.userData.tip.rotation.x = p.t[1];
  }
  setHand('L', 'relaxed'); setHand('R', 'relaxed');

  let blinkAt = 2 + Math.random() * 3;
  const phase = Math.random() * 6;
  function update(time) {
    upper.position.y = HIP + Math.sin(time * 2 + phase) * 0.02;
    if (!g.userData.busyArms) {
      armL.rotation.z = -0.1 - Math.sin(time * 2 + phase) * 0.02;
      armL.userData.forearm.rotation.x = armL.userData.restBend;
      if (!g.userData.armRHeld) { armR.rotation.z = 0.1 + Math.sin(time * 2 + phase) * 0.02; armR.userData.forearm.rotation.x = armR.userData.restBend; }
    }
    if (time > blinkAt) {
      const k = (time - blinkAt) / 0.14;
      const base = g.userData.mood === 'ouch' ? 0.35 : 1;
      eyes.forEach((e) => (e.scale.y = k < 1 ? base * 0.1 : base));
      if (k >= 1) blinkAt = time + 2 + Math.random() * 3;
    }
  }

  g.userData = {
    upper, armL, armR, nose, knee: kneeAnchor, head, headParts, anchors, setMood, setHand, setSit, update, mood: 'happy', baseScale: scale,
    setHeadVisible: (v) => { headParts.forEach((p) => (p.visible = v)); if (v) setMood(g.userData.mood); },
  };
  return g;
}

/** The grown-up helper: taller, with glasses. */
export const makeGrownup = (shirt = 4) => makeKid({ skin: 1, hair: 1, shirt, scale: 1.25, grownup: true });

/** A real doctor: white coat, stethoscope and a cap with a green cross. */
export const makeDoctor = (girl = false) => makeKid({ skin: 1, hair: 3, shirt: 0, scale: 1.25, grownup: true, girl, outfit: 'coat', hat: 'cap', hairStyle: girl ? 1 : 0 });
