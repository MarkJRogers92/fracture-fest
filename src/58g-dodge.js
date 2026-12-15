// ================= HUD DODGE =================
// A panel that floats over the scene steps aside while the rider, or the spot the rider is
// about to land on, is behind it, so the HUD never hides the crash it describes. Once it has
// stepped aside it stays aside for a moment, so it does not blink as the rider skims its edge.
// Call it once the camera has moved for the frame, so it sees what the player will see.
// The panel's box is read every few frames only, to keep layout reads out of the frame loop.
const Dodge = (() => {
  // The rider's limbs reach well past the pelvis and head, so those points keep a wide berth;
  // a landing marker counts only once it is actually under the panel's edge.
  const HOLD = 0.45, BODY = 24, SPOT = 8, REFRESH = 8;
  const v = new THREE.Vector3(), boxes = new WeakMap();
  function box(el) {
    let b = boxes.get(el);
    if (!b || b.hidden !== el.hidden || ++b.age >= REFRESH) {
      const canvas = renderer.domElement;
      b = { rect: el.getBoundingClientRect(), W: canvas.clientWidth, H: canvas.clientHeight, hidden: el.hidden, age: 0, until: b?.until ?? -1 };
      boxes.set(el, b);
    }
    return b;
  }
  function seen(p, b, m) {
    if (!p) return false;
    v.copy(p).project(camera);
    if (v.z >= 1) return false;
    const x = (v.x + 1) / 2 * b.W, y = (1 - v.y) / 2 * b.H, r = b.rect;
    return x > r.left - m && x < r.right + m && y > r.top - m && y < r.bottom + m;
  }
  // body: world points on the rider; spots: landing points; clock: seconds on the game clock
  function over(el, clock, body, spots = []) {
    const b = box(el);
    if (b.hidden || b.rect.width < 1) return false;
    if (body.some(p => seen(p, b, BODY)) || spots.some(p => seen(p, b, SPOT))) b.until = clock + HOLD;
    return clock < b.until;
  }
  // a new run starts with every panel in place
  function reset(el) { const b = boxes.get(el); if (b) b.until = -1; }
  return { over, reset };
})();
