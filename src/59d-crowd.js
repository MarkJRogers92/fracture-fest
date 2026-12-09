// ================= SPECTATORS =================
// A crowd lines every course and reacts with the crowd sounds: arms up and bouncing for a cheer, hands to
// heads and a lean back for an "ooh". Spectators are visual only (no colliders). They place themselves the
// first time a course is shown: rays dropped beside the run keep flat, open ground at roughly course height,
// with nothing overhead, and never inside the play lane.
const Crowd = (() => {
  const ray = new THREE.Raycaster(), down = V3(0, -1, 0), upDir = V3(0, 1, 0), from = V3(), normal = V3();
  const SHIRTS = [0xe94b3c, 0x2f7bd8, 0xf2c230, 0x36a86b, 0xf27ec2, 0xffffff, 0x8f5bd6, 0xff8b2b, 0x22b5c9, 0x2d2f36];
  const SKIN = [0xf1c7a5, 0xd9a07a, 0xa86f4c, 0x6d4430, 0xf5d6be];
  const PANTS = [0x2b3a55, 0x33302d, 0x5c5045, 0x1f2a3a, 0x6b6f78];
  const geo = {
    legs: new THREE.BoxGeometry(0.3, 0.8, 0.18).translate(0, 0.4, 0),
    torso: new THREE.CapsuleGeometry(0.19, 0.34, 3, 8).translate(0, 1.13, 0),
    head: new THREE.SphereGeometry(0.135, 10, 8).translate(0, 1.6, 0),
    arm: new THREE.CapsuleGeometry(0.05, 0.46, 3, 6).translate(0, -0.26, 0),   // pivots at the shoulder
  };
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.75, metalness: 0 });
  let current = null, mood = 'idle', moodT = 0, moodDelay = 0, moodId = 0;
  const m4 = new THREE.Matrix4(), base = new THREE.Matrix4(), part = new THREE.Matrix4(), qv = new THREE.Quaternion(), e = new THREE.Euler(), one = V3(1, 1, 1), p3 = V3();

  function place(group) {
    const course = activeCourse, out = [];
    const gap = course.crowdGap ?? Math.max(7.2, (course.huckWidth ?? 4) / 2 + 5.2);
    const z0 = course.lip - 3, z1 = course.lip + (course.crowdReach ?? 26);
    const meshes = []; group.traverse(o => { if (o.isMesh && o.visible) meshes.push(o); });
    const cap = settings.quality === 'performance' ? 40 : 72;
    for (let z = z0; z <= z1 && out.length < cap; z += 1.15) {
      for (const sideSign of [-1, 1]) for (let row = 0; row < 3; row++) {
        if (Math.random() > 0.62) continue;
        const x = sideSign * (gap + row * 0.95 + rand(-0.2, 0.2)), zz = z + rand(-0.35, 0.35);
        const ref = groundAt(0, zz);
        from.set(x, ref + 14, zz); ray.set(from, down); ray.far = 30;
        const hit = ray.intersectObjects(meshes, false)[0];
        if (!hit || !hit.face) continue;
        normal.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
        if (normal.y < 0.93 || Math.abs(hit.point.y - ref) > 4.5) continue;
        // only big surfaces (ground, decks, banks): never a car roof, a bench or a crate
        const sphere = hit.object.geometry.boundingSphere || (hit.object.geometry.computeBoundingSphere(), hit.object.geometry.boundingSphere);
        if (!hit.object.isInstancedMesh && sphere.radius * hit.object.matrixWorld.getMaxScaleOnAxis() < 3.5) continue;
        if ((course.crowdAvoid ?? []).some(b => x > b.x0 && x < b.x1 && zz > b.z0 && zz < b.z1)) continue;
        from.copy(hit.point).addScaledVector(upDir, 0.15); ray.set(from, upDir); ray.far = 2.4;
        if (ray.intersectObjects(meshes, false).length) continue;   // under an awning, a deck or a tunnel roof
        if (out.some(s => Math.hypot(s.x - x, s.z - zz) < 0.62)) continue;
        out.push({ x, y: hit.point.y, z: zz, row, phase: rand(0, 6.28), excite: 0, delay: 0, yaw: Math.atan2(-x, 0), scale: rand(0.9, 1.08), dx: 0, dz: 0 });
      }
    }
    const n = out.length;
    if (!n) return { people: out, meshes: [] };
    const mk = (g, count) => { const im = new THREE.InstancedMesh(g, mat, count); im.castShadow = true; im.frustumCulled = false; group.add(im); return im; };
    const legs = mk(geo.legs, n), torso = mk(geo.torso, n), head = mk(geo.head, n), arms = mk(geo.arm, n * 2);
    const c = new THREE.Color();
    out.forEach((s, i) => {
      legs.setColorAt(i, c.setHex(pick(PANTS))); torso.setColorAt(i, c.setHex(pick(SHIRTS)));
      const skin = pick(SKIN); head.setColorAt(i, c.setHex(skin));
      arms.setColorAt(i * 2, c.setHex(skin)); arms.setColorAt(i * 2 + 1, c.setHex(skin));
    });
    for (const im of [legs, torso, head, arms]) im.instanceColor.needsUpdate = true;
    return { people: out, legs, torso, head, arms };
  }

  // The front-row spots nearest where riders come down get a Meshy fan in place of the block figure,
  // spaced out along the run so every course shows a few
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  function addFans(crowd, group) {
    const course = activeCourse, focus = course.lip + (course.fanFocus ?? 7);
    const cap = settings.quality === 'performance' ? 5 : 10, picked = [];
    const front = crowd.people.filter(s => s.row === 0).sort((a, b) => Math.abs(a.z - focus) - Math.abs(b.z - focus));
    for (const s of front) {
      if (picked.length >= cap) break;
      if (picked.some(o => Math.hypot(o.x - s.x, o.z - s.z) < 2.2)) continue;
      picked.push(s);
    }
    picked.forEach((s, n) => { s.fan = Fans.make(n); group.add(s.fan.root); s.fan.root.scale.setScalar(s.scale * 0.97); });
    return picked.length;
  }

  // mood: 'cheer' or 'ooh', spreading out from the rider over a fraction of a second
  function react(kind, delay = 0) {
    if (!current?.people.length) return;
    mood = kind; moodT = 0; moodDelay = delay; moodId++;
    const t = RB.chest.translation();
    for (const s of current.people) { s.delay = delay + Math.hypot(s.x - t.x, s.z - t.z) * 0.018 + rand(0, 0.15); s.excite = 0; }
  }

  function update(dt) {
    if (!courseGroup) return;
    if (courseGroup.userData.crowd === undefined) courseGroup.userData.crowd = place(courseGroup);
    current = courseGroup.userData.crowd;
    if (current.fans === undefined && Fans.ready && current.people.length) current.fans = addFans(current, courseGroup);
    if (!current.people.length || Replay.active && !Replay.playing) return;
    moodT += dt;
    const time = performance.now() / 1000, still = settings.motion;
    const rowdy = RUN && !isSafety() ? RUN.hype : 0;
    const look = G.state === 'ragdoll' || G.state === 'settle' ? RB.chest.translation() : cartBody.translation();
    current.people.forEach((s, i) => {
      const active = mood !== 'idle' && moodT > s.delay;
      s.excite = damp(s.excite, active && moodT < s.delay + 2.6 ? 1 : 0, active ? 9 : 2, dt);
      if (moodT > 4) mood = 'idle';
      // turn toward the action
      const want = Math.atan2(look.x - s.x, look.z - s.z);
      let d = want - s.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); s.yaw += d * Math.min(1, dt * 2.5);
      // as hype builds, a growing share of the crowd keeps on bouncing between reactions
      const fan = (i * 0.618) % 1 < rowdy * 0.85 ? 0.32 + rowdy * 0.25 : 0;
      const ooh = mood === 'ooh' ? s.excite : 0, cheer = Math.max(mood === 'cheer' ? s.excite : 0, fan * (1 - ooh));
      const hop = still ? 0 : cheer * Math.max(0, Math.sin(time * 9 + s.phase)) * (0.22 + rowdy * 0.1);
      const bob = still ? 0 : Math.sin(time * 1.6 + s.phase) * 0.012;
      // dive out of the way of an incoming rider, then drift back to the spot
      const rx = s.x + s.dx - look.x, rz = s.z + s.dz - look.z, near = Math.hypot(rx, rz);
      if (near < 2.4 && G.state === 'ragdoll') { const push = (2.4 - near) * dt * 9 / Math.max(near, 0.3); s.dx += rx * push; s.dz += rz * push; }
      else { s.dx = damp(s.dx, 0, 0.8, dt); s.dz = damp(s.dz, 0, 0.8, dt); }
      const dodge = Math.min(1, Math.hypot(s.dx, s.dz));
      if (s.fan) {
        // a Meshy fan: the block figure is hidden and the fan plays the mood's clip once, then goes back to idle
        const f = s.fan, now = (f.clock = (f.clock || 0) + dt);   // its own clock: the sim clock stands still on the title screen
        f.root.position.set(s.x + s.dx, s.y + (still ? 0 : dodge * 0.12), s.z + s.dz);
        f.root.rotation.y = s.yaw;
        if (!still && active && f.mood !== moodId && moodT < s.delay + 1.2) { f.mood = moodId; Fans.play(f, mood === 'ooh' ? 'ooh' : 'cheer', now); }
        else if (!still && f.playing === 'idle' && fan > 0 && Math.random() < dt * 0.3) Fans.play(f, 'cheer', now);
        else if (f.playing !== 'idle' && now > f.backAt) Fans.play(f, 'idle', now);
        f.mixer.update(dt * (G.timeScale ?? 1));
        current.legs.setMatrixAt(i, ZERO); current.torso.setMatrixAt(i, ZERO); current.head.setMatrixAt(i, ZERO);
        current.arms.setMatrixAt(i * 2, ZERO); current.arms.setMatrixAt(i * 2 + 1, ZERO);
        return;
      }
      base.compose(p3.set(s.x + s.dx, s.y + hop + bob + (still ? 0 : dodge * 0.12), s.z + s.dz), qv.setFromEuler(e.set(0, s.yaw, 0)), one.set(s.scale, s.scale, s.scale));
      current.legs.setMatrixAt(i, base);
      // an "ooh" leans the body back from the crash
      part.makeRotationX(-0.28 * ooh); m4.multiplyMatrices(base, part);
      current.torso.setMatrixAt(i, m4); current.head.setMatrixAt(i, m4);
      for (const side of [-1, 1]) {
        // idle: arms down and swinging a little; cheer: straight up and pumping; ooh: hands to the head
        const swing = still ? 0 : Math.sin(time * 1.3 + s.phase + side) * 0.06;
        const raise = cheer * (2.75 + (still ? 0 : Math.sin(time * 9 + s.phase) * 0.25)) + ooh * 2.45;
        const splay = side * (0.12 + cheer * 0.18 + ooh * 0.55);
        part.compose(p3.set(side * 0.24, 1.36, 0), qv.setFromEuler(e.set(raise * -1 + swing, 0, splay * (1 - ooh * 0.3) + side * ooh * 0.35)), one.set(1, 1 - ooh * 0.35, 1));
        m4.multiplyMatrices(base, _m4b.makeRotationX(-0.28 * ooh)).multiply(part);
        current.arms.setMatrixAt(i * 2 + (side > 0 ? 1 : 0), m4);
      }
    });
    for (const k of ['legs', 'torso', 'head', 'arms']) current[k].instanceMatrix.needsUpdate = true;
  }
  const _m4b = new THREE.Matrix4();
  // Crowd Hype (Arcade): tricks, big breaks and knockouts fill it; it pays out on the ER report
  function hype(amount) {
    if (!RUN || isSafety() || amount <= 0) return;
    const before = RUN.hype;
    RUN.hype = Math.min(1, RUN.hype + amount);
    G.hypeFlash = 0.5;
    if (before < 1 && RUN.hype >= 1) { HUD.pop('CROWD GOES WILD', 'Hype maxed'); SFX.cheer(0.9, 0.1); }
  }
  return { update, react, hype, get fans() { return current?.people.filter(s => s.fan).map(s => s.fan) ?? []; } };
})();
