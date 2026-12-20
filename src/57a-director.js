// A cut is a short edit of the *recorded* poses. All transport, clip export,
// audio and the timeline use the edit clock. World effects use the original
// recording and simulation clocks. No physics are run again.
// Landed trick timestamps describe touchdown. Find the turn earlier.
// Prefer a visibly inverted torso at mid-rotation. For upright spins the
// centre of the move wins, even when the live game crossed into slow-mo.
function trickFrame(frames, trick) {
  if (!trick) return;
  const flight = frames.filter(f => f.time >= trick.start && f.time <= trick.time && !f.attached);
  if (flight.length < 3) return;
  const start = flight[0].sim, duration = flight.at(-1).sim - start;
  if (duration < .16) return;
  const hip = 7 * (2 + ORDER.indexOf('pelvis')) + 1;
  const head = 7 * (2 + ORDER.indexOf('head')) + 1;
  let best, score = -Infinity;
  for (const f of flight) {
    const phase = (f.sim - start) / duration;
    if (phase < .18 || phase > .82) continue;
    const interest = f.transforms[hip] - f.transforms[head] - Math.abs(phase - .5);
    if (interest > score) { best = f; score = interest; }
  }
  return best;
}

function makeCrashReel(source) {
  const { frames: originals, moments, highlight, end } = source;
  const cue = id => moments.find(m => m.id === id);
  const hero = cue('hit') || cue('apex') || cue('release');
  const shots = [];
  function offer(mark, kind, before, after, detail) {
    if (!mark || shots.length >= 4 || shots.some(s => Math.abs(s.at - mark.time) < .8)) return;
    const shot = { ...mark, kind, at: mark.time, before, after, detail };
    shots.push(shot);
    return shot;
  }
  if (settings.motion) {
    // One continuous passage with the player's steady camera.
    offer(hero || { time: end / 2, id: 'run', label: 'Run' }, 'Steady', 1.3, 1.8);
  } else {
    const hit = offer(cue('hit'), 'Impact', .57, 1.07, source.peak?.surface);
    const trick = source.bestTrick, turn = trickFrame(originals, trick);
    if (turn) {
      const detail = trick.name + '  /  ' + fmt(trick.pts) + ' pts';
      const stunt = offer({ time: turn.time, id: 'stunt', label: 'Trick', color: '#66f4c6',
        description: detail }, 'Best trick', .68, .7, detail);
      // A quick trick and a landing can be one continuous shot.
      if (!stunt && hit) {
        hit.before = Math.max(hit.before, hit.at - trick.start, .74);
        hit.detail = detail;
        hit.description += ' · ' + detail;
      }
    }
    // Keep one continuous shot when a named finish shares a trick or
    // impact. In particular the strongest-hit frame stays seekable.
    const finale = source.finale;
    if (finale) {
      const near = shots.find(s => Math.abs(s.at - finale.time) < .8);
      const cut = near || offer({time:finale.time, id:'finale', label:'Final', description:finale.name},
        'Finisher', .62, .77, finale.name);
      if (cut) {
        cut.finale = true;
        cut.color = '#ffcf43';
        if (near) {
          cut.before = Math.max(cut.before, cut.at - finale.time + .24);
          cut.after = Math.max(cut.after, finale.time - cut.at + .38);
          cut.kind = finale.name;
          cut.description += ' · ' + finale.name;
        }
      }
    }
    // A recorded fracture is the run's main story beat, timed on the
    // recording clock. When it shares a moment with another cut, label
    // that cut instead of repeating the same contact.
    const fracture = source.fracture, injury = fracture?.injury;
    if (injury && Number.isFinite(fracture.time) && fracture.time >= 0 && fracture.time <= end) {
      const label = injury.label || 'Fracture';
      const distance = s => Math.abs(s.at - fracture.time);
      const near = shots.filter(s => distance(s) < .8).sort((a,b) => distance(a)-distance(b))[0];
      if (near) {
        near.injury = injury;
        near.fractureAt = fracture.time;
        near.before = Math.max(near.before, near.at - fracture.time + .18);
        near.after = Math.max(near.after, fracture.time - near.at + .32);
        near.detail = near.detail && near.detail !== source.peak?.surface
          ? near.detail + ' · ' + label : label;
        near.description = (near.description || near.kind) + ' · ' + label;
        if (near.kind === 'Impact') near.kind = 'Fracture';
      } else {
        const detail = label + (Number.isFinite(injury.pts) ? '  /  +' + fmt(injury.pts) + ' pts' : '');
        offer({ time: fracture.time, id: 'fracture', label: 'Break', color: '#ff7a8a',
          description: 'Fracture · ' + (injury.detail || label), injury }, 'Fracture', .55, .8, detail);
      }
    }
    if(source.demolition){
      const {peak,name,cues}=source.demolition;
      const detail=name+' · '+cues.length+' linked';
      const insert=offer({...cue('chain'),position:peak.position},'Chain Reaction',.38,.88,detail);
      if(insert)insert.framing='wreck';
      else{
        const shared=shots.find(s=>Math.abs(s.at-peak.time)<.8);
        if(shared){
          shared.description+=' · '+detail;
          if(!shared.injury)shared.detail=detail;
        }
      }
    }
    // Keep the approach in a trick reel, including a trick that merged
    // into the impact. For other runs favor the strongest breakaway.
    const takeoff = () => {
      const cut = offer(cue('release'), 'Takeoff', 1.12, .54, source.bail?.verdict || 'Out of the seat');
      if (cut) cut.framing = 'side';
    };
    if(turn) takeoff();
    const roll = source.roll;
    if (roll) {
      const title = roll.bank ? 'Bank shot' : 'Follow-up';
      const detail = 'Roll ' + roll.label + '  /  +' + roll.points + ' pts';
      const extra = offer({ time: roll.time, id: 'roll', label: roll.bank ? 'Bank' : 'Roll', color: '#85ffce',
        description: title + ' · ' + detail }, title, .7, .58, detail);
      // A roll can itself deliver the biggest hit. Keep a single angle
      // and retain the strongest-impact marker for frame stepping.
      if (!extra && hit && !hit.injury && Math.abs(hit.at - roll.time) < .8 && hit.detail === source.peak?.surface) {
        hit.kind = title;
        hit.detail = detail;
        hit.description += ' · ' + detail;
      }
    }
    const bounce = originals.find(f => f.rebounds > 0);
    if (bounce) {
      // Show the upward kick, not the same contact a second time.
      const y = 7 * (2 + ORDER.indexOf('pelvis')) + 1;
      const rise = originals.filter(f => f.time >= bounce.time && f.sim <= bounce.sim + .52)
        .reduce((best, f) => f.transforms[y] > best.transforms[y] ? f : best, bounce);
      const detail = '+' + (rise.transforms[y] - bounce.transforms[y]).toFixed(1) + ' m on the bounce';
      if (rise !== bounce) offer({ time: rise.time, id: 'rebound', label: 'Kick', color: '#ffe063',
        description: 'Rebound · ' + detail }, 'Rebound', .56, .55, detail);
    }

    // Four chapter buttons are enough for the transport. A short lead-in
    // shares Takeoff's chapter. Keep the big hit, trick and named finish
    // ahead of other shots when a run has more than four good moments.
    if (shots.length < 4) {
      let chosen, weight = -Infinity;
      const sprays = source.mall?.sprays || source.airport || [];
      for (const event of [...(source.wreckage || []), ...sprays]) {
        // Glass uses many small shards. One pane should not outrank a
        // much harder hit just because it was drawn with more triangles.
        const pieces = event?.pieces?.length || Math.min(22, (event?.spray?.length || 0) * .36);
        if (!pieces || event.partial || !Number.isFinite(event.t)) continue;
        let position = event.position;
        if (!position) {
          const origin = (event.pieces || []).filter(p => p.from);
          if (!origin.length) continue;
          position = origin.reduce((center, p) => center.add(p.from), V3()).divideScalar(origin.length);
        }
        if (!Number.isFinite(position.x + position.y + position.z)) continue;
        const score = Math.min(120, event.impulse || 0) + pieces;
        if (score <= weight) continue;
        // When the break coincides with the hit, show the follow-through.
        const beat = originals.find(f => f.sim >= event.t + .12 && f.sim <= event.t + .82 &&
          shots.every(s => Math.abs(s.at - f.time) >= .8));
        if (!beat) continue;
        weight = score;
        const details = {books:'Books fly off',bands:'Bands tear free',hubcap:'Hubcap flies off',snow:'Snow scatters',atoms:'Atom splits',
          hardware:'Bolts scatter',files:'Files spill',buffet:'Plates fly',screen:'Screen shatters',glass:'Glass shatters',gate:'Barrier snaps'};
        const detail = details[event.kind] || (event.kind ? event.kind[0].toUpperCase()+event.kind.slice(1) : 'Scenery')+' breaks';
        chosen = { time: beat.time, id: 'wreck', label: 'Debris', color: '#ffd26a',
          description: 'Breakaway debris', position, breakTime: event.t, detail };
      }
      const insert = offer(chosen, 'Breakaway', .26, .51, chosen?.detail);
      if (insert) insert.framing = 'wreck';
    }
    if(!turn) takeoff();
    // Prefer the settled shot to another angle on the same tumble. Never
    // invent a finish for a recording which ended while still in flight.
    const last = originals.at(-1);
    if (last?.settling && end > (hit?.at ?? 0) + 1.4) {
      const finish = offer({ time: end - .56, id: 'aftermath', label: 'Rest',
        description: 'The scene after the crash' }, 'Aftermath', .38, .56);
      if (finish) finish.framing = 'wide';
    }
    const peak = cue('apex');
    if (!turn || (peak && (peak.time < trick.start || peak.time > trick.time)))
      offer(peak, 'Flight', .45, .5, peak?.description);
    // A second impact can happen on either side of the loudest one. Keep
    // contacts from the same slow-motion tumble together in simulation time.
    if (hit && shots.length < 4) {
      const simAt = time => (originals.find(f => f.time >= time) || originals.at(-1)).sim;
      const peakSim = simAt(highlight);
      const next = source.impacts.filter(h => Math.abs(h.time - highlight) > 1.42 && h.speed >= 4.5 &&
        !shots.some(s => Math.abs(s.at - h.time) < .8) && Math.abs(simAt(h.time) - peakSim) > .35)
        .sort((a, b) => b.speed - a.speed)[0];
      if (next) {
        const early = next.time < highlight;
        offer({ time: next.time, id: 'after', label: early ? 'Lead' : 'Bounce', color: '#dfa9ff',
          description: 'Hit · ' + next.surface }, early ? 'Lead hit' : 'Aftershock', .43, .72, next.surface);
      }
    }
    if (!shots.length) offer({ time: Math.max(0, end - .65), id: 'run', label: 'Finish' }, 'Finish', 2.45, .65,
      source.safety ? originals.at(-1).score + '% condition' : fmt(source.total) + ' pts');
  }
  shots.sort((a, b) => a.at - b.at);
  const frames = [], impacts = [], foley = [];
  // Divide the space between the actual beats, keeping a merged break
  // inside its shot even if a later insert lands right next to it.
  const boundary = (a,b) => {
    const left = Math.max(a.at, a.fractureAt ?? a.at);
    const right = Math.min(b.at, b.fractureAt ?? b.at);
    return (left+right)/2;
  };
  let clock = 0;
  for (const [n, shot] of shots.entries()) {
    const low = Math.max(shot.at - shot.before, n ? boundary(shots[n - 1],shot) : 0);
    const high = Math.min(shot.at + shot.after, n + 1 < shots.length ? boundary(shot,shots[n + 1]) : end);
    const poses = originals.filter(f => f.time >= low && f.time <= high);
    if (!poses.length) continue;
    shot.number = n + 1;
    shot.description ||= shot.kind;
    shot.color ||= '#70dcff';
    const hit = shot.id === 'hit' || shot.id === 'after' || shot.id === 'roll' || shot.id === 'fracture';
    const stunt = shot.id === 'stunt' || shot.id === 'rebound';
    if (!settings.motion && (shot.framing || shot.finale || hit || shot.id === 'apex' || stunt)) {
      if (shot.framing === 'side') {
        const split = poses.findIndex(f => f.time >= shot.at - .29);
        if (split > 10 && poses.length - split > 4) {
          const runUp = poses.slice(0, split);
          shot.leadUntil = poses[split].time;
          shot.lead = { ...shot, at: runUp[runUp.length >> 1].time, framing: 'track' };
          shot.lead.eye = crashLens(runUp, shot.lead, source);
        }
      }
      // A recorded X-ray has already picked a clear view of the broken
      // limb. Keep that camera for the entire cut, including the approach.
      const scan = (shot.id === 'hit' || shot.id === 'fracture' || shot.id === 'chain') && poses.some(f => f.xray);
      if (!scan) shot.eye = crashLens(shot.lead ? poses.filter(f => f.time >= shot.leadUntil) : poses, shot, source);
    }
    // One display frame on the outgoing shot at the cut. Never interpolate
    // across a skip or trigger the sounds in the skipped stretch.
    if (frames.length) clock += 1 / 30;
    const part = [];
    for (const [i, f] of poses.entries()) {
      if (i) {
        const p = poses[i - 1], t = (p.time + f.time) / 2;
        // Apply the ramp to recorded time even during an in-run X-ray.
        // A frozen pose (hit-stop) keeps its original duration.
        const d = Math.abs(t - shot.at);
        const weight = settings.motion ? 0 : hit ? 2.3 * (1 - THREE.MathUtils.smoothstep(d, .045, .37))
          : stunt ? .85 * (1 - THREE.MathUtils.smoothstep(d, .06, .42)) : 0;
        clock += (f.time - p.time) * (f.sim > p.sim ? 1 + weight : 1);
      }
      const pose = { ...f, shot: f.time < shot.leadUntil ? shot.lead : shot, time: clock, originalTime: f.time };
      frames.push(pose); part.push(pose);
    }
    const map = t => {
      const i = part.findIndex(f => f.originalTime >= t);
      if (i < 0) return part.at(-1).time;
      if (i === 0 || part[i].originalTime === t) return part[i].time;
      const a = part[i - 1], b = part[i];
      return lerp(a.time, b.time, (t - a.originalTime) / (b.originalTime - a.originalTime));
    };
    shot.time = map(shot.at);
    if (shot.lead) shot.lead.time = map(shot.lead.at);
    // Deduplicate a shared cut boundary without dropping simultaneous
    // break and landing cues inside one shot.
    const previousEnd = foley.at(-1)?.originalTime ?? -1;
    for (const cue of source.foley || []) if (cue.time >= low && cue.time <= high && cue.time > previousEnd) {
      foley.push({ ...cue, originalTime: cue.time, time: map(cue.time) });
    }
    for (const impact of source.impacts) if (impact.time >= low && impact.time <= high && impact.time > (impacts.at(-1)?.originalTime ?? -1)) {
      impacts.push({ ...impact, originalTime: impact.time, time: map(impact.time) });
    }
  }
  if (frames.length < 2) return source;
  return { ...source, original: source, frames, impacts, foley, moments: shots.filter(s => s.number), end: clock,
    highlight: impacts.find(h => h.originalTime === highlight)?.time ?? shots.find(s => s.id === 'hit')?.time ?? shots[0].time };
}

// Plan each tripod once, on entry into the reel. Props and the cart are tested
// at their recorded transforms, not their resting positions in the physics world.
// showFrame installs the actual first pose immediately after making the edit.
function crashLens(poses, shot, { course, cascade, wreckage } = {}) {
  const chest = (frame, part = 'chest') => V3().fromArray(frame.transforms, 7 * (2 + ORDER.indexOf(part)));
  const frame = poses.find(f => f.time >= shot.at) || poses.at(-1);
  const center = chest(frame), travel = center.clone().sub(chest(poses[0]));
  const direction = Math.atan2(travel.x, travel.z);
  const { framing } = shot;
  const debris = framing === 'wreck' ? V3().copy(shot.position) : null;
  if (debris) center.lerp(debris, .73);
  const stunt = shot.id === 'stunt' || shot.id === 'rebound';
  const air = shot.id === 'apex' || stunt, bounce = shot.id === 'after' || shot.id === 'roll';
  const ray = new THREE.Raycaster(), roots = [cartGroup], hits = [];
  // Breakaway fixtures are batched directly under the scene. Follow their
  // recorded movement through the shot, including any toppled panels.
  if (cascade) roots.push(...Cascade.occluders);
  if (ChainReaction.rig?.visible && !debris) roots.push(ChainReaction.rig);
  const hasPieces = wreckage?.some(event => event.pieces?.length);
  // In a breakaway insert the debris itself is the subject.
  if (hasPieces && !debris) roots.push(...Destruction.occluders);
  // As with the live camera, ignore the terrain beyond the course. Test
  // the moving obstructions first, before the large merged scenery meshes.
  for (const node of courseGroup.children) {
    if (node.name === 'backdrop') continue;
    if (node.userData.static && !node.geometry.boundingBox) node.geometry.computeBoundingBox();
    roots.push(node);
  }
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
    for (const root of roots) {
      if (!root.visible) continue;
      hits.length = 0;
      if (ray.intersectObject(root, true, hits).some(foreground.size ? obscures : solidHit)) return false;
    }
    return true;
  };
  // Try shoulders in pairs, then get above a crowded landing. If nothing
  // works, keep the original chase angle for the whole shot. No flickering.
  courseGroup.updateMatrixWorld(true);
  const clearance = new RAPIER.Ball(.30), upright = new THREE.Quaternion();
  const walls = groups(0xffff, GRP.WORLD);
  // A thin rail can sweep across the rider between two samples. Check
  // every recorded pose against the fixed scenery before doing the more
  // expensive mesh tests for the moving cart and props.
  const line = V3(), margin = new RAPIER.Ball(.055);
  const focus = ['head','chest'].map(part => 7 * (2 + ORDER.indexOf(part)));
  function clearsPath(eye) {
    for (const pose of poses) for (const start of focus) {
      line.fromArray(pose.transforms, start).sub(eye);
      const distance = line.length();
      if (distance < 1.7 || world.castShape(eye, upright, line, margin, 0, 1 - .20 / distance, true, undefined, walls)) return false;
    }
    return true;
  }
  const checks = new Set([frame, poses[0], poses.at(-1)]);
  for (let i = 1; i < 8; i++) checks.add(poses[Math.floor(i * poses.length / 8)]);
  const samples = [...checks];
  const turns = framing === 'side' ? [1.53, -1.53, 1.85, -1.85, 1.2, -1.2] :
    framing === 'track' ? [.64, -.64, .88, -.88, 1.2, -1.2] :
    framing === 'wide' ? [2.75, -2.75, 2.15, -2.15, 1.54, -1.54] : [1.21, -1.21, 1.93, -1.93, 2.45, -2.45];
  const radius = framing === 'wide' ? 6.4 : framing === 'track' ? 3.45 : framing === 'side' ? 4.35 :
    shot.finale && shot.id !== 'hit' ? 4.05 : stunt ? 3.05 : air ? 3.7 : 3.15;
  // One final higher pair can see over a row of kiosks or a tumbling
  // tabletop when both shoulders and the reverse angles are obstructed.
  for (const [index, turn] of turns.concat(1.42, -1.42).entries()) {
    const elevated = index >= turns.length;
    const reach = elevated ? radius * .9 : radius;
    const yaw = direction + (air || bounce ? -turn : turn);
    const eye = center.clone().add(V3(Math.sin(yaw) * reach, 0, Math.cos(yaw) * reach));
    if (course && COURSES[course]?.trip) eye.z = Math.min(eye.z, 26.6);
    if (course === 'bowling') eye.z = Math.min(eye.z, 15.8);
    if (course === 'barn' || course === 'trampoline' || course === 'furniture') eye.z = Math.min(eye.z, 22.8);
    const high = framing === 'wide' || framing === 'wreck' || shot.id === 'finale' || bounce || Math.abs(turn) > 2;
    eye.y = Math.max(groundAt(eye.x, eye.z) + .42, center.y + (elevated ? 3.5 : high ? 2.1 : air ? -1.45 : -.96));
    // A clear centre ray can still put the edge of the picture inside
    // the airport's window frame. Leave room around the lens as well.
    if (world.intersectionWithShape(eye, upright, clearance, undefined, walls)) continue;
    const dir = eye.clone().sub(center), len = dir.length();
    if (world.castRay(new RAPIER.Ray(center, dir.divideScalar(len)), len + .15, true, undefined, walls)) continue;
    if (!debris && !clearsPath(eye)) continue;
    if (samples.every(f => {
      if (cascade) Cascade.play(cascade, f.sim);
      restoreProp(cartGroup, f, 1);
      propBodies.forEach(({ mesh }, i) => {
        restoreProp(mesh, f, 2 + ORDER.length + i);
        mesh.visible = f.visibleProps[i];
      });
      // Loose pieces can land on a moving surface, so restore the deck first.
      if (hasPieces) Destruction.update(f.sim, wreckage);
      return debris ? clear(eye, debris) : clear(eye, chest(f)) && clear(eye, chest(f, 'head'));
    })) return eye;
  }
  return null;
}

function frameCrashShot(shot, target, time) {
  // Compress the frame just before contact and widen as the rider
  // leaves it. All lens motion is derived from the edit clock, never dt.
  const t = time - shot.time, contact = shot.id === 'hit' || shot.id === 'after' || shot.id === 'roll' || shot.id === 'fracture';
  const push = THREE.MathUtils.smoothstep(t, -.66, .04);
  const easeOut = THREE.MathUtils.smoothstep(t, .18, .94);
  const acrobatic = shot.id === 'stunt' || shot.id === 'rebound';
  const angle = shot.framing === 'wide' ? 56 + 6 * push : shot.framing === 'track' ? 67 : shot.framing === 'wreck' ? 64 : shot.finale ? 65 - 17 * push + 16 * easeOut : contact ? 62 - 18 * push + 12 * easeOut : 61 - (acrobatic ? 6 : 10) * push + 5 * easeOut;
  const tangent = Math.tan(angle * Math.PI / 360) * Math.max(1, .94 / camera.aspect, Math.min(1.4, 530 / innerHeight));
  camera.position.copy(shot.eye);
  // An inverted rider needs headroom for both feet above the torso.
  target.copy(RV.chest.g.position).lerp(RV.pelvis.g.position, acrobatic ? .54 : .32).lerp(RV.head.g.position, .1);
  if (shot.framing === 'wreck') {
    // Keep the falling pieces in frame, even if the rider has flown on.
    target.sub(shot.position).clampLength(0, .7).add(shot.position);
    target.y += .12;
  }
  camera.lookAt(target);
  // Place the rider above the playback controls, preserving headroom in portrait.
  camera.rotateX(-Math.atan((innerHeight < 540 ? .16 : .1) * tangent));
  return Math.atan(tangent) * 360 / Math.PI;
}

// Draw once per cut. The screen and the clip encoder share this small
// transparent layer, so a portrait export keeps the whole caption.
function paintCrashTV(canvas, shot) {
  const ctx = canvas.getContext('2d');
  const ink = '#0b162a', yellow = '#ffda38', color = shot.color;
  canvas.setAttribute('aria-label', shot.kind + (shot.detail ? ' · ' + shot.detail : ''));
  ctx.save();
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.clearRect(0, 0, 300, 72);
  const stripe = (x, y, w, h, fill) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(x + h * .2, y); ctx.lineTo(x + w + h * .2, y);
    ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h);
    ctx.closePath(); ctx.fill();
  };
  stripe(3, 5, 268, 63, shot.finale ? '#ffb323' : '#ee4652');
  stripe(0, 0, 270, 64, ink);
  stripe(0, 0, 60, 64, yellow);
  stripe(70, 0, 200, 4, color);
  for (let n = 0; n < 2; n++) stripe(276 + n * 9, 0, 5, 34, color);
  ctx.transform(1, 0, -.16, 1, 0, 0);
  ctx.fillStyle = ink;
  ctx.font = '30px Bungee,sans-serif'; ctx.fillText('FF', 22, 32);
  ctx.font = '20px Bungee,sans-serif'; ctx.fillText('TV', 22, 54);
  ctx.fillRect(52, 39, 10, 4); ctx.fillRect(52, 45, 7, 4); ctx.fillRect(52, 51, 4, 4);
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px Bungee,sans-serif'; ctx.fillText(shot.kind.toUpperCase(), 82, 31, 152);
  ctx.fillStyle = color;
  ctx.font = '16px Bungee,sans-serif'; ctx.fillText(String(shot.number).padStart(2, '0'), 244, 30);
  ctx.font = '800 15px Inter,sans-serif';
  ctx.fillText(shot.detail || shot.description, 82, 53, 187);
  ctx.restore();
}
