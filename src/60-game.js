import { arcadeBonuses, arcadeVerdict } from './modules/report-results.mjs';

// ================= HUD =================
const BODY_SHAPES = {
  head: '<circle cx="50" cy="16" r="11"/>', chest: '<rect x="36" y="30" width="28" height="36" rx="9"/>', pelvis: '<rect x="37" y="67" width="26" height="15" rx="6"/>',
  upperArmL: '<rect x="66" y="32" width="9" height="27" rx="4.5"/>', forearmL: '<rect x="68" y="61" width="8" height="30" rx="4"/>',
  upperArmR: '<rect x="25" y="32" width="9" height="27" rx="4.5"/>', forearmR: '<rect x="24" y="61" width="8" height="30" rx="4"/>',
  thighL: '<rect x="51" y="84" width="12" height="38" rx="6"/>', shinL: '<rect x="52" y="124" width="10" height="36" rx="5"/>', footL: '<rect x="51" y="162" width="15" height="8" rx="4"/>',
  thighR: '<rect x="37" y="84" width="12" height="38" rx="6"/>', shinR: '<rect x="38" y="124" width="10" height="36" rx="5"/>', footR: '<rect x="34" y="162" width="15" height="8" rx="4"/>',
};
$('bodysvg').innerHTML = Object.entries(BODY_SHAPES).map(([k, s]) => s.replace('/>', ` id="bm-${k}" fill="rgba(255,255,255,.18)" stroke="rgba(255,255,255,.35)" stroke-width="1"/>`)).join('') +
  '<text x="88" y="178" font-size="9" fill="rgba(255,255,255,.5)" font-weight="800">L</text><text x="6" y="178" font-size="9" fill="rgba(255,255,255,.5)" font-weight="800">R</text>';
const HUD = {
  card(label, detail, color, pts, mult) {
    const feed = $('feed'), el = document.createElement('div');
    el.className = 'card'; el.style.setProperty('--c', color);
    el.innerHTML = `<b>${label}</b><em>${detail}</em><div class="pts">+${fmt(pts)}${mult > 1.01 ? `<small>×${mult.toFixed(2).replace(/0$/, '')}</small>` : ''}</div>`;
    feed.prepend(el);
    while (feed.children.length > (innerWidth < 620 ? 3 : innerWidth < 1000 ? 4 : 5)) feed.lastChild.remove();
    setTimeout(() => el.classList.add('out'), 3800); setTimeout(() => el.remove(), 4500);
    const s = $('score'); s.classList.add('bump'); setTimeout(() => s.classList.remove('bump'), 120);
  },
  bodymap() {
    for (const k of ORDER) {
      const t = RUN.parts[k] || 0, el = $('bm-' + k);
      if (el) el.setAttribute('fill', t ? TIER[Math.min(5, t)].color : 'rgba(255,255,255,.18)');
    }
  },
  hint(html) {
    const hint = $('hint');
    hint.innerHTML = html;
    hint.classList.remove('fade-out');
    const meter = hint.querySelector('#meter');
    this.chargeFill = meter?.firstElementChild;
    this.chargeMarker = meter?.lastElementChild;
    this.lastCharge = -1;
    this.bailMeter = hint.querySelector('#bail-meter');
  },
  charge(value) {
    if (!this.chargeFill || this.lastCharge === value) return;
    this.lastCharge = value;
    const percent = value * 100 + '%';
    this.chargeFill.style.width = percent;
    this.chargeMarker.style.left = `calc(${percent} - 2px)`;
  },
  pop(big, small) { const p = $('pop'); p.innerHTML = big + (small ? `<small>${small}</small>` : ''); p.classList.remove('show'); void p.offsetWidth; p.classList.add('show'); },
};

// ================= GAME STATE =================
const G = {
  state: 'title', simT: 0, h: 1 / 120, timeScale: 1, slowT: 0, slowScale: 1, slowCool: 0, hitStop: 0, kickT: 0, kickDir: V3(0, -1, 0), xray: 0, xrayT: 0, flash: 0,
  charge: 0, chargeDir: 1, charging: false, riderAttached: true, cartIgnoreT: 0, releaseT: 0, stillT: 0, endT: 0,
  shake: 0, focus: null, focusT: 0, shownScore: 0, painT: 0, xrayOn: false, lastClang: 0, titleT: 0,
  aimYaw: 0, keys: {}, xrayCool: 0, braceTime: 0, wantsBrace: false, wantsFlail: false, braced: false, braking: false, furthestZ: -Infinity,
  cam: { tgt: V3(0, 3, -4), yaw: 0.9, pitch: 0.3, dist: 18, fov: 50, userYaw: 0, userPitch: 0, zoom: 1 },
};
const prevVel = {};
let mode = 'arcade';
const safetyGear = { helmet: [], padding: [], armor: [] };
const foamMaterial = std(0x384d52, 0.84), shellMaterial = std(0xe4b454, 0.51, 0.05);
function addSafetyGear(id, part, geometry, material, y, z) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(0, y, z);
  mesh.visible = false;
  mesh.castShadow = true;
  RV[part].g.add(mesh);
  safetyGear[id].push(mesh);
  return mesh;
}
addSafetyGear('helmet', 'head', new THREE.SphereGeometry(0.185, 20, 10, 0, Math.PI * 2, 0, 1.57), shellMaterial, 0.025, 0).scale.set(1.03, 0.97, 1.07);
for (const suffix of ['L', 'R']) {
  for (const part of ['forearm', 'shin']) {
    addSafetyGear('padding', part + suffix, new RoundedBoxGeometry(0.155, 0.19, 0.07, 2, 0.025), foamMaterial, 0.005, 0.076);
  }
}
addSafetyGear('armor', 'chest', new RoundedBoxGeometry(0.29, 0.24, 0.09, 2, 0.025), foamMaterial, 0.01, 0.107);
addSafetyGear('armor', 'pelvis', new RoundedBoxGeometry(0.22, 0.12, 0.075, 2, 0.026), foamMaterial, 0.01, 0.105);
function updateSafetyGear(xray = G.xrayOn) {
  for (const [item, meshes] of Object.entries(safetyGear)) {
    const equipped = !xray && isSafety() && Gear.level(item) > 0;
    for (const mesh of meshes) mesh.visible = equipped;
  }
}
const isSafety = () => mode === 'safety';
const BRACE_LIMIT = 1.85;
const BRACE_POSE = {
  ...SEAT_POSE,
  chest: qE(0.38, 0, 0), head: qE(0.48, 0, 0),
  upperArmL: qE(0.7, 0, 2.62), upperArmR: qE(0.7, 0, -2.62),
  forearmL: qE(0.18, 0, 1.2), forearmR: qE(0.18, 0, -1.2),
};
// Title screen idle: the rider waits in the cart, breathing, looking around and now and then waving at the camera.
const IDLE_POSE = Object.fromEntries(Object.keys(SEAT_POSE).map(k => [k, new THREE.Quaternion()]));
const IDLE_ARMS = {
  upperArmL: qE(-0.62, 0, 0.32), forearmL: qE(-1.25, 0, 0.18), upperArmR: qE(-0.62, 0, -0.32), forearmR: qE(-1.25, 0, -0.18),
};
const _idleQ = new THREE.Quaternion();
function idlePose(t) {
  for (const k in SEAT_POSE) IDLE_POSE[k].copy(IDLE_ARMS[k] || SEAT_POSE[k]);
  const breathe = Math.sin(t * 1.7);
  IDLE_POSE.chest.multiply(_idleQ.setFromEuler(new THREE.Euler(breathe * 0.035, Math.sin(t * 0.23) * 0.08, 0)));
  // the head drifts between looks, with a quick glance every few seconds
  const glance = Math.sin(t * 0.37) * 0.45 + Math.sin(t * 0.91 + 1.3) * 0.18 + (Math.sin(t * 0.13) > 0.82 ? 0.5 : 0);
  IDLE_POSE.head.copy(qE(-0.1 + Math.sin(t * 0.53) * 0.12 + breathe * 0.02, glance, Math.sin(t * 0.29) * 0.08));
  // a wave every nine seconds, eased in and out
  const w = (t % 9) / 1.9, wave = w < 1 ? Math.sin(Math.PI * w) ** 0.6 : 0;
  if (wave > 0.001) {
    IDLE_POSE.upperArmR.slerp(_idleQ.copy(qE(-0.35, 0, -2.55)), wave);
    IDLE_POSE.forearmR.slerp(_idleQ.copy(qE(-0.35, 0, -2.35 + Math.sin(t * 13) * 0.42)), wave);
  }
  // hands drum on the cart rim between waves
  IDLE_POSE.forearmL.multiply(_idleQ.setFromEuler(new THREE.Euler(Math.max(0, Math.sin(t * 9)) * 0.06, 0, 0)));
  return IDLE_POSE;
}
const checkpointMarker = new THREE.Group();
const checkpointMaterial = new THREE.MeshBasicMaterial({ color: 0x75f4b4 });
const checkpointLine = new THREE.Mesh(new THREE.BoxGeometry(1, 0.02, 0.27), checkpointMaterial);
checkpointLine.position.y = 0.04;
checkpointMarker.add(checkpointLine);
for (const side of [-1, 1]) {
  const pole = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.35, 0.11), checkpointMaterial);
  pole.position.set(side, 0.68, 0);
  checkpointMarker.add(pole);
}
scene.add(checkpointMarker);
function placeCheckpointMarker() {
  SafetyMat.preview();
  checkpointMarker.visible = isSafety();
  if (!isSafety()) return;
  const stage = Safety.stage(activeCourse.id);
  const x = stage.x ?? 0;
  checkpointMarker.position.set(x, groundAt(x, stage.checkpoint) + (activeCourse.rideRamps ? 0.01 : 0), stage.checkpoint);
  checkpointLine.scale.x = stage.width;
  checkpointMarker.children[1].position.x = -stage.width / 2;
  checkpointMarker.children[2].position.x = stage.width / 2;
}
function updateSafetyDashboard(burden) {
  const dashboard = $('safety-dashboard');
  const hidden = !isSafety();
  if (dashboard.hidden !== hidden) dashboard.hidden = hidden;
  if (hidden) return;
  const stage = Safety.stage(activeCourse.id);
  const distance = Math.max(0, Math.ceil(stage.checkpoint - G.furthestZ));
  burden ??= Safety.burden(RUN);
  setHudText($('safety-distance'), distance ? `Landing ${distance} m` : 'Landing reached');
  setHudText($('safety-condition'), `${burden} / ${stage.budget} damage`);
  $('safety-condition').classList.toggle('over-limit', burden > stage.budget);
  dashboard.style.setProperty('--reserve', G.braceTime / BRACE_LIMIT);
  dashboard.classList.toggle('bracing', G.braced);
  setHudText($('brace-caption'), G.braking ? 'Braking' : G.braced ? 'Braced' : G.braceTime > 0 ? 'Brace reserve' : 'Brace spent');
  dashboard.classList.toggle('braking', G.braking);
}
function updateBrace(h) {
  G.braced = isSafety() && G.wantsBrace && G.braceTime > 0 && (G.state === 'rolling' || G.state === 'ragdoll');
  if (G.braced) G.braceTime = Math.max(0, G.braceTime - h);
}
// left/right input: +1 = screen-right, -1 = screen-left
const steerInput = () => (((G.keys.ArrowRight || G.keys.KeyD) ? 1 : 0) - ((G.keys.ArrowLeft || G.keys.KeyA) ? 1 : 0)) || padSteer;
const foreAftInput = () => (((G.keys.ArrowUp || G.keys.KeyW) ? 1 : 0) - ((G.keys.ArrowDown || G.keys.KeyS) ? 1 : 0)) || padForward;
const wheelForward = V3();
const AIM_MAX = 0.32;
const brakeInput = () => padBrake || G.keys.ShiftLeft || G.keys.ShiftRight;
// On most courses the cart only steers and brakes on the start deck. Courses with rideRamps keep the
// rider seated down their ramps, so the wheels work wherever they touch the ground.
function cartOnGround() {
  const t = cartBody.translation();
  if (!activeCourse.rideRamps) return t.y > activeCourse.start.y - 0.1;
  return t.y - groundAt(t.x, t.z) < 0.35;
}
function updateBrake(h) {
  G.braking = false;
  if (!isSafety() || G.state !== 'rolling' || !brakeInput()) return;
  if (!cartOnGround()) return;
  const velocity = cartBody.linvel();
  const speed = Math.hypot(velocity.x, velocity.z);
  // the brake keeps a run moving at 3.4 m/s, except past a course's brakeStopZ, where it can bring the ride to a halt
  const floor = activeCourse.brakeStopZ != null && cartBody.translation().z > activeCourse.brakeStopZ ? 0 : 3.4;
  const loss = Math.min(speed - floor, 5.8 * h);
  if (loss <= 0) return;
  const retain = 1 - loss / speed;
  cartBody.setLinvel({ x: velocity.x * retain, y: velocity.y * retain, z: velocity.z * retain }, true);   // y too, or braking on a slope drives the cart into it
  G.braking = true;
}
// ground arrow shown while aiming
const aimArrow = (() => {
  const sh = new THREE.Shape(); // tip toward -y so it points +z once laid flat
  sh.moveTo(-0.16, 0); sh.lineTo(0.16, 0); sh.lineTo(0.16, -2.2); sh.lineTo(0.42, -2.2); sh.lineTo(0, -3.0); sh.lineTo(-0.42, -2.2); sh.lineTo(-0.16, -2.2); sh.closePath();
  const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.5, depthWrite: false, fog: false }));
  m.rotation.x = -Math.PI / 2; m.position.z = 0.7; m.renderOrder = 5;
  const g = new THREE.Group(); g.add(m); g.visible = false; scene.add(g); return g;
})();
const aimPipCount = 9;
const aimPips = new THREE.InstancedMesh(
  new THREE.PlaneGeometry(0.12, 0.36),
  new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, opacity: 0.57, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
  aimPipCount
);
aimPips.frustumCulled = false;
aimPips.visible = false;
scene.add(aimPips);
const pipPose = new THREE.Object3D();
function updateAimPips() {
  const course = activeCourse;
  const end = (course.lip - course.start.z - 0.45) / Math.cos(G.aimYaw);
  aimPips.material.color.setHex(isSafety() ? 0x9affbf : 0xffd451);
  pipPose.rotation.set(-Math.PI / 2, 0, G.aimYaw);
  for (let i = 0; i < aimPipCount; i++) {
    const d = lerp(4.2, end, i / (aimPipCount - 1));
    const x = course.start.x + Math.sin(G.aimYaw) * d, z = course.start.z + Math.cos(G.aimYaw) * d;
    pipPose.position.set(x, groundAt(x, z) + 0.025, z);
    pipPose.updateMatrix();
    aimPips.setMatrixAt(i, pipPose.matrix);
  }
  aimPips.instanceMatrix.needsUpdate = true;
}
// The lip strip has its own colours (white while the window is coming, orange while it is open) so it
// never blends into the yellow stair nosings and dock paint.
const HUCK_SOON_COLOR = 0xf4f7ff, HUCK_OPEN_COLOR = 0xff6a1a;
const huckStrip = new THREE.Mesh(
  new THREE.PlaneGeometry(1, 0.42),
  new THREE.MeshBasicMaterial({ color: HUCK_OPEN_COLOR, side: THREE.DoubleSide, depthWrite: false, transparent: true })
);
huckStrip.rotation.x = -Math.PI / 2;
huckStrip.visible = false;
scene.add(huckStrip);
// The perfect-bail window is sized in time, not distance: it opens HUCK_WINDOW_S before it closes at the
// cart's approach speed (never shorter than the course's own huckBack), so full charge and the steep car wash
// approach are no harder to hit than a gentle roll. A "get ready" phase runs for HUCK_READY_S before it opens.
// The start is latched once the ready phase begins so the window can't shift under the player.
const HUCK_WINDOW_S = 0.38, HUCK_READY_S = 0.45;
function huckSpan() {
  const course = activeCourse, end = course.lip + course.huckForward;
  if (G.huckFrom != null) return { from: G.huckFrom, end };
  // ramps speed the cart up on the approach, so size the window for the speed it will have by then
  const vz = cartBody ? Math.max(cartBody.linvel().z, 0) : 0;
  const ahead = vz + Math.max(G.approachAccel || 0, 0) * (HUCK_READY_S + HUCK_WINDOW_S / 2);
  const from = Math.max(Math.min(course.lip - course.huckBack, end - ahead * HUCK_WINDOW_S), course.start.z + 1);
  return { from, end };
}
function canHuck(p = cartBody.translation()) {
  const course = activeCourse, { from, end } = huckSpan();
  // ramp courses can put the lip below the start (the car wash kicker), so check the cart is still on its surface
  const floor = course.rideRamps ? groundAt(p.x, p.z) : course.start.y;
  return p.z >= from && p.z <= end && p.y > floor - 0.3;
}
// Where the cart is relative to the window: seconds until it opens, or seconds since it closed.
function bailTiming(p = cartBody.translation(), v = cartBody.linvel()) {
  const { from, end } = huckSpan(), vz = Math.max(v.z, 0.5);
  if (p.z < from) return { phase: 'approach', lead: (from - p.z) / vz };
  if (p.z <= end && canHuck(p)) return { phase: 'open', lead: 0 };
  return { phase: 'past', lag: Math.max(p.z - end, 0) / vz };
}
// A bail pressed in the window, or in the get-ready beat just before it, locks in: the rider grips the cart and is
// thrown at the lip itself, so the launch is always off the top step, the dock edge or the kicker, never from the
// approach. The window stays as forgiving as it was in time; only where the rider leaves the cart moves.
const BAIL_AT_LIP = 0.1, BAIL_HOLD_MAX = 1.2;
function bailPress() {
  if (!G.riderAttached || G.bailQueued) return;
  const p = cartBody.translation(), timing = bailTiming(p);
  const queue = timing.phase === 'open' || (timing.phase === 'approach' && timing.lead <= HUCK_READY_S);
  if (!queue) { releaseRider(true); return; }
  const perfect = timing.phase === 'open';
  G.bailQueued = { perfect, t: G.simT, side: steerInput() };   // a side bail is chosen as you press
  if (!perfect) {
    RUN.bailTiming = { early: true, s: timing.lead };
    HUD.pop('TOO EARLY', `early by ${timing.lead.toFixed(2)} s · bailing at the ${activeCourse.lipName}`);
  } else if (AU.ctx) { AU.tone('square', 1320, 1760, 0.05, 0.08); }
  updateBailCue();
}
// once per physics step while rolling: a locked-in bail goes when the cart reaches the lip
function stepQueuedBail() {
  const q = G.bailQueued;
  if (!q || !G.riderAttached || G.state !== 'rolling') return;
  const p = cartBody.translation();
  if (p.z >= activeCourse.lip - BAIL_AT_LIP || G.simT - q.t > BAIL_HOLD_MAX) releaseRider(true);
}
const bailCue = $('huckCue'), bailLabel = $('huckLabel'), bailPrompt = $('huckPrompt');
function setHudText(node, text) {
  if (node.textContent !== text) node.textContent = text;
}
// Safety Trials walk you through each run in three steps, shown over the hint: launch, ride (stay seated: there is no
// bail in Safety), land (brace as the ring turns green). One step is lit at a time, with one line on what to do.
function flightStage() { return SafetyMat.has(activeCourse.id); }
const TUMBLE_TURN = 3.6, TUMBLE_PER_CHARGE = 1.4;
const EDGE_LIFT = 0.8, EDGE_CART_KEEP = 0.55, EDGE_CART_DROP = 1.5, EDGE_CART_TIP = 3, EDGE_PIVOT = 7.3, EDGE_EASE = 0.45;
function safetyGuide(step, body) {
  const names = ['Launch', 'Ride', 'Land'];
  const pills = names.map((name, i) => `<span class="${i < step ? 'done' : i === step ? 'on' : ''}">${i + 1} ${name}</span>`).join('<i></i>');
  // the goal heads the guide while you line up: the rider on the mat, or the cart ridden to its target
  const goal = step === 0 && Safety.stage(activeCourse.id)?.goal;
  return `${goal ? `<div class="sg-goal"><b>Goal</b>${goal}</div>` : ''}<div class="sg-steps" data-step="${step}">${pills}</div>${body}`;
}
function braceKey() { return coarsePointer.matches ? 'Brace' : 'Space'; }
// The Land step, one instruction at a time: move over the mat with the arrows, then brace once the ring turns green.
function landHint(phase) {
  if (phase === 'brace') return safetyGuide(2, `<div class="sg-now go">Hold <kbd>${braceKey()}</kbd> now</div>`);
  const where = SafetyMat.current ? 'line up over the mat' : 'line up your landing';
  const keys = coarsePointer.matches ? ['‹ ›', '↑ ↓'] : ['<kbd>←</kbd><kbd>→</kbd>', '<kbd>↑</kbd><kbd>↓</kbd>'];
  return safetyGuide(2, `<div class="sg-now">${keys[0]} ${where} &nbsp;·&nbsp; ${keys[1]} feet down</div><small class="key-hint">then hold ${braceKey()} on the green ring</small>`);
}
function updateLandHint() {
  if (!isSafety() || !G.flightHint || G.landPhase === 'brace') return;
  const ring = SafetyAir.ringState();
  const phase = G.braced || (ring && ring !== 'wait') ? 'brace' : 'move';
  if (phase !== G.landPhase) { G.landPhase = phase; HUD.hint(landHint(phase)); }
}
function updateBailCue() {
  const rolling = G.state === 'rolling';
  const position = rolling ? cartBody.translation() : null;
  const ready = rolling && canHuck(position);
  if (isSafety()) {
    // the brace ring near the ground is the Safety prompt now; the big banner stays out of the way
    if (!bailCue.hidden) bailCue.hidden = true;
    bailCue.classList.toggle('safety-cue', true); bailCue.classList.remove('bail-soon');
    setHudText(bailLabel, 'RIDER PROTECTION');
    setHudText(bailPrompt, G.braced ? 'BRACED' : 'HOLD TO BRACE');
    huckStrip.visible = false;
    return;
  }
  bailCue.classList.toggle('safety-cue', false);
  if (rolling) {
    const vz = cartBody.linvel().z, dt = G.simT - (G.approachT ?? G.simT);
    if (dt > 0) G.approachAccel = damp(G.approachAccel || 0, (vz - G.approachVz) / dt, 12, dt);
    G.approachVz = vz; G.approachT = G.simT;
  }
  const timing = rolling ? bailTiming(position) : null;
  const soon = !!timing && timing.phase === 'approach' && timing.lead <= HUCK_READY_S;
  if (soon && G.huckFrom == null) G.huckFrom = huckSpan().from;
  // the ready phase ticks three times at a rising pitch, then a brighter blip as the window opens
  if (soon) {
    const k = 1 - timing.lead / HUCK_READY_S, due = Math.min(3, 1 + Math.floor(k * 3));
    while ((G.bailTicks ?? 0) < due) { const i = G.bailTicks = (G.bailTicks ?? 0) + 1; if (AU.ctx) AU.tone('square', 760 + i * 260, 700 + i * 240, 0.045, 0.045); }
  }
  if (ready && !G.bailOpenCue) { G.bailOpenCue = true; if (AU.ctx) { AU.tone('square', 2050, 1850, 0.07, 0.08); AU.tone('triangle', 1540, 1500, 0.05, 0.12); } }
  const locked = rolling && G.bailQueued;
  bailCue.classList.toggle('bail-soon', soon && !locked);
  bailCue.classList.toggle('bail-locked', !!locked);
  setHudText(bailLabel, locked ? `LOCKED IN · LAUNCHING AT THE ${activeCourse.lipName.toUpperCase()}` : soon ? 'GET READY · BAIL ON ORANGE' : 'BAIL WINDOW · HOLD + ARROW TO FLIP');
  setHudText(bailPrompt, locked ? (G.bailQueued.perfect ? 'HOLD ON…' : 'TOO EARLY') : soon ? 'WAIT FOR IT' : 'BAIL NOW');
  if (rolling && HUD.bailMeter) {
    const meter = HUD.bailMeter;
    const distance = huckSpan().from - activeCourse.start.z;
    meter.style.setProperty('--progress', clamp((position.z - activeCourse.start.z) / distance, 0, 1));
    meter.classList.toggle('soon', soon);
    meter.classList.toggle('ready', ready);
  }
  const hidden = !ready && !soon && !locked;
  if (bailCue.hidden !== hidden) bailCue.hidden = hidden;
  huckStrip.visible = ready || soon || !!locked;
  if (!ready && !soon && !locked) return;
  // white sweeping up to full brightness while the window approaches, solid orange while it's open;
  // with Reduce motion the ready strip is steady
  const sweep = soon && !locked ? (settings.motion ? 0.85 : 0.35 + 0.65 * (1 - timing.lead / HUCK_READY_S)) : 1;
  huckStrip.material.color.setHex(soon && !locked ? HUCK_SOON_COLOR : HUCK_OPEN_COLOR);
  huckStrip.material.opacity = sweep;
  const stripZ = activeCourse.lip - 0.16, stripY = activeCourse.rideRamps ? groundAt(0, stripZ) : activeCourse.start.y;
  huckStrip.position.set(0, stripY + 0.035, stripZ);
  huckStrip.rotation.x = -Math.PI / 2 - (activeCourse.rideRamps ? Math.atan2(groundAt(0, stripZ) - groundAt(0, stripZ - 0.3), 0.3) : 0);
  huckStrip.scale.x = activeCourse.huckWidth ?? (activeCourse.id === 'plaza' ? 9.6 : 9);
}
function aimQuat(yaw) { return new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), yaw); }
const pending = new Map();

function resetVisuals() {
  setXray(false);
  Feedback.reset();
  Aerial.reset();
  Tricks.reset();
  for (const k of ORDER) {
    const R = RV[k];
    if (R.limb) { const L = R.limb; L.kinked = false; L.cur = 0; L.target = 0; L.up.quaternion.identity(); L.lo.quaternion.identity(); }
    R.flesh = R.flesh.filter(m => !decals.includes(m) && m.parent);
    for (const m of R.flesh) m.material = m.userData.mat;
  }
  for (const d of decals) d.removeFromParent(); decals.length = 0;
  for (const [key, mat] of Object.entries(boneMats)) { mat.color.set(0xd8cfb8); mat.emissive.set(0xdff0ff); mat.userData.broken = 0; }
  for (const list of Object.values(boneMeshes)) for (const m of list) { m.userData.showMark = false; if (m.userData.ownMat) { m.material = boneMats[Object.keys(boneMeshes).find(k => boneMeshes[k].includes(m))]; m.userData.ownMat = false; } m.visible = false; }
  G.xrayOn = false; currentFace = ''; setFace('happy'); FX.stars.visible = false;
  CM.shirt.color.set(pick(SHIRT_COLORS)); CM.cap.color.set(pick([0x1b4f9c, 0x222831, 0xc0392b, 0x2a9d8f, 0xf4a261]));
  if (isSafety()) {
    CM.shirt.color.set(0x227f78);
    CM.cap.color.set(Gear.level('helmet') ? 0xf3d159 : 0x203a58);
  }
  $('feed').innerHTML = '';
  for (const effect of [...FX.dust, ...FX.rings, ...FX.texts, FX.flash]) {
    effect.life = 0;
    (effect.s || effect.m).visible = false;
  }
  Scars.reset(); G.kickT = 0;
}

function startRun() {
  if (balanceSeed !== null) {
    runRandom = seededRandom(balanceSeed + ':run');
    G.simT = 0;
  }
  if (Iron.active && isSafety()) { Iron.onStart(); if (activeCourse.id !== Iron.course()) chooseCourse(Iron.course(), true); }
  Replay.reset(); cancelInput(); quietBeds(); SFX.reset(); Trails.clear(); SafetyAir.reset();
  newRun(); G.airSlowCue = false;
  Tutorial.onStart();
  CalledShot.start(balanceSeed !== null ? seededRandom(balanceSeed + ':called') : Math.random);
  Dressing.start();
  const dayNote = Lighting.nextRun();
  RUN.contractId = isSafety() ? '' : Contracts.selected(activeCourse.id);
  placeCheckpointMarker(); SafetyMat.next();   // before the world is built: the Car Wash's foam cubes clear out of the mat
  buildPhysics(); resetVisuals(); positionIdleRider(); Ghost.reset(); activeCourse.reset?.(); updateHudCourse();
  RV.head.g.scale.setScalar(Mutators.headScale());
  G.cut = null; G.fovKick = 0; G.react = null;
  G.reportPending = false; G.slowCool = 0;
  pendingRumble = null; nextRumble = 0;
  Object.assign(G, { seatNudged: false, landPhase: '', settleView: null, flightHint: false, groundT: 0, huckFrom: null, bailTicks: 0, bailOpenCue: false, parkT: 0, state: 'aim', aimYaw: 0, xrayCool: 0, charge: 0, charging: false, slowT: 0, slowScale: 1, timeScale: 1, hitStop: 0, xrayT: 0, xray: 0, flash: 0, shake: 0, cartIgnoreT: 0, lastClang: -1, stillT: 0, endT: 0, focusT: 0, shownScore: 0, painT: 0 });
  Object.assign(G.cam, { userYaw: 0, userPitch: 0, zoom: 1 });
  showLayer('report', false); $('hud').classList.remove('hidden');
  $('settingsbtn').hidden = false; $('pop').classList.remove('show');
  Object.assign(G, { braceTime: BRACE_LIMIT, braced: false, braking: false, furthestZ: activeCourse.start.z });
  $('scorelbl').textContent = isSafety() ? 'RIDER CONDITION' : 'POINTS';
  updateSafetyGear();
  updateSafetyDashboard();
  updateBailCue(); updateTouchControls();
  updateCamera(2);
  $('score').textContent = isSafety() ? '100%' : '0';
  $('hud').classList.toggle('safety-hud', isSafety()); HUD.bodymap();
  $('combo').classList.remove('on'); $('combobar').classList.remove('on'); $('hype').classList.remove('on', 'max');
  canvas.focus({ preventScroll: true });
  if (dayNote) HUD.pop(dayNote.toUpperCase(), 'the sun is back up');
  Iron.hud();
  HUD.hint(isSafety()
    ? safetyGuide(0, `${SafetyMat.current ? `Aim at the ✚ beacon · crash mat ${SafetyMat.side()}` : 'Aim down the run'}${drillOn() && Drill.active.wind ? ` · ${Drill.windText(Drill.active.wind)}` : ''}<div id="meter" aria-hidden="true"><i></i><b></b></div><small class="key-hint">← / → aim &nbsp; · &nbsp; hold ${braceKey()}, let go in the green part of the meter</small>`)
    : `Aim the ${Vehicles.current.id === 'wheelchair' ? 'chair' : 'cart'} · Release when the meter is full<div id="meter" aria-hidden="true"><i></i><b></b></div><small class="key-hint">The meter swings while you hold &nbsp; · &nbsp; ← / → aim &nbsp; · &nbsp; Space or A</small>`);
}

function launch() {
  const speed = (4.5 + G.charge * 9) * (Vehicles.current.speed ?? 1) * Mutators.launch();
  cartBody.setLinvel({ x: Math.sin(G.aimYaw) * speed, y: 0, z: Math.cos(G.aimYaw) * speed }, true);
  G.state = 'rolling'; G.releaseT = 0; G.huckFrom = null; G.bailQueued = null; G.bailTicks = 0; G.bailOpenCue = false; G.approachAccel = 0; G.approachT = null; AU.whoosh(); setFace('happy'); aimArrow.visible = false; aimPips.visible = false;
  if (isSafety()) HUD.hint(safetyGuide(1, `${Safety.stage(activeCourse.id)?.seat ?? 'Just ride.'}<small class="key-hint">← / → steer &nbsp; · &nbsp; ${coarsePointer.matches ? 'Brake' : 'Shift'} brake &nbsp; · &nbsp; no bailing in Safety</small>`));
  else HUD.hint(`Lean the ${Vehicles.current.id === 'wheelchair' ? 'chair' : 'cart'} · Bail when the ${activeCourse.lipName} turns orange<div id="bail-meter" aria-hidden="true"><i></i></div><small class="key-hint">Space to bail &nbsp; · &nbsp; Hold ← / → to kick sideways</small>`);
  updateTouchControls();
  Replay.record(0);
}
function releaseRider(bail, cause = bail ? 'bail' : 'unknown') {
  if (!G.riderAttached) return;
  G.riderAttached = false;
  // a locked-in bail takes over from whatever releases the rider first (the lip, a tip or a jolt on the way there)
  const queued = G.bailQueued;
  G.bailQueued = null;
  if (queued) { bail = true; cause = 'bail'; }
  RUN.releaseCause = cause;
  const cv = cartBody.linvel(), cw = cartBody.angvel(), cp = cartBody.translation();
  // bailing in the last stretch before the top step launches you off the lip
  const huck = queued ? queued.perfect : bail && canHuck(cp);
  // a missed bail records how early or late it was, for the HUD pop and the report tip
  if (bail && !huck && !queued && !isSafety()) {
    const timing = bailTiming(cp, cv);
    const early = timing.phase === 'approach', s = early ? timing.lead : Math.max(timing.lag, 0.01);
    RUN.bailTiming = { early, s };
    if (s < 0.6) HUD.pop(early ? 'TOO EARLY' : 'TOO LATE', `${early ? 'early' : 'late'} by ${s.toFixed(2)} s`);
  }
  const sideBail = queued ? queued.side : bail ? steerInput() : 0;
  const kick = sideBail * (huck ? 3.7 : 2.8);
  if (Math.abs(sideBail) > 0.2) RUN.sideBail = true;
  const dockSpill = !bail && activeCourse.id === "loading-dock";
  // the Car Wash kicker tips the rider out at the lip; in Safety they pop clear of the cart and keep clear of it,
  // so the flight is their own (brace ring, air steering) instead of riding the cart down onto the apron
  const kickerPop = !bail && isSafety() && activeCourse.safetyLaunch;
  // On the Steps and the Freight Yard the cart rolls off the edge with the rider in it. In Safety the rider is thrown
  // clear there: a small lift over the cart's rim, while the cart loses speed and tips nose down. It drops short and
  // the rider flies on alone, so it is plain that you are now steering yourself, not the cart.
  const edgeThrow = !bail && isSafety() && flightStage() && !activeCourse.safetyLaunch && cause === 'falling';
  // Riding in the cart used to brake a hard launch as the cart hit the steps. Thrown clear nothing does, so the speed
  // above a medium launch is eased off, keeping the spread of landings across the charge meter about as before.
  const edgeSpeed = Math.hypot(cv.x, cv.z);
  const edgeSqueeze = edgeThrow && edgeSpeed > EDGE_PIVOT ? (EDGE_PIVOT + (edgeSpeed - EDGE_PIVOT) * EDGE_EASE) / edgeSpeed : 1;
  if (huck) {
    RUN.huck = true; AU.whoosh();
    const c = RB.chest.translation(); spawnText(V3(c.x, c.y + 0.6, c.z), 'HUCK IT!', 'perfect bail', '#7cf0ff', true);
    HUD.pop(RUN.sideBail ? 'SIDE HUCK' : 'PERFECT BAIL', RUN.sideBail ? 'kicked sideways off the lip' : 'launched off the lip');
  }
  // the lift a perfect bail and a plain one add; the car wash kicker already throws the cart upward at its lip, so both add less
  const huckLift = activeCourse.huckLift ?? [5.2, 0.8], bailLift = activeCourse.bailLift ?? [3.2, 0.8];
  // some rides add a forward somersault to the huck so the rider doesn't just float down still seated
  const spin = huck ? (Vehicles.current.huckSpin ?? 0) : 0;
  const sx = Math.cos(G.aimYaw) * spin, sz = -Math.sin(G.aimYaw) * spin, pc = RB.pelvis.translation();
  for (const k of ORDER) {
    const b = RB[k], p = b.translation();
    const rx = p.x - cp.x, ry = p.y - cp.y, rz = p.z - cp.z;
    const v = { x: cv.x + cw.y * rz - cw.z * ry, y: cv.y + cw.z * rx - cw.x * rz, z: cv.z + cw.x * ry - cw.y * rx };
    v.x -= Math.cos(G.aimYaw) * kick;
    v.z += Math.sin(G.aimYaw) * kick;
    if (huck) { v.y += huckLift[0]; v.z += huckLift[1]; } else if (bail) { v.y += bailLift[0]; v.z += bailLift[1]; } else if (dockSpill) { v.y += 0.6; v.z += 1.9; } else if (kickerPop) { v.y += 1.6; v.z += 0.8; } else if (edgeThrow) { v.y += EDGE_LIFT; v.x *= edgeSqueeze; v.z *= edgeSqueeze; }
    const w = { x: cw.x * 0.5, y: cw.y * 0.5, z: cw.z * 0.5 };
    if (spin) {
      const qx = p.x - pc.x, qy = p.y - pc.y, qz = p.z - pc.z;
      v.x += -sz * qy; v.y += sz * qx - sx * qz; v.z += sx * qy;
      w.x += sx; w.z += sz;
    }
    b.setLinvel(v, true); b.setAngvel(w, true);
  }
  if (edgeThrow) {
    const yaw = G.aimYaw;
    cartBody.setLinvel({ x: cv.x * EDGE_CART_KEEP, y: cv.y - EDGE_CART_DROP, z: cv.z * EDGE_CART_KEEP }, true);
    cartBody.setAngvel({ x: cw.x + Math.cos(yaw) * EDGE_CART_TIP, y: cw.y, z: cw.z - Math.sin(yaw) * EDGE_CART_TIP }, true);
  }
  if ((edgeThrow || kickerPop) && RUN) { RUN.thrownClear = true; HUD.pop("YOU'RE FLYING!", 'get your feet under you'); }
  setRiderGroups(RIDER_NOCART); G.cartIgnoreT = kickerPop || edgeThrow ? 1.6 : dockSpill ? 0.92 : 0.45;
  G.state = 'ragdoll'; G.releaseT = 0; G.braking = false; RUN.lastContact = G.simT;
  // the press that bails (or one already held when the rider flies off) carries straight into the flip/flail hold
  if (G.actionHeld && !isSafety()) G.wantsFlail = true;
  Aerial.begin(G.aimYaw);
  // In Safety a throw starts a forward tumble, more of a turn for a harder launch: tip back (↓) to get your feet under you
  if (isSafety() && (edgeThrow || kickerPop || dockSpill)) Aerial.tumble(TUMBLE_TURN + TUMBLE_PER_CHARGE * G.charge);
  setFace('scared'); AU.whoosh(); SFX.fall();
  G.landPhase = 'move';
  HUD.hint(isSafety() ? landHint('move') :
    // the air card already lists the flip keys: the hint only adds what it leaves out
    (coarsePointer.matches ? '<span class="air-sub">Arrows alone steer your landing</span>' :
      '<span class="air-sub">Arrows alone steer your landing &nbsp;·&nbsp; controller: hold A + left stick</span>'));
  G.flightHint = true; G.groundT = 0;
  updateBailCue(); updateTouchControls();
}

// Controller rumble, scaled by how hard the hit was. Browsers without vibration support simply ignore it.
let pendingRumble = null, nextRumble = 0;
function queueImpactRumble(strong, weak, ms) {
  if (!settings.rumble) return;
  strong = clamp(strong, 0, 1);
  if (!pendingRumble || strong > pendingRumble.strong || (strong === pendingRumble.strong && ms > pendingRumble.ms)) {
    pendingRumble = { strong, weak, ms };
  }
}
function flushImpactRumble() {
  if (!pendingRumble || performance.now() < nextRumble) return;
  const { strong, weak, ms } = pendingRumble;
  pendingRumble = null;
  nextRumble = performance.now() + 100;
  rumble(strong, weak, ms);
}
function rumble(strong, weak, ms) {
  if (!settings.rumble) return;
  const pad = Array.from(navigator.getGamepads?.() || []).find(p => p?.vibrationActuator);
  pad?.vibrationActuator.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: clamp(strong, 0, 1), weakMagnitude: clamp(weak, 0, 1) })?.catch?.(() => {});
}
// The crash camera: the biggest x-ray break of the run cuts straight to a low close-up from the side
// while the clock crawls, then hands back to the chase camera.
function crashCut(part, dur) {
  if (settings.motion) return;
  const v = RB.chest.linvel();
  const heading = Math.hypot(v.x, v.z) > 0.5 ? Math.atan2(v.x, v.z) : G.aimYaw;
  const chest = RB.chest.translation(), hit = RB[part].translation();
  const target = { x: (chest.x + hit.x) / 2, y: (chest.y + hit.y) / 2 + 0.1, z: (chest.z + hit.z) / 2 };
  // Keep the camera on its current side unless that view cuts through scenery.
  // a portrait screen is narrow, so the close-up stands further back and a little higher to keep the body in frame
  const portrait = camera.aspect < 0.85, dist = portrait ? 4.2 : 2.6, pitch = portrait ? 0.3 : 0.16;
  const angles = [heading + 1.35, heading - 1.35].sort((a, b) => Math.cos(b - G.cam.yaw) - Math.cos(a - G.cam.yaw));
  for (const yaw of angles) {
    const direction = { x: Math.cos(pitch) * Math.sin(yaw), y: Math.sin(pitch), z: Math.cos(pitch) * Math.cos(yaw) };
    if (!sightClear(target, direction, dist + 0.3)) continue;
    G.cut = { part, t: dur + 0.12, yaw, pitch, dist, fov: portrait ? 44 : 34, fresh: true };
    break;
  }
}
const KICK_TIME = 0.2;
function slowmo(scale, dur, xray, focusPart) {
  if (G.slowCool > 0 && !xray) return;
  G.slowT = Math.max(G.slowT, dur); G.slowScale = Math.min(G.slowScale, scale); G.slowCool = dur + 0.9;
  G.hitStop = xray ? 0.08 : 0.05;
  if (xray) { G.xrayT = dur; G.flash = 0.2; }
  if (focusPart) { G.focus = focusPart; G.focusT = dur + 0.2; G.focusClear = null; }
  AU.slowmo();
}

// ---------- settling: the rider reacts to what just happened ----------
// Gentle springs and torques on the ragdoll after it comes to rest: hands clutch the worst injury, the body
// rocks and curls up, broken legs mean dragging yourself along on your arms, a clean landing earns a dazed
// head shake and a thumbs up, and a knockout stays down. Forces stay soft so nothing here can injure anything.
const LEG_PARTS = new Set(['thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR']);
function startReaction() {
  G.react = null;
  if (G.riderAttached || !RUN) return;
  const worst = RUN.injuries.reduce((a, b) => (b.tier > (a?.tier ?? 0) ? b : a), null);
  const arms = new Set(RUN.injuries.filter(i => i.tier >= 3 && /^(upperArm|forearm)/.test(i.part)).map(i => i.part.slice(-1))).size;
  const crawl = worst && worst.tier >= 4 && LEG_PARTS.has(worst.part) && arms < 2 && runRandom() < 0.7 && canCrawl();
  const kind = currentFace === 'ko' ? 'ko' : !worst || worst.tier < 2 ? 'daze' : crawl ? 'crawl' : 'clutch';
  G.react = { kind, part: worst?.part ?? 'chest', t: 0, phase: runRandom() * 6 };
}
const _ra = new THREE.Vector3(), _rb = new THREE.Vector3(), _rc = new THREE.Vector3();
function bodyAxes() {
  const r = RB.chest.rotation(); _q.set(r.x, r.y, r.z, r.w);
  return { up: _ra.set(0, 1, 0).applyQuaternion(_q), front: _rb.set(0, 0, 1).applyQuaternion(_q), left: _rc.set(1, 0, 0).applyQuaternion(_q) };
}
function canCrawl() {
  const chest = RB.chest.translation(), up = bodyAxes().up;
  const length = Math.hypot(up.x, up.z);
  if (length < 0.7) return false;
  const direction = { x: up.x / length, y: 0, z: up.z / length };
  const floor = groundAt(chest.x, chest.z), ahead = groundAt(chest.x + direction.x, chest.z + direction.z);
  if (Math.abs(floor - ahead) > 0.22 || chest.y - floor > 0.65) return false;
  const ray = new RAPIER.Ray({ x: chest.x, y: chest.y + 0.1, z: chest.z }, direction);
  return !world.castRay(ray, 1.0, true, undefined, undefined, undefined, undefined, collider => !riderByHandle.has(collider.handle));
}
function reachToward(k, x, y, z, gain, scale) {
  const b = RB[k], p = b.translation(), v = b.linvel(), m = PARTS[k].mass;
  const ax = (x - p.x) * gain - v.x * 7, ay = (y - p.y) * gain - v.y * 7 + 9.81 * 0.85, az = (z - p.z) * gain - v.z * 7;
  b.applyImpulse({ x: ax * m * scale, y: ay * m * scale, z: az * m * scale }, true);
}
function settleReaction(h) {
  const R = G.react; if (!R || G.riderAttached || settings.motion && R.kind !== 'daze') return;
  const previousT = R.t;
  R.t += h;
  const ease = clamp((R.t - 0.15) / 0.5, 0, 1), fade = clamp((3.2 - R.t) / 0.6, 0, 1), k = ease * fade * h;
  if (k <= 0) return;
  const { up, front, left } = bodyAxes(), wave = Math.sin(R.t * 2.6 + R.phase);
  const chest = RB.chest.translation();
  if (R.kind === 'ko') {
    // one twitch of a hand, then nothing
    if (previousT < 0.8 && R.t >= 0.8) RB.forearmR.applyImpulse({ x: 0, y: 0.6, z: 0 }, true);
    return;
  }
  if (R.kind === 'daze') {
    RB.head.applyTorqueImpulse({ x: up.x * Math.sin(R.t * 9) * 0.9 * k, y: up.y * Math.sin(R.t * 9) * 0.9 * k, z: up.z * Math.sin(R.t * 9) * 0.9 * k }, true);
    if (R.t > 0.9) reachToward('forearmR', chest.x + up.x * 0.5 + front.x * 0.35, chest.y + 0.65, chest.z + up.z * 0.5 + front.z * 0.35, 30, k);
    return;
  }
  // clutch and crawl both rock the body side to side about its length
  const roll = (R.kind === 'crawl' ? 1.2 : 3.2) * wave * k;
  RB.chest.applyTorqueImpulse({ x: up.x * roll, y: up.y * roll, z: up.z * roll }, true);
  if (R.kind === 'clutch') {
    const t = RB[R.part].translation();
    const hurtArm = /^(upperArm|forearm)([LR])$/.exec(R.part);
    for (const hand of ['forearmL', 'forearmR']) {
      if (hand === R.part || (hurtArm && hand.endsWith(hurtArm[2]))) continue;
      reachToward(hand, t.x + up.x * 0.06, t.y + 0.08, t.z + up.z * 0.06, 34, k);
    }
    // curl up: knees toward the chest
    if (LEG_PARTS.has(R.part) || R.part === 'pelvis' || R.part === 'chest') for (const shin of ['shinL', 'shinR']) {
      if (shin === R.part) continue;
      reachToward(shin, chest.x - up.x * 0.25 + front.x * 0.4, chest.y + 0.05, chest.z - up.z * 0.25 + front.z * 0.4, 14, k * 0.7);
    }
    return;
  }
  // crawl: hands take turns reaching past the head, and each pull drags the body a little that way
  const stroke = (R.t * 1.4) % 2, hand = stroke < 1 ? 'forearmL' : 'forearmR', s = stroke % 1;
  const side = hand === 'forearmL' ? 0.22 : -0.22;
  const hx = chest.x + up.x * 0.75 + left.x * side, hz = chest.z + up.z * 0.75 + left.z * side;
  if (s < 0.45) reachToward(hand, hx, groundAt(hx, hz) + 0.15, hz, 30, k);
  else {
    const flat = Math.hypot(up.x, up.z) || 1, pull = 34 * k;
    for (const part of ['chest', 'pelvis']) RB[part].applyImpulse({ x: up.x / flat * pull * PARTS[part].mass * 0.12, y: 0.4 * pull, z: up.z / flat * pull * PARTS[part].mass * 0.12 }, true);
  }
}

// ---------- contact handling ----------
function handleForce(e) {
  if (G.state === 'settle') return;
  const h1 = e.collider1(), h2 = e.collider2();
  const p1 = riderByHandle.get(h1), p2 = riderByHandle.get(h2);
  const F = e.totalForceMagnitude();
  if (p1 && p2) return;
  if (p1 || p2) {
    const part = p1 || p2, other = p1 ? h2 : h1;
    if (G.riderAttached) return;
    RUN.lastContact = G.simT;
    Aerial.contact();
    // Severity = how fast this part was actually closing on the surface (approach speed along the contact
    // normal), capped by the force-based estimate. Raw force alone spikes when a limb is squashed between
    // the body and the ground, which used to turn gentle tumbles into compound fractures.
    const dvF = F * G.h / PARTS[part].mass;
    const n = e.maxForceDirection(), pv = prevVel[part] || _v.set(0, 0, 0);
    let ox = 0, oy = 0, oz = 0; const ob = world.getCollider(other)?.parent();
    if (ob && ob.isDynamic()) { const ov = ob.linvel(); ox = ov.x; oy = ov.y; oz = ov.z; }
    const approach = Math.abs((pv.x - ox) * n.x + (pv.y - oy) * n.y + (pv.z - oz) * n.z);
    const dv = Math.min(dvF, approach * 1.1 + 0.4, 22);
    const cur = pending.get(part);
    if (!cur || dv > cur.dv) pending.set(part, { dv, surf: surfByHandle.get(other) || SURF.ground });
    return;
  }
  if (cartHandles.has(h1) || cartHandles.has(h2)) {
    const hitSurf = surfByHandle.get(cartHandles.has(h1) ? h2 : h1);
    if (G.state === 'rolling' && F > 2200 * (hitSurf?.jolt ?? 1)) releaseRider(false, 'impact:' + (hitSurf?.name ?? '?') + ':' + Math.round(F));
    if (F > 2500 && G.simT - G.lastClang > 0.09) {
      G.lastClang = G.simT; AU.clang(Math.min(10, F / 900));
      if (F > 5200) SFX.cartCrash(F / 900);
      const t = cartBody.translation();
      if (hitSurf) activeCourse.onHit?.(hitSurf, F / 900, V3(t.x, t.y + 0.6, t.z));
    }
  }
}
function onImpact(part, dv, surf) {
  if (isSafety()) surf = SafetyMat.surface(RB[part].translation(), surf);
  RUN.lastHit[part] = G.simT;
  const v = dv * surf.hard * Mutators.hit();
  (RUN.dbg || (RUN.dbg = [])).push(+v.toFixed(1));
  const t = RB[part].translation(), pos = V3(t.x, t.y, t.z);
  const pv = prevVel[part] || V3(0, -1, 0);
  const dir = pv.lengthSq() > 0.01 ? pv.clone().normalize() : V3(0, -1, 0);
  const P = PARTS[part], rad = P.col.r || 0.1;
  const cpt = pos.clone().addScaledVector(dir, rad);
  RUN.surfaces.add(surf.name);
  RUN.hits[surf.name] = (RUN.hits[surf.name] || 0) + 1;
  activeCourse.onHit?.(surf, v, cpt);
  Dressing.hit(surf, v, cpt);
  if (!RUN.firstHit && v > 3) RUN.firstHit = part;
  if (!settings.motion && surf.dust && v > 2.7 && v < 3.4) spawnDust(cpt, 3, v, surf.grass ? 0x9ab878 : 0xdccfb8);
  G.shake = Math.min(1.2, G.shake + v * 0.028);
  if (v >= 3.4) addDecal(part, cpt, dir, clamp(0.05 + v * 0.008, 0.06, 0.13));
  const cr = RB.chest.rotation(); _q.set(cr.x, cr.y, cr.z, cr.w).invert();
  const side = dir.clone().applyQuaternion(_q).x > 0 ? 'L' : 'R';
  const protectedSpeed = isSafety() ? v * SafetyAir.braceFactor(v, cpt, part) * Gear.mitigation(part) : v;
  const tier = injure(part, protectedSpeed, side);
  if (isSafety() && RUN.hitLog && RUN.hitLog.length < 40) RUN.hitLog.push([+G.simT.toFixed(2), part, +v.toFixed(1), +protectedSpeed.toFixed(1), tier]);
  if (partType(part) === 'head' && protectedSpeed >= 5) concuss(protectedSpeed);
  const impactTier = Math.max(tier, part === 'head' && protectedSpeed >= 5 && RUN.concussion ? RUN.concussion + 2 : 0);
  const hitEffect = Feedback.impact(cpt, dir, surf, v, G.simT, G.braced, impactTier, part);
  Replay.impact(v, surf, impactTier, hitEffect); Ghost.impact(v);
  if (tier >= 2 && currentFace !== 'ko') { setFace('pain'); G.painT = 1.3; }
  SFX.land(v);
  SFX.bodyHit(v, surf.name, tier >= 3);
  if (v > 2.5 && tier < 4) queueImpactRumble((v - 3) / 12 + (tier >= 3 ? 0.3 : 0), v / 10, 50 + Math.min(v, 15) * 10);
  if (tier >= 4) {
    const last = RUN.injuries[RUN.injuries.length - 1];
    // one big x-ray moment at a time; breaks during the cooldown get a short hit-stop instead
    const xray = G.xrayCool <= 0;
    if (xray) {
      slowmo(0.18, 0.75, true, part); G.xrayCool = 1.7;
      if (v > (RUN.cutV || 0) * 1.30) { RUN.cutV = v; crashCut(part, 0.75); }
    } else { G.hitStop = Math.max(G.hitStop, 0.055); G.flash = 0.12; G.fovKick = 4; }
    queueImpactRumble(1, 0.9, xray ? 220 : 130);
    AU.crack(v); SFX.fracture(part, v, true, xray); Crowd.hype(xray ? 0.12 : 0.07);
    spawnText(cpt, pick(['CRACK!', 'SNAP!', 'KRAK!', 'CRUNCH!']), last ? last.label : '', '#ff5a5a', xray, xray ? part : null);
    // the x-ray close-up sits right on the contact, so its ring stays small and warm rather than a pale disc over the film
    spawnRing(cpt, xray ? 0.42 : 0.9, xray ? 0xff7a50 : 0xffe6a0);
    if (xray) {
      // brutal but readable: a blink at the contact, a puff off the surface, a jolt along the hit, and a crack left behind
      spawnFlash(cpt, 0.55);
      if (!settings.motion && !surf.grass) spawnDust(cpt, 7, v * 0.7, surf.metal ? 0xb8bcc2 : 0xdccfb8);
      if (!settings.motion && surf.grass) spawnDust(cpt, 6, v * 0.6, 0x8a7a52);
      G.kickT = KICK_TIME; G.kickDir.copy(dir);
      Scars.add(cpt, dir, surf, v);
    }
    HUD.pop(last.detail.toUpperCase().replace('RE-INJURED: ', ''), last.label);
  } else if (tier === 3) {
    slowmo(0.25, 0.65, false, part); G.fovKick = Math.max(G.fovKick || 0, 5); AU.crack(v * 0.7); SFX.fracture(part, v, false, false); Crowd.hype(0.04);
    spawnText(cpt, pick(['CRACK!', 'TINK!', 'POP!']), '', '#ffb347'); spawnRing(cpt, 0.6);
  } else if (v > 5.5) spawnText(cpt, pick(['OOF!', 'THUD!', 'WHAM!', 'BONK!']), '', '#ffffff');
}

// Cosine of the cart's tilt. Ramp courses measure it against the surface under the wheels, not world up,
// or a 15 degree ramp would use up most of the tipping allowance before the first bump.
function rampDrop() {
  const t = cartBody.translation(), v = cartBody.linvel(), g = groundAt(t.x, t.z);
  const slope = (groundAt(t.x, t.z + 0.25) - groundAt(t.x, t.z - 0.25)) / 0.5;
  return t.y - g > 0.6 && v.y - v.z * slope < -3.5;
}
function cartUpright() {
  const r = cartBody.rotation();
  const ux = 2 * (r.x * r.y - r.w * r.z), uy = 1 - 2 * (r.x * r.x + r.z * r.z), uz = 2 * (r.y * r.z + r.w * r.x);
  if (!activeCourse.rideRamps) return uy;
  const t = cartBody.translation(), d = 0.3;
  const nx = groundAt(t.x - d, t.z) - groundAt(t.x + d, t.z), nz = groundAt(t.x, t.z - d) - groundAt(t.x, t.z + d), ny = 2 * d;
  if (t.y - groundAt(t.x, t.z) > 0.6) return uy;
  return (ux * nx + uy * ny + uz * nz) / Math.hypot(nx, ny, nz);
}

// Past the lip of a ramp course the lane funnels the cart: sideways drift bleeds off and the nose swings
// round to follow the travel direction. Steering input switches this off, so you can still change line.
function alignOnRamp(h) {
  const p = cartBody.translation();
  if (p.z < (activeCourse.alignFrom ?? activeCourse.lip - 0.5) || !cartOnGround()) return;   // a course can keep the ride tracking straight before its lip too
  const v = cartBody.linvel(), k = 1 - Math.exp(-2.4 * h);
  cartBody.setLinvel({ x: v.x * (1 - k), y: v.y, z: v.z }, true);
  const r = cartBody.rotation(), f = _v.set(0, 0, 1).applyQuaternion(_q.set(r.x, r.y, r.z, r.w));
  const err = Math.atan2(f.x, f.z) - Math.atan2(v.x, Math.max(0.5, v.z)), w = cartBody.angvel();
  cartBody.setAngvel({ x: w.x, y: w.y + (-err * 4 - w.y) * k, z: w.z }, true);
}

// ---------- main physics step ----------
function physicsStep(simDt) {
  const n = Math.max(1, Math.ceil(simDt / (1 / 120) - 1e-6)), h = simDt / n;
  world.timestep = h; G.h = h;
  for (let i = 0; i < n; i++) {
    updateBrace(h);
    updateBrake(h);
    if (!G.riderAttached) applyJointLimits(h, G.braced ? 10 : currentFace === 'ko' ? 1.2 : 2.6);
    for (const k of ORDER) { const v = RB[k].linvel(); (prevVel[k] || (prevVel[k] = V3())).set(v.x, v.y, v.z); }
    const st = steerInput();
    // a locked-in bail stops steering: the arrows held now are for the flip that follows
    if (st && G.state === 'rolling' && G.riderAttached && !G.bailQueued && cartOnGround()) {
      const ride = Vehicles.current, a = 4.2 * ride.steer * cartBody.mass() * h * st;
      cartBody.applyImpulse({ x: -Math.cos(G.aimYaw) * a, y: 0, z: Math.sin(G.aimYaw) * a }, true);
      if (ride.yaw) cartBody.applyTorqueImpulse({ x: 0, y: -ride.yaw * h * st, z: 0 }, true);
    }
    Vehicles.step(h);
    if (activeCourse.rideRamps && G.state === 'rolling' && G.riderAttached && !st) alignOnRamp(h);
    activeCourse.step?.(h);
    Aerial.step(h, st, foreAftInput(), G.wantsFlail && !isSafety(), G.wantsFlail || G.braced || (isSafety() && G.wantsBrace));
    Iron.applyWind(h); Drill.applyWind(h);
    world.step(eq);
    G.simT += h;
    if (G.state !== 'settle') SafetyAir.step(h);
    if (isSafety()) SafetyMat.step(h);
    if (!G.riderAttached) for (const k of ORDER) { // safety net: a solver hiccup must never fling the body across the map
      const v = RB[k].linvel(), sp = Math.hypot(v.x, v.y, v.z);
      if (sp > 28) { const f = 28 / sp; RB[k].setLinvel({ x: v.x * f, y: v.y * f, z: v.z * f }, true); }
    }
    pending.clear();
    eq.drainContactForceEvents(handleForce);
    for (const [part, p] of pending) if (p.dv >= 2.0 && G.simT - (RUN.lastHit[part] ?? -1) > 0.12) onImpact(part, p.dv, p.surf);
    Tricks.step(h);
    if (G.riderAttached) {
      poseRiderInCart(G.state === 'rolling' ? Math.sin(G.simT * 40) * 0.004 : 0, G.braced ? BRACE_POSE : SEAT_POSE);
      if (G.state === 'rolling') stepQueuedBail();
      if (G.state === 'rolling' && G.riderAttached) {
        const cy = cartBody.translation().y, uy = cartUpright();
        // ramp courses keep the rider aboard until the cart is genuinely falling
        // On ramp courses a steep in-run is fast but not a fall, and a cart floating over a brow lands back on
        // the slope. Only a real drop counts: well clear of the surface and falling relative to its slope.
        const dropping = activeCourse.rideRamps ? rampDrop() : cy < activeCourse.start.y - 0.15;
        const tipLimit = activeCourse.rideRamps ? 0.85 : 0.9;
        if (uy < tipLimit || dropping) releaseRider(false, uy < tipLimit ? 'tipped:' + uy.toFixed(2) : 'falling');
      }
    }
    if (isSafety() && (G.state === 'rolling' || G.state === 'ragdoll')) {
      const chest = RB.chest.translation();
      const stage = Safety.stage(activeCourse.id);
      const inLane = Math.abs(chest.x - (stage.x ?? 0)) <= stage.width / 2;
      if (chest.z < stage.checkpoint || (inLane && (!G.riderAttached || activeCourse.rideRamps))) {
        G.furthestZ = Math.max(G.furthestZ, chest.z);
      }
    }
    if (G.cartIgnoreT > 0 && (G.cartIgnoreT -= h) <= 0) setRiderGroups(RIDER_FULL);
  }
}

// ---------- camera ----------
function riderCenter(out) { const t = RB.chest.translation(); return out.set(t.x, t.y, t.z); }
// The settle camera picks a side with a clear view of the rider: rays from the head, chest and pelvis toward
// each candidate camera spot, blocked by anything but the rider (props, the cart, walls). It prefers the
// current side, and on a portrait screen it looks down from higher up so the cart cannot sit in front.
const SETTLE_PARTS = ['head', 'chest', 'pelvis'];
const _settleRay = new THREE.Raycaster(), _v3 = new THREE.Vector3(), _settleScene = [];
function solidHit(h) {
  for (let o = h.object; o; o = o.parent) if (!o.visible) return false;
  const m = h.object.material;
  return h.object.isMesh && !(m && (m.transparent && m.opacity < 0.6 || m.depthWrite === false));
}
const _textNdc = new THREE.Vector3();
// Is there a clear line from p along the unit direction for reach metres? Colliders other than the rider's
// block it, and so do the drawn course and cart: buildings, walls and trim are drawn without colliders. The drawn
// check runs from the far end back to p, since a wall is only solid from the side it is drawn on.
function sightClear(p, direction, reach) {
  if (world.castRay(new RAPIER.Ray(p, direction), reach, true, undefined, undefined, undefined, undefined, collider => !riderByHandle.has(collider.handle))) return false;
  _settleRay.camera = camera; _settleScene.length = 0; _settleScene.push(courseGroup, cartGroup);
  _v3.set(-direction.x, -direction.y, -direction.z);
  _settleRay.set(_v.set(p.x, p.y, p.z).addScaledVector(_v3, -reach), _v3); _settleRay.far = reach - 0.1;
  return !_settleRay.intersectObjects(_settleScene, true).some(solidHit);
}
// How far the chase camera can sit from p along the unit direction before something solid is in the way: colliders
// (not the rider's or the cart's, which is see-through wire) and the drawn course, checked from the far end back.
function chaseReach(p, direction, reach) {
  let free = reach;
  const hit = world.castRay(new RAPIER.Ray(p, direction), reach, true, undefined, undefined, undefined, undefined,
    collider => !riderByHandle.has(collider.handle) && collider.parent()?.handle !== cartBody.handle);
  if (hit) free = Math.min(free, hit.timeOfImpact ?? hit.toi);
  _settleRay.camera = camera; _settleScene.length = 0; _settleScene.push(courseGroup);
  _v3.set(-direction.x, -direction.y, -direction.z);
  _settleRay.set(_v.set(p.x, p.y, p.z).addScaledVector(_v3, -reach), _v3); _settleRay.far = reach - 0.1;
  for (const h of _settleRay.intersectObjects(_settleScene, true)) if (solidHit(h)) free = Math.min(free, reach - h.distance);
  return free;
}
const CHASE_MIN = 2.2, CHASE_GAP = 0.4, CHASE_EVERY = 0.08, CHASE_STEPS = [1, 0.8, 0.62, 0.46, 0.32], _v4 = new THREE.Vector3();
const SETTLE_SWAY = 0.22;
function settleView() {
  const portrait = camera.aspect < 0.85, pitch = portrait ? 0.72 : 0.42, dist = portrait ? 6.4 : 5.4;
  const from = RB.chest.translation(), start = Math.atan2(camera.position.x - from.x, camera.position.z - from.z);
  // checks reach a little past the camera, which can sit a touch further out than asked (zoom, damping)
  const reach = dist * 1.1 + 0.3;
  const clearAt = yaw => {
    const direction = { x: Math.cos(pitch) * Math.sin(yaw), y: Math.sin(pitch), z: Math.cos(pitch) * Math.cos(yaw) };
    let clear = 0;
    for (const k of SETTLE_PARTS) {
      const p = RB[k].translation();
      if (sightClear({ x: p.x, y: p.y + 0.05, z: p.z }, direction, reach)) clear++;
    }
    // the camera spot itself must be above the ground there
    const cx = from.x + direction.x * dist, cz = from.z + direction.z * dist;
    if (from.y + direction.y * dist < groundAt(cx, cz) + 0.5) clear = Math.min(clear, 1);
    return clear;
  };
  let best = null;
  for (let i = 0; i < 16; i++) {
    const yaw = start + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 8), clear = clearAt(yaw);
    const score = clear * 10 - i * 0.1;
    if (!best || score > best.score) best = { yaw, score, clear };
    if (clear === SETTLE_PARTS.length) break;
  }
  // the camera sways slowly to keep the shot alive, but only if both ends of the sway are clear too
  const full = SETTLE_PARTS.length;
  const sway = best.clear === full && clearAt(best.yaw - SETTLE_SWAY) === full && clearAt(best.yaw + SETTLE_SWAY) === full ? SETTLE_SWAY : 0;
  // when the current side is blocked, cut to the clear one: a swing round would pass through whatever is in the way
  return { yaw: best.yaw, pitch, dist, clear: best.clear, sway, snap: best.yaw !== start };
}
function updateCamera(dt) {
  const C = G.cam; let target = _v2, yaw, pitch, dist, fov = 50;
  if (G.state === 'title') {
    // a three-quarter close-up of the rider waiting in the cart, set to the right of the menu panel
    G.titleT += dt;
    const c = cartBody.translation(), r = cartBody.rotation();
    _v.set(0, 0, 1).applyQuaternion(_q.set(r.x, r.y, r.z, r.w));
    yaw = Math.atan2(_v.x, _v.z) + 0.78 + (settings.motion ? 0 : Math.sin(G.titleT * 0.12) * 0.16);
    const wide = innerWidth / innerHeight > 1.15, side = wide ? 1.35 : 0;
    target.set(c.x, c.y + (wide ? 1.0 : 1.25), c.z);
    target.x -= Math.cos(yaw) * side; target.z += Math.sin(yaw) * side;
    pitch = 0.2; dist = wide ? 5.6 : 7.4; fov = 46;
    const o = activeCourse.titleCamera?.(target);
    if (o) { yaw += o.yaw ?? 0; pitch = o.pitch ?? pitch; dist = o.dist ?? dist; }
  } else if (G.state === 'aim' || G.state === 'rolling') {
    const t = cartBody.translation(); target.set(t.x + 0.3, t.y + 1.0, t.z + 1.6);
    yaw = 2.72; pitch = 0.38; dist = 6.2;
    if (activeCourse.id !== 'plaza') { target.z += 1.15; yaw = 2.84; pitch = 0.42; dist = 7.1; }
    // dressing the set: look down at the slot being changed, then drift back to the cart
    const slot = Dressing.view();
    if (slot) { target.set(slot.x, slot.y + 0.3, slot.z); yaw = 2.62; pitch = 0.72; dist = 7.4; }
    if (G.state === 'rolling') {
      const v = cartBody.linvel();
      target.z += Math.min(2.2, v.z * 0.15);
      dist += Math.min(1.6, Math.hypot(v.x, v.z) * 0.12);
    }
  } else {
    riderCenter(target); const v = RB.chest.linvel(); target.x += v.x * 0.12; target.y += v.y * 0.06 + 0.2; target.z += v.z * 0.15;
    yaw = 1.2; pitch = 0.27; dist = 7.2;
    // air time: a slow push in while the clock runs slow, released as it speeds back up for the landing
    if (!settings.motion && G.state === 'ragdoll' && G.slowT <= 0 && G.timeScale < 0.95) { const k = (1 - G.timeScale) / 0.7; dist *= 1 - 0.2 * k; fov = 50 - 7 * k; }
    // in flight, frame the predicted landing too: the target leans toward it and the camera rises a little, so
    // the marker sits in the middle of the screen instead of under the HUD. Reduce motion uses a fixed lift instead.
    if (G.state === 'ragdoll' && Aerial.airborne()) {
      const spot = Aerial.landing(), portrait = camera.aspect < 0.85;
      if (spot && !settings.motion) {
        _v.set(spot[0], spot[1], spot[2]);
        const gap = _v.distanceTo(target), dx = _v.x - target.x, dz = _v.z - target.z, flat = Math.hypot(dx, dz);
        // aim between rider and landing and pull back far enough to fit both. The camera looks across the flight
        // (side-on and a little behind) on a wide screen, and straight down it on a portrait screen so the flight
        // runs up the screen instead of off its narrow sides. Steering that moves the landing swings it round.
        target.lerp(_v, 0.5);
        const behind = flat > 0.5 ? Math.atan2(-dx, -dz) : G.aimYaw + Math.PI;
        if (portrait) { yaw = behind; pitch = 0.62; }
        else {
          const sides = [behind + 1.15, behind - 1.15];
          yaw = Math.cos(sides[0] - C.yaw) >= Math.cos(sides[1] - C.yaw) ? sides[0] : sides[1];
          pitch += 0.14;
        }
        yaw = C.yaw + Math.atan2(Math.sin(yaw - C.yaw), Math.cos(yaw - C.yaw));
        dist = clamp(Math.max(dist, gap * (portrait ? 1.05 : 0.85) + 2.5), dist, 19);
      } else if (settings.motion) { pitch += 0.1; dist += 0.8; }
    }
    if (G.state === 'settle' || G.state === 'report') {
      G.titleT += dt;
      if (!G.settleView) { const t0 = performance.now(); G.settleView = settleView(); G.settleView.ms = performance.now() - t0; }
      const view = G.settleView;
      // a slow sway around the clear side instead of a full orbit, which would swing behind whatever was in the way
      yaw = view.yaw + (settings.motion ? 0 : Math.sin(G.titleT * 0.35) * view.sway); dist = view.dist; pitch = view.pitch;
      yaw = C.yaw + Math.atan2(Math.sin(yaw - C.yaw), Math.cos(yaw - C.yaw));
    }
    // a course can lift the camera where walls would hide the rider (the car wash tunnel is open-topped)
    const o = activeCourse.camera?.(target);
    if (o) { pitch = o.pitch; dist = o.dist; if (o.yaw != null && G.state === 'ragdoll') yaw = o.yaw; }
  }
  if (!settings.motion && G.focusT > 0 && G.focus) {
    // the punch-in only happens if the camera's line to the hit is clear (not through the cart or a wall)
    const t = RB[G.focus].translation();
    if (G.focusClear == null) {
      _v.set(camera.position.x - t.x, camera.position.y - t.y, camera.position.z - t.z);
      const reach = _v.length(); _v.normalize();
      G.focusClear = sightClear({ x: t.x, y: t.y, z: t.z }, { x: _v.x, y: _v.y, z: _v.z }, reach);
    }
    if (G.focusClear) { target.lerp(_v.set(t.x, t.y, t.z), 0.7); dist *= camera.aspect < 0.85 ? 0.78 : 0.5; fov = camera.aspect < 0.85 ? 46 : 40; }
  } else G.focusClear = null;
  if (settings.motion) G.cut = null;
  const cut = G.cut && G.cut.t > 0 && G.state !== 'title' ? G.cut : null;
  if (cut) {
    cut.t -= dt;
    const t = RB[cut.part].translation(), c = RB.chest.translation();
    target.set((t.x + c.x) / 2, (t.y + c.y) / 2 + 0.1, (t.z + c.z) / 2);
    yaw = cut.yaw; pitch = cut.pitch; dist = cut.dist; fov = cut.fov;
  }
  if (G.fovKick > 0.01 && !settings.motion) { fov -= G.fovKick; dist *= 1 - G.fovKick * 0.02; }
  G.fovKick = damp(G.fovKick || 0, 0, 7, dt);
  yaw += C.userYaw; pitch = clamp(pitch + C.userPitch, 0.05, 1.2); dist *= C.zoom;
  // in the tumble, the camera comes in front of a pillar, a wall or a parked ambulance rather than film through it
  let blocked = false;
  if (G.state === 'ragdoll' && !cut) {
    G.chaseT = (G.chaseT ?? 0) - dt;
    if (G.chaseT <= 0) {
      G.chaseT = CHASE_EVERY;
      // step the camera in along its line until the rider's chest can see it; the look target can sit between the
      // rider and the landing, so the check runs from the rider, not the target
      const cp0 = Math.cos(pitch), dx = Math.sin(yaw) * cp0, dy = Math.sin(pitch), dz = Math.cos(yaw) * cp0;
      const chest = RB.chest.translation();
      G.chaseFree = Infinity;
      for (const k of CHASE_STEPS) {
        const d = Math.max(CHASE_MIN, dist * k);
        _v4.set(C.tgt.x + dx * d - chest.x, C.tgt.y + dy * d - chest.y, C.tgt.z + dz * d - chest.z);
        const len = _v4.length(); _v4.divideScalar(len);
        if (chaseReach(chest, { x: _v4.x, y: _v4.y, z: _v4.z }, len + CHASE_GAP) >= len + CHASE_GAP - 0.05) { if (k < 1) G.chaseFree = d; break; }
        if (d === CHASE_MIN) break; // blocked all the way in: coming closer would not help
      }
    }
    if (G.chaseFree < dist) { dist = G.chaseFree; blocked = true; }
  } else G.chaseFree = Infinity;
  // the chase camera trails a falling rider a little, so big tumbles have weight
  const k = cut ? 12 : G.state === 'title' ? 1.5 : G.state === 'ragdoll' ? 3.4 : 5;
  if (cut?.fresh) {
    cut.fresh = false;
    C.tgt.copy(target); C.yaw = yaw; C.pitch = pitch; C.dist = dist; C.fov = fov;
  }
  if (G.settleView?.snap && !cut && G.state === 'settle') {
    G.settleView.snap = false;
    C.tgt.copy(target); C.yaw = yaw; C.pitch = pitch; C.dist = dist; C.fov = fov;
  }
  C.tgt.x = damp(C.tgt.x, target.x, k, dt); C.tgt.y = damp(C.tgt.y, target.y, k, dt); C.tgt.z = damp(C.tgt.z, target.z, k, dt);
  const hold = cut ? 9 : 1;
  C.yaw = damp(C.yaw, yaw, 2.5 * hold, dt); C.pitch = damp(C.pitch, pitch, 3 * hold, dt); C.dist = damp(C.dist, dist, (blocked && dist < C.dist ? 12 : G.focusT > 0 ? 6 : 2.5) * hold, dt); C.fov = damp(C.fov, fov, G.fovKick > 0.5 ? 18 : 5, dt);
  const cp = Math.cos(C.pitch);
  camera.position.set(C.tgt.x + Math.sin(C.yaw) * cp * C.dist, C.tgt.y + Math.sin(C.pitch) * C.dist, C.tgt.z + Math.cos(C.yaw) * cp * C.dist);
  camera.position.y = Math.max(camera.position.y, groundAt(camera.position.x, camera.position.z) + 0.6);
  // the jolt of a big break runs along the direction of the hit, not at random
  if (!settings.motion && G.kickT > 0) camera.position.addScaledVector(G.kickDir, Math.sin((KICK_TIME - G.kickT) * 75) * (G.kickT / KICK_TIME) * 0.09);
  if (!settings.motion && G.shake > 0.001) { const s = G.shake * 0.12; camera.position.x += rand(-s, s); camera.position.y += rand(-s, s); camera.position.z += rand(-s, s); }
  camera.lookAt(C.tgt);
  if (Math.abs(camera.fov - C.fov) > 0.01) { camera.fov = C.fov; camera.updateProjectionMatrix(); }
  sky.position.copy(camera.position);
  sun.position.copy(C.tgt).addScaledVector(SUN_DIR, 40); sun.target.position.copy(C.tgt);
}

// ---------- visuals sync & effects ----------
function syncBodies(resetWheels = false) {
  for (const k of ORDER) { const b = RB[k], t = b.translation(), r = b.rotation(); RV[k].g.position.set(t.x, t.y, t.z); RV[k].g.quaternion.set(r.x, r.y, r.z, r.w); }
  {
    const t = cartBody.translation(), r = cartBody.rotation();
    cartGroup.quaternion.set(r.x, r.y, r.z, r.w);
    wheelForward.set(0, 0, 1).applyQuaternion(cartGroup.quaternion);
    const distance = (t.x - cartGroup.position.x) * wheelForward.x + (t.z - cartGroup.position.z) * wheelForward.z;
    if (resetWheels) setCartWheelPhase(0);
    else if (Math.abs(distance) > 1e-4 && G.state !== 'aim') setCartWheelPhase(cartGroup.userData.wheelPhase + distance / CART_WHEEL_RADIUS);
    cartGroup.position.set(t.x, t.y, t.z);
  }
  for (const p of propBodies) { const t = p.b.translation(), r = p.b.rotation(); p.mesh.position.set(t.x, t.y, t.z); p.mesh.quaternion.set(r.x, r.y, r.z, r.w); }
  MeshyRider.sync();
}
function setXray(on) {
  if (on === G.xrayOn) return; G.xrayOn = on;
  for (const k of ORDER) for (const m of RV[k].flesh) { m.material = on ? (m.userData.shell ? xrayMat : hiddenMat) : m.userData.mat; if (m.userData.cs === undefined) m.userData.cs = m.castShadow; m.castShadow = on ? false : m.userData.cs; }
  for (const list of Object.values(boneMeshes)) for (const m of list) m.visible = on && (!m.userData.breakMark || m.userData.showMark);
  for (const o of outlines) o.visible = !on;
  MeshyRider.setXray(on);
  updateSafetyGear(on);
  cartGroup.visible = true;
}
function updateFX(dt, sdt, t) {
  for (const d of FX.dust) if (d.life > 0) {
    d.life -= dt; d.v.multiplyScalar(Math.exp(-2.2 * dt)); d.v.y += 0.15 * dt;
    d.s.position.addScaledVector(d.v, sdt / Math.max(dt, 1e-4) * dt);
    const a = d.life / d.max, sz = d.size * (1 + (1 - a) * 2.4);
    d.s.scale.set(sz, sz, sz); d.s.material.rotation += (d.rot || 0) * dt; d.s.material.opacity = Math.min(1, a * 2.2) * Math.min(1, (1 - a) * 8 + 0.2) * 0.7;
    if (d.life <= 0) d.s.visible = false;
  }
  for (const r of FX.rings) if (r.life > 0) {
    r.life -= dt * 2.2; const L = Math.max(0, r.life), s = r.size * (0.15 + (1 - L * L * L)); r.m.scale.set(s, s, s); r.m.quaternion.copy(camera.quaternion);
    r.m.material.opacity = Math.pow(L, 1.5) * 0.5; if (r.life <= 0) r.m.visible = false;
  }
  for (const T of FX.texts) if (T.life > 0) {
    T.life -= dt;
    const age = 1.4 - T.life, pop = age < 0.12 ? age / 0.12 * 1.25 : age < 0.22 ? 1.25 - (age - 0.12) * 2.5 : 1;
    // sized against the screen height, so a tall phone screen shrinks the word to fit its narrow width,
    // and nudged sideways so the whole starburst stays on screen
    if (T.follow) { const b = RB[T.follow].translation(); T.s.position.set(b.x, b.y + 0.24 + T.lift + age * 0.06, b.z); }
    else T.s.position.addScaledVector(T.v, dt * 0.6);
    const d = camera.position.distanceTo(T.s.position), sc = d * 0.075 * pop * clamp(camera.aspect * 1.15, 0.55, 1);
    T.s.scale.set(sc * 2, sc, 1); T.s.material.opacity = Math.min(1, T.life * 2.5);
    _textNdc.copy(T.s.position).project(camera);
    if (_textNdc.z < 1) {
      const half = sc / (d * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * camera.aspect), edge = Math.max(0, 0.97 - half);
      if (Math.abs(_textNdc.x) > edge) { _textNdc.x = Math.sign(_textNdc.x) * edge; T.s.position.copy(_textNdc.unproject(camera)); }
    }
    if (T.life <= 0) T.s.visible = false;
  }
  if (FX.flash.life > 0) {
    const f = FX.flash; f.life -= dt;
    const k = Math.max(0, f.life / FLASH_LIFE), sz = f.size * (1.4 - k * 0.4);
    f.s.scale.set(sz, sz, 1); f.s.material.opacity = k; if (f.life <= 0) f.s.visible = false;
  }
  Scars.update(dt);
  Dressing.update(t);
  for (const d of decals) if (d.material.opacity < d.userData.target) d.material.opacity = Math.min(d.userData.target, d.material.opacity + dt * 0.8);
  for (const k of ORDER) { const L = RV[k].limb; if (L && L.kinked) { L.cur = damp(L.cur, L.target, 14, sdt * 8 + dt * 0.5); L.up.quaternion.setFromAxisAngle(L.axis, L.cur); L.lo.quaternion.setFromAxisAngle(L.axis, -L.cur); } }
  for (const f of flags) {
    const p = f.mesh.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = f.base[i * 3]; p.setZ(i, Math.sin(x * 3.2 - t * 5 + f.phase) * 0.13 * (x / 1.9) + Math.sin(x * 6 - t * 7) * 0.02 * x); }
    p.needsUpdate = true; f.mesh.geometry.computeVertexNormals();
  }
  if (RUN && RUN.concussion > 0 && G.state !== 'aim' && G.state !== 'title') {
    FX.stars.visible = true; const ht = RB.head.translation(); FX.stars.position.set(ht.x, ht.y + 0.24, ht.z);
    FX.stars.children.forEach((s, i) => { const a = t * 3 + i / 5 * Math.PI * 2; s.position.set(Math.cos(a) * 0.17, Math.sin(t * 6 + i) * 0.02, Math.sin(a) * 0.17); s.rotation.set(0, -a, t * 4); });
  }
  // bones glow during x-ray; broken ones pulse red
  const glow = G.xray * 3.4, hotGlow = G.xray * (8 + 2 * Math.sin(t * 10));
  for (const mat of Object.values(boneMats)) mat.emissiveIntensity = mat.userData.broken ? hotGlow : glow;
  for (const list of Object.values(boneMeshes)) for (const m of list) if (m.userData.ownMat) m.material.emissiveIntensity = hotGlow;
}

// ---------- end of run + ER report ----------
function boneColor(key) {
  if (key.startsWith('ribs-')) { const [, side, n] = key.split('-'); return RUN.ribs[side].has(+n) ? TIER[4].color : null; }
  const t = RUN.bones[key]; return t >= 2 ? TIER[Math.min(5, t)].color : null;
}
function skeletonSVG() {
  const el = [];
  const line = (k, x1, y1, x2, y2, w = 5) => el.push({ k, s: `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke-width="${w}" stroke-linecap="round" STROKE/>` });
  const path = (k, d, w = 4, fill = false) => el.push({ k, s: `<path d="${d}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${fill ? 'FILL' : 'fill="none"'} STROKE/>` });
  const circ = (k, x, y, r, joint) => el.push({ k, joint, s: `<circle cx="${x}" cy="${y}" r="${r}" FILL ${joint ? '' : 'STROKE stroke-width="3"'}/>` });
  el.push({ k: 'skull', s: '<ellipse cx="100" cy="44" rx="27" ry="31" stroke-width="4" fill="none" STROKE/>' });
  circ('orbital', 89, 42, 6.5); circ('orbital', 111, 42, 6.5); path('nasal', 'M100,49 L95,59 L105,59 Z', 2, true); path('jaw', 'M78,60 Q100,92 122,60', 4);
  circ('neck', 100, 82, 5, true); line('spineT', 100, 86, 100, 196, 6); line('spineL', 100, 200, 100, 238, 7); line('sternum', 100, 100, 100, 150, 7);
  for (const [s, m] of [['L', 1], ['R', -1]]) {
    const X = x => 100 + m * (x - 100);
    line('clavicle-' + s, X(103), 96, X(140), 92);
    path('scapula-' + s, `M${X(128)},100 L${X(146)},102 L${X(134)},128 Z`, 2);
    for (let n = 3; n <= 10; n++) { const y = 104 + (n - 3) * 11; path(`ribs-${s}-${n}`, `M100,${y} Q${X(147)},${y - 6} ${X(133)},${y + 20}`, 3); }
    circ('shoulder-' + s, X(142), 94, 5, true); line('humerus-' + s, X(144), 99, X(152), 172, 6); circ('elbow-' + s, X(152), 177, 4.5, true);
    line('radius-' + s, X(156), 181, X(162), 244, 4); line('ulna-' + s, X(148), 181, X(154), 244, 4); circ('wrist-' + s, X(158), 250, 5);
    for (const [dx, dy] of [[-6, 22], [0, 26], [6, 24], [11, 18]]) line('hand-' + s, X(158), 254, X(158 + dx), 254 + dy, 3);
    circ('hip-' + s, X(116), 252, 5, true); line('femur-' + s, X(118), 257, X(124), 334, 7); circ('knee-' + s, X(124), 340, 5, true);
    line('tibia-' + s, X(122), 346, X(120), 404, 6); line('fibula-' + s, X(131), 348, X(129), 402, 3.5); circ('ankle-' + s, X(122), 410, 4.5, true);
    path('foot-' + s, `M${X(114)},413 L${X(141)},427 L${X(116)},429 Z`, 3, true);
  }
  path('pelvis', 'M68,236 Q100,288 132,236 Q122,222 100,238 Q78,222 68,236 Z', 4); path('sacrum', 'M94,240 L106,240 L100,258 Z', 2, true); circ('coccyx', 100, 264, 3);
  const body = el.map(e => {
    const c = boneColor(e.k);
    if (e.joint) return c ? e.s.replace('FILL', `fill="${c}" opacity=".95"`) : '';
    const col = c || '#cfe6ff';
    return e.s.replace('STROKE', `stroke="${col}"` + (c ? ` filter="url(#glow)"` : ' opacity=".8"')).replace('FILL', `fill="${c || 'rgba(207,230,255,.25)'}"`);
  }).join('');
  return `<svg viewBox="0 0 200 440" width="100%"><defs><filter id="glow"><feGaussianBlur stdDeviation="2.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
  <text x="16" y="20" fill="#7fb6e6" font-size="11" font-weight="800" font-family="Inter">R</text><text x="176" y="20" fill="#7fb6e6" font-size="11" font-weight="800" font-family="Inter">L</text>${body}</svg>`;
}
function doctorNote() {
  const has = k => RUN.injuries.some(i => i.key.startsWith(k));
  const notes = [];
  if (!RUN.injuries.length && !isSafety()) notes.push('Patient walked it off. Frankly disappointing.');
  if (RUN.concussion >= 2) notes.push('Patient asked if the cart was okay.');
  if (has('femur')) notes.push('Thigh now has a bonus knee. Not covered.');
  if (has('tibia') || has('fibula')) notes.push("Shin is pointing somewhere it shouldn't.");
  if (has('ribs')) notes.push('Laughing not recommended for 6–8 weeks.');
  if (has('coccyx')) notes.push('Will be standing at all meetings for a while.');
  if (has('skull')) notes.push('Recommend a helmet. And a different hobby.');
  if (RUN.fractures >= 5) notes.push('We are naming a wing of the hospital after this patient.');
  notes.push('Patient insists it was "totally worth it."', 'Cart has been impounded.');
  return pick(notes.slice(0, Math.max(1, notes.length - 1)));
}
function safetyCondition(burden = Safety.burden(RUN)) { return Math.max(0, 100 - burden * 4); }
function showSafetyReport() {
  const result = Safety.finish(activeCourse.id, RUN, G.furthestZ);
  const stage = Safety.stage(activeCourse.id);
  const progress = clamp((G.furthestZ - activeCourse.start.z) / (stage.checkpoint - activeCourse.start.z), 0, 1);
  const skills = SafetyAir.skills(result);
  const skillCredits = Gear.grant(skills.reduce((sum, s) => sum + s[2], 0));
  const iron = Iron.finish(result);
  const condition = safetyCondition();
  const drill = drillOn() ? Drill.finish(result, condition) : { html: '', credits: 0 };
  const earned = Gear.reward(result, progress) + skillCredits + (iron?.credits ?? 0) + drill.credits;
  if (drill.unlock) applySettings();   // the new rider shows up in Settings at once
  const career = Career.finish({ safety: true, result, condition, run: RUN });
  const next = Career.active || drillOn() ? null : Safety.nextCourse(activeCourse.id);
  const landingHTML = `<section class="safety-trial landing-card"><h3>Your landing${skillCredits ? ` · +${skillCredits} credits` : ''}</h3>
    <ul class="landing-grades">${SafetyAir.grades().map(([name, value, tone]) => `<li data-tone="${tone}"><span>${name}</span><b>${value}</b></li>`).join('')}</ul>
    ${skills.length ? `<p class="landing-skills">${skills.map(([name, credits]) => `<span>${name} <em>+${credits}</em></span>`).join('')}</p>` : ''}</section>`;
  const rank = Rank.award([...Rank.safetyParts(result, condition, RUN.safe?.judges, skillCredits), ...Rank.careerParts(career)]);
  Replay.finish(result.checkpointReached ? condition + 1 : 0);
  const ghostSaved = Ghost.finish(result.checkpointReached ? condition + 1 : 0);
  const injuries = [...RUN.injuries].sort((a, b) => b.tier - a.tier);
  const rows = injuries.map(injury => `<div class="row"><div class="dot" style="background:${TIER[injury.tier].color}"></div><div><span>${injury.label}</span><small>${injury.detail}</small></div></div>`).join('');
  const s = RUN.safe || {};
  const tip = !result.checkpointReached ? 'More launch power, or less brake, to reach the line.' :
    s.brace === 'early' ? 'You braced too early. Wait for the ring to turn green.' :
    s.brace === 'none' && (result.severe || !result.passed) ? `Hold ${braceKey()} when the ring turns green. It halves the hit.` :
    s.target?.grade === 'miss' ? 'Use ← → in the air to line up over the mat.' :
    s.pose === 'headDown' || s.pose === 'front' ? `You landed ${s.pose === 'headDown' ? 'head first' : 'on your front'}. Hold ↓ in the air to tip back onto your feet.` :
    result.severe ? 'Gear can protect the parts you hit most often.' :
    result.passed ? '' : 'Steer clear of the hardest surfaces.';
  $('report').innerHTML = `<div class="board"><div class="clip"></div><div class="paper" tabindex="-1">
    <header><div><div class="sub">${activeCourse.name} · ${Gear.kitName()} kit</div><h2>SAFETY TRIAL RESULTS</h2></div></header>
    <div class="totals"><div><div class="lbl">RIDER CONDITION</div><div class="big">${condition}%</div></div>
    <div><div class="lbl">CREDITS EARNED</div><div class="big">${earned}</div></div>
    <div><div class="lbl">GEAR WALLET</div><div class="big"><span data-gear-balance>${Gear.balance()}</span></div></div>
    <div class="report-actions">
      ${iron && !iron.over ? `<button class="btn nextstage" id="ironnext">${iron.cleared ? 'Next stage' : 'Go again'}</button>` :
        iron ? '<button class="btn nextstage" id="ironagain">New gauntlet</button>' :
        next && result.passed ? '<button class="btn nextstage" id="nextstage">Next trial</button>' : ''}
      ${Replay.reportButtons()}
      <button class="quiet" id="againbtn">${Iron.active ? 'Restart gauntlet' : 'Retry (R)'}</button>
      <button class="quiet" id="reportgear">Gear Shop</button>
      <button class="quiet" id="coursesbtn">Courses</button>
    </div></div>
    ${career?.html ?? ''}
    ${Iron.reportHTML(iron)}
    ${drill.html}
    ${result.objectivesHTML}
    ${landingHTML}
    ${rank.html}
    ${result.claimedMilestones?.map(award => `<p class="trial-tip"><strong>${award.name}</strong> · +${fmt(award.credits)} credits</p>`).join('') ?? ''}
    ${tip ? `<p class="trial-tip">${tip}</p>` : ''}
    ${ghostSaved ? '<p class="trial-tip ghost-note"><strong>New ghost saved</strong> · Your next attempt here races this run.</p>' : ''}
    <div class="cols"><div class="xray">${skeletonSVG()}</div>
    <div class="inj"><h4>DIAGNOSES (${injuries.length})</h4>${rows || '<p>No injuries recorded.</p>'}</div></div>
    </div></div>`;
  showReportLayer(); bindCareerReport(career);
  $('reportgear').onclick = () => Gear.open(() => { updateSafetyGear(); sceneDirty = true; });
  if ($('nextstage')) $('nextstage').onclick = () => { chooseCourse(next); startRun(); };
  if ($('ironnext')) $('ironnext').onclick = () => startRun();
  if ($('ironagain')) $('ironagain').onclick = startIron;
  if (Iron.active) $('againbtn').onclick = startIron;
  const medal = result.passed ? result.medal : null;
  reportFlourish({ value: condition, format: v => `${Math.round(v)}%`, stamp: medal ? `<small>Medal</small>${medal.toUpperCase()}` : '<small>Trial</small>NOT PASSED',
    tone: medal ? medal.toLowerCase() : 'red', record: result.newMedal ? `${medal} medal!` : result.newBest ? 'Personal best!' : '' });
}

// Live race against the saved best run: how far ahead or behind its score was at this same moment.
let ghostLineText = '';
function updateHype(dt) {
  const el = $('hype'), on = !isSafety() && RUN.hype > 0;
  G.hypeFlash = Math.max(0, (G.hypeFlash || 0) - dt);
  el.classList.toggle('on', on); el.classList.toggle('flash', G.hypeFlash > 0); el.classList.toggle('max', RUN.hype >= 1);
  if (on) { el.querySelector('i').style.transform = `scaleX(${RUN.hype})`; const t = '×' + hypeMult().toFixed(2).replace(/0$/, ''); if (el.lastChild.textContent !== t) el.lastChild.textContent = t; }
}
function updateGhostLine() {
  const el = $('ghostline'), pace = !isSafety() && ['rolling', 'ragdoll', 'settle'].includes(G.state) ? Ghost.pace() : null;
  let text = '', cls = '';
  if (pace) {
    if (RUN.score > pace.final) { text = `GHOST BEATEN · +${fmt(RUN.score - pace.final)}`; cls = 'ahead'; }
    else if (pace.now == null || Math.abs(RUN.score - pace.now) < 1) text = `GHOST BEST ${fmt(pace.final)}`;
    else if (RUN.score > pace.now) { text = `▲ ${fmt(RUN.score - pace.now)} AHEAD OF GHOST`; cls = 'ahead'; }
    else { text = `▼ ${fmt(pace.now - RUN.score)} BEHIND GHOST`; cls = 'behind'; }
  }
  if (text === ghostLineText) return;
  ghostLineText = text; el.textContent = text; el.className = cls; el.hidden = !text;
}
function showReport() {
  if (isSafety()) { showSafetyReport(); return; }
  const starsBefore = Unlocks.stars();
  const bon = arcadeBonuses(RUN, activeCourse.lipName);
  const baseTotal = RUN.score + bon.reduce((s, b) => s + b[2], 0);
  const contract = Contracts.finish(activeCourse.id, RUN, baseTotal);
  const total = baseTotal + (contract.bonus?.[2] ?? 0);
  const career = Career.finish({ safety: false, total: baseTotal, run: RUN });
  const { best, previous, newBest, objectivesHTML } = finishCourseRun(activeCourse.id, RUN, baseTotal);
  Replay.finish(baseTotal);
  const ghostBest = Ghost.best?.score;
  const ghostSaved = Ghost.finish(baseTotal);
  const dailyHTML = Daily.finish(baseTotal);
  const rank = Rank.award([...Rank.arcadeParts(baseTotal, newBest), ...Rank.careerParts(career)]);
  const unlockedNow = Unlocks.newlyUnlocked(starsBefore);
  const unlockHTML = unlockedNow.length ? `<p class="trial-tip unlock-note"><strong>Unlocked</strong> · ${unlockedNow.join(' · ')} <span>★ ${Unlocks.stars()}</span></p>` : '';
  const ghostNote = ghostBest == null ? '' : baseTotal > ghostBest ? `Beat your ghost by ${fmt(baseTotal - ghostBest)}` : `${fmt(ghostBest - baseTotal)} short of your ghost`;
  const bill = RUN.bill + 2300 + 1850;
  const inj = [...RUN.injuries].sort((a, b) => b.tier - a.tier || b.pts - a.pts);
  const rows = inj.length ? inj.map(i => `<div class="row"><div class="dot" style="background:${TIER[Math.min(5, i.tier)].color}"></div><div><span>${i.label}</span><small>${i.detail}</small></div><div class="p">+${fmt(i.pts)}</div></div>`).join('')
    : '<div class="row"><div></div><div><span>No injuries recorded</span><small>Try more speed</small></div><div></div></div>';
  const bonRows = bon.map(b => `<div class="row"><div class="dot" style="background:#3a86ff"></div><div><span>${b[0]}</span><small>${b[1]}</small></div><div class="p">+${fmt(b[2])}</div></div>`).join('');
  const nearRow = RUN.nearMiss ? `<div class="row near-miss"><div class="dot" style="background:#9fb3cf"></div><div><span>So close · ${RUN.nearMiss.label}</span><small>a full turn needs about 92% · keep holding to touchdown</small></div><div class="p">+0</div></div>` : '';
  const calledRow = CalledShot.reportRow(), dressRows = Dressing.reportRows();
  const trickRows = (RUN.tricks || []).map(k => `<div class="row"><div class="dot" style="background:#7cf0ff"></div><div><span>${k.name}</span><small>${k.landing ? k.landing.toLowerCase().replace(/^./, c => c.toUpperCase()) + ' · ' : ''}${k.air.toFixed(1)} s of air</small></div><div class="p">+${fmt(k.pts)}</div></div>`).join('') + nearRow;
  const bailNote = RUN.bailTiming && (RUN.bailTiming.early
    ? `Early by ${RUN.bailTiming.s.toFixed(2)} s · wait until the ${activeCourse.lipName} strip turns orange for a perfect bail.`
    : `Late by ${RUN.bailTiming.s.toFixed(2)} s · bail as soon as the ${activeCourse.lipName} strip turns orange.`);
  const runTip = RUN.huck ? `Perfect bail · ${RUN.maxAir.toFixed(1)} s best airtime` : bailNote || `Bail when the ${activeCourse.lipName} strip turns orange for extra lift.`;
  const courseFirst = Boolean(Career.active || Daily.active);
  const headlineScore = courseFirst ? baseTotal : total;
  const t = RUN.admitted;
  $('report').innerHTML = `<div class="board"><div class="clip"></div><div class="paper" tabindex="-1">
    <header><div><div class="sub">CIVIC GENERAL HOSPITAL<span class="form-no"> &nbsp;·&nbsp; FORM ER-206</span></div><h2>EMERGENCY DEPT. INTAKE</h2></div></header>
    <div class="meta"><div><b>PATIENT</b>${RUN.name}</div><div><b>ADMITTED</b>${t.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div><div><b>COURSE</b>${activeCourse.name}${Mutators.label() ? `<small class="mutator-tag">${Mutators.label()}</small>` : ''}${RUN.dress ? '<small class="mutator-tag">Dressed set</small>' : ''}</div></div>
    <div class="totals"><div><div class="lbl">${courseFirst ? 'COURSE SCORE' : 'TOTAL SCORE'}</div><div class="big">${fmt(headlineScore)}</div>${contract.bonus ? `<small class="base-score">${courseFirst ? `Stunt payout +${fmt(contract.bonus[2])} · Total ${fmt(total)}` : `Course score ${fmt(baseTotal)}`}</small>` : ''}</div>
    <div><div class="lbl">${newBest ? 'NEW COURSE BEST' : 'COURSE BEST'}</div><div class="big" style="font-size:24px">${fmt(best)}</div></div>
    <div><div class="lbl">ESTIMATED BILL</div><div class="big" style="font-size:24px;color:#c0392b">$${fmt(bill)}</div></div>
    <div class="report-actions"><button class="btn" id="againbtn">Retry (R)</button>${Replay.reportButtons()}<button class="quiet" id="coursesbtn">Courses</button></div></div>
    ${career?.html ?? ''}
    ${ghostSaved ? `<p class="trial-tip ghost-note"><strong>New ghost saved</strong> · ${ghostNote ? ghostNote + '. ' : ''}Your next attempt here races this run.</p>` : ghostNote ? `<p class="trial-tip ghost-note">${ghostNote}.</p>` : ''}
    <p class="trial-tip">${runTip}</p>
    ${rank.html}
    ${unlockHTML}${dailyHTML}
    ${objectivesHTML}
    ${contract.html}
    <div class="cols"><div class="xray">${skeletonSVG()}</div>
    <div class="inj"><h4>DIAGNOSES (${inj.length})</h4>${rows}${bon.length ? `<h4>STYLE BONUSES</h4>${bonRows}` : ''}${trickRows ? `<h4>AIR TRICKS (${(RUN.tricks || []).length})</h4>${trickRows}` : ''}${calledRow ? `<h4>CALLED SHOT</h4>${calledRow}` : ''}${dressRows ? `<h4>SET DRESSING</h4>${dressRows}` : ''}
    <div class="note">Dr's note: ${doctorNote()}</div></div></div>
    </div></div>`;
  showReportLayer(); bindCareerReport(career);
  const [verdict, tone] = arcadeVerdict(total, RUN.fractures);
  reportFlourish({ value: headlineScore, format: v => fmt(v), stamp: `<small>Condition</small>${verdict}`, tone, record: newBest && previous > 0 ? `New record! +${fmt(baseTotal - previous)}` : '' });
}
// The report's entrance: the score counts up with ticks, diagnoses slide in one by one, then a rubber stamp
// slams down (the hospital's verdict in Crash Arcade, the medal in Safety) and a banner marks a new record.
let flourishTimers = [], flourishFrame = 0, finishFlourish = null;
function cancelReportFlourish() {
  flourishTimers.forEach(clearTimeout); flourishTimers = []; cancelAnimationFrame(flourishFrame);
  finishFlourish?.(); finishFlourish = null;
}
function reportFlourish({ value, format, stamp, tone, record }) {
  flourishTimers.forEach(clearTimeout); flourishTimers = []; cancelAnimationFrame(flourishFrame);
  const board = $('report').querySelector('.board'), paper = board.querySelector('.paper'), big = paper.querySelector('.totals .big');
  const quick = settings.motion;
  [...paper.querySelectorAll('.inj .row')].forEach((row, i) => { row.style.setProperty('--d', `${0.2 + Math.min(i, 16) * 0.05}s`); row.classList.add('reveal'); });
  const later = (ms, fn) => flourishTimers.push(setTimeout(fn, quick ? 0 : ms));
  const dur = quick ? 0 : clamp(430 + Math.log10(Math.max(10, value)) * 95, 550, 900);
  if (dur && big) {
    const t0 = performance.now(); let lastTick = 0;
    big.classList.add('counting');
    const step = now => {
      const k = clamp((now - t0) / dur, 0, 1), eased = 1 - (1 - k) ** 3;
      big.textContent = format(value * eased);
      if (k < 1) { if (now - lastTick > 55) { lastTick = now; UI.sound('tick'); } flourishFrame = requestAnimationFrame(step); }
      else { big.classList.remove('counting'); big.classList.add('landed'); }
    };
    flourishFrame = requestAnimationFrame(step);
  }
  const addStamp = audible => {
    if (!stamp || board.querySelector('.rstamp')) return;
    const el = document.createElement('div');
    el.className = `rstamp ${tone || ''}`; el.innerHTML = stamp;
    // on a phone the stamp sits in the totals block, after the bill and before the buttons, not over the title
    const actions = matchMedia('(max-width: 620px)').matches && board.querySelector('.totals > .report-actions');
    if (actions) actions.before(el); else board.append(el);
    if (audible) {
      if (!quick) { board.classList.remove('thud'); void board.offsetWidth; board.classList.add('thud'); }
      UI.sound('stamp'); rumble(0.5, 0.3, 120);
    }
  };
  const addRecord = audible => {
    if (!record || board.querySelector('.record-banner')) return;
    const el = document.createElement('div');
    el.className = 'record-banner'; el.innerHTML = `<span>${record}</span>`;
    board.append(el);
    if (audible) UI.sound('record');
  };
  if (stamp) later(dur + 160, () => addStamp(true));
  if (record) later(dur + 400, () => addRecord(true));
  finishFlourish = () => {
    if (big) { big.textContent = format(value); big.classList.remove('counting'); }
    addStamp(false); addRecord(false);
  };
}
function bindCareerReport(career) {
  if (!career) return;
  const next = $('career-next'), again = $('againbtn');
  // until the contract has all three stars, Retry is the default; after that, Next is
  const retryFirst = (career.best ?? 3) < 3;
  again.toggleAttribute('data-pad-default', retryFirst);
  if (next) {
    $('report').querySelector('.report-actions').prepend(next);
    next.toggleAttribute('data-pad-default', !retryFirst);
    next.classList.toggle('quiet', retryFirst); next.classList.toggle('btn', !retryFirst);
    next.onclick = () => { Career.goNext(career.next); Career.start(); startRun(); };
    if (!retryFirst) next.focus({ preventScroll: true });
  }
  if (retryFirst) {
    // Retry sits first in the row so the default is also the first button
    again.parentElement.prepend(again);
    again.classList.add('btn'); again.classList.remove('quiet');
    again.focus({ preventScroll: true });
  }
  if ($('career-back')) $('career-back').onclick = () => openCoursePicker(true);
}
function showReportLayer() {
  showLayer('report', true);
  $('againbtn').onclick = startRun;
  $('coursesbtn').onclick = () => openCoursePicker(true);
  Replay.bindReport();
  $('report').querySelector('.paper').focus({ preventScroll: true });
  $('hud').classList.add('hidden'); $('settingsbtn').hidden = true; updateTouchControls(); quietBeds(); AU.ding();
  // the crowd's verdict: a cheer for a carnage-filled run or a clean Safety medal, a wince for a quiet one
  if (RUN && !Replay.active) {
    const good = isSafety() ? ['Bronze', 'Silver', 'Gold'].includes(Safety.assess(activeCourse.id, RUN, G.furthestZ)?.medal) : RUN.injuries.length >= 6 || RUN.fractures >= 3;
    good ? SFX.cheer(0.55, 0.35) : SFX.ooh(0.45, 0.35);
  }
}

// ---------- settings & input ----------
const settingsKey = 'ff-settings-v1';
const coarsePointer = matchMedia('(pointer: coarse)');
const defaultQuality = coarsePointer.matches ? 'performance' : 'balanced';
let savedSettings = {};
try { savedSettings = JSON.parse(localStorage.getItem(settingsKey)) || {}; } catch {}
const settings = {
  quality: ['performance', 'balanced', 'high'].includes(savedSettings.quality) ? savedSettings.quality : defaultQuality,
  rider: ['classic', 'patient'].includes(savedSettings.rider) ? savedSettings.rider : 'meshy',
  tod: ['auto', 'day', 'golden', 'sunset', 'dusk'].includes(savedSettings.tod) ? savedSettings.tod : 'auto',
  volume: Number.isFinite(savedSettings.volume) ? clamp(savedSettings.volume, 0, 100) : 85,
  impactDetail: savedSettings.impactDetail === 'standard' ? 'standard' : 'graphic',
  landingGuide: savedSettings.landingGuide !== false,
  airSlow: savedSettings.airSlow !== false,
  ghost: savedSettings.ghost !== false,
  rumble: savedSettings.rumble !== false,
  captions: savedSettings.captions !== false,
  motion: typeof savedSettings.motion === 'boolean' ? savedSettings.motion : matchMedia('(prefers-reduced-motion: reduce)').matches,
};
let padSteer = 0, padForward = 0, padBrake = false, previousPad = [], padOwnsCharge = false;
const pauseDialog = $('pause');
const isDriving = () => ['aim', 'rolling', 'ragdoll'].includes(G.state);
function applySettings() {
  document.documentElement.classList.toggle('reduce-motion', settings.motion);
  $('captions').checked = settings.captions;
  if (!settings.captions) SFX.clearCaption();
  $('quality').value = settings.quality;
  $('tod').value = settings.tod;
  Lighting.setMode(settings.tod);
  Lighting.setQuality(settings.quality);
  // The Patient is a reward: meet a Daily Drill target once to unlock him
  const patient = $('rider-style').querySelector('[value=patient]');
  patient.disabled = !Drill.unlockedPatient();
  patient.textContent = patient.disabled ? 'The Patient (meet a Daily Drill target)' : 'The Patient';
  if (settings.rider === 'patient' && patient.disabled) settings.rider = 'meshy';
  $('rider-style').value = settings.rider;
  MeshyRider.enable(settings.rider !== 'classic');
  if (settings.rider !== 'classic') MeshyRider.use(settings.rider).then(loaded => {
    const option = $('rider-style').querySelector(`[value=${settings.rider}]`);
    if (!loaded && option) { option.disabled = true; $('rider-style').value = 'classic'; settings.rider = 'classic'; MeshyRider.enable(false); }
    sceneDirty = true;
  });
  $('volume').value = settings.volume;
  $('motion').checked = settings.motion;
  $('impact-detail').value = settings.impactDetail;
  $('landing-guide').checked = settings.landingGuide;
  $('air-slow').checked = settings.airSlow;
  $('ghost').checked = settings.ghost;
  $('rumble').checked = settings.rumble;
  Feedback.setGraphic(settings.impactDetail === 'graphic');
  applyGraphicsQuality(settings.quality);
  AU.setVolume(settings.volume / 100);
}
function changeSettings() {
  settings.quality = $('quality').value;
  settings.tod = $('tod').value;
  settings.rider = $('rider-style').value;
  settings.volume = Number($('volume').value);
  settings.motion = $('motion').checked;
  settings.impactDetail = $('impact-detail').value;
  settings.landingGuide = $('landing-guide').checked;
  settings.airSlow = $('air-slow').checked;
  settings.ghost = $('ghost').checked;
  settings.rumble = $('rumble').checked;
  settings.captions = $('captions').checked;
  applySettings();
  try { localStorage.setItem(settingsKey, JSON.stringify(settings)); } catch {}
}
for (const name of ['quality', 'tod', 'rider-style', 'volume', 'motion', 'landing-guide', 'air-slow', 'ghost', 'impact-detail', 'rumble', 'captions']) $(name).addEventListener('input', changeSettings);
function cancelInput() {
  G.keys = {}; G.charging = false; G.wantsBrace = false; G.wantsFlail = false; G.actionHeld = false; G.braced = false; G.charge = G.state === 'aim' ? 0 : G.charge;
  padSteer = 0; padForward = 0; padBrake = false; padOwnsCharge = false; drag = null;
  touchPresses.clear();
}
function quietBeds() {
  if (AU.ctx) { AU.wind.g.gain.value = 0; AU.rattle.g.gain.value = 0; }
}
// The pause menu has three panes: the main list (in a run), settings and controls. From the title the dialog
// opens straight onto settings, and Back closes it.
let pausePane = 'main', pauseFromTitle = false;
function showPausePane(name) {
  pausePane = name;
  for (const [id, pane] of [['pause-main', 'main'], ['pause-settings', 'settings'], ['pause-help', 'help']]) $(id).hidden = pane !== name;
  $('pause-title').textContent = name === 'settings' ? 'Settings' : name === 'help' ? 'Controls' : 'Paused';
  $('settings-back').textContent = pauseFromTitle && name === 'settings' ? 'Done' : 'Back';
  if (pauseDialog.open) focusPausePane();
}
function focusPausePane() {
  const pane = $(pausePane === 'help' ? 'pause-help' : pausePane === 'settings' ? 'pause-settings' : 'pause-main');
  pane.querySelector('[data-pad-default]')?.focus({ preventScroll: true });
}
function openSettings(pane) {
  cancelInput(); quietBeds();
  pauseFromTitle = G.state === 'title';
  showPausePane(typeof pane === 'string' ? pane : pauseFromTitle ? 'settings' : 'main');
  $('pm-tutorial').textContent = Tutorial.active ? 'Skip tutorial' : 'Play the tutorial';
  pauseDialog.showModal();
  UI.sound('open');
  focusPausePane();
}
function pauseBack() {
  if (pausePane !== 'main' && !pauseFromTitle) { UI.sound('back'); showPausePane('main'); }
  else pauseDialog.close();
}
$('settingsbtn').onclick = () => openSettings();
$('resume').onclick = () => pauseDialog.close();
$('settings-back').onclick = pauseBack;
$('help-back').onclick = () => (pauseFromTitle ? pauseDialog.close() : showPausePane('main'));
$('pm-settings').onclick = () => showPausePane('settings');
$('pm-controls').onclick = () => showPausePane('help');
$('pm-restart').onclick = () => { pauseDialog.close(); startRun(); };
$('pm-tutorial').onclick = () => { const skip = Tutorial.active; pauseDialog.close(); if (skip) Tutorial.finish(false); else Tutorial.start(true); };
pauseDialog.addEventListener('cancel', event => { if (pausePane !== 'main' && !pauseFromTitle) { event.preventDefault(); pauseBack(); } });
pauseDialog.addEventListener('close', () => { UI.sound('close'); if (isDriving()) canvas.focus({ preventScroll: true }); else if (G.state === 'title') UI.arrive($('title')); });
$('exit-run').onclick = () => { pauseDialog.close(); openCoursePicker(true); };

const courseButtons = [...document.querySelectorAll('[data-course]')];
for (const button of courseButtons) {
  const label = button.querySelector('small');
  label.dataset.detail = label.textContent;
}
let beforeCareer = null;
const modeButtons = [...document.querySelectorAll('[data-mode]')];
function chooseMode(value, fromCareer = false) {
  // Career is a view on the title screen: the contract it starts decides the actual mode
  if (value === 'career') {
    if (!Career.viewing) beforeCareer = { mode, ride: Vehicles.current.id, course: activeCourse.id };
    Career.viewing = true; Career.preview(); updateCoursePicker(); UI.arrive($('title')); return;
  }
  const previous = !fromCareer && Career.viewing ? beforeCareer : null;
  if (!fromCareer) { Career.viewing = false; Career.leave(); }
  mode = value;
  if (previous) {
    beforeCareer = null;
    chooseRide(previous.ride, false);
    chooseCourse(previous.course, true, false);
  }
  if (isSafety() && !Safety.isUnlocked(activeCourse.id)) {
    const latest = [...courseButtons].reverse().find(button => (!COURSES[button.dataset.course].ride || COURSES[button.dataset.course].ride === Vehicles.current.id) && Safety.isUnlocked(button.dataset.course));
    chooseCourse(latest.dataset.course);
  }
  else updateCoursePicker();
  updateSafetyGear();
  updateTouchControls();
}
for (const button of modeButtons) button.onclick = () => chooseMode(button.dataset.mode);
const rideButtons = [...document.querySelectorAll('[data-ride]')];
function chooseRide(id, persist = true) {
  if (Vehicles.set(id, persist)) { Replay.reset(); buildPhysics(); positionIdleRider(); Ghost.reset(); Ghost.hide(); sceneDirty = true; }
  // a course built for one ride (the hospital ramp) hands back to the first course when the other ride is picked
  if (activeCourse.ride && activeCourse.ride !== Vehicles.current.id && typeof courseButtons !== 'undefined') chooseCourse('plaza');
  for (const button of rideButtons) button.setAttribute('aria-pressed', button.dataset.ride === Vehicles.current.id);
  if (typeof courseButtons !== 'undefined') updateCoursePicker();   // records and challenges are per ride
  $('tagline').textContent = Vehicles.current.id === 'wheelchair' ? 'Hospital wheelchair. Discharged early.' : 'Shopping cart. Questionable judgment.';
}
for (const button of rideButtons) button.onclick = () => chooseRide(button.dataset.ride);
// Mutator chips: each combination keeps its own records and ghost, so refresh both on a toggle.
const mutatorPicker = $('mutator-picker');
for (const id of Mutators.ORDER) {
  const m = Mutators.LIST[id], button = document.createElement('button');
  Object.assign(button, { type: 'button', textContent: m.name, title: m.detail });
  button.dataset.mutator = id;
  button.setAttribute('aria-label', `${m.name}: ${m.detail}`);
  button.onclick = () => { Mutators.toggle(id); Replay.reset(); buildPhysics(); positionIdleRider(); Ghost.reset(); Ghost.hide(); updateCoursePicker(); };
  mutatorPicker.append(button);
}
function updateMutatorPicker() {
  const picker = $('mutator-picker');
  picker.hidden = isSafety();
  for (const button of picker.querySelectorAll('[data-mutator]')) {
    const id = button.dataset.mutator, m = Mutators.LIST[id], locked = Mutators.locked(id);
    button.setAttribute('aria-pressed', Mutators.selected(id));
    button.disabled = locked;
    button.textContent = locked ? `🔒 ${m.name}` : m.name;
    button.title = locked ? `Unlocks at ★ ${m.unlock}` : m.detail;
  }
  const badge = $('rank-badge');
  badge.innerHTML = Rank.badgeHTML();
  for (const button of badge.querySelectorAll('[data-trail]')) button.onclick = () => { if (Rank.chooseTrail(button.dataset.trail)) updateMutatorPicker(); };
  const paint = $('paint-picker');
  paint.innerHTML = Unlocks.pickerHTML();
  for (const button of paint.querySelectorAll('[data-paint]')) button.onclick = () => { if (Unlocks.choose(button.dataset.paint)) { sceneDirty = true; updateMutatorPicker(); } };
}
chooseRide(Vehicles.current.id);
Unlocks.apply();
$('gearbtn').onclick = () => Gear.open(() => { updateCoursePicker(); updateSafetyGear(); });
G.splash = true;
function showLayer(id, visible) {
  if (id === 'report' && !visible) cancelReportFlourish();
  const el = $(id), was = !el.classList.contains('hidden');
  el.classList.toggle('hidden', !visible);
  el.inert = !visible || (id === 'title' && G.splash);
  if (visible && !was && id === 'title' && !settings.motion) { el.classList.add('enter'); setTimeout(() => el.classList.remove('enter'), 900); }
  if (visible && !el.inert) UI.arrive(el);
}
function updateCoursePicker() {
  updateMutatorPicker();
  for (const button of modeButtons) button.setAttribute('aria-pressed', button.dataset.mode === (Career.viewing ? 'career' : mode));
  const career = Career.viewing;
  $('career-board').hidden = !career;
  for (const id of ['ride-picker', 'course-picker', 'course-goals']) $(id).hidden = career;
  if (career) { $('mutator-picker').hidden = true; Career.render($('career-board')); }
  for (const button of courseButtons) {
    const only = COURSES[button.dataset.course].ride;
    button.hidden = Boolean(only && only !== Vehicles.current.id);
    const locked = isSafety() && !Safety.isUnlocked(button.dataset.course);
    button.disabled = locked;
    const label = button.querySelector('small');
    // short enough for a phone's narrow card; the full condition is in the tooltip
    const before = locked && Safety.stage(button.dataset.course);
    label.textContent = locked ? `🔒 After ${COURSES[before.previous].name}` : label.dataset.detail;
    button.title = locked ? `Earn a medal at ${COURSES[before.previous].name} to unlock this trial` : '';
    const selected = button.dataset.course === activeCourse.id;
    button.setAttribute('aria-pressed', selected);
  }
  const { best } = courseProgress(activeCourse.id);
  $('course-goals').innerHTML = isSafety() ? Safety.previewHTML(activeCourse.id) + Drill.previewHTML() + Iron.cardHTML() :
    Daily.previewHTML() + courseGoalsHTML(activeCourse.id) + Contracts.previewHTML(activeCourse.id) + (best ? `<p class="course-best">Best${Mutators.label() ? ` with ${Mutators.label()}` : ''}: ${fmt(best)} points</p>` : Mutators.label() ? '<p class="course-best">Mutator runs keep their own best, challenges and ghost.</p>' : '');
  if (!isSafety()) Contracts.bindPreview($('course-goals'), activeCourse.id);
  const dailyButton = $('dailybtn');
  if (dailyButton) dailyButton.onclick = startDailyShift;
  const ironButton = $('ironbtn');
  if (ironButton) ironButton.onclick = startIron;
  const drillButton = $('drillbtn');
  if (drillButton) drillButton.onclick = startDrill;
  $('gearbtn').hidden = !isSafety() && !career;
  $('gearbtn').querySelector('[data-gear-balance]').textContent = Gear.balance();
  const startLabel = career ? 'Start contract' : isSafety() ? 'Start trial' : 'Crash now';
  $('startbtn').textContent = startLabel;
  $('startbtn').setAttribute('aria-label', career ? `${startLabel}: ${Career.selected.name}` : `${startLabel} at ${activeCourse.name}`);
  $('learnbtn').hidden = career;
  $('learnbtn').textContent = Tutorial.pendingSafety() ? 'Continue Safety lesson' : 'Learn the controls';
}
function positionIdleRider() {
  G.riderAttached = true;
  setRiderGroups(RIDER_GHOST);
  poseRiderInCart();
  syncBodies(true);
}
function updateHudCourse() { $('hud-course').textContent = (Career.active ? `Career · ${Career.active.name} · ` : '') + (Daily.active ? 'Daily shift · ' : '') + (drillOn() ? 'Daily drill · ' : '') + activeCourse.name + (Mutators.label() ? ' · ' + Mutators.label() : '') + (Dressing.dressed() ? ' · Dressed' : ''); }
function chooseCourse(id, force = false, persistRide = true) {
  if (isSafety() && !force && !Safety.isUnlocked(id)) return;
  if (COURSES[id].ride && COURSES[id].ride !== Vehicles.current.id) chooseRide(COURSES[id].ride, persistRide);
  if (id !== activeCourse.id) {
    Replay.reset();
    selectCourse(id); buildPhysics(); positionIdleRider();
    G.cam.tgt.copy(activeCourse.previewTarget);
  }
  updateHudCourse();
  placeCheckpointMarker();
  updateCoursePicker();
}
function cycleCourse(direction) {
  const available = courseButtons.filter(button => !button.disabled && !button.hidden);
  const current = available.findIndex(button => button.dataset.course === activeCourse.id);
  const index = (current + direction + available.length) % available.length;
  chooseCourse(available[index].dataset.course);
  return available[index];
}
for (const button of courseButtons) button.onclick = () => { if (Drill.active && button.dataset.course !== Drill.active.course) Drill.end(); chooseCourse(button.dataset.course); };
$('course-picker').addEventListener('keydown', event => {
  if (event.code !== 'ArrowLeft' && event.code !== 'ArrowRight') return;
  event.preventDefault();
  event.stopPropagation();
  cycleCourse(event.code === 'ArrowRight' ? 1 : -1).focus();
});
function openCoursePicker(focus = false) {
  G.reportPending = false;
  Daily.end(); Iron.end(); Drill.end(); Iron.hud(); Career.leave();
  const previous = Tutorial.leave();
  if (previous) {
    chooseMode(previous.mode);
    chooseRide(previous.ride, false);
    chooseCourse(previous.course, true, false);
  }
  Replay.reset();
  cancelInput(); quietBeds();
  newRun(); buildPhysics(); resetVisuals(); positionIdleRider(); activeCourse.reset?.();
  Object.assign(G, { state: 'title', xray: 0, xrayT: 0, flash: 0, shake: 0, focusT: 0, slowT: 0, slowScale: 1, timeScale: 1, hitStop: 0, titleT: 0 });
  Object.assign(G.cam, { userYaw: 0, userPitch: 0, zoom: 1 });
  showLayer('report', false); $('hud').classList.add('hidden');
  $('huckCue').hidden = true; $('touch-controls').hidden = true; $('safety-dashboard').hidden = true;
  aimArrow.visible = false; aimPips.visible = false; huckStrip.visible = false;
  showLayer('title', true);
  $('settingsbtn').hidden = false;
  updateCoursePicker(); updateHudCourse();
  placeCheckpointMarker();
  if (focus) {
    const selected = Career.viewing
      ? $('career-board').querySelector('[data-contract][aria-pressed="true"]')
      : courseButtons.find(button => button.dataset.course === activeCourse.id && !button.disabled && !button.hidden);
    (selected || $('startbtn')).focus({ preventScroll: true });
  }
}
function enableGameAudio() {
  if (!AU.ctx) {
    try { AU.init(); } catch (error) { console.warn('Audio unavailable', error); }
    AU.setVolume(settings.volume / 100);
  }
  if (AU.ctx?.state === 'suspended') AU.ctx.resume().catch(() => {});
}
function begin() {
  enableGameAudio();
  $('startbtn').blur();
  if (Career.viewing) { if (!Career.start()) return; }
  else if (!Daily.active && !Iron.active && !drillOn() && Tutorial.shouldStart() && Tutorial.start()) return;
  showLayer('title', false);
  startRun();
}
$('startbtn').onclick = begin;
$('learnbtn').onclick = () => { enableGameAudio(); Tutorial.start(true); };
function startIron() {
  Drill.end();
  Iron.begin();
  chooseCourse(Iron.course(), true);
  begin();
}
// the Daily Drill is on while its stage is the one picked in Safety Trials; picking another stage ends it
function drillOn() { return isSafety() && !!Drill.active && Drill.active.course === activeCourse.id; }
function startDrill() {
  Iron.end(); Iron.hud();
  const d = Drill.begin();
  chooseCourse(d.course, true);
  placeCheckpointMarker();
  begin();
}
function startDailyShift() {
  const plan = Daily.begin();
  chooseCourse(plan.course);
  begin();
}
function actionDown() {
  G.actionHeld = true;
  if (G.state === 'title') begin();
  else if (G.state === 'aim' && !G.charging) { G.charging = true; G.charge = 0; G.chargeDir = 1; }
  else if (isSafety() && G.state === 'rolling' && flightStage() && G.riderAttached) {
    // Arcade habit: Space bails. Safety has no bail, and a brace held from here would tire before the landing
    if (!G.seatNudged) { G.seatNudged = true; HUD.pop('NOT YET', 'no bailing in Safety · you fly out at the edge'); }
  }
  else if (isSafety() && (G.state === 'rolling' || G.state === 'ragdoll')) G.wantsBrace = true;
  else if (G.state === 'rolling') bailPress();
  else if (G.state === 'ragdoll') G.wantsFlail = true;
  else if (G.state === 'settle' && G.endT > 0.35) G.reportPending = true;
  else if (G.state === 'report') startRun();
}
function actionUp() {
  G.actionHeld = false;
  G.wantsBrace = G.wantsFlail = false;
  if (G.state === 'aim' && G.charging) { G.charging = false; launch(); }
}
addEventListener('keydown', e => {
  if (G.splash) return;
  if (Tutorial.blocking()) {
    if (e.code === 'Escape') { e.preventDefault(); $('tut-later')?.click(); }
    else if (e.code === 'Tab') {
      const actions = UI.focusables($('tutorial-card'));
      const current = actions.indexOf(document.activeElement);
      e.preventDefault();
      actions[(current + (e.shiftKey ? -1 : 1) + actions.length) % actions.length]?.focus();
    }
    return;
  }
  if (Replay.key(e) || Gear.isOpen() || pauseDialog.open || e.altKey || e.metaKey || e.ctrlKey) return;
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (!e.repeat) { e.preventDefault(); if (G.state === 'report') openCoursePicker(true); else openSettings(); }
    return;
  }
  const editing = e.target instanceof Element && e.target.matches('button,input,select,textarea');
  if (editing && (e.code === 'Space' || e.code.startsWith('Arrow'))) return;
  if (isDriving() && e.code.startsWith('Arrow')) e.preventDefault();
  G.padSeen = false;
  if (Dressing.key(e)) return;
  G.keys[e.code] = true;
  if (e.repeat) return;
  if (e.code === 'Space') { e.preventDefault(); actionDown(); }
  if (e.code === 'KeyR' && G.state !== 'title') startRun();
});
addEventListener('keyup', e => {
  const wasPressed = G.keys[e.code];
  G.keys[e.code] = false;
  if (e.code === 'Space' && wasPressed && !pauseDialog.open && !Replay.active) actionUp();
});
addEventListener('blur', () => {
  cancelInput();
  if (!pauseDialog.open && !Gear.isOpen() && ['rolling', 'ragdoll', 'settle'].includes(G.state)) openSettings();
});
document.addEventListener('visibilitychange', () => { if (document.hidden) cancelInput(); });
const touchPresses = new Map();
for (const button of document.querySelectorAll('[data-drive]')) {
  const code = button.dataset.drive;
  button.onpointerdown = e => {
    e.preventDefault();
    if (pauseDialog.open || !isDriving() || touchPresses.has(code)) return;
    touchPresses.set(code, e.pointerId);
    button.setPointerCapture(e.pointerId);
    G.keys[code] = true;
    if (code === 'Space') actionDown();
  };
  const release = (e, launchIfCharging) => {
    if (touchPresses.get(code) !== e.pointerId) return;
    touchPresses.delete(code);
    G.keys[code] = false;
    if (code === 'Space') {
      if (launchIfCharging) actionUp();
      else { G.charging = false; G.actionHeld = false; G.wantsBrace = G.wantsFlail = false; }
    }
  };
  button.onpointerup = e => release(e, true);
  button.onpointercancel = button.onlostpointercapture = e => release(e, false);
}
function updateTouchControls() {
  $('touch-controls').hidden = !coarsePointer.matches || (!isDriving() && G.state !== 'settle') || Replay.active;
  const falling = G.state === 'ragdoll', settling = G.state === 'settle';
  $('touch-steering').hidden = settling;
  $('touch-action').hidden = settling;
  $('touch-report').hidden = !settling;
  $('touch-controls').classList.toggle('airborne', falling);
  $('touch-forward').hidden = !falling;
  $('touch-back').hidden = !falling;
  $('touch-brake').hidden = !isSafety() || G.state !== 'rolling';
  $('touch-action').textContent = G.state === 'aim' ? 'Hold to charge' : isSafety() ? (G.state === 'rolling' && flightStage() ? 'Brace in the air' : 'Hold to brace') : G.state === 'rolling' ? 'Bail' : 'Hold to flail';
  if (isSafety()) {
    $('title-controls').innerHTML = coarsePointer.matches ? 'No bailing here. Launch at the beacon and press nothing: you fly out at the edge. Then ‹ › line you up, ↑ ↓ tip your feet down, and hold <kbd>Brace</kbd> when the ring turns green.' :
      'No bailing here. Launch at the beacon and press nothing: you fly out at the edge. Then ← → line you up over the mat and ↑ ↓ tip your feet down. Hold <kbd>Space</kbd> when the ring turns green.';
    return;
  }
  $('title-controls').innerHTML = coarsePointer.matches ? 'Hold <kbd>Charge</kbd> and release to launch. Press <kbd>Bail</kbd> and keep holding it, plus an arrow, to flip.' :
    'Hold <kbd>Space</kbd> to charge, release to launch, press again to bail. Keep it held and add an arrow to flip.';
}
$('touch-report').onclick = () => {
  if (G.state === 'settle' && G.endT > 0.35 && !pauseDialog.open) G.reportPending = true;
};
coarsePointer.addEventListener('change', updateTouchControls);
function pollGamepad() {
  const pad = Array.from(navigator.getGamepads?.() || []).find(p => p?.mapping === 'standard');
  if (!pad) {
    if (padOwnsCharge) { padOwnsCharge = false; G.charging = false; G.actionHeld = false; G.wantsBrace = G.wantsFlail = false; }
    padSteer = 0; padForward = 0; padBrake = false; previousPad = [];
    return;
  }
  const pressed = pad.buttons.map(button => button.pressed);
  const just = i => pressed[i] && !previousPad[i];
  if (pressed.some(Boolean)) G.padSeen = true;
  // splash: any button starts
  if (G.splash) { if (pressed.some((p, i) => p && !previousPad[i])) G.splashDismiss?.(); previousPad = pressed; return; }
  // menus: the d-pad and stick move focus, A presses, B backs out
  if (Gear.isOpen()) {
    UI.pad(pad, pressed, just);
    if (just(0)) UI.press();
    if (just(1) || just(9)) Gear.close?.();
    previousPad = pressed; return;
  }
  if (!Replay.active && pauseDialog.open) {
    UI.pad(pad, pressed, just);
    if (just(0)) UI.press();
    if (just(1)) pauseBack();
    if (just(9)) pauseDialog.close();
    previousPad = pressed; return;
  }
  if (Tutorial.blocking()) {
    UI.pad(pad, pressed, just);
    if (just(0)) UI.press();
    if (just(1)) $('tut-later')?.click();
    previousPad = pressed; return;
  }
  if (!Replay.active && (G.state === 'title' || G.state === 'report')) {
    UI.pad(pad, pressed, just);
    if (just(0) && UI.press()) { previousPad = pressed; return; }
    if (G.state === 'title') {
      if (just(9)) begin();
      else if (just(8) || just(3)) openSettings();
      else if (just(2)) chooseMode(isSafety() ? 'arcade' : 'safety');
      else if (!isSafety() && (just(4) || just(5))) Contracts.cyclePreview($('course-goals'), just(5) ? 1 : -1);
      else if (just(0)) begin();
      previousPad = pressed; return;
    }
    if (G.state === 'report') {
      if (just(1) || just(9)) openCoursePicker(true);
      else if (just(2)) $('replaybtn')?.click();
      else if (just(3) || just(0)) startRun();
      previousPad = pressed; return;
    }
  }
  if (!Replay.active) {
    if (just(9)) openSettings();
    else if (just(2) && Tutorial.canContinue()) Tutorial.resumeSpeed();
    else {
      const axis = pad.axes[0] || 0;
      padSteer = pressed[15] ? 1 : pressed[14] ? -1 : Math.abs(axis) > 0.24 ? axis : 0;
      const vertical = -(pad.axes[1] || 0);
      padForward = pressed[12] ? 1 : pressed[13] ? -1 : Math.abs(vertical) > 0.24 ? vertical : 0;
      padBrake = (pad.buttons[6]?.value ?? 0) > 0.3;
      if (just(0)) { padOwnsCharge = isDriving(); actionDown(); }
      if (padOwnsCharge && !pressed[0] && previousPad[0]) { padOwnsCharge = false; actionUp(); }
      if (just(3)) startRun();
      Dressing.pad(just);
    }
  } else {
    UI.pad(pad, pressed, just);
    if (just(1) || just(9)) $('replay-back').click();
    else if (just(0) && !UI.press()) $('replay-play').click();
    else if (just(2) && !$('replay-highlight').hidden) $('replay-highlight').click();
    else if (just(3)) $('replay-full').click();
    else if (just(5)) $('replay-clip').click();
    else if (just(4)) $('replay-postcard').click();
  }
  previousPad = pressed;
}
let drag = null;
canvas.addEventListener('pointerdown', e => { if (Replay.active) return; drag = { x: e.clientX, y: e.clientY, id: e.pointerId }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', e => {
  if (drag?.id !== e.pointerId) return;
  G.cam.userYaw -= (e.clientX - drag.x) * 0.006;
  G.cam.userPitch += (e.clientY - drag.y) * 0.004;
  drag.x = e.clientX; drag.y = e.clientY;
});
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(event, e => { if (drag?.id === e.pointerId) drag = null; });
canvas.addEventListener('wheel', e => { if (!Replay.active) G.cam.zoom = clamp(G.cam.zoom * (1 + e.deltaY * 0.001), 0.45, 2.2); }, { passive: true });

// ---------- loop ----------
applySettings();
openCoursePicker();
updateTouchControls();
let last = performance.now();
let simClock = 0;
let sceneDirty = true;
addEventListener('resize', () => sceneDirty = true);

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  pollGamepad();
  if (!pauseDialog.open) Tutorial.update(dt);
  // the report freezes the scene, except while the medic is still on her way over or checking on the rider
  // (and the car wash attendant, still jogging over to make his call)
  const medicTail = G.state === 'report' && !Replay.active && !pauseDialog.open && !Gear.isOpen() && (Medic.busy || Attendant.busy);
  if (pauseDialog.open || Gear.isOpen() || (G.state === 'report' && !Replay.playing && !sceneDirty && !medicTail)) return;
  if (medicTail) { if (Medic.busy) Medic.update(dt); Attendant.update(dt); }
  update(dt); composer.render(dt); Guard.drawFeed(); sceneDirty = false;
}
function update(dt) {
  if (pauseDialog.open || Gear.isOpen()) return;
  if (Replay.active) { Replay.update(dt); return; }
  if (G.state === 'report') return;
  Lighting.tick(dt, ['aim', 'rolling', 'ragdoll', 'settle'].includes(G.state));
  simClock += dt; const t = simClock;
  // time scale (hit-stop, slow motion)
  if (G.hitStop > 0) { G.hitStop -= dt; G.timeScale = 0.02; }
  else {
    const airScale = (isSafety() ? Gear.airSlow() : Mutators.airSlow()) ?? undefined;
    const impact = G.slowT > 0 ? G.slowScale : 1, air = Aerial.timeTarget(settings.airSlow, airScale), target = Math.min(impact, air);
    if (air < 0.95 && !G.airSlowCue) { G.airSlowCue = true; SFX.bulletTime(airScale != null && airScale < 0.5); }
    // impacts snap into slow motion; air time glides in, and hands back full speed quickly so the landing still hits hard
    const rate = target < G.timeScale ? (impact <= air ? 30 : 7) : (G.slowT > 0 ? 3.5 : 10);
    G.timeScale = damp(G.timeScale, target, rate, dt);
  }
  G.timeScale = Math.min(G.timeScale, Tutorial.scale());
  if (G.slowT > 0 && (G.slowT -= dt) <= 0) G.slowScale = 1;
  G.slowCool -= dt; G.focusT -= dt; G.xrayT -= dt; G.painT -= dt; G.xrayCool -= dt;
  if (G.state === 'title' && G.riderAttached && !settings.motion) poseRiderInCart(0, idlePose(simClock));
  if (G.state !== 'title') {
    if (G.state === 'aim' && G.charging) { G.charge += G.chargeDir * dt * 1.15; if (G.charge >= 1) { G.charge = 1; G.chargeDir = -1; } if (G.charge <= 0) { G.charge = 0; G.chargeDir = 1; } }
    if (G.state === 'aim') {
      const st = steerInput();
      if (st) G.aimYaw = clamp(G.aimYaw - st * dt * 0.7, -AIM_MAX, AIM_MAX);
      const q = aimQuat(G.aimYaw);
      cartBody.setTranslation({ x: activeCourse.start.x, y: activeCourse.start.y + 0.002, z: activeCourse.start.z }, true); cartBody.setRotation(q, true);
      cartBody.setLinvel({ x: 0, y: 0, z: 0 }, true); cartBody.setAngvel({ x: 0, y: 0, z: 0 }, true);
      aimArrow.visible = true; aimArrow.position.set(activeCourse.start.x, activeCourse.start.y + 0.015, activeCourse.start.z); aimArrow.rotation.y = G.aimYaw;
      aimArrow.children[0].material.color.setHex(isSafety() ? 0x9affbf : 0xffd451);
      aimArrow.children[0].material.opacity = settings.motion ? 0.5 : 0.42 + 0.12 * Math.sin(t * 5);
      if (!aimPips.visible || st) updateAimPips();
      aimPips.visible = true;
    } else { aimArrow.visible = false; aimPips.visible = false; }
    if (G.state === 'aim') HUD.charge(G.charge);
    physicsStep(dt * G.timeScale); flushImpactRumble();
    if (G.state === 'rolling' && (G.releaseT += dt) > (activeCourse.rideRamps ? activeCourse.rollTime ?? 12 : 7)) releaseRider(false, 'timeout');
    if (G.state === 'rolling' && activeCourse.rideRamps) {
      // rolled to a stop on the lower level with the rider still aboard: the run ends there
      const v = cartBody.linvel(), p = cartBody.translation();
      G.parkT = Math.hypot(v.x, v.y, v.z) < 0.45 && p.z > activeCourse.lip ? G.parkT + dt * G.timeScale : 0;
      if (G.parkT > 1) {
        RUN.parked = true; G.state = 'settle'; updateTouchControls(); G.endT = 0; G.titleT = 0;
        HUD.pop('PARKED IT', isSafety() ? 'rider never left the seat' : 'the cart stopped. so did the fun');
      }
    }
    updateBailCue();
    if (G.state === 'ragdoll') {
      G.releaseT += dt * G.timeScale;
      RUN.maxAir = Math.max(RUN.maxAir, G.simT - RUN.lastContact);
      let sp = 0; for (const k of ORDER) { const v = RB[k].linvel(); sp += Math.hypot(v.x, v.y, v.z); } sp /= ORDER.length;
      G.stillT = sp < 0.35 ? G.stillT + dt * G.timeScale : 0;
      // the flight hint has done its job once the rider has been down for a moment; a bounce does not bring it back
      if (G.flightHint) {
        G.groundT = Aerial.airborne() || G.releaseT < 0.3 ? 0 : (G.groundT || 0) + dt * G.timeScale;
        if (G.groundT > 0.4) { G.flightHint = false; $('hint').classList.add('fade-out'); }
      }
      if (G.stillT > 1.3 || G.releaseT > 16 || RB.chest.translation().y < -5) { G.state = 'settle'; G.flightHint = false; $('hint').classList.add('fade-out'); updateTouchControls(); G.endT = 0; G.titleT = 0; if (currentFace !== 'ko') setFace(RUN.injuries.length ? 'pain' : 'happy'); SFX.settle(RUN, currentFace === 'ko'); if (RB.chest.translation().y > -5) startReaction(); }
      if (G.state === 'ragdoll' && G.painT <= 0 && currentFace === 'pain') setFace('scared');
    }
    if (G.state === 'settle') settleReaction(dt * G.timeScale);
    const reporting = G.state === 'settle' && (G.endT += dt) > (G.react && G.react.kind !== 'ko' ? 1.8 : 1.1);
    if (reporting) G.reportPending = true;
    // HUD score + combo
    if (RUN) {
      RUN.comboT -= dt * G.timeScale; if (RUN.comboT <= 0) RUN.chain = 0;
      G.shownScore = damp(G.shownScore, RUN.score, 8, dt);
      if (isSafety()) {
        const burden = Safety.burden(RUN);
        setHudText($('score'), `${safetyCondition(burden)}%`);
        updateSafetyDashboard(burden);
      } else setHudText($('score'), fmt(G.shownScore + 0.4));
      const on = !isSafety() && RUN.chain > 0 && comboMult() > 1.01;
      $('combo').classList.toggle('on', on); $('combobar').classList.toggle('on', on);
      if (on) { $('combo').firstChild.nodeValue = '×' + comboMult().toFixed(2).replace(/0$/, '') + ' '; $('combobar').firstChild.style.transform = `scaleX(${clamp(RUN.comboT / 1.8, 0, 1)})`; }
      updateHype(dt);
      updateGhostLine();
      const trick = isSafety() || G.state !== 'ragdoll' ? '' : Tricks.pending();
      if ($('trickline').textContent !== trick) { $('trickline').textContent = trick; $('trickline').hidden = !trick; }
    }
  }
  // audio beds
  if (AU.ctx) {
    const sp = G.state === 'ragdoll' || G.state === 'settle' ? Math.hypot(...Object.values(RB.chest.linvel())) : 0;
    const cv = cartBody.linvel(), cs = Math.hypot(cv.x, cv.z);
    AU.wind.g.gain.value = damp(AU.wind.g.gain.value, clamp((sp - 2) / 12, 0, 0.5) * G.timeScale, 6, dt);
    Feedback.rolling(dt, G.state === 'rolling' ? cs : 0, G.braking);
    AU.rattle.g.gain.value = damp(AU.rattle.g.gain.value, (G.state === 'rolling' || G.state === 'ragdoll') && cartBody.translation().y > -1 ? clamp(cs / 14, 0, 0.18) * (0.6 + Math.random() * 0.4) : 0, 10, dt);
    AU.lp.frequency.value = damp(AU.lp.frequency.value, G.timeScale < 0.5 && G.slowT > 0 ? 900 : G.timeScale < 0.9 ? 2600 : 18000, 8, dt);
  }
  // x-ray + grading
  G.xray = damp(G.xray, G.xrayT > 0 ? 1 : 0, G.xrayT > 0 ? 12 : 4, dt);
  setXray(G.xray > 0.35);
  $('xtag').style.opacity = G.xray > 0.35 ? 1 : 0;
  G.flash = damp(G.flash, 0, 6, dt); G.shake = damp(G.shake, 0, 5, dt); G.kickT = Math.max(0, (G.kickT || 0) - dt);
  const U = grade.uniforms;
  U.uTime.value = t; U.uXray.value = G.xray; U.uFlash.value = settings.motion ? 0 : G.flash; U.uAber.value = settings.motion ? 0 : clamp(G.shake * 0.8 + (1 - G.timeScale) * 0.12, 0, 0.6) * (1 - G.xray * 0.8);
  const rs = G.state === 'ragdoll' ? Math.hypot(...Object.values(RB.chest.linvel())) : 0;
  U.uRadial.value = settings.motion ? 0 : damp(U.uRadial.value, clamp((rs - 8) / 10, 0, 1) * 0.35 + (G.timeScale < 0.5 ? 0.2 : 0), 4, dt) * (1 - G.xray);
  U.uSat.value = 1.06 - (1 - G.timeScale) * 0.1; U.uSlow.value = 1 - G.timeScale;
  bloom.strength = 0.32 + G.xray * 0.15; bloom.threshold = 0.95 + G.xray * 3.0;
  syncBodies(); updateCamera(dt); Trails.update(dt); Crowd.update(dt); Backdrop.update(dt); updateFX(dt, dt * G.timeScale, t);
  Feedback.update(dt, settings.motion, G.xrayOn);
  Aerial.draw(dt, settings.landingGuide, G.xrayOn);
  SafetyAir.drawRing(G.xrayOn); updateLandHint(); SafetyMat.update(dt, t); Medic.update(dt); Guard.update(dt); Attendant.update(dt); Wind.update(dt);
  Ghost.update();
  activeCourse.update?.(dt);
  if (['rolling', 'ragdoll', 'settle'].includes(G.state)) Replay.record(dt);
  if (G.reportPending) { G.reportPending = false; G.state = 'report'; showReport(); }
}
requestAnimationFrame(frame);
// ---------- splash: warm up shaders, then wait for a key so the title arrives with sound ----------
await __bootStep(0.92, 'Warming up the shaders…');
try { renderer.compile(scene, camera); composer.render(1 / 60); } catch (error) { console.warn('Shader warm-up skipped', error); }
window.__boot?.(1, 'Ready');
{
  const splash = $('loading');
  const skip = navigator.webdriver || new URLSearchParams(location.search).has('nointro');
  const go = $('boot-go');
  const dismiss = event => {
    if (!G.splash) return;
    event?.preventDefault();
    event?.stopImmediatePropagation();
    clearInterval(window.__tipTimer);
    removeEventListener('keydown', gateKey, true);
    splash.inert = true;
    G.splash = false; G.splashDismiss = null;
    $('title').inert = false; $('settingsbtn').inert = false; canvas.inert = false;
    if (!skip) {
      enableGameAudio(); UI.sound('start');
      if (!settings.motion) $('title').classList.add('enter');
      $('startbtn').focus({ preventScroll: true });
    }
    splash.classList.add('out');
    if (skip || settings.motion) splash.remove();
    else setTimeout(() => { splash.remove(); $('title').classList.remove('enter'); }, 600);
  };
  function gateKey(e) {
    if (e.code === 'Tab') { e.preventDefault(); go.focus(); return; }
    if (e.repeat || e.altKey || e.metaKey || e.ctrlKey || ['Shift','Control','Meta','Alt'].includes(e.key)) return;
    // Swallow repeats and the release of the opening key, including native Space activation.
    const held = e.code;
    const eat = key => {
      if (key.code !== held) return;
      key.preventDefault(); key.stopImmediatePropagation();
      if (key.type === 'keyup') clear();
    };
    const clear = () => {
      removeEventListener('keydown', eat, true); removeEventListener('keyup', eat, true);
      removeEventListener('blur', clear);
    };
    addEventListener('keydown', eat, true); addEventListener('keyup', eat, true);
    addEventListener('blur', clear, { once: true });
    dismiss(e);
  }
  if (skip) dismiss();
  else {
    $('boot-step').hidden = true; splash.querySelector('.splash-bar').hidden = true;
    go.hidden = false; go.focus({ preventScroll: true });
    go.textContent = coarsePointer.matches ? 'Tap to start' : 'Press any key to start';
    // Handle the finished click so its release cannot land on a title button.
    splash.addEventListener('click', dismiss, { once: true });
    addEventListener('keydown', gateKey, true);
    G.splashDismiss = () => dismiss();
  }
}
window.FF = { THREE, Rank, courseGroup, setFace, get face() { return currentFace; }, CalledShot, Dressing, SafetyMat, Medic, Guard, Attendant, Fans, Drill, Wind, Scars, get texts() { return FX.texts; }, Tutorial, UI, Career, Backdrop, Lighting, SafetyAir, Iron, G, RB, AU, composer, gtao, bloom, renderer, scene, sun, get mode() { return mode; }, get course() { return activeCourse; }, get cart() { return cartBody; }, get run() { return RUN; }, get world() { return world; }, camera, Replay, Safety, Gear, MeshyRider, Aerial, Contracts, Ghost, Vehicles, Tricks, Mutators, SCORE_TUNE, Daily, Unlocks, SFX, Crowd, Trails };
FF.advance = (sec, fps = 60, render = true) => { for (let i = 0; i < sec * fps; i++) { if (G.state === 'report' && !Replay.active) { if (Medic.busy) Medic.update(1 / fps); if (Attendant.busy) Attendant.update(1 / fps); } update(1 / fps); } if (render) composer.render(1 / fps); };
FF.key = (code, type = 'keydown') => dispatchEvent(new KeyboardEvent(type, { code }));
