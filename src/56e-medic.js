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
  let model = null, mixer = null, actions = {}, loading = null, placedFor = null, playing = 'idle', yaw = 0, wantYaw = 0, backAt = 0;
  // task: 'post' (by the mat, or away), 'run' (to the rider), 'tend' (checking on them). clock: her own, as the sim
  // clock can stand still on the report
  let task = 'post', clock = 0, tendUntil = 0, ranFor = null, ranAt = 0;
  const RUN_SPEED = 4.3, STOP = 0.85;

  function load() {
    if (loading) return loading;
    loading = (async () => {
      const encoded = document.getElementById('meshy-medic-glb')?.textContent.trim();
      if (!encoded) return false;
      try {
        const bytes = Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
        const gltf = await new MedicLoader().parseAsync(bytes.buffer, '');
        model = gltf.scene;
        model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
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
  const SPOTS = { plaza: mat => [0.62, mat.z + 0.3] };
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
    if (!loading) load();
    if (!model) return;
    const mat = isSafety() ? SafetyMat.current : null;
    const after = G.state === 'settle' || G.state === 'report';
    // a new run (or the menus) sends her back to her post by the mat, or away if this stage has none
    if (!after && task !== 'post') { task = 'post'; placedFor = null; ranFor = null; fade('idle'); }
    if (task === 'post') {
      if (!mat) root.visible = false;
      else {
        if (placedFor !== mat) { placedFor = mat; place(mat); }
        root.visible = true;
        // she watches the rider once they're off the deck, and settles back to idle after a reaction
        if (G.state === 'ragdoll' || G.state === 'rolling') { const p = RB.pelvis.translation(); face(p.x, p.z, dt, 5); }
        if (G.state === 'title' || G.state === 'aim') { if (playing !== 'idle') fade('idle'); }
      }
      if (playing !== 'idle' && clock > backAt) fade('idle');
      // the rider has come to rest: once any reaction has played out, go and check on them
      if (after && RUN && ranFor !== RUN && clock > backAt - 0.6 && RB.chest.translation().y > -3) {
        ranFor = RUN;
        const p = RB.pelvis.translation();
        if (!root.visible || Math.hypot(p.x - root.position.x, p.z - root.position.z) > 14) {
          const [x, z] = spawnNear(p);
          root.position.set(x, groundAt(x, z), z);
          yaw = Math.atan2(p.x - x, p.z - z); root.rotation.y = yaw;
        }
        root.visible = true; task = 'run'; ranAt = clock; fade('run');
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
        if (left < 0.05) { task = 'tend'; fade('inspect'); tendUntil = clock + (actions.inspect?.getClip().duration ?? 3); }
      } else {
        face(p.x, p.z, dt, 4);
        if (dist > STOP + 1.4) { task = 'run'; fade('run'); }   // the rider dragged themselves off: follow
        else if (playing === 'inspect' && clock > tendUntil) {
          if (!RUN?.injuries.length) { fade('thumbs'); backAt = clock + (actions.thumbs?.getClip().duration ?? 2) + 0.4; }
          else fade('idle');
        } else if (playing === 'thumbs' && clock > backAt) fade('idle');
      }
    }
    // the replay rewinds the crash: she isn't part of it
    if (Replay.active) root.visible = false;
    else if (task !== 'post') root.visible = true;
    mixer.update(dt * (task === 'post' ? (G.timeScale ?? 1) : 1));
  }

  // unpack her once the page has settled, so she is ready before the first Safety trial
  (window.requestIdleCallback || setTimeout)(() => load(), { timeout: 4000 });

  return { load, update, react, get loaded() { return !!model; }, get playing() { return playing; }, get task() { return task; },
    // still on her way, or checking on the rider (never longer than 8 s), so the report keeps drawing her
    get busy() { return !!model && task !== 'post' && clock - ranAt < 8 && (task === 'run' || playing !== 'idle'); }, get visible() { return root.visible; }, root };
})();
