// Air inputs use the launch heading as their reference so a camera cut cannot reverse them.
const Aerial = (() => {
  const capacity = 1.6;
  const contactGrace = 0.085;
  const lift = 0.08;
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
  const air = { airborne: false, steer: 0, flail: false, brace: false, side: 0, lean: 0, reserve: 1 };
  let timeLeft = capacity, started = -Infinity, contacted = -Infinity, yaw = 0, spotted = false;
  const airPanel = $('air-panel'), airMeter = $('air-meter'), airMode = $('air-mode');

  function reset() {
    timeLeft = capacity;
    started = -Infinity;
    contacted = -Infinity;
    air.reserve = 1;
    end();
  }

  function begin(heading) {
    reset();
    started = G.simT;
    yaw = heading;
  }

  function contact() {
    contacted = G.simT;
  }

  function end() {
    air.airborne = false;
    air.steer = air.side = air.lean = 0;
    air.flail = air.brace = false;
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

  function step(h, side, lean, wantsFlail) {
    if (G.state !== 'ragdoll') {
      if (air.airborne) end();
      return;
    }
    const chest = RB.chest.translation();
    air.airborne = G.simT - contacted > contactGrace && chest.y > groundAt(chest.x, chest.z) + 0.34;
    air.side = air.lean = air.steer = 0;
    air.flail = false;
    air.brace = air.airborne && G.braced;
    if (!air.airborne) return;

    // A brace steadies the torso even after steering energy is spent.
    if (air.brace) {
      const damping = 1 - Math.exp(-1.85 * h);
      rotate('chest', 0, 0, damping);
      rotate('pelvis', 0, 0, damping);
    }
    if (timeLeft <= 0) return;

    const magnitude = Math.hypot(side, lean);
    const steer = Math.min(1, magnitude);
    const flail = wantsFlail && !air.brace;
    const cost = steer * 0.78 + (flail ? 0.48 : 0);
    if (cost < 0.03) return;

    const applied = Math.min(h, timeLeft / cost);
    timeLeft -= applied * cost;
    air.reserve = Math.max(0, timeLeft / capacity);
    air.steer = steer;
    air.flail = flail;
    air.side = side / Math.max(1, magnitude);
    air.lean = lean / Math.max(1, magnitude);
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const drive = isSafety() ? 7.2 * Gear.airControl() : 8.2;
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
    const roll = air.side * (flail ? 5.5 : 1.1) + (flail ? Math.sin(t * 8) * 1.7 : 0);
    const pitch = air.lean * (flail ? 5.9 : 0.9) + (flail ? Math.cos(t * 9) * 2.0 : 0);
    const blend = 1 - Math.exp(-(flail ? 6.1 : 2.5) * applied);
    const x = c * pitch + s * roll, z = c * roll - s * pitch;
    rotate('chest', x, z, blend);
    rotate('pelvis', x * 0.87, z * 0.87, blend);
    if (flail) {
      RUN.airFlailSeconds += applied;
      for (const [index, part] of ['forearmL', 'forearmR', 'shinL', 'shinR'].entries()) {
        const swing = (index % 2 ? -1 : 1) * Math.sin(t * 14 + Math.floor(index / 2)) * 8;
        rotate(part, x + c * swing, z - s * swing, blend * 0.64);
      }
    }
  }

  function predict() {
    const p = RB.chest.translation(), v = RB.chest.linvel();
    let previous = p.y - groundAt(p.x, p.z) - 0.29;
    for (let i = 1; i <= 28; i++) {
      let t = i * 0.10;
      const x = p.x + v.x * t, z = p.z + v.z * t;
      const gap = p.y + v.y * t + 0.5 * Mutators.gravity() * t * t - groundAt(x, z) - 0.29;
      if (gap <= 0) {
        if (previous > 0) t -= 0.10 * -gap / (previous - gap);
        const spotX = p.x + v.x * t, spotZ = p.z + v.z * t;
        return markedPoint.set(spotX, groundAt(spotX, spotZ) + lift, spotZ);
      }
      previous = gap;
    }
    return null;
  }

  function draw(dt, showGuide, xray) {
    const live = G.state === 'ragdoll' && air.airborne;
    airPanel.hidden = !live || xray;
    if (live) {
      airMeter.style.setProperty('--air', air.reserve.toFixed(3));
      airMode.textContent = air.flail ? 'Flailing' : air.brace ? 'Braced' : air.steer ? 'Guiding' : air.reserve > 0 ? 'Air control' : 'Air control spent';
    }
    const point = live && showGuide && !xray ? predict() : null;
    marker.visible = !!point;
    if (!point) { spotted = false; return; }
    if (spotted) marker.position.lerp(point, 1 - Math.exp(-15 * dt));
    else marker.position.copy(point);
    spotted = true;
    const { x, z } = marker.position, d = 0.30;
    marker.position.y = groundAt(x, z) + lift;
    normal.set(groundAt(x - d, z) - groundAt(x + d, z), d * 2, groundAt(x, z - d) - groundAt(x, z + d)).normalize();
    marker.quaternion.setFromUnitVectors(up, normal);
    guideMaterial.color.setHex(isSafety() ? 0x86f4cb : 0xffde75);
  }

  return {
    reset, begin, contact, step, draw, end,
    read: () => ({ ...air }),
    landing: () => marker.visible ? marker.position.toArray() : null,
  };
})();
