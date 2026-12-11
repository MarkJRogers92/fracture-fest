// ================= SUDS CITY CAR WASH (fifth course) =================
// A ski-jump in-run off the car wash roof. The cart rides the in-run (rideRamps) and leaves a kicker at
// z = 0. How far you fly picks the landing:
//   short  the concrete apron (hard)
//   middle the foam-cube pit (soft: the Safety Trials checkpoint)
//   long   the wash tunnel, where a conveyor carries the rider through the spinning brushes; ride it out the far end
//          for the Full Service finale
// Beyond the tunnel a customer's freshly washed car waits by the pay booth.
const WASH_TOP = 6, WASH_DECK_START = -32, WASH_RUN_START = -24, WASH_RUN_FLAT = -6, WASH_LIP = 0, WASH_LIP_Y = 2.2;
const WASH_HALF = 2.6;                             // half width of the in-run chute
const WASH_PIT = { z0: 9, z1: 16.5, half: 4.5, top: 0.45 };
const WASH_TUNNEL = { z0: 18.5, z1: 32, half: 2.7 };

const WASH_SURF = {
  deck: { name: 'Jump deck', hard: 1.0, jolt: 1.5 },
  inrun: { name: 'In-run', hard: 0.95, jolt: 3.4 },
  rail: { name: 'Chute rail', hard: 1.1, metal: true, jolt: 1.2 },
  apron: { name: 'Wash apron', hard: 1.02, dust: true },
  foam: { name: 'Foam pit', hard: 0.28, safetyHard: 0.8 },
  cube: { name: 'Foam cube', hard: 0.18, safetyHard: 0.6 },
  pitEdge: { name: 'Pit padding', hard: 0.45, safetyHard: 0.85 },
  brush: { name: 'Wash brush', hard: 0.42, brush: true, cameraPass: true },
  tunnel: { name: 'Tunnel wall', hard: 1.05, metal: true },
  wet: { name: 'Wet floor', hard: 0.96 },
  gantry: { name: 'Gantry beam', hard: 1.15, metal: true },
  sign: { name: 'Car wash sign', hard: 1.0 },
  customer: { name: "Customer's car", hard: 1.0, metal: true, customer: true },
  booth: { name: 'Pay booth', hard: 1.0 },
  vacuum: { name: 'Vacuum post', hard: 1.1, metal: true },
};

function washRunY(z) {
  if (z <= WASH_RUN_START) return WASH_TOP;
  // a quartic with gentle curvature over the brow (f''(0) = 2) so a fast cart stays on the slope; it bends harder at the bottom,
  // where the curve presses the cart into the in-run instead of throwing it off
  if (z <= WASH_RUN_FLAT) { const u = (z - WASH_RUN_START) / (WASH_RUN_FLAT - WASH_RUN_START); return WASH_TOP - (WASH_TOP - 1.2) * (u * u + 2 * u ** 3 - 2 * u ** 4); }
  const k = (Math.min(z, WASH_LIP) - WASH_RUN_FLAT) / (WASH_LIP - WASH_RUN_FLAT);
  return 1.2 + (WASH_LIP_Y - 1.2) * k * k;
}
function washGroundAt(x, z) {
  if (Math.abs(x) <= WASH_HALF + 0.4 && z >= WASH_DECK_START && z <= WASH_LIP) return washRunY(z);
  if (Math.abs(x) <= WASH_PIT.half && z >= WASH_PIT.z0 && z <= WASH_PIT.z1) return WASH_PIT.top;
  return 0;
}

// Soap bubbles: one instanced mesh of pooled bubbles. The tunnel's spray arches mist constantly, hits throw bursts,
// and a rider who got scrubbed trails suds for a few seconds. Art only: nothing here touches physics or score.
const Suds = (() => {
  const MAX = 320, TINTS = [0xffffff, 0xffffff, 0xd7f4ff, 0xffd9ef, 0xfff6c9];
  const pool = [];
  let mesh = null, sprays = [], soapy = 0, emitAcc = 0;
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _c = new THREE.Color();
  function init(group, arches) {
    const mat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.6, depthWrite: false, iridescence: 1, iridescenceIOR: 1.3, iridescenceThicknessMinimum: 180, iridescenceThicknessMaximum: 620, envMapIntensity: 1.8, clearcoat: 1 });
    mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), mat, MAX);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.castShadow = false; mesh.renderOrder = 2;
    pool.length = 0;
    for (let i = 0; i < MAX; i++) {
      pool.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, max: 1, size: 0.1 });
      mesh.setColorAt(i, _c.set(TINTS[i % TINTS.length]));
      mesh.setMatrixAt(i, _m.makeScale(0, 0, 0));
    }
    group.add(mesh); sprays = arches; soapy = 0;
  }
  function spawn(p, v, size, life) {
    const b = pool.find(x => x.life <= 0); if (!b) return;
    b.p.copy(p); b.v.copy(v); b.size = size; b.life = b.max = life;
  }
  function burst(p, n, speed) {
    if (!mesh) return;
    for (let i = 0; i < n; i++) spawn(p, _s.set(rand(-1, 1), rand(0.3, 1.4), rand(-1, 1)).normalize().multiplyScalar(rand(0.3, 1) * speed), rand(0.03, 0.11), rand(0.9, 2.2));
  }
  function update(dt) {
    if (!mesh || !mesh.parent) return;
    dt = Math.min(dt, 0.05);
    // the arches mist all the time; a scrubbed rider trails suds
    emitAcc += dt * 60;
    while (emitAcc >= 1) {
      emitAcc -= 1;
      const a = sprays[Math.floor(Math.random() * sprays.length)];
      if (a) spawn(_s.set(a.x + rand(-0.15, 0.15), a.y, a.z + rand(-0.2, 0.2)), new THREE.Vector3(-a.x * rand(0.2, 0.5), rand(-1.6, -0.6), rand(-0.3, 0.3)), rand(0.03, 0.08), rand(0.8, 1.6));
    }
    if (soapy > 0 && RB.chest) {
      soapy -= dt;
      const c = RB.chest.translation();
      if (Math.random() < dt * 30) spawn(_s.set(c.x + rand(-0.2, 0.2), c.y + rand(-0.1, 0.25), c.z + rand(-0.2, 0.2)), new THREE.Vector3(rand(-0.3, 0.3), rand(0.4, 0.9), rand(-0.3, 0.3)), rand(0.05, 0.12), rand(0.8, 1.6));
    }
    for (let i = 0; i < MAX; i++) {
      const b = pool[i];
      if (b.life <= 0) { _m.makeScale(0, 0, 0); mesh.setMatrixAt(i, _m); continue; }
      b.life -= dt;
      b.v.multiplyScalar(Math.exp(-1.8 * dt)); b.v.y += 0.35 * dt;          // bubbles drift up slowly
      b.p.addScaledVector(b.v, dt);
      if (b.p.y < 0.05) { b.p.y = 0.05; b.v.y = Math.abs(b.v.y) * 0.3; }
      // a bubble right against the lens would read as a giant blob, so it shrinks away close to the camera
      const a = b.life / b.max, k = b.size * Math.min(1, (1 - a) * 6 + 0.3) * (a < 0.12 ? a / 0.12 : 1) * clamp((b.p.distanceTo(camera.position) - 0.6) / 2.4, 0, 1);
      _m.compose(b.p, _q, _s.set(k, k, k)); mesh.setMatrixAt(i, _m);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  return { init, burst, update, soap(t = 3) { soapy = Math.max(soapy, t); }, reset() { soapy = 0; for (const b of pool) b.life = 0; } };
})();

// Brush spin, soap fizz and the customer's reaction. The course descriptor wires it into the run.
const CarWash = (() => {
  const brushes = [];        // { key, axis: 'y' | 'x', speed }
  let honk = -Infinity, fizz = -Infinity, scrubT = -Infinity;
  const _q = new THREE.Quaternion(), _axis = new THREE.Vector3();
  function register(key, axis, speed) { brushes.push({ key, axis, speed }); }
  // the finale: once the rider is on the tunnel floor a conveyor drags them toward the exit, and riding it out the
  // far end pays Full Service, more for every brush that scrubbed them on the way
  const CONVEYOR = 3.2, FINALE_BASE = 1200, FINALE_PER_SCRUB = 650, FINALE_MAX_SCRUBS = 6;
  let wash = { entered: false, done: false, scrubs: 0 };
  function reset() { honk = -Infinity; fizz = -Infinity; scrubT = -Infinity; wash = { entered: false, done: false, scrubs: 0 }; Suds.reset(); }
  const inTunnel = t => Math.abs(t.x) < WASH_TUNNEL.half - 0.1 && t.z > WASH_TUNNEL.z0 + 0.4 && t.z < WASH_TUNNEL.z1 + 0.6 && t.y < 1.5;
  function convey(b, h) {
    const t = b.translation();
    if (!inTunnel(t)) return false;
    const v = b.linvel(), dv = Math.max(0, CONVEYOR - v.z) * Math.min(1, 4 * h);
    if (dv > 0) b.applyImpulse({ x: 0, y: 0, z: dv * b.mass() }, true);
    return true;
  }
  function finale() {
    wash.done = true;
    const scrubs = Math.min(FINALE_MAX_SCRUBS, wash.scrubs), mult = comboMult();
    const pts = Math.round((FINALE_BASE + FINALE_PER_SCRUB * scrubs) * mult * hypeMult());
    RUN.score += pts; RUN.chain += 1; RUN.comboT = 1.8; RUN.fullService = scrubs;
    const detail = scrubs ? `${scrubs} scrub${scrubs > 1 ? 's' : ''} · rinse & dry` : 'rinse & dry';
    HUD.card('FULL SERVICE', detail, '#6fe3ff', pts, mult);
    HUD.pop('FULL SERVICE', detail);
    const c = RB.chest.translation();
    spawnText(V3(c.x, c.y + 0.8, c.z), 'FULL SERVICE!', detail, '#6fe3ff', true);
    Suds.burst(V3(c.x, c.y + 0.4, c.z), 40, 2.4);
    if (AU.ctx) { AU.tone('triangle', 660, 990, 0.12, 0.25); AU.tone('triangle', 880, 1320, 0.1, 0.3, 0.12); AU.tone('triangle', 1175, 1760, 0.08, 0.35, 0.24); }
  }
  // spin is a pure function of sim time, so replays and ghosts see the same brushes
  function step(h = 1 / 120) {
    if (G.state === 'ragdoll' && RUN && !Replay.active) {
      let riding = false;
      for (const b of Object.values(RB)) riding = convey(b, h) || riding;
      if (cartBody) convey(cartBody, h);
      if (riding) wash.entered = true;
      const c = RB.chest.translation();
      if (wash.entered && !wash.done && !isSafety() && c.z > WASH_TUNNEL.z1 + 0.4 && Math.abs(c.x) < 4) finale();
    }
    for (const br of brushes) {
      const p = propBodies.find(b => b.kinematic === br.key);
      if (!p) continue;
      _q.setFromAxisAngle(br.axis === 'x' ? _axis.set(1, 0, 0) : _axis.set(0, 1, 0), (G.simT * br.speed) % (Math.PI * 2));
      p.b.setNextKinematicRotation({ x: _q.x, y: _q.y, z: _q.z, w: _q.w });
    }
  }
  function hit(surf, speed, point) {
    // every brush contact counts toward Full Service; the words and the burst are rate-limited separately
    if (surf.brush && speed > 0.6 && G.simT - scrubT > 0.35) { scrubT = G.simT; wash.scrubs++; Suds.soap(3); }
    if (surf.brush && G.simT - fizz > 0.5 && speed > 1.2) {
      fizz = G.simT;
      if (point) Suds.burst(point, 14, 1.4);
      if (AU.ctx) { AU.burst('bandpass', 2600, 0.7, 0.35, 0.22); AU.burst('highpass', 5200, 0.5, 0.2, 0.3); }
      if (point && !Replay.active) spawnText(point.clone().setY(point.y + 0.5), pick(['SCRUB!', 'SWOOSH!', 'FWAP!']), 'full-service wash', '#6fe3ff', true);
    } else if ((surf === WASH_SURF.foam || surf === WASH_SURF.cube) && speed > 3 && point && G.simT - fizz > 0.35) {
      fizz = G.simT; Suds.burst(point, Math.min(30, Math.round(speed * 3)), 1 + speed * 0.12);
    } else if (surf.customer && G.simT - honk > 1.5 && speed > 1.5) {
      honk = G.simT;
      if (AU.ctx) { AU.tone('square', 392, 388, 0.08, 0.35); AU.tone('square', 494, 490, 0.06, 0.35, 0.18); }
      if (point && !Replay.active) spawnText(point.clone().setY(point.y + 0.6), 'MY CAR!', 'it was just washed', '#ffd23f', true);
    }
  }
  let tube = null;
  function tubeMan(segs) { tube = segs; }
  function wave(t) {
    if (!tube) return;
    tube.forEach((seg, i) => {
      seg.rotation.z = Math.sin(t * 3.1 - i * 0.7) * (0.08 + i * 0.05);
      seg.rotation.x = Math.sin(t * 2.3 - i * 0.9 + 1) * (0.05 + i * 0.03);
      for (const arm of seg.userData.arms || []) arm.rotation.x = Math.sin(t * 5.2 + arm.position.x * 3) * 0.6;
    });
  }
  return { register, reset, step, hit, tubeMan, wave, get wash() { return wash; } };
})();

function buildCarWash() {
  const conc = std(0xc9c5bc, 0.92, 0, { map: TX.concrete, bumpMap: TX.concreteBump, bumpScale: 0.8 });
  const apronMat = std(0x9fa3a6, 0.9, 0, { map: TX.concrete, bumpMap: TX.concreteBump, bumpScale: 0.6 });
  const wetMat = phys(0x5d6872, { roughness: 0.18, metalness: 0.1, clearcoat: 0.8, clearcoatRoughness: 0.15, envMapIntensity: 1.3 });
  const runMat = std(0xcdd5dd, 0.82, 0, { map: TX.concrete });
  const steel = std(0xc8ced6, 0.35, 0.9), blue = std(0x1c8fd6, 0.45, 0.15), pink = std(0xff5fa8, 0.5, 0.05), yellow = std(0xffd23f, 0.5);
  const white = std(0xf6f7f8, 0.55), foamA = std(0xffffff, 0.95), foamB = std(0x9fe3ff, 0.9), foamC = std(0xffb3dc, 0.9);
  const box = (x, y, z, w, h, d, mat, options) => addStatic(xf(propBox(w, h, d), x, y, z), mat, options);
  const text = (label, color, w, h, font, bg) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
    g.fillStyle = color; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
    // a long name shrinks to fit its board rather than losing its first and last letters
    const wide = g.measureText(label).width;
    if (wide > w * 0.92) g.font = font.replace(/(\d+(?:\.\d+)?)px/, (_, px) => `${Math.floor(px * w * 0.92 / wide)}px`);
    g.fillText(label, w / 2, h / 2 + 4);
    c.dataset.label = label; c.dataset.fit = String(g.measureText(label).width / w);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = MAXANI;
    return std(0xffffff, 0.7, 0, { map: t, transparent: !bg, alphaTest: bg ? 0 : 0.35 });
  };
  const sign = (label, x, y, z, w, h, color = '#ffffff', bg = null, ry = Math.PI, font = 'bold 92px sans-serif') =>
    addStatic(xf(new THREE.PlaneGeometry(w, h), x, y, z, 0, ry, 0), text(label, color, 1024, Math.round(1024 * h / w), font, bg), { cast: false });

  // ---- ground: apron, lot and surroundings ----
  box(0, -0.5, 18, 80, 1, 110, apronMat, { uv: 0.35, cast: false });
  staticBox(0, -0.5, 18, 40, 0.5, 55, WASH_SURF.apron);
  for (let z = 2; z <= 8; z += 2) addStatic(xf(new THREE.PlaneGeometry(0.14, 1.2), 0, 0.006, z, -Math.PI / 2), yellow, { cast: false });

  // ---- the jump tower: deck, in-run and kicker ----
  const deckLen = WASH_RUN_START - WASH_DECK_START, deckMid = WASH_DECK_START + deckLen / 2;
  box(0, WASH_TOP / 2, deckMid, 6.4, WASH_TOP, deckLen, conc, { uv: 0.4 });
  staticBox(0, WASH_TOP / 2, deckMid, 3.2, WASH_TOP / 2, deckLen / 2, WASH_SURF.deck);
  // the in-run's top surface is a sampled trimesh, so the art and the collider match exactly
  parkSurface(-WASH_HALF, WASH_HALF, WASH_RUN_START - 0.4, WASH_LIP, 4, 44, (x, z) => washRunY(z), runMat, WASH_SURF.inrun);
  // side skirts of the in-run (art only) and a solid core under it
  for (const s of [-1, 1]) {
    const shape = new THREE.Shape(); shape.moveTo(WASH_RUN_START, 0);
    for (let i = 0; i <= 40; i++) { const z = lerp(WASH_RUN_START, WASH_LIP, i / 40); shape.lineTo(z, washRunY(z) - 0.02); }
    shape.lineTo(WASH_LIP, 0); shape.closePath();
    addStatic(xf(new THREE.ExtrudeGeometry(shape, { depth: 0.18, bevelEnabled: false }), s * (WASH_HALF + 0.09) - 0.09, 0, 0, 0, -Math.PI / 2, 0), s > 0 ? blue : pink, { uv: 0.3 });
  }
  staticBox(0, WASH_LIP_Y / 2 - 0.2, WASH_LIP + 0.15, WASH_HALF, WASH_LIP_Y / 2 - 0.2, 0.15, WASH_SURF.inrun);   // kicker face, just past and below the lip so carts leaving it don't clip it
  sign('SUDS CITY', 0, 1.0, WASH_LIP + 0.01, 4.6, 1.2, '#ffffff', '#1c8fd6', 0);
  // chute rails follow the slope in short segments
  for (let i = 0; i < 12; i++) {
    const z0 = lerp(WASH_RUN_START - 0.4, WASH_LIP, i / 12), z1 = lerp(WASH_RUN_START - 0.4, WASH_LIP, (i + 1) / 12);
    const y0 = washRunY(z0), y1 = washRunY(z1), len = Math.hypot(z1 - z0, y1 - y0), ang = Math.atan2(-(y1 - y0), z1 - z0);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(ang, 0, 0)), rot = { x: q.x, y: q.y, z: q.z, w: q.w };
    for (const s of [-1, 1]) {
      const x = s * (WASH_HALF + 0.06), ym = (y0 + y1) / 2 + 0.55, zm = (z0 + z1) / 2;
      addStatic(xf(propBox(0.1, 0.1, len + 0.02), x, ym + 0.45, zm, ang), steel);
      addStatic(xf(propBox(0.06, 0.9, 0.06), x, ym, zm, ang), steel);
      staticBox(x, ym, zm, 0.06, 0.55, len / 2, WASH_SURF.rail, rot);
    }
  }
  // deck parapets and start gate
  for (const s of [-1, 1]) { box(s * 3.1, WASH_TOP + 0.55, deckMid, 0.2, 1.1, deckLen, steel); staticBox(s * 3.1, WASH_TOP + 1.2, deckMid, 0.1, 1.2, deckLen / 2, WASH_SURF.rail); }
  box(0, WASH_TOP + 0.55, WASH_DECK_START + 0.1, 6.4, 1.1, 0.2, steel); staticBox(0, WASH_TOP + 0.55, WASH_DECK_START + 0.1, 3.2, 0.55, 0.1, WASH_SURF.rail);
  for (const s of [-1, 1]) box(s * 2.7, WASH_TOP + 1.6, -26.5, 0.22, 3.2, 0.22, blue);
  box(0, WASH_TOP + 3.2, -26.5, 5.6, 0.55, 0.3, blue);
  sign('START', 0, WASH_TOP + 3.2, -26.33, 3.0, 0.5, '#ffd23f', null, 0, 'bold 80px sans-serif');
  // scaffold legs under the in-run
  for (let z = -21; z <= -4; z += 3) for (const s of [-1, 1]) {
    const h = washRunY(z);
    addStatic(xf(new THREE.CylinderGeometry(0.09, 0.09, h, 8), s * 2.3, h / 2, z), steel);
  }
  sign('NO SKIING', 3.0, WASH_TOP + 0.6, -27, 2.2, 0.5, '#c6262e', '#ffffff', -Math.PI / 2, 'bold 70px sans-serif');

  // ---- foam-cube pit ----
  const pitMid = (WASH_PIT.z0 + WASH_PIT.z1) / 2, pitHalfZ = (WASH_PIT.z1 - WASH_PIT.z0) / 2;
  box(0, WASH_PIT.top / 2, pitMid, WASH_PIT.half * 2, WASH_PIT.top, pitHalfZ * 2, foamB, { cast: false });
  staticBox(0, WASH_PIT.top / 2, pitMid, WASH_PIT.half, WASH_PIT.top / 2, pitHalfZ, WASH_SURF.foam);
  for (const s of [-1, 1]) {
    box(s * (WASH_PIT.half + 0.25), 0.4, pitMid, 0.5, 0.8, pitHalfZ * 2 + 1, pink);
    staticBox(s * (WASH_PIT.half + 0.25), 0.4, pitMid, 0.25, 0.4, pitHalfZ + 0.5, WASH_SURF.pitEdge);
  }
  for (const z of [WASH_PIT.z0 - 0.25, WASH_PIT.z1 + 0.25]) { box(0, 0.3, z, WASH_PIT.half * 2, 0.6, 0.5, pink); staticBox(0, 0.3, z, WASH_PIT.half, 0.3, 0.25, WASH_SURF.pitEdge); }
  const cubeMats = [foamA, foamB, foamC, yellow];
  let n = 0;
  for (let x = -3.6; x <= 3.6; x += 1.2) for (let z = WASH_PIT.z0 + 0.7; z <= WASH_PIT.z1 - 0.6; z += 1.5) {
    if ((n++ % 3) === 2) continue;
    const mat = cubeMats[n % cubeMats.length], s = layoutRange(0.5, 0.62);
    const m = propMesh(g => { g.add(new THREE.Mesh(new RoundedBoxGeometry(s, s, s, 2, 0.08), mat)); });
    addProp(m, V3(x + layoutRange(-0.2, 0.2), WASH_PIT.top + s / 2 + 0.01, z + layoutRange(-0.3, 0.3)), layoutRange(0, 6), [{ d: () => RAPIER.ColliderDesc.cuboid(s / 2, s / 2, s / 2), m: 1.2 }], WASH_SURF.cube);
    PROPS[PROPS.length - 1].matClear = true; m.userData.washCube = true;   // in Safety the cubes clear out of the crash mat's footprint
  }
  sign('FOAM PIT', 0, 1.25, WASH_PIT.z0 - 0.52, 3.4, 0.6, '#ffffff', '#ff5fa8', 0, 'bold 80px sans-serif');

  // ---- the wash tunnel: open-topped, with gantry arches, wet floor and spinning brushes ----
  const tLen = WASH_TUNNEL.z1 - WASH_TUNNEL.z0, tMid = (WASH_TUNNEL.z0 + WASH_TUNNEL.z1) / 2, H = 3.3;
  box(0, 0.01, tMid, WASH_TUNNEL.half * 2, 0.02, tLen, wetMat, { cast: false });
  { const d = RAPIER.ColliderDesc.cuboid(WASH_TUNNEL.half, 0.05, tLen / 2).setTranslation(0, -0.05, tMid).setFriction(0.12); STATIC.push({ desc: d, surf: WASH_SURF.wet }); }
  for (const s of [-1, 1]) {
    const x = s * (WASH_TUNNEL.half + 0.08);
    box(x, H / 2, tMid, 0.16, H, tLen, s > 0 ? blue : white, { uv: 0.5 });
    box(x - s * 0.09, 1.1, tMid, 0.02, 0.3, tLen, yellow, { cast: false });
    staticBox(x, H / 2, tMid, 0.08, H / 2, tLen / 2, WASH_SURF.tunnel);
  }
  // Keep a clear line past the solid beams. The soft brushes below can fade out instead.
  for (let z = WASH_TUNNEL.z0; z <= WASH_TUNNEL.z1 + 0.01; z += tLen / 4) {
    box(0, H + 0.15, z, WASH_TUNNEL.half * 2 + 0.6, 0.3, 0.35, steel);
    for (const s of [-1, 1]) box(s * (WASH_TUNNEL.half + 0.2), H / 2 + 0.15, z, 0.3, H + 0.3, 0.35, steel);
    staticBox(0, H + 0.15, z, WASH_TUNNEL.half + 0.3, 0.15, 0.17, WASH_SURF.gantry);
  }
  // entrance facade and the big sign
  box(0, H + 1.25, WASH_TUNNEL.z0 - 0.1, 9, 1.9, 0.3, blue);
  staticBox(0, H + 1.25, WASH_TUNNEL.z0 - 0.1, 4.5, 0.95, 0.15, WASH_SURF.sign);
  for (const s of [-1, 1]) {
    // Stop the visible columns under the sign so their faces cannot fight it for depth.
    const height = H + 0.3;
    box(s * 3.6, height / 2, WASH_TUNNEL.z0 - 0.1, 1.8, height, 0.3, white);
    staticBox(s * 3.6, (H + 2.2) / 2, WASH_TUNNEL.z0 - 0.1, 0.9, (H + 2.2) / 2, 0.15, WASH_SURF.sign);
  }
  sign('SUDS CITY CAR WASH', 0, H + 1.3, WASH_TUNNEL.z0 - 0.27, 8.4, 1.1, '#ffffff', null, Math.PI, 'bold 104px sans-serif');
  sign('ENTER ▸ BRUSHES SPINNING', 0, H + 0.55, WASH_TUNNEL.z0 - 0.27, 5.2, 0.36, '#ffd23f', null, Math.PI, 'bold 64px sans-serif');
  // brushes: vertical pairs spin so their inner faces sweep down the tunnel; a top brush rolls over them
  const stripMat = [blue, pink, yellow];
  const brush = (key, x, y, z, axis, radius, height, speed) => {
    const m = propMesh(g => {
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, height + 0.2, 10), steel);
      g.add(core);
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2;
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.06, height, radius - 0.12), stripMat[i % 3]);
        strip.position.set(Math.cos(a) * (radius + 0.12) / 2, 0, Math.sin(a) * (radius + 0.12) / 2);
        strip.rotation.y = -a + Math.PI / 2;
        g.add(strip);
      }
      if (axis === 'x') g.children.forEach(c => { c.position.applyAxisAngle(V3(0, 0, 1), Math.PI / 2); c.rotateOnWorldAxis(V3(0, 0, 1), Math.PI / 2); });
    });
    const col = axis === 'x'
      ? () => RAPIER.ColliderDesc.cylinder(height / 2, radius).setRotation({ x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 })
      : () => RAPIER.ColliderDesc.cylinder(height / 2, radius);
    addProp(m, V3(x, y, z), 0, [{ d: col, m: 50 }], WASH_SURF.brush, key);
    // a brush the camera would sit inside or look through fades instead of pulling the crash camera in among them
    PROPS[PROPS.length - 1].seeThrough = Math.max(radius, height / 2) + 0.1;
    CarWash.register(key, axis, speed);
    // frame posts that hold each brush
    if (axis === 'y') box(x, H + 0.05, z, 0.12, 0.25, 0.12, steel);
  };
  brush('brush-1L', -1.45, 1.45, 21.5, 'y', 0.92, 2.6, -6.5);   // inner faces sweep toward +z: the brushes pull you through
  brush('brush-1R', 1.45, 1.45, 21.5, 'y', 0.92, 2.6, 6.5);
  brush('brush-top', 0, 1.6, 25.2, 'x', 0.75, 4.6, -5.5);
  brush('brush-2L', -1.45, 1.45, 28.6, 'y', 0.92, 2.6, -7.5);
  brush('brush-2R', 1.45, 1.45, 28.6, 'y', 0.92, 2.6, 7.5);
  // soap arches (art only), each with a spray bar whose nozzles mist bubbles over the floor
  const sprayPoints = [];
  for (const z of [19.6, 26.9]) {
    addStatic(xf(new THREE.TorusGeometry(2.45, 0.06, 6, 24, Math.PI).scale(1, 0.25, 1), 0, H - 0.25, z + 0.35), steel, { cast: false });
    for (let i = 1; i < 8; i++) { const a = (i / 8) * Math.PI; sprayPoints.push(V3(Math.cos(a) * 2.45, H - 0.25 + Math.sin(a) * 2.45 * 0.25 - 0.05, z + 0.35)); }
  }
  for (const z of [19.6, 26.9]) for (let i = 0; i < 9; i++) {
    const a = (i / 8) * Math.PI;
    addStatic(xf(blob(rand(0.18, 0.3), 1, 0.25), Math.cos(a) * 2.45, H - 0.2 + Math.sin(a) * 0.25, z + rand(-0.2, 0.2)), i % 2 ? foamA : foamC, { cast: false });
  }

  Suds.init(courseGroup, sprayPoints);

  // ---- exit: drying lane, the customer's car and the pay booth ----
  {
    const cx = 0, cz = 36.5;
    const body = std(0x1f6bd6, 0.18, 0.55);
    box(cx, 0.62, cz, 1.82, 0.62, 4.25, body);
    box(cx, 1.15, cz - 0.15, 1.6, 0.5, 2.1, MAT.glass);
    for (const sx of [-0.78, 0.78]) for (const sz of [-1.3, 1.32]) addStatic(xf(new THREE.CylinderGeometry(0.33, 0.33, 0.24, 18), cx + sx, 0.33, cz + sz, 0, 0, Math.PI / 2), std(0x17181b, 0.85));
    staticBox(cx, 0.62, cz, 0.9, 0.31, 2.12, WASH_SURF.customer);
    staticBox(cx, 1.15, cz - 0.15, 0.8, 0.25, 1.05, WASH_SURF.customer);
    for (let i = 0; i < 6; i++) addStatic(xf(blob(0.12, 1, 0.2), cx + rand(-0.6, 0.6), 1.42, cz + rand(-1, 0.7)), foamA, { cast: false });   // leftover suds
  }
  box(-5.5, 1.3, 35, 2.2, 2.6, 2.4, white); box(-5.5, 2.75, 35, 2.6, 0.3, 2.8, pink); staticBox(-5.5, 1.3, 35, 1.1, 1.3, 1.2, WASH_SURF.booth);
  sign('PAY HERE', -5.5, 1.9, 33.78, 1.8, 0.45, '#ffffff', '#ff5fa8', Math.PI, 'bold 78px sans-serif');
  for (const x of [-9, 9]) for (const z of [4, 10, 16]) {
    addStatic(xf(new THREE.CylinderGeometry(0.14, 0.18, 1.6, 12), x, 0.8, z), yellow); addStatic(xf(new THREE.TorusGeometry(0.3, 0.05, 8, 20), x, 1.5, z + 0.25, 0, 0, 0), MAT.black);
    staticCyl(x, 0.8, z, 0.8, 0.18, WASH_SURF.vacuum);
  }
  sign('VACUUM', -9, 2.2, 3.85, 1.4, 0.36, '#ffffff', '#1c8fd6', Math.PI, 'bold 70px sans-serif');
  sign('VACUUM', 9, 2.2, 3.85, 1.4, 0.36, '#ffffff', '#1c8fd6', Math.PI, 'bold 70px sans-serif');
  // perimeter
  for (const s of [-1, 1]) { box(s * 14, 0.5, 12, 0.3, 1, 60, conc); staticBox(s * 14, 0.5, 12, 0.15, 0.5, 30, WASH_SURF.tunnel); }
  box(0, 0.5, 42, 28, 1, 0.3, conc); staticBox(0, 0.5, 42, 14, 0.5, 0.15, WASH_SURF.tunnel);
  // ---- dressing: street, verges, puddles, bunting, a pole sign, storefronts and a tube man ----
  box(0, 0.006, 50, 80, 0.012, 10, MAT.asphalt, { cast: false });
  for (let x = -36; x <= 36; x += 6) addStatic(xf(new THREE.PlaneGeometry(2.6, 0.18), x, 0.014, 50, -Math.PI / 2), yellow, { cast: false });
  for (const s of [-1, 1]) box(s * 19, 0.04, 14, 9.6, 0.08, 64, MAT.grass, { uv: 0.25, cast: false });
  for (const [x, z, r] of [[2.6, 17.3, 1.2], [-2.2, 33.8, 1.5], [3.0, 39.2, 0.9], [-3.4, 6.8, 0.8], [6.2, 12.5, 1.0]])
    addStatic(xf(new THREE.CircleGeometry(r, 28).scale(1, 0.68, 1), x, 0.01, z, -Math.PI / 2), wetMat, { cast: false });
  // painted bays for the vacuums
  for (const sx of [-1, 1]) for (let z = 1; z <= 19; z += 3) addStatic(xf(new THREE.PlaneGeometry(3.4, 0.12), sx * 10.8, 0.012, z, -Math.PI / 2), white, { cast: false });
  // bunting strung between poles and the tunnel facade
  const flagMats = [pink, blue, yellow, white];
  const poleTop = 5.2;
  for (const sx of [-1, 1]) for (const z of [-14, 6]) addStatic(xf(new THREE.CylinderGeometry(0.09, 0.12, poleTop, 10), sx * 11, poleTop / 2, z), steel);
  const bunting = (a, b, sag) => {
    const n = Math.max(8, Math.round(a.distanceTo(b) / 0.75));
    const at = t => a.clone().lerp(b, t).setY(lerp(a.y, b.y, t) - Math.sin(Math.PI * t) * sag);
    const curve = new THREE.CatmullRomCurve3([0, 0.25, 0.5, 0.75, 1].map(at));
    addStatic(new THREE.TubeGeometry(curve, 24, 0.018, 4), MAT.black, { cast: false });
    for (let i = 1; i < n; i++) {
      const t = i / n, p0 = at(t), dir = at(t + 0.01).sub(p0).normalize();
      const flag = new THREE.ConeGeometry(0.17, 0.4, 3); flag.scale(1, 1, 0.12); flag.rotateX(Math.PI); flag.translate(0, -0.2, 0);
      flag.rotateY(Math.atan2(dir.x, dir.z) + Math.PI / 2); flag.translate(p0.x, p0.y, p0.z);
      addStatic(flag, flagMats[i % 4], { cast: false });
    }
  };
  for (const sx of [-1, 1]) {
    bunting(V3(sx * 11, poleTop, -14), V3(sx * 11, poleTop, 6), 0.9);
    bunting(V3(sx * 11, poleTop, 6), V3(sx * 4.4, H + 2.1, WASH_TUNNEL.z0 - 0.2), 0.7);
  }
  bunting(V3(-11, poleTop, 6), V3(11, poleTop, 6), 1.3);
  // the tall pole sign the street sees
  {
    const px = -12.5, pz = -5, top = 8.6;
    addStatic(xf(new THREE.CylinderGeometry(0.28, 0.34, top, 14), px, top / 2, pz), steel);
    box(px, top + 1.1, pz, 6.0, 2.9, 0.4, blue);
    box(px, top - 0.45, pz, 6.2, 0.22, 0.5, yellow);
    const c = document.createElement('canvas'); c.width = 1024; c.height = 496;
    const g = c.getContext('2d');
    g.fillStyle = '#1c8fd6'; g.fillRect(0, 0, 1024, 496);
    for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(255,255,255,${0.12 + (i % 3) * 0.08})`; g.beginPath(); g.arc((i * 397) % 1024, 40 + (i * 173) % 420, 14 + (i * 7) % 38, 0, Math.PI * 2); g.fill(); }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#ffffff'; g.font = 'bold 150px sans-serif'; g.fillText('SUDS CITY', 512, 170);
    g.fillStyle = '#ffd23f'; g.font = 'bold 96px sans-serif'; g.fillText('$5 EXPRESS WASH', 512, 350);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = MAXANI;
    const face = std(0xffffff, 0.6, 0, { map: tex });
    for (const ry of [0, Math.PI]) addStatic(xf(new THREE.PlaneGeometry(5.8, 2.8), px + Math.sin(ry) * 0.21, top + 1.1, pz + Math.cos(ry) * 0.21, 0, ry, 0), face, { cast: false });
  }
  // strip-mall fronts with awnings on the near faces of the side blocks
  const awnings = [std(0xff5fa8, 0.7), std(0x2fb7a6, 0.7), std(0xffa230, 0.7), std(0x7a62d9, 0.7)];
  for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) {
    const z = -1 + i * 6.6 + (sx > 0 ? 4 : 0), fx = sx * 22 - sx * 0.05;
    box(fx - sx * 0.3, 1.5, z, 0.25, 2.6, 4.6, MAT.glass, { cast: false });
    box(fx - sx * 0.9, 3.05, z, 1.6, 0.14, 5.0, awnings[(i + (sx > 0 ? 2 : 0)) % 4], { cast: false });
    box(fx - sx * 0.12, 3.75, z, 0.12, 0.9, 5.2, white, { cast: false });
  }
  // an inflatable tube man, waving at traffic
  {
    const tm = new THREE.Group(), mat = std(0xff7a1a, 0.65), face = std(0x161616, 0.6);
    const segs = [];
    let parent = tm;
    for (let i = 0; i < 6; i++) {
      const seg = new THREE.Group(); seg.position.y = i ? 0.62 : 0.15;
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.3, 0.66, 12), mat); m.position.y = 0.33; m.castShadow = true; seg.add(m);
      if (i === 3) for (const s of [-1, 1]) { const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.1, 8), mat); arm.position.set(s * 0.72, 0.45, 0); arm.rotation.z = s * 1.1; arm.castShadow = true; seg.add(arm); seg.userData.arms = (seg.userData.arms || []).concat(arm); }
      if (i === 5) { for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), face); e.position.set(s * 0.1, 0.45, 0.26); seg.add(e); } const hair = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.32, 7), std(0x2fb7a6, 0.7)); hair.position.y = 0.8; seg.add(hair); }
      parent.add(seg); segs.push(seg); parent = seg;
    }
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.3, 14), MAT.black); base.position.y = 0.15; tm.add(base);
    tm.position.set(9.2, 0, -7.5); tm.rotation.y = -2.6; courseGroup.add(tm);
    CarWash.tubeMan(segs);
  }
  // palms and a strip-mall skyline
  const palm = (x, z, s) => {
    const h = 5 * s;
    for (let i = 0; i < 6; i++) addStatic(xf(new THREE.CylinderGeometry(0.16 * s, 0.2 * s, h / 6 + 0.05, 8), x + Math.sin(i * 0.4) * 0.15 * s, h / 12 + (i * h) / 6, z), MAT.bark, { cast: i < 3 });
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; addStatic(xf(new THREE.ConeGeometry(0.35 * s, 2.6 * s, 4), x + Math.cos(a) * 1.1 * s, h + 0.1, z + Math.sin(a) * 1.1 * s, Math.cos(a) * 1.25, 0, -Math.sin(a) * 1.25 + Math.PI / 2 * 0), MAT.leafB); }
  };
  for (const [x, z, s] of [[-16.5, -6, 1.1], [16.5, -2, 1.0], [-17, 18, 1.2], [17, 24, 1.1], [-16, 38, 1.0], [16.5, 40, 1.2]]) palm(x, z, s);
  for (const [x, z, w, h, d, m] of [[-30, 10, 16, 9, 30, MAT.cityC], [30, 14, 16, 11, 26, MAT.cityA], [0, 62, 40, 14, 12, MAT.cityB], [-40, 50, 18, 22, 14, MAT.cityD], [42, 54, 16, 26, 14, MAT.cityD]]) box(x, h / 2, z, w, h, d, m, { uv: 0.16, cast: false });
}

COURSES.carwash = {
  id: 'carwash', name: 'Suds City Car Wash', start: V3(0, WASH_TOP, -29),
  lip: WASH_LIP, lipName: 'kicker', safetyLaunch: true, huckLift: [2.4, 0.4], bailLift: [0.9, 0.1], huckBack: 3.2, huckForward: 0.4, huckWidth: WASH_HALF * 2, previewTarget: V3(0, 2.4, 10),
  previewYaw: 0.9, previewPitch: 0.38, previewDist: 40, rideRamps: true,
  // inside the tunnel the walls would hide the rider, so look down into it from above and behind
  camera: t => Math.abs(t.x) < WASH_TUNNEL.half + 0.6 && t.z > WASH_TUNNEL.z0 - 1 && t.z < WASH_TUNNEL.z1 + 0.5 && t.y < 2.6 ? { yaw: 2.95, pitch: 1.02, dist: 9 } : null,
  bed: 'amb_carwash',   // brush motors, spray and drains
  build: buildCarWash, groundAt: washGroundAt, step: h => CarWash.step(h),
  reset: () => CarWash.reset(), update: dt => { CarWash.wave(performance.now() / 1000); Suds.update(dt); }, onHit: (surf, speed, point) => CarWash.hit(surf, speed, point),
};
