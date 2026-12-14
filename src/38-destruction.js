// ================= BREAKAWAY PROPS AND CART DAMAGE =================
// One Rapier contact decides the break. Keep the impulse that actually hit the
// rider, then remove that obstacle before the next step. Flying pieces are
// decorative and share two fixed instance buffers across all courses. Replay
// owns the event list, never a physics body from a previous world.
const Destruction = (() => {
  const rules = {
    // Minimum impulse (N·s), Arcade points and the feed callout.
    bench:   [32, 400, 'Splintered bench'],
    carton:  [10, 120, 'Express delivery'],
    luggage: [12, 250, 'Lost luggage'],
    gate:    [18, 300, 'Gate crasher'],
    display: [22, 400, 'Clearance sale'],
  };
  const fragile = new Map(), loose = new Map(), pending = new Map();
  let events = [], visibleLog = null, perk = false, dent = null, damage = 0, lastDent = -1;
  const point = V3(), rot = new THREE.Quaternion(), spin = new THREE.Euler(), matrix = new THREE.Matrix4();

  // Bend the basket, handle and shop plates together in cart space, from their
  // original vertices on every change. The wheelbase and collision cage stay
  // true, so a visual crumple cannot trap the rider or throw off a ghost.
  const cage = Vehicles.list().find(r => r.id === 'cart').show.filter(o => o.isMesh && !o.isInstancedMesh).map(o => {
    o.updateMatrix();
    const pos = o.geometry.attributes.position;
    return { pos, stock: pos.array.slice(), local: o.matrix.clone(), inverse: o.matrix.clone().invert() };
  });
  let shown = null;
  function deform(event) {
    if (shown === event) return;
    shown = event;
    for (const { pos, stock, local, inverse } of cage) {
      pos.array.set(stock);
      if (event) {
        const { amount, side, end } = event;
        for (let i = 0; i < pos.count; i++) {
          point.fromBufferAttribute(pos, i).applyMatrix4(local);
          if (point.y < 0.2) continue;
          const { x, y, z } = point, h = y - 0.2;
          // Buckle the side that made contact, driving its corner down and in.
          point.x -= amount * h * (0.17 * side + 0.16 * x - 0.1 * end * z);
          point.y -= amount * h * (0.24 + side * x * 0.38 + end * z * 0.22);
          point.z -= amount * h * (0.18 * end + z * 0.29 + side * x * 0.12);
          point.applyMatrix4(inverse);
          pos.setXYZ(i, point.x, point.y, point.z);
        }
      }
      pos.needsUpdate = true;
    }
  }

  const LIMIT = 128, CLOTH = 24, SHEETS = 32;
  const wreckTex = typeof makeTex === 'function' ? makeTex(128, 128, (g, w, h) => {
    g.fillStyle = '#eceef2'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(28,36,48,0.22)'; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4);
    for (let y = 16; y < h; y += 22) { g.fillStyle = 'rgba(20,28,38,0.08)'; g.fillRect(6, y, w - 12, 3); }
    for (let i = 0; i < 160; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,0.16)' : 'rgba(20,24,30,0.1)'; g.fillRect((i * 37) % w, (i * 53) % h, 2, 2); }
  }) : null;
  const mat = std(0xffffff, 0.72, 0.04, wreckTex ? { map: wreckTex } : {});
  function pool(geometry, max) {
    const mesh = new THREE.InstancedMesh(geometry, mat, max);
    mesh.name = 'wreckage';
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.setColorAt(0, new THREE.Color()); // compile with instance colours during the normal warm-up
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false;
    scene.add(mesh); return mesh;
  }
  const blocks = pool(new THREE.BoxGeometry(), LIMIT);
  const shirt = new THREE.Shape();
  shirt.moveTo(-0.18, 0.5);
  for (const [x, y] of [[0, 0.4], [0.18, 0.5], [0.5, 0.31], [0.39, 0.12], [0.25, 0.2], [0.28, -0.5],
    [-0.28, -0.5], [-0.25, 0.2], [-0.39, 0.12], [-0.5, 0.31], [-0.18, 0.5]]) shirt.lineTo(x, y);
  const clothes = pool(new THREE.ExtrudeGeometry(shirt, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5).rotateX(-Math.PI / 2), CLOTH);
  const sheetGeo = new THREE.BoxGeometry(1, 1, 1);
  const sheets = pool(sheetGeo, SHEETS);

  // Bake a flight, a short rebound and a level resting pose for each piece.
  // The private stream never advances the course layout or the injury dice.
  function fragments(spec, at, q, velocity) {
    const pieces = [], random = seededRandom(activeCourse.id + ':' + events.length + ':' + spec.kind);
    const range = (a, b) => a + random() * (b - a);
    const { kind, w, h, d, color } = spec, force = perk ? 1.45 : 1;
    const yaw = new THREE.Euler().setFromQuaternion(q, 'YXZ').y;
    const palette = [0xf34c50, 0xf6c336, 0x179b99, 0x4284d9, 0xfff7dd, 0x793bad];
    function add(x, y, z, width, height, depth, tint, cloth = false, sheet = false) {
      const from = V3(x, y, z).applyQuaternion(q).add(at);
      const vx = force * range(-2.55, 2.55) + velocity.x * 0.23;
      const vz = force * range(-2.2, 2.2) + velocity.z * 0.23;
      const vy = force * range(1.1, cloth || sheet ? 5.0 : 3.25);
      // The horizontal speed decays in flight and on the bounce.
      const travel = t => t * (1 - 0.26 * t);
      let land = 0.6, floor = 0;
      for (let i = 0; i < 3; i++) {
        const distance = travel(land);
        floor = groundAt(from.x + vx * distance, from.z + vz * distance);
        if (!Number.isFinite(floor)) floor = 0;
        floor += height / 2 + 0.008 + pieces.length * 0.0009;
        land = (vy + Math.sqrt(vy * vy + 19.62 * Math.max(0, from.y - floor))) / 9.81;
      }
      pieces.push({ from, vx, vy, vz, land, floor, cloth, sheet, turn: range(-11, 11),
        yaw, tilt: range(-9, 9), size: V3(width, height, depth), color: new THREE.Color(tint) });
    }
    if (kind === 'bench') {
      for (const side of [-1, 1]) {
        for (let i = 0; i < 6; i++) add(side * w / 4, h * 0.25 + (i > 3 ? 0.23 : 0), (i % 4 - 1.5) * d / 5,
          w * range(0.36, 0.56), 0.04, d / 5, i % 2 ? color : 0xc58e51);
        add(side * w * 0.4, -h * 0.15, 0, 0.075, 0.07, 0.48, 0x374150);
      }
    } else if (kind === 'gate') {
      for (let i = 0; i < 6; i++) {
        const x = w * ((i + 0.5) / 6 - 0.5);
        add(x, 0, 0, w / 6, d, h, color);
        add(x, 0.08, -d / 2, w / 6, 0.012, 0.11, 0xfff4e3);
      }
    } else if (kind === 'display') {
      for (let i = 0; i < 4; i++) {
        const y = -0.7 + i * 0.32;
        add(0, y, 0, w, 0.055, d, 0xffefcc);
        for (let j = 0; j < 3; j++) add((j - 1) * 0.37, y + 0.14, 0, 0.33, 0.22, 0.38, [0x168083, 0xda234d, 0xd4a64b][(i + j) % 3]);
      }
      for (let i = 0; i < 5; i++) add(0, 0.2, 0, 0.24, 0.008, 0.32, palette[i % palette.length], false, true);
      for (const side of [-1, 1]) add(side * w / 2, 0, 0, h, 0.045, d, color);
      add(0, 0, d / 2, w, 0.06, h, color);
    } else if (kind === 'luggage') {
      for (const side of [-1, 1]) add(0, side * h * 0.26, 0, w, h * 0.35, d, color);
      for (let i = 0; i < 4; i++) add(0, h / 2, 0, 0.51, 0.026, 0.53, palette[i], true);
      for (let i = 0; i < 6; i++) add(0, 0, 0, 0.12, 0.06, 0.18, palette[5 - i]);
    } else {
      for (const side of [-1, 1]) {
        add(0, side * h / 2, 0, w, 0.014, d, 0xbb894e);
        add(0, 0, side * d / 2, w, 0.014, h, 0xdbac74);
        add(side * w / 2, 0, 0, d, 0.014, h, 0xbd8654);
      }
      for (let i = 0; i < 5; i++) add(0, 0, 0, 0.17, 0.022, 0.12, i === 0 ? 0xff5921 : 0xfff0d7);
    }
    return pieces;
  }

  // A broken stack scatters nearby cartons or bags. Each loose object can
  // receive one kick per run, with total impulse limited to part of the hit.
  const kicked = new Set();
  const chainMode = () => RUN?.style && !Circuit.stunt && !LaneParty.active;
  function scatter(at, impulse, velocity) {
    const scatterScale = RUN.bossFx?.mod.scatter ?? 1;
    let budget = Math.min(18, impulse * .4) * scatterScale;
    for (const {b, pr} of propBodies) {
      if (!pr.fragile || kicked.has(b) || !b.isDynamic() || !b.isEnabled()) continue;
      const p = b.translation(), dx = p.x-at.x, dy = p.y-at.y, dz = p.z-at.z;
      const d = Math.hypot(dx,dy,dz);
      if (d < .02 || d > 1.65) continue;
      point.set(dx/d + velocity.x*.05, .5 + Math.max(0,dy/d), dz/d + velocity.z*.08).normalize();
      const push = Math.min(budget,b.mass()*2.6*(1-d/2)*scatterScale);
      b.applyImpulse(point.multiplyScalar(push), true);
      kicked.add(b);
      RUN.scattered++;
      if ((budget -= push) < .1) break;
    }
  }
  // Only a confirmed break can extend a chain. Physics props are disabled
  // after breaking and the glass registry emits one event per intact pane.
  function link() {
    if (!chainMode()) return;
    const chain = RUN.smashChain ??= {last:-10, count:0, best:0, points:0};
    chain.count = G.simT - chain.last <= 1.4 ? chain.count + 1 : 1;
    chain.last = G.simT;
    chain.best = Math.max(chain.best, chain.count);
    if (chain.count < 2) return;
    const extra = Math.min(chain.count - 1, 4) * 250;
    chain.points += extra;
    RUN.score += extra;
    HUD.card('DOMINO ×' + chain.count, 'Chain reaction', '#88ffe2', extra, 1);
    if (AU.ctx && chain.count <= 5) {
      const f = [0,0,440,554,659,880][chain.count];
      AU.tone('triangle', f, f, .075, .18);
    }
  }

  function reset() {
    kicked.clear();
    events = []; pending.clear(); fragile.clear(); loose.clear();
    Backlot.reset(events);
    SurfaceFX.reset(events);
    perk = Circuit.has('butterfingers');
    dent = null; damage = 0; lastDent = -1;
    if (RUN) { RUN.wrecks = RUN.scattered = 0; RUN.smashChain = null; }
    for (const { fragile: f } of STATIC) {
      if (!f) continue;
      f.mesh.visible = true;
      if (!isSafety() || Circuit.care) fragile.set(f.collider.handle, { b: f.collider, mesh: f.mesh, spec: f });
    }
    for (const { b, pr, mesh } of propBodies) {
      if (pr.fragile) mesh.visible = true;
      const target = { b, mesh, spec: pr.fragile };
      for (let i = 0; i < b.numColliders(); i++) {
        const handle = b.collider(i).handle;
        if (pr.fragile && (!isSafety() || Circuit.care || activeCourse.id === 'airport')) fragile.set(handle, target);
        if (perk && b.isDynamic() && pr.glassChunk == null) loose.set(handle, target);
      }
    }
    update();
  }

  // Collect only the largest impulse on each object in a solver step. The same
  // collision often touches three rails of the cart and several rider parts.
  function hit(a, b, force) {
    if (!RUN || (G.state !== 'rolling' && G.state !== 'ragdoll')) return;
    const impulse = force * G.h;
    if (impulse < 4) return;
    const cart = cartHandles.has(a) ? a : cartHandles.has(b) ? b : null;
    const part = riderByHandle.get(a) || riderByHandle.get(b);
    if (cart !== null && !part && Vehicles.current.id === 'cart' && damage < 1 && G.simT - lastDent > 0.12
        && impulse > Math.max(28, dent?.impulse || 0)) dent = { cart, impulse };
    if (cart === null && !part) return;
    const other = cart !== null ? (cart === a ? b : a) : riderByHandle.has(a) ? b : a;
    const target = fragile.get(other) || loose.get(other);
    if (!target || (pending.get(target)?.impulse ?? 0) >= impulse) return;
    pending.set(target, { impulse, part });
  }

  function flush() {
    Backlot.enter(events,fragments,link);
    SurfaceFX.step();
    if (dent) {
      const p = world.getCollider(dent.cart).translation();
      point.copy(p).sub(cartBody.translation()).applyQuaternion(rot.copy(cartBody.rotation()).invert());
      if(Circuit.care && RUN.sent && !G.riderAttached && !RUN.crumpled && dent.impulse>=42){
        RUN.crumpled=true; RUN.cartWrecks++;
        HUD.pop('CART CRUMPLED','stick the landing for Zero Copay');
      }
      damage = Math.min(1, damage + clamp(dent.impulse / 138, 0.22, 0.85));
      lastDent = G.simT;
      events.push({ t: lastDent, amount: damage, side: clamp(point.x / 0.3, -1, 1), end: clamp(point.z / 0.43, -1, 1) });
      dent = null;
    }
    if (!pending.size) return;
    for (const [target, { impulse, part }] of pending) {
      const { b, mesh, spec } = target;
      if (!b.isEnabled()) continue;
      if (RUN.odKit?.baggage && DriveKit.protectedCargo(b)) continue;
      if (spec && impulse >= rules[spec.kind][0] * (perk ? 0.6 : 1)) {
        const position = V3().copy(b.translation());
        rot.copy(b.rotation());
        if (spec.ry) rot.multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), spec.ry));
        const velocity = part ? prevVel[part] : cartBody.linvel();
        b.setEnabled(false); mesh.visible = false;
        events.push({ t: G.simT, mesh, pieces: fragments(spec, position, rot, velocity) });
        RUN.wrecks++;
        if(RUN.odKit?.jackpad)DriveKit.pad(position);
        if(Circuit.care && !part && !G.riderAttached && RUN.sent)RUN.cartWrecks++;
        if (!isSafety() && !Daily.active && !Career.active) {
          const [, points, label] = rules[spec.kind], mult = comboMult(), pts = Math.round(points * mult * hypeMult());
          RUN.score += pts; HUD.card('WRECKED', label, '#ffda53', pts, mult);
          link();
          if (chainMode()) scatter(position, impulse, velocity);
        }
        const soft = spec.kind === 'carton' || spec.kind === 'luggage';
        SFX.play(soft ? 'foam' : 'bench', { gain: 0.72, cool: 0.11, rate: soft ? 1.24 : 0.94 });
      } else if (perk && !target.launched && b.isDynamic?.()) {
        const v = b.linvel(), k = Math.min(1.8, 22 / Math.max(0.1, Math.hypot(v.x, v.y, v.z)));
        b.setLinvel({ x: v.x * k, y: Math.min(20, v.y * k + 1.8), z: v.z * k }, true);
        target.launched = true;
      }
    }
    pending.clear();
  }

  // Playback uses the same clock as the live run, including slow motion, so
  // seeking backwards heals the cart and puts a broken prop back in view.
  function update(t = G.simT, log = events) {
    Backlot.draw(log,t);
    SurfaceFX.draw(log,t);
    DriveKit.drawPads(log,t);
    if (visibleLog !== log) {
      // A personal best might never have hit a static bench that was hidden
      // during the latest run. Static scenery isn't in replay pose snapshots.
      for (const { fragile: f } of STATIC) if (f) f.mesh.visible = true;
      visibleLog = log;
    }
    if (!log.length && !shown && !blocks.count && !clothes.count && !sheets.count) return;
    let current = null;
    blocks.count = clothes.count = sheets.count = 0;
    for (const event of log) {
      const age = t - event.t;
      if (event.mesh) event.mesh.visible = age < 0;
      if (age < 0) continue;
      if (!event.mesh) { current = event; continue; }
      for (const p of event.pieces) {
        const mesh = p.cloth ? clothes : p.sheet ? sheets : blocks;
        if (mesh.count === mesh.instanceMatrix.count) continue;
        const u = Math.min(age, p.land), travel = u * (1 - 0.26 * u);
        const bounce = clamp((age - p.land) / 0.24, 0, 1);
        const flutter = p.sheet && u < p.land ? Math.sin(u * 14 + p.yaw) * 0.14 : 0;
        const y = u < p.land ? p.from.y + u * (p.vy - 4.905 * u) + flutter : p.floor + bounce * (1 - bounce) * 0.28;
        point.set(p.from.x + p.vx * travel, y, p.from.z + p.vz * travel);
        const roll = Math.sin(Math.PI * u / p.land);
        rot.setFromEuler(spin.set(p.tilt * 0.38 * roll, p.yaw + p.turn * (u + bounce * 0.08), p.turn * 0.2 * roll));
        mesh.setMatrixAt(mesh.count, matrix.compose(point, rot, p.size)); mesh.setColorAt(mesh.count++, p.color);
      }
    }
    deform(current);
    for (const mesh of [blocks, clothes, sheets]) {
      mesh.visible = mesh.count > 0;
      if (mesh.visible) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    }
  }

  function info() {
    const targets = [...new Set(fragile.values())].map(({ b, mesh, spec }) => {
      const { x, y, z } = b.translation();
      return { kind: spec.kind, x, y, z, visible: mesh.visible, solid: b.isEnabled() };
    });
    return { targets, count: blocks.count + clothes.count + sheets.count, limit: LIMIT + CLOTH + SHEETS, damage: shown?.amount || 0 };
  }
  return { reset, hit, flush, update, link, info, get events() { return events; } };
})();
