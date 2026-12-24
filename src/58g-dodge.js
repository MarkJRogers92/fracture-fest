// Check the current camera after it moves. Use the same viewport as the game canvas.
// Keep the panel out of the way briefly when the rider skims its edge.
const Dodge = (() => {
  const HOLD = 0.45, BODY = 24, SPOT = 8;
  const v = new THREE.Vector3(), size = new THREE.Vector2(), until = new WeakMap();
  function seen(p, r, margin) {
    v.copy(p).project(camera);
    if (v.z < -1 || v.z > 1) return false;
    const x = (v.x + 1) * size.x / 2, y = (1 - v.y) * size.y / 2;
    return x >= r.left - margin && x <= r.right + margin && y >= r.top - margin && y <= r.bottom + margin;
  }
  function over(el, rect, spot, drop) {
    if (!rect.width || !rect.height) return false;
    renderer.getSize(size);
    if (seen(RV.pelvis.g.position, rect, BODY) || seen(RV.head.g.position, rect, BODY) ||
        (spot && seen(spot, rect, SPOT)) || (drop && seen(drop, rect, BODY))) {
      until.set(el, G.simT + (drop ? .12 : HOLD));
    }
    return G.simT < (until.get(el) ?? -1);
  }
  return { over, reset: el => until.delete(el) };
})();
