// ================= AIRPORT BAGGAGE CLAIM =================
// Upper-level baggage feed -> carousel 04 -> customs gates -> glazed arrivals hall.
// The belt, circulating bags and glass spray all use absolute simulation time. A
// separate preview clock lets the machinery run in Scout while physics is idle.
const Airport = (() => {
  const glass = createGlass('terminal window', 'terminal');
  const TOP = 5, FEED = -22, KICKER = -5, HALF = 3, HIGH = 0.58;
  const surf = {
    floor: { name: 'Terminal tile', hard: 1.05 },
    belt: { name: 'Baggage belt', hard: 0.78, jolt: 2.6 },
    rail: { name: 'Conveyor rail', hard: 1.0, metal: true },
    carousel: { name: 'Carousel', hard: 0.84, metal: true },
    luggage: { name: 'Suitcase', hard: 0.52 },
    trolley: { name: 'Luggage trolley', hard: 0.78, metal: true },
    gate: { name: 'Security gate', hard: 0.78 },
    pillar: { name: 'Gate post', hard: 1.05, metal: true },
    wall: { name: 'Terminal wall', hard: 1.05 },
  };
  const lanes = [
    { x: 0, z: 13, half: 3.9, r: 1.85, speed: 1.6, n: 10 },
    { x: -9.8, z: -7.5, half: 2.2, r: 1.6, speed: -1.2, n: 6 },
    { x: 9.8, z: -7.5, half: 2.2, r: 1.6, speed: 1.25, n: 6 },
  ];
  for (const a of lanes) a.length = 4 * a.half + 2 * Math.PI * a.r;
  const xDist = (a, x) => x - clamp(x, a.x - a.half, a.x + a.half);
  function runY(z) {
    if (z <= FEED) return TOP;
    if (z <= KICKER) {
      const u = (z - FEED) / (KICKER - FEED);
      return TOP - 3.88 * (u * u + 2 * u ** 3 - 2 * u ** 4);
    }
    return 1.12 + Math.min(1, (z - KICKER) / -KICKER) ** 2;
  }
  function groundAt(x, z) {
    if (z < FEED) return TOP;
    if (z <= 0 && Math.abs(x) <= HALF + 0.18) return runY(z);
    for (const a of lanes) {
      if (Math.abs(z - a.z) <= a.r + 0.63 && Math.hypot(xDist(a, x), z - a.z) <= a.r + 0.63) return HIGH;
    }
    return 0;
  }

  // Arc length parameterisation keeps bags and ribbed rubber moving at the same
  // linear speed through the turns. The outward normal points towards the apron.
  const point = V3(), normal = V3(), rotation = new THREE.Quaternion(), up = V3(0, 1, 0);
  function oval(a, dist) {
    let d = ((dist % a.length) + a.length) % a.length;
    const side = d < a.length / 2 ? 1 : -1;
    if (side < 0) d -= a.length / 2;
    const theta = Math.max(0, (d - 2 * a.half) / a.r);
    normal.set(side * Math.sin(theta), 0, -side * Math.cos(theta));
    point.set(a.x + side * Math.min(d - a.half, a.half), HIGH, a.z).addScaledVector(normal, a.r);
    return theta + (side < 0 ? Math.PI : 0);
  }
  function locate(bag, t) {
    const angle = oval(bag.a, bag.offset + bag.a.speed * t);
    point.y += 0.19;
    rotation.setFromAxisAngle(up, -angle + bag.skew);
  }

  let feedMap, belt = true, preview = 0;
  const parcels = [];
  function push(b, h) {
    const p = b.translation();
    if (p.z > FEED && p.z < KICKER && Math.abs(p.x) < HALF && p.y < runY(p.z) + 0.48) {
      const dy = (runY(p.z + 0.05) - runY(p.z - 0.05)) * 10, v = b.linvel();
      const dz = 1 / Math.hypot(1, dy);
      if ((v.z + dy * v.y) * dz < 16) b.applyImpulse(point.set(0, dy, 1).multiplyScalar(1.55 * dz * b.mass() * h), true);
    }
    if (p.y < HIGH - 0.1 || p.y > HIGH + 0.32) return;
    for (const a of lanes) {
      const z = p.z - a.z;
      if (Math.abs(z) > a.r + 0.61) continue;
      const x = xDist(a, p.x), d = Math.hypot(x, z);
      if (Math.abs(d - a.r) > 0.61) continue;
      const v = b.linvel(), delta = a.speed + (v.x * z - v.z * x) / d;
      b.applyImpulse(point.set(-z, 0, x).multiplyScalar(clamp(delta * 12, -8, 8) * b.mass() * h / d), true);
    }
  }
  function step(h) {
    glass.step(h);
    if (Replay.active || !RUN) return;
    if (belt) {
      push(cartBody, h);
      if (!G.riderAttached) for (const k of ORDER) push(RB[k], h);
    }
    for (const { b, kinematic } of parcels) {
      if (!b.isEnabled()) continue;
      locate(kinematic, G.simT + h);
      b.setNextKinematicTranslation(point); b.setNextKinematicRotation(rotation);
    }
  }
  function animate(t, sprays) {
    glass.update(t, sprays);
    feedMap.offset.y = -(t * 2.1 / -FEED) % 1;
    for (const a of lanes) a.map.offset.x = -(t * a.speed / a.length) % 1;
  }
  function update(dt) {
    if (G.state !== 'title') { animate(G.simT); return; }
    if (!settings.motion) preview += Math.min(dt, 0.1);
    animate(preview);
    for (const { mesh, kinematic } of parcels) {
      locate(kinematic, preview);
      mesh.position.copy(point); mesh.quaternion.copy(rotation);
    }
  }
  function reset() {
    preview = G.simT; glass.reset(); animate(preview);
    parcels.length = 0;
    for (const pb of propBodies) if (pb.kinematic) {
      // The normal play clock survives a retry. Seed both poses at its current
      // phase so the solver never interprets a reset as a high-speed impact.
      locate(pb.kinematic, preview);
      pb.b.setTranslation(point, false); pb.b.setRotation(rotation, false);
      pb.mesh.position.copy(point); pb.mesh.quaternion.copy(rotation);
      parcels.push(pb);
    }
  }

  // Opaque detailing shares two vertex-colour batches, for painted surfaces and
  // steel. Each loose prop, including its handles, tags and wheels, is one draw.
  const navy = 0x102d48, black = 0x18212c, white = 0xfdf8eb, gold = 0xffb414;
  const steel = 0xb8c7d0, orange = 0xff5525, aqua = 0x069d9d;
  const bags = [0xe04c35, 0x0b91ba, 0xe7a418, 0x7450a6, 0x0ab288, 0xdf3d76, 0x3762bd];
  const mat = std(0xffffff, 0.61, 0.04, { vertexColors: true });
  const metal = std(0xffffff, 0.34, 0.62, { vertexColors: true, envMapIntensity: 1.4 });
  const lamp = new THREE.MeshBasicMaterial({ vertexColors: true });
  const color = new THREE.Color();
  const quiet = { cast: false }, sky = { cast: false, receive: false };
  function tinted(g, tint) {
    const geo = g.index ? g.toNonIndexed() : g, rgb = new Float32Array(geo.attributes.position.count * 3);
    color.setHex(tint);
    for (let i = 0; i < rgb.length; i += 3) color.toArray(rgb, i);
    geo.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    return geo;
  }
  function piece(g, tint, m = mat, opts) { addStatic(tinted(g, tint), m, opts); }
  function box(x, y, z, w, h, d, tint, m, opts) { piece(xf(propBox(w,h,d), x,y,z), tint, m, opts); }
  function bar(p, q, r, tint, m = metal) {
    const dir = q.clone().sub(p), len = dir.length(), mid = p.clone().lerp(q, 0.5);
    const g = new THREE.CylinderGeometry(r, r, len, 6).applyQuaternion(rotation.setFromUnitVectors(up, dir.normalize())).translate(mid.x, mid.y, mid.z);
    piece(g, tint, m, quiet);
  }
  function rigid(name, draw) {
    const parts = [];
    const put = (x, y, z, w, h, d, tint, angle = 0) => parts.push(tinted(xf(propBox(w,h,d), x,y,z, 0,0,angle), tint));
    draw(put, (g, tint) => parts.push(tinted(g, tint)));
    const mesh = new THREE.Mesh(Look.bake(mergeGeometries(parts), { base: 0.16 }), mat);
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    courseGroup.add(mesh);
    return mesh;
  }
  const cube = (w,h,d,m, y = 0, z = 0) => ({ d: () => RAPIER.ColliderDesc.cuboid(w/2,h/2,d/2).setTranslation(0, y, z), m });
  function luggage(i, a, pos, yaw) {
    const hue = bags[i % bags.length];
    const bag = rigid('tagged-suitcase', put => {
      put(0,0,0, 0.84,0.34,0.56, hue);
      put(0,-0.012,0, 0.848,0.036,0.568, black);   // zip track
      for (const s of [-1,1]) {
        put(s*0.24,0,0, 0.056,0.356,0.578, i % 2 ? black : gold);
        put(-0.403,-0.126,s*0.2, 0.09,0.09,0.08, black);
        put(0.436,0,s*0.112, 0.06,0.032,0.036, black);
        put(s*0.12,0.175,0, 0.034,0.018,0.38, hue);
      }
      put(0.47,0,0, 0.027,0.046,0.26, black);
      put(0.29,0.185,0.04, 0.19,0.012,0.105, white);
      put(0.31,0.195,0.04, 0.068,0.01,0.08, black);
    });
    let route = null;
    if (a) {
      route = { a, offset: (i + 0.4) * a.length / a.n, skew: (i % 3 - 1) * 0.35 };
      locate(route, 0); pos = point.clone(); yaw = -oval(a, route.offset) + route.skew;
    }
    addProp(bag, pos, yaw, [cube(0.84,0.36,0.56, 5)], surf.luggage, route);
    PROPS.at(-1).fragile = { kind: 'luggage', w: 0.84, h: 0.36, d: 0.56, color: hue };
  }
  function trolley(x, z, i) {
    const mesh = rigid('luggage-trolley', (put, part) => {
      put(0,0.22,0, 0.84,0.09,1.18, steel);
      for (const s of [-1,1]) {
        put(s*0.38,0.66,-0.49, 0.058,0.95,0.062, steel);
        put(s*0.38,0.31,0.05, 0.04,0.13,1.04, navy);
        for (const e of [-1,1]) {
          part(xf(new THREE.CylinderGeometry(0.098,0.098,0.068,10),s*0.32,0.1,e*0.44,0,0,Math.PI/2), black);
        }
      }
      put(0,1.14,-0.49, 0.88,0.068,0.09, orange); put(0,0.85,-0.49, 0.74,0.31,0.05, navy);
      put(0,0.77,-0.49, 0.74,0.045,0.064, gold);
      put(0,0.84,-0.34, 0.72,0.035,0.3, steel);
      for (const x of [-0.34, 0, 0.34]) put(x,0.92,-0.19, 0.024,0.16,0.024, steel);
      put(0,1,-0.19, 0.72,0.03,0.03, steel);
    });
    addProp(mesh, V3(x,0.008,z), 0, [cube(0.8,0.26,1.14, 9,0.13), cube(0.8,0.9,0.12, 3,0.7,-0.49)], surf.trolley);
    luggage(i, null, V3(x,0.46,z+0.06), Math.PI/2);
  }

  function texture(w,h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = MAXANI;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }
  function feed() {
    // One scrolling texture handles slats and chevrons on the whole curved belt.
    feedMap = texture(512,1024, g => {
      g.fillStyle = '#2f4052'; g.fillRect(0,0,512,1024);
      for (let i=0; i<1024; i+=16) {
        g.fillStyle = '#536478'; g.fillRect(0,i,512,2);
        g.fillStyle = '#1c2b37'; g.fillRect(0,i+13,512,3);
      }
      for (const x of [2,455]) {
        g.fillStyle = '#192634'; g.fillRect(x,0,55,1024);
        g.fillStyle = '#fcb51b';
        for (let y=0; y<1024; y+=64) {
          g.beginPath(); g.moveTo(x+4,y+14); g.lineTo(x+28,y+4); g.lineTo(x+51,y+14);
          g.lineTo(x+51,y+25); g.lineTo(x+28,y+15); g.lineTo(x+4,y+25); g.fill();
        }
      }
      g.fillStyle = '#8ba5b5'; for (const x of [88,420]) g.fillRect(x,0,4,1024);
    });
    parkSurface(-HALF, HALF, FEED, 0, 2, 66, (x,z) => runY(z), std(0xffffff,0.78,0.04,{ map: feedMap }), surf.belt, true);
    box(0,0.93,0.09, 6.36,1.86,0.18, navy);
    staticBox(0,0.93,0.09,3.18,0.93,0.09,surf.rail);
    for (const s of [-1,1]) {
      const shape = new THREE.Shape(); shape.moveTo(FEED,0);
      for (let i=0;i<=66;i++) { const z = lerp(FEED,0,i/66); shape.lineTo(z,runY(z)+0.05); }
      shape.lineTo(0,0); shape.closePath();
      piece(xf(new THREE.ExtrudeGeometry(shape,{ depth: 0.18, bevelEnabled: false }),s*3.09+0.09,0,0,0,-Math.PI/2), steel, metal);
      const x = s*3.1;
      for (let i=0;i<22;i++) {
        const z = FEED+i, y0=runY(z), y1=runY(z+1);
        const y = (y0+y1)/2, angle = Math.atan(y0-y1), len = Math.hypot(1,y1-y0);
        const rail = (dy,w,h,c,m) => piece(xf(new THREE.BoxGeometry(w,h,len+0.01),x,y+dy,z+0.5,angle),c,m,quiet);
        rail(0.115,0.2,0.14,navy,mat); rail(0.18,0.23,0.054,gold,lamp);
        rail(0.8,0.12,0.09,steel,metal);
        if (i%2 === 0) box(x,y0+0.5,z,0.08,0.66,0.08,steel,metal,quiet);
        staticBox(x,y+0.3,z+0.5,0.1,0.54,len/2,surf.rail,rotation.setFromAxisAngle(V3(1,0,0), angle).clone());
        if (s===1) {
          const bottom = Math.min(y0,y1)-0.13;
          staticBox(0,bottom/2,z+0.5,HALF+0.18,bottom/2,0.5,surf.rail);
        }
      }
    }
  }

  // A closed band on a stadium-shaped carousel. UV runs from zero to one
  // around its full length, including the two half-circles.
  function band(a, inner,y0, outer,y1, tint, m) {
    const p = [], uv = [], idx = [];
    for (let i=0;i<=96;i++) {
      oval(a, a.length*i/96);
      for (const [delta, y, v] of [[inner,y0,0],[outer,y1,1]]) {
        p.push(point.x+normal.x*delta,y,point.z+normal.z*delta); uv.push(i/96,v);
      }
      const j = i*2;
      if (i) idx.push(j-2,j,j-1, j,j+1,j-1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geo.setIndex(idx); geo.computeVertexNormals();
    if (m.vertexColors) piece(geo,tint,m,quiet); else addStatic(geo,m,quiet);
  }
  function carousel(a) {
    const n = Math.round(a.length / 0.31);
    a.map = texture(n*16,64, (g,w) => {
      for (let x=0; x<w; x+=16) {
        g.fillStyle = '#16242f'; g.fillRect(x,0,16,64);
        g.fillStyle = x%160 === 0 ? '#d77820' : '#374355'; g.fillRect(x,0,13,64);
        g.fillStyle = '#77808b'; g.fillRect(x,0,1,64);
      }
    });
    band(a,0.6,0.42,0.6,0.035,steel,metal);
    band(a,0.6,0.5,0.6,0.42,navy,mat);
    band(a,0.6,HIGH,0.6,0.5,steel,metal);
    band(a,0.55,HIGH,0.6,HIGH,steel,metal);
    band(a,0.51,HIGH,0.55,HIGH,gold,lamp);
    band(a,-0.55,HIGH,0.51,HIGH,0,std(0xffffff,0.72,0.05,{ map: a.map }));
    band(a,-0.62,HIGH+0.07,-0.55,HIGH,steel,metal);
    const r = a.r-0.62;
    const top = new THREE.Shape();
    top.absarc(a.half,0,r,-Math.PI/2,Math.PI/2,false);
    top.absarc(-a.half,0,r,Math.PI/2,Math.PI*1.5,false);
    top.closePath();
    piece(xf(new THREE.ShapeGeometry(top),a.x,HIGH+0.07,a.z,-Math.PI/2),navy,mat,quiet);
    band(a,-0.71,HIGH+0.078,-0.68,HIGH+0.078,aqua,lamp);
    staticBox(a.x,HIGH/2,a.z, a.half,HIGH/2,a.r+0.6,surf.carousel);
    for (const s of [-1,1]) staticCyl(a.x+a.half*s,HIGH/2,a.z, HIGH/2,a.r+0.6,surf.carousel);
    for (let i=0;i<a.n;i++) luggage(i,a);
  }

  // Trolleys carry real loose luggage. In contrast with their heavy metal
  // supports, the two red wings of each customs gate travel with the debris.
  function customs() {
    const z = 20.5;
    for (let i=-3;i<=3;i++) {
      const x = i*2.8;
      const m = rigid('security-gate', put => {
        // A numbered lane's direction plate is fixed to the breakaway wing.
        for (const px of [.4,.88]) put(px,.37,0,.027,.28,.025,black);
        put(.64,.52,0,.88,.32,.042,gold);
        put(.64,.54,-.026,.054,.155,.014,navy);
        for (const side of [-1,1]) put(.64+.043*side,.48,-.026,.055,.147,.014,navy,-side*.8);
        for (const s of [-1,1]) {
          put(s*0.62,0,0, 1.18,0.68,0.08, 0xe54031);
          put(s*0.62,-0.26,0, 1.18,0.07,0.096, 0xff8247);
          put(s*0.6,0.04,0, 0.65,0.11,0.1, white);
        }
      });
      addProp(m,V3(x,0.64,z),0,[cube(2.42,0.68,0.09,4)],surf.gate);
      Object.assign(PROPS.at(-1), { fixed: true, fragile: { kind:'gate', w:2.42,h:0.68,d:0.09,color:0xe54031,sign:true } });
    }
    for (let i=-4;i<4;i++) {
      const x=(i+0.5)*2.8;
      box(x,0.52,z,0.38,1.04,0.95,steel,metal);
      box(x,1.05,z,0.4,0.085,0.97,navy);
      box(x,0.87,z-0.48,0.23,0.07,0.03,orange,lamp,sky);
      staticBox(x,0.55,z,0.19,0.55,0.48,surf.pillar);
    }
    // The frosted privacy stripe belongs to the sheet so it disappears at the
    // right frame during slow motion, seeking backwards and watching a best run.
    const frosting = texture(512,128,g => {
      g.fillStyle = '#f1feff'; g.fillRect(0,5,512,6); g.fillRect(0,114,512,6);
      for (let i=0;i<16;i++) {
        g.beginPath(); g.arc(16+i*32,64,8,0,2*Math.PI); g.fill();
      }
    });
    const frost = new THREE.MeshBasicMaterial({ map:frosting, alphaTest:0.5, side:THREE.DoubleSide });
    const w = 3.84, h = 4.45, end = 24.5;
    for (let i=-2;i<=2;i++) {
      const pane = glass.pane({ key:'terminal-'+(i+3), x:i*w,y:h/2,z:end,w:w-0.075,h,thick:0.05 });
      const print = new THREE.Mesh(new THREE.PlaneGeometry(w-0.08,0.46),frost);
      print.position.set(0,-0.95,-0.04); pane.add(print);
    }
    glass.chunkPool(); glass.initSpray();
    for (let i=-3;i<3;i++) {
      const x = (i+0.5)*w;
      box(x,h/2,end,0.072,h,0.12,steel,metal);
      staticBox(x,h/2,end,0.036,h/2,0.06,surf.pillar);
    }
    box(0,h+0.09,end,5*w,0.18,0.19,steel,metal);
    staticBox(0,h+0.09,end,2.5*w,0.09,0.095,surf.pillar);
  }

  // All wayfinding, including the live-size split-flap boards, shares one atlas.
  function signs() {
    const atlas = texture(1536,1024,g => {
      const dark = '#102539', amber = '#ffbe23', ivory = '#fffbea';
      const fill = (c,x,y,w,h) => { g.fillStyle=c; g.fillRect(x,y,w,h); };
      function label(str,c,x,y,px,w,align='left',font='Inter, sans-serif') {
        g.fillStyle=c; g.font='800 '+px+'px '+font; g.textBaseline='middle'; g.textAlign=align;
        g.fillText(str,x,y,w);
      }
      function plane(x,y,size,c,angle=0) {
        g.save(); g.translate(x,y); g.scale(size/100,size/100); g.rotate(angle); g.fillStyle=c;
        g.beginPath(); g.moveTo(0,-49); g.bezierCurveTo(4,-49,6,-44,6,-40);
        for (const [x,y] of [[7,-13],[46,12],[46,21],[7,8],[5,33],[17,42],[17,47],[0,43],[-17,47],[-17,42],[-5,33],[-7,8],[-46,21],[-46,12],[-7,-13],[-6,-40]]) g.lineTo(x,y);
        g.bezierCurveTo(-6,-44,-4,-49,0,-49); g.fill(); g.restore();
      }
      fill(dark,0,0,1536,1024);
      // Lowercase mixed with tabular numerals to mirror wayfinding in a real terminal.
      fill(amber,0,0,1024,144);
      label('Baggage claim',dark,179,73,79,681);
      label('↑',dark,939,69,105,95,'center');
      fill(dark,46,56,98,66); fill(dark,73,35,44,27); fill(amber,80,42,30,14);
      for (const x of [63,119]) fill(amber,x,56,7,66);
      plane(83,229,91,amber,Math.PI/4);
      label('Arrivals',ivory,169,226,83,397);
      label('A',amber,960,228,106,102,'right');
      fill(amber,0,311,1024,9);
      const rows = [
        ['FF 160','Chicago','04','ON BELT'],['FF 404','Lost Springs','02','DELAYED'],
        ['FF 747','Skyline','03','ARRIVED'],['FF 053','Mercy City','04','ON BELT'],
        ['FF 013','Broken Bow','02','ARRIVED'],['FF 911','Suds City','03','DELAYED'],
      ];
      fill('#071826',0,328,1024,696);
      fill(amber,0,328,1024,107); plane(60,379,73,dark,Math.PI*0.6);
      label('Arrivals',dark,123,381,58,451); label('Terminal A',dark,988,380,44,313,'right');
      for (const [s,x] of [['FLIGHT',28],['FROM',256],['BELT',646],['STATUS',778]]) label(s,amber,x,473,28,161);
      rows.forEach(([flight,city,num,status],i) => {
        const y = 506+i*85;
        fill(i%2 ? '#1c3141':'#263949',12,y,1000,80);
        for (const x of [236,625,755]) fill('#071826',x,y,4,80);
        label(flight,ivory,29,y+41,46,197,'left','monospace');
        label(city,ivory,259,y+41,43,350);
        label(num,amber,687,y+41,48,91,'center','monospace');
        label(status,status==='ON BELT'?'#65f3bd':status==='DELAYED'?'#ff9458':ivory,779,y+41,39,215);
        fill('#12202b66',12,y+39,1000,3);
      });
      for (let i=0;i<3;i++) {
        const y=i*218;
        fill(amber,1024,y,512,208);
        label('0'+(i+2),dark,1044,y+107,144,215);
        label('BAGGAGE',dark,1272,y+81,42,238);
        label('CLAIM',dark,1272,y+140,44,236);
      }
      fill('#006e71',1024,657,512,174); label('Exit  ↑',ivory,1280,745,106,428,'center');
      fill('#dc3d2b',1024,845,512,179); label('Security',ivory,1280,935,85,468,'center');
    });
    const ink = new THREE.MeshBasicMaterial({ ...INK_DEPTH, map: atlas });
    const slots = [[0,0,1024,144],[0,151,1024,169],[0,328,1024,696],[1024,0,512,208],[1024,218,512,208],[1024,436,512,208],[1024,657,512,174],[1024,845,512,179]];
    function panel(i,x,y,z,w,yaw=Math.PI,hanging=false) {
      const [u,v,sw,sh] = slots[i], h = w*sh/sw;
      const front = new THREE.PlaneGeometry(w,h);
      const uv = front.attributes.uv;
      for (let j=0;j<uv.count;j++) uv.setXY(j,(u+3+uv.getX(j)*(sw-6))/1536,1-(v+3+(1-uv.getY(j))*(sh-6))/1024);
      addStatic(xf(front,x+Math.sin(yaw)*0.09,y,z+Math.cos(yaw)*0.09,0,yaw),ink,sky);
      piece(xf(new THREE.BoxGeometry(w+0.14,h+0.14,0.15),x,y,z,0,yaw),black,mat,quiet);
      if (hanging) for (const s of [-1,1]) {
        const dx=x+Math.cos(yaw)*s*w*0.4, dz=z-Math.sin(yaw)*s*w*0.4;
        bar(V3(dx,y+h/2,dz),V3(dx,ceiling(dx),dz),0.035,navy);
      }
    }
    panel(0,0,9.7,-15,9,Math.PI,true);
    panel(1,0,5.83,24.5,11.5,Math.PI,true);
    panel(0,0,9.7,-14.81,9,0);
    panel(1,0,1.12,0.25,5.7,0);
    panel(2,-9.8,8.6,-33.7,7.8,0);
    panel(2,9.8,8.6,-33.7,7.8,0);
    panel(5,6.9,8.5,9,4.9,Math.PI,true);
    panel(5,-6.9,8.5,9,4.9,Math.PI,true);
    panel(3,-10,5.5,-6,3.8,Math.PI,true);
    panel(4,10,5.5,-6,3.8,Math.PI,true);
    for (const s of [-1,1]) {
      panel(2,s*15.7,5.5,13,7.8,-s*Math.PI/2);
      panel(2,s*15.7,8.2,-25.5,6.5,-s*Math.PI/2);
      panel(7,s*8,5.83,24.5,2.9,Math.PI,true);
      panel(6,s*12.5,3.5,32.7,3.5,Math.PI,true);
      panel(6,s*15.7,4.1,28.8,3.6,-s*Math.PI/2);
    }
  }

  // The terminal roof bows over the feed. A central skylight and slatted
  // timber soffits keep the pitch clear even behind the cart on a phone.
  const ceiling = x => 15 - 0.016*x*x;
  function hall() {
    const tile = texture(512,512,g => {
      const rnd = seededRandom('airport-terrazzo');
      g.fillStyle='#c9d2d4'; g.fillRect(0,0,512,512);
      for (let i=0;i<5200;i++) {
        g.fillStyle=i%2?'#889ba04f':'#fff8e970'; g.fillRect(rnd()*512,rnd()*512,1+rnd()*2,rnd()*2);
      }
      for (let i=0;i<512;i+=128) {
        g.fillStyle='#899491'; g.fillRect(i,0,1.8,512); g.fillRect(0,i,512,1.8);
        g.fillStyle='#fff3db'; g.fillRect(i+2,0,1,512); g.fillRect(0,i+2,512,1);
      }
    });
    const polished = std(0xffffff,0.62,0.04,{ map:tile, roughnessMap: PBR.polishedTile, bumpMap: PBR.polishedTile, bumpScale: 0.012, envMapIntensity:1.2 });
    addStatic(xf(new THREE.BoxGeometry(32,0.3,68),0,-0.15,0),polished,{ cast:false,uv:0.16 });
    staticBox(0,-0.15,0,16,0.15,34,surf.floor);
    addStatic(xf(new THREE.BoxGeometry(32,0.4,12),0,TOP-0.2,-28),polished,{ cast:false,uv:0.16 });
    staticBox(0,TOP/2,-28,16,TOP/2,6,surf.floor);
    box(0,2.3,-28,32,4.6,12,navy);
    for (const s of [-1,1]) {
      for (const x of [3.45,7.4,12.6]) {
        box(s*x,TOP+0.005,-28,0.12,0.01,11.98,navy,mat,quiet);
        box(s*x,0.005,17,0.12,0.01,33.9,navy,mat,quiet);
      }
      box(s*3.25,TOP+0.006,-28,0.17,0.012,11.98,gold,mat,quiet);
      box(s*9.67,TOP+0.6,FEED,13,0.08,0.1,steel,metal);
      box(s*9.67,TOP+1.1,FEED,13,0.1,0.13,steel,metal);
      box(s*9.67,TOP+0.115,FEED,13,0.23,0.12,navy);
      for (let x=3.2;x<16.12;x+=1.6) box(s*x,TOP+0.55,FEED,0.075,1.1,0.12,steel,metal);
      staticBox(s*9.67,TOP+0.55,FEED,6.5,0.55,0.07,surf.rail);
    }
    const glazing = new THREE.MeshBasicMaterial({ color:0x6ebdda, transparent:true,opacity:0.15,depthWrite:false });
    const roof = new THREE.MeshBasicMaterial({ color:0xb8defe, transparent:true,opacity:0.21,depthWrite:false });
    for (let i=-8;i<8;i++) {
      const x=i*2+1, y0=ceiling(x-1), y1=ceiling(x+1), tilt=Math.atan2(y1-y0,2), len=Math.hypot(y1-y0,2);
      if (Math.abs(x)<7) {
        addStatic(xf(new THREE.PlaneGeometry(len,68).rotateX(Math.PI/2),x,(y0+y1)/2,0,0,0,tilt),roof,sky);
      } else {
        // Show only the underside. Spectator placement rays start above the
        // eaves, and must reach the concourse, not the back of the roof.
        piece(xf(new THREE.PlaneGeometry(len,68).rotateX(Math.PI/2),x,(y0+y1)/2,0,0,0,tilt),0xbb7b49,mat,quiet);
        for (const d of [-0.66,0,0.66]) box(x+d,ceiling(x+d)-0.1,0,0.068,0.15,68,0x724023,mat,quiet);
      }
      box(x-1,y0-0.1,0,0.1,0.21,68,steel,metal,quiet);
      if ([5,11].includes(Math.abs(x))) box(x,ceiling(x)-0.18,0,0.21,0.08,68,white,lamp,sky);
    }
    for (let z=-34;z<=34;z+=6.8) {
      const p = x => V3(x,ceiling(x)-0.21,z);
      for (let i=-8;i<8;i++) bar(p(2*i),p(2*i+2),0.145,white,mat);
      for (const s of [-1,1]) {
        piece(xf(new THREE.CylinderGeometry(0.21,0.3,10.8,12),s*14.8,5.4,z),white);
        staticCyl(s*14.8,5.4,z,5.4,0.265,surf.wall);
        bar(V3(s*14.8,7.3,z),p(s*10),0.145,white,mat);
        bar(V3(s*14.8,7.3,z),p(s*14),0.145,white,mat);
        box(s*16,5.5,z,0.23,11,0.18,navy);
        box(s*14.8,1.35,z,0.6,0.21,0.6,gold);
      }
    }
    for (const s of [-1,1]) {
      addStatic(xf(new THREE.PlaneGeometry(68,10.9),s*16,5.45,0,0,-s*Math.PI/2),glazing,sky);
      addStatic(xf(new THREE.PlaneGeometry(32,11),0,5.5,s*34,0,s>0?Math.PI:0),glazing,sky);
      staticBox(s*16.1,6.5,0,0.1,6.5,34,surf.wall);
      staticBox(0,7.5,s*34.1,16,7.5,0.1,surf.wall);
      for (let x=-16;x<=16;x+=4) box(x,ceiling(x)/2,s*34,0.16,ceiling(x),0.2,navy);
      for (const y of [0.35,4.8,8.4,10.8]) {
        box(0,y,s*34,32,0.15,0.19,navy);
        box(s*16,y,0,0.17,0.16,68,navy);
      }
      box(s*16,0.4,0,0.25,0.8,68,steel,metal);
      box(0,0.4,s*34,32,0.8,0.25,steel,metal);
    }
  }

  // Full-scale apron seen through the curtain wall. Fuselages are turned on
  // a lathe and lit by the actual sky, with swept wings and separate nacelles.
  function apron() {
    box(0,-0.35,0,184,0.34,174,0x8d949b,mat,quiet);
    for (const s of [-1,1]) {
      for (const z of [39,69,74]) {
        box(0,-0.165,z*s,174,0.02,0.2,z===74?white:gold,mat,quiet);
        for (let x=-78;x<80;x+=6.5) box(x,-0.11,z*s,0.26,0.1,0.32,z===74?orange:0x65dde5,lamp,sky);
      }
      for (let x=-82;x<82;x+=12) box(x,-0.169,52*s,0.14,0.018,22,white,mat,quiet);
    }
    function jet(x,z,angle,paint) {
      const shell = (g,c,m=mat) => piece(xf(g,x,4.3,z,0,angle),c,m,sky);
      const part = (cx,cy,cz,w,h,d,c) => shell(new THREE.BoxGeometry(w,h,d).translate(cx,cy,cz),c);
      const barrel = (pts,seg=24) => lathe(pts,seg).rotateZ(-Math.PI/2);
      const foil = (coords,depth,c,horizontal) => {
        const profile = new THREE.Shape(coords.map(([u,v]) => new THREE.Vector2(u,v)));
        const g = new THREE.ExtrudeGeometry(profile,{ depth,bevelEnabled:false }).translate(0,0,-depth/2);
        if (horizontal) g.rotateX(Math.PI/2);
        shell(g,c);
      };
      shell(barrel([[0,-17],[0.6,-16.65],[1.1,-15.97],[1.73,-14.5],[2.05,-12],[2.1,-10],[2.1,10],[1.86,12],[1.23,15],[0.42,18],[0,18.2]]),white);
      // A half-shell follows the belly instead of overlapping the cabin windows.
      const belly = [[2.095,-12],[2.14,-10],[2.14,10],[1.90,12],[1.27,15]];
      shell(new THREE.LatheGeometry(belly.map(([r,y]) => new THREE.Vector2(r,y)),12,0,Math.PI).rotateZ(-Math.PI/2),paint);
      for (const s of [-1,1]) {
        part(-0.4,0.25,s*2.085,21,0.13,0.05,orange);
        for (let u=-10;u<=10;u+=0.84) shell(xf(new THREE.SphereGeometry(1,8,5),u,0.69,s*1.99,0,0,0,0.19,0.248,0.075),navy);
        shell(xf(new THREE.SphereGeometry(1,10,6),-14.55,0.66,s*1.406,0,-s*0.47,0,1.18,0.39,0.28),navy);
        foil([[-3.3,0],[4.8,17*s],[6.2,17*s],[3.5,0]],0.22,0xd2dde2,true);
        part(0,-1.4,s*6.5,1.4,1.4,0.34,steel);
        shell(barrel([[0,-1.8],[1.14,-1.8],[1.12,0.6],[0.83,1.5],[0,1.6]],16).translate(0,-2.23,s*6.5),paint);
        shell(barrel([[0,-1.93],[0.98,-1.91],[0.99,-1.8]],16).translate(0,-2.23,s*6.5),black);
        for (const u of [-12,2.3]) {
          const v = s*(u===-12?0.23:1.8);
          part(u,-2.64,v,0.2,2.8,0.17,steel);
          shell(xf(new THREE.CylinderGeometry(0.51,0.51,0.39,12),u,-3.92,v,Math.PI/2),black);
        }
      }
      foil([[10.2,0.75],[15.4,7.2],[17.4,7.2],[17,0.4]],0.45,paint,false);
      foil([[13.4,3.55],[17.17,5.1],[17.17,5.8],[14.1,4.62]],0.49,orange,false);
      foil([[11,0],[16,6],[17,6],[15,0],[17,-6],[16,-6]],0.16,0xd2dde2,true);
    }
    jet(2,55,-0.22,aqua); jet(-6,-53,Math.PI+0.08,navy);
    jet(39,-3,1.9,navy); jet(-37,5,1.35,aqua);
    piece(xf(new THREE.CylinderGeometry(1.95,2.85,19,12),-24,9.5,83),steel,mat,sky);
    for (const [y,h,r0,r1,c] of [[17,1,3.6,2.2,white],[18.65,2.3,4.85,3.6,navy],[20.1,0.68,5.1,5.1,white],[21.3,1.73,1.75,1.75,steel]]) {
      piece(xf(new THREE.CylinderGeometry(r0,r1,h,12),-24,y,83),c,mat,sky);
    }
    box(-24,23.6,83,0.19,4,0.19,steel,metal,sky); box(-24,25.8,83,0.34,0.34,0.34,orange,lamp,sky);
  }

  // Waiting areas along the windows leave the central approaches clear.
  function concourse() {
    // Soft contact under broad fixtures when phone shadows are off.
    const falloff = texture(256,128,g => {
      g.fillStyle = '#000'; g.fillRect(0,0,256,128);
      g.fillStyle = '#fff'; g.shadowColor = '#fff'; g.shadowBlur = 14;
      g.beginPath(); g.moveTo(60,18); g.arc(196,64,46,-Math.PI/2,Math.PI/2); g.arc(60,64,46,Math.PI/2,Math.PI*1.5); g.fill();
    });
    const shade = new THREE.MeshBasicMaterial({ color: 0x142334, alphaMap:falloff,
      transparent:true, opacity:0.46, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2 });
    function contact(x,z,w,d) {
      addStatic(xf(new THREE.PlaneGeometry(w,d),x,0.017,z,-Math.PI/2),shade,sky);
    }
    for (const a of lanes) contact(a.x,a.z,(a.half+a.r+0.9)*2.45, (a.r+0.84)*2.86);
    for (let i=-4;i<4;i++) contact((i+0.5)*2.8,20.5,0.95,1.64);
    for (const s of [-1,1]) {
      const x = s*13.7;
      for (const z of [-17,-3.5,3.5,10.2,17,27]) {
        contact(x,z,1.7,5.3);
        box(x,0.31,z,0.18,0.12,3.8,steel,metal);
        for (const side of [-1,1]) box(x,0.17,z+side*1.28,0.48,0.33,0.11,steel,metal);
        for (let j=-2;j<=2;j++) {
          const seat = j===-2 ? aqua : navy, sz = z + j*0.76;
          box(x,0.43,sz,0.65,0.13,0.68,seat);
          piece(xf(propBox(0.12,0.75,0.68),x+s*0.34,0.79,sz,0,0,-s*0.19), seat);
          if (j!==2) box(x,0.59,sz+0.38,0.42,0.065,0.055,steel,metal,quiet);
        }
        staticBox(x,0.56,z,0.39,0.56,1.88,surf.wall);
      }
      for (const z of [-12,7,22,31]) {
        const cx = s*13.7;
        contact(cx,z,1.8,2.6);
        box(cx,0.64,z,0.66,1.28,1.45,navy);
        box(cx,1.28,z,0.82,0.08,1.58,steel,metal);
        box(cx+s*0.14,1.86,z,0.36,1.12,1.44,aqua);
        box(cx-s*0.06,1.89,z,0.07,0.87,1.29,navy);
        for (const side of [-1,1]) {
          box(cx-s*0.104,1.93,z+side*0.31,0.03,0.56,0.52,0x61cee5,lamp,sky);
          box(cx-s*0.13,1.71,z+side*0.31,0.03,0.10,0.43,gold,lamp,sky);
          box(cx-s*0.333,1,z+side*0.31,0.03,0.072,0.33,steel,metal);
        }
        box(cx,0.29,z,0.68,0.085,1.46,gold);
        staticBox(cx,1.21,z,0.36,1.21,0.73,surf.wall);
      }
    }
  }

  function build() {
    hall(); signs(); apron(); feed(); lanes.forEach(carousel); concourse();
    [[0.6,8.8],[-2.75,8.2],[3.6,8.3],[-1.75,17.8],[3,17.3],[-2.6,27.9],[1.5,28.5]].forEach(([x,z],i) => trolley(x,z,i));
    customs();
    animate(0);
  }
  return {
    build, step, reset, groundAt, animate, update, glass,
    get belt() { return belt; }, set belt(v) { belt = !!v; },
  };
})();

COURSES.airport = {
  id: 'airport', name: 'Airport Baggage Claim', start: V3(0,5,-27), lip: 0, lipName: 'belt lip',
  bed: 'amb_airport', rideRamps: true, huckBack: 3.2, huckForward: 0.4, huckWidth: 5.9,
  huckLift: [2.65,0.85], bailLift: [1.15,0.3], crowdRows: [10.7,11.7,12.65], crowdReach: 23,
  previewTarget: V3(0,2.3,7), previewYaw: 0.87, previewPitch: 0.32, previewDist: 21,
  build: Airport.build, groundAt: Airport.groundAt, step: Airport.step, enter: Airport.reset,
  reset: Airport.reset, update: Airport.update,
};
