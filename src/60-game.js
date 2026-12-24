import { fractureShot, reboundSpeed } from './modules/fracture.mjs';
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
// The Safety guide can wrap at any width. Only measure it when its size changes.
new ResizeObserver(([entry]) => {
  $('hud').style.setProperty('--guide-height', Math.ceil(entry.contentRect.height) + 'px');
}).observe($('hint'));
// Read the changing stack once on layout, never in the physics loop.
let feedBounds;
const measureCards = () => { feedBounds = $('feed').getBoundingClientRect(); };
new ResizeObserver(measureCards).observe($('feed'));
addEventListener('resize', measureCards);
const HUD = {
  card(label, detail, color, pts, mult, airTrick=false) {
    if (LaneParty.active || (Circuit.stunt && !airTrick)) return;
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
    this.readout = hint.querySelector('.power-value');
    this.lastCharge = -1;
    this.bailMeter = hint.querySelector('#bail-meter');
  },
  charge(value) {
    if (!this.chargeFill || this.lastCharge === value) return;
    this.lastCharge = value;
    const percent = value * 100 + '%';
    this.chargeFill.style.transform = 'scaleX(' + value + ')';
    if (this.readout) setHudText(this.readout, Math.round(value * 100) + '%');
    this.chargeMarker.style.left = `calc(${percent} - 2px)`;
  },
  pop(big, small, bail = false) {
    const p = $('pop');
    // Keep the launch stamp in the score stack, below any wrapped lesson.
    // Impact calls still use the full screen and follow the camera.
    if (bail) $('called-chip').before(p);
    else if (p.parentElement !== $('hud')) $('hud').append(p);
    p.onanimationend = e => { if (e.target === p) p.classList.remove('show'); };
    p.innerHTML = big + (small ? `<small>${small}</small>` : '');
    p.classList.toggle('bail-badge', bail);
    p.classList.remove('show', 'low'); void p.offsetWidth; p.classList.add('show');
    G.popPlace = bail ? 0 : 1;   // placed a frame later, once the impact camera has cut in (updateFX)
  },
};

// ================= GAME STATE =================
const G = {
  state: 'title', simT: 0, h: 1 / 120, timeScale: 1, slowT: 0, slowScale: 1, slowCool: 0, hitStop: 0, kickT: 0, kickDir: V3(0, -1, 0), xray: 0, xrayT: 0, flash: 0,
  charge: 0, chargeDir: 1, charging: false, riderAttached: true, cartIgnoreT: 0, releaseT: 0, stillT: 0, endT: 0,
  shake: 0, focus: null, focusT: 0, shownScore: 0, painT: 0, xrayOn: false, lastClang: 0, titleT: 0,
  aimYaw: 0, keys: {}, xrayCool: 0, braceTime: 0, wantsBrace: false, wantsFlail: false, braced: false, braking: false, furthestZ: -Infinity,
  cam: { snap: true, tgt: V3(0, 3, -4), yaw: 0.9, pitch: 0.3, dist: 18, fov: 50, userYaw: 0, userPitch: 0, zoom: 1 },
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
import { makeFlightInput, directionPose, chargeRate, firstFlightScale } from './modules/simple-controls.mjs';
const flightInput = makeFlightInput();
function simpleArcade() {
  return false;
}
function rememberFlightDirection() {
  Crashdown.observe();
  if (flightInput.held) flightInput.remember(steerInput(), foreAftInput());
}
const BRACE_LIMIT = 1.85;
const BRACE_POSE = {
  ...SEAT_POSE,
  chest: qE(0.38, 0, 0), head: qE(0.48, 0, 0),
  upperArmL: qE(0.7, 0, 2.62), upperArmR: qE(0.7, 0, -2.62),
  forearmL: qE(0.18, 0, 1.2), forearmR: qE(0.18, 0, -1.2),
};
// Title screen idle: the rider waits in the cart, breathing, looking around and now and then waving at the camera.
const IDLE_POSE = Object.fromEntries(Object.keys(SEAT_POSE).map(k => [k, new THREE.Quaternion()]));
const _idleQ = new THREE.Quaternion(), _idleE = new THREE.Euler();
function idlePose(t) {
  for (const k in SEAT_POSE) IDLE_POSE[k].copy(SEAT_POSE[k]);
  const breathe = Math.sin(t * 1.7);
  IDLE_POSE.chest.multiply(_idleQ.setFromEuler(_idleE.set(breathe * 0.035, Math.sin(t * 0.23) * 0.08, 0)));
  // the head drifts between looks, with a quick glance every few seconds
  const glance = Math.sin(t * 0.37) * 0.45 + Math.sin(t * 0.91 + 1.3) * 0.18 + THREE.MathUtils.smoothstep(Math.sin(t * .13), .81, .88) * .5;
  IDLE_POSE.head.multiply(_idleQ.setFromEuler(_idleE.set(-.1 + Math.sin(t * .53) * .12 + breathe * .02, glance, Math.sin(t * .29) * .08)));
  // a wave every nine seconds, eased in and out
  const w = (t % 9) / 1.9, wave = w < 1 ? Math.sin(Math.PI * w) ** 0.6 : 0;
  if (wave > 0.001) {
    IDLE_POSE.upperArmR.slerp(_idleQ.setFromEuler(_idleE.set(-0.35, 0, -2.55)), wave);
    IDLE_POSE.forearmR.slerp(_idleQ.setFromEuler(_idleE.set(-0.35, 0, -2.35 + Math.sin(t * 13) * 0.42)), wave);
  }
  // A brief toe tap while waiting for the countdown.
  const tap = Math.max(0, Math.cos(t * 1.35)) ** 5 * Math.sin(t * 15);
  IDLE_POSE.footL.multiply(_idleQ.setFromEuler(_idleE.set(tap * .085, 0, 0)));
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
  const word = flightStage() ? 'Landing' : 'Line';
  const reached = Safety.reached(activeCourse.id, RUN, G.furthestZ);
  setHudText($('safety-distance'), reached ? Safety.onMat(RUN) ? 'Mat reached' : 'Line crossed' :
    RUN.outsideLine ? activeCourse.id === 'garage' ? 'Outside EXIT' : 'Outside line' : `${word} ${distance} m`);
  dashboard.classList.toggle('reached', reached);
  TrialSkills.draw();
  Rescue.update();
  if (G.state === 'rolling') updateSafetyRide();
  const severe = Safety.severeInjury(RUN);
  dashboard.classList.toggle('disqualified',severe);
  setHudText($('safety-condition'), severe ? 'Severe injury' : `${burden} / ${stage.budget} damage`);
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
const steerInput = () => Retake.input?.steer ?? ((((G.keys.ArrowRight || G.keys.KeyD) ? 1 : 0) - ((G.keys.ArrowLeft || G.keys.KeyA) ? 1 : 0)) || padSteer);
const foreAftInput = () => Retake.input?.fore ?? ((((G.keys.ArrowUp || G.keys.KeyW) ? 1 : 0) - ((G.keys.ArrowDown || G.keys.KeyS) ? 1 : 0)) || padForward);
const wheelForward = V3();
const AIM_MAX = 0.32;
const brakeInput = () => Retake.input?.load ?? (padBrake || G.keys.ShiftLeft || G.keys.ShiftRight);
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
  // One bordered decal. The dark edge keeps the arrow visible over pale tile and glare.
  const map = makeTex(192, 512, ctx => {
    ctx.beginPath();
    for (const [x,y] of [[96,501],[9,360],[64,360],[64,18],[128,18],[128,360],[183,360]]) ctx.lineTo(x,y);
    ctx.closePath();
    ctx.lineWidth = 13; ctx.lineJoin = 'round'; ctx.strokeStyle = '#101829'; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fill();
    ctx.fillStyle = '#253147'; for (const y of [60,100,140]) ctx.fillRect(63, y, 66, 9);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 3.1),
    new THREE.MeshBasicMaterial({ map, color: 0xffd23f, transparent: true, opacity: 0.92, depthWrite: false, fog: false }));
  m.rotation.x = -Math.PI / 2; m.position.z = 2.2; m.renderOrder = 5;
  const g = new THREE.Group(); g.add(m); g.visible = false; scene.add(g); return g;
})();
const aimPipCount = 9;
const aimPips = new THREE.InstancedMesh(
  new THREE.PlaneGeometry(0.16, 0.36),
  new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, opacity: 0.92, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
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
  const dx = Math.sin(G.aimYaw), dz = Math.cos(G.aimYaw);
  for (let i = 0; i < aimPipCount; i++) {
    const d = lerp(4.2, end, i / (aimPipCount - 1));
    const x = course.start.x + Math.sin(G.aimYaw) * d, z = course.start.z + Math.cos(G.aimYaw) * d;
    // Match the slope so neither end of the dash sinks into a ramp.
    const slope = groundAt(x + dx * 0.18, z + dz * 0.18) - groundAt(x - dx * 0.18, z - dz * 0.18);
    pipPose.rotation.set(-Math.PI / 2 - Math.atan2(slope, 0.36), G.aimYaw, 0, 'YXZ');
    pipPose.position.set(x, groundAt(x, z) + 0.03, z);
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
  const windowS = HUCK_WINDOW_S * (RUN?.bossFx?.mod.window ?? 1);
  const ahead = course.rideRamps && cartBody ? windowSpeed(course, end) : vz + Math.max(G.approachAccel || 0, 0) * (HUCK_READY_S + windowS / 2);
  // A cart can pitch up on the kicker before its centre reaches the edge.
  // Reserve room for the front axle, without moving the late cutoff.
  const axle = course.launchChute ? .72 : 0;
  const from = Math.max(Math.min(course.lip - course.huckBack, end - axle - ahead * windowS), course.start.z + 1);
  return { from, end };
}
// The speed the cart will carry at z: what it has now plus the drop still ahead of it. Unlike a measured
// acceleration it does not jump when a cart that skipped down a steep run-in touches down, so the window start
// it sets holds still. Rolling friction makes it a slight overestimate: the cues come a touch early, never late.
function arrivalSpeed(z, p = cartBody.translation(), v = cartBody.linvel()) {
  const vz = Math.max(v.z, 0);
  if (!activeCourse.rideRamps) return vz;
  const drop = Math.max(groundAt(0, p.z) - groundAt(0, z), 0);
  return Math.max(vz, Math.sqrt(vz * vz + v.y * v.y + 2 * Math.abs(Mutators.gravity()) * drop));
}
// the fastest the cart will go anywhere in the window: a dip before a kicker lip is quicker than the lip itself
function windowSpeed(course, end) {
  let top = 0;
  for (let i = 0; i <= 6; i++) top = Math.max(top, arrivalSpeed(lerp(course.lip - 2 * course.huckBack, end, i / 6)));
  return top;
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
  // a cart still speeding up (the bowling run-in drops 3.4 m) reaches the window sooner than its speed alone says
  if (p.z < from) return { phase: 'approach', lead: 2 * (from - p.z) / (vz + Math.max(arrivalSpeed(from, p, v), vz)) };
  if (p.z <= end && canHuck(p)) return { phase: 'open', lead: 0 };
  return { phase: 'past', lag: Math.max(p.z - end, 0) / vz };
}
// A bail pressed in the window, or in the get-ready beat just before it, locks in: the rider grips the cart and is
// thrown at the lip itself, so the launch is always off the top step, the dock edge or the kicker, never from the
// approach. The window stays as forgiving as it was in time; only where the rider leaves the cart moves.
const BAIL_AT_LIP = 0.1, BAIL_HOLD_MAX = 1.2;
function bailPress() {
  if (!G.riderAttached) return;
  if (simpleArcade()) flightInput.press(steerInput(), foreAftInput());
  if (G.bailQueued) return;
  const p = cartBody.translation(), timing = bailTiming(p);
  const queue = timing.phase === 'open' || (timing.phase === 'approach' && timing.lead <= HUCK_READY_S);
  const perfect = timing.phase === 'open';
  Style.prepare(perfect); Freestyle.commit();
  Replay.markBailPress();
  if (!queue) { releaseRider(true); return; }
  G.bailQueued = { perfect, t: G.simT, side: steerInput(), loaded: perfect || !!brakeInput() };   // lock both controls on press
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
// A push starts the vehicle. Players never need to bail in Safety.
function flightStage() { return SafetyMat.has(activeCourse.id); }
const TUMBLE_TURN = 3.6, TUMBLE_PER_CHARGE = 1.4;
const EDGE_LIFT = 0.8, EDGE_CART_KEEP = 0.55, EDGE_CART_DROP = 1.5, EDGE_CART_TIP = 3, EDGE_PIVOT = 7.3, EDGE_EASE = 0.45;
function safetyGuide(step, body) {
  const names = Safety.steps(activeCourse.id);
  const pills = names.map((name, i) => `<span class="${i < step ? 'done' : i === step ? 'on' : ''}">${i + 1} ${name}</span>`).join('<i></i>');
  const goal = step === 0 && Safety.stage(activeCourse.id).goal;
  const bonus = step === 0 && Circuit.care ? `<small class="sg-detail">Bonus · ${Circuit.goalText()}</small>` : '';
  return `${goal ? `<div class="sg-goal"><b>Goal</b>${goal}</div>` : ''}<div class="sg-steps" data-step="${step}">${pills}</div>${body}${bonus}`;
}
function safetyKey(key, pad, touch) { return G.padSeen ? pad : coarsePointer.matches ? touch : Bindings.text(key); }
function braceKey() { return safetyKey('Space', 'A', 'Brace'); }
function pushKey() { return safetyKey('Space', 'A', 'Push'); }
function brakeKey() { return safetyKey('Shift', 'LT', 'Brake'); }

function updateSafetyAim() {
  if (Dispatch.active) return;
  const id = activeCourse.id, stage = Safety.stage(id);
  const linedUp = id === 'garage' && G.aimYaw <= -activeCourse.aimMax + 0.001;
  const steering = linedUp && steerInput() > 0;
  const mat = SafetyMat.current;
  const dx = mat ? mat.x - activeCourse.start.x - Math.tan(G.aimYaw) * (mat.z - activeCourse.start.z) : 0;
  const aimSide = Math.abs(dx) <= .55 ? 0 : Math.sign(dx);
  const push = pushKey(), cue = `${push}/${linedUp}/${steering}/${aimSide}`;
  if (RUN.aimCue === cue) return;
  RUN.aimCue = cue;
  const [lo, hi] = SafetyMat.power() ?? stage.power ?? [0.55, 0.65];
  const align = !mat ? '' : `<span class="sg-align" data-on="${!aimSide}">${aimSide > 0 ? '← Aim left' : aimSide < 0 ? 'Aim right →' : '✓ Lined up'}</span>`;
  const aim = linedUp ? `<span class="sg-ok">✓ EXIT lined up${steering ? ' · Let go of ' + safetyKey('→','the left stick','›') : ''}</span>` :
    SafetyMat.current ? `Aim at the ✚ beacon · crash mat ${SafetyMat.side()}<br>${align}` : stage.aim;
  const wind = drillOn() && Drill.active.wind ? ` · ${Drill.windText(Drill.active.wind)}` : '';
  const range = `${Math.round(lo*100)}–${Math.round(hi*100)}%`;
  HUD.hint(safetyGuide(0, `<div>${aim}${wind}</div>
    <small class="sg-detail">Hold ${push} · Release at <b>${range}</b> to roll the ${Vehicles.current.noun}</small>
    <div class="power-track"><div id="meter" aria-hidden="true" style="--sweet:${lo*100}%;--sweet-w:${(hi-lo)*100}%"><i></i><b></b></div><span class="power-value">0%</span></div>`));
}

// Show the action that matters now. Crossing the line and qualifying for a medal are separate checks.
function updateSafetyRide() {
  if (Dispatch.active) return Dispatch.guide();
  if (TrialSkills.guide()) return;
  const id = activeCourse.id, stage = Safety.stage(id);
  const hit = Safety.reached(id, RUN, G.furthestZ);
  const slow = id === 'garage' || id === 'ramp';
  const held = slow && !!brakeInput();
  const cue = `${pushKey()}/${held}/${hit}/${!!RUN.sendCart}`;
  if (RUN.rideCue === cue) return;
  RUN.rideCue = cue;
  let action = stage.seat, detail = '';
  if (slow) {
    const target = id === 'garage' ? 'Roll across the green line in EXIT' : 'Roll into the green drop-off box';
    action = held ? 'Braking · Keep holding ' + brakeKey() : 'Hold ' + brakeKey() + ' to slow down';
    detail = hit ? (id === 'garage' ? '✓ EXIT line crossed' : '✓ Drop-off line crossed') : target;
  } else if (flightStage()) {
    detail = Circuit.care ? (RUN.sendCart ? 'Cart release set · Brace in the air' :
      `Optional · Tap ${safetyKey('Space','A','Send cart')} to send the cart at the edge`) :
      'You stay seated until the edge · no bailing in Safety';
    if (Circuit.care) action = 'Ride to the edge. You fly out automatically.';
  } else {
    detail = hit ? '✓ Line crossed' : stage.cross;
  }
  HUD.hint(safetyGuide(hit ? 2 : 1, `<div>${action}</div><small class="sg-detail${hit ? ' sg-ok' : ''}">${detail}</small>`));
}

function landHint(phase) {
  if (phase === 'hold') return safetyGuide(2, `<div class="sg-now go">Keep holding ${braceKey()}</div>`);
  if (phase === 'early') return safetyGuide(2, `<div class="sg-now">Release ${braceKey()} · Wait for green</div>`);
  if (phase === 'spent') return safetyGuide(2, '<div class="sg-now">Brace empty · Tip feet down</div>');
  if (phase === 'brace') return safetyGuide(2, `<div class="sg-now go">Hold <kbd>${braceKey()}</kbd> now</div>`);
  const keys = safetyKey('← →', 'Left stick ← →', '‹ ›');
  const where = flightStage() ? `${keys} line up over the mat` :
    phase === 'crossed' ? '✓ Line crossed' : `${keys} steer between the posts`;
  return safetyGuide(2, `<div class="sg-now">${where} · ${safetyKey('↑ ↓', 'left stick ↑ ↓', '↑ ↓')} feet down</div><small class="sg-detail">then hold ${braceKey()} on the green ring</small>`);
}
function updateLandHint() {
  if (Dispatch.active) return;
  if (!isSafety() || !G.flightHint) return;
  if (RUN.rescue && RUN.safe?.target) {
    G.flightHint = false;
    $('hint').classList.add('fade-out');
    return;
  }
  if (!Aerial.airborne()) return;
  const phase = landingPrompt({ring:SafetyAir.ringState(), braced:G.braced, reserve:G.braceTime,
    crossed:!flightStage() && Safety.reached(activeCourse.id,RUN,G.furthestZ)});
  if (phase !== G.landPhase) { G.landPhase = phase; HUD.hint(landHint(phase)); }
}
// Old Simple saves keep a separate Bail Focus preference under the unified controls.
function bailFocusKey() {
  return settings.arcadeControls === 'simple' ? 'simpleFocus' : 'bailFocus';
}
function bailFocusEnabled() {
  return !isSafety() && !Dispatch.active && !Tutorial.active && settings[bailFocusKey()];
}
function showRollHint() {
  const meter = '<div id="bail-meter" aria-hidden="true"><i></i></div>';
  if (bailFocusEnabled()) {
    HUD.hint(`<span id="focus-hint">Watch for orange</span>${meter}`);
    return;
  }
  const ride = RUN.style ? Vehicles.signatureHint() : '';
  const extra = ride ? ' · ' + ride : '';
  HUD.hint(`Lean the ${Vehicles.current.noun} · Bail when the ${activeCourse.lipName} turns orange${meter}<small class="key-hint">${safetyKey('Space','A','Tap Bail')} + arrow for trick bail${extra}</small>`);
}
// Keep the next action in the existing hint, even when the air card fades over the rider.
function airHint(action) {
  const flail = safetyKey('Space','A','Flail'), pose = safetyKey('Shift','LT','Pose');
  if (action === 'spent') return '';
  if (RUN.style) {
    // The flight card already lists the controls. Only add the transition
    // that matters when the player is holding a button.
    if (action === 'both') return `<span class="air-sub">Release ${flail} to pose</span>`;
    if (action === 'flail') return `<span class="air-sub">Release ${flail}, then hold ${pose} to pose</span>`;
    if (action === 'pose') return `<span class="air-sub">Release ${pose} before impact · Tap ${safetyKey('Space','A','Bounce')} to bounce</span>`;
    return '';
  }
  if (Career.active) return '';
  const steer = G.padSeen ? 'Use the left stick to steer your landing' : 'Arrows alone steer your landing';
  return `<span class="air-sub">${steer}</span>`;
}
function updateBailCue() {
  G.bailFocusActive = false;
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
  if (rolling && simpleArcade() && !Tutorial.active) {
    G.bailFocusActive = bailFocusEnabled() && !locked && (soon || ready);
    const focusHint = $('focus-hint');
    if (focusHint) focusHint.hidden = !!locked || soon || ready;
    setHudText(bailLabel, locked ? 'BAIL LOCKED' : soon ? 'GET READY' : 'BAIL NOW');
    const key = safetyKey('Space','A','Bail').toUpperCase();
    setHudText(bailPrompt, locked ? (locked.perfect ? (flightInput.pose ? 'POSE READY' : 'KEEP HOLDING') : 'TOO EARLY')
      : soon ? 'WAIT FOR ORANGE' : 'HOLD '+key);
  } else if (rolling && bailFocusEnabled()) {
    G.bailFocusActive = !locked && (soon || ready);
    $('focus-hint').hidden = !!locked || soon || ready;
    setHudText(bailLabel, locked ? 'BAIL LOCKED' : soon ? 'BAIL FOCUS' : 'BAIL NOW');
    setHudText(bailPrompt, locked ? (locked.perfect ? 'HOLD ON…' : 'TOO EARLY') :
      soon ? 'WAIT FOR ORANGE' : safetyKey('PRESS SPACE','PRESS A','TAP BAIL'));
  } else {
    const windowLabel = ready && Coach.show('flip') ? 'BAIL WINDOW · HOLD + ARROW TO FLIP' : 'BAIL WINDOW';
    setHudText(bailLabel, locked ? `LOCKED IN · LAUNCHING AT THE ${activeCourse.lipName.toUpperCase()}` : soon ? 'GET READY · BAIL ON ORANGE' : windowLabel);
    setHudText(bailPrompt, locked ? (G.bailQueued.perfect ? 'HOLD ON…' : 'TOO EARLY') : soon ? 'WAIT FOR IT' : 'BAIL NOW');
  }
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
  $('scan-detail').textContent = '';
  grade.uniforms.uImpactUV.value.set(0.5, 0.5);
  grade.uniforms.uSpeedLines.value = 0;
  Lighting.clearFlash();
  setXray(false);
  Feedback.reset();
  Aerial.reset();
  Crashdown.reset();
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
  Scars.reset(); cameraPulse.reset(); G.kickT = 0;
}

function startRun(rehearsal = false) {
  if(typeof Studio!=='undefined'&&Studio.active&&Studio.guard())return;
  if(typeof Party!=='undefined'&&Party.active&&Party.guard())return;
  if(Hall.startGuard())return;
  Retake.clear();
  AutoVideo.boundary(settings.quality);
  DoubleTake.reset(); Toast.clear();
  Rebound.hide(); Aftertouch.hide();
  LaneParty.advance();
  Circuit.onStart();
  if (Iron.active && isSafety()) { Iron.onStart(); if (activeCourse.id !== Iron.course()) chooseCourse(Iron.course(), true); }
  Replay.reset(); cancelInput(); quietBeds(); SFX.reset(); Trails.clear(); SafetyAir.reset();
  // a ride lent by a Career contract goes back once the run is not a Career run
  if (!Dispatch.active && !Hall.challenge && !Career.active && !Circuit.rentalRide && Vehicles.locked(Vehicles.current.id, Unlocks.stars(), isSafety())) chooseRide(Vehicles.current.id, false);
  runClock.reset(); smoothReady = false;
  const runSeed = balanceSeed ?? [rulesSeed, activeCourse.id, Vehicles.current.id, Daily.active?.date ?? 'open'].join(':');
  runRandom = seededRandom(runSeed + ':run');
  G.simT = 0;
  newRun(); G.airSlowCue = false; G.flightSeconds = 0;
  RUN.spotlight = Premiere.spotlight;
  Tutorial.onStart();
  CalledShot.start(seededRandom(runSeed + ':called'));
  Dressing.start();
  const dayNote = rehearsal === true ? null : Lighting.nextRun();
  Style.reset(); Aftertouch.reset(); Freestyle.reset();
  if (Circuit.overdrive) {
    RUN.overdrive=true;
    RUN.odKit=Circuit.overdriveKit;
    RUN.bossFx=Circuit.bossFx;
  }
  Wreck.arm(); Cascade.reset(); ChainReaction.arm();
  $('style-line').hidden=true;
  RUN.contractId = (typeof Studio!=='undefined'&&Studio.active)||(typeof Party!=='undefined'&&Party.active)||isSafety() || LaneParty.active || Circuit.active ? '' : Contracts.selected(activeCourse.id);
  placeCheckpointMarker(); SafetyMat.next(); TrialSkills.start();   // before the world is built: the Car Wash's foam cubes clear out of the mat
  if (!(Circuit.overdrive || Wreck.active) || Circuit.leg === 1) CrashKit.clearCarry();
  buildPhysics(); resetVisuals(); positionIdleRider(); Ghost.reset(); activeCourse.reset?.(); updateHudCourse();
  RV.head.g.scale.setScalar(Mutators.headScale());
  G.cut = null; G.fovKick = 0; G.react = null;
  G.reportPending = false; G.slowCool = 0;
  aimPips.visible = false;   // A restart from aim needs a fresh guide even before the first steering input.
  pendingRumble = null; nextRumble = 0;
  Object.assign(G, { seatNudged: false, landPhase: '', settleView: null, flightHint: false, groundT: 0, huckFrom: null, bailTicks: 0, bailOpenCue: false, parkT: 0, state: 'aim', aimYaw: 0, xrayCool: 0, charge: 0, charging: false, slowT: 0, slowScale: 1, timeScale: 1, hitStop: 0, xrayT: 0, xray: 0, flash: 0, shake: 0, cartIgnoreT: 0, lastClang: -1, stillT: 0, endT: 0, focusT: 0, shownScore: 0, painT: 0 });
  Object.assign(G.cam, { snap: true, manualView: null, userYaw: 0, userPitch: 0, zoom: 1 });
  showLayer('report', false); $('hud').classList.remove('hidden');
  $('settingsbtn').hidden = false; $('pop').classList.remove('show');
  Rescue.start();
  Object.assign(G, { braceTime: BRACE_LIMIT, braced: false, braking: false, furthestZ: activeCourse.start.z });
  $('scorelbl').textContent = DoubleTake.dedicated ? 'TAKE 1 · CRASH' : Hall.challenge && !Circuit.overdrive ? Hall.label() : Circuit.overdrive ? 'OVERDRIVE · '+Circuit.leg+' · '+Circuit.lives+' ♥' : LaneParty.active ? LaneParty.scoreLabel() : Circuit.care ? 'VITALS · '+Circuit.leg+'/5' : isSafety() ? 'RIDER CONDITION' : Wreck.active ? 'TAKE '+Circuit.leg+'/3' : Circuit.active ? 'STOP '+Circuit.leg+'/'+Circuit.length : 'POINTS';
  updateSafetyGear();
  updateSafetyDashboard();
  updateBailCue(); updateTouchControls();
  updateCamera(2);
  $('score').textContent = Circuit.care ? Circuit.hp+' HP' : isSafety() ? '100%' : '0';
  $('hud').classList.toggle('safety-hud', isSafety()); HUD.bodymap();
  $('combo').classList.remove('on'); $('combobar').classList.remove('on'); $('hype').classList.remove('on', 'max');
  canvas.focus({ preventScroll: true });
  if (RUN.demolition) $('scorelbl').textContent = 'CHAIN REACTION';
  if (dayNote) HUD.pop(dayNote.toUpperCase(), 'the sun is back up');
  Iron.hud();
  PressClub.aim();
  if (Dispatch.active) Dispatch.reset();
  else if (isSafety()) updateSafetyAim();
  else updateArcadeAim();
}
function chargePrompt() {
  if (G.charging) return 'Release to launch';
  if (coarsePointer.matches && !G.padSeen) return 'Hold to charge · Release to launch';
  return 'Hold '+safetyKey('Space','A','Charge')+' to charge';
}
function updateArcadeAim() {
  const objective = pinnedGoal && !Tutorial.active && !Circuit.active && !Career.active && !Daily.active
    ? '<strong>'+pinnedGoal.name+'</strong> · '+pinnedGoal.detail : '';
  const title = LaneParty.active ? LaneParty.hint() : Circuit.active ? '<span class="tour-objective">'+Circuit.goalText()+'</span>' : 'Aim the '+Vehicles.current.noun;
  const prompt = LaneParty.active || Circuit.active ? title+' · Release to launch' :
    '<span id="charge-prompt">'+chargePrompt()+'</span>';
  const aim = Crashdown.eligible()
    ? safetyKey('← →','Left stick','‹ ›') + ' aim · Bail on orange · Tap ' + safetyKey('Space','A','Slam') + ' in the air to drop'
    : G.padSeen ? 'Hold A to charge · Left stick to aim · Right stick to look · R3 to center' : Bindings.text('The meter swings while you hold &nbsp; · &nbsp; ← / → aim &nbsp; · &nbsp; Space or A');
  const guide = simpleArcade() ? (LaneParty.active || Circuit.active ? title : activeCourse.aimTip || 'Try 75% power · Release to roll') : '';
  HUD.hint(`${prompt}<div class="power-track"><div id="meter" aria-hidden="true"><i></i><b></b></div><span class="power-value" aria-hidden="true">0%</span></div><small class="key-hint">${(RUN.demolition ? 'Try 35% · Hit the striped beam or post to release the ball' : '') || objective || Wreck.tip() || guide || (activeCourse.trip ? activeCourse.tip+' · Try 75% and bail on orange' : activeCourse.aimTip || (activeCourse.id === 'barn' ? 'Try 75% power · Aim down the aisle · Bail on orange' : activeCourse.id === 'bowling' ? 'Hold ' + safetyKey('Space','A','Charge') + ' · Try 90% power · Aim just off center' : aim))}</small>`);
}

function launch() {
  Retake.remember();
  // A very short tap can release before the first aiming frame.
  warmWhenQuiet();
  Hall.launched(); PressClub.hide();
  if (Dispatch.active) Dispatch.push();
  const speed = (4.5 + G.charge * 9) * (Vehicles.current.speed ?? 1) * Mutators.launch() * (RUN.odKit ? DriveKit.speed(RUN.odKit) : 1) * (RUN.bossFx?.mod.speed ?? 1);
  cartBody.setLinvel({ x: Math.sin(G.aimYaw) * speed, y: 0, z: Math.cos(G.aimYaw) * speed }, true);
  G.state = 'rolling'; G.bailFocusActive = false; G.releaseT = 0; G.outfieldPop = 0; G.huckFrom = null; G.bailQueued = null; G.bailTicks = 0; G.bailOpenCue = false; G.approachAccel = 0; G.approachT = null; AU.whoosh(); setFace('happy'); aimArrow.visible = false; aimPips.visible = false;
  SFX.takeoff(G.charge);
  if (Dispatch.active) { Dispatch.fall(); Dispatch.guide(); }
  else if (isSafety()) { Rescue.launch(); updateSafetyRide(); }
  else showRollHint();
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
  const move = bail && Vehicles.signatureBail(huck || (queued ? queued.loaded : brakeInput()), sideBail);
  const kick = sideBail * (huck ? 3.7 : 2.8) * (RUN.odKit ? DriveKit.side(RUN.odKit) : 1) + (move?.kick || 0);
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
    // Keep the landing lane clear. One compact confirmation lives under
    // the score instead of a second floating label over the aiming spot.
    HUD.pop(RUN.sideBail ? 'SIDE HUCK' : 'PERFECT BAIL', '', true);
  }
  // the lift a perfect bail and a plain one add; the car wash kicker already throws the cart upward at its lip, so both add less
  const lift = Vehicles.current.huckLiftScale ?? 1;
  const huckLift = (activeCourse.huckLift ?? [5.2, 0.8]).map(n => n * lift), bailLift = (activeCourse.bailLift ?? [3.2, 0.8]).map(n => n * lift);
  // some rides add a forward somersault to the huck so the rider doesn't just float down still seated
  const style=bail&&Style.launch();
  const spin = (huck ? (Vehicles.current.huckSpin ?? 0) : 0)+(style?.pitch||0);
  const yawSpin = (huck ? (Vehicles.current.huckYaw ?? 0) : 0)+(style?.yaw||0)+(move?.yaw||0);
  const sx = Math.cos(G.aimYaw) * spin, sz = -Math.sin(G.aimYaw) * spin, pc = RB.pelvis.translation();
  for (const k of ORDER) {
    const b = RB[k], p = b.translation();
    const rx = p.x - cp.x, ry = p.y - cp.y, rz = p.z - cp.z;
    const v = { x: cv.x + cw.y * rz - cw.z * ry, y: cv.y + cw.z * rx - cw.x * rz, z: cv.z + cw.x * ry - cw.y * rx };
    v.x -= Math.cos(G.aimYaw) * kick;
    v.z += Math.sin(G.aimYaw) * kick;
    if (huck) { v.y += huckLift[0]; v.z += huckLift[1]; } else if (bail) { v.y += bailLift[0]; v.z += bailLift[1]; } else if (dockSpill) { v.y += 0.6; v.z += 1.9; } else if (kickerPop) { v.y += 1.6; v.z += 0.8; } else if (edgeThrow) { v.y += EDGE_LIFT; v.x *= edgeSqueeze; v.z *= edgeSqueeze; }
    if(style){v.y+=style.lift;v.z+=style.forward}
    if (move?.lift) v.y += move.lift;
    const w = { x: cw.x * 0.5, y: cw.y * 0.5, z: cw.z * 0.5 };
    if (spin) {
      const qx = p.x - pc.x, qy = p.y - pc.y, qz = p.z - pc.z;
      v.x += -sz * qy; v.y += sz * qx - sx * qz; v.z += sx * qy;
      w.x += sx; w.z += sz;
    }
    if (yawSpin) {   // the office chair also sends the rider round flat, about the vertical through the pelvis
      const qx = p.x - pc.x, qz = p.z - pc.z;
      v.x += yawSpin * qz; v.z -= yawSpin * qx; w.y += yawSpin;
    }
    b.setLinvel(v, true); b.setAngvel(w, true);
  }
  if (edgeThrow) {
    const yaw = G.aimYaw;
    cartBody.setLinvel({ x: cv.x * EDGE_CART_KEEP, y: cv.y - EDGE_CART_DROP, z: cv.z * EDGE_CART_KEEP }, true);
    cartBody.setAngvel({ x: cw.x + Math.cos(yaw) * EDGE_CART_TIP, y: cw.y, z: cw.z - Math.sin(yaw) * EDGE_CART_TIP }, true);
  }
  if(Circuit.care && RUN.sendCart){
    RUN.sent=true;
    cartBody.setLinvel({x:cv.x*1.5,y:cv.y-2.5,z:cv.z*1.5+4},true);
    cartBody.setAngvel({x:6,y:cw.y,z:cw.z},true);
  }
  if ((edgeThrow || kickerPop) && RUN) { RUN.thrownClear = true; HUD.pop("YOU'RE FLYING!", 'get your feet under you'); }
  if (Dispatch.active) $('pop').classList.remove('show');
  if (bail || RUN?.thrownClear) Outfits.bail();
  if (RUN?.thrownClear) { const hv = RB.head.linvel(); Outfits.knock(V3(hv.x, hv.y, hv.z)); }   // flung clear: the hat goes its own way
  // A somersault over the Wheelchair needs time for both feet to clear its frame.
  const clearTime = huck ? Vehicles.current.huckClearTime ?? 0.45 : 0.45;
  setRiderGroups(RIDER_NOCART); G.cartIgnoreT = RUN.sent ? 2.5 :
    (Circuit.care && Safety.stage(activeCourse.id)?.clearCart) || (kickerPop || edgeThrow ? 1.6 : dockSpill ? 0.92 : clearTime);
  G.state = 'ragdoll'; G.releaseT = 0; G.flightSeconds = 0; G.braking = false; RUN.lastContact = G.simT;
  // the throw: how far the pelvis travels over the ground before the first touchdown (the Code Blue contract)
  { const p = RB.pelvis.translation(); RUN.throwFrom = { x: p.x, z: p.z }; RUN.throwDist = 0; RUN.throwDone = false; }
  // the press that bails (or one already held when the rider flies off) carries straight into the flip/flail hold
  if (G.actionHeld && !isSafety()) G.wantsFlail = true;
  Aerial.begin(G.aimYaw);
  Crashdown.begin(bail);
  if (bail) Freestyle.bail(huck,sideBail);
  if (bail && RUN.odKit) DriveKit.bail(RUN.odKit,huck);
  // In Safety a throw starts a forward tumble, more of a turn for a harder launch: tip back (↓) to get your feet under you
  if (isSafety() && (edgeThrow || kickerPop || dockSpill)) Aerial.tumble(TUMBLE_TURN + TUMBLE_PER_CHARGE * G.charge);
  setFace('scared'); AU.whoosh(); SFX.fall(RUN.huck);
  G.landPhase = isSafety() && !flightStage() && Safety.reached(activeCourse.id, RUN, G.furthestZ) ? 'crossed' : 'move';
  if (!Dispatch.active) HUD.hint(isSafety() ? landHint(G.landPhase) : airHint());
  G.flightHint = !Dispatch.active; G.groundT = 0;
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
  const portrait = camera.aspect < 0.85, dist = portrait ? 4.2 : 2.6, lowPitch = portrait ? 0.3 : 0.16;
  const angles = [heading + 1.35, heading - 1.35].sort((a, b) => Math.cos(b - G.cam.yaw) - Math.cos(a - G.cam.yaw));
  // Two shoulder angles first, then a higher view over low walls.
  // A clear midpoint alone can leave the actual injury behind a rail.
  cameraObstacles(true);
  for (const pitch of [lowPitch, .58]) for (const yaw of angles) {
    const direction = { x: Math.cos(pitch) * Math.sin(yaw), y: Math.sin(pitch), z: Math.cos(pitch) * Math.cos(yaw) };
    if (!sightClear(target, direction, dist + .3, true)) continue;
    const eye=V3(target.x,target.y,target.z).addScaledVector(direction,dist);
    const line=eye.clone().sub(hit), reach=line.length();
    if (reach<.35) continue;
    line.divideScalar(reach);
    const from=V3(hit.x,hit.y,hit.z).addScaledVector(line,.18);
    if (!sightClear(from,line,reach-.18,true)) continue;
    G.cut = { part, t: dur + 0.12, yaw, pitch, dist, fov: portrait ? 44 : 34, fresh: true };
    return;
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
  const injuredArms = new Set(RUN.injuries.filter(i => i.tier >= 3 && /^(upperArm|forearm)/.test(i.part)).map(i => i.part.slice(-1)));
  const severity = Math.min(1, RUN.fractures / 4);
  const arms = injuredArms.size;
  const crawl = worst && worst.tier >= 4 && LEG_PARTS.has(worst.part) && arms < 2 && runRandom() < 0.7 && canCrawl();
  const kind = currentFace === 'ko' ? 'ko' : !worst || worst.tier < 2 ? 'daze' : crawl ? 'crawl' : 'clutch';
  const chest = RB.chest.translation(), axes = bodyAxes();
  // A mild landing on a flat patch leaves room for a tentative sit-up.
  // Keep an unconscious or pinned rider down, including on railings.
  const rise = kind === 'daze' && axes.front.y > .42 && chest.y - groundAt(chest.x,chest.z) < .45 && canCrawl();
  if(kind==='daze') setFace('relief');
  G.react = { kind, part: worst?.part ?? 'chest', t: 0, phase: runRandom() * 6, rise, injuredArms, severity };
}
const _ra = new THREE.Vector3(), _rb = new THREE.Vector3(), _rc = new THREE.Vector3();
function bodyAxes() {
  const r = RB.chest.rotation(); _q.set(r.x, r.y, r.z, r.w);
  return { up: _ra.set(0, 1, 0).applyQuaternion(_q), front: _rb.set(0, 0, 1).applyQuaternion(_q), left: _rc.set(1, 0, 0).applyQuaternion(_q) };
}
function canCrawl() {
  if (RUN.outfield === 'Man Overboard') return false;   // nothing to push against at sea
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
    if (R.rise && !settings.motion) {
      // One hand finds the floor, the shoulders lift and then settle.
      // Drive the existing joints with bounded forces, never teleport.
      const lift = Math.sin(Math.PI * clamp((R.t - .16) / 1.27, 0, 1));
      if (lift > 0) {
        const x = chest.x + left.x * .33, z = chest.z + left.z * .33;
        const floor = groundAt(x,z);
        if (Number.isFinite(floor) && Math.abs(chest.y - floor) < .56) {
          reachToward('forearmL', x, floor + .075, z, 32, k * lift);
          const raise = lift * k * PARTS.chest.mass;
          RB.chest.applyImpulse({ x: -up.x * 1.3 * raise, y: 12.5 * raise, z: -up.z * 1.3 * raise }, true);
          RB.chest.applyTorqueImpulse({ x: left.x * lift * k * 4, y: 0, z: left.z * lift * k * 4 }, true);
        }
      }
    }
    RB.head.applyTorqueImpulse({ x: up.x * Math.sin(R.t * 9) * 0.9 * k, y: up.y * Math.sin(R.t * 9) * 0.9 * k, z: up.z * Math.sin(R.t * 9) * 0.9 * k }, true);
    if (R.t > 0.9) reachToward('forearmR', chest.x + up.x * 0.5 + front.x * 0.35, chest.y + 0.65, chest.z + up.z * 0.5 + front.z * 0.35, 30, k);
    return;
  }
  // clutch and crawl both rock the body side to side about its length
  // A badly hurt rider initially recoils, then tires. Never pull with a broken arm.
  const effort = 1 - R.severity * .55 * clamp((R.t - .6) / 1.9, 0, 1);
  const roll = (R.kind === 'crawl' ? 1.2 : 3.2) * wave * k * (effort + R.severity * Math.exp(-R.t * 2));
  RB.chest.applyTorqueImpulse({ x: up.x * roll, y: up.y * roll, z: up.z * roll }, true);
  if (R.kind === 'clutch') {
    const t = RB[R.part].translation();
    const hurtArm = /^(upperArm|forearm)([LR])$/.exec(R.part);
    for (const hand of ['forearmL', 'forearmR']) {
      if (hand === R.part || R.injuredArms.has(hand.slice(-1)) || (hurtArm && hand.endsWith(hurtArm[2]))) continue;
      reachToward(hand, t.x + up.x * 0.06, t.y + 0.08, t.z + up.z * 0.06, 34, k * effort);
    }
    // Shield an injured leg while the other knee stays lower.
    if (LEG_PARTS.has(R.part)) {
      const side = R.part.slice(-1);
      const guard = Math.sin(Math.PI * clamp((R.t - .18) / 2.35, 0, 1));
      reachToward('thigh'+side, chest.x - up.x*.28, chest.y+.22, chest.z - up.z*.28, 17, k*guard);
    }
    // curl up: knees toward the chest
    if (LEG_PARTS.has(R.part) || R.part === 'pelvis' || R.part === 'chest') for (const shin of ['shinL', 'shinR']) {
      if (shin === R.part) continue;
      reachToward(shin, chest.x - up.x * 0.25 + front.x * 0.4, chest.y + 0.05, chest.z - up.z * 0.25 + front.z * 0.4, 14, k * 0.7);
    }
    return;
  }
  // crawl: hands take turns reaching past the head, and each pull drags the body a little that way
  const stroke = (R.t * (1.4 - R.severity * .24)) % 2, hand = stroke < 1 ? 'forearmL' : 'forearmR', s = stroke % 1;
  if (R.injuredArms.has(hand.slice(-1))) return;
  const side = hand === 'forearmL' ? 0.22 : -0.22;
  const hx = chest.x + up.x * 0.75 + left.x * side, hz = chest.z + up.z * 0.75 + left.z * side;
  if (s < 0.45) reachToward(hand, hx, groundAt(hx, hz) + 0.15, hz, 30, k * effort);
  else {
    const flat = Math.hypot(up.x, up.z) || 1, pull = 34 * k * effort;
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
  if(RUN.demolition)ChainReaction.contact(h1,h2,F);
  if(RUN.reaction)Wreck.contact(h1,h2,F);
  Destruction.hit(h1, h2, F);
  if (RUN.odKit?.baggage) DriveKit.contact(h1,h2,F);
  if (p1 || p2) {
    const part = p1 || p2, other = p1 ? h2 : h1;
    if (G.riderAttached) return;
    RUN.lastContact = G.simT;
    // A brush high above the mat should not end the flight.
    if (RUN.rescue && SafetyMat.current) {
      const hitAt = RB[part].translation();
      if (hitAt.y - groundAt(hitAt.x,hitAt.z) < .6) Aerial.contact();
    } else Aerial.contact();
    // Severity = how fast this part was actually closing on the surface (approach speed along the contact
    // normal), capped by the force-based estimate. Raw force alone spikes when a limb is squashed between
    // the body and the ground, which used to turn gentle tumbles into compound fractures.
    const dvF = F * G.h / PARTS[part].mass;
    const n = e.maxForceDirection(), pv = prevVel[part] || _v.set(0, 0, 0);
    if (!cartHandles.has(other)) CalledShot.contact(part, surfByHandle.get(other), p1 ? -n.y : n.y, F);
    let ox = 0, oy = 0, oz = 0; const ob = world.getCollider(other)?.parent();
    if (ob && ob.isDynamic()) { const ov = ob.linvel(); ox = ov.x; oy = ov.y; oz = ov.z; }
    const approach = Math.abs((pv.x - ox) * n.x + (pv.y - oy) * n.y + (pv.z - oz) * n.z);
    const dv = Math.min(dvF, approach * 1.1 + 0.4, 22);
    if(cartHandles.has(other)&&dv>=2&&RUN.releaseCause==="bail")RUN.cartContact=true;
    const cur = pending.get(part);
    if (!cur || dv > cur.dv) {
      // Rapier lends the event only for this callback. Keep the surface
      // direction for a glancing landing, even when there is no rebound.
      const contact = { dv, other, surf: surfByHandle.get(other) || SURF.ground };
      if (dv >= 2) {
        const into = p1 ? 1 : -1;
        contact.into = V3(n.x*into, n.y*into, n.z*into);
      }
      // Extra spring is reserved for hard, fixed scenery.
      if (dv > 8 && (!ob || ob.isFixed()) && !isSafety() && !Mutators.bounce()) {
        const sign = p1 ? -1 : 1;
        contact.normal = { x: sign * n.x, y: sign * n.y, z: sign * n.z };
      }
      pending.set(part, contact);
    }
    return;
  }
  if (cartHandles.has(h1) || cartHandles.has(h2)) {
    const hitSurf = surfByHandle.get(cartHandles.has(h1) ? h2 : h1);
    if (G.state === 'rolling' && F > 2200 * (hitSurf?.jolt ?? 1) && !(hitSurf?.chute && onLaunchChute())) releaseRider(false, 'impact:' + (hitSurf?.name ?? '?') + ':' + Math.round(F));
    if (F > 2500 && G.simT - G.lastClang > 0.09) {
      G.lastClang = G.simT; AU.clang(Math.min(10, F / 900));
      if (F > 5200) SFX.cartCrash(F / 900);
      const t = cartBody.translation();
      if (hitSurf) activeCourse.onHit?.(hitSurf, F / 900, V3(t.x, t.y + 0.6, t.z));
      if (hitSurf && F > 4100) Cascade.impact(hitSurf, Math.min(19, F / 900), t);
      if (hitSurf && F > 5200) {
        CrashKit.clang(F / 900);
        if (!G.riderAttached && Circuit.has('cartage')) RUN.cartHits = Math.min(4, (RUN.cartHits || 0) + 1);
      }
    }
  }
}
function onImpact(part, dv, surf, into) {
  DoubleTake.impact(part, dv, surf);
  if (isSafety()) surf = SafetyMat.surface(RB[part].translation(), surf);
  Style.contact(dv); Aftertouch.impact(dv, surf);
  RUN.lastHit[part] = G.simT;
  if (Circuit.terminal) Circuit.impact(dv);
  const v = dv * surf.hard * Mutators.hit();
  (RUN.dbg || (RUN.dbg = [])).push(+v.toFixed(1));
  const t = RB[part].translation(), pos = V3(t.x, t.y, t.z);
  const pv = prevVel[part] || V3(0, -1, 0);
  const dir = pv.lengthSq() > 0.01 ? pv.clone().normalize() : V3(0, -1, 0);
  const P = PARTS[part], rad = P.col.r || 0.1;
  const cpt = pos.clone().addScaledVector(dir, rad);
  RUN.surfaces.add(surf.name);
  if (surf.outfield && RUN.outfield === undefined && !isSafety()) { RUN.outfield = surf.water ? 'Man Overboard' : 'Out of the Park'; G.outfieldPop = 0.7; }
  RUN.hits[surf.name] = (RUN.hits[surf.name] || 0) + 1;
  activeCourse.onHit?.(surf, v, cpt);
  Dressing.hit(surf, v, cpt); Cascade.impact(surf, dv, cpt);
  activeCourse.riderHit?.(surf,dv,cpt);
  Themes.hit(v);
  if (!RUN.firstHit && v > 3) RUN.firstHit = part;
  if (!settings.motion && surf.dust && v > 2.7 && v < 3.4) spawnDust(cpt, 3, v, surf.grass ? 0x9ab878 : 0xdccfb8);
  cameraPulse.push(dir, v, surf.grass || surf.water || surf.hard < .6);
  G.shake = Math.min(1.05, Math.max(G.shake + v * .009, v * .046));
  if (v >= 3.4) addDecal(part, cpt, dir, clamp(0.05 + v * 0.008, 0.06, 0.13));
  const cr = RB.chest.rotation(); _q.set(cr.x, cr.y, cr.z, cr.w).invert();
  const side = dir.clone().applyQuaternion(_q).x > 0 ? 'L' : 'R';
  const protectedSpeed = isSafety() ? v * SafetyAir.braceFactor(v, cpt, part) * Gear.mitigation(part) * Rescue.guard(v,cpt) * (Circuit.care?Risk.mitigation(part,v):1) : v;
  const tier = injure(part, protectedSpeed, side);
  // A concussion on the same hit adds a second diagnosis. Keep the bone.
  const fracture = tier >= 3 ? RUN.injuries.at(-1) : null;
  // Slide along a wall without pitching headfirst along the entire velocity.
  const landing = into?.lengthSq() > .5 ? into.normalize() : dir;
  RiderMotion.impact(landing, v);
  if (surf.water || surf.brush) CrashKit.soak(part);
  if (surf.outfield && surf.water && v > 1.5 && !settings.motion) { spawnDust(cpt, 6, v, 0xe4f6ff); spawnRing(cpt, 1.1, 0xe4f6ff); }
  CrashKit.impact(part, v, surf, cpt, dir, tier);
  if (tier >= 3) { const hv = RB.head.linvel(); Outfits.knock(V3(hv.x, hv.y, hv.z)); }   // a broken bone knocks the hat clean off
  if (isSafety() && RUN.hitLog && RUN.hitLog.length < 40) RUN.hitLog.push([+G.simT.toFixed(2), part, +v.toFixed(1), +protectedSpeed.toFixed(1), tier]);
  if (partType(part) === 'head' && protectedSpeed >= 5) concuss(protectedSpeed);
  const impactTier = Math.max(tier, part === 'head' && protectedSpeed >= 5 && RUN.concussion ? RUN.concussion + 2 : 0);
  const hitEffect = Feedback.impact(pos.clone().addScaledVector(landing,rad), landing, surf, v, G.simT, G.braced, impactTier, part);
  Replay.impact(v, surf, impactTier, hitEffect); Ghost.impact(v);
  if (tier >= 2 && currentFace !== 'ko') { setFace('pain'); G.painT = 1.3; }
  SFX.land(v);
  SFX.bodyHit(v, surf.name, tier >= 3);
  if (v > 2.5 && tier < 4) queueImpactRumble((v - 3) / 12 + (tier >= 3 ? 0.3 : 0), v / 10, 50 + Math.min(v, 15) * 10);
  if (tier >= 4) {
    const last = fracture;
    const mode = settings.motion && settings.fractureView === 'cinematic' ? 'standard' : settings.fractureView;
    const shot = fractureShot(RUN, mode, last, v, G.xrayCool, G.xrayT);
    const xray = shot?.count === 1;
    if (xray) {
      slowmo(0.18, shot.length, true, part); G.xrayCool = 1.7;
      if (shot.cut) crashCut(part, shot.length);
    } else if (shot) {
      if (shot.extra) {
        G.slowT += shot.extra; G.focusT += shot.extra; G.xrayT += shot.extra;
        G.slowCool += shot.extra; G.xrayCool += shot.extra;
      }
      G.focus = shot.part;
      if (G.cut?.t > 0) {
        G.cut.t += shot.extra;
        G.cut.part = shot.part;
        // Pull back enough to see both the first break and the next one.
        G.cut.dist = Math.max(G.cut.dist, camera.aspect < .85 ? 4.8 : 3.2);
      } else if (shot.cut && shot.extra) crashCut(shot.part, G.xrayT);
    } else { G.hitStop = Math.max(G.hitStop, 0.055); G.flash = 0.12; G.fovKick = 4; }
    if (shot) {
      if (shot.extended && (xray || shot.extra) && settings.volume) SFX.ooh(.46, .18);
      const title = shot.length === 1.5 ? 'CATASTROPHIC' : shot.tier === 5 ? 'COMPOUND' : 'DISPLACED';
      $('scan-detail').textContent = mode === 'cinematic'
        ? title + (shot.count > 1 ? ' · ' + shot.count + ' BREAKS' : ' · ' + last.label.toUpperCase()) : '';
    }
    queueImpactRumble(1, 0.9, xray ? 220 : 130);
    AU.crack(v); AU.comboChime(RUN.chain); if (tier >= 5) AU.compoundDrop(v); SFX.fracture(part, v, true, xray); Crowd.hype(xray ? 0.12 : 0.07);
    spawnText(cpt, pick(['CRACK!', 'SNAP!', 'KRAK!', 'CRUNCH!']), last ? last.label : '', '#ff5a5a', xray, xray ? part : null);
    // the x-ray close-up sits right on the contact, so its ring stays small and warm rather than a pale disc over the film
    spawnRing(cpt, xray ? 0.42 : 0.9, xray ? 0xff7a50 : 0xffe6a0);
    if (xray) {
      // brutal but readable: a blink at the contact, a puff off the surface, a jolt along the hit, and a crack left behind
      spawnFlash(cpt, 0.55);
      Replay.flash(cpt, tier >= 5 ? 0xff3b2f : 0xffaa44, tier >= 5 ? 3.2 : 2.2, 0.28);
      const proj = cpt.clone().project(camera);
      if (proj.z < 1) grade.uniforms.uImpactUV.value.set(clamp(proj.x * 0.5 + 0.5, 0.12, 0.88), clamp(proj.y * 0.5 + 0.5, 0.12, 0.88));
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

// At high speed the cart skips the concave section of a continuous chute.
// Check against world up while it crosses the dip. Measuring against the
// rising kicker below it would register a fall, then a tip, before the jump.
function onLaunchChute() {
  if (!activeCourse.launchChute) return false;
  const p = cartBody.translation();
  if (p.z >= activeCourse.lip || Math.abs(p.x) > activeCourse.huckWidth / 2 || cartBody.linvel().z <= 0) return false;
  const q = cartBody.rotation();
  // A wheelie on the upslope is normal. A side roll or inversion is not.
  const up = 1 - 2 * (q.x*q.x + q.z*q.z);
  const side = 2 * (q.x*q.y - q.w*q.z);
  return up > .38 && Math.abs(side) < .52;
}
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
  Retake.tick(simDt);
  const n = Math.max(1, Math.ceil(simDt / (1 / 120) - 1e-6)), h = simDt / n;
  world.timestep = h; G.h = h;
  for (let i = 0; i < n; i++) {
    updateBrace(h);
    if (!Dispatch.active || Dispatch.braking()) updateBrake(h);
    if (!G.riderAttached) {
      const tone=G.braced ? 10 : currentFace === 'ko' ? 1.2 : 2.6;
      // Once scoring has stopped, absorb residual joint spin as the
      // rider comes to rest. Don't bias launches or airborne tricks.
      applyJointLimits(h, G.state==='settle' ? Math.max(5.2,tone) : tone);
    }
    for (const k of ORDER) { const v = RB[k].linvel(); (prevVel[k] || (prevVel[k] = V3())).set(v.x, v.y, v.z); }
    const st = Dispatch.active ? Dispatch.steer() : steerInput();
    // a locked-in bail stops steering: the arrows held now are for the flip that follows
    if (st && G.state === 'rolling' && G.riderAttached && !G.bailQueued && cartOnGround()) {
      const ride = Vehicles.current, a = 4.2 * ride.steer * cartBody.mass() * h * st;
      cartBody.applyImpulse({ x: -Math.cos(G.aimYaw) * a, y: 0, z: Math.sin(G.aimYaw) * a }, true);
      if (ride.yaw) cartBody.applyTorqueImpulse({ x: 0, y: -ride.yaw * h * st, z: 0 }, true);
    }
    Vehicles.step(h);
    Vehicles.signatureStep(h);
    Gimmicks.step();
    if (activeCourse.rideRamps && G.state === 'rolling' && G.riderAttached && !st) alignOnRamp(h);
    activeCourse.step?.(h);
    rememberFlightDirection();
    Aerial.step(h, st, Dispatch.active ? 0 : foreAftInput(), G.wantsFlail && !isSafety(), G.wantsFlail || G.braced || (isSafety() && G.wantsBrace));
    if(RUN.style||Circuit.care||flightInput.pose)Style.step(h);
    if (RUN.style) Aftertouch.step(h);
    if (RUN.freestyle) Freestyle.step(h);
    if (RUN.odKit) DriveKit.step(RUN.odKit,h);
    if (RUN.throwFrom && !RUN.throwDone && G.state === 'ragdoll') {
      const p = RB.pelvis.translation();
      RUN.throwDist = Math.max(RUN.throwDist, Math.hypot(p.x - RUN.throwFrom.x, p.z - RUN.throwFrom.z));
      if (!Aerial.airborne() && G.releaseT > 0.15) RUN.throwDone = true;
    }
    Iron.applyWind(h); Drill.applyWind(h);
    if (RUN.bossFx && !G.riderAttached && G.state === 'ragdoll') {
      const bf = RUN.bossFx.mod;
      if (bf?.wind) for (const k of ORDER) RB[k].applyImpulse({ x: bf.wind * RB[k].mass() * h, y: 0, z: 0 }, true);
      if (bf?.grav) for (const k of ORDER) RB[k].applyImpulse({ x: 0, y: -9.81 * (bf.grav - 1) * RB[k].mass() * h, z: 0 }, true);
    }
    Destruction.beforeStep();
    if(RUN.demolition)ChainReaction.beforeStep();
    enterOutfield(world, RB.chest, cartBody);
    world.step(eq);
    G.simT += h;
    if (G.state !== 'settle') SafetyAir.step(h);
    if (isSafety()) SafetyMat.step(h);
    if (RUN.skillTrial) TrialSkills.step(h);
    if (!G.riderAttached) for (const k of ORDER) { // safety net: a solver hiccup must never fling the body across the map
      const v = RB[k].linvel(), sp = Math.hypot(v.x, v.y, v.z);
      if (sp > 28) { const f = 28 / sp; RB[k].setLinvel({ x: v.x * f, y: v.y * f, z: v.z * f }, true); }
    }
    pending.clear();
    eq.drainContactForceEvents(handleForce);
    Destruction.flush();
    CalledShot.step(h);  // open the multiplier before scoring this contact batch
    for (const [part, p] of pending) {
      if (p.dv < 2 || G.simT - (RUN.lastHit[part] ?? -1) <= .12) continue;
      onImpact(part, p.dv, p.surf, p.into);
      const n = p.normal;
      if (n) {
        const body = RB[part], velocity = body.linvel(), mass = PARTS[part].mass;
        const out = velocity.x*n.x + velocity.y*n.y + velocity.z*n.z;
        const impulse = mass * reboundSpeed(-prevVel[part].dot(n), out, mass, p.surf.hard);
        if (impulse > 0) body.applyImpulse({ x: n.x*impulse, y: n.y*impulse, z: n.z*impulse }, true);
      }
    }
    if(RUN.demolition)ChainReaction.step();
    Cascade.step();
    if(RUN.reaction)Wreck.step();
    Tricks.step(h);
    if (pending.size) Crashdown.contact(pending);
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
        if ((uy < tipLimit || dropping) && !onLaunchChute()) releaseRider(false, uy < tipLimit ? 'tipped:' + uy.toFixed(2) : 'falling');
      }
    }
    if (isSafety() && (G.state === 'rolling' || G.state === 'ragdoll')) {
      const chest = RB.chest.translation();
      const stage = Safety.stage(activeCourse.id);
      const inLane = Math.abs(chest.x - (stage.x ?? 0)) <= stage.width / 2;
      if (chest.z >= stage.checkpoint && inLane && (!G.riderAttached || activeCourse.rideRamps)) Rescue.cross(chest.x);
      if (chest.z >= stage.checkpoint && !inLane) RUN.outsideLine = true;
      if (chest.z < stage.checkpoint || (inLane && (!G.riderAttached || activeCourse.rideRamps))) {
        G.furthestZ = Math.max(G.furthestZ, chest.z);
      }
    }
    if (RUN.dispatch) Dispatch.step(h);
    if (G.cartIgnoreT > 0 && (G.cartIgnoreT -= h) <= 0) setRiderGroups(RIDER_FULL);
    if (!G.riderAttached && G.state === 'ragdoll' && !Retake.practice) DoubleTake.capture();
  }
}

// ---------- visuals sync & effects ----------
function syncBodies(resetWheels = false, dt = 0) {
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
  if (resetWheels) RiderMotion.reset();
  else RiderMotion.update(dt, simClock);
  MeshyRider.sync();
}
// another course's cached set, left out of a warm-up until that course is chosen
const otherCourse = o => o.parent === scene &&
  ((Object.hasOwn(COURSES, o.name) && o !== courseGroup) || (o.userData.chainRig && !o.visible));
// the X-ray look is warmed too; the warm-up leaves the cart as it found it
Warm.look(on => { const cart = cartGroup.visible; setXray(on); cartGroup.visible = cart; });
// what is new (a course, a model that finished loading) is warmed a little at a time on quiet screens, never mid-run
function warmWhenQuiet() {
  if (Warm.pending && !Replay.active && ['title', 'aim', 'report'].includes(G.state)) Warm.run(otherCourse, 8);
}
function setXray(on) {
  if (on === G.xrayOn) return; G.xrayOn = on;
  for (const k of ORDER) for (const m of RV[k].flesh) { m.material = on ? (m.userData.shell ? xrayMat : hiddenMat) : m.userData.mat; if (m.userData.cs === undefined) m.userData.cs = m.castShadow; m.castShadow = on ? false : m.userData.cs; }
  for (const list of Object.values(boneMeshes)) for (const m of list) m.visible = on && (!m.userData.breakMark || m.userData.showMark);
  for (const o of outlines) o.visible = !on;
  Look.setOutlines(!on); Look.xray = on;
  MeshyRider.setXray(on);
  updateSafetyGear(on);
  Outfits.setXray(on);
  cartGroup.visible = true;
}
function updateFX(dt, sdt, t) {
  for (const d of FX.dust) if (d.life > 0) {
    d.life -= dt; d.v.multiplyScalar(Math.exp(-2.2 * dt)); d.v.y += 0.15 * dt;
    d.s.position.addScaledVector(d.v, sdt / Math.max(dt, 1e-4) * dt);
    const a = d.life / d.max, sz = d.size * (1 + (1 - a) * 2.4);
    // a puff drifting up against the lens would fill the screen with a pale blur, so it thins out close to the camera
    const nearLens = clamp((d.s.position.distanceTo(camera.position) - sz * 0.5 - 0.4) / 1.4, 0, 1);
    d.s.scale.set(sz, sz, sz); d.s.material.rotation += (d.rot || 0) * dt; d.s.material.opacity = Math.min(1, a * 2.2) * Math.min(1, (1 - a) * 8 + 0.2) * 0.7 * nearLens;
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
    // and nudged in from the edges so the whole starburst stays on screen
    if (T.follow) { const b = RB[T.follow].translation(); T.s.position.set(b.x, b.y + 0.24 + T.lift + age * 0.06, b.z); }
    else T.s.position.addScaledVector(T.v, dt * 0.6);
    // Use depth along the view so a word keeps its size at the edge of a wide screen.
    const depth = -_textView.copy(T.s.position).applyMatrix4(camera.matrixWorldInverse).z;
    const sc = Math.max(0, depth) * 0.075 * pop * clamp(camera.aspect * 1.15, 0.55, 1);
    T.s.scale.set(sc * 2, sc, 1); T.s.material.opacity = Math.min(1, T.life * 2.5);
    if (depth >= camera.near && depth < camera.far) {
      _textNdc.copy(_textView).applyMatrix4(camera.projectionMatrix);
      // Rotating a wide sprite pushes its corners farther above and below its centre.
      const cos = Math.abs(Math.cos(T.s.material.rotation)), sin = Math.abs(Math.sin(T.s.material.rotation));
      const half = (cos + .5 * sin) * sc / depth * camera.projectionMatrix.elements[0];
      const halfY = (.5 * cos + sin) * sc / depth * camera.projectionMatrix.elements[5];
      const edge = Math.max(0, .97 - half), edgeY = Math.max(0, .97 - halfY);
      const ox = _textNdc.x, oy = _textNdc.y;
      // Nudge a word back from the edge, but do not drag one in from a place the camera has cut away from:
      // old words used to pile up in the corner over the score.
      if (!T.follow && Math.max(Math.abs(ox), Math.abs(oy)) > 1.25) { T.s.material.opacity = 0; T.s.visible = T.life > 0; continue; }
      _textNdc.x = clamp(ox, -edge, edge);
      _textNdc.y = clamp(oy, -edgeY, edgeY);
      // On portrait phones the air card spans most of the screen. Let free words
      // rise past its top edge instead of vanishing behind the keys.
      const card = !T.follow && camera.aspect < 1 && Aerial.cardBounds;
      if (card) {
        const top = 1 - 2 * card.top / innerHeight + halfY + .01;
        const bottom = 1 - 2 * card.bottom / innerHeight - halfY;
        if (_textNdc.y > bottom && _textNdc.y < top && _textNdc.x + half > 2 * card.left / innerWidth - 1 &&
            _textNdc.x - half < 2 * card.right / innerWidth - 1) _textNdc.y = Math.min(edgeY, top);
      }
      // Free comic words can clear the diagnosis cards. Keep the X-ray
      // label anchored to its bone. Choose the nearest clear edge.
      if (!T.follow && feedBounds?.height && $('feed').childElementCount) {
        const left = 2 * feedBounds.left / innerWidth - 1 - half - .025;
        const below = 1 - 2 * feedBounds.bottom / innerHeight - halfY - .025;
        const above = 1 - 2 * feedBounds.top / innerHeight + halfY;
        if (_textNdc.x > left && _textNdc.y > below && _textNdc.y < above) {
          if (_textNdc.y - below < _textNdc.x - left && below >= -edgeY) _textNdc.y = below;
          else _textNdc.x = Math.max(-edge, left);
        }
      }
      if (_textNdc.x !== ox || _textNdc.y !== oy) T.s.position.copy(_textNdc.unproject(camera));
    }
    if (T.life <= 0) T.s.visible = false;
  }
  if (G.popPlace && ++G.popPlace > 2) {
    // The big banner sits high by default. If that band would cover more of the rider (or the label riding on a
    // broken bone in the x-ray) than a band low on the screen, this banner drops low instead. Decided on its second
    // frame, after the impact camera has cut in and while the banner is still fading in, so it never visibly jumps.
    G.popPlace = 0;
    const pop = $('pop'), narrow = innerWidth <= 620;
    const halfW = pop.offsetWidth / innerWidth + 0.04, halfH = pop.offsetHeight / innerHeight + 0.05;
    const bands = [1 - 2 * (narrow ? 0.37 : 0.26), 1 - 2 * (narrow ? 0.63 : 0.68)], cover = [0, 0];
    const count = (p, w) => {
      _textNdc.copy(p).project(camera); if (_textNdc.z >= 1 || Math.abs(_textNdc.x) > halfW) return;
      bands.forEach((y, i) => { if (Math.abs(_textNdc.y - y) < halfH) cover[i] += w; });
    };
    for (const k of ORDER) { const t = RB[k].translation(); count(_v.set(t.x, t.y, t.z), 1); }
    for (const T of FX.texts) if (T.life > 0.3 && T.follow) count(T.s.position, 4);
    pop.classList.toggle('low', cover[1] < cover[0]);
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
  flagTime.value = t;
  flagWave.value = settings.motion ? 0 : 1;
  if (RUN && RUN.concussion > 0 && G.state !== 'aim' && G.state !== 'title') {
    FX.stars.visible = true; const ht = RB.head.translation(); FX.stars.position.set(ht.x, ht.y + 0.24, ht.z);
    FX.stars.children.forEach((s, i) => { const a = t * 3 + i / 5 * Math.PI * 2; s.position.set(Math.cos(a) * 0.17, Math.sin(t * 6 + i) * 0.02, Math.sin(a) * 0.17); s.rotation.set(0, -a, t * 4); });
  }
  // bones glow during x-ray; broken ones pulse red
  const glow = G.xray * 3.4, hotGlow = G.xray * (8 + 2 * Math.sin(t * 10));
  for (const mat of Object.values(boneMats)) mat.emissiveIntensity = mat.userData.broken ? hotGlow : glow;
  if (G.xrayOn) for (const list of Object.values(boneMeshes)) for (const m of list) {
    m.renderOrder = 10 + (m.material.userData.broken || 0);
    if (m.userData.ownMat) m.material.emissiveIntensity = hotGlow;
  }
}

// ---------- end of run + ER report ----------
function boneColor(key) {
  if (key.startsWith('ribs-')) { const [, side, n] = key.split('-'); return RUN.ribs[side].has(+n) ? TIER[4].color : null; }
  const t = RUN.bones[key]; return t >= 2 ? TIER[Math.min(5, t)].color : null;
}
// color(key) gives a bone's colour or null for the plain one; the report shows this run, the Medical File its heatmap
function skeletonSVG(color = boneColor, glowId = 'glow') {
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
    const c = color(e.k), s = e.s.replace(/^<(\w+)/, `<$1 data-bone="${e.k}"`);
    if (e.joint) return c ? s.replace('FILL', `fill="${c}" opacity=".95"`) : '';
    const col = c || '#cfe6ff';
    return s.replace('STROKE', `stroke="${col}"` + (c ? ` filter="url(#${glowId})"` : ' opacity=".8"')).replace('FILL', `fill="${c || 'rgba(207,230,255,.25)'}"`);
  }).join('');
  return `<svg viewBox="0 0 200 440" width="100%"><defs><filter id="${glowId}"><feGaussianBlur stdDeviation="2.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
  <text x="16" y="20" fill="#7fb6e6" font-size="11" font-weight="800" font-family="Inter">R</text><text x="176" y="20" fill="#7fb6e6" font-size="11" font-weight="800" font-family="Inter">L</text>${body}</svg>`;
}
function safetyCondition(burden = Safety.burden(RUN)) { return Math.max(0, 100 - burden * 4); }
// the Medical File: one record per finished run (never the tutorial), and a report line for each achievement it earns
function recordRun(score, bill) {
  if (Tutorial.active || !RUN?.admitted) return '';
  const { earned } = Stats.record({
    runId: RUN.admitted.getTime() + ':' + activeCourse.id, mode: isSafety() ? 'safety' : 'arcade', course: activeCourse.id, ride: Vehicles.current.id,
    score, bill, fractures: RUN.fractures, bones: RUN.injuries.filter(i => i.tier >= 3).map(i => i.key), maxAir: RUN.maxAir, combo: RUN.peakCombo || 1,
    calledLong: Boolean(RUN.called?.hit && RUN.called?.long), fullHouse: Boolean(RUN.dress?.full),
  });
  if (isSafety() && !matchMedia('(max-width: 560px)').matches) Toast.achievements(earned, 900);   // a phone has no room for the pop-up over the report; the rank card says it
  return achievementsHTML(earned);
}
// a free Wardrobe item (price null) can be worn straight from the report line
function achievementsHTML(earned) {
  return earned.map(a => {
    const item = a.unlocks ? Wardrobe.ITEMS[a.unlocks] : null;
    return `<p class="achievement-note"><strong>Achievement</strong> · ${a.name}${item ? ` · unlocks ${item.name}` : ''}${item && item.price === null ? ` <button type="button" class="quiet report-wear" data-wear="${a.unlocks}">Wear it</button>` : ''}</p>`;
  }).join('');
}
// the report's rank card carries the run's achievements, so they read as one block
const withAchievements = (card, notes) => notes ? card.replace(/<\/section>\s*$/, `${notes}</section>`) : card;
// Wear it (the pop-up, the report line, the Medical File): put the item on, then show it in the Wardrobe
function wearUnlock(id) {
  const item = Wardrobe.ITEMS[id];
  if (!item || !Wardrobe.owned(id)) return;
  if (Wardrobe.saved()[item.slot] !== id) Wardrobe.wear(id, item.slot);
  for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
  const onTitle = G.state === 'title';
  Gear.open(() => { if (onTitle) updateCoursePicker(); updateSafetyGear(); sceneDirty = true; }, 'wardrobe');
}
// achievements an older save already proves, shown once the title has arrived
function titleAchievements(delay = 700) {
  const earned = Stats.sync();
  if (earned.length) Toast.achievements(earned, delay);
}
// Wear it on any report line (Arcade, Safety, Career): one listener for the life of the page
$('report').addEventListener('click', event => { const wear = event.target.closest('[data-wear]'); if (wear) wearUnlock(wear.dataset.wear); });
function showSafetyReport() {
  if(Circuit.care)return Circuit.finishCare();
  const result = Safety.finish(activeCourse.id, RUN, G.furthestZ);
  const stage = Safety.stage(activeCourse.id);
  const progress = clamp((G.furthestZ - activeCourse.start.z) / (stage.checkpoint - activeCourse.start.z), 0, 1);
  const skills = SafetyAir.skills(result);
  const skillCredits = Gear.grant(skills.reduce((sum, s) => sum + s[2], 0));
  const iron = Iron.finish(result);
  const condition = safetyCondition();
  const drill = drillOn() ? Drill.finish(result, condition) : { html: '', credits: 0 };
  const earned = Gear.reward(result, progress) + skillCredits + (iron?.credits ?? 0) + drill.credits + (result.skillCredits ?? 0);
  if (drill.unlock) applySettings();   // the new rider shows up in Settings at once
  const career = Career.finish({ safety: true, result, condition, run: RUN });
  const next = Career.active || drillOn() ? null : Safety.nextCourse(activeCourse.id);
  const landingHTML = `<section class="safety-trial landing-card"><h3>${flightStage() ? 'Your landing' : 'Rider protection'}${skillCredits ? ` · +${skillCredits} credits` : ''}</h3>
    <ul class="landing-grades">${SafetyAir.grades().map(([name, value, tone]) => `<li data-tone="${tone}"><span>${name}</span><b>${value}</b></li>`).join('')}</ul>
    ${skills.length ? `<p class="landing-skills">${skills.map(([name, credits]) => `<span>${name} <em>+${credits}</em></span>`).join('')}</p>` : ''}</section>`;
  const rank = Rank.award([...Rank.safetyParts(result, condition, RUN.safe?.judges, skillCredits), ...Rank.careerParts(career)]);
  const achieved = recordRun(0, RUN.bill);
  Replay.finish(result.passed ? condition + 1 : 0);
  const ghostSaved = Ghost.finish(result.passed ? condition + 1 : 0);
  const injuries = [...RUN.injuries].sort((a, b) => b.tier - a.tier);
  const rows = injuries.map(injury => `<div class="row"><div class="dot" style="background:${TIER[injury.tier].color}"></div><div><span>${injury.label}</span><small>${injury.detail}</small></div></div>`).join('');
  const s = RUN.safe || {};
  const tip = !result.passed || !flightStage() ? '' :
    s.brace === 'early' ? 'You braced too early. Wait for the ring to turn green.' :
    s.target?.grade === 'miss' ? 'Use ← → in the air to line up over the mat.' :
    s.pose === 'headDown' || s.pose === 'front' ? `You landed ${s.pose === 'headDown' ? 'head first' : 'on your front'}. Hold ↓ in the air to tip back onto your feet.` :
    '';
  $('report').innerHTML = `<div class="board"><div class="clip"></div><div class="paper" tabindex="-1">
    <header><div><div class="sub">${activeCourse.name} · ${Gear.kitName()} kit</div><h2>SAFETY TRIAL RESULTS</h2></div></header>
    <div class="totals"><div><div class="lbl">RIDER CONDITION</div><div class="big">${condition}%</div></div>
    <div><div class="lbl">CREDITS EARNED</div><div class="big">${earned}</div></div>
    <div><div class="lbl">GEAR WALLET</div><div class="big"><span data-gear-balance>${Gear.balance()}</span></div></div>
    <div class="report-actions">
      ${iron && !iron.over ? `<button class="btn nextstage" id="ironnext" data-pad-default>${iron.cleared ? 'Next stage' : 'Go again'}</button>` :
        iron ? '<button class="btn nextstage" id="ironagain" data-pad-default>New gauntlet</button>' :
        next && result.passed ? '<button class="btn nextstage" id="nextstage">Next trial</button>' : ''}
      ${RUN.rescue && SafetyMat.current ? '<button class="quiet" id="same-mat">Retry same mat</button>' : ''}
      ${Replay.reportButtons()}
      ${iron?.over ? '' : `<button class="quiet" id="againbtn">${Iron.active ? 'Restart gauntlet' : RUN.rescue && SafetyMat.current ? 'New mat (R)' : 'Retry (R)'}</button>`}
      <button class="quiet" id="reportgear">Gear Shop</button>
      <button class="quiet" id="coursesbtn">Courses</button>
    </div></div>
    ${career?.html ?? ''}
    ${Iron.reportHTML(iron)}
    ${drill.html}
    ${result.objectivesHTML}
    ${landingHTML}
    ${withAchievements(rank.html, achieved)}
    ${result.claimedMilestones?.map(award => `<p class="trial-tip"><strong>${award.name}</strong> · +${fmt(award.credits)} credits</p>`).join('') ?? ''}
    ${tip || ghostSaved || Ghost.notice ? `<p class="trial-tip report-note">${[ghostSaved ? tip.replace(/\.$/, '') : tip, ghostSaved ? 'New ghost saved' : Ghost.notice].filter(Boolean).join(' · ')}</p>` : ''}
    <div class="cols"><div class="xray">${skeletonSVG()}</div>
    <div class="inj"><h4>DIAGNOSES (${injuries.length})</h4>${rows || '<p>No injuries recorded.</p>'}</div></div>
    </div></div>`;
  showReportLayer(); bindCareerReport(career);
  $('reportgear').onclick = () => Gear.open(() => { updateSafetyGear(); sceneDirty = true; });
  if ($('same-mat')) $('same-mat').onclick = () => {
    if (G.state !== 'report' || Replay.active || !RUN.rescue || !SafetyMat.current) return;
    SafetyMat.current.used = false;
    startRun();
  };
  if ($('nextstage')) $('nextstage').onclick = () => { chooseCourse(next); startRun(); Arrival.play(); };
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
  const el = $('hype'), on = !isSafety() && !LaneParty.active && RUN.hype > 0;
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
  if (Retake.practice) return Retake.report();
  if (Circuit.overdrive) CrashKit.carry();
  if (Dispatch.active) return Dispatch.report();
  if (LaneParty.active) { LaneParty.report(); return; }
  if (isSafety()) { showSafetyReport(); return; }
  Wreck.finish();
  const starsBefore = Unlocks.stars();
  const bon = Circuit.stunt ? [] : arcadeBonuses(RUN, activeCourse.lipName);
  const stylePoints = RUN.style ? Style.finish() : 0;
  if (Circuit.terminal) bon.push(...Circuit.bonuses(RUN));
  const baseTotal = (Circuit.stunt ? RUN.tricks.reduce((s,k)=>s+k.pts,0) : RUN.score) + stylePoints + bon.reduce((s, b) => s + b[2], 0);
  if(typeof Studio!=='undefined'&&Studio.active)return Studio.finish(baseTotal);
  if(typeof Party!=='undefined'&&Party.active)return Party.finish(baseTotal);
  const contract = Contracts.finish(activeCourse.id, RUN, baseTotal);
  const total = baseTotal + (contract.bonus?.[2] ?? 0);
  const career = Career.finish({ safety: false, total: baseTotal, run: RUN });
  const { best, previous, newBest, objectivesHTML, firstClears=0 } = Circuit.terminal || Wreck.active
    ? { best: 0, previous: 0, newBest: false, objectivesHTML: '' }
    : finishCourseRun(activeCourse.id, RUN, baseTotal);
  RUN.beatRecord = newBest && previous > 0;
  Hall.finish(baseTotal);
  Replay.finish(baseTotal);
  const ghostBest = Ghost.best?.score;
  const ghostSaved = Ghost.finish(baseTotal);
  const dailyHTML = Daily.finish(baseTotal);
  const rank = Rank.award([...Rank.arcadeParts(baseTotal, newBest, firstClears), ...Rank.careerParts(career)]);
  const achieved = recordRun(baseTotal, RUN.bill + 2300 + 1850);
  const unlockedNow = Unlocks.newlyUnlocked(starsBefore);
  const unlockHTML = unlockedNow.length ? `<p class="trial-tip unlock-note"><strong>Unlocked</strong> · ${unlockedNow.join(' · ')} <span>★ ${Unlocks.stars()}</span></p>` : '';
  const ghostNote = ghostBest == null ? '' : baseTotal > ghostBest ? `Beat your ghost by ${fmt(baseTotal - ghostBest)}` : `${fmt(ghostBest - baseTotal)} short of your ghost`;
  const bill = RUN.bill + 2300 + 1850;
  const inj = [...RUN.injuries].sort((a, b) => b.tier - a.tier || b.pts - a.pts);
  const rows = inj.length ? inj.map(i => `<div class="row"><div class="dot" style="background:${TIER[Math.min(5, i.tier)].color}"></div><div><span>${i.label}</span><small>${i.detail}</small></div><div class="p">${Circuit.stunt?'':'+'+fmt(i.pts)}</div></div>`).join('')
    : '<div class="row"><div></div><div><span>No injuries recorded</span><small>Try more speed</small></div><div></div></div>';
  const bonRows = bon.map(b => `<div class="row"><div class="dot" style="background:#3a86ff"></div><div><span>${b[0]}</span><small>${b[1]}</small></div><div class="p">+${fmt(b[2])}</div></div>`).join('');
  const nearRow = RUN.nearMiss ? `<div class="row near-miss"><div class="dot" style="background:#9fb3cf"></div><div><span>So close · ${RUN.nearMiss.label}</span><small>a full turn needs about 92% · keep holding to touchdown</small></div><div class="p">+0</div></div>` : '';
  const calledRow = CalledShot.reportRow(), dressRows = Dressing.reportRows(), cited = Guard.citation();
  const citeRow = cited ? `<div class="row citation"><div class="dot" style="background:#ffd166"></div><div><span>Cited · ${cited[0]}</span><small>${cited[1]} · fine $0</small></div><div class="p">+0</div></div>` : '';
  const trickRows = (RUN.tricks || []).map(k => `<div class="row"><div class="dot" style="background:#7cf0ff"></div><div><span>${k.name}</span><small>${k.landing ? k.landing.toLowerCase().replace(/^./, c => c.toUpperCase()) + ' · ' : ''}${k.air.toFixed(1)} s of air</small></div><div class="p">+${fmt(k.pts)}</div></div>`).join('') + nearRow;
  const bailNote = RUN.bailTiming && (RUN.bailTiming.early
    ? `Early by ${RUN.bailTiming.s.toFixed(2)} s · wait until the ${activeCourse.lipName} strip turns orange for a perfect bail.`
    : `Late by ${RUN.bailTiming.s.toFixed(2)} s · bail as soon as the ${activeCourse.lipName} strip turns orange.`);
  // a mistimed bail keeps its early/late note; the rebound lesson takes the line only when there is none
  const runTip = RUN.huck ? `Perfect bail · ${RUN.maxAir.toFixed(1)} s best airtime` : bailNote || `Bail when the ${activeCourse.lipName} strip turns orange for extra lift.`;
  const circuitHTML = Circuit.finish(baseTotal);
  const courseFirst = Boolean(Career.active || Daily.active || Circuit.active);
  const headlineScore = courseFirst ? baseTotal : total;
  // The score, next action and one piece of coaching stay on the first sheet.
  // The original point sources remain separate to avoid double-counting bonuses.
  const resultLines = Crashdown.report() + ChainReaction.report()+Wreck.ledger()+Parks.report() + Roadshow.report()
    + [RUN.rideMove, RUN.gimmick].filter(Boolean).map(m => `<p class="lane-score"><b>${m.title}</b> · +${fmt(m.pts)} pts</p>`).join('')
    + (RUN.smashChain?.points ? `<p class="lane-score"><b>Domino · ${RUN.smashChain.best} breaks linked</b> · +${fmt(RUN.smashChain.points)} pts</p>` : '')
    + (RUN.pinCount != null ? `<p class="lane-score"><b>${RUN.strike ? 'STRIKE! · ' : ''}${RUN.pinCount}/10 pins</b> · +${fmt(RUN.pinBonus)} pts</p>` : '')
    + (RUN.barnShelves != null ? `<p class="lane-score"><b>Bulk Barn · ${RUN.barnShelves}/3 shelves · ${RUN.barnGoods} items${RUN.barnVend ? ' · Soda!' : ''}</b> · +${fmt(RUN.barnBonus)} pts</p>` : '')
    + (RUN.style ? Style.recap() + Aftertouch.report() + Freestyle.report() : '');
  const bestLabel = Wreck.active?'Event total':Circuit.terminal ? 'Tour total' : newBest ? 'New course best' : 'Course best';
  const actualBest = Circuit.terminal || Wreck.active ? Circuit.result.sum : best;
  const repeated = !Wreck.active && !Circuit.terminal && headlineScore === actualBest;
  const status = [ghostNote, ghostSaved ? 'New ghost saved' : Ghost.notice].filter(Boolean).join(' · ');
  const payout = contract.bonus ? (courseFirst ? `Stunt payout +${fmt(contract.bonus[2])} · Total ${fmt(total)}` :
    repeated || best === baseTotal ? 'Includes stunt payout +' + fmt(contract.bonus[2]) : 'Course score ' + fmt(baseTotal)) : '';
  const when = RUN.admitted.toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'});
  const chartCount = `${inj.length} injur${inj.length === 1 ? 'y' : 'ies'} · ${RUN.fractures} fracture${RUN.fractures === 1 ? '' : 's'}`;
  const freeArcade = !Circuit.active && !Career.active && !Daily.active && !LaneParty.active && !Wreck.active && !StuntSchool.current;
  $('report').innerHTML = `<div class="board case-file"><div class="paper" tabindex="-1">
    <header class="case-head">
      <div><div class="case-brand"><i aria-hidden="true"></i>Civic General Hospital</div>
      <h2>EMERGENCY DEPT. INTAKE</h2></div>
      <div class="case-stamp"></div>
    </header>
    <div class="case-main">
      <div class="totals">
        <div class="case-venue">${activeCourse.name}${Mutators.label() ? ' · '+Mutators.label() : ''}${RUN.dress?' · Dressed set':''}</div>
        <div class="case-figures">
          <div><div class="lbl">${Circuit.stunt?'Stunt score':courseFirst?'Course score':'Total score'}</div>
          <div class="big">${fmt(headlineScore)}</div></div>
          <div class="case-bill"><div class="lbl">Estimated bill</div><div>$${fmt(bill)}</div></div>
        </div>
        <div class="case-best${newBest?' fresh':''}">${newBest?icon('star'):''}${bestLabel}${repeated?'':' '+fmt(actualBest)}${newBest&&previous>0?' · +'+fmt(baseTotal-previous):''}</div>
        ${payout?`<small class="base-score">${payout}</small>`:''}
        <div class="report-actions">
          ${Circuit.active ? '<button class="btn" id="tour-next" data-pad-default>'+(Wreck.active?(Circuit.leg===3?'New event':'Next take'):Circuit.overdrive?Circuit.nextLabel:Circuit.leg===Circuit.length?'New tour':Circuit.terminal?'Pick perk':'Pick boost')+'</button>' : ''}
          <button class="btn" id="againbtn">Retry<kbd>R</kbd></button>${Replay.reportButtons()}
          ${freeArcade ? '<button class="quiet" id="nextcoursebtn">Next course ›</button>' : ''}
          <button class="quiet" id="coursesbtn">${Circuit.active?'Exit tour':'Courses'}</button>
        </div>
      </div>
      <button class="xray case-scan" type="button" aria-controls="case-chart" aria-label="See diagnoses, ${chartCount}">
        ${skeletonSVG()}<span>${RUN.fractures} fracture${RUN.fractures===1?'':'s'}</span>
      </button>
      <p class="trial-tip report-note">${(bailNote || Rebound.tip() || runTip).replace(/\.$/, '')}${Replay.bailLink()}</p>
    </div>
    ${Retake.offer()}${RiderGoals.finish(Retake.rider,baseTotal)}
    ${circuitHTML}${career?.html ?? ''}${dailyHTML}${contract.html}
    <div class="case-progress">${withAchievements(rank.html, achieved)}${unlockHTML}${objectivesHTML}</div>
    <details class="case-fold" id="case-score"><summary>Score breakdown<span class="case-glance"></span></summary>
      <div class="case-ledger">${resultLines}</div>
      <div class="inj">${bon.length ? `<h4>Style bonuses</h4>${bonRows}` : ''}${trickRows ? `<h4>Air tricks (${RUN.tricks.length})</h4>${trickRows}` : ''}${calledRow ? `<h4>Called shot</h4>${calledRow}` : ''}${dressRows ? `<h4>Set dressing</h4>${dressRows}` : ''}${citeRow ? `<h4>Security</h4>${citeRow}` : ''}</div>
      ${Cascade.report()}${status ? `<p class="case-ghost">${status}</p>` : ''}
    </details>
    <details class="case-fold" id="case-chart"><summary>Medical chart<span>${chartCount}</span></summary>
      <div class="case-patient">${RUN.name} · Admitted ${when}</div>
      <div class="cols"><div class="xray">${skeletonSVG(boneColor,'chart-glow')}</div>
        <div class="inj"><h4>Diagnoses (${inj.length})</h4>${rows}</div>
      </div>
    </details>
    <nav class="case-links" aria-label="More options">${RUN.style?'<button type="button" class="ff-school-open" aria-haspopup="dialog">Stunt Book</button>':''}</nav>
  </div></div>`;
  const paper = $('report').querySelector('.paper');
  const links = paper.querySelector('.case-links');
  if ($('trickbtn')) links.prepend($('trickbtn'));
  const highlights = [$('dropbtn'), $('fracturebtn'), $('chainbtn')].filter(Boolean);
  if (highlights.length) {
    const row = document.createElement('div');
    row.className = 'case-highlights';
    row.append(...highlights);
    paper.querySelector('.report-actions').after(row);
  }
  const lesson = paper.querySelector('.school-result');
  if (lesson) paper.querySelector('.case-main').after(lesson);
  const breakdown = $('case-score');
  const xp = paper.querySelector('.rank-card:not(.up) > .rank-bar + p:not(.achievement-note)');
  if (xp) {
    const left = xp.querySelector('small');
    if (left) paper.querySelector('.rank-head em').before(left);
    xp.className = 'case-xp';
    xp.prepend(document.createTextNode('XP · '));
    breakdown.append(xp);
  }
  const feature = breakdown.querySelector('.lane-score b, .stunt-summary span, .row span, .ff-freestyle summary');
  const glance = breakdown.querySelector('.case-glance');
  glance.textContent = feature?.textContent || '';
  if (!breakdown.querySelector('.lane-score,.stunt-summary,.row,.ff-claim,.case-ghost,.case-xp')) breakdown.remove();
  const chart = $('case-chart');
  paper.querySelector('.case-scan').onclick = () => {
    chart.open = true;
    chart.querySelector('summary').focus({preventScroll:true});
    chart.scrollIntoView({block:'start'});
  };
  showReportLayer(); Retake.bind(); bindCareerReport(career); Circuit.bind(); Hall.report();
  if (!links.children.length) links.remove();
  paper.scrollTop = 0;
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
    // On the intake sheet the stamp has its own header slot. Elsewhere
    // on a phone the stamp sits in the totals block, after the bill and before the buttons, not over the title
    const actions = matchMedia('(max-width: 620px)').matches && board.querySelector('.totals > .report-actions');
    // on desktop it rides on the paper, so it scrolls away with the header instead of covering the rows below
    const slot = board.querySelector('.case-stamp');
    if (slot) slot.append(el); else if (actions) actions.before(el); else (board.querySelector('.paper') ?? board).append(el);
    if (audible) {
      if (!quick) { board.classList.remove('thud'); void board.offsetWidth; board.classList.add('thud'); }
      UI.sound('stamp'); rumble(0.5, 0.3, 120);
    }
  };
  const addRecord = audible => {
    if (!record || board.querySelector('.record-banner')) return;
    const el = document.createElement('div');
    el.className = 'record-banner'; el.innerHTML = `<span>${record}</span>`;
    if (!board.classList.contains('case-file')) board.append(el);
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
  Banter.showReport();
  const again = $('againbtn');
  if (again) { again.disabled = !!Circuit.overdrive; again.onclick = Circuit.overdrive ? null : startRun; }
  $('coursesbtn').onclick = () => openCoursePicker(true);
  const nextCourseBtn = $('nextcoursebtn');
  if (nextCourseBtn) nextCourseBtn.onclick = () => {
    if (Mutators.has('chain')) Mutators.force(null);
    cycleCourse(1);
    startRun();
    Arrival.play();
  };
  Replay.bindReport();
  if (DoubleTake.dedicated && !(typeof Studio!=='undefined'&&Studio.active||typeof Party!=='undefined'&&Party.active)) DoubleTake.offer();
  $('report').querySelector('.paper').focus({ preventScroll: true });
  $('hud').classList.add('hidden'); $('settingsbtn').hidden = true; updateTouchControls(); quietBeds(); AU.ding();
  // the crowd's verdict: a cheer for a carnage-filled run or a clean Safety medal, a wince for a quiet one
  if (RUN && !Replay.active) {
    const good = isSafety() ? ['Bronze', 'Silver', 'Gold'].includes(Safety.assess(activeCourse.id, RUN, G.furthestZ)?.medal) : RUN.injuries.length >= 6 || RUN.fractures >= 3;
    const volume = Banter.landingActive() ? 0.35 : 1;
    good ? SFX.cheer(0.55 * volume, 0.35) : SFX.ooh(0.45 * volume, 0.35);
  }
}

// ---------- settings & input ----------
const settingsKey = 'ff-settings-v1';
const coarsePointer = matchMedia('(pointer: coarse)');
const defaultQuality = coarsePointer.matches ? 'performance' : 'balanced';
let savedSettings = {};
try { savedSettings = JSON.parse(localStorage.getItem(settingsKey)) || {}; } catch {}
const settings = {
  bindings: Bindings.read(savedSettings.bindings),
  reactions: ['full','light','off'].includes(savedSettings.reactions)?savedSettings.reactions:'full',
  banter: ['off', 'reports', 'normal', 'mixed', 'extra'].includes(savedSettings.banter) ? savedSettings.banter : 'normal',
  quality: ['performance', 'balanced', 'high', 'stable','adaptive'].includes(savedSettings.quality) ? savedSettings.quality : defaultQuality,
  rider: (savedSettings.rider === 'classic' || MeshyRider.has(savedSettings.rider)) ? savedSettings.rider : 'meshy',
  tod: ['auto', 'day', 'golden', 'sunset', 'dusk'].includes(savedSettings.tod) ? savedSettings.tod : 'auto',
  volume: Number.isFinite(savedSettings.volume) ? clamp(savedSettings.volume, 0, 100) : 85,
  fractureView: ['off','standard'].includes(savedSettings.fractureView) ? savedSettings.fractureView : 'cinematic',
  impactDetail: savedSettings.impactDetail === 'standard' ? 'standard' : 'graphic',
  landingGuide: savedSettings.landingGuide !== false,
  arcadeControls: savedSettings.arcadeControls === 'simple' ? 'simple' : 'advanced',
  simpleFocus: savedSettings.simpleFocus !== false,
  bailFocus: savedSettings.bailFocus === true,
  airSlow: savedSettings.airSlow !== false,
  music: savedSettings.music !== false,
  ghost: savedSettings.ghost !== false,
  rumble: savedSettings.rumble !== false,
  largeText: savedSettings.largeText === true,
  captions: savedSettings.captions !== false,
  motion: typeof savedSettings.motion === 'boolean' ? savedSettings.motion : matchMedia('(prefers-reduced-motion: reduce)').matches,
};
let padSteer = 0, padForward = 0, padBrake = false, previousPad = [], padOwnsCharge = false;
const pauseDialog = $('pause');
Bindings.init();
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
  $('ride-skin').innerHTML = $('rider-style').innerHTML;
  $('ride-skin').value = settings.rider;
  Home.syncVoice(); Roster.sync();
  MeshyRider.enable(settings.rider !== 'classic');
  const requestedSkin = settings.rider;
  if (requestedSkin !== 'classic') initialSkin = MeshyRider.use(requestedSkin).then(loaded => {
    if (settings.rider !== requestedSkin) return;
    const option = $('rider-style').querySelector(`[value=${settings.rider}]`);
    if (!loaded && option) { option.disabled = true; $('ride-skin').value = $('rider-style').value = 'classic'; $('ride-skin').querySelector('[value='+requestedSkin+']').disabled = true; settings.rider = 'classic'; Home.syncVoice(); Roster.sync(); MeshyRider.enable(false); }
    sceneDirty = true;
  });
  $('volume').value = settings.volume;
  $('music').checked = settings.music;
  $('banter').value = settings.banter;
  $('reactions').value=settings.reactions;
  SFX.banterChanged();
  $('large-text').checked = settings.largeText;
  document.documentElement.classList.toggle('large-text', settings.largeText);
  $('motion').checked = settings.motion;
  $('fracture-view').value = settings.fractureView;
  $('impact-detail').value = settings.impactDetail;
  $('landing-guide').checked = settings.landingGuide;
  $('arcade-controls').value = settings.arcadeControls;
  $('bail-focus').checked = settings[bailFocusKey()];
  updateControlTip();
  $('air-slow').checked = settings.airSlow;
  $('ghost').checked = settings.ghost;
  $('rumble').checked = settings.rumble;
  Feedback.setGraphic(settings.impactDetail === 'graphic');
  applyGraphicsQuality(settings.quality);
  AutoVideo.boundary(settings.quality,true);
  Themes.sync();
  AU.setVolume(settings.volume / 100);
}
$('ride-skin').onchange = () => {
  $('rider-style').value = $('ride-skin').value;
  changeSettings();
};
function updateControlTip() {
  const key = safetyKey('Space','A','Bail'), pose = safetyKey('Shift','LT','Pose');
  $('control-tip').textContent = 'Tap '+key+' on orange (+ arrow for trick bail). Hold '+key+' + arrow to flip. Tap '+key+' on impact to bounce. '+pose+' poses.';
}
function changeSettings() {
  settings.quality = $('quality').value;
  settings.tod = $('tod').value;
  settings.rider = $('rider-style').value;
  settings.volume = Number($('volume').value);
  settings.music = $('music').checked;
  settings.banter = $('banter').value;
  settings.reactions=$('reactions').value;
  settings.largeText = $('large-text').checked;
  settings.motion = $('motion').checked;
  settings.fractureView = $('fracture-view').value;
  if (settings.fractureView === 'off' && G.xrayT > 0) {
    G.cut = null; G.xrayT = G.xray = G.focusT = 0;
    setXray(false);
    $('xtag').style.opacity = 0;
  }
  settings.impactDetail = $('impact-detail').value;
  settings.landingGuide = $('landing-guide').checked;
  const changedControls = settings.arcadeControls !== $('arcade-controls').value;
  const focusKey = bailFocusKey();
  const changedFocus = settings[focusKey] !== $('bail-focus').checked;
  settings[focusKey] = $('bail-focus').checked;
  settings.arcadeControls = $('arcade-controls').value;
  if (changedControls) {
    flightInput.reset();
    updateTouchControls();
    if (!isSafety() && !Dispatch.active && G.state === 'aim') updateArcadeAim();
    Aerial.refreshKeys();
  }
  if (changedFocus || changedControls) {
    if (G.state === 'rolling' && !isSafety() && !Dispatch.active && !Tutorial.active) {
      showRollHint();
      updateBailCue();
    }
  }
  settings.airSlow = $('air-slow').checked;
  settings.ghost = $('ghost').checked;
  settings.rumble = $('rumble').checked;
  settings.captions = $('captions').checked;
  applySettings();
  try { localStorage.setItem(settingsKey, JSON.stringify(settings)); } catch {}
}
for (const name of ['arcade-controls', 'quality', 'tod', 'rider-style', 'volume', 'music', 'banter', 'reactions', 'motion', 'landing-guide', 'bail-focus', 'air-slow', 'ghost', 'fracture-view', 'impact-detail', 'rumble', 'captions', 'large-text']) $(name).addEventListener('input', changeSettings);
function cancelInput() {
  flightInput.reset();
  Aftertouch.cancel();
  Crashdown.cancel();
  if (RUN?.style) RUN.style.reboundTap = null;
  G.keys = {}; G.charging = false; G.wantsBrace = false; G.wantsFlail = false; G.actionHeld = false; G.braced = false; G.charge = G.state === 'aim' ? 0 : G.charge;
  padSteer = 0; padForward = 0; padBrake = false; padOwnsCharge = false; drag = null;
  touchPresses.clear();
  if (G.state==='ragdoll' && simpleArcade()) updateTouchControls();
}
function quietBeds() {
  Music.stop(); ImpactSound.stop();
  if (AU.ctx) { AU.wind.g.gain.value = 0; AU.rattle.g.gain.value = 0; SFX.rideRoll(Vehicles.current.id, 0); }
}
// The pause menu has three panes: the main list (in a run), settings and controls. From the title the dialog
// opens straight onto settings, and Back closes it.
let pausePane = 'main', pauseFromTitle = false;
function showPausePane(name) {
  pausePane = name;
  for (const [id, pane] of [['pause-main', 'main'], ['pause-settings', 'settings'], ['pause-help', 'help']]) $(id).hidden = pane !== name;
  if (name === 'settings') updateControlTip();
  if (name === 'help') {
    $('pause-help').classList.toggle('safe-help', isSafety());
    $('pause-help').classList.toggle('simple-help', simpleArcade());
    $('pause-help').classList.toggle('style-help', !!RUN?.style);
    $('help-crashdown').hidden = G.state !== 'title' && !Crashdown.eligible();
    if (isSafety()) {
      const stage = Safety.stage(activeCourse.id);
      $('help-brace').hidden = !flightStage();
      const approach = flightStage() ? 'Aim at the ✚ beacon.' : stage.aim + '.';
      const ride = TrialSkills.help() || (Circuit.care && flightStage() ? 'Optional · Send the cart before the edge for a shot at Zero Copay.' : stage.seat);
      const finish = stage.cross ?? `Guide your rider onto the mat. Hold ${braceKey()} when the ring turns green.`;
      $('help-route').innerHTML = `<strong>${stage.goal}</strong>
        ${approach} Hold ${pushKey()} and release in the gold band to roll the ${Vehicles.current.noun}. ${ride} ${finish}
        <span class="help-medal">Medal · ${stage.budget} damage max, no severe injuries.<br>Gold · 2 damage or less and no concussion.</span>`;
    }
  }
  if (Dispatch.active && name === 'help') Dispatch.help();
  $('pause-title').textContent = name === 'settings' ? 'Settings' : name === 'help' ? 'Controls' : 'Paused';
  $('settings-back').textContent = pauseFromTitle && name === 'settings' ? 'Done' : 'Back';
  if (pauseDialog.open) focusPausePane();
}
function focusPausePane() {
  const pane = $(pausePane === 'help' ? 'pause-help' : pausePane === 'settings' ? 'pause-settings' : 'pause-main');
  pane.querySelector('[data-pad-default]')?.focus({ preventScroll: true });
}
function openSettings(pane) {
  Banter.stop(); SFX.stopCall();
  $('pm-school').hidden = !RUN?.style;
  const booked=(typeof Studio!=='undefined'&&Studio.active)||(typeof Party!=='undefined'&&Party.active);
  $('pm-restart').hidden = booked || !!Circuit.overdrive;
  $('pm-tutorial').hidden = booked || !!Dispatch.active || LaneParty.active || !!Circuit.overdrive;
  $('pm-restart').innerHTML = (LaneParty.active ? 'Restart this turn' : 'Restart run') + ' <small>'+Bindings.label('KeyR')+'</small>';
  cancelInput(); quietBeds();
  pauseFromTitle = G.state === 'title';
  showPausePane(typeof pane === 'string' ? pane : pauseFromTitle ? 'settings' : 'main');
  $('pm-tutorial').textContent = Tutorial.active ? 'Skip tutorial' : isSafety() ? 'Safety lesson · Civic Steps' : 'Play the tutorial';
  Circuit.manifest();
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
document.addEventListener('click', e => {
  const opener = e.target.closest?.('.ff-school-open');
  if (opener) StuntSchool.open(opener);
});
$('pm-controls').onclick = () => showPausePane('help');
$('pm-restart').onclick = () => { if (Circuit.overdrive) return; pauseDialog.close(); startRun(); };
$('pm-tutorial').onclick = () => { const skip = Tutorial.active; pauseDialog.close(); Circuit.leave(); if (skip) Tutorial.finish(false); else Tutorial.start(true); };
pauseDialog.addEventListener('cancel', event => { if (pausePane !== 'main' && !pauseFromTitle) { event.preventDefault(); pauseBack(); } });
pauseDialog.addEventListener('close', () => { UI.sound('close'); if (isDriving()) canvas.focus({ preventScroll: true }); else if (G.state === 'title') UI.arrive($('title')); });
$('exit-run').onclick = () => { pauseDialog.close(); openCoursePicker(true); };

// Road trip tickets use vector art so the picker never preloads a 3D course.
for(const [id,[name,title,tip,prop,bed,ground,accent,trim]] of Object.entries(Roadshow.routes)){
  const b=document.createElement('button'),color=n=>'#'+n.toString(16).padStart(6,'0');
  const a=color(accent),t=color(trim),g=color(ground);
  const motif={
    scrapyard:`<path fill="${a}" d="M8 64V6h9v58M4 6h134v7H4Z"/><path stroke="#fff" stroke-width="3" d="M71 10v16"/><path d="M49 26h44v13H49Z" fill="${t}"/><path stroke="#14162c" stroke-width="9" d="M23 59h102M36 48h30m19 0h30"/><path stroke="#eee" stroke-dasharray="4 4" d="M23 59h102M36 48h30m19 0h30"/>`,
    lodge:`<path fill="${a}" d="M-4 62 44 6l22 30 35-36 47 62Z"/><path fill="white" d="m44 6 14 19-14-6-11 5Zm57-6 20 26-19-10-19 5ZM0 53l144-7v18H0Z"/><path fill="${t}" d="M41 64V46l28-18 28 18v18Z"/><path fill="#ffe7ad" d="M61 64V47h16v17Z"/><path stroke="white" stroke-width="6" fill="none" d="m33 48 36-23 36 23"/>`,
    museum:`<g fill="none" stroke="${a}" stroke-width="2.7">${[0,30,-30].map(d=>'<ellipse cx="72" cy="32" rx="49" ry="12" transform="rotate('+d+' 72 32)"/>').join('')}</g><circle cx="72" cy="32" r="10" fill="${t}"/><circle cx="30" cy="8" r="6" fill="#fff195"/><circle cx="119" cy="35" r="5" fill="#fff"/>`,
    superstore:`<path fill="#182645" d="M12 18h120v42H12z"/><path fill="${a}" d="M5 6h134v20H5z"/><text x="72" y="21" font-family="Bungee" font-size="15" text-anchor="middle" fill="#171527">BLACK FRIDAY</text><path stroke="${t}" stroke-width="17" d="M28 32v21m88-21v21"/><path fill="#fff0aa" d="M48 34h48v30H48z"/><path stroke="#16213f" stroke-width="4" d="M72 34v30"/>`,
    court:`<path fill="#fff4cd" d="M4 22 72 0l68 22zM10 25h124v6H10zM8 53h128v6H8zM0 60h144v4H0z"/><path stroke="#ffda92" stroke-width="11" d="M24 30v25m20-25v25m20-25v25m17-25v25m20-25v25m20-25v25"/><circle cx="72" cy="13" r="6" fill="${t}"/>`,
    cruise:`<circle cx="114" cy="19" r="13" fill="#ffcd54"/><path fill="${t}" d="M37 8h18v20H37zm30 0h18v20H67z"/><path fill="#fff" d="M20 19h73l20 20 24-4-20 19H34L6 38h14Z"/><path stroke="#1b3f73" stroke-width="4" stroke-dasharray="6 4" d="M27 26h65m-65 8h75"/><path fill="${a}" d="M0 51q12-6 24 0t24 0t24 0t24 0t24 0t24 0v15H0z"/>`,
    wedding:`<path d="M36 58V43h12V28h12V16h24v12h12v15h12v15Z" fill="#fff6c9"/><path stroke="#ff6990" fill="none" stroke-width="5" d="M36 49h72M48 34h48M60 21h24"/><path fill="#ff6787" d="M72 15C50-2 72-2 72 5 76-3 92 0 72 15"/><g fill="#fff9b9">${[13,29,115,131].map(x=>'<circle cx="'+x+'" cy="19" r="6"/>').join('')}</g>`,
    studio:`<path fill="#fff1bc" d="m45 27 87-26v62L45 43Zm-31 0h42v20H14z"/><g stroke="#261c2c" stroke-width="4" fill="${a}"><circle cx="21" cy="17" r="12"/><circle cx="48" cy="17" r="12"/><path d="M22 64l13-18 13 18" fill="none"/></g><text font-family="Bungee" font-size="19" x="77" y="40" fill="#8c392e">SET</text>`,
    site:`<path d="M37 65V6h11v59M15 14h115M40 6l68 6" stroke="${a}" stroke-width="6" fill="none"/><path d="M95 14v26" stroke="#1e2438" stroke-width="3"/><circle cx="95" cy="46" r="13" fill="#242839"/><path d="M0 59H144" stroke="#ffd350" stroke-width="10" stroke-dasharray="9 8"/>`,
    village:`<circle cx="108" cy="20" r="12" fill="#fff2ad"/><path fill="${a}" d="M0 51Q60 22 144 48v18H0Z"/><path d="M38 41V14h46v29" stroke="white" stroke-width="4" fill="none"/><path fill="#fff6ca" d="M28 9h65v7H28zM24 37h77v14H24z"/><circle cx="39" cy="52" r="9" fill="#222c49"/><circle cx="86" cy="52" r="9" fill="#222c49"/>`,
    funeral:`<path d="M51 64V22C51-4 93-4 93 22V64Z" fill="#1d1832" stroke="${a}" stroke-width="3"/><text x="72" y="33" font-family="Bungee" font-size="16" text-anchor="middle" fill="#fff8ce">RIP</text>${[24,118].map(x=>'<circle cx="'+x+'" cy="27" r="17" fill="none" stroke="#ffe7ec" stroke-width="9" stroke-dasharray="6 2"/>').join('')}`,
    splash:`<g fill="none" stroke-width="7"><path stroke="${a}" d="M4 10h75q34 0 0 13H34q-27 0 0 14h72"/><circle cx="98" cy="32" r="17" stroke="${t}"/><path stroke="#ffeaae" d="M81 32h34M98 15v34" stroke-dasharray="5 22"/></g><path fill="${a}" d="M0 51q17-12 35 0t35 0t35 0t39 0v17H0Z"/>`,
    midway:`<g stroke="${a}" stroke-width="2"><circle fill="none" cx="99" cy="27" r="24"/><path d="M75 27h48M99 3v48M82 10l34 34M82 44l34-34M99 27L78 64h42Z" fill="none"/></g><path fill="#fae0b6" d="M7 56V34L38 9l31 25v22z"/><path fill="${g}" d="M8 34L38 9 27 34v22H8zm61 0L38 9l12 25v22h19Z"/>`,
    putt:`<path d="M53 55l5-33h19l7 33Z" fill="#fff2bf"/><path d="M50 24L68 7l18 17Z" fill="${t}"/><path stroke="#312745" stroke-width="5" d="M44 39l46-31M53 1l30 46"/><circle cx="102" cy="50" r="10" fill="#fffde3"/><path d="M24 46V13l19 6-19 5" stroke="white" fill="${t}"/>`,
    royal:`<g transform="rotate(-13 72 32)"><rect x="22" y="8" width="80" height="46" rx="6" fill="${a}"/><rect x="26" y="12" width="72" height="38" rx="4" fill="${g}"/><text x="62" y="40" font-family="Bungee" font-size="25" fill="#fff5cd" text-anchor="middle">777</text></g><circle cx="105" cy="42" r="17" fill="${t}" stroke="white" stroke-width="4" stroke-dasharray="6 5"/>`,
    cinema:`<path fill="#fff3be" d="M11 8h122v33H11z"/><path fill="${t}" d="M0 0h42L19 30l5 20H0ZM144 0h-42l23 30-5 20h24Z"/><path fill="${g}" d="M65 13v21l17-11Z"/>${[0,1,2,3,4,5].map(i=>'<rect fill="'+t+'" x="'+(i*24+1)+'" y="46" width="21" height="25" rx="6"/>').join('')}`,
    picnic:`<path fill="#fff1ca" d="M10 51V25L44 7l33 18v26Z"/><path fill="${g}" d="M36 50V31h15v19ZM6 28L44 3l37 25-1 5-36-21L6 33Z"/><ellipse fill="${t}" cx="92" cy="50" rx="38" ry="9" stroke="#f4efd1" stroke-width="4"/><path d="M94 41V18" stroke="#30384e" stroke-width="3"/><path fill="#f3514b" d="M70 19q24-27 48 0Z"/>`
  }[id];
  b.type='button';b.className='course';b.dataset.course=id;b.setAttribute('aria-pressed','false');b.setAttribute('aria-label',name);
  b.innerHTML=`<svg class="venue" viewBox="0 0 144 64" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="rt-${id}" x2="0" y2="1"><stop stop-color="${id==='picnic'||id==='putt'?'#47b1d6':g}"/><stop offset="1" stop-color="${id==='picnic'||id==='putt'?'#fff5b7':t}"/></linearGradient></defs><path fill="url(#rt-${id})" d="M0 0h144v64H0z"/><path fill="${g}" d="M0 46l70-8 74 7v19H0Z"/>${motif}</svg><strong>${name}</strong><small>${tip}</small>`;
  $('course-picker').append(b);
}
const courseButtons = [...document.querySelectorAll('[data-course]')];
for (const button of courseButtons) {
  button.dataset.group = Object.hasOwn(Roadshow.routes, button.dataset.course) ? 'roadtrip' : 'classic';
  const label = button.querySelector('small');
  label.dataset.detail = label.textContent;
}
let beforeCareer = null;
const modeButtons = [...document.querySelectorAll('[data-mode]')];
function chooseMode(value, fromCareer = false) {
  Home.close();
  // Career is a view on the title screen: the contract it starts decides the actual mode
  if (value === 'career') {
    if (!Career.viewing) beforeCareer = { mode, ride: Vehicles.current.id, course: activeCourse.id };
    Career.viewing = true; Career.preview(); updateCoursePicker(); UI.arrive($('title')); return;
  }
  const previous = !fromCareer && Career.viewing ? beforeCareer : null;
  if (!fromCareer) { Career.viewing = false; Career.leave(); }
  mode = value;
  const latestTrial = () => [...courseButtons].reverse().find(button => {
    const course = COURSES[button.dataset.course];
    return (!course.ride || course.ride === Vehicles.current.id) && Safety.isUnlocked(course.id);
  }).dataset.course;
  // Changing rides refreshes the picker. Resolve an Arcade-only venue before
  // that refresh or before restoring a pre-Career course in Safety.
  if (isSafety() && !Safety.stage(activeCourse.id)) chooseCourse(latestTrial(), true, false);
  if (isSafety() && Vehicles.current.arcadeOnly) chooseRide('cart', false);
  if (previous) {
    beforeCareer = null;
    chooseRide(previous.ride, false);
    chooseCourse(isSafety() && !Safety.isUnlocked(previous.course) ? latestTrial() : previous.course, true, false);
  }
  if (isSafety() && !Safety.isUnlocked(activeCourse.id)) chooseCourse(latestTrial());
  else updateCoursePicker();
  updateSafetyGear();
  updateTouchControls();
}
for (const button of modeButtons) button.onclick = () => chooseMode(button.dataset.mode);
const rideButtons = [...document.querySelectorAll('[data-ride]')];
function chooseRide(id, persist = true, loan = false) {
  // a ride still locked (stars) or Arcade only in Safety Trials falls back to the cart; a Career contract lends its ride
  const blocked = loan ? false : Vehicles.locked(id, Unlocks.stars(), isSafety());
  if (blocked) { id = 'cart'; if (blocked === 'safety') persist = false; }
  if (Vehicles.set(id, persist)) { Replay.reset(); buildPhysics(); positionIdleRider(); Ghost.reset(); Ghost.hide(); sceneDirty = true; }
  // a course built for one ride (the hospital ramp) hands back to the first course when the other ride is picked
  if (activeCourse.ride && activeCourse.ride !== Vehicles.current.id && typeof courseButtons !== 'undefined') chooseCourse('plaza');
  updateRidePicker();
  if (typeof courseButtons !== 'undefined') updateCoursePicker();   // records and challenges are per ride
  $('tagline').textContent = Vehicles.current.tagline;
}
// Locked rides show the stars they need; in Safety Trials the Arcade-only rides are greyed out.
function updateRidePicker() {
  const stars = Unlocks.stars(), safety = isSafety();
  for (const button of rideButtons) {
    const ride = Vehicles.list().find(r => r.id === button.dataset.ride), why = Vehicles.locked(ride.id, stars, safety);
    button.setAttribute('aria-pressed', ride.id === Vehicles.current.id);
    button.disabled = Boolean(why);
    button.innerHTML = why === 'stars' ? `${icon('lock')}${ride.short || ride.label}<small>★${ride.stars}</small>` : icon('ride-' + ride.id) + ride.label;   // a locked ride keeps its name; the lock takes the icon's place
    button.title = why === 'stars' ? `${ride.name} · unlocks at ★ ${ride.stars} Arcade stars` : why === 'safety' ? `${ride.name} · Arcade only` : ride.name;
    button.setAttribute('aria-label', why === 'stars' ? `${ride.name}, unlocks at ★ ${ride.stars}` : why === 'safety' ? `${ride.name}, Arcade only` : ride.name);
  }
}
for (const button of rideButtons) button.onclick = () => chooseRide(button.dataset.ride);
// Mutator chips: each combination keeps its own records and ghost, so refresh both on a toggle.
const mutatorPicker = $('mutator-picker');
for (const id of Mutators.ORDER) {
  if (Mutators.LIST[id].eventOnly) continue;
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
  $('rider-rank-chip').innerHTML = `<b>Rank ${Rank.index() + 1}</b> · ${Rank.title(Rank.index())}`;
  for (const button of badge.querySelectorAll('[data-trail]')) button.onclick = () => { if (Rank.chooseTrail(button.dataset.trail)) updateMutatorPicker(); };
  const paint = $('paint-picker');
  paint.innerHTML = Unlocks.pickerHTML();
  for (const button of paint.querySelectorAll('[data-paint]')) button.onclick = () => { if (Unlocks.choose(button.dataset.paint)) { sceneDirty = true; updateMutatorPicker(); } };
}
chooseRide(Vehicles.current.id);
Unlocks.apply();
$('gearbtn').onclick = () => Gear.open(() => { updateCoursePicker(); updateSafetyGear(); });
$('statsbtn').onclick = () => Stats.open();
G.splash = true;
function showLayer(id, visible) {
  if (id === 'title') Home.close();
  if (id === 'report' && !visible) { cancelReportFlourish(); Banter.stop(); }
  const el = $(id), was = !el.classList.contains('hidden');
  el.classList.toggle('hidden', !visible);
  el.inert = !visible || (id === 'title' && G.splash);
  if (visible && !was && id === 'title' && !settings.motion) { el.classList.add('enter'); setTimeout(() => el.classList.remove('enter'), 900); }
  if (visible && !el.inert) UI.arrive(el);
}
// the course's challenges as one chip; the list, the stunt contract and the mutator note open from it
let challengesOpen = false;
let pinnedGoal = null;
function arcadeSuggestion(goals, cleared) {
  if (Tutorial.unseen && !Stats.runs()) return { name:'Learn to bail', action:'lesson' };
  if (Tutorial.pendingSafety()) return { name:'Safety lesson', action:'lesson' };
  const goal = goals.find(item=>!cleared.includes(item.id));
  return goal ? { ...goal, action:'goal' } : { name:'Daily Shift', action:'daily' };
}
function startSuggestion(button) {
  const goals = courseChallenges[activeCourse.id];
  const next = arcadeSuggestion(goals,courseRecord(activeCourse.id).cleared);
  if (button.dataset.next !== next.action) { updateCoursePicker(); return; }
  if (next.action === 'lesson') { $('learnbtn').click(); return; }
  if (next.action === 'daily') { Premiere.play('arcade', startDailyShift); return; }
  pinnedGoal = next;
  begin();
}
function challengesChipHTML(id, best) {
  const goals = courseChallenges[id], { cleared } = courseRecord(id), mut = Mutators.label();
  const next = arcadeSuggestion(goals, cleared);
  return `<div class="chip-row"><button type="button" class="chip" data-chip="challenges" aria-expanded="${challengesOpen}" aria-controls="course-goals-list">${icon('trophy')}Challenges ${cleared.length}/${goals.length}</button>${best ? `<span class="course-best">Best${mut ? ` with ${mut}` : ''} ${fmt(best)}</span>` : ''}
    <button type="button" class="next-up" data-next="${next.action}" title="${next.detail || next.name}"><span>Next up</span> <b>${next.name}</b><i aria-hidden="true">›</i></button></div>
    <div id="course-goals-list"${challengesOpen ? '' : ' hidden'}>${courseGoalsHTML(id)}${Contracts.previewHTML(id)}${!best && mut ? '<p class="course-best">Mutator runs keep their own best, challenges and ghost.</p>' : ''}</div>`;
}
function setChallengesOpen(open, focusChip = false) {
  challengesOpen = open;
  const chip = document.querySelector('#course-goals .chip[data-chip="challenges"]'), list = $('course-goals-list');
  if (chip) chip.setAttribute('aria-expanded', open);
  if (list) list.hidden = !open;
  if (focusChip) chip?.focus();
}
$('course-goals').addEventListener('click', event => {
  const next = event.target.closest('[data-next]');
  if (next) startSuggestion(next);
  else if (event.target.closest('.chip[data-chip="challenges"]')) setChallengesOpen(!challengesOpen);
});
// Escape inside the open list closes it and returns to the chip, before Escape would open Settings
addEventListener('keydown', event => {
  if (event.code !== 'Escape' || !challengesOpen || !$('course-goals').contains(document.activeElement)) return;
  event.preventDefault(); event.stopImmediatePropagation();
  setChallengesOpen(false, true);
}, true);
function updateCoursePicker() {
  updateRidePicker();
  updateMutatorPicker();
  for (const button of modeButtons) button.setAttribute('aria-pressed', button.dataset.mode === (Career.viewing ? 'career' : mode));
  const career = Career.viewing;
  const tabOd = $('tab-overdrive');
  if (tabOd) {
    const hasOd = Overdrive.hasSave();
    tabOd.classList.toggle('has-save', hasOd);
    tabOd.innerHTML = hasOd ? 'Overdrive<span class="od-dot" title="Resume tour"></span>' : 'Overdrive';
    tabOd.setAttribute('aria-label', hasOd ? 'Overdrive, resume saved tour' : 'Overdrive');
  }
  $('overdrivebtn').hidden = true;
  $('career-board').hidden = !career;
  for (const id of ['ride-picker', 'course-picker', 'course-goals']) $(id).hidden = career || (id === 'course-picker' && Home.category === 'chain');
  if (career) { $('mutator-picker').hidden = true; Career.render($('career-board')); }
  for (const button of courseButtons) {
    const only = COURSES[button.dataset.course].ride;
    button.hidden = Boolean(only && only !== Vehicles.current.id);
    if (isSafety() && (Safety.stage(button.dataset.course)?.tourOnly||!Safety.stage(button.dataset.course))) {
      button.hidden = button.disabled = true;
      button.setAttribute('aria-pressed', false);
      continue;
    }
    const locked = isSafety() && !Safety.isUnlocked(button.dataset.course);
    button.disabled = locked;
    const label = button.querySelector('small');
    // short enough for a phone's narrow card; the full condition is in the tooltip
    const before = locked && Safety.stage(button.dataset.course);
    if(label.dataset.locked!==String(locked)){
      label.dataset.locked=String(locked);
      label.innerHTML = locked ? `${icon('lock')} After ${COURSES[before.previous].name}` : label.dataset.detail;
    }
    button.title = locked ? `Earn a medal at ${COURSES[before.previous].name} to unlock this trial` : '';
    const selected = button.dataset.course === activeCourse.id;
    button.setAttribute('aria-pressed', selected);
    if (selected) $('course-detail').textContent = label.dataset.detail;
  }
  $('course-detail').hidden = career;
  const { best } = courseProgress(activeCourse.id);
  $('tv-venue').hidden = career || isSafety();
  if (!career && !isSafety()) {
    const slot = courseButtons.findIndex(button => button.dataset.course === activeCourse.id);
    $('tv-channel').textContent = 'CAM ' + String(slot + 1).padStart(2,'0');
    $('tv-venue-name').textContent = activeCourse.name;
    $('tv-record').textContent = best ? 'Personal best  /  ' + fmt(best) : 'First attempt';
    $('overdrivebtn').querySelector('.od-tab').textContent = Overdrive.hasSave() ? 'Continue tour' : 'Perk tour';
  }
  $('course-goals').innerHTML = isSafety() ? Safety.previewHTML(activeCourse.id) : challengesChipHTML(activeCourse.id, best);
  const dailyHome = $('daily-home');
  if (dailyHome) {
    dailyHome.hidden = career || isSafety();
    dailyHome.innerHTML = !career && !isSafety() ? Daily.previewHTML() : '';
  }
  Premiere.previews();
  if (!isSafety()) Contracts.bindPreview($('course-goals'), activeCourse.id);
  const dailyButton = dailyHome?.querySelector('#dailybtn') || $('dailybtn');
  if (dailyButton) dailyButton.onclick = () => { Home.close(); if (Career.viewing || mode !== 'arcade') chooseMode('arcade'); startDailyShift(); };
  $('gearbtn').hidden = false;
  TrialSkills.pick();
  Home.refresh(career);
  Themes.sync();
  $('schoolbtn').hidden = career || isSafety();
  $('lane-party').hidden = career || isSafety() || activeCourse.id !== 'bowling';
  $('gearbtn').querySelector('[data-gear-balance]').textContent = Gear.balance();
  const startLabel = career ? 'Start contract' : isSafety() ? 'Start trial' : 'Crash now';
  $('startbtn').textContent = startLabel;
  $('startbtn').setAttribute('aria-label', career ? `${startLabel}: ${Career.selected.name}` : `${startLabel} at ${activeCourse.name}`);
  $('learnbtn').hidden = career;
  $('learnbtn').textContent = 'Controls';
  $('learnbtn').setAttribute('aria-label', 'Learn the controls');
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
    selectCourse(id); buildPhysics(); positionIdleRider(); activeCourse.enter?.();
    G.cam.snap = true;
    Warm.soon();
  }
  updateHudCourse();
  placeCheckpointMarker();
  updateCoursePicker();
}
function cycleCourse(direction) {
  const filtered=$('course-picker').classList.contains('unfinished');
  const available = courseButtons.filter(button => !button.disabled && !button.hidden && !button.classList.contains('cat-hidden') && !(filtered && button.classList.contains('mastered')));
  const focused=filtered && available.includes(document.activeElement) ? document.activeElement.dataset.course : activeCourse.id;
  const current = available.findIndex(button => button.dataset.course === focused);
  const index = (current + direction + available.length) % available.length;
  chooseCourse(available[index].dataset.course);
  return available[index];
}
for (const button of courseButtons) button.onclick = () => { if (Drill.active && button.dataset.course !== Drill.active.course) Drill.end(); chooseCourse(button.dataset.course); Home.close(true); };
$('course-picker').addEventListener('keydown', event => {
  if (event.code !== 'ArrowLeft' && event.code !== 'ArrowRight') return;
  event.preventDefault();
  event.stopPropagation();
  cycleCourse(event.code === 'ArrowRight' ? 1 : -1).focus();
});
function openCoursePicker(focus = false) {
  Retake.clear();
  pinnedGoal = null;
  if(typeof Studio!=='undefined') Studio.leave();
  if(typeof Party!=='undefined') Party.leave();
  DoubleTake.leave?.();
  Hall.leave(); PressClub.hide();
  Cascade.hide();
  Dispatch.leave();
  DoubleTake.reset();
  Rescue.abandon(); TrialSkills.leave(); StuntSchool.leave(); Rebound.hide(); Aftertouch.hide(); LaneParty.leave(); SFX.endLines();
  Circuit.leave(); CrashKit.clearCarry();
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
  Object.assign(G.cam, { snap: true, manualView: null, userYaw: 0, userPitch: 0, zoom: 1 });
  showLayer('report', false); $('hud').classList.add('hidden');
  $('huckCue').hidden = true; $('touch-controls').hidden = true; $('safety-dashboard').hidden = true;
  aimArrow.visible = false; aimPips.visible = false; huckStrip.visible = false;
  showLayer('title', true);
  $('settingsbtn').hidden = false;
  updateCoursePicker(); updateHudCourse();
  titleAchievements();
  placeCheckpointMarker();
  if (focus) {
    const selected = Career.viewing
      ? $('career-board').querySelector('[data-contract][aria-pressed="true"]')
      : $('venue-change');
    (selected || $('startbtn')).focus({ preventScroll: true });
  }
}
function enableGameAudio() {
  if (!AU.ctx) {
    try { AU.init(); } catch (error) { console.warn('Audio unavailable', error); }
    AU.setVolume(settings.volume / 100); SFX.load();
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
  Arrival.play();
}
$('startbtn').onclick = begin;
$('learnbtn').onclick = () => {
  enableGameAudio();
  if (isSafety() && !Tutorial.pendingSafety()) openSettings('help');
  else Tutorial.start(true);
};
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
$('partybtn').onclick = () => {
  Home.route('arcade');
  chooseCourse('bowling');
  $('lane-party').scrollIntoView({ block: 'nearest' });
  $('lane-party').querySelector('[data-bowlers]').focus({preventScroll: true});
};
$('overdrivebtn').onclick = () => Circuit.overdriveMenu($('overdrivebtn'));
$('tab-overdrive')?.addEventListener('click', () => { Home.close(); Circuit.overdriveMenu($('tab-overdrive')); });
$('party-open')?.addEventListener('click', () => { Home.close(); if (Career.viewing) chooseMode('arcade'); Party.open(); });
function startDailyShift() {
  const plan = Daily.begin();
  chooseCourse(plan.course);
  begin();
}
function retryFromReport() {
  if (Circuit.overdrive) { $('tour-next')?.click(); return; }
  const ironAction = $('ironagain') || $('ironnext');
  if (ironAction) ironAction.click();
  else startRun();
}
function actionDown() {
  G.actionHeld = true;
  if (G.state === 'title') begin();
  else if (G.state === 'aim' && !G.charging) { G.charging = true; G.charge = Retake.charge(); G.chargeDir = 1; }
  else if (Dispatch.active && (G.state === 'rolling' || G.state === 'ragdoll')) {
    if (Dispatch.active.id === 'save' && G.state === 'ragdoll') G.wantsBrace = true;
  }
  else if (Circuit.care && G.state==='rolling' && flightStage() && G.riderAttached){
    if(RUN.sendCart)return;
    RUN.sendCart=true;
    updateSafetyRide();
    HUD.pop('CART RELEASE SET','splits at the edge · brace in flight');
  }
  else if (isSafety() && G.state === 'rolling' && flightStage() && G.riderAttached) {
    // Arcade habit: Space bails. Safety has no bail, and a brace held from here would tire before the landing
    if (!G.seatNudged) { G.seatNudged = true; HUD.pop('NOT YET', 'no bailing in Safety · you fly out at the edge'); }
  }
  else if (isSafety() && (G.state === 'rolling' || G.state === 'ragdoll')) G.wantsBrace = true;
  else if (G.state === 'rolling') bailPress();
  else if (G.state === 'ragdoll') {
    G.wantsFlail = Rebound.press() || !Crashdown.press();
  }
  else if (G.state === 'settle' && G.endT > 0.35) G.reportPending = true;
  else if (G.state === 'report') retryFromReport();
}
function actionUp() {
  if (G.actionHeld) Crashdown.release();
  if (G.actionHeld && flightInput.held && (G.state === 'ragdoll' || (G.state === 'rolling' && G.bailQueued))) {
    flightInput.release(steerInput(), foreAftInput());
  }
  G.actionHeld = false;
  G.wantsBrace = G.wantsFlail = false;
  if (G.state === 'aim' && G.charging) { G.charging = false; launch(); }
}
// Switch menu hints back as soon as a player returns from the controller.
function leavePadHints() {
  if (!G.padSeen) return;
  G.padSeen = false;
  if (G.state === 'aim' && !isSafety() && !Dispatch.active) updateArcadeAim();
  updateTouchControls();
  updateControlTip();
}
addEventListener('pointerdown', leavePadHints, {capture:true, passive:true});
addEventListener('keydown', e => {
  leavePadHints();
  if ($('setup-library')?.open) return;
  if ((typeof Studio!=='undefined'&&Studio.visible)||(typeof Party!=='undefined'&&Party.visible)||DoubleTake.menuOpen||Hall.visible || BadTV.visible || Dispatch.visible || G.splash || Scout.active || Circuit.open || StuntSchool.visible) return;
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
  if (Roster.visible || DoubleTake.active || Replay.key(e) || Gear.isOpen() || Stats.isOpen() || pauseDialog.open || e.altKey || e.metaKey || e.ctrlKey) return;
  if (Premiere.visible) return;
  if (G.state==='title' && Home.catalog && !document.querySelector('dialog[open]')) {
    if(e.code.startsWith('Arrow')){
      e.preventDefault();UI.move((e.code==='ArrowRight')-(e.code==='ArrowLeft'),(e.code==='ArrowDown')-(e.code==='ArrowUp'));return;
    }
    if(e.code==='Space'&&!e.target.closest?.('button')){e.preventDefault();return}
  }
  if (e.code === 'Escape' && G.state === 'title' && Home.close(true)) { e.preventDefault(); return; }
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (!e.repeat) { e.preventDefault(); if (G.state === 'report') openCoursePicker(true); else openSettings(); }
    return;
  }
  const editing = e.target instanceof Element && e.target.matches('button,input,select,textarea,summary');
  if (editing && (e.target.matches('input,textarea,select') || e.code==='Space' || e.code.startsWith('Arrow'))) return;
  const code = Bindings.code(e.code);
  if (!code) { if (e.code==='Space' && isDriving()) e.preventDefault(); return; }
  if (isDriving() && code.startsWith('Arrow')) e.preventDefault();
  if (Dressing.key(e)) return;
  G.keys[code] = true;
  rememberFlightDirection();
  if (e.repeat) return;
  if (code === 'Space') { e.preventDefault(); actionDown(); }
  if (code === 'KeyR') {
    if (G.state === 'report') retryFromReport();
    else if (G.state !== 'title' && !Circuit.overdrive) startRun();
  }
});
addEventListener('keyup', e => {
  const code = Bindings.code(e.code);
  if (!code) return;
  const wasPressed = G.keys[code];
  G.keys[code] = false;
  if (code === 'Space' && wasPressed && !pauseDialog.open && !Replay.active) actionUp();
});
addEventListener('blur', () => {
  cancelInput();
  if (!pauseDialog.open && !Gear.isOpen() && !Stats.isOpen() && ['rolling', 'ragdoll', 'settle'].includes(G.state)) openSettings();
});
document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelInput(); quietBeds(); } });
const touchPresses = new Map();
for (const button of document.querySelectorAll('[data-drive]')) {
  const code = button.dataset.drive;
  button.onpointerdown = e => {
    e.preventDefault();
    if (pauseDialog.open || !isDriving() || touchPresses.has(code)) return;
    touchPresses.set(code, e.pointerId);
    button.setPointerCapture(e.pointerId);
    G.keys[code] = true; rememberFlightDirection();
    if (code === 'Space') { actionDown(); }
  };
  const release = (e, launchIfCharging) => {
    if (touchPresses.get(code) !== e.pointerId) return;
    touchPresses.delete(code);
    G.keys[code] = false;
    if (code === 'Space') {
      if (launchIfCharging) { actionUp(); if (simpleArcade() && G.state==='ragdoll') updateTouchControls(); }
      else {
        flightInput.reset(); Crashdown.cancel();
        G.charging = false; G.actionHeld = false; G.wantsBrace = G.wantsFlail = false;
        if (G.state === 'aim') G.charge = 0;
        if (G.state==='ragdoll' && simpleArcade()) updateTouchControls();
      }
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
  const style=!!RUN?.style, directions=falling || (style && G.state==='rolling');
  $('touch-controls').classList.toggle('airborne', directions);
  $('touch-controls').classList.toggle('flight-style', falling && style);
  $('touch-controls').classList.toggle('auto-pose', falling && simpleArcade() && !StuntSchool.current && !RUN?.odKit);
  $('touch-forward').hidden = !directions;
  $('touch-back').hidden = !directions;
  const downhill = isSafety() && G.state === 'rolling' && ['garage','ramp'].includes(activeCourse.id);
  $('touch-controls').classList.toggle('downhill', downhill);
  $('touch-brake').hidden = !(G.state==='rolling'&&isSafety() || falling&&(Circuit.care||style));
  $('touch-brake').textContent=falling ? Circuit.care?'Recover':'Pose' : 'Brake';
  const bounceOpen = Rebound.available();
  $('touch-action').textContent = G.state === 'aim' ? (isSafety() ? 'Push' : 'Hold to charge') : isSafety() ? (G.state === 'rolling' && flightStage() ? Circuit.care?'Send cart':'Brace in the air' : downhill ? 'Brace' : 'Hold to brace') : G.state === 'rolling' ? 'Bail' : bounceOpen ? 'Bounce!' : $('touch-action').classList.contains('slam-ready') ? 'Slam' : 'Hold to flail';
  if (isSafety()) {
    if (Dispatch.active) Dispatch.touch();
    $('title-controls').innerHTML = `Hold <kbd>${pushKey()}</kbd> and release to start rolling. Your rider stays seated until a drop or impact throws them out.`;
    return;
  }
  const charge = safetyKey('Space','A','Charge'), bail = safetyKey('Space','A','Bail');
  $('title-controls').innerHTML = `Hold <kbd>${charge}</kbd> to launch · Tap <kbd>${bail}</kbd> on orange to bail · Tap <kbd>${safetyKey('Space','A','Bounce')}</kbd> on impact to bounce.`;
}
$('touch-report').onclick = () => {
  if (G.state === 'settle' && G.endT > 0.35 && !pauseDialog.open) G.reportPending = true;
};
coarsePointer.addEventListener('change', updateTouchControls);
function pollGamepad(dt) {
  const pad = Array.from(navigator.getGamepads?.() || []).find(p => p?.mapping === 'standard');
  if (!pad) {
    if (padOwnsCharge) {
      flightInput.reset(); Crashdown.cancel();
      padOwnsCharge = false; G.charging = false; G.actionHeld = false; G.wantsBrace = G.wantsFlail = false;
      if (G.state === 'aim') G.charge = 0;
    }
    if (previousPad.length) leavePadHints();
    padSteer = 0; padForward = 0; padBrake = false; previousPad = [];
    return;
  }
  const pressed = pad.buttons.map(button => button.pressed);
  const just = i => pressed[i] && !previousPad[i];
  if (Arrival.active && (pressed.some((_, i) => just(i)) || pad.axes.some(a => Math.abs(a) > .5))) Arrival.skip();
  if ($('setup-library')?.open) { Dressing.setupPad(just); previousPad=pressed; return; }
  if (!G.padSeen && pressed.some(Boolean)) {
    G.padSeen = true;
    updateTouchControls(); updateControlTip();
    // A display frame may poll the pad before the next 60 Hz simulation tick.
    if (G.state === 'aim' && !Dispatch.active) {
      if (isSafety()) updateSafetyAim(); else updateArcadeAim();
    }
  }
  // splash: any button starts
  if (G.splash) { if (pressed.some((p, i) => p && !previousPad[i])) G.splashDismiss?.(); previousPad = pressed; return; }
  if (Roster.visible) { Roster.pad(pad, pressed, just); previousPad = pressed; return; }
  if (DoubleTake.active) { DoubleTake.pad(pad,pressed,just,dt); previousPad=pressed; return; }
  if (BadTV.visible) { BadTV.pad(pad,pressed,just); previousPad=pressed; return; }
  if(typeof Studio!=='undefined'&&Studio.visible){Studio.pad(pad,pressed,just);previousPad=pressed;return;}
  if(typeof Party!=='undefined'&&Party.visible){Party.pad(pad,pressed,just);previousPad=pressed;return;}
  if(DoubleTake.menuOpen){DoubleTake.menuPad(pad,pressed,just);previousPad=pressed;return;}
  if (Hall.visible) { Hall.pad(pad,pressed,just); previousPad=pressed; return; }
  if (Premiere.visible) { Premiere.pad(pad,pressed,just); previousPad=pressed; return; }
  if (Dispatch.visible) { Dispatch.pad(pad,pressed,just); previousPad=pressed; return; }
  if (StuntSchool.visible) { StuntSchool.pad(pad, pressed, just); previousPad = pressed; return; }
  if (Circuit.open) { Circuit.pad(pad, pressed, just); previousPad = pressed; return; }
  if (Scout.active) { Scout.pad(pad, pressed, just); previousPad = pressed; return; }
  // menus: the d-pad and stick move focus, A presses, B backs out
  if (Gear.isOpen() || Stats.isOpen()) {
    UI.pad(pad, pressed, just);
    if (just(0)) UI.press();
    if (just(1) || just(9)) { Gear.close?.(); Stats.close(); }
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
      if(Home.catalog){
        if(just(1))Home.close(true);
        else if(just(9)||just(0))Premiere.refocus();
        previousPad=pressed;return;
      }
      if (just(1)) Home.close(true);
      else if (just(9)) begin();
      else if (just(8) || just(3)) openSettings();
      else if (just(2)) chooseMode(Career.viewing ? 'arcade' : 'career');
      else if (!isSafety() && challengesOpen && (just(4) || just(5))) Contracts.cyclePreview($('course-goals'), just(5) ? 1 : -1);
      else if (just(0)) begin();
      previousPad = pressed; return;
    }
    if (G.state === 'report') {
      if (just(1) || just(9)) openCoursePicker(true);
      else if (just(2)) $('replaybtn')?.click();
      else if (just(3) || just(0)) retryFromReport();
      previousPad = pressed; return;
    }
  }
  if (!Replay.active) {
    if (just(9)) openSettings();
    else if (just(2) && Tutorial.canContinue()) Tutorial.resumeSpeed();
    else {
      const move = orbitStick(pad, pressed, just, dt);
      if (move) { G.padSeen = true; liveOrbit(move); }
      const axis = pad.axes[0] || 0;
      padSteer = pressed[15] ? 1 : pressed[14] ? -1 : Math.abs(axis) > 0.24 ? axis : 0;
      const vertical = -(pad.axes[1] || 0);
      padForward = pressed[12] ? 1 : pressed[13] ? -1 : Math.abs(vertical) > 0.24 ? vertical : 0;
      padBrake = (pad.buttons[6]?.value ?? 0) > 0.3;
      rememberFlightDirection();
      if (just(0)) { padOwnsCharge = isDriving(); actionDown(); }
      if (padOwnsCharge && !pressed[0] && previousPad[0]) { padOwnsCharge = false; actionUp(); }
      if (just(3) && !Circuit.overdrive) startRun();
      Dressing.pad(just);
    }
  } else {
    UI.pad(pad, pressed, just);
    const move = orbitStick(pad, pressed, just, dt);
    if (move && !just(1) && !just(9)) Replay.orbit(move);
    if (just(1) || just(9)) $('replay-back').click();
    else if (just(0) && !UI.press()) $('replay-play').click();
    else if (just(2) && !$('replay-highlight').hidden) $('replay-highlight').click();
    else if (just(3)) $('replay-full').click();
    else if (just(5)) $('replay-clip').click();
    else if (just(4)) $('replay-postcard').click();
    else if (just(6)) $('replay-edit').click();
    else if (just(7)) $('replay-pin').click();
  }
  previousPad = pressed;
}
let drag = null;
canvas.addEventListener('pointerdown', e => { if (Replay.active && !Replay.orbiting) return; drag = { replay: Replay.active, x: e.clientX, y: e.clientY, id: e.pointerId }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', e => {
  if (drag?.id !== e.pointerId) return;
  if (drag.replay !== Replay.active) { drag = null; return; }
  const yaw = (drag.x - e.clientX) * .006, pitch = (e.clientY - drag.y) * .004;
  if (Replay.active) { if (Replay.orbiting) Replay.orbit({ yaw, pitch }); }
  else if (G.cam.manualView) liveOrbit({ yaw, pitch });
  else { G.cam.userYaw += yaw; G.cam.userPitch += pitch; }
  drag.x = e.clientX; drag.y = e.clientY;
});
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(event, e => { if (drag?.id === e.pointerId) drag = null; });
canvas.addEventListener('wheel', e => { if (!Replay.active) G.cam.zoom = clamp(G.cam.zoom * (1 + e.deltaY * 0.001), 0.45, 2.2); }, { passive: true });

// ---------- loop ----------
const runClock = createRunClock();
// Sample the last two simulation poses. Interpolation is strictly draw-only:
// the next physics tick, replay recorder and camera solver see exact poses.
const smoothNodes = [camera, cartGroup, ...ORDER.map(k => RV[k].g)].map(node => ({
  node, from: V3(), to: V3(), q0: new THREE.Quaternion(), q1: new THREE.Quaternion()
}));
let smoothReady = false, fastFrames = 0, poseTick = 0;
function renderRun(dt) {
  const alpha = runClock.alpha;
  // At 120 Hz the remainder alternates between 0 and .5. At 0 the
  // previous pose is correct. Snapping to the newest pose here judders.
  if (alpha > 0.999) {
    composer.render(dt);
    Guard.drawFeed();
    return;
  }
  for (const {node, from, to, q0, q1} of smoothNodes) {
    to.copy(node.position); q1.copy(node.quaternion);
    node.position.lerpVectors(from, to, alpha);
    node.quaternion.slerpQuaternions(q0, q1, alpha);
  }
  const movedProps = [];
  for (const p of propBodies) {
    const m = p.mesh, pose = p.smooth;
    if (!m?.visible || pose?.tick !== poseTick) continue;
    if (pose.from.distanceToSquared(m.position) < 1e-8 && 1 - Math.abs(pose.q0.dot(m.quaternion)) < 1e-7) continue;
    pose.to.copy(m.position); pose.q1.copy(m.quaternion);
    m.position.lerpVectors(pose.from, pose.to, alpha);
    m.quaternion.slerpQuaternions(pose.q0, pose.q1, alpha);
    movedProps.push(p);
  }
  try {
    MeshyRider.sync();
    Look.update();
    composer.render(dt);
    Guard.drawFeed();
  } finally {
    for (const {node, to, q1} of smoothNodes) {
      node.position.copy(to); node.quaternion.copy(q1);
    }
    for (const { mesh, smooth } of movedProps) {
      mesh.position.copy(smooth.to);
      mesh.quaternion.copy(smooth.q1);
    }
    camera.updateMatrixWorld();
    MeshyRider.sync();
  }
}
const flightHint = $('hint');
function measureFlightHint() {
  const bottom = parseFloat(getComputedStyle(flightHint).bottom) || 0;
  $('hud').style.setProperty('--flight-hint-top', (bottom + flightHint.offsetHeight) + 'px');
}
new ResizeObserver(measureFlightHint).observe(flightHint);
addEventListener('resize', measureFlightHint);
let initialSkin;
applySettings();
openCoursePicker();
updateTouchControls();
let last = performance.now();
let simClock = 0;
let sceneDirty = true;
Dressing.openShared();
addEventListener('resize', () => sceneDirty = true);

// the Wardrobe's fitting room: while its tab is open on the title, the camera circles the seated rider (and holds
// still with reduced motion). On a wide screen the view shifts left so the rider stands clear of the shop.
const fitting = { on: false, a: 0, saved: null, at: new THREE.Vector3(), q: new THREE.Quaternion(), f: new THREE.Vector3() };
function fittingRoom(dt) {
  const { at } = fitting;
  RV.chest.g.getWorldPosition(at);
  if (!fitting.on) {
    fitting.on = true;
    fitting.saved = { p: camera.position.clone(), q: camera.quaternion.clone(), fov: camera.fov };
    fitting.f.set(0, 0, 1).applyQuaternion(RV.chest.g.getWorldQuaternion(fitting.q));
    fitting.a = Math.atan2(fitting.f.x, fitting.f.z) + 0.75;   // a three-quarter view from the front
    document.body.classList.add('fitting');
  } else if (!settings.motion) fitting.a += dt * 0.32;
  const shop = document.querySelector('.gear-shop'), w = canvas.clientWidth, h = canvas.clientHeight;
  const far = w > 640 ? 2.7 : 3.4;   // room above the head for a cone or an IV bag, more on a tall phone screen
  camera.position.set(at.x + Math.sin(fitting.a) * far, at.y + 0.62, at.z + Math.cos(fitting.a) * far);
  camera.lookAt(at.x, at.y + 0.3, at.z);
  camera.fov = 42;
  if (w > 640 && shop) camera.setViewOffset(w, h, (shop.getBoundingClientRect().width + 24) / 2, 0, w, h);
  else camera.clearViewOffset();
  camera.updateProjectionMatrix();
  Outfits.update(dt);
  composer.render(dt);
}
function leaveFitting() {
  if (!fitting.on) return;
  fitting.on = false;
  camera.position.copy(fitting.saved.p); camera.quaternion.copy(fitting.saved.q); camera.fov = fitting.saved.fov;
  camera.clearViewOffset(); camera.updateProjectionMatrix();
  document.body.classList.remove('fitting');
  sceneDirty = true;
}

function frame(now) {
  requestAnimationFrame(frame);
  // A slow boot can leave the first RAF stamped before initialization.
  // Negative time would turn a zero X-ray timer on and overdrive the grade.
  if(!window.FF?.manualFrames&&!pauseDialog.open&&!Roster.visible)AutoVideo.sample(now-last);
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = Math.max(last, now);
  if (window.FF?.manualFrames) return;
  pollGamepad(dt);
  if (Roster.visible) { Roster.frame(now); return; }
  if (pauseDialog.open && Scout.active) {
    update(dt);
    composer.render(dt);
    return;
  }
  if (!pauseDialog.open) Tutorial.update(dt);
  // the report freezes the scene, except while the medic is still on her way over or checking on the rider
  // (and the car wash attendant, still jogging over to make his call, and the guard with his ticket)
  const medicTail = G.state === 'report' && !Replay.active && !pauseDialog.open && !Gear.isOpen() && (Medic.busy || Attendant.busy || Guard.busy);
  // the Wardrobe tab: a fitting room on the title, or one redraw of the frozen scene when an outfit changes
  if (Gear.tab() === 'wardrobe' && !pauseDialog.open) {
    if (G.state === 'title' && G.riderAttached) { fittingRoom(dt); return; }
    if (sceneDirty) { composer.render(0); sceneDirty = false; return; }
  }
  leaveFitting();
  // Only redraw the frozen report while the actual rider is talking.
  if (G.state==='report' && !Replay.active && !DoubleTake.active && MeshyRider.speaking) {
    MeshyRider.sync();
    sceneDirty = true;
  }
  if (pauseDialog.open || Gear.isOpen() || Stats.isOpen() || (G.state === 'report' && !DoubleTake.active && !Replay.playing && !sceneDirty && !medicTail)) { Music.stop(); ImpactSound.stop(); return; }
  if (medicTail) { if (Medic.busy) Medic.update(dt); Attendant.update(dt); if (Guard.busy) Guard.update(dt); }
  // Avoid adding a tick of latency to normal 60 Hz displays.
  fastFrames = clamp(fastFrames + (dt > 0 && dt < .014 ? 1 : -1), 0, 8);
  const advanced = update(dt, fastFrames < 3);
  if (fastFrames >= 3 && smoothReady && !settings.motion && !Replay.active && !DoubleTake.active) {
    renderRun(dt); sceneDirty = false;
  } else if (advanced || sceneDirty) { composer.render(dt); Guard.drawFeed(); sceneDirty = false; }
}
function bodySpeed(body) {
  const v = body.linvel();
  return Math.hypot(v.x, v.y, v.z);
}
function runTick(dt) {
  const state = G.state;
  for (const {node, from, q0} of smoothNodes) {
    from.copy(node.position); q0.copy(node.quaternion);
  }
  // Capture only moving-capable props on high-refresh displays. Scope the
  // sample to this physics world and tick so a re-shown mesh cannot streak.
  poseTick++;
  if (fastFrames >= 3 && !settings.motion && state !== 'aim') for (const p of propBodies) {
    if (!p.mesh?.visible || (p.pr?.fixed && !p.pr.fairBell)) continue;
    const pose = p.smooth ??= { from: V3(), to: V3(), q0: new THREE.Quaternion(), q1: new THREE.Quaternion() };
    pose.from.copy(p.mesh.position); pose.q0.copy(p.mesh.quaternion);
    pose.tick = poseTick;
  }
  // Half a normal tick advances one 120 Hz physics step instead of two.
  // Keep the bail span, load timer and rolling timeout in simulation time.
  const focus = state === 'rolling' && (G.bailFocusActive || Retake.practice) && !G.bailQueued;
  updateFrame(focus ? dt / 2 : dt);
  smoothReady = state === G.state && (state === 'rolling' || state === 'ragdoll' || state === 'settle');
  return G.state !== 'report' && G.state !== 'title' && !Replay.active && !DoubleTake.active;
}
function update(dt, paceDisplay = false) {
  // Preview only the camera and scenery. Leave the paused run and its clock untouched.
  if (pauseDialog.open && Scout.active) {
    Scout.view(dt);
    if (activeCourse.id === 'mall') Mall.flowWater(dt);
    return true;
  }
  // One warm-up slice per display frame, even after a missed frame.
  if (!DoubleTake.active && !pauseDialog.open && !Gear.isOpen() && !Stats.isOpen()) warmWhenQuiet();
  if (G.state === 'title' || G.state === 'report' || Replay.active || DoubleTake.active) {
    runClock.reset(); smoothReady = false;
    updateFrame(dt);
    return true;
  }
  if (pauseDialog.open || Gear.isOpen() || Stats.isOpen()) return false;
  return runClock.advance(dt, runTick, paceDisplay) > 0;
}
function updateFrame(dt) {
  if (DoubleTake.active) { DoubleTake.update(dt); return; }
  if (pauseDialog.open || Gear.isOpen() || Stats.isOpen()) return;
  Outfits.update(dt);
  if (Replay.active) { Replay.update(dt); Look.update(dt); return; }   // ground shadows follow the replayed pose
  if (G.state === 'report') return;
  Lighting.tick(dt, !Retake.practice && ['aim', 'rolling', 'ragdoll', 'settle'].includes(G.state), G.state === 'aim');
  simClock += dt; const t = simClock;
  // time scale (hit-stop, slow motion)
  if (G.hitStop > 0) { G.hitStop -= dt; G.timeScale = 0.02; }
  else {
    const baseAir = (isSafety() ? Gear.airSlow() : Mutators.airSlow()) ?? undefined;
    const airScale = firstFlightScale(G.state === 'ragdoll' && simpleArcade(), G.flightSeconds, baseAir);
    if (G.state === 'ragdoll') G.flightSeconds += dt;
    const impact = G.slowT > 0 ? G.slowScale : 1, air = Aerial.timeTarget(settings.airSlow, airScale), target = Math.min(impact, air);
    if (air < 0.95 && !G.airSlowCue) { G.airSlowCue = true; SFX.bulletTime(baseAir != null && baseAir < 0.5); }
    // impacts snap into slow motion; air time glides in, and hands back full speed quickly so the landing still hits hard
    const rate = target < G.timeScale ? (impact <= air ? 30 : 7) : (G.slowT > 0 ? 3.5 : 10);
    G.timeScale = damp(G.timeScale, target, rate, dt);
  }
  G.timeScale = Math.min(G.timeScale, Tutorial.scale());
  if (G.slowT > 0 && (G.slowT -= dt) <= 0) G.slowScale = 1;
  G.slowCool -= dt; G.focusT -= dt; G.xrayT -= dt; G.painT -= dt; G.xrayCool -= dt;
  if (G.state === 'title' && G.riderAttached && !settings.motion) poseRiderInCart(0, idlePose(simClock));
  if (G.state !== 'title') {
    if (G.state === 'aim' && G.charging && !Retake.delay(dt)) { G.charge += G.chargeDir * dt * chargeRate(simpleArcade()); if (G.charge >= 1) { G.charge = 1; G.chargeDir = -1; } if (G.charge <= 0) { G.charge = 0; G.chargeDir = 1; } }
    if (G.state === 'aim') {
      const st = Dispatch.active ? 0 : steerInput();
      if (st) G.aimYaw = clamp(G.aimYaw - st * dt * 0.7, -(activeCourse.aimMax ?? AIM_MAX), activeCourse.aimMax ?? AIM_MAX);
      if (isSafety()) updateSafetyAim();
      const q = aimQuat(G.aimYaw);
      cartBody.setTranslation({ x: activeCourse.start.x, y: activeCourse.start.y + 0.002, z: activeCourse.start.z }, true); cartBody.setRotation(q, true);
      cartBody.setLinvel({ x: 0, y: 0, z: 0 }, true); cartBody.setAngvel({ x: 0, y: 0, z: 0 }, true);
      aimArrow.visible = true; aimArrow.position.set(activeCourse.start.x, activeCourse.start.y + 0.015, activeCourse.start.z); aimArrow.rotation.y = G.aimYaw;
      aimArrow.children[0].material.color.setHex(isSafety() ? 0x9affbf : 0xffd451);
      aimArrow.children[0].material.opacity = settings.motion ? 0.93 : 0.91 + 0.075 * Math.sin(t * 5);
      if (!aimPips.visible || st) updateAimPips();
      aimPips.visible = true;
    } else { aimArrow.visible = false; aimPips.visible = false; }
    // Aiming is a preview. Neither Rapier contacts nor hazard timers may
    // depend on how long somebody reads the instructions before launching.
    if (G.state === 'aim') {
      const prompt = $('charge-prompt');
      if (prompt) setHudText(prompt, chargePrompt());
      HUD.charge(G.charge);
      // Charge and steering are visual poses. The release always starts
      // from the ride's authored anchors, even on a very short tap.
      poseRiderInCart();
    } else {
      physicsStep(dt * G.timeScale);
      flushImpactRumble();
    }
    if (G.state === 'rolling' && (G.releaseT += dt) > (activeCourse.rideRamps ? activeCourse.rollTime ?? 12 : 7)) releaseRider(false, 'timeout');
    if (G.state === 'rolling' && activeCourse.rideRamps) {
      // rolled to a stop on the lower level with the rider still aboard: the run ends there
      const v = cartBody.linvel(), p = cartBody.translation();
      G.parkT = Math.hypot(v.x, v.y, v.z) < 0.45 && p.z > activeCourse.lip ? G.parkT + dt * G.timeScale : 0;
      if (G.parkT > 1) {
        RUN.parked = true; G.state = 'settle'; updateTouchControls(); G.endT = 0; G.titleT = 0;
        if (isSafety()) {
          const reached = Safety.reached(activeCourse.id, RUN, G.furthestZ);
          HUD.pop(reached ? 'LINE CROSSED' : 'LINE MISSED', reached ? 'rider stayed seated' : 'finish between the posts');
          $('hint').classList.add('fade-out');
        } else HUD.pop('PARKED IT', 'the cart stopped. so did the fun');
      }
    }
    updateBailCue();
    // The first landing outside the course gets its banner once any fracture close-up has cleared.
    if (G.outfieldPop > 0 && !(G.cut?.t > 0) && (G.outfieldPop -= dt) <= 0 && RUN.outfield)
      HUD.pop(RUN.outfield.toUpperCase(), RUN.outfield === 'Man Overboard' ? 'the buffet is that way' : 'landed clean off the course');
    if (G.state === 'ragdoll') {
      G.releaseT += dt * G.timeScale;
      RUN.maxAir = Math.max(RUN.maxAir, G.simT - RUN.lastContact);
      if(G.simT-RUN.lastContact>=.65)SFX.descend(G.simT-RUN.lastContact,RB.chest.linvel().y);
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
    // the report waits a moment longer (a second at most) while the guard comes over to write his ticket
    const settleFor = G.react && G.react.kind !== 'ko' ? 1.8 : 1.1;
    const reporting = G.state === 'settle' && (G.endT += dt) > settleFor && !(Guard.citing && G.endT < settleFor + 1);
    if (reporting) G.reportPending = true;
    // HUD score + combo
    if (RUN) {
      RUN.comboT -= dt * G.timeScale; if (RUN.comboT <= 0) RUN.chain = 0;
      if (!isSafety() && RUN.chain > 0) RUN.peakCombo = Math.max(RUN.peakCombo || 1, comboMult());   // the Medical File's best combo
      G.shownScore = damp(G.shownScore, Circuit.stunt?Style.score():RUN.score, 8, dt);
      if (Dispatch.active) Dispatch.guide();
      else if (isSafety()) {
        const burden = Safety.burden(RUN);
        setHudText($('score'), Circuit.care ? Circuit.liveHp()+' HP' : `${safetyCondition(burden)}%`);
        updateSafetyDashboard(burden);
      } else setHudText($('score'), LaneParty.active ? `${RUN.pinCount ?? 0}/10` : fmt(G.shownScore + 0.4));
      const on = !isSafety() && !LaneParty.active && RUN.chain > 0 && comboMult() > 1.01;
      $('combo').classList.toggle('on', on); $('combobar').classList.toggle('on', on);
      if (on) { $('combo').firstChild.nodeValue = '×' + comboMult().toFixed(2).replace(/0$/, '') + ' '; $('combobar').firstChild.style.transform = `scaleX(${clamp(RUN.comboT / 1.8, 0, 1)})`; }
      updateHype(dt);
      updateGhostLine();
      Rebound.draw(); Aftertouch.draw();
      if (Circuit.overdrive) Circuit.hud();
      if(RUN.style||Circuit.care){
        const label=RUN.style?Style.label():RUN.coverUntil>G.simT?'SHIELDED':RUN.sent&&RUN.cartWrecks?'CART WRECKED':'';
        setHudText($('style-line'),label);$('style-line').hidden=!label;
      }
      const trick = isSafety() || G.state !== 'ragdoll' ? '' : Tricks.pending();
      if ($('trickline').textContent !== trick) { $('trickline').textContent = trick; $('trickline').hidden = !trick; }
    }
  }
  // audio beds
  if (AU.ctx) {
    const sp = G.state === 'ragdoll' || G.state === 'settle' ? bodySpeed(RB.chest) : 0;
    const cv = cartBody.linvel(), cs = Math.hypot(cv.x, cv.z);
    AU.wind.g.gain.value = damp(AU.wind.g.gain.value, clamp((sp - 2) / 12, 0, 0.5) * G.timeScale, 6, dt);
    Feedback.rolling(dt, G.state === 'rolling' ? cs : 0, G.braking);
    const onWheels = (G.state === 'rolling' || G.state === 'ragdoll') && cartBody.translation().y > -1, ride = Vehicles.current.id, ownRoll = SFX.hasRoll(ride);
    // a ride with its own rolling loop keeps a little synth rattle underneath for grit
    AU.rattle.g.gain.value = damp(AU.rattle.g.gain.value, onWheels ? clamp(cs / 14, 0, 0.18) * (ownRoll ? 0.35 : 1) * (0.6 + Math.random() * 0.4) : 0, 10, dt);
    SFX.rideRoll(ride, onWheels ? clamp((cs - 0.5) / 11, 0, 1) * 0.55 * G.timeScale : 0, clamp(0.8 + cs / 30, 0.8, 1.25) * (G.timeScale < 0.9 ? 0.7 : 1));
    SFX.bed(activeCourse.bed ?? '', 0.2);
    AU.lp.frequency.value = damp(AU.lp.frequency.value, G.timeScale < 0.5 && G.slowT > 0 ? 900 : G.timeScale < 0.9 ? 2600 : 18000, 8, dt);
    Music.update(G.state, G.charge, RUN?.hype ?? 0);
    ImpactSound.update(dt, G.state, cs, ride, G.state === 'rolling' && brakeInput() ? 1 : 0, G.charge);
  }
  // x-ray + grading
  G.xray = damp(G.xray, G.xrayT > 0 && !Crashdown.showingWave() ? 1 : 0, G.xrayT > 0 ? 12 : 4, dt);
  setXray(G.xray > 0.35);
  $('xtag').style.opacity = G.xray > 0.35 ? 1 : 0;
  G.flash = damp(G.flash, 0, 6, dt); G.shake = damp(G.shake, 0, 5, dt); G.kickT = Math.max(0, (G.kickT || 0) - dt);
  const U = grade.uniforms;
  U.uTime.value = t; U.uXray.value = G.xray; U.uFlash.value = settings.motion ? 0 : G.flash; U.uAber.value = settings.motion ? 0 : clamp(G.shake * 0.8 + (1 - G.timeScale) * 0.12, 0, 0.6) * (1 - G.xray * 0.8);
  const rs = G.state === 'ragdoll' ? bodySpeed(RB.chest) : 0;
  U.uRadial.value = settings.motion ? 0 : damp(U.uRadial.value, clamp((rs - 8) / 10, 0, 1) * 0.35 + (G.timeScale < 0.5 ? 0.2 : 0), 4, dt) * (1 - G.xray);
  U.uSpeedLines.value = settings.motion ? 0 : damp(U.uSpeedLines.value, G.state === 'ragdoll' ? clamp((rs - 9.5) / 8, 0, 1) : 0, 7, dt) * (1 - G.xray * 0.7);
  if (G.xray < 0.05) { U.uImpactUV.value.lerp(_v.set(0.5, 0.5, 0), 1 - Math.exp(-6 * dt)); }
  U.uSat.value = 1.06 - (1 - G.timeScale) * 0.1; U.uSlow.value = 1 - G.timeScale;
  bloom.strength = 0.32 + G.xray * 0.15; bloom.threshold = 0.95 + G.xray * 3.0;
  // One prediction on the fixed tick. Pose, camera and the landing
  // guide all use this same tick's position, even with the guide hidden.
  Aerial.draw(dt, settings.landingGuide, G.xrayOn);
  syncBodies(false, G.state === 'aim' || G.state === 'title' ? dt : dt * G.timeScale);
  animateExpression(G.state === 'aim' || G.state === 'title' ? t : G.simT); updateCamera(dt); Aerial.dodge(); Trails.update(dt); Crowd.update(dt); Backdrop.update(dt); Look.update(dt); Ambient.update(dt); updateFX(dt, dt * G.timeScale, t);
  Feedback.update(dt, settings.motion, G.xrayOn);
  SafetyAir.drawRing(G.xrayOn); updateLandHint(); SafetyMat.update(dt, t); Medic.update(dt); Guard.update(dt); Attendant.update(dt); Wind.update(dt);
  if (Dispatch.active) Dispatch.animate();
  else Ghost.update();
  if(typeof Party!=='undefined'&&Party.active)Party.update();
  Themes.update(dt * G.timeScale);
  activeCourse.update?.(dt);
  Destruction.update(); Cascade.update();
  if (['rolling', 'ragdoll', 'settle'].includes(G.state)) Replay.record(dt);
  if (G.reportPending) { G.reportPending = false; G.state = 'report'; showReport(); if (!Retake.practice) Lighting.flush(); }
}
requestAnimationFrame(frame);
// ---------- splash: warm up shaders, then wait for a key so the title arrives with sound ----------
await __bootStep(0.92, 'Warming up the shaders…');
if (initialSkin) {
  // Give the selected rider a chance to arrive under the splash, even on a cold cache.
  await Promise.race([initialSkin, new Promise(resolve => setTimeout(resolve, 2500))]);
}
try { renderer.compile(scene, camera); composer.render(1 / 60); Warm.soon(); } catch (error) { console.warn('Shader warm-up skipped', error); }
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
    if(typeof Party!=='undefined'&&location.hash.startsWith('#ffghost='))setTimeout(()=>Party.invite(),0);
    if(location.hash.startsWith("#ff190="))setTimeout(()=>Hall.invite(),0);
    $('title').inert = false; $('settingsbtn').inert = false; canvas.inert = false;
    titleAchievements(skip ? 300 : 900);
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
// soft contact shadows under the ride, and under the rider once thrown clear of it
const RIDE_CONTACT = { cart: 0.55, wheelchair: 0.45, wagon: 0.6, chair: 0.42, gurney: 0.8, scooter: 0.58 };
Look.contact.add(cartGroup, () => RIDE_CONTACT[Vehicles.current.id] ?? 0.55, 'ride');
Look.contact.add(RV.pelvis.g, 0.34, 'rider', { rest: 0.12, when: () => !(Replay.active ? Replay.riderAttached : G.riderAttached) });
window.FF = { Arrival, Scenery, RampArt, ChainReaction, spawnText, groundAt, RiderStudio, RiderMotion, get cachedCourses(){ return [...courseCache.keys()]; }, THREE, Wreck, PressClub, AutoVideo, get Studio(){return Studio}, get Party(){return Party}, Hall, BadTV, Freestyle, Cascade, Dispatch, Themes, DoubleTake, Rescue, Bowling, Barn, CrashKit, Aftertouch, TrialSkills, StuntSchool, Banter, Style, Airport, Destruction, Circuit, Warm, courseChallenges, Look, Ambient, MAT, macroVar, antialiasPass, icon, RV, Wardrobe, Outfits, chooseRide, Stats, Toast, setXray, setRiderStyle: rider => { settings.rider = rider; applySettings(); }, Rank, SaveFile, Friends, refreshTitle: () => updateCoursePicker(), get courseGroup() { return courseGroup; }, get STATIC() { return STATIC; }, setFace, get face() { return currentFace; }, CalledShot, Dressing, SafetyMat, Medic, Guard, Attendant, Fans, Drill, Wind, Scars, get texts() { return FX.texts; }, Tutorial, UI, Career, Backdrop, Lighting, SafetyAir, Iron, G, RB, AU, composer, gtao, bloom, renderer, scene, sun, get mode() { return mode; }, get course() { return activeCourse; }, get cart() { return cartBody; }, get run() { return RUN; }, get world() { return world; }, camera, Replay, Safety, Gear, MeshyRider, Aerial, Contracts, Ghost, Vehicles, Tricks, Mutators, SCORE_TUNE, Daily, Unlocks, SFX, Crowd, Trails, Mall, Glass, MALL: { TOP: MALL_TOP, LIP: MALL_LIP, LIP_Y: MALL_LIP_Y, HALF: MALL_HALF, FOUNTAIN: MALL_FOUNTAIN, FOOD: MALL_FOOD, WINDOW_Z: MALL_WINDOW_Z } };
FF.advance = (sec, fps = 60, render = true) => { for (let i = 0; i < sec * fps; i++) { if (G.state === 'report' && !Replay.active) { if (Medic.busy) Medic.update(1 / fps); if (Attendant.busy) Attendant.update(1 / fps); if (Guard.busy) Guard.update(1 / fps); } update(1 / fps); } if (render) { composer.render(1 / fps); Guard.drawFeed(); } };
FF.key = (code, type = 'keydown') => dispatchEvent(new KeyboardEvent(type, { code }));
