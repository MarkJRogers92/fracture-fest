// ================= VISIBLE WIND =================
// The Daily Drill's and Iron Patient's crosswind pushes the rider in the air. These streaks show it: pale gusts
// drift across the view, faster and thicker the stronger the wind, so you can see which way to lean before you
// launch and while you fly. Purely visual.
const Wind = (() => {
  const N = 70, BOX = { x: 22, y: 7, z: 22 };
  const pos = new Float32Array(N * 6), seeds = Array.from({ length: N }, () => ({ x: Math.random(), y: Math.random(), z: Math.random(), len: 0.7 + Math.random() * 1.1, sp: 0.75 + Math.random() * 0.5 }));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const material = new THREE.LineBasicMaterial({ color: 0xe8f4ff, transparent: true, opacity: 0, depthWrite: false, fog: false });
  const lines = new THREE.LineSegments(geometry, material);
  lines.frustumCulled = false; lines.renderOrder = 4; lines.visible = false;
  scene.add(lines);
  const focus = new THREE.Vector3(), ahead = new THREE.Vector3();
  let shown = 0;

  // the crosswind on this run, if any: the drill's on its own stage, or Iron Patient's
  function current() {
    if (!isSafety()) return 0;
    if (Drill.active && Drill.active.course === activeCourse.id) return Drill.active.wind || 0;
    return Iron.active ? Iron.wind : 0;
  }

  function update(dt) {
    const w = Replay.active ? 0 : current();
    const want = w ? Math.min(0.5, 0.22 + Math.abs(w) * 0.07) : 0;
    shown += Math.sign(want - shown) * Math.min(Math.abs(want - shown), dt * 1.5);
    lines.visible = shown > 0.005;
    if (!lines.visible) return;
    material.opacity = shown;
    // the gusts fill a box a few metres in front of the camera, wherever it looks
    camera.getWorldDirection(ahead);
    focus.copy(camera.position).addScaledVector(ahead, 10);
    const speed = w * 3.2, dir = Math.sign(w) || 1, active = Math.round(N * Math.min(1, 0.45 + Math.abs(w) * 0.16));
    for (let i = 0; i < N; i++) {
      const s = seeds[i];
      s.x = (s.x + speed * s.sp * dt / BOX.x + 1) % 1;
      s.y = (s.y + Math.sin(performance.now() / 900 + i) * dt * 0.01 + 1) % 1;
      const o = i * 6;
      if (i >= active) { pos.fill(0, o, o + 6); continue; }
      // wrap around the focus, so the box follows the camera without the streaks jumping with it
      const wrap = (v, c, size) => c + (((v * size - c) % size) + size) % size - size / 2;
      const x = wrap(s.x, focus.x, BOX.x), y = focus.y - 1.5 + s.y * BOX.y, z = wrap(s.z, focus.z, BOX.z);
      // none right in front of the lens, where a streak reads as rain
      if (Math.hypot(x - camera.position.x, y - camera.position.y, z - camera.position.z) < 4.5) { pos.fill(0, o, o + 6); continue; }
      pos[o] = x; pos[o + 1] = y; pos[o + 2] = z;
      pos[o + 3] = x - dir * s.len * Math.min(1.6, 0.5 + Math.abs(w) * 0.3); pos[o + 4] = y; pos[o + 5] = z;
    }
    geometry.attributes.position.needsUpdate = true;
  }

  return { update, current, get shown() { return lines.visible ? shown : 0; } };
})();
