// Arm reaching: a two-bone solver, so a hand really lands on the spot a scene is about.
import * as THREE from 'three';

const Y_DOWN = new THREE.Vector3(0, -1, 0);

/** Rotations for the upper arm (qa) and forearm (qf) that bring a kid's hand to the world point Tw. */
export function ikQuats(kid, side, Tw, L2 = 0.46, L1 = kid.userData['arm' + side].userData.L1) {
  const arm = side === 'L' ? kid.userData.armL : kid.userData.armR, ud = arm.userData;
  const T = arm.parent.worldToLocal(Tw.clone());
  const Sh = arm.position;
  const v = T.clone().sub(Sh); const vh = v.clone().normalize();
  const d = Math.min(Math.max(v.length(), 0.2), (L1 + L2) * 0.995);
  const cosA = THREE.MathUtils.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1), alpha = Math.acos(cosA);
  const pole = new THREE.Vector3(ud.side * 0.6, -1, -0.4); pole.addScaledVector(vh, -pole.dot(vh));
  if (pole.lengthSq() < 1e-4) pole.set(0, -1, 0); pole.normalize();
  const E = Sh.clone().addScaledVector(vh, L1 * cosA).addScaledVector(pole, L1 * Math.sin(alpha));
  const qa = new THREE.Quaternion().setFromUnitVectors(Y_DOWN, E.clone().sub(Sh).normalize());
  const Tc = Sh.clone().addScaledVector(vh, d);
  const qf = new THREE.Quaternion().setFromUnitVectors(Y_DOWN, Tc.sub(E).normalize().applyQuaternion(qa.clone().invert()));
  return { qa, qf };
}

// ---- holding things properly: the wrist turns too, so the palm and the fingers face the right way ----
// palm / fingers: where they point, seen from the kid's own chest (x is mirrored for the other arm)
// point: the spot of the hand (between the fingertips, or the front of the phone) that must land on the target
export const HOLDS = {
  phone: { pose: 'hold', palm: [-0.91, 0, -0.41], fingers: [0.05, 1, -0.12], point: [0, -0.15, 0.1] },
  nose: { pose: 'pinch', palm: [-0.12, 0.1, -1], fingers: [-0.92, 0.4, 0], point: [0.058, -0.157, 0.112] },
};
/** World points for the two holds above. */
export const earSpot = (kid, side = 'R') => kid.userData.upper.localToWorld(new THREE.Vector3(side === 'L' ? -0.6 : 0.6, 1.62, 0.27));
export const noseSpot = (kid) => kid.userData.nose.getWorldPosition(new THREE.Vector3());

/** Like ikQuats, plus a rotation for the hand (qh). `hold` is one of HOLDS, `at` the world point to touch. */
export function holdQuats(kid, side, at, hold) {
  const s = side === 'L' ? -1 : 1, upper = kid.userData.upper;
  const v = ([x, y, z]) => new THREE.Vector3(x * s, y, z);
  const z = v(hold.palm).normalize(), f = v(hold.fingers), y = f.addScaledVector(z, -f.dot(z)).normalize().negate();
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z));
  const wrist = upper.worldToLocal(at.clone()).sub(v(hold.point).applyQuaternion(q));
  // these kids have big heads and short arms: the arm grows a little when it cannot quite reach
  const arm = kid.userData['arm' + side], L1 = arm.userData.L1, grow = THREE.MathUtils.clamp(wrist.distanceTo(arm.position) / ((L1 + 0.4) * 0.97), 1, 1.3);
  const { qa, qf } = ikQuats(kid, side, upper.localToWorld(wrist), 0.4 * grow, L1 * grow);
  return { qa, qf, grow, qh: qa.clone().multiply(qf).invert().multiply(q) };
}

/** Moves an arm along: from the rotations it had (a0, f0, h0) to the ones in q, e = 0..1. */
export function moveArm(kid, side, from, q, e) {
  const a = kid.userData['arm' + side], f = a.userData.forearm, h = a.userData.hand;
  a.quaternion.slerpQuaternions(from.a, q.qa, e); f.quaternion.slerpQuaternions(from.f, q.qf, e);
  if (q.qh) { a.userData.setLength(1 + (q.grow - 1) * e); h.userData.posed = true; h.quaternion.slerpQuaternions(from.h, q.qh, e); }
}
export const armNow = (kid, side) => { const a = kid.userData['arm' + side]; return { a: a.quaternion.clone(), f: a.userData.forearm.quaternion.clone(), h: a.userData.hand.quaternion.clone() }; };
