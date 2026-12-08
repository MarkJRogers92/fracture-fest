// Air inputs use the launch heading as their reference so a camera cut cannot reverse them.
const Aerial = (() => {
  const capacity = 1.6;
  const contactGrace = 0.085;
  const lift = 0.08;
  // Air time: the first flight after a launch runs in slow motion, easing back to full speed just before touchdown.
  const AIR_SLOW = 0.55, AIR_SLOW_MAX = 3.2;
  const marker = new THREE.Group();
  const guideMaterial = new THREE.MeshBasicMaterial({ color: 0xffd966, side: THREE.DoubleSide, transparent: true, opacity: 0.83, depthWrite: false, toneMapped: false });
  const makeRing = (inside, outside) => {
    const ring = new THREE.Mesh(new THREE.RingGeometry(inside, outside, 32), guideMaterial);
    ring.rotation.x = -Math.PI / 2;
    return ring;
  };
  marker.add(makeRing(0.52, 0.60), makeRing(0.07, 0.13));
  marker.visible = false;
  scene.add(marker);
  const up = V3(0, 1, 0), normal = V3();
  const markedPoint = V3();
  const air = { airborne: false, steer: 0, flail: false, brace: false, turn: false, side: 0, lean: 0, reserve: 1, inSide: 0, inLean: 0, inAction: false };
  let timeLeft = capacity, started = -Infinity, contacted = -Infinity, yaw = 0, spotted = false;
  let slowArmed = false, flew = false, landIn = Infinity;
  const airPanel = $('air-panel'), airMeter = $('air-meter'), airMode = $('air-mode'), airKeys = $('air-keys'), airCall = $('air-call');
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
    if (flew || G.simT - started > 0.25) slowArmed = false;
  }

  function end() {
    air.airborne = false;
    air.steer = air.side = air.lean = 0;
    air.flail = air.brace = air.turn = false;
    marker.visible = false;
    airPanel.hidden = true;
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

  // Safety Trials: holding brace with an arrow tucks and turns the body instead of drifting, so you can get your
  // feet or back under you. While turning you are not braced: finish the turn and let go of the arrow to brace.
  function step(h, side, lean, wantsFlail, wantsAction, wantsTurn = false) {
    air.inSide = side; air.inLean = lean; air.inAction = !!wantsAction;
    if (G.state !== 'ragdoll') {
      if (air.airborne) end();
      return;
    }
    const chest = RB.chest.translation();
    air.airborne = G.simT - contacted > contactGrace && chest.y > groundAt(chest.x, chest.z) + 0.34;
    air.side = air.lean = air.steer = 0;
    air.flail = false;
    const wantTurn = isSafety() && wantsTurn && Math.hypot(side, lean) > 0.3;
    air.turn = air.airborne && wantTurn && timeLeft > 0;
    air.brace = air.airborne && G.braced;
    if (!air.airborne) return;
    flew = true;

    // A brace steadies the torso even after steering energy is spent.
    if (air.brace) {
      const damping = 1 - Math.exp(-1.85 * h);
      rotate('chest', 0, 0, damping);
      rotate('pelvis', 0, 0, damping);
    }
    if (timeLeft <= 0) return;

    const magnitude = Math.hypot(side, lean);
    const steer = Math.min(1, magnitude);
    if (air.turn) {
      const applied = Math.min(h, timeLeft / 0.62);
      timeLeft -= applied * 0.62;
      air.reserve = Math.max(0, timeLeft / capacity);
      air.steer = steer;
      air.side = side / Math.max(1, magnitude); air.lean = lean / Math.max(1, magnitude);
      const c = Math.cos(yaw), s = Math.sin(yaw), rate = 3.6 * Gear.airControl();
      const pitch = air.lean * rate, roll = air.side * rate;
      spinWhole(c * pitch + s * roll, c * roll - s * pitch, 1 - Math.exp(-5 * applied));
      RUN.airSteerSeconds += applied;
      return;
    }
    const flail = wantsFlail && !air.brace;
    const trick = flail && steer > 0.3;
    const cost = trick ? 0.95 : steer * 0.78 + (flail ? 0.48 : 0);
    if (cost < 0.03) return;

    const applied = Math.min(h, timeLeft / cost);
    timeLeft -= applied * cost;
    air.reserve = Math.max(0, timeLeft / capacity);
    air.steer = steer;
    air.flail = flail;
    air.side = side / Math.max(1, magnitude);
    air.lean = lean / Math.max(1, magnitude);
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const drive = (isSafety() ? 7.2 * Gear.airControl() : 8.2) * (trick ? 0.5 : 1);
    const ix = (-c * air.side + s * air.lean * 0.84) * drive * applied;
    const iz = (s * air.side + c * air.lean * 0.84) * drive * applied;
    if (steer > 0.1) {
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
    const roll = air.side * (flail ? 6.1 : 1.1) + rollWobble;
    const pitch = air.lean * (flail ? 5.9 : 0.9) + pitchWobble;
    const blend = 1 - Math.exp(-(flail ? 6.1 : 2.5) * applied);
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

  function predict() {
    landIn = Infinity;
    const p = RB.chest.translation(), v = RB.chest.linvel();
    let previous = p.y - groundAt(p.x, p.z) - 0.29;
    for (let i = 1; i <= 28; i++) {
      let t = i * 0.10;
      const x = p.x + v.x * t, z = p.z + v.z * t;
      const gap = p.y + v.y * t + 0.5 * Mutators.gravity() * t * t - groundAt(x, z) - 0.29;
      if (gap <= 0) {
        if (previous > 0) t -= 0.10 * -gap / (previous - gap);
        landIn = Math.max(0, t);
        const spotX = p.x + v.x * t, spotZ = p.z + v.z * t;
        return markedPoint.set(spotX, groundAt(spotX, spotZ) + lift, spotZ);
      }
      previous = gap;
    }
    return null;
  }

  // The in-air key card: what each input does, lit while it is held.
  function drawKeys() {
    const touch = matchMedia('(pointer: coarse)').matches;
    const mode = (isSafety() ? 'safety' : 'arcade') + (touch ? '-touch' : '');
    if (mode !== keysFor) {
      keysFor = mode;
      const act = touch ? (isSafety() ? 'Brace' : 'Flail') : 'Space';
      const rows = isSafety()
        ? [['steer', '<kbd>↑</kbd><kbd>↓</kbd><kbd>←</kbd><kbd>→</kbd>', 'steer'], ['act', `hold <kbd>${act}</kbd>`, 'brace'], ['turn', `<kbd>${act}</kbd>+<kbd>↑↓←→</kbd>`, 'turn body']]
        : [['act', `hold <kbd>${act}</kbd> +`, ''], ['up', '<kbd>↑</kbd>', 'front flip'], ['down', '<kbd>↓</kbd>', 'back flip'], ['side', '<kbd>←</kbd><kbd>→</kbd>', 'roll']];
      airKeys.innerHTML = rows.map(([id, keys, label]) => `<span data-k="${id}">${keys}${label ? ` <b>${label}</b>` : ''}</span>`).join('');
      for (const el of airKeys.children) keyChips[el.dataset.k] = el;
      for (const id of Object.keys(keyChips)) if (!airKeys.contains(keyChips[id])) delete keyChips[id];
    }
    const lit = { turn: air.turn, act: air.inAction && !air.turn, up: air.inLean > 0.3, down: air.inLean < -0.3, side: Math.abs(air.inSide) > 0.3, steer: Math.abs(air.inSide) > 0.3 || Math.abs(air.inLean) > 0.3 };
    for (const [id, el] of Object.entries(keyChips)) el.classList.toggle('on', !!lit[id] && air.reserve > 0);
  }

  function draw(dt, showGuide, xray) {
    const live = G.state === 'ragdoll' && air.airborne;
    airPanel.hidden = !live || xray;
    if (live) {
      airMeter.style.setProperty('--air', air.reserve.toFixed(3));
      airMode.textContent = air.flail ? (air.lean > 0.3 ? 'Front flip!' : air.lean < -0.3 ? 'Back flip!' : Math.abs(air.side) > 0.3 ? 'Barrel roll!' : 'Flailing') :
        air.turn ? 'Turning' : air.brace ? 'Braced' : air.steer ? 'Steering' : air.reserve > 0 ? (isSafety() ? 'Steer your landing' : 'Air time') : 'Air control spent';
      drawKeys();
    }
    const point = live ? predict() : null;
    // Safety: call out which part of the body is about to hit, so you can turn away from a head-first landing
    let call = null;
    if (live && isSafety()) {
      call = SafetyAir.forecast(landIn);
      airCall.textContent = call ? `Landing: ${call.label}` : '';
      airCall.dataset.k = call?.kind ?? '';
    }
    airCall.hidden = !call;
    if (point && (!showGuide || xray)) { marker.visible = false; spotted = false; return; }
    marker.visible = !!point;
    if (!point) { spotted = false; return; }
    if (spotted) marker.position.lerp(point, 1 - Math.exp(-15 * dt));
    else marker.position.copy(point);
    spotted = true;
    const { x, z } = marker.position, d = 0.30;
    marker.position.y = groundAt(x, z) + lift;
    normal.set(groundAt(x - d, z) - groundAt(x + d, z), d * 2, groundAt(x, z - d) - groundAt(x, z + d)).normalize();
    marker.quaternion.setFromUnitVectors(up, normal);
    guideMaterial.color.setHex(!isSafety() ? 0xffde75 : call?.kind === 'bad' ? 0xff6a5a : 0x86f4cb);
  }

  return {
    reset, begin, contact, step, draw, end, timeTarget,
    read: () => ({ ...air }),
    airborne: () => air.airborne,
    turning: () => air.turn,
    landIn: () => landIn,
    landing: () => marker.visible ? marker.position.toArray() : null,
  };
})();
