// ================= SECURITY GUARD =================
// A grumpy security guard (a rigged Meshy model with idle, run, shout and stomp clips) keeps watch beside the start
// deck on the courses that have one. He glares at the cart while you line up. The moment you launch he blows his
// whistle and shouts, then gives chase: he runs after the cart until the deck runs out, or he gives up, and stamps
// his feet. On the Final Sale Mall he is the mall cop: he follows the cart onto the down-escalator and runs down the
// moving steps after it, and when he gives up the steps carry him on down while he stamps. Purely visual: no collider, no effect on scoring. Not in Safety Trials, where the stage is sanctioned.
// 1.56: he gets the last word. Once he has given up and the rider has come to rest, he walks over, blows his whistle
// and writes a ticket: a yellow slip he tosses onto the rider. The report files it under SECURITY, fine $0.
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
  // the ticket: what each course cites you for, and who signs it
  const CITES = {
    plaza: ['Unauthorised cart use', 'Civic Center security'], 'loading-dock': ['Joyriding company equipment', 'Freight Yard security'],
    garage: ['Parking violation (you were the vehicle)', 'Parkade security'], mall: ['Running in the mall', 'Mall security'],
  };
  const WALK = 3.4, GAP = 1.6, TOSS = 0.55;
  // task for the ticket: 'walk' (over to the rider), 'whistle', 'write' (the slip flies onto them), then 'glare'
  let citedRun = null, citeSide = 1, tossAt = 0, landed = false;
  const spot = V3(), tossFrom = V3(), ndc = V3(), held = new THREE.Euler();
  const ticket = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.35), new THREE.MeshStandardMaterial({ map: ticketPaper(), roughness: 0.85, side: THREE.DoubleSide }));
  ticket.visible = false; scene.add(ticket);
  function ticketPaper() {
    const c = document.createElement('canvas'); c.width = 128; c.height = 172;
    const x = c.getContext('2d');
    x.fillStyle = '#ffe27a'; x.fillRect(0, 0, 128, 172);
    x.fillStyle = '#c0392b'; x.fillRect(0, 0, 128, 30);
    x.fillStyle = '#fff8e0'; x.font = 'bold 19px sans-serif'; x.textAlign = 'center'; x.fillText('CITATION', 64, 22);
    x.fillStyle = '#5a4a1a'; x.font = 'bold 11px sans-serif'; x.fillText('NO. 206', 64, 46);
    x.strokeStyle = 'rgba(90,74,26,0.55)'; x.lineWidth = 2;
    for (let y = 62; y < 142; y += 14) { x.beginPath(); x.moveTo(12, y); x.lineTo(116, y); x.stroke(); }
    x.strokeStyle = '#1d3d8f'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(16, 156); x.bezierCurveTo(40, 140, 52, 170, 74, 150); x.lineTo(108, 158); x.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }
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
    return clock < feedUntil && root.visible && !Replay.active && settings.quality !== 'performance' && settings.quality !== 'stable' && ['rolling', 'ragdoll'].includes(G.state);
  }
  // after the main frame: draw the feed into the frame's box (in CSS pixels, from the bottom left)
  // on a phone the feed shares its corner with the air card and the x-ray tag: it steps aside while you are in the air.
  // On every screen it also steps aside for the x-ray hit, so the skeleton and its break label have the screen alone,
  // and while the rider flies behind it.
  const narrow = matchMedia('(max-width:620px)'), airPanel = $('air-panel');
  let feedRect = null;
  addEventListener('resize', () => { feedRect = null; });
  function drawFeed() {
    const active = feeding();
    if (!active) feedRect = null;
    const r = active ? (feedRect ??= frame.getBoundingClientRect()) : null;
    const aside = (narrow.matches && !airPanel.hidden) || G.xray > 0.05 ||
      (active && G.state === 'ragdoll' && Dodge.over(frame, r, null, Crashdown.aimPoint));
    const on = active && !aside;
    frame.classList.toggle('on', on);
    // stepping aside for the air card is instant: a fade would leave the feed's labels showing through the card
    frame.classList.toggle('aside', aside);
    if (!on) { feedFrame = -1; return; }
    const H = renderer.domElement.clientHeight;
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
    ticket.visible = false; landed = false;
    if (actions.run) actions.run.timeScale = 1;
  }

  // where he stands to write the ticket: beside the rider, side-on to the camera and a step toward it, on the other
  // side from the medic (she comes in from the side away from the course's middle). A portrait screen is narrow, so
  // there he stands just behind the rider instead, where the shot can hold them both.
  function beside(p, out) {
    let vx = camera.position.x - p.x, vz = camera.position.z - p.z; const d = Math.hypot(vx, vz) || 1; vx /= d; vz /= d;
    const [across, toward] = camera.aspect < 0.85 ? [0.75, -1.2] : [GAP, 0.35];
    const x = p.x - vz * citeSide * across + vx * toward, z = p.z + vx * citeSide * across + vz * toward;
    return out.set(x, groundAt(x, z), z);
  }
  // can he walk straight there? no drop or step on the way, and not too far
  function clearWalk(to) {
    const a = root.position, d = Math.hypot(to.x - a.x, to.z - a.z);
    if (d > 9 || Math.abs(to.y - a.y) > 0.5) return false;
    for (let k = 1; k < 8; k++) {
      const f = k / 8, x = a.x + (to.x - a.x) * f, z = a.z + (to.z - a.z) * f;
      if (Math.abs(groundAt(x, z) - (a.y + (to.y - a.y) * f)) > 0.5) return false;
    }
    return true;
  }
  // otherwise he walks in to his spot from a few metres off on his side (from behind, on a portrait screen), out of
  // shot if there is ground for it
  function walkIn(p) {
    let vx = camera.position.x - p.x, vz = camera.position.z - p.z; const d = Math.hypot(vx, vz) || 1; vx /= d; vz /= d;
    const toward = camera.aspect < 0.85 ? -0.5 : 0.6;
    let near = null;
    for (const r of [3.6, 2.8, 2]) {
      const x = spot.x + (-vz * citeSide * 0.8 + vx * toward) * r, z = spot.z + (vx * citeSide * 0.8 + vz * toward) * r, y = groundAt(x, z);
      if (Math.abs(y - spot.y) > 0.5) continue;
      ndc.set(x, y + 1, z).project(camera);
      if (Math.abs(ndc.x) > 1.05 || Math.abs(ndc.y) > 1.05 || ndc.z > 1) return [x, z];
      near ??= [x, z];
    }
    return near ?? [spot.x - vz * citeSide * 1.2, spot.z + vx * citeSide * 1.2];
  }
  function cite() {
    citedRun = RUN;
    const p = RB.pelvis.translation();
    citeSide = p.x > 0 ? 1 : -1;
    beside(p, spot);
    if (!clearWalk(spot)) {
      const [x, z] = walkIn(p);
      root.position.set(x, groundAt(x, z), z);
      yaw = Math.atan2(spot.x - x, spot.z - z); root.rotation.y = yaw;
    }
    task = 'walk'; taskAt = clock; fade('run');
    if (actions.run) actions.run.timeScale = 0.75;
  }
  const say = (big, small) => spawnText(V3(root.position.x, root.position.y + 2.2, root.position.z), big, small, '#ffd166', true);
  // the slip lies on the rider's chest
  function laySlip() {
    const c = RB.chest.translation();
    ticket.position.set(c.x, c.y + 0.15, c.z); ticket.rotation.copy(held);
  }

  function update(dt) {
    clock += dt;
    if (!loading && wanted()) load();
    if (!model) return;
    // a model that arrives mid-run waits for the next title or aim, so it never pops into a crash
    if (!shown) { if (G.state === 'title' || G.state === 'aim') shown = true; else { root.visible = false; lastState = G.state; feedUntil = 0; return; } }
    const here = SPOTS[activeCourse.id] && !isSafety();
    if (!here) { root.visible = false; ticket.visible = false; placedFor = null; lastState = G.state; feedUntil = 0; return; }
    if (placedFor !== activeCourse) { placedFor = activeCourse; post(); }
    const state = G.state, cart = cartBody.translation();
    // back on watch for every new attempt
    if ((state === 'title' || state === 'aim') && task !== 'post') { post(); feedUntil = 0; }
    if (task === 'post') {
      if (state === 'title' || state === 'aim') face(cart.x, cart.z, dt, 3);
      // the cart is away: whistle, shout, and go after it
      if (state === 'rolling' && lastState === 'aim' && chasedRun !== RUN) {
        chasedRun = RUN; task = 'shout'; taskAt = clock; fade('shout'); whistle();
        feedFrom = clock; feedUntil = clock + 3.6; feedFrame = -1; Dodge.reset(frame);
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
    } else if (task === 'walk') {
      const p = RB.pelvis.translation();
      beside(p, spot);
      const dx = spot.x - root.position.x, dz = spot.z - root.position.z, left = Math.hypot(dx, dz), step = Math.min(WALK * dt, left);
      root.position.x += dx / (left || 1) * step; root.position.z += dz / (left || 1) * step;
      root.position.y = groundAt(root.position.x, root.position.z);
      if (left > 0.3) face(spot.x, spot.z, dt, 8); else face(p.x, p.z, dt, 8);
      if (left < 0.05 || clock - taskAt > 3) {
        task = 'whistle'; taskAt = clock; fade('shout'); whistle(); say('TWEET!', 'hold it right there');
        if (actions.run) actions.run.timeScale = 1;
      }
    } else if (task === 'whistle') {
      const p = RB.pelvis.translation(); face(p.x, p.z, dt, 8);
      if (clock - taskAt > 0.6) {
        task = 'write'; taskAt = clock; tossAt = clock; landed = false; fade('idle');
        tossFrom.set(root.position.x + Math.sin(yaw) * 0.35, root.position.y + 1.15, root.position.z + Math.cos(yaw) * 0.35);
        held.set(-Math.PI / 2 + (Math.random() - 0.5) * 0.3, 0, Math.random() * Math.PI * 2);
      }
    } else if (task === 'write') {
      const p = RB.pelvis.translation(); face(p.x, p.z, dt, 4);
      const k = Math.min(1, (clock - tossAt) / TOSS);
      if (k < 1) {
        // a lob from his hand onto the rider's chest, turning over as it goes
        const c = RB.chest.translation();
        ticket.position.set(tossFrom.x + (c.x - tossFrom.x) * k, tossFrom.y + (c.y + 0.15 - tossFrom.y) * k + Math.sin(k * Math.PI) * 0.45, tossFrom.z + (c.z - tossFrom.z) * k);
        ticket.rotation.set(held.x + (1 - k) * 4.2, held.y, held.z + (1 - k) * 2);
      } else {
        if (!landed) {
          // the word goes up as the slip lands, over the rider
          const [what] = CITES[activeCourse.id] ?? ['Unauthorised cart use'], c = RB.chest.translation();
          spawnText(V3(c.x, c.y + 0.6, c.z), 'CITED!', what.toLowerCase(), '#ffd166', true);
        }
        landed = true; laySlip();
      }
      if (clock - taskAt > TOSS + 0.9) task = 'glare';
    } else {
      if (task === 'stomp') { if (clock - taskAt > length('stomp')) { task = 'glare'; fade('idle'); } }
      else { const p = state === 'ragdoll' || state === 'settle' || state === 'report' ? RB.pelvis.translation() : cart; face(p.x, p.z, dt, 3); }
      // stood on moving steps: they carry him on down
      const belt = DOWNHILL[activeCourse.id]?.belt(root.position.x, root.position.z) ?? 0;
      if (belt) { root.position.z += belt * dt; root.position.y = groundAt(root.position.x, root.position.z); }
    }
    // he has given up the chase and the rider has come to rest: time for the last word
    const resting = (state === 'ragdoll' && G.stillT > 0.35) || state === 'settle' || state === 'report';
    // (his stamping fit runs long: a second and a half of it will do)
    const done = task === 'glare' || (task === 'stomp' && clock - taskAt > 1.5);
    if (done && resting && RUN && chasedRun === RUN && citedRun !== RUN && RB.chest.translation().y > -3) cite();
    if (landed && task === 'glare') laySlip();
    ticket.visible = (task === 'write' || landed) && !Replay.active;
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

  // still to have the last word this run (on his way, whistling, or the slip just landed): the settle waits a
  // little for him, and the report keeps drawing him
  const pending = () => !!model && root.visible && !!RUN && chasedRun === RUN && citedRun !== RUN && !!SPOTS[activeCourse.id] && !isSafety() && RB.chest.translation().y > -3;
  const citing = () => pending() || task === 'walk' || task === 'whistle' || (task === 'write' && clock - tossAt < TOSS + 0.5);
  // the report's SECURITY row: [what for, who by], once he is on his way (a report that comes up first sends him)
  function citation() {
    if (pending() && task !== 'shout' && task !== 'chase') cite();
    return citedRun === RUN && RUN ? CITES[activeCourse.id] ?? null : null;
  }
  return { load, update, wanted, drawFeed, citation, ticket, get citing() { return citing(); }, get busy() { return citing() || (task === 'write' && clock - taskAt < TOSS + 0.9); }, get ticketed() { return landed; }, get feeding() { return feeding(); }, get loaded() { return !!model; }, get task() { return task; }, get playing() { return playing; }, get visible() { return root.visible; }, root };
})();
