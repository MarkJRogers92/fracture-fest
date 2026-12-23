// ================= MEDIC =================
// A paramedic (a rigged Meshy model, packed with six clips) waits at the far corner of the crash mat in Safety Trials.
// She idles while you line up, turns to watch the landing, and reacts to it: a two-handed cheer for a bullseye,
// a thumbs up on the mat, a shrug for a miss. Once the rider comes to rest, in any mode, she jogs over (from her post,
// or into view from the camera's side), bends down to check on them, and gives a thumbs up if they came through
// unhurt. Purely visual: no collider, no effect on scoring.
import { GLTFLoader as MedicLoader } from 'three/addons/loaders/GLTFLoader.js';

const Medic = (() => {
  const HEIGHT = 1.74, REACT = { bull: 'cheer', mat: 'thumbs', miss: 'shrug' };
  const root = new THREE.Group();
  root.visible = false; scene.add(root);
  Look.contact.add(root, 0.38, 'medic', { rest: 0 });   // a soft shadow at the feet
  let model = null, mixer = null, actions = {}, loading = null, placedFor = null, playing = 'idle', yaw = 0, wantYaw = 0, backAt = 0;
  // task: 'post' (by the mat, or away), 'run' (to the rider), 'tend' (checking on them). clock: her own, as the sim
  // clock can stand still on the report
  let shown = false, task = 'post', clock = 0, tendUntil = 0, ranFor = null, ranAt = 0;
  const RUN_SPEED = 4.3, STOP = 0.85;

  // After a knockout she brings a gurney: she pushes it in, parks it beside the rider, checks on them, lays them on it
  // (once the report is up and the physics has stopped) and wheels them away. The bodies are posed directly, lying on
  // their back on the mattress, so nothing here touches the simulation.
  const gurney = new THREE.Group(), TOP = 0.86, LIE = Object.fromEntries(ORDER.map(k => [k, new THREE.Quaternion()]));
  {
    const chrome = new THREE.MeshStandardMaterial({ color: 0xc9ced6, metalness: 0.75, roughness: 0.32 });
    const pad = new THREE.MeshStandardMaterial({ color: 0x2f6fb5, roughness: 0.6 }), sheet = new THREE.MeshStandardMaterial({ color: 0xf2f4f7, roughness: 0.8 });
    const rubber = new THREE.MeshStandardMaterial({ color: 0x1d1f24, roughness: 0.9 });
    const bars = [], wheels = [];
    for (const sx of [-0.27, 0.27]) {
      bars.push(new THREE.CylinderGeometry(0.018, 0.018, 1.9, 6).rotateX(Math.PI / 2).translate(sx, TOP - 0.13, 0));
      bars.push(new THREE.CylinderGeometry(0.016, 0.016, 1.7, 6).rotateX(Math.PI / 2).translate(sx, 0.2, 0));
      for (const sz of [-0.8, 0.8]) {
        bars.push(new THREE.CylinderGeometry(0.02, 0.02, TOP - 0.25, 6).translate(sx, (TOP + 0.03) / 2 - 0.04, sz));
        wheels.push(new THREE.CylinderGeometry(0.07, 0.07, 0.04, 10).rotateZ(Math.PI / 2).translate(sx, 0.07, sz));
      }
    }
    bars.push(new THREE.CylinderGeometry(0.016, 0.016, 0.62, 6).rotateZ(Math.PI / 2).translate(0, TOP + 0.12, -1.02));   // push bar
    for (const sx of [-0.27, 0.27]) bars.push(new THREE.CylinderGeometry(0.014, 0.014, 0.3, 6).rotateX(0.5).translate(sx, TOP + 0.0, -0.98));
    const add = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = true; gurney.add(o); };
    add(mergeGeometries(bars), chrome); add(mergeGeometries(wheels), rubber);
    add(new THREE.BoxGeometry(0.6, 0.1, 1.92).translate(0, TOP - 0.05, 0), pad);
    add(new THREE.BoxGeometry(0.62, 0.02, 1.5).translate(0, TOP + 0.005, 0.2), sheet);
    add(new THREE.BoxGeometry(0.44, 0.08, 0.26).translate(0, TOP + 0.04, -0.76), sheet);   // pillow
    gurney.visible = false; scene.add(gurney);
  }
  let carry = false, parked = false, wheelFrom = 0, liftFrom = null, wheelYaw = 0;
  const cameFrom = V3();
  const lieQ = new THREE.Quaternion(), lieP = V3(), yawQ = new THREE.Quaternion(), flatQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  // the rider's pose lying on the gurney, head on the pillow (at the push-bar end)
  function lyingPose() {
    yawQ.setFromAxisAngle(V3(0, 1, 0), gurney.rotation.y); lieQ.copy(yawQ).multiply(flatQ);
    lieP.set(0, TOP + 0.12, 0.12).applyQuaternion(yawQ).add(gurney.position);
    return solvePose(lieP, lieQ, LIE);
  }
  function placeRider(k01) {
    const fk = lyingPose();
    for (const k of ORDER) {
      const b = RB[k], o = fk[k], a = liftFrom[k];
      const p = k01 >= 1 ? o.p : a.p.clone().lerp(o.p, k01).setY(a.p.y + (o.p.y - a.p.y) * k01 + Math.sin(k01 * Math.PI) * 0.25);
      const q = k01 >= 1 ? o.q : a.q.clone().slerp(o.q, k01);
      b.setTranslation({ x: p.x, y: p.y, z: p.z }, false); b.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, false);
    }
    syncBodies();
  }
  function gurneyAhead() {
    const f = V3(Math.sin(yaw), 0, Math.cos(yaw));
    gurney.position.copy(root.position).addScaledVector(f, 1.25); gurney.position.y = groundAt(gurney.position.x, gurney.position.z);
    gurney.rotation.y = yaw;
  }

  // she stands by a Safety crash mat, and runs to the rider after any crash: the title screen alone never downloads her
  const wanted = () => isSafety() && !!SafetyMat.current || G.state !== 'title';
  function load() {
    if (loading) return loading;
    loading = (async () => {
      if (!hasModel('meshy-medic-glb')) return false;
      try {
        const gltf = await loadModel(new MedicLoader(), 'meshy-medic-glb');
        model = gltf.scene;
        model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; Look.rim(o.material, { strength: 0.3 }); } });
        // stand her on the ground at a person's height, whatever units the export used
        const box = new THREE.Box3().setFromObject(model), size = box.getSize(V3());
        model.scale.setScalar(HEIGHT / Math.max(0.01, size.y));
        box.setFromObject(model);
        model.position.y -= box.min.y;
        root.add(model);
        mixer = new THREE.AnimationMixer(model);
        for (const clip of gltf.animations) {
          const a = mixer.clipAction(clip);
          if (clip.name !== 'idle' && clip.name !== 'run') { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
          actions[clip.name] = a;
        }
        actions.idle?.play();
        return true;
      } catch (error) {
        console.warn('Medic unavailable.', error);
        model = null;
        return false;
      }
    })();
    return loading;
  }

  function fade(name) {
    const next = actions[name];
    if (!next || name === playing) return;
    const prev = actions[playing];
    next.reset().setEffectiveWeight(1).play();
    prev?.crossFadeTo(next, 0.25, false);
    playing = name;
  }

  // the far corner of the mat, on the side nearer the middle of the stage, facing back up the run. On the plaza
  // the stairs are split by the centre rail, so she watches from the other half, level with the mat.
  // In the mall she stands on the floor outside the fountain rim, beside the mat.
  const SPOTS = { plaza: mat => [0.62, mat.z + 0.3], mall: mat => [Math.sign(mat.x || 1) * (MALL_FOUNTAIN.r + 0.75), mat.z + 0.6] };
  function place(mat) {
    const side = mat.x > 0.05 ? -1 : 1;
    const [x, z] = SPOTS[mat.course]?.(mat) ?? [mat.x + side * (SafetyMat.W / 2 + 0.5), mat.z + SafetyMat.L / 2 - 0.2];
    root.position.set(x, groundAt(x, z), z);
    yaw = wantYaw = Math.atan2(mat.x - x, mat.z - 0.8 - z);
    root.rotation.y = yaw;
    fade('idle');
  }

  function react(grade) {
    const name = REACT[grade];
    if (!name || !model || !root.visible) return;
    fade(name);
    backAt = clock + (actions[name].getClip().duration || 2) + 0.6;
  }

  // where she runs in from when she has no post nearby: a few metres off to the side the camera looks from, on
  // ground at about the rider's level (closer in if the ground there is a drop or a wall top)
  function spawnNear(p) {
    let vx = camera.position.x - p.x, vz = camera.position.z - p.z;
    const d = Math.hypot(vx, vz) || 1; vx /= d; vz /= d;
    const side = p.x > 0 ? -1 : 1, gy = groundAt(p.x, p.z);
    for (const r of [6.5, 4.5, 3]) {
      const x = p.x + (-vz * side * 0.8 + vx * 0.6) * r, z = p.z + (vx * side * 0.8 + vz * 0.6) * r;
      if (Math.abs(groundAt(x, z) - gy) < 1.2) return [x, z];
    }
    return [p.x - vz * side * 2.5, p.z + vx * side * 2.5];
  }
  function face(x, z, dt, rate = 6) {
    wantYaw = Math.atan2(x - root.position.x, z - root.position.z);
    let d = wantYaw - yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
    yaw += d * Math.min(1, dt * rate); root.rotation.y = yaw;
  }

  function update(dt) {
    clock += dt;
    if (!loading && wanted()) load();
    if (!model) return;
    // a model that arrives mid-run never appears at her post by the mat until the next title or aim (her run in after a crash is fine)
    if (!shown && (G.state === 'title' || G.state === 'aim')) shown = true;
    const mat = isSafety() ? SafetyMat.current : null;
    const after = G.state === 'settle' || G.state === 'report';
    // a new run (or the menus) sends her back to her post by the mat, or away if this stage has none
    if (!after && task !== 'post') { task = 'post'; placedFor = null; ranFor = null; fade('idle'); }
    if (!after && (carry || gurney.visible)) { carry = false; parked = false; gurney.visible = false; if (actions.run) actions.run.timeScale = 1; }
    if (task === 'post') {
      if (!mat || !shown) root.visible = false;
      else {
        if (placedFor !== mat) { placedFor = mat; place(mat); }
        root.visible = true;
        // she watches the rider once they're off the deck, and settles back to idle after a reaction
        if (G.state === 'ragdoll' || G.state === 'rolling') { const p = RB.pelvis.translation(); face(p.x, p.z, dt, 5); }
        if (G.state === 'title' || G.state === 'aim') { if (playing !== 'idle') fade('idle'); }
      }
      if (playing !== 'idle' && clock > backAt) fade('idle');
      // the rider has come to rest: once any reaction has played out, go and check on them
      if (after && RUN && RUN.outfield !== 'Man Overboard' && ranFor !== RUN && clock > backAt - 0.6 && RB.chest.translation().y > -3) {
        ranFor = RUN;
        const p = RB.pelvis.translation();
        if (!root.visible || Math.hypot(p.x - root.position.x, p.z - root.position.z) > 14) {
          const [x, z] = spawnNear(p);
          root.position.set(x, groundAt(x, z), z);
          yaw = Math.atan2(p.x - x, p.z - z); root.rotation.y = yaw;
        }
        root.visible = true; task = 'run'; ranAt = clock; fade('run');
        carry = currentFace === 'ko'; parked = false; liftFrom = null; cameFrom.copy(root.position);
        if (carry) { gurney.visible = true; gurneyAhead(); }
      }
    } else {
      const p = RB.pelvis.translation(), dist = Math.hypot(p.x - root.position.x, p.z - root.position.z);
      if (task === 'run') {
        // stop beside the rider, side-on to the camera, so she never stands between the camera and them
        let vx = camera.position.x - p.x, vz = camera.position.z - p.z; const vd = Math.hypot(vx, vz) || 1; vx /= vd; vz /= vd;
        const side = (-vz * (root.position.x - p.x) + vx * (root.position.z - p.z)) >= 0 ? 1 : -1;
        const tx = p.x - vz * side * STOP + vx * 0.2, tz = p.z + vx * side * STOP + vz * 0.2;
        const dx = tx - root.position.x, dz = tz - root.position.z, left = Math.hypot(dx, dz);
        const step = Math.min(RUN_SPEED * dt, left);
        root.position.x += dx / (left || 1) * step; root.position.z += dz / (left || 1) * step;
        root.position.y = groundAt(root.position.x, root.position.z);
        if (left > 0.4) face(tx, tz, dt, 8); else face(p.x, p.z, dt, 8);
        if (carry && !parked) { gurneyAhead(); if (left < 1.6) parked = true; }
        if (left < 0.05) { task = 'tend'; fade('inspect'); tendUntil = clock + (actions.inspect?.getClip().duration ?? 3); }
      } else if (task === 'lift') {
        // she steps to the push bar while the rider is lifted on
        const k01 = Math.min(1, 1 - (tendUntil - clock) / 1.0);
        let turn = wheelYaw - gurney.rotation.y; turn = Math.atan2(Math.sin(turn), Math.cos(turn));
        gurney.rotation.y += turn * Math.min(1, dt * 7);   // swing the gurney round to face the way out
        const back = V3(-Math.sin(gurney.rotation.y), 0, -Math.cos(gurney.rotation.y));
        const bx = gurney.position.x + back.x * 1.35, bz = gurney.position.z + back.z * 1.35;
        root.position.x += (bx - root.position.x) * Math.min(1, dt * 6); root.position.z += (bz - root.position.z) * Math.min(1, dt * 6);
        root.position.y = groundAt(root.position.x, root.position.z);
        face(gurney.position.x, gurney.position.z, dt, 8);
        placeRider(k01);
        if (k01 >= 1) { task = 'wheel'; wheelFrom = clock; fade('run'); if (actions.run) actions.run.timeScale = 0.5; }
      } else if (task === 'wheel') {
        // and wheels them away, slowly, until they are well out of the shot
        const f = V3(Math.sin(gurney.rotation.y), 0, Math.cos(gurney.rotation.y)), step = 1.6 * dt;
        const nx = gurney.position.x + f.x * step, nz = gurney.position.z + f.z * step, ny = groundAt(nx, nz);
        if (clock - wheelFrom < 5 && Math.abs(ny - gurney.position.y) < 0.25) {
          gurney.position.set(nx, ny, nz);
          root.position.set(nx - f.x * 1.35, groundAt(nx - f.x * 1.35, nz - f.z * 1.35), nz - f.z * 1.35);
          yaw = gurney.rotation.y; root.rotation.y = yaw;
          placeRider(1);
        } else if (playing !== 'idle') { fade('idle'); if (actions.run) actions.run.timeScale = 1; task = 'gone'; }
      } else if (task === 'gone') {
        // parked out of the way with the patient aboard
      } else {
        face(p.x, p.z, dt, 4);
        if (dist > STOP + 1.4) { task = 'run'; fade('run'); }   // the rider dragged themselves off: follow
        else if (carry && playing === 'inspect' && clock > tendUntil) {
          // lay them on the gurney once the run is over and the physics has stopped
          if (G.state === 'report' && !Replay.active) {
            liftFrom = {}; for (const k of ORDER) { const t = RB[k].translation(), r = RB[k].rotation(); liftFrom[k] = { p: V3(t.x, t.y, t.z), q: new THREE.Quaternion(r.x, r.y, r.z, r.w) }; }
            // she'll wheel them back the way she came, a path she knows is clear
            wheelYaw = Math.atan2(cameFrom.x - gurney.position.x, cameFrom.z - gurney.position.z);
            task = 'lift'; tendUntil = clock + 1.0; fade('idle');
          }
        } else if (playing === 'inspect' && clock > tendUntil) {
          if (!RUN?.injuries.length) { fade('thumbs'); backAt = clock + (actions.thumbs?.getClip().duration ?? 2) + 0.4; }
          else fade('idle');
        } else if (playing === 'thumbs' && clock > backAt) fade('idle');
      }
    }
    // the replay rewinds the crash: she isn't part of it
    if (Replay.active) root.visible = false;
    else if (task !== 'post') root.visible = true;
    gurney.visible = carry && !Replay.active;
    mixer.update(dt * (task === 'post' ? (G.timeScale ?? 1) : 1));
    ghostIfBlocking(root, HEIGHT, dt);
  }

  return { load, update, wanted, react, get loaded() { return !!model; }, get playing() { return playing; }, get task() { return task; },
    // still on her way, or checking on the rider (never longer than 8 s), so the report keeps drawing her
    get busy() { return !!model && task !== 'post' && task !== 'gone' && clock - ranAt < (carry ? 16 : 8) && (task === 'run' || task === 'lift' || task === 'wheel' || carry || playing !== 'idle'); }, get carrying() { return carry; }, gurney, get visible() { return root.visible; }, root };
})();
