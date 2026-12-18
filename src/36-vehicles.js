// ================= RIDES (shopping cart, wheelchair, kids' wagon, office chair, hospital gurney, mobility scooter) =================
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

  // Seated upright, feet on the footrests, hands near the armrests/push rims.
  const chairSeat = {
    ...cartSeat,
    upperArmL: qE(-0.32, 0, 0.24), forearmL: qE(-1.28, 0, -0.06),
    upperArmR: qE(-0.32, 0, -0.24), forearmR: qE(-1.28, 0, 0.06),
    pelvis: qE(-0.05, 0, 0), chest: qE(-0.12, 0, 0), head: qE(-0.05, 0, 0),
    thighL: qE(-1.5, 0, 0.06), shinL: qE(-0.22, 0, 0.02), footL: qE(0.05, 0, 0),
    thighR: qE(-1.5, 0, -0.06), shinR: qE(-0.22, 0, -0.02), footR: qE(0.05, 0, 0),
  };


  // ---------- shared builders for the newer rides ----------
  // tubeMesh merges capsule-ended tubes into one mesh; wheelGroup is a tyre with a hub that rolls about x.
  function tubeMesh(segs, mat, r = 0.014, sides = 10) {
    const geos = segs.map(([a, b, rr]) => { const c = capsuleBetween(a, b, rr ?? r); const g = new THREE.CylinderGeometry(rr ?? r, rr ?? r, c.len, sides, 1); g.applyQuaternion(c.q); g.translate(c.mid.x, c.mid.y, c.mid.z); return g; });
    const m = new THREE.Mesh(mergeGeometries(geos), mat); m.castShadow = true; return m;
  }
  function wheelGroup(r, width, tyreM, hubM, hubR = r * 0.45) {
    const g = new THREE.Group();
    const tyre = new THREE.Mesh(new THREE.CylinderGeometry(r, r, width, 22).rotateZ(Math.PI / 2), tyreM); tyre.castShadow = true;
    const tread = new THREE.Mesh(new THREE.TorusGeometry(r - width * 0.18, width * 0.22, 6, 26).rotateY(Math.PI / 2), tyreM);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(hubR, hubR, width + 0.006, 16).rotateZ(Math.PI / 2), hubM);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(hubR * 0.5, 10, 8), hubM); cap.scale.x = 0.5 + width * 6;
    g.add(tyre, tread, hub, cap); return g;
  }
  const box = (w, h, d, r, m, x, y, z) => { const o = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, r), m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return o; };

  // ---------- kids' wagon: low steel tub, four small wheels, a pull handle held like a tiller ----------
  const WAGON_R = 0.1, WAGON_X = 0.25, WAGON_Z = 0.29;
  const wagon = new THREE.Group(); wagon.visible = false; cartGroup.add(wagon);
  const wagonWheels = [];
  const wagonHandle = new THREE.Group();
  {
    const tubM = std(0xc8231e, 0.32, 0.35), trimM = std(0xf1efe9, 0.45, 0.1), tyreM = std(0x18191c, 0.88), steelM = std(0x6c737b, 0.38, 0.85), gripM = std(0x15161a, 0.6);
    wagon.userData.paint = { frame: tubM, accent: trimM, stock: [[0xc8231e, 0.32, 0.35], [0xf1efe9, 0.45, 0.1]] };
    const floorY = 0.19, wallH = 0.17, L = 0.88, W = 0.48, t = 0.02;
    wagon.add(box(W, t, L, 0.008, tubM, 0, floorY, 0));
    for (const sx of [-1, 1]) wagon.add(box(t, wallH, L, 0.008, tubM, sx * (W / 2 - t / 2), floorY + wallH / 2, 0));
    for (const sz of [-1, 1]) wagon.add(box(W, wallH, t, 0.008, tubM, 0, floorY + wallH / 2, sz * (L / 2 - t / 2)));
    // rolled rim around the top edge, and a white band low on each side
    const y = floorY + wallH, hx = W / 2, hz = L / 2;
    wagon.add(tubeMesh([[V3(-hx, y, -hz), V3(hx, y, -hz)], [V3(hx, y, -hz), V3(hx, y, hz)], [V3(hx, y, hz), V3(-hx, y, hz)], [V3(-hx, y, hz), V3(-hx, y, -hz)]], tubM, 0.014));
    for (const sx of [-1, 1]) wagon.add(box(0.004, 0.035, L * 0.8, 0.002, trimM, sx * (hx + 0.001), floorY + 0.06, 0));
    // undercarriage: bolsters, axles and the front steering yoke
    for (const sz of [-1, 1]) {
      wagon.add(box(W * 0.8, 0.04, 0.06, 0.01, steelM, 0, WAGON_R + 0.04, sz * WAGON_Z));
      wagon.add(tubeMesh([[V3(-WAGON_X - 0.02, WAGON_R, sz * WAGON_Z), V3(WAGON_X + 0.02, WAGON_R, sz * WAGON_Z)]], steelM, 0.01));
    }
    wagon.add(tubeMesh([[V3(0, WAGON_R + 0.03, -WAGON_Z), V3(0, WAGON_R + 0.03, WAGON_Z)]], steelM, 0.012));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const w = wheelGroup(WAGON_R, 0.045, tyreM, trimM); w.position.set(sx * WAGON_X, WAGON_R, sz * WAGON_Z);
      wagon.add(w); wagonWheels.push(w);
    }
    // handle: pivots on the front yoke and leans back to the rider's hands; swings with the turn
    wagonHandle.position.set(0, WAGON_R + 0.06, hz + 0.05);
    const shaftEnd = V3(0, 0.5, -0.36);
    wagonHandle.add(tubeMesh([[V3(-0.04, 0, 0), V3(0.04, 0, 0), 0.012], [V3(0, 0, 0), shaftEnd, 0.013]], steelM));
    const grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.019, 0.17, 4, 10).rotateZ(Math.PI / 2), gripM); grip.position.copy(shaftEnd); grip.castShadow = true;
    wagonHandle.add(grip); wagon.add(wagonHandle);
  }
  // Sitting low in the tub, knees up, both hands on the handle.
  const wagonSeat = {
    ...cartSeat,
    pelvis: qE(-0.12, 0, 0), chest: qE(-0.05, 0, 0), head: qE(-0.1, 0, 0),
    upperArmL: qE(-1.15, 0, 0.12), forearmL: qE(-1.5, 0, -0.18), upperArmR: qE(-1.15, 0, -0.12), forearmR: qE(-1.5, 0, 0.18),
    thighL: qE(-2.45, 0, 0.38), shinL: qE(0.1, 0, -0.22), footL: qE(0.2, 0, 0),
    thighR: qE(-2.45, 0, -0.38), shinR: qE(0.1, 0, 0.22), footR: qE(0.2, 0, 0),
  };
  function wagonColliders() {
    const wheel = (x, z) => [RAPIER.ColliderDesc.ball(WAGON_R).setTranslation(x, WAGON_R, z), 1];
    return [
      wheel(-WAGON_X, -WAGON_Z), wheel(WAGON_X, -WAGON_Z), wheel(-WAGON_X, WAGON_Z), wheel(WAGON_X, WAGON_Z),
      [RAPIER.ColliderDesc.cuboid(0.24, 0.02, 0.44).setTranslation(0, 0.19, 0), 5],
      [RAPIER.ColliderDesc.cuboid(0.24, 0.085, 0.01).setTranslation(0, 0.275, -0.43), 1], [RAPIER.ColliderDesc.cuboid(0.24, 0.085, 0.01).setTranslation(0, 0.275, 0.43), 1],
      [RAPIER.ColliderDesc.cuboid(0.01, 0.085, 0.44).setTranslation(-0.23, 0.275, 0), 1], [RAPIER.ColliderDesc.cuboid(0.01, 0.085, 0.44).setTranslation(0.23, 0.275, 0), 1],
    ];
  }

  // ---------- office chair: five-star base on casters, gas lift, padded seat that swivels ----------
  const CHAIR_LEG = 0.31, CHAIR_CASTER = 0.035;
  const office = new THREE.Group(); office.visible = false; cartGroup.add(office);
  const officeWheels = [];
  const officeSeat = new THREE.Group();
  {
    const baseM = std(0x1d1f23, 0.42, 0.15), chromeM = std(0xd6dbe0, 0.14, 1), fabricM = std(0x2c3440, 0.92, 0), tyreM = std(0x101113, 0.7);
    office.userData.paint = { frame: baseM, accent: fabricM, stock: [[0x1d1f23, 0.42, 0.15], [0x2c3440, 0.92, 0]] };
    const hubY = 0.11;
    office.add(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.07, 16).translate(0, hubY, 0), baseM));
    const legs = [];
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2 + Math.PI / 2, dx = Math.cos(a), dz = Math.sin(a);
      legs.push([V3(dx * 0.04, hubY + 0.01, dz * 0.04), V3(dx * CHAIR_LEG, hubY - 0.02, dz * CHAIR_LEG), 0.02]);
      // twin caster: a hooded fork with two thin wheels side by side
      const c = new THREE.Group(); c.position.set(dx * CHAIR_LEG, CHAIR_CASTER, dz * CHAIR_LEG);
      const hood = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.9, 0.8, 1.2), baseM); hood.position.y = 0.012; hood.castShadow = true;
      const roll = new THREE.Group();
      for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(CHAIR_CASTER, CHAIR_CASTER, 0.014, 16).rotateZ(Math.PI / 2), tyreM); w.position.x = s * 0.013; roll.add(w); }
      c.add(roll, hood); office.add(c); officeWheels.push(roll);
    }
    office.add(tubeMesh(legs, baseM, 0.02, 8));
    office.add(new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.14, 16).translate(0, hubY + 0.1, 0), baseM));      // sleeve
    const lift = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.16, 16).translate(0, 0.33, 0), chromeM); lift.castShadow = true; office.add(lift);
    // the swivelling top
    officeSeat.position.y = 0.41;
    officeSeat.add(box(0.2, 0.03, 0.22, 0.008, baseM, 0, 0, 0));                         // tilt mechanism
    officeSeat.add(box(0.5, 0.085, 0.48, 0.035, fabricM, 0, 0.06, 0.02));                // seat cushion
    officeSeat.add(tubeMesh([[V3(0, 0.02, -0.12), V3(0, 0.03, -0.27)], [V3(0, 0.03, -0.27), V3(0, 0.3, -0.29)]], chromeM, 0.016)); // back spine
    const back = box(0.46, 0.5, 0.075, 0.035, fabricM, 0, 0.46, -0.3); back.rotation.x = -0.12; officeSeat.add(back);
    for (const sx of [-1, 1]) {
      officeSeat.add(tubeMesh([[V3(sx * 0.2, 0.03, -0.06), V3(sx * 0.27, 0.05, -0.06)], [V3(sx * 0.27, 0.05, -0.06), V3(sx * 0.27, 0.22, -0.06)]], baseM, 0.014));
      officeSeat.add(box(0.06, 0.03, 0.24, 0.012, baseM, sx * 0.27, 0.235, -0.02));
    }
    office.add(officeSeat);
  }
  const officeRider = V3(0, 0.6, -0.02);
  const officeSeatPose = { ...chairSeat, upperArmL: qE(-.25, 0, 2.45), forearmL: qE(-.25, 0, 2.45), upperArmR: qE(-.25, 0, -2.45), forearmR: qE(-.25, 0, -2.45), thighL: qE(-1.45, 0, 0.12), shinL: qE(-0.35, 0, 0.04), thighR: qE(-1.45, 0, -0.12), shinR: qE(-0.35, 0, -0.04) };
  function officeColliders() {
    const cols = [];
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2 + Math.PI / 2;
      cols.push([RAPIER.ColliderDesc.ball(CHAIR_CASTER).setTranslation(Math.cos(a) * CHAIR_LEG, CHAIR_CASTER, Math.sin(a) * CHAIR_LEG), 1]);
    }
    // most of the mass low in the base, so the chair rides the steps instead of toppling at the first one
    cols.push([RAPIER.ColliderDesc.cylinder(0.03, 0.2).setTranslation(0, 0.1, 0), 9]);
    cols.push([RAPIER.ColliderDesc.cuboid(0.24, 0.04, 0.23).setTranslation(0, 0.47, 0.02), 2]);
    cols.push([RAPIER.ColliderDesc.cuboid(0.22, 0.24, 0.035).setTranslation(0, 0.87, -0.3), 1]);
    return cols;
  }

  // ---------- hospital gurney: long frame on four casters, mattress, raised head section, IV pole ----------
  const GURNEY_R = 0.07, GURNEY_X = 0.25, GURNEY_Z = 0.78, DECK = 0.5;
  const gurneyRide = new THREE.Group(); gurneyRide.visible = false; cartGroup.add(gurneyRide);
  const gurneyWheels = [];
  {
    const frameM = std(0xc9ced4, 0.24, 0.92), padM = std(0x2f6fa3, 0.5, 0), sheetM = std(0xf4f5f2, 0.85, 0), darkM = std(0x1b1d20, 0.7), bagM = new THREE.MeshStandardMaterial({ color: 0xdff2ff, roughness: 0.15, transparent: true, opacity: 0.55 });
    gurneyRide.userData.paint = { frame: frameM, accent: padM, stock: [[0xc9ced4, 0.24, 0.92], [0x2f6fa3, 0.5, 0]] };
    const hx = 0.29, hz = 0.95, lowY = 0.2, segs = [];
    for (const sx of [-1, 1]) {
      segs.push([V3(sx * hx, DECK, -hz), V3(sx * hx, DECK, hz)]);                                   // deck rails
      segs.push([V3(sx * hx * 0.9, lowY, -GURNEY_Z), V3(sx * hx * 0.9, lowY, GURNEY_Z)]);            // base rails
      segs.push([V3(sx * hx, DECK, -0.62), V3(sx * hx * 0.9, lowY, 0.62)], [V3(sx * hx, DECK, 0.62), V3(sx * hx * 0.9, lowY, -0.62)]); // scissor legs
      segs.push([V3(sx * (hx + 0.03), DECK + 0.05, -0.55), V3(sx * (hx + 0.03), DECK + 0.05, 0.55), 0.011]); // folded side rail
      for (const sz of [-1, 1]) segs.push([V3(sx * hx * 0.9, lowY, sz * GURNEY_Z), V3(sx * GURNEY_X, GURNEY_R + 0.06, sz * GURNEY_Z), 0.012]);
    }
    for (const sz of [-1, 1]) { segs.push([V3(-hx, DECK, sz * hz), V3(hx, DECK, sz * hz)]); segs.push([V3(-hx * 0.9, lowY, sz * GURNEY_Z), V3(hx * 0.9, lowY, sz * GURNEY_Z)]); }
    // push bar at the head end, and the IV pole on the head corner
    segs.push([V3(-hx, DECK, -hz), V3(-hx, DECK + 0.3, -hz - 0.06)], [V3(hx, DECK, -hz), V3(hx, DECK + 0.3, -hz - 0.06)], [V3(-hx, DECK + 0.3, -hz - 0.06), V3(hx, DECK + 0.3, -hz - 0.06), 0.016]);
    segs.push([V3(hx, DECK, -hz + 0.05), V3(hx, 1.62, -hz + 0.05), 0.011], [V3(hx - 0.09, 1.6, -hz + 0.05), V3(hx + 0.09, 1.6, -hz + 0.05), 0.008]);
    gurneyRide.add(tubeMesh(segs, frameM, 0.016));
    gurneyRide.add(box(0.56, 0.025, 1.84, 0.008, darkM, 0, DECK + 0.02, 0));                              // deck
    gurneyRide.add(box(0.56, 0.09, 1.3, 0.04, padM, 0, DECK + 0.08, 0.26));                               // mattress, foot part
    const head = box(0.56, 0.09, 0.56, 0.04, padM, 0, DECK + 0.14, -0.66); head.rotation.x = 0.28; gurneyRide.add(head); // raised head section
    gurneyRide.add(box(0.52, 0.012, 1.1, 0.005, sheetM, 0, DECK + 0.13, 0.32));                           // sheet
    const pillow = box(0.36, 0.08, 0.22, 0.04, sheetM, 0, DECK + 0.25, -0.74); pillow.rotation.x = 0.28; gurneyRide.add(pillow);
    const bag = box(0.09, 0.15, 0.03, 0.02, bagM, hx + 0.07, 1.48, -hz + 0.05); bag.castShadow = false; gurneyRide.add(bag);
    gurneyRide.add(tubeMesh([[V3(hx + 0.07, 1.4, -hz + 0.05), V3(hx * 0.2, DECK + 0.3, -0.6), 0.004]], bagM, 0.004, 6));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const c = new THREE.Group(); c.position.set(sx * GURNEY_X, GURNEY_R, sz * GURNEY_Z);
      const fork = new THREE.Mesh(new RoundedBoxGeometry(0.035, 0.09, 0.05, 2, 0.01), frameM); fork.position.y = 0.045; fork.castShadow = true;
      const w = wheelGroup(GURNEY_R, 0.03, darkM, frameM, GURNEY_R * 0.35);
      c.add(w, fork); gurneyRide.add(c); gurneyWheels.push(w);
    }
  }
  // Lying on the back, feet first, head on the raised section, arms up for the ride.
  const gurneyRider = V3(0, DECK + 0.25, -0.05);
  const gurneySeat = {
    ...cartSeat,
    pelvis: qE(-1.5, 0, 0), chest: qE(-1.3, 0, 0), head: qE(-1.1, 0, 0),
    upperArmL: qE(-1.4, 0, 1.0), forearmL: qE(-2.2, 0, 0.6), upperArmR: qE(-1.4, 0, -1.0), forearmR: qE(-2.2, 0, -0.6),
    thighL: qE(-1.6, 0, 0.06), shinL: qE(-1.55, 0, 0.02), footL: qE(-1.45, 0, 0),
    thighR: qE(-1.6, 0, -0.06), shinR: qE(-1.55, 0, -0.02), footR: qE(-1.45, 0, 0),
  };
  function gurneyColliders() {
    const wheel = (x, z) => [RAPIER.ColliderDesc.ball(GURNEY_R).setTranslation(x, GURNEY_R, z), 1];
    return [
      wheel(-GURNEY_X, -GURNEY_Z), wheel(GURNEY_X, -GURNEY_Z), wheel(-GURNEY_X, GURNEY_Z), wheel(GURNEY_X, GURNEY_Z),
      [RAPIER.ColliderDesc.cuboid(0.28, 0.06, 0.92).setTranslation(0, DECK + 0.07, 0), 8],
      [RAPIER.ColliderDesc.cuboid(0.26, 0.02, 0.78).setTranslation(0, 0.2, 0), 10],
    ];
  }

  // ---------- mobility scooter: three-wheel chassis and a powered tiller ----------
  const SCOOT_R = 0.145, SCOOT_REAR = -0.47, SCOOT_FRONT = 0.68;
  const scooter = new THREE.Group(); scooter.visible = false; cartGroup.add(scooter);
  const tiller = new THREE.Group(), scooterWheels = [];
  tiller.position.z = SCOOT_FRONT; scooter.add(tiller);
  {
    const shell = std(0x267b91, 0.29, 0.46), stripe = std(0xffbd42, 0.4, 0.23);
    const steel = std(0xb7c5cb, 0.28, 0.91), rubber = std(0x191e24, 0.83);
    const seat = std(0x283340, 0.86), lamps = new THREE.MeshStandardMaterial({
      color: 0xffe3a2, emissive: 0xffb84a, emissiveIntensity: 0.4, roughness: 0.32
    });
    scooter.userData.paint = { frame: shell, accent: stripe, stock: [[0x267b91,0.29,0.46],[0xffbd42,0.4,0.23]] };
    // Battery pack, running boards, step-through footwell and padded swivel seat.
    scooter.add(box(0.49,0.18,1.11,0.055,shell,0,0.23,0.08));
    scooter.add(box(0.53,0.035,1.10,0.018,rubber,0,0.337,0.08));
    for (let i=0;i<10;i++) scooter.add(box(0.43,0.009,0.018,0.004,steel,0,0.359,-0.36+i*0.1));
    for (const side of [-1,1]) {
      scooter.add(box(0.015,0.04,0.92,0.006,stripe,side*0.25,0.25,0.06));
      scooter.add(box(0.08,0.11,0.39,0.035,shell,side*0.23,0.245,SCOOT_REAR));
    }
    scooter.add(tubeMesh([[V3(0,0.32,-0.24),V3(0,0.53,-0.24),0.045]],steel));
    scooter.add(box(0.46,0.10,0.41,0.045,seat,0,0.565,-0.25));
    const back=box(0.43,0.34,0.09,0.042,seat,0,0.78,-0.445);
    back.rotation.x=-0.12; scooter.add(back);
    for (const side of [-1,1]) {
      scooter.add(tubeMesh([[V3(side*0.21,0.52,-0.34),V3(side*0.25,0.71,-0.32),0.014]],steel));
      scooter.add(box(0.06,0.04,0.26,0.017,rubber,side*0.25,0.73,-0.23));
    }
    // Steering column and handlebars rotate around the front axle.
    tiller.add(tubeMesh([
      [V3(0,0.16,0),V3(0,0.4,-0.05),0.035],
      [V3(0,0.4,-0.05),V3(0,0.94,-0.26),0.028],
      [V3(-0.27,0.97,-0.25),V3(0.27,0.97,-0.25),0.018]
    ],steel));
    const dash=box(0.20,0.085,0.14,0.03,shell,0,0.94,-0.25);
    dash.rotation.x=-0.16; tiller.add(dash);
    tiller.add(box(0.095,0.008,0.058,0.004,lamps,0,0.988,-0.25));
    for (const side of [-1,1]) {
      tiller.add(box(0.105,0.048,0.052,0.018,rubber,side*0.255,0.97,-0.25));
      tiller.add(tubeMesh([[V3(side*0.235,0.97,-0.24),V3(side*0.29,0.94,-0.19),0.008]],steel));
    }
    // A wire shopping basket with open sides and a front headlamp.
    const basket=[];
    for (const y of [0.59,0.67,0.76]) {
      const x=0.16+(y-0.59)*0.13, a=0.07, b=0.27;
      basket.push([V3(-x,y,a),V3(x,y,a),0.006],[V3(x,y,a),V3(x,y,b),0.006],
        [V3(x,y,b),V3(-x,y,b),0.006],[V3(-x,y,b),V3(-x,y,a),0.006]);
    }
    for (let j=0;j<=5;j++) {
      const x=-0.16+j*0.064;
      basket.push([V3(x,0.59,0.07),V3(x*1.13,0.76,0.07),0.004],
        [V3(x,0.59,0.27),V3(x*1.13,0.76,0.27),0.004]);
    }
    for (const side of [-1,1]) for (let j=1;j<4;j++)
      basket.push([V3(side*0.16,0.59,0.07+j*0.05),V3(side*0.18,0.76,0.07+j*0.05),0.004]);
    tiller.add(tubeMesh(basket,steel,0.006,6));
    tiller.add(box(0.16,0.095,0.065,0.028,lamps,0,0.49,0.055));
    const front=wheelGroup(SCOOT_R,0.068,rubber,steel);
    front.position.set(0,SCOOT_R,0); tiller.add(front); scooterWheels.push(front);
    for (const side of [-1,1]) {
      const wheel=wheelGroup(SCOOT_R,0.07,rubber,steel);
      wheel.position.set(side*0.22,SCOOT_R,SCOOT_REAR);
      scooter.add(wheel); scooterWheels.push(wheel);
    }
  }
  const scooterSeat={ ...chairSeat,
    pelvis:qE(-0.08,0,0), chest:qE(-0.18,0,0), head:qE(0.08,0,0),
    upperArmL:qE(-1.02,0,0.15), forearmL:qE(-1.38,0,-0.12),
    upperArmR:qE(-1.02,0,-0.15), forearmR:qE(-1.38,0,0.12),
    thighL:qE(-1.80,0,0.06), shinL:qE(-0.95,0,0.02), footL:qE(0,0,0),
    thighR:qE(-1.80,0,-0.06), shinR:qE(-0.95,0,-0.02), footR:qE(0,0,0)
  };
  function scooterColliders() {
    const wheel=(x,z)=>[RAPIER.ColliderDesc.ball(SCOOT_R).setTranslation(x,SCOOT_R,z),1];
    return [wheel(-0.22,SCOOT_REAR),wheel(0.22,SCOOT_REAR),wheel(0,SCOOT_FRONT),
      [RAPIER.ColliderDesc.cuboid(0.245,0.09,0.555).setTranslation(0,0.23,0.08),9],
      [RAPIER.ColliderDesc.cuboid(0.23,0.05,0.20).setTranslation(0,0.565,-0.25),2],
      [RAPIER.ColliderDesc.cuboid(0.215,0.17,0.045).setTranslation(0,0.78,-0.445),1]];
  }

  // ---------- definitions ----------
  // steer: multiplier on the existing sideways lean impulse. yaw: extra turning torque (N·m) so the
  // chair pivots like a real wheelchair. grip: how fast its big wheels cancel sideways sliding (per
  // second), so turning bends the path instead of just spinning. angularDamping: lower spins more freely.
  const RIDES = {
    cart: { id: 'cart', name: 'Shopping cart', label: 'Cart', noun: 'cart', tagline: 'Shopping cart. Questionable judgment.', speed: 1, steer: 1, yaw: 0, angularDamping: 0.2, rider: cartRider, seat: cartSeat, show: cartParts },
    // huckSpin: forward somersault (rad/s) added on a perfect bail; without it the seated rider floats down and lands softly
    wheelchair: { id: 'wheelchair', name: 'Wheelchair', label: 'Wheelchair', noun: 'chair', tagline: 'Hospital wheelchair. Discharged early.', speed: 1, steer: 1.0, yaw: 2.0, grip: 7, angularDamping: 0.08, huckSpin: 3, huckClearTime: 0.85, rider: V3(0, 0.62, 0.0), seat: chairSeat, show: [chair], colliders: chairColliders,
      wheels: [...spinning.map(obj => ({ obj, r: REAR_R })), ...casters.map(c => ({ obj: c.children[0], r: CASTER_R }))] },
    // Arcade-only rides, unlocked by Arcade stars (Unlocks.stars). huckYaw: flat spin (rad/s) added on a perfect
    // bail. huckLiftScale: multiplies the lift a bail adds, so a heavy ride throws its rider further.
    wagon: { id: 'wagon', name: "Kids' wagon", label: 'Wagon', noun: 'wagon', tagline: "Kids' wagon. Borrowed without asking.", stars: 4, arcadeOnly: true,
      speed: 0.96, steer: 1.35, yaw: 1.4, grip: 3, angularDamping: 0.06, huckSpin: 2.5, rider: V3(0, 0.31, -0.2), seat: wagonSeat, show: [wagon], colliders: wagonColliders,
      wheels: wagonWheels.map(obj => ({ obj, r: WAGON_R })) },
    chair: { id: 'chair', name: 'Office chair', label: 'Office chair', short: 'Chair', noun: 'chair', tagline: 'Office chair. Working from home.', stars: 8, arcadeOnly: true,
      speed: 1.1, steer: 1.5, yaw: 1.6, angularDamping: 0.03, huckSpin: 3.5, huckYaw: 8, rider: officeRider, seat: officeSeatPose, show: [office], colliders: officeColliders,
      wheels: officeWheels.map(obj => ({ obj, r: CHAIR_CASTER })) },
    gurney: { id: 'gurney', name: 'Hospital gurney', label: 'Gurney', noun: 'gurney', tagline: 'Hospital gurney. Discharged at speed.', stars: 12, arcadeOnly: true,
      speed: 0.92, steer: 0.7, yaw: 0.9, grip: 5, angularDamping: 0.25, huckSpin: 1.5, huckLiftScale: 1.25, rider: gurneyRider, seat: gurneySeat, show: [gurneyRide], colliders: gurneyColliders,
      wheels: gurneyWheels.map(obj => ({ obj, r: GURNEY_R })) },
    scooter: { id: 'scooter', name: 'Mobility scooter', label: 'Scooter', noun: 'scooter', tagline: 'Electric mobility scooter. Full charge, poor judgment.', stars: 0, arcadeOnly: true,
      speed: 1.02, steer: 1.18, yaw: 1.3, grip: 5.5, angularDamping: 0.12, huckSpin: 2.0, rider: V3(0,0.675,-0.24), seat: scooterSeat, show: [scooter], colliders: scooterColliders,
      wheels: scooterWheels.map(obj=>({obj,r:SCOOT_R})) },
  };
  // false when the ride can be used now; otherwise why not: 'stars' (not enough Arcade stars) or 'safety' (Arcade only)
  function locked(id, stars, safety) {
    const ride = RIDES[id];
    if (!ride) return 'stars';
    if (safety && ride.arcadeOnly) return 'safety';
    return (ride.stars ?? 0) > stars ? 'stars' : false;
  }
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

  // Cart wheel phase is "distance / cart wheel radius"; other rides roll their own wheels by their own radius.
  onWheelPhase = phase => {
    if (!current.wheels) return;
    const a = phase * CART_WHEEL_RADIUS;
    for (const { obj, r } of current.wheels) obj.rotation.x = (a / r) % (Math.PI * 2);
  };

  // Called every physics substep while the rider is aboard. Only rides with grip do anything.
  const _right = V3(), _rq = new THREE.Quaternion();
  // Contact points in ride space. The wagon's grip follows the pivot, even
  // while changing direction. These never touch the seat's physical pose.
  function handhold(side, out) {
    if (current.id === 'scooter') return out.set(side*0.255,0.97,-0.25)
      .applyQuaternion(tiller.quaternion).add(tiller.position);
    if (current.id === 'gurney') return out.set(side * .32, DECK + .076, -.155);
    if (current.id === 'wheelchair') return out.set(side * .255, .737, .094);
    if (current.id === 'wagon') return out.set(side * .067, .5, -.36)
      .applyQuaternion(wagonHandle.quaternion).add(wagonHandle.position);
    return out.set(side * .32, .965, .205);
  }
  function resetMotion() {
    swivel = swivelV = 0;
    officeSeat.rotation.y = wagonHandle.rotation.y = tiller.rotation.y = 0;
  }
  const pivot = () => current.id === 'wagon' ? wagonHandle : current.id === 'chair' ? officeSeat : current.id === 'scooter' ? tiller : null;
  // Visual life on the move: the wagon's handle swings into the turn, the office chair's seat swivels after it.
  let swivel = 0, swivelV = 0;
  function animate(h) {
    if (current.id === 'scooter') {
      const yaw = G.state === 'rolling' ? cartBody.angvel().y : 0;
      tiller.rotation.y += (clamp(yaw*0.22,-0.5,0.5)-tiller.rotation.y)*Math.min(1,h*7);
      return;
    }
    if (current.id !== 'wagon' && current.id !== 'chair') return;
    const yawRate = G.state === 'rolling' ? cartBody.angvel().y : 0;
    if (current.id === 'wagon') wagonHandle.rotation.y += (clamp(yawRate * 0.35, -0.5, 0.5) - wagonHandle.rotation.y) * Math.min(1, h * 6);
    else {
      swivelV += (-yawRate * 0.9 - swivel * 9 - swivelV * 2.2) * h;   // a lagging spring: it swings out and settles back
      swivel = clamp(swivel + swivelV * h, -0.35, 0.35); officeSeat.rotation.y = swivel;
    }
  }
  function step(h) {
    animate(h);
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
  // a sun rim on every ride's paint, and an outline on its chunky painted parts (seat, tub, mattress), not the thin tubes
  for (const ride of [chair, wagon, office, gurneyRide, scooter]) {
    const { frame, accent } = ride.userData.paint;
    Look.shadeGroup(ride, [frame]);   // the frame darkens toward the wheels, as the cart's does
    Look.rim(frame); Look.rim(accent);
    const chunky = ride === wagon ? [frame, accent] : [accent];
    const parts = []; ride.traverse(o => { if (o.isMesh && !o.isInstancedMesh && chunky.includes(o.material)) parts.push(o); });
    for (const o of parts) { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); if (o.geometry.boundingSphere.radius >= 0.05) Look.outline(o, { width: 0.006 }); }
  }
  // Use the same Load control as Style, except in the scored Stunt challenges.
  const moves = {
    scooter: ['ELECTRIC SURGE', 'battery boost', '#77e6fa', 800],
    cart: ['CART TORPEDO', 'empty cart launched', '#ffda53', 750],
    wheelchair: ['WHEELIE TURBO', 'extra ramp lift', '#85ffce', 750],
    chair: ['SWIVEL HELICOPTER', '360° launch spin', '#ffab90', 850],
    wagon: ['TILLER WHIP', 'slingshot drift', '#ffd23f', 800],
    gurney: ['CRASH RAIL RAM', 'armored charge', '#9fe7ff', 800],
  };
  const canLoad = () => RUN.style && !RUN.rideMove && !Circuit.stunt && !Dispatch.active;
  function signatureHint() {
    if (!canLoad()) return 'to load a trick';
    const action = current.id === 'scooter' ? 'to boost' : current.id === 'gurney' ? 'to ram' : current.id === 'wagon' ? '+ side bail' : '+ bail';
    return action + ' · ' + moves[current.id][0];
  }
  function creditMove() {
    const [title, sub, color, pts] = moves[current.id];
    RUN.rideMove = { title, pts };
    RUN.score += pts;
    HUD.card(title, sub, color, pts, 1);
  }
  function signatureStep(h) {
    if (G.state !== 'rolling' || !G.riderAttached || G.bailQueued || !canLoad() || !brakeInput()) return;
    if (current.id === 'chair') {
      cartBody.applyTorqueImpulse({ x: 0, y: 18 * h, z: 0 }, true);
    } else if (current.id === 'scooter') {
      const v = cartBody.linvel();
      if (Math.hypot(v.x,v.z)<2.8) return;
      const f = cartBody.mass()*3.6;
      cartBody.applyImpulse({x:Math.sin(G.aimYaw)*f,y:0.15*cartBody.mass(),z:Math.cos(G.aimYaw)*f},true);
      creditMove();
      if (AU.ctx) AU.tone('triangle',220,880,0.19,0.2);
    } else if (current.id === 'gurney') {
      const v = cartBody.linvel();
      if (Math.hypot(v.x, v.z) < 3.5) return;
      const f = cartBody.mass() * 2.4;
      cartBody.applyImpulse({ x: Math.sin(G.aimYaw) * f, y: 0, z: Math.cos(G.aimYaw) * f }, true);
      creditMove();
      if (AU.ctx) AU.tone('sawtooth', 140, 220, 0.14, 0.22);
    }
  }
  // Share the normal release calculation so the whole body spins about the
  // pelvis and a wagon whip adds to the chosen side kick.
  function signatureBail(loaded, side) {
    if (!loaded || !canLoad()) return;
    switch (current.id) {
      case 'cart': {
        const f = cartBody.mass() * 5.5;
        cartBody.applyImpulse({ x: Math.sin(G.aimYaw) * f, y: 0.4 * cartBody.mass(), z: Math.cos(G.aimYaw) * f }, true);
        creditMove();
        if (AU.ctx) AU.whoosh();
        break;
      }
      case 'wheelchair':
        creditMove();
        if (AU.ctx) AU.tone('triangle', 320, 680, 0.14, 0.2);
        return { lift: 1.85 };
      case 'chair':
        if (RUN.style.load < 0.08) return;
        creditMove();
        if (AU.ctx) AU.tone('triangle', 420, 880, 0.14, 0.24);
        return { yaw: 4.5 };
      case 'wagon':
        if (Math.abs(side) <= 0.2) return;
        creditMove();
        if (AU.ctx) AU.tone('sine', 280, 560, 0.14, 0.22);
        return { kick: side * 3.8, lift: 0.5 };
    }
  }

  return { set, colliders, step, handhold, resetMotion, pivot, locked, signatureHint, signatureStep, signatureBail, get current() { return current; }, list: () => Object.values(RIDES) };
})();
