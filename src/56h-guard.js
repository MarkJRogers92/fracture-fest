// ================= SECURITY GUARD =================
// A grumpy security guard (a rigged Meshy model with idle, run, shout and stomp clips) keeps watch beside the start
// deck on the courses that have one. He glares at the cart while you line up. The moment you launch he blows his
// whistle and shouts, then gives chase: he runs after the cart until the deck runs out, or he gives up, and stamps
// his feet. On the Final Sale Mall he is the mall cop: he follows the cart onto the down-escalator and runs down the
// moving steps after it, and when he gives up the steps carry him on down while he stamps. Purely visual: no collider, no effect on scoring. Not in Safety Trials, where the stage is sanctioned.
import { GLTFLoader as GuardLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

// Unpack a rigged Meshy character embedded in the page: stood on the ground at a person's height, whatever units the
// export used, with an action per clip. Clips not listed in `loops` play once and hold their last frame.
async function loadMeshyRig(id, height, loops) {
  if (!hasModel(id)) return null;
  try {
    const gltf = await loadModel(new GuardLoader(), id);
    const model = gltf.scene;
    model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; Look.rim(o.material, { strength: 0.3 }); } });
    const box = new THREE.Box3().setFromObject(model), size = box.getSize(V3());
    model.scale.setScalar(height / Math.max(0.01, size.y));
    box.setFromObject(model);
    model.position.y -= box.min.y;
    const mixer = new THREE.AnimationMixer(model), actions = {};
    for (const clip of gltf.animations) {
      const a = mixer.clipAction(clip);
      if (!loops.includes(clip.name)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
      actions[clip.name] = a;
    }
    actions.idle?.play();
    return { model, mixer, actions };
  } catch (error) {
    console.warn(`${id} unavailable.`, error);
    return null;
  }
}

const Guard = (() => {
  const HEIGHT = 1.78, RUN_SPEED = 4.6, CHASE_FOR = 2.6;
  // where he stands, from the course's start: [sideways, down the run]
  const SPOTS = { plaza: [2.9, 3.4], 'loading-dock': [2.8, 3.2], garage: [2.5, 3.0], mall: [2.0, 3.0] };
  // courses where the chase carries on downhill: where below the deck he may run, how far to each side, where he pulls
  // up, how long he keeps at it, how far ahead the cart may get, and the speed of the steps under him once he stops
  const DOWNHILL = {
    mall: { on: (x, z) => z >= MALL_RUN_START - 0.4 && z <= MALL_RUN_FLAT, half: MALL_HALF - 0.45, chase: 3.6, reach: 60,
      belt: (x, z) => Mall.belt && Math.abs(x) < MALL_HALF && z > MALL_RUN_START && z < MALL_RUN_FLAT ? Mall.treadSpeed : 0 },
  };
  const root = new THREE.Group();
  root.visible = false; scene.add(root);
  Look.contact.add(root, 0.38, 'guard', { rest: 0 });   // a soft shadow at the feet
  let model = null, mixer = null, actions = {}, loading = null, playing = 'idle', yaw = 0, clock = 0;
  // task: 'post' (on watch), 'shout' (the whistle), 'chase' (after the cart), 'stomp' (gave up), 'glare' (watching)
  let shown = false, task = 'post', taskAt = 0, placedFor = null, chasedRun = null, lastState = null;
  // he only guards courses with a spot for him, and never a Safety trial: nothing downloads anywhere else
  const wanted = () => !!SPOTS[activeCourse.id] && !isSafety();
  const home = V3();
  // The chase happens behind the cart, so for a few seconds a security-camera feed in the corner shows it: a second
  // view of the scene captured on a low-rate security monitor, with scanlines and a REC dot over it.
  const cctv = new THREE.PerspectiveCamera(48, 16 / 10, 0.1, 120), cctvAt = V3(), cctvLook = V3();
  let feedUntil = 0, feedFrom = 0, feedFrame = -1;
  let feedTarget, feedQuad;
  const feedViewport = new THREE.Vector4(), feedScissor = new THREE.Vector4();
  const frame = document.createElement('div');
  frame.id = 'cctv'; frame.setAttribute('aria-hidden', 'true');
  frame.innerHTML = '<b><i></i>REC</b><span>CAM 2 \u00b7 SECURITY</span>';
  document.body.appendChild(frame);

  function load() {
    if (loading) return loading;
    loading = loadMeshyRig('meshy-guard-glb', HEIGHT, ['idle', 'run']).then(rig => {
      if (!rig) return false;
      ({ model, mixer, actions } = rig); root.add(model);
      return true;
    });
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

  function feeding() {
    return clock < feedUntil && root.visible && !Replay.active && settings.quality !== 'performance' && ['rolling', 'ragdoll'].includes(G.state);
  }
  // after the main frame: draw the feed into the frame's box (in CSS pixels, from the bottom left)
  // on a phone the feed shares its corner with the air card and the x-ray tag: it steps aside while you are in the air.
  // On every screen it also steps aside for the x-ray hit, so the skeleton and its break label have the screen alone.
  const narrow = matchMedia('(max-width:620px)'), airPanel = $('air-panel');
  function drawFeed() {
    const aside = (narrow.matches && !airPanel.hidden) || G.xray > 0.05, on = feeding() && !aside;
    frame.classList.toggle('on', on);
    // stepping aside for the air card is instant: a fade would leave the feed's labels showing through the card
    frame.classList.toggle('aside', aside);
    if (!on) { feedFrame = -1; return; }
    const r = frame.getBoundingClientRect(), H = renderer.domElement.clientHeight;
    if (r.width < 40 || renderer.getRenderTarget()) return;
    if (!feedTarget) {
      feedTarget = new THREE.WebGLRenderTarget(320, 200, { type: THREE.HalfFloatType });
      feedQuad = new FullScreenQuad(new THREE.MeshBasicMaterial({
        map: feedTarget.texture, depthTest: false, depthWrite: false,
      }));
    }
    renderer.getViewport(feedViewport);
    renderer.getScissor(feedScissor);
    const scissor = renderer.getScissorTest(), auto = renderer.autoClear;
    const shadows = renderer.shadowMap.autoUpdate, shadowRefresh = renderer.shadowMap.needsUpdate;
    const index = Math.floor((clock - feedFrom) * 15 + 1e-6);
    try {
      if (feedFrame !== index) {
        // The main view already updated the shadow maps. Reuse them for the inset.
        renderer.shadowMap.autoUpdate = renderer.shadowMap.needsUpdate = false;
        renderer.setRenderTarget(feedTarget);
        renderer.autoClear = true;
        renderer.render(scene, cctv);
        renderer.setRenderTarget(null);
        feedFrame = index;
      }
      const x = r.left, y = H - r.bottom;
      renderer.autoClear = false;
      renderer.setScissorTest(true);
      renderer.setScissor(x, y, r.width, r.height);
      renderer.setViewport(x, y, r.width, r.height);
      feedQuad.render(renderer);
    } finally {
      if (renderer.getRenderTarget()) renderer.setRenderTarget(null);
      renderer.autoClear = auto;
      renderer.shadowMap.autoUpdate = shadows;
      renderer.shadowMap.needsUpdate = shadowRefresh;
      renderer.setViewport(feedViewport);
      renderer.setScissor(feedScissor);
      renderer.setScissorTest(scissor);
    }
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
    if (!loading && wanted()) load();
    if (!model) return;
    // a model that arrives mid-run waits for the next title or aim, so it never pops into a crash
    if (!shown) { if (G.state === 'title' || G.state === 'aim') shown = true; else { root.visible = false; lastState = G.state; feedUntil = 0; return; } }
    const here = SPOTS[activeCourse.id] && !isSafety();
    if (!here) { root.visible = false; placedFor = null; lastState = G.state; feedUntil = 0; return; }
    if (placedFor !== activeCourse) { placedFor = activeCourse; post(); }
    const state = G.state, cart = cartBody.translation();
    // back on watch for every new attempt
    if ((state === 'title' || state === 'aim') && task !== 'post') { post(); feedUntil = 0; }
    if (task === 'post') {
      if (state === 'title' || state === 'aim') face(cart.x, cart.z, dt, 3);
      // the cart is away: whistle, shout, and go after it
      if (state === 'rolling' && lastState === 'aim' && chasedRun !== RUN) {
        chasedRun = RUN; task = 'shout'; taskAt = clock; fade('shout'); whistle();
        feedFrom = clock; feedUntil = clock + 3.6; feedFrame = -1;
        spawnText(V3(root.position.x, root.position.y + 2.2, root.position.z), 'HEY!', 'no carts!', '#ffd166', true);
      }
    } else if (task === 'shout') {
      face(cart.x, cart.z, dt, 6);
      if (clock - taskAt > Math.min(1.1, length('shout') * 0.6)) { task = 'chase'; taskAt = clock; fade('run'); }
    } else if (task === 'chase') {
      // run toward the cart along the deck, and pull up at its edge (or, downhill, keep to the run and stop at its foot)
      const hill = DOWNHILL[activeCourse.id];
      const dx = cart.x - root.position.x, dz = cart.z - root.position.z, d = Math.hypot(dx, dz) || 1;
      const step = RUN_SPEED * dt, nz = root.position.z + dz / d * step;
      let nx = root.position.x + dx / d * step;
      const downhill = hill && hill.on(nx, nz);
      if (downhill) nx = clamp(nx, -hill.half, hill.half);
      const ground = groundAt(nx, nz), edge = ground < home.y - 0.1 && !downhill;   // even the first stair down
      const foot = hill && !downhill && root.position.y < home.y - 0.1;            // run out of steps
      if (!edge && !foot) { root.position.set(nx, ground, nz); face(cart.x, cart.z, dt, 8); }
      if (edge || foot || clock - taskAt > (hill?.chase ?? CHASE_FOR) || d > (hill?.reach ?? 16)) { task = 'stomp'; taskAt = clock; fade('stomp'); }
    } else {
      if (task === 'stomp') { if (clock - taskAt > length('stomp')) { task = 'glare'; fade('idle'); } }
      else { const p = state === 'ragdoll' || state === 'settle' || state === 'report' ? RB.pelvis.translation() : cart; face(p.x, p.z, dt, 3); }
      // stood on moving steps: they carry him on down
      const belt = DOWNHILL[activeCourse.id]?.belt(root.position.x, root.position.z) ?? 0;
      if (belt) { root.position.z += belt * dt; root.position.y = groundAt(root.position.x, root.position.z); }
    }
    lastState = state;
    root.visible = !Replay.active;
    // the feed follows him from in front, a little above, so you see his face as he runs at the camera
    if (feeding()) {
      const p = root.position, side = Math.sign(p.x - activeCourse.start.x) || 1;
      cctvAt.set(p.x - side * 0.7, p.y + 2.1, p.z + 3.5); cctvLook.set(p.x, p.y + 0.95, p.z);
      if (clock - feedFrom < dt * 1.5) cctv.position.copy(cctvAt); else cctv.position.lerp(cctvAt, Math.min(1, dt * 5));
      cctv.lookAt(cctvLook);
    }
    mixer.update(dt * (G.timeScale ?? 1));
    ghostIfBlocking(root, HEIGHT, dt);
  }

  return { load, update, wanted, drawFeed, get feeding() { return feeding(); }, get loaded() { return !!model; }, get task() { return task; }, get playing() { return playing; }, get visible() { return root.visible; }, root };
})();
