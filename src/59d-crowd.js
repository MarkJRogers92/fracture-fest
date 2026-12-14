// ================= SPECTATORS =================
// A crowd lines every course and reacts with the crowd sounds: arms up and bouncing for a cheer, hands to
// heads and a lean back for an "ooh". Spectators are visual only (no colliders). They place themselves the
// first time a course is shown: rays dropped beside the run keep flat, open ground at roughly course height,
// with nothing overhead, and never inside the play lane.
const Crowd = (() => {
  const ray = new THREE.Raycaster(), down = V3(0, -1, 0), upDir = V3(0, 1, 0), from = V3(), normal = V3();
  const SHIRTS = [0xe94b3c, 0x2f7bd8, 0xf2c230, 0x36a86b, 0xf27ec2, 0xffffff, 0x8f5bd6, 0xff8b2b, 0x22b5c9, 0x2d2f36];
  const SKIN = [0xf1c7a5, 0xd9a07a, 0xa86f4c, 0x6d4430, 0xf5d6be];
  const PANTS = [0x2b3a55, 0x33302d, 0x5c5045, 0x1f2a3a, 0x6b6f78];
  const HAIR = [0x2a1d14, 0x14110f, 0x6b4426, 0xc9a25a, 0x9a3b1c, 0x8d8d8d];
  // Each part is a few shapes merged into one geometry, so the whole crowd stays at six draw calls. A
  // per-vertex shade darkens the shoes against the trouser colour each spectator is given.
  const shade = (g, v) => { const n = g.attributes.position.count; g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(n * 3).fill(v), 3)); return g; };
  const merged = list => Look.bake(mergeGeometries(list.map(([g, v]) => shade(g.index ? g.toNonIndexed() : g, v))), { base: 0.25, reach: 0.4 });
  const geo = {
    // Two instances in one batch let a runner plant each foot in turn.
    legs: merged([
      [new THREE.BoxGeometry(.135,.755,.165).translate(0,-.355,0),1],
      [new THREE.BoxGeometry(.15,.155,.18),1],
      [new THREE.BoxGeometry(.14,.093,.25).translate(0,-.766,.04),.3],
      [new THREE.BoxGeometry(.144,.024,.255).translate(0,-.808,.04),1.65],
    ]),
    torso: merged([[new THREE.CapsuleGeometry(0.19, 0.34, 3, 10).scale(1.08, 1, 0.74).translate(0, 1.13, 0), 1]]),
    head: merged([
      [new THREE.SphereGeometry(0.135, 12, 9).scale(1, 1.08, 1).translate(0, 1.6, 0), 1],
      ...[-1,1].map(s=>[new THREE.BoxGeometry(.019,.026,.018).translate(s*.049,1.613,.123),.052]),
      [new THREE.BoxGeometry(.06,.009,.016).translate(0,1.55,.121),.13],
      [new THREE.BoxGeometry(0.04, 0.05, 0.05).translate(0, 1.59, 0.135), 0.9],   // a nose shows which way they face
    ]),
    hair: merged([[new THREE.SphereGeometry(0.148, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56).scale(1, 1.06, 1.04).translate(0, 1.62, -0.014), 1]]),
    arm: merged([[new THREE.CapsuleGeometry(0.055, 0.42, 3, 6).translate(0, -0.25, 0), 1]]),   // pivots at the shoulder
    hand: merged([[new THREE.SphereGeometry(0.058, 8, 6).translate(0, -0.53, 0), 1]]),
  };
  // A handful of opt-in spectators record the run. One merged phone
  // geometry includes the camera pod, case, lens ring and glowing screen.
  const phoneGeo=mergeGeometries([
    [.129,.235,.026,0,0,0,0x112439],
    [.118,.216,.009,0,0,-.017,0x8adfff],
    [.078,.064,.008,-.019,.076,.017,0x42596d],
    [.028,.028,.008,-.035,.079,.026,0xd7ffff],
    [.024,.024,.008,-.002,.079,.026,0xd7ffff],
    [.074,.059,.004,.001,-.005,-.024,0xff6e4b],
  ].map(([w,h,d,x,y,z,tint])=>{
    const g=new THREE.BoxGeometry(w,h,d).translate(x,y,z),col=new THREE.Color(tint);
    g.setAttribute('color',new THREE.Float32BufferAttribute(Array(24).fill(col.toArray()).flat(),3));
    return g;
  }));
  const phoneMat=new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  const PARTS = ['legs', 'torso', 'head', 'hair', 'arms', 'hands'];
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.75, metalness: 0, vertexColors: true });
  let current = null, mood = 'idle', moodT = 0, moodDelay = 0, moodId = 0;
  const m4 = new THREE.Matrix4(), base = new THREE.Matrix4(), part = new THREE.Matrix4(), qv = new THREE.Quaternion(), e = new THREE.Euler(), one = V3(1, 1, 1), p3 = V3();

  // A few spectators in the back rows hold up cardboard signs. Every message sits in one canvas atlas, so
  // each sign is a single mesh with one shared material; the last cell is plain cardboard for the edges.
  const SIGNS = ['OUCH!', '10/10', 'SEND IT', 'DO A FLIP', 'MORE BONES', 'CALL 911', 'HI MOM!', 'NICE BAIL', 'FULL SEND', 'ER VIP', 'I ♥ CARTS', 'AGAIN!', 'BILL DAD', 'WALK IT OFF', 'MY LAWYER!'];
  let signMat = null;
  const signGeos = [];
  function signMaterial() {
    if (signMat) return signMat;
    const W = 256, H = 144, c = document.createElement('canvas'); c.width = W * 4; c.height = H * 4;
    const g = c.getContext('2d');
    const boards = ['#f3eee2', '#c99f68', '#fff27a', '#ffc4dd', '#f3eee2', '#bfe8ff'], inks = ['#16181d', '#c8231c', '#1f4fb8'];
    g.fillStyle = '#b48a55'; g.fillRect(W * 3, H * 3, W, H);   // cardboard edge cell
    SIGNS.forEach((text, n) => {
      const x = (n % 4) * W, y = Math.floor(n / 4) * H;
      g.fillStyle = boards[n % boards.length]; g.fillRect(x, y, W, H);
      g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 6; g.strokeRect(x + 3, y + 3, W - 6, H - 6);
      // Scuffed card stock, taped corners and a marker underline.
      g.fillStyle='rgba(87,55,18,.10)';
      for(let i=9;i<H-8;i+=7)g.fillRect(x+8,y+i,W-16,1);
      g.fillStyle='rgba(229,188,106,.78)';
      g.fillRect(x+9,y+4,45,11); g.fillRect(x+W-54,y+H-15,45,11);
      g.save(); g.translate(x + W / 2, y + H / 2 + 4); g.rotate(((n * 37) % 9 - 4) * 0.012);
      let size = 64; g.font = `900 ${size}px "Bungee", Impact, "Arial Black", sans-serif`;
      while (g.measureText(text).width > W - 26 && size > 26) { size -= 3; g.font = `900 ${size}px "Bungee", Impact, "Arial Black", sans-serif`; }
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = inks[n % inks.length]; g.fillText(text, 0, 0);
      if(n%3!==0) {g.rotate(-.024);g.fillRect(-71,37,142,5);g.fillRect(-52,44,115,2);}
      g.restore();
    });
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = MAXANI;
    signMat = new THREE.MeshStandardMaterial({ map, roughness: 0.85, metalness: 0 });
    return signMat;
  }
  function signGeometry(n) {
    if (signGeos[n]) return signGeos[n];
    const g = new THREE.BoxGeometry(0.64, 0.36, 0.02), uv = g.attributes.uv;
    const cell = (k, u, v) => [((k % 4) + u) / 4, 1 - (Math.floor(k / 4) + 1 - v) / 4];
    for (let i = 0; i < uv.count; i++) {
      const face = Math.floor(i / 4), u = uv.getX(i), v = uv.getY(i);
      const [a, b] = face === 4 ? cell(n, .01 + u*.98, .017 + v*.966) : cell(15, 0.3 + u * 0.4, 0.3 + v * 0.4);
      uv.setXY(i, a, b);
    }
    g.translate(0, 2.02, 0.13);   // held overhead by both hands
    return (signGeos[n] = g);
  }

  // Only a few spectators on the aisle can bolt. Reserve a stretch of
  // level ground once on placement, away from the lane, other people,
  // low dividers, planters and drop-offs. No raycasts during a run.
  function exits(people, meshes, course) {
    const aim = V3(), standing = V3();
    let count = 0, probes = 0;
    const focus=course.lip+(course.fanFocus??7);
    const byDistance=people.filter(s=>s.row>0).sort((a,b)=>Math.abs(a.z-focus)-Math.abs(b.z-focus));
    for (const s of byDistance) {
      if (count >= 9 || probes>=14) break;
      if (s.sign || s.phone != null) continue;
      const dx = Math.sign(s.x)*1.24, dz = Math.cos(s.phase) > 0 ? .82 : -.82;
      const x = s.x + dx, z = s.z + dz;
      if (people.some(o => o!==s && Math.abs(o.y-s.y)<1 &&
          ((o.x-x)**2+(o.z-z)**2 < .48 || (o.x-x+dx*.5)**2+(o.z-z+dz*.5)**2 < .36 ||
           o.exit && (o.x+o.exit.dx-x)**2+(o.z+o.exit.dz-z)**2 < .6))) continue;
      if ((course.crowdAvoid ?? []).some(b=>x>b.x0&&x<b.x1&&z>b.z0&&z<b.z1)) continue;
      probes++;
      aim.set(dx,0,dz).normalize();
      ray.set(standing.set(s.x,s.y+.55,s.z),aim); ray.far=1.72;
      if(ray.intersectObjects(meshes,false).length) continue;
      let clear=true;
      for(const t of [.5,1]){
        ray.set(standing.set(s.x+dx*t,s.y+1.95,s.z+dz*t),down); ray.far=2.01;
        const h=ray.intersectObjects(meshes,false)[0];
        if(!h?.face || Math.abs(h.point.y-s.y)>.058 || h.object.material?.userData?.lookSway ||
           normal.copy(h.face.normal).transformDirection(h.object.matrixWorld).y<.96){clear=false;break;}
      }
      if(!clear)continue;
      s.exit={dx,dz,yaw:Math.atan2(dx,dz)};
      count++;
    }
  }

  // Link the dash times to this particular recording, including when a
  // previous personal best and the latest run share the same course.
  const runs = new WeakMap(), recordings = new WeakMap();
  function record(events) {
    const dashes = runs.get(RUN);
    if(dashes) recordings.set(events,dashes);
  }
  const ease = THREE.MathUtils.smoothstep;
  function retreat(s, i, dashes, sim, replay, shock, incoming, look) {
    if(!s.exit || !dashes)return -1;
    if(!replay && !dashes.has(i) && dashes.size < 5) {
      const impact = shock?.from;
      const blast = impact && (impact.x+.71*shock.vx-s.x)**2+(impact.y-s.y-1)**2+
        (impact.z+.71*shock.vz-s.z)**2 < 48;
      const close = incoming && Math.abs(look.y+.32*incoming.y-s.y-1.35)<2.55 &&
        (look.x+.32*incoming.x-s.x)**2+(look.z+.32*incoming.z-s.z)**2 < 18;
      if(blast || close) dashes.set(i,sim + .025*s.phase);
    }
    return dashes.has(i) ? sim-dashes.get(i) : -1;
  }

  function place(group) {
    const course = activeCourse, out = [];
    const gap = course.crowdGap ?? Math.max(7.2, (course.huckWidth ?? 4) / 2 + 5.2);
    const z0 = course.lip - 3, z1 = course.lip + (course.crowdReach ?? 26);
    const meshes = []; group.traverse(o => { if (o.isMesh && o.visible) meshes.push(o); });
    const cap = settings.quality === 'performance' ? 40 : 72;
    // three rows beside the landing; a course can set its own (the mall adds two along its upper-floor balconies)
    const rows = course.crowdRows ?? [gap, gap + 0.95, gap + 1.9], rise = course.crowdRise ?? 4.5;
    for (let z = z0; z <= z1 && out.length < cap; z += 1.15) {
      for (const sideSign of [-1, 1]) for (let row = 0; row < rows.length && out.length < cap; row++) {
        if (Math.random() > 0.62) continue;
        const x = sideSign * (rows[row] + rand(-0.2, 0.2)), zz = z + rand(-0.35, 0.35);
        const ref = groundAt(0, zz);
        from.set(x, ref + 14, zz); ray.set(from, down); ray.far = 30;
        const hit = ray.intersectObjects(meshes, false)[0];
        if (!hit || !hit.face) continue;
        if (hit.object.material?.userData?.lookSway) continue;   // a tree crown or a hedge top is not a place to stand
        normal.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
        if (normal.y < 0.93 || Math.abs(hit.point.y - ref) > rise) continue;
        // only big surfaces (ground, decks, banks): never a car roof, a bench or a crate
        const sphere = hit.object.geometry.boundingSphere || (hit.object.geometry.computeBoundingSphere(), hit.object.geometry.boundingSphere);
        if (!hit.object.isInstancedMesh && sphere.radius * hit.object.matrixWorld.getMaxScaleOnAxis() < 3.5) continue;
        if ((course.crowdAvoid ?? []).some(b => x > b.x0 && x < b.x1 && zz > b.z0 && zz < b.z1)) continue;
        from.copy(hit.point).addScaledVector(upDir, 0.15); ray.set(from, upDir); ray.far = 2.4;
        if (ray.intersectObjects(meshes, false).length) continue;   // under an awning, a deck or a tunnel roof
        if (out.some(s => Math.hypot(s.x - x, s.z - zz) < 0.62)) continue;
        out.push({ x, y: hit.point.y, z: zz, row, phase: rand(0, 6.28), excite: 0, delay: 0, yaw: Math.atan2(-x, 0), scale: rand(0.9, 1.08), dx: 0, dz: 0 });
      }
    }
    const n = out.length;
    if (!n) return { people: out, meshes: [] };
    const mk = (g, count, name) => { const im = new THREE.InstancedMesh(g, mat, count); im.name = 'crowd-' + name; im.castShadow = true; im.frustumCulled = false; group.add(im); return im; };
    const legs = mk(geo.legs, n * 2, 'legs'), torso = mk(geo.torso, n, 'torso'), head = mk(geo.head, n, 'head'), hair = mk(geo.hair, n, 'hair');
    const arms = mk(geo.arm, n * 2, 'arms'), hands = mk(geo.hand, n * 2, 'hands');
    const c = new THREE.Color();
    out.forEach((s, i) => {
      const shirt = pick(SHIRTS), skin = pick(SKIN), sleeve = Math.random() < 0.65 ? shirt : skin;
      s.bald = Math.random() < 0.1;
      legs.setColorAt(i*2, c.setHex(pick(PANTS))); legs.setColorAt(i*2+1,c); torso.setColorAt(i, c.setHex(shirt));
      head.setColorAt(i, c.setHex(skin)); hair.setColorAt(i, c.setHex(pick(HAIR)));
      for (const k of [i * 2, i * 2 + 1]) { arms.setColorAt(k, c.setHex(sleeve)); hands.setColorAt(k, c.setHex(skin)); }
    });
    for (const im of [legs, torso, head, hair, arms, hands]) im.instanceColor.needsUpdate = true;
    // a soft ground shadow at each spectator's feet (fans stand on the same spots), on the deck or bank they stand on
    for (const old of group.children.filter(o => o.userData.crowdFoot)) { Look.contact.remove(old); group.remove(old); }
    for (const s of out) {
      const foot = s.foot = new THREE.Object3D(); foot.position.set(s.x, s.y, s.z); foot.userData.crowdFoot = true; group.add(foot);
      Look.contact.add(foot, 0.3 * s.scale, 'crowd', { rest: 0, floor: s.y, course: course.id });
    }
    const holders = out.filter(s => s.row > 0).sort(() => Math.random() - 0.5).slice(0, settings.quality === 'performance' ? 4 : 9);
    const mat2 = holders.length ? signMaterial() : null, first = Math.floor(Math.random() * SIGNS.length);
    holders.forEach((s, k) => {
      const n = (first + k) % SIGNS.length;   // no two alike on a course
      s.sign = new THREE.Mesh(signGeometry(n), mat2); s.signText = SIGNS[n];
      s.sign.matrixAutoUpdate = false; s.sign.castShadow = true; group.add(s.sign);
    });
    const operators=out.filter(s=>!s.sign&&s.row>0).filter((s,i)=>i%3===0);
    const phones=new THREE.InstancedMesh(phoneGeo,phoneMat,Math.max(1,operators.length));
    phones.name='crowd-recording';phones.count=operators.length;
    phones.frustumCulled=false;phones.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    operators.forEach((s,i)=>{s.phone=i;});
    group.add(phones);
    exits(out,meshes,course);
    return { people: out, legs, torso, head, hair, arms, hands, phones };
  }

  // The front-row spots nearest where riders come down get a Meshy fan in place of the block figure,
  // spaced out along the run so every course shows a few
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  function addFans(crowd, group) {
    const course = activeCourse, focus = course.lip + (course.fanFocus ?? 7);
    const cap = settings.quality === 'performance' ? 5 : 10, picked = [];
    const front = crowd.people.filter(s => s.row === 0).sort((a, b) => Math.abs(a.z - focus) - Math.abs(b.z - focus));
    for (const s of front) {
      if (picked.length >= cap) break;
      if (picked.some(o => Math.hypot(o.x - s.x, o.z - s.z) < 2.2)) continue;
      picked.push(s);
    }
    picked.forEach((s, n) => { s.fan = Fans.make(n); group.add(s.fan.root); s.fan.root.scale.setScalar(s.scale * 0.97); });
    return picked.length;
  }

  // mood: 'cheer' or 'ooh', spreading out from the rider over a fraction of a second
  function react(kind, delay = 0) {
    if (!current?.people.length) return;
    mood = kind; moodT = 0; moodDelay = delay; moodId++;
    const t = RB.chest.translation();
    for (const s of current.people) { s.delay = delay + Math.hypot(s.x - t.x, s.z - t.z) * 0.018 + rand(0, 0.15); s.excite = 0; }
  }

  function update(dt, sim = G.simT, events) {
    const replay = !!events;
    if (!courseGroup || (replay && !courseGroup.userData.crowd)) return;
    if (courseGroup.userData.crowd === undefined) courseGroup.userData.crowd = place(courseGroup);
    current = courseGroup.userData.crowd;
    // A late model download must not replace a whole row or compile its
    // skinned material during a crash. Keep the existing crowd until aim.
    if (current.fans === undefined && Fans.ready && current.people.length &&
        (G.state === 'title' || G.state === 'aim')) current.fans = addFans(current, courseGroup);
    if (!current.people.length) return;
    moodT += dt;
    const time = replay ? sim : performance.now() / 1000, still = settings.motion;
    const rowdy = !replay && RUN && !isSafety() ? RUN.hype : 0;
    const loose = G.state === 'ragdoll' || G.state === 'settle';
    const look = replay ? RV.chest.g.position : loose ? RB.chest.translation() : cartBody.translation();
    const incoming = !replay && !still && loose ? RB.chest.linvel() : null;
    const shock = CrashKit.wave(sim, events);
    const filming = replay || loose || G.state==='rolling';
    current.phones.visible=filming&&current.phones.count>0;
    const at = shock && (shock.contact || shock.from);
    const chase = !still && settings.impactDetail!=='standard';
    if(!replay && loose && chase && RUN && !runs.has(RUN)) runs.set(RUN,new Map());
    const dashes = !chase ? null : replay ? recordings.get(events) : loose ? runs.get(RUN) : null;
    current.people.forEach((s, i) => {
      const active = mood !== 'idle' && moodT > s.delay;
      s.excite = damp(s.excite, active && moodT < s.delay + 2.6 ? 1 : 0, active ? 9 : 2, dt);
      if (moodT > 4) mood = 'idle';
      // turn toward the action
      const want = Math.atan2(look.x - s.x, look.z - s.z);
      let d = want - s.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); s.yaw += d * Math.min(1, dt * 2.5);
      // The front row spots the trajectory before the rider arrives. Never
      // shove a spectator on a different storey or carry a dodge into retry.
      const age = retreat(s,i,dashes,sim,replay,shock,incoming,look);
      const away = age<0 ? 0 : ease(age,0,.63)-ease(age,1.55,2.87);
      const turn = age<0 ? 0 : ease(age,0,.18)-ease(age,.46,.87);
      const stride = age<0 ? 0 : Math.sin(age*22)*turn-.45*Math.sin((age-1.55)*14)*ease(age,1.5,1.82)*(1-ease(age,2.55,2.87));
      let yaw = replay ? want : s.yaw;
      if(turn>0){
        const angle=s.exit.yaw-yaw;
        yaw+=Math.atan2(Math.sin(angle),Math.cos(angle))*turn;
      }
      // Heads track the approaching cart before impact reaches the row.
      const dz = s.z-look.z;
      const lean = filming && !still && dz>0 && dz<12 && Math.abs(s.y-look.y)<6 ?
        ease(dz,0,3)*(1-ease(dz,6,12))*(.09+.05*Math.cos(s.phase)) : 0;
      if (dt > 0) {
        if (incoming && !away) {
          const rx = s.x - look.x - incoming.x * 0.17, rz = s.z - look.z - incoming.z * 0.17;
          const near = Math.hypot(rx, rz);
          const push = Math.abs(s.y + 1 - look.y) < 2.3 ? clamp(2.5 - near, 0, 1.35) / Math.max(0.2, near) : 0;
          s.dx = damp(s.dx, rx * push, push ? 13 : 2.5, dt);
          s.dz = damp(s.dz, rz * push, push ? 13 : 2.5, dt);
        } else s.dx = s.dz = 0;
      }
      let recoil = 0;
      if (shock) {
        const distance = Math.hypot(s.x - at.x, s.y + 1 - at.y, s.z - at.z);
        const t = clamp((sim - shock.time - 0.024 * distance - 0.01 * s.phase) / 0.51, 0, 1);
        recoil = 4 * t * (1 - t) * clamp((17 - distance) / 9, 0, 1);
      }
      // A close pass folds the front row at the knees. Use the rendered
      // chest for replays so scrubbing still drives a local reaction.
      const gap = !still && (replay||loose) && Math.abs(s.y+1-look.y)<2.3 ?
        clamp((3.4-Math.hypot(s.x-look.x,s.z-look.z))*.65,0,1) : 0;
      const dodge = replay ? gap : Math.min(1, Math.hypot(s.dx, s.dz));
      const flinch = Math.max(recoil, dodge,gap);
      const duck = gap*(.76+.24*Math.sin(s.phase))*(1-turn);
      const recording = filming && s.phone!=null;
      const fan = (i * 0.618) % 1 < rowdy * 0.85 ? 0.32 + rowdy * 0.25 : 0;
      const ooh = Math.max(!replay && mood === 'ooh' ? s.excite : 0, flinch) * (1-turn);
      const pitch = lean*(1-ooh) - .28*ooh + turn*.16;
      const cheer = Math.max(!replay && mood === 'cheer' ? s.excite : 0, fan) * (1 - ooh)*(1-away);
      const hop = still || s.fan ? 0 : cheer * Math.max(0, Math.sin(time * 9 + s.phase)) * (0.22 + rowdy * 0.1);
      const bob = still || s.fan ? 0 : Math.sin(time * 1.6 + s.phase) * 0.012;
      const step = (recoil * (s.row ? 0.12 : 0.24) + (replay?gap*.65:0))*(1-away);
      const foot = s.foot.position.set(s.x + (replay ? 0 : s.dx) - step * Math.sin(yaw),
        s.y + hop + bob + recoil * 0.17, s.z + (replay ? 0 : s.dz) - step * Math.cos(yaw));
      if (away>0) {
        foot.x += s.exit.dx*away; foot.z += s.exit.dz*away;
        foot.y += .081 * stride*stride;
      }
      if (s.fan) {
        // a Meshy fan: the block figure is hidden and the fan plays the mood's clip once, then goes back to idle
        const f = s.fan, now = (f.clock = (f.clock || 0) + dt);   // its own clock: the sim clock stands still on the title screen
        f.root.position.copy(foot);
        f.root.scale.y = s.scale*.97*(1-.21*duck);
        f.root.rotation.set(lean*(1-flinch)-0.24 * flinch, yaw, (i%2?1:-1)*duck*.27, 'YXZ');
        const gaze = !still && filming ? clamp(Math.atan2(s.y + 1.56*s.scale - look.y,
          Math.hypot(s.x - look.x,s.z - look.z)) - lean,-.46,.35) : 0;
        if (!dt) { Fans.gaze(f,gaze,0); return; }
        if (!still && active && f.mood !== moodId && moodT < s.delay + 1.2) { f.mood = moodId; Fans.play(f, mood === 'ooh' ? 'ooh' : 'cheer', now); }
        else if (!still && f.playing === 'idle' && fan > 0 && Math.random() < dt * 0.3) Fans.play(f, 'cheer', now);
        else if (f.playing !== 'idle' && now > f.backAt) Fans.play(f, 'idle', now);
        Fans.gaze(f,gaze,dt * (G.timeScale ?? 1));
        for (const k of ['torso', 'head', 'hair']) current[k].setMatrixAt(i, ZERO);
        for (const k of ['legs', 'arms', 'hands']) { current[k].setMatrixAt(i * 2, ZERO); current[k].setMatrixAt(i * 2 + 1, ZERO); }
        return;
      }
      base.compose(foot, qv.setFromEuler(e.set(0, yaw, 0)), one.set(s.scale, s.scale, s.scale));
      for(let k=0;k<2;k++){
        const side=k*2-1;
        if (!stride && !duck) part.makeTranslation(side*.075,.82,0);
        else part.compose(p3.set(side*.075,.82-.39*duck,0),qv.setFromAxisAngle(sideX,side*.49*stride),one.set(1,1-.48*duck,1));
        current.legs.setMatrixAt(i*2+k,m4.multiplyMatrices(base,part));
      }
      // Pivot at the belt so leaning never pulls the torso off the legs.
      base.multiply(part.makeTranslation(0,.82-.39*duck,0))
        .multiply(part.makeRotationX(pitch)).multiply(part.makeTranslation(0,-.82,0));
      m4.copy(base);
      current.torso.setMatrixAt(i, m4); current.head.setMatrixAt(i, m4); current.hair.setMatrixAt(i, s.bald ? ZERO : m4);
      if (s.sign) { s.sign.matrix.copy(m4); s.sign.matrixWorldNeedsUpdate = true; }   // the cheer hop bounces it
      for (const side of [-1, 1]) {
        // idle: arms down and swinging a little; cheer: straight up and pumping; ooh: hands to the head
        // a sign holder keeps both hands on the sign whatever the mood
        const hold = recording && side===1;
        const swing = still || s.sign || hold ? 0 : Math.sin(time * 1.3 + s.phase + side) * 0.06, hands = s.sign || hold ? 0 : ooh;
        const raise = hold ? 1.92 + .39*duck : s.sign ? 2.9 : cheer * (2.75 + (still ? 0 : Math.sin(time * 9 + s.phase) * 0.25)) + ooh * 2.45;
        const splay = hold ? -.21 : s.sign ? side * 0.075 : side * (0.12 + cheer * 0.18 + ooh * 0.55);
        part.compose(p3.set(side * 0.24, 1.36, 0), qv.setFromEuler(e.set(raise * -1 + swing - .89*side*stride, 0, splay * (1 - hands * 0.3) + side * hands * 0.35)), one.set(1, 1 - hands * 0.35, 1));
        m4.multiplyMatrices(base,part);
        if(hold) {
          // Carry the phone from the hand matrix, undo the arm tilt so
          // its camera aims down the same sightline as the spectator.
          p3.set(0,-.54,0).applyMatrix4(m4);
          p3.y+=s.scale*.086;
          const tilt=clamp(Math.atan2(p3.y-look.y,Math.hypot(look.x-p3.x,look.z-p3.z)),-.4,.58);
          const m=part.compose(p3,qv.setFromEuler(e.set(tilt,yaw,0,'YXZ')),one.setScalar(s.scale));
          current.phones.setMatrixAt(s.phone,m);
        }
        current.arms.setMatrixAt(i * 2 + (side > 0 ? 1 : 0), m4); current.hands.setMatrixAt(i * 2 + (side > 0 ? 1 : 0), m4);
      }
    });
    if(current.phones.visible) current.phones.instanceMatrix.needsUpdate=true;
    for (const k of PARTS) current[k].instanceMatrix.needsUpdate = true;
  }
  const sideX = V3(1,0,0);
  // Crowd Hype (Arcade): tricks, big breaks and knockouts fill it; it pays out on the ER report
  function hype(amount) {
    if (!RUN || isSafety() || amount <= 0) return;
    const before = RUN.hype;
    RUN.hype = Math.min(1, RUN.hype + amount);
    G.hypeFlash = 0.5;
    if (before < 1 && RUN.hype >= 1) { HUD.pop('CROWD GOES WILD', 'Hype maxed'); SFX.cheer(0.9, 0.1); }
  }
  return { update, react, hype, record, get people() { return current?.people ?? []; }, get fans() { return current?.people.filter(s => s.fan).map(s => s.fan) ?? []; } };
})();
