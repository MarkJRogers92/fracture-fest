// ---------- camera ----------
function riderCenter(out) { const t = RB.chest.translation(); return out.set(t.x, t.y, t.z); }
// The settle camera picks a side with a clear view of the rider: rays from the head, chest and pelvis toward
// each candidate camera spot, blocked by anything but the rider (props, the cart, walls). It prefers the
// current side, and on a portrait screen it looks down from higher up so the cart cannot sit in front.
const SETTLE_PARTS = ['head', 'chest', 'pelvis'];
const _settleRay = new THREE.Raycaster(), _v3 = new THREE.Vector3(), _settleScene = [];
function cameraObstacles(withCart) {
  _settleRay.camera = camera;
  _settleScene.length = 0;
  for (const child of courseGroup.children) {
    if (child.visible && child.name !== 'backdrop' && !child.userData.seeThrough) _settleScene.push(child);
  }
  // The hoist lives directly under scene. Include its cable and
  // supports, which have no collider, and the replayed prop transforms.
  if (ChainReaction.rig?.visible) _settleScene.push(ChainReaction.rig);
  // The five parked rides stay in the group but never block a camera ray.
  if (withCart && cartGroup.visible) for (const child of cartGroup.children)
    if (child.visible) _settleScene.push(child);
}
function solidHit(h) {
  for (let o = h.object; o; o = o.parent) if (!o.visible || o.userData.seeThrough) return false;
  const m = h.object.material;
  return h.object.isMesh && !(m && (m.transparent && m.opacity < 0.6 || m.depthWrite === false));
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
    const along = _v.copy(_ghostP).sub(_ghostEye).dot(_ghostSeg);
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
function updateSeeThrough(dt) {
  const live = G.state === 'ragdoll' || G.state === 'settle' || G.state === 'report';
  if (live) riderCenter(_stE);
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
const _textNdc = new THREE.Vector3(), _textView = new THREE.Vector3();
// Is there a clear line from p along the unit direction for reach metres? Colliders other than the rider's
// block it, and so do the drawn course and cart: buildings, walls and trim are drawn without colliders. The drawn
// check runs from the far end back to p, since a wall is only solid from the side it is drawn on.
const cameraHits = [];
function visibleHits() {
  cameraHits.length=0;
  return _settleRay.intersectObjects(_settleScene,true,cameraHits);
}
function sightClear(p, direction, reach, prepared = false) {
  if (world.castRay(new RAPIER.Ray(p, direction), reach, true, undefined, undefined, undefined, undefined, collider => !riderByHandle.has(collider.handle) && !surfByHandle.get(collider.handle)?.cameraPass)) return false;
  if (!prepared) cameraObstacles(true);
  _v3.set(-direction.x, -direction.y, -direction.z);
  _settleRay.set(_v.set(p.x, p.y, p.z).addScaledVector(_v3, -reach), _v3); _settleRay.far = reach - 0.1;
  return !visibleHits().some(solidHit);
}
// How far the chase camera can sit from p along the unit direction before something solid is in the way: colliders
// (not the rider's or the cart's, which is see-through wire) and the drawn course, checked from the far end back.
function chaseReach(p, direction, reach, replay = false) {
  let free = reach;
  const hit = world.castRay(new RAPIER.Ray(p, direction), reach, true, undefined, undefined, undefined, undefined,
    // Replay poses move the meshes, but physics still holds the last frame.
    collider => (!replay || collider.parent()?.isFixed()) && !riderByHandle.has(collider.handle) &&
      collider.parent()?.handle !== cartBody.handle && !surfByHandle.get(collider.handle)?.cameraPass);
  if (hit) free = Math.min(free, hit.timeOfImpact ?? hit.toi);
  cameraObstacles(false);
  _v3.set(-direction.x, -direction.y, -direction.z);
  _settleRay.set(_v.set(p.x, p.y, p.z).addScaledVector(_v3, -reach), _v3); _settleRay.far = reach - 0.1;
  for (const h of visibleHits()) if (solidHit(h)) free = Math.min(free, reach - h.distance);
  return free;
}
const CHASE_GAP = 0.3, CHASE_EVERY = 0.08;
// Room around the shot. A clear line to the rider is not enough: at the parkade a rider landing in front of the shuttle
// bus left the camera a hand's width off the bus's face, looking along it, so the bus filled the left 43% of the
// screen, and a low tumble could put the lens inside a parked car. Rays from the lens toward points beside the rider,
// a third and two thirds of the way to the frame's edges, find anything solid in the near part of the shot (the floor
// never counts); a crowded view hands over to a clear shoulder, as a blocked one does. Coming back from a shoulder
// needs more room than leaving for one, so the camera does not flick between them.
const CHASE_CROWD = 0.5, CHASE_CROWD_BACK = 0.65;
const _crowdLens = new THREE.Vector3(), _crowdSide = new THREE.Vector3(), _crowdTo = new THREE.Vector3();
const protectedVenue = () => !!ChainReaction.rig?.visible || activeCourse.id === 'putt' || activeCourse.id === 'funeral' || activeCourse.id === 'bowling';
const _crowdUp = new THREE.Vector3(), _crowdRay = new THREE.Ray(), _crowdHit = new THREE.Vector3();
function chaseCrowded(chest, direction, distance, near) {
  _crowdLens.set(chest.x, chest.y, chest.z).addScaledVector(direction, distance);
  _crowdSide.set(direction.z, 0, -direction.x);
  if (_crowdSide.lengthSq() < 1e-6) return false;   // looking straight down: nothing stands beside the shot
  _crowdSide.normalize();
  const halfWidth = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect * distance;
  _crowdUp.crossVectors(direction, _crowdSide).normalize();
  const overhead = protectedVenue();
  for (const k of (overhead ? [.33,-.33,.67,-.67,0] : [.33,-.33,.67,-.67])) {
    _crowdTo.copy(chest).addScaledVector(k ? _crowdSide : _crowdUp, k ? k * halfWidth : .65 * halfWidth / camera.aspect).sub(_crowdLens);
    const length = _crowdTo.length();
    if (length < 0.01) continue;
    _crowdTo.divideScalar(length);
    // Draw-only signage and rooflines have no corresponding Rapier shape.
    if (courseGroup.userData.shotBlocks) {
      _crowdRay.set(_crowdLens, _crowdTo);
      for (const box of courseGroup.userData.shotBlocks)
        if (box.containsPoint(_crowdLens) || (_crowdRay.intersectBox(box, _crowdHit) && _crowdHit.distanceTo(_crowdLens) < length * near)) return true;
    }
    const hit = world.castRayAndGetNormal(new RAPIER.Ray(_crowdLens, _crowdTo), length * near, true,
      undefined, undefined, undefined, undefined,
      collider => !riderByHandle.has(collider.handle) && collider.parent()?.handle !== cartBody.handle && !surfByHandle.get(collider.handle)?.cameraPass);
    if (hit && ((hit.timeOfImpact ?? hit.toi) < 0.01 || hit.normal.y < 0.7)) return true;
  }
  return false;
}
const chaseDirection = new THREE.Vector3(), chaseLook = new THREE.Vector3();
const chaseSide = new THREE.Vector3(), candidateSide = new THREE.Vector3();
const chaseTurns = [Math.PI / 3, -Math.PI / 3, Math.PI / 2, -Math.PI / 2, Math.PI];
const trailingTurns = [0, ...chaseTurns], chaseProbe = new THREE.Vector3();

// Look around the obstacle when pulling straight in would put the lens inside the rider.
// Keep an already clear shoulder until the original view has enough room to return.
function chooseChaseView(chest, direction, length) {
  const reach = length + CHASE_GAP;
  const free = chaseReach(chest, direction, reach);
  const direct = free >= reach ? Infinity : Math.max(0.12, free - CHASE_GAP);
  const sideReach = Math.min(length, 4.5);
  // tumbling on the ground, a view pulled in to less than about half its length leaves the camera hugging whatever
  // is in the way (the parkade's shuttle bus), so a clear shoulder is preferred sooner than in the air
  const onGround = G.state === 'ragdoll' && !Aerial.airborne();
  const grounded = onGround ? length * (G.chaseSide ? 0.65 : 0.55) : 0;
  const checkEdges = onGround || (G.cut?.t > 0 && G.state === 'ragdoll') || (protectedVenue() && G.state === 'ragdoll');
  const roomy = !checkEdges || !chaseCrowded(chest, direction, Math.min(direct, length), G.chaseSide ? CHASE_CROWD_BACK : CHASE_CROWD);
  G.chaseStuck = false;
  if ((direct >= Math.max(G.chaseSide ? 2.8 : 2.0, grounded) && roomy) || sideReach < 2) {
    G.chaseSide = false;
    return direct;
  }
  function roomAlong(side, contact) {
    // During a pile-up, allow loose props right at the point of impact.
    // Walls and the floor still block the entire path from the chest.
    if (contact && world.castRay(new RAPIER.Ray(chest, side), contact, true, undefined, groups(0xffff, GRP.WORLD))) return 0;
    const from = contact ? chaseProbe.copy(chest).addScaledVector(side, contact) : chest;
    const room = Math.min(sideReach, contact + chaseReach(from, side, sideReach + CHASE_GAP - contact) - CHASE_GAP);
    if (room < 2 || chest.y + side.y * room < groundAt(chest.x + side.x * room, chest.z + side.z * room) + 0.45) return 0;
    if (checkEdges && chaseCrowded(chest, side, room, CHASE_CROWD)) return 0;
    return room;
  }
  function shoulder(yaw, rise, contact = 0) {
    if (G.chaseSide) {
      const room = roomAlong(chaseSide, contact);
      if (room) return room;
    }
    for (const turn of contact ? trailingTurns : chaseTurns) {
      candidateSide.set(Math.sin(yaw + turn), rise, Math.cos(yaw + turn)).normalize();
      const room = roomAlong(candidateSide, contact);
      if (room) {
        chaseSide.copy(candidateSide);
        G.chaseSide = true;
        return room;
      }
    }
    return 0;
  }
  const yaw = Math.atan2(direction.x, direction.z);
  const side = shoulder(yaw, .72);
  if (side) return side;
  // A stack of prizes can block every shoulder at once. Try looking
  // down from behind the rider before pulling the lens inside the body.
  if (direct < 2 && G.state === 'ragdoll') {
    const v = RB.chest.linvel();
    const trail = Math.hypot(v.x, v.z) > 1 ? Math.atan2(-v.x, -v.z) : yaw;
    const above = shoulder(trail, 1.25, Math.min(1.25, sideReach * .48));
    if (above) return above;
  }
  G.chaseSide = false;
  G.chaseStuck = !roomy;
  return direct;
}

const SETTLE_SWAY = 0.22, _settleDir = new THREE.Vector3();
function settleView() {
  const portrait = camera.aspect < 0.85, pitch = portrait ? 0.72 : 0.42, dist = portrait ? 6.4 : 5.4;
  const from = RB.chest.translation(), start = Math.atan2(camera.position.x - from.x, camera.position.z - from.z);
  // checks reach a little past the camera, which can sit a touch further out than asked (zoom, damping)
  const reach = dist * 1.1 + 0.3;
  // The scene stays fixed throughout this set of candidate angles.
  cameraObstacles(true);
  const clearAt = yaw => {
    const direction = { x: Math.cos(pitch) * Math.sin(yaw), y: Math.sin(pitch), z: Math.cos(pitch) * Math.cos(yaw) };
    let clear = 0;
    for (const k of SETTLE_PARTS) {
      const p = RB[k].translation();
      if (sightClear({ x: p.x, y: p.y + 0.05, z: p.z }, direction, reach, true)) clear++;
    }
    // the camera spot itself must be above the ground there
    const cx = from.x + direction.x * dist, cz = from.z + direction.z * dist;
    if (from.y + direction.y * dist < groundAt(cx, cz) + 0.5) clear = Math.min(clear, 1);
    return clear;
  };
  // a wall or vehicle filling the near part of the shot (the parkade's shuttle bus seen end-on) spoils it even with
  // the rider in clear view
  const crowdedAt = yaw => chaseCrowded(from, _settleDir.set(Math.cos(pitch) * Math.sin(yaw), Math.sin(pitch), Math.cos(pitch) * Math.cos(yaw)), dist, CHASE_CROWD);
  const full = SETTLE_PARTS.length;
  let best = null;
  for (let i = 0; i < 16; i++) {
    const yaw = start + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 8), clear = clearAt(yaw);
    const roomy = clear === full && !crowdedAt(yaw);
    const score = clear * 10 + (roomy ? 5 : 0) - i * 0.1;
    if (!best || score > best.score) best = { yaw, score, clear, roomy };
    if (roomy) break;
  }
  // the camera sways slowly to keep the shot alive, but only if both ends of the sway are clear and roomy too
  const swayOk = yaw => clearAt(yaw) === full && !crowdedAt(yaw);
  const sway = best.roomy && swayOk(best.yaw - SETTLE_SWAY) && swayOk(best.yaw + SETTLE_SWAY) ? SETTLE_SWAY : 0;
  // when the current side is blocked, cut to the clear one: a swing round would pass through whatever is in the way.
  // Cut too when the crash camera was holding the lens off its orbit (pulled in or round to a shoulder): letting go
  // would jump back to the orbit's own spot, never checked, and swing from there (beside the parkade's bus).
  const held = G.chaseSide || G.chaseDist != null;
  return { yaw: best.yaw, pitch, dist, clear: best.clear, sway, snap: best.yaw !== start || held };
}
// Stick input is integrated on the render clock, independent of game/replay speed.
// A radial dead zone keeps diagonals smooth. Ignore a tilted stick during an R3 click.
function orbitStick(pad, pressed, just, dt) {
  if (just(11)) return { center: true };
  if (pressed[11]) return null;
  const x = pad.axes[2] || 0, y = pad.axes[3] || 0;
  const length = Math.hypot(x, y), dead = .18;
  if (!Number.isFinite(length) || length <= dead || !(dt > 0)) return null;
  const amount = (Math.min(length, 1) - dead) / (1 - dead);
  const gain = dt * amount * (.38 + .62 * amount) / length;
  return { yaw: -x * gain * 2.8, pitch: y * gain * 1.65 };
}

// Keep a world-space bearing so a roll, trick or director cut cannot rotate the controls.
function moveOrbit(owner, move, heading, chest) {
  if (move.center) {
    owner.manualView = { yaw: heading + Math.PI, pitch: .4, follow: true };
    return;
  }
  if (!owner.manualView) {
    const { x, y, z } = camera.position;
    owner.manualView = { yaw: Math.atan2(x - chest.x, z - chest.z),
      pitch: Math.atan2(y - chest.y, Math.hypot(x - chest.x, z - chest.z)) };
  }
  const view = owner.manualView;
  view.follow = false;
  view.yaw += move.yaw;
  view.pitch = clamp(view.pitch + move.pitch, .06, 1.24);
}

function liveOrbit(move) {
  Arrival.skip();
  const C = G.cam;
  moveOrbit(C, move, G.aimYaw, RB.chest.translation());
  C.userYaw = C.userPitch = 0;
  if (move.center) {
    C.zoom = 1;
    G.chaseSide = false;
    G.chaseT = 0;
  }
}

function limitBackWall(eye) {
  const id = activeCourse.id;
  if (id === 'bowling') eye.z = Math.min(eye.z, 15.8);
  if (activeCourse.trip) eye.z = Math.min(eye.z, 26.6);
  if (id === 'barn' || id === 'trampoline' || id === 'furniture') eye.z = Math.min(eye.z, 22.8);
}


// A single short suspension response per cluster of contacts. Its phase
// follows the fixed game tick, so slow motion still resolves a clean kick
// and scraping several rails at once cannot stack a screenful of noise.
const cameraPulse = (() => {
  const axis = V3(), recoil = V3();
  let strength = 0, age = 1;
  function reset() { age = 1; strength = 0; }
  function push(direction, speed, soft) {
    if (settings.motion) return;
    const hit = THREE.MathUtils.smoothstep(speed, 2.5, 15) * (soft ? .55 : 1);
    if (hit <= strength * Math.exp(-age * 8)) return;
    axis.copy(direction).normalize();
    strength = hit; age = 0;
  }
  function step(eye, dt, manual, cut) {
    if (settings.motion) reset();
    if (age >= .54) return;
    age += dt;
    const amount = strength * Math.exp(-age * 8) * (manual ? .32 : cut ? .53 : 1);
    const travel = .14 * Math.sin(age * 45);
    recoil.copy(axis).multiplyScalar(travel);
    recoil.y += .047 * Math.sin(age * 73);
    recoil.x += .036 * Math.sin(age * 56);
    eye.addScaledVector(recoil, amount);
  }
  return { reset, push, step };
})();

// Lead a hard landing only while the ground is the next likely contact.
// A wall intercept already has its own target, and portrait framing has less room.
function crashLead(push, intercept, portrait) {
  return .055 * push * (1 - clamp(intercept || 0, 0, 1)) * (portrait ? .5 : 1);
}

// The last part of a close-up blends back into the ordinary chase framing.
function crashCutWeight(seconds) {
  return THREE.MathUtils.smoothstep(seconds, 0, .24);
}

// Tilt within the current clear shot to keep the orange spot above the
// controls. Cap that tilt at the rider's head. Damp it over moving props.
const dropView = new THREE.Quaternion(), dropLocal = new THREE.Vector3();
function frameDrop(C, spot, dt) {
  let tilt = 0;
  if (spot) {
    dropView.copy(camera.quaternion).invert();
    const angle = p => {
      dropLocal.copy(p).sub(camera.position).applyQuaternion(dropView);
      return Math.atan2(dropLocal.y, -dropLocal.z);
    };
    const portrait = camera.aspect < .85;
    const bottom = portrait ? clamp(1-250/innerHeight, .55, .66) : .73;
    const half = Math.tan(C.fov * Math.PI / 360);
    const aim = angle(spot) - Math.atan((1-2*bottom)*half);
    const head = angle(RB.head.translation()) - Math.atan(.57*half);
    tilt = clamp(Math.max(head, aim), -.33, 0);
  }
  C.dropTilt = damp(C.dropTilt || 0, tilt, 13, dt);
  if (Math.abs(C.dropTilt) > .0001) camera.rotateX(C.dropTilt);
  else C.dropTilt = 0;
}

function updateCamera(dt) {
  if (Scout.active) { Scout.view(dt); return; }
  const C = G.cam; let target = _v2, yaw, pitch, dist, fov = 50;
  const wave = Crashdown.showingWave();
  const drop = G.state === 'ragdoll' && !settings.motion ? Crashdown.aimPoint : null;
  const follow = G.state==='ragdoll' && !settings.motion && !C.manualView && !(G.cut?.t>0) && G.focusT<=0 && !isSafety();
  const wall = follow && Aerial.airborne() ? 1-THREE.MathUtils.smoothstep(RiderMotion.interceptTime,.035,.3) : 0;
  C.interceptMix = follow ? damp(C.interceptMix||0,wall,wall?16:10,dt) : 0;
  const manual = G.state !== 'title' && C.manualView;
  if (manual) {
    if (manual.follow) manual.yaw = G.aimYaw + Math.PI;
    yaw = C.yaw + Math.atan2(Math.sin(manual.yaw - C.yaw), Math.cos(manual.yaw - C.yaw));
    pitch = manual.pitch;
    const approach = G.state === 'aim' || G.state === 'rolling';
    dist = approach ? 5.6 : G.state === 'settle' ? 4.4 : 6.6;
    if (camera.aspect < .85) dist += 1.1;
    riderCenter(target);
    // Lead by about one smoothing interval. Manual framing follows the rider, not the landing marker.
    const velocity = (approach ? cartBody : RB.chest).linvel();
    const lead = G.timeScale / 16;
    target.x += velocity.x * lead;
    target.y += velocity.y * lead + (approach ? .15 : 0);
    target.z += velocity.z * lead;
    G.cut = null;
  } else if (G.state === 'title') {
    // a three-quarter close-up of the rider waiting in the cart, set to the right of the menu panel
    G.titleT += dt;
    const c = cartBody.translation(), r = cartBody.rotation();
    _v.set(0, 0, 1).applyQuaternion(_q.set(r.x, r.y, r.z, r.w));
    // Keep the guard out of the near foreground, including at both ends of the idle pan.
    const guarded = ['plaza', 'garage', 'loading-dock', 'mall', 'airport'].includes(activeCourse.id);
    yaw = Math.atan2(_v.x, _v.z) + (guarded ? 0.48 : 0.78) + (settings.motion ? 0 : Math.sin(G.titleT * 0.12) * 0.1);
    const wide = innerWidth / innerHeight > 1.15, side = wide ? clamp(camera.aspect * 0.85, 1.25, 2.3) : 0;
    target.set(c.x, c.y + (wide ? 1.0 : 1.25), c.z);
    target.x -= Math.cos(yaw) * side; target.z += Math.sin(yaw) * side;
    pitch = 0.18; dist = wide ? 4.7 : 7.4; fov = 46;
    const o = activeCourse.titleCamera?.(target);
    if (o) { yaw += o.yaw ?? 0; pitch = o.pitch ?? pitch; dist = o.dist ?? dist; }
  } else if (G.state === 'aim' || G.state === 'rolling') {
    const t = cartBody.translation(); target.set(t.x + 0.3, t.y + 1.0, t.z + 1.6);
    yaw = 2.72; pitch = 0.38; dist = 6.2;
    if (activeCourse.id !== 'plaza') { target.z += 1.15; yaw = 2.84; pitch = 0.42; dist = 7.1; }
    // landscape: aim a little lower, so the arrow and the dashes down the run fill the frame
    if (camera.aspect >= 0.85 && G.state === 'aim') target.y -= 0.38;
    // Portrait needs the rider and the line of travel in the same narrow frame.
    // Leave the Plaza eye offset to clear the wall behind the start.
    if (camera.aspect < 0.85 && activeCourse.id !== 'plaza') {
      yaw = Math.PI - 0.065; target.x = t.x; pitch = 0.33;
      // Frame both the rider and the painted EXIT lane on narrow screens. Ease back
      // to the normal chase view by the time the wheels reach the slope.
      if (isSafety() && activeCourse.id === 'garage') {
        const deck = clamp((activeCourse.lip - t.z) / (activeCourse.lip - activeCourse.start.z), 0, 1);
        yaw -= 0.31 * deck;
        target.x -= 0.96 * deck;
        dist += 1.45 * deck;
        fov += clamp((0.7 - camera.aspect) * 40, 0, 15) * deck;
      }
    }
    // dressing the set: look down at the slot being changed, then drift back to the cart
    const slot = Dressing.view();
    if (slot) { target.set(slot.x, slot.y + 0.3, slot.z); yaw = 2.62; pitch = 0.72; dist = 7.4; }
    if (G.state === 'rolling') {
      const v = cartBody.linvel();
      const speed = Math.hypot(v.x, v.z);
      target.z += clamp(v.z * .15, -.8, 2.2);
      dist += Math.min(1.6, speed * .12);
      if (!settings.motion) {
        // Accelerate into the shot without hiding the lip. Keep the
        // portrait lane centred during a last-second sideways bail.
        const fast = THREE.MathUtils.smoothstep(speed, 5, 17);
        const wide = camera.aspect >= .85;
        const lead = clamp(v.x / 8, -1, 1);
        target.x += lead * (wide ? .85 : .4);
        yaw += lead * (wide ? .1 : .045);
        pitch -= fast * (wide ? .037 : .015);
        fov += fast * (wide ? 4 : 2);
      }
    }
  } else {
    riderCenter(target); const v = RB.chest.linvel(); target.x += v.x * 0.12; target.y += v.y * 0.06 + 0.2; target.z += v.z * 0.15;
    yaw = 1.2; pitch = 0.27; dist = 7.2;
    // air time: a slow push in while the clock runs slow, released as it speeds back up for the landing
    if (!settings.motion && G.state === 'ragdoll' && G.slowT <= 0 && G.timeScale < 0.95) { const k = (1 - G.timeScale) / 0.7; dist *= 1 - 0.2 * k; fov = 50 - 7 * k; }
    // in flight, frame the predicted landing too: the target leans toward it and the camera rises a little, so
    // the marker sits in the middle of the screen instead of under the HUD. Reduce motion uses a fixed lift instead.
    if (drop && RUN.crashdown) {
      // Hold the takeoff side through the dive. Looking along the new, nearly
      // vertical velocity would swing the camera just as the target is hit.
      const portrait = camera.aspect < .85;
      yaw = C.yaw;
      pitch = portrait ? .81 : .63;
      fov = 52;
      const h = Math.max(0, target.y-drop.y);
      dist = Math.max(portrait ? 8.5 : 7.1, h*1.45+3);
      target.lerp(drop,.6);
    } else if (G.state === 'ragdoll' && Aerial.airborne()) {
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
          const offset = activeCourse.trip ? .66 : 1.15;
          const sides = [behind + offset, behind - offset];
          yaw = Math.cos(sides[0] - C.yaw) >= Math.cos(sides[1] - C.yaw) ? sides[0] : sides[1];
          pitch += 0.14;
        }
        yaw = C.yaw + Math.atan2(Math.sin(yaw - C.yaw), Math.cos(yaw - C.yaw));
        dist = clamp(Math.max(dist, gap * (portrait ? 1.05 : 0.85) + 2.5), dist, 19);
        if (drop) {
          // Fit both routes. A tall screen needs clear space above the touch
          // arrows, particularly when the rider is high over a stairwell.
          const rise = Math.max(0, RB.chest.translation().y - drop.y);
          dist = Math.max(dist, Math.min(22, rise * (portrait ? 1.82 : 1.55) + 4));
          // Looking straight down a long arc puts the far marker behind
          // the score. Use a shallower angle while there's still a long
          // distance to travel, then rise gently as the two spots meet.
          pitch = portrait ? .38 + .27 * (1-THREE.MathUtils.smoothstep(flat,6,21)) : Math.max(pitch,.5);
          fov = Math.max(fov, portrait ? 58 : 49);
          target.lerp(drop,portrait ? .46 : .24);
        }
      } else if (settings.motion) { pitch += 0.1; dist += 0.8;
        if(activeCourse.trip){yaw=G.aimYaw+Math.PI-(portrait?0:.53);pitch=.48;}
        if (Crashdown.aimPoint) {
          // Reduced motion uses a single wider angle for the whole flight.
          yaw = G.aimYaw + Math.PI - (portrait ? 0 : .94);
          pitch = portrait ? .55 : .5;
          dist = 17;
          fov = 55;
          target.y = lerp(target.y, Crashdown.aimPoint.y, .48);
        }
      }
    }
    // Slide down to a low shoulder as a hard landing approaches. Use the
    // existing terrain prediction even when the drawn landing guide is off.
    // No extra casts, hard cuts or changes to turn input or simulation time.
    if (G.state === 'ragdoll' && !isSafety() && !settings.motion && G.focusT <= 0 && Aerial.airborne() && !(drop && RUN.crashdown)) {
      const push = ReplayAngles.approach(Aerial.landIn(), v.y, Mutators.gravity());
      const room = push * (camera.aspect < .85 ? .5 : 1) * clamp(1 - (G.frameFix || 0) * 3, 0, 1);
      pitch -= .135 * room;
      fov -= 3.2 * room;
      dist *= 1 - .105 * room;
      const lead = crashLead(push, C.interceptMix, camera.aspect < .85);
      target.x += clamp(v.x * lead, -.45, .45);
      target.y += clamp(v.y * lead, -.55, 0);
      target.z += clamp(v.z * lead, -.55, .55);
    }
    // A shop window, gate or stack can interrupt the forecast landing.
    // Frame the near collision first, then follow a fast skid without
    // swinging the camera around every time the ragdoll changes direction.
    if (follow && C.interceptMix>.001 && !(drop && RUN.crashdown)) {
      const mix=C.interceptMix;
      target.lerp(RiderMotion.intercept,mix*.57);
      dist=lerp(dist,Math.min(dist,camera.aspect<.85?7.4:6.3),mix*.65);
      pitch+=.085*mix;
    }
    if (follow && !Aerial.airborne()) {
      const skid=THREE.MathUtils.smoothstep(Math.hypot(v.x,v.z),3,12);
      pitch+=skid*.12;
      dist+=skid*.7;
      fov+=skid*2;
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
  if (!manual && !settings.motion && !wave && G.focusT > 0 && G.focus) {
    // the punch-in only happens if the camera's line to the hit is clear (not through the cart or a wall)
    const t = RB[G.focus].translation();
    // Previously a clear close-up could fly behind a door or prop while
    // the rider rolled. Recheck moving occluders at most 12 times a second.
    if (G.focusClear == null || (G.focusCheckT??0)<=G.simT) {
      G.focusCheckT=G.simT+.085;
      _v.set(camera.position.x - t.x, camera.position.y - t.y, camera.position.z - t.z);
      const reach = _v.length(); _v.normalize();
      G.focusClear = sightClear({ x: t.x, y: t.y, z: t.z }, { x: _v.x, y: _v.y, z: _v.z }, reach);
    }
    if (G.focusClear) { target.lerp(_v.set(t.x, t.y, t.z), 0.7); dist *= camera.aspect < 0.85 ? 0.78 : 0.5; fov = camera.aspect < 0.85 ? 46 : 40; }
  } else G.focusClear = null;
  if (settings.motion) G.cut = null;
  const cut = !wave && G.cut && G.cut.t > 0 && G.state !== 'title' ? G.cut : null;
  if (cut) {
    cut.t -= dt;
    const weight = crashCutWeight(cut.t);
    const t = RB[cut.part].translation(), c = RB.chest.translation();
    target.x = lerp(target.x, (t.x + c.x) / 2, weight);
    target.y = lerp(target.y, (t.y + c.y) / 2 + 0.1, weight);
    target.z = lerp(target.z, (t.z + c.z) / 2, weight);
    yaw += Math.atan2(Math.sin(cut.yaw - yaw), Math.cos(cut.yaw - yaw)) * weight;
    pitch = lerp(pitch, cut.pitch, weight);
    dist = lerp(dist, cut.dist, weight);
    fov = lerp(fov, cut.fov, weight);
    if (cut.fresh) G.chaseT = 0;
  }
  if (G.fovKick > 0.01 && !settings.motion) { fov -= G.fovKick; dist *= 1 - G.fovKick * 0.02; }
  G.fovKick = damp(G.fovKick || 0, 0, 7, dt);
  yaw += C.userYaw; pitch = clamp(pitch + C.userPitch, 0.05, 1.2); dist *= C.zoom;
  // Crossing the ±π seam after a sideways flight should never send
  // the spectator the long way around the rider.
  if (!manual && !C.snap && !cut?.fresh) yaw = C.yaw + Math.atan2(Math.sin(yaw - C.yaw), Math.cos(yaw - C.yaw));
  // the chase camera trails a falling rider a little, so big tumbles have weight
  const k = manual ? 16 : cut ? 12 : drop && RUN.crashdown ? 7 : G.state === 'title' ? 1.5 : G.state === 'ragdoll' ? 3.4 + (follow ? 2*C.interceptMix + (Aerial.airborne()?0:1.1) : 0) : 5;
  // Cut to a newly loaded course instead of flying through its architecture.
  if (C.snap || (G.state === 'title' && settings.motion)) {
    C.snap = false;
    C.tgt.copy(target); C.yaw = yaw; C.pitch = pitch; C.dist = dist; C.fov = fov;
  }
  if (cut?.fresh) {
    cut.fresh = false;
    C.tgt.copy(target); C.yaw = yaw; C.pitch = pitch; C.dist = dist; C.fov = fov;
  }
  if (!manual && G.settleView?.snap && !cut && G.state === 'settle') {
    G.settleView.snap = false;
    C.tgt.copy(target); C.yaw = yaw; C.pitch = pitch; C.dist = dist; C.fov = fov;
  }
  C.tgt.x = damp(C.tgt.x, target.x, k, dt); C.tgt.y = damp(C.tgt.y, target.y, k, dt); C.tgt.z = damp(C.tgt.z, target.z, k, dt);
  const hold = manual ? 7 : cut ? 9 : drop && RUN.crashdown ? 1.7 : 1;
  C.yaw = damp(C.yaw, yaw, 2.5 * hold, dt); C.pitch = damp(C.pitch, pitch, 3 * hold, dt); C.dist = damp(C.dist, dist, (G.focusT > 0 ? 6 : 2.5) * hold, dt); C.fov = damp(C.fov, fov, G.fovKick > 0.5 ? 18 : 5, dt);
  const cp = Math.cos(C.pitch);
  camera.position.set(C.tgt.x + Math.sin(C.yaw) * cp * C.dist, C.tgt.y + Math.sin(C.pitch) * C.dist, C.tgt.z + Math.cos(C.yaw) * cp * C.dist);
  camera.position.y = Math.max(camera.position.y, groundAt(camera.position.x, camera.position.z) + 0.6);
  // the jolt of a big break runs along the direction of the hit, not at random
  if (!settings.motion && G.kickT > 0) camera.position.addScaledVector(G.kickDir, Math.sin((KICK_TIME - G.kickT) * 75) * (G.kickT / KICK_TIME) * 0.09);
  cameraPulse.step(camera.position, dt, manual, cut);
  // Test the actual, damped eye position after ground clearance. During a turn or an impact
  // recovery it can be on the opposite side of an obstacle from the desired camera position.
  chaseLook.copy(C.tgt);
  // Keep the original deck-side eye position. Moving it straight behind the cart
  // puts the Plaza start wall in front of the lens on a portrait display.
  const portraitApproach = !manual && camera.aspect < 0.85 && (G.state === 'aim' || G.state === 'rolling') && !Dressing.view();
  if (portraitApproach) {
    chaseLook.lerp(RB.chest.translation(), activeCourse.id === 'plaza' ? 0.78 : 0.38);
  }
  // Oversized foreground props can cross the approach or a cinematic cut.
  // Check the actual eye against their rendered geometry, including on desktop.
  const obstructedSet = protectedVenue();
  const protectShot = obstructedSet && (G.state === 'rolling' || G.state === 'ragdoll' || G.state === 'settle' || (G.state === 'aim' && !Dressing.view()));
  // Close-ups need the same clearance checks as the chase view. A prop can
  // move between the rider and the lens after the initial cut was selected.
  if (protectShot || manual || portraitApproach || G.state === 'ragdoll' || cut) {
    const chest = RB.chest.translation();
    chaseDirection.copy(camera.position).sub(chest);
    const length = chaseDirection.length();
    if (length > 0.001) {
      chaseDirection.divideScalar(length);
      G.chaseT = (G.chaseT ?? 0) - dt;
      // on the ground the lens can slide into a parked car between checks, so its own spot is tested every frame (four
      // short rays) and a crowded one is looked at again at once, unless the last look found nowhere better
      if (G.chaseT > 0 && !G.chaseSide && !G.chaseStuck && G.state === 'ragdoll' && (cut || protectShot || !Aerial.airborne())
        && chaseCrowded(chest, chaseDirection, Math.min(length, G.chaseDist ?? length), CHASE_CROWD)) G.chaseT = 0;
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
    G.chaseT = 0; G.chaseFree = Infinity; G.chaseDist = null; G.chaseSide = false; G.chaseStuck = false;
  }
  // The bowling backstop is solid. Don't put the eye behind its front panel.
  limitBackWall(camera.position);
  camera.lookAt(chaseLook);
  if (manual || cut || settings.motion || G.state !== 'ragdoll') C.dropTilt = 0;
  else if (drop || C.dropTilt) frameDrop(C, drop, dt);
  if (Math.abs(camera.fov - C.fov) > 0.01) { camera.fov = C.fov; camera.updateProjectionMatrix(); }
  // HUD projections also need the new orientation on the first frame of a camera cut.
  camera.updateMatrixWorld();
  if (G.state === 'ragdoll' && Aerial.airborne() && !cut) {
    // how far past a comfortable edge the rider sits (the bottom edge leaves room for the air panel)
    const p = riderCenter(_v).project(camera);
    // (a portrait phone's card sits higher up its tall screen, over the lower third)
    const floor = camera.aspect < 0.85 ? -0.22 : -0.4;
    const over = Math.max(Math.abs(p.x) - 0.62, p.y - 0.62, floor - p.y, 0);
    G.frameFix = over > 0 ? Math.min(0.6, (G.frameFix ?? 0) + over * 8 * dt) : Math.max(0, (G.frameFix ?? 0) - 0.25 * dt);
    // and nudge the smoothed camera itself, in proportion, so the correction starts this frame rather than after the lag
    if (over > 0) { C.tgt.lerp(_v.copy(riderCenter(_v)), Math.min(0.5, over * 6 * dt)); C.dist *= 1 + Math.min(0.05, over * 2 * dt); }
  } else if (G.frameFix) G.frameFix = G.state === 'ragdoll' ? Math.max(0, G.frameFix - 0.5 * dt) : 0;
  updateSeeThrough(dt);
  const watched = Arrival.view(dt, chaseLook);
  sky.position.copy(camera.position);
  placeSunShadows(watched === chaseLook ? C.tgt : watched);
}
