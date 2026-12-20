import { FollowThrough } from './modules/rider-performance.mjs';
// Small, joint-connected offsets on the visible skeleton. Rapier owns the
// actual release, collisions and scores. Replay samples the resulting poses.
const RiderMotion = (() => {
  const poses = {
    // Lean into the roll, cushion the bumps, counter-steer, look down at the lip.
    cart:       { pitch: .16, shock: .11, lean: .16, peek: .24 },
    wheelchair: { pitch: .10, shock: .07, lean: .10, peek: .21 },
    wagon:      { pitch: .13, shock: .14, lean: .23, peek: .24 },
    chair:      { pitch: .08, shock: .12, lean: .20, peek: .17 },
    gurney:     { pitch: .14, shock: .06, lean: .07, peek: .32 },
    scooter:    { pitch: .11, shock: .09, lean: .15, peek: .25 },
  };
  const acting = new THREE.Vector4(); // effort, protective wince, finger extension, gaze
  const identity = new THREE.Quaternion(), delta = identity.clone(), turn = identity.clone();
  const angles = new THREE.Euler(), joint = V3(), v = V3(), w = V3(), u = V3();
  const goal = V3(), elbow = V3(), axis = V3(), along = V3(), pole = V3();
  const approach = V3(), ray = new RAPIER.Ray(V3(), V3(0, -1, 0));
  const arm = ['upperArmL', 'upperArmR'], sleeve = ['forearmL', 'forearmR'];
  // Preserve the last small seat correction for a few frames after bail.
  const seated = ['chest', 'head', ...arm, ...sleeve];
  const offsets = Object.fromEntries(seated.map(k => [k, identity.clone()]));
  let transition = false, bank = 0, bump = 0, prevY = 0, prevT = 0, peek = 0, guard = 0;
  let lastHit = -1, recoil = 0;
  const impulse = V3(), follow = new FollowThrough();
  const solid = c => !riderByHandle.has(c.handle) && !cartHandles.has(c.handle) && !c.isSensor();

  function reset() {
    bank = bump = prevY = prevT = peek = guard = recoil = 0;
    follow.reset();
    lastHit = -1; impulse.set(0,0,0);
    transition = false;
    Vehicles.resetMotion();
    acting.set(0, 0, 0, 0);
    hands(0);
  }
  function impact(dir, speed) {
    const strength = clamp((speed - 3) / 10, 0, 1);
    if (strength <= recoil * Math.max(0, 1 - (G.simT - lastHit) * 7)) return;
    lastHit = G.simT; recoil = strength;
    impulse.copy(dir);
    v.copy(dir).applyQuaternion(turn.copy(RV.head.g.quaternion).invert());
    follow.kick(-v.x*strength,(-v.y+.5*v.z)*strength);
  }
  function hands(spread) {
    for (const part of sleeve) {
      const hand = RV[part].hand;
      if (hand) hand.rotation.x = .12 * spread;
    }
  }
  function restore(a, b, f) {
    if (!a || !b) acting.set(0, 0, 0, 0);
    else acting.set(lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f), lerp(a[3], b[3], f));
    hands(acting.z);
  }

  // Rotate about the socket, rather than a mesh's centre. A hand can move
  // without pulling a gap between the shirt and the shoulder.
  function socket(k, out) {
    const p = PARTS[k], parent = RV[p.parent].g;
    return out.subVectors(p.J, PARTS[p.parent].bind).applyQuaternion(parent.quaternion).add(parent.position);
  }
  function seat(k, x, y, z) {
    const obj = RV[k].g;
    obj.quaternion.multiply(delta.setFromEuler(angles.set(x, y, z)));
    obj.position.subVectors(PARTS[k].bind, PARTS[k].J).applyQuaternion(obj.quaternion).add(socket(k, joint));
  }
  // Keep the contact on the actual rail as the chest shifts. The pole of
  // the two-link solution is the original elbow, so the knees stay clear.
  function grip(i) {
    const a = arm[i], b = sleeve[i], upper = RV[a].g, lower = RV[b].g;
    const len = .31, shoulder = socket(a, joint);
    Vehicles.handhold(i ? -1 : 1, goal).applyQuaternion(cartGroup.quaternion).add(cartGroup.position);
    axis.subVectors(goal, shoulder);
    const raw = axis.length();
    if (raw < .001) {
      seat(a, 0, 0, 0); seat(b, 0, 0, 0);
      return;
    }
    axis.multiplyScalar(1 / raw);
    along.subVectors(PARTS[b].J, PARTS[a].J).applyQuaternion(upper.quaternion);
    const radius = along.length(), reach = clamp(raw, Math.abs(radius - len) + .001, radius + len - .0002);
    const x = (radius * radius + reach * reach - len * len) / (2 * reach);
    elbow.copy(along).addScaledVector(axis, -along.dot(axis));
    // A straight arm has no unique bend direction. Keep its elbow on
    // the outside of the knee, including as the shoulder passes the grip.
    const side = i ? -1 : 1;
    pole.set(side, -.32, -.55).applyQuaternion(cartGroup.quaternion);
    pole.addScaledVector(axis, -pole.dot(axis));
    if (elbow.lengthSq() < .0016) elbow.addScaledVector(pole, .045);
    if (elbow.lengthSq() < 1e-8) {
      seat(a, 0, 0, 0); seat(b, 0, 0, 0);
      return;
    }
    elbow.setLength(Math.sqrt(Math.max(0, radius * radius - x * x))).addScaledVector(axis, x);
    upper.quaternion.premultiply(turn.setFromUnitVectors(along.normalize(), v.copy(elbow).normalize()));
    upper.position.subVectors(PARTS[a].bind, PARTS[a].J).applyQuaternion(upper.quaternion).add(shoulder);
    w.copy(axis).multiplyScalar(reach).sub(elbow).normalize();
    lower.quaternion.premultiply(turn.setFromUnitVectors(v.set(0, -1, 0).applyQuaternion(lower.quaternion), w));
    lower.position.subVectors(PARTS[b].bind, PARTS[b].J).applyQuaternion(lower.quaternion).add(shoulder).add(elbow);
  }

  function ride(t, dt) {
    const id = Vehicles.current.id, profile = poses[id] || poses.cart;
    const aiming = G.state === 'aim', title = G.state === 'title', rolling = G.state === 'rolling';
    const charge = aiming && G.charging ? G.charge : 0;
    const motion = !settings.motion;
    const vel = cartBody.linvel(), spin = cartBody.angvel();
    const speed = rolling ? clamp(Math.hypot(vel.x, vel.z) / 13, 0, 1) : 0;
    const lead = rolling ? (activeCourse.lip - cartGroup.position.z) / Math.max(vel.z, 1) : 10;
    const load = rolling && (G.bailQueued?.loaded || brakeInput()) ? 1 : 0;
    const steer = title || Dispatch.active ? 0 : G.bailQueued?.side ?? steerInput();
    const jerk = rolling && prevT > 0 && G.simT > prevT ? clamp((vel.y - prevY) * .52, -1, 1) : 0;
    prevY = vel.y; prevT = G.simT;
    bump = damp(bump, jerk, 24, dt);
    bank = damp(bank, clamp(steer + spin.y * (id === 'chair' ? .38 : .06), -1, 1), 12, dt);
    peek = damp(peek, lead > -.06 ? 1 - THREE.MathUtils.smoothstep(lead, .02, .62) : 0, 14, dt);
    const strain = clamp(charge + speed * .27 + peek * .44 + .4 * load, 0, 1);
    const fidget = motion && aiming && !G.charging ? Math.sin(t * 1.85) : 0;
    // Let the head lead the initial lean. Keep hands on the handlebar.
    const nervous = settings.rider==='crew', rhythm = settings.rider==='disco';
    const tic = motion && (aiming || rolling) ? (nervous ? .014*Math.sin(t*19) : rhythm ? .046*Math.sin(t*6.3) : 0) : 0;
    const glance = motion && (aiming || title) ? .18 * Math.sin(t * 1.26) * Math.max(0, Math.sin(t * .96)) ** 3 : 0;
    const gaze = clamp(-bank * .55 + glance + G.aimYaw * .36, -.7, .7);
    acting.set(strain, 0, id === 'chair' ? .55 : (1 - strain) * .24, gaze);
    if (G.braced || G.state === 'settle') return;
    if (title) {
      // Keep the wave, with the other hand on the rail.
      if (id !== 'chair') { grip(0); if (!motion || t % 9 >= 1.9) grip(1); }
      return;
    }
    const squeeze = rolling ? G.charge * Math.exp(-G.simT * 11) : charge;
    const buzz = motion ? bump + speed * (.09 * Math.sin(t * 29) + .04 * Math.sin(t * 19)) : 0;
    const roll = motion ? bank * profile.lean : 0;
    const lean = profile.pitch * (squeeze * (id === 'gurney' ? .75 : 1.2) + peek + .4 * load) + profile.shock * buzz;
    seat('chest', lean + .031 * fidget, -.24 * roll, roll);
    seat('head', lean * .6 + profile.peek * peek + .015 * fidget + tic, gaze, -.31 * roll + .65*tic);
    for (let i = 0; i < 2; i++) {
      if (id === 'chair') {
        const side = i ? -1 : 1;
        seat(arm[i], -.12 * strain, -.65 * roll, side * (-.32 * speed + .06 * fidget) - roll);
        seat(sleeve[i], -.25 * strain, -roll, side * (-.21 * speed + .08 * fidget) - 1.3 * roll);
      } else grip(i);
    }
  }

  // Share the existing arm-bracing sweep with the live camera. Never run
  // another physics query or predict through the face of a vertical object.
  const intercept = V3();
  let interceptTime = Infinity;
  function fall(dt) {
    const live = G.state === 'ragdoll', air = live && Aerial.airborne();
    const t = G.simT, free = !G.xrayOn && currentFace !== 'ko';
    const velocity = RB.chest.linvel();
    let eta = air ? Aerial.landIn() : Infinity;
    approach.set(0, -1, 0);
    if (air && free && !settings.motion) {
      // A wall or shop window can arrive before the forecast ground.
      const speed = v.copy(velocity).length();
      if (speed > 4) {
        ray.origin.copy(RV.chest.g.position);
        ray.dir.copy(v).multiplyScalar(1 / speed);
        const hit = world.castRayAndGetNormal(ray, speed * .3 + .2, true, undefined, undefined, undefined, undefined, solid);
        if (hit && (hit.timeOfImpact - .2) / speed < eta) {
          eta = Math.max(0, (hit.timeOfImpact - .2) / speed);
          approach.copy(hit.normal).negate();
          if (Math.abs(hit.normal.y)<.65 && approach.dot(ray.dir)>.22) {
            intercept.copy(ray.origin).addScaledVector(ray.dir,hit.timeOfImpact);
            interceptTime=eta;
          }
        }
      }
    }
    const warn = air && free && !G.braced && !G.wantsFlail && !RUN?.style?.pose ? 1 - THREE.MathUtils.smoothstep(eta, .035, .3) : 0;
    guard = damp(guard, warn, air ? 25 : 40, dt);
    const age = t - lastHit, shock = recoil * Math.exp(-age * 14);
    const ready = free && live ? guard : 0;
    // Look at the impending surface in head space before flinching.
    const look = ready > 0 && !settings.motion ? v.copy(approach)
      .applyQuaternion(turn.copy(RV.head.g.quaternion).invert()).x * Math.sqrt(ready) : 0;
    const pain = G.state === 'settle' && G.react && free && !settings.motion
      ? G.react.severity * (.45 + .22 * Math.sin(G.react.t * 5)) : 0;
    acting.set(0, free ? clamp(ready * .82 + shock + pain, 0, 1) : 0, air && free ? .94 : .39 - pain * .4, look);
    if (!free || settings.motion || G.braced || !live) return;
    const launch = Math.max(0, 1 - G.releaseT / .26);
    // A hard hit folds the visible torso briefly toward the impulse. The
    // solver remains authoritative and the offsets decay on simulation time.
    // Absorb the load over a short compression stroke. A downward
    // contact tucks the chin and shoulders, a sideways one turns the torso.
    const settle = recoil * Math.exp(-Math.max(0, age) * 5.5);
    const load = Math.max(0,-impulse.y)*settle*(1-Math.exp(-Math.max(0,age)*46));
    if (settle > .002) {
      w.copy(impulse).applyQuaternion(turn.copy(RV.chest.g.quaternion).invert());
      seat('chest', clamp(w.z, -1, 1) * settle * .16 + load * .10,
        clamp(w.x, -1, 1) * settle * .10, -clamp(w.x, -1, 1) * settle * .12);
    }
    // Leave the last few centimetres to the actual collider. Aim the hands
    // independently toward the incoming surface without moving a rigid body.
    const protect = ready * THREE.MathUtils.smoothstep(eta, .015, .085);
    const panic = air && !G.wantsFlail && !RUN?.style?.pose ? .10 * (1 - ready) * Math.sin(G.releaseT * 11) : 0;
    seat('head', launch * .12 + protect * .18 + shock * impulse.y * .09 + load * .16, panic, shock * impulse.x * .12);
    if (G.wantsFlail || RUN?.style?.pose || (!air && settle <= .002)) return;
    for (let i = 0; i < 2; i++) {
      const k = arm[i], f = sleeve[i], side = i ? -1 : 1;
      const under = RV[f].g.position;
      const room = THREE.MathUtils.smoothstep(under.y - groundAt(under.x, under.z), .13, .44);
      const reach = air ? protect * room : 0;
      seat(k, -.12 * launch * room, 0, side * (.17 * launch + panic) * room);
      // Let the arms absorb some of the hit, then return to the solver pose.
      if (settle > .002) seat(k, -(.13 * settle + .11 * load) * room, 0, side * .09 * settle * room);
      if (reach > .01) {
        v.set(0, -1, 0).applyQuaternion(RV[f].g.quaternion);
        u.copy(approach).addScaledVector(w.set(side, 0, .32).applyQuaternion(RV.chest.g.quaternion), .36).normalize();
        delta.setFromUnitVectors(v, u);
        turn.identity().slerp(delta, Math.min(.48, .62 / Math.max(.001, identity.angleTo(delta))) * reach);
        RV[f].g.quaternion.premultiply(turn);
      }
      seat(f, -.1 * launch * room, 0, -side * panic * room);
    }
  }
  function update(dt, time) {
    interceptTime=Infinity;
    if (G.riderAttached) {
      transition = G.state === 'rolling' && !G.braced && !settings.motion;
      if (transition) for (const k of seated) offsets[k].copy(RV[k].g.quaternion).invert();
      ride(G.state === 'rolling' ? G.simT : time, dt);
      if (transition) for (const k of seated) offsets[k].multiply(RV[k].g.quaternion);
    } else {
      if (transition && (G.releaseT >= .13 || !Aerial.airborne() && G.releaseT > .05 ||
          G.braced || G.wantsFlail || G.xrayOn || settings.motion)) transition = false;
      if (transition) {
        const release = THREE.MathUtils.smoothstep(G.releaseT, 0, .13);
        for (const k of seated) {
          RV[k].g.quaternion.multiply(turn.copy(offsets[k]).slerp(identity, release));
          seat(k, 0, 0, 0);
        }
      }
      fall(dt);
    }
    if (settings.motion) follow.reset();
    else follow.step(dt,G.riderAttached?bank:0,G.riderAttached?bump:0);
    hands(acting.z);
  }
  return { follow, reset, update, impact, acting, restore, intercept, get interceptTime(){return interceptTime;} };
})();
