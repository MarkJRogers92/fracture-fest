// ================= CAR WASH ATTENDANT =================
// A lanky attendant in a yellow rain poncho and a red cap (a rigged Meshy model with idle, wave, run and phone clips) works the
// Suds City Car Wash. He stands by the front corner of the foam pit, where the crash camera can see him. He waves you
// in while you line up, and waves you off with a "NEXT!" when you launch. Once the rider comes down, he jogs to the
// edge of the pit and phones his boss. Purely visual: no collider, no effect on scoring. In every mode: it's his
// car wash.
const Attendant = (() => {
  const HEIGHT = 1.8, SPOT = { x: 5.6, z: 7.5 }, JOG = 3.2, WAVE_RATE = 1.6, CALL_SHOWN = 4.5;
  const root = new THREE.Group();
  root.visible = false; scene.add(root);
  Look.contact.add(root, 0.38, 'attendant', { rest: 0 });   // a soft shadow at the feet
  let model = null, mixer = null, actions = {}, loading = null, playing = 'idle', yaw = 0, clock = 0;
  // task: 'post' (waving you in), 'send' (the wave off), 'watch', 'jog' (to the pit edge), 'call' (on the phone)
  let shown = false, task = 'post', taskAt = 0, placed = false, sentRun = null, calledRun = null, lastState = null, nextWave = 0, downAt = 0;
  const target = V3();

  // he only works the car wash: nothing downloads anywhere else
  const wanted = () => activeCourse.id === 'carwash';
  function load() {
    if (loading) return loading;
    loading = loadMeshyRig('meshy-attendant-glb', HEIGHT, ['idle', 'run']).then(rig => {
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
    prev?.crossFadeTo(next, 0.25, false);
    playing = name;
  }
  const length = name => actions[name]?.getClip().duration ?? 2;
  function face(x, z, dt, rate = 5) {
    const want = Math.atan2(x - root.position.x, z - root.position.z);
    let d = want - yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
    yaw += d * Math.min(1, dt * rate); root.rotation.y = yaw;
  }
  function post() {
    root.position.set(SPOT.x, groundAt(SPOT.x, SPOT.z), SPOT.z);
    const s = activeCourse.start;
    yaw = Math.atan2(s.x - SPOT.x, s.z - SPOT.z); root.rotation.y = yaw;
    task = 'post'; nextWave = clock + 1.5; fade('idle');
  }
  const say = (big, small) => spawnText(V3(root.position.x, root.position.y + 2.25, root.position.z), big, small, '#ffe066', true);

  function update(dt) {
    clock += dt;
    if (!loading && wanted()) load();
    if (!model) return;
    // a model that arrives mid-run waits for the next title or aim, so it never pops into a crash
    if (!shown) { if (G.state === 'title' || G.state === 'aim') shown = true; else { root.visible = false; lastState = G.state; return; } }
    if (activeCourse.id !== 'carwash') { root.visible = false; placed = false; lastState = G.state; return; }
    if (!placed) { placed = true; post(); }
    const state = G.state, cart = cartBody.translation();
    if ((state === 'title' || state === 'aim') && task !== 'post') post();
    if (task === 'post') {
      face(cart.x, cart.z, dt, 3);
      // a wave every few seconds to bring the next customer in
      if (playing === 'idle' && clock > nextWave) { if (actions.wave) actions.wave.timeScale = 1; fade('wave'); nextWave = clock + length('wave') + 3 + Math.random() * 2; }
      else if (playing === 'wave' && clock > nextWave - 3) fade('idle');
      if (state === 'rolling' && lastState === 'aim' && sentRun !== RUN) {
        sentRun = RUN; task = 'send'; taskAt = clock;
        if (playing === 'wave') actions.wave.reset().play(); else fade('wave');
        if (actions.wave) actions.wave.timeScale = WAVE_RATE;
        say('NEXT!', 'full service');
      }
    } else if (task === 'send' || task === 'watch') {
      const p = state === 'rolling' ? cart : RB.pelvis.translation();
      face(p.x, p.z, dt, task === 'send' ? 5 : 4);
      if (task === 'send' && clock - taskAt > 1.6) task = 'watch';
      if (playing === 'wave' && clock - taskAt > length('wave') / WAVE_RATE) fade('idle');
      if (state === 'ragdoll' && lastState !== 'ragdoll') downAt = clock;
      // the rider has come down and stayed down: off to the edge of the pit to see, and to call it in
      if ((state === 'ragdoll' && clock - downAt > 1.4 || state === 'settle' || state === 'report') && calledRun !== RUN && RUN) {
        calledRun = RUN; task = 'jog'; taskAt = clock; fade('run');
        const r = RB.pelvis.translation(), dx = r.x - SPOT.x, dz = r.z - SPOT.z, d = Math.hypot(dx, dz) || 1;
        const go = Math.max(0, Math.min(JOG, d - 2.2));
        target.set(SPOT.x + dx / d * go, 0, SPOT.z + dz / d * go);
        // never into the pit itself: stop at its rim
        if (Math.abs(target.x) < WASH_PIT.half + 0.5 && target.z > WASH_PIT.z0 - 0.5 && target.z < WASH_PIT.z1 + 0.5) target.x = Math.sign(target.x || 1) * (WASH_PIT.half + 0.5);
      }
    } else if (task === 'jog') {
      const dx = target.x - root.position.x, dz = target.z - root.position.z, left = Math.hypot(dx, dz), step = Math.min(left, 3.6 * dt);
      if (left > 0.05) { root.position.x += dx / left * step; root.position.z += dz / left * step; face(target.x, target.z, dt, 8); }
      root.position.y = groundAt(root.position.x, root.position.z);
      if (left <= 0.05 || clock - taskAt > 2.5) { task = 'call'; taskAt = clock; fade('phone'); say('UH, BOSS?', 'we have a situation'); }
    } else if (task === 'call') {
      const p = RB.pelvis.translation(); face(p.x, p.z, dt, 3);
    }
    lastState = state;
    root.visible = !Replay.active;
    mixer.update(dt * (task === 'call' || task === 'jog' ? 1 : (G.timeScale ?? 1)));
    ghostIfBlocking(root, HEIGHT, dt);
  }

  return { load, update, wanted, get loaded() { return !!model; }, get task() { return task; }, get playing() { return playing; }, get visible() { return root.visible; },
    // still to make his call, jogging over or the start of it: the report keeps drawing him for a few seconds
    get busy() { return !!model && root.visible && activeCourse.id === 'carwash' && (['send', 'watch'].includes(task) && calledRun !== RUN && !!RUN || task === 'jog' || task === 'call' && clock - taskAt < CALL_SHOWN); }, root };
})();
