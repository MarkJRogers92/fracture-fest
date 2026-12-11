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
  const conc = std(0xd8d4cb, 0.9, 0, { map: TX.concrete, bumpMap: TX.concreteBump, bumpScale: 0.8 });
  // Bias the painted ramp surface toward the camera where it meets the platform's top.
  const rampMat = std(0xb9c2c8, 0.85, 0, {
    map: TX.concrete, bumpMap: TX.concreteBump, bumpScale: 0.5,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4,
  });
  const steel = std(0xc8ced6, 0.35, 0.9), blue = std(0x2f6fd0, 0.5, 0.1), white = std(0xf4f5f2, 0.55), red = std(0xd8262e, 0.45, 0.1);
  const green = std(0x3fbf6a, 0.7), yellow = std(0xffd23f, 0.5), brick = MAT.brick;
  const box = (x, y, z, w, h, d, mat, options) => addStatic(xf(propBox(w, h, d), x, y, z), mat, options);
  const text = (label, color, w, h, font, bg) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
    g.fillStyle = color; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, w / 2, h / 2 + 4);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = MAXANI;
    return std(0xffffff, 0.7, 0, { map: t, transparent: !bg, alphaTest: bg ? 0 : 0.35 });
  };
  const sign = (label, x, y, z, w, h, color = '#ffffff', bg = null, ry = Math.PI, font = 'bold 92px sans-serif') =>
    addStatic(xf(new THREE.PlaneGeometry(w, h), x, y, z, 0, ry, 0), text(label, color, 1024, Math.round(1024 * h / w), font, bg), { cast: false });

  // ---- ground and the ambulance bay ----
  box(0, -0.5, 14, 70, 1, 90, MAT.asphalt, { uv: 0.3, cast: false });
  staticBox(0, -0.5, 14, 35, 0.5, 45, RAMP_SURF.bay);
  box(0, 0.006, (RAMP_BAY.z0 + RAMP_BAY.z1) / 2, 5, 0.012, RAMP_BAY.z1 - RAMP_BAY.z0, green, { cast: false });
  for (const s of [-1, 1]) box(s * 2.5, 0.012, (RAMP_BAY.z0 + RAMP_BAY.z1) / 2, 0.14, 0.012, RAMP_BAY.z1 - RAMP_BAY.z0, white, { cast: false });
  addStatic(xf(new THREE.PlaneGeometry(4.4, 1.1), 0, 0.016, RAMP_BAY.z0 + 1.2, -Math.PI / 2, 0, Math.PI), text('DROP-OFF', '#ffffff', 1024, 256, 'bold 150px sans-serif'), { cast: false });
  for (let z = 42; z <= 54; z += 3) box(0, 0.012, z, 0.16, 0.012, 1.6, yellow, { cast: false });
  for (const s of [-1, 1]) for (let z = 36; z <= 56; z += 4) box(s * 7.5, 0.012, z, 4.2, 0.012, 0.14, white, { cast: false });

  // ---- the hospital: facade, sliding doors and canopy behind the platform ----
  const fz = RAMP_Z.platform - 0.3;
  box(0, 7, fz - 4, 30, 14, 8, MAT.cityB, { uv: 0.16 });
  staticBox(0, 7, fz - 4, 15, 7, 4, RAMP_SURF.wall);
  box(0, RAMP_TOP + 1.3, fz + 0.02, 3.4, 2.6, 0.08, MAT.glass, { cast: false });
  box(0, RAMP_TOP + 1.3, fz + 0.06, 0.06, 2.6, 0.06, steel, { cast: false });
  // no canopy: the aim camera sits right above the doors
  box(0, RAMP_TOP + 2.75, fz + 0.12, 4, 0.18, 0.24, white);
  const cross = text('+', '#ffffff', 256, 256, 'bold 230px sans-serif', '#d8262e');
  addStatic(xf(new THREE.PlaneGeometry(1.6, 1.6), -6.5, RAMP_TOP + 6.5, fz + 0.02), cross, { cast: false });
  sign('MERCY GENERAL', 1.5, RAMP_TOP + 6.5, fz + 0.02, 8.5, 1.3, '#ffffff', '#2f6fd0', 0, 'bold 120px sans-serif');
  sign('EMERGENCY ENTRANCE', 0, RAMP_TOP + 3.25, fz + 0.03, 4.6, 0.5, '#d8262e', '#ffffff', 0, 'bold 74px sans-serif');

  // ---- platform, both flights and the rest landing ----
  const platLen = RAMP_Z.flight1 - RAMP_Z.platform, platMid = RAMP_Z.platform + platLen / 2;
  box(0, RAMP_TOP / 2, platMid, RAMP_HALF * 2 + 2.4, RAMP_TOP, platLen, conc, { uv: 0.4 });
  staticBox(0, RAMP_TOP / 2, platMid, RAMP_HALF + 1.2, RAMP_TOP / 2, platLen / 2, RAMP_SURF.platform);
  parkSurface(-RAMP_HALF, RAMP_HALF, RAMP_Z.flight1 - 0.4, RAMP_Z.foot, 4, 60, (x, z) => rampY(z), rampMat, RAMP_SURF.ramp);
  // side walls of the ramp (art) follow the profile
  for (const s of [-1, 1]) {
    const shape = new THREE.Shape(); shape.moveTo(RAMP_Z.flight1, 0);
    for (let i = 0; i <= 60; i++) { const z = lerp(RAMP_Z.flight1, RAMP_Z.foot, i / 60); shape.lineTo(z, Math.max(0.02, rampY(z) - 0.02)); }
    shape.lineTo(RAMP_Z.foot, 0); shape.closePath();
    addStatic(xf(new THREE.ExtrudeGeometry(shape, { depth: 0.22, bevelEnabled: false }), s * (RAMP_HALF + 0.11) - 0.11, 0, 0, 0, -Math.PI / 2, 0), brick, { uv: 0.4 });
  }
  // blue access stripes and the wheelchair symbol on the platform
  for (const z of [RAMP_Z.flight1 + 0.4, RAMP_Z.landing + 0.2, RAMP_Z.flight2 - 0.2]) addStatic(xf(new THREE.PlaneGeometry(RAMP_HALF * 2 - 0.1, 0.22), 0, rampY(z) + 0.012, z, -Math.PI / 2), blue, { cast: false });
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
      addStatic(xf(new THREE.CylinderGeometry(0.035, 0.035, len + 0.02, 8), x, ym + 0.42, zm, ang + Math.PI / 2), steel);
      addStatic(xf(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 6), x, ym, zm), steel);
      staticBox(x, ym, zm, 0.06, 0.5, len / 2, RAMP_SURF.rail, rot);
    }
  }
  for (const s of [-1, 1]) { box(s * (RAMP_HALF + 1.15), RAMP_TOP + 0.5, platMid, 0.12, 1, platLen, steel); staticBox(s * (RAMP_HALF + 1.15), RAMP_TOP + 0.5, platMid, 0.06, 0.5, platLen / 2, RAMP_SURF.rail); }

  // ---- loose obstacles on the ramp ----
  { // wet floor sign: a yellow A-frame
    const m = propMesh(g => {
      for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.62, 0.02), yellow); p.position.set(0, 0, s * 0.1); p.rotation.x = s * 0.3; g.add(p); }
    });
    addProp(m, V3(-0.7, rampY(4) + 0.32, 4), 0.2, [{ d: () => RAPIER.ColliderDesc.cuboid(0.21, 0.31, 0.14), m: 2 }], RAMP_SURF.wetSign);
  }
  { // IV pole on a wheeled base
    const m = propMesh(g => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.8, 8), steel); pole.position.y = 0.2; g.add(pole);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.05, 5), steel); base.position.y = -0.68; g.add(base);
      const bag = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.24, 0.05, 2, 0.02), std(0xdff4ff, 0.2, 0, { transparent: true, opacity: 0.75 })); bag.position.set(0.1, 0.95, 0); g.add(bag);
    });
    addProp(m, V3(0.8, rampY(21) + 0.72, 21), 0, [{ d: () => RAPIER.ColliderDesc.cylinder(0.7, 0.14), m: 4 }], RAMP_SURF.iv);
  }
  { // laundry cart parked by the ramp entrance, out of the riding line
    const m = propMesh(g => {
      const bin = new THREE.Mesh(Look.box(0.8, 0.6, 1.1), std(0x5d7fa8, 0.6)); g.add(bin);
      const sheets = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.18, 1.0), white); sheets.position.y = 0.3; g.add(sheets);
    });
    addProp(m, V3(2.25, RAMP_TOP + 0.32, -5.2), 0.15, [{ d: () => RAPIER.ColliderDesc.cuboid(0.4, 0.3, 0.55), m: 22 }], RAMP_SURF.laundry);
  }
  { // gurney waiting in the bay
    const m = propMesh(g => {
      const bed = new THREE.Mesh(Look.box(0.7, 0.1, 2.0), steel); g.add(bed);
      const mattress = new THREE.Mesh(new RoundedBoxGeometry(0.66, 0.12, 1.9, 2, 0.04), white); mattress.position.y = 0.11; g.add(mattress);
      for (const sx of [-0.3, 0.3]) for (const sz of [-0.85, 0.85]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.7, 6), steel); leg.position.set(sx, -0.4, sz); g.add(leg); }
    });
    addProp(m, V3(2.6, 0.82, 42), 0.3, [{ d: () => RAPIER.ColliderDesc.cuboid(0.35, 0.12, 1.0), m: 30 }], RAMP_SURF.gurney);
  }

  // ---- the ambulance ----
  {
    const ax = 0, az = 47.5;
    box(ax, 1.35, az + 0.6, 2.3, 2.3, 4.2, white);
    box(ax, 1.0, az - 2.2, 2.2, 1.6, 1.6, white);
    box(ax, 1.55, az - 2.95, 2.0, 0.6, 0.06, MAT.glass, { cast: false });
    box(ax, 0.9, az + 0.6, 2.32, 0.28, 4.22, red, { cast: false });
    box(ax, 2.58, az - 1.2, 1.4, 0.16, 0.3, red);
    for (const sx of [-0.9, 0.9]) for (const sz of [-2.2, 1.6]) addStatic(xf(new THREE.CylinderGeometry(0.38, 0.38, 0.3, 18), ax + sx, 0.38, az + sz, 0, 0, Math.PI / 2), std(0x17181b, 0.85));
    staticBox(ax, 1.35, az + 0.6, 1.15, 1.15, 2.1, RAMP_SURF.ambulance);
    staticBox(ax, 1.0, az - 2.2, 1.1, 0.8, 0.8, RAMP_SURF.ambulance);
    sign('AMBULANCE', ax, 1.55, az - 3.0, 1.7, 0.3, '#d8262e', null, Math.PI, 'bold 110px sans-serif');
    for (const s of [-1, 1]) sign('MERCY EMS', ax + s * 1.17, 1.65, az + 0.6, 2.6, 0.45, '#2f6fd0', null, s * Math.PI / 2, 'bold 100px sans-serif');
  }

  // ---- planters, kerbs, a bench and the parking lot either side ----
  for (const s of [-1, 1]) for (const z of [26, 34, 42]) {
    box(s * 5, 0.4, z, 1.6, 0.8, 3, conc);
    box(s * 5, 0.82, z, 1.4, 0.06, 2.8, MAT.soil, { cast: false });
    for (let i = 0; i < 3; i++) addStatic(xf(blob(0.42, 1, 0.25), s * 5 + rand(-0.3, 0.3), 1.1, z - 0.9 + i * 0.9), MAT.hedge);
    staticBox(s * 5, 0.4, z, 0.8, 0.4, 1.5, RAMP_SURF.planter);
  }
  for (let i = 0; i < 6; i++) {
    const s = i % 2 ? 1 : -1, z = 38 + Math.floor(i / 2) * 6;
    const body = std([0x8c2f39, 0x2e5c8a, 0xd9d6cc, 0x3c4a3d, 0x1d1f24, 0x9a8f7e][i], 0.3, 0.5);
    box(s * 11, 0.62, z, 1.8, 0.62, 4.1, body); box(s * 11, 1.12, z - 0.1, 1.55, 0.45, 2.1, MAT.glass);
    staticBox(s * 11, 0.7, z, 0.9, 0.7, 2.05, RAMP_SURF.car);
  }
  // backdrop: more hospital wings and the town
  for (const [x, z, w, h, d, m] of [[-24, -10, 18, 18, 16, MAT.cityC], [24, -8, 18, 22, 14, MAT.cityA], [-30, 40, 14, 10, 30, MAT.cityD], [30, 44, 14, 12, 30, MAT.cityC], [0, 70, 50, 16, 10, MAT.cityB]]) box(x, h / 2, z, w, h, d, m, { uv: 0.16, cast: false });
  for (const [x, z] of [[-8, -2], [8, 2], [-9, 18], [9, 22]]) {
    addStatic(xf(new THREE.CylinderGeometry(0.16, 0.22, 3, 8), x, 1.5, z), MAT.bark);
    addStatic(xf(blob(1.5, 2, 0.3), x, 3.8, z), MAT.leafA);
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
