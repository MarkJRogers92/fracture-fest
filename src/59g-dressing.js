// ================= SET DRESSING (Arcade and Daily Shift) =================
// While aiming you can dress the set: three marked slots on Civic Center Steps, the Freight Yard, the Skyline
// Parkade and the Final Sale Mall each take a mattress, carts, a wet floor, a springboard, a barrel, or nothing. Tab (LB/RB on a
// controller) picks a slot, ↑/↓ (the d-pad) picks the prop, and on a touch screen you tap the slot in the panel.
// The layout stays put between retries, so only the launch changes. Each prop scores its own interaction:
//   - Mattress: every bounce off it pops the rider back up and pays BOING ×n (600 × n, up to ×4; six bounces at most).
//   - Cart row: knock three of the four carts out of line for RE-STOCKED (2,500); tip all four for CLEAN-UP,
//     AISLE 4 (1,500 more).
//   - Wet floor: a slick spill running downhill from the slot. Sliding across it pays SLIP 'N' SLIDE (900 a metre,
//     0.6 m to 4 m); knocking over its caution sign pays IGNORED THE SIGN (750).
// Dressed runs keep their own best score, challenge clears and ghost (the record key gains "+dressed"), so a
// mattress can't pad the plain course record. A Daily Shift on one of these courses comes with a fixed set picked
// from the date. Off in Safety, Career, Iron Patient and the tutorial.
const Dressing = (() => {
  const STORE = 'ff-dressing-v1';
  const DAILY_PROPS = ['none', 'mattress', 'carts', 'wet'];
  const PROPS_ORDER = [...DAILY_PROPS, 'spring', 'barrel'];
  const NAMES = { none: 'Empty', mattress: 'Mattress', carts: 'Cart row', wet: 'Wet floor', spring: 'Springboard', barrel: 'Stunt barrel' };
  // Slots come from where riders actually land (pelvis at first touchdown over 63 launches on this course):
  // no-bail and early bails come down on the halfway landing; hucks at 0.55–0.8 charge first touch down around
  // z 10–13 on the plaza floor; full-charge flips reach z 17–19 by the bollards.
  const SLOTS = {
    plaza: [
      { id: 'landing', name: 'Halfway landing', x: -1.6, z: 0.14 },
      { id: 'floor', name: 'Plaza floor', x: -1.25, z: 11.9 },
      { id: 'bollards', name: 'By the bollards', x: -1.0, z: 17.9 },
    ],
    // Freight Yard (21 launches, aim straight): back flips and early bails touch down at z 3–6, 0.55 hucks and
    // no-bail runs at z 9.6–10.8, full-charge flips at z 15–20. The box stacks at z 7.1, 16.6 and 22.9 stay clear.
    'loading-dock': [
      { id: 'apron', name: 'Below the dock', x: 0, z: 4.0 },
      { id: 'yard', name: 'Yard floor', x: 0, z: 10.6 },
      { id: 'far', name: 'Far yard', x: 0, z: 19.6 },
    ],
    // Skyline Parkade, the Express pit: no-bail runs come down at z 3–5.5, 0.8 hucks at z 13, full-charge runs
    // at z 15.5. Parked cars fill z -2–2, 5.5–9.5 and from z 17, so the slots sit in the gaps.
    garage: [
      { id: 'kicker', name: 'Under the kicker', x: 0, z: 3.4 },
      { id: 'pit', name: 'Pit floor', x: 0, z: 11.2 },
      { id: 'exit', name: 'Pit exit', x: 0, z: 14.8 },
    ],
    // Final Sale Mall (42 launches): no-bail runs come down on the tile at z 3.4–5.5, hucks up to 0.2 charge land in
    // the fountain (z 7.5–14.5), 0.4 hucks just past its rim at z 14.4, 0.55–0.85 hucks in the food court at z 17.5–20.
    // The tile slot sits between the fountain rim and the first tables; the food court slot in the gap between three.
    mall: [
      { id: 'foot', name: 'Escalator foot', x: 0, z: 4.6 },
      { id: 'tile', name: 'Tile floor', x: 0, z: 15.7 },
      { id: 'food', name: 'Food court', x: -1.8, z: 19.4 },
    ],
  };
  const SURF_MATTRESS = { name: 'Mattress', hard: 0.22, dress: 'mattress' };
  const SURF_CARTS = { name: 'Cart row', hard: 0.75, metal: true, dress: 'carts' };
  const SURF_WET = { name: 'Wet floor', hard: 0.95, dress: 'wet' };
  const SURF_SIGN = { name: 'Caution sign', hard: 0.5, dress: 'wet' };
  const SURF_SPRING = { name: 'Springboard', hard: 0.28, dress: 'spring' };
  const SURF_BARREL = { name: 'Stunt barrel', hard: 0.65, metal: true, dress: 'barrel' };
  const BOUNCE = 600, BOUNCE_MAX = 4, BOUNCE_PAID = 6, RESTOCK = 2500, CLEANUP = 1500;
  // wet floor: a slick spill that runs downhill from the slot (along +z, the fall line), with a caution sign
  // It reaches up to WET_BACK uphill and WET_AHEAD downhill of the slot, but only over flat ground.
  // set-piece combos: two different props paying in one run, then all three
  const DOUBLE = 1500, FULL_HOUSE = 4000;
  const WET_W = 1.9, WET_BACK = 0.7, WET_AHEAD = 2.5, SLIDE_PER_M = 900, SLIDE_MIN = 0.6, SLIDE_MAX = 4, SIGN_PTS = 750;
  const CART_GAP = 0.36, CART_COUNT = 4;

  let layouts = {};
  try { layouts = JSON.parse(localStorage.getItem(STORE)) || {}; } catch { layouts = {}; }
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify(layouts)); } catch {} };
  const slotsFor = id => Object.hasOwn(SLOTS, id) ? SLOTS[id] : null;
  // Daily Shift: the shift's course comes with a fixed set, picked from the date like the rest of the shift (its own
  // random stream, so the course, mutators and target of every past shift stay the same)
  const daily = new Map();
  function dailyLayout(date, id) {
    const key = date + ':' + id;
    if (!daily.has(key)) {
      const r = seededRandom('fracture-fest:dress:' + key), l = {};
      const slots = slotsFor(id);
      for (const s of slots) l[s.id] = DAILY_PROPS[Math.floor(r() * DAILY_PROPS.length)];
      if (Object.values(l).filter(p => p !== 'none').length < 2) {
        // at least two props, so every set is worth playing
        for (const s of slots) if (l[s.id] === 'none') { l[s.id] = DAILY_PROPS[1 + Math.floor(r() * (DAILY_PROPS.length - 1))]; if (Object.values(l).filter(p => p !== 'none').length >= 2) break; }
      }
      daily.set(key, Object.freeze(l));
    }
    return daily.get(key);
  }
  let fixed = null, sharedLayout = null;
  function layout(id = activeCourse.id) {
    if(fixed?.id===id)return fixed.layout;
    const slots = slotsFor(id); if (!slots) return null;
    if (Daily.active && Daily.active.course === id) return dailyLayout(Daily.active.date, id);
    if (sharedLayout?.id === id) return sharedLayout.layout;
    const l = layouts[id] ||= {};
    for (const s of slots) if (!PROPS_ORDER.includes(l[s.id])) l[s.id] = 'none';
    return l;
  }
  let selected = 0, focusUntil = 0;
  const FOCUS_MS = 2600;   // after a change the aim camera looks at the slot for this long, then returns to the cart
  const entries = [];     // every prop that could stand in a slot: { course, slot, prop, pr, body, spawn }
  const markerSets = new Map();   // per course, per slot: { group, frame, label }
  const markersFor = id => markerSets.get(id) || [];
  const panel = $('dress-panel'), controls = $('dress-controls'), toggle = $('dress-toggle');
  toggle.onclick = () => toggle.setAttribute('aria-expanded', String(toggle.getAttribute('aria-expanded') !== 'true'));

  const available = () => !(typeof Studio!=="undefined"&&Studio.active) && !!slotsFor(activeCourse.id) && !isSafety() && !Career.active && !Iron.active && !Tutorial.active && !Circuit.active;
  const dressed = () => available() && Object.values(layout()).some(p => p !== 'none');
  const suffix = () => dressed() ? '+dressed' : '';

  // ---------- props ----------
  const ticking = makeTex(256, 128, (ctx, w, h) => {
    ctx.fillStyle = '#eef0f4'; ctx.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 16) { ctx.fillStyle = '#7f9dc6'; ctx.fillRect(x, 0, 5, h); ctx.fillStyle = '#c9d5e6'; ctx.fillRect(x + 8, 0, 2, h); }
    ctx.strokeStyle = 'rgba(70,90,120,0.25)'; ctx.lineWidth = 2;
    for (let i = -h; i < w; i += 32) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + h, h); ctx.moveTo(i + h, 0); ctx.lineTo(i, h); ctx.stroke(); }
  });
  const mattressMat = std(0xffffff, 0.85, 0, { map: ticking }), pipingMat = std(0x3d5a86, 0.7), tuftMat = std(0x2c4166, 0.8);
  function buildMattress(group, slot, ground) {
    const W = 1.95, H = 0.24, D = 1.3;
    const mesh = new THREE.Group();
    const body = new THREE.Mesh(new RoundedBoxGeometry(W, H, D, 3, 0.07), mattressMat); mesh.add(body);
    for (const y of [-H / 2 + 0.02, H / 2 - 0.02]) {
      const pipe = new THREE.Mesh(new RoundedBoxGeometry(W + 0.012, 0.022, D + 0.012, 2, 0.01), pipingMat); pipe.position.y = y; mesh.add(pipe);
    }
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
      const tuft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.01, 10), tuftMat);
      tuft.position.set(-0.72 + i * 0.48, H / 2 + 0.002, -0.4 + j * 0.4); mesh.add(tuft);
    }
    mesh.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    mesh.visible = false; group.add(mesh);
    const pos = V3(slot.x, ground + H / 2 + 0.004, slot.z);
    return [{ mesh, pos, rotY: 0, colliders: [{ d: () => RAPIER.ColliderDesc.roundCuboid(W / 2 - 0.05, H / 2 - 0.05, D / 2 - 0.05, 0.05), m: 18, friction: 0.95, rest: 0.55, restMax: true }], surf: SURF_MATTRESS, kinematic: null }];
  }
  let cartParts = null;
  function cartModel() {
    // the row's carts are copies of the ride's own model, painted store blue so they never read as your cart
    if (!cartParts) {
      const swap = new Map();
      const paint = cartGroup.userData.paint;
      swap.set(paint.frame, paint.frame.vertexColors ? Look.shaded(std(0xb9c1c9, 0.34, 0.9)) : std(0xb9c1c9, 0.34, 0.9));
      swap.set(paint.accent, std(0x2f67b0, 0.58, 0.05));
      cartParts = cartGroup.children.filter(c => c.isMesh || c.isInstancedMesh).map(c => {
        const copy = c.clone(false);   // the part alone: your cart's outline shells stay on your cart
        if (swap.has(c.material)) copy.material = swap.get(c.material);
        return copy;
      });
    }
    const g = new THREE.Group();
    for (const part of cartParts) g.add(part.clone());
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return g;
  }
  function buildCarts(group, slot, ground) {
    // nested nose to tail along x (each cart faces +x), so the row runs across the fall line
    const out = [];
    for (let i = 0; i < CART_COUNT; i++) {
      const mesh = cartModel(); mesh.visible = false; group.add(mesh);
      const x = slot.x + (i - (CART_COUNT - 1) / 2) * CART_GAP;
      out.push({ mesh, pos: V3(x, ground + 0.004, slot.z), rotY: Math.PI / 2, surf: SURF_CARTS, kinematic: null, colliders: [
        { d: () => RAPIER.ColliderDesc.cuboid(0.31, 0.25, 0.17).setTranslation(0, 0.72, 0), m: 9, friction: 0.3 },
        { d: () => RAPIER.ColliderDesc.cuboid(0.25, 0.06, 0.17).setTranslation(0, 0.12, 0), m: 3, friction: 0.3 },
      ] });
    }
    return out;
  }
  const spillTex = makeTex(256, 384, (ctx, w, h) => {
    // an irregular spill: overlapping soft blobs, a darker wet rim and a few bright reflections
    ctx.clearRect(0, 0, w, h);
    const r = seededRandom('wet-floor');
    const blobs = [];
    for (let i = 0; i < 14; i++) blobs.push([w * (0.22 + r() * 0.56), h * (0.12 + r() * 0.76), 34 + r() * 42]);
    ctx.fillStyle = 'rgba(70,110,150,0.55)';
    for (const [x, y, rad] of blobs) { ctx.beginPath(); ctx.arc(x, y, rad + 5, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalCompositeOperation = 'source-atop';
    const g = ctx.createLinearGradient(0, 0, w, h); g.addColorStop(0, 'rgba(150,195,235,0.9)'); g.addColorStop(1, 'rgba(95,140,190,0.9)');
    ctx.fillStyle = g; for (const [x, y, rad] of blobs) { ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < 6; i++) { const [x, y, rad] = blobs[i * 2]; ctx.beginPath(); ctx.ellipse(x - rad * 0.3, y - rad * 0.2, rad * 0.35, rad * 0.08, -0.5, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalCompositeOperation = 'source-over';
  });
  const signTex = makeTex(128, 192, (ctx, w, h) => {
    ctx.fillStyle = '#ffd21f'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#151515'; ctx.fillRect(0, 10, w, 34);
    ctx.fillStyle = '#ffd21f'; ctx.font = 'bold 24px Inter, Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('CAUTION', w / 2, 28);
    ctx.fillStyle = '#151515'; ctx.font = 'bold 21px Inter, Arial, sans-serif'; ctx.fillText('WET', w / 2, 150); ctx.fillText('FLOOR', w / 2, 174);
    // the slipping figure: head, torso thrown back, legs kicked up
    ctx.strokeStyle = '#151515'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(44, 66, 9, 0, Math.PI * 2); ctx.fillStyle = '#151515'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(50, 78); ctx.lineTo(66, 104); ctx.lineTo(92, 86); ctx.moveTo(66, 104); ctx.lineTo(96, 112);
    ctx.moveTo(56, 86); ctx.lineTo(34, 96); ctx.moveTo(56, 86); ctx.lineTo(76, 70); ctx.stroke();
    ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(20, 126); ctx.lineTo(108, 126); ctx.stroke();
  });
  const spillMat = std(0xffffff, 0.06, 0.15, { map: spillTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const signMat = std(0xffffff, 0.5, 0, { map: signTex }), signEdge = std(0xe0b400, 0.55);
  function buildWet(group, slot, ground, groundAt) {
    // walk out from the slot while the ground stays level across the spill's width (the plaza's halfway landing is
    // only 2.2 m long, with steps either side)
    const flat = z => [-WET_W / 2, 0, WET_W / 2].every(dx => Math.abs(groundAt(slot.x + dx, z) - ground) < 0.005);
    let z0 = slot.z, z1 = slot.z;
    while (z0 - 0.05 >= slot.z - WET_BACK && flat(z0 - 0.05)) z0 -= 0.05;
    while (z1 + 0.05 <= slot.z + WET_AHEAD && flat(z1 + 0.05)) z1 += 0.05;
    z0 += 0.08; z1 -= 0.08;   // stop short of the edge of a step
    const L = z1 - z0, cz = (z0 + z1) / 2;
    const spill = new THREE.Mesh(new THREE.PlaneGeometry(WET_W, L).rotateX(-Math.PI / 2), spillMat);
    spill.geometry.attributes.uv.array.forEach((v, i, a) => { if (i % 2) a[i] = v * L / 3.2; });   // the same spill texture scale whatever the length
    spill.receiveShadow = true; spill.renderOrder = 2; spill.visible = false; group.add(spill);
    const out = [{ mesh: spill, pos: V3(slot.x, ground + 0.021, cz), rotY: 0, fixed: true, surf: SURF_WET, kinematic: null,
      wet: { x0: slot.x - WET_W / 2, x1: slot.x + WET_W / 2, z0, z1, y: ground },
      // the collider sits 2 cm proud of the ground so the rider rests on it, and Min friction keeps it slick against anything
      colliders: [{ d: () => RAPIER.ColliderDesc.cuboid(WET_W / 2, 0.01, L / 2).setTranslation(0, -0.011, 0), m: 1, friction: 0.02, frictionMin: true, rest: 0.05 }] }];
    // the A-frame sign stands just beside the spill's uphill end, on the same level ground
    const sign = new THREE.Group();
    for (const side of [-1, 1]) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.64, 0.014), [signEdge, signEdge, signEdge, signEdge, signMat, signMat]);
      panel.position.set(0, 0.31, side * 0.075); panel.rotation.x = side * 0.24; sign.add(panel);
    }
    sign.traverse(o => { if (o.isMesh) o.castShadow = true; });
    sign.visible = false; group.add(sign);
    out.push({ mesh: sign, pos: V3(slot.x + WET_W / 2 + 0.3, groundAt(slot.x + WET_W / 2 + 0.3, z0 + 0.35) + 0.004, z0 + 0.35), rotY: 0.35, surf: SURF_SIGN, kinematic: null, sign: true,
      colliders: [{ d: () => RAPIER.ColliderDesc.cuboid(0.21, 0.31, 0.15).setTranslation(0, 0.31, 0), m: 1.4, friction: 0.6 }] });
    return out;
  }
  const springMat = std(0xffc933, 0.42, 0.15), springBase = std(0x273549, 0.5, 0.7);
  function buildSpring(group, slot, ground) {
    const mesh = new THREE.Group();
    const base = new THREE.Mesh(new RoundedBoxGeometry(1.4, 0.12, 1.1, 2, 0.03), springBase); base.position.y = 0.06;
    const pad = new THREE.Mesh(new RoundedBoxGeometry(1.25, 0.09, 0.95, 2, 0.02), springMat); pad.position.y = 0.22; pad.rotation.x = -0.14;
    const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.14, 12), springBase); coil.position.y = 0.14;
    mesh.add(base, coil, pad);
    mesh.traverse(o => { if (o.isMesh) o.castShadow = true; });
    mesh.visible = false; group.add(mesh);
    return [{ mesh, pos: V3(slot.x, ground, slot.z), rotY: 0, fixed: true, surf: SURF_SPRING, kinematic: null,
      colliders: [{ d: () => RAPIER.ColliderDesc.cuboid(0.65, 0.14, 0.5).setTranslation(0, 0.14, 0), m: 1, friction: 0.4, rest: 0.5 }] }];
  }
  const barrelMat = std(0xe5482e, 0.38, 0.35), barrelBand = std(0xffda46, 0.45, 0.1);
  function buildBarrel(group, slot, ground) {
    const mesh = new THREE.Group();
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.96, 16), barrelMat); drum.position.y = 0.48;
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.368, 0.368, 0.22, 16), barrelBand); stripe.position.y = 0.5;
    mesh.add(drum, stripe);
    mesh.traverse(o => { if (o.isMesh) o.castShadow = true; });
    mesh.visible = false; group.add(mesh);
    return [{ mesh, pos: V3(slot.x, ground + 0.01, slot.z), rotY: 0, surf: SURF_BARREL, kinematic: null,
      colliders: [{ d: () => RAPIER.ColliderDesc.cylinder(0.48, 0.36).setTranslation(0, 0.48, 0), m: 18, friction: 0.55, rest: 0.3 }] }];
  }
  const BUILDERS = [['mattress', buildMattress], ['carts', buildCarts], ['wet', buildWet], ['spring', buildSpring], ['barrel', buildBarrel]];
  function install(id) {
    const slots = slotsFor(id), cached = courseCache.get(id);
    if (!slots || !cached || cached.dressing) return;
    cached.dressing = true;
    const markers = []; markerSets.set(id, markers);
    const ground = (x, z) => COURSES[id].groundAt(x, z);
    slots.forEach((slot, index) => {
      for (const [prop, build] of BUILDERS) {
        for (const pr of build(cached.group, slot, ground(slot.x, slot.z), ground)) {
          pr.dress = { course: id, slot: slot.id, prop };
          cached.props.push(pr);
          entries.push({ course: id, slot: slot.id, prop, pr, body: null, spawn: pr.pos.clone(), rotY: pr.rotY });
        }
      }
      markers[index] = marker(cached.group, slot, index, ground(slot.x, slot.z));
    });
  }

  // a course's props are built the first time its world is (courses are built only when first picked)
  function ensure(id = activeCourse.id) { install(id); }

  // ---------- slot markers: a dashed footprint and a number, shown only while aiming ----------
  function numberTex(n) {
    return makeTex(128, 128, (ctx, w, h) => {
      ctx.fillStyle = 'rgba(16,26,44,0.85)'; ctx.beginPath(); ctx.arc(w / 2, h / 2, 54, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 8; ctx.strokeStyle = '#ffffff'; ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 76px Inter, Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(n), w / 2, h / 2 + 4);
    });
  }
  function marker(parent, slot, index, ground) {
    const group = new THREE.Group(); group.position.set(slot.x, ground + 0.02, slot.z); group.visible = false;
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false });
    const W = 2.25, D = 1.5, T = 0.07, dash = 0.28;
    const strips = [];
    for (let x = -W / 2; x < W / 2 - 0.01; x += dash * 2) for (const z of [-D / 2, D / 2]) strips.push(new THREE.PlaneGeometry(Math.min(dash, W / 2 - x), T).rotateX(-Math.PI / 2).translate(x + Math.min(dash, W / 2 - x) / 2, 0, z));
    for (let z = -D / 2; z < D / 2 - 0.01; z += dash * 2) for (const x of [-W / 2, W / 2]) strips.push(new THREE.PlaneGeometry(T, Math.min(dash, D / 2 - z)).rotateX(-Math.PI / 2).translate(x, 0, z + Math.min(dash, D / 2 - z) / 2));
    const frame = new THREE.Mesh(mergeGeometries(strips), mat); frame.renderOrder = 3; group.add(frame);
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: numberTex(index + 1), transparent: true, depthTest: false, toneMapped: false }));
    label.position.set(0, 1.25, 0); label.scale.setScalar(0.55); label.renderOrder = 4; group.add(label);
    parent.add(group);
    return { group, frame, label };
  }

  // ---------- turning props on and off ----------
  // buildPhysics makes bodies only for the props in the layout (wants), so an undressed run has exactly the
  // world it had before Set Dressing existed. Even switched-off Rapier bodies changed how a seeded run played
  // out, so a prop that is not placed has no body at all. A change while aiming rebuilds the world.
  function wants(dress) {
    return available() && dress.course === activeCourse.id && layout()[dress.slot] === dress.prop;
  }
  function attach() {
    for (const e of entries) e.body = null;
    for (const p of propBodies) {
      if (!p.dress) continue;
      const e = entries.find(x => x.pr === p.pr);
      if (e) e.body = p.b;
    }
    applied = ''; apply();
  }
  let applied = '';
  function apply(resetPose = false) {
    const on = available(), l = on ? layout() : null;
    let rebuild = false;
    for (const e of entries) {
      const want = on && e.course === activeCourse.id && l[e.slot] === e.prop;
      if (!e.body) { e.pr.mesh.visible = false; rebuild ||= want; continue; }
      rebuild ||= !want;
      if (want && resetPose) {
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, e.rotY, 0));
        e.body.setTranslation({ x: e.spawn.x, y: e.spawn.y, z: e.spawn.z }, true);
        e.body.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);
        e.body.setLinvel({ x: 0, y: 0, z: 0 }, true); e.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
        e.pr.mesh.position.copy(e.spawn); e.pr.mesh.quaternion.copy(q);
      }
      e.body.setEnabled(want);   // a placed prop no longer wanted mid-run (it can't be) or off-screen waits switched off until the next rebuild
      e.pr.mesh.visible = want;
    }
    applied = signature();
    // a newly placed prop has no body yet, and a removed one still has one: rebuild the world while nothing is
    // moving (the title or the aim screen), so the run always starts from a world with exactly the placed props
    if (rebuild && (G.state === 'aim' || G.state === 'title')) { buildPhysics(); positionIdleRider(); }
  }
  const signature = () => available() ? activeCourse.id + JSON.stringify(layout()) : 'off';

  // ---------- choosing ----------
  function pickSlot(step) {
    const slots = slotsFor(activeCourse.id); if (!slots) return;
    selected = (selected + step + slots.length) % slots.length;
    focusUntil = performance.now() + FOCUS_MS;
    AU.ctx && AU.tone('triangle', 520, 560, 0.05, 0.08);
    draw(true);
  }
  function pickProp(step, slotIndex = selected) {
    const slots = slotsFor(activeCourse.id), l = layout(); if (!slots) return;
    if (sharedLayout?.id === activeCourse.id) { layouts[activeCourse.id] = { ...l }; sharedLayout = null; }
    const edit = layout();
    const slot = slots[slotIndex], i = PROPS_ORDER.indexOf(edit[slot.id]);
    edit[slot.id] = PROPS_ORDER[(i + step + PROPS_ORDER.length) % PROPS_ORDER.length];
    save(); apply(); focusUntil = performance.now() + FOCUS_MS;
    if (AU.ctx) edit[slot.id] === 'none' ? AU.tone('sine', 300, 200, 0.05, 0.1) : AU.tone('triangle', 440, 880, 0.07, 0.12);
    start(); updateHudCourse(); Ghost.reset();
    draw(true);
  }
  // where the aim camera should look while the player is dressing: the selected slot, or null
  function view() {
    if (G.state !== 'aim' || !available() || performance.now() > focusUntil || G.charging) return null;
    const slot = slotsFor(activeCourse.id)[selected]; if (!slot) return null;
    return { x: slot.x, y: COURSES[activeCourse.id].groundAt(slot.x, slot.z), z: slot.z };
  }
  const canChoose = () => G.state === 'aim' && !G.charging && available() && !Daily.active && !fixed;   // a shift's set is fixed
  // the keys on the aim screen: Tab / Shift+Tab move between slots, ↑ / ↓ change the prop
  function key(e) {
    if (!canChoose()) return false;
    if (e.code === 'Tab') { e.preventDefault(); if (!e.repeat) pickSlot(e.shiftKey ? -1 : 1); return true; }
    if (e.code === 'ArrowUp' || e.code === 'ArrowDown') { e.preventDefault(); if (!e.repeat) pickProp(e.code === 'ArrowDown' ? 1 : -1); return true; }
    return false;
  }
  // controller: LB / RB move between slots, d-pad up / down changes the prop
  function pad(just) {
    if (!canChoose()) return;
    if (just(4)) pickSlot(-1); else if (just(5)) pickSlot(1);
    else if (just(12)) pickProp(-1); else if (just(13)) pickProp(1);
  }
  panel.addEventListener('click', e => {
    const button = e.target.closest('[data-slot]'); if (!button || !(G.state === 'aim' && available())) return;
    if (G.charging) return;
    if (Daily.active || fixed) { selected = Number(button.dataset.slot); focusUntil = performance.now() + FOCUS_MS; draw(true); return; }
    const index = Number(button.dataset.slot);
    if (index !== selected) { selected = index; focusUntil = performance.now() + FOCUS_MS; draw(true); } else pickProp(1);
    canvas.focus({ preventScroll: true });
  });

  // ---------- panel and markers ----------
  let shown = '';
  function draw(force = false) {
    const slots = slotsFor(activeCourse.id), show = G.state === 'aim' && available() && slots;
    const l = show ? layout() : null;
    const hint = fixed ? 'challenge set' : Daily.active ? 'fixed for the shift' : G.padSeen ? 'LB / RB · d-pad' : coarsePointer.matches ? 'tap to change' : 'Tab · ↑ ↓';
    const share = (!Daily.active && !fixed) ? `<div class="dp-share"><button type="button" data-share="copy">Copy setup</button><button type="button" data-share="load">Load code</button></div><button type="button" class="dp-library" data-share="library">Setup library</button><div class="dp-status" role="status"></div>` : '';
    const html = !show ? '' : `<div class="dp-h">${Daily.active ? "TODAY'S SET" : 'SET DRESSING'}<small>${hint}</small></div>` + slots.map((s, i) =>
      `<button type="button" class="dp-slot" data-slot="${i}" aria-pressed="${i === selected}" data-prop="${l[s.id]}"><span>${i + 1} · ${s.name}</span><b>${NAMES[l[s.id]]}</b></button>`).join('') + share;
    if (html === shown && !force) return;
    shown = html; panel.innerHTML = html; controls.hidden = panel.hidden = !html;
    if (!html) toggle.setAttribute('aria-expanded', 'false');
    panel.toggleAttribute('data-fixed', !!Daily.active || !!fixed);
  }
  function update(t) {
    if (applied !== signature()) apply();
    draw();
    const show = G.state === 'aim' && available();
    const slots = slotsFor(activeCourse.id);
    for (const [id, set] of markerSets) if (id !== activeCourse.id) for (const m of set) if (m) m.group.visible = false;
    for (const [i, m] of markersFor(activeCourse.id).entries()) {
      if (!m) continue;
      const on = show && !!slots && i < slots.length;
      m.group.visible = on;
      if (!on) continue;
      const sel = i === selected, pulse = settings.motion ? 1 : 0.75 + 0.25 * Math.sin(t * 5);
      m.frame.material.color.setHex(sel ? 0xffd23f : 0xffffff);
      m.frame.material.opacity = sel ? 0.9 * pulse : 0.38;
      m.label.material.opacity = sel ? 1 : 0.6;
      m.label.scale.setScalar(sel ? 0.68 : 0.5);
    }
    if (RUN?.dress && (G.state === 'ragdoll' || G.state === 'rolling' || G.state === 'settle')) { checkRow(); checkWet(); }
  }

  // ---------- scoring ----------
  function pay(base, big, small, color, point) {
    const pts = Math.round(base * hypeMult() * CalledShot.mult());
    CalledShot.credit(pts);
    RUN.score += pts;
    if (point && !Replay.active) spawnText(point, big, small, color, true);
    return pts;
  }
  // a prop type paid for the first time this run: two different types pay DOUBLE BOOKING, all three FULL HOUSE
  function paidBy(type, point) {
    const d = RUN.dress;
    if (d.paid.includes(type)) return;
    d.paid.push(type);
    const at = point.clone().setY(point.y + 0.9);
    if (d.paid.length === 2) {
      d.double = pay(DOUBLE, 'DOUBLE BOOKING', 'two props in one run', '#c9a8ff', at);
    } else if (d.paid.length === 3) {
      d.full = pay(FULL_HOUSE, 'FULL HOUSE!', 'every prop in one run', '#ff8ad8', at);
      // the prop's own pop has just gone up this frame: the HUD has one pop line, so let it read first
      const pts = d.full; setTimeout(() => { if (RUN?.dress === d) HUD.pop(`FULL HOUSE · +${fmt(pts)}`, 'three different props in one run'); }, 900);
      if (AU.ctx) { AU.tone('triangle', 520, 1040, 0.08, 0.3); AU.tone('triangle', 660, 1320, 0.06, 0.3, 0.08); }
      Crowd.hype(0.12);
    }
  }
  function start() {
    if (!RUN) return;
    RUN.dress = dressed() ? { layout: { ...layout() }, bounces: 0, bouncePts: 0, restocked: 0, cleanup: 0, lastBounce: -1, slide: 0, slidePts: 0, sliding: false, last: null, sign: 0, springPts: 0, lastSpring: -1, barrelPts: 0, paid: [], double: 0, full: 0 } : null;
  }
  // called for every rider impact: a mattress contact pops the rider back up and pays the next bounce
  function hit(surf, v, point) {
    const d = RUN?.dress;
    if (!d) return;
    if (surf === SURF_SPRING && G.simT - d.lastSpring > 0.45 && G.state === 'ragdoll') {
      d.lastSpring = G.simT;
      d.springPts += pay(900, 'SPRING LOADED!', 'catapulted off springboard', '#ffda46', point.clone().setY(point.y + 0.45));
      for (const k of ORDER) { const b = RB[k], lv = b.linvel(); b.setLinvel({ x: lv.x * 1.15, y: Math.max(lv.y, 9.2), z: lv.z + 2.2 }, true); }
      if (AU.ctx) AU.tone('triangle', 220, 880, 0.16, 0.28);
      Crowd.hype(0.08);
      HUD.pop('SPRING LOADED', 'catapulted off the springboard');
      paidBy('spring', point);
      return;
    }
    if (surf === SURF_BARREL && !d.barrelPts && v > 3.2 && G.state === 'ragdoll') {
      d.barrelPts = pay(1100, 'BOOM!', 'stunt barrel blast', '#ff6a33', point.clone().setY(point.y + 0.55));
      for (const k of ORDER) {
        const b = RB[k], p = b.translation(), dx = p.x - point.x, dz = p.z - point.z, dist = Math.max(0.2, Math.hypot(dx, dz));
        b.applyImpulse({ x: (dx / dist) * 5.2 * b.mass(), y: 6.5 * b.mass(), z: (dz / dist) * 5.2 * b.mass() }, true);
      }
      if (!settings.motion) spawnDust(point, 18, 6, 0xff7733);
      Lighting.flash?.(point, 0xff5a22, 3.2, 0.3);
      if (AU.ctx) AU.compoundDrop(11);
      Crowd.hype(0.11);
      HUD.pop('STUNT BARREL!', 'blast wave launch');
      paidBy('barrel', point);
      return;
    }
    if (surf !== SURF_MATTRESS || G.simT - d.lastBounce < 0.35) return;
    // each pop is lower than the fall that caused it, so a bounce chain dies out (about four from a big drop)
    const dv = v / surf.hard;
    if (dv < 3.5 || d.bounces >= BOUNCE_PAID) return;
    d.lastBounce = G.simT;
    d.bounces++;
    const n = Math.min(d.bounces, BOUNCE_MAX);
    d.bouncePts += pay(BOUNCE * n, pick(['BOING!', 'BOINNG!', 'SPROING!']), `bounce ×${d.bounces}`, '#9fe7ff', point.clone().setY(point.y + 0.4));
    const pop = Math.min(dv * 0.78, 6.5);
    for (const k of ORDER) { const b = RB[k], lv = b.linvel(); if (lv.y < pop) b.setLinvel({ x: lv.x, y: pop, z: lv.z }, true); }
    if (AU.ctx) { AU.tone('sine', 180, 520, 0.12, 0.22); AU.tone('triangle', 260, 760, 0.05, 0.18, 0.03); }
    Crowd.hype(0.05);
    if (d.bounces === 1) { HUD.pop('BOUNCE HOUSE', 'the mattress throws you back up'); paidBy('mattress', point); }
  }
  // the cart row: how many carts have been shoved out of line (or tipped), checked each frame of the run
  const _q = new THREE.Quaternion(), _up = V3();
  function checkRow() {
    const d = RUN.dress;
    if (d.cleanup) return;
    const rows = new Map();
    for (const e of entries) {
      if (e.prop !== 'carts' || !e.body?.isEnabled()) continue;
      const t = e.body.translation(), r = e.body.rotation();
      _up.set(0, 1, 0).applyQuaternion(_q.set(r.x, r.y, r.z, r.w));
      const moved = Math.hypot(t.x - e.spawn.x, t.z - e.spawn.z) > 0.7 || _up.y < 0.6, tipped = _up.y < 0.35;
      const row = rows.get(e.slot) || { moved: 0, tipped: 0, at: V3() };
      row.moved += moved; row.tipped += tipped; row.at.set(t.x, t.y + 1.2, t.z);
      rows.set(e.slot, row);
    }
    for (const row of rows.values()) {
      if (!d.restocked && row.moved >= 3) {
        d.restocked = pay(RESTOCK, 'RE-STOCKED!', 'cart row scattered', '#ffb23f', row.at.clone());
        HUD.pop(`RE-STOCKED · +${fmt(d.restocked)}`, 'cart row scattered');
        paidBy('carts', row.at);
        if (AU.ctx) AU.clang(6);
        Crowd.hype(0.08);
      }
      if (d.restocked && !d.cleanup && row.tipped >= CART_COUNT) {
        d.cleanup = pay(CLEANUP, 'CLEAN-UP, AISLE 4', 'every cart on its side', '#ffd23f', row.at.clone().setY(row.at.y + 0.5));
        Crowd.hype(0.06);
      }
    }
  }

  // the wet floor: distance the pelvis slides across the spill, paid once when the slide ends, plus the sign
  function checkWet() {
    const d = RUN.dress;
    for (const e of entries) {
      if (e.prop !== 'wet' || !e.body?.isEnabled()) continue;
      if (e.pr.sign && !d.sign) {
        const r = e.body.rotation(); _up.set(0, 1, 0).applyQuaternion(_q.set(r.x, r.y, r.z, r.w));
        if (_up.y < 0.45) { const t = e.body.translation(), at = V3(t.x, t.y + 1, t.z); d.sign = pay(SIGN_PTS, 'IGNORED THE SIGN', 'caution sign down', '#ffd21f', at); if (AU.ctx) AU.clang(2); paidBy('wet', at); }
      }
    }
    if (d.slidePts || G.state === 'rolling') return;   // only the thrown rider slides, never a seated one rolling through
    // one slide state for the whole layout: on any spill counts, so the other spills never cut a slide short
    const p = RB.pelvis.translation(), v = RB.pelvis.linvel(), speed = Math.hypot(v.x, v.z);
    const inside = entries.some(e => {
      const w = e.pr.wet;
      return w && e.prop === 'wet' && e.body?.isEnabled() && p.x > w.x0 && p.x < w.x1 && p.z > w.z0 && p.z < w.z1 && p.y < w.y + 0.55;
    });
    if (inside && speed > 0.4) {
      if (d.last) d.slide += Math.hypot(p.x - d.last.x, p.z - d.last.z);
      d.last = { x: p.x, z: p.z }; d.sliding = true;
    } else if (d.sliding) {
      d.sliding = false; d.last = null;
      if (d.slide >= SLIDE_MIN) {
        const m = Math.min(d.slide, SLIDE_MAX);
        d.slidePts = pay(SLIDE_PER_M * m, "SLIP 'N' SLIDE", `${m.toFixed(1)} m on the wet floor`, '#8fd0ff', V3(p.x, p.y + 0.6, p.z));
        HUD.pop(`SLIP 'N' SLIDE · +${fmt(d.slidePts)}`, `${m.toFixed(1)} m on the wet floor`);
        paidBy('wet', V3(p.x, p.y, p.z));
        if (AU.ctx) AU.tone('sine', 900, 260, 0.08, 0.35);
        Crowd.hype(0.06);
      } else d.slide = 0;
    }
  }

  // the report section: the layout and what each prop paid
  function reportRows() {
    const d = RUN?.dress; if (!d) return '';
    const slots = slotsFor(activeCourse.id) || [];
    const placed = slots.map((s, i) => d.layout[s.id] && d.layout[s.id] !== 'none' ? `${i + 1} ${NAMES[d.layout[s.id]].toLowerCase()}` : '').filter(Boolean);
    const row = (what, sub, pts, color) => `<div class="row dress"><div class="dot" style="background:${color}"></div><div><span>${what}</span><small>${sub}</small></div><div class="p">+${fmt(pts)}</div></div>`;
    let html = `<div class="row dress layout"><div class="dot" style="background:#9fb3cf"></div><div><span>Layout · ${placed.join(' · ')}</span><small>dressed runs keep their own course best and ghost</small></div><div class="p"></div></div>`;
    const hasMattress = Object.values(d.layout).includes('mattress'), hasCarts = Object.values(d.layout).includes('carts');
    if (hasMattress) html += row(d.bounces ? `Bounce house · ${d.bounces} bounce${d.bounces > 1 ? 's' : ''}` : 'Mattress unused', d.bounces ? `600 × bounce number, up to ×${BOUNCE_MAX}` : 'land on it to bounce: each one pays more', d.bouncePts, '#9fe7ff');
    if (hasCarts) html += row(d.restocked ? 'Re-stocked' : 'Cart row untouched', d.restocked ? 'three or more carts knocked out of line' : 'knock three carts out of line for 2,500', d.restocked, '#ffb23f');
    if (d.cleanup) html += row('Clean-up, aisle 4', 'all four carts on their sides', d.cleanup, '#ffd23f');
    if (Object.values(d.layout).includes('wet')) html += row(d.slidePts ? `Slip 'n' slide · ${Math.min(d.slide, SLIDE_MAX).toFixed(1)} m` : 'Wet floor dry', d.slidePts ? `${SLIDE_PER_M} a metre slid on the spill, up to ${SLIDE_MAX} m` : `slide ${SLIDE_MIN} m or more across the spill for ${SLIDE_PER_M} a metre`, d.slidePts, '#8fd0ff');
    if (d.sign) html += row('Ignored the sign', 'caution sign knocked over', d.sign, '#ffd21f');
    if (d.springPts) html += row('Spring loaded', 'catapulted off springboard', d.springPts, '#ffda46');
    if (d.barrelPts) html += row('Stunt barrel', 'blast wave launch', d.barrelPts, '#ff6a33');
    if (d.double) html += row('Double booking', 'two different props paid in one run', d.double, '#c9a8ff');
    if (d.full) html += row('Full house', 'three different props paid', d.full, '#ff8ad8');
    else if (new Set(Object.values(d.layout).filter(p => p !== 'none')).size >= 2 && !d.double) html += row('Set piece missed', `two different props paying in one run add ${fmt(DOUBLE)}; all three add ${fmt(FULL_HOUSE)} more`, 0, '#c9a8ff');
    return html;
  }

  // a short description of a shift's set for the Daily card, or '' when the course has no slots
  function describe(date, id) {
    const slots = slotsFor(id); if (!slots) return '';
    const l = dailyLayout(date, id);
    return slots.map((s, i) => l[s.id] !== 'none' ? `${i + 1} ${NAMES[l[s.id]].toLowerCase()}` : '').filter(Boolean).join(' · ');
  }

  function encode(id = activeCourse.id) {
    const slots = slotsFor(id); if (!slots) return '';
    const l = layout(id);
    return `FFSET1:${id}:${slots.map(s => l[s.id] || 'none').join(',')}`;
  }
  // FFSET1 carries props only. FFSET2 also carries the ride and unlocked rule changes.
  function encodeFull(id = activeCourse.id, ride = Vehicles.current.id, mods = Mutators.active()) {
    const slots = slotsFor(id);
    if (!slots) return '';
    const props = layout(id);
    const ordered = Mutators.ORDER.filter(m => mods.includes(m));
    return `FFSET2:${id}:${ride}:${ordered.join(',') || '-'}:${slots.map(s => props[s.id] || 'none').join(',')}`;
  }
  function decode(code) {
    const parts = String(code ?? '').trim().split(':');
    const v2 = parts[0] === 'FFSET2';
    if ((!v2 && parts[0] !== 'FFSET1') || parts.length !== (v2 ? 5 : 3)) return { ok: false, reason: 'Invalid setup code format.' };
    const course = parts[1], slots = slotsFor(course);
    if (!slots) return { ok: false, reason: 'Unknown course in setup code.' };
    const props = parts[v2 ? 4 : 2].split(',');
    if (props.length !== slots.length || props.some(p => !PROPS_ORDER.includes(p))) return { ok: false, reason: 'Invalid prop in setup code.' };
    const out = {};
    slots.forEach((s, i) => { out[s.id] = props[i]; });
    if (!v2) return { ok: true, course, layout: out };
    const ride = parts[2], mods = parts[3] === '-' ? [] : parts[3].split(',');
    if (!Vehicles.list().some(r => r.id === ride) || (COURSES[course].ride && COURSES[course].ride !== ride))
      return { ok: false, reason: 'Invalid ride for this course.' };
    if (new Set(mods).size !== mods.length || mods.some(m => !Object.hasOwn(Mutators.LIST, m)))
      return { ok: false, reason: 'Invalid mutator in setup code.' };
    return { ok: true, course, layout: out, ride, mods: Mutators.ORDER.filter(m => mods.includes(m)) };
  }
  function feedback(message) {
    const status = panel.querySelector('.dp-status');
    if (status) status.textContent = message;
  }
  // Shared setups never override fixed rules, locked rides, or locked mutators.
  function setupAllowed(fromLink = false) {
    return (G.state === 'aim' || (fromLink && G.state === 'title')) && !G.charging &&
      !isSafety() && !Daily.active && !Career.active && !Career.viewing && !Iron.active &&
      !Tutorial.active && !Circuit.active && !fixed &&
      !(typeof Studio !== 'undefined' && Studio.active) &&
      !(typeof Party !== 'undefined' && Party.active) &&
      !(typeof LaneParty !== 'undefined' && LaneParty.active) &&
      !(typeof Dispatch !== 'undefined' && Dispatch.active) &&
      !(typeof Drill !== 'undefined' && Drill.active);
  }
  function loadSetup(code, fromLink = false) {
    const res = decode(code);
    if (!res.ok) { feedback(res.reason); return res; }
    if (!setupAllowed(fromLink)) return { ok: false, reason: 'Setups are available in free Crash Arcade.' };
    if (res.ride && Vehicles.locked(res.ride, Unlocks.stars(), false))
      return { ok: false, reason: 'This ride is still locked.' };
    if (res.mods?.some(m => Mutators.locked(m))) return { ok: false, reason: 'This setup uses a locked mutator.' };
    if (res.mods && !Mutators.set(res.mods, !fromLink)) return { ok: false, reason: 'These rules cannot be changed right now.' };
    if (fromLink) sharedLayout = { id: res.course, layout: res.layout };
    else { sharedLayout = null; layouts[res.course] = res.layout; save(); }
    selected = 0;
    chooseCourse(res.course, true, false);
    if (res.ride) chooseRide(res.ride, !fromLink);
    // Rebuild from the complete setup, even when the course and ride did not change.
    if (G.state === 'aim') startRun();
    else { buildPhysics(); positionIdleRider(); apply(true); Ghost.reset(); updateHudCourse(); }
    draw(true);
    feedback('Setup loaded');
    return res;
  }

  // Named setups are small codes, kept separately from the active layout.
  const LIBRARY = 'ff-setups-v1', MAX_SETUPS = 12;
  let dialog = null;
  function readLibrary() {
    try {
      const raw = JSON.parse(localStorage.getItem(LIBRARY) || '[]');
      return Array.isArray(raw) ? raw.filter(e => e && typeof e.name === 'string' && e.name.length <= 36 &&
        typeof e.code === 'string' && decode(e.code).ok).slice(0, MAX_SETUPS) : [];
    } catch { return []; }
  }
  function writeLibrary(items) {
    try { localStorage.setItem(LIBRARY, JSON.stringify(items)); return true; }
    catch { return false; }
  }
  function libraryDialog() {
    if (dialog) return dialog;
    dialog = document.createElement('dialog');
    dialog.id = 'setup-library';
    dialog.setAttribute('aria-labelledby', 'setup-library-title');
    dialog.innerHTML = `<div class="sl-heading"><div><small>SET DRESSING</small><h2 id="setup-library-title">Setup library</h2></div>
      <button type="button" data-sl="close" aria-label="Close setup library">×</button></div>
      <p>Save your course, ride, rules and props together.</p>
      <div class="sl-save"><label for="setup-name">Setup name</label><input id="setup-name" maxlength="36" placeholder="e.g. Plaza spring run">
      <button type="button" data-sl="save">Save current setup</button></div>
      <div class="sl-list" aria-label="Saved setups"></div>
      <details class="sl-share"><summary>Share or import</summary>
        <label for="setup-code">Setup code or link</label><textarea id="setup-code" rows="2" maxlength="512" spellcheck="false"></textarea>
        <div><button type="button" data-sl="code">Copy code</button><button type="button" data-sl="link">Copy link</button>
        <button type="button" data-sl="load">Load code</button></div>
      </details><p class="sl-status" role="status"></p>`;
    document.body.append(dialog);
    const name = dialog.querySelector('#setup-name'), code = dialog.querySelector('#setup-code');
    const list = dialog.querySelector('.sl-list'), status = dialog.querySelector('.sl-status');
    const say = msg => { status.textContent = msg; };
    function render() {
      const items = readLibrary();
      list.replaceChildren();
      if (!items.length) { const p = document.createElement('p'); p.textContent = 'No saved setups yet.'; list.append(p); }
      for (const item of items) {
        const row = document.createElement('div'), text = document.createElement('span');
        text.textContent = item.name;
        row.append(text);
        for (const [action, label] of [['use', 'Load'], ['delete', 'Delete']]) {
          const button = document.createElement('button'); button.type = 'button'; button.textContent = label;
          button.setAttribute('aria-label', label + ' ' + item.name);
          button.onclick = () => {
            if (action === 'use') {
              const result = loadSetup(item.code);
              if (!result.ok) say(result.reason); else { dialog.close(); feedback('Setup loaded'); }
            } else if (writeLibrary(readLibrary().filter(e => e.name !== item.name))) { render(); say('Setup deleted.'); }
            else say('Storage is unavailable.');
          };
          row.append(button);
        }
        list.append(row);
      }
    }
    dialog.addEventListener('keydown', e => e.stopPropagation());
    dialog.addEventListener('keyup', e => e.stopPropagation());
    dialog.addEventListener('click', async e => {
      const action = e.target.closest('[data-sl]')?.dataset.sl;
      if (!action) return;
      if (action === 'close') { dialog.close(); return; }
      if (action === 'save') {
        const label = name.value.trim().replace(/[\u0000-\u001f\u007f]/g, '');
        if (!label) { say('Enter a setup name.'); name.focus(); return; }
        const items = readLibrary(), existing = items.findIndex(e => e.name === label);
        if (existing < 0 && items.length >= MAX_SETUPS) { say('Delete a setup to make room.'); return; }
        const item = { name: label, code: encodeFull() };
        if (existing < 0) items.push(item); else items[existing] = item;
        if (!writeLibrary(items)) { say('Storage is unavailable.'); return; }
        name.value = ''; render(); say('Setup saved.'); return;
      }
      if (action === 'load') {
        let value = code.value.trim();
        try { if (/^https?:\/\//i.test(value)) value = new URL(value).searchParams.get('setup') || ''; } catch { value = ''; }
        const result = loadSetup(value);
        if (!result.ok) say(result.reason); else { dialog.close(); feedback('Setup loaded'); }
        return;
      }
      if (action === 'code' || action === 'link') {
        let value = encodeFull();
        if (action === 'link') {
          if (!/^https?:$/.test(location.protocol)) { say('Use Copy code in the offline game.'); return; }
          const url = new URL(location.href); url.search = ''; url.hash = ''; url.searchParams.set('setup', value); value = url.href;
        }
        code.value = value; code.focus(); code.select();
        try { await navigator.clipboard.writeText(value); say(action === 'link' ? 'Link copied.' : 'Code copied.'); }
        catch { say('Copy the selected text to share it.'); }
      }
    });
    dialog.addEventListener('close', () => { panel.querySelector('[data-share="library"]')?.focus({ preventScroll: true }); });
    dialog.renderSetups = () => { name.value = ''; code.value = ''; say(''); render(); };
    return dialog;
  }
  function setupPad(just) {
    if (!dialog?.open) return false;
    if (just(1)) { dialog.close(); return true; }
    const focusable = [...dialog.querySelectorAll('button, input, textarea, summary')].filter(e => !e.disabled && e.getClientRects().length);
    const i = focusable.indexOf(document.activeElement);
    if (just(12) || just(14)) focusable[(i - 1 + focusable.length) % focusable.length]?.focus();
    else if (just(13) || just(15)) focusable[(i + 1) % focusable.length]?.focus();
    else if (just(0)) document.activeElement?.click();
    return true;
  }
  panel.addEventListener('click', async e => {
    const shareBtn = e.target.closest?.('[data-share]'); if (!shareBtn || !canChoose()) return;
    if (shareBtn.dataset.share === 'library') {
      const d = libraryDialog(); d.renderSetups(); d.showModal(); d.querySelector('#setup-name').focus(); return;
    }
    if (shareBtn.dataset.share === 'copy') {
      const code = encodeFull();
      try { await navigator.clipboard.writeText(code); feedback('Setup code copied'); }
      catch { prompt('Copy setup code', code); }
    } else {
      const code = prompt('Paste a setup code (FFSET1 or FFSET2)');
      if (code && canChoose()) {
        let value = code.trim();
        try { if (/^https?:\/\//i.test(value)) value = new URL(value).searchParams.get('setup') || ''; } catch { value = ''; }
        const result = loadSetup(value); if (!result.ok) feedback(result.reason);
      }
    }
    canvas.focus({ preventScroll: true });
  });
  function openShared() {
    const code = new URLSearchParams(location.search).get('setup');
    if (!code || location.hash) return;
    const result = loadSetup(code, true);
    if (result.ok) return;
    const notice = document.createElement('div');
    notice.id = 'setup-link-notice'; notice.setAttribute('role', 'status');
    const label = document.createElement('span'); label.textContent = result.reason;
    const close = document.createElement('button'); close.type = 'button'; close.textContent = 'Dismiss';
    close.onclick = () => notice.remove();
    notice.append(label, close); document.body.append(notice);
  }

  install('plaza');
  return {
    retire(id) {
      markerSets.delete(id);
      for (let i = entries.length - 1; i >= 0; i--) if (entries[i].course === id) entries.splice(i, 1);
    },
    DAILY_PROPS, encode, encodeFull, decode, loadSetup, setupPad, openShared, name: prop => NAMES[prop],
    describe, dailyLayout,fixSet(value){fixed=value;},
    SLOTS, PROPS: PROPS_ORDER, available, dressed, suffix, layout, view, wants, attach, apply, start, hit, update, key, pad, draw, reportRows,
    pickSlot, pickProp, get selected() { return selected; }, entries, get markers() { return markersFor(activeCourse.id); }, ensure,
    set(courseId, value) { Object.assign(layouts[courseId] ||= {}, value); save(); apply(); updateHudCourse?.(); },   // the Arcade layout (a shift's set is fixed)
  };
})();
