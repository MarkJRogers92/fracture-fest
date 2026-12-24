// Air inputs use the launch heading as their reference so a camera cut cannot reverse them.
const Aerial = (() => {
  const capacity = 1.6;
  const contactGrace = 0.085;
  const lift = 0.08;
  // Air time: the first flight after a launch runs in slow motion, easing back to full speed just before touchdown.
  const AIR_SLOW = 0.55, AIR_SLOW_MAX = 3.2;
  const marker = new THREE.Group();
  // The landing marker is white on a dark halo, so it reads on concrete, grass and paint alike and never matches
  // the gold steering trails. A thin drop line ties it to the rider.
  const ARCADE_GUIDE = 0xffffff;
  const guideMaterial = new THREE.MeshBasicMaterial({ color: ARCADE_GUIDE, side: THREE.DoubleSide, transparent: true, opacity: 0.92, depthWrite: false, toneMapped: false });
  const haloMaterial = new THREE.MeshBasicMaterial({ color: 0x0b111c, side: THREE.DoubleSide, transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false });
  const makeRing = (inside, outside, material = guideMaterial) => {
    const ring = new THREE.Mesh(new THREE.RingGeometry(inside, outside, 40), material);
    ring.rotation.x = -Math.PI / 2;
    return ring;
  };
  const halo = makeRing(0.46, 0.7, haloMaterial);
  halo.position.y = -0.004;
  marker.add(halo, makeRing(0.52, 0.62), makeRing(0.06, 0.14));
  marker.visible = false;
  scene.add(marker);
  // a dotted arc from the rider to the marker: the predicted path, steering included
  const ARC_DOTS = 14;
  const arcMaterial = new THREE.MeshBasicMaterial({ color: ARCADE_GUIDE, transparent: true, opacity: 0.7, depthWrite: false, toneMapped: false });
  const arc = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 8, 6), arcMaterial, ARC_DOTS);
  arc.frustumCulled = false; arc.visible = false; arc.renderOrder = 4;
  scene.add(arc);
  const arcPose = new THREE.Object3D(), arcFrom = V3(), arcVel = V3();
  // the steering push still being applied, so the marker can show where held steering will put the rider
  let steerAx = 0, steerAz = 0, steerFor = 0;
  const up = V3(0, 1, 0), normal = V3();
  const markedPoint = V3();
  const air = { airborne: false, steer: 0, flail: false, brace: false, tip: false, side: 0, lean: 0, reserve: 1, inSide: 0, inLean: 0, inAction: false };
  let timeLeft = capacity, started = -Infinity, contacted = -Infinity, yaw = 0, spotted = false;
  let slowArmed = false, flew = false, landIn = Infinity;
  const airPanel = $('air-panel'), airMeter = $('air-meter'), airMode = $('air-mode'), airKeys = $('air-keys'), airCall = $('air-call');
  // The flight hint can move the card even when the card's own size stays the same.
  let panelRect = null;
  const invalidatePanel = () => { panelRect = null; };
  const panelSize = new ResizeObserver(invalidatePanel);
  panelSize.observe(airPanel);
  const hint = $('hint'), dropGuide = $('drop-guide'), dropAction = $('drop-action'), touchAction = $('touch-action');
  panelSize.observe(hint);
  let hintFaded = false;
  addEventListener('resize', invalidatePanel);
  const keyChips = {};
  let keysFor = '';

  function reset() {
    timeLeft = capacity;
    started = -Infinity;
    contacted = -Infinity;
    air.reserve = 1;
    slowArmed = flew = false;
    landIn = Infinity;
    end();
  }

  function begin(heading) {
    reset();
    spin = tumbleTurn = 0; tipped = false;
    started = G.simT;
    yaw = heading;
    slowArmed = true;
  }

  // The time scale the air wants right now: 1 outside the first flight. `scale` lets a later upgrade or ability deepen it.
  function timeTarget(enabled, scale = AIR_SLOW) {
    if (!enabled || !slowArmed || G.state !== 'ragdoll') return 1;
    if (G.simT - started > AIR_SLOW_MAX) { slowArmed = false; return 1; }
    if (!air.airborne) return 1;
    const ease = clamp((landIn - 0.06) / 0.26, 0, 1);
    return 1 - (1 - scale) * ease;
  }

  function contact() {
    contacted = G.simT;
    if (flew || G.simT - started > 0.25) {
      slowArmed = false;
      flightInput.reset();
    }
  }

  function end() {
    landIn = Infinity;
    air.airborne = false;
    air.steer = air.side = air.lean = 0;
    air.flail = air.brace = air.tip = false;
    marker.visible = false; arc.visible = false;
    steerAx = steerAz = steerFor = 0;
    airPanel.hidden = true;
    dropGuide.hidden = true;
    touchAction.classList.remove('slam-ready');
    keysFor = '';
    airPanel.classList.remove('dodge'); Dodge.reset(airPanel); invalidatePanel();
    spotted = false;
  }

  function rotate(part, x, z, blend) {
    const body = RB[part], angular = body.angvel();
    const targetX = angular.x + (x - angular.x) * blend;
    const targetZ = angular.z + (z - angular.z) * blend;
    body.setAngvel({ x: targetX, y: angular.y * (1 - blend * 0.13), z: targetZ }, true);
  }

  // A held trick turns the whole body about its centre of mass, so the flip goes round instead of only twisting the torso.
  // Linear momentum is untouched (the added velocities cancel about the centre), so the landing spot does not move.
  const comP = V3(), comV = V3();
  function spinWhole(x, z, blend) {
    let mass = 0;
    comP.set(0, 0, 0); comV.set(0, 0, 0);
    for (const k of ORDER) {
      const b = RB[k], m = b.mass(), p = b.translation(), v = b.linvel();
      mass += m; comP.x += p.x * m; comP.y += p.y * m; comP.z += p.z * m; comV.x += v.x * m; comV.y += v.y * m; comV.z += v.z * m;
    }
    comP.multiplyScalar(1 / mass); comV.multiplyScalar(1 / mass);
    const follow = blend * 0.7;
    for (const k of ORDER) {
      const b = RB[k], p = b.translation(), v = b.linvel();
      const rx = p.x - comP.x, ry = p.y - comP.y, rz = p.z - comP.z;
      const tx = comV.x - z * ry, ty = comV.y + z * rx - x * rz, tz = comV.z + x * ry;
      b.setLinvel({ x: v.x + (tx - v.x) * follow, y: v.y + (ty - v.y) * follow, z: v.z + (tz - v.z) * follow }, true);
      rotate(k, x, z, blend);
    }
  }

  // Safety Trials: one job per key in the air. Left and right slide you over the mat; up and down tip your body
  // forward or back to get your feet under you. A throw off an edge starts a forward tumble (tumble) that keeps
  // going through the flight until you counter it: tipping sets how fast the body turns, and once you have tipped,
  // letting go holds the pose. The turn is about the body's centre, so it never moves the landing spot.
  const TIP_RATE = 3.4, TIP_COST = 0.62, SLIDE_COST = 0.78;
  let spin = 0, tumbleTurn = 0, tipped = false;
  function safetyStep(h, side, lean) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const slide = timeLeft > 0 ? Math.min(1, Math.abs(side)) : 0;
    const tip = timeLeft > 0 && Math.abs(lean) > 0.3 ? Math.min(1, Math.abs(lean)) : 0;
    const cost = (slide > 0.1 ? slide * SLIDE_COST : 0) + tip * TIP_COST;
    const applied = cost > 0.03 ? Math.min(h, timeLeft / cost) : 0;
    if (applied) { timeLeft -= applied * cost; air.reserve = Math.max(0, timeLeft / capacity); }
    if (slide > 0.1 && applied) {
      air.steer = slide; air.side = Math.sign(side) * slide;
      const drive = 7.2 * Gear.airControl();
      steerAx = -c * air.side * drive; steerAz = s * air.side * drive;
      steerFor = Math.max(0, timeLeft) / cost;
      for (const part of ORDER) {
        const body = RB[part], mass = body.mass();
        body.applyImpulse({ x: steerAx * applied * mass, y: 0, z: steerAz * applied * mass }, true);
      }
      RUN.airSteerSeconds += applied;
    }
    // the tumble is sized to the flight: about the same share of a turn by touchdown whatever the stage
    if (tumbleTurn && landIn > 0.15 && landIn < Infinity) { spin = tumbleTurn / Math.max(0.5, landIn); tumbleTurn = 0; }
    if (tip && applied) {
      air.tip = true; air.lean = Math.sign(lean) * tip; tipped = true;
      spin += (air.lean * TIP_RATE * Gear.airControl() - spin) * (1 - Math.exp(-6 * h));
      RUN.airTipSeconds = (RUN.airTipSeconds || 0) + applied;
    } else if (tipped || air.brace) spin *= Math.exp(-3 * h);
    if (Math.abs(spin) > 0.04 || tipped) spinWhole(c * spin, -s * spin, 1 - Math.exp(-8 * h));
  }
  // how far (radians) a throw will tumble the body forward by touchdown if nobody counters it
  function tumble(turn) { tumbleTurn = turn; spin = 0; tipped = false; }

  function step(h, side, lean, wantsFlail, wantsAction) {
    air.inSide = side; air.inLean = lean; air.inAction = !!wantsAction;
    steerAx = steerAz = steerFor = 0;
    if (G.state !== 'ragdoll') {
      if (air.airborne) end();
      return;
    }
    const chest = RB.chest.translation();
    air.airborne = G.simT - contacted > contactGrace && chest.y > groundAt(chest.x, chest.z) + 0.34;
    air.side = air.lean = air.steer = 0;
    air.flail = false;
    air.brace = air.airborne && G.braced;
    air.tip = false;
    if (!air.airborne) return;
    flew = true;
    if (wantsFlail && Circuit.has('laugh') && !RUN.secondWind && RB.chest.linvel().y < 0) {
      RUN.secondWind = true;
      for (const k of ORDER) {
        const b = RB[k], mass = b.mass();
        b.applyImpulse({x: 1.8 * mass * Math.sin(yaw), y: 4.6 * mass, z: 1.8 * mass * Math.cos(yaw)}, true);
      }
      HUD.pop('LAST LAUGH', 'Second lift');
    }

    // A brace steadies the torso even after steering energy is spent.
    if (air.brace) {
      const damping = 1 - Math.exp(-1.85 * h);
      rotate('chest', 0, 0, damping);
      rotate('pelvis', 0, 0, damping);
    }
    if (isSafety()) { safetyStep(h, side, lean); return; }
    if (timeLeft <= 0) return;

    const magnitude = Math.hypot(side, lean);
    const steer = Math.min(1, magnitude);
    const flail = wantsFlail && !air.brace;
    const trick = flail && steer > 0.3;
    // Bullet Time (the Arcade mutator) is where doubles live: held tricks spin faster and draw the reserve slower
    const bullet = trick && bulletTime();
    const cost = (trick ? 0.95 * (bullet ? BULLET_COST : 1) : steer * 0.78 + (flail ? 0.48 : 0)) * (Circuit.has("battery") ? .7 : 1) * (RUN.odKit ? DriveKit.energy(RUN.odKit,trick,flail) : 1);
    if (cost < 0.03) return;

    const applied = Math.min(h, timeLeft / cost);
    timeLeft -= applied * cost;
    air.reserve = Math.max(0, timeLeft / capacity);
    air.steer = steer;
    air.flail = flail;
    air.side = side / Math.max(1, magnitude);
    air.lean = lean / Math.max(1, magnitude);
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const drive = (isSafety() ? 7.2 * Gear.airControl() : Circuit.has('flyer') ? 11.5 : 8.2) * (trick && !RUN.odKit?.jet ? 0.5 : 1) * (RUN.odKit ? DriveKit.steer(RUN.odKit) : 1);
    const ix = (-c * air.side + s * air.lean * 0.84) * drive * applied;
    const iz = (s * air.side + c * air.lean * 0.84) * drive * applied;
    if (steer > 0.1) {
      // the same push every body part gets, as an acceleration, and how long the reserve can keep it up
      steerAx = (-c * air.side + s * air.lean * 0.84) * drive;
      steerAz = (s * air.side + c * air.lean * 0.84) * drive;
      steerFor = Math.max(0, timeLeft) / cost;
      for (const part of ORDER) {
        const body = RB[part], mass = body.mass();
        body.applyImpulse({ x: ix * mass, y: 0, z: iz * mass }, true);
      }
      RUN.airSteerSeconds += applied;
    }

    const t = G.simT - started;
    // flailing with a direction held commits to that axis: the wobble only fills the axes nobody asked for
    const rollWobble = flail ? Math.sin(t * 8) * 1.7 * (1 - Math.abs(air.side)) * (1 - 0.75 * Math.abs(air.lean)) : 0;
    const pitchWobble = flail ? Math.cos(t * 9) * 2.0 * (1 - Math.abs(air.lean)) * (1 - 0.75 * Math.abs(air.side)) : 0;
    // Finishing assist: once a held trick is most of the way round its current turn, the spin speeds up so a
    // flip held through an ordinary perfect-bail hang lands instead of stalling just short.
    const finish = trick ? finishBoost() : { pitch: 1, roll: 1 };
    const spin = (bullet ? BULLET_SPIN : trick && Circuit.has('gymnast') ? 1.25 : 1) * (trick && RUN.odKit?.dizzy ? 1.4 : 1);
    const roll = air.side * (flail ? 6.1 : 1.1) * finish.roll * spin + rollWobble;
    const pitch = air.lean * (flail ? 5.9 : 0.9) * finish.pitch * spin + pitchWobble;
    const blend = 1 - Math.exp(-(flail ? 6.1 : 2.5) * applied * Math.max(finish.pitch, finish.roll));
    const x = c * pitch + s * roll, z = c * roll - s * pitch;
    if (trick) spinWhole(x, z, blend * 0.55);
    else {
      rotate('chest', x, z, blend);
      rotate('pelvis', x * 0.87, z * 0.87, blend);
    }
    if (flail) {
      RUN.airFlailSeconds += applied;
      for (const [index, part] of ['forearmL', 'forearmR', 'shinL', 'shinR'].entries()) {
        const swing = (index % 2 ? -1 : 1) * Math.sin(t * 14 + Math.floor(index / 2)) * 8;
        rotate(part, x + c * swing, z - s * swing, blend * 0.64);
      }
    }
  }

  const FINISH_FROM = 0.5, FINISH_GAIN = 1.2;
  const BULLET_SPIN = 1.8, BULLET_COST = 0.7;
  const bulletTime = () => !isSafety() && Mutators.airSlow() != null;
  function boostFor(input, turns) {
    if (Math.abs(input) <= 0.3 || Math.sign(turns) !== Math.sign(input)) return 1;
    const part = Math.abs(turns) % 1;
    return part > FINISH_FROM ? 1 + FINISH_GAIN * Math.min(1, (part - FINISH_FROM) / 0.15) : 1;
  }
  function finishBoost() {
    const turns = Tricks.progress();
    if (!turns) return { pitch: 1, roll: 1 };
    return { pitch: boostFor(air.lean, turns.pitch), roll: boostFor(air.side, turns.roll) };
  }

  function predict() {
    landIn = Infinity;
    const p = RB.chest.translation(), v = RB.chest.linvel();
    let previous = p.y - groundAt(p.x, p.z) - 0.29;
    // Discount ideal thrust for drag and first limb contact. Full steering
    // overshot both the dock and plaza by 1.53 m. Match the flight arc below.
    const drift = t => { const ts = Math.min(t, steerFor); return 0.9 * (0.5 * ts * ts + ts * (t - ts)); };
    // Wind also stops at first contact. Apply the same drag and contact allowance as steering.
    const wx = 0.9 * Wind.current() * Gear.windResist();
    for (let i = 1; i <= 28; i++) {
      let t = i * 0.10;
      const x = p.x + v.x * t + steerAx * drift(t) + 0.5 * wx * t * t, z = p.z + v.z * t + steerAz * drift(t);
      const gap = p.y + v.y * t + 0.5 * Mutators.gravity() * t * t - groundAt(x, z) - 0.29;
      if (gap <= 0) {
        if (previous > 0) t -= 0.10 * -gap / (previous - gap);
        landIn = Math.max(0, t);
        const spotX = p.x + v.x * t + steerAx * drift(t) + 0.5 * wx * t * t, spotZ = p.z + v.z * t + steerAz * drift(t);
        return markedPoint.set(spotX, groundAt(spotX, spotZ) + lift, spotZ);
      }
      previous = gap;
    }
    return null;
  }

  // Use the move the simulation actually accepted. Flail wins when both are held.
  function currentPose() {
    return RUN.style ? RUN.style.pose : (air.airborne && air.reserve > 0 ? flightInput.pose : null);
  }
  function flightAction() {
    if (isSafety()) return 'safety';
    if (!RUN.style && !simpleArcade()) return 'arcade';
    if (currentPose()) return 'pose';
    if (air.reserve <= 0) return RUN.odKit?.model === 2 ? 'free' : 'spent';
    if (air.flail) return RUN.style?.held ? 'both' : 'flail';
    return 'choose';
  }

  // Only rebuild the key row and its matching hint on a change of move or input device.
  function drawKeys(action) {
    const slam = touchAction.classList.contains('slam-ready');
    const mode = action + (slam ? '-slam' : '') + (simpleArcade() ? '-simple-'+flightInput.next : '') + (G.padSeen ? '-pad' : coarsePointer.matches ? '-touch' : '');
    if (mode !== keysFor) {
      keysFor = mode;
      const flail = safetyKey('Space','A',slam ? 'Slam' : 'Flail'), pose = safetyKey('Shift','LT','Pose');
      const flips = [['up', '<kbd>↑</kbd>', 'front flip'], ['down', '<kbd>↓</kbd>', 'back flip'], ['side', '<kbd>←</kbd><kbd>→</kbd>', 'roll']];
      let rows;
      if (action === 'safety') {
        rows = [['steer', G.padSeen ? '<kbd>Left stick</kbd>' : '<kbd>↑</kbd><kbd>↓</kbd><kbd>←</kbd><kbd>→</kbd>', 'steer'],
          ['act', `<kbd>${safetyKey('Space','A','Brace')}</kbd>`, 'brace']];
      } else if (simpleArcade() && action !== 'spent' && action !== 'free') {
        const key = flail;
        if (action === 'pose') rows = [['pose','✓','Auto pose'],['steer',G.padSeen?'Left stick':'← →','steer']];
        else if (action === 'choose') rows = [['act',`<kbd>${key}</kbd>`,'hold to flail'],['pose','Release','to pose']];
        else rows = G.padSeen ? [['act','Left stick','↑ ↓ flip · ← → roll']] : flips;
      } else if (action === 'choose') {
        const touch = coarsePointer.matches && !G.padSeen;
        rows = [['act', `<kbd>${flail}</kbd>`, touch && !slam ? 'Hold to flip' : 'Hold to flail'],
          ['pose', `<kbd>${pose}</kbd>`, touch ? 'for style' : 'Hold to pose']];
      } else if (action === 'pose' || action === 'free') {
        rows = [['pose', `<kbd>${pose}</kbd>`, pose === 'Pose' ? '' : 'Pose'],
          ['up','<kbd>↑</kbd>', 'dive'], ['down','<kbd>↓</kbd>', 'tuck'], ['side','<kbd>←</kbd><kbd>→</kbd>', 'kick']];
      } else if (action === 'spent') {
        rows = [];
      } else {
        const label = action === 'arcade' ? `hold <kbd>${flail}</kbd> +${G.padSeen ? ' left stick' : ''}` : `<kbd>${flail}</kbd>`;
        rows = [['act', label, action !== 'arcade' && flail !== 'Flail' ? 'Flail' : ''], ...flips];
      }
      airPanel.dataset.action = action;
      airKeys.innerHTML = rows.map(([id, keys, label]) => `<span data-k="${id}">${keys}${label ? ` <b>${label}</b>` : ''}</span>`).join('');
      for (const el of airKeys.children) keyChips[el.dataset.k] = el;
      for (const id of Object.keys(keyChips)) if (!airKeys.contains(keyChips[id])) delete keyChips[id];
      if ((RUN.style || simpleArcade()) && G.flightHint && !isSafety()) HUD.hint(airHint(action));
      invalidatePanel();
    }
    const trick = air.flail, pose = currentPose();
    const lit = { act: air.inAction, pose: !!pose, up: pose === 'reach' || trick && air.inLean > 0.3,
      down: pose === 'tuck' || trick && air.inLean < -0.3, side: pose === 'kick' || trick && Math.abs(air.inSide) > 0.3,
      steer: Math.abs(air.inSide) > 0.3 || Math.abs(air.inLean) > 0.3 };
    for (const [id, el] of Object.entries(keyChips)) el.classList.toggle('on', !!lit[id] && (air.reserve > 0 || !!pose));
  }

  function drawDrop(state, hide) {
    const ready = state === 'ready' && !hide && !air.flail && !currentPose();
    const falling = state === 'falling' && !hide;
    const slam = ready && coarsePointer.matches && !G.padSeen;
    if (touchAction.classList.contains('slam-ready') !== slam) {
      touchAction.classList.toggle('slam-ready', slam);
      updateTouchControls();
    }
    const hidden = !ready && !falling;
    if (dropGuide.hidden !== hidden) {
      dropGuide.hidden = hidden;
      invalidatePanel();
    }
    if (hidden) return;
    dropGuide.classList.toggle('diving', falling);
    const key = safetyKey('Space','A','Slam');
    setHudText(dropAction, falling ? RUN.crashdown.target?.name || 'Diving!' :
      (air.inSide || air.inLean) ? G.padSeen ? 'Center stick' : 'Release arrows' : 'Tap '+key+' alone');
  }

  function draw(dt, showGuide, xray) {
    const live = G.state === 'ragdoll' && air.airborne;
    const hide = !live || xray;
    const drop = Crashdown.update();
    drawDrop(drop, hide);
    if (airPanel.hidden !== hide) {
      airPanel.hidden = hide;
      invalidatePanel();
      if (hide) airPanel.classList.remove('dodge');
    }
    if (live) {
      airMeter.style.setProperty('--air', air.reserve.toFixed(3));
      const action = flightAction();
      setHudText(airMode, action === 'spent' ? 'Air control spent' : action === 'free' ? 'Free poses' :
        currentPose() ? 'Pose · ' + Style.entries[currentPose()][0] :
        air.flail ? (air.lean > 0.3 ? 'Front flip!' : air.lean < -0.3 ? 'Back flip!' : Math.abs(air.side) > 0.3 ? 'Barrel roll!' : 'Flailing') :
        air.tip ? (air.lean < 0 ? 'Tipping back' : 'Tipping forward') : air.brace ? 'Braced' : air.steer ? 'Steering' : air.reserve > 0 ? (isSafety() ? 'Air control' : RUN.style || Career.active ? (G.padSeen ? 'Left stick to steer' : 'Arrows to steer') : 'Air time') : 'Air control spent');
      drawKeys(action);
    }
    const point = live ? predict() : null;
    // Safety: call out which part of the body is about to hit, so you can turn away from a head-first landing
    let call = null, message = '';
    if (live && isSafety()) {
      call = SafetyAir.forecast(landIn);
      message = call ? `Landing: ${call.label}` : '';
      airCall.dataset.k = call?.kind ?? '';
    } else if (live && !xray) {
      // Crash Arcade with a called shot open: which part is heading for the ground, green when it is the one asked for
      const shot = CalledShot.forecast(landIn);
      if (shot) {
        call = shot;
        message = shot.match ? `Landing: ${shot.label} ✓` : `Landing: ${shot.label} · want ${CalledShot.want}`;
        airCall.dataset.k = shot.match ? 'want' : 'meh';
      }
    }
    if (call && point && RUN.rescue && SafetyMat.current && !RUN.safe?.target && landIn > 0.35) {
      const miss = point.x - SafetyMat.current.x;
      if (Math.abs(miss) > SafetyMat.W/2) message += miss > 0 ? ' · Steer right →' : ' · ← Steer left';
    }
    if (call) setHudText(airCall, message);
    if (airCall.hidden !== !call) {
      airCall.hidden = !call;
      invalidatePanel();
    }
    if (point && (!showGuide || xray || drop === 'falling')) { marker.visible = false; arc.visible = false; spotted = false; return; }
    marker.visible = !!point;
    if (!point) { spotted = false; arc.visible = false; return; }
    if (spotted) marker.position.lerp(point, 1 - Math.exp(-15 * dt));
    else marker.position.copy(point);
    spotted = true;
    const { x, z } = marker.position, d = 0.30;
    marker.position.y = groundAt(x, z) + lift;
    normal.set(groundAt(x - d, z) - groundAt(x + d, z), d * 2, groundAt(x, z - d) - groundAt(x, z + d)).normalize();
    marker.quaternion.setFromUnitVectors(up, normal);
    // Safety: red for head first, gold over the bullseye, mint on the mat (or anywhere on a stage without one), pale off it
    const onMat = isSafety() ? SafetyMat.rate(x, z) : null;
    guideMaterial.color.setHex(!isSafety() ? ARCADE_GUIDE : call?.kind === 'bad' ? 0xff6a5a : onMat?.grade === 'bull' ? 0xffd23f : !onMat || onMat.grade === 'mat' ? 0x86f4cb : 0xc9d4e4);
    drawArc();
  }

  // Dots along the predicted path, spaced in time from now to touchdown, fading toward the marker.
  function drawArc() {
    arc.visible = !isSafety() && landIn > 0.12 && landIn < Infinity;
    if (!arc.visible) return;
    const p = RB.chest.translation(), v = RB.chest.linvel(), g = Mutators.gravity();
    arcFrom.set(p.x, p.y, p.z); arcVel.set(v.x, v.y, v.z);
    const drift = t => { const ts = Math.min(t, steerFor); return 0.9 * (0.5 * ts * ts + ts * (t - ts)); };
    for (let i = 0; i < ARC_DOTS; i++) {
      const t = landIn * (i + 1) / (ARC_DOTS + 1);
      arcPose.position.set(arcFrom.x + arcVel.x * t + steerAx * drift(t), arcFrom.y + arcVel.y * t + 0.5 * g * t * t, arcFrom.z + arcVel.z * t + steerAz * drift(t));
      arcPose.scale.setScalar(1 - 0.45 * (i / ARC_DOTS));
      arcPose.updateMatrix();
      arc.setMatrixAt(i, arcPose.matrix);
    }
    arc.instanceMatrix.needsUpdate = true;
    arcMaterial.color.copy(guideMaterial.color);
  }

  return {
    reset, begin, contact, step, draw, end, timeTarget,
    refreshKeys() { keysFor = ''; },
    read: () => ({ ...air }),
    airborne: () => air.airborne,
    tipping: () => air.tip,
    tumble, spinWhole,
    recover() {
      tumble(0); tipped=true;
      spinWhole(0,0,.82);
    },
    spend(amount) {
      if(timeLeft<=0)return false;
      timeLeft=Math.max(0,timeLeft-amount*(Circuit.has('battery')?.7:1));
      air.reserve=timeLeft/capacity;
      return true;
    },
    refill(amount) {
      timeLeft=Math.min(capacity,timeLeft+amount);
      air.reserve=timeLeft/capacity;
    },
    landIn: () => landIn,
    // Only a visible ring should dim the controls. Keep them readable with the guide off.
    dodge() {
      if (airPanel.hidden) return;
      const faded = hint.classList.contains('fade-out');
      if (!panelRect || faded !== hintFaded) {
        panelRect = airPanel.getBoundingClientRect();
        // Captions ride above the card, except where the card sits off to one side.
        const middle = panelRect.left < innerWidth / 2 && panelRect.right > innerWidth / 2;
        $('hud').classList.toggle('card-middle', middle);
        $('hud').style.setProperty('--caption-floor', innerHeight - panelRect.top + 10 + 'px');
      }
      hintFaded = faded;
      airPanel.classList.toggle('dodge', Dodge.over(airPanel, panelRect, marker.visible && marker.position, Crashdown.aimPoint));
    },
    get cardBounds() { return airPanel.hidden ? null : panelRect; },
    landing: () => marker.visible ? marker.position.toArray() : null,
  };
})();
