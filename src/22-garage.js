// ---------- Skyline Parkade ----------
// A roof deck that splits into three lanes at the lip:
//   centre  "Express": a kicker over an open drop, parked cars in the pit and a shuttle bus far out on the lot
//   +x      "Level 4": a descending ramp lined with concrete pillars (screen-left from the chase camera)
//   -x      "Exit":    a gentle ramp with speed bumps and a foam wall at the bottom (screen-right)
// This course sets rideRamps, so the rider stays seated while the cart rolls down the ramps, and can
// steer and brake for as long as the wheels are on the ground.
const GAR_TOP = 4.8, GAR_LIP = -6, GAR_BACK = -26, GAR_RAMP_END = 12;
const GAR_LANE_IN = 2.85, GAR_LANE_OUT = 8.6, GAR_DECK_HALF = 9.2;
const GAR_KICK_H = 0.45, GAR_KICK_LEN = 2.4, GAR_KICK_HALF = 2.3;
const GAR_SLOPE = Math.atan2(GAR_TOP, GAR_RAMP_END - GAR_LIP);
const GAR_SURF = {
  deck: { name: 'Roof deck', hard: 1.0, dust: true, jolt: 1.5 },
  ramp: { name: 'Garage ramp', hard: 1.0, dust: true, jolt: 2.2 },
  floor: { name: 'Garage floor', hard: 1.0, dust: true, jolt: 2.2 },
  kicker: { name: 'Express kicker', hard: 1.0, dust: true },
  pillar: { name: 'Concrete pillar', hard: 1.12, dust: true },
  parapet: { name: 'Parapet wall', hard: 1.05, dust: true },
  bump: { name: 'Speed bump', hard: 0.9, jolt: 4.6 },   // jolt: cart contacts need this much more force to throw the rider
  foam: { name: 'Foam barrier', hard: 0.24 },
  cushion: { name: 'Crash cushion', hard: 0.3 },
  drum: { name: 'Traffic drum', hard: 0.42 },
  booth: { name: 'Pay booth', hard: 0.95 },
  bus: { name: 'Shuttle bus', hard: 1.0, metal: true, horn: true },
};

function garageRampY(z) { return GAR_TOP * (1 - clamp((z - GAR_LIP) / (GAR_RAMP_END - GAR_LIP), 0, 1)); }
function garageKickY(z) {
  const u = clamp((z - (GAR_LIP - GAR_KICK_LEN)) / GAR_KICK_LEN, 0, 1);
  return GAR_TOP + GAR_KICK_H * u * u;
}
function garageGroundAt(x, z) {
  const ax = Math.abs(x);
  if (z < GAR_LIP) {
    if (z < GAR_BACK || ax > GAR_DECK_HALF) return 0;
    if (ax < GAR_KICK_HALF && z > GAR_LIP - GAR_KICK_LEN) return garageKickY(z);
    return GAR_TOP;
  }
  if (ax >= GAR_LANE_IN && ax <= GAR_LANE_OUT && z < GAR_RAMP_END) return garageRampY(z);
  return 0;
}

// Alarms, horn and blinking lights. State lives here; the course descriptor wires it into the run.
const Garage = (() => {
  const cars = [];
  let horn = -Infinity;
  function register(lights) {
    const car = { lights, until: -Infinity, index: cars.length };
    if (!cars.length) courseGroup.addEventListener('retire', () => { cars.length = 0; });
    cars.push(car);
    return car;
  }
  function reset() {
    for (const car of cars) { car.until = -Infinity; for (const l of car.lights) l.material.emissiveIntensity = l.userData.base; }
    horn = -Infinity;
  }
  function alarmSound() {
    if (!AU.ctx) return;
    for (let i = 0; i < 12; i++) AU.tone('square', i % 2 ? 1180 : 820, i % 2 ? 1150 : 860, 0.045, 0.21, i * 0.24);
  }
  function hornSound() {
    if (!AU.ctx) return;
    AU.tone('sawtooth', 233, 228, 0.11, 0.7); AU.tone('sawtooth', 294, 290, 0.09, 0.7); AU.tone('square', 117, 115, 0.05, 0.7);
  }
  function hit(surf, speed, point) {
    if (surf.car) {
      const car = surf.car, fresh = car.until < G.simT;
      car.until = G.simT + 5;
      if (RUN) (RUN.alarms || (RUN.alarms = new Set())).add(car.index);
      if (fresh) {
        alarmSound();
        if (point && !Replay.active) spawnText(point.clone().setY(point.y + 0.5), 'WEE-WOO!', 'car alarm', '#ffb23f', true);
      }
    } else if (surf.moving && G.simT - horn > 1.2 && speed > 1.5) {
      horn = G.simT; hornSound();
      if (RUN) RUN.runOver = true;
      if (point && !Replay.active) spawnText(point.clone().setY(point.y + 0.5), 'BEEP BEEP!', 'hit and run', '#ff6b6b', true);
    } else if (surf.horn && G.simT - horn > 1.2 && speed > 2) {
      horn = G.simT; hornSound();
      if (point && !Replay.active) spawnText(point.clone().setY(point.y + 0.5), 'HONK!', 'next stop: ER', '#7cd3ff', true);
    }
  }
  // ---- the moving car: a sedan lapping the lot, timed from launch so it crosses the express landing ----
  // Loop: a straight along z = LANE_A heading +x, a half circle, back along LANE_B, another half circle.
  const LANE_A = 23.6, LANE_B = 33.4, END = 15, R = (LANE_B - LANE_A) / 2, SPEED = 7.5;
  const STRAIGHT = END * 2, ARC = Math.PI * R, LOOP = 2 * STRAIGHT + 2 * ARC;
  const MEET = 3.0;                       // seconds after launch the car reaches x = 0 on the first straight
  let launchT = null;
  function carPose(s) {
    s = ((s % LOOP) + LOOP) % LOOP;
    if (s < STRAIGHT) return [-END + s, LANE_A, 0];
    s -= STRAIGHT;
    if (s < ARC) { const a = s / R; return [END + Math.sin(a) * R, LANE_A + R - Math.cos(a) * R, -a]; }
    s -= ARC;
    if (s < STRAIGHT) return [END - s, LANE_B, -Math.PI];
    s -= STRAIGHT;
    const a = s / R; return [-END - Math.sin(a) * R, LANE_B - R + Math.cos(a) * R, -Math.PI - a];
  }
  const _q = new THREE.Quaternion(), _e = new THREE.Euler();
  function step() {
    const mover = propBodies.find(p => p.kinematic === 'lot-car');
    if (!mover) return;
    if (G.state === 'aim' || G.state === 'title') launchT = null;
    else if (launchT == null) launchT = G.simT;
    const t = launchT == null ? 0 : G.simT - launchT;
    const [x, z, yaw] = carPose(END + SPEED * (t - MEET));
    // the model faces +z; heading +x needs a quarter turn
    _q.setFromEuler(_e.set(0, yaw + Math.PI / 2, 0));
    mover.b.setNextKinematicTranslation({ x, y: 0, z });
    mover.b.setNextKinematicRotation({ x: _q.x, y: _q.y, z: _q.z, w: _q.w });
  }
  const startPose = () => carPose(END - SPEED * MEET);

  function update() {
    const t = G.simT;
    for (const car of cars) {
      const on = car.until > t, blink = on && Math.floor(t * 4) % 2 === 0;
      for (const l of car.lights) l.material.emissiveIntensity = on ? (blink ? 1.1 : 0.02) : l.userData.base;
    }
  }
  return { register, reset, hit, update, step, startPose };
})();

function buildGarage() {
  const art = parkadeGraphics();
  const conc = std(0xbfcddd, 0.92, 0, { map: TX.concrete, bumpMap: TX.concreteBump, bumpScale: 0.9 });
  const darkConc = std(0x5d6064, 0.95, 0, { map: TX.concrete });
  const yellow = std(0xf0c233, 0.55), blue = std(0x185490, 0.42);
  const hazard = std(0x15263a, 0.55), foamMat = std(0x2f7fd0, 0.85), foamStripe = std(0xf1f1ea, 0.85);
  const tire = std(0x17181b, 0.85), chromeMat = std(0xdbe5ed, 0.43, 0.48), sodium = std(0xffe1a6, 0.3, 0, { emissive: 0xffb050, emissiveIntensity: 0.4 });
  const box = (x, y, z, w, h, d, mat, options) => addStatic(xf(propBox(w, h, d), x, y, z), mat, options);
  const slopeQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(GAR_SLOPE, 0, 0));
  const slopeRot = { x: slopeQ.x, y: slopeQ.y, z: slopeQ.z, w: slopeQ.w };
  const rampLen = Math.hypot(GAR_TOP, GAR_RAMP_END - GAR_LIP), rampMidZ = (GAR_LIP + GAR_RAMP_END) / 2;

  // ---- roof deck (the top level of the structure) ----
  const deckLen = GAR_LIP - GAR_BACK, deckMid = GAR_BACK + deckLen / 2;
  const roofBase = GAR_TOP - 0.025;
  box(0, roofBase / 2, deckMid, GAR_DECK_HALF * 2, roofBase, deckLen, conc, { uv: 0.4 });
  staticBox(0, GAR_TOP / 2, deckMid, GAR_DECK_HALF, GAR_TOP / 2, deckLen / 2, GAR_SURF.deck);
  // Notch the top at the kicker's footprint. There is no second road
  // immediately under the curved lip to glitter through it at grazing angles.
  const roof = (x,z,w,d) => {
    const g = xf(new THREE.PlaneGeometry(w,d),x,GAR_TOP,z,-Math.PI/2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) g.attributes.uv.setXY(i,.5+p.getX(i)/(2*GAR_DECK_HALF),(GAR_LIP-p.getZ(i))/deckLen);
    addStatic(g,art.deck,{cast:false});
  };
  roof(0,deckMid-GAR_KICK_LEN/2,GAR_DECK_HALF*2,deckLen-GAR_KICK_LEN);
  for (const s of [-1,1]) roof(s*(GAR_DECK_HALF+GAR_KICK_HALF)/2,GAR_LIP-GAR_KICK_LEN/2,GAR_DECK_HALF-GAR_KICK_HALF,GAR_KICK_LEN);
  // level bands and dark openings on the structure's flanks suggest the floors underneath
  for (const s of [-1, 1]) {
    for (const y of [1.55, 3.15]) box(s * (GAR_DECK_HALF + 0.02), y, deckMid, 0.06, 0.22, deckLen, darkConc);
    for (let z = GAR_BACK + 2.5; z < GAR_LIP - 1; z += 4.2) for (const y of [0.8, 2.35, 3.95]) box(s * (GAR_DECK_HALF + 0.03), y, z, 0.05, 0.95, 3.2, hazard, { cast: false });
  }
  // front face of the deck: hazard stripes along the drop
  box(0, GAR_TOP - 0.18, GAR_LIP + 0.03, GAR_KICK_HALF * 2 + 0.6, 0.36, 0.06, yellow);
  for (let x = -GAR_KICK_HALF; x < GAR_KICK_HALF; x += 0.6) box(x + 0.15, GAR_TOP - 0.18, GAR_LIP + 0.065, 0.24, 0.37, 0.02, hazard, { cast: false });
  for (const y of [1.55, 3.15]) box(0, y, GAR_LIP + 0.02, GAR_LANE_IN * 2, 0.22, 0.05, darkConc);
  // lane dividers: jersey barriers on the deck, then parapet walls down each ramp
  const jersey = (x, z0, z1) => {
    const len = z1 - z0, zm = (z0 + z1) / 2;
    addStatic(xf(new RoundedBoxGeometry(0.62, 0.26, len, 2, 0.05), x, GAR_TOP + 0.13, zm), conc, { uv: 0.5 });
    addStatic(xf(new RoundedBoxGeometry(0.26, 0.56, len, 2, 0.07), x, GAR_TOP + 0.5, zm), conc, { uv: 0.5 });
    box(x, GAR_TOP + 0.62, zm, 0.27, 0.1, len - 0.05, yellow);
    for (let i=0;i<4;i++) box(x,GAR_TOP+.79,z0+.26+i*.55,.16,.04,.28,sodium,{cast:false});
    staticHull([x - 0.31, GAR_TOP, z0, x + 0.31, GAR_TOP, z0, x - 0.13, GAR_TOP + 0.8, z0, x + 0.13, GAR_TOP + 0.8, z0,
      x - 0.31, GAR_TOP, z1, x + 0.31, GAR_TOP, z1, x - 0.13, GAR_TOP + 0.8, z1, x + 0.13, GAR_TOP + 0.8, z1], GAR_SURF.parapet);
  };
  for (const s of [-1, 1]) {
    jersey(s * 2.6, -8.4, GAR_LIP);
    // striped crash cushion on each divider nose: indecision is soft, at least
    const cx = s * 2.6, cz = -8.95;
    addStatic(xf(new RoundedBoxGeometry(0.66, 0.8, 1.0, 2, 0.1), cx, GAR_TOP + 0.4, cz), yellow);
    for (const y of [0.22, 0.58]) box(cx, GAR_TOP + y, cz - 0.5, 0.67, 0.16, 0.03, hazard, { cast: false });
    staticBox(cx, GAR_TOP + 0.4, cz, 0.33, 0.4, 0.5, GAR_SURF.cushion);
  }
  // deck perimeter wall
  // a 1 m wall topped with glazing; the collider covers both so nobody leaves the roof sideways
  // Lightly tinted safety glazing. Opaque rails and raised shoes define its edges.
  const fence = std(0x47b1cb, .27, .17, { transparent:true, opacity:.21, depthWrite:false, side:THREE.DoubleSide });
  fence.forceSinglePass = true;
  for (const s of [-1, 1]) {
    const x = s * (GAR_DECK_HALF - 0.15);
    box(x, GAR_TOP + 0.5, deckMid, 0.3, 1.0, deckLen, conc, { uv: 0.5 });
    staticBox(x, GAR_TOP + 1.2, deckMid, 0.15, 1.2, deckLen / 2, GAR_SURF.parapet);
    for (let z = GAR_BACK + 0.5; z <= GAR_LIP; z += 2.5) box(x, GAR_TOP + 1.7, z, 0.06, 1.4, 0.06, hazard);
    box(x, GAR_TOP + 2.38, deckMid, .068,.068,deckLen,hazard);
    box(x, GAR_TOP + 1, deckMid, .34,.11,deckLen,blue);
    for (const z of [-16.75,-9.25]) {
      box(x-s*.069,GAR_TOP+1.66,z,.05,.98,4.2,hazard);
      art.sign('parking',x-s*.098,GAR_TOP+1.66,z,4.1,.85,-s*Math.PI/2);
    }
    addStatic(xf(new THREE.PlaneGeometry(deckLen, 1.35), x, GAR_TOP + 1.68, deckMid, 0, Math.PI / 2, 0), fence, { cast: false });
  }
  box(0, GAR_TOP + 0.5, GAR_BACK + 0.15, GAR_DECK_HALF * 2, 1.0, 0.3, conc, { uv: 0.5 });
  staticBox(0, GAR_TOP + 0.5, GAR_BACK + 0.15, GAR_DECK_HALF, 0.5, 0.15, GAR_SURF.parapet);
  // stair and lift tower in the back corner
  box(-6.6, GAR_TOP + 2.0, -23.6, 3.6, 4.0, 3.6, std(0x6d7a86, 0.8, 0, { map: TX.concrete }), { uv: 0.4 });
  box(-6.6, GAR_TOP + 4.1, -23.6, 3.9, 0.22, 3.9, hazard);
  box(-6.6, GAR_TOP + 1.1, -21.77, 1.2, 2.2, 0.06, MAT.window);
  art.sign('p5', -6.6, GAR_TOP + 3.1, -21.783, 1.18, 1.4, 0);
  box(-6.6,GAR_TOP+2.35,-21.54,2.5,.12,.63,blue);
  staticBox(-6.6, GAR_TOP + 2.0, -23.6, 1.8, 2.0, 1.8, SURF.building);
  // sodium lamps
  for (const [x, z] of [[-8.6, -20], [8.6, -20], [-8.6, -12.5], [8.6, -12.5]]) {
    box(x, GAR_TOP + 2.2, z, 0.12, 4.4, 0.12, hazard);
    box(x - Math.sign(x) * 0.45, GAR_TOP + 4.38, z, 1.0, 0.1, 0.24, hazard);
    box(x - Math.sign(x) * 0.7, GAR_TOP + 4.31, z, 0.4, 0.05, 0.2, sodium, { cast: false });
  }

  // ---- express kicker ----
  {
    const cols = 6, rows = 12, pos = [], idx = [];
    const z0 = GAR_LIP - GAR_KICK_LEN;
    for (let r = 0; r <= rows; r++) {
      const z = lerp(z0, GAR_LIP, r / rows);
      for (let c = 0; c <= cols; c++) {
        pos.push(lerp(-GAR_KICK_HALF, GAR_KICK_HALF, c / cols), garageKickY(z), z);
        if (c && r) { const d = r * (cols + 1) + c, b = d - cols - 1; idx.push(b - 1, d - 1, b, b, d - 1, d); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    // A single curved top eliminates the fight between the old extrusion,
    // flat paint strips and the sloping kicker. The collider is unchanged.
    const uv = [];
    for (let r=0; r<=rows; r++) for (let c=0; c<=cols; c++) uv.push(1-c/cols,r/rows);
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    addStatic(art.trimUV(g,'kicker'), art.signs, { cast:false });
    STATIC.push({ desc: RAPIER.ColliderDesc.trimesh(new Float32Array(pos), new Uint32Array(idx), RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES).setFriction(0.7), surf: GAR_SURF.kicker });
    for (const s of [-1,1]) {
      const shape = new THREE.Shape(); shape.moveTo(0,0);
      for (let i=1; i<=rows; i++) { const u=i/rows; shape.lineTo(-s*u*GAR_KICK_LEN,GAR_KICK_H*u*u); }
      shape.lineTo(-s*GAR_KICK_LEN,0); shape.closePath();
      addStatic(xf(new THREE.ShapeGeometry(shape),s*GAR_KICK_HALF,GAR_TOP,z0,0,s*Math.PI/2),darkConc,{uv:.5});
    }
    addStatic(xf(new THREE.PlaneGeometry(GAR_KICK_HALF*2,GAR_KICK_H),0,GAR_TOP+GAR_KICK_H/2,GAR_LIP),hazard);
  }

  // ---- side ramps ----
  for (const s of [-1, 1]) {
    const xi = s * GAR_LANE_IN, xo = s * GAR_LANE_OUT, xm = (xi + xo) / 2, w = GAR_LANE_OUT - GAR_LANE_IN;
    const tri = new THREE.Shape();
    tri.moveTo(0, 0); tri.lineTo(0, GAR_TOP); tri.lineTo(GAR_RAMP_END - GAR_LIP, 0); tri.closePath();
    const wedge = new THREE.ExtrudeGeometry(tri, { depth: w, bevelEnabled: false });
    addStatic(xf(wedge, Math.max(xi, xo), 0, GAR_LIP, 0, -Math.PI / 2, 0), conc, { uv: 0.42 });
    // the hull reaches 0.6 m back under the deck so the crest is one surface: a seam there snagged the wheels
    // Its hidden back part sits 4 cm below the deck, so the crest is the only edge the two share.
    const zb = GAR_LIP - 0.8, yb = GAR_TOP - 0.04;
    staticHull([xi, 0, zb, xi, yb, zb, xi, GAR_TOP, GAR_LIP, xi, 0, GAR_RAMP_END, xo, 0, zb, xo, yb, zb, xo, GAR_TOP, GAR_LIP, xo, 0, GAR_RAMP_END], GAR_SURF.ramp);
    // lane edge paint follows the slope
    for (const ex of [xi + s * 0.25, xo - s * 0.25]) addStatic(xf(new THREE.PlaneGeometry(0.1, rampLen), ex, GAR_TOP / 2 + 0.008, rampMidZ, -Math.PI / 2 + GAR_SLOPE), yellow, { cast: false });
    // parapets on both edges of each ramp
    for (const [ex, outer] of [[xi + s * 0.12, false], [xo + s * 0.12, true]]) {
      const y = GAR_TOP / 2 + 0.45 / Math.cos(GAR_SLOPE);
      addStatic(xf(propBox(0.24, 0.9, rampLen), ex, y, rampMidZ, GAR_SLOPE), conc, { uv: 0.5 });
      // the outer edge carries the same glazing as the roof, so the ramps don't spill riders off the building
      const hh = outer ? 1.15 : 0.45, yc = GAR_TOP / 2 + hh / Math.cos(GAR_SLOPE);
      staticBox(ex, yc, rampMidZ, 0.12, hh, rampLen / 2, GAR_SURF.parapet, slopeRot);
      addStatic(xf(new THREE.BoxGeometry(.255,.12,rampLen-.12),ex,y+.36,rampMidZ,GAR_SLOPE), s>0 ? blue : hazard, {cast:false});
      if (outer) {
        addStatic(xf(new THREE.PlaneGeometry(rampLen, 1.35), ex, GAR_TOP / 2 + 1.6 / Math.cos(GAR_SLOPE), rampMidZ, GAR_SLOPE, Math.PI / 2, 0), fence, { cast: false });
        for (let z = GAR_LIP + 1; z < GAR_RAMP_END; z += 2.5) box(ex, garageRampY(z) + 1.6, z, 0.06, 1.4, 0.06, hazard);
      }
    }
    // structural bands on the pit-facing side of each wedge
    box(xi - s * 0.01, 1.55, (GAR_LIP + 2.5) / 2 + 0.5, 0.04, 0.2, 8.4, darkConc, { cast: false });
  }
  // the lane walls on the deck continue as the ramp parapets, so close the outer deck gap
  for (const s of [-1, 1]) {
    box(s * (GAR_LANE_OUT + 0.31), GAR_TOP / 2, GAR_LIP + 0.4, GAR_DECK_HALF - GAR_LANE_OUT + 0.0, GAR_TOP, 0.8, conc, { uv: 0.4 });
  }

  // slow-lane speed bumps (-x). Capsules lying across the lane, slightly sunk into the slope
  for (const z of [-1.2, 3.6, 8.4]) {
    const y = garageRampY(z) - 0.365;
    const a = V3(-GAR_LANE_OUT + 0.3, y, z), b = V3(-GAR_LANE_IN - 0.3, y, z);
    const cap = capsuleBetween(a, b, 0.4);
    STATIC.push({ desc: cap.desc.setFriction(0.8), surf: GAR_SURF.bump });
    const geo = new THREE.CylinderGeometry(0.4, 0.4, cap.len, 20, 1); geo.applyQuaternion(cap.q); geo.translate(cap.mid.x, cap.mid.y, cap.mid.z);
    addStatic(geo, yellow);
    for (let x = a.x + 0.4; x < b.x; x += 0.9) box(x, y + 0.395, z, 0.3, 0.02, 0.18, hazard, { cast: false });
  }
  art.slope('slow',-5.7,-3.8,3.3,.93);

  // pillar run (+x). Columns stand on the ramp and run down past the parapet line
  const pillarMat = std(0xc9c4b8, 0.9, 0, { map: TX.concrete });
  for (const [x, z] of [[4.2, -2.8], [7.35, 0.2], [5.5, 3.3], [3.9, 6.4], [7.2, 7.2], [5.6, 10.3]]) {
    const g = garageRampY(z), top = 3.6;
    box(x, (g - 0.6 + g + top) / 2, z, 0.6, top + 0.6, 0.6, pillarMat, { uv: 0.6 });
    for (let i = 0; i < 4; i++) box(x, g + 0.15 + i * 0.22, z, 0.62, 0.11, 0.62, i % 2 ? hazard : yellow, { cast: false });
    box(x,g+2.49,z,.625,1.02,.625,blue,{cast:false});
    art.sign('p4',x,g+2.5,z-.32,.578,.87);
    box(x,g+3.58,z,.68,.11,.68,hazard);
    box(x,g+3.44,z,.626,.085,.626,sodium,{cast:false});
    staticBox(x, (g - 0.6 + g + top) / 2, z, 0.3, (top + 0.6) / 2, 0.3, GAR_SURF.pillar);
  }
  art.slope('pillars',5.7,-4.72,4.26,.95);

  // ---- ground level: lot, pit floor and surroundings ----
  const tarmac = xf(new THREE.PlaneGeometry(160,150),0,0,30,-Math.PI/2);
  const p = tarmac.attributes.position;
  for (let i=0;i<p.count;i++) tarmac.attributes.uv.setXY(i,(p.getX(i)+22)/44,(42-p.getZ(i))/48);
  addStatic(tarmac,art.lot,{cast:false});
  staticBox(0, -1, 30, 90, 1, 90, GAR_SURF.floor);
  // lot perimeter wall and low hedges
  for (const s of [-1, 1]) {
    box(s * 21, 0.5, 18, 0.35, 1.0, 46, conc, { uv: 0.5 });
    staticBox(s * 21, 0.5, 18, 0.18, 0.5, 23, GAR_SURF.parapet);
  }
  box(0, 0.5, 41, 42, 1.0, 0.35, conc, { uv: 0.5 });
  staticBox(0, 0.5, 41, 21, 0.5, 0.18, GAR_SURF.parapet);
  for (let x = -19; x <= 19; x += 2.2) addStatic(xf(blob(rand(0.6, 0.85), 1, 0.2), x, 1.2, 41.6, 0, 0, 0, 1.2, 0.8, 1), MAT.hedge);

  // ---- exit lane: foam wall, gantry and pay booth (-x) ----
  for (let i = 0; i < 4; i++) {
    const x = -GAR_LANE_OUT + 0.72 + i * 1.44;
    addStatic(xf(new RoundedBoxGeometry(1.38, 1.3, 0.9, 3, 0.18), x, 0.65, 16.9), foamMat);
    box(x, 0.95, 16.43, 1.2, 0.18, 0.02, foamStripe, { cast: false });
  }
  staticBox(-5.72, 0.65, 16.9, 2.88, 0.65, 0.45, GAR_SURF.foam);
  for (const x of [-GAR_LANE_OUT - 0.35, -GAR_LANE_IN + 0.15]) {
    box(x, 1.7, 14.6, 0.16, 3.4, 0.16, hazard);
    staticCyl(x, 1.7, 14.6, 1.7, 0.09, SURF.bollard);
  }
  box(-5.72,3.25,14.6,6.62,.63,.16,hazard);
  art.sign('exit',-5.72,3.25,14.51,6.43,.59);
  box(-10.6, 1.3, 14.4, 2.2, 2.6, 2.4, std(0xe8e2d4, 0.7), { uv: 0.5 });
  box(-10.6, 2.7, 14.4, 2.6, 0.2, 2.8, blue);
  box(-9.49, 1.55, 14.4, 0.04, 1.0, 1.7, MAT.window, { cast: false });
  box(-10.6,1.56,13.19,1.78,1.08,.045,MAT.window,{cast:false});
  box(-10.6,.36,14.4,2.245,.7,2.43,blue);
  art.sign('ticket',-10.6,2.36,13.18,2.12,.38);
  box(-10.6,2.61,13.04,1.98,.09,.12,sodium,{cast:false});
  staticBox(-10.6, 1.3, 14.4, 1.1, 1.3, 1.2, GAR_SURF.booth);

  // ---- traffic drums at the bottom of the pillar run ----
  const drumMat = std(0xff6a1c, 0.55), band = std(0xf4f4f4, 0.35, 0, { emissive: 0x555555 });
  for (const [x, z] of [[4.4, 13.6], [6.1, 14.3], [7.6, 13.4], [5.2, 15.6]]) {
    const m = propMesh(g => {
      g.add(new THREE.Mesh(lathe([[0, -0.46], [0.28, -0.46], [0.29, -0.3], [0.27, 0.3], [0.24, 0.44], [0, 0.46]]), drumMat));
      for (const y of [-0.12, 0.14]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.283 - y * 0.05, 0.287 - y * 0.05, 0.1, 24, 1, true), band); b.position.y = y; g.add(b); }
    });
    addProp(m, V3(x, 0.465, z), layoutRange(0, 6), [{ d: () => RAPIER.ColliderDesc.cylinder(0.46, 0.28), m: 9 }], GAR_SURF.drum);
  }

  // ---- parked cars ----
  const sedan = parkadeSedans(tire, chromeMat, sodium);
  function car(x, z, ry, color) {
    const grp = new THREE.Group(); grp.position.set(x, 0, z); grp.rotation.y = ry; grp.updateMatrixWorld();
    const panels = sedan(color);
    for (const [mat,geo] of panels) addStatic(geo.applyMatrix4(grp.matrixWorld),mat);
    // lights are real meshes so the alarm can flash them
    const lights = [];
    for (const [z, col, base] of [[2.13, 0xfff4d0, 0.04], [-2.13, 0xff2a1a, 0.12]]) {
      const geos = [-0.62, 0.62].map(lx => new THREE.BoxGeometry(0.34, 0.14, 0.04).translate(lx, 0.74, z));
      const mat = std(col === 0xfff4d0 ? 0xd9d6cc : 0x8a1810, 0.3, 0, { emissive: col, emissiveIntensity: base });
      const mesh = new THREE.Mesh(mergeGeometries(geos), mat);
      mesh.position.copy(grp.position); mesh.rotation.y = ry; mesh.userData.base = base;
      courseGroup.add(mesh); lights.push(mesh);
    }
    const record = Garage.register(lights);
    Object.assign(record,{x,z});
    for (const [,geo] of panels) geo.userData.parked=record;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), rot = { x: q.x, y: q.y, z: q.z, w: q.w };
    const surfBody = { name: 'Parked car', hard: 1.0, metal: true, car: record };
    const surfGlass = { name: 'Windshield', hard: 0.72, car: record };
    staticBox(x, 0.62, z, 0.9, 0.31, 2.12, surfBody, rot);
    const pts = [];
    for (const [cz, cy, half] of [[-1.3, 0.92, 0.81], [1.05, 0.92, 0.81], [0.42, 1.47, 0.72], [-0.95, 1.47, 0.72]]) for (const sx of [-1, 1]) {
      _v.set(sx * half, cy, cz).applyQuaternion(q); pts.push(x + _v.x, _v.y, z + _v.z);
    }
    staticHull(pts, surfGlass);
  }
  for (const stall of art.stalls) car(...stall);

  // ---- the moving car (kinematic prop, driven by Garage.step) ----
  {
    const mover = propMesh(g => {
      for (const [mat,geo] of sedan(0xffbc21,true)) g.add(new THREE.Mesh(geo,mat));
    });
    const [x, z, yaw] = Garage.startPose();
    const surf = { name: 'Moving car', hard: 1.1, metal: true, moving: true };
    const hull = [];
    for (const [cz, cy, half] of [[-1.3, 0.92, 0.81], [1.05, 0.92, 0.81], [0.42, 1.47, 0.72], [-0.95, 1.47, 0.72]]) for (const sx of [-1, 1]) hull.push(sx * half, cy, cz);
    addProp(mover, V3(x, 0, z), yaw + Math.PI / 2, [
      { d: () => RAPIER.ColliderDesc.cuboid(0.9, 0.31, 2.12).setTranslation(0, 0.62, 0), m: 1200 },
      { d: () => RAPIER.ColliderDesc.convexHull(new Float32Array(hull)), m: 200 },
    ], surf, 'lot-car');
  }

  // ---- airport shuttle bus at the end of the express line ----
  {
    const bx = 0, bz = 28.2, L = 10, W = 2.5, H = 3.0;
    const busWhite = std(0xf1f0ea,.45,.2);
    box(bx,.45+H/2,bz,L,H,W,busWhite);
    box(bx,1.04,bz,L+.02,.39,W+.02,blue,{cast:false});
    box(bx,2.39,bz,L+.03,1.24,W-.1,MAT.glass,{cast:false});
    box(bx,.45+H+.12,bz,L-1,.25,W-.6,busWhite);
    for (const x of [-3.6,0,3.6]) {
      box(x,3.71,bz,1.16,.12,1.42,chromeMat);
      for (let i=0;i<6;i++) box(x-.4+i*.16,3.785,bz,.085,.04,1.16,hazard,{cast:false});
    }
    for (const s of [-1,1]) {
      art.sign('shuttle',bx,2.01,bz+s*(W/2+.024),9.88,2.77,s>0 ? 0 : Math.PI);
      box(bx,.495,bz+s*(W/2+.018),L-.05,.13,.07,hazard);
      for (const x of [-3.4,3.4]) {
        addStatic(xf(new THREE.CylinderGeometry(.48,.48,.32,20),bx+x,.48,bz+s*(W/2-.09),Math.PI/2),tire);
        addStatic(xf(new THREE.CylinderGeometry(.296,.296,.045,18),bx+x,.48,bz+s*(W/2+.087),Math.PI/2),chromeMat);
        box(bx+x,.5,bz+s*(W/2+.12),.18,.18,.038,hazard);
      }
      for (const side of [-1,1]) box(bx+5*s,1.19,bz+.86*side,.065,.19,.46,sodium,{cast:false});
    }
    staticBox(bx, 0.45 + H / 2, bz, L / 2, H / 2 + 0.45, W / 2, GAR_SURF.bus);
  }

  // ---- surroundings ----
  for (const [x, z, s] of [[-26, 4, 1.4], [-24, 20, 1.2], [-27, 34, 1.5], [25, 6, 1.3], [26, 22, 1.6], [24, 36, 1.1], [-12, 47, 1.3], [12, 48, 1.5]]) farTree(x, z, s);
  parkadeSkywalk(box, art, {conc,blue,hazard,sodium});
  const tower = cityFacade(std(0x8996a6, 0.9, 0, { map: TX.windows }));
  for (const [x, z, w, h, d] of [[-32, -14, 14, 18, 14], [31, -10, 12, 24, 12], [-38, 22, 12, 14, 18], [38, 30, 14, 20, 16], [-14, 62, 18, 26, 12], [16, 66, 16, 32, 12], [44, 62, 18, 22, 14], [-46, 54, 16, 18, 14]]) {
    const facade = x < 0 ? (z>40 ? MAT.cityC : tower) : (z>40 ? MAT.cityA : MAT.cityB);
    box(x,h/2,z,w,h,d,facade,{uv:.087,cast:false});
    for (let y=4.1; y<h; y+=8.1) box(x,y,z,w+.18,.27,d+.18,hazard,{cast:false});
    box(x,h+.85,z,w*.63,1.7,d*.57,blue,{cast:false});
    box(x, h + 0.15, z, w + 0.3, 0.3, d + 0.3, hazard, { cast: false });
  }
  for (const [x, z, w, h] of [[-60, 90, 20, 40], [-20, 110, 18, 55], [10, 104, 22, 48], [48, 96, 16, 36], [78, 70, 20, 30]]) box(x, h / 2, z, w, h, 12, MAT.cityD, { uv: 0.07, cast: false });
}

COURSES.garage = {
  crowdGap: 18,  // the spectator rows sit outside the parked cars, inside the lot wall
  crowdAvoid: [{ x0: -23, x1: 23, z0: 20.2, z1: 36.8 }],   // the moving car's loop round the lot

  id: 'garage', name: 'Skyline Parkade', start: V3(0, GAR_TOP, -19.6),
  lip: GAR_LIP, lipName: 'roof edge', huckBack: 3.3, huckForward: 0.45, huckWidth: 17, previewTarget: V3(0, 2.2, 4),
  previewYaw: 0.72, previewPitch: 0.42, previewDist: 36, rideRamps: true,
  aimMax: 0.42,   // wide enough that the aim dots can run down the middle of the EXIT lane
  bed: 'amb_garage',   // vent hum and a car somewhere down the levels
  build: buildGarage, groundAt: garageGroundAt, step: () => Garage.step(),
  reset: () => Garage.reset(), update: () => Garage.update(), onHit: (surf, speed, point) => Garage.hit(surf, speed, point),
};
