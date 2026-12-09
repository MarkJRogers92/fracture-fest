// ================= AIR TRAILS =================
// Short glowing ribbons off the hands and feet while the rider is airborne, so a flip draws its own arc in the
// slow motion. Colour follows what the air controls are doing: gold when guiding, cyan for a flip, violet
// for a roll; Safety Trials uses the mint of its HUD. A trail colour unlocked by Rider Rank replaces all of these.
// Ribbons face the camera and taper to nothing.
const Trails = (() => {
  const N = 30;
  const LIMBS = [['forearmL', -0.175], ['forearmR', -0.175], ['shinL', -0.195], ['shinR', -0.195]];
  const material = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(0xffd45d) }, uOpacity: { value: 0 } },
    vertexShader: 'attribute float a; varying float vA; void main(){ vA = a; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 uColor; uniform float uOpacity; varying float vA; void main(){ gl_FragColor = vec4(uColor * (0.6 + 0.8 * vA), vA * uOpacity); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
  });
  const ribbons = LIMBS.map(([part, reach]) => {
    const pos = new Float32Array(N * 2 * 3), alpha = new Float32Array(N * 2), index = [];
    for (let i = 0; i < N - 1; i++) { const a = i * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('a', new THREE.BufferAttribute(alpha, 1).setUsage(THREE.DynamicDrawUsage));
    geometry.setIndex(index);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 5;
    scene.add(mesh);
    return { part, reach, mesh, pos, alpha, points: [] };
  });
  const tip = V3(), q = new THREE.Quaternion(), dir = V3(), side = V3(), toCam = V3();
  const target = new THREE.Color(), GOLD = new THREE.Color(0xffd45d), FLIP = new THREE.Color(0x7cf0ff), ROLL = new THREE.Color(0xc4a6ff), MINT = new THREE.Color(0x90edc6);
  // Ribbons keep only the last TRAIL_S of flight (sim time), thin, so they show the arc without crossing the
  // frame; Performance quality turns them off.
  const TRAIL_S = 0.25, WIDTH = 0.034;
  let strength = 0;

  function clear() { for (const r of ribbons) { r.points.length = 0; r.mesh.visible = false; } strength = 0; }

  function update(dt) {
    const air = Aerial.read();
    const live = G.state === 'ragdoll' && air.airborne && !Replay.active && !G.xrayOn && currentQuality !== 'performance';
    // fade in with the slow motion, so a normal-speed hop leaves only a faint streak
    strength = damp(strength, live ? clamp(0.35 + (1 - G.timeScale) * 1.6, 0, 1) : 0, live ? 6 : 3, dt);
    if (Replay.active) { clear(); return; }
    const pick = Rank.trail();
    if (pick.rainbow) target.setHSL((G.simT * 0.9) % 1, 1, 0.6);
    else if (pick.colors) target.setHex(pick.colors[Math.floor(G.simT * 6) % 2]);
    else if (pick.color) target.setHex(pick.color);
    else target.copy(isSafety() ? MINT : air.flail && Math.abs(air.lean) > 0.3 ? FLIP : air.flail && Math.abs(air.side) > 0.3 ? ROLL : GOLD);
    material.uniforms.uColor.value.lerp(target, 1 - Math.exp(-(pick.colors ? 30 : 8) * dt));
    material.uniforms.uOpacity.value = strength * 0.85;
    for (const r of ribbons) {
      if (live) {
        const body = RB[r.part], t = body.translation(), rot = body.rotation();
        q.set(rot.x, rot.y, rot.z, rot.w);
        tip.set(0, r.reach, 0).applyQuaternion(q).add(t);
        const last = r.points[0];
        if (!last || last.distanceToSquared(tip) > 0.0009) { const point = tip.clone(); point.t = G.simT; r.points.unshift(point); if (r.points.length > N) r.points.pop(); }
        while (r.points.length > 2 && G.simT - r.points[r.points.length - 1].t > TRAIL_S) r.points.pop();
      } else if (r.points.length) r.points.splice(-Math.max(1, Math.ceil(r.points.length * dt * 6)));
      const n = r.points.length;
      r.mesh.visible = n > 2 && strength > 0.02;
      if (!r.mesh.visible) continue;
      for (let i = 0; i < N; i++) {
        const p = r.points[Math.min(i, n - 1)], next = r.points[Math.min(i + 1, n - 1)], prev = r.points[Math.min(Math.max(i - 1, 0), n - 1)];
        dir.subVectors(prev, next); if (dir.lengthSq() < 1e-8) dir.set(0, 1, 0);
        toCam.subVectors(camera.position, p);
        side.crossVectors(dir, toCam).normalize();
        const life = i < n ? 1 - i / (n - 1) : 0;
        const w = WIDTH * life;
        r.pos.set([p.x + side.x * w, p.y + side.y * w, p.z + side.z * w, p.x - side.x * w, p.y - side.y * w, p.z - side.z * w], i * 6);
        r.alpha[i * 2] = r.alpha[i * 2 + 1] = life * life;
      }
      r.mesh.geometry.attributes.position.needsUpdate = true;
      r.mesh.geometry.attributes.a.needsUpdate = true;
    }
  }
  return { update, clear };
})();
