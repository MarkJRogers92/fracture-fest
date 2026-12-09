// ================= SECURITY GUARD =================
// A grumpy security guard (a rigged Meshy model with idle, run, shout and stomp clips) keeps watch beside the start
// deck on the courses that have one. He glares at the cart while you line up. The moment you launch he blows his
// whistle and shouts, then gives chase: he runs after the cart until the deck runs out, or he gives up, and stamps
// his feet. Purely visual: no collider, no effect on scoring. Not in Safety Trials, where the stage is sanctioned.
import { GLTFLoader as GuardLoader } from 'three/addons/loaders/GLTFLoader.js';

const Guard = (() => {
  const HEIGHT = 1.78, RUN_SPEED = 4.6, CHASE_FOR = 2.6;
  // where he stands, from the course's start: [sideways, down the run]
  const SPOTS = { plaza: [2.9, 3.4], 'loading-dock': [2.8, 3.2], garage: [2.5, 3.0] };
  const root = new THREE.Group();
  root.visible = false; scene.add(root);
  let model = null, mixer = null, actions = {}, loading = null, playing = 'idle', yaw = 0, clock = 0;
  // task: 'post' (on watch), 'shout' (the whistle), 'chase' (after the cart), 'stomp' (gave up), 'glare' (watching)
  let task = 'post', taskAt = 0, placedFor = null, chasedRun = null, lastState = null;
  const home = V3();

  function load() {
    if (loading) return loading;
    loading = (async () => {
      const encoded = document.getElementById('meshy-guard-glb')?.textContent.trim();
      if (!encoded) return false;
      try {
        const bytes = Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
        const gltf = await new GuardLoader().parseAsync(bytes.buffer, '');
        model = gltf.scene;
        model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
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
        console.warn('Guard unavailable.', error);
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
    prev?.crossFadeTo(next, 0.2, false);
    playing = name;
  }
  const length = name => actions[name]?.getClip().duration ?? 1.5;
  function face(x, z, dt, rate = 6) {
    const want = Math.atan2(x - root.position.x, z - root.position.z);
    let d = want - yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
    yaw += d * Math.min(1, dt * rate); root.rotation.y = yaw;
  }

  // a pea whistle: two blasts of a fast warble around 3 kHz
  function whistle() {
    if (!AU.ctx || settings.volume === 0) return;
    for (const [start, len] of [[0, 0.28], [0.4, 0.55]])
      for (let t = 0; t < len; t += 0.034) AU.tone('sine', (t / 0.034) % 2 < 1 ? 2950 : 3350, 3150, 0.045, 0.05, start + t);
  }

  function post() {
    const spot = SPOTS[activeCourse.id], s = activeCourse.start;
    home.set(s.x + spot[0], 0, s.z + spot[1]); home.y = groundAt(home.x, home.z);
    root.position.copy(home);
    yaw = Math.atan2(s.x - home.x, s.z - home.z); root.rotation.y = yaw;
    task = 'post'; fade('idle');
  }

  function update(dt) {
    clock += dt;
    if (!loading) load();
    if (!model) return;
    const here = SPOTS[activeCourse.id] && !isSafety();
    if (!here) { root.visible = false; placedFor = null; lastState = G.state; return; }
    if (placedFor !== activeCourse) { placedFor = activeCourse; post(); }
    const state = G.state, cart = cartBody.translation();
    // back on watch for every new attempt
    if ((state === 'title' || state === 'aim') && task !== 'post') post();
    if (task === 'post') {
      if (state === 'title' || state === 'aim') face(cart.x, cart.z, dt, 3);
      // the cart is away: whistle, shout, and go after it
      if (state === 'rolling' && lastState === 'aim' && chasedRun !== RUN) {
        chasedRun = RUN; task = 'shout'; taskAt = clock; fade('shout'); whistle();
        spawnText(V3(root.position.x, root.position.y + 2.2, root.position.z), 'HEY!', 'no carts!', '#ffd166', true);
      }
    } else if (task === 'shout') {
      face(cart.x, cart.z, dt, 6);
      if (clock - taskAt > Math.min(1.1, length('shout') * 0.6)) { task = 'chase'; taskAt = clock; fade('run'); }
    } else if (task === 'chase') {
      // run toward the cart along the deck, and pull up at its edge
      const dx = cart.x - root.position.x, dz = cart.z - root.position.z, d = Math.hypot(dx, dz) || 1;
      const step = RUN_SPEED * dt, nx = root.position.x + dx / d * step, nz = root.position.z + dz / d * step;
      const ground = groundAt(nx, nz), edge = ground < home.y - 0.1;   // even the first stair down
      if (!edge) { root.position.set(nx, ground, nz); face(cart.x, cart.z, dt, 8); }
      if (edge || clock - taskAt > CHASE_FOR || d > 16) { task = 'stomp'; taskAt = clock; fade('stomp'); }
    } else if (task === 'stomp') {
      if (clock - taskAt > length('stomp')) { task = 'glare'; fade('idle'); }
    } else {
      const p = state === 'ragdoll' || state === 'settle' || state === 'report' ? RB.pelvis.translation() : cart;
      face(p.x, p.z, dt, 3);
    }
    lastState = state;
    root.visible = !Replay.active;
    mixer.update(dt * (G.timeScale ?? 1));
  }

  (window.requestIdleCallback || setTimeout)(() => load(), { timeout: 5000 });

  return { load, update, get loaded() { return !!model; }, get task() { return task; }, get playing() { return playing; }, get visible() { return root.visible; }, root };
})();
