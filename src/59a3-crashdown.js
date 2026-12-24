import { dropVelocity, makeDropTap, waveSpeed, WAVE_RADIUS, DROP_RANGE, isDiving } from './modules/crashdown.mjs';

// A second, neutral tap commits the first flight to a vertical drop. Never
// steal the release of a bail, a trick, an interrupted press or a bounce.
const Crashdown = (() => {
  const tap = makeDropTap();
  const center = V3(), velocity = V3(), ray = new RAPIER.Ray(V3(), V3());
  // Skip the rider (the ray starts inside it) and the empty cart.
  const surfaces = groups(GRP.RIDER, GRP.WORLD | GRP.PROPS);
  const target = { point: V3(), normal: V3(), name: '' };
  let open = false, preview = null;
  function eligible() {
    return !isSafety() && !Tutorial.active && !Daily.active && !LaneParty.active && !Party.active &&
      !Dispatch.active && !DoubleTake.dedicated && !Studio.active && !Wreck.active &&
      (!Circuit.active || Circuit.overdrive) && (!Hall.challenge || Circuit.overdrive);
  }
  function begin(bail) {
    open = bail && eligible();
    tap.cancel();
  }
  function reset() {
    open = false;
    preview = null;
    tap.cancel();
    CrashdownFX.clear();
  }
  function ready() {
    if (!open || RUN.style?.rebounds || Rebound.available() || G.state !== 'ragdoll' || !Aerial.airborne() || G.releaseT < .09 || Replay.active) return false;
    const p = RB.chest.translation();
    return p.y - groundAt(p.x,p.z) > 1.3;
  }
  const neutral = () => !brakeInput() && !steerInput() && !foreAftInput();
  function press() {
    tap.press(G.flightSeconds, neutral() && ready() && !!aim());
    return tap.pending;
  }
  function observe() {
    if (tap.pending && (!neutral() || !tap.short(G.flightSeconds))) {
      tap.cancel();
      G.wantsFlail = G.actionHeld;
    }
  }

  // Predict against the actual landing surfaces, including elevated platforms
  // and moving props. The same mass-weighted velocity drives the impulse.
  function aim() {
    let mass = 0;
    center.set(0,0,0); velocity.set(0,0,0);
    for (const k of ORDER) {
      const b = RB[k], m = b.mass();
      center.addScaledVector(b.translation(), m);
      velocity.addScaledVector(b.linvel(), m);
      mass += m;
    }
    center.divideScalar(mass); velocity.divideScalar(mass);
    const v = dropVelocity(velocity);
    ray.origin.copy(center);
    ray.dir.copy(v).normalize();
    const hit = world.castRayAndGetNormal(ray, DROP_RANGE, true, undefined, surfaces);
    // The deck can be metres above the terrain. Don't arm a slam when
    // the player is already just about to hit it and wants a rebound.
    if (hit && hit.timeOfImpact > 1.3) {
      target.point.copy(center).addScaledVector(ray.dir,hit.timeOfImpact);
      target.normal.copy(hit.normal);
      target.name = hit.collider.parent()?.isDynamic() ? surfByHandle.get(hit.collider.handle)?.name || '' : '';
      return target;
    }
    return null;
  }
  function release() {
    const landing = tap.pending && ready() && neutral() ? aim() : null;
    if (!tap.release(G.flightSeconds, !!landing)) return;
    open = false;
    const v = dropVelocity(velocity);
    RUN.crashdown = {
      start:G.simT, from:center.clone(),
      target:{point:landing.point.clone(), normal:landing.normal.clone(), name:landing.name},
    };
    // Equal delta-v for every limb: no teleports, joint snaps or forced pose.
    const impulse = V3().copy(v).sub(velocity);
    for (const k of ORDER) {
      const b = RB[k], m = b.mass();
      b.applyImpulse({x:impulse.x*m, y:impulse.y*m, z:impulse.z*m}, true);
    }
    $('pop').classList.remove('show');
  }

  // Only loose, visible scenery can be kicked. A solid floor or wall stops
  // the wave. Fixed rigs still need their normal, direct impact to release.
  function scatter(point, normal) {
    const nearby = [];
    ray.origin.copy(point).addScaledVector(normal, .2);
    for (const {b,mesh,pr} of propBodies) {
      if (!mesh.visible || !b.isDynamic() || !b.isEnabled() || pr.glassChunk != null || pr.setPiece) continue;
      const p = b.worldCom(), distance = point.distanceTo(p);
      if (distance >= WAVE_RADIUS) continue;
      const mass = b.mass(), speed = waveSpeed(mass,distance);
      if (speed < .85) continue;
      nearby.push({b,p,mass,speed,distance});
    }
    nearby.sort((a,b)=>a.distance-b.distance);
    let count = 0;
    for (const {b,p,mass,speed} of nearby) {
      ray.dir.copy(p).sub(ray.origin);
      const length = ray.dir.length();
      if (length > .1 && world.castRay(ray, 1, true, RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC, surfaces)) continue;
      ray.dir.copy(p).sub(point);
      ray.dir.y = 0;
      if (ray.dir.lengthSq() < .0001) ray.dir.set(Math.sin(G.aimYaw),0,Math.cos(G.aimYaw));
      else ray.dir.normalize();
      const push = speed * mass;
      // A low, off-centre shove tips an upright box as it leaves the floor.
      b.applyImpulseAtPoint({x:ray.dir.x*push*.8, y:push*.6, z:ray.dir.z*push*.8},
        {x:p.x, y:p.y-.16, z:p.z}, true);
      if (++count === 12) break;
    }
    return count;
  }

  // Contacts from several limbs share one event. Do all mutations after
  // Rapier has finished lending the collision queue and tricks have scored.
  function contact(contacts) {
    open = false;
    tap.cancel();
    const drop = RUN.crashdown;
    if (!isDiving(drop, G.simT)) return;
    let peak = 0, limb, hit;
    for (const [part, contact] of contacts) {
      if (contact.dv < 2 || contact.dv <= peak) continue;
      peak = contact.dv; limb = part; hit = contact;
    }
    if (!limb) return;
    drop.hit = G.simT;
    drop.hitClock = simClock;
    drop.normal = hit.into?.lengthSq() > .5 ? hit.into.clone().normalize().negate() : V3(0,1,0);
    // Project onto the actual struck collider. The centre of a shin or
    // rotated shoe can be well above the contact patch.
    const p = RB[limb].translation();
    const projected = world.getCollider(hit.other)?.projectPoint(p, false);
    drop.point = projected ? V3().copy(projected.point) : V3().copy(p).addScaledVector(drop.normal,-PARTS[limb].col.r);
    drop.surface = hit.surf.name;
    drop.count = scatter(drop.point, drop.normal);
    if (RUN.style) Style.credit('crashdown');
  }
  function update() {
    const drop = RUN?.crashdown;
    if (!open && !drop && !preview) return '';
    const falling = isDiving(drop, G.simT);
    const available = ready() && aim();
    preview = available && settings.landingGuide && !G.xrayOn ? available : null;
    CrashdownFX.draw(G.simT, drop, preview, RB.chest.translation());
    return falling ? 'falling' : available ? 'ready' : '';
  }
  function report() {
    const d = RUN.crashdown;
    if (d?.hit == null) return '';
    const height = Math.max(0,d.from.y-d.point.y).toFixed(1);
    const wave = d.count ? ' · '+d.count+' prop'+(d.count===1?'':'s')+' caught in the shockwave' : '';
    return `<p class="lane-score"><b>Crashdown</b> · ${height} m onto ${d.surface}${wave}</p>`;
  }
  // Let the wave break across the scenery before the close-up. This is a
  // presentation clock: neither hit-stop nor slow motion should stall it.
  function showingWave() {
    const d = RUN?.crashdown;
    return !settings.motion && d?.hit != null && simClock - d.hitClock < .26;
  }
  return { begin, reset, showingWave, press, observe, release, cancel:tap.cancel, contact, update, report, eligible,
    get openForDrop() { return (open && !RUN.style?.rebounds) || isDiving(RUN?.crashdown, G.simT); },
    get aimPoint() {
      if (preview) return preview.point;
      const d = RUN?.crashdown;
      if (showingWave()) return d.point;
      return settings.landingGuide && isDiving(d,G.simT) ? d.target.point : null;
    } };

})();
