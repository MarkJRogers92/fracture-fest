// ---------- camera ----------
function riderCenter(out) { const t = RB.chest.translation(); return out.set(t.x, t.y, t.z); }
// The settle camera picks a side with a clear view of the rider: rays from the head, chest and pelvis toward
// each candidate camera spot, blocked by anything but the rider (props, the cart, walls). It prefers the
// current side, and on a portrait screen it looks down from higher up so the cart cannot sit in front.
const SETTLE_PARTS = ['head', 'chest', 'pelvis'];
const _settleRay = new THREE.Raycaster(), _v3 = new THREE.Vector3(), _settleScene = [];
function solidHit(h) {
  for (let o = h.object; o; o = o.parent) if (!o.visible || o.userData.seeThrough) return false;
  const m = h.object.material;
  return h.object.isMesh && !(m && (m.userData?.cameraPass || m.transparent && m.opacity < 0.6 || m.depthWrite === false));
}
// A character (medic, attendant, guard) standing between the camera and the rider fades to a see-through
// ghost until they move clear, so the landing and the reaction stay in view. Their body is checked as a
// vertical post from knee to head height against the line from the camera to the rider's chest.
const _ghostSeg = new THREE.Vector3(), _ghostEye = new THREE.Vector3(), _ghostAt = new THREE.Vector3(), _ghostP = new THREE.Vector3();
function blocksRider(root, height) {
  if (!root.visible || G.state === 'title' || G.state === 'aim') return false;
  riderCenter(_ghostSeg); _ghostEye.copy(camera.position);
  _ghostSeg.sub(_ghostEye);
  const reach = _ghostSeg.length();
  if (reach < 0.5) return false;
  _ghostSeg.divideScalar(reach);
  root.getWorldPosition(_ghostAt);
  for (const k of [0.3, 0.55, 0.8]) {
    _ghostP.copy(_ghostAt); _ghostP.y += height * k;
    const along = _ghostP.clone().sub(_ghostEye).dot(_ghostSeg);
    if (along < 0.4 || along > reach - 0.35) continue;
    if (_ghostP.distanceTo(_v.copy(_ghostEye).addScaledVector(_ghostSeg, along)) < 0.42) return true;
  }
  return false;
}
function ghostIfBlocking(root, height, dt) {
  const mats = root.userData.ghostMats ??= (() => {
    const list = [];
    root.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) if (!list.includes(m)) list.push(m); });
    return list.map(m => ({ m, opacity: m.opacity, transparent: m.transparent, depthWrite: m.depthWrite }));
  })();
  const target = blocksRider(root, height) ? 0.22 : 1;
  const now = root.userData.ghost ?? 1, next = damp(now, target, 10, dt);
  root.userData.ghost = Math.abs(next - target) < 0.01 ? target : next;
  const ghost = root.userData.ghost < 0.99;
  for (const e of mats) {
    if (e.m.transparent !== (ghost || e.transparent)) { e.m.transparent = ghost || e.transparent; e.m.needsUpdate = true; }
    e.m.opacity = e.opacity * root.userData.ghost;
    e.m.depthWrite = ghost ? false : e.depthWrite;
  }
}
// Big soft props (the car wash brushes) fade to see-through when the crash camera would sit inside one or look
// through it at the rider, instead of the camera pulling in among them. Each gets its own copy of its materials
// so the brushes it is not near stay solid. The camera's sight checks pass through them (their surface's cameraPass).
const _stC = new THREE.Vector3(), _stD = new THREE.Vector3(), _stE = new THREE.Vector3();
// Thin drawn parts the camera looks past (the car wash gantry beams, material userData.cameraPass) fade while one
// crosses the line to the rider, so a beam never sits over the chest.
const _passMats = new WeakMap();
function fadePassMats(live, dt) {
  const mats = _passMats.get(courseGroup) ?? (() => {
    const list = [];
    courseGroup.traverse(o => { if (o.isMesh && o.material?.userData?.cameraPass && !list.some(e => e.m === o.material)) list.push({ m: o.material, opacity: o.material.opacity }); });
    _passMats.set(courseGroup, list); return list;
  })();
  if (!mats.length) return;
  let block = false;
  if (live) {
    _stD.copy(_stE).sub(camera.position); const len = _stD.length();
    if (len > 0.5) {
      _stD.divideScalar(len);
      block = !!world.castRay(new RAPIER.Ray(camera.position, _stD), len - 0.2, true, undefined, undefined, undefined, undefined,
        collider => { const s = surfByHandle.get(collider.handle); return !!s?.cameraPass && !s.brush; });
    }
  }
  for (const e of mats) {
    const target = block ? 0.3 : 1, next = damp(e.m.userData.ghost ?? 1, target, 12, dt);
    e.m.userData.ghost = Math.abs(next - target) < 0.01 ? target : next;
    const ghost = e.m.userData.ghost < 0.99;
    if (e.m.transparent !== ghost) { e.m.transparent = ghost; e.m.needsUpdate = true; }
    e.m.opacity = e.opacity * e.m.userData.ghost; e.m.depthWrite = !ghost;
  }
}
function updateSeeThrough(dt) {
  const live = G.state === 'ragdoll' || G.state === 'settle' || G.state === 'report';
  if (live) riderCenter(_stE);
  fadePassMats(live, dt);
  for (const p of propBodies) {
    const r = p.pr.seeThrough;
    if (!r || !p.mesh) continue;
    if (!p.mesh.userData.seeThrough) {
      p.mesh.userData.seeThrough = true;
      p.mesh.traverse(o => { if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(m => m.clone()) : o.material.clone(); });
    }
    let block = false;
    if (live) {
      const t = p.b.translation(); _stC.set(t.x, t.y, t.z);
      if (_stC.distanceTo(camera.position) < r + 1.1) block = true;
      else {
        _stD.copy(_stE).sub(camera.position); const len = _stD.length();
        if (len > 0.5) {
          _stD.divideScalar(len);
          const along = _v.copy(_stC).sub(camera.position).dot(_stD);
          if (along > 0 && along < len - 0.3 && _stC.distanceTo(_v.copy(camera.position).addScaledVector(_stD, along)) < r * 0.95) block = true;
        }
      }
    }
    // the same fade the characters use, keyed off a pretend height so blocksRider is not re-run
    const root = p.mesh, mats = root.userData.ghostMats ??= (() => {
      const list = [];
      root.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) if (!list.includes(m)) list.push(m); });
      return list.map(m => ({ m, opacity: m.opacity, transparent: m.transparent, depthWrite: m.depthWrite }));
    })();
    // a brush is a thick tangle of strips: even a faint ghost of one stacks up into a wall, so it fades right out
    const target = block ? 0 : 1, now = root.userData.ghost ?? 1, next = damp(now, target, 10, dt);
    root.userData.ghost = Math.abs(next - target) < 0.01 ? target : next;
    root.visible = root.userData.ghost > 0;
    const ghost = root.userData.ghost < 0.99;
    for (const e of mats) {
      if (e.m.transparent !== (ghost || e.transparent)) { e.m.transparent = ghost || e.transparent; e.m.needsUpdate = true; }
      e.m.opacity = e.opacity * root.userData.ghost;
      e.m.depthWrite = ghost ? false : e.depthWrite;
    }
  }
}
const _textNdc = new THREE.Vector3();
// Is there a clear line from p along the unit direction for reach metres? Colliders other than the rider's
// block it, and so do the drawn course and cart: buildings, walls and trim are drawn without colliders. The drawn
// check runs from the far end back to p, since a wall is only solid from the side it is drawn on.
function sightClear(p, direction, reach) {
  if (world.castRay(new RAPIER.Ray(p, direction), reach, true, undefined, undefined, undefined, undefined, collider => !riderByHandle.has(collider.handle) && !surfByHandle.get(collider.handle)?.cameraPass)) return false;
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
    collider => !riderByHandle.has(collider.handle) && collider.parent()?.handle !== cartBody.handle && !surfByHandle.get(collider.handle)?.cameraPass);
  if (hit) free = Math.min(free, hit.timeOfImpact ?? hit.toi);
  _settleRay.camera = camera; _settleScene.length = 0; _settleScene.push(courseGroup);
  _v3.set(-direction.x, -direction.y, -direction.z);
  _settleRay.set(_v.set(p.x, p.y, p.z).addScaledVector(_v3, -reach), _v3); _settleRay.far = reach - 0.1;
  for (const h of _settleRay.intersectObjects(_settleScene, true)) if (solidHit(h)) free = Math.min(free, reach - h.distance);
  return free;
}
const CHASE_GAP = 0.3, CHASE_EVERY = 0.08;
const chaseDirection = new THREE.Vector3(), chaseLook = new THREE.Vector3();
const chaseSide = new THREE.Vector3(), candidateSide = new THREE.Vector3();
const chaseTurns = [Math.PI / 3, -Math.PI / 3, Math.PI / 2, -Math.PI / 2, Math.PI];

// Look around the obstacle when pulling straight in would put the lens inside the rider.
// Keep an already clear shoulder until the original view has enough room to return.
function chooseChaseView(chest, direction, length) {
  const reach = length + CHASE_GAP;
  const free = chaseReach(chest, direction, reach);
  const direct = free >= reach ? Infinity : Math.max(0.12, free - CHASE_GAP);
  const sideReach = Math.min(length, 4.5);
  // tumbling on the ground, a view pulled in to less than about half its length leaves the camera hugging whatever
  // is in the way (the parkade's shuttle bus), so a clear shoulder is preferred sooner than in the air
  const grounded = G.state === 'ragdoll' && !Aerial.airborne() ? length * (G.chaseSide ? 0.65 : 0.55) : 0;
  if (direct >= Math.max(G.chaseSide ? 2.8 : 2.0, grounded) || sideReach < 2) {
    G.chaseSide = false;
    return direct;
  }
  function roomAlong(side) {
    const room = Math.min(sideReach, chaseReach(chest, side, sideReach + CHASE_GAP) - CHASE_GAP);
    if (room < 2 || chest.y + side.y * room < groundAt(chest.x + side.x * room, chest.z + side.z * room) + 0.45) return 0;
    return room;
  }
  if (G.chaseSide) {
    const room = roomAlong(chaseSide);
    if (room) return room;
  }
  const yaw = Math.atan2(direction.x, direction.z);
  for (const turn of chaseTurns) {
    candidateSide.set(Math.sin(yaw + turn), 0.72, Math.cos(yaw + turn)).normalize();
    const room = roomAlong(candidateSide);
    if (room) {
      chaseSide.copy(candidateSide);
      G.chaseSide = true;
      return room;
    }
  }
  G.chaseSide = false;
  return direct;
}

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
    // keep-in-frame safety net (measured after the camera moves, below): a fast flight can outrun the camera's
    // swing out to the side view, so while the rider sits near an edge the aim leans back toward them and the
    // camera pulls back a little. It eases off once they are comfortably inside the shot.
    if (G.state === 'ragdoll' && G.frameFix > 0.001) {
      target.lerp(riderCenter(_v), Math.min(0.6, G.frameFix * 1.5));
      dist *= 1 + G.frameFix;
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
  C.yaw = damp(C.yaw, yaw, 2.5 * hold, dt); C.pitch = damp(C.pitch, pitch, 3 * hold, dt); C.dist = damp(C.dist, dist, (G.focusT > 0 ? 6 : 2.5) * hold, dt); C.fov = damp(C.fov, fov, G.fovKick > 0.5 ? 18 : 5, dt);
  const cp = Math.cos(C.pitch);
  camera.position.set(C.tgt.x + Math.sin(C.yaw) * cp * C.dist, C.tgt.y + Math.sin(C.pitch) * C.dist, C.tgt.z + Math.cos(C.yaw) * cp * C.dist);
  camera.position.y = Math.max(camera.position.y, groundAt(camera.position.x, camera.position.z) + 0.6);
  // the jolt of a big break runs along the direction of the hit, not at random
  if (!settings.motion && G.kickT > 0) camera.position.addScaledVector(G.kickDir, Math.sin((KICK_TIME - G.kickT) * 75) * (G.kickT / KICK_TIME) * 0.09);
  if (!settings.motion && G.shake > 0.001) { const s = G.shake * 0.12; camera.position.x += rand(-s, s); camera.position.y += rand(-s, s); camera.position.z += rand(-s, s); }
  // Test the actual, damped eye position after ground clearance. During a turn or an impact
  // recovery it can be on the opposite side of an obstacle from the desired camera position.
  chaseLook.copy(C.tgt);
  // Keep the original deck-side eye position. Moving it straight behind the cart
  // puts the Plaza start wall in front of the lens on a portrait display.
  const portraitApproach = camera.aspect < 0.85 && (G.state === 'aim' || G.state === 'rolling') && !Dressing.view();
  if (portraitApproach) {
    chaseLook.lerp(RB.chest.translation(), 0.78);
  }
  if ((portraitApproach || G.state === 'ragdoll') && !cut) {
    const chest = RB.chest.translation();
    chaseDirection.copy(camera.position).sub(chest);
    const length = chaseDirection.length();
    if (length > 0.001) {
      chaseDirection.divideScalar(length);
      G.chaseT = (G.chaseT ?? 0) - dt;
      if (G.chaseT <= 0) {
        G.chaseT = CHASE_EVERY;
        const wasSide = G.chaseSide;
        G.chaseFree = chooseChaseView(chest, chaseDirection, length);
        if (G.chaseSide && !wasSide) G.chaseDist = G.chaseFree;
      }
      // Cross to the rider's side at once; ease back out when the obstruction has passed.
      const allowed = Math.min(length, G.chaseFree ?? Infinity);
      if (G.chaseSide) chaseDirection.copy(chaseSide);
      if (G.chaseSide || allowed < length) G.chaseDist = Math.min(allowed, G.chaseDist ?? allowed);
      if (G.chaseDist != null) {
        G.chaseDist = Math.min(allowed, damp(G.chaseDist, allowed, 7, dt));
        camera.position.copy(chest).addScaledVector(chaseDirection, G.chaseDist);
        chaseLook.lerp(chest, G.chaseSide ? 1 : 1 - G.chaseDist / length);
        if (length - G.chaseDist < 0.01 && allowed === length) G.chaseDist = null;
      }
    }
  } else {
    G.chaseT = 0; G.chaseFree = Infinity; G.chaseDist = null; G.chaseSide = false;
  }
  camera.lookAt(chaseLook);
  if (Math.abs(camera.fov - C.fov) > 0.01) { camera.fov = C.fov; camera.updateProjectionMatrix(); }
  if (G.state === 'ragdoll' && Aerial.airborne() && !cut) {
    // how far past a comfortable edge the rider sits (the bottom edge leaves room for the air panel)
    camera.updateMatrixWorld();
    const p = riderCenter(_v).project(camera);
    // (a portrait phone's card sits higher up its tall screen, over the lower third)
    const floor = camera.aspect < 0.85 ? -0.22 : -0.4;
    const over = Math.max(Math.abs(p.x) - 0.62, p.y - 0.62, floor - p.y, 0);
    G.frameFix = over > 0 ? Math.min(0.6, (G.frameFix ?? 0) + over * 8 * dt) : Math.max(0, (G.frameFix ?? 0) - 0.25 * dt);
    // and nudge the smoothed camera itself, in proportion, so the correction starts this frame rather than after the lag
    if (over > 0) { C.tgt.lerp(_v.copy(riderCenter(_v)), Math.min(0.5, over * 6 * dt)); C.dist *= 1 + Math.min(0.05, over * 2 * dt); }
  } else if (G.frameFix) G.frameFix = G.state === 'ragdoll' ? Math.max(0, G.frameFix - 0.5 * dt) : 0;
  updateSeeThrough(dt);
  sky.position.copy(camera.position);
  sun.position.copy(C.tgt).addScaledVector(SUN_DIR, 40); sun.target.position.copy(C.tgt);
}
