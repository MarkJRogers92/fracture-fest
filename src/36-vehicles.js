// ================= RIDES (shopping cart / hospital wheelchair) =================
// The shopping cart is built in 30-rider.js. The wheelchair shares the same physics body, injury
// pipeline, replay and report; it swaps the visuals inside cartGroup, the colliders, the seat pose
// and the handling numbers below.
const Vehicles = (() => {
  const STORE_KEY = 'ff-ride-v1';
  const cartParts = [...cartGroup.children];
  const cartSeat = Object.fromEntries(Object.entries(SEAT_POSE).map(([k, q]) => [k, q.clone()]));
  const cartRider = RIDER_IN_CART.clone();

  // ---------- wheelchair visuals (cart space: +z forward, y up, wheels on y=0) ----------
  const REAR_R = 0.3, REAR_X = 0.3, REAR_Z = -0.12, CASTER_R = 0.06, CASTER_X = 0.2, CASTER_Z = 0.38;
  const chair = new THREE.Group(); chair.visible = false; cartGroup.add(chair);
  const spinning = [];   // rear wheel groups (rotate about x)
  const casters = [];    // caster wheels
  {
    const frameM = std(0xb8c0c8, 0.32, 0.9), sling = std(0x2a5f7a, 0.85, 0), tireM = std(0x1d1f22, 0.85), rimM = std(0x9aa3ab, 0.3, 0.85), padM = std(0x222428, 0.7);
    chair.userData.paint = { frame: frameM, accent: sling };   // repainted by Unlocks
    const tubes = [];
    const tube = (a, b, r = 0.012) => { const c = capsuleBetween(a, b, r); const g = new THREE.CylinderGeometry(r, r, c.len, 10, 1); g.applyQuaternion(c.q); g.translate(c.mid.x, c.mid.y, c.mid.z); tubes.push(g); };
    for (const sx of [-1, 1]) {
      const x = sx * 0.23;
      tube(V3(x, 0.5, -0.2), V3(x, 0.5, 0.25));                  // seat rail
      tube(V3(x, 0.5, -0.2), V3(x, 0.96, -0.25));                 // back post
      tube(V3(x, 0.96, -0.25), V3(x, 0.98, -0.34), 0.013);        // push handle
      tube(V3(x, 0.5, 0.25), V3(x * 0.85, 0.36, CASTER_Z - 0.01));// down tube to caster
      tube(V3(x, 0.36, -0.12), V3(x * 0.85, 0.36, CASTER_Z - 0.01)); // lower rail
      tube(V3(x, 0.5, -0.12), V3(x, 0.36, -0.12));                // axle post
      tube(V3(x, 0.5, 0.22), V3(sx * 0.15, 0.13, 0.46), 0.01);    // footrest hanger
      tube(V3(sx * 0.255, 0.5, -0.16), V3(sx * 0.255, 0.68, -0.16), 0.01); // armrest posts
      tube(V3(sx * 0.255, 0.5, 0.1), V3(sx * 0.255, 0.68, 0.1), 0.01);
      tube(V3(x * 0.85, 0.36, CASTER_Z - 0.01), V3(x * 0.85, CASTER_R + 0.04, CASTER_Z), 0.01); // caster fork stem
    }
    tube(V3(-0.23, 0.36, -0.02), V3(0.23, 0.49, 0.14), 0.01); tube(V3(0.23, 0.36, -0.02), V3(-0.23, 0.49, 0.14), 0.01); // cross brace
    tube(V3(-REAR_X, REAR_R, REAR_Z), V3(REAR_X, REAR_R, REAR_Z), 0.011);                                            // axle
    const frame = new THREE.Mesh(mergeGeometries(tubes), frameM); frame.castShadow = true; chair.add(frame);
    const seat = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.035, 0.44, 2, 0.012), sling); seat.position.set(0, 0.5, 0.02); seat.castShadow = true; chair.add(seat);
    const back = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.36, 0.025, 2, 0.01), sling); back.position.set(0, 0.76, -0.225); back.rotation.x = -0.1; back.castShadow = true; chair.add(back);
    for (const sx of [-1, 1]) {
      const pad = new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.03, 0.3, 2, 0.012), padM); pad.position.set(sx * 0.255, 0.695, -0.03); chair.add(pad);
      const grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.017, 0.07, 4, 10), padM); grip.rotation.x = Math.PI / 2 - 0.2; grip.position.set(sx * 0.23, 0.985, -0.35); chair.add(grip);
      const foot = new THREE.Mesh(new RoundedBoxGeometry(0.15, 0.014, 0.11, 2, 0.005), padM); foot.position.set(sx * 0.13, 0.125, 0.47); foot.castShadow = true; chair.add(foot);
      // rear wheel: tyre, push rim, hub and spokes, all spinning together
      const wheel = new THREE.Group(); wheel.position.set(sx * REAR_X, REAR_R, REAR_Z);
      const tyre = new THREE.Mesh(new THREE.TorusGeometry(REAR_R - 0.016, 0.017, 10, 40).rotateY(Math.PI / 2), tireM); tyre.castShadow = true;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(REAR_R - 0.035, 0.006, 6, 40).rotateY(Math.PI / 2), rimM);
      const pushRim = new THREE.Mesh(new THREE.TorusGeometry(REAR_R - 0.045, 0.008, 6, 36).rotateY(Math.PI / 2), frameM); pushRim.position.x = sx * 0.035;
      const spokes = [];
      for (let i = 0; i < 12; i++) spokes.push(new THREE.CylinderGeometry(0.0022, 0.0022, REAR_R - 0.05, 4).translate(0, (REAR_R - 0.05) / 2, 0).rotateX(i / 12 * Math.PI * 2));
      const spokeMesh = new THREE.Mesh(mergeGeometries(spokes), rimM);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 12).rotateZ(Math.PI / 2), rimM);
      wheel.add(tyre, rim, pushRim, spokeMesh, hub); chair.add(wheel); spinning.push(wheel);
      const caster = new THREE.Group(); caster.position.set(sx * CASTER_X, CASTER_R, CASTER_Z);
      const ct = new THREE.Mesh(new THREE.CylinderGeometry(CASTER_R, CASTER_R, 0.03, 18).rotateZ(Math.PI / 2), tireM); ct.castShadow = true;
      const ch = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.05, 0.012), rimM);
      caster.add(ct, ch); chair.add(caster); casters.push(caster);
    }
  }

  // Seated upright, feet on the footrests, arms still up for the "wheee".
  const chairSeat = {
    ...cartSeat,
    pelvis: qE(-0.05, 0, 0), chest: qE(-0.12, 0, 0), head: qE(-0.05, 0, 0),
    thighL: qE(-1.5, 0, 0.06), shinL: qE(-0.22, 0, 0.02), footL: qE(0.05, 0, 0),
    thighR: qE(-1.5, 0, -0.06), shinR: qE(-0.22, 0, -0.02), footR: qE(0.05, 0, 0),
  };

  // ---------- definitions ----------
  // steer: multiplier on the existing sideways lean impulse. yaw: extra turning torque (N·m) so the
  // chair pivots like a real wheelchair. grip: how fast its big wheels cancel sideways sliding (per
  // second), so turning bends the path instead of just spinning. angularDamping: lower spins more freely.
  const RIDES = {
    cart: { id: 'cart', name: 'Shopping cart', speed: 1, steer: 1, yaw: 0, angularDamping: 0.2, rider: cartRider, seat: cartSeat, show: cartParts },
    // huckSpin: forward somersault (rad/s) added on a perfect bail; without it the seated rider floats down and lands softly
    wheelchair: { id: 'wheelchair', name: 'Wheelchair', speed: 1, steer: 1.0, yaw: 2.0, grip: 7, angularDamping: 0.08, huckSpin: 3, rider: V3(0, 0.62, 0.0), seat: chairSeat, show: [chair], colliders: chairColliders },
  };
  let current = RIDES.cart;
  try { const id = localStorage.getItem(STORE_KEY); if (Object.hasOwn(RIDES, id)) current = RIDES[id]; } catch {}

  function colliders() { return current.colliders?.() ?? null; }

  function chairColliders() {
    // Thin cylinders rolling on flat boxes wobble in Rapier, so small balls under each rear wheel carry the
    // chair on the flat. The full wheel sits 1.5 cm higher and only touches step noses, kerbs and walls.
    const wheel = x => RAPIER.ColliderDesc.cylinder(0.022, REAR_R).setRotation({ x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 }).setTranslation(x, REAR_R + 0.015, REAR_Z);
    const contact = x => RAPIER.ColliderDesc.ball(0.08).setTranslation(x, 0.08, REAR_Z);
    // mass 1 marks a low-friction rolling contact, the same convention the cart's casters use
    return [
      [contact(-REAR_X), 1], [contact(REAR_X), 1], [wheel(-REAR_X), 1], [wheel(REAR_X), 1],
      [RAPIER.ColliderDesc.ball(CASTER_R).setTranslation(-CASTER_X, CASTER_R, CASTER_Z), 1], [RAPIER.ColliderDesc.ball(CASTER_R).setTranslation(CASTER_X, CASTER_R, CASTER_Z), 1],
      [RAPIER.ColliderDesc.cuboid(0.23, 0.02, 0.22).setTranslation(0, 0.5, 0.02), 4],
      [RAPIER.ColliderDesc.cuboid(0.23, 0.18, 0.015).setTranslation(0, 0.76, -0.225), 2],
      [RAPIER.ColliderDesc.cuboid(0.015, 0.09, 0.15).setTranslation(-0.255, 0.6, -0.03), 1.5], [RAPIER.ColliderDesc.cuboid(0.015, 0.09, 0.15).setTranslation(0.255, 0.6, -0.03), 1.5],
      // No footrest collider: a plate 11 cm off the ground snagged the first step and flung the rider every time.
    ];
  }

  function apply() {
    for (const ride of Object.values(RIDES)) for (const obj of ride.show) obj.visible = ride === current;
    RIDER_IN_CART.copy(current.rider);
    for (const [k, q] of Object.entries(current.seat)) SEAT_POSE[k].copy(q);   // BRACE_POSE shares the untouched leg entries
  }

  function set(id, persist = true) {
    if (!Object.hasOwn(RIDES, id)) return false;
    if (persist) { try { localStorage.setItem(STORE_KEY, id); } catch {} }
    if (RIDES[id] === current) return false;
    current = RIDES[id];
    apply();
    return true;
  }

  // Cart wheel phase is "distance / cart wheel radius"; the chair's rear wheels are bigger.
  onWheelPhase = phase => {
    if (current.id !== 'wheelchair') return;
    const a = phase * CART_WHEEL_RADIUS;
    for (const w of spinning) w.rotation.x = (a / REAR_R) % (Math.PI * 2);
    for (const c of casters) c.children[0].rotation.x = (a / CASTER_R) % (Math.PI * 2);
  };

  // Called every physics substep while the rider is aboard. Only rides with grip do anything.
  const _right = V3(), _rq = new THREE.Quaternion();
  function step(h) {
    if (!current.grip || G.state !== 'rolling') return;
    const v = cartBody.linvel();
    if (Math.abs(v.y) > 1.5) return;                       // airborne or dropping down steps
    const r = cartBody.rotation();
    _right.set(1, 0, 0).applyQuaternion(_rq.set(r.x, r.y, r.z, r.w));
    const lateral = v.x * _right.x + v.z * _right.z;
    const k = Math.min(1, current.grip * h) * cartBody.mass() * lateral;
    cartBody.applyImpulse({ x: -_right.x * k, y: 0, z: -_right.z * k }, true);
  }

  apply();
  return { set, colliders, step, get current() { return current; }, list: () => Object.values(RIDES) };
})();
