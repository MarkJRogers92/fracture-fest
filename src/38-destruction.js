import { breakResponse, driftAt, landingAt } from './modules/breakage.mjs';
// ================= BREAKAWAY PROPS AND CART DAMAGE =================
// One Rapier contact decides the break. Keep the impulse that actually hit the
// rider, then remove that obstacle before the next step. Flying pieces are
// decorative and share fixed instance buffers across all courses. Replay
// owns the event list, never a physics body from a previous world.
const Destruction = (() => {
  const rules = {
    // Minimum impulse (N·s), Arcade points and the feed callout.
    bench:   [32, 400, 'Splintered bench'],
    carton:  [10, 120, 'Express delivery'],
    luggage: [12, 250, 'Lost luggage'],
    gate:    [18, 300, 'Gate crasher'],
    display: [22, 400, 'Clearance sale'],
    table:   [62, 200, 'Table service'],
    chair:   [37, 100, 'Take a seat'],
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
    cartGroup.userData.bend = event;
    setCartWheelPhase(cartGroup.userData.wheelPhase ?? 0);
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

  const LIMIT = 128, CLOTH = 24, SHEETS = 32, ROUNDS = 32;
  const incoming = V3(), deckRotation = new THREE.Quaternion();
  let deck = null;
  function beforeStep() {
    if (fragile.size || loose.size) incoming.copy(cartBody.linvel());
  }
  const wreckTex = typeof makeTex === 'function' ? makeTex(128, 128, (g, w, h) => {
    g.fillStyle = '#eceef2'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(28,36,48,0.22)'; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4);
    for (let y = 16; y < h; y += 22) { g.fillStyle = 'rgba(20,28,38,0.08)'; g.fillRect(6, y, w - 12, 3); }
    for (let i = 0; i < 160; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,0.16)' : 'rgba(20,24,30,0.1)'; g.fillRect((i * 37) % w, (i * 53) % h, 2, 2); }
  }) : null;
  const mat = std(0xffffff, 0.72, 0.04, wreckTex ? { map: wreckTex } : {});
  function pool(geometry, max, material = mat) {
    const mesh = new THREE.InstancedMesh(geometry, material, max);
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
  const paper = makeTex(128,160,(g,w,h)=>{
    g.fillStyle='#fffaf0'; g.fillRect(0,0,w,h);
    g.fillStyle='#b93239'; g.fillRect(5,6,118,38);
    g.fillStyle='white'; g.font='900 24px sans-serif'; g.fillText('FEST',12,34);
    g.fillStyle='#243342'; g.fillRect(9,53,50,44);
    for(let i=0;i<11;i++){
      const x=i<6?66:9;
      g.fillRect(x,53+i*8,119-x-(i%3)*6,3);
    }
    g.fillStyle='#146d88'; g.fillRect(9,143,106,7);
  });
  const sheetGeo = new THREE.BoxGeometry(1,1,1,5,1,4);
  const edge = sheetGeo.attributes.position;
  for(let i=0;i<edge.count;i++) edge.setY(i,edge.getY(i)+1.3*edge.getX(i)**2+.26*Math.sin(edge.getZ(i)*6));
  sheetGeo.computeVertexNormals();
  const sheets = pool(sheetGeo,SHEETS,std(0xffffff,.91,0,{map:paper}));
  const rounds = pool(new THREE.CylinderGeometry(.5, .5, 1, 16), ROUNDS);
  const pools = [blocks, clothes, sheets, rounds];

  // Bake a flight, a short rebound and a level resting pose for each piece.
  // The private stream never advances the course layout or the injury dice.
  function fragments(spec, at, q, velocity, strike = at, severity = 1) {
    const pieces = [], random = seededRandom(activeCourse.id + ':' + events.length + ':' + spec.kind);
    const range = (a, b) => a + random() * (b - a);
    const { kind, w, h, d, color } = spec;
    const force = clamp(Math.sqrt(severity), 1, 1.5) * (perk ? 1.35 : 1);
    const yaw = new THREE.Euler().setFromQuaternion(q, 'YXZ').y;
    const palette = [0xf34c50, 0xf6c336, 0x179b99, 0x4284d9, 0xfff7dd, 0x793bad];
    const local = strike.clone().sub(at).applyQuaternion(q.clone().invert());
    function add(x, y, z, width, height, depth, tint, type = 'block', delay = 0, upright = 0) {
      const from = V3(x, y, z).applyQuaternion(q).add(at);
      const soft = type === 'cloth' || type === 'sheet';
      const near = 1 - Math.min(1, from.distanceTo(strike) / Math.max(w, h, d));
      const heavy = width * depth > .48;
      const kick = force * (.66 + near * .63) * (heavy ? .7 : 1);
      const vx = kick * (range(-2.15, 2.15) + clamp(from.x-strike.x,-1,1)*1.8) + velocity.x * (.16 + near*.16);
      const vz = kick * (range(-1.9, 1.9) + clamp(from.z-strike.z,-1,1)*1.8) + velocity.z * (.16 + near*.16);
      const vy = kick * range(.65, soft ? 4.4 : 3.15);
      const drag = soft ? 1.4 : .72, slide = soft ? .025 : range(.05,.18);
      const { land, floor } = landingAt(from, vx, vy, vz, drag, height/2 + .007 + pieces.length*.0007, slide, groundAt);
      const atRest = driftAt(land + slide, drag);
      const endZ = from.z + vz*atRest;
      const onDeck = deck && Math.abs(from.x + vx*atRest)<=5.6 && endZ>=-1.8 && endZ<=20.9;
      pieces.push({ from, vx, vy, vz, land, floor, drag, slide, type, delay, upright, onDeck,
        turn: range(-10,10), yaw, tilt: range(-8,8), size: V3(width,height,depth), color: new THREE.Color(tint) });
    }
    if (kind === 'bench') {
      // Split each board at the actual strike, leaving a long and a short end.
      const split = clamp(local.x, -.35*w, .35*w);
      for (const side of [-1,1]) {
        for (let i=0; i<6; i++) {
          const length = w/2 - side * (split + range(-.06,.06));
          add(side*(w-length)/2, i<4 ? h*.25 : h*.58+(i-4)*.13, i<4 ? (i-1.5)*d/5 : -d/2,
            length, .04, d/5, i%2 ? color : 0xc58e51, 'block', i<4 ? 0 : .04, i<4 ? 0 : 1);
        }
        add(side*w*.43, -.07, 0, .075, .07, .48, 0x374150);
        for (let i=0; i<4; i++) add(split, h*.24, range(-.18,.18), range(.08,.24), .014, .024, 0xffc881, 'chip');
      }
    } else if (kind === 'gate') {
      for (let i=0; i<6; i++) {
        const x = w*((i+.5)/6-.5), delay = .042*Math.abs(x-local.x);
        add(x, 0, 0, w/6, d, h, color, 'block', delay, 1);
        add(x, .08, -d/2, w/6, .012, .11, 0xfff4e3, 'block', delay, 1);
      }
      if (spec.sign) {
        // The wayfinding plate hangs on the far clip for one last beat.
        add(.64, .52, 0, .88, .042, .32, 0xffbe23, 'placard', .23, 1);
        for (const x of [.4,.88]) add(x,.37,0,.027,.025,.28,0x27333a,'block',.18,1);
      }
    } else if (kind === 'display') {
      for (let i=0; i<4; i++) {
        const y = -.7+i*.32, release = .04 + .1*Math.abs(y-local.y);
        add(0,y,-.03,w,.055,d,0xffefcc,'block',release);
        for (let j=0; j<3; j++) {
          const x=(j-1)*.37;
          // One box teeters on the top shelf after the rest have spilled.
          const delay = i===3 && j===(local.x<0 ? 2 : 0) ? .39 : release + Math.abs(x-local.x)*.09;
          add(x,y+.14,-.03,.33,.22,.38,[0x168083,0xda234d,0xd4a64b][(i+j)%3],'block',delay);
        }
      }
      for (let i=0; i<5; i++) add(0,.2,0,.24,.008,.32,palette[i],'sheet',.01*i);
      for (const side of [-1,1]) add(side*w/2,0,0,.05,.045,h,color,'block',0,1);
      add(0,0,d/2,w,.06,h,color,'block',.055,1);
    } else if (kind === 'luggage') {
      for (const side of [-1,1]) {
        add(0,side*h*.26,0,w,h*.35,d,color);
        for (const z of [-1,1]) add(-w*.48,-.04,side*.18+z*.032,.07,.035,.07,0x232736,'round');
      }
      for (let i=0; i<4; i++) add(0,h/2,0,.51,.026,.53,palette[i],'cloth',i*.038);
      for (let i=0; i<5; i++) add(0,0,0,.12,.06,.18,palette[5-i]);
      add(.29,h/2,0,.2,.008,.1,0xfff0d7,'sheet',.07);
    } else if (kind === 'bin') {
      add(0,.46,0,.64,.064,.64,color,'round');
      for (let i=0; i<8; i++) add(0,.38,0,.18,.009,.245,0xfff8e6,'sheet',.015*i);
      for (let i=0; i<4; i++) add(0,.32,0,.08,.125,.08,palette[i],'round',.024*i);
    } else if (kind === 'buffet') {
      for (const side of [-1,1]) {
        const x=.41*side, delay=side*local.x<0 ? .11 : 0;
        add(x,.46,0,.62,.115,.62,color,'round',delay);
        for (let i=0; i<4; i++) {
          add(x,.44,range(-.15,.15),.12,.068,.105,[0xdd641a,0x8daa38,0xfbbc42,0xcd4830][i],'round',delay+.015*i);
        }
        add(x,.37,.18,.235,.009,.22,0xfff9ed,'sheet',delay);
      }
    } else if (kind === 'screen') {
      // Shear the TV from the point of contact out to its bezel.
      for (let i=-2;i<=2;i++) for(let j=-1;j<=1;j++){
        const x=i*w/5,y=j*h/3, delay=.09*Math.hypot(local.x-x,local.y-y);
        add(x,y,-.39,w/5,.022,h/3,(i+j)%3?color:0xbcecf9,'block',delay,1);
      }
    } else if (kind === 'files') {
      add(0,.25,0,w,h,d,color);
      for(let i=0;i<11;i++) add(range(-.35,.35),.25,range(-.25,.25),.23,.006,.30,i%4?0xfff5d5:0xffb548,'sheet',.022*i);
    } else if (kind === 'books') {
      for(let i=0;i<8;i++){
        const x=(i-3.5)*.316, delay=Math.abs(x-local.x)*.038;
        add(x,.28,-.028,.39,.29,.41,spec.palette[(i+4)%6],'block',delay,1);
        add(x,.31,-.21,.26,.004,.32,color,'sheet',delay+.05);
      }
    } else if (kind === 'bands') {
      for(let i=0;i<8;i++)add(.64*Math.sin(i*Math.PI/4),.11,.64*Math.cos(i*Math.PI/4),.24,.03,.39,i%2?0x8befff:color,'cloth',i*.012);
    } else if (kind === 'hubcap') {
      add(0,.25,0,w,h,d,color,'round');
      for(let i=0;i<5;i++)add(.2*Math.sin(i*1.257),.25,.2*Math.cos(i*1.257),.09,.075,.09,0x51566a,'round',.013*i);
    } else if (kind === 'snow') {
      for(let i=0;i<14;i++)add(range(-.45,.45),.23,range(-.68,.68),.23,.13,.23,i%3?color:0xb5edff,'round',i*.011);
    } else if (kind === 'atoms') {
      for(let i=0;i<12;i++){
        const x=.7*Math.cos(i*Math.PI/6);
        add(.598*x,.7*Math.sin(i*Math.PI/6),-.802*x,.23,.068,.085,color,'block',.009*i);
      }
    } else if (kind === 'hardware') {
      add(0,.655,0,w,h,d,color,'round');
      for(let i=0;i<8;i++) add(range(-.32,.32),.64,range(-.32,.32),.11,.06,.11,i%2?0x445064:0xe6e8de,'round',.02*i);
    } else if (kind === 'table') {
      add(0,.38,0,w,.05,d,color,'round');
      add(0,0,0,.1,.1,.72,0x414851,'block',0,1);
      add(0,-.35,0,.66,.04,.66,0x414851,'round');
      add(.1,.42,.05,.42,.03,.3,0xd52f34,'block',.035);
      add(-.2,.48,-.12,.1,.14,.1,0xfff4ea,'round',.045);
      add(-.2,.55,-.12,.108,.012,.108,0xd52f34,'round',.072);
      for (let i=0; i<7; i++) add(.1,.45,.05,.09,.014,.012,0xffb633,'chip',i*.01);
    } else if (kind === 'chair') {
      add(0,.02,0,w,.04,d,color);
      add(0,.24,-.2,w,.04,d,color,'block',.05,1);
      for (const x of [-.18,.18]) for (const z of [-.18,.18]) add(x,-.22,z,.03,.03,.44,0x4a505a,'block',0,1);
    } else {
      for (const side of [-1,1]) {
        add(0,side*h/2,0,w,.014,d,0xbb894e);
        add(0,0,side*d/2,w,.014,h,0xdbac74,'block',0,1);
        add(side*w/2,0,0,d,.014,h,0xbd8654,'block',0,2);
      }
      for (let i=0; i<5; i++) add(0,0,0,.17,.012,.12,i===0?0xff5921:0xfff0d7,'sheet',.023*i);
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
    resting = null; events = []; pending.clear(); fragile.clear(); loose.clear();
    deck = activeCourse.id === 'cruise' ? propBodies.find(p=>p.pr.kinematic==='Promenade deck')?.mesh : null;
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
      // Food court props always keep their original colliders and mass.
      // Only the free-play version can come apart after a hard contact.
      const spec = pr.fragile || (RUN?.aftertouch && !Circuit.active && !Party.active && !Studio.active && !DoubleTake.dedicated && !StuntSchool.current && !LaneParty.active ? pr.arcadeBreak : null);
      if (pr.fragile || pr.arcadeBreak) mesh.visible = true;
      if (pr.spill) pr.spill.mesh.visible = true;
      const target = { b, mesh, spec, spill:pr.spill };
      for (let i = 0; i < b.numColliders(); i++) {
        const handle = b.collider(i).handle;
        if (spec && (!isSafety() || Circuit.care || activeCourse.id === 'airport')) fragile.set(handle, target);
        if (pr.spill || (perk && b.isDynamic() && pr.glassChunk == null)) loose.set(handle, target);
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
    pending.set(target, { impulse, part, handle: cart ?? (riderByHandle.has(a) ? a : b) });
  }

  function toss(b, mesh, spec, part, handle, impulse, threshold) {
    const position = V3().copy(b.translation());
    rot.copy(b.rotation());
    if (spec.ry) rot.multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), spec.ry));
    const strike = V3().copy(world.getCollider(handle).translation());
    const pieces = fragments(spec, position, rot, part ? prevVel[part] : incoming, strike, impulse / threshold);
    const lastDelay = pieces.reduce((t,p) => Math.max(t,p.delay+p.land),0);
    mesh.visible = false;
    events.push({ t:G.simT, mesh, pieces, kind:spec.kind, impulse, lastDelay,
      position:{ x:position.x, y:position.y, z:position.z } });
    return position;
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
    for (const [target, { impulse, part, handle }] of pending) {
      const { b, mesh, spec } = target;
      if (!b.isEnabled()) continue;
      if (RUN.odKit?.baggage && DriveKit.protectedCargo(b)) continue;
      if (target.spill && impulse >= target.spill.threshold) {
        const spill = target.spill;
        toss(b,spill.mesh,spill,part,handle,impulse,spill.threshold);
        // Only the contents go flying. Do not change this body's collision,
        // its prize tracking or the player's score.
        target.spill = null;
      }
      const threshold = spec && rules[spec.kind][0] * (perk ? .6 : 1);
      const response = spec && breakResponse(target.wear, impulse, threshold);
      if (response && !response.broken) {
        target.wear = response.wear;
        if (response.stage) {
          const first = !target.base;
          target.base ??= mesh.scale.clone();
          events.push({ t: G.simT, mesh, kind: spec.kind, partial: true, first, base: target.base, stage: response.stage });
        }
      }
      if (response?.broken) {
        const position = toss(b,mesh,spec,part,handle,impulse,threshold);
        const velocity = part ? prevVel[part] : incoming;
        b.setEnabled(false);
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
  let resting = null;
  function update(t = G.simT, log = events) {
    Backlot.draw(log,t);
    SurfaceFX.draw(log,t);
    DriveKit.drawPads(log,t);
    if (visibleLog !== log) {
      // A personal best might never have hit a static bench that was hidden
      // during the latest run. Static scenery isn't in replay pose snapshots.
      for (const { fragile: f } of STATIC) if (f) f.mesh.visible = true;
      for (const {pr} of propBodies) if (pr.spill) pr.spill.mesh.visible = true;
      if (visibleLog) for (const e of visibleLog) if (e.partial && e.first) e.mesh.scale.copy(e.base);
      visibleLog = log;
    }
    if (!log.length && !shown && !blocks.count && !clothes.count && !sheets.count && !rounds.count) return;
    let current = null;
    const light = settings.quality === 'performance' || settings.quality === 'stable';
    for (const event of log) {
      const age = t - event.t;
      if (event.partial) {
        // Only scale the shell. Position and rotation belong to the body
        // snapshot, including on a backwards seek across several dents.
        if (event.first || age >= 0) event.mesh.scale.copy(event.base);
        if (age >= 0) {
          const crush = event.kind === 'carton' ? .065 : event.kind === 'luggage' ? .045 : .018;
          const shake = settings.motion ? 0 : .034 * Math.sin(age * 39) * Math.exp(-age * 9);
          event.mesh.scale.y *= 1 - crush * event.stage - shake;
          event.mesh.scale.x *= 1 + crush * event.stage * .31 + shake * .5;
        }
        continue;
      }
      if (event.mesh) event.mesh.visible = age < 0;
      if (age < 0) continue;
      if (!event.mesh) current = event;
    }
    // Keep the last GPU instance data once everything settles. A reverse
    // seek, new event, graphics change or tilting deck invalidates it.
    if (resting?.log===log && resting.count===log.length && t>=resting.t &&
        resting.light===light && resting.motion===settings.motion) {
      deform(current); return;
    }
    resting=null;
    let still=true;
    for (const mesh of pools) mesh.count = 0;
    // Keep recent action visible in a long chain. Resolve damage and shell
    // visibility chronologically above, then fill each pool newest first.
    for (let i = log.length - 1; i >= 0; i--) {
      const event = log[i], age = t - event.t;
      if (!event.pieces) continue;
      if (age < 0) { still=false; continue; }
      for (const p of event.pieces) {
        if ((settings.motion || light) && p.type === 'chip') continue;
        const mesh = p.type === 'cloth' ? clothes : p.type === 'sheet' ? sheets : p.type === 'round' ? rounds : blocks;
        if (mesh.count === mesh.instanceMatrix.count) continue;
        const elapsed = settings.motion ? p.land + .4 : Math.max(0, age - p.delay);
        if (elapsed < p.land+.26 || p.onDeck) still=false;
        const u = Math.min(elapsed, p.land);
        const bounce = clamp((elapsed-p.land)/.26, 0, 1);
        const travel = driftAt(u+bounce*p.slide, p.drag);
        const roll = Math.sin(Math.PI*u/p.land);
        const flutter = p.type === 'sheet' || p.type === 'cloth' ? roll*Math.sin(u*14+p.yaw)*.12 : 0;
        const y = u < p.land ? lerp(p.from.y,p.floor,u/p.land)+4.905*u*(p.land-u)+flutter
          : p.floor + bounce*(1-bounce)*p.slide*2.4;
        point.set(p.from.x+p.vx*travel, y, p.from.z+p.vz*travel);
        const pitch = p.upright ? (1-u/p.land)*Math.PI/2 : 0;
        const twist = p.upright === 2 ? Math.PI/2 : 0;
        rot.setFromEuler(spin.set(pitch + p.tilt*.38*roll, p.yaw+twist+p.turn*(u+bounce*.08), p.turn*.2*roll,'YXZ'));
        if (p.onDeck && deck) {
          // Read the recorded deck mesh. During a replay the physics world
          // is parked at the end of the run and its angle would be wrong.
          const contact = THREE.MathUtils.smoothstep(u/p.land,.69,1);
          const angle = deck.rotation.z;
          const height = deck.position.y + .17 / Math.cos(angle)
            + (point.x-deck.position.x) * Math.tan(angle) + p.size.y*.5 + .01;
          point.y += (height-p.floor)*contact;
          rot.premultiply(deckRotation.identity().slerp(deck.quaternion,contact));
        }
        mesh.setMatrixAt(mesh.count, matrix.compose(point, rot, p.size)); mesh.setColorAt(mesh.count++, p.color);
      }
    }
    if (still) resting={log,count:log.length,t,light,motion:settings.motion};
    deform(current);
    for (const mesh of pools) {
      // The same pool can move into a replay camera's view on a seek.
      mesh.boundingSphere = null;
      mesh.visible = mesh.count > 0;
      if (mesh.visible) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    }
  }

  function info() {
    const targets = [...new Set(fragile.values())].map(({ b, mesh, spec }) => {
      const { x, y, z } = b.translation();
      return { kind: spec.kind, x, y, z, visible: mesh.visible, solid: b.isEnabled() };
    });
    return { targets, count: blocks.count + clothes.count + sheets.count + rounds.count, limit: LIMIT + CLOTH + SHEETS + ROUNDS, damage: shown?.amount || 0 };
  }
  return { reset, beforeStep, hit, flush, update, link, info, occluders: pools, get events() { return events; } };
})();
