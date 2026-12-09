// ================= SET DRESSING (Arcade, Civic Center Steps) =================
// While aiming you can dress the set: three marked slots on the course each take a mattress, a nested row of
// shopping carts, or nothing. Tab (LB/RB on a controller) picks a slot, ↑/↓ (the d-pad) picks the prop, and on a
// touch screen you tap the slot in the panel. The layout stays put between retries, so only the launch changes.
// Each prop scores its own interaction:
//   - Mattress: every bounce off it pops the rider back up and pays BOING ×n (600 × n, up to ×4; six bounces at most).
//   - Cart row: knock three of the four carts out of line for RE-STOCKED (2,500); tip all four for CLEAN-UP,
//     AISLE 4 (1,500 more).
// Dressed runs keep their own best score, challenge clears and ghost (the record key gains "+dressed"), so a
// mattress can't pad the plain course record. Off in Safety, Career, Daily Shift and the tutorial.
const Dressing = (() => {
  const STORE = 'ff-dressing-v1';
  const PROPS_ORDER = ['none', 'mattress', 'carts'];
  const NAMES = { none: 'Empty', mattress: 'Mattress', carts: 'Cart row' };
  // Slots come from where riders actually land (pelvis at first touchdown over 63 launches on this course):
  // no-bail and early bails come down on the halfway landing; hucks at 0.55–0.8 charge first touch down around
  // z 10–13 on the plaza floor; full-charge flips reach z 17–19 by the bollards.
  const SLOTS = {
    plaza: [
      { id: 'landing', name: 'Halfway landing', x: -1.6, z: 0.14 },
      { id: 'floor', name: 'Plaza floor', x: -1.25, z: 11.9 },
      { id: 'bollards', name: 'By the bollards', x: -1.0, z: 17.9 },
    ],
  };
  const SURF_MATTRESS = { name: 'Mattress', hard: 0.22, dress: 'mattress' };
  const SURF_CARTS = { name: 'Cart row', hard: 0.75, metal: true, dress: 'carts' };
  const BOUNCE = 600, BOUNCE_MAX = 4, BOUNCE_PAID = 6, RESTOCK = 2500, CLEANUP = 1500;
  const CART_GAP = 0.36, CART_COUNT = 4;

  let layouts = {};
  try { layouts = JSON.parse(localStorage.getItem(STORE)) || {}; } catch { layouts = {}; }
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify(layouts)); } catch {} };
  const slotsFor = id => SLOTS[id] || null;
  function layout(id = activeCourse.id) {
    const slots = slotsFor(id); if (!slots) return null;
    const l = layouts[id] ||= {};
    for (const s of slots) if (!PROPS_ORDER.includes(l[s.id])) l[s.id] = 'none';
    return l;
  }
  let selected = 0, focusUntil = 0;
  const FOCUS_MS = 2600;   // after a change the aim camera looks at the slot for this long, then returns to the cart
  const entries = [];     // every prop that could stand in a slot: { course, slot, prop, pr, body, spawn }
  const markers = [];     // per slot: { group, frame, label }
  const panel = $('dress-panel');

  const available = () => !!slotsFor(activeCourse.id) && !isSafety() && !Career.active && !Daily.active && !Iron.active && !Tutorial.active;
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
      swap.set(paint.frame, std(0xb9c1c9, 0.34, 0.9));
      swap.set(paint.accent, std(0x2f67b0, 0.58, 0.05));
      cartParts = cartGroup.children.filter(c => c.isMesh || c.isInstancedMesh).map(c => {
        const copy = c.clone();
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
  function install(id) {
    const slots = slotsFor(id), cached = courseCache.get(id);
    if (!slots || !cached || cached.dressing) return;
    cached.dressing = true;
    const ground = (x, z) => COURSES[id].groundAt(x, z);
    slots.forEach((slot, index) => {
      for (const [prop, build] of [['mattress', buildMattress], ['carts', buildCarts]]) {
        for (const pr of build(cached.group, slot, ground(slot.x, slot.z))) {
          pr.dress = { course: id, slot: slot.id, prop };
          cached.props.push(pr);
          entries.push({ course: id, slot: slot.id, prop, pr, body: null, spawn: pr.pos.clone(), rotY: pr.rotY });
        }
      }
      markers[index] = marker(cached.group, slot, index, ground(slot.x, slot.z));
    });
  }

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
    const slot = slots[slotIndex], i = PROPS_ORDER.indexOf(l[slot.id]);
    l[slot.id] = PROPS_ORDER[(i + step + PROPS_ORDER.length) % PROPS_ORDER.length];
    save(); apply(); focusUntil = performance.now() + FOCUS_MS;
    if (AU.ctx) l[slot.id] === 'none' ? AU.tone('sine', 300, 200, 0.05, 0.1) : AU.tone('triangle', 440, 880, 0.07, 0.12);
    updateHudCourse(); Ghost.reset();
    draw(true);
  }
  // where the aim camera should look while the player is dressing: the selected slot, or null
  function view() {
    if (G.state !== 'aim' || !available() || performance.now() > focusUntil || G.charging) return null;
    const slot = slotsFor(activeCourse.id)[selected];
    return { x: slot.x, y: COURSES[activeCourse.id].groundAt(slot.x, slot.z), z: slot.z };
  }
  const canChoose = () => G.state === 'aim' && !G.charging && available();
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
    const button = e.target.closest('[data-slot]'); if (!button || !canChoose()) return;
    const index = Number(button.dataset.slot);
    if (index !== selected) { selected = index; focusUntil = performance.now() + FOCUS_MS; draw(true); } else pickProp(1);
    canvas.focus({ preventScroll: true });
  });

  // ---------- panel and markers ----------
  let shown = '';
  function draw(force = false) {
    const slots = slotsFor(activeCourse.id), show = G.state === 'aim' && available() && slots;
    const l = show ? layout() : null;
    const html = !show ? '' : `<div class="dp-h">SET DRESSING<small>${G.padSeen ? 'LB / RB · d-pad' : coarsePointer.matches ? 'tap to change' : 'Tab · ↑ ↓'}</small></div>` + slots.map((s, i) =>
      `<button type="button" class="dp-slot" data-slot="${i}" aria-pressed="${i === selected}" data-prop="${l[s.id]}"><span>${i + 1} · ${s.name}</span><b>${NAMES[l[s.id]]}</b></button>`).join('');
    if (html === shown && !force) return;
    shown = html; panel.innerHTML = html; panel.hidden = !html;
  }
  function update(t) {
    if (applied !== signature()) apply();
    draw();
    const show = G.state === 'aim' && available();
    const slots = slotsFor(activeCourse.id);
    for (const [i, m] of markers.entries()) {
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
    if (RUN?.dress && (G.state === 'ragdoll' || G.state === 'rolling' || G.state === 'settle')) checkRow();
  }

  // ---------- scoring ----------
  function pay(base, big, small, color, point) {
    const pts = Math.round(base * hypeMult() * CalledShot.mult());
    CalledShot.credit(pts);
    RUN.score += pts;
    if (point && !Replay.active) spawnText(point, big, small, color, true);
    return pts;
  }
  function start() {
    if (!RUN) return;
    RUN.dress = dressed() ? { layout: { ...layout() }, bounces: 0, bouncePts: 0, restocked: 0, cleanup: 0, lastBounce: -1 } : null;
  }
  // called for every rider impact: a mattress contact pops the rider back up and pays the next bounce
  function hit(surf, v, point) {
    const d = RUN?.dress;
    if (!d || surf !== SURF_MATTRESS || G.simT - d.lastBounce < 0.35) return;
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
    if (d.bounces === 1) HUD.pop('BOUNCE HOUSE', 'the mattress throws you back up');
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
        if (AU.ctx) AU.clang(6);
        Crowd.hype(0.08);
      }
      if (d.restocked && !d.cleanup && row.tipped >= CART_COUNT) {
        d.cleanup = pay(CLEANUP, 'CLEAN-UP, AISLE 4', 'every cart on its side', '#ffd23f', row.at.clone().setY(row.at.y + 0.5));
        Crowd.hype(0.06);
      }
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
    return html;
  }

  install('plaza');
  return {
    SLOTS, PROPS: PROPS_ORDER, available, dressed, suffix, layout, view, wants, attach, apply, start, hit, update, key, pad, draw, reportRows,
    pickSlot, pickProp, get selected() { return selected; }, entries, markers,
    set(courseId, value) { const l = layout(courseId); Object.assign(l, value); save(); apply(); updateHudCourse?.(); },
  };
})();
