// ================= BREAKABLE GLASS (mall + airport) =================
// A pane is a fixed prop: solid to a slow push, gone when the cart or the rider meets it fast. The break is decided
// before the physics step, from the approach speed into the pane, so a hard hit carries on through instead of
// bouncing off a sheet that is about to vanish. A broken pane hands out up to five chunks from a shared pool of
// physics bodies (three panes' worth at most, so a big smash costs at most fifteen small bodies), and throws a spray
// of shards. The spray is a pure function of time since the break: it lands, stays on the floor as debris, and a
// replay shows it at whatever moment the slider is on. Chunks and panes are props, so the replay records them.
const GLASS_SURF = { name: 'Glass', hard: 1.1, glass: true };
const GLASS_SPEED = 4, GLASS_CHUNKED_MAX = 3, GLASS_SPRAY = 30;
// SMASH points per pane (Arcade only), the big shop window worth the most; a rider part through a pane takes a light cut
const GLASS_POINTS = 450, GLASS_WINDOW_POINTS = 1500, GLASS_CUT = 0.45;
// Courses are cached. Keep the pane registry, chunk pool and event stream local to their scene.
function createGlass(wallLabel = 'shop window', wallKey = 'window') {
  const PER_PANE = 5, POOL = PER_PANE * GLASS_CHUNKED_MAX, SPRAY_MAX = 320;
  const panes = new Map(), pool = [];
  let broken = [], sprays = [], chunked = 0, nextSlot = 0, sprayMesh = null, sprayCount = 0, mat = null, chunkMat = null;
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _e = new THREE.Euler(), _v = new THREE.Vector3();
  const materials = () => {
    mat ??= new THREE.MeshStandardMaterial({ color: 0xcfeeff, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.24, depthWrite: false, envMapIntensity: 1.12, side: THREE.FrontSide });
    chunkMat ??= new THREE.MeshStandardMaterial({ color: 0xd8f3ff, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.5, depthWrite: false, envMapIntensity: 1.8, side: THREE.DoubleSide, forceSinglePass: true });
  };

  // a pane: width along its local x, height along local y, thickness along local z (its normal). ry turns it about
  // the vertical, rz tilts it in its own plane (a balustrade following the escalator's slope)
  function pane({ key, x, y, z, w, h, ry = 0, rz = 0, thick = 0.03, area }) {
    materials();
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, rz, 'YXZ'));
    const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, rz));
    const mesh = new THREE.Group();
    const sheet = new THREE.Mesh(new THREE.BoxGeometry(w, h, thick), mat); sheet.rotation.z = rz; sheet.renderOrder = 2;
    // a faint bright edge along the top, so the sheet reads as glass from any angle
    const edge = new THREE.Mesh(new THREE.BoxGeometry(w, 0.025, thick * 1.6), chunkMat); edge.position.y = h / 2; sheet.add(edge);
    mesh.add(sheet); courseGroup.add(mesh);
    const pr = { mesh, pos: V3(x, y, z), rotY: ry, surf: GLASS_SURF, fixed: true, glass: key,
      colliders: [{ d: () => RAPIER.ColliderDesc.cuboid(w / 2, h / 2, thick / 2 + 0.01).setRotation({ x: tilt.x, y: tilt.y, z: tilt.z, w: tilt.w }), m: 1, friction: 0.3, rest: 0.05 }] };
    PROPS.push(pr);
    const ax = V3(1, 0, 0).applyQuaternion(q), ay = V3(0, 1, 0).applyQuaternion(q), az = V3(0, 0, 1).applyQuaternion(q);
    panes.set(key, { key, c: V3(x, y, z), w, h, thick, q, ax, ay, az, area: area ?? w * h, pr, body: null, broken: false, t: 0, slots: [], spray: [] });
    return sheet;  // applied safety markings go away with their own pane
  }

  // the shared chunk pool: a few shard shapes and sizes, parked out of sight until a pane needs them
  function chunkPool() {
    courseGroup.addEventListener('retire', () => {
      panes.clear(); pool.length = 0;
      fissures = sprayMesh = null;
    });
    materials();
    for (let i = 0; i < POOL; i++) {
      const s = 0.32 + (i % 5) * 0.09, shape = new THREE.Shape();
      const k = i % 3;
      if (k === 0) { shape.moveTo(-s / 2, -s / 2); shape.lineTo(s / 2, -s * 0.35); shape.lineTo(-s * 0.1, s / 2); }
      else if (k === 1) { shape.moveTo(-s / 2, -s * 0.4); shape.lineTo(s / 2, -s / 2); shape.lineTo(s * 0.4, s * 0.3); shape.lineTo(-s * 0.3, s / 2); }
      else { shape.moveTo(-s / 2, 0); shape.lineTo(0, -s / 2); shape.lineTo(s / 2, s * 0.1); shape.lineTo(s * 0.05, s / 2); }
      shape.closePath();
      const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: false }).translate(0, 0, -0.01);
      const mesh = new THREE.Mesh(geo, chunkMat); mesh.visible = false; mesh.castShadow = false; courseGroup.add(mesh);
      const pr = { mesh, pos: V3(0, -40 - i, 0), rotY: 0, surf: GLASS_SURF, glassChunk: i,
        colliders: [{ d: () => RAPIER.ColliderDesc.cuboid(s * 0.36, s * 0.36, 0.012), m: 0.5, friction: 0.5, rest: 0.15 }] };
      PROPS.push(pr);
      pool.push({ pr, body: null, size: s, pane: null });
    }
  }

  // The first solid tap leaves a star fracture. It never changes the
  // threshold for a clean break or uses the simulation's random stream.
  // Limit the whole registry to one dynamic line buffer per active venue.
  let fissures = null, shownCracks = null, lastCrackFrame = -1;
  function surfacePoint(p, point) {
    const offset = _v.copy(point || p.c).sub(p.c);
    return p.c.clone().addScaledVector(p.ax, clamp(offset.dot(p.ax), -p.w/2, p.w/2))
      .addScaledVector(p.ay, clamp(offset.dot(p.ay), -p.h/2, p.h/2))
      .addScaledVector(p.az, (offset.dot(p.az) > 0 ? 1 : -1) * (p.thick/2 + .004));
  }
  function crack(p, at, vel) {
    if (p.crack) return;
    const marks = sprays.fractures ??= [];
    const r = seededRandom('pane:'+p.key), lines = [];
    const offset = _v.copy(at).sub(p.c);
    const x = offset.dot(p.ax), y = offset.dot(p.ay);
    const vx = vel ? p.ax.dot(vel) : 0, vy = vel ? p.ay.dot(vel) : 0;
    const travel = Math.atan2(vy, vx), bias = Math.min(1, Math.hypot(vx, vy) / 6);
    const size = Math.min(.94, .53 * Math.min(p.w, p.h));
    // Stop each ray at the first edge. Clamping both coordinates separately
    // would paint an extra line along the frame for a glancing blow.
    const reach = (a, d, half) => d ? Math.max(0, (Math.sign(d) * half - a) / d) : Infinity;
    const write = (u, v) => lines.push(..._p.copy(at).addScaledVector(p.ax, u-x).addScaledVector(p.ay, v-y).toArray());
    function segment(u, v, angle, length) {
      const dx = Math.cos(angle), dy = Math.sin(angle);
      const dist = Math.min(length, reach(u, dx, p.w/2), reach(v, dy, p.h/2));
      if (dist > 0) { write(u,v); write(u + dx*dist, v + dy*dist); }
      return dist < length;
    }
    for (let i=0; i<9; i++) {
      let u=x, v=y;
      const angle = (i+r()*.58)*2*Math.PI/9, along = Math.cos(angle-travel)*bias;
      for (let j=0; j<4; j++) {
        const a = angle + r()*.58-.29 + bias*.22*Math.sin(travel-angle)*j;
        const d = size*(.065+r()*.19)*(1+.6*along);
        if (segment(u,v,a,d)) break;
        u += Math.cos(a)*d; v += Math.sin(a)*d;
        if (j===1 || j===2) {
          const turn = bias>.1 ? Math.sign(Math.sin(travel-a)) || 1 : (i+j)%2 ? 1 : -1;
          segment(u,v,a + turn*(.45+r()*.4),d*(.45+r()*.3));
        }
      }
    }
    p.crack={t:G.simT,until:Infinity,lines};marks.push(p.crack);
  }
  function drawCracks(events,t) {
    if(!fissures)return;
    const marks=events?.fractures;
    if(!marks?.length||t==null){fissures.visible=false;shownCracks=null;return;}
    let flag=0;
    for(let i=0;i<marks.length;i++){
      const m=marks[i];
      if(m.t<=t&&t<m.until)flag|=1<<i;
    }
    if(shownCracks===marks && flag===lastCrackFrame)return;
    shownCracks=marks; lastCrackFrame=flag;
    const pos=fissures.geometry.attributes.position;
    let offset=0;
    for(const m of marks)if(m.t<=t&&t<m.until && offset+m.lines.length<=pos.array.length){
      pos.array.set(m.lines,offset);offset+=m.lines.length;
    }
    fissures.geometry.setDrawRange(0,offset/3);
    fissures.visible=offset>0;
    if(offset)pos.needsUpdate=true;
  }
  function initSpray() {
    const geoLines=new THREE.BufferGeometry();
    geoLines.setAttribute('position',new THREE.BufferAttribute(new Float32Array(54*6*24),3).setUsage(THREE.DynamicDrawUsage));
    fissures=new THREE.LineSegments(geoLines,new THREE.LineBasicMaterial({color:0xe8fcff,transparent:true,opacity:.91,depthWrite:false,toneMapped:false}));
    fissures.name='stress-lines';fissures.frustumCulled=false;fissures.visible=false;fissures.renderOrder=4;
    courseGroup.add(fissures);
    materials();
    const geo = new THREE.TetrahedronGeometry(1, 0);
    sprayMesh = new THREE.InstancedMesh(geo, chunkMat, SPRAY_MAX);
    sprayMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); sprayMesh.frustumCulled = false; sprayMesh.castShadow = false; sprayMesh.count = 0;
    courseGroup.add(sprayMesh);
  }

  // after every world rebuild (start, retry, course change): every pane whole and solid, every chunk parked
  function reset() {
    broken = []; sprays = []; chunked = 0; nextSlot = 0; sprayCount = 0;
    drawCracks(null,null);
    for (const p of panes.values()) { p.crack=null; p.broken = false; p.slots = []; p.spray = []; p.body = null; }
    for (const c of pool) { c.body = null; c.pane = null; }
    for (const pb of propBodies) {
      if (pb.pr.glass) { const p = panes.get(pb.pr.glass); p.body = pb.b; pb.b.setEnabled(true); pb.mesh.visible = true; }
      else if (pb.pr.glassChunk != null) { const c = pool[pb.pr.glassChunk]; c.body = pb.b; pb.b.setEnabled(false); pb.mesh.visible = false; }
    }
    if (sprayMesh) sprayMesh.count = 0;
  }

  // where a shard settles: a ballistic arc from its start until it meets the floor under it
  function seedSpray(p, n, vel, point) {
    // cosmetic only: a local seed, most shards leaving from around the strike and flung away from it
    const out = [], r = seededRandom('spray:' + p.key), R = (a, b) => a + r() * (b - a);
    const o = _v.copy(point).sub(p.c), hw = p.w / 2, hh = p.h / 2;
    const hu = o.dot(p.ax), hv = o.dot(p.ay);
    const side = vel ? Math.sign(vel.x * p.az.x + vel.y * p.az.y + vel.z * p.az.z) || 1 : (r() < 0.5 ? -1 : 1);
    const rad = 0.05 + 0.2 * Math.min(p.w, p.h);
    for (let i = 0; i < n; i++) {
      const hit = r() < 0.6;
      const lx = hit ? clamp(hu + R(-1, 1) * rad, -hw, hw) : R(-hw, hw), ly = hit ? clamp(hv + R(-1, 1) * rad, -hh, hh) : R(-hh, hh);
      const k = hit ? clamp(1 - Math.hypot(lx - hu, ly - hv) / (rad * 1.5), 0, 1) : 0;
      const s = p.c.clone().addScaledVector(p.ax, lx).addScaledVector(p.ay, ly);
      const v = V3(R(-1.2, 1.2), R(0.4, 2.6), R(-1.2, 1.2)).addScaledVector(p.az, side * R(1, 3.2) * (1 + 0.6 * k))
        .addScaledVector(p.ax, (lx - hu) * k * 1.5).addScaledVector(p.ay, (ly - hv) * k * 1.5);
      if (vel) v.addScaledVector(_v.set(vel.x, vel.y, vel.z), R(0.15, 0.4) * (1 + 0.5 * k));
      let tl = 0.6, g = 0;
      for (let k = 0; k < 3; k++) {
        const x = s.x + v.x * tl, z = s.z + v.z * tl;
        const a = -4.9, b = v.y, c = s.y - g - 0.01, d = b * b - 4 * a * c;
        tl = d > 0 ? (-b - Math.sqrt(d)) / (2 * a) : 0.6;
      }
      out.push({ s, v, tl: Math.max(0.05, tl), size: R(0.025, 0.07) * (1 - 0.35 * k), spin: V3(R(-14, 14), R(-14, 14), R(-14, 14)) });
    }
    return out;
  }

  function sound(big) {
    if (!AU.ctx) return;
    // the recorded shatter (a smaller pane sounds lighter and higher); the synth stands in until it has loaded
    if (SFX.play('glass', { gain: big ? 0.95 : 0.6, rate: big ? 1 : 1.18, vary: 0.08, cool: 0.06 })) return;
    AU.burst('highpass', 3200, 0.6, big ? 1 : 0.8, 0.12);
    AU.burst('bandpass', 5200, 2.5, 0.55, 0.28);
    AU.tone('triangle', 4200, 2600, 0.12, 0.09);
  }

  // break a pane: point is where it was struck, vel the striking body's velocity (both optional)
  const label = key => key.startsWith(wallKey) ? wallLabel : key.startsWith('esc') ? 'escalator glass' : `${key} glass`;
  function brk(key, point = null, vel = null, part = null) {
    const p = panes.get(key);
    if (!p || p.broken || !p.body) return false;
    const strike = surfacePoint(p, point);
    if (!p.crack) crack(p, strike, vel);
    p.crack.until=G.simT+(settings.motion?0:.076);
    p.broken = true; p.t = G.simT; broken.push(key);
    p.body.setEnabled(false); p.pr.mesh.visible = false;
    if (chunked < GLASS_CHUNKED_MAX) {
      chunked++;
      // Physical shards can hit the cart or rider. Isolate their stream
      // from cosmetic spray, sound and the next injury roll.
      const rng = seededRandom((balanceSeed ?? rulesSeed) + ':glass:' + activeCourse.id + ':' + key);
      const scatter = (lo, hi) => lo + rng() * (hi - lo);
      // spread the chunks over the pane, biggest shards to the biggest panes
      const cells = [[-0.3, 0.25], [0.3, 0.25], [0, 0], [-0.3, -0.25], [0.3, -0.25]];
      for (let j = 0; j < PER_PANE && nextSlot < pool.length; j++) {
        const c = pool[nextSlot++], [u, w] = cells[j];
        const at = p.c.clone().addScaledVector(p.ax, u * p.w).addScaledVector(p.ay, w * p.h);
        _q.copy(p.q).multiply(new THREE.Quaternion().setFromEuler(_e.set(scatter(-0.3, 0.3), scatter(-0.3, 0.3), scatter(0, Math.PI * 2))));
        const side = vel ? Math.sign(vel.x * p.az.x + vel.y * p.az.y + vel.z * p.az.z) || 1 : 1;
        const lv = V3(scatter(-0.8, 0.8), scatter(0.2, 1.6), scatter(-0.8, 0.8)).addScaledVector(p.az, side * scatter(0.8, 2.4));
        if (vel) lv.addScaledVector(_v.set(vel.x, vel.y, vel.z), scatter(0.3, 0.6));
        c.body.setEnabled(true);
        c.body.setTranslation({ x: at.x, y: at.y, z: at.z }, true);
        c.body.setRotation({ x: _q.x, y: _q.y, z: _q.z, w: _q.w }, true);
        c.body.setLinvel({ x: lv.x, y: lv.y, z: lv.z }, true);
        c.body.setAngvel({ x: scatter(-8, 8), y: scatter(-8, 8), z: scatter(-8, 8) }, true);
        c.pr.mesh.position.copy(at); c.pr.mesh.quaternion.copy(_q);
        const scale = clamp(Math.sqrt(p.area) / 1.6, 1, 2.2); c.pr.mesh.scale.setScalar(scale);
        c.pr.mesh.visible = true; c.pane = key; p.slots.push(c);
      }
    }
    p.spray = seedSpray(p, Math.round(GLASS_SPRAY * clamp(p.area / 2, 1, 2.5)), vel, strike);
    const { x, y, z } = strike;
    const lastDelay = p.spray.reduce((max, s) => Math.max(max, s.tl), 0);
    sprays.push({ t: p.t, spray: p.spray, kind: 'glass', position: {x,y,z}, lastDelay,
      impulse: vel ? Math.abs(p.az.dot(vel)) * 5 : 30 });
    if (RUN && !Replay.active) {
      (RUN.glass ??= new Set()).add(key);
      // a pane counts as a hit surface (a rider part's cut records it through onImpact instead)
      RUN.surfaces.add(GLASS_SURF.name);
      if (!part) RUN.hits[GLASS_SURF.name] = (RUN.hits[GLASS_SURF.name] || 0) + 1;
      const what = label(key);
      if (!isSafety()) {
        const mult = comboMult(), pts = Math.round((key.startsWith(wallKey) ? GLASS_WINDOW_POINTS : GLASS_POINTS) * mult * hypeMult());
        RUN.score += pts; RUN.chain += 1; RUN.comboT = 1.8;
        HUD.card('SMASH', what, '#9fe8ff', pts, mult);
        Destruction.link();
        if(RUN.odKit?.jackpad)DriveKit.pad(point||p.c);
      }
      if (point) spawnText(_p.set(point.x, point.y + 0.6, point.z).clone(), 'SMASH!', what, '#9fe8ff', true);
    }
    sound(p.area > 3);
    return true;
  }

  // before each physics step: a body heading into a pane fast enough goes through it
  const near = (p, t, v, r, h) => {
    const dx = t.x - p.c.x, dy = t.y - p.c.y, dz = t.z - p.c.z;
    const lx = dx * p.ax.x + dy * p.ax.y + dz * p.ax.z, ly = dx * p.ay.x + dy * p.ay.y + dz * p.ay.z, lz = dx * p.az.x + dy * p.az.y + dz * p.az.z;
    const vn = v.x * p.az.x + v.y * p.az.y + v.z * p.az.z;
    if (Math.abs(vn)<1.45 || lz*vn>=0 || Math.abs(lx)>=p.w/2+r*.5 || Math.abs(ly)>=p.h/2+r*.5 ||
        Math.abs(lz)>=p.thick/2+r+Math.abs(vn)*h*3) return false;
    if (!p.crack) crack(p, surfacePoint(p, t), v);
    return Math.abs(vn)>=GLASS_SPEED;
  };
  function step(h) {
    if (!panes.size || Replay.active || !RUN || !cartBody) return;
    if (G.state !== 'rolling' && G.state !== 'ragdoll' && G.state !== 'settle') return;
    const bodies = [[cartBody, 0.55, null]];
    if (!G.riderAttached) for (const k of ORDER) bodies.push([RB[k], 0.18, k]);
    for (const p of panes.values()) {
      if (p.broken || !p.body) continue;
      for (const [b, r, part] of bodies) {
        const t = b.translation(), v = b.linvel();
        if (!near(p, t, v, r, h)) continue;
        if(brk(p.key, t, v, part) && !part && p.key.startsWith(wallKey)) RUN.cartGlass=true;
        b.setLinvel({ x: v.x * 0.82, y: v.y * 0.82, z: v.z * 0.82 }, true);   // the sheet takes a little speed with it
        // going through it bare hurts a little (Safety too: the glass is no softer there)
        if (part) onImpact(part, Math.abs(v.x * p.az.x + v.y * p.az.y + v.z * p.az.z) * GLASS_CUT, GLASS_SURF);
        break;
      }
    }
  }

  // the spray, drawn from time since each break: the live clock, or the replay's
  function update(t = G.simT, events = sprays) {
    if (!sprayMesh) return;
    drawCracks(events,t);
    let n = 0;
    if (t != null) for (const p of events) {
      if (t < p.t) continue;
      const tau = t - p.t;
      for (const s of p.spray) {
        if (n >= SPRAY_MAX) break;
        const f = settings.motion ? s.tl : Math.min(tau, s.tl);
        _p.set(s.s.x + s.v.x * f, s.s.y + s.v.y * f - 4.9 * f * f, s.s.z + s.v.z * f);
        _q.setFromEuler(_e.set(s.spin.x * f, s.spin.y * f, s.spin.z * f));
        _m.compose(_p, _q, _s.setScalar(s.size)); sprayMesh.setMatrixAt(n++, _m);
      }
    }
    sprayCount = n; sprayMesh.count = n;
    if (n) sprayMesh.instanceMatrix.needsUpdate = true;
  }

  function info(key) {
    const p = panes.get(key); if (!p) return null;
    return {
      cracked:!!p.crack&&!p.broken, x: p.c.x, y: p.c.y, z: p.c.z, visible: p.pr.mesh.visible, solid: Boolean(p.body?.isEnabled()),
      chunks: p.slots.map(c => { const v = c.body.linvel(); return { visible: c.pr.mesh.visible, dynamic: c.body.isEnabled() && c.body.isDynamic(), speed: Math.hypot(v.x, v.y, v.z), collides: c.body.isEnabled() }; }),
    };
  }

  return {
    pane, chunkPool, initSpray, reset, step, update, info, break: brk,
    get sprays() { return sprays; }, get panes() { return [...panes.keys()]; }, get broken() { return broken.slice(); }, get chunked() { return chunked; }, get sprayCount() { return sprayCount; },
  };
}
const Glass = createGlass();
