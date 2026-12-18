// Material feedback is derived from collision data and sampled on the replay clock.
const Feedback = (() => {
  const kinds = {
    metal: { color: 0xffad52, count: 14, life: 0.42, length: 0.13, lift: 0.55, glow: 2.1 },
    masonry: { color: 0xceae87, count: 9, life: 0.49, length: 0.064, lift: 0.48, glow: 1 },
    grass: { color: 0x809c54, count: 8, life: 0.47, length: 0.07, lift: 0.62, glow: 1 },
    prop: { color: 0xd7bf8f, count: 6, life: 0.40, length: 0.08, lift: 0.38, glow: 1 },
    pad: { color: 0x96ecc9, count: 5, life: 0.29, length: 0.063, lift: 0.46, glow: 1.2 },
  };
  function createInstances(name, geometry, capacity, material = new THREE.MeshBasicMaterial()) {
    const instances = new THREE.InstancedMesh(geometry, material, capacity);
    instances.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // Made now rather than on the first setColorAt: the colour buffer changes the shader, and the
    // loading-screen warm-up must build the same one the crash will use.
    instances.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3).fill(1), 3);
    instances.instanceColor.setUsage(THREE.DynamicDrawUsage);
    instances.frustumCulled = false;
    instances.count = 0;
    instances.visible = false;
    instances.name = name;
    scene.add(instances);
    return instances;
  }
  const fragments = createInstances('Impact debris', new THREE.BoxGeometry(1, 1, 1), 80);
  const droplets = createInstances('Impact droplets', new THREE.SphereGeometry(0.5, 6, 4), 35);
  const markGeo = new THREE.CircleGeometry(1, 13);
  const markVertices = markGeo.getAttribute('position');
  for (let i = 1; i < markVertices.count; i++) {
    const scale = 0.79 + 0.21 * Math.sin(((i - 1) % 13) * 4.7 + 2);
    markVertices.setXY(i, markVertices.getX(i) * scale, markVertices.getY(i) * scale);
  }
  const marks = createInstances('Impact scuffs', markGeo, 16, new THREE.MeshBasicMaterial({
    side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -1,
  }));
  const fragmentLifetime = 0.65;
  const markLifetime = 2.8;

  const liveEffects = [];
  const matrix = new THREE.Object3D();
  const forward = V3(0, 0, 1);
  const tangent = V3();
  let clock = 0, lastBurst = -Infinity, lastStrength = 0, lastAccent = -Infinity, burstId = 0;
  let graphic = true;
  let wheelTravel = 0, brakeTimer = 0, wasBraking = false;

  function randomFrom(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  function kindOf(surface, braced) {
    if (braced) return 'pad';
    if (surface.metal) return 'metal';
    if (surface.grass) return 'grass';
    if (surface.dust) return 'masonry';
    return 'prop';
  }

  // Keep sound separate from the particle profile. A suitcase and a wooden
  // bench share the same prop flecks but should never make the same sound.
  function impactMaterial(s) {
    if(s.glass || s.name==='Windshield') return 'glass';
    if(s.water || s.name==='Wet floor') return 'water';
    if(s.metal) return 'metal';
    if(s.brush || /foam|suitcase|padding|mattress/i.test(s.name)) return 'cloth';
    if(/cardboard|case file/i.test(s.name)) return 'paper';
    if(/bench|wood|pallet|food court table|bookcase|crate/i.test(s.name)) return 'wood';
    if(/tile|marble/i.test(s.name)) return 'tile';
  }

  function playImpact(effect, time = null) {
    if (!ImpactSound.hit(effect, time)) return;
    const { kind, speed, tier = 0 } = effect;
    const gain = clamp(speed / 12, 0.14, 1);
    if (kind === 'metal') {
      AU.clang(speed * 0.75);
      AU.burst('bandpass', 2850, 1.5, 0.15 * gain, 0.08);
    } else if (kind === 'masonry') {
      AU.thud(speed * 0.66);
      AU.burst('bandpass', 1350 + speed * 45, 0.74, 0.25 * gain, 0.11);
    } else if (kind === 'grass' || kind === 'pad') {
      AU.burst('lowpass', kind === 'pad' ? 510 : 870, 0.8, 0.4 * gain, 0.12);
      AU.tone('sine', 115, 48, 0.24 * gain, 0.12);
    } else {
      AU.plastic(speed * 0.65);
    }
    if (tier >= 3 && speed > 6) {
      const weight = clamp((speed - 5) / 11, 0.15, 1);
      AU.tone('sine', 82, 27, weight * (kind === 'pad' ? 0.24 : 0.38), 0.19);
      if (tier >= 4) AU.burst('lowpass', kind === 'metal' ? 1000 : 510, 1, 0.28 * weight, 0.075, 0.79);
    }
  }

  function surfaceMarks(point, direction, surface, strength, random) {
    if (!surface.dust || direction.y > -0.45 || typeof groundAt !== 'function') return [];
    const sample = 0.11;
    const { x, z } = point;
    const floor = groundAt(x, z);
    if (!Number.isFinite(floor) || Math.abs(floor - point.y) > 0.35) return [];
    // A shallow downhill patch accepts a mark. Stair edges and walls do not.
    const dx = (groundAt(x + sample, z) - groundAt(x - sample, z)) / (2 * sample);
    const dz = (groundAt(x, z + sample) - groundAt(x, z - sample)) / (2 * sample);
    if (!Number.isFinite(dx) || !Number.isFinite(dz) || Math.hypot(dx, dz) > 0.8) return [];
    const normal = V3(-dx, 1, -dz).normalize();
    return Array.from({ length: 3 }, (_, i) => {
      const ox = i ? (random() - 0.5) * 0.17 : 0;
      const oz = i ? (random() - 0.5) * 0.23 : 0;
      return {
        position: V3(x + ox, floor + dx * ox + dz * oz + 0.012 + 0.002 * i, z + oz),
        rotation: new THREE.Quaternion().setFromUnitVectors(forward, normal),
        twist: Math.atan2(direction.x, direction.z) + (random() - 0.5) * 0.7,
        size: (i ? 0.023 : 0.065) * (0.8 + strength * 0.65),
        color: new THREE.Color(i ? 0x601f23 : 0x6e2025),
      };
    });
  }

  function accentFor(point, direction, surface, kind, speed, tier, part, random) {
    const strength = clamp((speed - 7) / 12, 0.15, 1);
    const splashDirection = direction.clone();
    splashDirection.y = Math.max(0.08, Math.abs(direction.y) * 0.45);
    splashDirection.normalize();
    const color = part === 'head' ? 0xdc3545 : 0xba273c;
    const count = Math.round(5 + tier + strength * 3);
    const pieces = Array.from({ length: count }, () => ({
      velocity: V3((random() - 0.5) * 1.6, random() * 0.71 + 0.08, (random() - 0.5) * 1.6)
        .addScaledVector(splashDirection, kind === 'metal' ? 0.3 : 0.64).multiplyScalar(1.1 + strength * 1.5),
      life: 0.22 + random() * 0.33,
      width: 0.014 + random() * 0.025 * (0.6 + strength),
      length: 0.031 + random() * 0.063,
      twist: random() * Math.PI * 2,
      color: new THREE.Color(color).multiplyScalar(0.72 + random() * 0.45),
    }));
    return {
      origin: point.clone().addScaledVector(direction, -0.04), pieces,
      scuffs: surfaceMarks(point, direction, surface, strength, random),
    };
  }

  function impact(point, direction, surface, speed, time, braced, tier = 0, part = '') {
    const kind = kindOf(surface, braced), material = braced ? kind : impactMaterial(surface);
    if (speed >= 2.3) playImpact({ kind, material, speed, tier, position: point, direction }, time);
    const exposedSkin = part === 'head' || part === 'forearmL' || part === 'forearmR';
    const canAccent = !braced && !surface.grass && speed >= 7.5 && time - lastAccent > 0.24 &&
      (tier >= 4 || (tier >= 3 && exposedSkin && speed > 9.8 && kind === 'masonry'));
    const canBurst = speed >= 3.4 && (time - lastBurst >= 0.11 || speed >= lastStrength * 1.5);
    if (!canBurst && !canAccent) return null;
    if (canBurst) {
      lastBurst = time;
      lastStrength = speed;
    }
    if (canAccent) lastAccent = time;

    const profile = kinds[kind], random = randomFrom(++burstId);
    const horizontal = kind === 'masonry' || kind === 'grass';
    const axis = direction.clone().negate();
    axis.y = horizontal ? 1 : Math.max(0.22, axis.y);
    axis.normalize();
    const count = canBurst ? Math.round(profile.count * clamp(speed / 8, 0.52, 1.25)) : 0;
    const origin = point.clone().addScaledVector(axis, 0.055);
    const pieces = Array.from({ length: count }, () => {
      const velocity = V3(random() * 2 - 1, random() * 1.25 - 0.22, random() * 2 - 1)
        .addScaledVector(axis, profile.lift).multiplyScalar((1.3 + speed * 0.31) * (0.52 + random() * 0.68));
      return {
        velocity, life: profile.life * (0.74 + random() * 0.52),
        width: 0.023 + random() * 0.026,
        length: profile.length * (0.64 + random() * 0.82),
        twist: random() * 2.7,
        color: new THREE.Color(profile.color).multiplyScalar(profile.glow * (0.64 + random() * 0.60)),
      };
    });
    const effect = { kind, material, speed, tier, origin, pieces, position: point.clone(), direction: direction.clone(),
      accent: canAccent ? accentFor(point, direction, surface, kind, speed, tier, part, random) : null };
    liveEffects.push({ time: clock, effect });
    if (liveEffects.length > 32) liveEffects.shift();
    return effect;
  }

  function drawPieces(layer, count, effect, age, reducedMotion, limited) {
    const limit = limited ? Math.min(3, effect.pieces.length) : effect.pieces.length;
    for (let i = 0; i < limit && count < layer.instanceMatrix.count; i++) {
      const piece = effect.pieces[i];
      if (age >= piece.life) continue;
      const fade = Math.min(1, (1 - age / piece.life) * 2.5);
      matrix.position.copy(effect.origin).addScaledVector(piece.velocity, age);
      matrix.position.y -= 5.2 * age * age;
      tangent.copy(piece.velocity); tangent.y -= 10.4 * age;
      matrix.quaternion.setFromUnitVectors(forward, tangent.normalize());
      matrix.rotateZ(piece.twist + age * 4.3);
      matrix.scale.set(piece.width * fade, piece.width * fade, (reducedMotion ? piece.width : piece.length) * fade);
      matrix.updateMatrix();
      layer.setMatrixAt(count, matrix.matrix);
      layer.setColorAt(count++, piece.color);
    }
    return count;
  }

  function drawMarks(count, effect, age, reducedMotion) {
    const shrink = Math.min(1, (1 - age / markLifetime) * 4);
    const limit = reducedMotion ? Math.min(1, effect.scuffs.length) : effect.scuffs.length;
    for (let i = 0; i < limit && count < marks.instanceMatrix.count; i++) {
      const mark = effect.scuffs[i];
      matrix.position.copy(mark.position);
      matrix.quaternion.copy(mark.rotation);
      matrix.rotateZ(mark.twist);
      matrix.scale.set(mark.size * 0.74 * shrink, mark.size * 1.28 * shrink, 1);
      matrix.updateMatrix();
      marks.setMatrixAt(count, matrix.matrix);
      marks.setColorAt(count++, mark.color);
    }
    return count;
  }

  function finishDraw(layer, count) {
    layer.count = count;
    layer.visible = count > 0;
    if (count) {
      layer.instanceMatrix.needsUpdate = true;
      layer.instanceColor.needsUpdate = true;
    }
  }

  function draw(events, time, reducedMotion, xray) {
    let fragmentsDrawn = 0, dropletsDrawn = 0, marksDrawn = 0;
    for (let i = events.length - 1; i >= 0; i--) {
      const { time: started, effect } = events[i];
      const age = time - started;
      if (age >= markLifetime) break;
      if (!effect || age < 0) continue;
      if (age < fragmentLifetime && (!xray || effect.kind === 'metal')) {
        fragmentsDrawn = drawPieces(fragments, fragmentsDrawn, effect, age, reducedMotion, xray || reducedMotion);
      }
      if (!graphic || !effect.accent || xray) continue;
      if (age < fragmentLifetime && !reducedMotion) {
        dropletsDrawn = drawPieces(droplets, dropletsDrawn, effect.accent, age, reducedMotion, false);
      }
      if (age >= 0.14) marksDrawn = drawMarks(marksDrawn, effect.accent, age, reducedMotion);
    }
    finishDraw(fragments, fragmentsDrawn);
    finishDraw(droplets, dropletsDrawn);
    finishDraw(marks, marksDrawn);
  }

  function update(dt, reducedMotion, xray) {
    clock += dt;
    while (liveEffects.length && clock - liveEffects[0].time >= markLifetime) liveEffects.shift();
    draw(liveEffects, clock, reducedMotion, xray);
  }

  function rolling(dt, speed, braking) {
    if (!AU.ctx) return;
    wheelTravel += speed * dt;
    if (speed > 2.6 && wheelTravel >= 1.32) {
      wheelTravel %= 1.32;
      const gain = clamp(speed / 15, 0, 1);
      AU.burst('bandpass', 2170, 2.2, 0.075 * gain, 0.045);
      AU.tone('triangle', 640 + speed * 37, 385, 0.028 * gain, 0.036);
    }
    brakeTimer -= dt;
    if (braking && speed > 2.8 && (!wasBraking || brakeTimer <= 0)) {
      const gain = clamp(speed / 12, 0.16, 1);
      AU.burst('bandpass', 940 + speed * 43, 1.1, 0.24 * gain, 0.19, 0.73);
      AU.tone('triangle', 280 + speed * 34, 128, 0.045 * gain, 0.13);
      brakeTimer = 0.25;
    }
    wasBraking = braking;
  }

  function reset() {
    liveEffects.length = 0;
    clock = wheelTravel = brakeTimer = lastStrength = 0;
    lastBurst = lastAccent = -Infinity;
    ImpactSound.resetHits();
    wasBraking = false;
    finishDraw(fragments, 0);
    finishDraw(droplets, 0);
    finishDraw(marks, 0);
  }

  function setGraphic(enabled) {
    graphic = Boolean(enabled);
    if (!graphic) {
      finishDraw(droplets, 0);
      finishDraw(marks, 0);
    }
  }

  return { impact, update, rolling, reset, setGraphic, playImpact, replay: draw };
})();
