// Raycaster-based hovering, clicking AND dragging on the 3D items.
// A press on an item begins a drag: the item follows the cursor along a horizontal
// plane at its own y. Releasing the pointer (anywhere) fires onPick for that item - // the player gets the feeling of carrying the item to the patient, and the usual
// action animation then plays. A press that doesn't land on an item falls through
// to OrbitControls so the camera can still be orbited.
import * as THREE from 'three';

export function createPicker(canvas, camera, { getTargets, onHover, onPick, controls }) {
  const ray = new THREE.Raycaster();
  const mouse = new THREE.Vector2();
  const plane = new THREE.Plane();
  const planePt = new THREE.Vector3();
  let hovered = null;
  let drag = null;   // { obj, offset, origin }

  function setMouse(ev) {
    const r = canvas.getBoundingClientRect();
    mouse.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
  }

  function pickAt(ev) {
    setMouse(ev);
    ray.setFromCamera(mouse, camera);
    const targets = getTargets();
    if (!targets.length) return null;
    const hits = ray.intersectObjects(targets, true);
    for (const h of hits) {
      let o = h.object;
      while (o && !targets.includes(o)) o = o.parent;
      if (o) return o;
    }
    return null;
  }

  function cursorOnPlane(ev) {
    setMouse(ev);
    ray.setFromCamera(mouse, camera);
    return ray.ray.intersectPlane(plane, planePt);
  }

  canvas.addEventListener('pointermove', (ev) => {
    if (drag) {
      const hit = cursorOnPlane(ev);
      if (hit) drag.obj.position.set(hit.x - drag.offset.x, drag.obj.position.y, hit.z - drag.offset.z);
      return;
    }
    const t = pickAt(ev);
    if (t !== hovered) {
      hovered = t;
      canvas.style.cursor = t ? 'grab' : 'default';
      onHover(t);
    }
  });

  canvas.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0) return;
    const t = pickAt(ev);
    if (!t) return;
    // Begin a drag on the item (keep its y as the drag plane)
    const p = new THREE.Vector3();
    t.getWorldPosition(p);
    plane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 1, 0), p);
    const hit = cursorOnPlane(ev);
    drag = {
      obj: t,
      offset: hit ? new THREE.Vector3(hit.x - t.position.x, 0, hit.z - t.position.z) : new THREE.Vector3(),
      origin: t.position.clone(),
    };
    canvas.style.cursor = 'grabbing';
    if (controls) { drag.ctrlEnabled = controls.enabled; controls.enabled = false; }
    try { canvas.setPointerCapture(ev.pointerId); } catch (e) { /* older browsers */ }
    ev.preventDefault();
    ev.stopPropagation();
  });

  function endDrag(ev) {
    if (!drag) return;
    const picked = drag.obj;
    const ctrl = drag.ctrlEnabled;
    // Return the visual to its tray slot; the action animation takes over from there
    picked.position.copy(drag.origin);
    drag = null;
    canvas.style.cursor = hovered ? 'grab' : 'default';
    if (controls && ctrl !== undefined) controls.enabled = ctrl;
    try { canvas.releasePointerCapture(ev.pointerId); } catch (e) { /* fine */ }
    onPick(picked);
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  // ------ global keyboard: number keys pick the Nth item on the tray ------
  window.addEventListener('keydown', (ev) => {
    const targets = getTargets();
    if (!targets.length) return;
    // 1..9 -> item index 0..8 (if present)
    if (ev.key >= '1' && ev.key <= '9') {
      const i = +ev.key - 1;
      if (i < targets.length) { onPick(targets[i]); ev.preventDefault(); }
    }
  });
}
