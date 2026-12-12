// A cut is a short edit of the *recorded* poses. All transport, clip export,
// audio and the timeline use the edit clock. World effects use the original
// recording and simulation clocks. No physics are run again.
function makeCrashReel(source) {
  const { frames: originals, moments, highlight, end } = source;
  const cue = id => moments.find(m => m.id === id);
  const hero = cue('hit') || cue('apex') || cue('release');
  const shots = [];
  function offer(mark, kind, before, after) {
    if (!mark || shots.some(s => Math.abs(s.at - mark.time) < .8)) return;
    shots.push({ ...mark, kind, at: mark.time, before, after });
  }
  if (settings.motion) {
    // One continuous passage with the player's steady camera.
    offer(hero || { time: end / 2, id: 'run', label: 'Run' }, 'Steady', 1.3, 1.8);
  } else {
    offer(cue('hit'), 'Impact', .48, 1.02);
    offer(cue('release'), 'Takeoff', .64, .65);
    offer(cue('apex'), 'Flight', .45, .5);
    // A second bounce has to earn a cut. Don't replay the same collision twice.
    const next = source.impacts.filter(h => h.time > highlight + 1.42 && h.speed >= 4.5)
      .sort((a, b) => b.speed - a.speed)[0];
    if (next) offer({ time: next.time, id: 'after', label: 'Bounce', color: '#dfa9ff',
      description: 'Bounce · ' + next.surface }, 'Aftershock', .43, .72);
    if (!shots.length) offer({ time: end / 2, id: 'run', label: 'Run' }, 'Finish', 1.3, 1.8);
  }
  shots.sort((a, b) => a.at - b.at);
  const frames = [], impacts = [];
  let clock = 0;
  for (const [n, shot] of shots.entries()) {
    const low = Math.max(shot.at - shot.before, n ? (shots[n - 1].at + shot.at) / 2 : 0);
    const high = Math.min(shot.at + shot.after, n + 1 < shots.length ? (shot.at + shots[n + 1].at) / 2 : end);
    const poses = originals.filter(f => f.time >= low && f.time <= high);
    if (!poses.length) continue;
    shot.number = n + 1;
    shot.description ||= shot.kind;
    shot.color ||= '#70dcff';
    const hit = shot.id === 'hit' || shot.id === 'after';
    if (!settings.motion && (hit || shot.id === 'apex')) shot.eye = crashLens(poses, shot);
    // One display frame on the outgoing shot at the cut. Never interpolate
    // across a skip or trigger the sounds in the skipped stretch.
    if (frames.length) clock += 1 / 30;
    const part = [];
    for (const [i, f] of poses.entries()) {
      if (i) {
        const p = poses[i - 1], t = (p.time + f.time) / 2;
        // Ease into slow motion before contact. Only stretch time the physics
        // actually advanced, so recorded hit-stop never becomes a long freeze.
        const focus = hit && !settings.motion ? 1 - THREE.MathUtils.smoothstep(Math.abs(t - shot.at), .05, .4) : 0;
        clock += f.time - p.time + 1.5 * focus * Math.min(f.time - p.time, f.sim - p.sim);
      }
      const pose = { ...f, shot, time: clock, originalTime: f.time };
      frames.push(pose); part.push(pose);
    }
    const map = t => {
      const i = part.findIndex(f => f.originalTime >= t);
      if (i < 0) return part.at(-1).time;
      if (i === 0) return part[0].time;
      const a = part[i - 1], b = part[i];
      return lerp(a.time, b.time, (t - a.originalTime) / (b.originalTime - a.originalTime));
    };
    shot.time = map(shot.at);
    for (const impact of source.impacts) if (impact.time >= low && impact.time <= high && impact.time > (impacts.at(-1)?.originalTime ?? -1)) {
      impacts.push({ ...impact, originalTime: impact.time, time: map(impact.time) });
    }
  }
  if (frames.length < 2) return source;
  return { ...source, original: source, frames, impacts, moments: shots.filter(s => s.number), end: clock,
    highlight: impacts.find(h => h.originalTime === highlight)?.time ?? shots.find(s => s.id === 'hit')?.time ?? shots[0].time };
}

// Plan each tripod once, on entry into the reel. Props and the cart are tested
// at their recorded transforms, not their resting positions in the physics world.
// showFrame installs the actual first pose immediately after making the edit.
function crashLens(poses, shot) {
  const chest = (frame, part = 'chest') => V3().fromArray(frame.transforms, 7 * (2 + ORDER.indexOf(part)));
  const frame = poses.find(f => f.time >= shot.at) || poses.at(-1);
  const center = chest(frame), travel = center.clone().sub(chest(poses[0]));
  const direction = Math.atan2(travel.x, travel.z);
  const air = shot.id === 'apex', bounce = shot.id === 'after';
  const ray = new THREE.Raycaster(), roots = [courseGroup, cartGroup];
  ray.camera = camera;
  // The live camera can fade brushes or look through a pane. The edit has
  // other angles to choose from, so keep those out of the foreground too.
  const foreground = new Set(propBodies.filter(({ pr }) => pr.glass || pr.glassChunk != null || pr.seeThrough).map(p => p.mesh));
  const obscures = h => {
    for (let node = h.object; node; node = node.parent) {
      if (!node.visible) return false;
      if (foreground.has(node)) return true;
    }
    return solidHit(h);
  };
  const restoreProp = (node, f, index) => {
    node.position.fromArray(f.transforms, 7 * index);
    node.quaternion.fromArray(f.transforms, 7 * index + 3);
    node.updateMatrixWorld(true);
  };
  const clear = (eye, target) => {
    const line = target.clone().sub(eye), distance = line.length();
    if (distance < 1.7) return false;
    ray.set(eye, line.divideScalar(distance)); ray.far = distance - .16;
    return !ray.intersectObjects(roots, true).some(foreground.size ? obscures : solidHit);
  };
  // Try shoulders in pairs, then get above a crowded landing. If nothing
  // works, keep the original chase angle for the whole shot. No flickering.
  courseGroup.updateMatrixWorld(true);
  const clearance = new RAPIER.Ball(.30), upright = new THREE.Quaternion();
  const walls = groups(0xffff, GRP.WORLD);
  for (const turn of [1.21, -1.21, 1.93, -1.93, 2.45, -2.45]) {
    const yaw = direction + (air || bounce ? -turn : turn);
    const radius = air ? 3.7 : 3.15;
    const eye = center.clone().add(V3(Math.sin(yaw) * radius, 0, Math.cos(yaw) * radius));
    const high = bounce || Math.abs(turn) > 2;
    eye.y = Math.max(groundAt(eye.x, eye.z) + .42, center.y + (high ? 2.1 : air ? -1.45 : -.96));
    // A clear centre ray can still put the edge of the picture inside
    // the airport's window frame. Leave room around the lens as well.
    if (world.intersectionWithShape(eye, upright, clearance, undefined, walls)) continue;
    const dir = eye.clone().sub(center), len = dir.length();
    if (world.castRay(new RAPIER.Ray(center, dir.divideScalar(len)), len + .15, true, undefined, walls)) continue;
    if ([frame, poses[0], poses.at(-1)].every(f => {
      restoreProp(cartGroup, f, 1);
      propBodies.forEach(({ mesh }, i) => {
        restoreProp(mesh, f, 2 + ORDER.length + i);
        mesh.visible = f.visibleProps[i];
      });
      return clear(eye, chest(f)) && clear(eye, chest(f, 'head'));
    })) return eye;
  }
  return null;
}

function frameCrashShot(shot, target, time) {
  const t = THREE.MathUtils.smoothstep(time - shot.time, -.63, .14);
  const angle = lerp(60, 47, t);
  const tangent = Math.tan(angle * Math.PI / 360) * Math.max(1, .94 / camera.aspect, Math.min(1.4, 530 / innerHeight));
  camera.position.copy(shot.eye);
  target.copy(RV.chest.g.position).lerp(RV.pelvis.g.position, .22).lerp(RV.head.g.position, .13);
  camera.lookAt(target);
  // Place the rider above the playback controls, preserving headroom in portrait.
  camera.rotateX(-Math.atan((innerHeight < 540 ? .16 : .1) * tangent));
  return Math.atan(tangent) * 360 / Math.PI;
}
