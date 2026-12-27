// Characters built only from Three.js primitives, with child-like but realistic proportions:
// neck, jointed arms (shoulder + elbow), hands with fingers, jointed legs, ears, eyebrows and a real face.
import * as THREE from 'three';
import { COLORS } from '../materials/palette.js';
import { lambert, basic, mesh } from '../materials/materials.js';
import { CHARACTERS, bigEye, bigSmile, dress } from './egypt.js';

export const HIP = 1.17; // hip height above the feet
const THIGH = 0.57, ANKLE = 0.5; // hip to knee, knee to ankle

const anchor = (parent, x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); parent.add(o); return o; };

const THUMB_OUT = 0.75; // how far an open thumb leans away from the fingers

/** Rounded hips: narrow at the waist, full in the middle, tucked in between the legs. */
function makeHips(mat, depth) {
  const profile = [[0.001, -0.2], [0.12, -0.165], [0.22, -0.11], [0.29, -0.04], [0.314, 0.015], [0.312, 0.06], [0.292, 0.13], [0.27, 0.165], [0.001, 0.17]];
  const curve = new THREE.SplineCurve(profile.map(([x, y]) => new THREE.Vector2(x, y)));
  const hips = mesh(new THREE.LatheGeometry(curve.getPoints(40).map((p) => new THREE.Vector2(Math.max(0.001, p.x), p.y)), 32), mat, 0, HIP - 0.02, 0);
  hips.scale.set(1.14, 1, depth);
  return hips;
}

/** Builds one hand (palm, four fingers, thumb). side: -1 left, +1 right. */
export function makeHand(skinMat, side) {
  const hand = new THREE.Group();
  const palm = mesh(new THREE.SphereGeometry(0.085, 14, 12), skinMat, 0, -0.06, 0.0);
  palm.scale.set(0.98, 1.12, 0.5);
  hand.add(palm);
  const fingers = [];
  const xs = [0.055, 0.018, -0.018, -0.055].map((x) => x * side); // the first finger is always the one next to the thumb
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
  // starts near the wrist and points away from the fingers, with a soft pad at its base
  const pad = mesh(new THREE.SphereGeometry(0.042, 12, 10), skinMat, side * 0.05, -0.045, 0.014);
  pad.scale.set(1, 1.25, 0.8);
  hand.add(pad);
  thumb.position.set(side * 0.062, -0.045, 0.014);
  thumb.rotation.z = side * THUMB_OUT;
  thumb.add(mesh(new THREE.CapsuleGeometry(0.026, 0.05, 6, 12), skinMat, 0, -0.035, 0));
  const thumbTip = new THREE.Group();
  thumbTip.position.set(0, -0.072, 0);
  thumbTip.rotation.z = -side * 0.35;
  thumbTip.add(mesh(new THREE.CapsuleGeometry(0.023, 0.035, 6, 12), skinMat, 0, -0.018, 0));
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
  pinch: { f: [-0.7, -1.3, -1.45, -1.5], tip: [-1.0, -1.1, -1.2, -1.2], t: [-0.75, -0.3] },  // the tips of the first finger and the thumb meet
  hold: { f: [-0.12, -0.12, -0.12, -0.12], tip: [-0.1, -0.1, -0.1, -0.1], t: [-0.55, -0.1], out: 0.42 }, // a phone: fingers behind it, thumb along its side
  point: { f: [-0.05, -1.5, -1.5, -1.5], t: [-0.4, -0.5] },
  grip: { f: [-0.8, -0.85, -0.85, -0.9], t: [-0.3, -0.3] },
};

/** Bends the fingers of a hand made by makeHand into one of the poses above. */
export function poseHand(hand, side, pose) {
  const p = HAND_POSES[pose] || HAND_POSES.relaxed, { fingers, thumb } = hand.userData;
  fingers.forEach((f, i) => { f.rotation.x = p.f[i]; f.userData.tip.rotation.x = p.tip ? p.tip[i] : p.f[i] * 0.8; });
  // closed hands fold the thumb across the fingers, open hands hold it out to the side
  thumb.rotation.z = side * (p.out ?? (p.t[0] < 0 ? 0.1 : THUMB_OUT));
  thumb.rotation.x = p.t[0]; thumb.userData.tip.rotation.x = p.t[1];
}

/**
 * makeKid({ character }) builds one of the friends of egypt.js (Bakkar, Snohy, ...).
 * makeKid({ skin, hair, hairStyle, shirt, bottom, scale, grownup, girl, outfit, hat })
 * Returns a Group facing +z (feet at y=0). group.userData holds handles used by the game:
 *  upper, armL, armR (shoulder pivots; arm.userData.forearm / .hand), nose, knee, head,
 *  anchors {chest, back, tummy, forehead, mouth, ear, shoulderL, shoulderR, throat, forearmMid},
 *  setMood(), setHand(side,pose), update(time)
 */
export function makeKid({ skin = 0, hair = 0, hairStyle, shirt = 0, bottom, scale = 1, grownup = false, girl = false, outfit = null, hat = null, cape = false, scrubColor = 0x3aa8a0, character = null } = {}) {
  const C = CHARACTERS[character] || null;
  if (C) { girl = false; outfit = null; hat = null; }
  hairStyle = girl ? 1 : 0;
  const g = new THREE.Group();
  const headParts = [];
  const skinMat = lambert(C ? C.skin : COLORS.skin[skin]);
  const shirtMat = C && C.bare ? skinMat : lambert(C ? C.top : COLORS.shirts[shirt]);
  const bottomColor = C ? C.bottom : grownup ? 0x4d5b8c : (bottom ?? COLORS.shorts);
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
    if (!C && !(girl && !grownup) && outfit !== 'coat') {
      const shorts = mesh(new THREE.CylinderGeometry(0.172, 0.18, 0.5, 24), pantsMat, 0, -0.25, 0);
      shorts.scale.z = 1.34; // as deep as the hips, so the front and back are smooth
      leg.add(shorts);
    }
    const shin = new THREE.Group();
    shin.position.set(0, -0.57, 0);
    leg.add(shin);
    shin.add(mesh(new THREE.CapsuleGeometry(0.13, 0.34, 4, 12), skinMat, 0, -0.21, 0));
    if (girl && !grownup) shin.add(mesh(new THREE.CylinderGeometry(0.125, 0.13, 0.2, 14), white, 0, -0.36, 0));
    const shoe = mesh(new THREE.SphereGeometry(0.16, 14, 12), C && C.sandal ? skinMat : lambert(C ? C.shoe : shirt % 2 ? 0xffd23f : 0xf4f1ff), 0, -0.51, 0.07);
    shoe.scale.set(0.95, 0.62, 1.7);
    const foot = new THREE.Group(); // turns at the ankle, so the sole stays flat while walking
    foot.position.set(0, -ANKLE, 0);
    shoe.position.y += ANKLE; foot.add(shoe);
    foot.add(mesh(new THREE.BoxGeometry(0.3, 0.05, 0.5), lambert(C ? C.sandal || C.sole : 0x6a5acd), 0, -0.58 + ANKLE, 0.07));
    if (C && C.sandal) for (const [z, r] of [[0.16, 0.135], [0, 0.155]]) { const strap = mesh(new THREE.TorusGeometry(r, 0.022, 8, 20, Math.PI), lambert(C.sandal), 0, -0.56 + ANKLE, z); strap.scale.y = 0.95; foot.add(strap); }
    shin.add(foot);
    legs.push({ leg, shin, foot });
    if (s === 1) kneeAnchor = anchor(leg, 0, -0.57, 0.14);
  }
  const waist = []; // moves up and down with the steps
  if (outfit !== 'coat') waist.push(makeHips(pantsMat, 0.74));
  if (girl && !grownup && outfit !== 'coat') waist.push(mesh(new THREE.CylinderGeometry(0.3, 0.55, 0.6, 30, 1, true), lambert(bottomColor, { side: THREE.DoubleSide }), 0, HIP - 0.2, 0));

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
  collar.rotation.x = Math.PI / 2; if (!C) upper.add(collar);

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

  if (!C) {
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
  if (hairStyle === 0 && girl) {
    for (const s of [-1, 1]) {
      const sideBob = mesh(new THREE.CapsuleGeometry(0.14, 0.4, 6, 10), hairMat, s * 0.52, 1.6, 0);
      sideBob.scale.set(1, 1, 0.95);
      upper.add(sideBob); headParts.push(sideBob);
    }
  }
  if (hairStyle === 1) {
    for (const s of [-1, 1]) {
      const tail = mesh(new THREE.CapsuleGeometry(0.14, 0.6, 8, 12), hairMat, s * 0.65, 1.5, -0.03);
      tail.rotation.z = s * 0.2;
      const tie = mesh(new THREE.SphereGeometry(0.1, 10, 8), lambert(0xff5a9e), s * 0.6, 1.85, -0.02);
      upper.add(tail, tie); headParts.push(tail, tie);
    }
  } else if (hairStyle === 2) {
    const backGeo = new THREE.CylinderGeometry(0.72, 0.6, 1.5, 32, 20, false, Math.PI * 0.45, Math.PI * 1.1);
    const bp = backGeo.attributes.position;
    for (let i = 0; i < bp.count; i++) {
      const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i);
      const theta = Math.atan2(z, x);
      const grooves = Math.sin(theta * 24) * 0.015;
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
        if (girl && z > 0.2 && y < 1.75) continue;
        const r = puffSize + Math.random() * 0.03;
        const puff = mesh(new THREE.SphereGeometry(r, 10, 8), hairMat, x, y, z);
        upper.add(puff); headParts.push(puff);
      }
    }
  }

  }

  const eyes = [], brows = [], browY = C ? 1.955 : 1.86;
  for (const s of [-1, 1]) {
    const eye = C ? bigEye(C, s) : new THREE.Group();
    if (!C) {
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
    }
    if (C && C.noEyes) eye.position.z -= 0.3; // under the hair
    upper.add(eye); headParts.push(eye); eyes.push(eye);
    // thin curved eyebrow
    const brow = new THREE.Mesh(new THREE.BoxGeometry(C ? 0.19 : 0.14, C ? 0.04 : 0.022, 0.015), basic(C ? C.hair : COLORS.hair[hair]));
    brow.position.set(s * 0.21, browY, C ? (C.noEyes ? 0.3 : 0.57) : 0.58);
    brow.userData.side = s;
    upper.add(brow); headParts.push(brow); brows.push(brow);
    // bigger pink cheek, placed under the eye
    const cheek = new THREE.Mesh(new THREE.CircleGeometry(0.1, 20), basic(0xff9ab8, { transparent: true, opacity: C ? 0.3 : 0.6 }));
    cheek.position.set(s * (C ? 0.36 : 0.32), C ? 1.52 : 1.56, C ? 0.485 : 0.5);
    cheek.rotation.y = s * 0.6;
    upper.add(cheek); headParts.push(cheek);
    if (grownup) {
      const glass = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.014, 8, 22), basic(0x3b3560));
      glass.position.set(s * 0.21, 1.72, 0.61); glass.scale.z = 0.4;
      upper.add(glass); headParts.push(glass);
    }
  }
  const nose = mesh(new THREE.SphereGeometry(0.03, 10, 8), lambert((C ? C.skin : COLORS.skin[skin]) - 0x0a1418), 0, 1.6, 0.62);
  if (C) nose.geometry = new THREE.SphereGeometry(0.05, 14, 12);
  nose.scale.set(1, 0.9, 0.9);
  nose.name = 'nose';
  upper.add(nose); headParts.push(nose);
  const smile = (C && bigSmile(character)) || new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.017, 8, 20, Math.PI), basic(0x6b2d3c));
  if (smile.isMesh) { smile.rotation.z = Math.PI; smile.position.set(0, 1.5, 0.6); }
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
    /** Makes the whole arm k times as long (1 = normal). */
    arm.userData.setLength = (k) => {
      if (arm.userData.length === k) return;
      for (const [part, end, y] of [[arm, forearm, -0.43], [forearm, hand, -0.4]]) {
        part.children.forEach((o) => { if (o.userData.y0 !== undefined) { o.position.y = o.userData.y0 * k; o.scale.y = k; } });
        end.position.y = y * k;
      }
      arm.userData.length = k;
    };
    for (const part of [arm, forearm]) part.children.forEach((o) => { if (o.isMesh) o.userData.y0 = o.position.y; });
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
    const scrubMat = lambert(scrubColor);
    // top (covers the shirt)
    const top = mesh(new THREE.CapsuleGeometry(0.36, 0.6, 8, 20), scrubMat, 0, 0.5, 0);
    top.scale.set(1.15, 1, 0.88); upper.add(top);
    // teal shoulder balls to hide the gap between arms and torso
    for (const s of [-1, 1]) upper.add(mesh(new THREE.SphereGeometry(0.15, 14, 12), scrubMat, s * 0.42, 0.92, 0));
    for (const a of arms) {
      const fullSleeve = mesh(new THREE.CapsuleGeometry(0.12, 0.3, 4, 12), scrubMat, 0, -0.22, 0);
      a.add(fullSleeve);
      const sleeve = mesh(new THREE.CapsuleGeometry(0.15, 0.15, 4, 12), scrubMat, 0, -0.1, 0);
      sleeve.scale.set(1, 1, 1); a.add(sleeve);
      // thin darker cuff

    }
    waist.push(makeHips(scrubMat, 0.92));
    legs.forEach(({ leg, shin: lower }) => {
      // thigh (wraps the upper leg)
      const thigh = mesh(new THREE.CylinderGeometry(0.19, 0.18, 0.55, 18), scrubMat, 0, -0.4, 0);
      leg.add(thigh);
      // shin (wraps the lower leg, slightly narrower)
      const shin = mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.5, 18), scrubMat, 0, -0.36, 0);
      lower.add(shin);
    });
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
    upper.add(mesh(new THREE.BoxGeometry(0.09, 0.14, 0.008), basic(0xffffff), 0.22, 0.66, 0.34));
    upper.add(mesh(new THREE.BoxGeometry(0.05, 0.015, 0.005), basic(COLORS.green), 0.22, 0.68, 0.345));
    upper.add(mesh(new THREE.BoxGeometry(0.015, 0.05, 0.005), basic(COLORS.green), 0.22, 0.68, 0.345));
  }
    if (cape) {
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
    capeMesh.position.set(0, 1.02 - H / 2, -0.1);
    upper.add(capeMesh);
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

  const wear = C ? dress(character, { upper, arms, legs, waist, kneeAnchor, forearmMid, addHead: (o) => { upper.add(o); headParts.push(o); } }) : null;
  if (wear) wear.sit(false);

  // The whole head is one group. The head is much bigger than the body, so for a kid lying on the back it comes
  // forward a little: then the back AND the head both rest on the ground.
  const headGroup = new THREE.Group(); upper.add(headGroup);
  headGroup.add(...headParts, anchors.forehead, anchors.mouth, anchors.ear);
  const setLying = (k) => headGroup.position.set(0, -0.14 * k, (0.43 + (C && C.back ? C.back : 0)) * k);

  waist.forEach((w) => { w.userData.y = w.position.y; g.add(w); });
  g.scale.setScalar(scale);

  // ---------- behaviour ----------
  const BROW = { happy: [0.08, 0.0], sad: [0.35, 0.02], worried: [0.45, 0.04], ouch: [0.35, 0.06] };
  function setMood(mood) {
    smile.visible = mood === 'happy';
    frown.visible = mood === 'sad' || mood === 'worried';
    oh.visible = mood === 'ouch';
    eyes.forEach((e) => e.scale.set(1, mood === 'ouch' ? 0.35 : 1, 1));
    const [tilt, lift] = BROW[mood] || BROW.happy;
    brows.forEach((b) => { b.rotation.z = -b.userData.side * tilt; b.position.y = browY + lift; });
    g.userData.mood = mood;
  }
  setMood('happy');

  // ---------- walking: whenever the kid moves over the ground, the legs take real steps ----------
  // The standing foot moves back exactly as fast as the body moves forward, so it stays on one spot of the floor.
  let gait = 0, drop = 0, step = 0, seen = null; // gait: 0 standing .. 1 walking, step: place in the left-right cycle (0..1)
  const was = new THREE.Vector3();
  function setHeight() { legs.forEach(({ leg }) => (leg.position.y = HIP - drop)); waist.forEach((w) => (w.position.y = w.userData.y - drop)); }
  function walkLegs(time) {
    const dt = seen === null ? 0 : time - seen, p = g.position;
    const dx = (p.x - was.x) / g.scale.x, dz = (p.z - was.z) / g.scale.x, far = Math.hypot(dx, dz), speed = dt > 0 ? far / dt : 0;
    seen = time; was.copy(p);
    if (dt <= 0 || dt > 0.5 || g.userData.sitting) return;
    const upright = Math.abs(g.rotation.x) < 0.2 && Math.abs(g.rotation.z) < 0.2;
    const moving = upright && far < 1.6 && speed > 0.3 && speed < 14;
    if (!moving && gait === 0) return;
    gait += ((moving ? 1 : 0) - gait) * Math.min(1, dt * (moving ? 16 : 10));
    if (!moving && gait < 0.03) gait = 0;
    const cycle = Math.min(2.5, Math.max(1.3, 0.9 + speed * 0.28)), stand = Math.min(0.6, 1 / cycle); // two steps; the part of it a foot is down
    if (moving) {
      const ahead = dx * Math.sin(g.rotation.y) + dz * Math.cos(g.rotation.y);
      step = (step + (ahead < -0.4 * far ? -1 : 1) * far / cycle + 1) % 1;
      walkLegs.cycle = cycle; walkLegs.stand = stand;
    }
    const down = walkLegs.stand, half = walkLegs.cycle * down / 2;
    drop = gait * (0.125 - 0.03 * Math.cos(step * Math.PI * 4));
    setHeight();
    legs.forEach(({ leg, shin, foot }, i) => {
      const at = (step + i * 0.5) % 1, air = at > down ? (at - down) / (1 - down) : 0;
      const z = gait * (air ? -half + 2 * half * (air * air * (3 - 2 * air)) : half * (1 - 2 * at / down));
      const y = HIP - drop - 0.1 - gait * Math.sin(air * Math.PI) * 0.26;
      const d = Math.min(Math.hypot(z, y), THIGH + ANKLE - 0.002);
      const lift = Math.acos(THREE.MathUtils.clamp((THIGH * THIGH + d * d - ANKLE * ANKLE) / (2 * THIGH * d), -1, 1));
      const bend = Math.PI - Math.acos(THREE.MathUtils.clamp((THIGH * THIGH + ANKLE * ANKLE - d * d) / (2 * THIGH * ANKLE), -1, 1));
      const fwd = Math.atan2(z, y) + lift;
      leg.rotation.x = gait ? -fwd : 0; shin.rotation.x = gait ? bend : 0;
      foot.rotation.x = gait ? fwd - bend + gait * Math.sin(air * Math.PI) * 0.5 : 0;
      const a = arms[i]; // each arm swings against its own leg
      if (!g.userData.busyArms && !(a === armR && g.userData.armRHeld)) {
        a.rotation.x = z * 1.1;
        a.userData.forearm.rotation.x = a.userData.restBend - gait * Math.min(0.9, speed * 0.16);
      }
    });
  }

  /** Kneels down on both knees, sitting back on the heels (k: 0 standing .. 1 kneeling). The kid stays at the same place. */
  function setKneel(k) {
    if (k <= 0) { setSit(false); return; }
    const lean = 0.7 * k;
    gait = 0; drop = (HIP - THIGH * Math.cos(0.7) - 0.13) * k; setHeight(); upper.position.y = HIP - drop;
    legs.forEach(({ leg, shin, foot }) => { leg.rotation.x = -lean; shin.rotation.x = (Math.PI / 2 + 0.7) * k; foot.rotation.x = 1.1 * k; });
    g.userData.sitting = true; if (wear) wear.sit(true);
  }

  /** Sits the kid down on a seat (thighs forward, knees bent). Move the whole kid down by about 0.56 when sitting. */
  function setSit(on) {
    legs.forEach(({ leg, shin }) => { leg.rotation.x = on ? -Math.PI / 2 : 0; shin.rotation.x = on ? Math.PI / 2 : 0; });
    legs.forEach(({ foot }) => { foot.rotation.x = 0; });
    gait = 0; drop = 0; setHeight();
    g.userData.sitting = on; if (wear) wear.sit(on);
  }

  function setHand(side, pose) {
    const arm = side === 'L' ? armL : armR;
    arm.userData.hand.userData.posed = false; arm.userData.setLength(1);
    poseHand(arm.userData.hand, arm.userData.side, pose);
  }
  setHand('L', 'relaxed'); setHand('R', 'relaxed');

  let blinkAt = 2 + Math.random() * 3;
  const phase = Math.random() * 6;
  function update(time) {
    if (wear && wear.tick) wear.tick();
    upper.position.y = HIP - drop + Math.sin(time * 2 + phase) * 0.02;
    if (!g.userData.busyArms) {
      armL.rotation.z = -0.1 - Math.sin(time * 2 + phase) * 0.02;
      armL.userData.forearm.rotation.x = armL.userData.restBend;
      if (!g.userData.armRHeld) { armR.rotation.z = 0.1 + Math.sin(time * 2 + phase) * 0.02; armR.userData.forearm.rotation.x = armR.userData.restBend; }
    }
    // arms at rest: palms face the legs and thumbs point forward; a busy hand turns back to do its job
    for (const a of [armL, armR]) {
      const resting = !g.userData.busyArms && !(a === armR && g.userData.armRHeld);
      const turn = resting ? -a.userData.side * 1.25 : 0, h = a.userData.hand;
      if (resting && h.userData.posed) { h.userData.posed = false; a.userData.setLength(1); }
      if (h.userData.posed) continue;          // holding something (see reach.js)
      h.rotation.y += (turn - h.rotation.y) * 0.2; h.rotation.x *= 0.8; h.rotation.z *= 0.8;
    }
    walkLegs(time);
    if (time > blinkAt) {
      const k = (time - blinkAt) / 0.14;
      const base = g.userData.mood === 'ouch' ? 0.35 : 1;
      eyes.forEach((e) => (e.scale.y = k < 1 ? base * 0.1 : base));
      if (k >= 1) blinkAt = time + 2 + Math.random() * 3;
    }
  }

  g.userData = {
    upper, armL, armR, legs, nose, knee: kneeAnchor, head, headParts, anchors, setMood, setHand, setSit, setKneel, setLying, update, mood: 'happy', baseScale: scale, character,
    setHeadVisible: (v) => { headParts.forEach((p) => (p.visible = v)); if (v) setMood(g.userData.mood); },
  };
  return g;
}

/** How high above the ground a lying kid's middle is (at scale 1). */
export const LIE_UP = 0.27;

/** The grown-up helper: taller, with glasses. */
export const makeGrownup = (shirt = 4) => makeKid({ skin: 1, hair: 1, shirt, scale: 1.25, grownup: true });

/** A real doctor: white coat, stethoscope and a cap with a green cross. */
export const makeDoctor = (girl = false) => makeKid({ skin: 1, hair: 3, shirt: 0, scale: 1.25, grownup: true, girl, outfit: 'coat', hat: 'cap', hairStyle: girl ? 1 : 0 });
