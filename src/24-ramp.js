// ================= MERCY GENERAL RAMP (wheelchair only) =================
// The hospital's accessible ramp: a platform outside the doors, a long ramp down with a rest landing halfway, and
// the ambulance bay at the bottom. Only the wheelchair rides it (course.ride). In Safety Trials it is a bonus stage:
// brake down both flights and stop in the green drop-off box before the ambulance. In Crash Arcade, bail at the
// foot of the ramp and send the patient into the bay.
const RAMP_TOP = 4.2, RAMP_LAND = 2.3, RAMP_HALF = 1.7;
const RAMP_Z = { platform: -12, flight1: -4, landing: 12, flight2: 15, foot: 31 };
const RAMP_BAY = { z0: 31.6, z1: 38 };          // the drop-off box: the Safety checkpoint starts at its near edge

const RAMP_SURF = {
  platform: { name: 'Entrance platform', hard: 1.0, jolt: 2 },
  ramp: { name: 'Accessible ramp', hard: 1.0, jolt: 3 },
  rail: { name: 'Ramp handrail', hard: 1.05, metal: true, jolt: 3.4 },   // forgiving: a scrape along the rail guides the chair rather than throwing the patient
  bay: { name: 'Ambulance bay', hard: 1.02, dust: true },
  wetSign: { name: 'Wet floor sign', hard: 0.35 },
  iv: { name: 'IV pole', hard: 0.7, metal: true },
  laundry: { name: 'Laundry cart', hard: 0.55 },
  gurney: { name: 'Gurney', hard: 0.6, metal: true },
  ambulance: { name: 'Ambulance', hard: 1.08, metal: true, ambulance: true },
  planter: { name: 'Planter', hard: 1.1 },
  wall: { name: 'Hospital wall', hard: 1.1 },
  car: { name: 'Parked car', hard: 1.0, metal: true },
};

const smooth01 = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
function rampY(z) {
  if (z <= RAMP_Z.flight1) return RAMP_TOP;
  if (z < RAMP_Z.landing) return RAMP_TOP - (RAMP_TOP - RAMP_LAND) * smooth01((z - RAMP_Z.flight1) / (RAMP_Z.landing - RAMP_Z.flight1));
  if (z < RAMP_Z.flight2) return RAMP_LAND;
  return RAMP_LAND * (1 - smooth01((z - RAMP_Z.flight2) / (RAMP_Z.foot - RAMP_Z.flight2)));
}
function rampGroundAt(x, z) {
  if (Math.abs(x) <= RAMP_HALF + 0.4 && z >= RAMP_Z.platform && z <= RAMP_Z.foot) return rampY(z);
  if (Math.abs(x) <= RAMP_HALF + 1.2 && z >= RAMP_Z.platform && z <= RAMP_Z.flight1) return RAMP_TOP;   // the platform is drawn wider than the ramp
  return 0;
}

// The siren when the ambulance gets hit.
const MercyRamp = (() => {
  let siren = -Infinity;
  function reset() { siren = -Infinity; }
  function hit(surf, speed, point) {
    if (!surf.ambulance || G.simT - siren < 2 || speed < 1.5) return;
    siren = G.simT;
    if (AU.ctx) for (let i = 0; i < 4; i++) AU.tone('sawtooth', i % 2 ? 620 : 880, i % 2 ? 640 : 860, 0.05, 0.26, i * 0.28);
    if (point && !Replay.active) spawnText(point.clone().setY(point.y + 0.7), 'WEE-OO!', 'you called an ambulance', '#ff5a5a', true);
  }
  return { reset, hit };
})();

function buildRamp() {
  const { panel, flight } = mercyGraphics(), kit = mercyKit();
  const { bar, draw, light, paint, prop, navy, ivory, teal, black, gold, red } = kit;
  const box = (x, y, z, w, h, d, mat, options) => addStatic(xf(propBox(w, h, d), x, y, z), mat, options);

  // Extend just the asphalt artwork under the far hospital doors.
  box(0, -0.5, 19, 70, 1, 100, MAT.asphalt, { uv: .3, cast: false });
  staticBox(0, -0.5, 14, 35, 0.5, 45, RAMP_SURF.bay);
  panel('bay', 0, .013, (RAMP_BAY.z0 + RAMP_BAY.z1) / 2, 5, RAMP_BAY.z1 - RAMP_BAY.z0);
  for (let z = 39.5; z <= 54; z += 3) paint(0, z, .16, 1.6, gold);
  for (const s of [-1, 1]) {
    for (let z = 35; z <= 56; z += 6) paint(s * 10.9, z, 6.2, .14, ivory);
    for (const x of [3.15, 3.4]) paint(s * x, 14, .11, 36, gold);
    for (let i = 0; i < 12; i++) paint(s * 3.12, 32 + i * .5, .95, .14, ivory, -s * .46, .019);
    paint(s * 3.56, 35, .09, 6.18, ivory);
  }
  const fz = RAMP_Z.platform - .3;
  mercyCampus(kit, panel, fz);
  staticBox(0, 7, fz - 4, 15, 7, 4, RAMP_SURF.wall);

  // ---- platform, both flights and the rest landing ----
  const platLen = RAMP_Z.flight1 - RAMP_Z.platform, platMid = RAMP_Z.platform + platLen / 2;
  box(0, RAMP_TOP / 2, platMid, RAMP_HALF * 2 + 2.4, RAMP_TOP, platLen, MAT.conc, { uv: 0.4 });
  staticBox(0, RAMP_TOP / 2, platMid, RAMP_HALF + 1.2, RAMP_TOP / 2, platLen / 2, RAMP_SURF.platform);
  parkSurface(-RAMP_HALF, RAMP_HALF, RAMP_Z.flight1 - 0.4, RAMP_Z.foot, 4, 60, (x, z) => rampY(z), flight, RAMP_SURF.ramp, true);
  // Side walls follow the flight, extending out from the track.
  for (const s of [-1, 1]) {
    const shape = new THREE.Shape(); shape.moveTo(RAMP_Z.flight1, 0);
    for (let i = 0; i <= 60; i++) { const z = lerp(RAMP_Z.flight1, RAMP_Z.foot, i / 60); shape.lineTo(z, Math.max(0.02, rampY(z) - 0.02)); }
    shape.lineTo(RAMP_Z.foot, 0); shape.closePath();
    addStatic(xf(new THREE.ExtrudeGeometry(shape, { depth: 0.22, bevelEnabled: false }), s * (RAMP_HALF + .11) + .11, 0, 0, 0, -Math.PI / 2, 0), MAT.conc, { uv: .4 });
    // Keep the support rhythm visible when scouting the other side.
    for (const z of [-3.8, 0, 4, 8, 12, 15, 19, 23, 27]) {
      const h = Math.max(.18, rampY(z) - .2);
      bar(s * (RAMP_HALF + .245), h / 2, z, .19, h, .32, navy);
    }
    bar(s * 1.57, RAMP_TOP + .008, platMid, .23, .016, platLen - .86, teal);
    bar(s * 2.83, RAMP_TOP + .91, platMid, .16, .095, platLen, teal);
    bar(s * 2.85, RAMP_TOP - .12, platMid, .19, .26, platLen, navy);
  }
  { // the access symbol, drawn by hand so it never depends on a font having the glyph
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'); g.fillStyle = '#2f6fd0'; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = g.fillStyle = '#ffffff'; g.lineWidth = 18; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.arc(118, 52, 20, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(112, 84); g.lineTo(118, 150); g.lineTo(176, 150); g.lineTo(196, 206); g.stroke();
    g.beginPath(); g.moveTo(116, 112); g.lineTo(162, 112); g.stroke();
    g.beginPath(); g.arc(112, 172, 48, -0.4 * Math.PI, 1.15 * Math.PI); g.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    addStatic(xf(new THREE.PlaneGeometry(1.3, 1.3), 0, RAMP_TOP + 0.012, RAMP_Z.platform + 3, -Math.PI / 2, 0, Math.PI), std(0xffffff, 0.7, 0, { map: t }), { cast: false });
  }
  // handrails in short segments along the slope
  const SEGS = 18;
  for (let i = 0; i < SEGS; i++) {
    const z0 = lerp(RAMP_Z.flight1 - 0.4, RAMP_Z.foot - 0.3, i / SEGS), z1 = lerp(RAMP_Z.flight1 - 0.4, RAMP_Z.foot - 0.3, (i + 1) / SEGS);
    const y0 = rampY(z0), y1 = rampY(z1), len = Math.hypot(z1 - z0, y1 - y0), ang = Math.atan2(-(y1 - y0), z1 - z0);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(ang, 0, 0)), rot = { x: q.x, y: q.y, z: q.z, w: q.w };
    for (const s of [-1, 1]) {
      const x = s * (RAMP_HALF + 0.05), ym = (y0 + y1) / 2 + 0.5, zm = (z0 + z1) / 2;
      draw(xf(new THREE.CylinderGeometry(.05, .05, len + .012, 8, 1, i > 0 && i < SEGS - 1), x, ym + .42, zm, ang + Math.PI / 2), teal, true);
      draw(xf(new THREE.BoxGeometry(.083, .067, len), x, ym - .014, zm, ang), 0xc9ced6);
      draw(xf(new THREE.BoxGeometry(.15, .194, len + .009), x, ym - .43, zm, ang), navy);
      bar(x, ym, zm, .079, .9, .078, navy, true);
      light(x, ym + .291, zm, .1, .12, .1, 0xffecbe);
      staticBox(x, ym, zm, 0.06, 0.5, len / 2, RAMP_SURF.rail, rot);
    }
  }
  for (const s of [-1, 1]) {
    bar(s * (RAMP_HALF + 1.15), RAMP_TOP + .41, platMid, .12, .82, platLen, navy, true);
    staticBox(s * (RAMP_HALF + 1.15), RAMP_TOP + .5, platMid, .06, .5, platLen / 2, RAMP_SURF.rail);
  }

  // ---- loose obstacles on the ramp ----
  { // wet floor sign: a yellow A-frame
    const m = prop((part, put) => {
      for (const s of [-1, 1]) {
        const strip = (y, x, w, h, d, c) => put(xf(new THREE.BoxGeometry(w, h, d), x, y, s * (.106 - .31 * y + d * .5), s * .3), c);
        strip(0, 0, .42, .62, .02, gold);
        for (const y of [.18, -.18]) strip(y, 0, .34, .039, .04, black);
        strip(.063, 0, .04, .127, .04, black);
        strip(-.061, 0, .04, .038, .04, black);
      }
      part(0, .318, 0, .24, .04, .07, black);
    });
    addProp(m, V3(-0.7, rampY(4) + 0.32, 4), 0.2, [{ d: () => RAPIER.ColliderDesc.cuboid(0.21, 0.31, 0.14), m: 2 }], RAMP_SURF.wetSign);
  }
  { // IV pole on a wheeled base
    const m = prop((part, put) => {
      put(xf(new THREE.CylinderGeometry(.024, .024, 1.8, 8), 0, .2, 0), ivory);
      put(xf(new THREE.CylinderGeometry(.28, .28, .054, 5), 0, -.68, 0), navy);
      part(0, 1.11, 0, .39, .035, .04, ivory);
      part(.125, .952, 0, .17, .282, .082, 0x9fd7e4);
      part(.125, .977, 0, .153, .105, .093, ivory);
      part(.125, .994, 0, .133, .03, .108, teal);
      part(0, .28, 0, .067, .29, .072, navy);
    });
    addProp(m, V3(0.8, rampY(21) + 0.72, 21), 0, [{ d: () => RAPIER.ColliderDesc.cylinder(0.7, 0.14), m: 4 }], RAMP_SURF.iv);
  }
  { // laundry cart parked by the ramp entrance, out of the riding line
    const m = prop((part, put) => {
      put(Look.box(.8, .515, 1.1), 0x376da6);
      part(0, .229, 0, .845, .072, 1.138, navy);
      part(0, -.238, 0, .809, .045, 1.116, teal);
      for (let i = 0; i < 3; i++) put(Look.box(.695, .071, .94).translate(.018 * i, .274 + .072 * i, (i - 1) * .034), i === 1 ? 0x95d9da : ivory);
      for (const x of [-.3, .3]) for (const z of [-.44, .44]) part(x, -.272, z, .079, .109, .12, black);
    });
    addProp(m, V3(2.25, RAMP_TOP + 0.32, -5.2), 0.15, [{ d: () => RAPIER.ColliderDesc.cuboid(0.4, 0.3, 0.55), m: 22 }], RAMP_SURF.laundry);
  }
  { // gurney waiting in the bay
    const m = prop((part, put) => {
      // A folded transport stretcher sits just above the existing low
      // collider at rest. Full-height legs previously sank into the road.
      part(0, -.024, 0, .7, .104, 2, navy);
      put(Look.box(.66, .127, 1.89).translate(0, .085, 0), 0x47bcca);
      put(Look.box(.52, .11, .38).translate(0, .191, .67), ivory);
      for (const sx of [-.32, .32]) {
        part(sx, .091, 0, .044, .181, .99, gold);
        for (const sz of [-.84, .84]) put(xf(new THREE.CylinderGeometry(.069, .069, .065, 8), sx, -.067, sz, 0, 0, Math.PI / 2), black);
      }
    });
    addProp(m, V3(2.6, 0.82, 42), 0.3, [{ d: () => RAPIER.ColliderDesc.cuboid(0.35, 0.12, 1.0), m: 30 }], RAMP_SURF.gurney);
  }

  // ---- the ambulance ----
  {
    const ax = 0, az = 47.5;
    mercyMotorPool(kit, panel, ax, az);
    staticBox(ax, 1.35, az + 0.6, 1.15, 1.15, 2.1, RAMP_SURF.ambulance);
    staticBox(ax, 1.0, az - 2.2, 1.1, 0.8, 0.8, RAMP_SURF.ambulance);
  }

  // ---- planters and parking area ----
  for (const s of [-1, 1]) for (const z of [26, 34, 42]) {
    box(s * 5, .4, z, 1.6, .8, 3, MAT.conc, { uv: .42 });
    bar(s * 5, .76, z, 1.66, .12, 3.06, navy);
    bar(s * 5, .816, z, 1.45, .026, 2.82, 0x4c4234);
    for (let i = 0; i < 3; i++) {
      addStatic(xf(blob(.49, 1, .25), s * 5 + rand(-.3, .3), 1.04, z - .9 + i * .9), MAT.hedge);
      const px = s * 4.57, pz = z - .86 + i * .93;
      bar(px, .985, pz, .042, .336, .042, 0x54a547);
      draw(xf(new THREE.IcosahedronGeometry(.167), px, 1.16, pz), i === 1 ? gold : red);
      draw(xf(new THREE.IcosahedronGeometry(.11), px - s * .087, 1.19, pz - .14), i === 1 ? ivory : gold);
    }
    staticBox(s * 5, 0.4, z, 0.8, 0.4, 1.5, RAMP_SURF.planter);
  }
  for (let i = 0; i < 6; i++) {
    const s = i % 2 ? 1 : -1, z = 38 + Math.floor(i / 2) * 6;
    staticBox(s * 11, 0.7, z, 0.9, 0.7, 2.05, RAMP_SURF.car);
  }
  for (const [x, z] of [[-8, -2], [8, 2], [-9, 18], [9, 22]]) {
    addStatic(xf(new THREE.CylinderGeometry(0.16, 0.22, 3, 8), x, 1.5, z), MAT.bark);
    addStatic(xf(blob(1.56, 2, .23), x, 3.88, z), MAT.leafA);
    for (const s of [-1, 1]) {
      addStatic(xf(blob(1.18, 0, .157, 4 + s + z), x + s * 1.16, 3.22, z + s * .48), MAT.hedge);
      draw(xf(new THREE.CylinderGeometry(.075, .13, 1.65, 6), x + s * .48, 2.52, z, 0, 0, -s * .68), 0x664936);
    }
  }
}

COURSES.ramp = {
  id: 'ramp', name: 'Mercy General Ramp', ride: 'wheelchair', start: V3(0, RAMP_TOP, -8),
  lip: RAMP_Z.foot, lipName: 'foot of the ramp', huckBack: 3, huckForward: 0.6, huckWidth: RAMP_HALF * 2,
  previewTarget: V3(0, 1.6, 14), previewYaw: 0.85, previewPitch: 0.36, previewDist: 36, rideRamps: true, rollTime: 22, alignFrom: RAMP_Z.platform, brakeStopZ: RAMP_BAY.z0 + 0.4,   // a brake held all the way down rolls into the drop-off box before it stops
  bed: 'amb_ramp',   // an ambulance idling, a siren across town, the sliding doors
  build: buildRamp, groundAt: rampGroundAt,
  reset: () => MercyRamp.reset(), onHit: (surf, speed, point) => MercyRamp.hit(surf, speed, point),
};
