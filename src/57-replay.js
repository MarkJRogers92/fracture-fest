import { chainCut } from './modules/chain.mjs';
import { worstFracture } from './modules/fracture.mjs';
import * as ReplayAngles from './modules/camera-path.mjs';
// ================= INSTANT REPLAY =================
const Replay = (() => {
  const sampleInterval = 1 / 30;
  const gradeKeys = ['uTime', 'uXray', 'uFlash', 'uAber', 'uRadial', 'uSat', 'uSlow', 'uSpeedLines'];
  const motionKeys = new Set(['uFlash', 'uAber', 'uRadial', 'uSpeedLines']);
  const bestRuns = new Map();
  // A full replay holds live mesh references. Release it with its venue
  // and bound the number of alternate ride and set combinations retained.
  function retire(course) {
    for (const [k,run] of bestRuns) if (run.course===course) bestRuns.delete(k);
  }
  function rememberBest(run) {
    const old = bestRuns.get(run.key);
    if (!old && run.safety && run.total<=0) return;
    bestRuns.delete(run.key);
    bestRuns.set(run.key,old && old.total>=run.total ? old : run);
    if (bestRuns.size>8) bestRuns.delete(bestRuns.keys().next().value);
  }
  const nextRotation = new THREE.Quaternion();
  const scratchTarget = V3(), nextTarget = V3(), clipRider = V3();
  const wideOffset = V3(6.7, 3.6, 4.5);
  let practiceSound = null;
  let recording = null, latest = null, playback = null, controls = null;
  let tvGraphics = true;

  function objects() {
    return [camera, cartGroup, ...ORDER.map(key => RV[key].g), ...propBodies.map(prop => prop.mesh),
      ...ORDER.flatMap(key => RV[key].limb ? [RV[key].limb.up, RV[key].limb.lo] : []), Outfits.flyer];
  }

  function ribs() {
    return [...boneMeshes['ribs-L'], ...boneMeshes['ribs-R']].filter(mesh => mesh.userData.rib);
  }

  function fractures() {
    return [...Object.values(boneMats), ...ribs().map(mesh => mesh.material)]
      .map(material => material.userData.broken || 0);
  }

  // Most frames share one visibility mask. Copy only on a change so
  // rewinding a breakaway still restores the earlier, intact prop.
  function visibilityMask(props, previous) {
    if(previous?.length===props.length) {
      let i=0;
      while(i<props.length && previous[i]===props[i].mesh.visible)i++;
      if(i===props.length)return previous;
    }
    return props.map(prop=>prop.mesh.visible);
  }
  function snapshot(nodes, time, marks, BufferType = Float32Array, previous) {
    const transforms = new BufferType(nodes.length * 7);
    nodes.forEach(({ position, quaternion }, index) => {
      const start = index * 7;
      position.toArray(transforms, start);
      quaternion.toArray(transforms, start + 3);
    });
    const air = typeof Aerial === 'undefined' ? null : Aerial.read();
    return {
      time, sim: G.simT, transforms, marks, xray: G.xrayOn, face: currentFace, acting: RiderMotion.acting.toArray(),
      expression: MeshyRider.active ? MeshyRider.facialPose.slice() : null, fov: camera.fov, wheelPhase: cartGroup.userData.wheelPhase,
      pivot: Vehicles.pivot()?.rotation.y,
      tripTime: RUN.trip?.t, seaTime: activeCourse.id === 'cruise' ? Backdrop.seaTime : undefined,
      target: G.cam.tgt.toArray(), grade: gradeKeys.map(key => grade.uniforms[key].value), impactUV: grade.uniforms.uImpactUV.value.toArray(),
      score: isSafety() ? safetyCondition() : LaneParty.active ? LaneParty.points() : Circuit.stunt ? Style.score() : RUN.score, diagnoses: RUN.injuries.length,
      pinMask: activeCourse.id === 'bowling' ? Bowling.mask : undefined,
      barnMask: activeCourse.id === 'barn' ? Barn.mask : undefined,
      rebounds: RUN.style?.rebounds ?? 0,
      settling: G.state === 'settle', visibleProps: visibilityMask(propBodies,previous),
      air: air?.airborne ? { ...air } : null, hatOff: Outfits.hatOff(), attached: G.riderAttached,
    };
  }

  function reset() {
    if (playback) close();
    recording = practiceSound = null;
    latest = null;
  }

  // Real elapsed time is recorded, so slow motion and hit-stop play back at their original timing.
  function record(dt) {
    const glass = activeCourse.id === 'mall' ? Glass.sprays : activeCourse.id === 'airport' ? Airport.glass.sprays : null;
    if (Retake.practice) {
      practiceSound ??= {time:0};
      practiceSound.time += dt;
      ImpactSound.record(practiceSound, G.simT, Destruction.events, glass);
      return;
    }
    recording ??= {
      course: activeCourse.id, safety: isSafety(), key: JSON.stringify([activeCourse.id, isSafety(), LaneParty.active ? 'lane-party' : (typeof Party!=='undefined'&&Party.active)?'party':(typeof Studio!=='undefined'&&Studio.active)?'studio':Circuit.variant || Circuit.terminal, Vehicles.current.id, Mutators.suffix() + Dressing.suffix() + (RUN.odKit?.bogo ? ':bogo' : '') + (RUN.odKit?.timeshare ? ':twins' : '') + (RUN.odKit?.violation ? ':hazards' : '')]),
      rider: settings.rider, heading: G.aimYaw, time: 0, nodes: objects(), frames: [], impacts: [], peak: null, pendingHit: null, tricks: [],
      shirt: CM.shirt.color.getHex(), cap: CM.cap.color.getHex(),
    };
    const run = recording;
    run.time += dt;
    ImpactSound.record(run, G.simT, Destruction.events, glass);
    // Remember the best scoring roll once, at payout. A later charge can
    // replace RUN.aftertouch.roll before the recording ends.
    const roll = RUN.aftertouch?.roll;
    if (roll?.points > (run.roll?.points ?? 0)) {
      run.roll = { time: run.time, points: roll.points, label: roll.label, bank: RUN.aftertouch.banks > 0 };
    }
    if (run.bail && run.bail.release == null && !G.riderAttached) run.bail.release = run.time;
    if (run.pendingHit) {
      const hit = { ...run.pendingHit, time: run.time };
      const previous = run.impacts.at(-1);
      if (!previous || previous.time < hit.time - 0.1) run.impacts.push(hit);
      else if (hit.speed > previous.speed) run.impacts[run.impacts.length - 1] = hit;
      if (!run.peak || hit.speed > run.peak.speed) run.peak = hit;
      run.pendingHit = null;
    }
    const last = run.frames.at(-1);
    // The strongest hit is a seek target. Preserve its exact pose when it
    // falls between two 30 Hz samples, even during a 60 Hz simulation.
    if (last && run.peak?.time !== run.time && run.time - last.time < sampleInterval - 0.0001) return;
    const marks = last?.diagnoses === RUN.injuries.length ? last.marks : fractures();
    run.frames.push(snapshot(run.nodes, run.time, marks, Float32Array,last?.visibleProps));
    // Record when each candidate first happens. The Hall awards the final
    // set at the report, after late diagnoses can rule out a clean finish.
    if (RUN.aftertouch && !Circuit.active) {
      const stamps = run.stamps ??= new Map();
      for (const [name,,test] of finales) {
        if (!stamps.has(name) && test(RUN)) stamps.set(name, run.time);
      }
      if (RUN.property?.table || RUN.hits['Food court table']) run.tableTime ??= run.time;
    }
  }

  function markBailPress() {
    if (!recording || recording.bail) return;
    recording.bail = { press: recording.time, release: null };
  }

  function flash(position,color,intensity,duration) {
    if(!Lighting.flash(position,color,intensity,duration)||!recording)return;
    (recording.flashes??=[]).push({time:recording.time,position:position.clone(),color,intensity,duration});
  }

  function impact(speed, surface, tier, effect) {
    if (!recording || speed < 3.2 || speed <= (recording.pendingHit?.speed ?? 0)) return;
    recording.pendingHit = { speed, surface: surface.name, sound: surface.metal ? 'clang' : 'thud', tier, effect };
  }

  // a landed air trick, so the report can replay the best one in slow motion
  // airT is game time in the air; the clip starts at the recorded frame from that moment
  function trick(name, pts, airT) {
    if (!recording) return;
    const from = G.simT - airT, frame = recording.frames.find(f => f.sim >= from);
    recording.tricks.push({ name, pts, start: frame?.time ?? recording.time - airT, time: recording.time });
  }

  function finish(total) {
    const run = recording;
    recording = null;
    if (!run || run.frames.length < 2) return;
    run.end = run.frames.at(-1).time;
    run.wreckage = Destruction.events;
    if (typeof Cascade !== 'undefined') run.cascade = Cascade.snapshot();
    run.kit = CrashKit.events;
    if (RUN.crashdown?.hit != null) {
      // Keep the dive, shockwave and first rebound together, using the
      // recording clock so hit-stop and slow motion are included.
      const d = run.crashdown = RUN.crashdown;
      const start = run.frames.find(f => f.sim >= d.start);
      const impact = run.frames.find(f => f.sim >= d.hit);
      const bounce = run.frames.find(f => f.rebounds > 0);
      if (impact) run.dropClip = {
        start: start.time, impact: impact.time, bounce: bounce?.time,
        low: Math.max(0, start.time - .65),
        high: Math.min(run.end, Math.max(impact.time + 1.8, (bounce?.time ?? 0) + 1.25)),
        title: RUN.style?.signature === 'aftershock' ? 'Aftershock' : 'Crashdown',
        detail: (d.count ? d.count + (d.count === 1 ? ' prop' : ' props') : Math.max(0,d.from.y-d.point.y).toFixed(1)+' m') + ' · ' + d.surface,
      };
    }
    Crowd.record(run.kit);
    if (run.course === 'mall') run.mall = { bursts: Mall.bursts, sprays: Glass.sprays };
    if (run.course === 'carwash') run.suds = Suds.events;
    if (run.course === 'airport') run.airport = Airport.glass.sprays;
    if (run.bail) {
      const timing = RUN.bailTiming;
      run.bail.verdict = timing ? `${timing.s.toFixed(2)} s ${timing.early ? 'early' : 'late'}` : 'Perfect timing';
    }
    run.total = total;
    run.injuries = RUN.injuries.slice();
    run.fracture = worstFracture(run.injuries, run.frames);
    const peakInjury = run.injuries.reduce((best, entry) => !best || entry.pts > best.pts ? entry : best, null);
    const peakIndex = peakInjury ? run.injuries.indexOf(peakInjury) : -1;
    run.highlight = Math.min(run.end, run.peak?.time ?? run.frames.find(frame => frame.diagnoses > peakIndex)?.time ?? 0);
    run.bestTrick = run.tricks.reduce((best, t) => !best || t.pts > best.pts ? t : best, null);
    if(RUN.demolition)run.demolition=chainCut(RUN.demolition,run.frames);
    run.moments = moments(run);
    const name = RUN.finales?.[0];
    if (name) run.finale = {name, time: run.stamps?.get(name) ?? run.tableTime ?? run.highlight};
    delete run.stamps;
    // Save a short positional recap independently from the full 3D session replay.
    run.targets=RUN.trip?.seen.size||0;
    run.cost=RUN.property?.total||0;run.air=RUN.maxAir||0;
    BadTV.take(run);
    delete run.nodes;
    latest = run;
    rememberBest(run);
  }

  function paintBone(material, tier, isRib) {
    material.userData.broken = tier;
    material.color.set(tier ? (isRib || tier >= 4 ? 0xff0000 : 0xffc58a) : 0xd8cfb8);
    material.emissive.set(tier ? BROKEN_COLORS[Math.min(tier, 5)] : 0xdff0ff);
  }

  function applyFractures(marks) {
    let index = 0;
    for (const [key, material] of Object.entries(boneMats)) {
      const tier = marks[index++];
      paintBone(material, tier, false);
      for (const mesh of boneMeshes[key]) if (mesh.userData.breakMark) mesh.userData.showMark = tier >= 3;
    }
    for (const mesh of playback.ribs) paintBone(mesh.material, marks[index++], true);
    playback.marks = marks;
  }

  // The short cut follows the dive from the side, rises over the impact,
  // then sweeps behind the rebound. Every pose is seekable.
  function dropLens(run, side, time, rider, eye, look) {
    const cut = run.dropClip, point = run.crashdown.point;
    const approach = THREE.MathUtils.smoothstep(time, cut.low, cut.impact + .2);
    const rise = THREE.MathUtils.smoothstep(time, cut.impact + .2, cut.high);
    const yaw = run.heading + Math.PI - side * (1.14 - .68*approach - .84*rise);
    // If scenery blocks both sides, shoot from above the course.
    const pitch = side ? .57 + .55*approach - .57*rise : 1.12 + .22*approach - .24*rise;
    const height = Math.max(0, rider.y - point.y);
    const portrait = camera.aspect < .85;
    const distance = (portrait ? 9 : 7.1) + Math.min(height,18)*.68 - 2.3*rise;
    look.copy(rider);
    look.y -= Math.min(height,12) * (.26 + .21*approach) * (1-rise);
    const flat = distance*Math.cos(pitch);
    eye.set(look.x + Math.sin(yaw)*flat, look.y + Math.sin(pitch)*distance, look.z + Math.cos(yaw)*flat);
    const floor = groundAt(eye.x,eye.z);
    if (Number.isFinite(floor)) eye.y = Math.max(eye.y, floor + .6);
    limitBackWall(eye);
  }
  // Pick the clear side once. Switching sides during a seek would make
  // consecutive frames jump. Keep the recorded shot inside tight rooms.
  function planDropShot(run) {
    const i = (2 + ORDER.indexOf('chest')) * 7;
    const rider = V3(), eye = V3(), look = V3();
    const cut = run.dropClip;
    const frames = [cut.low,cut.start,cut.impact,cut.impact+.3,cut.high]
      .map(t=>run.frames.find(f=>f.time>=t) ?? run.frames.at(-1));
    for (const side of [1,-1,0]) {
      if (frames.every(f=>{
        rider.fromArray(f.transforms,i);
        dropLens(run,side,f.time,rider,eye,look);
        eye.sub(rider);
        const length = eye.length();
        return chaseReach(rider,eye.normalize(),length+.2,true) >= length;
      })) return side;
    }
    return null;
  }
  function showFrame(a, b, blend, wide = false, closeup = playback.closeup) {
    const mix = (first, second) => lerp(first, second, blend);
    playback.nodes.forEach((node, index) => {
      const start = index * 7, p = a.transforms, q = b.transforms;
      node.position.set(mix(p[start], q[start]), mix(p[start + 1], q[start + 1]), mix(p[start + 2], q[start + 2]));
      node.quaternion.fromArray(p, start + 3).slerp(nextRotation.fromArray(q, start + 3), blend);
    });
    propBodies.forEach((prop, index) => { prop.mesh.visible = a.visibleProps[index]; });
    playback.sim = mix(a.sim, b.sim);   // effects that are a pure function of sim time (the mall's glass spray) follow the slider
    playback.tripTime = mix(a.tripTime ?? 0, b.tripTime ?? 0);
    if (activeCourse.id === 'cruise') Backdrop.sea(mix(a.seaTime, b.seaTime));
    if (a === playback.saved) Destruction.update();
    else Destruction.update(playback.sim, playback.run.wreckage);
    if (typeof Cascade !== 'undefined') {
      if (a === playback.saved) Cascade.update();
      else Cascade.play(playback.run.cascade, playback.sim);
    }
    if (activeCourse.id === 'bowling') Bowling.display(a.pinMask);
    if (activeCourse.id === 'barn') Barn.display(a.barnMask);
    if (activeCourse.id === 'carwash') Suds.draw(playback.sim, a === playback.saved ? undefined : playback.run.suds);
    if (activeCourse.id === 'airport') Airport.animate(playback.sim, a === playback.saved ? undefined : playback.run.airport);
    if (activeCourse.id === 'mall') {
      // Restoring the report uses the latest events even after watching a personal best.
      const fx = a === playback.saved ? null : playback.run.mall;
      Mall.animate(playback.sim, fx?.bursts);
      Glass.update(playback.sim, fx?.sprays);
    }
    Outfits.showHatOff(a.hatOff);
    if (a === playback.saved) CrashKit.draw();
    else CrashKit.draw(playback.sim, playback.run.kit || []);
    playback.attached = a.attached !== false;   // the rider's ground shadow follows the recorded run, not the finished one
    const pivot = Vehicles.pivot();
    if (pivot && Number.isFinite(a.pivot) && Number.isFinite(b.pivot)) pivot.rotation.y = mix(a.pivot, b.pivot);
    if (Number.isFinite(a.wheelPhase) && Number.isFinite(b.wheelPhase)) setCartWheelPhase(mix(a.wheelPhase, b.wheelPhase));
    scratchTarget.fromArray(a.target).lerp(nextTarget.fromArray(b.target), blend);
    const manual = a !== playback.saved && (playback.manualView || pathView());
    if (manual) {
      // A seek has moved the props but the renderer has not run yet.
      // Test the lens against this instant, including in exported clips.
      for (const { mesh } of propBodies) if (mesh.visible) mesh.updateMatrixWorld(true);
      const { yaw, pitch } = manual;
      const chest = RV.chest.g.position;
      scratchTarget.copy(chest);
      const direction = nextTarget.set(Math.sin(yaw)*Math.cos(pitch), Math.sin(pitch), Math.cos(yaw)*Math.cos(pitch));
      const distance = camera.aspect < .85 ? 5.8 : 4.8;
      const room = chaseReach(chest, direction, distance + .3, true);
      camera.position.copy(chest).addScaledVector(direction, clamp(room - .3, .85, distance));
      const floor = groundAt(camera.position.x, camera.position.z);
      if (Number.isFinite(floor)) camera.position.y = Math.max(camera.position.y, floor + .55);
      limitBackWall(camera.position);
      camera.lookAt(scratchTarget);
      // Keep the rider above the playback controls.
      camera.rotateX((innerHeight < 540 ? -.13 : -.075) * (manual.fov ?? 52) / 52);
    } else if (closeup && !wide) {
      // slow orbit around the rider, slightly below chest height so the trick reads against the sky
      const rider = RV.chest.g.position, k = (playback.time - playback.low) / Math.max(0.5, playback.high - playback.low);
      const ang = playback.orbit + k * 1.9, r = 3.1 - k * 0.5;
      scratchTarget.lerp(rider, 0.85);
      camera.position.set(rider.x + Math.cos(ang) * r, rider.y + 0.15 + k * 0.5, rider.z + Math.sin(ang) * r);
      const floor = groundAt(camera.position.x, camera.position.z);
      if (Number.isFinite(floor)) camera.position.y = Math.max(camera.position.y, floor + 0.6);
      limitBackWall(camera.position);
      camera.lookAt(scratchTarget);
    } else if (wide) {
      const riderPosition = RV.chest.g.position;
      // Lean on the recorded target for smooth tracking, with the rider still
      // centered when Director zooms into an injury.
      scratchTarget.lerp(riderPosition, 0.72);
      scratchTarget.y += 0.18;
      camera.position.copy(scratchTarget).add(wideOffset);
      const floor = groundAt(camera.position.x, camera.position.z);
      if (Number.isFinite(floor)) camera.position.y = Math.max(camera.position.y, floor + 1.1);
      limitBackWall(camera.position);
      camera.lookAt(scratchTarget);
    }
    let fov = wide ? 54 : closeup ? 46 : mix(a.fov, b.fov);
    const chainView=a!==playback.saved && playback.mode==='chain';
    const dropView=a!==playback.saved && playback.mode==='drop';
    if (manual) fov = manual.fov ?? 52;
    else if (dropView && !wide && playback.dropSide != null) {
      dropLens(playback.run,playback.dropSide,playback.time,RV.chest.g.position,camera.position,scratchTarget);
      camera.lookAt(scratchTarget);
      camera.rotateX(innerHeight<480 ? -.115 : -.055);
      fov = camera.aspect < .85 ? 56 : 51;
    }
    else if (chainView && !wide) {
      // Look down the open approach to the post, clear of the side scenery.
      // Use a fixed shot for reduced motion. Other replays keep the X-ray.
      const cut=playback.run.demolition;
      const u=settings.motion ? .5 : THREE.MathUtils.smoothstep(playback.time,cut.low,cut.high);
      const z=cut.peak.position.z;
      scratchTarget.set(0,2.3,z);
      camera.position.set(-3.6+2.8*u,5.3+u,z-8.7);
      camera.lookAt(scratchTarget);camera.rotateX(-.14);
      fov=Math.max(56,2*Math.atan(.55/camera.aspect)*180/Math.PI);
    }
    else if (a.shot?.eye && !wide) fov = frameCrashShot(a.shot, scratchTarget, playback.time);
    // Start each seek from the recorded pose. Rotate within the same line
    // of sight; moving the camera could put it inside intervening scenery.
    else if (a !== playback.saved && !wide && !closeup) {
      clipRider.copy(RV.chest.g.position);
      if (dropView) {
        // In tight spaces the clear eye may be close to one limb. Centre
        // the torso and keep at least 37 degrees of horizontal field.
        clipRider.lerp(RV.pelvis.g.position,.55);
        const fit = 2*Math.atan(.34/camera.aspect)*180/Math.PI;
        fov = clamp(Math.max(fov*1.45,fit),55,86);
      }
      clipRider.sub(camera.position).applyQuaternion(nextRotation.copy(camera.quaternion).invert());
      const shot = !dropView && playback.run.apexShot;
      const focus = shot && !settings.motion ? shot.strength * THREE.MathUtils.smoothstep(1 - Math.abs(playback.originalTime - shot.time) / shot.width, 0, 1) : 0;
      fov *= 1 - 0.5 * focus;
      const h = -clipRider.z * Math.tan(fov * Math.PI / 360);
      if (h > 0.01) {
        const w = h * camera.aspect * (dropView ? .11 : lerp(camera.aspect < 0.85 ? 0.34 : 0.52, 0.13, focus));
        nextTarget.set(clamp(clipRider.x, -w, w), clamp(clipRider.y, -h * 0.12, h * 0.46), clipRider.z);
        if (!nextTarget.equals(clipRider)) camera.quaternion.multiply(nextRotation.setFromUnitVectors(nextTarget.normalize(), clipRider.normalize()));
      }
    }
    if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
    sky.position.copy(camera.position);
    placeSunShadows(scratchTarget);
    setFace(a.face);
    RiderMotion.restore(a.acting, b.acting, blend);
    if (playback.marks !== a.marks) applyFractures(a.marks);
    gradeKeys.forEach((key, index) => {
      grade.uniforms[key].value = settings.motion && motionKeys.has(key) ? 0 : mix(a.grade[index], b.grade[index]);
    });
    grade.uniforms.uImpactUV.value.set(mix(a.impactUV[0], b.impactUV[0]), mix(a.impactUV[1], b.impactUV[1]));
    // In the dedicated shot, keep the flying props and the wave in
    // colour. Full replay keeps the recorded X-ray and injury close-ups.
    if(dropView) grade.uniforms.uFlash.value=0;
    if(chainView || dropView) {
      grade.uniforms.uXray.value=0;
      grade.uniforms.uRadial.value=0;
      grade.uniforms.uSpeedLines.value=0;
    }
    const xray = grade.uniforms.uXray.value;
    setXray(xray > 0.35);
    if (a === playback.saved) CrashdownFX.clear();
    else CrashdownFX.draw(playback.sim,playback.run.crashdown,null,RV.chest.g.position);
    animateExpression(playback.sim);
    const pose = MeshyRider.facialPose;
    if (a.expression && b.expression) {
      for (let i=0; i<pose.length; i++) pose[i]=mix(a.expression[i],b.expression[i]);
    }
    MeshyRider.sync(undefined,pose);
    const hot = xray * (8 + 2 * Math.sin(grade.uniforms.uTime.value * 10));
    for (const material of Object.values(boneMats)) material.emissiveIntensity = material.userData.broken ? hot : xray * 3.4;
    for (const mesh of playback.ribs) mesh.material.emissiveIntensity = mesh.material.userData.broken ? hot : xray * 3.4;
    for (const list of Object.values(boneMeshes)) for (const mesh of list) {
      mesh.renderOrder = 10 + (mesh.material.userData.broken || 0);
      if (mesh.userData.breakMark) mesh.visible = G.xrayOn && mesh.userData.showMark;
    }
    return G.xrayOn;
  }

  // Find poses in the actual recording. Slow motion and hit-stop decouple the
  // replay clock from physics time. Store only the matching recording times.
  function moments(run) {
    const { frames } = run, marks = [];
    const add = (frame, id, label, description, color) => {
      if (frame) marks.push({ time: frame.time, id, label, description, color });
    };
    const release = frames.findIndex(f => !f.attached);
    if (release >= 0) {
      add(frames[release], 'release', run.bail ? 'Bail' : 'Lift', run.bail ? 'Bail · ' + run.bail.verdict : 'Rider leaves the seat', '#70dcff');
      // The first flight only. Ignore later bounces and downhill tumbles.
      const y = (2 + ORDER.indexOf('pelvis')) * 7 + 1;
      let top = release, last = release;
      for (let i = release + 1; i < frames.length && frames[i].air; i++) {
        last = i;
        if (frames[i].transforms[y] > frames[top].transforms[y]) top = i;
      }
      const rise = frames[top].transforms[y] - frames[release].transforms[y];
      if (rise > 0.1) {
        const { time, transforms: p, fov } = frames[top];
        add(frames[top], 'apex', 'Apex', 'Apex · +' + rise.toFixed(1) + ' m', '#5de7b5');
        // The live camera also frames the planned landing, leaving a tiny rider
        // on long flights. Size the lens move once, independent of playback rate.
        const width = Math.min(1.45, time - frames[release].time, frames[last].time - time);
        const i = 7 * (2 + ORDER.indexOf('chest'));
        const halfHeight = Math.hypot(p[i] - p[0], p[i+1] - p[1], p[i+2] - p[2]) * Math.tan(fov * Math.PI / 360);
        const strength = THREE.MathUtils.smoothstep(halfHeight, 5.5, 8.5) * THREE.MathUtils.smoothstep(width, 0.5, 1.2);
        if (strength) run.apexShot = { time, width, strength };
      }
    }
    const drop=run.crashdown;
    if (run.dropClip) add(frames.find(f => f.sim >= drop.hit),'crashdown','Slam',
      'Crashdown · ' + run.dropClip.detail,'#ff8545');
    if(run.demolition)add(run.demolition.peak,'chain','Chain',run.demolition.name,'#ffd456');
    if (run.peak) add(frames.find(f => f.time >= run.peak.time) ?? frames.at(-1), 'hit', 'Hit', run.peak.surface ? 'Hit · ' + run.peak.surface : 'Strongest impact', '#ffac76');
    const x = gradeKeys.indexOf('uXray');
    const peak = frames.reduce((a, b) => a.grade[x] >= b.grade[x] ? a : b);
    if (peak.grade[x] > 0.35) add(peak, 'xray', 'X-ray', 'Clearest X-ray frame', '#dfa9ff');
    return marks.sort((a, b) => a.time - b.time);
  }

  function makeTimeline(percent) {
    const { run, low, high, bail } = playback;
    const row = $('replay-moments'), pulses = $('replay-pulses');
    row.replaceChildren(); pulses.replaceChildren();
    playback.jumps = [];
    if (high <= low) return;
    const bar = time => {
      const mark = document.createElement('i');
      mark.style.left = percent(time);
      pulses.append(mark);
      return mark;
    };
    for (const hit of run.impacts) if (hit.time >= low && hit.time <= high) {
      bar(hit.time).style.height = (3 + 10 * hit.speed / run.peak.speed) + 'px';
    }
    if (bail) return;   // this view already has the dedicated press / release controls
    const cut = playback.mode==='drop' && run.dropClip;
    const cues = cut ? [
      {time:cut.start, id:'dive', label:'Dive', description:'Crashdown', color:'#ffd451'},
      {time:cut.impact, id:'crashdown', label:'Slam', description:cut.detail, color:'#ff8545'},
      {time:cut.bounce, id:'bounce', label:'Bounce', description:cut.title, color:'#74f6ef'},
    ] : run.moments;
    for (const m of cues) if (m.time >= low && m.time <= high) {
      if(playback.mode==='chain'&&m.id==='xray')continue;
      const btn = document.createElement('button');
      btn.type = 'button'; btn.dataset.moment = m.id;
      btn.style.setProperty('--cue', m.color);
      const at = (m.time - low).toFixed(2) + ' s';
      btn.textContent = m.label;
      const stamp = document.createElement('small');
      stamp.textContent = at; btn.append(stamp);
      btn.title = m.description + ' · ' + at;
      btn.setAttribute('aria-label', btn.title);
      btn.onclick = () => seek(m.time);
      row.append(btn);
      playback.jumps.push({ btn, time: m.time, description: m.id !== 'xray' && m.description });
      if (m.id !== 'hit') {
        const pin = bar(m.time); pin.className = 'pin'; pin.style.setProperty('--cue', m.color);
      }
    }
  }

  // Samples can be further apart than 1/30 s after a dropped frame. Step to
  // real poses, stopping at clip limits even when a cut falls between poses.
  function stepFrame(dir) {
    const { run, frameIndex, time, low, high } = playback;
    const i = dir > 0 ? frameIndex + 1 : frameIndex - (run.frames[frameIndex].time >= time ? 1 : 0);
    seek(run.frames[i]?.time ?? (dir > 0 ? high : low));
  }

  function tools(open) {
    controls.classList.toggle('tools-open', open);
    $('replay-tools').setAttribute('aria-expanded', String(open));
    $('replay-tools').textContent = open ? 'Less' : 'More';
  }

  function cinema(on) {
    const button = $('replay-cinema');
    controls.classList.toggle('cinema', on);
    button.setAttribute('aria-pressed', String(on));
    button.title = on ? 'Show replay controls (H)' : 'Hide replay controls (H)';
    if (on) {
      tools(false);
      button.focus({ preventScroll: true });
    }
  }

  function createControls() {
    const overlay = document.createElement('section');
    overlay.id = 'ff-replay';
    overlay.hidden = true;
    overlay.setAttribute('aria-label', 'Crash replay');
    overlay.innerHTML = `<div class="replay-header"><div><b id="replay-title">INSTANT REPLAY</b><span id="replay-mode"></span></div>
      <button id="replay-reel" type="button" aria-pressed="false" aria-keyshortcuts="V" title="Crash Director · automatic highlights (V)">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M2 9h20v11a2 2 0 01-2 2H4a2 2 0 01-2-2zm8 3v7l6-3.5zM1 5l19-4 1 5-19 3z" fill-rule="evenodd"/><path d="M6 4l3 3m3-4l3 3" stroke="var(--slate)" stroke-width="2"/></svg>
        Crash reel</button>
      <button id="replay-cinema" type="button" aria-pressed="false" aria-keyshortcuts="H" aria-label="Cinema mode" title="Hide replay controls (H)">
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2">
          <path d="M9 4H3v5m12-5h6v5M3 15v5h6m12-5v5h-6"/><path fill="currentColor" stroke="none" d="M10 8v8l6-4z"/>
        </svg><span>Cinema</span>
      </button>
      <button id="replay-back" type="button">Back to ER</button>
      <canvas id="tv-cart" width="352" height="198" role="img" aria-label="Ride position and distance to rider" hidden></canvas>
      <canvas id="replay-bug" width="600" height="144" role="img" hidden></canvas></div>
      <div class="replay-console">
      <div class="replay-status">
      <p id="replay-path-help" role="status"></p>
      <div id="replay-impact"></div>
      <div id="replay-air" hidden><span></span><meter min="0" max="1" value="0" aria-label="Air control reserve" title="Air control reserve"></meter></div>
      <span id="replay-clock"></span></div>
      <div class="replay-seek">
        <button id="replay-prev" class="replay-step" type="button" title="Previous frame (,)" aria-label="Previous frame" aria-keyshortcuts=","><svg viewBox="0 0 18 18" aria-hidden="true"><path d="M2 3h2v12H2zm4 6 10-6v12z"/></svg></button>
        <div class="replay-timeline">
          <input id="replay-time" type="range" min="0" step="0.01" aria-label="Replay position">
          <div id="replay-cues">
            <div id="replay-pulses" aria-hidden="true"></div>
            <span id="replay-bail-ticks" aria-hidden="true" hidden><i></i><i></i></span>
            <button id="replay-peak" type="button" aria-label="Seek to strongest impact" title="Strongest impact" hidden><i aria-hidden="true"></i></button>
          </div>
        </div>
        <button id="replay-next" class="replay-step" type="button" title="Next frame (.)" aria-label="Next frame" aria-keyshortcuts="."><svg viewBox="0 0 18 18" aria-hidden="true"><path d="M14 3h2v12h-2zM2 3l10 6-10 6z"/></svg></button>
      </div>
      <div class="replay-transport">
        <button id="replay-play" data-pad-default type="button">Pause</button>
        <div id="replay-moments" class="replay-actions" role="group" aria-label="Jump to a moment"></div>
        <div id="replay-bail-jumps" class="replay-actions" hidden>
          <button id="replay-press" type="button" aria-label="Jump to bail press">Press</button>
          <button id="replay-release" type="button" aria-label="Jump to rider release">Release</button>
        </div>
        <button type="button" id="replay-tools" class="replay-actions" aria-expanded="false" aria-controls="replay-desk">More</button>
      </div>
      <div id="replay-path" role="group" aria-label="Edit camera path" hidden>
        <div class="replay-path-buttons">
          <button type="button" id="replay-pin" aria-keyshortcuts="K" title="Pin or update this angle (K or RT)">Pin angle</button>
          <label>Zoom <input id="replay-zoom" type="range" min="0" max="34" step="1" value="16" aria-label="Camera zoom"></label>
          <select id="replay-angles" aria-label="Jump to a pinned angle"></select>
          <button type="button" id="replay-remove" title="Remove the angle at this moment">Remove</button>
          <button type="button" id="replay-clear">Clear all</button>
          <button type="button" id="replay-preview">Preview</button>
          <button type="button" id="replay-done" title="Finish editing (E or LT)">Done</button>
        </div>
      </div>
      <div class="replay-actions" id="replay-desk">
        <div class="replay-presets">
          <button id="replay-full" type="button">Full run</button><button id="replay-bail" type="button" hidden>Bail timing</button>
          <button id="replay-highlight" type="button">Biggest hit</button><button id="replay-best" type="button">Top run</button><button id="replay-trick" type="button">Best trick</button>
          <button id="replay-tv" type="button" aria-pressed="true" aria-keyshortcuts="G" title="Show TV graphics in the reel and saved clip (G)" hidden>TV graphics</button>
          <div class="replay-options">
            <select id="replay-camera" aria-label="Camera"><option value="director">Director</option><option value="wide">Wide</option><option value="orbit">Orbit</option><option value="path" disabled>My path</option></select>
            <button id="replay-edit" type="button" aria-controls="replay-path" aria-expanded="false" aria-keyshortcuts="E" title="Set camera angles (E or LT)">Edit camera</button>
            <label for="replay-speed">Speed</label><select id="replay-speed"><option value="1">1×</option><option value="0.75">¾×</option><option value="0.5">½×</option><option value="0.25">¼×</option></select>
          </div>
        </div>
        <div class="replay-export">
          <button id="replay-clip" type="button" title="Record this replay to a video file">● Save clip</button>
          <select class="replay-export-format" id="replay-format" aria-label="Clip format"><option value="view">Original</option><option value="portrait">Portrait 9:16</option></select>
          <button id="replay-postcard" type="button" title="Save this moment as a postcard image (C)">Postcard</button>
        </div>
      </div></div>`;
    const style = document.createElement('style');
    style.textContent = `#ff-replay{position:fixed;inset:0;z-index:25;pointer-events:none;font-size:13px;color:#fff}
      #ff-replay .replay-header,#ff-replay .replay-console{background:linear-gradient(150deg,#132037f5,#09121ef5);border:1px solid #42536b;border-radius:12px;box-shadow:0 8px 30px #0007}
      #ff-replay .replay-header{position:absolute;top:max(14px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);width:min(800px,calc(100% - 24px));padding:10px 12px;display:flex;align-items:center;justify-content:space-between;gap:10px}
      #ff-replay b{font-family:Bungee,system-ui,sans-serif;font-weight:900;color:var(--yel);font-size:clamp(14px,4vw,19px);display:block}
      #replay-mode{font-weight:700;color:#fff;background:#172438;border-radius:4px;padding:2px 5px}#replay-mode:empty{display:none}
      #ff-replay .replay-console{position:absolute;bottom:max(14px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);width:min(800px,calc(100% - 24px));max-height:calc(100dvh - 88px);overflow:auto;padding:10px 12px;pointer-events:auto}
      body:has(#ff-replay:not([hidden])) :is(#hud,#cctv,.ach-toast){visibility:hidden}
      #ff-replay .replay-seek,#ff-replay .replay-transport,#replay-moments,#replay-bail-jumps,#ff-replay .replay-presets,#ff-replay .replay-export{display:flex;align-items:center;gap:6px}
      #ff-replay .replay-transport{margin-top:4px}
      #ff-replay .replay-presets,#ff-replay .replay-export{flex-wrap:wrap}
      #ff-replay .replay-export{margin-top:6px}
      .ff-no-save #ff-replay .replay-export{display:none}
      #replay-desk{margin-top:8px;border-top:1px solid #ffffff22;padding-top:8px}
      #ff-replay:not(.custom-camera):not(.editing) .camera-key{display:none}
      #ff-replay.editing #replay-tools,#ff-replay.editing #replay-desk{display:none}
      #ff-replay #replay-pin,#ff-replay #replay-edit{border-color:#67dfcd;color:#9effea;background:#163a43}
      #ff-replay :is(#replay-pin,#replay-edit):hover{background:#90f4df;color:#0a2833}
      #ff-replay #replay-done{margin-left:auto}
      #replay-path{padding-top:7px;margin-top:7px;border-top:1px solid #ffffff28}
      #ff-replay:not(.editing) #replay-path-help,#ff-replay.editing :is(#replay-air,#replay-impact){display:none}
      #replay-path-help{color:#d8f8f1;font:600 13px/1.3 Inter,system-ui,sans-serif;margin:0}
      #ff-replay.editing #replay-clock{align-self:flex-start}
      #replay-path .replay-path-buttons,#replay-path label{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
      #replay-path label{font:700 13px Inter,system-ui,sans-serif;color:#e7f0f9}
      #replay-zoom{width:clamp(65px,11vw,110px);height:40px;margin:0;accent-color:#85f4d9;cursor:pointer}
      #replay-zoom:focus-visible{outline:2px solid #7fe4ff}
      #replay-path :disabled{opacity:.47;cursor:default}
      #ff-replay #replay-pulses i.camera-key{background:#82ffe0;bottom:13px;height:8px;width:8px;transform:translateX(-50%) rotate(45deg);outline:1px solid #081426}
      #ff-replay .replay-options{display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin-left:auto;color:#dce7f1;font-weight:700}
      #ff-replay #replay-play{min-width:74px;background:var(--yel);border-color:var(--yel);color:#171b20}
      #ff-replay #replay-press{border-color:#ffd57c;color:#ffe5a8}
      #ff-replay #replay-release{border-color:#7fe4ff;color:#c4f5ff}
      #ff-replay :is(#replay-press,#replay-release):hover{color:#171b20}
      #ff-replay .replay-step{flex:none;display:grid;place-items:center;width:44px;height:44px;padding:0}
      #ff-replay .replay-step svg{width:16px;fill:currentColor}
      #replay-moments,#replay-bail-jumps{flex:1}
      #replay-moments:empty,#replay-tools{display:none}
      #ff-replay:is(.reel,.drop):not(.editing) #replay-tools{display:block;margin-left:auto}
      #ff-replay:is(.reel,.drop):not(.tools-open) #replay-desk{display:none}
      #ff-replay.drop #replay-title{color:#ffb13d}
      #ff-replay.drop #replay-impact{color:#ffcf73}
      #ff-replay [data-moment]{flex:1;min-width:40px;padding-inline:2px;box-shadow:inset 0 -3px var(--cue);font-variant-numeric:tabular-nums}
      #ff-replay [data-moment] small{font-weight:600;margin-left:8px;color:var(--cue);font-size:12px}
      #ff-replay [data-moment]:is([aria-current=true],:hover){color:#081426;background:var(--cue);border-color:var(--cue)}
      #ff-replay [data-moment]:is([aria-current=true],:hover) small{color:inherit}
      #replay-bail-ticks i,#replay-pulses i{position:absolute;bottom:3px;height:11px;width:3px;border-radius:2px;transform:translateX(-50%);background:#ff9961}
      #replay-pulses i.pin{height:14px;width:4px;background:var(--cue)}
      #replay-bail-ticks i:first-child{left:var(--press);background:#ffd57c}
      #replay-bail-ticks i:last-child{left:var(--release);background:#7fe4ff}
      #ff-replay select{min-height:32px;padding:3px 6px;background:#243348;color:white;border:1px solid rgba(255,255,255,.24);border-radius:7px;font:700 13px Inter,system-ui,sans-serif}
      #ff-replay button{min-height:40px;padding:5px 10px;border:1px solid rgba(255,255,255,.24);border-radius:7px;background:#243348;color:white;font:700 13px Inter,system-ui,sans-serif;cursor:pointer;pointer-events:auto}
      #ff-replay #replay-reel{display:flex;align-items:center;gap:6px;margin-left:auto;--slate:#13293a;border-color:#5ce6c3;color:#82ffe0;background:var(--slate)}
      #ff-replay #replay-reel:is(:hover,[aria-pressed=true]){--slate:#70edcd;color:#0a2833}
      #replay-reel svg{width:18px}
      #ff-replay .replay-header>div{min-width:0}
      #ff-replay.reel .replay-header{border-left:5px solid #ffd23f}
      #ff-replay #tv-cart{position:absolute;right:0;top:calc(100% + 10px);width:clamp(80px,min(26vw,28vh),176px);height:auto;pointer-events:none;border:2px solid #ffce45;border-radius:6px;box-shadow:0 3px 9px #090f1d66}
      #ff-replay.cinema #tv-cart{top:0;right:50px}
      #ff-replay.clipping #tv-cart{display:none}
      @media(max-width:440px){#ff-replay.cinema #tv-cart{top:calc(100% + 10px);right:0}}
      @media(max-height:490px){#ff-replay.tools-open #tv-cart{display:none}}
      #ff-replay #replay-bug{position:absolute;left:-4px;top:calc(100% + 10px);width:clamp(176px,min(53vw,41vh),300px);height:auto;filter:drop-shadow(0 3px 3px #090f1d55)}
      #ff-replay #replay-cinema{display:flex;align-items:center;justify-content:center;gap:6px;min-width:40px}
      #replay-cinema svg{width:19px}
      #ff-replay.cinema .replay-header{left:max(14px,env(safe-area-inset-left));right:max(14px,env(safe-area-inset-right));transform:none;width:auto;padding:0;justify-content:flex-end;background:none;border:0;box-shadow:none}
      #ff-replay.cinema .replay-header>div,#ff-replay.cinema .replay-console,#ff-replay.cinema #replay-reel,#ff-replay.cinema #replay-back,#ff-replay.cinema #replay-cinema span{display:none}
      #ff-replay.cinema #replay-cinema{color:white;background:#0d172aca;border:1px solid #ffffff66}
      #ff-replay.cinema #replay-cinema:not(:hover,:focus-visible){opacity:.57}
      #ff-replay.cinema #replay-bug{top:0;left:0}
      @media(max-width:640px){#replay-cinema span,#replay-reel svg{display:none}}
      @media(max-width:440px){#ff-replay .replay-header{gap:4px}#ff-replay.reel #replay-title{font-size:0}#ff-replay.reel #replay-title:after{content:"REEL";font-size:13px}}
      @media(max-height:490px){#ff-replay.tools-open #replay-bug{display:none}}
      #ff-replay #replay-tv[aria-pressed=true]{background:#81efd1;color:#0d2636;border-color:#81efd1}
      #ff-replay .replay-header button{flex-shrink:0}
      #ff-replay .replay-header b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      #replay-mode{display:block}
      #ff-replay button:hover,#ff-replay button[aria-pressed=true]{color:#151915;background:var(--yel);border-color:var(--yel)}
      #ff-replay button:focus-visible,#ff-replay select:focus-visible,#replay-time:focus-visible{outline:2px solid #7fe4ff;outline-offset:2px}
      #ff-replay .replay-timeline{flex:1;min-width:0;position:relative;padding-bottom:17px}
      #replay-time{display:block;width:100%;height:25px;margin:0;accent-color:var(--yel);cursor:pointer}
      #replay-cues{position:absolute;bottom:0;left:8px;right:8px;height:20px;pointer-events:none}
      #ff-replay #replay-peak{position:absolute;top:0;left:var(--peak,50%);transform:translateX(-50%);border:0;background:transparent;min-height:0;width:30px;height:20px;padding:2px}
      #replay-peak i{display:inline-block;position:relative;top:-1px;width:8px;height:8px;transform:rotate(45deg);border-radius:1px;background:#ffbc79}
      #replay-peak:hover i,#replay-peak:focus-visible i{background:#fff1ce}
      #ff-replay #replay-clip{border-color:#ff6b6b;color:#ffd2d2}
      .ff-no-save #ff-replay #replay-clip,.ff-no-save #ff-replay #replay-postcard,.ff-no-save #ff-replay .replay-export-format{display:none}
      #ff-replay #replay-postcard{border-color:#ffd9a0;color:#ffe9c8}
      #ff-replay #replay-clip.rec{background:#d62f2f;color:#fff;border-color:#ff8a8a;animation:clip-rec 1s ease-in-out infinite}
      @keyframes clip-rec{50%{opacity:.6}}
      #replay-clock{margin-left:auto;font-variant-numeric:tabular-nums;white-space:nowrap;color:#dce7f1;font-weight:700}
      #ff-replay .replay-status{display:flex;align-items:center;gap:8px;min-height:1.3em}
      #replay-impact{flex:1;min-width:0;color:#f7dfc8;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      #replay-air{display:flex;align-items:center;gap:6px;flex:none;color:#9be8f0;font-weight:700;white-space:nowrap}
      #replay-air meter{width:42px;height:12px;accent-color:#9be8f0}
      @media(max-width:760px),(max-height:540px){
        #ff-replay .replay-header,#ff-replay .replay-console{width:calc(100% - 16px - env(safe-area-inset-left) - env(safe-area-inset-right));padding:6px 8px}
        #ff-replay .replay-header{top:max(6px,env(safe-area-inset-top))}
        #ff-replay .replay-console{bottom:max(6px,env(safe-area-inset-bottom));max-height:calc(100dvh - 90px - env(safe-area-inset-top) - env(safe-area-inset-bottom))}
        #replay-tools{display:block;margin-left:auto}
        #ff-replay:not(.tools-open) #replay-desk{display:none}
        #ff-replay button,#ff-replay select{font-size:12px;min-height:44px;padding:4px 7px}
        #ff-replay .replay-options{margin-left:0}
        #replay-path-help,#replay-path label{font-size:12px}
        #replay-path .replay-path-buttons{gap:4px}
        #replay-path #replay-angles{max-width:96px}
        #ff-replay.editing #replay-bug,#ff-replay.editing #tv-cart{display:none}
        #ff-replay.editing .replay-console{max-height:46dvh}
        #ff-replay.editing #replay-clock{display:none}
        #ff-replay .replay-console :is(.replay-transport,#replay-moments,.replay-export){gap:4px}
        #replay-clock,#replay-air,#ff-replay .replay-status,#ff-replay .replay-options,#ff-replay select{font-size:11px}
        #replay-air meter{width:32px}
      }
      @media(max-width:600px){
        #ff-replay [data-moment] small{display:none}
        #ff-replay #replay-play{min-width:54px}
        #ff-replay .replay-status{gap:4px}
        #ff-replay #replay-air{max-width:49%}
        #replay-air span{overflow:hidden;text-overflow:ellipsis}
      }
      @media(max-width:365px){
        #ff-replay .replay-header{gap:4px}
        #ff-replay .replay-header b{font-size:12px}
        #ff-replay #replay-reel svg{display:none}
        #replay-mode{font-size:11px}
        #ff-replay .replay-header,#ff-replay .replay-console{padding-inline:5px}
        #ff-replay .replay-console button{padding-inline:4px;font-size:11px}
        #ff-replay .replay-console select{padding-inline:2px}
        #ff-replay #replay-play{min-width:47px}
      }
      @media(max-height:540px) and (min-width:640px){
        #ff-replay .replay-header>div{display:flex;gap:10px;align-items:center}
        #ff-replay .replay-console:not(:has(#replay-clip.rec)){padding-block:4px}
      }`;
    document.head.append(style);
    document.body.append(overlay);
    $('replay-back').onclick = close;
    $('replay-reel').onclick = toggleReel;
    $('replay-cinema').onclick = () => cinema(!controls.classList.contains('cinema'));
    $('replay-tv').onclick = () => {
      tvGraphics = !tvGraphics;
      $('replay-tv').setAttribute('aria-pressed', String(tvGraphics));
      draw();
    };
    $('replay-play').onclick = togglePlay;
    $('replay-edit').onclick = () => editPath(!playback.editing);
    $('replay-done').onclick = () => editPath(false);
    $('replay-pin').onclick = pinAngle;
    $('replay-remove').onclick = removeAngle;
    $('replay-clear').onclick = clearAngles;
    $('replay-preview').onclick = previewPath;
    $('replay-zoom').oninput = e => orbit({ yaw: 0, pitch: 0, fov: 68 - Number(e.currentTarget.value) });
    $('replay-angles').onchange = e => {
      if (e.currentTarget.value !== '') seek(Number(e.currentTarget.value));
    };
    $('replay-prev').onclick = () => stepFrame(-1);
    $('replay-next').onclick = () => stepFrame(1);
    $('replay-tools').onclick = () => tools(!controls.classList.contains('tools-open'));
    $('replay-full').onclick = () => select(latest, 'full');
    $('replay-highlight').onclick = () => select(playback.run, 'highlight');
    $('replay-bail').onclick = () => select(playback.run, 'bail');
    $('replay-best').onclick = () => select(bestRuns.get(latest.key), 'best');
    $('replay-trick').onclick = () => select(playback.run, 'trick');
    $('replay-clip').onclick = () => clip ? stopClip(clip.phase !== 'recording') : saveClip();
    $('replay-postcard').onclick = () => savePostcard();
    $('replay-time').oninput = event => seek(+event.currentTarget.value);
    $('replay-peak').onclick = () => seek(playback.run.highlight);
    $('replay-press').onclick = () => seek(playback.bail.press);
    $('replay-release').onclick = () => seek(playback.bail.release);
    $('replay-format').onchange = () => { controls.dataset.manualFormat='true'; };
    $('replay-camera').onchange = event => {
      if (event.currentTarget.value === 'orbit') { orbit({ yaw: 0, pitch: 0 }); return; }
      playback.manualView = null;
      playback.pathOn = event.currentTarget.value === 'path' && playback.angles.length > 0;
      playback.wide = event.currentTarget.value === 'wide';
      syncCamera();
      draw();
    };
    $('replay-speed').onchange = event => { playback.speed = playback.userSpeed = Number(event.currentTarget.value); };
    return overlay;
  }

  function pathView() {
    if (!playback.pathOn || playback.branch) return null;
    return ReplayAngles.sample(playback.angles, playback.originalTime, settings.motion);
  }

  function syncCamera() {
    const select = $('replay-camera');
    select.querySelector('option[value=path]').disabled = !playback.angles.length;
    select.value = playback.manualView ? 'orbit' : playback.pathOn ? 'path' : playback.wide ? 'wide' : 'director';
    $('replay-cinema').hidden = !playback.run.original && !playback.angles.length;
    controls.classList.toggle('custom-camera', playback.pathOn && !playback.manualView);
  }

  // Rebuild the jump list only when the cut or a key changes. Angles in
  // omitted footage affect interpolation, but can't seek outside a cut.
  function listAngles() {
    const { run, low, high, angles } = playback;
    const menu = $('replay-angles'), pulses = $('replay-pulses');
    for (const el of pulses.querySelectorAll('.camera-key')) el.remove();
    delete menu.dataset.selected;
    menu.replaceChildren(new Option('Angles (' + angles.length + ')', ''));
    for (const [i, key] of angles.entries()) {
      const t = ReplayAngles.displayTime(run, key.time);
      if (t == null || t < low || t > high || low === high) continue;
      const option = new Option((i + 1) + ' · ' + (t - low).toFixed(2) + 's', String(t));
      option.dataset.index = i;
      menu.append(option);
      const mark = document.createElement('i');
      mark.className = 'camera-key';
      mark.style.left = (100 * (t - low) / (high - low)) + '%';
      pulses.append(mark);
    }
    menu.disabled = menu.options.length < 2;
    $('replay-preview').disabled = !angles.length;
    $('replay-clear').disabled = !angles.length && !playback.cleared;
    setHudText($('replay-clear'), playback.cleared ? 'Undo clear' : 'Clear all');
    syncCamera();
  }

  function syncEditor() {
    const { angles, originalTime, playing } = playback;
    const index = playing ? -1 : ReplayAngles.indexAt(angles, originalTime);
    const selected = index >= 0;
    const limit = !selected && angles.length >= ReplayAngles.limit;
    const pin = $('replay-pin');
    pin.disabled = limit;
    setHudText(pin, selected ? 'Update' : 'Pin angle');
    $('replay-remove').disabled = !selected;
    const menu = $('replay-angles');
    if (menu.dataset.selected !== String(index)) {
      menu.dataset.selected = index;
      menu.selectedIndex = Math.max(0, [...menu.options].findIndex(option => Number(option.dataset.index) === index));
    }
    $('replay-zoom').value = Math.round(68 - camera.fov);
    const hint = limit ? ReplayAngles.limit + ' angles pinned. Select one to update or remove it.'
      : selected ? 'Angle ' + (index + 1) + ' pinned. Move along the timeline to add another.'
      : UI.padMode ? 'Right stick to frame. RT to pin. Move along the timeline and repeat.'
      : coarsePointer.matches ? 'Drag to frame. Pin an angle, move along the timeline and repeat.'
      : 'Drag or use WASD. Pin with K, move along the timeline and repeat.';
    setHudText($('replay-path-help'), hint + (settings.motion ? ' Reduced motion cuts between angles.' : ''));
  }

  function setEditing(on) {
    playback.editing = on;
    controls.classList.toggle('editing', on);
    $('replay-path').hidden = !on;
    $('replay-edit').setAttribute('aria-expanded', String(on));
    if (!on) {
      $('replay-pin').disabled = false;
      // Drop any unpinned drag when leaving the editor.
      playback.manualView = playback.angles.length ? null : playback.beforeEdit;
      playback.pathOn = playback.angles.length > 0;
      playback.beforeEdit = null;
    }
  }

  function editPath(on) {
    if (!playback || playback.branch || clip) return;
    cinema(false);
    playback.playing = false;
    if (on) {
      playback.beforeEdit = playback.manualView ? { ...playback.manualView } : null;
      playback.pathOn = playback.angles.length > 0;
      if (!playback.pathOn && !playback.manualView)
        moveOrbit(playback, { yaw: 0, pitch: 0 }, playback.run.heading, RV.chest.g.position);
    }
    setEditing(on);
    listAngles();
    draw();
    const el = $(on ? 'replay-pin' : 'replay-edit');
    if (!on) tools(true);
    el.focus({ preventScroll: true });
    if (on) el.scrollIntoView({ block: 'nearest' });
  }

  function changedAngles() {
    playback.playing = false;
    playback.pathOn = playback.angles.length > 0;
    if (playback.pathOn) playback.manualView = null;
    listAngles();
    draw();
  }

  function pinAngle() {
    if (!playback || playback.branch || clip) return;
    if (!playback.editing) editPath(true);
    const { angles, originalTime } = playback;
    if (!ReplayAngles.pin(angles, originalTime, playback.manualView || pathView())) return;
    playback.cleared = null;
    changedAngles();
  }

  function removeAngle() {
    const index = ReplayAngles.indexAt(playback.angles, playback.originalTime);
    if (index < 0) return;
    playback.manualView ??= pathView();
    playback.angles.splice(index, 1);
    changedAngles();
  }

  function clearAngles() {
    if (playback.cleared) {
      playback.angles.push(...playback.cleared);
      playback.cleared = null;
    } else {
      playback.manualView ??= pathView();
      playback.cleared = playback.angles.splice(0);
    }
    changedAngles();
  }

  function previewPath() {
    editPath(false);
    tools(false);
    playback.playing = true;
    seek(playback.low, false);
    $('replay-play').focus({ preventScroll: true });
  }

  function orbit(move) {
    if (!playback || playback.branch || clip) return;
    const run = playback.run.original ?? playback.run;
    if (playback.editing) playback.playing = false;
    playback.manualView ??= pathView();
    moveOrbit(playback, move, run.heading ?? 0, RV.chest.g.position);
    if (move.fov != null) playback.manualView.fov = move.fov;
    if (!playback.editing) playback.pathOn = false;
    if ($('replay-camera').value !== 'orbit' || controls.classList.contains('custom-camera')) syncCamera();
    // A paused replay normally sleeps. Redraw the same instant without touching the clock.
    if (!playback.playing) draw();
  }

  function open(mode = 'full', trigger) {
    if (!latest || playback) return;
    const nodes = objects(), ribMeshes = ribs();
    const decorations = [...decals, ...ORDER.flatMap(key => RV[key].limb?.extras || []), FX.stars,
      ...FX.dust.map(fx => fx.s), ...FX.rings.map(fx => fx.m), ...FX.texts.map(fx => fx.s), FX.flash.s, ...Scars.meshes,
      Medic.root, Medic.gurney, Attendant.root, Guard.root, Guard.ticket]; // don't leave the post-crash responders frozen in the shot
    playback = {
      nodes, trigger, ribs: ribMeshes, ribMaterials: ribMeshes.map(mesh => mesh.material),
      saved: snapshot(nodes, 0, fractures(), Float64Array), // restore the report's exact camera after watching
      shirt: CM.shirt.color.getHex(), cap: CM.cap.color.getHex(),
      decorations: decorations.map(mesh => ({ mesh, visible: mesh.visible })),
      bloom: [bloom.strength, bloom.threshold], speed: 1, wide: settings.motion,
    };
    for (const mesh of ribMeshes) mesh.material = mesh.material.clone();
    for (const item of playback.decorations) item.mesh.visible = false;
    showLayer('report', false);
    controls ??= createControls();
    $('replay-camera').value = playback.wide ? 'wide' : 'director';
    $('replay-speed').value = String(playback.speed);
    $('replay-best').hidden = !bestRuns.has(latest.key) || bestRuns.get(latest.key) === latest;
    $('replay-highlight').hidden = !latest.peak && !latest.injuries.length;
    controls.hidden = false;
    select(latest, mode === 'drop' && latest.dropClip ? 'drop' : mode === 'chain' && latest.demolition ? 'chain' : mode === 'fracture' && latest.fracture ? 'fracture' : mode === 'trick' && latest.bestTrick ? 'trick' : mode === 'bail' && latest.bail?.release != null ? 'bail' : 'full');
    $('replay-play').focus({ preventScroll: true });
  }

  function toggleReel() {
    if (playback.run.original) select(playback.run.original, playback.beforeReel);
    else {
      playback.beforeReel = playback.mode;
      select(playback.run, 'reel');
    }
  }

  function select(run, mode) {
    if (!run) return;
    run = run.original ?? run;
    if (mode === 'reel') run = makeCrashReel(run);
    const reel = !!run.original;
    // Reels, highlights and the full run share one edit. A session best
    // has its own set of angles and can never change the current run.
    const angles = (run.original ?? run).cameraAngles ??= [];
    if (playback.editing) setEditing(false);
    if (angles !== playback.angles) {
      playback.manualView = null;
      playback.pathOn = angles.length > 0;
      playback.cleared = null;
      playback.angles = angles;
    }
    cinema(false);
    controls.classList.toggle('reel', reel);
    if (!controls.dataset.manualFormat) $('replay-format').value = reel ? 'portrait' : 'view';
    $('replay-cinema').hidden = !reel;
    $('replay-tv').hidden = !reel || settings.motion;
    const drop = mode === 'drop' && run.dropClip;
    controls.classList.toggle('drop', !!drop);
    if (reel || drop) tools(false);
    const chain = mode==='chain' && run.demolition;
    const segment = drop || chain;
    playback.dropSide = drop && !settings.motion ? planDropShot(run) : null;
    const fracture = mode === 'fracture' ? run.fracture : null;
    const highlight = mode === 'highlight', best = mode === 'trick' ? run.bestTrick : null;
    const bail = mode === 'bail' ? run.bail : null;
    if ((mode === 'trick' && !best) || (mode === 'bail' && bail?.release == null)) return;
    Object.assign(playback, { run, mode, bail, playing: true, shot: null,
      low: segment ? segment.low : fracture ? Math.max(0, fracture.time - .85) : bail ? Math.max(0, bail.press - 0.75) : best ? Math.max(0, best.start - 0.25) : highlight ? Math.max(0, run.highlight - 1.5) : 0,
      high: segment ? segment.high : fracture ? Math.min(run.end, fracture.time + 2.15) : bail ? Math.min(run.end, bail.release + 1) : best ? Math.min(run.end, best.time + 0.9) : highlight ? Math.min(run.end, run.highlight + 3.2) : run.end,
      closeup: !!best && !settings.motion,
    });
    if (best) {
      // Anchor the orbit to the recorded chase view. Reopening the trick,
      // switching camera or exporting a clip must all use the same orbit.
      const p = (run.frames.find(f => f.time >= best.start) || run.frames[0]).transforms;
      const chest = (2 + ORDER.indexOf('chest')) * 7;
      playback.orbit = Math.atan2(p[2] - p[chest + 2], p[0] - p[chest]) - .95;
    }
    // the best trick plays at half speed (on top of any slow motion recorded in the run)
    if (best || segment || playback.trickSpeed) {
      playback.speed = best ? .5 : segment ? .75 : playback.userSpeed ?? 1;
      $('replay-speed').value = String(playback.speed);
    }
    playback.trickSpeed = !!(best || segment);
    CM.shirt.color.set(run.shirt);
    CM.cap.color.set(run.cap);
    const bestLabel = !run.safety ? `${fmt(run.total)} pts` : `${run.frames.at(-1).score}% condition`;
    $('replay-mode').textContent = drop ? drop.title + ' · ' + drop.detail : chain ? 'Chain Reaction · '+chain.name : fracture ? 'Worst fracture · ' + fracture.injury.label : bail ? `Bail timing · ${bail.verdict}` : best ? `Best trick · ${best.name} · ${fmt(best.pts)} pts` : mode === 'best' ? `Session best · ${bestLabel}` : highlight ? 'Biggest hit' : 'Last run';
    $('replay-title').textContent = reel ? 'CRASH DIRECTOR' : drop ? 'IMPACT CAM' : 'INSTANT REPLAY';
    $('replay-reel').setAttribute('aria-pressed', String(reel));
    $('replay-trick').setAttribute('aria-pressed', String(!!best));
    $('replay-trick').hidden = !run.bestTrick;
    $('replay-bail').hidden = run.bail?.release == null;
    $('replay-bail').setAttribute('aria-pressed', String(!!bail));
    $('replay-full').setAttribute('aria-pressed', String(mode === 'full'));
    $('replay-highlight').setAttribute('aria-pressed', String(highlight));
    $('replay-best').setAttribute('aria-pressed', String(mode === 'best'));
    $('replay-highlight').hidden = !run.peak && !run.injuries.length;
    const slider = $('replay-time');
    slider.min = playback.low;
    slider.max = playback.high;
    const peak = $('replay-peak');
    peak.hidden = $('replay-highlight').hidden || playback.high <= playback.low || run.highlight < playback.low || run.highlight > playback.high;
    const percent = time => `${100 * (time - playback.low) / (playback.high - playback.low)}%`;
    if (!peak.hidden) peak.style.setProperty('--peak', percent(run.highlight));
    const bailTicks = $('replay-bail-ticks');
    bailTicks.hidden = $('replay-bail-jumps').hidden = !bail;
    if (bail) {
      bailTicks.style.setProperty('--press', percent(bail.press));
      bailTicks.style.setProperty('--release', percent(bail.release));
    }
    makeTimeline(percent);
    listAngles();
    seek(playback.low, false);
  }

  function seek(time, pause = true) {
    if (playback.editing && playback.pathOn && playback.manualView && time !== playback.time) { playback.manualView = null; syncCamera(); }
    playback.time = clamp(time, playback.low, playback.high);
    if (pause) playback.playing = false;
    draw();
  }

  function showAirControl(air) {
    const row = $('replay-air');
    const guides = [];
    if (air?.airborne) {
      if (Math.abs(air.side) > 0.08) guides.push(air.side < 0 ? 'Left' : 'Right');
      if (Math.abs(air.lean) > 0.08) guides.push(air.lean < 0 ? 'Pitch back' : 'Pitch forward');
      if (air.brace || air.flail) guides.push(air.brace ? 'Brace' : 'Flail');
    }
    const label = guides.join(' · ');
    if (!label && row.hidden) return;
    row.hidden = !label;
    if (row.firstElementChild.textContent !== label) row.firstElementChild.textContent = label;
    row.lastElementChild.value = label ? air.reserve : 0;
  }

  function draw() {
    const { run, time, low, high, playing, wide } = playback;
    const { frames } = run;
    let first = 0, last = frames.length - 1;
    while (last - first > 1) {
      const middle = (first + last) >> 1;
      if (frames[middle].time <= time) first = middle;
      else last = middle;
    }
    playback.frameIndex = time >= frames[last].time ? last : first;
    const a = frames[playback.frameIndex];
    const b = a.shot === frames[last].shot ? frames[last] : a;
    const blend = a === b ? 0 : (time - a.time) / (b.time - a.time);
    playback.originalTime = run.original ? lerp(a.originalTime, b.originalTime, blend) : time;
    const xray = showFrame(a, b, blend, wide);
    if (playback.editing && !clip) syncEditor();
    Lighting.replayLight((run.original ?? run).flashes,playback.originalTime);
    Feedback.replay((run.original ?? run).impacts, playback.originalTime, settings.motion, xray);
    const bug = $('replay-bug');
    const showTV = a.shot && tvGraphics && !settings.motion;
    BadTV.inset(!!showTV, playback.attached);
    const hideTV = !showTV || !!clip;
    if (bug.hidden !== hideTV) bug.hidden = hideTV;
    if (showTV && a.shot !== playback.tvShot) {
      playback.tvShot = a.shot;
      paintCrashTV(bug, a.shot);
    }
    if (a.shot && !clip && a.shot !== playback.shot) {
      playback.shot = a.shot;
      setHudText($('replay-mode'), `${a.shot.number} / ${run.moments.length} · ${a.shot.kind}`);
    }
    bloom.strength = 0.32 + grade.uniforms.uXray.value * 0.15;
    bloom.threshold = 0.95 + grade.uniforms.uXray.value * 3;
    const injury = run.injuries[a.diagnoses - 1];
    const bail = playback.bail;
    let caption = '';
    showAirControl(a.air);
    for (const jump of playback.jumps) {
      const atCue = !playing && Math.abs(time - jump.time) < 0.005;
      const selected = a.shot ? a.shot.time === jump.time : atCue;
      if (atCue && jump.description) caption = jump.description;
      if (jump.selected !== selected) {
        jump.selected = selected;
        jump.btn.setAttribute('aria-current', String(selected));
      }
    }
    if (bail) caption = time < bail.press ? 'Approaching' : time < bail.release ? 'Bail pressed' : 'Rider released';
    else if (playback.mode==='drop') {
      const cut = run.dropClip;
      if (time >= cut.bounce) caption = cut.title === 'Aftershock' ? 'Aftershock!' : 'Rebound';
      else if (time >= cut.impact) caption = cut.detail;
      else if (time >= cut.start) caption = 'Crashdown';
    }
    else if (playback.mode==='chain'&&!xray){
      const event=run.demolition.cues.filter(c=>c.time<=time).at(-1);
      if(event)caption=event.name+' ×'+event.mult+' · +'+fmt(event.points);
    }
    else if (playback.mode === 'fracture' && time >= run.fracture.time) {
      const { label, detail } = run.fracture.injury;
      caption = label + ' · ' + detail;
    } else if (!caption && injury) caption = `${xray ? 'X-RAY · ' : ''}${injury.label} · ${injury.detail}`;
    setHudText($('replay-impact'), caption);
    $('replay-time').value = time;
    const digits = playing ? 1 : 2;
    const final = run.original && time >= high - 1e-6;
    const score = final ? (run.safety ? run.original.frames.at(-1).score : run.original.total) : a.score;
    const label = run.safety ? score + '% condition' : fmt(score) + ' pts';
    setHudText($('replay-clock'), `${clamp(time - low, 0, high - low).toFixed(digits)} / ${(high - low).toFixed(digits)} s · ${final ? 'Final ' : ''}${label}`);
    setHudText($('replay-play'), playing ? 'Pause' : time >= high ? 'Replay' : 'Play');
    sceneDirty = true;
  }

  // A paused replay does not get a normal frame after the canvas is resized.
  addEventListener('resize', () => { if (playback && !playback.branch && !clip && !playback.playing) draw(); });

  function update(dt) {
    if (!playback.playing) return;
    const { run, time, high, speed } = playback;
    playback.time = Math.min(time + dt * speed, high);
    if (playback.time >= high) {
      playback.playing = false;
      if (controls.classList.contains('cinema')) cinema(false);
    }
    draw();
    // lookAt changes the quaternion. Pan with this shot before the next render.
    camera.updateMatrixWorld();
    playHits(run, time, playback.time);
  }

  function playHits(run, from, to) {
    for (const cue of run.foley || []) if (cue.time > from && cue.time <= to) ImpactSound.wreck(cue.event, cue.tail);
    for (const hit of run.impacts) if (hit.time > from && hit.time <= to) {
      if (hit.effect) Feedback.playImpact(hit.effect);
      else AU[hit.sound](hit.speed);
      if (hit.tier >= 3) AU.crack(hit.effect?.speed ?? hit.speed);
    }
  }

  function togglePlay() {
    if (playback.editing && playback.pathOn) { playback.manualView = null; syncCamera(); }
    if (playback.time >= playback.high) playback.time = playback.low;
    playback.playing = !playback.playing;
    draw();
  }

  // ---------- clip export ----------
  // Render snapshots first. Recording then only paints prepared frames and plays impact sounds:
  // a slow WebGL readback can cost preparation time but cannot stretch the exported movie.
  let clip = null;
  function clipStatus(text) { $('replay-mode').textContent = text; }
  function setClipControls(locked) {
    for (const el of controls.querySelectorAll('input, select, button')) {
      if (el.id !== 'replay-clip' && el.id !== 'replay-back') el.disabled = locked;
    }
    // Keep the export controls reachable when recording via a controller on a phone.
    // Preserve the drawer across segment changes and a return from the report.
    if (locked && controls.classList.contains('cinema')) cinema(false);
    if (locked && $('replay-tools').offsetWidth) tools(true);
    controls.classList.toggle('clipping', locked);
    $('replay-clip').classList.toggle('rec', locked);
    $('replay-clip').disabled = false;
    $('replay-clip').textContent = locked ? 'Cancel preparation' : '● Save clip';
  }

  function paintLabel(ctx, cv, label) {
    const s = cv.height / 720;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 8 * s;
    ctx.font = `${Math.round(30 * s)}px Bungee, sans-serif`; ctx.fillStyle = '#fff';
    ctx.fillText('FRACTURE', 22 * s, cv.height - 46 * s);
    ctx.fillStyle = '#ffd23f'; ctx.fillText('FEST', 22 * s + ctx.measureText('FRACTURE ').width, cv.height - 46 * s);
    ctx.font = `700 ${Math.round(15 * s)}px Inter, sans-serif`; ctx.fillStyle = '#e7edf5';
    ctx.fillText(label, 24 * s, cv.height - 22 * s);
    ctx.restore();
  }

  function paintClipFrame(job, source) {
    const { cv, ctx, portrait } = job;
    if (!portrait) {
      ctx.drawImage(source, 0, 0, cv.width, cv.height);
      return;
    }
    clipRider.copy(RV.chest.g.position).project(camera);
    const ratio = cv.width / cv.height;
    const width = Math.min(source.width, source.height * ratio), height = width / ratio;
    const x = clamp((clipRider.x * 0.5 + 0.5) * source.width - width / 2, 0, source.width - width);
    const y = clamp((0.5 - clipRider.y * 0.5) * source.height - height / 2, 0, Math.max(0, source.height - height));
    ctx.drawImage(source, x, y, width, height, 0, 0, cv.width, cv.height);
  }

  async function prepareClip(job) {
    const source = renderer.domElement;
    const { cv, ctx, duration, low, speed, label } = job;
    let t = 0, bytes = 0;
    while (clip === job) {
      const before = performance.now();
      seek(low + t * speed);
      Look.update();
      composer.render(1 / 30);
      paintClipFrame(job, source);
      // Composite *after* the portrait crop. Photos keep only the ER stamp.
      if (job.run.original && tvGraphics && !settings.motion) {
        const width = Math.min(cv.width * .64, cv.height * .42);
        const margin = Math.min(cv.width, cv.height) * .032;
        ctx.drawImage($('replay-bug'), margin, margin, width, width * .24);
        BadTV.insetClip(ctx, cv);
      }
      paintLabel(ctx, cv, label);
      sceneDirty = false;
      const blob = await new Promise(resolve => cv.toBlob(resolve, 'image/webp', 0.9));
      if (clip !== job) return;
      if (!blob) throw new Error('Frame capture failed');
      bytes += blob.size;
      if (bytes > 128 * 1024 * 1024) throw new Error('This selection is too long. Try the biggest hit or best trick.');
      job.frames.push({ time: t, blob });
      clipStatus(`Preparing clip · ${Math.round(100 * t / duration)}%`);
      if (t >= duration) break;
      // Cap memory on long full runs and spend a few extra seconds preparing a slow machine's highlights.
      const step = Math.max(duration / 1800, clamp((performance.now() - before) / 2000, 1 / 30, 1 / 8));
      t = Math.min(duration, t + step);
    }
    await recordPrepared(job);
  }

  async function decodeFrame(blob) {
    if (window.createImageBitmap) return createImageBitmap(blob);
    const image = new Image(), url = URL.createObjectURL(blob);
    try { image.src = url; await image.decode(); return image; }
    finally { URL.revokeObjectURL(url); }
  }

  async function recordPrepared(job) {
    const { cv, ctx, frames, duration, run, low, speed } = job;
    // Decode ahead without keeping a full run's worth of uncompressed images in memory.
    let index = 0, current = await decodeFrame(frames[0].blob), pending = false;
    if (clip !== job) { current.close?.(); return; }
    job.current = current;
    const stream = cv.captureStream(30);
    job.videoTracks = stream.getVideoTracks();
    for (const track of AU.streamTap()?.getAudioTracks() ?? []) stream.addTrack(track);
    const rec = job.rec = new MediaRecorder(stream, { mimeType: job.type, videoBitsPerSecond: 6_000_000 });
    const chunks = [];
    rec.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
    rec.onerror = () => stopClip(true, 'The browser stopped recording. Try a shorter selection.');
    rec.onstop = async () => {
      if (clip !== job) return;
      const message = job.message;
      cleanupClip(job);
      if (message || !chunks.length) { clipStatus(message || 'No video was recorded'); return; }
      const type = (rec.mimeType || job.type).split(';')[0], ext = type === 'video/mp4' ? 'mp4' : 'webm';
      const blob = new Blob(chunks, { type });
      const name = `fracture-fest-${run.course}-${run.safety ? run.frames.at(-1).score + 'pct' : Math.round(run.total)}.${ext}`;
      try {
        await deliverClip(blob, name);
        if (playback === job.owner && !clip) clipStatus(`Clip saved · ${(blob.size / 1048576).toFixed(1)} MB`);
      } catch (error) {
        if (playback === job.owner && !clip) clipStatus(saveError(error, 'Clip'));
      }
    };
    // Display the encoding canvas while WebGL is idle. MediaRecorder and the game audio mix both
    // use elapsed wall time. Keep feeding frames even if a decoder temporarily falls behind.
    cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;object-fit:contain;background:#08111d;pointer-events:none;z-index:0';
    renderer.domElement.after(cv);
    ctx.drawImage(current, 0, 0);
    rec.start(200);
    job.phase = 'recording';
    $('replay-clip').textContent = 'Stop & save';
    clipStatus('Recording clip…');
    const started = performance.now();
    let last = low - 0.00001;
    const paint = () => {
      if (clip !== job || job.phase !== 'recording') return;
      const wallTime = (performance.now() - started) / 1000;
      if (wallTime - duration > 0.4) {
        stopClip(true, 'Recording was interrupted. Keep the tab active and try again.');
        return;
      }
      const elapsed = Math.min(duration, wallTime);
      let target = index;
      while (target + 1 < frames.length && frames[target + 1].time <= elapsed + 1 / 30) target++;
      if (!pending && target > index) {
        pending = true;
        decodeFrame(frames[target].blob).then(image => {
          pending = false;
          if (clip !== job || job.phase !== 'recording') { image.close?.(); return; }
          current.close?.(); job.current = current = image; index = target;
        }, () => { if (clip === job) stopClip(true, 'Could not decode a replay frame'); });
      }
      ctx.drawImage(current, 0, 0);
      const time = Math.min(job.owner.high, low + elapsed * speed);
      playHits(run, last, time); last = time;
      $('replay-time').value = time;
      $('replay-clock').textContent = `${elapsed.toFixed(1)} / ${duration.toFixed(1)} s`;
      if (elapsed >= duration) { stopClip(false); return; }
      job.timer = setTimeout(paint, Math.min(1000 / 30, (duration - elapsed) * 1000));
    };
    paint();
  }

  function cleanupClip(job) {
    clearTimeout(job.timer);
    for (const track of job.videoTracks ?? []) track.stop();
    job.current?.close?.(); job.frames.length = 0; job.cv.remove();
    if (clip !== job) return;
    clip = null;
    setClipControls(false);
    if (playback === job.owner) { playback.playing = false; seek(Number($('replay-time').value)); }
  }

  function stopClip(cancel = false, message = 'Clip cancelled') {
    const job = clip;
    if (!job) return;
    clearTimeout(job.timer);
    if (cancel) job.message = message;
    if (cancel || !job.rec || job.rec.state === 'inactive') {
      if (job.rec?.state === 'recording') job.rec.stop();
      cleanupClip(job);
      if (cancel && playback === job.owner) clipStatus(message);
      return;
    }
    job.phase = 'stopping';
    $('replay-clip').disabled = true;
    $('replay-clip').textContent = 'Finishing clip…';
    job.rec.stop();
  }

  function saveClip() {
    if (document.documentElement.classList.contains('ff-no-save')) return;
    if (!playback || clip) return;
    const source = renderer.domElement;
    const types = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
    const type = types.find(t => window.MediaRecorder?.isTypeSupported?.(t));
    if (!type || !HTMLCanvasElement.prototype.captureStream) { clipStatus('Clip saving is not supported in this browser'); return; }
    if (playback.editing) editPath(false);
    const portrait = $('replay-format').value === 'portrait';
    const cv = document.createElement('canvas'), scale = Math.min(1, 1280 / source.width);
    cv.width = portrait ? 720 : Math.max(2, Math.round(source.width * scale / 2) * 2);
    cv.height = portrait ? 1280 : Math.max(2, Math.round(source.height * scale / 2) * 2);
    const { run, low, high, speed } = playback;
    if (high <= low) return;
    const label = `${COURSES[run.course].name} · ${run.safety ? run.frames.at(-1).score + '% condition' : fmt(run.total) + ' pts'}`;
    const job = clip = { owner: playback, run, low, speed, type, cv, portrait, ctx: cv.getContext('2d', { alpha: false }), frames: [],
      phase: 'preparing', duration: (high - low) / speed, label };
    playback.playing = false;
    setClipControls(true);
    clipStatus('Preparing clip…');
    prepareClip(job).catch(error => {
      if (clip === job) stopClip(true, error.message || 'Could not prepare the clip');
    });
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && clip) stopClip(true, 'Clip cancelled when the tab was hidden');
  });
  // Inside the Claude artifact viewer files go through its downloads capability (the viewer confirms each
  // save); opened as a plain file, the browser download link is used.
  const downloadsReady = typeof window.claude?.use === 'function' ? window.claude.use('downloads').catch(() => null) : Promise.resolve(undefined);
  // A view that cannot save at all hides both buttons rather than letting someone record a whole clip first.
  downloadsReady.then(downloads => { if (downloads === null) document.documentElement.classList.add('ff-no-save'); });
  function saveError(error, what) {
    switch (error?.code) {
      case 'declined': return `${what} not saved`;
      case 'rate_limited': return 'Another save is waiting for an answer. Try again in a moment';
      case 'host_unavailable': return `This app cannot save files. Open Fracture Fest in a browser to save the ${what.toLowerCase()}`;
      case 'too_large': return `${what} is too large to save here. Try a shorter selection`;
      default: return `Saving ${what.toLowerCase()}s is not available here`;
    }
  }
  async function deliverClip(blob, name) {
    const downloads = await downloadsReady;
    if (downloads) return downloads.save({ filename: name, data: blob });
    if (downloads === null) throw { code: 'unavailable' };
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
  }
  // ---- postcard: the replay frame on screen, framed like a get-well card from the ER ----
  function postcardCanvas() {
    const run = playback.run, source = renderer.domElement;
    seek(playback.time);
    Look.update();
    composer.render(1 / 30);
    sceneDirty = false;
    const W = 1280, M = 34, photoW = W - 2 * M, photoH = Math.round(photoW * source.height / source.width), strip = 132;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = M + photoH + strip;
    const ctx = cv.getContext('2d', { alpha: false });
    const paper = ctx.createLinearGradient(0, 0, W, cv.height); paper.addColorStop(0, '#f6efdc'); paper.addColorStop(1, '#eadfc4');
    ctx.fillStyle = paper; ctx.fillRect(0, 0, W, cv.height);
    ctx.drawImage(source, M, M, photoW, photoH);
    ctx.strokeStyle = 'rgba(40,30,20,.35)'; ctx.lineWidth = 2; ctx.strokeRect(M - 1, M - 1, photoW + 2, photoH + 2);
    // the ER's stamp, slightly crooked over the photo's corner
    ctx.save();
    ctx.translate(W - M - 150, M + 74); ctx.rotate(-0.16);
    ctx.globalAlpha = 0.82; ctx.strokeStyle = '#d2322d'; ctx.fillStyle = '#d2322d'; ctx.lineWidth = 5;
    ctx.strokeRect(-128, -46, 256, 92); ctx.lineWidth = 2; ctx.strokeRect(-120, -38, 240, 76);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '30px Bungee, sans-serif'; ctx.fillText('GET WELL', 0, -11);
    ctx.font = '800 15px Inter, sans-serif'; ctx.fillText(`SOON · ER ${Daily.dateKey()}`, 0, 22);
    ctx.restore();
    // the strip: logo and course on the left, the bill on the right
    const y = M + photoH;
    ctx.textBaseline = 'alphabetic';
    ctx.font = '40px Bungee, sans-serif'; ctx.fillStyle = '#1d2433'; ctx.fillText('FRACTURE', M, y + 60);
    ctx.fillStyle = '#e8452c'; ctx.fillText('FEST', M + ctx.measureText('FRACTURE ').width, y + 60);
    ctx.font = 'italic 700 20px Inter, sans-serif'; ctx.fillStyle = '#4a4436';
    ctx.fillText(`Greetings from ${COURSES[run.course].name}${run.key.includes('+dressed') ? ' (dressed set)' : ''}`, M, y + 96);
    const worst = run.injuries.reduce((w, e) => !w || e.tier > w.tier || (e.tier === w.tier && e.pts > w.pts) ? e : w, null);
    ctx.textAlign = 'right';
    ctx.font = '38px Bungee, sans-serif'; ctx.fillStyle = '#1d2433';
    ctx.fillText(run.safety ? `${run.frames.at(-1).score}% OK` : `${fmt(run.total)} PTS`, W - M, y + 60);
    ctx.font = '700 18px Inter, sans-serif'; ctx.fillStyle = '#4a4436';
    ctx.fillText(run.injuries.length ? `${run.injuries.length} diagnos${run.injuries.length === 1 ? 'is' : 'es'} · worst: ${worst.label} (${worst.detail.toLowerCase()})` : 'Walked it off', W - M, y + 96);
    return cv;
  }
  function savePostcard() {
    if (!playback || clip || document.documentElement.classList.contains('ff-no-save')) return;
    const run = playback.run, cv = postcardCanvas();
    clipStatus('Saving postcard…');
    cv.toBlob(async blob => {
      if (!blob) { clipStatus('Could not make the postcard'); return; }
      const name = `fracture-fest-postcard-${run.course}-${run.safety ? run.frames.at(-1).score + 'pct' : Math.round(run.total)}.png`;
      try { await deliverClip(blob, name); clipStatus('Postcard saved'); }
      catch (error) { clipStatus(saveError(error, 'Postcard')); }
    }, 'image/png');
  }

  function close() {
    const saved = playback;
    if (!saved) return;
    stopClip(true);
    if (playback.editing) setEditing(false);
    showFrame(saved.saved, saved.saved, 0, false, false);
    saved.ribs.forEach((mesh, index) => {
      mesh.material.dispose();
      mesh.material = saved.ribMaterials[index];
    });
    saved.decorations.forEach(({ mesh, visible }) => { mesh.visible = visible; });
    CM.shirt.color.set(saved.shirt);
    CM.cap.color.set(saved.cap);
    [bloom.strength, bloom.threshold] = saved.bloom;
    Feedback.reset();
    playback = null;
    Lighting.restoreLights();
    Look.update();
    showAirControl(null);
    controls.hidden = true;
    showLayer('report', true);
    (saved.trigger?.isConnected ? saved.trigger : $('replaybtn'))?.focus({ preventScroll: true });
    sceneDirty = true;
  }

  function key(event) {
    if (!playback) return false;
    if (event.code === 'Escape') {
      event.preventDefault();
      if (controls.classList.contains('cinema')) cinema(false);
      else if (playback.editing) editPath(false);
      else close();
    }
    else if (clip) return true;
    else if ((event.code === 'Comma' || event.code === 'Period') && !event.ctrlKey && !event.altKey && !event.metaKey) {
      event.preventDefault(); stepFrame(event.code === 'Comma' ? -1 : 1);
    }
    else if (playback.editing && /^Key[WASD]$/.test(event.code) && !event.ctrlKey && !event.altKey && !event.metaKey) {
      event.preventDefault();
      const step = event.shiftKey ? .025 : .10;
      orbit({ yaw: ((event.code === 'KeyA') - (event.code === 'KeyD')) * step,
        pitch: ((event.code === 'KeyS') - (event.code === 'KeyW')) * step * .6 });
    }
    else if ((event.code === 'KeyE' || event.code === 'KeyK') && !event.ctrlKey && !event.altKey && !event.metaKey) {
      event.preventDefault();
      if (!event.repeat) $(event.code === 'KeyE' ? 'replay-edit' : 'replay-pin').click();
    }
    else if (event.code === 'KeyV' && !event.ctrlKey && !event.altKey && !event.metaKey) { event.preventDefault(); if (!event.repeat) toggleReel(); }
    else if (event.code === 'KeyH' && !$('replay-cinema').hidden && !event.ctrlKey && !event.altKey && !event.metaKey) {
      event.preventDefault(); if (!event.repeat) $('replay-cinema').click();
    }
    else if (event.code === 'KeyG' && !$('replay-tv').hidden && !event.ctrlKey && !event.altKey && !event.metaKey) {
      event.preventDefault(); if (!event.repeat) $('replay-tv').click();
    }
    else if (event.code === 'KeyC') { event.preventDefault(); if (!event.repeat) savePostcard(); }
    else if (event.code === 'KeyP' || (event.code === 'Space' && !event.target.matches?.('input,button,select'))) {
      event.preventDefault();
      if (!event.repeat) togglePlay();
    } else if (['ArrowLeft', 'ArrowRight'].includes(event.code) && !event.target.matches?.('input,select')) {
      event.preventDefault();
      seek(playback.time + (event.code === 'ArrowLeft' ? -0.5 : 0.5));
    }
    return true;
  }

  // Double Take borrows replay's exact scene save/restore and recorded poses.
  // The branch has its own transport, input and physics world.
  function branch(trigger) {
    if (!latest || playback) return null;
    open('full', trigger);
    controls.hidden = true;
    playback.playing = false;
    playback.branch = true;
    playback.pathOn = false;
    playback.wide = false;
    return latest.frames;
  }
  return { get tv(){return BadTV;}, branch, reset, record, markBailPress, impact, flash, finish, key, update, close, seek: time => playback && seek(time), get span() { return playback ? [playback.low, playback.high] : null; }, saveClip, savePostcard, deliverFile: deliverClip, postcardCanvas: () => playback ? postcardCanvas() : null, get recording() { return Boolean(clip); },
    orbit, get orbiting() { return !!(playback?.manualView || playback?.editing) && !clip; },
    get active() { return Boolean(playback); },
    get sim() { return playback?.sim ?? null; },
    retire, get cachedBests(){return bestRuns.size;},
    get tripTime() { return playback?.tripTime; },
    get riderAttached() { return playback ? playback.attached !== false : G.riderAttached; },
    get playing() { return Boolean(playback?.playing); },
    reportButtons: () => latest ? '<button class="btn ff-replay-launch" id="replaybtn" type="button">Watch replay</button>'
      + (latest.dropClip ? `<button class="btn ff-replay-launch" id="dropbtn" type="button">Replay ${latest.dropClip.title} <span>${latest.dropClip.detail}</span></button>` : '')
      + (latest.demolition ? `<button class="btn ff-replay-launch" id="chainbtn" type="button">Replay chain <span>${latest.demolition.name} · ${latest.demolition.cues.length} linked</span></button>` : '')
      + (latest.fracture ? `<button class="btn ff-replay-launch" id="fracturebtn" type="button">Replay worst fracture <span>${latest.fracture.injury.label}</span></button>` : '')
      + (latest.bestTrick ? '<button class="btn ff-replay-launch" id="trickbtn" type="button">Best trick</button>' : '') : '',
    // a small link beside the bail tip on the report, straight into the bail-timing replay
    bailLink: () => latest?.bail?.release != null ? ' <button class="tip-link" id="bailreplay" type="button">Watch your bail ▸</button>' : '',
    bindReport() {
      const button = $('replaybtn'); if (button) button.onclick = () => open('full', button);
      const bail = $('bailreplay'); if (bail) bail.onclick = () => open('bail', bail);
      const drop = $('dropbtn'); if (drop) drop.onclick = () => open('drop', drop);
      const chain=$('chainbtn');if(chain)chain.onclick=()=>open('chain',chain);
      const fracture = $('fracturebtn'); if (fracture) fracture.onclick = () => open('fracture', fracture);
      const t = $('trickbtn'); if (t) t.onclick = () => open('trick', t);
    },
    trick,
  };
})();
